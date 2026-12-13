// Tim, 2026-12-12: two changes.
// 1. Double Major: a skill pushed out by a third ends through Game.skillEnded, so its end effects fire as if its time had run out
//    ("it should explode": Ember Form's Cinder Heart). Without Double Major the one-skill replace is exactly as before: no ending.
// 2. Glyph Mine: the sigil goes where a placed or targeted spell lands (its effect's x/y; Kneecapper's landing), not at her feet;
//    a spell centred on her (or with no landing point) leaves it at her feet, and so does a landing point she could not stand on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { DOUBLE_MAJOR } from '../src/lattice-fields.ts';
import { GLYPH_MINE, PASSIVE_TEXT, glyphMinesOf } from '../src/hit-cast-passives.ts';
import { NODE_EFFECTS } from '../src/constellation.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { rowFacts, doubleMajorFacts } from '../src/hunter-rules.ts';

const DT = .02, DM = DOUBLE_MAJOR.field;
const idleInput = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
function arena({ passives = [DM] as string[], nodes = {} as any, foes = [[11, 10]] as number[][] } = {}) {
  const s: any = freshSave(); s.seed = 'DM-GLYPH'; s.level = 15;
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = passives;
  for (const id of ['ember-form', 'quickening', 'veil-guard', 'force-channel']) s.magicSkills.learned[id] = 1;
  Object.assign(s.constellation.mods, nodes);
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: 100, stamina: 100, invulnerableUntil: 1e15 }); s.maxHp = 100; s.maxStamina = 100; s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([x, y], i) => Object.assign(createCombatant('rootBrute', x, y), { id: `foe-${i}`, hp: 50000, maxHp: 50000, damage: 0, cooldown: 99 }));
  g.lastUpdateNow = 1000;
  return { s, g, e: g.enemies[0], clock: { t: 1000 } };
}
const frame = (g: any, clock: any) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, idleInput, clock.t); clock.t += DT * 1000; };
const use = (g: any, id: string) => g.activateApertureSkillEffect(id);
const ids = (s: any) => [s.magicSkills.active?.id ?? null, s.magicSkills.active2?.id ?? null];
const spyEnded = (g: any) => { const ended: string[] = []; const own = g.skillEnded.bind(g); g.skillEnded = (id: string, ...rest: any[]) => { ended.push(id); return own(id, ...rest); }; return ended; };
const CINDER = { 'cinder-heart': true };

// ---------------------------------------------------------------- 1. Double Major endings
test('Double Major: a skill pushed out by a third fires its end effects (Ember Form\'s Cinder Heart bursts), as when its time runs out', () => {
  const { s, g, e } = arena({ nodes: CINDER }); s.constellation.caps.form = 'cinder-heart';
  const ended = spyEnded(g);
  use(g, 'ember-form'); use(g, 'quickening'); assert.deepEqual(ids(s), ['quickening', 'ember-form']); assert.deepEqual(ended, []);
  const hp = e.hp, bursts = (g.glyphVisuals || []).length;
  assert.equal(use(g, 'veil-guard'), true); assert.deepEqual(ids(s), ['veil-guard', 'quickening'], 'Ember Form (the older) gives way');
  assert.deepEqual(ended, ['ember-form'], 'through Game.skillEnded, once');
  const blast = hp - e.hp; assert.ok(blast > 0, 'Cinder Heart\'s blast struck the foe beside her');
  assert.ok((g.glyphVisuals || []).length > bursts, 'its burst is drawn');
  assert.match(g.message, /Ember Form gives way/);
  // the same blast as Ember Form ending on its own timer
  const B = arena({ passives: [], nodes: CINDER }); B.s.constellation.caps.form = 'cinder-heart';
  use(B.g, 'ember-form'); let natural = 0;
  for (let i = 0; i < 500 && B.s.magicSkills.active; i++) { const before = B.e.hp; frame(B.g, B.clock); if (!B.s.magicSkills.active) natural = before - B.e.hp; }
  assert.equal(B.s.magicSkills.active, null); assert.equal(blast, natural, `pushed out (${blast}) = timed out (${natural})`);
  // a recast of either of the two refreshes it: nothing ends
  for (const k of Object.keys(s.magicSkills.cooldowns)) s.magicSkills.cooldowns[k] = 0;
  use(g, 'quickening'); assert.deepEqual(ended, ['ember-form']); assert.deepEqual(ids(s), ['quickening', 'veil-guard']);
  // every skill pushed out ends the same way; Ember Form, pushed out again, bursts again
  for (const k of Object.keys(s.magicSkills.cooldowns)) s.magicSkills.cooldowns[k] = 0;
  use(g, 'ember-form'); assert.deepEqual(ended, ['ember-form', 'veil-guard']); use(g, 'force-channel'); assert.deepEqual(ids(s), ['force-channel', 'ember-form']); assert.deepEqual(ended, ['ember-form', 'veil-guard', 'quickening']);
  const hp2 = e.hp; use(g, 'veil-guard'); assert.deepEqual(ended, ['ember-form', 'veil-guard', 'quickening', 'ember-form']); assert.equal(hp2 - e.hp, blast, 'it bursts again');
});

