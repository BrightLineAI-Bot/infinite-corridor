// Hammerfall twin golems (Tim, 2026-12-06: "instead of having one golem that does six punches, let's have two golems that
// do three punches each"): a blow raises GOLEM.count golems side by side, each throwing GOLEM.punches blows; the same six
// punches of the same share a blow as the one golem threw.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, GAME_LIST_CLOCKS } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { normalizeItemUpgrade } from '../src/items.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { GOLEM, drawToolForms, golemPresentation } from '../src/tool-forms.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset: () => {} };
function arena(golem = true, foes = [[12, 10]]) {
  const s = freshSave(); s.seed = 'TWIN-GOLEMS'; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = golem ? ['field:corridor-golem'] : [];
  s.equipment.secondary = normalizeItemUpgrade({ id: 't', slot: 'secondary', property: 'impact', tier: 'relic', affixes: [], power: 5, name: 'Hammerfall' });
  const g = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: 1e6, maxHp: 1e6 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([x, y], i) => Object.assign(createCombatant('rootBrute', x, y), { id: `f${i}`, home: [x, y], hp: 1e7, maxHp: 1e7, damage: 0, cooldown: 99, speed: 0 }));
  return g;
}
// Runs the real update loop for `ms`, holding the foes in place; counts the golem punches each golem landed (by the punch's
// own position next to that golem) and returns the damage the foes took.
function play(g, from, ms) {
  let t = from; const seen = new Set();
  for (let i = 0; i < ms / 20; i++) { t += 20; g.toolReadyAt = 1e15; g.update(.02, idle, t); for (const e of g.effects) if (e.kind === 'golem-punch') seen.add(e.id); for (const e of g.enemies) if (e.home) { e.x = e.home[0]; e.y = e.home[1]; } }
  return { t, punches: seen.size, dealt: g.enemies.reduce((a, e) => a + (1e7 - e.hp), 0) };
}

test('the data: two golems of three punches, side by side, staggered; the pair still finishes well inside the cooldown', () => {
  assert.equal(GOLEM.count, 2); assert.equal(GOLEM.punches, 3); assert.equal(GOLEM.count * GOLEM.punches, 6, 'the six punches of the one golem it replaces');
  assert.ok(GOLEM.offset > 0 && GOLEM.offset < GOLEM.range); assert.ok(GOLEM.stagger > 0 && GOLEM.stagger < GOLEM.gap, 'the second punches between the first\'s blows');
  const life = GOLEM.rise + (GOLEM.count - 1) * GOLEM.stagger + GOLEM.punches * GOLEM.gap + GOLEM.gap + GOLEM.sink;
  assert.ok(life < GOLEM.cooldown * .75, `life ${life} s`);
});

test('one blow raises two golems side by side where it lands, rising together and punching staggered', () => {
  const g = arena(); assert.equal(g.fireSecondary(1000, { x: 1, y: 0 }), true);
  const main = g.effects.find((e) => e.kind === 'hammerfall' && !e.echo);
  assert.equal(g.golems.length, 2); const [a, b] = g.golems;
  assert.equal(a.x, main.x - GOLEM.offset); assert.equal(b.x, main.x + GOLEM.offset); assert.equal(a.y, main.y); assert.equal(b.y, main.y);
  assert.equal(a.start, b.start); assert.equal(b.nextAt - a.nextAt, GOLEM.stagger * 1000);
  assert.ok(a.punches === GOLEM.punches && b.punches === GOLEM.punches); assert.equal(g.golem, a, 'the old single-golem name reads the first');
});

