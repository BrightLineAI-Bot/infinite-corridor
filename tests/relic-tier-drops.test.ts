// Relic-tier gear drops (Unreleased; Tim, 2026-12-27): elites and world bosses also drop ordinary gear at relic tier, with ranks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, autoSalvageWhy, autoSalvageContext, refinedAtDrop, noteDropRank } from '../src/game.ts';
import { RELIC_DROPS, RELIC_TIER_DROPS, relicThreatPoints, rollRelicTierDrop, relicTierRank } from '../src/relic-drops.ts';
import { relicTierDropOnKill } from '../src/relic-drops-run.ts';
import { AFFIX_POOLS, ITEM_TABLE, LATE_UPGRADE, REFINEMENT, UPGRADE_CAPS, generateItem, isValidItem, normalizeItemUpgrade } from '../src/items.ts';
import { COLD_AREAS } from '../src/types.ts';

const LATE_CAP = UPGRADE_CAPS.relic + LATE_UPGRADE.ranks;
const save = (seed = 'RELIC-TIER', level = 30) => { const s: any = freshSave(); s.seed = seed; s.level = level; return s; };
const make = (level: number) => (seed: string) => generateItem(seed, level, null);
function rolls(s: any, cls: string, ring = 100, n = 4000, tag = 'k', floor = 0) {
  const out: any[] = []; for (let i = 0; i < n; i++) { const d = rollRelicTierDrop(s, { cls, ring, floor, key: `area:${tag}${i}:${i}` }, make(s.level)); if (d) out.push(d); } return out;
}
const FOES: any = { elite: { kind: 'rootBrute', eliteId: 'gravitantBell' }, rift: { kind: 'gateRevenant', gatePredator: true }, boss: { kind: 'rootBrute', boss: true }, worldBeast: { kind: 'rootBrute', boss: true, worldBeast: 'dragon' } };
const tierBanners = (g: any) => (g.questNotices || []).filter((q: any) => q.title === RELIC_TIER_DROPS.banner);

test('the table: elites now and then, bosses one in two, world beasts always; ordinary foes none', () => {
  const C = RELIC_TIER_DROPS.chance;
  assert.equal(C.ordinary, 0); assert.equal(C.worldBeast, 1);
  assert.ok(C.elite > 0 && C.elite < C.rift && C.rift < C.boss && C.boss < C.worldBeast);
  const s = save('RATES');
  assert.equal(rolls(s, 'ordinary').length, 0);
  for (const cls of ['elite', 'rift', 'boss', 'worldBeast']) {
    const n = 8000, got = rolls(s, cls, 100, n, cls).length / n;
    assert.ok(Math.abs(got - C[cls]) < C[cls] * .12 + .005, `${cls}: ${got} near ${C[cls]}`);
  }
  assert.equal(rolls(s, 'nonsense').length, 0);
});

test('every piece is ordinary gear at relic tier with relic affixes, ranks in range, refined only past the late cap', () => {
  const s = save('SHAPE'), names = new Set(Object.values(ITEM_TABLE).flat().map((p: any) => p[0]));
  const R = RELIC_TIER_DROPS.rank;
  let anyTableName = false;
  for (const cls of ['elite', 'rift', 'boss', 'worldBeast']) for (const ring of [0, 60, 200, 300, 5000]) for (const d of rolls(s, cls, ring, 600, `${cls}${ring}`)) {
    const it = d.item;
    assert.equal(it.tier, 'relic'); assert.ok(isValidItem(it) || ['Blunderbuss', 'Carbine'].includes(it.name), `${it.name} is a valid item`); // a Needle Caster or Spark Coil at +6 takes its upgraded name (items.ts normalizeItemUpgrade)
    if (names.has(it.name)) anyTableName = true;
    assert.ok(['primary', 'secondary', 'armor', 'charm'].includes(it.slot));
    assert.equal(it.affixes.length, Math.min(AFFIX_POOLS[it.slot].length, RELIC_TIER_DROPS.affixes));
    assert.ok(it.upgradeRank >= Math.min(R.least[cls], R.cap[cls]) && it.upgradeRank <= R.cap[cls] && it.upgradeRank <= REFINEMENT.max, `${cls} ${ring}: +${it.upgradeRank}`);
    assert.equal(it.power, it.basePower + it.upgradeRank);
    assert.ok(it.basePower >= s.level && it.basePower <= s.level + 2, 'at an ordinary drop\'s power');
    assert.equal(it.refined === true, it.upgradeRank > LATE_CAP, 'refined exactly when past a relic\'s late cap');
    assert.deepEqual(normalizeItemUpgrade(it), it, 'already normal: a reload keeps its ranks');
  }
  assert.ok(anyTableName);
  // elites stay within the late cap until ring 200 and never pass their own; world beasts far out are refined
  assert.ok(rolls(s, 'elite', 200, 3000, 'e-mid').every((d) => !d.item.refined && d.item.upgradeRank <= LATE_CAP));
  assert.ok(rolls(s, 'elite', 5000, 3000, 'e-far').every((d) => d.item.upgradeRank <= R.cap.elite));
  const far = rolls(s, 'worldBeast', 300, 3000, 'wb-far');
  assert.ok(far.filter((d) => d.item.refined).length / far.length > .8); assert.ok(far.some((d) => d.item.upgradeRank === REFINEMENT.max));
});

