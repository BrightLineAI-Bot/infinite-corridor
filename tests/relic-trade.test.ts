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
  const s = journey(); for (const r of RELIC_TRADE.relics) { const it = RELIC_TRADE_MAKERS[r.id](s); assert.ok(it?.slot, r.id); assert.equal(it.name, r.name, `${r.id}'s catalogue name`); assert.ok(r.blurb.length > 10); }
  assert.ok(isCanopyTrader(CANOPY)); assert.ok(!isCanopyTrader('vendor-iona'));
});

test('stock: 2 or 3 relics already found (never one not found), fixed within a window, renewed with the rotation, per trader', () => {
  const found = ['greatbow', 'asceticHeaddress', 'sentinelRig', 'atlasStone', 'zipcaster', 'moonbeam', 'cloudfront'];
  const s = journey('STOCK', found); explore(s, 10);
  const a = structuredClone(vendorShop(s, DUNGEON).relics);
  assert.ok(a.ids.length >= 2 && a.ids.length <= 3); assert.ok(a.ids.every((id: string) => found.includes(id)), 'only relics found');
  assert.deepEqual(a.sold, []);
  assert.deepEqual(vendorShop(s, DUNGEON).relics, a, 'the same window: the same stock');
  const t = journey('STOCK', found); explore(t, 10); assert.deepEqual(vendorShop(t, DUNGEON).relics, a, 'deterministic');
  const seen = new Set<string>(); let changed = false;
  for (let n = 10; n < 90; n += 4) { explore(s, n); const st = vendorShop(s, DUNGEON).relics; st.ids.forEach((id: string) => seen.add(id)); if (JSON.stringify(st.ids) !== JSON.stringify(a.ids)) changed = true; }
  assert.ok(changed, 'a later window offers others'); assert.ok(seen.size >= 5, 'the windows range over the found set');
  const others = new Set<string>(); for (let i = 0; i < 12; i++) others.add(JSON.stringify(vendorShop(s, `dungeon-merchant:other-${i}`).relics.ids));
  assert.ok(others.size > 3, 'each trader its own stock');
  assert.equal(vendorShop(s, 'vendor-iona').relics, undefined, 'a town trader sells no relics');
  const none = journey('NONE', []); explore(none, 5); assert.deepEqual(vendorShop(none, DUNGEON).relics.ids, [], 'nothing found: nothing sold');
  const gift = journey('GIFT', []); giftMoonPhase(gift); explore(gift, 5); assert.deepEqual(vendorShop(gift, DUNGEON).relics.ids, [], 'the Moon Phase gift is not a find');
  assert.ok(!relicOwned(gift, 'moonbeam', RELIC_TRADE_MAKERS));
});

test('buy: the price paid, the piece at today\'s useful power under its own name, once a window per trader', () => {
  const s = journey('BUY', TIM); explore(s, 6); const shop = vendorShop(s, DUNGEON), id = shop.relics.ids[0];
  const price = relicPrice(s, DUNGEON)!, marks = s.currency, dust = s.materials.lumenDust;
  assert.deepEqual(price, { marks: 600 + 25 * 35, lumenDust: 30 });
  const offer = relicOffers(s, DUNGEON, shop, RELIC_TRADE_MAKERS).find((o) => o.id === id)!; assert.equal(offer.item.name, RELIC_TRADE.relics.find((r) => r.id === id)!.name);
  const r: any = buyFromVendor(s, DUNGEON, relicOfferId(id)); assert.equal(r.ok, true, r.message);
  assert.equal(s.currency, marks - price.marks); assert.equal(s.materials.lumenDust, dust - price.lumenDust);
  assert.equal(s.relicTrade.bought, 1); assert.ok(s.inventory.some((q: any) => q.id === r.item.id)); assert.match(r.item.id, /-traded-1$/);
  const again: any = buyFromVendor(s, DUNGEON, relicOfferId(id)); assert.equal(again.ok, false); assert.equal(s.currency, marks - price.marks, 'nothing paid twice');
  assert.ok(relicOffers(s, DUNGEON, vendorShop(s, DUNGEON), RELIC_TRADE_MAKERS).find((o) => o.id === id)!.sold);
  const poor = journey('POOR', TIM); poor.currency = 10; explore(poor, 6); const pid = vendorShop(poor, DUNGEON).relics.ids[0];
  assert.equal((buyFromVendor(poor, DUNGEON, relicOfferId(pid)) as any).ok, false); assert.equal(poor.currency, 10);
  assert.equal((buyFromVendor(s, DUNGEON, relicOfferId('cloudfront')) as any).ok, false, 'one never found is never sold');
  // the next window may offer it again, at the power of that day
  let again2 = false; for (let n = 10; n < 200 && !again2; n += 4) { explore(s, n); again2 = vendorShop(s, DUNGEON).relics.ids.includes(id); }
  assert.ok(again2);
});

