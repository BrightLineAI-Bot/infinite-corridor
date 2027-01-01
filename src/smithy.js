// The town smith (release 395; Tim, 2026-10-24, taking the recommendation: "the smithy can do all those things that you just
// described"). A smith works in every Listener town (beside the Mouth, game.ts raiseMouthTown). Each service opens as more
// Listeners fall (`unlock`, by save.farArray.listeners), and all of them take cinder iron:
// - Salvage: break an item in the pack down into cinder iron by its tier, with a chance (`sphereChance`) of a sphere of its
//   kind. Its glyphs go back to the pouch first.
// - Reforge: roll one affix of an equipped item again: a fresh kind from its slot's pool and a fresh value for its tier,
//   with the same numbers as loot (items.ts rollAffixValue). Rolls are seeded by the item and how often it was reforged.
// - Socket: one extra glyph socket on a weapon, tool or armor (item.extraSockets, once per item).
// - Masterwork: one rank past the tier's upgrade cap (item.masterwork, once per item; items.ts itemCap).
// The item fields are additive and kept by normalizeItemUpgrade. Pure rules: no DOM.
import { hashSeed, rng } from "./random.js?v=r1571-0d14eaace995";
import { AFFIX_POOLS, rollAffixValue, itemTier, ITEM_TIERS, normalizeItemUpgrade, isMoonbeam } from "./items.js?v=r1571-0d14eaace995";
import { RELIC_TRADE } from "./relic-trade.js?v=r1571-0d14eaace995"; // first finds: the named relics (relic weapons, tools and armour)
import { relicArmorOf } from "./relic-armor.js?v=r1571-0d14eaace995";
import { normalizeSockets, socketCount, socketsShown, FIFTH_SOCKET, GLYPHS } from "./glyphs.js?v=r1571-0d14eaace995";

