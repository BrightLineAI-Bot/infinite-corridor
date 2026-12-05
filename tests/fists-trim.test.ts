// The fists trim (Tim, 2026-11-29: "bring the fists back down"; they stay the most damaging weapon). The punch gate reads the
// melee glyphs' cooldown multiplier and armor attack speed as every other weapon's swing does (game.ts fistGateMs: Heavy slows
// it, Swift quickens it), and the steps' shares (brawler-spells.ts IRON_FISTS, weapon-arts.ts roundhouse) are scaled by .7 (Tim's
// choice), so standing and swinging the fists come out well ahead of the Verge Cleaver (about 2.4x), not 3-6 times it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { IRON_FISTS } from '../src/brawler-spells.ts';
import { GLYPHS } from '../src/glyphs.ts';
import { AWAKENED_ARTS } from '../src/weapon-arts.ts';

const F = IRON_FISTS, DT = .02;
const ITEMS: any = { fists: ['primary-iron-fists', 'Iron Fists', 'brawler'], cleaver: ['primary-verge-cleaver', 'Verge Cleaver', 'impact'] };
function arena(weapon: string, glyphs: (string | null)[], opts: any = {}) {
  const s: any = freshSave(); s.seed = 'FISTS-TRIM'; s.level = opts.level ?? 15;
  if (opts.stats) s.stats = { ...s.stats, ...opts.stats };
  const [id, name, property] = ITEMS[weapon];
  s.equipment.primary = { id, name, slot: 'primary', power: opts.power ?? 10, basePower: opts.power ?? 10, property, tier: 'epic', affixes: [], glyphs, ...(opts.awakened ? { awakened: { resonance: opts.awakened, version: 1 } } : {}) };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 30, height: 30, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 900 }, (_, i) => ({ x: i % 30, y: Math.floor(i / 30), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = [Object.assign(createCombatant('rootBrute', 11.2, 10), { id: 'foe', hp: 1e9, maxHp: opts.maxHp ?? 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro: true, ...(opts.boss ? { boss: true } : {}) })];
  return { g, s, clock: { t: 1000 } };
}
const frame = (g: any, s: any, clock: any, pressed: string[] = []) => {
  const used = new Set(); g.lastUpdateNow = clock.t; g.player.invulnerableUntil = clock.t + 1e6;
  g.update(DT, { state: { x: 0, y: 0 }, consume: (k: string) => pressed.includes(k) && !used.has(k) && (used.add(k), true), held: () => false, reset() {} }, clock.t); clock.t += DT * 1000;
  g.player.x = 10; g.player.y = 10; g.player.facing = 'right'; s.lastAim = { x: 1, y: 0 };
  const e = g.enemies[0]; if (e) { e.x = 11.2; e.y = 10; e.dead = false; }
};
// The gate a tapped cross sets: fistRecoverUntil past the moment it was thrown.
function gateAfterTap(glyphs: (string | null)[]) {
  const { g, s, clock } = arena('fists', glyphs); frame(g, s, clock); frame(g, s, clock, ['attack']);
  for (let i = 0; i < 8 && !(g.fistCombo?.step >= 1); i++) frame(g, s, clock);
  assert.equal(g.fistCombo?.step, 1, 'the cross was thrown');
  return g.fistRecoverUntil - g.fistBeat.at;
}

test('the punch gate honours the melee glyphs\' cooldown multiplier: Heavy slows it, Swift quickens it', () => {
  const plain = gateAfterTap([null, null]), heavy = gateAfterTap(['heavy', null]), two = gateAfterTap(['heavy', 'heavy']), swift = gateAfterTap(['swift', null]);
  const H = GLYPHS.heavy.mods.melee.cooldown, S = GLYPHS.swift.mods.melee.cooldown;
  assert.ok(Math.abs(plain - F.gate * 1000) < 1e-6, `plain gate ${plain}`);
  assert.ok(Math.abs(heavy - F.gate * 1000 * H) < 1e-6, `one Heavy: ${heavy}`);
  assert.ok(Math.abs(two - F.gate * 1000 * H * H) < 1e-6, `two Heavy: ${two}`);
  assert.ok(Math.abs(swift - F.gate * 1000 * S) < 1e-6, `one Swift: ${swift}`);
  assert.ok(H > 1 && S < 1);
});

test('the trimmed shares: x.7 together, so the rewards keep their proportions', () => {
  assert.deepEqual(F.punches.map((p) => [p.share, p.chargeShare]), [[.98, 1.54], [.63, .84], [1.68, 1.12]]);
  assert.equal(F.rhythmBonus, 9.1); assert.equal(F.perfectShare, 2.3 /* 1.3 before 2026-12-05: Perfect Rhythm (brawler-spells.ts PERFECT_RHYTHM) */); assert.equal(F.beatShare, 1.3);
  const K = AWAKENED_ARTS.moves.roundhouse; assert.deepEqual([K.share, K.chargeShare], [1.96, 1.12]);
  assert.ok(K.share >= Math.max(...F.punches.map((p) => p.share)), 'the kick is still the strongest step');
});

// Stand and swing at a human rate (a press every 6 frames, 8.3 a second) on a still boss for 10 s: a mid pure-Might build
// (level 25, Might 78), the same glyphs (Echo + Ignite, the best stand-and-swing pair for both) on an awakened epic weapon.
function standAndSwing(weapon: string) {
  const { g, s, clock } = arena(weapon, ['echo', 'ignite'], { level: 25, stats: { Might: 78, Vigor: 33 }, power: 30, awakened: 'ember-choir', maxHp: 1234, boss: true });
  for (let i = 0; i < 500; i++) frame(g, s, clock, i % 6 === 0 ? ['attack'] : []);
  return (1e9 - g.enemies[0].hp) / 10;
}

test('standing and swinging, the fists stay the strongest weapon: well above the Verge Cleaver, not several times it', () => {
  const fists = standAndSwing('fists'), cleaver = standAndSwing('cleaver'), r = fists / cleaver;
  assert.ok(r >= 2 && r <= 2.8, `fists ${Math.round(fists)} / cleaver ${Math.round(cleaver)} = ${r.toFixed(2)}`);
});