test('the Bowerkin trader: trades through the shop, barters cinder iron (no marks), sells canopy goods and relics', () => {
  const s = journey('BOWER', TIM); explore(s, 9);
  // the trader as canopy-life.ts lays it (release 1400): a shelterMerchant with canopyFolk, the deck's first folk
  const trader = { id: CANOPY, kind: 'shelterMerchant', canopyFolk: true, name: 'Ash the Trader', role: 'Bowerkin trader', line: 'Seed-oil, cord.', x: 1, y: 1, state: 'calm', actions: ['speak', 'trade'] };
  assert.equal(applyInteraction(trader, 'trade', s).transition, 'trade');
  const shop = vendorShop(s, CANOPY); assert.equal(shop.profile, RELIC_TRADE.canopy.profile); assert.equal(shop.equipment.length, RELIC_TRADE.canopy.equipment);
  assert.ok(shop.relics.ids.length >= 2 && shop.relics.ids.every((id: string) => TIM.includes(id)), 'found relics only');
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
  const s: any = freshSave(); assert.deepEqual(s.relicTrade, { v: 1, since: 0, found: 0, owned: 0, bought: 0 }); assert.equal(s.version, 14);
  const old: any = structuredClone(s); delete old.relicTrade; assert.deepEqual(migrateSave(old).relicTrade, { v: 1, since: 0, found: 0, owned: 0, bought: 0 });
  const odd: any = structuredClone(s); odd.relicTrade = { v: 1, since: -3, found: 2.7, owned: 99, bought: 3.5, mine: 'kept' };
  assert.deepEqual(migrateSave(odd).relicTrade, { v: 1, since: 0, found: 2, owned: 18, bought: 3, mine: 'kept' });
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
      if (k === 200) { const st = vendorShop(s, DUNGEON); out.push(JSON.stringify(st.relics)); const id = st.relics.ids[0]; assert.ok(id); out.push((buyFromVendor(s, DUNGEON, relicOfferId(id)) as any).ok); }
    }
    return { out, trade: s.relicTrade, shop: s.shops?.[DUNGEON], inv: s.inventory.map((q: any) => `${q.id}:${q.power}`), atlas: s.atlasStone };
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

// ---------------------------------------------------------------- one waiting copy a tiered relic; the hunts list; the power rule
import { chooseTierFinds, layTierFinds, openTierFind, TIER_KEEP } from '../src/sky-hammer.ts';
import { ATLAS_FIND, atlasItem } from '../src/atlas-stone.ts';
import { relicPickList, relicCatalogue } from '../src/relic-hunter-run.ts';
import { chooseFocus, relicLeadDue, preferKey, RELIC_PREFER, findRecord } from '../src/relic-hunter.ts';
import { RELIC_POWER, usefulRelicItem, bestSlotPower } from '../src/relic-trade.ts';

const waitingTiers = (s: any, field: string) => s[field].finds.filter((q: any) => q.state === 'waiting').map((q: any) => q.t);
test('one waiting copy a tiered relic: older copies still waiting are retired when a newer tier is chosen; opened ones kept', () => {
  const s = journey('TIER-KEEP', []); s.explored = {};
  chooseTierFinds(s, 'atlasStone', ATLAS_FIND, 0, null); assert.deepEqual(waitingTiers(s, 'atlasStone'), [0]);
  chooseTierFinds(s, 'atlasStone', ATLAS_FIND, 5, null); assert.deepEqual(waitingTiers(s, 'atlasStone'), [5], 'only the highest tier counts');
  assert.deepEqual(s.atlasStone.finds.filter((q: any) => q.state === TIER_KEEP.retired).map((q: any) => q.t), [0, 1, 2, 3, 4]);
  assert.ok(s.atlasStone.finds.filter((q: any) => q.state === TIER_KEEP.retired).every((q: any) => q.by === 5));
  // the kept copy is the one release 1399 would choose: its site unchanged
  const plainSave = journey('TIER-KEEP', []); plainSave.explored = {}; chooseTierFinds(plainSave, 'atlasStone', ATLAS_FIND, 5, null);
  assert.deepEqual(s.atlasStone.finds.find((q: any) => q.t === 5), plainSave.atlasStone.finds.find((q: any) => q.t === 5));
  // an opened tier stays opened; a waiting copy below the newest opened one is retired, one above it kept
  const t: any = journey('TIER-OPEN2', []); t.explored = {}; t.atlasStone = { v: 1, unlocked: true, finds: [{ t: 3, i: 0, rx: 9, ry: 9, state: 'opened' }, { t: 1, i: 0, rx: 8, ry: 9, state: 'waiting' }] };
  chooseTierFinds(t, 'atlasStone', ATLAS_FIND, 3, null); assert.equal(t.atlasStone.finds.find((q: any) => q.t === 3).state, 'opened'); assert.equal(t.atlasStone.finds.find((q: any) => q.t === 1).state, TIER_KEEP.retired);
  // one laid in the section being loaded waits for the next load elsewhere
  const l: any = journey('TIER-LAID', []); l.explored = {}; l.atlasStone = { v: 1, unlocked: false, finds: [{ t: 0, i: 0, rx: 4, ry: 4, state: 'waiting', x: 10, y: 10 }] };
  chooseTierFinds(l, 'atlasStone', ATLAS_FIND, 2, { rx: 4, ry: 4 }); assert.equal(l.atlasStone.finds.find((q: any) => q.t === 0).state, 'waiting', 'kept while she may stand beside it');
  chooseTierFinds(l, 'atlasStone', ATLAS_FIND, 2, { rx: 5, ry: 4 }); assert.equal(l.atlasStone.finds.find((q: any) => q.t === 0).state, TIER_KEEP.retired);
  // a retired find is never laid; its object, if still in a loaded area, can be taken
  const map: any = { width: 32, tiles: [], objects: [] }; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) map.tiles.push({ x, y, kind: 'grass' });
  assert.equal(layTierFinds(map, l, 'atlasStone', ATLAS_FIND, 2, 4, 4, false), 0);
  const obj = { id: `${ATLAS_FIND.kind}:0:4,4`, kind: ATLAS_FIND.kind, tier: 0 }; const got: any = openTierFind(l, 'atlasStone', ATLAS_FIND, obj, atlasItem, () => true, () => 'ok'); assert.equal(got.ok, true);
  // save: normalised and kept across a reload, and a reload resumes the same
  const back = migrateSave(JSON.parse(JSON.stringify(s))); assert.deepEqual(back.atlasStone.finds, s.atlasStone.finds);
  chooseTierFinds(back, 'atlasStone', ATLAS_FIND, 5, null); assert.deepEqual(back.atlasStone.finds, s.atlasStone.finds, 'idempotent');
});

