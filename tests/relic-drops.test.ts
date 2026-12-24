// Relic drops (Unreleased; Tim, 2026-12-12): strong foes drop better copies of the relic weapons and tools already found.
import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { RELIC_DROPS, RELIC_DROP_FIELDS, ensureRelicDrops, relicDropClass, relicDropPool, relicThreatPoints, rollRelicDrop } from '../src/relic-drops.ts';
import { RELIC_DROP_MAKERS, relicDropOnKill } from '../src/relic-drops-run.ts';
import { ITEM_TIERS, isMoonbeam, isValidItem, primaryProfile, rangedWeapon, weaponKey, toolKey, normalizeItemUpgrade, upgradedItem, MOONBEAM_GIFT } from '../src/items.ts';
import { giftMoonPhase } from '../src/moonbeam-find.ts';
import { START_KIT } from '../src/progression.ts';

const base = (seed = 'RELIC-DROPS', unlock: string[] = RELIC_DROP_FIELDS as any) => { const s: any = freshSave(); s.seed = seed; s.level = 30; for (const f of unlock) (s[f] ||= {}).unlocked = true; return s; };
// Many kills of one class: every drop (the key differs per kill, as the drop counter and the foe's id make it in play).
function drops(s: any, cls: string, ring = 100, floor = 0, n = 4000, tag = 'k') {
  const out: any[] = []; for (let i = 0; i < n; i++) { const d = rollRelicDrop(s, { cls, ring, floor, key: `area:${tag}${i}:${i}` }, RELIC_DROP_MAKERS); if (d) out.push(d); } return out;
}
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

test('nothing drops before a piece is found; the Moon Phase gift alone does not unlock it', () => {
  const s = base('LOCKED', []); assert.equal(drops(s, 'worldBeast').length, 0);
  assert.deepEqual(relicDropPool(s, RELIC_DROP_MAKERS), []);
  giftMoonPhase(s); assert.equal(s[MOONBEAM_GIFT.flag], 'given'); assert.notEqual(s.moonbeam.unlocked, true);
  assert.equal(drops(s, 'worldBeast').length, 0, 'the gift does not unlock Moon Phase drops');
  s.moonbeam.unlocked = true; // its shrine opened
  const got = drops(s, 'worldBeast'); assert.ok(got.length > 0); assert.ok(got.every((d) => d.field === 'moonbeam' && isMoonbeam(d.item)));
});

test('only qualifying classes drop, at the table\'s rare chances', () => {
  const s = base('CLASSES');
  assert.equal(drops(s, 'ordinary').length, 0, 'ordinary foes: none');
  for (const cls of ['elite', 'rift', 'boss', 'worldBeast']) {
    const n = 20000, got = drops(s, cls, 50, 0, n, cls).length / n, want = RELIC_DROPS.chance[cls];
    assert.ok(Math.abs(got - want) < want * .25 + .003, `${cls}: ${got} near ${want}`);
  }
  assert.ok(RELIC_DROPS.chance.elite < RELIC_DROPS.chance.boss && RELIC_DROPS.chance.boss < RELIC_DROPS.chance.worldBeast);
  // the foes themselves
  assert.equal(relicDropClass({ kind: 'ashling' }), 'ordinary');
  assert.equal(relicDropClass({ kind: 'ashling', eliteId: 'x' }), 'elite');
  assert.equal(relicDropClass({ kind: 'gateRevenant', gatePredator: true }), 'rift');
  assert.equal(relicDropClass({ kind: 'riftColossus' }), 'rift');
  assert.equal(relicDropClass({ kind: 'rootBrute', boss: true }), 'boss');
  assert.equal(relicDropClass({ kind: 'tremorWorm', boss: true, deepLair: 'tremorWorm' }), 'boss');
  assert.equal(relicDropClass({ kind: 'x', dungeonRole: 'finalBoss' }), 'boss');
  assert.equal(relicDropClass({ kind: 'dragon', boss: true, worldBeast: 'dragon' }), 'worldBeast');
  for (const no of [{ summonedBy: 'a' }, { illusion: true }, { noRewards: true }, { ambient: true }, { respawned: true }, { fracReinforcement: true }]) assert.equal(relicDropClass({ kind: 'x', boss: true, ...no }), null);
});

