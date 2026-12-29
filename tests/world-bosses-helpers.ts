// Shared sweeps for the world bosses of POOL version 4 (world-beasts.ts POOL_JOIN, 2026-12-28): the Gnomon, the Lodestar Keel, the
// Errata, the Stormwheel and the Sidelong. Used by tests/world-bosses-pool.test.ts and each boss's own test.
import { freshSave } from '../src/types.ts';
import { WORLD_BEAST_IDS, POOL_JOIN, ensureWorldBeasts, ensureBeastRotation, poolClaim, poolJoinHome } from '../src/world-beasts.ts';
import { hashSeed } from '../src/random.ts';

// A save with every beast's Aperture tier open.
export const opened = (seed) => { const s: any = freshSave(); s.seed = seed; s.perception.aperture = 1e6; ensureWorldBeasts(s); return s; };

// The golden sweep of a pinned version: three seeds, a fresh journey and one with met boosts, the Void Walker and the Unfolder busy, a
// hashed ground test, sections from -400 to 1400 out. Recorded at origin/main de4fb42391 (release 1492) for versions 2 and 3.
export function goldenSweep(v) {
  const out = []; let n = 0;
  for (const seed of ['WB-A', 'WB-B', 'WB-C']) for (const met of [0, 1]) { const s = opened(seed); const r = ensureBeastRotation(s); r.sections = 3000;
    if (met) WORLD_BEAST_IDS.forEach((id, i) => { if (i % 3) r.lastMet[id] = 3000 - 37 * i; }); s.worldBeasts.tremorWorm.cycle = met + 1;
    const free = (id) => id !== 'voidWalker' && id !== 'unfolder', ground = (id) => hashSeed(`${id}:${seed}`) % 7 !== 0;
    for (let y = -40; y < 40; y += 3) for (let x = -400; x < 1400; x += 7) { const id = poolClaim(s, x, y, free, ground, v, false); if (id) { n++; out.push(`${x},${y}:${id}`); } } }
  return { n, digest: hashSeed(out.join('|')) };
}
export const GOLDEN = Object.freeze({ 2: Object.freeze({ n: 6858, digest: 1598298800 }), 3: Object.freeze({ n: 6858, digest: 1323291697 }) });

// Version 4 against version 3 over `count` sections (rings 10 to ~410): whether the claimed sections are the same (`same`), how many
// claims moved to a beast other than a joined member (`moved`), and per joined member its meetings and the claims there, on and off its
// home ground (poolJoinHome). `met`: a journey with rotation boosts.
export function joinedSweep(seed, { met = false, count = 24000, x0 = 10 } = {}) {
  const s = opened(seed); if (met) { const r = ensureBeastRotation(s); r.sections = 2000; WORLD_BEAST_IDS.forEach((id, i) => { if (i % 2) r.lastMet[id] = 2000 - 61 * i; }); }
  const by = {}; for (const id of Object.keys(POOL_JOIN)) by[id] = { homeClaims: 0, awayClaims: 0, home: 0, away: 0 };
  let claims = 0, moved = 0, same = true;
  for (let i = 0; i < count; i++) { const x = x0 + (i % 400), y = -30 + Math.floor(i / 400);
    const a = poolClaim(s, x, y, () => true, undefined, 4), was = poolClaim(s, x, y, () => true, undefined, 3); if (!!a !== !!was) same = false;
    if (!a) continue; claims++; if (a !== was && !POOL_JOIN[a]) moved++;
    for (const id of Object.keys(POOL_JOIN)) { const home = poolJoinHome(s, id, x, y), b = by[id]; if (home) b.homeClaims++; else b.awayClaims++; if (a === id) { if (home) b.home++; else b.away++; } } }
  return { s, claims, moved, same, by };
}

// The beasts that joined after the Sidelong (the last of POOL version 4's world bosses): from POOL version 5 (2026-12-29) the new beasts,
// listed last in joining order. `atOld(n)`: WORLD_BEAST_IDS.at(n) as it was before them, so a row's place among the older beasts is checked
// without counting the newer ones (each new beast need not renumber every older beast's test).
export const NEWER = WORLD_BEAST_IDS.length - 1 - WORLD_BEAST_IDS.indexOf('sidelong');
export const atOld = (n) => WORLD_BEAST_IDS.at(n - NEWER);
