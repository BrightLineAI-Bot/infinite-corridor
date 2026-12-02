// Glyph Mine recast (Tim, 2026-12-02): "if you cast again before they disappear, they should explode — they don't have to wait for
// the full timer." A cast bursts every sigil lying in the current place (the timer's own burst), then lays its fresh sigil.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { GLYPH_MINE, PASSIVE_TEXT, glyphMinesOf, riftMinesOf } from '../src/hit-cast-passives.ts';

const DT = 1 / 60;
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
function arena(foes = [[20, 20]], nodes = ['glyph-mine']) {
  const s = freshSave(); s.seed = 'GLYPH-RECAST'; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s);
  for (const id of nodes) s.constellation.mods[id] = true;
  s.equippedSpell = 'ember-ring';
  const g = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: 100, stamina: 0 }); s.maxHp = 100; s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([x, y], i) => Object.assign(createCombatant('rootBrute', x, y), { id: `foe-${i}`, hp: 50000, maxHp: 50000, damage: 0, cooldown: 99 }));
  return { s, g };
}
const bursts = (g) => (g.glyphVisuals || []).filter((v) => v.kind === 'burst').length;

test('a recast bursts the sigil already lying here, wounding a foe in its radius, and the new sigil stays', () => {
  // Foe 1 tile from the sigil: inside its burst radius, outside its trigger, so it never steps the sigil off on its own.
  const { g } = arena([[11, 10]]), e = g.enemies[0];
  g.passiveCast(1000); const first = glyphMinesOf(g)[0];
  const d = Math.hypot(e.x + .5 - first.x, e.y + .45 - first.y); assert.ok(d > GLYPH_MINE.trigger && d <= GLYPH_MINE.radius, `foe at ${d}`);
  g.update(DT, idle, 1100); assert.equal(glyphMinesOf(g).length, 1, 'not stepped on: it waits'); const hp = e.hp, b0 = bursts(g);
  g.passiveCast(1500);
  assert.ok(e.hp < hp, 'the old sigil burst on the recast and struck the foe in its radius');
  assert.equal(bursts(g), b0 + 1, 'the same visual burst as its timer');
  const list = glyphMinesOf(g); assert.equal(list.length, 1, 'only the new sigil lies'); assert.notEqual(list[0], first);
  assert.equal(list[0].born, 1500); assert.equal(list[0].until, 1500 + GLYPH_MINE.lifeMs);
  g.update(DT, idle, 1600); assert.equal(glyphMinesOf(g).length, 1, 'the new sigil keeps its own timer');
  g.update(DT, idle, 1500 + GLYPH_MINE.lifeMs + 1); assert.equal(glyphMinesOf(g).length, 0);
});

test('the recast burst deals what the timer burst deals', () => {
  const A = arena([[11, 10]]), a = A.g.enemies[0]; A.g.passiveCast(1000); let hp = a.hp; A.g.update(DT, idle, 1000 + GLYPH_MINE.lifeMs + 1); const byTimer = hp - a.hp;
  const B = arena([[11, 10]]), b = B.g.enemies[0]; B.g.passiveCast(1000); hp = b.hp; B.g.passiveCast(1200); const byRecast = hp - b.hp;
  assert.ok(byTimer > 0); assert.equal(byRecast, byTimer);
});

test('several sigils lying here all burst on one recast', () => {
  const { g } = arena([[25, 25]]), e = g.enemies[0];
  g.passiveCast(1000); g.player.x = 14; g.passiveCast(1100); assert.equal(glyphMinesOf(g).length, 1);
  // Two sigils at once (as before the recast rule) still both burst: lay one beside the current by hand.
  g._hcp.mines.push({ x: 18.5, y: 10.45, born: 1100, until: 1100 + GLYPH_MINE.lifeMs, where: g.areaId() });
  e.x = 18; e.y = 10; const hp = e.hp, b0 = bursts(g);
  g.player.x = 4; g.passiveCast(1200);
  assert.equal(bursts(g), b0 + 2, 'both burst'); assert.ok(e.hp < hp); assert.equal(glyphMinesOf(g).length, 1);
});

test('a sigil from another place is not burst by a recast (it fades unburst as before)', () => {
  const { g } = arena([[18, 10]]), e = g.enemies[0];
  g.passiveCast(1000); // a sigil here, at the Wayfarer's feet, far from the foe
  const foreign = { x: 18.5, y: 10.45, born: 1000, until: 1000 + GLYPH_MINE.lifeMs, where: 'elsewhere:another-place' };
  g._hcp.mines.unshift(foreign); const hp = e.hp, b0 = bursts(g);
  g.passiveCast(1200);
  assert.equal(bursts(g), b0 + 1, 'only the sigil lying here burst'); assert.equal(e.hp, hp, 'the foe under the other place\'s sigil is untouched');
  assert.ok(glyphMinesOf(g).includes(foreign), 'the other place\'s sigil is left to the frame'); assert.equal(glyphMinesOf(g).at(-1).born, 1200);
  g.update(DT, idle, 1250);
  assert.ok(!glyphMinesOf(g).includes(foreign), 'dropped by the frame'); assert.equal(e.hp, hp, 'unburst'); assert.equal(glyphMinesOf(g).length, 1);
});

test('Rift Step mines are untouched by a recast; without Glyph Mine a cast lays and bursts nothing', () => {
  const { g } = arena([[25, 25]]); g.riftStepMine({ x: 10, y: 10 }, { x: 13, y: 10 }, 1, 1000);
  const rift = riftMinesOf(g).n; assert.equal(rift, 2);
  g.passiveCast(1100); g.passiveCast(1200); assert.equal(riftMinesOf(g).n, rift); assert.equal(glyphMinesOf(g).length, 1);
  const N = arena([[25, 25]], []); N.g.passiveCast(1000); N.g.passiveCast(1100); assert.equal(glyphMinesOf(N.g).length, 0); assert.equal(bursts(N.g), 0);
});

test('text: casting again sets the sigils off', () => {
  assert.match(PASSIVE_TEXT['glyph-mine'], /next spell/); assert.doesNotMatch(PASSIVE_TEXT['glyph-mine'], /Up to/);
});

test('bounded: 60 s of casting every frame keeps at most one sigil and finite health', () => {
  const { g } = arena([[11, 10], [9, 11]]); let t = 1000, most = 0;
  for (let f = 0; f < 3600; f++) { t += 1000 / 60; g.passiveCast(t); g.update(DT, idle, t); most = Math.max(most, glyphMinesOf(g).length); if (g.glyphVisuals?.length > 500) g.glyphVisuals.length = 0; }
  assert.ok(most <= GLYPH_MINE.max); for (const e of g.enemies) assert.ok(Number.isFinite(e.hp));
});