test('each golem lands three punches; total damage a blow equals the old six-punch total', () => {
  const g = arena(), off = arena(false); g.fireSecondary(1000, { x: 1, y: 0 }); off.fireSecondary(1000, { x: 1, y: 0 });
  const [a, b] = g.golems, counts = new Map([[a, 0], [b, 0]]);
  let t = 1000; const seen = new Set();
  for (let i = 0; i < 250 && g.golems.length; i++) { t += 20; const before = new Map([[a, a.punches], [b, b.punches]]); g.toolReadyAt = 1e15; g.update(.02, idle, t); for (const q of [a, b]) counts.set(q, counts.get(q) + before.get(q) - q.punches); for (const e of g.effects) if (e.kind === 'golem-punch') seen.add(e.id); for (const e of g.enemies) { e.x = e.home[0]; e.y = e.home[1]; } }
  assert.equal(counts.get(a), 3); assert.equal(counts.get(b), 3); assert.equal(seen.size, 6); assert.equal(g.golems.length, 0, 'both sank');
  const base = play(off, 1000, t - 1000).dealt, golems = g.enemies[0].maxHp - g.enemies[0].hp - base;
  // One foe: six punches, each as the one golem's was (share of the tool's power, through the foe's armour).
  const one = Math.max(1, Math.round(g.toolPower(false) * GOLEM.share)); assert.ok(golems > 0 && golems <= 6 * one, `${golems} of at most ${6 * one}`);
  assert.equal(golems % 6, 0, 'six equal punches'); // measured on main before the change: 204 (6 x 34) on this foe; now the same
  assert.equal(golems, 204);
});

test('two foes in reach: the twins take one each; one foe: both punch it', () => {
  const g = arena(true, [[12, 10], [12.2, 11.6]]); g.fireSecondary(1000, { x: 1, y: 0 });
  const [a, b] = g.golems; let t = 1000; for (let i = 0; i < 100 && (a.targetId == null || b.targetId == null); i++) { t += 20; g.update(.02, idle, t); }
  assert.ok(a.targetId && b.targetId); assert.notEqual(a.targetId, b.targetId, 'different foes');
  const h = arena(); h.fireSecondary(1000, { x: 1, y: 0 }); const [c, d] = h.golems; t = 1000;
  for (let i = 0; i < 100 && (c.targetId == null || d.targetId == null); i++) { t += 20; h.update(.02, idle, t); }
  assert.equal(c.targetId, 'f0'); assert.equal(d.targetId, 'f0', 'both on the one foe');
});

test('no new pair rises while either golem is up, even with the cooldown wiped; the cooldown is unchanged', () => {
  const g = arena(); g.fireSecondary(1000, { x: 1, y: 0 }); const ready = g.golemReadyAt, pair = g.golems.slice();
  assert.equal(ready - (1000 + 320), GOLEM.cooldown * 1000);
  g.golemReadyAt = 0; assert.equal(g.raiseGolem({ x: 15, y: 15 }, 2000), false); assert.deepEqual(g.golems, pair);
  pair[0].sinkAt = 1500; g.tickGolem(1500 + GOLEM.sink * 1000 + 1); assert.equal(g.golems.length, 1, 'one sank, its twin is still up');
  assert.equal(g.raiseGolem({ x: 15, y: 15 }, 3000), false, 'not while the other is up');
  g.golems[0].sinkAt = 3000; g.tickGolem(3000 + GOLEM.sink * 1000 + 1); assert.equal(g.golems.length, 0); assert.equal(g.golem, null);
  assert.equal(g.raiseGolem({ x: 15, y: 15 }, 4000), true); assert.equal(g.golems.length, 2);
});

test('a wall beside the blow: that golem rises on the blow itself', () => {
  const g = arena(); g.quandrixOpen = (x) => x > 12.5; assert.equal(g.raiseGolem({ x: 12.5, y: 10.45 }, 1000), true);
  assert.equal(g.golems[0].x, 12.5); assert.equal(g.golems[1].x, 12.5 + GOLEM.offset);
});

test('pause and resume mid-punch: both golems hold, then finish their three punches each; a new area drops both', () => {
  assert.deepEqual(GAME_LIST_CLOCKS.golems, ['start', 'nextAt', 'sinkAt', 'punchAt']);
  const g = arena(); g.fireSecondary(1000, { x: 1, y: 0 }); const [a, b] = g.golems;
  let t = 1000; while (a.punches === GOLEM.punches || b.punches === GOLEM.punches) { t += 20; g.update(.02, idle, t); }
  const snap = [a.punches, b.punches, a.nextAt, b.nextAt, a.punchAt, b.punchAt], pose = golemPresentation(a, t);
  g.setPaused(true, t); for (let i = 0; i < 50; i++) g.update(.02, idle, t + 1000 * i); g.setPaused(false, t + 60000);
  const d = 60000; assert.deepEqual([a.punches, b.punches], snap.slice(0, 2), 'nothing punched while paused');
  assert.deepEqual([a.nextAt, b.nextAt, a.punchAt, b.punchAt], snap.slice(2).map((v) => v + d), 'their clocks moved with the pause');
  assert.deepEqual(golemPresentation(a, t + d), pose, 'the fist resumes mid-motion');
  const r = play(g, t + d, 4000); assert.equal(a.punches, 0); assert.equal(b.punches, 0); assert.equal(g.golems.length, 0); assert.ok(r.dealt > 0);
  const h = arena(); h.fireSecondary(1000, { x: 1, y: 0 }); h.golems.forEach((q) => { q.where = 'elsewhere:0'; }); h.tickGolem(1500); assert.equal(h.golems.length, 0);
});