export const SMITHY = {
  unlock: { salvage: 1, reforge: 1, socket: 2, masterwork: 3 },
  salvage: { iron: { common: 1, rare: 2, epic: 3, relic: 4 }, sphereChance: .15 }, // 2026-11-11 (Tim: tools fire rounds made from cinder iron, so "salvaging weapons should yield cinder iron again"): back to 1/2/3/4 (release 607 made it 1/1/2/2)
  reforge: { iron: 3, marks: 40 },
  socket: { iron: 4, lumenDust: 6 },
  masterwork: { iron: 12, marks: 120 },
};
// Salvage yield (Tim, 2026-11-18: lumen dust could not be earned from salvage). The Wayfarer chooses, at Sela's forge or the
// town smith, what salvage pays: cinder iron (the default, as before) or lumen dust. The choice applies to every salvage, by
// hand, by the smith and a full pack's automatic one. In lumen dust a piece pays `lumenPerIron` of the cinder iron it would
// have paid (SMITHY.salvage.iron by tier: a relic .8, a common .2), the fraction carried in save.salvageYield.carry until a
// whole dust gathers, so nothing is lost to rounding. At .2 (the smelting rate: SMELT.cost 5 iron to a sphere) a relic
// salvage is worth under one dust, against 1-3 from a tall-tower cache, a dig or a canyon find and 2 for severing a relay:
// steady but not dominant, and it costs all of that salvage's iron (the tool rounds' supply). Glyph dust, glyphs and the
// smith's sphere chance are paid either way. save.salvageYield = { mode, carry } is additive at schema 14 (ensureSalvageYield,
// called by freshSave and migrateSave); unknown fields on it are kept.
export const SALVAGE_YIELD = Object.freeze({ modes: Object.freeze(["cinderIron", "lumenDust"]), fallback: "cinderIron", lumenPerIron: .2, labels: Object.freeze({ cinderIron: "Cinder iron", lumenDust: "Lumen dust" }) });
const HUNDREDTHS = 100;
export function ensureSalvageYield(save) {
  const raw = save.salvageYield && typeof save.salvageYield === "object" && !Array.isArray(save.salvageYield) ? save.salvageYield : {};
  const mode = SALVAGE_YIELD.modes.includes(raw.mode) ? raw.mode : SALVAGE_YIELD.fallback, c = Number(raw.carry);
  if (raw === save.salvageYield && raw.mode === mode && (raw.carry === 0 || (Number.isFinite(c) && c > 0 && c < 1 && Math.round(c * HUNDREDTHS) / HUNDREDTHS === c))) return raw; // already sound: no new object
  save.salvageYield = { ...raw, mode, carry: Number.isFinite(c) && c > 0 && c < 1 ? Math.round(c * HUNDREDTHS) / HUNDREDTHS : 0 };
  return save.salvageYield;
}
export const salvageYieldMode = (save) => ensureSalvageYield(save).mode;
// Spare gear (game.ts SPARE_GEAR, 2026-11-22): `save.spareGearSwept` (the version of the one-time sweep of the pack's spares
// that has run) and `save.keepDuplicateGear` (Options: true keeps spares; absent, the default, salvages them). Both additive at
// schema 14: a new journey has nothing to sweep, so it starts swept; a loaded one keeps a sound version and is swept once if it
// has none. Only `true` keeps duplicates.
export const SPARE_GEAR_STATE = Object.freeze({ flag: "spareGearSwept", keep: "keepDuplicateGear", version: 1 });
// `from` is the stored journey migrateSave read (its result starts from a fresh save's fields, which must not stand in for it).
export function ensureSpareGear(save, fresh = false, from = save) {
  const S = SPARE_GEAR_STATE, v = Math.floor(Number(from?.[S.flag]));
  if (fresh) save[S.flag] = S.version; else if (Number.isFinite(v) && v >= 1) save[S.flag] = v; else delete save[S.flag];
  if (from?.[S.keep] === true) save[S.keep] = true; else delete save[S.keep];
  return save;
}
// Auto-salvage (Tim, 2026-12-26: "an auto salvage... that will just salvage all the gear, except the ones you quick-click...
// I have all the gear that I'm wearing. I just want better versions of that... auto salvage everything that isn't a relic
// weapon... like a table"). The rules live in game.ts (autoSalvageWhy, storeInventoryItem, autoSalvageNow); this is their data
// and their save record. A piece carrying `mark` (item.keep === true, toggled by one tap in the Pack) is never salvaged, by
// hand, in bulk or automatically. save.autoSalvage = { v, on, relics, upgrades, rows } is additive at schema 14
// (ensureAutoSalvage, from freshSave and migrateSave): `on` only when true (off by default, so a pack behaves exactly as
// before), `relics` and `upgrades` unless false (on by default), `rows` a row id's "keep" or "salvage" (absent: `rowDefault`);
// unknown fields, unknown row ids and a later version's record are kept as they are.
// `groups`: the per-category table, weapons and tools by kind (a piece is in the row naming it, else its slot's `other` row),
// armour and charms one row each. `special`: item fields that mark a smith's work or a one-off (never auto-salvaged).
export const AUTO_SALVAGE = Object.freeze({
  version: 1, field: "autoSalvage", mark: "keep", rowDefault: "salvage", armMs: 4000 /* Salvage now: a second tap within this confirms */,
  groups: Object.freeze([
    Object.freeze({ slot: "primary", label: "Weapons", rows: Object.freeze([
      Object.freeze({ id: "salvage-blade", label: "Salvage Blade", names: Object.freeze(["Salvage Blade"]) }),
      Object.freeze({ id: "cinder-pike", label: "Cinder Pike", names: Object.freeze(["Cinder Pike"]) }),
      Object.freeze({ id: "verge-cleaver", label: "Verge Cleaver", names: Object.freeze(["Verge Cleaver"]) }),
      Object.freeze({ id: "iron-fists", label: "Iron Fists", names: Object.freeze(["Iron Fists"]) }),
      Object.freeze({ id: "fourfold-daggers", label: "Fourfold Daggers", names: Object.freeze(["Fourfold Daggers"]) }),
      Object.freeze({ id: "quandrix-staff", label: "Quandrix Staff", names: Object.freeze(["Quandrix Staff"]) }),
      Object.freeze({ id: "weapon-other", label: "Other weapons", names: Object.freeze([]), other: true }),
    ]) }),
    Object.freeze({ slot: "secondary", label: "Tools", rows: Object.freeze([
      Object.freeze({ id: "lumen-spindle", label: "Lumen Spindle", names: Object.freeze(["Lumen Spindle"]) }),
      Object.freeze({ id: "needle-caster", label: "Needle Caster / Blunderbuss", names: Object.freeze(["Needle Caster", "Blunderbuss"]) }),
      Object.freeze({ id: "rift-bombard", label: "Rift Bombard", names: Object.freeze(["Rift Bombard"]) }),
      Object.freeze({ id: "spark-coil", label: "Spark Coil / Carbine", names: Object.freeze(["Spark Coil", "Carbine"]) }),
      Object.freeze({ id: "hammerfall", label: "Hammerfall", names: Object.freeze(["Hammerfall"]) }),
      Object.freeze({ id: "great-sweep", label: "Great Sweep", names: Object.freeze(["Great Sweep"]) }),
      Object.freeze({ id: "tool-other", label: "Other tools", names: Object.freeze([]), other: true }),
    ]) }),
    Object.freeze({ slot: "armor", label: "Armour", rows: Object.freeze([Object.freeze({ id: "armor", label: "All armour", names: Object.freeze([]), other: true })]) }),
    Object.freeze({ slot: "charm", label: "Charms", rows: Object.freeze([Object.freeze({ id: "charm", label: "All charms", names: Object.freeze([]), other: true })]) }),
  ]),
  special: Object.freeze(["refined", "awakened", "masterwork", "extraSockets", "reforged"]),
  specialProperties: Object.freeze(["orrery"]),
  // (2026-12-27, Tim: "keep upgraded versions of what I wear... everything else should be salvaged") A relic drop that already
  // arrives past its normal cap carries `refined` (relic-drops.ts shapeRelicDrop) with no Divine Viscera in it. `dropRank` (an
  // additive item field) records the rank it arrived at; while its rank is no higher, its `refined` is not a smith's work and
  // does not make it "special". A drop from before this has no record and stays kept (it may have been refined by hand since).
  dropRank: "dropRank",
  // (2026-12-27, Tim: "if I get relic armour or something, it can salvage it, but it should let me know") A relic piece that
  // auto-salvage takes on arrival gets its own banner. `forge`: the relics (relic-trade.ts RELIC_TRADE.relics ids) that have a
  // forge recipe, each open by its find's own flag; every other relic, and all relic armour, has none.
  relicNotice: Object.freeze({
    title: "RELIC SALVAGED", kind: "discovery relic",
    forge: Object.freeze(["moonbeam", "greatbow", "driversWhip", "plagueMines", "nunchaku", "bendersGourd", "architectsCompass", "trephiningBlade", "injector", "rampartStaff", "skullClamp"]),
    open: "auto-salvaged · its forge recipe is open: forge a new one at the Forge",
    shut: "auto-salvaged · find it in the world to open its forge recipe",
    none: "auto-salvaged · it has no forge recipe: turn on “Keep relic weapons and relic armour” in Auto-salvage to keep the next one",
    // (2026-12-31, relic-drops.ts RELIC_NOTICE) the same, on the HUD's quiet line in place of the banner
    quiet: Object.freeze({ open: "relic · forge recipe open", shut: "relic · find it in the world to forge it", none: "relic · no forge recipe: Auto-salvage → Keep relic weapons and relic armour keeps the next" }),
  }),
  verdicts: Object.freeze(["keep", "salvage"]),
});
export const AUTO_SALVAGE_ROWS = Object.freeze(AUTO_SALVAGE.groups.flatMap((g) => g.rows.map((r) => Object.freeze({ ...r, slot: g.slot }))));
const AUTO_ROW_IDS = new Set(AUTO_SALVAGE_ROWS.map((r) => r.id));
const isPlain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
// Normalises save.autoSalvage in place; returns it. A sound record is returned as it is (no new object).
export function ensureAutoSalvage(save) {
  const A = AUTO_SALVAGE, raw = save?.[A.field];
  if (!save || typeof save !== "object") return null;
  if (isPlain(raw) && Number(raw.v) > A.version) return raw; // a later version's record: kept as it is
  const o = isPlain(raw) ? raw : {}, rows = isPlain(o.rows) ? o.rows : {};
  const okRows = Object.keys(rows).every((k) => !AUTO_ROW_IDS.has(k) || A.verdicts.includes(rows[k]));
  if (raw === o && o.v === A.version && typeof o.on === "boolean" && typeof o.relics === "boolean" && typeof o.upgrades === "boolean" && o.rows === rows && okRows) return raw;
  const fixed = {}; for (const k of Object.keys(rows)) if (!AUTO_ROW_IDS.has(k) || A.verdicts.includes(rows[k])) fixed[k] = rows[k];
  save[A.field] = { ...o, v: A.version, on: o.on === true, relics: o.relics !== false, upgrades: o.upgrades !== false, rows: fixed };
  return save[A.field];
}
export const autoSalvageRowVerdict = (save, id) => { const v = ensureAutoSalvage(save)?.rows?.[id]; return AUTO_SALVAGE.verdicts.includes(v) ? v : AUTO_SALVAGE.rowDefault; };
// The settings' one writer: `key` "on" | "relics" | "upgrades" (a boolean) or a row id ("keep" | "salvage").
export function setAutoSalvage(save, key, value) {
  const S = ensureAutoSalvage(save);
  if (!S || Number(S.v) > AUTO_SALVAGE.version) return false;
  if (key === "on" || key === "relics" || key === "upgrades") { S[key] = value === true; return true; }
  if (AUTO_ROW_IDS.has(key) && AUTO_SALVAGE.verdicts.includes(value)) { S.rows[key] = value; return true; }
  return false;
}
// First finds (Tim, 2026-12-29: "it shouldn't auto salvage new... unique pieces of gear... the first piece... it should just put
// a marker next to its name... an orange indicator... a new relic piece... the relic weapons that you have to find, not just a
// relic tier weapon"). A unique is a named relic (relic-trade.ts RELIC_TRADE.relics: relic weapons, tools and relic armour; the
// Moon Phase under any name), never a relic-tier roll of ordinary gear. The first copy of each unique the journey holds is a
// first find: game.ts storeInventoryItem marks it Keep (AUTO_SALVAGE.mark, so no automatic or bulk salvage takes it) and it is
// shown new, with an orange mark beside its name in the Pack, until the Pack's Gear tab has shown it or it is equipped.
// save.uniqueFinds = { v, found, fresh } is additive at schema 14 (ensureUniqueFinds, from freshSave and migrateSave): `found`
// the unique ids ever held, `fresh` the keys (uniqueKey) of pack pieces still shown new, at most `freshCap`. A journey from
// before it starts with every unique it holds anywhere, or has found in the world, already found and nothing fresh, so old
// pieces do not light up. A later version's record is kept as it is and nothing is noted.
export const UNIQUE_FINDS = Object.freeze({ version: 1, field: "uniqueFinds", freshCap: 24 });
const UNIQUE_BY_NAME = new Map(RELIC_TRADE.relics.map((r) => [r.name, r.id]));
// The unique a piece is (a RELIC_TRADE.relics id), or null for any other piece.
export function uniqueIdOf(q) {
  if (!q || typeof q !== "object" || typeof q.slot !== "string") return null;
  if (isMoonbeam(q)) return "moonbeam";
  return relicArmorOf(q) || UNIQUE_BY_NAME.get(q.name) || null;
}
export const uniqueKey = (q) => String(q?.id ?? q?.name ?? "");
const heldGear = (save) => {
  const out = [], put = (q) => { if (q && typeof q === "object") out.push(q); };
  for (const q of Array.isArray(save?.inventory) ? save.inventory : []) put(q);
  for (const q of Object.values(isPlain(save?.equipment) ? save.equipment : {})) put(q);
  for (const q of Array.isArray(save?.sling) ? save.sling : []) put(q);
  for (const set of Array.isArray(save?.presetGear) ? save.presetGear : []) for (const q of Object.values(isPlain(set) ? set : {})) put(q);
  return out;
};
const cleanIds = (v, cap = Infinity) => { const out = [...new Set((Array.isArray(v) ? v : []).filter((k) => typeof k === "string" && k))]; return out.length > cap ? out.slice(out.length - cap) : out; };
// `raw`: the stored journey as read (migrateSave passes it: the save it builds starts from a fresh one).
export function ensureUniqueFinds(save, raw = save) {
  if (!save || typeof save !== "object") return null;
  const U = UNIQUE_FINDS, had = isPlain(raw?.[U.field]) ? raw[U.field] : null;
  if (had && Number(had.v) > U.version) { save[U.field] = had; return had; }
  if (!had) { // never recorded: everything held, and every unique found in the world, is already found
    const found = new Set();
    for (const q of heldGear(save)) { const id = uniqueIdOf(q); if (id) found.add(id); }
    for (const r of RELIC_TRADE.relics) if (save?.[r.field]?.[r.flag] === true) found.add(r.id);
    save[U.field] = { v: U.version, found: [...found], fresh: [] };
    return save[U.field];
  }
  save[U.field] = { ...had, v: U.version, found: cleanIds(had.found), fresh: cleanIds(had.fresh, U.freshCap) };
  return save[U.field];
}
const uniqueRecord = (save) => { const r = save?.[UNIQUE_FINDS.field]; return isPlain(r) && r.v === UNIQUE_FINDS.version && Array.isArray(r.found) && Array.isArray(r.fresh) ? r : null; };
// True when `q` would be the journey's first copy of its unique (pure). `drop`: a piece arriving as a drop, a purchase or a
// gift; a unique whose find in the world is open (its RELIC_TRADE flag) was first held at that find (its shrine's, post's or
// cairn's copy, noted from the pack by noteUniqueFinds), so a later copy of it is never the first.
const UNIQUE_ENTRY = new Map(RELIC_TRADE.relics.map((r) => [r.id, r]));
export function isFirstFind(save, q, drop = false) {
  const r = uniqueRecord(save), id = uniqueIdOf(q); if (!r || !id || r.found.includes(id)) return false;
  const e = UNIQUE_ENTRY.get(id); return !(drop && e && save?.[e.field]?.[e.flag] === true);
}
// Notes one piece as found: a first find is recorded, shown fresh and marked Keep. Returns true for a first find.
export function noteFirstFind(save, q, drop = false) {
  if (!isFirstFind(save, q, drop)) { const r = uniqueRecord(save), id = uniqueIdOf(q); if (r && id && !r.found.includes(id)) r.found.push(id); return false; }
  const r = uniqueRecord(save); r.found.push(uniqueIdOf(q));
  r.fresh = cleanIds([...r.fresh, uniqueKey(q)], UNIQUE_FINDS.freshCap); q[AUTO_SALVAGE.mark] = true;
  return true;
}
// Notes every pack piece (a find put straight into the pack, such as a shrine's), and drops fresh keys no pack piece carries
// (equipped, slung or salvaged). Returns the keys still fresh. Runs when the Pack opens and on each pickup; nothing per frame.
export function noteUniqueFinds(save) {
  const r = uniqueRecord(save); if (!r) return [];
  const inv = Array.isArray(save.inventory) ? save.inventory : [];
  for (const q of inv) noteFirstFind(save, q);
  for (const q of heldGear(save)) { const id = uniqueIdOf(q); if (id && !r.found.includes(id)) r.found.push(id); } // worn or slung: found, not shown
  const keys = new Set(inv.map(uniqueKey)); r.fresh = r.fresh.filter((k) => keys.has(k));
  return [...r.fresh];
}
// Clears the fresh mark of the given pieces (seen in the Pack, or equipped). Returns true when the record changed.
export function clearUniqueFresh(save, items) {
  const r = uniqueRecord(save); if (!r || !r.fresh.length) return false;
  const drop = new Set((Array.isArray(items) ? items : [items]).map((q) => (typeof q === "string" ? q : uniqueKey(q))));
  const next = r.fresh.filter((k) => !drop.has(k)); if (next.length === r.fresh.length) return false;
  r.fresh = next; return true;
}
export function setSalvageYield(save, mode) {
  if (!SALVAGE_YIELD.modes.includes(mode)) return { ok: false, message: "Salvage cannot yield that." };
  ensureSalvageYield(save).mode = mode;
  return { ok: true, message: mode === "lumenDust" ? `Salvage now yields lumen dust: ${Math.round(SALVAGE_YIELD.lumenPerIron * 5 * 100) / 100} for every 5 cinder iron it would have paid, gathered as it adds up. Tool rounds still need cinder iron.` : "Salvage now yields cinder iron." };
}
// The lumen dust `iron` worth of salvage would pay now, and the carry it would leave (pure: nothing is changed).
function lumenFor(save, iron) {
  const units = Math.round(ensureSalvageYield(save).carry * HUNDREDTHS) + Math.round(Math.max(0, Number(iron) || 0) * SALVAGE_YIELD.lumenPerIron * HUNDREDTHS);
  return { whole: Math.floor(units / HUNDREDTHS), carry: (units % HUNDREDTHS) / HUNDREDTHS };
}
// Pays one salvage worth `iron` cinder iron in the chosen yield. Returns { iron, lumenDust } actually paid.
export function paySalvage(save, iron) {
  save.materials ||= {};
  const n = Math.max(0, Number(iron) || 0);
  if (salvageYieldMode(save) !== "lumenDust") { save.materials.cinderIron = (Number(save.materials.cinderIron) || 0) + n; return { iron: n, lumenDust: 0 }; }
  const { whole, carry } = lumenFor(save, n);
  save.salvageYield.carry = carry; save.materials.lumenDust = (Number(save.materials.lumenDust) || 0) + whole;
  return { iron: 0, lumenDust: whole };
}
// What salvaging pieces worth `iron` cinder iron (in total) would pay, as words for a button: "4 iron" or "0.8 lumen dust".
export function salvageYieldText(save, iron) {
  const n = Math.max(0, Number(iron) || 0);
  if (salvageYieldMode(save) !== "lumenDust") return `${n} iron`;
  return `${Math.round(n * SALVAGE_YIELD.lumenPerIron * HUNDREDTHS) / HUNDREDTHS} lumen dust`;
}
// A paid salvage as words: "4 cinder iron", "1 lumen dust" or "no whole lumen dust yet (0.4 gathered)".
export function salvagePaidText(save, paid) {
  if (paid?.lumenDust > 0) return `${paid.lumenDust} lumen dust`;
  if (salvageYieldMode(save) === "lumenDust") return `no whole lumen dust yet (${ensureSalvageYield(save).carry} gathered)`;
  return `${paid?.iron || 0} cinder iron`;
}
const listeners = (save) => Math.max(0, Math.floor(Number(save?.farArray?.listeners) || 0));
export const smithOpen = (save, service) => listeners(save) >= SMITHY.unlock[service];
const lockedWhy = (service) => `The smith takes on ${service} work once ${SMITHY.unlock[service]} Listener${SMITHY.unlock[service] === 1 ? " has" : "s have"} fallen.`;
const has = (save, cost) => Object.entries(cost).every(([k, n]) => (k === "marks" ? Number(save.currency) || 0 : Number(save.materials?.[k]) || 0) >= n);
const pay = (save, cost) => { for (const [k, n] of Object.entries(cost)) { if (k === "marks") save.currency -= n; else save.materials[k] -= n; } };
const costText = (cost) => Object.entries(cost).map(([k, n]) => `${n} ${k === "marks" ? "marks" : k === "iron" ? "cinder iron" : k === "lumenDust" ? "lumen dust" : k}`).join(" and ");
const asMaterials = (cost) => Object.fromEntries(Object.entries(cost).map(([k, n]) => [k === "iron" ? "cinderIron" : k, n]));
const returnGlyphs = (save, item) => { for (const q of item?.glyphs || []) if (q && GLYPHS[q]) save.glyphs[q] = (save.glyphs[q] || 0) + 1; };