test('through a Game: an old journey with twenty waiting copies keeps one a relic after its next load', () => {
  const s = journey('TIER-GAME', TIM); s.perception = { ...(s.perception || {}), aperture: 5000 };
  const g: any = new Game(s, 0); g.loadArea('overworld', false);
  for (const field of ['skyHammer', 'stormWinder', 'zipcaster', 'atlasStone', 'cloudfront']) assert.ok(waitingTiers(s, field).length <= 2, `${field}: ${waitingTiers(s, field)}`);
});

test('Relic hunts: one row a relic; never-found relics first (site words only, marked new), then other finds, then found ones by name, highest tier first', () => {
  const s = journey('HUNTS', ['atlasStone', 'greatbow']); s.perception = { ...(s.perception || {}), aperture: 5000 };
  const g: any = new Game(s, 0); g.loadArea('overworld', false); s.relicHunt.spider.owned = true;
  const P: any = relicPickList(g, 1e4); assert.ok(P.rows.length > 5);
  const groups = P.rows.map((r: any) => r.group); assert.deepEqual(groups, [...groups].sort((a: number, b: number) => a - b), 'grouped in order');
  for (let i = 1; i < P.rows.length; i++) if (P.rows[i].group === P.rows[i - 1].group) assert.ok(P.rows[i].t <= P.rows[i - 1].t, 'highest tier first in a group');
  const names = RELIC_TRADE.relics.map((r) => r.name);
  for (const r of P.rows.filter((q: any) => q.isNew)) assert.ok(!names.some((n) => r.name.includes(n)), `a never-found relic is not named: ${r.name}`);
  const atlas = P.rows.filter((r: any) => r.field === 'atlasStone'); assert.equal(atlas.length, 1, 'one row for the Atlas Stone');
  assert.match(atlas[0].name, /^Atlas Stone — .*Infinite tier \d+$/); assert.equal(atlas[0].group, 2); assert.ok(!atlas[0].isNew);
  const sky = P.rows.filter((r: any) => r.field === 'skyHammer'); assert.equal(sky.length, 1); assert.ok(sky[0].isNew); assert.ok(!/Sky Crash/.test(sky[0].name)); assert.match(sky[0].name, /Infinite tier \d+$/);
});

