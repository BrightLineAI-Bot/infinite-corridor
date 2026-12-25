// The Ascetic's Headdress tuning (Tim, 2026-12-02): (1) the Viscera gauge is kept when she swaps weapons or presets; (2) the
// flat bonus is there only while the Headdress is worn, never lingering after it is taken off; (3) a higher-power Headdress
// (its forged ranks) lifts the bonus a little: ASCETIC.bonus at rank 0, evenly to ASCETIC.power.top at ASCETIC.power.ranks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ASCETIC, asceticItem, asceticBonus, asceticGauge, groundOn, restoreAscetic, savedAscetic, tickAscetic } from '../src/ascetic-headdress.ts';
import { vulnScale } from '../src/hit-cast-passives.ts';
import { freshSave } from '../src/types.ts';
import { Game, gearReadout } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { ensurePresetGear, swapPreset } from '../src/build-presets.ts';
import { REFINEMENT } from '../src/items.ts';

const DT = .02, SALVAGE = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 6, basePower: 6, upgradeRank: 0, property: 'steady' };
const TILES = () => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false }));
function arena(rank = 0) {
  const s: any = freshSave(); s.seed = 'ASCETIC-TUNING'; s.level = 30; s.stats = { Might: 6, Finesse: 4, Focus: 16, Vigor: 4, Resolve: 2 };
  const w = asceticItem(s, 0); s.equipment.primary = { ...w, upgradeRank: rank, power: w.basePower + rank };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s);
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: TILES() };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 });
  g.enemies = [Object.assign(createCombatant('rootBrute', 11.2, 10), { id: 'foe-0', hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro: true, unique: true })];
  return { s, g, clock: { t: 1000 } };
}
const noInput = (preset = false) => { let p = preset; return { state: { x: 0, y: 0 }, consume: (k: string) => { if (k === 'preset' && p) { p = false; return true; } return false; }, held: () => false, reset() {} }; };
const frame = (g: any, clock: any, preset = false) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, noInput(preset), clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9;

test('the gauge is kept through a weapon swap and back (Tim, 2026-12-02); the ground ends with the swap, as before', () => {
  const { s, g, clock } = arena(); idle(g, clock, 2); g.ascetic.gauge = .63;
  const head = s.equipment.primary; s.equipment.primary = SALVAGE; idle(g, clock, 300);
  assert.equal(asceticGauge(g), .63, 'held unchanged while another weapon is in hand');
  assert.equal(savedAscetic(g).gauge, .63, 'and saved so: a reload with the other weapon keeps it');
  s.equipment.primary = head; frame(g, clock); assert.ok(near(asceticGauge(g), .63) || asceticGauge(g) > .63, 'back on: it carries on from where it was');
  // a ground under way ends when it is taken off, and the gauge then restarts empty (unchanged behaviour)
  restoreAscetic(g, { v: 1, gauge: 0, rate: 1000, rateW: 1, calm: 0, fighting: true, waves: 1, zone: { where: g.ascetic.where, x: 10, y: 10, left: 6, snap: 1000, eruptT: 0, seed: 1, n: 0 } });
  assert.ok(groundOn(g)); s.equipment.primary = SALVAGE; frame(g, clock); assert.ok(!groundOn(g), 'taken off: the ground ends');
});

test('the gauge is kept through a preset switch that swaps the weapon, there and back', () => {
  const { s, g, clock } = arena(); idle(g, clock, 2); g.ascetic.gauge = .81;
  ensurePresetGear(s); s.presetGear[1].primary = { ...SALVAGE };
  frame(g, clock, true); assert.equal(s.equipment.primary.id, SALVAGE.id, 'preset 2 swapped its weapon in'); assert.equal(s.presetGear[0].primary.property, ASCETIC.property, 'the Headdress waits for preset 1');
  idle(g, clock, 200); assert.equal(asceticGauge(g), .81, 'kept while preset 2 is in use');
  swapPreset(s); assert.equal(s.equipment.primary.property, ASCETIC.property, 'preset 1 again: the Headdress in hand');
  frame(g, clock); assert.ok(asceticGauge(g) >= .81, `kept: ${asceticGauge(g)}`);
});

test('the bonus is there only while the Headdress is worn: gone the moment it is taken off, with no linger', () => {
  const { s, g, clock } = arena(); idle(g, clock, 3); const e = g.enemies[0], head = s.equipment.primary;
  assert.ok(near(vulnScale(e, clock.t), 1 + ASCETIC.bonus + ASCETIC.charge.top * asceticGauge(g)), 'worn: +5% (and the gauge bonus, 2026-12-24)');
  s.equipment.primary = SALVAGE; assert.equal(vulnScale(e, clock.t), 1, 'taken off: at once, before another frame runs');
  idle(g, clock, 3); assert.equal(vulnScale(e, clock.t), 1, 'and after');
  ensurePresetGear(s); s.equipment.primary = head; s.presetGear[1].primary = { ...SALVAGE }; frame(g, clock); assert.ok(near(vulnScale(e, clock.t), 1 + ASCETIC.bonus + ASCETIC.charge.top * asceticGauge(g)), 'worn again: back');
  swapPreset(s); assert.equal(vulnScale(e, clock.t), 1, 'a preset switch that takes it off: gone at once too');
  // a lone tick with it off never marks a foe
  const s2: any = freshSave(), g2: any = { save: s2, enemies: [e], player: { x: 10, y: 10, hp: 10 }, map: g.map, area: 'dungeon' };
  tickAscetic(g2, DT, clock.t); assert.equal(vulnScale(e, clock.t), 1);
});

test('power: the forged ranks lift the bonus +5% at rank 0, +8% at 10, +15% at the refinement cap (Tim 2026-12-25), never past it; card and readout follow', () => {
  const P = ASCETIC.power; assert.ok(Object.isFrozen(P)); assert.deepEqual([ASCETIC.bonus, P.top, P.ranks], [.05, .15, 20]); assert.equal(P.ranks, REFINEMENT.max, 'the top at the refinement cap');
  const at = (rank: number) => asceticBonus({ ...asceticItem(freshSave(), 0), upgradeRank: rank });
  assert.equal(at(0), .05); assert.ok(near(at(5), .065)); assert.ok(near(at(10), .08)); assert.ok(near(at(15), .115)); assert.ok(near(at(20), .15)); assert.ok(near(at(40), .15), 'capped');
  assert.equal(at(-3), .05); assert.equal(at(NaN as any), .05); assert.equal(asceticBonus(SALVAGE), 0); assert.equal(asceticBonus(null), 0);
  for (let r = 1; r <= 20; r++) assert.ok(at(r) > at(r - 1), 'rises with every rank');
  for (const [rank, want] of [[0, .05], [10, .08], [20, .15]] as [number, number][]) {
    const { s, g, clock } = arena(rank); idle(g, clock, 3); assert.ok(near(vulnScale(g.enemies[0], clock.t), 1 + want + ASCETIC.charge.top * asceticGauge(g)), `rank ${rank}: ${vulnScale(g.enemies[0], clock.t)}`);
    const row = gearReadout(s, 'primary').find((q: any) => q.id === 'bonus'); assert.equal(row.value, Math.round(want * 1000) / 10); assert.ok(row.text.startsWith(`+${Math.round(want * 1000) / 10}%`), row.text);
  }
});
