// Relic trade (Tim, 2026-12-24: "traders that you meet up on the top of the trees or in dungeons will sell those relic weapons, like
// Moon Phase, the Atlas Stone... we should probably increase the chance of getting those weapons from elite monsters and bosses...
// I really haven't gotten anything new, and I've been playing for a while"). Pure data and rules over the save; game.ts wires the
// shops (vendorShop, buyFromVendor), relic-drops-run.ts and sky-hammer.ts the power rule; main.ts draws the rows.
//
// THE RELICS: every relic weapon and tool the world lays once (or once a tier) with an item of its own (RELIC_TRADE.relics: the
// fourteen relic drops of relic-drops.ts RELIC_DROP_FIELDS and the four pieces of the paired finds: the Trephining Blade, the
// Injector, the Rampart Staff and the Skull Clamp). A relic is OWNED once its find record's flag is set (`unlocked`, or the
// pair's own `injectorUnlocked` / `clampUnlocked`: the same flag its shrine, post or cairn sets, which opens its forge recipe and
// its relic drops). A piece only held (the Moon Phase gift) is not found.
//
// THE STOCK (RELIC_TRADE.stock; Tim, 2026-12-24: "the trader only sells relics you've already found"): a relic broker (a dungeon's
// merchant, arenas.ts and deep-dungeons.ts, and the Bowerkin trader on a great tree's canopy deck, canopy-life.ts) offers `count`
// relics the journey has found, under their names, at their find's power, now and then a strong one at a premium (RELIC_POWER). The
// window is the shops' own rotation (game.ts vendorRotation: every four newly charted sections), the order a hash of the seed, the
// trader and the window; the picks are stored on the trader's shop record (save.shops[id].relics = { v, rotation, ids, sold }), so
// a reload shows the same stock. Each is sold once a window (`sold`); save.relicTrade.bought counts the purchases.
//
// NO NEW RELIC FROM A KILL OR A TRADER (Tim, 2026-12-24: "you have to find the relic in the world first, before anything else can
// drop it, or you can build it"): a relic never found is never dropped (relic-drops.ts relicDropPool: found ones only), never sold
// (pickRelicStock: found ones only) and never forged (each forge recipe opens with its find). Finding it in the world is the one way:
// the Relic Hunter and its leads go for never-found finds first (relic-hunter.ts RELIC_PREFER).
//
// Save: save.relicTrade = { v: 1, bought } (additive at schema 14; ensureRelicTrade from freshSave and migrateSave; unknown fields
// kept; a later version is kept as it is and sells nothing here).
import { hashSeed, rng } from './random.js?v=r1441-7a8e23b33a63';
import { RELIC_ARMOR, RELIC_ARMOR_IDS, relicArmorLines } from './relic-armor.js?v=r1441-7a8e23b33a63'; // relic armour (2026-12-24)

const f = Object.freeze;
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const whole = (v, most = 1e9) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(most, Math.floor(n)) : 0; };

// All the numbers. The reasoning (measured on Tim's own journey, level 35, Fractured, 54 h):
// - price: an upgrade copy of a relic found costs about ten forges of a found copy (the Moon Phase forge is 12 cinder iron and 10 lumen dust), rising a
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
    // relic armour (relic-armor.ts, 2026-12-24): each piece under its own record, found first in the world as every relic is. The
    // Golden Needle is no item: never sold or dropped (a relic kind of HUNT_KINDS below).
    ...RELIC_ARMOR_IDS.map((id) => f({ id, field: id, flag: 'unlocked', name: RELIC_ARMOR[id].name, blurb: relicArmorLines(id).slice(1).join('; ').toLowerCase(), hunt: id })),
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
export const RELIC_IDS = f(RELIC_TRADE.relics.map((r) => r.id));
const ENTRY = new Map(RELIC_TRADE.relics.map((r) => [r.id, r]));
export const relicEntry = (id) => ENTRY.get(id) || null;

// ---------------------------------------------------------------- the save
export function ensureRelicTrade(save) {
  if (!save || typeof save !== 'object') return null;
  const raw = plain(save.relicTrade) ? save.relicTrade : {};
  if (Number.isInteger(raw.v) && raw.v > RELIC_TRADE.version) { save.relicTrade = raw; return raw; }
  save.relicTrade = { ...raw, v: RELIC_TRADE.version, bought: whole(raw.bought) };
  return save.relicTrade;
}
const live = (save) => { const t = save?.relicTrade; return plain(t) && t.v === RELIC_TRADE.version ? t : null; };