export function salvageItem(save, index) {
  if (!smithOpen(save, "salvage")) return { ok: false, message: lockedWhy("salvage") };
  const item = save.inventory?.[index]; if (!item) return { ok: false, message: "Nothing there to salvage." };
  if (item[AUTO_SALVAGE.mark] === true) return { ok: false, message: `${item.name} is marked Keep. Unmark it in the Pack to salvage it.` }; // auto-salvage: a kept piece is never salvaged
  const tier = itemTier(item), iron = SMITHY.salvage.iron[tier] || 1, sphere = (hashSeed(`${save.seed}:salvage:${item.id}`) % 1000) / 1000 < SMITHY.salvage.sphereChance ? (item.slot === "armor" || item.slot === "charm" ? "armorSphere" : "weaponSphere") : null;
  returnGlyphs(save, item); save.inventory.splice(index, 1); const paid = paySalvage(save, iron); // 2026-11-18: in the chosen yield (SALVAGE_YIELD)
  if (sphere) save.materials[sphere] = (Number(save.materials[sphere]) || 0) + 1;
  return { ok: true, iron: paid.iron, lumenDust: paid.lumenDust, sphere, message: `The smith breaks down ${item.name}: ${salvagePaidText(save, paid)}${sphere ? ` and ${sphere === "armorSphere" ? "an armor" : "a weapon"} sphere` : ""}.` };
}
export function reforgeAffix(save, slot, index) {
  if (!smithOpen(save, "reforge")) return { ok: false, message: lockedWhy("reforge") };
  const item = save.equipment?.[slot], list = Array.isArray(item?.affixes) ? item.affixes : [];
  if (!item || !list[index]) return { ok: false, message: "That has no such affix to reforge." };
  const cost = asMaterials(SMITHY.reforge); if (!has(save, cost)) return { ok: false, message: `Reforging takes ${costText(SMITHY.reforge)}.` };
  const before = list[index], after = reforgeRoll(save, item, index); // the roll the smith showed (reforgePreview)
  pay(save, cost); item.reforged = (Number(item.reforged) || 0) + 1;
  list[index] = after;
  return { ok: true, before, after, message: `The smith reforges ${item.name}: ${before.id} ${before.value} becomes ${after.id} ${after.value}.` };
}
// The affix the next reforge of `index` gives: seeded by the save, the piece's id and its next reforge count (item.reforged + 1),
// with the kind drawn from the slot's pool less the kinds the piece's other affixes hold. Pure: reading it changes nothing.
// 2026-11-18 (Tim: "show the exact result before I tap"): the smith shows this roll on the button. Seeing it costs nothing and
// cannot move it: only a paid reforge of the piece advances the count (to the next seeded roll), so reopening the menu, an
// upgrade, a masterwork, a socket, a reload or anything else shows the same roll again.
export function reforgeRoll(save, item, index) {
  const list = Array.isArray(item?.affixes) ? item.affixes : [];
  if (!item || !list[index]) return null;
  const r = rng(`${save.seed}:reforge:${item.id}:${(Number(item.reforged) || 0) + 1}`), pool = AFFIX_POOLS[item.slot] || ["attack"], others = list.filter((_, i) => i !== index).map((a) => a.id);
  const choices = pool.filter((id) => !others.includes(id)), id = choices.length ? choices[Math.floor(r() * choices.length) % choices.length] : list[index].id;
  return { id, value: rollAffixValue(r, id, Math.max(1, ITEM_TIERS.indexOf(itemTier(item)))) };
}
// The next reforge of the slot's affix `index`: { before, after, direction } (direction "up" | "down" | "same" | "other", a
// different kind of affix), or null. Pure.
export function reforgePreview(save, slot, index) {
  const item = save?.equipment?.[slot], before = Array.isArray(item?.affixes) ? item.affixes[index] : null, after = before ? reforgeRoll(save, item, index) : null;
  if (!after) return null;
  const a = Number(after.value) || 0, b = Number(before.value) || 0;
  return { before, after, direction: after.id !== before.id ? "other" : a > b ? "up" : a < b ? "down" : "same" };
}
export function addSocket(save, slot) {
  if (!smithOpen(save, "socket")) return { ok: false, message: lockedWhy("socket") };
  const item = save.equipment?.[slot]; if (!item || !socketCount(item)) return { ok: false, message: "Only a weapon, a tool or armor takes glyph sockets." };
  if (item.extraSockets === 1) return { ok: false, message: `${item.name} already has the smith's extra socket.` };
  const cost = asMaterials(SMITHY.socket); if (!has(save, cost)) return { ok: false, message: `A new socket takes ${costText(SMITHY.socket)}.` };
  pay(save, cost); item.extraSockets = 1; normalizeSockets(item);
  const shown = socketsShown(save, item); return { ok: true, message: `The smith cuts a new socket into ${item.name}: ${shown} now.${socketCount(item) > shown ? ` A fifth waits: ${FIFTH_SOCKET.hint}` : ""}` }; // 2026-11-30: a locked fifth is not counted
}
export function masterwork(save, slot) {
  if (!smithOpen(save, "masterwork")) return { ok: false, message: lockedWhy("masterwork") };
  const item = save.equipment?.[slot]; if (!item) return { ok: false, message: "Nothing equipped there." };
  if (item.masterwork === true) return { ok: false, message: `${item.name} is already a masterwork.` };
  const cost = asMaterials(SMITHY.masterwork); if (!has(save, cost)) return { ok: false, message: `A masterwork takes ${costText(SMITHY.masterwork)}.` };
  pay(save, cost); item.masterwork = true; save.equipment[slot] = normalizeItemUpgrade(item);
  return { ok: true, message: `${item.name} is a masterwork now: it can be strengthened one rank further.` };
}
