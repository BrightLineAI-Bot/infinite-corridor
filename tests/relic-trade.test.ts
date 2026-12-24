// Relic trade (Tim, 2026-12-24): relic brokers in dungeons and the Bowerkin trader on the canopy sell relics not owned yet; elites,
// bosses and world beasts drop new relics on their own roll, with a pity counter.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, vendorShop, buyFromVendor } from '../src/game.ts';
import { applyInteraction } from '../src/interactions.ts';
import { populateDungeonMerchant } from '../src/arenas.ts';
import { generateItem } from '../src/items.ts';
import { giftMoonPhase } from '../src/moonbeam-find.ts';
import { RELIC_DROPS, RELIC_DROP_FIELDS, rollRelicDrop } from '../src/relic-drops.ts';
import { RELIC_DROP_MAKERS, RELIC_TRADE_MAKERS, relicFindOnKill } from '../src/relic-drops-run.ts';
import { RELIC_TRADE, RELIC_FINDS, RELIC_IDS, ensureRelicTrade, relicOwned, unownedRelics, relicPrice, relicOffers, relicOfferId, rollRelicFind, isCanopyTrader, relicFlagSet } from '../src/relic-trade.ts';

const DUNGEON = 'dungeon-merchant:test-level-1', CANOPY = 'canopy-folk-12--7-0';
const journey = (seed = 'RELIC-TRADE', found: string[] = []) => {
  const s: any = freshSave(); s.seed = seed; s.level = 35; s.currency = 50000; s.materials.cinderIron = 5000; s.materials.lumenDust = 2000; s.inventory = [];
  for (const id of found) { const e = RELIC_TRADE.relics.find((r) => r.id === id)!; s[e.field][e.flag] = true; }
  return s;
};
const explore = (s: any, n: number) => { s.explored = {}; for (let i = 0; i < n; i++) s.explored[`${i},0`] = true; };
// Tim's journey as measured (level 35, three relics found: the Greatbow, the Ascetic's Headdress and the Sentinel Rig).
const TIM = ['greatbow', 'asceticHeaddress', 'sentinelRig'];

test('the relic set: every relic weapon and tool with a found piece, each with a maker', () => {
  assert.equal(RELIC_IDS.length, 18);
  for (const f of RELIC_DROP_FIELDS) assert.ok(RELIC_IDS.includes(f), `${f} is sold and found`);
  for (const id of ['trephiningBlade', 'injector', 'rampartStaff', 'skullClamp']) assert.ok(RELIC_IDS.includes(id));
  const s = journey(); for (const id of RELIC_IDS) { const it = RELIC_TRADE_MAKERS[id](s); assert.ok(it?.name && it.slot, id); }
  assert.ok(isCanopyTrader(CANOPY)); assert.ok(!isCanopyTrader('vendor-iona'));
});

test('stock: 2 or 3 relics not owned, fixed within a window, renewed with the shops\' rotation, per trader', () => {
  const s = journey('STOCK', TIM); explore(s, 10);
  const a = structuredClone(vendorShop(s, DUNGEON).relics);
  assert.ok(a.ids.length >= 2 && a.ids.length <= 3); assert.ok(a.ids.every((id: string) => !TIM.includes(id)));
  assert.deepEqual(vendorShop(s, DUNGEON).relics, a, 'the same window: the same stock');
  const t = journey('STOCK', TIM); explore(t, 10); assert.deepEqual(vendorShop(t, DUNGEON).relics, a, 'deterministic');
  const seen = new Set<string>(); let changed = false;
  for (let n = 10; n < 90; n += 4) { explore(s, n); const st = vendorShop(s, DUNGEON).relics; st.ids.forEach((id: string) => seen.add(id)); if (JSON.stringify(st.ids) !== JSON.stringify(a.ids)) changed = true; }
  assert.ok(changed, 'a later window offers others'); assert.ok(seen.size >= 8, 'the windows range over the set');
  const others = new Set<string>(); for (let i = 0; i < 12; i++) others.add(JSON.stringify(vendorShop(s, `dungeon-merchant:other-${i}`).relics.ids));
  assert.ok(others.size > 3, 'each trader its own stock');
  assert.equal(vendorShop(s, 'vendor-iona').relics, undefined, 'a town trader sells no relics');
});

