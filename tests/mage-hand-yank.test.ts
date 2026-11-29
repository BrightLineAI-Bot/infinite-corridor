// Mage's Hand with the awakened Quandrix Staff (Tim, 2026-11-30): holding Attack yanks the foes about the held hand in hard, as the
// awakened slam's yank did (QUANDRIX.slam.yank; unanchored foes only), then the suction cup keeps drawing them; every other hand out
// flies to the targeted foe (the recall). Without Mage's Hand nothing is pulled (release 1113). quandrix-staff.ts tickHold.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { QUANDRIX_STAFF } from '../src/items.ts';
import { QUANDRIX, holdMode } from '../src/quandrix-staff.ts';
import { ensureLattice } from '../src/transit-lattice.ts';

const Y = QUANDRIX.slam.yank, U = QUANDRIX.suction, KEY = `field:${QUANDRIX.passive}`;
function arena(foes: any[], mageHand = true) {
  const s: any = freshSave(); s.seed = 'MAGE-HAND-YANK'; s.level = 15; s.stats = { ...s.stats, Focus: 11 };
  s.equipment.primary = { id: 'primary-mh-yank', name: QUANDRIX_STAFF.name, slot: 'primary', power: 15, basePower: 15, upgradeRank: 0, property: QUANDRIX_STAFF.property, tier: 'rare', affixes: [], awakened: { resonance: 'x', version: 1 } };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = mageHand ? [KEY] : [];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy, extra]: any, i: number) => Object.assign(createCombatant('ashling', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e6, maxHp: 1e6, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }, extra || {}));
  return g;
}
const frame = (g: any, t: number, held: boolean) => { g.player.invulnerableUntil = t + 1e6; g.update(.02, { state: { x: 0, y: 0 }, consume: () => false, held: (k: string) => k === 'attack' && held }, t); };
const press = (g: any, t: number, action: any = 'attack', dir = { x: 1, y: 0 }) => { g.attackAction = action; try { return g.primaryAttack(t, dir); } finally { g.attackAction = null; } };
function run(g: any, from: number, to: number, held: boolean) { let t = from; for (; t < to; t += 20) frame(g, t, held); return t; }
// `dirs` hands cast in turn, then a held press until the hold begins on the last of them.
function handsThenHold(g: any, dirs: number[][], t = 1000) {
  for (const [dx, dy] of dirs) { g.player.attackReadyAt = 0; press(g, t, null, { x: dx, y: dy }); t = run(g, t, t + 100, false); }
  g.player.attackReadyAt = 0; press(g, t); for (let i = 0; i < 40 && !g.quandrix.hold.on; i++) { frame(g, t, true); t += 20; }
  assert.ok(g.quandrix.hold.on, 'the hold began'); return t;
}
const handDist = (g: any, e: any) => { const h = g.quandrix.hold.hand; return Math.hypot(e.x + .5 - h.x, e.y + .45 - h.y); };

test('with Mage\'s Hand the held hand yanks the foes about it in hard (far faster than the suction alone); a boss holds its ground', () => {
  const g = arena([[2.6, 2.4], [-2.6, .8], [.4, -3.1], [7, 7], [2.8, -2.2, { boss: true }]]); let t = handsThenHold(g, []);
  const H = g.quandrix.hold; assert.equal(H.mode, 'suction'); assert.equal(holdMode(g), 'suction');
  const [a, b, c, far, boss] = g.enemies, before = g.enemies.map((e: any) => handDist(g, e)), bossAt = { x: boss.x, y: boss.y };
  assert.ok(before.slice(0, 3).every((d: number) => d > 2 && d <= Y.radius), `three foes inside the yank (${before.map((d: number) => d.toFixed(2))})`);
  t = run(g, t, t + 360, true); assert.equal(H.yanks, true);
  for (const e of [a, b, c]) assert.ok(handDist(g, e) < 1.2, `${e.id} yanked in (${handDist(g, e).toFixed(2)})`);
  assert.ok(Y.pull * .36 > U.pull * .36 * 3, 'the yank moves several times what the suction would in the same time');
  assert.ok(Math.hypot(far.x - 17, far.y - 17) < .05, 'a foe beyond the yank is left alone');
  assert.ok(Math.hypot(boss.x - bossAt.x, boss.y - bossAt.y) < .01, 'a boss is never yanked');
  t = run(g, t, t + 600, true); for (const e of [a, b, c]) assert.ok(handDist(g, e) < 1.2, `${e.id} held at the cup`);
});

test('without Mage\'s Hand nothing is yanked (release 1113 kept)', () => {
  const g = arena([[2.6, 2.4], [-2.6, .8]], false), before = g.enemies.map((e: any) => [e.x, e.y]); let t = handsThenHold(g, []);
  assert.equal(g.quandrix.hold.mode, 'slam'); t = run(g, t, t + 600, true);
  g.enemies.forEach((e: any, i: number) => assert.ok(Math.hypot(e.x - before[i][0], e.y - before[i][1]) < .05, `${e.id} stays`)); assert.equal(g.quandrix.hold.yanks, false);
});

test('with Mage\'s Hand every other hand out flies to the locked foe and claps there', () => {
  const g = arena([[5, 0, { boss: true }]]); g.lockTargetId = 'foe-0'; g.reachLock = () => g.enemies[0];
  let t = handsThenHold(g, [[1, 0], [0, 1], [0, -1]]);
  const recalled = () => [...g.quandrix.hands, ...g.quandrix.extras].filter((h: any) => h.on && h.mode === 'recall').length;
  assert.ok(recalled() >= 2, `the other hands turn for the target (${recalled()})`);
  const hp = g.enemies[0].hp; t = run(g, t, t + 900, true); assert.equal(recalled(), 0, 'each claps once and is gone'); assert.ok(g.enemies[0].hp < hp, 'they strike the target');
});

test('bounded: a minute of holds with Mage\'s Hand among a pack keeps the grab list and hands within their caps', () => {
  const g = arena(Array.from({ length: 10 }, (_, i) => [Math.cos(i) * 3, Math.sin(i) * 3])); let t = 1000;
  for (let i = 0; i < 3000; i++) { g.player.attackReadyAt = 0; if (i % 50 === 0) press(g, t); frame(g, t, i % 50 < 40); t += 20;
    const H = g.quandrix.hold; assert.ok(H.n <= H.grab.length); for (const e of g.enemies) { assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y)); e.hp = 1e6; } }
});

test('which foes it pulls: the slam yank\'s own target rule, unchanged (QUANDRIX.anchored): a room Stegosaurus yes; bosses, world beasts and elites no', () => {
  const g = arena([[2.6, 0, { kind: 'wildStego', stegoRoom: true, boss: false }], [0, 2.6, { worldBeast: 'wildStego', kind: 'wildStego' }], [-2.6, 0, { eliteId: 'e' }], [0, -2.6, { boss: true }], [1.9, 1.9]]);
  let t = handsThenHold(g, []); const at = { x: g.quandrix.hold.hand.x, y: g.quandrix.hold.hand.y };
  const d0 = g.enemies.map((e: any) => Math.hypot(e.x + .5 - at.x, e.y + .45 - at.y)); t = run(g, t, t + 360, true);
  const moved = g.enemies.map((e: any, i: number) => d0[i] - handDist(g, e) > 1);
  assert.deepEqual(moved, [true, false, false, false, true], `pulled: ${moved}`);
});
