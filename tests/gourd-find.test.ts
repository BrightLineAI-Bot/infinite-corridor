// The Bender's Gourd's find and forge (benders-gourd.ts GOURD_FIND, GOURD_RECIPE) and its save record (save.bendersGourd,
// additive at schema 14: types.ts freshSave and migrateSave through items.ts ensureBendersGourd). Version-pinned: the shrine is
// laid after generation as the last object of a section chosen among those not yet explored; with the shrine waiting, taken or
// absent, the section's ground loads byte for byte the same.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { BENDERS_GOURD, GOURD_FIND, GOURD_RECIPE, ensureBendersGourd, chooseGourdFind, gourdFindCandidate, layGourdFind, openGourdShrine, forgeBendersGourd, gourdRecipeOpen, gourdScent, isBendersGourd } from '../src/benders-gourd.ts';

const flat = () => ({ width: 32, height: 32, entry: { x: 4, y: 4 }, objects: [{ id: 'a', kind: 'chest', x: 8, y: 8 }], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false })) });

test('ensureBendersGourd: a fresh record, unknown fields kept, idempotent, bad values mended; freshSave and migrateSave carry it', () => {
  const s: any = {}; assert.deepEqual(ensureBendersGourd(s), { v: 1, unlocked: false, forged: 0, find: null });
  const odd: any = { bendersGourd: { later: { a: 1 }, unlocked: true, forged: '3', find: { rx: 2, ry: -30, state: 'opened', i: 4, x: 5, y: 6, extra: 'kept' } } };
  const once = JSON.stringify(ensureBendersGourd(odd)); assert.equal(JSON.stringify(ensureBendersGourd(odd)), once, 'idempotent');
  assert.deepEqual(odd.bendersGourd.later, { a: 1 }); assert.equal(odd.bendersGourd.forged, 3); assert.equal(odd.bendersGourd.find.extra, 'kept');
  for (const bad of [null, 7, [], 'x', { forged: -4, unlocked: 'yes', find: { rx: 1.5, ry: 0, state: 'waiting' } }]) { const b: any = { bendersGourd: bad }; const r = ensureBendersGourd(b); assert.equal(r.forged, 0); assert.equal(r.unlocked, false); assert.equal(r.find, null); }
  const f: any = freshSave(); assert.deepEqual(f.bendersGourd, { v: 1, unlocked: false, forged: 0, find: null }); assert.equal(f.version, 14);
  const old: any = freshSave(); delete old.bendersGourd; const m: any = migrateSave(JSON.parse(JSON.stringify(old)));
  assert.deepEqual(m.bendersGourd, { v: 1, unlocked: false, forged: 0, find: null }); assert.equal(m.version, 14);
  const kept: any = freshSave(); kept.bendersGourd = { ...kept.bendersGourd, unlocked: true, forged: 2, future: [1, 2] }; const k: any = migrateSave(JSON.parse(JSON.stringify(kept)));
  assert.equal(k.bendersGourd.unlocked, true); assert.deepEqual(k.bendersGourd.future, [1, 2]);
  assert.equal(JSON.stringify(migrateSave(JSON.parse(JSON.stringify(k)))), JSON.stringify(migrateSave(JSON.parse(JSON.stringify(k)))), 'stable');
});

