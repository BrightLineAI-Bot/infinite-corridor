// Essence Walk's stamina-cast power (Tim, 2026-11-29: spells cast for stamina through Essence Walk get a power boost).
// brawler-spells.ts ESSENCE_WALK.staminaCastPower: a recovering spell cast for stamina is (1 + staminaCastPower) stronger, through
// game.ts spellPower, so whatever that cast makes carries it (pulses, shells, the vortex's stacks, Kneecapper's burst and stacks,
// the Orbit Volley's launched ball). A ready spell cast as usual is not boosted, inside the window or out of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { snapshotSave, splitSnapshot, assembleSave, validateJourney } from '../src/persistence.ts';
import { createCombatant } from '../src/combat.ts';
import { SPELLS } from '../src/items.ts';
import { ESSENCE_WALK, essenceCastScale } from '../src/brawler-spells.ts';
import { CRIPPLE_VORTEX, KNEECAPPER } from '../src/cripple-spells.ts';
import { CRIPPLE } from '../src/cripple.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const HP = 5e9, E = ESSENCE_WALK;
function build() {
  const s: any = freshSave(); s.seed = 'ESSENCE-BOOST'; s.level = 28; s.weaponLevel = 12; s.perception.aperture = 17900;
  s.stats = { Might: 1, Finesse: 6, Focus: 200, Vigor: 77, Resolve: 75 };
  s.equipment.primary = { id: 'primary-ref', name: 'Verge Cleaver', slot: 'primary', power: 44, tier: 'relic', basePower: 34, upgradeRank: 10, affixes: [], glyphs: [] };
  s.equipment.secondary = null; s.spellGlyphs = {};
  const st = characterStats(s); s.maxHp = st.maxHp; s.maxStamina = st.maxStamina;
  return s;
}
function ready(t = 1000, s = build()) {
  const g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: s.maxHp, stamina: s.maxStamina, invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = [Object.assign(createCombatant('rootBrute', 13.2, 10), { id: 'a', hp: HP, maxHp: HP, damage: 0, cooldown: 99, speed: 0 })];
  g.update(.05, idle, t); g.lastUpdateNow = t; return g;
}
const cds = (g: any) => g.save.magicSkills.cooldowns;
// The power the cast of `id` just made: its new effect's or shot's damage, the vortex's stack power, the launched volley's.
function made(g: any, id: string, before: { fx: number, shots: number }) {
  if (id === 'cripple-vortex') return g.crippleVortex.power;
  if (id === 'kneecapper') { const k = g.projectiles.slice(before.shots).find((p: any) => p.kneecap); return { damage: k.damage, stacks: k.kneecap.power }; }
  if (id === 'fire-burst') return g.projectiles.slice(before.shots).find((p: any) => p.fireBomb).damage;
  return g.effects.slice(before.fx).find((f: any) => f.kind === id && !f.echo).damage;
}
// Casts `id` at `t` (stamina refilled) and returns what it made; Orbit Volley gathers and launches.
function castAt(g: any, id: string, t: number) {
  g.lastUpdateNow = t; g.player.stamina = g.save.maxStamina; const before = { fx: g.effects.length, shots: g.projectiles.length };
  assert.equal(g.castSpell(id), true, `${id} casts: ${g.message}`);
  if (id === 'orbit-volley') { g.lastUpdateNow = t + 300; assert.equal(g.castSpell(id), true, 'launch'); const d = g.orbit.flight.damage; g.orbit = null; return d; }
  return made(g, id, before);
}
const SPELLS_MADE = ['cinder-dart', 'ember-ring', 'grave-sun', 'gravity-well', 'stillpoint', 'fire-burst', 'orbit-volley', 'cripple-vortex', 'kneecapper'];
const near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) <= 1 + b * 1e-9, `${what}: ${a} vs ${b}`);

test('the boost is a data value: +25%, and the texts say so', () => {
  assert.equal(E.staminaCastPower, .25); assert.equal(essenceCastScale(), 1.25);
  assert.match(SPELLS['essence-walk'].text, /25% harder/);
  const row: any = PROGRESSION_ROWS.find((r: any) => r.id === 'spell:essence-walk'); assert.ok(row); assert.match(JSON.stringify(row), /25% harder/);
});

