// The Pachydomus (Tim, 2026-11-28): the Pachycephalosaurus's player-facing name is now "the Pachydomus" (its ids, kind and save keys
// stay `pachy`), and it roams as a world beast too (world-beasts.ts WORLD_BEASTS.pachy, listed last), like the Wild Stegosaurus, the
// Spinosaurus and the Earth Apatosaurus, while its big rooms and its rock ambush stay as they were.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, PLACEMENT, PASSING, ENCOUNTER, ensureWorldBeasts, worldBeastFor, passingBeastFor, beastProfileVitals, worldBeastSlain } from '../src/world-beasts.ts';
import { PACHY, PACHY_ATTACKS, PACHY_PROFILE, PACHY_KIND } from '../src/pachy.ts';
import { MONSTER_PACK } from '../src/monster-pack.ts';
import { DINO_DUEL, duelText, duelPair } from '../src/dino-duel.ts';
import { LINER_NOTES } from '../src/soundtrack-songs.ts';
import { BOSS_THEMES, bossKey } from '../src/soundtrack-director.ts';
import { WAYMARK_GUIDES } from '../src/waymark-guides.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const NAME = 'Pachydomus', OLD = /Pachycephalosaur/;
const sectionMap = (kind = 'grass') => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind, blocked: kind !== 'grass' })), objects: [] });
function onlyPachy(s) { ensureWorldBeasts(s); for (const id of WORLD_BEAST_IDS) s.worldBeasts[id].cooldown = id === 'pachy' ? 0 : 1e9; s.perception = { ...(s.perception || {}), aperture: 1e6 }; s.beastGap = { fresh: 6, recent: [] }; }

test('the rename: every player-facing string says the Pachydomus; ids, kind and save keys stay pachy', () => {
  assert.equal(PACHY_PROFILE.name, `The ${NAME}`); assert.equal(MONSTER_PACK.pachy.name, `The ${NAME}`); assert.equal(WORLD_BEASTS.pachy.name, `The ${NAME}`);
  assert.equal(DINO_DUEL.names.pachy, `the ${NAME}`); assert.equal(duelText('eaten', { kind: 'spinoRex' }, { kind: 'pachy' }), `The Spinosaurus devours the ${NAME}. Its spoils are lost.`);
  for (const k of ['armor', 'fossil', 'burst']) assert.ok(PACHY.text[k].includes(NAME), k);
  const B = WORLD_BEASTS.pachy, lines = [...Object.values(PACHY.text), ...Object.values(PACHY_ATTACKS).flatMap((a) => [a.name, a.text]), B.name, B.arrive, B.flee, B.homeLine, B.slain, B.gone, MONSTER_PACK.pachy.name, MONSTER_PACK.pachy.epithet, DINO_DUEL.names.pachy];
  for (const line of lines) assert.doesNotMatch(String(line), OLD, line);
  for (const k of ['arrive', 'flee', 'homeLine', 'slain', 'gone']) assert.ok(B[k].includes(NAME), k);
  const note = LINER_NOTES.find((n) => n.id === 'skullDrum'); assert.equal(note.title, 'The Skull Drum'); assert.ok(note.moment.includes(NAME));
  assert.equal(PACHY_KIND, 'pachy'); assert.equal(B.kind, 'pachy'); assert.ok(MONSTER_PACK.pachy);
});

test('the world-beast row: listed last, land only, minDepth 6, home in the deep woods, its numbers from PACHY_PROFILE', () => {
  const B = WORLD_BEASTS.pachy; assert.equal(WORLD_BEAST_IDS.at(-1), 'pachy', 'listed last: every older beast rolls as it did');
  assert.deepEqual(WORLD_BEAST_IDS.slice(-4), ['wildStego', 'spinoRex', 'earthApato', 'pachy']);
  assert.equal(B.minDepth, 6); assert.equal(B.home, 'forest'); assert.equal(B.retreatMoves, 'walk'); assert.equal(B.dungeonChance, undefined);
  for (const k of ['hitsToKill', 'hpPerLevel', 'damageShare', 'speed', 'attackGap', 'staggerResistance']) assert.equal(B[k], PACHY_PROFILE[k], k);
  assert.ok(B.rewardMarks >= WORLD_BEASTS.wildStego.rewardMarks && B.rewardMarks <= WORLD_BEASTS.earthApato.rewardMarks && B.rewardPerLevel === 20);
  assert.ok(B.cooldownSlain > 0 && B.cooldownEscaped > B.cooldownSlain);
  assert.equal(BEAST_APERTURE.pachy, BEAST_APERTURE.spinoRex); assert.ok(PLACEMENT.bigBeasts.includes('pachy')); assert.ok(PASSING.not.includes('pachy'), 'never seen passing');
  assert.ok(WAYMARK_GUIDES.lairSkip.includes('pachy'), 'a lair never calls it: every lair shown before is the one it was');
  assert.ok(B.chance > 0 && B.chance <= WORLD_BEASTS.earthApato.chance);
  const total = WORLD_BEAST_IDS.reduce((n, id) => n + WORLD_BEASTS[id].chance * ENCOUNTER.chanceScale, 0); assert.ok(total < .235, `combined ${total}`);
});