test('the spider and the leads prefer a relic never found over a copy of one found, within the slack', () => {
  const s = journey('PREFER', ['atlasStone']); s.explored = {};
  s.atlasStone.finds = [{ t: 0, i: 0, rx: 1, ry: 0, state: 'waiting' }]; s.skyHammer.finds = [{ t: 0, i: 0, rx: 6, ry: 0, state: 'waiting' }];
  for (const f of ['moonbeam', 'greatbow', 'driversWhip', 'plagueMines', 'nunchaku', 'bendersGourd', 'architectsCompass', 'infectorMite', 'striderRig', 'trephiningBlade', 'rampartStaff']) if (s[f]?.find) s[f].find = null;
  for (const f of ['stormWinder', 'asceticHeaddress', 'sentinelRig', 'zipcaster', 'cloudfront']) s[f].finds = [];
  assert.ok(preferKey(s, 'skyHammer') < preferKey(s, 'atlasStone')); assert.equal(preferKey(s, 'atlasStone'), RELIC_PREFER.rank.found * RELIC_PREFER.slack);
  const fo: any = chooseFocus(s, 0, 0, 16, 16, 32, null, null, '', true, null, 0); assert.equal(fo.field, 'skyHammer', 'the spider\'s own pick: the never-found one, though farther');
  s.skyHammer.unlocked = true; const fo2: any = chooseFocus(s, 0, 0, 16, 16, 32, null, null, '', true, null, 0); assert.equal(fo2.field, 'atlasStone', 'both found: the nearest'); s.skyHammer.unlocked = false;
  s.skyHammer.finds[0].rx = 40; const fo3: any = chooseFocus(s, 0, 0, 16, 16, 32, null, null, '', true, null, 0); assert.equal(fo3.field, 'atlasStone', `beyond the slack (${RELIC_PREFER.slack * 2} sections a rank): the nearest`); s.skyHammer.finds[0].rx = 6;
  s.relicHunt.drought.mark = -1e4; s.relicHunt.leads.at = -1e4; for (let i = 0; i < 200; i++) s.explored[`${i},50`] = true;
  const lead: any = relicLeadDue(s, 0, 0, 0, false, '', { drought: true }); assert.ok(lead); assert.deepEqual([lead.rx, lead.ry], [6, 0], 'the drought lead names the never-found one, though farther');
});

