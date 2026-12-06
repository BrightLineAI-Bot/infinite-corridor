// Tool balance pass (Tim, 2026-12-04): the Hammerfall golem throws six punches; the Carbine is a rifle (every beam pierces every
// foe in its line, a strong full charge, Continuous Assault calls five lasers); Swift quickens the Aether Orrery's charge and Heavy
// slows it; a Heavy Storm Winder keeps as many tap portals open; a second Ignite, Chain, Volatile, Tether or Still is named as
// adding nothing; the trims (tool Volatile, the awakened Rift Bombard's fan, the Orrery's power) and the boosts (Spark Coil,
// Needle Caster, Zipcaster, Plague Mines) are data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { GOLEM, CARBINE, CONTINUOUS_ASSAULT, ORRERY, carbinePierce, carbineShare, carbineThrough, chargePace, orreryPress, tickOrrery } from '../src/tool-forms.ts';
import { STORM_WINDER, stormWinderItem } from '../src/storm-winder.ts';
import { GLYPHS, DUPLICATE_GLYPH_NOTE, duplicateGlyphNotes, socketGlyph, describeHost } from '../src/glyphs.ts';
import { AWAKENED_FAN, awakenedFanShare } from '../src/tool-kit.ts';
import { RANGED_WEAPONS, normalizeItemUpgrade, CARBINE_RANK } from '../src/items.ts';
import { createLabFixture } from '../src/proving-ground-labs.ts';
import { updateEffects } from '../src/game.ts';

const DT = .02;
const TILES = () => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false }));
function arena(item: any, foes: number[][], glyphs: (string | null)[] = []) {
  const s: any = freshSave(); s.seed = 'TOOL-BALANCE'; s.level = 15; s.stats = { Might: 8, Finesse: 10, Focus: 8, Vigor: 4, Resolve: 1 };
  s.equipment.secondary = { ...item, slot: 'secondary', power: 17, basePower: 17, tier: 'relic', extraSockets: 1, affixes: [], glyphs: [...glyphs, null, null, null, null].slice(0, 4) };
  s.activeWeaponSlot = 'secondary'; s.rounds = { v: 1, empowered: 0, loaded: 0 }; s.materials = { ...(s.materials || {}), cinderIron: 1e5 };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: TILES() };
  g.area = 'dungeon'; g.paused = false; g.projectiles = []; g.effects = []; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15, hp: 1e6 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e9, maxHp: 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], rangedPatterns: [], unique: true }));
  return { s, g, clock: { t: 1000 } };
}
function frame(g: any, clock: any, press = false, held = false) {
  let t = press; g.player.invulnerableUntil = clock.t + 1e6;
  g.update(DT, { state: { x: 0, y: 0 }, consume: (k: string) => { if (k === 'tool' && t) { t = false; return true; } return false; }, held: (k: string) => k === 'tool' && held, reset() {} }, clock.t);
  clock.t += DT * 1000;
}
const dealt = (g: any) => g.enemies.reduce((a: number, e: any) => a + (1e9 - e.hp), 0);
const PACK = [[1.1, 0], [.8, .8], [.8, -.8], [-1, .3], [-.6, -.9]];
const LINE = [[1.6, 0], [2.4, .3], [3.2, -.3], [4, .2], [4.6, 0]];

test('the Hammerfall golems throw six punches between them, and their whole life fits inside its cooldown even with a Swift glyph', () => {
  assert.equal(GOLEM.punches * GOLEM.count, 6);
  const life = GOLEM.rise + (GOLEM.count - 1) * GOLEM.stagger + GOLEM.punches * GOLEM.gap + GOLEM.gap + GOLEM.sink;
  assert.ok(life < GOLEM.cooldown * GLYPHS.swift.mods.tool.cooldown, `life ${life} s within ${GOLEM.cooldown * .75} s`);
  const { game: g } = createLabFixture({ lab: 'creature-assets', scenario: 'corridor-golem', now: 100000 }); const q = g.golem; assert.ok(q);
  const a = Object.assign(createCombatant('rootBrute', q.x + .3, q.y), { id: 'held', hp: 1e6, maxHp: 1e6 }); g.enemies = [a];
  let n = 0; const fists = new Set();
  for (let i = 0; i < 20 && g.golems.some((o) => !o.sinkAt); i++) { g.tickGolem(Math.min(...g.golems.filter((o) => !o.sinkAt).map((o) => o.nextAt))); for (const fx of g.effects) if (fx?.kind === 'golem-punch' && !fx.counted) { fx.counted = true; n++; updateEffects([fx], g.enemies, .01); } }
  assert.equal(n, 6, 'six blows, then they sink'); assert.ok(q.sinkAt); assert.ok(a.hp < a.maxHp);
});

