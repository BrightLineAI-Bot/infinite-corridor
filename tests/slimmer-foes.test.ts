// Slimmer foes (Tim, 2026-12-11): in areas the Wayfarer has left, a foe record drops the fields that hold exactly the empty
// value SLIM_FOE names for them (and a variantId or an untouched patrol ai that can be worked out again); a bit string says
// which, and wholeFoe puts exactly those back. Lossless, idempotent, unknown fields kept, a marker this build cannot read
// left alone; the area entered is made whole before it is restored, so exact resume is unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { freshSave, migrateSave, slimFoe, wholeFoe, wholeArea, compactArea, compactedAreas, isTombstone, deadFoeRecord, SLIM_FOE } from '../src/types.ts';
import { Game, ensureAI } from '../src/game.ts';
import { hashSeed } from '../src/random.ts';

const K = SLIM_FOE.key;
// A live foe as snapshotArea stores it: createCombatant's many empty fields, an untouched patrol, unknown fields.
function liveFoe(id = 'ashling-3-4', over = {}) {
  const e = { id, kind: 'ashling', x: 3, y: 4, hp: 20, maxHp: 24, damage: 5, range: 0, boss: false, eliteId: null, eliteName: null, eliteModules: [], eliteVariantModules: [], threatCost: 0, traits: [], variantId: 'ashling:common',
    meleePatterns: [], meleePatternIndex: 0, meleePhase: null, instantStrike: false, cooldown: 0, telegraph: 0, eliteCooldown: 0, dead: false, dungeonRole: null, encounterGroup: null, objectiveId: null, noRewards: false,
    passiveBehavior: null, ambient: false, threatRing: 2, xpMultiplier: 1.12, futureField: { kept: [1, null, false, 0] }, alsoUnknown: null, ...over };
  e.ai = { homeX: e.x, homeY: e.y, phase: (hashSeed(e.id) % 628) / 100, facing: 'down', mode: 'patrol', step: 0 };
  return e;
}

// ---------------------------------------------------------------- the codec
test('a slim foe drops only exact empty values and derivable fields, and wholeFoe gives back the same record', () => {
  const e = liveFoe(), s = slimFoe(e);
  assert.notEqual(s, e); assert.equal(typeof s[K], 'string');
  for (const k of ['boss', 'eliteId', 'eliteModules', 'traits', 'variantId', 'ai', 'dead', 'range', 'meleePhase', 'noRewards']) assert.equal(k in s, false, k);
  for (const k of ['id', 'kind', 'x', 'y', 'hp', 'maxHp', 'damage', 'threatRing', 'xpMultiplier', 'futureField', 'alsoUnknown']) assert.deepEqual(s[k], e[k], k);
  assert.ok(JSON.stringify(s).length < JSON.stringify(e).length / 2, 'less than half the size');
  const w = wholeFoe(s);
  assert.ok(isDeepStrictEqual(w, e), 'whole again'); assert.equal(K in w, false, 'no marker on the whole record');
  assert.notEqual(w.traits, wholeFoe(s).traits, 'each whole record gets its own empty lists');
  assert.equal(wholeFoe(e), e, 'a record that is not slim is left as it is');
  assert.equal(slimFoe(s), s, 'idempotent');
  assert.ok(isDeepStrictEqual(wholeFoe(JSON.parse(JSON.stringify(s))), e), 'through JSON');
});

test('values that only look empty are kept: -0, true, a non-empty list, a moved or woken ai, a variant not made from traits', () => {
  const e = liveFoe('x-1', { hp: -0, boss: true, eliteId: 'vesperwing', traits: ['keen'], variantId: 'ashling:keen', dead: 0, range: '', eliteModules: Object.assign([], { note: 1 }) });
  const s = slimFoe(e);
  assert.ok(Object.is(s.hp, -0)); for (const k of ['boss', 'eliteId', 'traits', 'dead', 'range', 'eliteModules']) assert.ok(k in s, k);
  assert.equal('variantId' in s, false, 'keen traits make ashling:keen');
  assert.ok(isDeepStrictEqual(wholeFoe(s), e));
  const elite = liveFoe('x-2', { variantId: 'ashling:elite-mask' }); assert.equal(slimFoe(elite).variantId, 'ashling:elite-mask');
  for (const ai of [{ mode: 'chase' }, { homeX: 9 }, { step: 0.5 }, { extra: 1 }]) { const f = liveFoe('x-3'); Object.assign(f.ai, ai); assert.deepEqual(slimFoe(f).ai, f.ai, JSON.stringify(ai)); }
  const reordered = liveFoe('x-4'); reordered.ai = { homeY: reordered.y, ...reordered.ai }; assert.ok('ai' in slimFoe(reordered), 'only the exact fresh patrol is worked out again');
  const g = liveFoe('x-5'); delete g.ai; ensureAI(g); assert.equal('ai' in slimFoe(g), false, 'the patrol slimFoe works out is the one ensureAI lays');
  assert.ok(isDeepStrictEqual(wholeFoe(slimFoe(g)).ai, g.ai));
});