test('no relic already owned (found or bought) is stocked; the Moon Phase gift alone does not count as found', () => {
  const s = journey('OWNED', RELIC_IDS.filter((id) => !['moonbeam', 'zipcaster', 'atlasStone'].includes(id)));
  giftMoonPhase(s); assert.ok(!relicOwned(s, 'moonbeam', RELIC_TRADE_MAKERS), 'a gifted Moon Phase leaves its shrine and forge closed');
  assert.deepEqual(unownedRelics(s, RELIC_TRADE_MAKERS).sort(), ['atlasStone', 'moonbeam', 'zipcaster']);
  for (let n = 1; n < 60; n += 4) { explore(s, n); const ids = vendorShop(s, DUNGEON).relics.ids; assert.ok(ids.every((id: string) => ['atlasStone', 'moonbeam', 'zipcaster'].includes(id)), ids.join()); }
  const all = journey('ALL', RELIC_IDS as any); explore(all, 5); assert.deepEqual(vendorShop(all, DUNGEON).relics.ids, []);
});

test('buy once: the price paid, the found piece kept, its find\'s flag set, then sold here and gone from every stock', () => {
  const s = journey('BUY', TIM); explore(s, 6); const shop = vendorShop(s, DUNGEON), id = shop.relics.ids[0];
  const price = relicPrice(s, DUNGEON)!, marks = s.currency, dust = s.materials.lumenDust;
  assert.deepEqual(price, { marks: 600 + 25 * 35, lumenDust: 30 });
  const r: any = buyFromVendor(s, DUNGEON, relicOfferId(id)); assert.equal(r.ok, true, r.message);
  assert.equal(s.currency, marks - price.marks); assert.equal(s.materials.lumenDust, dust - price.lumenDust);
  assert.ok(relicFlagSet(s, id), 'found: its forge recipe and its drops open'); assert.deepEqual(s.relicTrade.bought, [id]);
  assert.ok(s.inventory.some((q: any) => q.name === r.item.name)); assert.match(r.item.id, /-traded$/);
  const again: any = buyFromVendor(s, DUNGEON, relicOfferId(id)); assert.equal(again.ok, false); assert.equal(s.currency, marks - price.marks, 'nothing paid twice');
  assert.ok(relicOffers(s, DUNGEON, vendorShop(s, DUNGEON), RELIC_TRADE_MAKERS).find((o) => o.id === id)!.sold);
  for (let n = 6; n < 80; n += 4) { explore(s, n); assert.ok(!vendorShop(s, `dungeon-merchant:x${n}`).relics.ids.includes(id)); }
  const poor = journey('POOR', TIM); poor.currency = 10; explore(poor, 6); const pid = vendorShop(poor, DUNGEON).relics.ids[0];
  assert.equal((buyFromVendor(poor, DUNGEON, relicOfferId(pid)) as any).ok, false); assert.equal(poor.currency, 10); assert.ok(!relicFlagSet(poor, pid));
  assert.equal((buyFromVendor(s, DUNGEON, relicOfferId('atlasStone-not-stocked')) as any).ok, false);
});

test('the Bowerkin trader: trades through the shop, barters cinder iron (no marks), sells canopy goods and relics', () => {
  const s = journey('BOWER', TIM); explore(s, 9);
  // the trader as canopy-life.ts lays it (release 1400): a shelterMerchant with canopyFolk, the deck's first folk
  const trader = { id: CANOPY, kind: 'shelterMerchant', canopyFolk: true, name: 'Ash the Trader', role: 'Bowerkin trader', line: 'Seed-oil, cord.', x: 1, y: 1, state: 'calm', actions: ['speak', 'trade'] };
  assert.equal(applyInteraction(trader, 'trade', s).transition, 'trade');
  const shop = vendorShop(s, CANOPY); assert.equal(shop.profile, RELIC_TRADE.canopy.profile); assert.equal(shop.equipment.length, RELIC_TRADE.canopy.equipment);
  assert.ok(shop.relics.ids.length >= 2 && shop.relics.ids.every((id: string) => !TIM.includes(id)));
  assert.deepEqual(relicPrice(s, CANOPY), { cinderIron: 60 + 3 * 35, lumenDust: 30 });
  const marks = s.currency, iron = s.materials.cinderIron, tonic = s.consumables.ironbarkTonic || 0, left = shop.limited.ironbarkTonic;
  const g: any = buyFromVendor(s, CANOPY, 'ironbarkTonic'); assert.equal(g.ok, left > 0);
  if (left > 0) { assert.equal(s.consumables.ironbarkTonic, tonic + 1); assert.equal(s.materials.cinderIron, iron - 3); }
  const wood = s.materials.wood || 0, w: any = buyFromVendor(s, CANOPY, 'wood'); if (w.ok) assert.equal(s.materials.wood, wood + 5);
  for (let i = 0; i < 20; i++) buyFromVendor(s, CANOPY, 'ironbarkTonic'); assert.equal(vendorShop(s, CANOPY).limited.ironbarkTonic, 0, 'limited a window');
  const r: any = buyFromVendor(s, CANOPY, relicOfferId(shop.relics.ids[0])); assert.equal(r.ok, true, r.message);
  assert.equal(s.currency, marks, 'the Bowerkin take no marks');
  assert.deepEqual(vendorShop(s, CANOPY), structuredClone(migrateSave(structuredClone(s)).shops[CANOPY]), 'kept across a reload');
});

