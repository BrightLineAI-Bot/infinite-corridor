// The Nunchaku's find and forge (tool-nunchaku.ts NUNCHAKU_FIND, NUNCHAKU.recipe) and its save record (save.nunchaku, additive
// at schema 14: types.ts freshSave and migrateSave through ensureNunchaku). The runtime (links, pools) is never saved.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { NUNCHAKU, NUNCHAKU_FIND, ensureNunchaku, chooseNunchakuFind, nunchakuFindCandidate, layNunchakuFind, openNunchakuRack, forgeNunchaku, nunchakuRecipeOpen, nunchakuScent, nunchakuState } from '../src/tool-nunchaku.ts';
import { isNunchaku } from '../src/items.ts';
import { arena, frame, run } from './nunchaku-helpers.ts';

const flat = () => ({ width: 32, height: 32, entry: { x: 4, y: 4 }, objects: [{ id: 'a', kind: 'chest', x: 8, y: 8 }], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false })) });

test('ensureNunchaku: a fresh record, unknown fields kept, idempotent, bad values mended; freshSave and migrateSave carry it', () => {
  const s: any = {}; assert.deepEqual(ensureNunchaku(s), { v: 1, unlocked: false, forged: 0, find: null });
  const odd: any = { nunchaku: { later: { a: 1 }, unlocked: true, forged: '3', find: { rx: 2, ry: -30, state: 'opened', i: 4, x: 5, y: 6, extra: 'kept' } } };
  const once = JSON.stringify(ensureNunchaku(odd)); assert.equal(JSON.stringify(ensureNunchaku(odd)), once, 'idempotent');
  assert.deepEqual(odd.nunchaku.later, { a: 1 }); assert.equal(odd.nunchaku.forged, 3); assert.equal(odd.nunchaku.find.extra, 'kept'); assert.equal(odd.nunchaku.find.state, 'opened');
  for (const bad of [null, 7, [], 'x', { forged: -4, unlocked: 'yes', find: { rx: 1.5, ry: 0, state: 'waiting' } }]) {
    const b: any = { nunchaku: bad }; const r = ensureNunchaku(b); assert.equal(r.forged, 0); assert.equal(r.unlocked, false); assert.equal(r.find, null);
  }
  const f: any = freshSave(); assert.deepEqual(f.nunchaku, { v: 1, unlocked: false, forged: 0, find: null }); assert.equal(f.version, 14);
  const old: any = freshSave(); delete old.nunchaku; old.seed = 'OLD'; const m: any = migrateSave(JSON.parse(JSON.stringify(old)));
  assert.deepEqual(m.nunchaku, { v: 1, unlocked: false, forged: 0, find: null }); assert.equal(m.version, 14);
  const kept: any = freshSave(); kept.nunchaku = { ...kept.nunchaku, unlocked: true, forged: 2, future: [1, 2] }; const k: any = migrateSave(JSON.parse(JSON.stringify(kept)));
  assert.equal(k.nunchaku.unlocked, true); assert.equal(k.nunchaku.forged, 2); assert.deepEqual(k.nunchaku.future, [1, 2]);
  assert.equal(JSON.stringify(migrateSave(JSON.parse(JSON.stringify(k)))).length, JSON.stringify(k).length, 'a second migration changes nothing');
});

test('the find: seeded on its own key, in the ring, never in explored ground, laid last and only on first sight', () => {
  for (let i = 0; i < 200; i++) { const c = nunchakuFindCandidate('SEED-N', i), d = Math.abs(c.rx) + Math.abs(c.ry); assert.ok(d >= NUNCHAKU_FIND.ring.min && d <= NUNCHAKU_FIND.ring.max, `${c.rx},${c.ry}`); }
  assert.deepEqual(nunchakuFindCandidate('SEED-N', 3), nunchakuFindCandidate('SEED-N', 3), 'deterministic');
  const s: any = freshSave(); s.seed = 'SEED-N'; const c0 = nunchakuFindCandidate(s.seed, 0); s.explored = { [`${c0.rx},${c0.ry}`]: true };
  const f = chooseNunchakuFind(s); assert.ok(f.i >= 1, 'an explored candidate is passed over'); assert.ok(!s.explored[`${f.rx},${f.ry}`]);
  assert.equal(chooseNunchakuFind(s), f, 'chosen once');
  // elsewhere: nothing; seen before: nothing, and the find moves on
  const other = flat(); assert.equal(layNunchakuFind(other, s, f.rx + 1, f.ry, true), null); assert.equal(other.objects.length, 1);
  const seen = flat(), i0 = f.i; assert.equal(layNunchakuFind(seen, s, f.rx, f.ry, false), null); assert.equal(seen.objects.length, 1); assert.ok(s.nunchaku.find.i > i0, 'moved on');
  // first sight: the very last object, on open ground away from the entry, the same spot each load, never twice
  const g = s.nunchaku.find, map = flat(), before = JSON.stringify(map.objects);
  const o = layNunchakuFind(map, s, g.rx, g.ry, true); assert.ok(o); assert.equal(map.objects[map.objects.length - 1], o); assert.equal(JSON.stringify(map.objects.slice(0, -1)), before, 'nothing else touched');
  assert.equal(o.kind, NUNCHAKU_FIND.kind); assert.ok(Math.hypot(o.x - 4, o.y - 4) >= NUNCHAKU_FIND.away);
  const again = flat(); const o2 = layNunchakuFind(again, s, g.rx, g.ry, false); assert.equal(o2.x, o.x); assert.equal(o2.y, o.y);
  assert.equal(layNunchakuFind(again, s, g.rx, g.ry, false), null, 'never twice');
  // the scent a section off
  assert.match(nunchakuScent(s, g.rx - 1, g.ry), /east/); assert.equal(nunchakuScent(s, g.rx, g.ry), null); assert.equal(nunchakuScent(s, g.rx + 3, g.ry), null);
  // a town passes it on
  const t: any = freshSave(); t.seed = 'SEED-T'; const ft = chooseNunchakuFind(t), town = { ...flat(), settlement: { name: 'x' } };
  assert.equal(layNunchakuFind(town, t, ft.rx, ft.ry, true), null); assert.ok(t.nunchaku.find.i > ft.i);
});

