// The Rampart Staff's Stonewake fissures (Tim, 2026-12-19): up to three on the ground at once (RAMPART_STAFF.stonewake.fissure.max,
// a fixed pool of three); a fourth replaces the oldest; each keeps its own duration.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { RAMPART_STAFF as R, liveRampart, rampartState } from '../src/rampart-staff.ts';
import { RAMPART_ITEM } from '../src/items.ts';

function arena() {
  const s = freshSave(); s.seed = 'FISSURE-TEST'; s.level = 40; s.stats = { Might: 1, Finesse: 1, Focus: 11, Vigor: 11, Resolve: 21 };
  s.equipment.primary = { id: RAMPART_ITEM.key, name: RAMPART_ITEM.name, slot: 'primary', power: 47, basePower: 47, upgradeRank: 0, property: RAMPART_ITEM.property, tier: 'rare', affixes: [] };
  s.maxHp = characterStats(s).maxHp; s.hp = s.maxHp;
  const g = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: s.maxHp }); s.lastAim = { x: 1, y: 0 }; g.enemies = [];
  const e = Object.assign(createCombatant('rootBrute', 12, 10), { id: 'f', hp: 1e9, maxHp: 1e9, damage: 0 }); g.enemies.push(e);
  return { g, clock: { now: 1000 } };
}
const step = (g, clock, dt = .02) => g.update(dt, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, aimDrag: () => null }, clock.now += dt * 1000);

test('Stonewake fissures: at most three at once, a fourth replaces the oldest, durations unchanged', () => {
  const F = R.stonewake.fissure; assert.equal(F.max, 3); assert.equal(R.pools.fissures, F.max); assert.ok(Object.isFrozen(F));
  const { g, clock } = arena(); rampartState(g); assert.equal(g.rampart.fissures.length, F.max, 'a fixed pool of three');
  const slam = () => { g.rampart.cd.stonewake = 0; g.rampart.ballast = 0; g.player.facing = 'right'; assert.equal(g.rampartRelease(clock.now, 2.5), true); };
  slam(); const first = g.rampart.fissures.find((q) => q.on); for (let i = 0; i < 10; i++) step(g, clock); // .2 s apart
  slam(); for (let i = 0; i < 10; i++) step(g, clock); slam(); for (let i = 0; i < 10; i++) step(g, clock);
  assert.equal(liveRampart(g).fissures, 3, 'three on the ground');
  assert.ok(g.rampart.fissures.every((q) => q.left > 0 && q.left <= F.seconds), 'each within its own duration');
  const ages = g.rampart.fissures.map((q) => q.born), oldest = Math.min(...ages);
  assert.equal(first.born, oldest, 'the first slam is the oldest');
  slam(); assert.equal(liveRampart(g).fissures, 3, 'a fourth: still three'); assert.ok(first.born > Math.max(...ages.filter((b) => b !== oldest)), 'the oldest slot was the one replaced');
  assert.ok(Math.abs(first.left - F.seconds) < 1e-9, 'the new one runs its whole duration');
  for (let t = 0; t < F.seconds + .3; t += .02) { step(g, clock); assert.ok(liveRampart(g).fissures <= F.max); }
  assert.equal(liveRampart(g).fissures, 0, 'each ends on its own clock');
});
