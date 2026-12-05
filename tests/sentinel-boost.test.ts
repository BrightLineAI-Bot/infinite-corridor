// The Sentinel Rig boost (Tim, 2026-12-05: "boost the Sentinel Rig a lot to make it more powerful"; sentinel-rig.ts). The rig's own
// tables only: chops 1.33 -> 2.15, the arms' shares 1.18/1.3 -> 1.25/1.45, the cannon 1.89 -> 2.8 a hit with its burst .95 -> 1.3
// tiles and splash .5 -> .6, Technomancer's Edge's slash .2 -> .24. Broil and the pools (the bounds) are unchanged. Measured with the
// weapon survey (best 3-glyph loadout, geometric mean of 1 foe and 5 packed, over the median weapon form): base .65 -> 1.02,
// awakened .81 -> 1.23, + Broil .99 -> 1.31, awakened + Broil 1.16 -> 1.52.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SENTINEL_RIG, BROIL, EDGE, sentinelItem, rigArmShare, pulsesLive } from '../src/sentinel-rig.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';

const DT = .02, R = SENTINEL_RIG, AWAKE = { resonance: 'wildfire', version: 1 };
const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) < eps;
const tiles = () => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false }));
function arena({ echoes = 0, awake = false, foes = [[1.2, 0]] as number[][] } = {}) {
  const s: any = freshSave(); s.seed = 'RIG-BOOST'; s.level = 30; s.stats = { Might: 15, Finesse: 15, Focus: 1, Vigor: 1, Resolve: 1 };
  s.equipment.primary = { ...sentinelItem(s), tier: 'relic', glyphs: Array.from({ length: 3 }, (_, i) => i < echoes ? 'echo' : null) }; if (awake) s.equipment.primary.awakened = { ...AWAKE };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = [];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: tiles() };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15, stamina: 300 }); s.maxStamina = 300; s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return { g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const press = (g: any, clock: any) => { g.player.attackReadyAt = 0; return g.primaryAttack(clock.t, { x: 1, y: 0 }); };
function spy(g: any) { const log: any[] = []; const own = g.artBlow.bind(g); g.artBlow = (e: any, amount: number, ...rest: any[]) => { log.push({ id: e.id, amount }); return own(e, amount, ...rest); }; return log; }

test('the boost\'s numbers: chops, arms, cannon and Edge raised in the rig\'s own tables; Broil and every pool unchanged', () => {
  assert.equal(R.chops.left.share, 2.15); assert.equal(R.chops.right.share, 2.15, 'chops 1.33 -> 2.15');
  assert.deepEqual([...R.arms.share], [1, 1.25, 1.45], 'arms 1/1.18/1.3 -> 1/1.25/1.45');
  assert.equal(rigArmShare(1), 1); assert.equal(rigArmShare(2), 1.25); assert.equal(rigArmShare(3), 1.45); assert.equal(rigArmShare(9), 1.45, 'clamped at three arms');
  assert.equal(R.cannon.share, 2.8); assert.equal(R.cannon.burst, 1.3); assert.equal(R.cannon.splash, .6);
  assert.equal(EDGE.share, .24);
  // bounds: the pools and the reach are what they were
  assert.equal(R.cannon.pool, 4); assert.equal(R.cannon.flashes, 4); assert.equal(EDGE.pool, 5); assert.equal(EDGE.hits, 8); assert.equal(R.arms.max, 3); assert.equal(R.profile.range, 2.05);
  // Broil's own numbers unchanged
  assert.deepEqual([BROIL.share, BROIL.maxHold, BROIL.tick, BROIL.eruptions, BROIL.reach, BROIL.eruptShare, BROIL.final.share, BROIL.final.radius], [1, 4, .3, 3, 3.2, .24, 1.6, 2.4]);
});

test('in play: three arms land 1.45x a hit, the cannon 2.8x that, splashing .6 of it 1.3 tiles round; Edge\'s slash .24 of a hit', () => {
  // the cannon at three arms against the awakened slash at three arms (both through artBlow): 2.8 / .24
  const a = arena({ echoes: 2, awake: true, foes: [[1.3, 0]] }), la = spy(a.g);
  press(a.g, a.clock); idle(a.g, a.clock, 5); const edge3 = la.find((q) => q.id === 'foe-0')?.amount; assert.ok(edge3 > 0, 'the slash cut');
  idle(a.g, a.clock, 30); press(a.g, a.clock); idle(a.g, a.clock, 23); la.length = 0; press(a.g, a.clock); assert.equal(a.g.rigCycle.kind, 'cannon');
  idle(a.g, a.clock, 20); const cannon = la.filter((q) => q.amount > edge3 * 2)[0]?.amount; assert.ok(cannon, JSON.stringify(la));
  assert.ok(near(cannon / edge3, R.cannon.share / EDGE.share, 1e-6), `cannon / slash ${cannon / edge3}`);
  // one arm's slash against three arms': the arms' share
  const b = arena({ echoes: 0, awake: true, foes: [[1.3, 0]] }), lb = spy(b.g);
  press(b.g, b.clock); idle(b.g, b.clock, 5); const edge1 = lb.find((q) => q.id === 'foe-0')?.amount;
  assert.ok(near(edge3 / edge1, 1.45, 1e-6), `three arms / one ${edge3 / edge1}`);
  // the wider burst: a foe 1.2 tiles off the struck one is splashed (out of the old .95 burst)
  const c = arena({ echoes: 2, foes: [[5, 0], [5, 1.2]] }), lc = spy(c.g);
  press(c.g, c.clock); idle(c.g, c.clock, 23); press(c.g, c.clock); idle(c.g, c.clock, 23); lc.length = 0;
  press(c.g, c.clock); assert.equal(pulsesLive(c.g), 1); idle(c.g, c.clock, 40); assert.equal(pulsesLive(c.g), 0);
  const hit = lc.find((q) => q.id === 'foe-0'), side = lc.find((q) => q.id === 'foe-1');
  assert.ok(hit && side, JSON.stringify(lc)); assert.ok(near(side.amount / hit.amount, .6), 'splash .6');
  const pad = Math.max(0, (Number(c.g.enemies[1].bodyRadius) || .38) - .38); assert.ok(1.2 > .95 + pad, 'beyond the old burst');
});
