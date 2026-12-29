// The roam (Tim, 2026-12-27: "all these bosses should be like the other bosses that just roam the world... you should see these world
// beasts in tiles you've walked before"; of the Unfolder: "it should appear everywhere, it shouldn't be that rare").
// 1. POOL version 3 (world-beasts.ts POOL.roam): the Unfolder and the Wandering Belfry, fresh-ground members before it, are ordinary
//    roaming members, met on explored sections too, at the other beasts' weight, a mild home boost (POOL.roam.home), their rotation
//    boost as usual, and counted in the dinosaurs' mean boost. A journey on version 2 moves up as it is normalised; version 2 (pinned)
//    claims exactly as main did; claims, retreats, cooldowns and the met and slain records are kept.
// 2. The Hitchcrown (hitchcrown.ts HITCH_SPAWN version 2): new overworld ground of any biome from ring 6, its home biomes boosted; ground
//    pinned at version 1, and every keep and crossing, exactly as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { hashSeed } from '../src/random.ts';
import { WORLD_BEAST_IDS, POOL, POOL_FRESH_IDS, ensureWorldBeasts, ensureBeastRotation, poolClaim, poolEligible, poolVersion, poolRoamWeight, poolFreshHome, isDinoRoamer, rotationBoost } from '../src/world-beasts.ts';
import { HITCH, HITCH_SPAWN, HITCH_KIND, hitchSpawns, hitchKeepRoll } from '../src/hitchcrown.ts';

const ROAMERS = ['unfolder', 'belfry'];
const opened = (seed) => { const s: any = freshSave(); s.seed = seed; s.perception.aperture = 1e6; ensureWorldBeasts(s); return s; };

test('1. the table: version 3 roams the former fresh-ground members at the others\' weight, a mild home boost; version 2 saves move up', () => {
  assert.ok(POOL.version >= 4 /* the world bosses joined at 4 (2026-12-28; tests/world-bosses-pool.test.ts); version 3 is the roam */ /* the current version: 5 since the new beasts (2026-12-29; tests/lumen-lynx.test.ts) */); assert.deepEqual(POOL_FRESH_IDS, ROAMERS);
  assert.deepEqual(POOL.roam, { from: 3, weight: 1, home: { unfolder: 1.5, belfry: 1.5 } }); assert.deepEqual(POOL.upgrade, { from: 2 });
  const s = opened('ROAM-T'); assert.equal(poolVersion(s), POOL.version /* the current version: 5 since the new beasts (2026-12-29; tests/lumen-lynx.test.ts) */, 'a new journey (version 4: the world bosses, 2026-12-28)');
  let home = null, away = null; for (let x = 10; x < 400 && !(home && away); x++) { const h = poolFreshHome(s, 'unfolder', x, 3); if (h) home ??= x; else away ??= x; }
  assert.equal(poolRoamWeight(s, 'unfolder', home, 3), 1.5); assert.equal(poolRoamWeight(s, 'unfolder', away, 3), 1);
  for (const id of ROAMERS) assert.ok(poolEligible(s, id, 40, 9), id);
  assert.ok(!poolEligible(s, 'unfolder', 6, 3), 'the Unfolder from ring 10'); assert.ok(poolEligible(s, 'belfry', 4, 2), 'the Belfry from ring 6');
});

test('1. version 2, pinned, claims exactly as main did (golden digest, recorded at origin/main 36118c0dbb), explored and fresh', () => {
  const out = []; let n = 0;
  for (const seed of ['ROAM-A', 'ROAM-B']) for (const met of [0, 1]) for (const fresh of [false, true]) { const s = opened(seed); const r = ensureBeastRotation(s); r.sections = 3000;
    if (met) WORLD_BEAST_IDS.forEach((id, i) => { if (i % 3) r.lastMet[id] = 3000 - 37 * i; }); s.worldBeasts.tremorWorm.cycle = 2;
    const free = (id) => id !== 'voidWalker';
    for (let y = -30; y < 30; y += 3) for (let x = -20; x < 1300; x += 11) { const id = poolClaim(s, x, y, free, undefined, 2, fresh); if (id) { n++; out.push(`${x},${y}:${id}`); } } }
  assert.deepEqual({ n, digest: hashSeed(out.join('|')) }, { n: 3512, digest: 2751227210 });
});

