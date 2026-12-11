// The White Mitre's floor state ids (game.ts areaStateId: `overworld:rx:ry:gN:mitre:<floor>`) on a reload and on a death.
// migrateSave (types.ts heldAreaKeys) holds the floor the Wayfarer stands on as the current area: its shots and effects in
// flight are kept and its foes stay whole. A death on a floor keeps that floor's own record and leaves the plain section's alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave, SLIM_FOE } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { ensureCalcine, beginCalcine, advanceTithe, offerSlipPits, advanceSlip, offerSignalPylons, advancePylons, offerTollhouse, advanceToll, offerSeconds, advanceSeconds } from '../src/calcine.ts';
import { bridgeSection } from '../src/sinter.ts';
import { calcineAct } from '../src/calcine-run.ts';

const K = SLIM_FOE.key;
const foe = (id, over = {}) => ({ id, kind: 'ashling', x: 3, y: 4, hp: 20, maxHp: 24, damage: 5, range: 0, boss: false, eliteId: null, eliteName: null, eliteModules: [], eliteVariantModules: [], threatCost: 0, traits: [], variantId: 'ashling:common',
  meleePatterns: [], meleePatternIndex: 0, meleePhase: null, instantStrike: false, cooldown: 0, telegraph: 0, eliteCooldown: 0, dead: false, dungeonRole: null, encounterGroup: null, objectiveId: null, noRewards: false,
  passiveBehavior: null, ambient: false, threatRing: 2, xpMultiplier: 1, ai: { homeX: 3, homeY: 4, phase: 0, facing: 'down', mode: 'patrol', step: 0 }, ...over });
const area = (tag) => ({ encounterVersion: 2, enemies: [foe(`${tag}-1`), foe(`${tag}-2`, { hp: 4 })], objects: {}, projectiles: [{ id: `${tag}-shot`, x: 1, y: 2, vx: 3, vy: 0, life: .5 }], effects: [{ id: `${tag}-ring`, x: 1, y: 2, life: .4, hits: {} }], eliteHazards: [] });

const DONE = { slip: [offerSlipPits, advanceSlip], pylons: [offerSignalPylons, advancePylons], toll: [offerTollhouse, advanceToll], seconds: [offerSeconds, advanceSeconds] };
function inside(seed = 'CAL-0') {
  const s = Object.assign(freshSave(), { seed }); beginCalcine(s, 'wander'); for (const st of ['cages', 'sluice', 'sneak', 'done']) advanceTithe(s, st);
  for (const q of Object.keys(DONE)) { DONE[q][0](s, 'dorcas'); DONE[q][1](s, 'done'); }
  ensureCalcine(s); Object.assign(s.calcine.sinter, { entered: true, face: true, assayer: 'down', seal: true, bridge: true }); ensureCalcine(s);
  const g = new Game(s, 0), B = bridgeSection(seed, s.calcine.bearing); g.snapshotArea(); g.rx = B.rx; g.ry = B.ry; g.loadArea('overworld', false);
  const r = calcineAct(g, g.map.objects.find((o) => o.id === 'sinter:foot'), 'enter'); assert.equal(r.ok, true, r.message); return g;
}

test('migrateSave holds the Mitre floor stood on: its shots and effects are kept and its foes stay whole; other sections are compacted as before', () => {
  const s = freshSave(); s.seed = 'MITRE-IDS'; s.session.rx = 4; s.session.ry = 2; const here = `overworld:4:2:g${s.worldGeneration}`;
  s.session.areas = { [`${here}:mitre:court`]: area('court'), [here]: area('plain'), [`overworld:5:2:g${s.worldGeneration}:mitre:court`]: area('far'), [`overworld:5:2:g${s.worldGeneration}`]: area('away') };
  const m = migrateSave(JSON.parse(JSON.stringify(s))), A = m.session.areas, floor = A[`${here}:mitre:court`];
  assert.deepEqual(floor.projectiles.map((p) => p.id), ['court-shot'], 'the floor\'s shots in flight are kept');
  assert.deepEqual(floor.effects.map((f) => f.id), ['court-ring'], 'and its effects');
  assert.equal(floor.enemies.some((e) => K in e), false, 'its foes are not slimmed');
  assert.equal(A[here].projectiles.length, 1, 'the plain section is held as before'); assert.equal(A[here].enemies.some((e) => K in e), false);
  for (const k of [`overworld:5:2:g${s.worldGeneration}:mitre:court`, `overworld:5:2:g${s.worldGeneration}`]) {
    assert.deepEqual(A[k].projectiles, [], k); assert.deepEqual(A[k].effects, [], k); assert.ok(A[k].enemies.every((e) => K in e), k);
  }
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(m))).session.areas, A, 'idempotent');
});

test('a reload in the game on a Mitre floor keeps that floor\'s shots and effects and its foes whole', () => {
  const g = inside(), id = g.areaStateId(); assert.match(id, /:mitre:foot$/);
  g.projectiles.push({ id: 'mitre-ids-shot', x: 10, y: 10, vx: 2, vy: 0, life: 1 }); g.effects.push({ id: 'mitre-ids-ring', x: 10, y: 10, life: 1, hits: {} });
  g.enemies.push(foe('mitre-ids-foe', { x: 10, y: 10 }));
  const snap = g.exportSnapshot(500), m = migrateSave(JSON.parse(JSON.stringify(snap))), a = m.session.areas[id];
  assert.ok(a, 'the floor\'s record'); assert.ok(a.projectiles.some((p) => p.id === 'mitre-ids-shot')); assert.ok(a.effects.some((f) => f.id === 'mitre-ids-ring'));
  assert.equal(a.enemies.some((e) => K in e), false, 'no foe on the floor stood on is slimmed');
  const r = new Game(m, 900); assert.equal(r.areaStateId(), id); assert.ok(r.projectiles.some((p) => p.id === 'mitre-ids-shot'), 'the shot resumes');
});

test('a death on a Mitre floor keeps that floor\'s own record and leaves the plain section\'s record alone', () => {
  const g = inside(), id = g.areaStateId(), plain = g.areaId(); assert.notEqual(id, plain);
  const sentinel = area('plain'); g.save.session.areas[plain] = structuredClone(sentinel);
  g.enemies.push(foe('mitre-ids-foe', { x: 10, y: 10, hp: 7 }));
  g.player.hp = 0; g.resolveDeath(1000, { reset() {} });
  assert.deepEqual(g.save.session.areas[plain], sentinel, 'the plain section\'s record is untouched');
  const kept = g.save.session.areas[id]; assert.ok(kept, 'the floor\'s record');
  assert.equal(kept.enemies.find((e) => e.id === 'mitre-ids-foe')?.hp, 7, 'the floor keeps its own foes');
  assert.equal(g.player.hp, g.save.maxHp);
});