test('open the rack, then forge at Sela\'s: the recipe, the materials, a full pack', () => {
  const s: any = freshSave(); s.seed = 'SEED-R'; s.level = 9; const f = chooseNunchakuFind(s), map = flat(); const o = layNunchakuFind(map, s, f.rx, f.ry, true);
  assert.equal(nunchakuRecipeOpen(s), false);
  assert.equal(forgeNunchaku(s, () => true).ok, false, 'not before the rack');
  assert.equal(openNunchakuRack(s, o, () => false).ok, false, 'a full pack'); assert.equal(s.nunchaku.find.state, 'waiting');
  const got: any[] = []; const r = openNunchakuRack(s, o, (it: any) => { got.push(it); return true; });
  assert.equal(r.ok, true); assert.equal(r.first, true); assert.equal(isNunchaku(got[0]), true); assert.equal(got[0].tier, NUNCHAKU.item.tier); assert.equal(got[0].power, 9 + NUNCHAKU.item.above);
  assert.equal(s.nunchaku.find.state, 'opened'); assert.equal(o.state, 'opened'); assert.equal(nunchakuRecipeOpen(s), true);
  assert.equal(openNunchakuRack(s, o, () => true).first, false, 'bare now');
  s.materials = { cinderIron: NUNCHAKU.recipe.cinderIron - 1, lumenDust: 99 }; assert.equal(forgeNunchaku(s, () => true).ok, false, 'short of iron');
  s.materials.cinderIron = 25; assert.equal(forgeNunchaku(s, () => false).ok, false); assert.equal(s.nunchaku.forged, 0, 'a full pack takes nothing'); assert.equal(s.materials.cinderIron, 25);
  const made = forgeNunchaku(s, () => true); assert.equal(made.ok, true); assert.equal(made.item.tier, NUNCHAKU.forged.tier); assert.equal(s.nunchaku.forged, 1);
  assert.equal(s.materials.cinderIron, 25 - NUNCHAKU.recipe.cinderIron); assert.equal(s.materials.lumenDust, 99 - NUNCHAKU.recipe.lumenDust);
  assert.notEqual(forgeNunchaku(s, () => true).item.id, made.item.id, 'each forged pair its own id');
  // the Game's forge row stores it in the pack
  const gs: any = freshSave(); gs.seed = 'SEED-G'; gs.nunchaku.unlocked = true; gs.materials = { cinderIron: 20, lumenDust: 20 }; const game: any = new Game(gs, 0);
  assert.equal(game.forgeNunchaku().ok, true); assert.ok(JSON.stringify(gs.inventory ?? gs).includes(NUNCHAKU.key), 'in the pack');
});

test('the runtime is never saved; pause holds it exactly; the save round-trips', () => {
  const { g, clock } = arena({ toolGlyphs: ['echo'] }); frame(g, clock, 'attack'); run(g, clock, 300); const N = nunchakuState(g); N.links = 12; g.toolReadyAt = 0; frame(g, clock, 'tool');
  assert.ok(N.crescents.some((c: any) => c.on), 'something in flight');
  const pick = () => JSON.stringify({ links: N.links, idle: N.idle, since: N.since, c: N.crescents.map((c: any) => [c.on, c.x, c.y, c.left]), k: N.strikes.map((k: any) => [k.on, k.wait]) });
  const at = pick(); g.setPaused(true, clock.t); for (let i = 0; i < 180; i++) frame(g, clock); assert.equal(pick(), at, 'a pause holds it'); g.setPaused(false, clock.t);
  frame(g, clock); assert.notEqual(pick(), at, 'and it runs on after');
  const text = JSON.stringify(g.save); assert.ok(!/"crescents"|"strikes"/.test(text), 'never in the save'); assert.deepEqual(Object.keys(g.save.nunchaku).sort(), ['find', 'forged', 'unlocked', 'v']);
  const back: any = migrateSave(JSON.parse(text)); assert.deepEqual(back.nunchaku, g.save.nunchaku); assert.equal(isNunchaku(back.equipment.secondary), true);
  const g2: any = new Game(back, clock.t); assert.equal(g2.nunchaku ?? null, null, 'a reload starts with no links');
});

test("Sela's forge panel shows the Nunchaku row: the recipe block is live code, not trailing a line comment", async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const lines = src.split('\n').filter(l => l.includes('nunchakuRecipeOpen(save)'));
  assert.equal(lines.length, 1, 'one forge row');
  const at = lines[0].indexOf('nunchakuRecipeOpen(save)'), before = lines[0].slice(0, at);
  assert.ok(!before.includes('//'), 'no // ahead of the recipe check on its line');
  assert.ok(lines[0].includes('game.forgeNunchaku()'), 'its Make button forges');
});