test('dungeon traders: the existing brokers stock relics; their generation and rolled stock are unchanged', () => {
  let found: any = null, absent = 0;
  for (let i = 0; i < 300 && !found; i++) {
    const map: any = { id: `RT-${i}:d:1`, levelStableId: `RT-${i}:d:1`, entry: { x: 2, y: 2 }, objects: [], enemySpawns: [], tiles: [] };
    for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) map.tiles.push({ x, y, kind: 'floor', blocked: x === 0 || y === 0 || x === 19 || y === 19 });
    populateDungeonMerchant(map); const m = map.objects.find((o: any) => o.kind === 'shelterMerchant'); if (m) found = m; else absent++;
  }
  assert.ok(found && absent > 0, 'a rare broker on some levels, none on others, as before');
  assert.deepEqual(Object.keys(found).sort(), ['actions', 'id', 'kind', 'name', 'role', 'shopProfile', 'state', 'x', 'y'], 'the broker object is as release 1399 lays it');
  const s = journey('BROKER', TIM); explore(s, 13); const shop = vendorShop(s, found.id), rot = Math.floor(12 / 4);
  assert.equal(shop.profile, 'dungeon-relics'); assert.equal(shop.equipment.length, 4);
  for (let i = 0; i < 4; i++) assert.deepEqual(shop.equipment[i], generateItem(`${s.seed}:${found.id}:relic-stock:v1:${rot}:${i}`, Math.max(8, s.level + 6 + i % 2), { orreryLoot: 1 }), 'its rolled stock is unchanged');
  assert.ok(shop.relics.ids.length >= 2);
  // a shop record stored before this release (no relics) gains them in the same window, its rolled stock kept
  const old = journey('BROKER', TIM); explore(old, 13); old.shops = { [found.id]: { ...structuredClone(shop), relics: undefined } }; delete old.shops[found.id].relics;
  const mig = migrateSave(structuredClone(old)), again = vendorShop(mig, found.id);
  assert.deepEqual(again.equipment, shop.equipment); assert.deepEqual(again.relics, shop.relics);
  assert.equal(vendorShop(s, 'deep-v2-fortress-merchant').relics.ids.length >= 2, true, 'the Deep fortress quartermaster too');
});

// Kills as Tim meets them (measured on his journey: 4.3 elites, 0.13 bosses and 0.11 world beasts a section).
function sectionKills(s: any, sections: number, tag: string, find = true) {
  let fresh = 0, copies = 0, newCopies = 0, k = 0; const gaps: number[] = []; let since = 0;
  const kill = (cls: string) => {
    const key = `area:${tag}:${k}:${k}`; k++; since++;
    const owned = new Set(RELIC_IDS.filter((id) => relicOwned(s, id, RELIC_TRADE_MAKERS)));
    const hit = find ? rollRelicFind(s, { cls, key }, RELIC_TRADE_MAKERS) : null;
    if (hit) { const e = RELIC_TRADE.relics.find((r) => r.id === hit.id)!; s[e.field][e.flag] = true; fresh++; gaps.push(since); since = 0; return; }
    const d = rollRelicDrop(s, { cls, ring: 100, floor: 0, key }, RELIC_DROP_MAKERS); if (d) { copies++; if (!owned.has(d.field)) newCopies++; }
  };
  for (let i = 0; i < sections; i++) { for (let e = 0; e < (i % 10 < 3 ? 5 : 4); e++) kill('elite'); if (i % 8 === 0) kill('boss'); if (i % 9 === 0) kill('worldBeast'); }
  return { fresh, copies, newCopies, gaps };
}

