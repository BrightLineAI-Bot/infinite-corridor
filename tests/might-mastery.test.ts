// Might Mastery and package C2 (Tim, 2026-11-29): every blow of a weapon or tool that scales with Might deals
// x (1 + k x (Might - 1)^exp); the Iron Fists' perfect and beat shares 1.3, every step charges without Echo glyphs; the Verge
// Cleaver's step shares x1.25 (with its Severed status). Finesse and Focus weapons and tools never read it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { MIGHT_MASTERY, mightMastery, IRON_FISTS } from '../src/brawler-spells.ts';
import { AWAKENED_ARTS } from '../src/weapon-arts.ts';
import { PRIMARY_SWINGS } from '../src/melee-swing.ts';

const item = (id: string, name: string, slot = 'primary', extra = {}) => ({ id, name, slot, power: 10, tier: 'rare', affixes: [], ...extra });
function game(Might: number, Finesse = 1, Focus = 1, primary: any = item('primary-iron-fists', 'Iron Fists'), secondary: any = null) {
  const s: any = freshSave(); s.seed = 'MIGHT-MASTERY'; s.level = 20; s.stats = { Might, Finesse, Focus, Vigor: 1, Resolve: 1 }; s.equipment.primary = primary; s.equipment.secondary = secondary;
  return new Game(s, 0) as any;
}

test('the curve: a data table, 1 at Might 1, concave, x1.33 at 21, x1.58 at 81 and x1.94 at 275 (Tim, 2026-11-29: slower growth)', () => {
  assert.deepEqual({ ...MIGHT_MASTERY }, { k: .1, exp: .4 });
  const at = (m: number) => mightMastery({ stats: { Might: m } });
  assert.equal(at(1), 1); assert.equal(mightMastery({}), 1); assert.equal(mightMastery({ stats: { Might: NaN } }), 1);
  assert.ok(Math.abs(at(21) - (1 + .1 * 20 ** .4)) < 1e-12); assert.ok(Math.abs(at(21) - 1.331) < .01); assert.ok(Math.abs(at(81) - 1.577) < .01); assert.ok(Math.abs(at(275) - 1.944) < .01);
  assert.ok(at(41) - at(21) < at(21) - at(1), 'concave');
});

test('C2: the fists\' timing rewards 1.3, every step and the kick charge with no Echo glyph; the Cleaver\'s shares x1.25', () => {
  assert.equal(IRON_FISTS.perfectShare, 2.3 /* 1.3 from C2 until 2026-12-05: Perfect Rhythm */); assert.equal(IRON_FISTS.beatShare, 1.3); assert.equal(IRON_FISTS.rhythmBonus, 9.1 /* 13 before the 2026-11-29 fists trim (x.7 with every share) */);
  assert.ok(IRON_FISTS.punches.every((p: any) => !p.echoes)); assert.equal(AWAKENED_ARTS.moves.roundhouse.echoes, 0);
  const g = game(1); for (const step of [1, 2, 3]) assert.equal(g.fistChargeable(step), true, `step ${step} charges`);
  const C = PRIMARY_SWINGS['verge-cleaver']; assert.deepEqual(C.steps.map((s: any) => s.share), [1.35 * 1.25, 1.35 * 1.25, 2.1 * 1.25]); assert.equal(C.extraShare, 1.6 * 1.25);
});

test('Might-scaled blows take it: the fists, a Verge Cleaver hit, Hammerfall\'s power, the Bombard; Finesse and Focus pieces do not', () => {
  // the fists: (base + power + bonus) x mastery
  { const a = game(1), b = game(21); const raw = (g: any) => (IRON_FISTS.base + 10 * IRON_FISTS.perPower + g.weaponBonus()); assert.ok(Math.abs(b.fistPower() / raw(b) / (a.fistPower() / raw(a)) - mightMastery(b.save)) < 1e-9); }
  for (const [label, p] of [['Verge Cleaver', item('primary-verge-cleaver', 'Verge Cleaver')], ['Iron Fists', item('primary-iron-fists', 'Iron Fists')]] as any) {
    const b = game(21, 1, 1, p); assert.ok(Math.abs(b.primaryMight() - mightMastery(b.save)) < 1e-12, label); assert.ok(Math.abs(b.meleePower() / b.meleeCore() - mightMastery(b.save)) < 1e-9, `${label} arts`); }
  for (const [label, p] of [['Cinder Pike', item('primary-cinder-pike', 'Cinder Pike')], ['Salvage Blade', item('salvage-blade', 'Salvage Blade')]] as any) {
    const b = game(81, 1, 1, p); assert.equal(b.primaryMight(), 1, label); assert.equal(b.meleePower(), b.meleeCore(), label); }
  { const b = game(41, 1, 1, item('primary-iron-fists', 'Iron Fists'), item('secondary-hammerfall', 'Hammerfall', 'secondary')); assert.ok(Math.abs(b.toolMight() - mightMastery(b.save)) < 1e-12, 'Hammerfall'); }
  { const b = game(41, 1, 1, item('primary-iron-fists', 'Iron Fists'), item('secondary-rift-bombard', 'Rift Bombard', 'secondary')); assert.ok(b.toolMight() > 1, 'the Bombard'); }
  { const b = game(41, 1, 1, item('primary-iron-fists', 'Iron Fists'), item('secondary-needle-caster', 'Needle Caster', 'secondary')); assert.equal(b.toolMight(), 1, 'a Finesse tool'); }
});

test('Focus and Finesse builds are unchanged: Might Mastery reads only Might, so their numbers do not move with it', () => {
  const pike = item('primary-cinder-pike', 'Cinder Pike'), staff = item('salvage-blade', 'Salvage Blade');
  // the same Finesse/Focus build with Might 1 and Might 61: a Finesse or Focus weapon's hit differs only by the melee bonus Might
  // already gave before (none: it reads its own stat), so the power is the same
  for (const p of [pike, staff]) { const a = game(1, 41, 41, p), b = game(61, 41, 41, p); assert.equal(a.meleePower(), b.meleePower()); assert.equal(b.primaryMight(), 1); assert.equal(b.toolMight(), 1); }
});