test('it claims land sections deterministically, never at sea, never near home, never passing', () => {
  const walk = () => { const s = freshSave(); s.seed = 'PACHY-ROAM'; onlyPachy(s); const out = [];
    for (let i = 0; i < 4000; i++) { s.beastGap = { fresh: 6, recent: [] }; s.worldBeasts.pachy.active = null; const q = worldBeastFor(s, sectionMap(), 9 + i, 3); if (q) out.push(`${9 + i}:${q.kind}:${q.worldBeast}:${q.x},${q.y}`); }
    return out; };
  const a = walk(); assert.ok(a.length > 0, 'it claims now and then'); assert.ok(a.length < 4000 * .02, `rarely: ${a.length}`); assert.deepEqual(walk(), a, 'the same seed claims the same sections');
  for (const line of a) assert.ok(line.includes(':pachy:pachy:'), line);
  const s = freshSave(); s.seed = 'PACHY-ROAM'; onlyPachy(s);
  for (let i = 0; i < 2000; i++) { s.beastGap = { fresh: 6, recent: [] }; s.worldBeasts.pachy.active = null; assert.equal(worldBeastFor(s, sectionMap('ocean'), 9 + i, 3), null, 'never at sea'); }
  for (let i = 0; i < 60; i++) { s.beastGap = { fresh: 6, recent: [] }; assert.equal(worldBeastFor(s, sectionMap(), 1, 2), null, 'never near home'); }
  const p = freshSave(); p.seed = 'PASS'; ensureWorldBeasts(p); p.perception = { aperture: 1e6 };
  for (let i = 0; i < 3000; i++) { const q = passingBeastFor(p, sectionMap(), 9 + i, 4, i); assert.notEqual(q?.passingBeast, 'pachy'); }
});

test('every older beast rolls as it did: the new row only takes sections no older beast claimed', () => {
  const run = (withPachy) => { const s = freshSave(); s.seed = 'OLD-ROLLS'; ensureWorldBeasts(s); s.perception = { aperture: 1e6 }; if (!withPachy) s.worldBeasts.pachy.cooldown = 1e9; const out = [];
    for (let i = 0; i < 1500; i++) { for (const id of WORLD_BEAST_IDS) { s.worldBeasts[id].active = null; if (id !== 'pachy' || withPachy) s.worldBeasts[id].cooldown = 0; } s.beastGap = { fresh: 6, recent: [] };
      const q = worldBeastFor(s, sectionMap(), 7 + (i % 50), 4 + Math.floor(i / 50)); out.push(q ? q.worldBeast : '-'); }
    return out; };
  const before = run(false), after = run(true); let older = 0, pachy = 0;
  for (let i = 0; i < before.length; i++) { if (before[i] !== '-') { older++; assert.equal(after[i], before[i], `section ${i}`); } else { assert.ok(after[i] === '-' || after[i] === 'pachy', `section ${i}: ${after[i]}`); if (after[i] === 'pachy') pachy++; } }
  assert.ok(older > 50, `${older} older claims compared`);
});