test('a field the record never had stays absent; unknown and unreadable markers leave the record alone', () => {
  const e = liveFoe(); delete e.domainBoss; delete e.wingId;
  const w = wholeFoe(slimFoe(e)); assert.equal('domainBoss' in w || 'wingId' in w, false, 'the generated foe shows through, as before');
  for (const mark of ['2ABC', 'nonsense!', 7, null]) { const f = { ...liveFoe(), [K]: mark }; assert.equal(slimFoe(f), f, String(mark)); assert.equal(wholeFoe(f), f, String(mark)); }
  const s = slimFoe(liveFoe()); const later = { ...s, aggro: false, flying: false }; const again = slimFoe(later);
  assert.equal('aggro' in again || 'flying' in again, false, 'fields added to a slim record join its marker');
  assert.ok(isDeepStrictEqual(wholeFoe(again), { ...liveFoe(), aggro: false, flying: false }));
  const present = { ...s, boss: true }; assert.equal(wholeFoe(present).boss, true, 'a field present wins over its bit');
  assert.equal(SLIM_FOE.fields.length, new Set(SLIM_FOE.fields.map(([k]) => k)).size, 'one bit per field');
  assert.deepEqual(SLIM_FOE.fields.slice(0, 4).map(([k]) => k), ['ai', 'variantId', 'eliteVariantModules', 'traits'], 'the table is append-only');
});

test('a tombstone slims and comes back as the same tombstone', () => {
  const full = { ...liveFoe('t-1', { traits: [], dead: true, rewarded: true, hp: -7 }), pack: { cd: {} } };
  const t = deadFoeRecord(full), s = slimFoe(t);
  assert.ok(JSON.stringify(s).length < JSON.stringify(t).length);
  assert.equal('eliteVariantModules' in s || 'traits' in s || 'variantId' in s, false);
  const w = wholeFoe(s); assert.ok(isDeepStrictEqual(w, t)); assert.equal(isTombstone(w), true);
});

test('compactArea slims only areas left; wholeArea undoes it; neither touches the rest of the area', () => {
  const area = { encounterVersion: 2, leftAt: 9, enemies: [liveFoe('a-1'), deadFoeRecord({ ...liveFoe('a-2'), dead: true, rewarded: true }), liveFoe('a-3', { hp: 3, x: 7.25, y: 1.5 })], objects: { tree: { state: 'felled' } }, projectiles: [], effects: [], unknownAreaField: { v: 1 } };
  const here = compactArea(area); assert.equal(here.enemies.some((e) => K in e), false, 'the area the Wayfarer is in stays whole');
  const left = compactArea(area, true);
  assert.ok(left.enemies.every((e) => K in e)); assert.equal(left.objects, area.objects); assert.equal(left.unknownAreaField, area.unknownAreaField);
  assert.equal(compactArea(left, true), left, 'idempotent');
  assert.ok(isDeepStrictEqual(wholeArea(left), compactArea(area)));
  assert.equal(wholeArea(compactArea(area)), compactArea(area));
});