test('rank and tier rise with threat and depth and with the foe\'s class; caps hold', () => {
  const s = base('RISE'), rank = (cls: string, ring: number, floor = 0) => mean(drops(s, cls, ring, floor, 6000, `${cls}${ring}:${floor}`).map((d) => d.item.upgradeRank));
  const relic = (cls: string, ring: number) => { const d = drops(s, cls, ring, 0, 6000, `t${cls}${ring}`); return d.filter((q) => q.item.tier === 'relic').length / d.length; };
  assert.ok(rank('worldBeast', 20) < rank('worldBeast', 100) && rank('worldBeast', 100) < rank('worldBeast', 250));
  assert.ok(rank('boss', 20, 0) < rank('boss', 20, 40) && rank('boss', 20, 40) < rank('boss', 20, 100), 'deeper floors drop higher ranks');
  assert.ok(rank('elite', 200) < rank('boss', 200) && rank('boss', 200) < rank('worldBeast', 200));
  assert.ok(relic('boss', 10) < relic('boss', 250)); assert.ok(relic('elite', 100) < relic('worldBeast', 100));
  assert.ok(relicThreatPoints(1e6, 1e6) === RELIC_DROPS.threat.most);
  for (const cls of ['elite', 'rift', 'boss', 'worldBeast']) for (const d of drops(s, cls, 5000, 500, 3000, `cap${cls}`)) {
    assert.ok(d.item.upgradeRank <= RELIC_DROPS.rank.cap[cls]);
    if (!isMoonbeam(d.item)) assert.ok(d.item.upgradeRank <= 20, 'only the Moon Phase goes past the refinement limit');
    assert.ok(['epic', 'relic'].includes(d.item.tier)); assert.ok(d.item.affixes.length >= 1);
  }
  // Tim's frame: most drops below a +31 Moon Phase; world beasts far out now and then near or past it
  const far = drops(s, 'worldBeast', 300, 0, 20000, 'tim').map((d) => d.item.upgradeRank);
  assert.ok(far.filter((r) => r < 31).length / far.length > .7); assert.ok(far.some((r) => r >= 31));
  assert.ok(drops(s, 'elite', 300, 0, 20000, 'tim-e').every((d) => d.item.upgradeRank < 31));
});

test('the Wayfarer\'s own weapon and its rank never enter the roll', () => {
  const a = base('SAME'), b = base('SAME');
  b.equipment.primary = normalizeItemUpgrade({ id: 'primary-moonbeam', name: 'Moon Phase', slot: 'primary', property: 'lunar', tier: 'relic', power: 60, upgradeRank: 31, affixes: [] });
  b.weaponLevel = 12; b.inventory = [normalizeItemUpgrade({ id: 'primary-greatbow', name: 'Greatbow', slot: 'primary', property: 'heft', tier: 'relic', power: 40, upgradeRank: 15, affixes: [] })];
  // (2026-12-24, relic-trade.ts RELIC_POWER) a strong copy now and then is measured against the piece she has equipped; which kills
  // drop, which relic, its tier, ranks and affixes still come from the foe alone
  const shape = (xs: any[]) => xs.map((d) => ({ ...d, item: { ...d.item, power: d.item.power - d.item.basePower, basePower: 0 } }));
  assert.deepEqual(shape(drops(a, 'boss', 120, 10, 3000)), shape(drops(b, 'boss', 120, 10, 3000)));
});

test('starting-class weapons and tools never drop', () => {
  const s = base('KIT');
  for (const field of RELIC_DROP_FIELDS) {
    const it = RELIC_DROP_MAKERS[field](s);
    if (it.slot === 'primary') assert.ok(!START_KIT.weapons.includes(weaponKey(it)), `${field} is not a starting weapon`);
    else assert.ok(!START_KIT.tools.includes(toolKey(it) as any), `${field} is not a starting tool`);
  }
  const seen = new Set(drops(s, 'worldBeast', 100, 0, 20000).map((d) => d.field));
  assert.deepEqual([...seen].sort(), [...RELIC_DROP_FIELDS].sort(), 'every found relic can drop, nothing else');
});

test('a dropped piece is the found item: same profile, scaling and upgrade path; the Moon Phase keeps its ascent', () => {
  const s = base('SHAPE');
  for (const d of drops(s, 'worldBeast', 250, 0, 20000)) {
    const it = d.item, found = RELIC_DROP_MAKERS[d.field](s);
    assert.ok(isValidItem(it), `${it.name} is a valid item`);
    assert.equal(it.name, found.name); assert.equal(it.slot, found.slot); assert.equal(it.property, found.property);
    if (it.slot === 'primary') assert.equal(primaryProfile(it), primaryProfile(found)); else assert.equal(rangedWeapon(it), rangedWeapon(found));
    assert.equal(isMoonbeam(it), isMoonbeam(found));
    assert.ok(ITEM_TIERS.indexOf(it.tier) >= ITEM_TIERS.indexOf(found.tier));
    assert.ok(it.basePower >= s.level && it.basePower <= s.level + 2 || it.power > (s.equipment?.[it.slot]?.power || 0), 'its base at an ordinary weapon drop\'s power, or a strong one (relic-trade.ts RELIC_POWER, 2026-12-24; was the found piece\'s own base)');
    assert.deepEqual(normalizeItemUpgrade(it), it, 'already normal: a reload keeps its ranks');
    if (isMoonbeam(it) || it.upgradeRank < 20) { const up = upgradedItem(it, s); assert.equal(up.upgradeRank, it.upgradeRank + 1); } // +20 is every other piece's limit
  }
  const moon = drops(s, 'worldBeast', 300, 0, 40000).find((d) => d.field === 'moonbeam' && d.item.upgradeRank > 20);
  assert.ok(moon, 'a Moon Phase past +20'); assert.ok(isMoonbeam(moon.item)); assert.ok(moon.item.power < moon.item.basePower + moon.item.upgradeRank, 'its ascent ranks give less power, as the forge\'s');
});