test('ranks rise with threat and with the foe\'s class', () => {
  const s = save('RISE'), mean = (cls: string, ring: number) => { const xs = rolls(s, cls, ring, 4000, `${cls}${ring}`); return xs.reduce((n, d) => n + d.rank, 0) / xs.length; };
  assert.ok(mean('worldBeast', 20) < mean('worldBeast', 100) && mean('worldBeast', 100) < mean('worldBeast', 250));
  assert.ok(mean('elite', 200) < mean('boss', 200) && mean('boss', 200) < mean('worldBeast', 200));
  let k = 0; const r = () => [0, .99][k++ % 2]; // the low roll, never exceptional
  assert.equal(relicTierRank('worldBeast', 0, r), RELIC_TIER_DROPS.rank.least.worldBeast + Math.floor(RELIC_TIER_DROPS.rank.bonus.worldBeast * RELIC_TIER_DROPS.rank.low.worldBeast));
  assert.equal(relicThreatPoints(1e6), RELIC_DROPS.threat.most);
});

// Tim (2026-12-27): world beasts about 75-90% upgrades, everybody else lower, nothing guaranteed. The worn model: relic gear at an
// ordinary drop's power for her level, at +4 (level 15, ring 60), +6 (35, 200) and refined +12 (70, 1000); an upgrade is more power.
test('how often a piece is an upgrade: world beast ~85%, boss ~48%, rift ~32%, elite ~22%, in that order at every stage', () => {
  const bands: any = { worldBeast: [.78, .92], boss: [.40, .57], rift: [.25, .39], elite: [.15, .29] };
  for (const st of [{ level: 15, ring: 60, rank: 4 }, { level: 35, ring: 200, rank: 6 }, { level: 70, ring: 1000, rank: 12 }]) {
    const s = save(`UP-${st.level}`, st.level), worn = st.level + 1 + st.rank, rate: any = {};
    for (const cls of Object.keys(bands)) { const d = rolls(s, cls, st.ring, cls === 'worldBeast' ? 3000 : 12000, `${cls}`); rate[cls] = d.filter((q) => q.item.power > worn).length / d.length; }
    for (const cls of Object.keys(bands)) assert.ok(rate[cls] >= bands[cls][0] && rate[cls] <= bands[cls][1], `L${st.level} ${cls}: ${rate[cls].toFixed(3)}`);
    assert.ok(rate.elite < rate.rift && rate.rift < rate.boss && rate.boss < rate.worldBeast, `L${st.level}: ${JSON.stringify(rate)}`);
  }
});

test('deterministic: the same journey and kill roll the same; another journey differs', () => {
  assert.deepEqual(rolls(save('DET'), 'boss', 80, 600), rolls(save('DET'), 'boss', 80, 600));
  assert.notDeepEqual(rolls(save('DET'), 'boss', 80, 600), rolls(save('DET-2'), 'boss', 80, 600));
});

// A Game whose kills run through defeatEnemy. `off`: the relic-tier roll's item maker refuses (the feature as if absent), so the
// two runs differ only by it.
// A level-1 charm: every relic-tier charm beats it (tests read banners to find the pieces).
const weakCharm = () => { for (let i = 0; ; i++) { const q: any = generateItem(`WEAK-CHARM:${i}`, 1, null); if (q.slot === 'charm') return q; } };
function run(seed: string, cls: string, n: number, { off = false, unlock = [] as string[], auto = false, extra = {} as any } = {}) {
  const s = save(seed, 35); for (const f of unlock) (s[f] ||= {}).unlocked = true;
  const g: any = new Game(s, 0); s.inventory = []; s.keepDuplicateGear = true; g.questNotices = []; g.rx = 200; g.ry = 0;
  s.equipment.charm ||= weakCharm(); // 2027-01-01 (presetUpgradeFor): an empty slot is no upgrade, so every slot is worn and each piece raises its banner
  if (!auto) s.autoSalvage = { ...(s.autoSalvage || {}), on: false };
  if (off) { const own = g.dropItem.bind(g); g.dropItem = (seed: string, ...rest: any[]) => (String(seed).includes(RELIC_TIER_DROPS.stream) ? null : own(seed, ...rest)); }
  const counters: number[] = [], tier: any[] = [], ids: string[] = [];
  const proto = g.enemies[0] || { kind: 'rootBrute', x: 1, y: 1 };
  for (let i = 0; i < n; i++) {
    const e = Object.assign(structuredClone({ ...proto, id: `rt-${cls}-${i}` }), FOES[cls], { threatRing: 200, hp: 0, dead: true, rewarded: false }, extra);
    const before = s.inventory.length, notes = tierBanners(g).length;
    g.enemies.push(e); g.defeatEnemy(e); g.enemies.pop(); counters.push(s.dropCounter);
    const banners = tierBanners(g).length - notes; assert.ok(banners <= 1, 'at most one relic-tier piece a kill');
    if (banners) tier.push(s.inventory.filter((q: any, k: number) => k >= before && q.tier === 'relic' && q.upgradeRank > 0).at(-1));
    for (const q of s.inventory.slice(before)) ids.push(q.id);
    s.level = 35; s.inventory = s.inventory.slice(-30);
  }
  return { s, g, counters, tier, ids };
}