// ---------------------------------------------------------------- migration
test('migrateSave slims the areas of an old journey once, keeps the current area whole, and is idempotent', () => {
  const s = freshSave(); s.seed = 'SLIM-MIGRATE'; s.session.rx = 2; s.session.ry = 0;
  const area = () => ({ encounterVersion: 2, enemies: [liveFoe('m-1'), liveFoe('m-2', { hp: 4, x: 5.5 }), { ...liveFoe('m-3'), dead: true, rewarded: true }], objects: {}, projectiles: [], effects: [] });
  s.session.areas = { 'overworld:2:0:g1': area(), 'overworld:7:0:g1': area(), 'dungeon:far:g1': area() };
  const before = structuredClone(s.session.areas), m = migrateSave(JSON.parse(JSON.stringify(s)));
  const here = m.session.areas['overworld:2:0:g1'], left = m.session.areas['overworld:7:0:g1'];
  assert.equal(here.enemies.some((e) => K in e), false); assert.ok(left.enemies.every((e) => K in e)); assert.ok(m.session.areas['dungeon:far:g1'].enemies.every((e) => K in e));
  assert.equal(compactedAreas.has(left), true, 'written again by the next save');
  for (const k of Object.keys(before)) { const w = wholeArea(m.session.areas[k]).enemies; assert.equal(w.length, 3); for (let i = 0; i < 3; i++) assert.ok(isDeepStrictEqual(w[i], compactArea({ enemies: before[k].enemies }).enemies[i]), `${k} #${i}`); }
  const again = migrateSave(JSON.parse(JSON.stringify(m)));
  assert.deepEqual(again.session.areas, m.session.areas, 'idempotent');
  for (const a of Object.values(again.session.areas)) assert.equal(compactedAreas.has(a), false, 'a slim journey is not written again on load');
});

// ---------------------------------------------------------------- exact resume in the game
test('a section left is stored slim, and comes back with the same live foes, wounds and places, the dead staying dead', () => {
  const g = new Game(freshSave(), 0);
  g.transitionSection(1, 0); g.transitionSection(1, 0);
  const foes = g.enemies.filter((e) => !e.ambient && !e.passiveBehavior && e.kind !== 'npc');
  assert.ok(foes.length >= 3, 'a section with foes');
  const xp = g.save.xp; for (const e of foes.slice(0, 2)) { e.hp = 0; if (!e.dead) { e.dead = true; e.hp = 0; } g.defeatEnemy(e); }
  const hurt = foes[2]; hurt.hp = Math.max(1, hurt.hp - 3); hurt.x += .37; hurt.y -= .21;
  const gained = g.save.xp - xp, key = g.areaStateId();
  g.snapshotArea(); const whole = structuredClone(g.save.session.areas[key]);
  g.transitionSection(1, 0);
  const stored = g.save.session.areas[key];
  assert.ok(stored.enemies.every((e) => K in e), 'every foe stored slim once the Wayfarer has left');
  assert.ok(JSON.stringify(stored).length < JSON.stringify(whole).length * .75);
  const strip = (a) => ({ ...a, leftAt: 0, projectiles: [], effects: [], eliteHazards: [] });
  assert.ok(isDeepStrictEqual(strip(wholeArea(stored)), strip(whole)), 'made whole, the area is the one snapshotArea wrote');
  const live = (q) => JSON.stringify([q.id, q.kind, q.hp, q.maxHp, q.damage, q.x, q.y, !!q.boss, q.variantId, q.traits, q.eliteVariantModules]);
  const want = whole.enemies.filter((q) => !q.dead).map(live).sort();
  g.transitionSection(-1, 0);
  assert.equal(g.save.session.areas[key].enemies.some((e) => K in e), false, 'the area entered is whole again');
  const back = g.enemies.filter((e) => foes.slice(0, 2).some((f) => f.id === e.id));
  assert.equal(back.length, 2); assert.ok(back.every((e) => e.dead && e.rewarded));
  for (const e of back) g.defeatEnemy(e);
  assert.equal(g.save.xp - xp, gained, 'no second reward');
  const h = g.enemies.find((e) => e.id === hurt.id); assert.deepEqual([h.hp, h.x, h.y], [hurt.hp, hurt.x, hurt.y], 'a wounded foe keeps its health and place');
  assert.deepEqual(g.enemies.filter((e) => !e.dead && whole.enemies.some((q) => q.id === e.id)).map(live).sort(), want, 'the live foes come back as they were');
  // A real save round trip while away (the section stored slim), then back again.
  g.transitionSection(1, 0);
  const r = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(500)))), 900);
  assert.ok(r.save.session.areas[key].enemies.every((e) => K in e));
  r.transitionSection(-1, 0);
  assert.deepEqual(r.enemies.filter((e) => e.dead && foes.some((f) => f.id === e.id)).map((e) => e.id).sort(), back.map((e) => e.id).sort());
  const h2 = r.enemies.find((e) => e.id === hurt.id); assert.deepEqual([h2.hp, h2.x, h2.y], [hurt.hp, hurt.x, hurt.y]);
});