test('measured odds, before and after: before, a kill never gave a relic not yet found; now one about every few bosses or few dozen elites', () => {
  // before (release 1399's rules: copies of found relics only): no new relic, ever
  const before = journey('TIM-BEFORE', TIM); before.relicTrade.v = 99; // no new-relic roll
  const b = sectionKills(before, 300, 'b', false); assert.equal(b.fresh, 0); assert.equal(b.newCopies, 0, 'a copy is always of a relic already found'); assert.ok(b.copies > 0);
  // after: elites alone
  const el = journey('TIM-ELITES', TIM); let got = 0, k = 0, gaps: number[] = [], since = 0;
  for (; k < 6000 && unownedRelics(el, RELIC_TRADE_MAKERS).length > 1; k++) { since++; const h = rollRelicFind(el, { cls: 'elite', key: `e${k}` }, RELIC_TRADE_MAKERS); if (h) { got++; gaps.push(since); since = 0; const e = RELIC_TRADE.relics.find((r) => r.id === h.id)!; el[e.field][e.flag] = true; } }
  const mean = gaps.reduce((a, q) => a + q, 0) / gaps.length;
  assert.ok(mean > 30 && mean < 60, `one new relic about every ${mean.toFixed(1)} elite kills (a few dozen)`); assert.ok(Math.max(...gaps) <= RELIC_FINDS.pity);
  // bosses alone: about one in five
  const bo = journey('TIM-BOSSES', TIM); let n = 0, hits = 0;
  for (; n < 4000; n++) { const h = rollRelicFind(bo, { cls: 'boss', key: `b${n}` }, RELIC_TRADE_MAKERS); if (h) hits++; }
  assert.ok(hits / n > .17 && hits / n < .24, `bosses: ${(hits / n).toFixed(3)} a kill`);
  // Tim's mix: a new relic every handful of sections until he owns all 18
  const tim = journey('TIM-AFTER', TIM), a = sectionKills(tim, 60, 'a');
  assert.ok(a.fresh >= 5 && a.fresh <= 15, `60 sections: ${a.fresh} new relics`);
  const end = sectionKills(tim, 400, 'z'); assert.equal(unownedRelics(tim, RELIC_TRADE_MAKERS).length, 0, 'all owned in the end'); assert.ok(end.copies > 0, 'copies keep dropping');
  assert.equal(rollRelicFind(tim, { cls: 'worldBeast', key: 'done' }, RELIC_TRADE_MAKERS), null, 'nothing new left to find');
  // the copy drops were raised (release 1399: elite .02, rift .015, boss .04, world beast .12)
  assert.ok(RELIC_DROPS.chance.elite > .02 && RELIC_DROPS.chance.boss > .04 && RELIC_DROPS.chance.worldBeast > .12 && RELIC_DROPS.chance.rift > .015);
  assert.equal(RELIC_FINDS.chance.ordinary, 0); assert.equal(rollRelicFind(journey('ORD'), { cls: 'ordinary', key: 'x' }, RELIC_TRADE_MAKERS), null);
});

test('the pity counter: the pity-th eligible kill without a new relic finds one; any new relic starts the stretch again', () => {
  let most = 0;
  for (let j = 0; j < 40; j++) { const s = journey(`PITY-${j}`, TIM); let k = 1; while (!rollRelicFind(s, { cls: 'elite', key: `p${k}` }, RELIC_TRADE_MAKERS)) k++; most = Math.max(most, k); }
  assert.ok(most <= RELIC_FINDS.pity, `never more than the pity (${most})`); assert.ok(most > RELIC_FINDS.pity / 2, 'and the pity is reached now and then');
  const t = journey('PITY-2', TIM); t.relicTrade.since = RELIC_FINDS.pity - 1; t.relicTrade.owned = 3;
  const h: any = rollRelicFind(t, { cls: 'elite', key: 'certain' }, RELIC_TRADE_MAKERS); assert.ok(h, 'certain at the pity'); assert.equal(t.relicTrade.since, 0);
  const u = journey('PITY-3', TIM); u.relicTrade.since = 50; u.relicTrade.owned = 3; u.greatbow.unlocked = true; u.zipcaster.unlocked = true; // a new one found elsewhere
  rollRelicFind(u, { cls: 'elite', key: 'after-find' }, RELIC_TRADE_MAKERS); assert.ok(u.relicTrade.since <= 1, 'the stretch restarted'); assert.equal(u.relicTrade.owned >= 4, true);
  const v = journey('PITY-4', TIM); for (let k = 0; k < 30; k++) rollRelicFind(v, { cls: 'ordinary', key: `o${k}` }, RELIC_TRADE_MAKERS); assert.equal(v.relicTrade.since, 0, 'ordinary foes do not count');
});