test('without Double Major nothing changes: the replaced skill fires no ending, and the replace is as it always was', () => {
  const { s, g, e } = arena({ passives: [], nodes: CINDER }); s.constellation.caps.form = 'cinder-heart';
  const ended = spyEnded(g);
  use(g, 'ember-form'); const hp = e.hp, fx = g.effects.length, vis = (g.glyphVisuals || []).length;
  assert.equal(use(g, 'quickening'), true); assert.deepEqual(ids(s), ['quickening', null], 'Quickening replaces Ember Form');
  assert.deepEqual(ended, [], 'no skillEnded'); assert.equal(e.hp, hp, 'no Cinder Heart blast'); assert.equal(g.effects.length, fx); assert.equal((g.glyphVisuals || []).length, vis);
  assert.deepEqual(s.magicSkills.active, { id: 'quickening', rank: 1, remaining: s.magicSkills.active.duration, duration: s.magicSkills.active.duration }, 'the record as it always was');
  assert.equal(s.magicSkills.active2, null); assert.match(g.message, /^Quickening answers for [\d.]+s\.$/, 'the message as it always was');
});

test('Double Major text and the spider say the pushed-out skill\'s ending goes off', () => {
  assert.match(DOUBLE_MAJOR.text, /third ends the older of the two, and its ending goes off/);
  assert.match(doubleMajorFacts().third, /older of the two/); assert.match(doubleMajorFacts().third, /end effects fire/);
});

// ---------------------------------------------------------------- 2. Glyph Mine placement
const glyph = (opts: any = {}) => arena({ passives: [], nodes: { 'glyph-mine': true }, ...opts });
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

test('Glyph Mine: a targeted spell leaves its sigil where the spell lands (the foe it targets), not at her feet', () => {
  const { s, g } = glyph({ foes: [[13, 10]] });
  for (const id of ['ember-ring', 'grave-sun', 'cinder-dart']) {
    for (const k of Object.keys(s.magicSkills.cooldowns)) s.magicSkills.cooldowns[k] = 0;
    const before = g.effects.length; assert.equal(g.castSpell(id), true, id);
    const fx = g.effects[before], m = glyphMinesOf(g).at(-1);
    assert.ok(near(fx.x, 13.5) && near(fx.y, 10.45), `${id} lands on the foe`);
    assert.ok(near(m.x, fx.x) && near(m.y, fx.y), `${id}: the sigil is at the landing point (${m.x}, ${m.y})`);
  }
  assert.equal(glyphMinesOf(g).length, 1, 'each cast still bursts the sigil before it (same place)');
  // a tapped spot (no foe): the spell lands there, and so does the sigil
  const T = glyph({ foes: [[28, 28]] }); T.s.pendingAim = { x: 12.5, y: 12.45 };
  assert.equal(T.g.castSpell('ember-ring'), true); const m = glyphMinesOf(T.g)[0];
  assert.ok(near(m.x, 12.5) && near(m.y, 12.45), `tapped spot (${m.x}, ${m.y})`);
  // the numbers, limits and triggers are unchanged
  assert.deepEqual({ ...GLYPH_MINE }, { lifeMs: 4000, max: 3, trigger: .7, radius: 1.4, power: 8, share: .8 });
  assert.ok(m.until - m.born === GLYPH_MINE.lifeMs);
});

test('Glyph Mine: the sigil at the landing bursts on a foe stepping onto it there', () => {
  const { s, g, e } = glyph({ foes: [[13, 10]] }); const clock = { t: 1000 };
  assert.equal(g.castSpell('ember-ring'), true); const m = glyphMinesOf(g)[0]; assert.ok(near(m.x, 13.5));
  g.effects.length = 0; // only the sigil's burst is measured
  const hp = e.hp; frame(g, clock); assert.equal(glyphMinesOf(g).length, 0, 'the foe stands on it: it burst'); assert.ok(e.hp < hp);
  void s;
});

