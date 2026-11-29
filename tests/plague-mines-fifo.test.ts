// Plague Mines, first in, first burst (Tim, 2026-11-29): with PLAGUE_MINES.max mines out, laying another bursts the oldest (its
// full burst: nova, gas and, awakened, spikes) instead of letting it fizzle, so laying as fast as the cooldown allows cycles a
// stream of bursts. The pools never grow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAGUE_MINES, PLAGUE_GAS, PLAGUE_SPIKES, minesItem, minesOut, gasLive, spikesLive, layMine } from '../src/plague-mines.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';

const DT = .02;
function arena(awake = false, foes: number[][] = [[12, 12]]) {
  const s: any = freshSave(); s.seed = 'MINE-FIFO'; s.level = 20; s.stats = { Might: 1, Finesse: 14, Focus: 1, Vigor: 6, Resolve: 1 };
  s.equipment.secondary = minesItem(s); if (awake) s.equipment.secondary.awakened = { resonance: 'wildfire', version: 1 };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return { g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, clock.t); clock.t += DT * 1000; };

test('a fifth mine bursts the oldest: its nova, its gas and (awakened) its spikes, on its own spot', () => {
  const { g, clock } = arena(true, [[12, 12]]);
  // four out, spread along the row (the foe is far off: none is stepped on)
  const four = [0, 1, 2, 3].map((i) => { g.player.x = 4 + i * 3; return layMine(g, clock.t, { x: 1, y: 0 }, 100, 1, true); });
  const P = g.plagueMines; assert.equal(minesOut(g), PLAGUE_MINES.max); assert.equal(gasLive(g), 0);
  const first = four[0], at = { x: first.x, y: first.y }, seq0 = first.seq;
  // a foe stands on the oldest's spot (moved there now, so it did not step on it)
  const foe = g.enemies[0]; foe.x = at.x - .5; foe.y = at.y - .45; const hp = foe.hp;
  g.player.x = 20; layMine(g, clock.t, { x: 1, y: 0 }, 100, 1, true);
  assert.equal(minesOut(g), PLAGUE_MINES.max, 'still four out');
  assert.ok(!P.mines.some((m: any) => m.on && m.seq === seq0), 'the oldest is gone');
  assert.ok(foe.hp < hp, 'its nova struck the foe on its spot');
  assert.equal(gasLive(g), 1, 'it left its gas'); const cloud = P.gas.find((q: any) => q.on); assert.ok(Math.hypot(cloud.x - at.x, cloud.y - at.y) < 1e-9, 'on its spot');
  assert.equal(spikesLive(g), PLAGUE_SPIKES.count, 'awakened: its spikes');
  assert.ok(P.novas.some((f: any) => f.life > 0 && Math.hypot(f.x - at.x, f.y - at.y) < 1e-9), 'its nova is drawn');
});

test('laying as fast as allowed, never holding, cycles a stream of bursts in the order laid; the pools never grow', () => {
  const { g, clock } = arena(false, [[14, 14]]);
  const P = () => g.plagueMines; let bursts = 0, lastGas = 0;
  const order: number[] = [];
  for (let i = 0; i < Math.ceil(30 / DT); i++) {
    const before = P() ? P().mines.filter((m: any) => m.on).map((m: any) => m.seq) : [];
    if (g.fireSecondary(clock.t, { x: 1, y: 0 }, null)) {
      const after = new Set(P().mines.filter((m: any) => m.on).map((m: any) => m.seq)); const gone = before.filter((q: number) => !after.has(q));
      if (before.length === PLAGUE_MINES.max) { assert.equal(gone.length, 1, 'each lay past four bursts exactly one'); assert.equal(gone[0], Math.min(...before), 'the oldest'); bursts++; order.push(gone[0]); }
      else assert.equal(gone.length, 0, 'below four, nothing bursts');
    }
    frame(g, clock); lastGas = Math.max(lastGas, gasLive(g));
    g.player.x = 10 + ((i * 7) % 9) * .5; // walk about so the mines do not stack on one tile
  }
  const lays = 30 / PLAGUE_MINES.cooldown;
  assert.ok(bursts >= lays - PLAGUE_MINES.max - 3 && bursts <= lays, `about one burst a lay once four are out (${bursts} in 30 s)`);
  assert.deepEqual(order, [...order].sort((a, b) => a - b), 'first in, first burst');
  assert.ok(lastGas >= 1 && lastGas <= PLAGUE_GAS.cap, 'gas within its cap');
  assert.deepEqual([P().mines.length, P().gas.length, P().novas.length, P().spikes.length], [PLAGUE_MINES.max, PLAGUE_GAS.cap, PLAGUE_MINES.max, PLAGUE_SPIKES.cap], 'fixed pools');
  assert.equal(PLAGUE_MINES.cooldown, .9, 'the cooldown stays at .9');
});