test('save: save.relicTrade is additive at schema 14, normalised, unknown fields kept; a later version neither sells nor drops', () => {
  const s: any = freshSave(); assert.deepEqual(s.relicTrade, { v: 1, since: 0, found: 0, owned: 0, bought: [] }); assert.equal(s.version, 14);
  const old: any = structuredClone(s); delete old.relicTrade; assert.deepEqual(migrateSave(old).relicTrade, { v: 1, since: 0, found: 0, owned: 0, bought: [] });
  const odd: any = structuredClone(s); odd.relicTrade = { v: 1, since: -3, found: 2.7, owned: 99, bought: ['atlasStone', 'atlasStone', 'nope'], mine: 'kept' };
  assert.deepEqual(migrateSave(odd).relicTrade, { v: 1, since: 0, found: 2, owned: 18, bought: ['atlasStone'], mine: 'kept' });
  const later = { v: 7, x: 1 }, t: any = { relicTrade: later }; ensureRelicTrade(t); assert.equal(t.relicTrade, later);
  const u = journey('LATER', TIM); u.relicTrade = { v: 7 }; explore(u, 5);
  assert.equal(rollRelicFind(u, { cls: 'worldBeast', key: 'w' }, RELIC_TRADE_MAKERS), null); assert.equal(vendorShop(u, DUNGEON).relics, undefined);
});

test('exact resume: a reload mid-journey keeps the stock, the purchases and the pity counter, and rolls on the same', () => {
  const run = (reload: boolean) => {
    let s = journey('RESUME', TIM); explore(s, 7); const out: any[] = [];
    for (let k = 0; k < 400; k++) {
      if (reload && k % 37 === 0) s = migrateSave(JSON.parse(JSON.stringify(s)));
      const h = rollRelicFind(s, { cls: k % 11 ? 'elite' : 'boss', key: `r${k}` }, RELIC_TRADE_MAKERS); if (h) { const e = RELIC_TRADE.relics.find((r) => r.id === h.id)!; s[e.field][e.flag] = true; out.push(h.id); }
      if (k === 200) { const st = vendorShop(s, DUNGEON); out.push(JSON.stringify(st.relics)); const id = st.relics.ids.find((q: string) => !relicOwned(s, q, RELIC_TRADE_MAKERS)); if (id) out.push((buyFromVendor(s, DUNGEON, relicOfferId(id)) as any).ok); }
    }
    return { out, trade: s.relicTrade, shop: s.shops?.[DUNGEON] };
  };
  assert.deepEqual(run(true), run(false));
});

test('through defeatEnemy: a boss finds a new relic (its NEW RELIC banner), marks it found, keeps it; the drop counter as before', () => {
  const play = (on: boolean) => {
    const s = journey('DEFEAT-NEW', TIM); if (!on) s.relicTrade.v = 99; const g: any = new Game(s, 0); s.inventory = []; s.keepDuplicateGear = true; g.questNotices = [];
    const proto = g.enemies[0] || { kind: 'rootBrute', x: 1, y: 1 }, counters: number[] = [];
    for (let i = 0; i < 40; i++) {
      const e = Object.assign(structuredClone({ ...proto, id: `defeat-new-${i}` }), { boss: true, threatRing: 120, hp: 0, dead: true, rewarded: false });
      g.enemies.push(e); g.defeatEnemy(e); g.enemies.pop(); counters.push(s.dropCounter); s.level = 35;
    }
    return { s, g, counters };
  };
  const on = play(true), off = play(false);
  assert.deepEqual(on.counters, off.counters, 'the drop counter moves exactly as before');
  const notes = on.g.questNotices.filter((n: any) => n.title === RELIC_FINDS.banner); assert.ok(notes.length >= 3, `${notes.length} new relics from 40 bosses`);
  assert.equal(on.s.relicTrade.found, notes.length); assert.equal(off.g.questNotices.filter((n: any) => n.title === RELIC_FINDS.banner).length, 0);
  assert.ok(unownedRelics(on.s, RELIC_TRADE_MAKERS).length <= 15 - notes.length);
  assert.ok(on.s.inventory.filter((q: any) => /-find-\d+$/.test(q.id)).length === notes.length, 'each kept in the pack');
  const plain = relicFindOnKill(on.g, { id: 'plain', kind: 'ashling', threatRing: 150 }, () => ({ stored: true })); assert.equal(plain, null);
});