// ---------------------------------------------------------------- owning
// Owned = found: the flag its own find sets (a piece merely held, such as the Moon Phase gift, is not: the gift leaves its shrine to
// find and its forge closed, items.ts MOONBEAM_GIFT: it is still found at its shrine). `makers`: { [id]:
// (save) => found item } (relic-drops-run.ts RELIC_TRADE_MAKERS); a relic with no maker is never sold or dropped.
export const relicFlagSet = (save, id) => { const e = ENTRY.get(id); return !!e && save?.[e.field]?.[e.flag] === true; };
export const relicOwned = (save, id, makers) => relicFlagSet(save, id) || typeof makers?.[id] !== 'function';
export const unownedRelics = (save, makers) => RELIC_IDS.filter((id) => !relicOwned(save, id, makers));
export const ownedRelicCount = (save, makers) => RELIC_IDS.length - unownedRelics(save, makers).length;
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
// hashed order, sold under their names (RELIC_POWER: their find's power, now and then a strong one). A relic never found is never sold:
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
// The piece a trader sells (RELIC_POWER): the found piece at its find's power, or now and then (seeded by the trader, the window
// and the relic) a strong one, above her equipped piece in its slot, at the premium price.
function tradeRoll(save, vendorId, shop, id) { const r = rng(`${save?.seed}:${RELIC_TRADE.stream}:power:${vendorId}:${shop?.relics?.rotation}:${id}`); return { strong: r() < strongChance('trade'), u: r() }; }
const tradedItem = (save, vendorId, shop, id, makers) => { const base = makers[id](save), roll = tradeRoll(save, vendorId, shop, id), item = roll.strong ? strongRelicItem(save, base, roll.u) : base; return { ...item, id: `${String(base.id).replace(/-t\d+$/, '')}-traded-${(Number(save.relicTrade?.bought) || 0) + 1}` }; };
const premium = (price) => Object.fromEntries(Object.entries(price || {}).map(([k, n]) => [k, Math.ceil(Number(n) * RELIC_POWER.strong.premium)]));
export function relicOfferPrice(save, vendorId, shop, id) { const p = relicPrice(save, vendorId); return tradeRoll(save, vendorId, shop, id).strong ? premium(p) : p; }
// The rows a shop shows: { id, item, price, sold, afford }.
export function relicOffers(save, vendorId, shop, makers) {
  const st = shop?.relics; if (!plain(st) || !Array.isArray(st.ids)) return [];
  return st.ids.filter((id) => typeof makers?.[id] === 'function' && relicFlagSet(save, id)).map((id) => { const price = relicOfferPrice(save, vendorId, shop, id); return { id, item: tradedItem(save, vendorId, shop, id, makers), price, strong: tradeRoll(save, vendorId, shop, id).strong, sold: !!st.sold?.includes(id), afford: canPay(save, price) }; });
}
export const relicOfferId = (id) => `relic:${id}`;
// Buying `offer` ("relic:<id>") from the trader: once a window per trader. `store(item)` puts it in the pack (game.ts
// storeInventoryItem). Returns { ok, message, item? }.
export function buyRelic(save, vendorId, offer, shop, makers, store) {
  const id = String(offer || '').replace(/^relic:/, ''), t = live(save), st = shop?.relics;
  if (!t || !relicTrader(vendorId) || !plain(st) || !st.ids?.includes(id) || !relicFlagSet(save, id) || typeof makers?.[id] !== 'function') return { ok: false, message: 'Out of stock.' };
  if (st.sold?.includes(id)) return { ok: false, message: 'Sold: the trader has no other.' };
  const price = relicOfferPrice(save, vendorId, shop, id);
  if (!canPay(save, price)) return { ok: false, message: `Not enough: it costs ${priceText(price)}.` };
  const item = tradedItem(save, vendorId, shop, id, makers);
  pay(save, price); (st.sold ||= []).push(id); t.bought += 1;
  const kept = typeof store === 'function' ? store(item) : null;
  if (typeof store !== 'function') (save.inventory ||= []).push(item);
  return { ok: true, item, kept, message: `${item.name} (power ${item.power}) is yours for ${priceText(price)}. It is in your pack.` };
}

