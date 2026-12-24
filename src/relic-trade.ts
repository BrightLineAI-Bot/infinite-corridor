// Relic trade (Tim, 2026-12-24: "traders that you meet up on the top of the trees or in dungeons will sell those relic weapons, like
// Moon Phase, the Atlas Stone... we should probably increase the chance of getting those weapons from elite monsters and bosses...
// I really haven't gotten anything new, and I've been playing for a while"). Pure data and rules over the save; game.ts wires the
// shops (vendorShop, buyFromVendor) and relic-drops-run.ts the kills (relicFindOnKill); main.ts draws the rows.
//
// THE RELICS: every relic weapon and tool the world lays once (or once a tier) with an item of its own (RELIC_TRADE.relics: the
// fourteen relic drops of relic-drops.ts RELIC_DROP_FIELDS and the four pieces of the paired finds: the Trephining Blade, the
// Injector, the Rampart Staff and the Skull Clamp). A relic is OWNED once its find record's flag is set (`unlocked`, or the
// pair's own `injectorUnlocked` / `clampUnlocked`: the same flag its shrine, post or cairn sets, which opens its forge recipe and
// its relic drops). A piece only held (the Moon Phase gift) is not found.
//
// THE STOCK (RELIC_TRADE.stock; Tim, 2026-12-24: "the trader only sells relics you've already found"): a relic broker (a dungeon's
// merchant, arenas.ts and deep-dungeons.ts, and the Bowerkin trader on a great tree's canopy deck, canopy-life.ts) offers `count`
// relics the journey has found, under their names, at today's useful power (RELIC_POWER): an upgrade, never a discovery. The
// window is the shops' own rotation (game.ts vendorRotation: every four newly charted sections), the order a hash of the seed, the
// trader and the window; the picks are stored on the trader's shop record (save.shops[id].relics = { v, rotation, ids, sold }), so
// a reload shows the same stock. Each is sold once a window (`sold`); save.relicTrade.bought counts the purchases.
//
// NEW RELICS FROM KILLS (RELIC_FINDS): an elite, rift foe, boss or world beast felled while relics remain unowned may drop one of
// them (its own seeded stream per kill, never the drop counter): the piece shaped as a relic drop (relic-drops.ts
// shapeRelicDrop: a better tier, affixes and ranks from the foe's threat), its flag set: found. A pity counter
// (save.relicTrade.since: eligible kills since the last new relic, from any source) makes the `pity`-th certain.
//
// Save: save.relicTrade = { v: 1, since, found, owned, bought } (additive at schema 14; ensureRelicTrade from freshSave and
// migrateSave; unknown fields kept; a later version is kept as it is and neither sells nor drops here).
import { hashSeed, rng } from './random.ts';

const f = Object.freeze;
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const whole = (v, most = 1e9) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(most, Math.floor(n)) : 0; };

