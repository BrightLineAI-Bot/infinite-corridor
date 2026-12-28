import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.ts';
import { migrateSave } from '../src/types.ts';
import { moonbeamItem } from '../src/moonbeam-find.ts';
import { MOONBEAM, moonbeamState, moonbeamCounterOpen } from '../src/moonbeam.ts';
import { encumberTierOf } from '../src/hit-cast-passives.ts';
import { TOOL_FORM_KEYS } from '../src/lattice-fields.ts';
import { awakenedText } from '../src/constellation.ts';
import { createLabFixture } from '../src/proving-ground-labs.ts';
import { arena, run, frame } from './gourd-helpers.ts';

function room(options = {}) {
  const r = arena({ foeAt: 1.3, hp: 500, ...options });
  r.s.equipment.primary = { ...moonbeamItem(r.s), awakened: { resonance: 'wildfire', version: 1 } };
  r.g.player.attackReadyAt = 0;
  return r;
}

test('real primary dispatcher delays rapier contact, builds moon and inherently Encumbers', () => {
  const { g, s, clock } = room();
  const hp = g.enemies[0].hp;
  g.primaryAttack(clock.t, { x: 1, y: 0 });
  assert.equal(g.enemies[0].hp, hp, 'windup precedes contact');
  assert.equal(g.player.attackVisual?.weaponKind, 'moonbeam');
  run(g, clock, 150);
  assert.ok(g.enemies[0].hp < hp);
  assert.ok(s.moonbeam.gauge > 0);
  for (let i = 0; i < 3; i++) { run(g, clock, 350); g.primaryAttack(clock.t, { x: 1, y: 0 }); run(g, clock, 150); }
  assert.ok(encumberTierOf(g.enemies[0]) > 0, 'ordinary rapier hits use the real Encumbered threshold');
});

test('real input fully charges into ten uses, and tenth delayed cut stays empowered', () => {
  const { g, s, clock } = room(); s.moonbeam.gauge = 100;
  frame(g, clock, 'attack', 'attack'); run(g, clock, 1500, 'attack'); frame(g, clock);
  assert.equal(s.moonbeam.uses, 10); assert.equal(s.moonbeam.gauge, 0);
  s.moonbeam.uses = 1; run(g, clock, 800);
  g.primaryAttack(clock.t, { x: 1, y: 0 });
  assert.equal(s.moonbeam.uses, 1, 'nothing is spent before contact');
  assert.equal(g.player.attackVisual.moonbeamForm, 'empowered');
  run(g, clock, 250);
  assert.equal(s.moonbeam.uses, 0, 'the landed tenth cut spent the last use');
  assert.ok(g.moonbeam.shots.some((q) => q.on && q.a.form === 'great'));
});

test('real dodge interrupts a held stance without releasing an auger', () => {
  const { g, clock } = room(); frame(g, clock, 'attack', 'attack'); run(g, clock, 1500, 'attack');
  assert.ok(moonbeamCounterOpen(g));
  g.player.dodgeUntil = clock.t + 300;
  frame(g, clock, null, 'attack');
  assert.equal(moonbeamCounterOpen(g), false);
  assert.ok(!g.moonbeam.shots.some((q) => q.on && q.kind === 'auger'));
});

test('committed Moonbeam effects cannot borrow another weapon glyphs or moon resources', () => {
  const { g, s, clock } = room(); s.moonbeam.uses = 1;
  g.primaryAttack(clock.t, { x: 1, y: 0 }); run(g, clock, 250);
  const prior = structuredClone(s.moonbeam);
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 999, property: 'steady', glyphs: ['leech'] };
  const hp = g.player.hp = 20;
  run(g, clock, 500);
  assert.equal(s.moonbeam.uses, prior.uses); assert.equal(s.moonbeam.gauge, prior.gauge);
  assert.equal(g.player.hp, hp, 'a swapped-in Leech cannot heal from the old crescent');
});

