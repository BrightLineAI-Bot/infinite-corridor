// Severed (Tim, 2026-11-29): the Verge Cleaver's own build-up status, built as Encumbered is. Every Cleaver blow fills a meter on
// the foe by the damage it dealt (Echo copies at a share, more with Ember Form, double for 8 s after Lava Slash lands); full, the
// ground erupts under the foe for a share of its maximum health by class, x Might Mastery; each proc makes the next harder, and it
// calms down. hit-cast-passives.ts SEVERED / severBuild; game.ts severHit / severedProc / severSharpen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { SEVERED, severBuild, severThreshold, severBurst, severMeterOf, severTierOf, severTierScale, ENCUMBERED } from '../src/hit-cast-passives.ts';
import { mightMastery } from '../src/brawler-spells.ts';
import { weaponArtsState, landLavaSlash } from '../src/weapon-arts.ts';

const cleaver = () => ({ id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 10, tier: 'rare', affixes: [] });
const pike = () => ({ id: 'primary-cinder-pike', name: 'Cinder Pike', slot: 'primary', power: 10, tier: 'rare', affixes: [] });
function arena({ primary = cleaver() as any, Might = 21, foe = {} as any } = {}) {
  const s: any = freshSave(); s.seed = 'SEVERED'; s.level = 20; s.stats = { Might, Finesse: 1, Focus: 1, Vigor: 1, Resolve: 1 }; s.equipment.primary = primary;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 30, height: 30, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 900 }, (_, i) => ({ x: i % 30, y: Math.floor(i / 30), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = [Object.assign(createCombatant('ashling', 11.2, 10), { id: 'foe', hp: 2000, maxHp: 2000, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }, foe)];
  return { s, g, clock: { t: 1000 } };
}
const calm = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset: () => {} };
const frame = (g: any, clock: any, pressed: string[] = []) => { const used = new Set(); g.player.invulnerableUntil = clock.t + 1e6; g.update(.02, { ...calm, consume: (k: string) => pressed.includes(k) && !used.has(k) && (used.add(k), true) }, clock.t); clock.t += 20; };
const swing = (g: any, clock: any) => { frame(g, clock, ['attack']); for (let i = 0; i < 50; i++) frame(g, clock); };

test('the table: data numbers; burst shares by class; tiers rising; Encumbered\'s shape', () => {
  assert.deepEqual({ ...SEVERED.burst }, { ordinary: .15, elite: .08, revenant: .03, boss: .03 });
  assert.equal(SEVERED.echoShare, .5); assert.equal(SEVERED.emberMul, 1.25); assert.deepEqual({ ...SEVERED.sharpen }, { seconds: 8, mul: 2 });
  for (let i = 1; i < SEVERED.tiers.length; i++) assert.ok(SEVERED.tiers[i] > SEVERED.tiers[i - 1]); assert.equal(severTierScale(99), SEVERED.tiers.at(-1));
  assert.ok(SEVERED.bossCap <= .15 && SEVERED.bossCap >= .03 * 2, 'boss-safe cap');
  assert.ok(SEVERED.decayDelayMs > 0 && SEVERED.decayPerSec > 0 && ENCUMBERED.threshold.min > 0);
});

test('the burst: its class\'s share of maximum health x Might Mastery, capped', () => {
  const e = { maxHp: 10000 }; for (const [cls, k] of [[null, .15], ['elite', .08], ['boss', .03], ['revenant', .03]] as any) assert.equal(severBurst(e, cls, 1), Math.round(10000 * k), String(cls));
  assert.equal(severBurst(e, 'boss', 1.86), Math.round(10000 * .03 * 1.86)); assert.equal(severBurst(e, 'boss', 9), Math.round(10000 * SEVERED.bossCap), 'a boss: capped'); assert.equal(severBurst(e, null, 1.86), Math.round(10000 * .15 * 1.86)); assert.equal(severBurst(e, null, 9), Math.round(10000 * SEVERED.cap), 'capped');
  assert.ok(severThreshold({ maxHp: 1e6 }, 'boss', 0) < severThreshold({ maxHp: 1e6 }, null, 0)); assert.ok(severThreshold({ maxHp: 1e6 }, 'boss', 2) > severThreshold({ maxHp: 1e6 }, 'boss', 0));
});

test('build-up comes only from the Verge Cleaver; a full meter erupts once for the burst and the next needs more', () => {
  { const { g, clock } = arena({ primary: pike() }); for (let i = 0; i < 6; i++) swing(g, clock); assert.equal(severMeterOf(g.enemies[0]), 0, 'a pike builds nothing'); assert.equal(severTierOf(g.enemies[0]), 0); }
  const { g, clock } = arena(); let procs = 0; const p0 = g.severedProc.bind(g); g.severedProc = (e: any, c: any) => { procs++; return p0(e, c); };
  swing(g, clock); assert.ok(severMeterOf(g.enemies[0]) > 0, 'a swing builds'); const e = g.enemies[0];
  for (let i = 0; i < 40 && procs === 0; i++) { swing(g, clock); e.hp = e.maxHp; }
  assert.equal(procs, 1); assert.equal(severTierOf(e), 1);
  // the burst itself, straight to health
  { const { g: h } = arena({ Might: 41 }), f = h.enemies[0], before = f.hp, n = h.severedProc(f, null); assert.equal(before - f.hp, n); assert.equal(n, severBurst(f, null, mightMastery(h.save))); }
  const th0 = severThreshold(e, null, 0), th1 = severThreshold(e, null, 1); assert.ok(th1 > th0);
});

