// The Pachydomus (Tim, 2026-11-28): the Pachycephalosaurus's player-facing name is now "the Pachydomus" (its ids, kind and save keys
// stay `pachy`), and it roams as a world beast too (world-beasts.ts WORLD_BEASTS.pachy, listed last), like the Wild Stegosaurus, the
// Spinosaurus and the Earth Apatosaurus, while its big rooms and its rock ambush stay as they were.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, PLACEMENT, PASSING, ENCOUNTER, ensureWorldBeasts, worldBeastFor, passingBeastFor, beastProfileVitals, worldBeastSlain, DINO_ROAMING, isDinoRoamer, beastClaimChance, beastClaimRoll } from '../src/world-beasts.ts';
import { FAR_REALMS, farDistance } from '../src/far-realms.ts';
import { hashSeed } from '../src/random.ts';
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
  const B = WORLD_BEASTS.pachy; assert.equal(WORLD_BEAST_IDS.at(-3), 'pachy', 'listed last: every older beast rolls as it did');
  assert.deepEqual(WORLD_BEAST_IDS.slice(-6, -2), ['wildStego', 'spinoRex', 'earthApato', 'pachy']);
  assert.equal(B.minDepth, 6); assert.equal(B.home, 'forest'); assert.equal(B.retreatMoves, 'walk'); assert.equal(B.dungeonChance, undefined);
  for (const k of ['hitsToKill', 'hpPerLevel', 'damageShare', 'speed', 'attackGap', 'staggerResistance']) assert.equal(B[k], PACHY_PROFILE[k], k);
  assert.ok(B.rewardMarks >= WORLD_BEASTS.wildStego.rewardMarks && B.rewardMarks <= WORLD_BEASTS.earthApato.rewardMarks && B.rewardPerLevel === 20);
  assert.ok(B.cooldownSlain > 0 && B.cooldownEscaped > B.cooldownSlain);
  assert.equal(BEAST_APERTURE.pachy, BEAST_APERTURE.spinoRex); assert.ok(PLACEMENT.bigBeasts.includes('pachy')); assert.ok(PASSING.not.includes('pachy'), 'never seen passing');
  assert.ok(WAYMARK_GUIDES.lairSkip.includes('pachy'), 'a lair never calls it: every lair shown before is the one it was');
  assert.ok(B.chance > 0 && B.chance <= WORLD_BEASTS.earthApato.chance);
  const total = WORLD_BEAST_IDS.reduce((n, id) => n + WORLD_BEASTS[id].chance * ENCOUNTER.chanceScale, 0); assert.ok(total < .27, `combined ${total}`);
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