test('a recovering spell cast for stamina makes ×1.25 of a ready cast, whatever it makes; a ready cast inside the window is not boosted', () => {
  for (const id of SPELLS_MADE) {
    const g = ready(); let t = 1000;
    const base = castAt(g, id, t); // ready, no window
    assert.ok(cds(g)[`spell:${id}`] > 0, `${id} is recovering`);
    t += 50; g.lastUpdateNow = t; cds(g)['spell:essence-walk'] = 0; assert.equal(g.castSpell('essence-walk'), true);
    if (id === 'cripple-vortex') g.crippleVortex = null; // so the renewal reads the stack power afresh
    const boosted = castAt(g, id, t + 10);
    assert.equal(g._essencePower, 0, `${id}: the boost ends with the cast`);
    if (id === 'kneecapper') {
      near(boosted.damage, base.damage * 1.25, `${id} burst`);
      assert.ok(base.stacks < CRIPPLE.maxPower / 1.25, 'the stacks are under their cap at this build');
      near(boosted.stacks, base.stacks * 1.25, `${id} stacks`);
    } else if (id === 'cripple-vortex') {
      assert.ok(base < CRIPPLE_VORTEX.maxPower / 1.25, 'under its cap'); near(boosted, base * 1.25, id);
    } else near(boosted, base * 1.25, id);
    // a ready spell inside the window: as usual
    cds(g)[`spell:${id}`] = 0; if (id === 'cripple-vortex') g.crippleVortex = null;
    const plain = castAt(g, id, t + 20);
    assert.deepEqual(plain, base, `${id}: a ready cast inside the window is unboosted`);
  }
});

test('after the window closes there is no boost: a ready cast is plain and a recovering one is refused', () => {
  const g = ready(); const base = castAt(g, 'grave-sun', 1000);
  g.lastUpdateNow = 1100; assert.equal(g.castSpell('essence-walk'), true);
  const boosted = castAt(g, 'grave-sun', 1200); near(boosted, base * 1.25, 'inside');
  const after = 1100 + E.seconds * 1000 + 50; g.lastUpdateNow = after; cds(g)['spell:grave-sun'] = 3;
  assert.equal(g.castSpell('grave-sun'), false, 'recovering, no window: refused');
  cds(g)['spell:grave-sun'] = 0; assert.equal(castAt(g, 'grave-sun', after), base, 'ready, no window: plain');
});

test('the number is read from the table', () => {
  const was = E.staminaCastPower;
  try {
    E.staminaCastPower = .5; assert.equal(essenceCastScale(), 1.5);
    const g = ready(); const base = castAt(g, 'cinder-dart', 1000); g.lastUpdateNow = 1050; g.castSpell('essence-walk');
    near(castAt(g, 'cinder-dart', 1100), base * 1.5, 'at +50%');
    for (const bad of [-1, NaN, 0, 'x']) { (E as any).staminaCastPower = bad; assert.equal(essenceCastScale(), 1, String(bad)); }
  } finally { E.staminaCastPower = was; }
});

test('exact resume: the window is restored, the boost is never saved, and it still applies only to stamina casts', () => {
  const g = ready(); const base = castAt(g, 'gravity-well', 1000);
  g.lastUpdateNow = 1100; g.castSpell('essence-walk'); castAt(g, 'gravity-well', 1200);
  const { main, puts } = splitSnapshot(snapshotSave(g.exportSnapshot(1300)));
  assert.ok(!JSON.stringify(main).includes('essencePower'), 'the boost is not saved');
  const v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts)))); assert.equal(v.health, 'healthy', v.error);
  const later = 400000, h: any = new Game(v.save, later);
  h.map = g.map; h.area = 'dungeon'; Object.assign(h.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); h.enemies = g.enemies; h.save.lastAim = { x: 1, y: 0 };
  assert.ok(!(h._essencePower > 1), 'no boost carried'); assert.ok(h.essenceUntil > later, 'the window is restored');
  assert.ok(cds(h)['spell:gravity-well'] > 0, 'still recovering');
  near(castAt(h, 'gravity-well', later + 10), base * 1.25, 'a stamina cast after resume');
  cds(h)['spell:gravity-well'] = 0; assert.equal(castAt(h, 'gravity-well', later + 20), base, 'a ready cast after resume');
});

test('60 s of every spell cast for stamina each frame: no NaN, bounded effects and shots, never a lingering boost', () => {
  const g = ready(); let t = 1000, most = 0;
  for (let i = 0; i < 1200; i++) {
    t += 50; g.lastUpdateNow = t; g.player.stamina = g.save.maxStamina; g.player.hp = g.save.maxHp;
    if (!(t < (g.essenceUntil || 0))) { cds(g)['spell:essence-walk'] = 0; g.castSpell('essence-walk'); }
    const id = SPELLS_MADE[i % SPELLS_MADE.length]; if (!(cds(g)[`spell:${id}`] > 0)) cds(g)[`spell:${id}`] = 5;
    g.castSpell(id); assert.ok(!(g._essencePower > 1));
    g.update(.05, idle, t);
    most = Math.max(most, g.effects.length + g.projectiles.length);
    for (const q of [...g.effects, ...g.projectiles]) if (q.damage != null) assert.ok(Number.isFinite(q.damage), `${q.kind || q.id} damage`);
  }
  assert.ok(Number.isFinite(g.enemies[0].hp) && g.enemies[0].hp < HP, 'the foe took finite damage');
  assert.ok(most < 400, `effects and shots stay bounded (${most})`);
});
