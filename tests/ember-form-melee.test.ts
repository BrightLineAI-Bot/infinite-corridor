// Ember Form's melee part is a share on every melee blow while it holds (Tim, 2026-11-29: "it should synergize with all melee
// hits"; it was a flat +2 + 2 x rank on the melee bonus). constellation.ts EMBER_FORM_MELEE, game.ts emberScale. The reach part
// stays; the Cripple clones keep their own link (never both); the Quandrix Staff and tool shots take none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { EMBER_FORM_MELEE, emberMeleeScale, SKILL_MELEE, skillMeleeBonus, skillReachBonus } from '../src/constellation.ts';
import { APERTURE_SKILLS } from '../src/items.ts';
import { createCombatant } from '../src/combat.ts';

const item = (id: string, name: string, slot = 'primary') => ({ id, name, slot, power: 10, tier: 'rare', affixes: [] });
function game(primary: any, rank = 3, on = true, secondary: any = null) {
  const s: any = freshSave(); s.seed = 'EMBER'; s.level = 20; s.stats = { Might: 21, Finesse: 21, Focus: 21, Vigor: 1, Resolve: 1 }; s.equipment.primary = primary; s.equipment.secondary = secondary;
  s.magicSkills.learned = { 'ember-form': rank }; s.magicSkills.active = on ? { id: 'ember-form', remaining: 3, rank } : null;
  return new Game(s, 0) as any;
}

test('the table: a share by rank, 1 when it does not hold; the flat melee part is gone, the reach part stays', () => {
  assert.ok(EMBER_FORM_MELEE.base > 0 && EMBER_FORM_MELEE.perRank > 0);
  for (const r of [1, 2, 3]) assert.ok(Math.abs(emberMeleeScale(game(null, r).save) - (1 + EMBER_FORM_MELEE.base + EMBER_FORM_MELEE.perRank * r)) < 1e-12, `rank ${r}`);
  assert.equal(emberMeleeScale(game(null, 3, false).save), 1); assert.equal(emberMeleeScale({}), 1);
  assert.equal(skillMeleeBonus({ id: 'ember-form', remaining: 3 }, 3), 0, 'no flat melee bonus'); assert.ok(skillReachBonus({ id: 'ember-form', remaining: 3 }, 3) > 0, 'reach stays');
  assert.equal(SKILL_MELEE['force-channel'].melee[1], 2, 'Force Channel untouched');
  assert.equal(APERTURE_SKILLS['ember-form'].maxRank, 3); assert.match(APERTURE_SKILLS['ember-form'].description, /%/);
});

test('every melee power path takes it: swings, arts, the fists, the melee tools; the staff, the golem and the hatchling do not', () => {
  const pairs: [string, (g: any) => number, any, any?][] = [
    ['fists', (g) => g.fistPower(), item('primary-iron-fists', 'Iron Fists')],
    ['cleaver arts', (g) => g.meleePower(), item('primary-verge-cleaver', 'Verge Cleaver')],
    ['pike arts', (g) => g.meleePower(), item('primary-cinder-pike', 'Cinder Pike')],
    ['Hammerfall', (g) => g.toolPower(), item('primary-iron-fists', 'Iron Fists'), item('secondary-hammerfall', 'Hammerfall', 'secondary')],
    ['Ki Blast', (g) => g.kiBlastPower(0), item('salvage-blade', 'Salvage Blade')],
  ];
  for (const [label, f, p, t] of pairs) { const on = game(p, 3, true, t), off = game(p, 3, false, t); assert.ok(Math.abs(f(on) / f(off) - emberMeleeScale(on.save)) < 1e-9, label); }
  { const on = game(item('primary-iron-fists', 'Iron Fists'), 3, true, item('secondary-hammerfall', 'Hammerfall', 'secondary')), off = game(item('primary-iron-fists', 'Iron Fists'), 3, false, item('secondary-hammerfall', 'Hammerfall', 'secondary')); assert.equal(on.toolPower(false), off.toolPower(false), 'the golem\'s punches'); }
  { const staff = { id: 'primary-quandrix-staff', name: 'Quandrix Staff', slot: 'primary', power: 10, tier: 'rare', affixes: [] }; const on = game(staff), off = game(staff, 3, false); assert.equal(on.quandrixPower(), off.quandrixPower(), 'the Quandrix Staff (magic)'); assert.equal(on.meleePower(), off.meleePower()); }
  { const on = game(item('salvage-blade', 'Salvage Blade')), off = game(item('salvage-blade', 'Salvage Blade'), 3, false); assert.equal(on.meleeCore(), off.meleeCore(), 'the core (the hatchling, the staff)'); assert.equal(characterStats(on.save).meleeBonus, characterStats(off.save).meleeBonus, 'no flat bonus'); }
});

test('a swing deals the share more on the same foe while it holds', () => {
  const hit = (on: boolean) => {
    const g = game(item('primary-cinder-pike', 'Cinder Pike'), 3, on); g.map = { ...g.map, width: 20, height: 20, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 400 }, (_, i) => ({ x: i % 20, y: Math.floor(i / 20), kind: 'ash', blocked: false })) };
    g.area = 'dungeon'; Object.assign(g.player, { x: 5, y: 5, facing: 'right', invulnerableUntil: 1e15 }); g.save.lastAim = { x: 1, y: 0 };
    g.enemies = [Object.assign(createCombatant('ashling', 6.2, 5), { id: 'd', hp: 1e6, maxHp: 1e6, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] })];
    let t = 1000; const input = (p: boolean) => ({ state: { x: 0, y: 0 }, consume: (k: string) => p && k === 'attack', held: () => false });
    g.update(.02, input(true), t); for (let i = 0; i < 40; i++) { t += 20; g.update(.02, input(false), t); if (g.save.magicSkills.active) g.save.magicSkills.active.remaining = 3; }
    return 1e6 - g.enemies[0].hp;
  };
  const on = hit(true), off = hit(false); assert.ok(off > 0); const k = 1 + EMBER_FORM_MELEE.base + EMBER_FORM_MELEE.perRank * 3;
  assert.ok(on / off > k * .9 && on / off < k * 1.1, `x${(on / off).toFixed(3)} (table x${k})`);
});
