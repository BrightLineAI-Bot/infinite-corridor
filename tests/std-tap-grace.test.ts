// Tim, 2026-11-30: Standard View gets Close View's early-press grace (ACTION_MOTION.attackBufferMs), so a tap just inside the
// weapon's cadence is kept and swung when the weapon is ready, and counts toward a weapon art's presses. One slot, never sooner
// than the cadence; the Iron Fists keep their own gate. Driven through Game.update with a button-like input.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, PRIMARY_PRESS } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { ACTION_MOTION } from '../src/action-motion.ts';

const WEAPONS = {
  'verge-cleaver': () => ({ id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 10, property: 'impact', tier: 'rare', affixes: [] }),
  'cinder-pike': () => ({ id: 'primary-cinder-pike', name: 'Cinder Pike', slot: 'primary', power: 10, property: 'reach', tier: 'rare', affixes: [] }),
  'fourfold-daggers': () => ({ id: 'primary-fd-test', name: 'Fourfold Daggers', slot: 'primary', power: 10, property: 'paired', tier: 'rare', affixes: [] }),
  'iron-fists': () => ({ id: 'primary-if-test', name: 'Iron Fists', slot: 'primary', power: 10, property: 'brawler', tier: 'rare', affixes: [] }),
  'salvage-blade': () => ({ id: 'primary-sb-test', name: 'Salvage Blade', slot: 'primary', power: 10, property: 'steady', tier: 'rare', affixes: [] }),
  'drivers-whip': () => ({ id: 'primary-dw-test', name: "Driver's Whip", slot: 'primary', power: 10, property: 'lash', tier: 'rare', affixes: [] }),
};
const ART_OF = { 'verge-cleaver': 'lava-slash', 'fourfold-daggers': 'blade-stream', 'cinder-pike': 'cinder-javelin', 'iron-fists': 'ki-blast', 'salvage-blade': 'transpose', 'drivers-whip': 'breach' };
const FPS = 60, frames = (ms) => Math.max(1, Math.round(ms * FPS / 1000));
function arena(weapon) {
  const s = freshSave(); s.seed = 'STD-TAP-GRACE'; const g = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 });
  s.level = 15; s.equipment.primary = WEAPONS[weapon](); s.lastAim = { x: 1, y: 0 };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = [`field:${ART_OF[weapon]}`];
  g.enemies = [Object.assign(createCombatant('ashling', 11.2, 10), { id: 'foe', hp: 1e6, maxHp: 1e6, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] })];
  assert.equal(g.closeViewActionEligible(), false, 'Standard View');
  const ctl = { t: 1000, press: false, hold: false }, swings = [];
  const input = { state: { x: 0, y: 0 }, consume: (k) => { if (k === 'attack' && ctl.press) { ctl.press = false; return true; } return false; }, held: (k) => k === 'attack' && ctl.hold, reset: () => {} };
  const own = g.primaryAttack.bind(g); g.primaryAttack = (...a) => { const before = g.player.meleeStrike, r = own(...a); if (g.player.meleeStrike !== before) swings.push(a[0]); return r; };
  const step = (n) => { for (let i = 0; i < n; i++) { g.player.invulnerableUntil = ctl.t + 1e6; g.update(1 / FPS, input, ctl.t); ctl.t += 1000 / FPS; } };
  const tap = (gapMs, downMs = 60) => { ctl.press = true; ctl.hold = true; step(frames(downMs)); ctl.hold = false; step(frames(gapMs - downMs)); };
  return { g, s, ctl, step, tap, swings };
}

test('the grace is Close View\'s own constant, in every view', () => {
  assert.equal(ACTION_MOTION.attackBufferMs, 120); assert.equal(PRIMARY_PRESS.ms, 420);
  const { g } = arena('salvage-blade'); assert.equal(g.attackBufferEligible(1000), true); assert.equal(g.closeViewAttackBufferEligible(1000), false, 'the Close View gate itself is unchanged');
});

for (const weapon of Object.keys(WEAPONS)) {
  for (const gapMs of weapon === 'verge-cleaver' ? [400] : [360, 400]) { // the Cleaver's weighted swing keeps its own chain buffer (melee-swing.ts)
    test(`${weapon}: three released taps ${gapMs} ms apart in Standard View all count and arm the art`, () => {
      const { g, tap, step } = arena(weapon);
      for (let i = 0; i < 3; i++) tap(gapMs); step(frames(500));
      assert.equal(g.weaponArts?.armed, true, `${weapon}: armed (presses ${g.weaponArts?.presses})`);
    });
  }
}

test('a Salvage Blade press 110 ms early is buffered and swings once, exactly when the weapon is ready', () => {
  const { g, ctl, step, swings } = arena('salvage-blade');
  ctl.press = true; step(1); const ready = g.player.attackReadyAt; assert.equal(swings.length, 1);
  while (ctl.t < ready - 110) step(1);
  ctl.press = true; step(1); assert.ok(g.attackBufferUntil > 0, 'buffered'); assert.equal(swings.length, 1, 'not sooner');
  step(frames(300)); assert.equal(swings.length, 2); assert.ok(swings[1] >= ready && swings[1] < ready + 1000 / FPS + 1e-6, `at the ready frame (${swings[1]} vs ${ready})`);
  assert.equal(g.weaponArts.presses, 2, 'and counted');
});

test('a press earlier than the grace still vanishes (tap, not held)', () => {
  const { g, ctl, step, swings } = arena('salvage-blade');
  ctl.press = true; step(1); const ready = g.player.attackReadyAt;
  while (ctl.t < ready - 200) step(1);
  ctl.press = true; step(1); assert.equal(g.attackBufferUntil, 0); step(frames(600)); assert.equal(swings.length, 1);
});

test('mashing buffers at most one press, and swings never come faster than the cadence', () => {
  const { g, ctl, step, swings } = arena('salvage-blade');
  for (let i = 0; i < 4 * FPS; i++) { ctl.press = true; step(1); assert.ok(g.attackBufferUntil === 0 || g.attackBufferUntil <= ctl.t + ACTION_MOTION.attackBufferMs + 1e-6, 'one slot, never stretched'); }
  ctl.press = false; step(frames(1000));
  for (let i = 1; i < swings.length; i++) assert.ok(swings[i] - swings[i - 1] >= PRIMARY_PRESS.ms - 1e-6, `gap ${swings[i] - swings[i - 1]}`);
  assert.ok(swings.length <= Math.floor((4000 + 1000) / PRIMARY_PRESS.ms) + 1, `bounded (${swings.length})`);
  const after = swings.length; step(frames(2000)); assert.equal(swings.length, after, 'nothing left queued');
});

test('swing timing unchanged: unhurried taps swing at their own press', () => {
  const { swings, tap } = arena('salvage-blade');
  for (let i = 0; i < 3; i++) tap(600);
  assert.equal(swings.length, 3); assert.ok(Math.abs(swings[1] - swings[0] - 600) < 20 && Math.abs(swings[2] - swings[1] - 600) < 20);
});
