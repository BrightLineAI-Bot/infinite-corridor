// Tim, 2026-12-20: "He's supposed to be fifty percent, but his health is ridiculous... this blob is just clapping me." The Poison
// Crypt's Mire Heart is half the Morphing Blob (game.ts createEnemyFromSpawn), but on fresh ground it then took its region as an
// ordinary foe does (game.ts regionalScale: the full regional multipliers, ×7.21 health and ×3.52 blows at ring 82), where a world
// Blob takes the beasts' gentler ramp and Torment. His Heart at ring 82 had 5,835,976 health and 6,589 blows (half a Blob there:
// ~723k and 1,872). It now ramps as the Blob does (MIRE_HEART_VITALS 2), and a Heart saved before is retuned on load, wounds kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rollMireCrypt, MIRE_CRYPT } from '../src/underlands.ts';
import { Game, pinDungeonLayout, characterStats, regionalScale, ordinaryThreat } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { dungeonHistory } from '../src/interactions.ts';
import { freshSave } from '../src/types.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { WORLD_BEASTS, MIRE_HEART_VITALS, tuneWorldBeast } from '../src/world-beasts.ts';
import { regionalThreat } from '../src/world.ts';

function crypt(seed, rx, ry, level = 35) {
  const s = freshSave(seed); s.seed = seed; s.level = level; s.statPoints = level * 3; let id = null;
  for (let i = 0; i < 4000 && !id; i++) if (rollMireCrypt(seed, `dungeon:${seed}:g1:${i}:3:x`, 5)) id = `dungeon:${seed}:g1:${i}:3:x`;
  const g = new Game(s, 0); g.rx = rx; g.ry = ry; s.session.activeDungeonId = id; s.session.dungeonReturn = { rx, ry, x: 16, y: 16 };
  const h = dungeonHistory(s, id); h.ladder = { version: 1, tier: 13 }; pinDungeonLayout(s, id); h.visits++; h.visitOpen = true; g.loadArea('dungeon');
  return { s, g, id };
}
const heartOf = (g) => g.enemies.find((e) => e.mireHeart && !e.dead);
// The world Morphing Blob a world beast would be at the same place, for the same Wayfarer.
const worldBlob = (s, rx, ry) => regionalScale(tuneWorldBeast(createCombatant('morphingBlob', 0, 0, true, []), s, 'morphingBlob', characterStats(s)), regionalThreat(rx, ry));

test('the Mire Heart is half the world Blob at the same place, near and far, never the ordinary regional threat', () => {
  for (const [rx, ry] of [[19, 80], [150, 40], [300, 0]]) {
    const { s, g } = crypt('MHV', rx, ry), heart = heartOf(g), blob = worldBlob(s, rx, ry);
    const merged = Math.max(0, Number(g.mireHere()?.state.merged) || 0), share = MIRE_CRYPT.heartHp * (1 + merged * MIRE_CRYPT.mergeHp);
    assert.ok(heart, 'the Heart'); assert.equal(heart.threatRing, blob.threatRing, 'it took its region');
    assert.ok(Math.abs(heart.maxHp / blob.maxHp - share) < .005, `ring ${blob.threatRing}: health ${heart.maxHp} is ${share} of the Blob's ${blob.maxHp}`);
    assert.ok(Math.abs(heart.damage - blob.damage) <= 1, `ring ${blob.threatRing}: blows ${heart.damage} are the Blob's ${blob.damage}`);
    assert.equal(heart.heartVitals, MIRE_HEART_VITALS);
    assert.ok(heart.maxHp < blob.maxHp, 'below the Blob');
  }
});

test('a Heart saved with the inflated health is retuned on load, keeping its wounds; a current one is left alone', () => {
  const { g, id } = crypt('MHW', 19, 80), heart = heartOf(g), full = heart.maxHp, blow = heart.damage;
  // as release 1337 saved it: the ordinary regional multipliers on top, no heartVitals
  const q = regionalThreat(19, 80); Object.assign(heart, { maxHp: Math.round(full * q.hpMultiplier), damage: Math.round(blow * q.damageMultiplier) }); heart.hp = Math.round(heart.maxHp * .4); delete heart.heartVitals;
  g.snapshotArea(); const snap = g.exportSnapshot(1000);
  const saved = snap.session.areas[id]?.enemies?.find((e) => e.mireHeart); assert.ok(saved && saved.maxHp > full * 5 && saved.heartVitals === undefined, `saved inflated (${saved?.maxHp})`);
  const back = deserializeSave(serializeSave(snap)), g2 = new Game(back, 2000), h2 = heartOf(g2);
  assert.ok(h2, 'the Heart stands');
  assert.equal(h2.maxHp, full, `its health is half the Blob's again (${h2.maxHp} vs ${full})`);
  assert.equal(h2.damage, blow, 'its blows are the Blob\'s again');
  assert.ok(Math.abs(h2.hp / h2.maxHp - .4) < .01, `its wounds are kept (${h2.hp}/${h2.maxHp})`);
  assert.equal(h2.heartVitals, MIRE_HEART_VITALS);
  // and again: no further change
  h2.hp = Math.round(h2.maxHp * .3); g2.snapshotArea(); const third = new Game(deserializeSave(serializeSave(g2.exportSnapshot(3000))), 4000), h3 = heartOf(third);
  assert.equal(h3.maxHp, full); assert.ok(Math.abs(h3.hp / h3.maxHp - .3) < .01, 'a current Heart keeps its health and wounds');
});

test('other dungeon guardians still take the ordinary regional threat', () => {
  const q = regionalThreat(19, 80), plain = createCombatant('morphingBlob', 0, 0, true, []); plain.dungeonRole = 'gateWarden'; const hp = plain.maxHp;
  regionalScale(plain, q); assert.equal(plain.maxHp, Math.round(hp * q.hpMultiplier * ordinaryThreat(q.ring).hp), 'a gate warden that is not the Heart is unchanged');
  assert.ok(WORLD_BEASTS.morphingBlob, 'the Blob row');
});