test('the find: seeded on its own pinned key, in its ring, never on explored ground, laid last and only on first sight', () => {
  assert.equal(GOURD_FIND.key, 'benders-gourd-find:v1'); assert.equal(GOURD_FIND.v, 1);
  for (let i = 0; i < 200; i++) { const c = gourdFindCandidate('SEED-G', i), d = Math.abs(c.rx) + Math.abs(c.ry); assert.ok(d >= GOURD_FIND.ring.min && d <= GOURD_FIND.ring.max, `${c.rx},${c.ry}`); }
  assert.deepEqual([0, 1, 2].map((i) => gourdFindCandidate('PIN', i)), [0, 1, 2].map((i) => gourdFindCandidate('PIN', i)), 'deterministic');
  const s: any = freshSave(); s.seed = 'SEED-G'; const c0 = gourdFindCandidate(s.seed, 0); s.explored = { [`${c0.rx},${c0.ry}`]: true };
  const f = chooseGourdFind(s); assert.ok(f.i >= 1 && !s.explored[`${f.rx},${f.ry}`]); assert.equal(chooseGourdFind(s), f, 'chosen once');
  const other = flat(); assert.equal(layGourdFind(other, s, f.rx + 1, f.ry, true), null);
  const seen = flat(), i0 = f.i; assert.equal(layGourdFind(seen, s, f.rx, f.ry, false), null); assert.ok(s.bendersGourd.find.i > i0, 'seen before: it moves on');
  const g = s.bendersGourd.find, map = flat(), before = JSON.stringify(map.objects), o = layGourdFind(map, s, g.rx, g.ry, true);
  assert.ok(o); assert.equal(map.objects.at(-1), o); assert.equal(JSON.stringify(map.objects.slice(0, -1)), before, 'nothing else touched');
  assert.equal(o.kind, 'gourdShrine'); assert.ok(Math.hypot(o.x - 4, o.y - 4) >= GOURD_FIND.away);
  const again = flat(), o2 = layGourdFind(again, s, g.rx, g.ry, false); assert.deepEqual([o2.x, o2.y], [o.x, o.y], 'the same spot each load');
  assert.match(gourdScent(s, g.rx - 1, g.ry) || '', /east/); assert.equal(gourdScent(s, g.rx, g.ry), null); assert.equal(gourdScent(s, g.rx + 3, g.ry), null);
  const t: any = freshSave(); t.seed = 'SEED-T'; const ft = chooseGourdFind(t), town = { ...flat(), settlement: { name: 'x' } };
  assert.equal(layGourdFind(town, t, ft.rx, ft.ry, true), null); assert.ok(t.bendersGourd.find.i > ft.i, 'a town passes it on');
  assert.match(readFileSync('src/game.ts', 'utf8'), /layNunchakuFind[^\n]*\n\s*if \(area === "overworld"\) \{ layGourdFind/, 'laid after the Nunchaku\'s rack, the last pass');
});

test('in the game: the shrine is laid in its section only, opened once for the gourd, a journal line, then the forge', () => {
  const s: any = freshSave(); s.seed = 'SHRINE-1'; s.level = 12; const g: any = new Game(s, 0); g.loadArea('overworld'); const F = chooseGourdFind(g.save);
  let laid = 0; for (const [rx, ry] of [[0, 1], [F.rx, F.ry], [F.rx + 1, F.ry]]) { g.rx = rx; g.ry = ry; g.loadArea('overworld'); laid += g.map.objects.filter((o: any) => o.kind === 'gourdShrine').length; }
  assert.equal(laid, 1, 'one shrine, in its section');
  const at = g.save.bendersGourd.find; g.rx = at.rx; g.ry = at.ry; g.loadArea('overworld'); const o = g.map.objects.find((q: any) => q.kind === 'gourdShrine');
  assert.ok(o); assert.equal(g.map.objects.at(-1), o);
  g.player.x = o.x; g.player.y = o.y + .6; const r = g.interact('open', o.id); assert.ok(r.ok, r.message);
  const got = g.save.inventory.filter((q: any) => isBendersGourd(q)); assert.equal(got.length, 1); assert.equal(got[0].power, 12 + BENDERS_GOURD.item.above); assert.equal(got[0].tier, 'rare');
  assert.equal(gourdRecipeOpen(g.save), true); assert.equal(openGourdShrine(g.save, o, () => true).first, false, 'taken once');
  assert.match(JSON.stringify(g.save.narrative || {}), /Gourd|gourd/);
  g.save.materials.cinderIron = GOURD_RECIPE.cinderIron; g.save.materials.lumenDust = GOURD_RECIPE.lumenDust; assert.equal(g.forgeGourd().ok, true);
  assert.equal(g.save.inventory.filter((q: any) => isBendersGourd(q)).length, 2); assert.equal(g.save.materials.cinderIron, 0);
  const n: any = freshSave(); n.materials = { cinderIron: 99, lumenDust: 99 }; assert.equal(forgeBendersGourd(n, () => true).ok, false, 'locked before the shrine');
  const src = readFileSync('src/main.ts', 'utf8').split('\n').filter((l) => l.includes('gourdRecipeOpen(save)'));
  assert.equal(src.length, 1); assert.ok(!src[0].slice(0, src[0].indexOf('gourdRecipeOpen(save)')).includes('//'), 'the forge row is live code'); assert.ok(src[0].includes('game.forgeGourd()'));
});

test('the shrine\'s section loads byte for byte the same with the shrine absent, waiting or taken (no generator change)', () => {
  const reseed = () => { let a = 0x9e3779b9; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const J = (v: unknown) => JSON.stringify(v, (_k, x) => typeof x === 'function' ? undefined : x);
  const pack = (g: any) => ({ shrine: g.map.objects.filter((o: any) => o.kind === 'gourdShrine').length, objs: J(g.map.objects.filter((o: any) => o.kind !== 'gourdShrine')), tiles: J(g.map.tiles), spawns: J(g.map.enemySpawns), en: J(g.enemies.map((e: any) => [e.id, e.kind, e.x, e.y])) });
  const load = (seed: string, mode: string) => { const R = Math.random; reseed();
    try { const s: any = freshSave(); s.seed = seed; const { rx, ry } = chooseGourdFind(s);
      if (mode === 'none') s.bendersGourd.find = { v: 1, i: 999, rx: 999, ry: 999, state: 'waiting' };
      const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
      if (mode === 'taken') { const o = g.map.objects.find((q: any) => q.kind === 'gourdShrine'); if (o) openGourdShrine(g.save, o, () => true); const s2: any = freshSave(); s2.seed = seed; s2.bendersGourd = g.save.bendersGourd; s2.explored = {}; s2.atlas = {}; const h: any = new Game(s2, 0); h.rx = rx; h.ry = ry; h.loadArea('overworld', false); return pack(h); }
      return pack(g);
    } finally { Math.random = R; } };
  let compared = 0;
  for (const seed of ['SHRINE-1', 'SHRINE-2', 'SHRINE-3']) {
    const none = load(seed, 'none'), waiting = load(seed, 'waiting'), taken = load(seed, 'taken');
    if (!waiting.shrine) continue; compared++; assert.equal(taken.shrine, 1, 'an empty shrine stays');
    for (const k of ['objs', 'tiles', 'spawns', 'en'] as const) { assert.equal(waiting[k], none[k], `${seed}: ${k} waiting`); assert.equal(taken[k], none[k], `${seed}: ${k} taken`); }
  }
  assert.ok(compared >= 2, 'shrine sections to compare');
});
