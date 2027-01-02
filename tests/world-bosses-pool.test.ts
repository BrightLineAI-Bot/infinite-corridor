// POOL version 4 (Tim, 2026-12-28): the five world bosses of the catalogue (the Gnomon, the Lodestar Keel, the Errata, the Stormwheel
// and the Sidelong) join the world-beast pool at once, each roaming everywhere a world beast can appear and met most on and near its
// home ground (world-beasts.ts POOL_JOIN: `home` and `elsewhere` weights). Version 3 (pinned) claims byte-identically to release 1492;
// a save on version 2 or 3 moves up to 4 on load with its claims, retreats, cooldowns and met and slain records kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_BEASTS, WORLD_BEAST_IDS, POOL, POOL_JOIN, POOL_JOIN_IDS, poolJoinHome, poolJoinGround, poolJoinWeight, poolClaim, poolEligible, beastClaimChance, ensureBeastRotation, NEW_BEAST_KIN } from '../src/world-beasts.ts';
import { GNOMON_POOL } from '../src/gnomon.ts';
import { KEEL_POOL } from '../src/lodestar-keel.ts';
import { ERRATA_POOL } from '../src/errata.ts';
import { STORMWHEEL_POOL } from '../src/stormwheel.ts';
import { SIDELONG_POOL } from '../src/sidelong.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { opened, goldenSweep, GOLDEN, joinedSweep } from './world-bosses-helpers.ts';

const BOSSES = ['gnomon', 'lodestarKeel', 'errata', 'stormwheel', 'sidelong'];