// All the numbers. The reasoning (measured on Tim's own journey, level 35, Fractured, 54 h: 4.3 elites, 0.13 bosses and 0.11 world
// beasts a section; 3 of the 18 relics owned, and the relic drops of release 1342 copy only relics already found, so a kill has
// never once given him a new one):
// - finds.chance: a boss about one in five ("every few boss kills"), a world beast about one in three, an elite one in 67 and a
//   rift foe one in 25; `pity` eligible kills without a new relic make the next certain, so an elite-only stretch gives one about
//   every 47 elite kills on average ("a few dozen") and never more than 80. On Tim's journey that is about one new relic every 7
//   sections (15 minutes) until the 18 are owned; then nothing drops here.
// - price: a relic costs about ten forges of a found copy (the Moon Phase forge is 12 cinder iron and 10 lumen dust), rising a
//   little with the Wayfarer's level. Dungeon brokers take marks (the delvers' currency) and lumen dust; the Bowerkin take no marks
//   ("we have no use for marks up here") and barter in cinder iron and lumen dust. At level 35: 1,475 marks and 30 lumen dust, or
//   165 cinder iron and 30 lumen dust.
// - canopy goods: the Bowerkin trader's everyday stock, bartered for cinder iron: the restoratives and tonics the shops already sell,
//   a clearroot ampoule and a bundle of wood, a few of each a window (`stock`, from the window's hash).
export const RELIC_TRADE = f({
  version: 1,
  stream: 'relic-trade:v1',
  relics: f([
    f({ id: 'moonbeam', field: 'moonbeam', flag: 'unlocked', name: 'Moon Phase', blurb: 'a moonlit primary, and the one relic that ascends past +20', hunt: 'moonbeam' }),
    f({ id: 'greatbow', field: 'greatbow', flag: 'unlocked', name: 'Greatbow', blurb: 'a heavy bow as tall as you, drawn and loosed for Might and Finesse', hunt: 'greatbow' }),
    f({ id: 'driversWhip', field: 'driversWhip', flag: 'unlocked', name: "Driver's Whip", blurb: 'a whip that cripples foes and sends Cripple clones after them', hunt: 'driversWhip' }),
    f({ id: 'plagueMines', field: 'plagueMines', flag: 'unlocked', name: 'Plague Mines', blurb: 'a Finesse tool that sows mines that cripple what steps on them', hunt: 'plagueMines' }),
    f({ id: 'nunchaku', field: 'nunchaku', flag: 'unlocked', name: 'Nunchaku', blurb: 'a melee tool that links with the Iron Fists', hunt: 'nunchaku' }),
    f({ id: 'bendersGourd', field: 'bendersGourd', flag: 'unlocked', name: "Bender's Gourd", blurb: 'a Focus primary: you bend its water into fists', hunt: 'bendersGourd' }),
    f({ id: 'skyHammer', field: 'skyHammer', flag: 'unlocked', name: 'Sky Crash', blurb: 'a lump of fallen star on a haft: slams for Might and Focus', hunt: 'skyHammer' }),
    f({ id: 'stormWinder', field: 'stormWinder', flag: 'unlocked', name: 'Storm Winder', blurb: 'a storm wound into a round shield, thrown for Might and Focus', hunt: 'stormWinder' }),
    f({ id: 'asceticHeaddress', field: 'asceticHeaddress', flag: 'unlocked', name: "Ascetic's Headdress", blurb: 'no basic attack: a Viscera gauge that fills and breaks as a Wave', hunt: 'asceticHeaddress' }),
    f({ id: 'sentinelRig', field: 'sentinelRig', flag: 'unlocked', name: 'Sentinel Rig', blurb: 'a harness of mechanical arms and a head cannon that fight beside you', hunt: 'sentinelRig' }),
    f({ id: 'zipcaster', field: 'zipcaster', flag: 'unlocked', name: 'Zipcaster', blurb: 'a tool of homing rockets that spread over different foes', hunt: 'zipcaster' }),
    f({ id: 'atlasStone', field: 'atlasStone', flag: 'unlocked', name: 'Atlas Stone', blurb: 'a great round stone that rolls behind you, bowled out for Might', hunt: 'atlasStone' }),
    f({ id: 'cloudfront', field: 'cloudfront', flag: 'unlocked', name: 'Cloudfront', blurb: 'a storm cloud above you that darts over foes and drops chaining lightning', hunt: 'cloudfront' }),
    f({ id: 'architectsCompass', field: 'architectsCompass', flag: 'unlocked', name: "Architect's Compass", blurb: 'a drafting compass held like a karambit, for Focus and Finesse', hunt: 'architectsCompass' }),
    f({ id: 'trephiningBlade', field: 'trephiningBlade', flag: 'unlocked', name: 'Trephining Blade', blurb: 'a blade that spends your own blood for its strikes', hunt: 'trephiningBlade' }),
    f({ id: 'injector', field: 'trephiningBlade', flag: 'injectorUnlocked', name: 'Injector', blurb: "the Trephining Blade's companion: a repeating hand crossbow", hunt: 'injectorCart' }),
    f({ id: 'rampartStaff', field: 'rampartStaff', flag: 'unlocked', name: 'Rampart Staff', blurb: 'a Bo staff that turns Defense (Resolve) into offense', hunt: 'rampartStaff' }),
    f({ id: 'skullClamp', field: 'rampartStaff', flag: 'clampUnlocked', name: 'Skull Clamp', blurb: "the Rampart Staff's companion, worn on the head: a mentalist's thoughtglass", hunt: 'clampChair' }),
  ]),
  // The traders who sell relics, by their shop id (game.ts vendorShop): `pay` their price table.
  traders: f([
    f({ prefix: 'dungeon-merchant:', pay: 'marks' }), // arenas.ts: a dungeon level's relic broker
    f({ prefix: 'deep-v2-fortress-merchant', pay: 'marks' }), // deep-dungeons.ts: the Deep fortress's quartermaster
    f({ prefix: 'canopy-folk-', pay: 'barter', canopy: true }), // canopy-life.ts: the Bowerkin trader on a canopy deck
  ]),
  stock: f({ count: f([2, 3]) }),
  price: f({
    marks: f({ marks: 600, marksPerLevel: 25, lumenDust: 30 }),
    barter: f({ cinderIron: 60, cinderIronPerLevel: 3, lumenDust: 30 }),
  }),
  canopy: f({
    profile: 'canopy',
    goods: f([
      f({ id: 'restorativeDraught', name: 'Restorative Draught', kind: 'consumable', give: 1, cinderIron: 1, stock: f([4, 8]) }),
      f({ id: 'ironbarkTonic', name: 'Ironbark Tonic', kind: 'consumable', give: 1, cinderIron: 3, stock: f([1, 3]) }),
      f({ id: 'lumenPhial', name: 'Lumen Phial', kind: 'consumable', give: 1, cinderIron: 3, stock: f([1, 3]) }),
      f({ id: 'clearrootAmpoule', name: 'Clearroot Ampoule', kind: 'consumable', give: 1, cinderIron: 4, stock: f([0, 2]) }),
      f({ id: 'wood', name: 'Canopy wood (bundle of 5)', kind: 'material', give: 5, cinderIron: 2, stock: f([1, 3]) }),
    ]),
    equipment: 0, // no rolled pieces: those are priced in marks, and the Bowerkin take none
  }),
  banner: 'RELIC SOLD',
});
export const RELIC_FINDS = f({
  version: 1,
  stream: 'relic-find:v1',
  chance: f({ ordinary: 0, elite: .015, rift: .04, boss: .2, worldBeast: .35 }),
  pity: 80,
  banner: 'NEW RELIC',
});
export const RELIC_IDS = f(RELIC_TRADE.relics.map((r) => r.id));
const ENTRY = new Map(RELIC_TRADE.relics.map((r) => [r.id, r]));
export const relicEntry = (id) => ENTRY.get(id) || null;