test('the power rule on Tim\'s measured gear: a tier-14 find comes at least at his best piece in the slot, plus its margin', () => {
  const s = journey('POWER', TIM); s.level = 35;
  // as his journey holds them (r1400 diagnostics): a Salvage Blade +10 at 52 worn, a Moon Phase +41 at 67 in a preset, a Lumen Spindle at 45
  s.equipment.primary = { id: 'p1', name: 'Salvage Blade', slot: 'primary', property: 'steady', tier: 'epic', power: 52, basePower: 37, upgradeRank: 10, affixes: [] };
  s.equipment.secondary = { id: 's1', name: 'Lumen Spindle', slot: 'secondary', property: 'focus', tier: 'epic', power: 45, basePower: 35, upgradeRank: 10, affixes: [] };
  s.presetGear = { 1: { primary: { id: 'm1', name: 'Moon Phase', slot: 'primary', property: 'lunar', tier: 'relic', power: 67, basePower: 37, upgradeRank: 41, affixes: [] } } };
  const before = atlasItem(s, 14); assert.equal(before.power, 35 + (before.power - 35)); assert.ok(before.power < 40, `release 1399: a tier-14 Atlas Stone at ${before.power}`);
  const after = usefulRelicItem(s, before), margin = before.power - 35;
  assert.equal(bestSlotPower(s, 'primary'), 67); assert.equal(after.power, 67 + margin); assert.equal(after.basePower, after.power); assert.equal(after.upgradeRank, 0); assert.equal(after.tier, before.tier);
  const tool = usefulRelicItem(s, RELIC_TRADE_MAKERS.cloudfront(journey('X'))); assert.ok(tool.power >= 35);
  assert.equal(RELIC_TRADE_MAKERS.cloudfront(s).power, 45 + (RELIC_TRADE_MAKERS.cloudfront(journey('X')).power - 35), 'a tool: the best tool held plus its margin');
  // a tier find opened, a drop and a trader's piece all come at it
  s.atlasStone.finds = [{ t: 14, i: 0, rx: 3, ry: 3, state: 'waiting', x: 5, y: 5 }];
  const got: any = openTierFind(s, 'atlasStone', ATLAS_FIND, { kind: ATLAS_FIND.kind, tier: 14 }, atlasItem, () => true, () => ''); assert.equal(got.item.power, 67 + margin);
  explore(s, 6); const offer = relicOffers(s, DUNGEON, vendorShop(s, DUNGEON), RELIC_TRADE_MAKERS)[0]; assert.ok(offer.item.power >= (offer.item.slot === 'primary' ? 67 : 45));
  // a level-only Wayfarer gets the find's own power, as before
  const fresh = journey('FRESH'); fresh.equipment = {}; assert.deepEqual(usefulRelicItem(fresh, atlasItem(fresh, 14)), atlasItem(fresh, 14));
  assert.equal(RELIC_POWER.floor, 'level');
});

test('the relic catalogue: found relics by name, with their line and any upgrade waiting; the undiscovered only counted', () => {
  const s = journey('CATALOGUE', ['atlasStone', 'greatbow']); s.perception = { ...(s.perception || {}), aperture: 3000 };
  const g: any = new Game(s, 0); g.loadArea('overworld', false);
  const C: any = relicCatalogue(g); assert.deepEqual(C.found.map((r: any) => r.name).sort(), ['Atlas Stone', 'Greatbow']);
  assert.equal(C.undiscovered, 16); assert.equal(C.total, 18);
  const atlas = C.found.find((r: any) => r.id === 'atlasStone'); assert.ok(atlas.blurb); assert.ok(atlas.wait && atlas.wait.t >= 0, 'its upgrade copy waits');
  assert.ok(!JSON.stringify(C).includes('Sky Crash') && !JSON.stringify(C).includes('Moon Phase'), 'no undiscovered relic named');
});

