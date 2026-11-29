// Shatterpoint during poise breaks (Tim, 2026-11-29): a boss or world beast whose poise is broken (monster-pack.ts bossPoise sets
// `poiseBreak` 1..0 while it is down; the Gate Revenant's own break runs `gateBroken`) counts as staggered, so Shatterpoint's +40%
// lands on it then, and only then. Ordinary staggers and flinches are read as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { SHATTERPOINT, staggered } from '../src/hit-cast-passives.ts';
import { tuneWorldBeast, WORLD_BEASTS } from '../src/world-beasts.ts';

function arena(fields = ['shatterpoint']) {
  const s = freshSave(); s.seed = 'SHATTER-POISE'; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s);
  s.lattice.extra.passive = 3; s.lattice.passives = fields.map((id) => `field:${id}`);
  const g = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: 100, stamina: 0 }); s.maxHp = 100; s.lastAim = { x: 1, y: 0 };
  const beast = Object.assign(tuneWorldBeast(createCombatant(WORLD_BEASTS.crimsonTyrant.kind, 12, 10, true, []), s, 'crimsonTyrant'), { id: 'beast', hp: 1e7, maxHp: 1e7, damage: 0 });
  const brute = Object.assign(createCombatant('rootBrute', 12, 11), { id: 'brute', hp: 50000, maxHp: 50000, damage: 0, cooldown: 99 });
  g.enemies = [beast, brute]; return { s, g, beast, brute };
}
const extra = (g, e, actual, now, src = 'melee') => { const b = e.hp; g.landHit(e, actual, now, src); return b - e.hp; };

test('a world beast in a poise break takes Shatterpoint\'s +40%; outside the break it does not', () => {
  const { g, beast } = arena();
  assert.equal(beast.boss, true);
  beast.poiseBreak = 0; assert.equal(extra(g, beast, 100, 1000), 0, 'not broken');
  beast.poiseBreak = .6; assert.equal(extra(g, beast, 100, 1100), 100 * SHATTERPOINT.bonus, 'broken: +40%');
  assert.equal(extra(g, beast, 100, 1150, null), 100 * SHATTERPOINT.bonus, 'any hit during the break, not only melee');
  beast.poiseBreak = 0; assert.equal(extra(g, beast, 100, 1200), 0, 'the break is over');
});

test('the Gate Revenant\'s own poise break counts too', () => {
  const { g, brute } = arena(); const rev = Object.assign(brute, { gatePredator: true });
  rev.gateBroken = 0; assert.equal(extra(g, rev, 100, 1000), 0);
  rev.gateBroken = 1.2; assert.equal(extra(g, rev, 100, 1100), 40);
  rev.gateBroken = 0; assert.equal(extra(g, rev, 100, 1200), 0);
});

test('ordinary staggers and flinches are read as before, and nothing is added without Shatterpoint', () => {
  const { g, brute } = arena();
  brute.hitStun = .22; assert.equal(extra(g, brute, 100, 1000), 0, 'a swing\'s own flinch');
  brute.hitStun = .5; assert.equal(extra(g, brute, 100, 1100), 40, 'a hard stagger');
  brute.hitStun = 0; Object.defineProperty(brute, 'bhv', { value: { stagger: .3 }, writable: true, configurable: true, enumerable: false }); assert.equal(extra(g, brute, 100, 1200, null), 40, 'an ordinary poise break');
  brute.bhv.stagger = 0; assert.equal(extra(g, brute, 100, 1300), 0);
  assert.equal(staggered({}), false); assert.equal(staggered({ poiseBreak: .01 }), true); assert.equal(staggered({ poiseBreak: 0, gateBroken: 0, hitStun: .29 }), false);
  const off = arena([]); off.beast.poiseBreak = 1; assert.equal(extra(off.g, off.beast, 100, 1000), 0, 'no Shatterpoint, no bonus');
});