// ---------------------------------------------------------------- the save
export function ensureRelicTrade(save) {
  if (!save || typeof save !== 'object') return null;
  const raw = plain(save.relicTrade) ? save.relicTrade : {};
  if (Number.isInteger(raw.v) && raw.v > RELIC_TRADE.version) { save.relicTrade = raw; return raw; }
  save.relicTrade = { ...raw, v: RELIC_TRADE.version, since: whole(raw.since), found: whole(raw.found), owned: whole(raw.owned, RELIC_IDS.length), bought: whole(raw.bought) };
  return save.relicTrade;
}
const live = (save) => { const t = save?.relicTrade; return plain(t) && t.v === RELIC_TRADE.version ? t : null; };

// ---------------------------------------------------------------- owning
// Owned = found: the flag its own find sets (a piece merely held, such as the Moon Phase gift, is not: the gift leaves its shrine to
// find and its forge closed, items.ts MOONBEAM_GIFT, so a trader may still sell it and a kill still find it). `makers`: { [id]:
// (save) => found item } (relic-drops-run.ts RELIC_TRADE_MAKERS); a relic with no maker is never sold or dropped.
export const relicFlagSet = (save, id) => { const e = ENTRY.get(id); return !!e && save?.[e.field]?.[e.flag] === true; };
export const relicOwned = (save, id, makers) => relicFlagSet(save, id) || typeof makers?.[id] !== 'function';
export const unownedRelics = (save, makers) => RELIC_IDS.filter((id) => !relicOwned(save, id, makers));
export const ownedRelicCount = (save, makers) => RELIC_IDS.length - unownedRelics(save, makers).length;
// Marks the relic found, as its own find does: the flag that opens its forge recipe and its relic drops.
export function markRelicFound(save, id) {
  const e = ENTRY.get(id); if (!e) return false;
  if (!plain(save[e.field])) save[e.field] = {};
  save[e.field][e.flag] = true; return true;
}