test('1. version 3: an explored section rolls as a first entry; the same sections are claimed; they take only their share, and every other claim keeps its beast', () => {
  const s = opened('ROAM-SHARE'); const c = {}; let claims = 0, moved = 0;
  for (let i = 0; i < 30000; i++) { const x = 20 + (i % 300), y = -50 + Math.floor(i / 300);
    const a = poolClaim(s, x, y, () => true, undefined, 3, false), b = poolClaim(s, x, y, () => true, undefined, 3, true), was = poolClaim(s, x, y, () => true, undefined, 2, false);
    assert.equal(a, b, `${x},${y}`); assert.equal(!!a, !!was, 'the same sections are claimed (the total is untouched)');
    if (a && !ROAMERS.includes(a) && a !== was) moved++; if (a) { claims++; c[a] = (c[a] || 0) + 1; } }
  assert.equal(moved, 0, 'a journey that has met no beast: every section they do not take goes to the very beast version 2 gave it');
  const regular = WORLD_BEAST_IDS.filter((id) => !ROAMERS.includes(id) && !isDinoRoamer(id) && id !== 'skyWhale' && id !== 'greatOctopus' && poolEligible(s, id, 60, 10) && c[id]);
  const mean = regular.reduce((a, id) => a + c[id], 0) / regular.length;
  console.log(`  version 3 over ${claims} claims: unfolder ${c.unfolder}, belfry ${c.belfry}, the regular mean ${mean.toFixed(1)}`);
  for (const id of ROAMERS) assert.ok(c[id] > mean * .75 && c[id] < mean * 1.5, `${id}: ${c[id]} against ${mean.toFixed(1)}`);
});

test('1. the dinosaurs keep Tim\'s rule: no boost of their own, the others\' mean boost, the roamers now counted in that mean', () => {
  const s = opened('ROAM-DINO'); const r = ensureBeastRotation(s); r.sections = 10000;
  for (const id of WORLD_BEAST_IDS) if (!isDinoRoamer(id) && !ROAMERS.includes(id)) r.lastMet[id] = 10000; // the others just met; the dinosaurs and the roamers never
  const count = (v) => { let dino = 0, all = 0, roam = 0; for (let y = -600; y < 600; y += 4) for (let x = -600; x < 600; x += 4) { const id = poolClaim(s, x, y, () => true, undefined, v); if (id) { all++; if (isDinoRoamer(id)) dino++; if (ROAMERS.includes(id)) roam++; } } return { dino, all, roam }; };
  const v1 = count(1), v3 = count(3); assert.equal(v1.all, v3.all); assert.ok(v1.dino >= 30, `${v1.dino}`);
  // the roamers unmet (boost 3) among beasts just met (boost 1) lift the mean a little, so the dinosaurs stay near their version-1 count
  assert.ok(v3.dino > v1.dino * .75 && v3.dino < v1.dino * 1.33, `dinosaurs ${v3.dino} against version 1's ${v1.dino}`);
  assert.ok(v3.roam > 0); for (const id of ROAMERS) assert.equal(rotationBoost(s, id, 3), POOL.rotation.unmetBoost, 'their rotation boost as any beast\'s');
});

test('1. a journey on version 2 moves to version 3 on load; its claims, retreats, cooldowns, met and slain records are kept; version 1 stays', () => {
  const s: any = opened('ROAM-MIG'); s.playSeconds = 900; s.explored = { '1,1': true, '30,4': true };
  s.beastRotation = { v: 2, sections: 812, lastMet: { voidWalker: 700, tremorWorm: 400 }, later: 'kept' };
  s.worldBeasts.voidWalker = { ...s.worldBeasts.voidWalker, active: { rx: 30, ry: 4, tries: 2, engagedAt: 850 }, cycle: 3, slain: 1 };
  s.worldBeasts.tremorWorm = { ...s.worldBeasts.tremorWorm, active: { rx: 12, ry: -9, tries: 1, engagedAt: 600, retreat: { home: { rx: 40, ry: -30, found: true }, side: null, legs: 2, movedAt: 880 } }, cycle: 1, escaped: 1 };
  s.worldBeasts.briarStag = { ...s.worldBeasts.briarStag, cooldown: 9, slain: 2, cycle: 2 };
  const m: any = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.equal(m.beastRotation.v, POOL.version /* the current version: 5 since the new beasts (2026-12-29; tests/lumen-lynx.test.ts) */ /* to the current version (4 since the world bosses, 2026-12-28) */); assert.equal(m.beastRotation.sections, 812); assert.deepEqual(m.beastRotation.lastMet, { voidWalker: 700, tremorWorm: 400 }); assert.equal(m.beastRotation.later, 'kept');
  for (const id of ['voidWalker', 'tremorWorm', 'briarStag']) for (const k of ['active', 'cycle', 'slain', 'escaped', 'cooldown']) assert.deepEqual(m.worldBeasts[id][k], s.worldBeasts[id][k], `${id}.${k}`);
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(m))).beastRotation, m.beastRotation, 'stable');
  const one: any = opened('ROAM-V1'); one.beastRotation = { v: 1, sections: 5, lastMet: {} }; ensureBeastRotation(one); assert.equal(one.beastRotation.v, 1, 'version 1 (pinned by tests) stays');
});