test('through defeatEnemy: every world beast leaves one relic-tier piece with a banner; refined ones carry the rank they dropped at', () => {
  const { g, tier } = run('WB', 'worldBeast', 40);
  assert.equal(tierBanners(g).length, 40);
  assert.equal(tier.length, 40);
  for (const it of tier) {
    assert.ok(it, 'the piece is in the pack'); assert.equal(it.tier, 'relic');
    if (it.refined) { assert.equal(it.dropRank, it.upgradeRank, 'noteDropRank: the rank it arrived at'); assert.ok(refinedAtDrop(it)); }
    else assert.equal(it.dropRank, undefined);
  }
  assert.ok(tier.some((it) => it.refined), 'a world beast at ring 200 drops refined pieces');
  assert.match(tierBanners(g)[0].detail, /^.+ \+\d+ · relic · .* · in your Pack · better than what you wear$/); // 2026-12-31 (RELIC_NOTICE): a banner only for an upgrade, and says so
});

test('through defeatEnemy: elites drop at their modest rate', () => {
  const n = 300, { g } = run('EL', 'elite', n), got = tierBanners(g).length / n;
  assert.ok(Math.abs(got - RELIC_TIER_DROPS.chance.elite) < .06, `elite rate ${got}`);
});

test('foes that pay nothing drop none: noRewards, cold (noLoot), respawned, summoned, illusions, the rank and file', () => {
  for (const extra of [{ noRewards: true }, { [COLD_AREAS.flag]: true }, { respawned: true }, { summonedBy: 'x' }, { illusion: true }]) {
    const { g } = run(`NONE-${Object.keys(extra)[0]}`, 'worldBeast', 12, { extra });
    assert.equal(tierBanners(g).length, 0, `${JSON.stringify(extra)}: none`);
  }
  const s = save('ORD'), g: any = new Game(s, 0);
  for (let i = 0; i < 200; i++) assert.equal(relicTierDropOnKill(g, { id: `o${i}`, kind: 'ashling', threatRing: 200 }, () => ({ stored: true })), null);
  for (let i = 0; i < 20; i++) assert.equal(relicTierDropOnKill(g, { id: `n${i}`, ...FOES.worldBeast, noLoot: true, threatRing: 200 }, () => ({ stored: true })), null);
});

test('the named relic drops, the drop counter and every ordinary drop are as they were; both can drop from one kill', () => {
  const unlock = ['moonbeam', 'greatbow'];
  const on = run('BOTH', 'worldBeast', 80, { unlock }), off = run('BOTH', 'worldBeast', 80, { unlock, off: true });
  assert.equal(tierBanners(off.g).length, 0); assert.equal(tierBanners(on.g).length, 80);
  assert.deepEqual(on.counters, off.counters, 'the drop counter moves exactly as before');
  const named = (r: any) => r.g.questNotices.filter((q: any) => q.title === RELIC_DROPS.banner).map((q: any) => q.detail);
  assert.ok(named(on).length > 0); assert.deepEqual(named(on), named(off), 'the named relic drops are the same');
  assert.equal(on.s.relicDrops.dropped, off.s.relicDrops.dropped);
  const tierIds = new Set(on.tier.map((q: any) => q.id)); assert.deepEqual(on.ids.filter((id) => !tierIds.has(id)), off.ids, 'every other piece the kills left is the same');
});

test('auto-salvage judges a refined relic-tier piece as a drop, not a smith\'s work', () => {
  const s = save('AUTO'); s.autoSalvage = { ...(s.autoSalvage || {}), on: true };
  const d = rolls(s, 'worldBeast', 300, 400, 'auto').map((q) => q.item).find((it) => it.refined);
  assert.ok(d); noteDropRank(d);
  assert.notEqual(autoSalvageWhy(s, d, autoSalvageContext(s, d)), 'special');
  const raised = { ...d, upgradeRank: d.upgradeRank + 1 }; assert.equal(autoSalvageWhy(s, raised, autoSalvageContext(s, raised)), 'special', 'raised since: the smith\'s work');
});