// ---------------------------------------------------------------- the traders and their stock
export function relicTrader(vendorId) {
  const id = String(vendorId || ''); for (const t of RELIC_TRADE.traders) if (id.startsWith(t.prefix)) return t;
  return null;
}
export const isCanopyTrader = (vendorId) => relicTrader(vendorId)?.canopy === true;
export function relicPrice(save, vendorId) {
  const t = relicTrader(vendorId); if (!t) return null;
  const P = RELIC_TRADE.price[t.pay], level = Math.max(1, Math.floor(Number(save?.level) || 1));
  return t.pay === 'barter'
    ? { cinderIron: P.cinderIron + P.cinderIronPerLevel * level, lumenDust: P.lumenDust }
    : { marks: P.marks + P.marksPerLevel * level, lumenDust: P.lumenDust };
}
export function priceText(price) {
  const out = []; if (price?.marks) out.push(`${price.marks} marks`); if (price?.cinderIron) out.push(`${price.cinderIron} cinder iron`); if (price?.lumenDust) out.push(`${price.lumenDust} lumen dust`);
  return out.join(' + ');
}
const have = (save, k) => k === 'marks' ? Math.max(0, Number(save.currency) || 0) : Math.max(0, Number(save.materials?.[k]) || 0);
export const canPay = (save, price) => Object.entries(price || {}).every(([k, n]) => have(save, k) >= n);
function pay(save, price) { save.materials ||= {}; for (const [k, n] of Object.entries(price)) { if (k === 'marks') save.currency = have(save, k) - n; else save.materials[k] = have(save, k) - n; } }
// The window's picks (Tim, 2026-12-24: "the trader only sells relics you've already found"): `count` found relics in the trader's
// hashed order, sold under their names as an upgrade at today's useful power (RELIC_POWER). A relic never found is never sold:
// finding it stays the work of exploring, the drops and the pity counter. Pure.
export function pickRelicStock(save, vendorId, rotation, makers) {
  const C = RELIC_TRADE.stock.count, h = hashSeed(`${save?.seed}:${RELIC_TRADE.stream}:${vendorId}:${rotation}`), n = C[0] + (h % (C[1] - C[0] + 1));
  const order = RELIC_IDS.filter((id) => relicFlagSet(save, id) && typeof makers?.[id] === 'function').sort((a, b) => hashSeed(`${h}:${a}`) - hashSeed(`${h}:${b}`) || (a < b ? -1 : 1));
  return order.slice(0, n);
}
// The trader's relic stock on its shop record (created or renewed for the window; kept as it is within one): { v, rotation, ids,
// sold: [ids bought this window] }.
export function relicStock(save, vendorId, shop, rotation, makers) {
  if (!relicTrader(vendorId) || !live(save) || !plain(shop)) return null;
  const prior = shop.relics;
  if (plain(prior) && prior.v === RELIC_TRADE.version && prior.rotation === rotation && Array.isArray(prior.ids)) { if (!Array.isArray(prior.sold)) prior.sold = []; return prior; }
  shop.relics = { v: RELIC_TRADE.version, rotation, ids: pickRelicStock(save, vendorId, rotation, makers), sold: [] };
  return shop.relics;
}
// The piece a trader sells: the found piece at today's useful power.
const tradedItem = (save, id, makers) => { const base = usefulRelicItem(save, makers[id](save)); return { ...base, id: `${String(base.id).replace(/-t\d+$/, '')}-traded-${(Number(save.relicTrade?.bought) || 0) + 1}` }; };
// The rows a shop shows: { id, item, price, sold, afford }.
export function relicOffers(save, vendorId, shop, makers) {
  const st = shop?.relics; if (!plain(st) || !Array.isArray(st.ids)) return [];
  const price = relicPrice(save, vendorId);
  return st.ids.filter((id) => typeof makers?.[id] === 'function' && relicFlagSet(save, id)).map((id) => ({ id, item: tradedItem(save, id, makers), price, sold: !!st.sold?.includes(id), afford: canPay(save, price) }));
}
export const relicOfferId = (id) => `relic:${id}`;
// Buying `offer` ("relic:<id>") from the trader: once a window per trader. `store(item)` puts it in the pack (game.ts
// storeInventoryItem). Returns { ok, message, item? }.
export function buyRelic(save, vendorId, offer, shop, makers, store) {
  const id = String(offer || '').replace(/^relic:/, ''), t = live(save), st = shop?.relics;
  if (!t || !relicTrader(vendorId) || !plain(st) || !st.ids?.includes(id) || !relicFlagSet(save, id) || typeof makers?.[id] !== 'function') return { ok: false, message: 'Out of stock.' };
  if (st.sold?.includes(id)) return { ok: false, message: 'Sold: the trader has no other.' };
  const price = relicPrice(save, vendorId);
  if (!canPay(save, price)) return { ok: false, message: `Not enough: it costs ${priceText(price)}.` };
  const item = tradedItem(save, id, makers);
  pay(save, price); (st.sold ||= []).push(id); t.bought += 1;
  const kept = typeof store === 'function' ? store(item) : null;
  if (typeof store !== 'function') (save.inventory ||= []).push(item);
  return { ok: true, item, kept, message: `${item.name} (power ${item.power}) is yours for ${priceText(price)}. It is in your pack.` };
}