test('additive unknown future action records survive a real Game snapshot', () => {
  const { g, s, clock } = room();
  s.session.playerRuntime.moonbeam = { v: 77, opaque: { future: true } };
  const copy = g.exportSnapshot(clock.t);
  assert.deepEqual(copy.session.playerRuntime.moonbeam, { v: 77, opaque: { future: true } });
  const restored = new Game(migrateSave(structuredClone(copy)), 9000);
  assert.deepEqual(restored.exportSnapshot(9000).session.playerRuntime.moonbeam, copy.session.playerRuntime.moonbeam);
});

test('Moonbeam own awakening and Rephrase are visible without generic crescent claims', () => {
  const { s } = room();
  assert.ok(TOOL_FORM_KEYS.includes('field:rephrase'));
  assert.match(awakenedText(s.equipment.primary), /Moonbeam/);
  assert.doesNotMatch(awakenedText(s.equipment.primary), /every third swing/);
});

test('real multilevel floor transitions discard old-floor Moonbeam effects', () => {
  const { g, s, clock } = room();
  g.map.multiLevel = true; s.session.activeDungeonLevelId = 'one'; s.moonbeam.uses = 2;
  g.primaryAttack(clock.t, { x: 1, y: 0 }); run(g, clock, 250);
  assert.ok(g.moonbeam.shots.some((q) => q.on));
  s.session.activeDungeonLevelId = 'two'; frame(g, clock);
  assert.ok(!g.moonbeam.shots.some((q) => q.on));
  assert.equal(s.moonbeam.uses, 1);
});

test('same-room death clears live Moonbeam actions without restoring spent uses; the uses left empty (DEATH_EMPTIES)', () => {
  const { g, s, clock } = room(); s.moonbeam.uses = 2;
  g.primaryAttack(clock.t, { x: 1, y: 0 }); run(g, clock, 250);
  assert.ok(g.moonbeam.shots.some((q) => q.on));
  g.map.pentFinale = true; g.player.hp = 0;
  g.resolveDeath(clock.t, { state: { x: 0, y: 0 }, consume: () => false, held: () => false });
  assert.ok(!g.moonbeam.shots.some((q) => q.on));
  assert.equal(g.moonbeam.hold, null); assert.equal(g.moonbeam.action, null);
  assert.equal(s.moonbeam.uses, 0); // was 1 (spent uses never restored); Tim, 2026-12-28: a death now empties the rest too
});

test('the actual projectile damage path counters an otherwise lethal hit', () => {
  const { g, clock } = room();
  frame(g, clock, 'attack', 'attack'); run(g, clock, 1500, 'attack');
  assert.ok(moonbeamCounterOpen(g));
  g.player.hp = 1; g.player.invulnerableUntil = 0;
  g.projectiles.push({ id: 'moonbeam-lethal-counter', x: g.player.x + .5, y: g.player.y + .45, dx: 1, dy: 0, speed: .1, life: 1, age: 0, damage: 10000, hostile: true, hits: {}, path: 'straight' });
  g.update(1 / 60, { state: { x: 0, y: 0 }, consume: () => false, held: (key) => key === 'attack' }, clock.t);
  assert.equal(g.player.hp, 1, 'combat hit was negated before death resolution');
  assert.equal(g.moonbeam.hold, null, 'counter consumed exactly once');
  assert.ok(g.moonbeam.queue.some((q) => q.on && q.what === 'counter'));
});

test('the five Moonbeam labs use real isolated gear and canonical admission', () => {
  for (const scenario of ['moonbeam-rapier', 'moonbeam-transform', 'moonbeam-moon-phase', 'moonbeam-counter', 'moonbeam-rephrase']) {
    const f = createLabFixture({ lab: 'moonbeam', scenario, now: 1000 });
    assert.equal(f.save.equipment.primary.id, 'primary-moonbeam');
    assert.equal(f.game.moonbeamEquipped(), true);
    assert.equal(f.save.moonbeam.uses, scenario === 'moonbeam-moon-phase' ? MOONBEAM.uses : 0);
    assert.equal(f.save.moonbeam.gauge, scenario === 'moonbeam-transform' ? 100 : 0);
    assert.equal(moonbeamState(f.game).v, 1);
  }
});