test('the Carbine is a rifle: every beam pierces every foe in its line, thinning past each; a full charge is three taps; five sky lasers', () => {
  assert.ok(CARBINE.pierce >= 99); assert.equal(carbinePierce(0), CARBINE.pierce); assert.equal(carbinePierce(CARBINE.charge.full), CARBINE.pierce);
  assert.equal(carbineShare(0), 1); assert.equal(carbineShare(CARBINE.charge.full), CARBINE.charge.max); assert.equal(CARBINE.charge.max, 3);
  assert.equal(CONTINUOUS_ASSAULT.count, 5); assert.ok(CONTINUOUS_ASSAULT.maxLive >= CONTINUOUS_ASSAULT.count * 2, 'two volleys fit the fixed pool');
  const coil = normalizeItemUpgrade({ id: 'spark-coil', name: 'Spark Coil', slot: 'secondary', property: 'focus', tier: 'relic', affixes: [], basePower: 14, power: 14 + CARBINE_RANK, upgradeRank: CARBINE_RANK });
  const { g, clock } = arena(coil, LINE);
  assert.equal(g.fireSecondary(clock.t, { x: 1, y: 0 }), true, 'a tap beam');
  const beam = g.projectiles.find((p: any) => p.carbine); assert.equal(beam.pierce, CARBINE.pierce);
  for (let i = 0; i < 30; i++) frame(g, clock);
  assert.equal(g.enemies.filter((e: any) => e.hp < e.maxHp).length, LINE.length, 'a tap passed through all five');
  const took = g.enemies.map((e: any) => e.maxHp - e.hp); assert.ok(took[0] > took[LINE.length - 1], `the beam thins down the line: ${took}`);
  assert.ok(CARBINE.falloff > 0 && CARBINE.falloff < 1); const b: any = { carbine: true, damage: 100 }; carbineThrough(b); assert.equal(b.damage, Math.round(100 * CARBINE.falloff));
  const other: any = { damage: 100 }; carbineThrough(other); assert.equal(other.damage, 100, 'any other shot is untouched');
});

test('Swift quickens the Aether Orrery\'s charge and Heavy slows it (chargePace); with none it is unchanged', () => {
  const held = (glyphs: string[]) => {
    const { g, clock } = arena(ORRERY.item, [[3, 0]], glyphs); g.orreryLockUntil = 0;
    assert.ok(orreryPress(g, clock.t, { x: 1, y: 0 }, 'tool'));
    for (let i = 0; i < 25; i++) { tickOrrery(g, DT, clock.t, true); clock.t += DT * 1000; }
    return { pace: g.orrery.charge.pace, held: g.orrery.charge.held, now: chargePace(g) };
  };
  const none = held([]), swift = held(['swift']), heavy = held(['heavy']);
  assert.equal(none.pace, 1); assert.equal(swift.pace, GLYPHS.swift.mods.tool.cooldown); assert.equal(heavy.pace, GLYPHS.heavy.mods.tool.cooldown);
  assert.ok(Math.abs(none.held - .5) < 1e-9, `${none.held}`);
  assert.ok(Math.abs(swift.held - .5 / .75) < 1e-9 && Math.abs(heavy.held - .5 / 1.25) < 1e-9);
  assert.ok(ORRERY.power > 0 && ORRERY.power < 1, 'the Orrery\'s trim is a data multiple');
});