// ---------------------------------------------------------------- useful power
// RELIC_POWER (Tim, 2026-12-24: "Infinite tier 14 is seriously not that great... my weapons that I've upgraded normally are power
// level 54... there's no way I'm going to be able to upgrade a tier 14 relic weapon to power 54"). A relic taken from a tiered find,
// dropped by a kill or bought from a trader comes at a power that is useful now: the higher of the Wayfarer's level (`floor`
// 'level': every find's own base) and the best piece she holds in that slot (`best`: worn, in the pack, a preset's gear, the
// sling), plus the relic's own margin over her level (its module's `above`: Sky Crash +3, Moon Phase +2 and so on). Its base power
// is set there at upgrade rank 0; its tier, affixes and upgrade path are its own. Pieces she already holds are never changed.
export const RELIC_POWER = f({ version: 1, floor: 'level', best: f(['equipment', 'inventory', 'presetGear', 'sling']), margin: 'above-level' });
export function bestSlotPower(save, slot) {
  let best = 0; const stack = RELIC_POWER.best.map((k) => save?.[k]);
  for (let n = 0; stack.length && n < 8192; n++) {
    const o = stack.pop(); if (!o || typeof o !== 'object') continue;
    if (!Array.isArray(o) && o.slot === slot && Number.isFinite(Number(o.power)) && typeof o.name === 'string') best = Math.max(best, Math.floor(Number(o.power)));
    for (const v of Array.isArray(o) ? o : Object.values(o)) if (v && typeof v === 'object') stack.push(v);
  }
  return best;
}
export function usefulRelicItem(save, item) {
  if (!item || typeof item !== 'object') return item;
  const level = Math.max(1, Math.floor(Number(save?.level) || 1)), base = Math.max(1, Math.floor(Number(item.basePower ?? item.power) || 1));
  const margin = Math.max(0, base - level), target = Math.max(level, bestSlotPower(save, item.slot)) + margin;
  if (target <= base) return item;
  const rank = Math.max(0, Math.floor(Number(item.upgradeRank) || 0)), extra = Math.max(0, Math.floor(Number(item.power) || base) - base);
  return { ...item, basePower: target, power: target + (rank ? extra : 0) };
}