test('an old save gains the row cleanly: additive, every older entry and unknown field kept', () => {
  const s = freshSave(); s.seed = 'OLD-SAVE'; ensureWorldBeasts(s); s.worldBeasts.spinoRex = { ...s.worldBeasts.spinoRex, cycle: 3, slain: 2, spoils: true, futureField: 'kept' }; s.worldBeasts.someLaterBeast = { cycle: 9 };
  delete s.worldBeasts.pachy; const raw = JSON.parse(JSON.stringify(s));
  const m = migrateSave(raw); assert.deepEqual(m.worldBeasts.pachy, { cycle: 0, cooldown: 0, active: null, slain: 0, escaped: 0 });
  assert.equal(m.worldBeasts.spinoRex.cycle, 3); assert.equal(m.worldBeasts.spinoRex.slain, 2); assert.equal(m.worldBeasts.spinoRex.spoils, true); assert.equal(m.worldBeasts.spinoRex.futureField, 'kept'); assert.deepEqual(m.worldBeasts.someLaterBeast, { cycle: 9 });
  assert.equal(m.version, 14); assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(m))).worldBeasts, m.worldBeasts, 'idempotent');
  const f = freshSave(); ensureWorldBeasts(f); assert.deepEqual(f.worldBeasts.pachy, { cycle: 0, cooldown: 0, active: null, slain: 0, escaped: 0 });
});

function huntGame(seed) {
  for (let ry = 4; ry < 40; ry++) {
    const s = freshSave(); s.seed = seed; ensureWorldBeasts(s); s.perception = { ...(s.perception || {}), aperture: 1e6 };
    for (const id of WORLD_BEAST_IDS) s.worldBeasts[id].cooldown = 1e9;
    s.worldBeasts.pachy.cooldown = 0; s.worldBeasts.pachy.active = { rx: 8, ry, tries: 0 };
    const g = new Game(s, 0); g.rx = 8; g.ry = ry; g.loadArea('overworld');
    const e = g.enemies.find((q) => q.worldBeast === 'pachy'); if (e) return { g, s, e };
  }
  return null;
}
test('a real-game hunt starts tuned as a world beast, plays the Skull Drum, duels, resumes exactly and pays its bounty once', () => {
  const h = huntGame('PACHY-HUNT'); assert.ok(h, 'its hunt begins in the held section'); const { g, s, e } = h;
  assert.equal(e.kind, 'pachy'); assert.equal(e.boss, true); assert.ok(!e.pachyRoom && !e.pachyAmbush && !e.pachyDisguised, 'the roaming beast, not the room or rock one');
  assert.equal(e.id, `world-beast:pachy:${s.worldBeasts.pachy.cycle}`); assert.ok(g.message.includes(WORLD_BEASTS.pachy.arrive), g.message);
  const v = beastProfileVitals(WORLD_BEASTS.pachy, s, characterStats(s)); assert.ok(e.maxHp >= v.hp, `${e.maxHp} >= ${v.hp}`); assert.ok(e.damage >= v.damage);
  assert.equal(bossKey(e), 'pachy'); assert.equal(BOSS_THEMES[bossKey(e)], 'skullDrum');
  assert.ok(duelPair(e, createCombatant('spinoRex', 0, 0, true, [])) && duelPair(e, createCombatant('earthApato', 0, 0, true, [])), 'it still duels its rivals');
  e.hp = Math.round(e.maxHp * .6); e.aggro = true; g.snapshotArea(false);
  const r = new Game(deserializeSave(serializeSave(g.exportSnapshot(300))), 900), back = r.enemies.find((q) => q.id === e.id);
  assert.ok(back, 'resumed with its section'); assert.equal(back.hp, e.hp); assert.equal(back.maxHp, e.maxHp); assert.equal(back.worldBeast, 'pachy'); assert.equal(back.kind, 'pachy');
  assert.deepEqual(r.save.worldBeasts.pachy.active, s.worldBeasts.pachy.active);
  const marks = r.save.currency || 0, paid = worldBeastSlain(r.save, 'pachy');
  assert.equal(paid.marks, WORLD_BEASTS.pachy.rewardMarks + WORLD_BEASTS.pachy.rewardPerLevel * (r.save.level || 1)); assert.equal(r.save.currency, marks + paid.marks);
  assert.ok(paid.message.includes(WORLD_BEASTS.pachy.slain)); assert.equal(r.save.worldBeasts.pachy.active, null); assert.equal(r.save.worldBeasts.pachy.cooldown, WORLD_BEASTS.pachy.cooldownSlain); assert.equal(r.save.worldBeasts.pachy.slain, 1);
});