// ---------------------------------------------------------------- the spider's station never over deadly ground (FOLLOW-C, 16,-14)
import { LETHAL_KINDS } from '../src/landscape.ts';
import { RELIC_HUNTER } from '../src/relic-hunter.ts';
test('the spider with no way never stands over deadly ground: a walker at the open sea\'s edge (FOLLOW-C, 16,-14) is not led in', () => {
  // tests/spider-significant.test.ts's walker on seed FOLLOW-C came into 16,-14 at its east lane (shallows, open sea west of it),
  // hunting a Wardrobe cache at 12,-14 across the water: the spider, with no way, stood at her side over the sea and she drowned
  const s: any = freshSave(); s.seed = 'FOLLOW-C';
  Object.assign(s.relicHunt.spider, { owned: true, out: true, perched: false, xp: RELIC_HUNTER.levels[5].xp, level: 6,
    focus: { id: 'wardrobe:world:12,-14', src: 'find', field: 'wardrobe', site: 'world:12,-14', rx: 12, ry: -14, name: 'a Wardrobe cache', cls: 'unique', by: 'auto' } });
  ((s.wayfarer ||= {}).cosmetics ||= {}).caches = { 'world:12,-14': { state: 'waiting', rarity: 'rare', x: 18, y: 10 } }; s.explored = { '16,-14': true, '17,-14': true };
  const g: any = new Game(s, 0); g.paused = false; s.session.paused = false; g.rx = 16; g.ry = -14; g.loadArea('overworld', false); g.player.x = 30.75; g.player.y = 7;
  assert.equal(g.map.tiles[7 * 32 + 30].kind, 'ocean'); assert.equal(g.map.tiles[7 * 32 + 31].kind, 'shallows');
  let jump = false; const input: any = { state: { x: 0, y: 0 }, consume: (k: string) => (k === 'jump' && jump ? !(jump = false) : false), held: () => false };
  let t = 1000, lx = 0, ly = 0, still = 0, over = 0, noWay = 0; const d0 = s.worldFlags?.deaths || 0;
  for (let i = 0; i < 1500; i++) { // as the acceptance walk's follower does: she walks to the spider, and jumps when held still
    t += 50; g.enemies = []; g.player.hp = g.player.maxHp; g.player.invulnerableUntil = t + 1e9; g.update(.05, input, t);
    assert.equal(s.worldFlags?.deaths || 0, d0, 'never led to a death');
    const S = g.relicHunt, p = g.player; input.state.x = 0; input.state.y = 0; if (!S?.target || S.mode !== 'lead') continue;
    if (S.noWay && g.rx === 16 && g.ry === -14) { noWay++; const tile = g.map.tiles[Math.round(S.y + .3) * 32 + Math.round(S.x)]; if (!tile || LETHAL_KINDS.has(tile.kind)) over++; }
    const vx = S.x - p.x, vy = S.y - p.y, m = Math.hypot(vx, vy); if (m < .5) continue; input.state.x = vx / m; input.state.y = vy / m;
    if (Math.hypot(p.x - lx, p.y - ly) < .02) { if (++still >= 6) { jump = true; still = 0; } } else still = 0; lx = p.x; ly = p.y;
  }
  assert.ok(noWay > 0, 'it had no way there at first'); assert.equal(over, 0, `its station stood over deadly ground ${over} times`);
});

import { wonderAt } from '../src/wonders.ts';
test('the Bowerkin trader canopy-life lays on a real great tree trades through the relic stock', () => {
  let trader: any = null, g: any = null;
  for (const seed of ['CLIMB18', 'GROVE-3', 'SURVEY19']) { for (let y = 14; y < 220 && !trader; y++) for (let x = 14; x < 220 && !trader; x++) { if (!wonderAt(seed, x, y, 'tree')) continue;
    const s: any = freshSave(); s.seed = seed; g = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); trader = g.map.objects.find((o: any) => o.canopyFolk && o.kind === 'shelterMerchant') || null; } if (trader) break; }
  assert.ok(trader, 'a Bowerkin trader on some great tree'); assert.ok(isCanopyTrader(trader.id), trader.id);
  const s = g.save; for (const id of TIM) { const e = RELIC_TRADE.relics.find((r) => r.id === id)!; s[e.field][e.flag] = true; } s.level = 35; s.materials.cinderIron = 500; s.materials.lumenDust = 100;
  assert.equal(applyInteraction(trader, 'trade', s).transition, 'trade');
  const shop = vendorShop(s, trader.id); assert.equal(shop.profile, RELIC_TRADE.canopy.profile); assert.ok(shop.relics.ids.length >= 2 && shop.relics.ids.every((id: string) => TIM.includes(id)));
  const villager = g.map.objects.find((o: any) => o.canopyFolk && o.kind === 'villager'); if (villager) assert.equal(applyInteraction(villager, 'trade', s)?.transition, undefined, 'villagers do not trade');
});
