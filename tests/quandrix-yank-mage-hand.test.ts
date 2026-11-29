// The Quandrix Staff's awakened slam yanks only with Mage's Hand held (Tim, 2026-11-29). Without it the awakened hold keeps its
// ticks, its perfect burst and the recall of the other hands, and pulls nothing; with Mage's Hand it is as before (the suction cup,
// which draws foes in). quandrix-staff.ts QUANDRIX.slam.yankMageHand, slamYanks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { QUANDRIX_STAFF } from '../src/items.ts';
import { QUANDRIX, slamYanks, holdMode } from '../src/quandrix-staff.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { awakenedText } from '../src/constellation.ts';

const KEY = `field:${QUANDRIX.passive}`;
function arena(mageHand: boolean) {
  const s: any = freshSave(); s.seed = 'QS-YANK'; s.level = 15; s.stats = { ...s.stats, Focus: 11 };
  s.equipment.primary = { id: 'primary-qs-yank', name: QUANDRIX_STAFF.name, slot: 'primary', power: 15, basePower: 15, upgradeRank: 0, property: QUANDRIX_STAFF.property, tier: 'rare', affixes: [], awakened: { resonance: 'x', version: 1 } };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = mageHand ? [KEY] : [];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = [[2.6, 0], [0, 2.8], [-2.4, -1]].map(([fx, fy], i) => Object.assign(createCombatant('ashling', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e6, maxHp: 1e6, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return g;
}
const frame = (g: any, t: number, held: boolean) => { g.player.invulnerableUntil = t + 1e6; g.update(.02, { state: { x: 0, y: 0 }, consume: () => false, held: (k: string) => k === 'attack' && held }, t); };
const press = (g: any, t: number) => { g.attackAction = 'attack'; try { return g.primaryAttack(t, { x: 1, y: 0 }); } finally { g.attackAction = null; } };
function hold(g: any) { let t = 1000; g.player.attackReadyAt = 0; press(g, t); for (let i = 0; i < 40 && !g.quandrix.hold.on; i++) { frame(g, t, true); t += 20; } assert.ok(g.quandrix.hold.on); return t; }
const near = (g: any) => { const p = g.player; return g.enemies.map((e: any) => Math.hypot(e.x - p.x, e.y - p.y)); };

test('the rule is data, and the yank reads it', () => {
  assert.equal(QUANDRIX.slam.yankMageHand, true);
  assert.equal(slamYanks(arena(false)), false); assert.equal(slamYanks(arena(true)), true);
  assert.equal(holdMode(arena(false)), 'slam'); assert.equal(holdMode(arena(true)), 'suction', 'with Mage\'s Hand the awakened hold is the suction cup, as before');
});

test('without Mage\'s Hand the awakened slam pulls nothing but still strikes and bursts', () => {
  const g = arena(false), before = g.enemies.map((e: any) => [e.x, e.y]); let t = hold(g);   for (let i = 0; i < 50; i++) { frame(g, t, true); t += 20; }
  g.enemies.forEach((e: any, i: number) => assert.ok(Math.hypot(e.x - before[i][0], e.y - before[i][1]) < .05, `${e.id} stays`));
  assert.equal(g.quandrix.hold.yanks, false);
  for (let i = 0; i < 150; i++) { frame(g, t, false); t += 20; } assert.equal(g.quandrix.hold.on, false, 'it bursts');
});

test('with Mage\'s Hand the hold drags foes in as before', () => {
  const g = arena(true), d0 = near(g); let t = hold(g); for (let i = 0; i < 60; i++) { frame(g, t, true); t += 20; }
  const d1 = near(g); assert.ok(d1.some((d: number, i: number) => d < d0[i] - .5), `drawn in (${d0.map((x: number) => x.toFixed(1))} -> ${d1.map((x: number) => x.toFixed(1))})`);
});

test('the awakened staff\'s text says the pull comes with Mage\'s Hand', () => {
  const text = awakenedText(arena(false).save.equipment.primary); assert.match(text, /Mage's Hand/); assert.doesNotMatch(text, /yanking/);
});