test('the table: one POOL_JOIN, all five from version 4, each clearly heavier at home than elsewhere, its ground its own module\'s row; POOL version 4', () => {
  assert.equal(POOL.version, 6 /* POOL version 6: the Elderthorn (2027-01-01) */ /* POOL version 5: the new kin (2026-12-29); the world bosses joined at 4 */); assert.deepEqual(POOL_JOIN_IDS.filter((id) => !NEW_BEAST_KIN.includes(id) && id !== 'elderthorn' /* the Elderthorn joins from version 6 (2027-01-01) */ /* the new kin join from version 5 (2026-12-29) */), BOSSES); assert.deepEqual(WORLD_BEAST_IDS.filter((id) => !NEW_BEAST_KIN.includes(id) /* the new kin of POOL version 5 (2026-12-29) join after */ && id !== 'rendhorn' /* the Rendhorn (2026-12-31): never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).slice(-5), BOSSES, 'listed last, in joining order');
  assert.deepEqual(BOSSES.map((id) => POOL_JOIN[id].ground), [GNOMON_POOL, KEEL_POOL, ERRATA_POOL, STORMWHEEL_POOL, SIDELONG_POOL]);
  for (const id of BOSSES) { const J = POOL_JOIN[id]; assert.equal(J.from, 4, id); assert.ok(J.elsewhere > 0 && J.home >= 4 * J.elsewhere, id); assert.ok(Number.isInteger(J.reach) && J.reach >= 0 && J.reach <= 1, id);
    assert.equal(WORLD_BEASTS[id].chance, 0, `${id} adds nothing to a section's total`); assert.equal(beastClaimChance(id, 40, 5), 0);
    for (const k of ['from', 'weight']) assert.ok(!(k in J.ground), `${id}: its row holds its ground only (${k} is POOL_JOIN's)`); }
  assert.equal(freshSave().beastRotation.v, 6 /* POOL version 6 (2027-01-01) */ /* POOL version 5 (2026-12-29) */, 'a fresh journey on version 4');
});

test('versions 2 and 3 (pinned) claim byte-identically to origin/main de4fb42391 (release 1492): golden digests', () => {
  assert.deepEqual(goldenSweep(2), GOLDEN[2]); assert.deepEqual(goldenSweep(3), GOLDEN[3]);
  const s = opened('WB-NEVER'); for (let i = 0; i < 6000; i++) { const x = 10 + (i % 300), y = Math.floor(i / 300); assert.ok(!POOL_JOIN[poolClaim(s, x, y, () => true, undefined, 3)], 'no joined member below version 4'); }
});

test('version 4: the same sections are claimed; every section no world boss takes keeps the beast version 3 gave it (met boosts too); each boss is met at home and elsewhere, several times as often at home', () => {
  for (const met of [false, true]) { const r = joinedSweep(met ? 'WB-SHARE-M' : 'WB-SHARE', { met, count: 24000 });
    assert.ok(r.same, 'the total is untouched'); assert.equal(r.moved, 0, 'every other claim keeps its beast');
    for (const id of BOSSES) { const b = r.by[id]; const hs = b.home / b.homeClaims, as = b.away / b.awayClaims;
      assert.ok(b.home > 5 && b.away > 5, `${id}: met at home (${b.home}) and elsewhere (${b.away})`); assert.ok(hs > 3 * as, `${id}: its share at home ${hs.toFixed(3)} against ${as.toFixed(3)} elsewhere`); } }
});

test('the expected meetings per 1000 sections, at home and elsewhere (a fresh journey, every tier open, every beast free, rings 20 to 420)', () => {
  const t = {}; for (const id of BOSSES) t[id] = { homeSec: 0, awaySec: 0, home: 0, away: 0 }; let sections = 0, claims = 0;
  for (const seed of ['WB-RATE-A', 'WB-RATE-B']) { const s = opened(seed);
    for (let y = -30; y < 30; y++) for (let x = 20; x < 420; x += 2) { sections++; const a = poolClaim(s, x, y, () => true, undefined, 4); if (a) claims++;
      for (const id of BOSSES) { const h = poolJoinHome(s, id, x, y); if (h) t[id].homeSec++; else t[id].awaySec++; if (a === id) { if (h) t[id].home++; else t[id].away++; } } } }
  const rows = BOSSES.map((id) => { const q = t[id]; return { id, homeShare: q.homeSec / sections, home: 1000 * q.home / q.homeSec, elsewhere: 1000 * q.away / q.awaySec }; });
  console.log(`  ${sections} sections, ${(1000 * claims / sections).toFixed(0)} claims per 1000`); for (const r of rows) console.log(`  ${r.id.padEnd(13)} home ${(100 * r.homeShare).toFixed(0)}% of the ground: ${r.home.toFixed(1)} per 1000 there, ${r.elsewhere.toFixed(1)} per 1000 elsewhere`);
  const plain = 1000 * claims / sections / WORLD_BEAST_IDS.filter((id) => poolEligible(opened('WB-RATE-A'), id, 200, 0)).length;
  for (const r of rows) { assert.ok(r.homeShare > .05 && r.homeShare < .45, `${r.id}: its home is a part of the world, not all of it (${r.homeShare.toFixed(2)})`);
    assert.ok(r.home > 2 * plain && r.home < 8 * plain, `${r.id}: at home well above an ordinary beast's ${plain.toFixed(1)} (${r.home.toFixed(1)})`);
    assert.ok(r.elsewhere > .2 * plain && r.elsewhere < plain, `${r.id}: still met elsewhere (${r.elsewhere.toFixed(1)})`); }
});

test('home ground: on its ground or (with `reach`) a section beside it; pure and deterministic', () => {
  const s = opened('WB-HOME');
  for (const id of BOSSES) { let found = 0;
    for (let x = 20; x < 220 && found < 3; x++) for (let y = -10; y < 10 && found < 3; y++) { if (!poolJoinGround(s, id, x, y)) continue; found++;
      assert.ok(poolJoinHome(s, id, x, y)); assert.equal(poolJoinWeight(s, id, x, y), POOL_JOIN[id].home);
      assert.equal(poolJoinHome(s, id, x + 1, y), POOL_JOIN[id].reach >= 1 || poolJoinGround(s, id, x + 1, y), `${id}: beside its ground`); }
    assert.equal(found, 3, `${id} has home ground near the start`); }
  assert.equal(poolJoinWeight(s, 'voidWalker', 40, 0), 0); assert.ok(!poolJoinHome(s, 'voidWalker', 40, 0));
});

test('a journey on version 2 or 3 moves to version 4 on load: claims, retreats, cooldowns, hunts, met and slain records kept; unknown fields kept; the bosses gain empty records', () => {
  for (const v of [2, 3]) { const s: any = opened(`WB-MIG-${v}`); s.beastRotation = { v, sections: 500, lastMet: { voidWalker: 400, belfry: 120 }, later: 'kept' };
    s.worldBeasts.voidWalker = { ...s.worldBeasts.voidWalker, active: { rx: 30, ry: 4, tries: 2, engagedAt: 850 }, cycle: 3, slain: 1 };
    s.worldBeasts.belfry = { ...s.worldBeasts.belfry, cooldown: 7, slain: 2, escaped: 1, cycle: 2, retreat: { rx: 12, ry: -3, until: 9 } };
    for (const id of BOSSES) delete s.worldBeasts[id];
    const m: any = migrateSave(JSON.parse(JSON.stringify(s)));
    assert.equal(m.version, 14); assert.equal(m.beastRotation.v, 6 /* POOL version 6 (2027-01-01) */ /* POOL version 5 (2026-12-29) */); assert.equal(m.beastRotation.sections, 500); assert.deepEqual(m.beastRotation.lastMet, { voidWalker: 400, belfry: 120 }); assert.equal(m.beastRotation.later, 'kept');
    for (const id of ['voidWalker', 'belfry']) for (const k of ['active', 'cycle', 'slain', 'escaped', 'cooldown', 'retreat']) assert.deepEqual(m.worldBeasts[id][k], s.worldBeasts[id][k], `${id}.${k}`);
    for (const id of BOSSES) assert.ok(m.worldBeasts[id] && m.worldBeasts[id].active === null, `${id}: its own record, empty`);
    const again: any = migrateSave(JSON.parse(JSON.stringify(m))); assert.deepEqual(again.beastRotation, m.beastRotation, 'idempotent'); }
  const pinned: any = opened('WB-V1'); pinned.beastRotation = { v: 1, sections: 3, lastMet: {} }; ensureBeastRotation(pinned); assert.equal(pinned.beastRotation.v, 1, 'version 1 (tests only) stays pinned');
});