// ---------------------------------------------------------------- relic power
// RELIC_POWER (Tim, 2026-12-24: "they can drop at the usual power of the other weapons... normal drops should just be useful...
// around that same power level as other weapon drops. But there should be a chance for them to be higher power as well, higher
// than your current best weapon"; then: "if it's a weapon, it'll look at your weapon; if it's a tool, it'll look at your tool").
// - ordinary: a relic copy from a kill comes at the power the game gives any weapon a foe drops there (game.ts obtainDrop and items.ts
//   generateItem: her level, the Deep's loot bonus, and 0 to 2 more), with the drop's own tier, affixes and ranks (relic-drops.ts
//   shapeRelicDrop); a tier find and a trader's copy at their own find's power (her level and the relic's margin, 2 or 3).
// - strong: now and then (`chance` by source) it comes in stronger than the piece she has EQUIPPED in its slot (a weapon against
//   her weapon, a tool against her tool): that piece's BASE power (before its upgrades; Tim 2026-12-24, so strong copies never
//   compound: upgrading a strong copy does not raise the next one) plus `margin` (3 to 6, from the roll), its own ranks kept on top.
//   Elites one in ten (Tim's "rare chance": on his journey about one strong copy in every 45 sections he plays, of about 16 copies a 100), Gate and rift foes a little more,
//   bosses one in five and world beasts three in ten (the harder the fight, the likelier the prize), a tier find about one in seven.
//   A trader shows one now and then (`trade`), at `premium` times the price.
export const RELIC_POWER = f({
  version: 3, // 3: the strong roll measures the equipped piece's base power, not its upgraded power
  ordinary: f({ spread: 3 }), // generateItem's own: level + floor(r × 3)
  strong: f({ chance: f({ elite: .1, rift: .12, boss: .2, worldBeast: .3, find: .15, trade: .25 }), margin: f([3, 6]), premium: 2.5 }),
});
export const equippedPower = (save, slot) => Math.max(0, Math.floor(Number(save?.equipment?.[slot]?.power) || 0));
// The equipped piece's power before its upgrades (basePower, else power): what a strong roll is measured against (RELIC_POWER v3).
export const equippedBasePower = (save, slot) => { const e = save?.equipment?.[slot]; return Math.max(0, Math.floor(Number(e?.basePower ?? e?.power) || 0)); };
// The power an ordinary weapon drop would have here: `u` a roll in [0, 1), `deep` the Deep's loot bonus (game.ts obtainDrop).
export function ordinaryRelicPower(save, u, deep = 0) {
  const level = Math.max(1, Math.floor(Number(save?.level) || 1)) + Math.max(0, Math.floor(Number(deep) || 0));
  return Math.max(1, level + Math.floor(Math.max(0, Math.min(.999999, Number(u) || 0)) * RELIC_POWER.ordinary.spread));
}
export const strongChance = (source) => RELIC_POWER.strong.chance[source] || 0;
// The piece made stronger than her equipped piece in its slot: the equipped piece's base power + margin (`u` picks the margin), its ranks kept on top.
export function strongRelicItem(save, item, u) {
  if (!item || typeof item !== 'object') return item;
  const [lo, hi] = RELIC_POWER.strong.margin, margin = lo + Math.floor(Math.max(0, Math.min(.999999, Number(u) || 0)) * (hi - lo + 1));
  const power = Math.max(1, Math.floor(Number(item.power) || 1)), base = Math.max(1, Math.floor(Number(item.basePower ?? power) || 1)), ranks = Math.max(0, power - base);
  const targetBase = Math.max(base, equippedBasePower(save, item.slot) + margin);
  return targetBase > base ? { ...item, basePower: targetBase, power: targetBase + ranks } : item;
}
// A piece at the ordinary power of a drop (`u` the roll), its ranks kept.
export function ordinaryRelicItem(save, item, u, deep = 0) {
  const ord = ordinaryRelicPower(save, u, deep), power = Math.max(1, Math.floor(Number(item.power) || 1)), base = Math.max(1, Math.floor(Number(item.basePower ?? power) || 1));
  return { ...item, basePower: ord, power: ord + Math.max(0, power - base) };
}

// ---------------------------------------------------------------- the relic hunter's fields
// The Relic Hunter's record fields (relic-hunter.ts RELIC_RECORDS and its registered sources) that are relic kinds: whether the
// journey has found that kind (true / false), or null for a field that is no relic weapon or tool (a cache, a skin, a reliquary,
// the Nimbus). The Infector Mite and the Strider Rig are relic finds with no item: their own `unlocked`.
const BY_HUNT = new Map(RELIC_TRADE.relics.map((r) => [r.hunt, r]));
export const HUNT_KINDS = f(['infectorMite', 'striderRig', 'goldenNeedle']); // the Golden Needle (relic-armor.ts): found, it opens the Wardrobe's looks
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
