// The Revenant horde's rarity (Tim, 2026-12-25: "those Gate Revenant dungeons are a little too rare. I've only gotten one in all the
// time I've been playing"). revenant-horde.ts HORDE_RARITY: crossings first generated from rate version 2 pin `hordeRate` and roll
// at three times the old rate; every history generated before keeps the old roll, byte for byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { generatePinnedDungeon } from '../src/game.ts';
import { APERTURE_THRESHOLDS } from '../src/world.ts';
import { HORDE, HORDE_RARITY, rollHorde, hordePerThousand } from '../src/revenant-horde.ts';
import { ladderRoll } from '../src/dungeon-ladder.ts';

const R = HORDE_RARITY;
// Computed on main 5692bcfa9c by the same loops (120 crossings, 30 generated before, laid with their histories but the new pin; and the
// horde decision for 60,000 histories generated before, at tier 13).
const MAIN_DIGEST = 'd372a544221bb6e2bd7d72a9e7a8ef5622ae0ae35ccbec192a6a37cf1fa20b6d' /* recaptured on main 8ac63edd95 with the fresh fixtures' Bonewild pin (dinoWilds 0): the same on this branch */, MAIN_HORDES = 289, MAIN_TOTALS = 10459;

test('the table: version 2 at three times version 1; a history without the pin keeps version 1', () => {
  assert.ok(Object.isFrozen(R) && Object.isFrozen(R.rates)); assert.equal(R.rates[1], HORDE.perThousand); assert.equal(R.rates[R.version], 3 * R.rates[1]);
  assert.equal(hordePerThousand({}), R.rates[1]); assert.equal(hordePerThousand(undefined), R.rates[1]); assert.equal(hordePerThousand(null, true), R.rates[R.version]); assert.equal(hordePerThousand({ hordeRate: 2 }), 15);
});

test('the version gate: maps and histories (but the new pin) as on main; old histories decide their horde exactly as before', () => {
  const hash = createHash('sha256');
  for (let i = 0; i < 120; i++) { const seed = `RVG${i % 5}`, rx = (i * 41) % 131 - 65, ry = (i * 29) % 127 - 63, id = `dungeon:${seed}:g1:${rx}:${ry}:dungeon-g1-${rx}-${ry}-${3000 + i}`, old = i % 4 === 0;
    const s: any = freshSave(); s.seed = seed; s.perception = { ...s.perception, aperture: APERTURE_THRESHOLDS[[1, 3, 9, 13, 21][i % 5] - 1] };
    if (old) s.consequences.dungeons[id] = { discovered: true, visits: 0, generatorVersion: 5, layoutVersion: 1, layoutPool: 5, themePool: 3 };
    else s.consequences.dungeons[id] = { dinoWilds: 0, wending: 0 }; // the Bonewild's and the Wending Deep's rolls held (dino-wilds.ts, deep-annex.ts WENDING, added after): these test the horde rate alone
    const m: any = generatePinnedDungeon(s, id), h = { ...s.consequences.dungeons[id] }; delete h.dinoWilds; delete h.wending;
    if (old) assert.equal(h.hordeRate, undefined, 'a crossing generated before is never pinned'); else assert.equal(h.hordeRate, R.version, 'a fresh crossing pins the rate');
    delete h.hordeRate; delete h.relayAnnex; /* the relay-annex pin (relay-network.ts RELAY_ANNEX), added after */ delete h.hinge; delete h.hingePlace; delete h.wallwright; delete h.wallPlace; /* the Wallwright's pin (wallwright-hooks.ts), added after */ /* the Hinge Pair's pin (hinge-pair.ts), added after */ if (h.crossingVariety === 3) h.crossingVariety = 2; if (h.kin === 'hitchcrown') h.kin = 0; /* crossing variety version 3 (2026-12-27): the same draws but the Hitchcrown's own slice (tests/hitchcrown.test.ts) */
    hash.update(JSON.stringify([m.tiles, m.objects, m.enemySpawns.filter((q: any) => q.dungeonKin !== 'hitchcrown'), m.name, m.width, m.entry, h])); }
  assert.equal(hash.digest('hex'), MAIN_DIGEST);
  let hordes = 0, totals = 0; for (let i = 0; i < 60000; i++) { const seed = `RVO${i % 7}`, id = `dungeon:${seed}:g1:${i % 211}:${(i * 7) % 199}:x-${i}`; const q = rollHorde({ seed }, id, { generatorVersion: 5 }, ladderRoll(seed, id, 'horde', 13)); if (q) { hordes++; totals += q.total; } }
  assert.equal(hordes, MAIN_HORDES); assert.equal(totals, MAIN_TOTALS);
  // pinned once, kept through a reload; not for other dungeons
  const s: any = freshSave(); s.seed = 'RVP'; const id = 'dungeon:RVP:g1:9:4:dungeon-g1-9-4-1'; generatePinnedDungeon(s, id); const r = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(r.consequences.dungeons[id].hordeRate, R.version);
  generatePinnedDungeon(r, id); assert.equal(r.consequences.dungeons[id].hordeRate, R.version);
});

test('the rate: about three times as many hordes at every tier, the old ones all kept; the ladder still shapes it', () => {
  const N = 120000;
  for (const [tier, lo, hi] of [[1, 0, 0], [5, 3, 5], [9, 6, 9], [13, 13, 17]] as const) { let o = 0, n = 0, lost = 0;
    for (let i = 0; i < N; i++) { const seed = `RR${i % 11}`, id = `dungeon:${seed}:g1:${(i * 37) % 301 - 150}:${(i * 53) % 293 - 146}:dungeon-g1-${i}`, rung = ladderRoll(seed, id, 'horde', tier);
      const a = rollHorde({ seed }, id, {}, rung), b = rollHorde({ seed }, id, { hordeRate: R.version }, rung); if (a) o++; if (b) n++; if (a && (!b || b.total !== a.total)) lost++; }
    const per = n / N * 1000; assert.ok(per >= lo && per <= hi, `tier ${tier}: ${per.toFixed(2)} per thousand`); assert.equal(lost, 0, 'every old horde is still a horde, the same size');
    if (o > 50) assert.ok(n / o > 2.6 && n / o < 3.4, `tier ${tier}: ${(n / o).toFixed(2)}x`); }
});