test('save: save.relicDrops is additive, normalised and kept', () => {
  const s: any = freshSave(); assert.deepEqual(s.relicDrops, { v: 1, dropped: 0 });
  const old: any = structuredClone(s); delete old.relicDrops; assert.deepEqual(migrateSave(old).relicDrops, { v: 1, dropped: 0 });
  const odd: any = structuredClone(s); odd.relicDrops = { v: 1, dropped: -4.5, mine: 'kept' }; assert.deepEqual(migrateSave(odd).relicDrops, { v: 1, dropped: 0, mine: 'kept' });
  const later: any = { v: 9, other: true }; const t: any = { relicDrops: later }; ensureRelicDrops(t); assert.equal(t.relicDrops, later);
  const u = base('LATER'); u.relicDrops = { v: 2 }; assert.equal(drops(u, 'worldBeast').length, 0, 'a later version drops nothing here');
  const k = base('COUNT'), got = drops(k, 'worldBeast'); assert.equal(k.relicDrops.dropped, got.length); assert.equal(new Set(got.map((d) => d.item.id)).size, got.length);
  const back = migrateSave(structuredClone(k)); assert.equal(back.relicDrops.dropped, got.length);
});

test('deterministic: the same journey and kill roll the same; the drop counter and older loot are untouched', () => {
  assert.deepEqual(drops(base('DET'), 'boss', 80, 5), drops(base('DET'), 'boss', 80, 5));
  assert.notDeepEqual(drops(base('DET'), 'boss', 80, 5), drops(base('DET-2'), 'boss', 80, 5));
  // through the Game: a boss kill, its banner, and the drop counter left as the kill's own drops make it
  const s = base('GAME'), g: any = new Game(s, 0); s.inventory = [];
  let hit: any = null;
  for (let i = 0; i < 400 && !hit; i++) {
    const e: any = { id: `relic-drop-boss-${i}`, kind: 'rootBrute', boss: true, threatRing: 150, hp: 0, maxHp: 1, dead: true, x: 1, y: 1 };
    const dc = s.dropCounter, notes = (g.questNotices || []).length;
    hit = relicDropOnKill(g, e, (item: any) => { s.inventory.push(item); return { stored: true }; });
    assert.equal(s.dropCounter, dc, 'the roll never moves the drop counter');
    if (hit) { assert.equal(g.questNotices.length, notes + 1); assert.equal(g.questNotices.at(-1).title, RELIC_DROPS.banner); assert.match(g.questNotices.at(-1).detail, / \+\d+ · (epic|relic)/); assert.equal(g.questNotices.at(-1).kind, 'discovery relic', 'its own brass banner (styles.css #eventBanner.relic), a discovery still'); }
  }
  assert.ok(hit, 'a boss drops within a few hundred kills'); assert.equal(s.inventory.at(-1), hit.item);
  const ordinary = relicDropOnKill(g, { id: 'plain', kind: 'ashling', threatRing: 150 }, () => ({ stored: true }));
  assert.equal(ordinary, null);
});

test('through defeatEnemy: a found relic drops from bosses, and every other roll of the kill is as before', () => {
  const run = (unlock: string[]) => {
    const s = base('DEFEAT', unlock), g: any = new Game(s, 0); s.inventory = []; s.keepDuplicateGear = true; g.questNotices = [];
    const proto = g.enemies[0] || { kind: 'rootBrute', x: 1, y: 1 }, counters: number[] = [];
    for (let i = 0; i < 300; i++) {
      const e = Object.assign(structuredClone({ ...proto, id: `defeat-boss-${i}` }), { boss: true, threatRing: 120, hp: 0, dead: true, rewarded: false });
      g.enemies.push(e); g.defeatEnemy(e); g.enemies.pop(); counters.push(s.dropCounter); s.level = 30; s.inventory = s.inventory.slice(-20);
    }
    return { s, g, counters };
  };
  const off = run([]), on = run(['moonbeam']);
  assert.deepEqual(on.counters, off.counters, 'the drop counter moves exactly as before');
  assert.equal(off.s.relicDrops.dropped, 0); assert.ok(on.s.relicDrops.dropped > 0, 'a boss dropped a Moon Phase');
  assert.ok(on.g.questNotices.some((n: any) => n.title === RELIC_DROPS.banner && /^Moon Phase \+\d+/.test(n.detail)));
});
test('polish: the RELIC DROP banner has its own brass look, one light sweep, and none under Reduced Motion', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /#eventBanner\.relic\{overflow:hidden;/); assert.match(css, /#eventBanner\.relic\.visible::after\{animation:relic-sweep/);
  assert.match(css, /body\.reduce-motion #eventBanner\.relic\.visible::after\{animation:none;display:none\}/); assert.match(css, /prefers-reduced-motion: reduce\) \{[^}]*\}\s*#eventBanner\.relic\.visible::after \{ animation: none; display: none; \}/);
});