test('a Heavy Storm Winder keeps its tap portals open longer and is no longer a loss on a packed group', () => {
  assert.equal(STORM_WINDER.tapSlowLife, true);
  const run = (glyphs: string[]) => { const { g, clock } = arena(stormWinderItem(freshSave(), 0), PACK, glyphs); for (let i = 0; i < 500; i++) frame(g, clock, true); return { dps: dealt(g) / 10, g }; };
  const none = run([]), heavy = run(['heavy']);
  const life = (g: any) => Math.max(...g.stormWinder.portals.filter((q: any) => q.kind === 'tap' && q.life > 0).map((q: any) => q.life));
  assert.ok(Math.abs(life(heavy.g) - STORM_WINDER.tap.life * GLYPHS.heavy.mods.tool.cooldown) < 1e-9, 'life × 1.25 with Heavy');
  assert.equal(life(none.g), STORM_WINDER.tap.life, 'unchanged without it');
  assert.ok(heavy.dps > none.dps, `Heavy ${heavy.dps} > none ${none.dps} on five packed foes`);
  const swift = run(['swift']); assert.equal(life(swift.g), STORM_WINDER.tap.life, 'a quicker cadence never shortens a portal');
});

test('a second Ignite, Chain, Volatile, Tether or Still is named as adding nothing; Pierce, Echo, Heavy, Swift and Leech are not', () => {
  assert.deepEqual([...DUPLICATE_GLYPH_NOTE.ids].sort(), ['chain', 'ignite', 'still', 'tether', 'volatile']);
  assert.deepEqual(duplicateGlyphNotes(['volatile', 'volatile', null], 'tool'), ['A second Volatile adds nothing.']);
  assert.deepEqual(duplicateGlyphNotes(['ignite', 'chain', 'ignite', 'chain'], 'melee'), ['A second Ignite adds nothing.', 'A second Chain adds nothing.']);
  assert.deepEqual(duplicateGlyphNotes(['still', 'still'], 'ember-ring'), ['A second Still adds nothing.'], 'a spell id is a spell host');
  assert.deepEqual(duplicateGlyphNotes(['tether', 'tether'], 'skill:rift-step'), ['A second Tether adds nothing.']);
  for (const id of ['pierce', 'echo', 'heavy', 'swift', 'leech']) assert.deepEqual(duplicateGlyphNotes([id, id], 'tool'), [], id);
  assert.deepEqual(duplicateGlyphNotes(['volatile', 'volatile'], 'armor'), [], 'armor bonuses add up');
  assert.deepEqual(duplicateGlyphNotes(['volatile'], 'tool'), []);
  const s: any = freshSave(); s.equipment.secondary = { ...RANGED_WEAPONS['spark-coil'], id: 'spark-coil', slot: 'secondary', tier: 'relic', glyphs: [null, null, null] }; s.glyphs.volatile = 2;
  assert.equal(socketGlyph(s, 'tool', 0, 'volatile').message, 'Volatile set.');
  assert.equal(socketGlyph(s, 'tool', 1, 'volatile').message, 'Volatile set. A second Volatile adds nothing.');
  assert.deepEqual(describeHost(s, 'tool').notes, ['A second Volatile adds nothing.']);
});

test('the data of the pass: Volatile, the awakened fan, and the low performers\' shares', () => {
  assert.equal(GLYPHS.volatile.hit.tool[1], .35); assert.equal(GLYPHS.volatile.hit.melee[1], .4, 'melee and spells unchanged'); assert.equal(GLYPHS.volatile.hit.spell[1], .4);
  assert.equal(AWAKENED_FAN.share, .5); assert.equal(awakenedFanShare('Rift Bombard'), .25); assert.equal(awakenedFanShare('Spark Coil'), .5);
  assert.ok(RANGED_WEAPONS['spark-coil'].share > 1 && RANGED_WEAPONS['secondary-needle-caster'].share > 1);
  assert.equal(RANGED_WEAPONS['secondary-blunderbuss'].share, undefined, 'the upgraded forms are untouched'); assert.equal(RANGED_WEAPONS['secondary-carbine'].share, undefined);
});
