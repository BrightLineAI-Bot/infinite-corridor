import { hashSeed } from "./random.js?v=r1428-cb1bdd62ea27";
// Potion tiers (release 339; Tim, 2026-10-23: "there's a potion, a high potion, and a Max potion... high potion... twice the
// amount... the Max potion will heal... your health to full. A high potion cost 3 potions, and the Max potion cost 5 potions";
// "you can just set the Max potion as your potion"). The Restorative Draught is the plain Potion. High and Max Potions are
// crafted from draughts in Pack → Supplies; the Potion button drinks the chosen tier (save.potionChoice, additive), falling
// back to a plain draught when the chosen tier runs out. Counts live in save.consumables like every other supply.
// The potion ladder (2026-12-24; Tim: "potion, then high potion, then Max potion and then [a top tier]... Max potion will heal you
// for 50% of your health... high potion should be increased to... 120... [the top tier] will heal you to full, and it will cost
// some lumen dust as well"; "the low potions... should be low because... when you're first getting started I want it to matter").
//   heal   flat health restored (the low tiers stay flat and weak on purpose)
//   share  of the Wayfarer's max health restored, on top of `heal`. The Max Potion is a pure half (Tim, 2026-12-24: "pure 50 is
//          fine... at some point the Max potion is gonna be less effective than the high potion... a stupid quirk, I'm fine with
//          that"): under 240 max health it heals less than the High Potion's 120, on purpose. (Its `atLeast: 120` floor is gone.)
//   cost   Restorative Draughts one brews from (0: the draught itself); `dust` lumen dust it also takes
//   ring   the farthest straight-line distance from the Ember Refuge (sections, quests.ts farthest) before it can be brewed
//          (0: from the start). Found or carried ones are drunk whatever the ring.
//   tag    the letter on the Potion button beside its count (none for the plain Potion)
// Saves: counts stay in save.consumables (an old maxPotion count is that many Max Potions, now 50%); save.potionChoice is kept.
export const POTIONS = {
  restorativeDraught: { name: "Restorative Draught", short: "Potion", heal: 30, share: 0, cost: 0, dust: 0, ring: 0, tag: "" },
  highPotion: { name: "High Potion", short: "High Potion", heal: 120, share: 0, cost: 3, dust: 0, ring: 0, tag: "H" },
  maxPotion: { name: "Max Potion", short: "Max Potion", heal: 0, share: .5, cost: 5, dust: 0, ring: 0, tag: "M" },
  elixir: { name: "Elixir", short: "Elixir", heal: 0, share: 1, cost: 8, dust: 3, ring: 300, tag: "E" },
};
export const POTION_IDS = Object.keys(POTIONS);
// The Elixir as rare loot (Tim, 2026-12-24: "elixir can drop as rare loot"). Two sources, each its own seeded roll, so no older
// roll moves: a strong foe felled (its own stream keyed by the seed, the area, the foe and the drop counter at the kill, read
// once; the drop counter is left alone) and a barred alcove or the find at the top of a climb (world.ts WORLD_CACHES `lever`,
// `climbTop`) laid on ground first seen from this version on (the Atlas section's or the crossing's `elixirCacheVersion` pin;
// ground seen before keeps the item it rolled).
// Chances: `kill[class]` (relic-drops.ts relicDropClass: ordinary foes never) and `cache[spot]`, each at full strength from
// `ringFull` sections out (the Elixir's brewing ring) and scaled down nearer the Refuge by ring / ringFull, but never under
// `least` of it. One dropped before 300 sections is carried and drunk like any other; only brewing waits for the ring.
//   At 300+: about one boss in 33, one world beast in 8, one elite in 170, one Gate or rift foe in 100; one barred
//   alcove in 12; one find at the top of a climb in 33.
export const ELIXIR_DROPS = {
  version: 1,
  stream: "elixir-drop:v1",
  ringFull: 300,
  least: .25,
  kill: { ordinary: 0, elite: .006, rift: .01, boss: .03, worldBeast: .12 },
  cache: { lever: .08, climbTop: .03 },
  banner: "ELIXIR",
};
export const elixirRingShare = (ring) => { const D = ELIXIR_DROPS, r = Math.max(0, Number(ring) || 0); return Math.max(D.least, Math.min(1, r / D.ringFull)); };
export const elixirKillChance = (cls, ring) => (ELIXIR_DROPS.kill[cls] || 0) * elixirRingShare(ring);
export const elixirCacheChance = (spot, ring) => (ELIXIR_DROPS.cache[spot] || 0) * elixirRingShare(ring);
const elixirRoll = (seed, what) => (hashSeed(`${seed}:${ELIXIR_DROPS.stream}:${what}`) % 100000) / 100000;
// A rewarded kill of class `cls` at `ring`; `key` is unique to the kill (area, foe, drop counter). Pure.
export const rollElixirKill = (seed, key, cls, ring) => { const p = elixirKillChance(cls, ring); return p > 0 && elixirRoll(seed, `kill:${key}`) < p; };
// Whether cache `i` (spot `spot`) at `key` holds an Elixir in place of what it rolled. Pure.
export const rollElixirCache = (seed, key, i, spot, ring) => { const p = elixirCacheChance(spot, ring); return p > 0 && elixirRoll(seed, `cache:${key}:${i}:${spot}`) < p; };
// Gives `n` Elixirs and makes the tier known (the compendium's potion row).
export function grantElixir(save, n = 1) {
  const c = (save.consumables ||= {}); c.elixir = held(c, "elixir") + Math.max(1, Math.floor(Number(n) || 1)); notePotion(save, "elixir"); return c.elixir;
}
// Supply recipes (2026-12-24; Tim: "we need to be able to craft... lumen phials and clearroot ampoules and ironbark tonics...
// we have enough materials"; "we can unlock crafting them later, cause they're pretty powerful... but we should be able to craft
// them at some point"). Made in Pack → Supplies from save.materials, and made on the spot when one is used with none carried.
// `ring` as for POTIONS: 100 sections out, where the world's threat steps up (game.ts ORDINARY_THREAT [100, 1.6, 1.7]).
// Costs (Tim: "they're really good... expensive... maybe like 10 resources to make"): about ten materials each, mixed, weighted by
// how rare each is. Wood (1-3 a tree cut) and cinder iron (1-4 a salvage) are common; stone (1 a chipped rock, 1-3 a cache) less
// so; lumen dust (1-3 a tower cache, dig or canyon find) is the rare one, so it is the brake on the Phial and the Ampoule. All
// sit well above the Bowerkin barter for the same supply (relic-trade.ts: 3 cinder iron a tonic or phial, 4 an ampoule), so
// crafting is never the cheaper road, only the one that is always open: a few an outing early, a stack for one who builds up.
export const SUPPLY_RECIPES = {
  ironbarkTonic: { name: "Ironbark Tonic", ring: 100, cap: 99, needs: { wood: 4, cinderIron: 4, stone: 2 } },
  lumenPhial: { name: "Lumen Phial", ring: 100, cap: 99, needs: { wood: 4, cinderIron: 4, lumenDust: 2 } },
  clearrootAmpoule: { name: "Clearroot Ampoule", ring: 100, cap: 99, needs: { wood: 4, cinderIron: 3, stone: 2, lumenDust: 1 } },
};
export const SUPPLY_IDS = Object.keys(SUPPLY_RECIPES);
const MATERIAL_NAMES = { wood: "wood", cinderIron: "cinder iron", stone: "stone", lumenDust: "lumen dust" };
const held = (o, k) => Math.max(0, Math.floor(Number(o?.[k]) || 0));
// The farthest the Wayfarer has stood from the Ember Refuge, in whole straight-line sections (save.explored's "rx,ry" keys; the
// same reading as quests.ts farthest). The HUD asks every frame, so it is kept per save: the keys are counted without allocating
// and only re-read when the count changes, and a ring once reached stays reached (explored ground is never forgotten).
const reachMemo = new WeakMap();
export function ringReached(save) {
  const ex = save?.explored && typeof save.explored === "object" ? save.explored : null; if (!ex) return 0;
  let n = 0; for (const _ in ex) n++;
  const m = reachMemo.get(save); if (m && m.ex === ex && m.n === n) return m.d;
  let d = 0; for (const k in ex) { const i = k.indexOf(","); if (i < 0) continue; const h = Math.hypot(Number(k.slice(0, i)) || 0, Number(k.slice(i + 1)) || 0); if (h > d) d = h; }
  d = Math.floor(d); reachMemo.set(save, { ex, n, d }); return d;
}
const ringOpen = (save, ring) => !(ring > 0) || (reachMemo.get(save)?.d ?? -1) >= ring || ringReached(save) >= ring;
export const potionChoice = (save) => (POTIONS[save?.potionChoice] ? save.potionChoice : "restorativeDraught");
export function setPotionChoice(save, id) {
  if (!POTIONS[id]) return { ok: false, message: "Unknown potion." };
  if (POTIONS[id].ring > 0 && !potionBrewOpen(save, id) && !(held(save?.consumables, id) > 0)) return { ok: false, message: `${POTIONS[id].name}: ${unlockHint(POTIONS[id].ring)}` };
  save.potionChoice = id;
  return { ok: true, message: `The Potion button now drinks ${POTIONS[id].name}s.` };
}
// Whether tier `id` can be brewed on this journey yet (POTIONS[id].ring), and the words for a locked one.
export const potionBrewOpen = (save, id) => !!POTIONS[id]?.cost && ringOpen(save, POTIONS[id].ring);
export const unlockHint = (ring) => `Unlocks once you have stood ${ring} sections from the Ember Refuge.`;
// How many of tier `id` the draughts and lumen dust would brew now (0 while locked).
export function potionBrewable(save, id) {
  const P = POTIONS[id]; if (!P?.cost) return 0;
  let n = Math.floor(held(save?.consumables, "restorativeDraught") / P.cost);
  if (P.dust) n = Math.min(n, Math.floor(held(save?.materials, "lumenDust") / P.dust));
  return n > 0 && ringOpen(save, P.ring) ? n : 0; // materials first: the ring is read only when they would brew one
}
// Release 341 (Tim: "Select the toggle, and then it'll just craft potions for you... when you... hit the button, potions will
// be available to you. Potions of whichever rank you want"): the chosen tier is brewed from draughts the moment the button
// needs one. How many of the chosen tier the button can give: those carried, plus what the draughts would brew.
export function potionsReady(save) {
  const c = save?.consumables || {}, chosen = potionChoice(save), P = POTIONS[chosen];
  return P.cost ? held(c, chosen) + potionBrewable(save, chosen) : held(c, "restorativeDraught");
}
// What the Potion button drinks now: the chosen tier while one is carried or can be brewed, else a plain draught.
export function potionToDrink(save) {
  const c = save?.consumables || {}, chosen = potionChoice(save);
  return held(c, chosen) > 0 || potionBrewable(save, chosen) > 0 ? chosen : "restorativeDraught";
}
// What brewing one of tier `id` takes, as words ("8 Restorative Draughts and 3 lumen dust").
export const potionCostText = (id) => { const P = POTIONS[id]; return `${P.cost} Restorative Draughts${P.dust ? ` and ${P.dust} lumen dust` : ""}`; };
// Brews one High Potion, Max Potion or Elixir from Restorative Draughts (and the Elixir's lumen dust).
export function craftPotion(save, id) {
  const P = POTIONS[id], c = (save.consumables ||= {}), m = (save.materials ||= {});
  if (!P || !P.cost) return { ok: false, message: "That cannot be brewed." };
  if (!ringOpen(save, P.ring)) return { ok: false, message: `${P.name}: ${unlockHint(P.ring)}` };
  const draughts = held(c, "restorativeDraught"), dust = held(m, "lumenDust");
  if (draughts < P.cost || dust < P.dust) return { ok: false, message: `${P.name} needs ${potionCostText(id)} (you have ${draughts}${P.dust ? ` and ${dust}` : ""}).` };
  c.restorativeDraught = draughts - P.cost; if (P.dust) m.lumenDust = dust - P.dust;
  c[id] = held(c, id) + 1; notePotion(save, id);
  return { ok: true, message: `Brewed ${id === "elixir" ? "an" : "a"} ${P.name} from ${potionCostText(id).replace("Restorative Draughts", "draughts")}.` };
}
// ---------------------------------------------------------------- supplies (SUPPLY_RECIPES)
export const supplyRecipeOpen = (save, id) => !!SUPPLY_RECIPES[id] && ringOpen(save, SUPPLY_RECIPES[id].ring);
export const supplyCostText = (id) => Object.entries(SUPPLY_RECIPES[id]?.needs || {}).map(([k, n]) => `${n} ${MATERIAL_NAMES[k] || k}`).join(", ");
// How many of supply `id` the materials would make now (0 while locked), within its carry cap.
export function supplyCraftable(save, id) {
  const R = SUPPLY_RECIPES[id]; if (!R) return 0;
  let n = Math.max(0, R.cap - held(save?.consumables, id));
  for (const k in R.needs) n = Math.min(n, Math.floor(held(save?.materials, k) / R.needs[k]));
  return n > 0 && ringOpen(save, R.ring) ? n : 0; // materials first: the ring is read only when they would make one
}
// Supplies a button press can use: carried, plus what the materials would make.
export const suppliesReady = (save, id) => held(save?.consumables, id) + supplyCraftable(save, id);
export function craftSupply(save, id) {
  const R = SUPPLY_RECIPES[id]; if (!R) return { ok: false, message: "That cannot be crafted." };
  if (!supplyRecipeOpen(save, id)) return { ok: false, message: `${R.name}: ${unlockHint(R.ring)}` };
  const c = (save.consumables ||= {}), m = (save.materials ||= {});
  if (held(c, id) >= R.cap) return { ok: false, message: `You cannot carry any more ${R.name}s.` };
  if (Object.entries(R.needs).some(([k, n]) => held(m, k) < n)) return { ok: false, message: `${R.name} needs ${supplyCostText(id)} (you have ${Object.keys(R.needs).map((k) => `${held(m, k)} ${MATERIAL_NAMES[k] || k}`).join(", ")}).` };
  for (const [k, n] of Object.entries(R.needs)) m[k] = held(m, k) - n;
  c[id] = held(c, id) + 1;
  return { ok: true, message: `Crafted ${id === "ironbarkTonic" ? "an" : "a"} ${R.name} from ${supplyCostText(id)}.` };
}
// Fixes from a 20-hour playthrough (I15): the compendium counted a potion found only while one was carried, so a High or Max
// Potion the Potion button brews and drinks at once (release 341) stayed unfound. A potion brewed or drunk is known for good
// (worldFlags `potion-known:<id>`, at most one flag a tier), and the chosen tier the button can brew now counts too.
export const POTION_KNOWN = "potion-known:";
export function notePotion(save, id) { if (POTIONS[id] && save && typeof save === "object") (save.worldFlags ||= {})[POTION_KNOWN + id] = true; }
export function potionKnown(save, id) {
  const P = POTIONS[id], c = save?.consumables || {}; if (!P) return false;
  return (Number(c[id]) || 0) > 0 || save?.worldFlags?.[POTION_KNOWN + id] === true || (!!P.cost && potionChoice(save) === id && potionBrewable(save, id) > 0);
}
// Health a potion restores for a Wayfarer with `maxHp`.
export function potionHeal(id, maxHp) {
  const P = POTIONS[id]; if (!P) return 0; const max = Math.max(0, Number(maxHp) || 0);
  if (!(P.share > 0)) return P.heal || 0;
  return P.share >= 1 ? max : Math.round((P.heal || 0) + P.share * max);
}
// "Heals 120 health", "Heals half of your health", "Heals all your health".
export const potionHealText = (id) => { const P = POTIONS[id]; if (!P) return ""; if (!(P.share > 0)) return `Heals ${P.heal} health`; if (P.share >= 1) return "Heals all your health"; return `Heals ${P.share === .5 ? "half" : `${Math.round(P.share * 100)}%`} of your health`; };