// ---------------------------------------------------------------- the relic hunter's fields
// The Relic Hunter's record fields (relic-hunter.ts RELIC_RECORDS and its registered sources) that are relic kinds: whether the
// journey has found that kind (true / false), or null for a field that is no relic weapon or tool (a cache, a skin, a reliquary,
// the Nimbus). The Infector Mite and the Strider Rig are relic finds with no item: their own `unlocked`.
const BY_HUNT = new Map(RELIC_TRADE.relics.map((r) => [r.hunt, r]));
export const HUNT_KINDS = f(['infectorMite', 'striderRig']);
export function huntFieldFound(save, field) {
  const e = BY_HUNT.get(field); if (e) return relicFlagSet(save, e.id);
  if (HUNT_KINDS.includes(field)) return save?.[field]?.unlocked === true;
  return null;
}
export const huntFieldRelic = (field) => BY_HUNT.get(field) || null;

// ---------------------------------------------------------------- the Bowerkin trader's canopy goods
export function canopyGoods(save, vendorId, rotation) {
  const h = hashSeed(`${save?.seed}:${RELIC_TRADE.stream}:canopy:${vendorId}:${rotation}`), limited = {};
  RELIC_TRADE.canopy.goods.forEach((g, i) => { const [lo, hi] = g.stock; limited[g.id] = lo + (hashSeed(`${h}:${i}`) % (hi - lo + 1)); });
  return limited;
}
export function buyCanopyGood(save, shop, id, quantity = 1) {
  const g = RELIC_TRADE.canopy.goods.find((q) => q.id === id); if (!g || !plain(shop?.limited)) return { ok: false, message: 'Out of stock.' };
  const left = Math.max(0, Math.floor(Number(shop.limited[id]) || 0)), iron = have(save, 'cinderIron'), cap = g.kind === 'consumable' ? Math.max(0, 99 - (Number(save.consumables?.[id]) || 0)) : Infinity;
  const qty = Math.max(0, Math.min(Math.floor(Number(quantity) || 0), left, Math.floor(iron / g.cinderIron), Math.floor(cap / g.give)));
  if (!qty) return { ok: false, message: left <= 0 ? 'Out of stock.' : cap < g.give ? 'Supply stack is full.' : `Not enough cinder iron: ${g.cinderIron} each.` };
  save.materials ||= {}; save.materials.cinderIron = iron - qty * g.cinderIron; shop.limited[id] = left - qty;
  if (g.kind === 'consumable') { save.consumables ||= {}; save.consumables[id] = (Number(save.consumables[id]) || 0) + qty * g.give; }
  else save.materials[id] = (Number(save.materials[id]) || 0) + qty * g.give;
  return { ok: true, quantity: qty, message: `Bartered ${qty * g.cinderIron} cinder iron for ${qty > 1 ? `${qty} × ` : ''}${g.name}.` };
}

// ---------------------------------------------------------------- new relics from kills
export const relicFindChance = (cls) => RELIC_FINDS.chance[cls] || 0;
// One rewarded kill of class `cls` (relic-drops.ts relicDropClass), `key` unique to the kill. Updates the pity counter; returns
// null or { id } (the relic to drop, not yet marked: the caller shapes and stores it, then calls markRelicFound).
export function rollRelicFind(save, kill, makers) {
  const t = live(save), cls = kill?.cls, chance = relicFindChance(cls); if (!t || !(chance > 0)) return null;
  const pool = unownedRelics(save, makers); if (!pool.length) return null;
  const owned = RELIC_IDS.length - pool.length; if (owned > t.owned) { t.owned = owned; t.since = 0; } // a new relic since the last kill (bought, found): the stretch starts again
  const r = rng(`${save.seed}:${RELIC_FINDS.stream}:${kill.key}`), roll = r(), pick = pool[Math.floor(r() * pool.length)];
  if (!(roll < chance) && t.since + 1 < RELIC_FINDS.pity) { t.since += 1; return null; }
  t.since = 0; t.found += 1; t.owned = owned + 1;
  return { id: pick, pity: !(roll < chance) };
}