test('Echo copies at half; Ember Form x1.25; Lava Slash sharpens the blade x2 for 8 s; more Might fills faster', () => {
  const gain = (setup: (g: any) => void, echo = false, Might = 21) => { const { g } = arena({ Might, foe: { maxHp: 1e7, hp: 1e7 } }); setup(g); g.severHit(g.enemies[0], 100, echo, 1000); return severMeterOf(g.enemies[0]) * severThreshold(g.enemies[0], null, 0); };
  const base = gain(() => {});
  assert.ok(Math.abs(gain(() => {}, true) / base - .5) < 1e-9, 'echo');
  assert.ok(Math.abs(gain((g) => { g.save.magicSkills.learned = { 'ember-form': 1 }; g.save.magicSkills.active = { id: 'ember-form', remaining: 3, rank: 1 }; }) / base - 1.25) < 1e-9, 'Ember Form');
  assert.ok(Math.abs(gain((g) => g.severSharpen(1000)) / base - 2) < 1e-9, 'sharpened');
  assert.ok(Math.abs(gain((g) => { g.severSharpen(1000); g.severSharpUntil = 999; }) / base - 1) < 1e-9, 'after 8 s, plain');
  { const { g } = arena(); g.severSharpen(5000); assert.equal(g.severSharpUntil, 5000 + SEVERED.sharpen.seconds * 1000); }
  { const { g } = arena({ primary: pike() }); g.severSharpen(5000); assert.ok(!(g.severSharpUntil > 0), 'only the Cleaver sharpens'); }
  // Lava Slash landing sharpens (weapon-arts.ts landLavaSlash)
  { const { g } = arena(); weaponArtsState(g); landLavaSlash(g, 2000, { x: 1, y: 0 }, 50, g.player.x + .5, g.player.y + .45); assert.equal(g.severSharpUntil, 2000 + SEVERED.sharpen.seconds * 1000); }
  // more Might: the same swing deals more, so it fills more
  const fill = (Might: number) => { const { g, clock } = arena({ Might, foe: { maxHp: 1e7, hp: 1e7 } }); swing(g, clock); return severMeterOf(g.enemies[0]); };
  assert.ok(fill(61) > fill(21) * 1.3);
});

test('the tiers calm down; the meter drains when no Cleaver blow lands; no build-up while the eruption resolves', () => {
  const { g, clock } = arena({ foe: { maxHp: 1e5, hp: 1e5 } }), e = g.enemies[0], th = severThreshold(e, null, 0);
  assert.equal(severBuild(g, e, th * 1.01, null, 1), true); assert.equal(severTierOf(e), 1);
  assert.equal(severBuild(g, e, th * 10, null, 1), false, 'busy: nothing builds'); assert.equal(severMeterOf(e), 0);
  for (let i = 0; i < 30; i++) frame(g, clock); severBuild(g, e, th * .5, null, 1); const m = severMeterOf(e); assert.ok(m > 0);
  for (let i = 0; i < 250; i++) frame(g, clock); assert.ok(severMeterOf(e) < m, 'drains'); assert.equal(severTierOf(e), 1);
  for (let i = 0; i < 400; i++) frame(g, clock); assert.equal(severTierOf(e), 0, 'calmed');
});

test('bounded and runtime only: a minute of Cleaver swings on a pack keeps the lists bounded; a reload drops the meters (as Encumbered)', () => {
  const { g, clock } = arena({ Might: 81 }); g.enemies = Array.from({ length: 5 }, (_, i) => Object.assign(createCombatant('ashling', 11 + (i % 2) * .4, 9.4 + i * .3), { id: `f${i}`, hp: 1e4, maxHp: 1e4, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  for (let i = 0; i < 3000; i++) { g.player.attackReadyAt = 0; frame(g, clock, i % 3 ? [] : ['attack']); for (const e of g.enemies) { assert.ok(Number.isFinite(e.hp)); if (e.hp < 5000) e.hp = 1e4; e.dead = false; } assert.ok(g.effects.length < 80); assert.ok(g.weaponArts ? g.weaponArts.flashes.length === 6 : true); }
  assert.ok(g.enemies.some((e: any) => severTierOf(e) > 0), 'procs happened');
  const back: any = new Game(JSON.parse(JSON.stringify(g.save)), clock.t); assert.ok(!back.enemies.some((e: any) => severMeterOf(e) > 0));
  assert.doesNotMatch(JSON.stringify(g.save), /"sev[A-Z]|severSharp/, 'nothing of it in the save');
});