// ------------------------------------------------------------------------------------------------ the Hitchcrown
const flat = (biome) => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind: (i * 7) % 13 === 0 ? 'rock' : 'ash', elev: 0 })), objects: [{ x: 12, y: 15 }], enemySpawns: [{ id: 'o', kind: 'thunderhorn', x: 2, y: 2 }], landscape: biome ? { biome } : undefined });
test('2. the Hitchcrown at version 1 (pinned ground) and in keeps: exactly as main (golden digest, recorded at origin/main 36118c0dbb)', () => {
  const out = []; for (const b of ['swamp', 'blight', 'desert', 'forest', null]) { const m = flat(b); for (let i = 0; i < 700; i++) { const rx = -40 + (i % 90), ry = -20 + Math.floor(i / 90); const L = hitchSpawns(m, 'HD', rx, ry, 1); if (L.length) out.push(JSON.stringify(L)); } }
  let keeps = 0; for (let i = 0; i < 5000; i++) if (hitchKeepRoll('HD', `keep-${i}`, 7 + (i % 30))) keeps++;
  assert.deepEqual({ n: out.length, digest: hashSeed(out.join('|')), keeps }, { n: 454, digest: 4039610735, keeps: 414 });
});
test('2. the Hitchcrown at version 2: any biome from ring 6 at roam.perThousand, its home biomes at perThousand; deterministic; its own ids', () => {
  assert.equal(HITCH_SPAWN.version, 2); assert.deepEqual(HITCH_SPAWN.roam, { from: 2, perThousand: 20 }); assert.equal(HITCH_SPAWN.keepVersion, 1); assert.ok(Object.isFrozen(HITCH_SPAWN.roam));
  for (const [b, want] of [['forest', HITCH_SPAWN.roam.perThousand], ['desert', HITCH_SPAWN.roam.perThousand], [null, HITCH_SPAWN.roam.perThousand], ['swamp', HITCH_SPAWN.perThousand], ['blight', HITCH_SPAWN.perThousand]] as const) {
    const m = flat(b); let n = 0, total = 0, N = want === HITCH_SPAWN.perThousand ? 600 : 3000;
    for (let i = 0; i < N; i++) { const rx = 8 + (i % 100), ry = -40 + Math.floor(i / 100), L = hitchSpawns(m, 'R2', rx, ry, 2); total++; if (!L.length) continue; n++;
      assert.equal(L[0].kind, HITCH_KIND); assert.ok(L[0].id.startsWith(`R2:hitchcrown:v2:${rx}:${ry}:`)); assert.equal(L.length, 1 + HITCH_SPAWN.hosts); }
    assert.ok(Math.abs(n / total - want / 1000) < want / 1000 * .3, `${b}: ${(n / total * 1000).toFixed(1)} per thousand against ${want}`); }
  for (let i = 0; i < 300; i++) { const rx = (i % 9) - 4, ry = Math.floor(i / 9) % 9 - 4; if (Math.floor(Math.hypot(rx, ry)) < HITCH.ring) assert.deepEqual(hitchSpawns(flat('forest'), `I${i}`, rx, ry, 2), [], 'never inside ring 6'); }
  let hit = null; for (let i = 0; !hit; i++) if (hitchSpawns(flat('forest'), 'R2', 30 + i, 5, 2).length) hit = 30 + i;
  assert.deepEqual(hitchSpawns(flat('forest'), 'R2', hit, 5, 2), hitchSpawns(flat('forest'), 'R2', hit, 5, 2), 'deterministic');
  assert.deepEqual(hitchSpawns(flat('forest'), 'R2', hit, 5, 1), [], 'ground pinned at version 1 keeps its home-only rule');
  for (const key of ['settlement', 'hamlet', 'farDomain', 'keep', 'underwater', 'skyland']) assert.deepEqual(hitchSpawns({ ...flat('forest'), [key]: true }, 'R2', hit, 5, 2), [], key);
});