// ------------------------------------------------------------------------------------------------ the dinosaurs by ring (Tim, 2026-11-28)
// "make the dinosaurs incredibly rare in the inner ring, and then in the far out they can be more common" (world-beasts.ts DINO_ROAMING).
const oldRoll = (seed, id, cycle, rx, ry) => (hashSeed(`${seed}:world-beast:${id}:v1:${cycle}:${rx}:${ry}`) % 1000) / 1000;
test('the dinosaurs by ring: one table, inner a tenth of the row, far out one shared chance, under the combined bound in both rings', () => {
  assert.deepEqual(DINO_ROAMING.kinds, ['wildStego', 'spinoRex', 'earthApato', 'pachy', 'ankylo']); assert.equal(DINO_ROAMING.inner, .1);
  assert.ok(DINO_ROAMING.far > WORLD_BEASTS.earthApato.chance && DINO_ROAMING.far <= .025);
  const inner = [9, 3], far = [FAR_REALMS.start + 5, 3]; assert.ok(farDistance(...inner) < FAR_REALMS.start && farDistance(...far) >= FAR_REALMS.start);
  for (const id of DINO_ROAMING.kinds) { assert.ok(isDinoRoamer(id)); assert.equal(beastClaimChance(id, ...inner), WORLD_BEASTS[id].chance * DINO_ROAMING.inner, id); assert.equal(beastClaimChance(id, ...far), DINO_ROAMING.far, id); }
  for (const id of WORLD_BEAST_IDS.filter((k) => !isDinoRoamer(k))) { assert.equal(beastClaimChance(id, ...inner), WORLD_BEASTS[id].chance, id); assert.equal(beastClaimChance(id, ...far), WORLD_BEASTS[id].chance, id); }
  for (const at of [inner, far]) { const total = WORLD_BEAST_IDS.reduce((n, id) => n + beastClaimChance(id, ...at) * ENCOUNTER.chanceScale, 0); assert.ok(total < .27, `${at}: combined ${total.toFixed(4)}`); }
});
test('for a fixed seed an inner section rolls far rarer than a far one, and the far one at the shared cadence', () => {
  const s = freshSave(); s.seed = 'DINO-RINGS'; const k = ENCOUNTER.chanceScale, N = 200000;
  for (const id of DINO_ROAMING.kinds) {
    let inner = 0, far = 0;
    for (let i = 0; i < N; i++) { const rx = 7 + (i % 600), ry = 3 + Math.floor(i / 600) % 300, c = Math.floor(i / 180000);
      if (beastClaimRoll(s, id, c, rx, ry) < beastClaimChance(id, rx, ry) * k) inner++;
      if (beastClaimRoll(s, id, c, FAR_REALMS.start + rx, ry) < beastClaimChance(id, FAR_REALMS.start + rx, ry) * k) far++; }
    const want = DINO_ROAMING.far * k * N; assert.ok(Math.abs(far - want) < want * .15, `${id} far ${far} ~ ${want}`);
    const wantIn = WORLD_BEASTS[id].chance * DINO_ROAMING.inner * k * N; assert.ok(Math.abs(inner - wantIn) < Math.max(12, wantIn * .35), `${id} inner ${inner} ~ ${wantIn}`);
    assert.ok(inner * 5 < far, `${id}: ${inner} inner against ${far} far`);
  }
  // and through worldBeastFor: the Spinosaurus alone, the same sections near and far
  const walk = (base) => { const w = freshSave(); w.seed = 'DINO-RINGS'; ensureWorldBeasts(w); for (const id of WORLD_BEAST_IDS) w.worldBeasts[id].cooldown = id === 'spinoRex' ? 0 : 1e9; w.perception = { aperture: 1e6 }; let n = 0;
    for (let i = 0; i < 2700; i++) { w.beastGap = { fresh: 6, recent: [] }; w.worldBeasts.spinoRex.active = null; if (worldBeastFor(w, sectionMap(), base + (i % 900), 3 + Math.floor(i / 900))) n++; } return n; }; // 900 sections a row, all inside (or all beyond) the line
  const near = walk(9), farOut = walk(FAR_REALMS.start + 9); assert.ok(farOut > 0 && near * 5 < farOut, `${near} near, ${farOut} far`);
});
test('every other beast rolls exactly as before, near and far', () => {
  const s = freshSave(); s.seed = 'OTHER-ROLLS';
  for (const id of WORLD_BEAST_IDS.filter((k) => !isDinoRoamer(k))) for (let i = 0; i < 400; i++) for (const rx of [9 + i, FAR_REALMS.start + 9 + i]) {
    const ry = 3 + (i % 7), c = i % 3; assert.equal(beastClaimRoll(s, id, c, rx, ry), oldRoll(s.seed, id, c, rx, ry), `${id} ${rx},${ry}`); }
  const run = (keep) => { const w = freshSave(); w.seed = 'OTHER-ROLLS'; ensureWorldBeasts(w); w.perception = { aperture: 1e6 }; const out = [];
    for (let i = 0; i < 1200; i++) { for (const id of WORLD_BEAST_IDS) { w.worldBeasts[id].active = null; w.worldBeasts[id].cooldown = keep || !isDinoRoamer(id) ? 0 : 1e9; } w.beastGap = { fresh: 6, recent: [] };
      const q = worldBeastFor(w, sectionMap(), (i % 2 ? FAR_REALMS.start : 0) + 7 + (i % 40), 4 + Math.floor(i / 40)); out.push(q ? q.worldBeast : '-'); } return out; };
  const without = run(false), withDinos = run(true); let n = 0;
  for (let i = 0; i < without.length; i++) if (without[i] !== '-' && without[i] !== 'machineQueen') { n++; assert.equal(withDinos[i], without[i], `section ${i}`); } else assert.ok(withDinos[i] === '-' || isDinoRoamer(withDinos[i]) || withDinos[i] === 'machineQueen', `${i}: ${withDinos[i]}`);
  assert.ok(n > 40, `${n} older claims`);
});
