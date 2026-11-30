// Full-build beast health (Tim, 2026-11-29, after release 1119): a beast's health is built from `strike` (stages.ts
// BEAST_THREAT.reference, sixth column), one blow's worth of an AVERAGE FULL build's sustained damage (weapon, tool, two spells and an
// Aperture skill, the stage's Lattice and glyphs), not the weapon's own blow (`hit`), so that build needs about 90 s standing and
// hitting. The beasts' blows (and so the blows to die) do not change; the Gate Revenant keeps its weapon-blow health.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { BEAST_THREAT, beastThreatReference, beastHealthTier } from '../src/stages.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, tuneWorldBeast, beastProfileVitals, BEAST_BALANCE } from '../src/world-beasts.ts';
import { createCombatant } from '../src/combat.ts';
import { tuneGatePredator, gateRevenantVitals, GATE_REVENANT } from '../src/monster-pack.ts';

const at = (points) => { const s = freshSave(); s.statPoints = points; return s; };

test('the strike column: a full build\'s blow, many times the weapon\'s own, rising with the points', () => {
  assert.equal(BEAST_THREAT.version, 5); // beast trim (2026-11-30)
  const R = BEAST_THREAT.reference; for (const row of R) assert.equal(row.length, 6);
  for (let i = 1; i < R.length; i++) { assert.ok(R[i][5] > R[i - 1][5], 'rises'); const k = R[i][5] / R[i][4]; assert.ok(k >= 15 && k <= 35, `${R[i][0]} points: ${k.toFixed(1)}x the weapon's blow`); }
  const mid = beastThreatReference(65); assert.ok(Math.abs(mid.strike - (R[1][5] + R[2][5]) / 2) < 1e-9, 'interpolated');
});

test('beast health is built from the strike; blows are unchanged (toughness only); the Gate Revenant still reads the weapon\'s blow', () => {
  for (const points of [0, 20, 110, 460, 900, 1400]) {
    const s = at(points), r = beastThreatReference(points);
    for (const id of WORLD_BEAST_IDS) { const P = WORLD_BEASTS[id], v = beastProfileVitals(P, s, {});
      assert.equal(v.hp, Math.round(BEAST_BALANCE.hp * BEAST_THREAT.endurance * Math.max(Number(P.nativeHpFloor) || 0, Math.round(r.strike * P.hitsToKill + P.hpPerLevel * r.level))), `${points} ${id} health`);
      assert.equal(v.damage, Math.max(1, Math.round(BEAST_BALANCE.damage * BEAST_THREAT.lethality * BEAST_THREAT.force /* beast trim (2026-11-30) */ * P.damageShare * r.toughness)), `${points} ${id} blows`); }
    const g = tuneGatePredator(Object.assign(createCombatant('gateRevenant', 0, 0, false, []), { gatePredator: true }), s, characterStats(s)), T = GATE_REVENANT;
    assert.ok(g.maxHp >= gateRevenantVitals(s, {}).hp && g.maxHp < gateRevenantVitals(s, {}, true).hp || points === 0, `${points}: a fresh Revenant on the weapon's blow`);
    assert.equal(gateRevenantVitals(s, {}).hp, Math.max(T.hpFloor, Math.round((r.hit * T.referenceHits + r.level * T.referenceLevelHp) * T.beastShare)), 'the Revenant: the weapon\'s blow');
    assert.ok(gateRevenantVitals(s, {}, true).hp >= gateRevenantVitals(s, {}).hp, 'the Stalker\'s half Revenant: the strike');
  }
  // The ring's health tier on top, unchanged.
  const s = at(460), near = regionalScale(tuneWorldBeast(createCombatant('wildStego', 0, 0, true, []), s, 'wildStego', {}), regionalThreat(15, 0)), far = regionalScale(tuneWorldBeast(createCombatant('wildStego', 0, 0, true, []), s, 'wildStego', {}), regionalThreat(190, 0));
  assert.equal(far.maxHp, Math.round(near.maxHp * beastHealthTier(190)));
});