test('Glyph Mine: a spell centred on her (or with no landing point) leaves the sigil at her feet', () => {
  const at = (g: any) => { const m = glyphMinesOf(g).at(-1); return [m.x, m.y]; }, feet = (g: any) => [g.player.x + .5, g.player.y + .45];
  { const { g } = glyph({ foes: [[28, 28]] }); assert.equal(g.castSpell('ember-ring'), true); assert.deepEqual(at(g), feet(g), 'no target: the spell lands where she stands'); }
  for (const id of ['aegis', 'imbue-weapon', 'fire-burst', 'cripple-vortex', 'orbit-volley']) {
    const { g } = glyph({ foes: [[13, 10]] }); assert.equal(g.castSpell(id), true, id); assert.deepEqual(at(g), feet(g), `${id}: at her feet`);
  }
  // passiveCast alone (no landing point), as tests and other callers use it
  { const { g } = glyph(); g.passiveCast(1000); assert.deepEqual(at(g), feet(g)); }
  // Kneecapper's ball comes down on the foe: its sigil is there
  { const { g } = glyph({ foes: [[13, 10]] }); assert.equal(g.castSpell('kneecapper'), true); const [x, y] = at(g); assert.ok(Math.hypot(x - 13.5, y - 10.45) < 1e-6, `Kneecapper (${x}, ${y})`); }
});

test('Glyph Mine: a landing point she could not stand on (a wall, lava, a chasm, off the map) falls back to her feet', () => {
  for (const [kind, blocked] of [['wall', true], ['lava', false], ['canyon', false]] as [string, boolean][]) {
    const { s, g } = glyph({ foes: [[28, 28]] }); const t = g.map.tiles[10 * 32 + 13]; t.kind = kind; t.blocked = blocked; s.pendingAim = { x: 13.5, y: 10.45 };
    assert.equal(g.castSpell('ember-ring'), true, kind); const fx = g.effects.at(-1), m = glyphMinesOf(g)[0];
    assert.ok(near(fx.x, 13.5), `${kind}: the spell still lands where it was aimed`);
    assert.ok(near(m.x, 10.5) && near(m.y, 10.45), `${kind}: the sigil falls back to her feet (${m.x}, ${m.y})`);
  }
  const { g } = glyph(); g.passiveCast(1000, { x: -5, y: 3 }); assert.ok(near(glyphMinesOf(g)[0].x, 10.5), 'off the map');
  const B = glyph(); B.g.passiveCast(1000, { x: NaN, y: 3 }); assert.ok(near(glyphMinesOf(B.g)[0].x, 10.5), 'not a number');
});

test('Glyph Mine text and the spider say where the sigil goes', () => {
  assert.match(PASSIVE_TEXT['glyph-mine'], /where it lands/); assert.match(NODE_EFFECTS['glyph-mine'].spells, /where it lands/);
  const row: any = PROGRESSION_ROWS.find((q: any) => q.own?.[0] === 'node' && q.own?.[1] === 'glyph-mine'); assert.ok(row, 'the Glyph Mine row');
  const F: any = rowFacts(row); assert.match(F.placement, /where the spell lands/); assert.match(F.placement, /at your feet/);
});

test('60 s of every spell cast each frame with cooldowns wiped and Glyph Mine held: bounded mines, no NaN', () => {
  const { s, g, clock } = glyph({ foes: [[13, 10], [8, 12], [16, 14]] });
  const spells = ['cinder-dart', 'ember-ring', 'grave-sun', 'gravity-well', 'stillpoint', 'aegis', 'fire-burst', 'kneecapper', 'cripple-vortex', 'orbit-volley'];
  for (let i = 0; i < Math.round(60 / DT); i++) {
    for (const k of Object.keys(s.magicSkills.cooldowns)) s.magicSkills.cooldowns[k] = 0; g.player.stamina = 100; g.lastUpdateNow = clock.t;
    g.castSpell(spells[i % spells.length]); frame(g, clock);
    const mines = glyphMinesOf(g); assert.ok(mines.length <= GLYPH_MINE.max);
    for (const m of mines) assert.ok(Number.isFinite(m.x) && Number.isFinite(m.y) && m.x >= 0 && m.y >= 0 && m.x <= 32 && m.y <= 32);
  }
  assert.ok(Number.isFinite(g.player.x) && Number.isFinite(g.player.hp));
  assert.ok(g.effects.length < 400 && g.projectiles.length < 200, `bounded (${g.effects.length}, ${g.projectiles.length})`);
});