test('exact resume: the golems are runtime only (as the one golem was), and an old single golem finishes alone', () => {
  const g = arena(); g.fireSecondary(1000, { x: 1, y: 0 }); let t = 1000; while (!g.golems[0].punchAt) { t += 20; g.update(.02, idle, t); }
  const raw = JSON.parse(JSON.stringify(g.exportSnapshot(t))); assert.ok(!JSON.stringify(raw).includes('"golems"'), 'not in the save');
  const back = new Game(migrateSave(raw), 200000); assert.equal(back.golem, undefined); assert.equal(back.golems, undefined); assert.equal(back.save.schemaVersion ?? 14, 14);
  const h = arena(); h.golem = { x: 12, y: 10.45, start: 1000, nextAt: 1350, punches: 6, targetId: null, sinkAt: null, face: 1, where: `${h.area}:${h.areaId()}` };
  assert.equal(h.golems.length, 1); const r = play(h, 1000, 4000); assert.equal(r.punches, 6, 'an old single golem keeps its own six'); assert.equal(h.golem, null);
});

test('both are drawn: two captured actors in Close View, two bodies in the standard view, reduced motion too', () => {
  const g = arena(); g.fireSecondary(1000, { x: 1, y: 0 }); g.lastUpdateNow = 1000 + 320 + 500;
  const ctx = (log) => new Proxy({}, { get: (o, k) => k in o ? o[k] : (...args) => log.push(k), set: (o, k, v) => (o[k] = v, true) });
  const bodies = []; drawToolForms(ctx([]), g, (q) => [q.x * 32, q.y * 32], 32, 0, { now: g.lastUpdateNow, captureActor: (q) => (bodies.push(q), true) });
  assert.deepEqual(bodies.map((q) => q.source), g.golems); assert.ok(bodies.every((q) => q.sample(g.lastUpdateNow).kind === 'corridorGolem'));
  const flat = []; drawToolForms(ctx(flat), g, (q) => [q.x * 32, q.y * 32], 32, 0); assert.equal(flat.filter((k) => k === 'clip').length, 2, 'two bodies, each clipped at the floor');
  g.presentation = { ...(g.presentation || {}), reduceMotion: true, effectiveQuality: 'low' }; const still = []; drawToolForms(ctx(still), g, (q) => [q.x * 32, q.y * 32], 32, 0); assert.equal(still.filter((k) => k === 'clip').length, 2);
});

test('60 s of a hammer every frame with every cooldown wiped: at most two golems, no NaN, effects bounded', () => {
  const g = arena(true, [[12, 10], [12.6, 10.8], [11.6, 9.2], [13, 11]]); let t = 1000, most = 0, fx = 0;
  for (let i = 0; i < 3000; i++) {
    t += 20; g.toolReadyAt = 0; g.golemReadyAt = 0; g.hammerfallStartup = null; g.fireSecondary(t, { x: 1, y: 0 }); g.update(.02, idle, t);
    most = Math.max(most, g.golems?.length || 0); fx = Math.max(fx, g.effects.length);
    for (const q of g.golems || []) assert.ok([q.x, q.y, q.nextAt, q.start, q.punches].every(Number.isFinite));
    for (const e of g.enemies) { e.hp = 1e7; e.dead = false; e.x = e.home[0]; e.y = e.home[1]; }
  }
  assert.equal(most, 2); assert.ok(fx < 400, `effects ${fx}`);
});
