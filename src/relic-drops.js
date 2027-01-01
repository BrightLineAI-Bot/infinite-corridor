// Relic drops (Tim, 2026-12-12: "relic weapons can't keep up through upgrades alone... I want better copies to drop from fights
// so there's a reason to hunt"). A strong foe felled now and then leaves a copy of a relic weapon or tool the journey has already
// found in the world: the relic-class pieces of RELIC_DROP_FIELDS (never a starting-class weapon or tool, never the rolled table
// gear). The copy is the found item itself (its own module's maker, so the same profile, scaling and upgrade path) with a better
// tier, rolled affixes and upgrade ranks already done.
//
// - Unlocked: a piece drops only once its own find is opened (save.<field>.unlocked, set by its shrine, post, cairn or tier find).
//   The Moon Phase gift (items.ts MOONBEAM_GIFT) never sets it (only the shrine does), but a journey given the gift draws Moon
//   Phase drops as if its shrine were open (Tim, 2026-12-29: "unlock Moon Phase drops"); the forge recipe still waits on the shrine.
// - Who: relicDropClass grades the felled foe (elite < rift/Gate < boss < world beast); ordinary foes drop none.
// - Quality: from the foe alone (its regional threat ring, the Deep floor it stands on, its class), never from the Wayfarer's
//   weapon, its rank or anything she carries. Her character level sets the piece's base power, as it does for every find,
//   forged copy and drop the game makes.
// - Rolls: one seeded stream per kill (`stream`, keyed by the journey's seed, the area, the foe and the drop counter at the kill),
//   read in a fixed order. Nothing else is drawn from it and the drop counter is left alone, so every older loot roll is
//   unchanged, and a reload rolls the same kill the same way.
// Save: save.relicDrops = { v, dropped } (additive at schema 14; ensureRelicDrops from freshSave and migrateSave). `dropped`
// numbers the dropped pieces' ids; a later version is kept as it is and drops nothing here.
import { rng } from './random.js?v=r1571-0d14eaace995';
import { presetUpgradeFor } from './build-presets.js?v=r1571-0d14eaace995'; // 2027-01-01: an upgrade for either preset
import { RELIC_ARMOR_IDS } from './relic-armor.js?v=r1571-0d14eaace995';
import { ordinaryRelicItem, strongRelicItem, strongChance } from './relic-trade.js?v=r1571-0d14eaace995'; // (2026-12-24) RELIC_POWER: ordinary drop power, now and then a strong one
import { normalizeSockets } from './glyphs.js?v=r1571-0d14eaace995';
import { MOONBEAM_GIFT, AFFIX_POOLS, ITEM_TIERS, LATE_UPGRADE, REFINEMENT, describeAffixes, isMoonbeam, itemCap, normalizeItemUpgrade, rankPower, rollAffixValue } from './items.js?v=r1571-0d14eaace995';

const f = Object.freeze;
// All the numbers. The reasoning (Tim's framing: "most drops are lower than my upgraded weapons; world bosses can drop near my
// level, sometimes higher; it's still a low chance"; his Moon Phase was +31 after about 40 hours):
// - chance: a few in a hundred for elites, Gate and rift foes and bosses; about one world beast in eight. Ordinary foes none
//   (their reward stays cinder iron). A Deep floor adds a little (`deepChance`), so the Deep is worth hunting in.
// - threat points: a foe's strength as one number, a point for every `ringPerPoint` rings out from Ember Refuge and one for every
//   `floorPerPoint` Deep floors, at most `most` (ring 300, or about floor 120). Rank = (points × share + bonus) × a roll between
//   `low` and 1, rounded down, so an elite gives about a third of the points, a boss about three fifths and a world beast all of
//   them plus a few. Now and then (`exceptional`) a rank is lifted by `factor`. `cap` bounds each class (a world beast's +36 is
//   only reached far out and on an exceptional roll), and only the Moon Phase goes past +REFINEMENT.max (its ascent).
//   World beast at ring 200 (20 points): +13 to +24, now and then up to +32. A boss there: +7 to +14. An elite: +3 to +7.
// - tier: epic or relic. The relic share is the class's `relic` plus `perPoint` a threat point, at most `most`; a piece found as
//   epic is never dropped lower. Affixes: `affixes[tier]` of the slot's pool (items.ts AFFIX_POOLS), valued by the reforge's
//   table (items.ts rollAffixValue), so a drop carries what a forged or found copy never does.
export const RELIC_DROPS = f({
  version: 1,
  stream: 'relic-drop:v1',
  // 2026-12-24 (relic trade; Tim: "increase the chance of getting those weapons from elite monsters and bosses"): raised from
  // elite .02, rift .015, boss .04, world beast .12. Only relics already found in the world ever drop (Tim, 2026-12-24: "you have
  // to find the relic in the world first, before anything else can drop it").
  chance: f({ ordinary: 0, elite: .03, rift: .025, boss: .08, worldBeast: .2 }),
  deepChance: f({ perFloor: .0005, most: .02 }),
  threat: f({ ringPerPoint: 10, floorPerPoint: 4, most: 30 }),
  rank: f({
    share: f({ elite: .35, rift: .45, boss: .6, worldBeast: 1 }),
    bonus: f({ elite: 0, rift: 1, boss: 2, worldBeast: 4 }),
    low: .55,
    exceptional: f({ chance: f({ elite: .02, rift: .03, boss: .05, worldBeast: .12 }), factor: 1.35 }),
    cap: f({ elite: 12, rift: 14, boss: 20, worldBeast: 36 }),
  }),
  tier: f({ relic: f({ elite: .1, rift: .15, boss: .3, worldBeast: .6 }), perPoint: .01, most: .85 }),
  affixes: f({ epic: 1, relic: 2 }),
  banner: 'RELIC DROP',
});
// The relic-class pieces that can drop: the save field of each one's find record (relic-hunter.ts RELIC_RECORDS and the
// Greatbow's registered shrine). relic-drops-run.ts holds each one's maker. Not here: the Infector Mite (a supply) and the
// Strider Rig (a ridden machine), which are relic-class finds but no weapon or tool.
export const RELIC_DROP_FIELDS = f(['moonbeam', 'greatbow', 'driversWhip', 'plagueMines', 'nunchaku', 'bendersGourd', 'skyHammer', 'stormWinder', 'asceticHeaddress', 'sentinelRig', 'zipcaster', 'atlasStone', 'cloudfront', 'architectsCompass', ...RELIC_ARMOR_IDS]); // relic armour (2026-12-24) appended, each piece under its own record (save[id]); a journey with none found rolls exactly as before // the Architect's Compass (2026-12-12) appended: a journey without it unlocked rolls exactly as before
export const RELIC_DROP_CLASSES = f(['ordinary', 'elite', 'rift', 'boss', 'worldBeast']);

const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
export function ensureRelicDrops(save) {
  if (!save || typeof save !== 'object') return null;
  const raw = plain(save.relicDrops) ? save.relicDrops : {};
  if (Number.isInteger(raw.v) && raw.v > RELIC_DROPS.version) { save.relicDrops = raw; return raw; }
  const n = Number(raw.dropped);
  save.relicDrops = { ...raw, v: RELIC_DROPS.version, dropped: Number.isFinite(n) && n > 0 ? Math.min(1e9, Math.floor(n)) : 0 };
  return save.relicDrops;
}

// The class a felled foe drops as, or null when it drops nothing of this kind at all (summoned, illusions, reinforcements,
// ambient life, foes that pay nothing). Elite < rift/Gate < boss < world beast.
const GUARDIAN_ROLES = new Set(['gateWarden', 'objectiveGuardian', 'wingMiniboss', 'finalBoss', 'skyland', 'seedRealmHeart', 'canyonWarden']);
export function relicDropClass(e) {
  if (!e || e.summonedBy || e.illusion || e.astralCompanionOf || e.ambient || e.noRewards || e.respawned || e.fracReinforcement || e.thrallReinforce || e.farArraySummon || e.domainReinforcement) return null;
  if (e.octopus) return 'elite'; // the Aeromantle (great-octopus.ts): a world beast of the pool at the Foundry Bailiffs' power, so their class of drop
  if (e.worldBeast || e.questingBeast || e.stalker || e.worldBoss || e.farArrayBoss === 'listener' || e.pentFinaleBeast) return 'worldBeast';
  if (e.boss || e.pentBoss || e.marginWarden || e.fracWarden || e.mireHeart || e.deepLair || (e.dungeonRole && GUARDIAN_ROLES.has(e.dungeonRole)) || e.kind === 'hollowMarshal' || e.packGuardian) return 'boss';
  if (e.gatePredator || e.kind === 'gateRevenant' || e.kind === 'riftColossus' || e.hordeOf || e.farArrayBoss) return 'rift';
  if (e.eliteId || e.elite || e.fracRank || e.apertureEncounter || e.unique) return 'elite';
  return 'ordinary';
}
// The foe's threat points (RELIC_DROPS.threat): its regional ring and the Deep floor it fell on.
export function relicThreatPoints(ring = 0, floor = 0) {
  const T = RELIC_DROPS.threat, r = Math.max(0, Number(ring) || 0), d = Math.max(0, Number(floor) || 0);
  return Math.min(T.most, r / T.ringPerPoint + d / T.floorPerPoint);
}
export function relicDropChance(cls, floor = 0) {
  const base = RELIC_DROPS.chance[cls] || 0; if (!(base > 0)) return 0;
  const D = RELIC_DROPS.deepChance; return base + Math.min(D.most, Math.max(0, Number(floor) || 0) * D.perFloor);
}
// The fields whose piece the journey may be dropped: found (unlocked) and with a maker.
// A journey given the Moon Phase gift (items.ts MOONBEAM_GIFT.flag set) draws its drops before the shrine is found.
const giftedMoon = (save) => !!save?.[MOONBEAM_GIFT.flag];
export function relicDropPool(save, makers) {
  const out = []; for (const field of RELIC_DROP_FIELDS) if ((save?.[field]?.unlocked === true || (field === 'moonbeam' && giftedMoon(save))) && typeof makers?.[field] === 'function') out.push(field);
  return out;
}

// The item: the maker's found piece, with the drop's tier, affixes and ranks. `r` the kill's stream, read in a fixed order.
export function shapeRelicDrop(base, cls, points, r, n, tag = 'drop') {
  const R = RELIC_DROPS.rank, T = RELIC_DROPS.tier;
  const relicShare = Math.min(T.most, (T.relic[cls] || 0) + T.perPoint * points), rolled = r() < relicShare ? 'relic' : 'epic';
  const tier = ITEM_TIERS[Math.max(ITEM_TIERS.indexOf(rolled), ITEM_TIERS.indexOf(base.tier))], ti = ITEM_TIERS.indexOf(tier);
  let rank = Math.floor((points * (R.share[cls] || 0) + (R.bonus[cls] || 0)) * (R.low + (1 - R.low) * r()));
  if (r() < (R.exceptional.chance[cls] || 0)) rank = Math.floor(rank * R.exceptional.factor);
  const moon = isMoonbeam(base); rank = Math.max(0, Math.min(rank, R.cap[cls] || 0, moon ? Infinity : REFINEMENT.max));
  const pool = AFFIX_POOLS[base.slot] || [], affixes = [];
  for (let i = 0; i < Math.min(pool.length, RELIC_DROPS.affixes[tier] || 0); i++) affixes.push({ id: pool[i], value: rollAffixValue(r, pool[i], ti) });
  const key = String(base.id).replace(/-t\d+$/, ''), basePower = Math.max(1, Math.floor(Number(base.basePower ?? base.power) || 1));
  const shaped = { ...base, id: `${key}-${tag}-${n}`, tier, affixes, basePower, upgradeRank: rank, power: basePower + rankPower(base, rank) };
  if (!moon && rank > itemCap(shaped) + LATE_UPGRADE.ranks) shaped.refined = true; // as items.ts upgradedItem marks a rank past the normal cap
  return normalizeSockets(normalizeItemUpgrade(shaped));
}
// One kill's roll. `kill`: { cls, ring, floor, key } (key: the area, the foe and the drop counter, unique to the kill).
// `makers`: { [field]: (save) => found item }. Returns null, or { item, field, cls, points } (the save's count already taken).
export function rollRelicDrop(save, kill, makers) {
  const rec = save?.relicDrops; if (!plain(rec) || rec.v !== RELIC_DROPS.version) return null;
  const cls = kill?.cls; if (!RELIC_DROP_CLASSES.includes(cls)) return null;
  const floor = Math.max(0, Number(kill.floor) || 0), chance = relicDropChance(cls, floor); if (!(chance > 0)) return null;
  const pool = relicDropPool(save, makers); if (!pool.length) return null;
  const r = rng(`${save.seed}:${RELIC_DROPS.stream}:${kill.key}`); if (!(r() < chance)) return null;
  const field = pool[Math.floor(r() * pool.length)], points = relicThreatPoints(kill.ring, floor), n = rec.dropped + 1;
  let item = shapeRelicDrop(makers[field](save), cls, points, r, n); rec.dropped = n;
  // (2026-12-24, relic-trade.ts RELIC_POWER) its base at the power of any weapon dropped here, ranks kept; now and then stronger than
  // the piece she has equipped in its slot. Its own stream, so every roll above is as before.
  const pw = rng(`${save.seed}:${RELIC_DROPS.stream}:power:${kill.key}`); item = ordinaryRelicItem(save, item, pw(), kill.deep);
  const strong = pw() < strongChance(cls); if (strong) item = strongRelicItem(save, item, pw());
  return { item, field, cls, points, strong };
}
// The banner's line: "Moon Phase +14 · relic · +5 attack, + 12% reach".
export function relicDropDetail(item, stored = true, tail = null) { // `tail`: the caller's own ending (auto-salvage's, game.ts autoRelicTail)
  const aff = describeAffixes(item); tail = typeof tail === 'string' && tail ? tail : stored ? 'in your Pack' : 'a spare: salvaged';
  return `${item.name} +${Math.max(0, Number(item.upgradeRank) || 0)} · ${item.tier}${aff.length ? ` · ${aff.join(', ')}` : ''} · ${tail}`;
}

// Relic-tier gear drops (Tim, 2026-12-27: "elites and world bosses should also drop relic-tier gear of the regular weapons, armour
// and tools... any gear of relic quality they drop should have a chance to come higher, plus-upgraded or refined, like the actual
// relic weapons... they can drop both"). Beside the named relic copy above, a strong foe felled now and then leaves one piece of
// ORDINARY gear (the normal drop pool: items.ts generateItem, its slot mix and every stream it reads, at the level an ordinary drop
// has there) at relic tier, with upgrade ranks already done. Both can drop from the same kill.
// - Who: relicDropClass's grading (so the same exclusions: summons, illusions, reinforcements, ambient life, foes that pay nothing,
//   building respawns); ordinary foes and the rank and file drop none. An elite now and then, a rift or Gate foe a little more, a
//   boss (mid-bosses, guardians) one in two, a world beast (world bosses, the Stalker, the Questing Beast, the Listener) always.
// - Ranks: from the foe alone (its threat points, as the named copy's), rank = least + floor((points × share + bonus + `far` a point
//   past `farFrom`) × a roll between `low` and 1), now and then (`exceptional`) lifted by `factor`, at most `cap`. `far` makes the
//   ranks climb faster past ring 200, where the gear she wears is refined. A rank past the late cap (+9) marks the piece `refined`
//   (as the named copy and items.ts upgradedItem do); game.ts notes the rank it arrived at (noteDropRank), so auto-salvage judges it
//   as a drop. Caps: elite +12, rift and boss +14, world beast +REFINEMENT.max.
// - Tuned (Tim, 2026-12-27: world beasts "about 75%, maybe even 90%... everybody else should have a lower chance of an upgrade; it
//   shouldn't be so guaranteed") against worn relic gear at her level, +4 at level 15 / ring 60, +6 at 35 / 200, refined +12 at 70 /
//   1000, an "upgrade" being more power in the slot: world beast about 85%, boss about 48%, rift or Gate about 32%, elite about 22%
//   of the pieces each drops, at every stage (tests/relic-tier-drops.test.ts measures it).
// - Tier: always relic; its affixes rolled at relic tier (`affixes` of the slot's pool, the reforge's values: rollAffixValue).
// - Rolls: one seeded stream per kill (`stream`, keyed as the named copy's: the journey's seed, the area, the foe and the drop
//   counter at the kill); the item from its own seed under it. Nothing moves the drop counter or any older roll, and no save
//   field is added: a reload rolls the same kill the same way.
export const RELIC_TIER_DROPS = f({
  version: 1,
  stream: 'relic-tier-drop:v1',
  chance: f({ ordinary: 0, elite: .15, rift: .2, boss: .5, worldBeast: 1 }),
  rank: f({
    least: f({ elite: 2, rift: 2, boss: 2, worldBeast: 3 }),
    share: f({ elite: .175, rift: .2, boss: .2, worldBeast: .25 }),
    bonus: f({ elite: 2, rift: 2, boss: 3, worldBeast: 3 }),
    farFrom: 20, // threat points (ring 200)
    far: f({ elite: .9, rift: .5, boss: .6, worldBeast: .95 }),
    low: f({ elite: .4, rift: .5, boss: .4, worldBeast: .4 }),
    exceptional: f({ chance: f({ elite: .03, rift: .04, boss: .06, worldBeast: .12 }), factor: 1.35 }),
    cap: f({ elite: 12, rift: 14, boss: 14, worldBeast: REFINEMENT.max }),
  }),
  tier: 'relic',
  affixes: 2,
  banner: 'RELIC-TIER GEAR',
});
export const relicTierChance = (cls) => RELIC_TIER_DROPS.chance[cls] || 0;
// The rank a relic-tier drop of class `cls` carries at `points` (relicThreatPoints); `r` the kill's stream (two reads).
export function relicTierRank(cls, points, r) {
  const R = RELIC_TIER_DROPS.rank, p = Math.max(0, Number(points) || 0);
  const low = R.low[cls] || 0, x = p * (R.share[cls] || 0) + (R.bonus[cls] || 0) + Math.max(0, p - R.farFrom) * (R.far[cls] || 0);
  let rank = (R.least[cls] || 0) + Math.floor(x * (low + (1 - low) * r()));
  if (r() < (R.exceptional.chance[cls] || 0)) rank = Math.floor(rank * R.exceptional.factor);
  return Math.max(0, Math.min(rank, R.cap[cls] || 0, REFINEMENT.max));
}
// The piece: an ordinary drop (`make(seed)`: the caller's generateItem at an ordinary drop's level and source) at relic tier, its
// affixes rolled at that tier from `r`, with `rank` ranks done. A piece the pool made relic armour (found, then rolled) or another
// found relic is kept as it is apart from tier, affixes and ranks.
export function shapeRelicTierDrop(item, rank, r) {
  const T = RELIC_TIER_DROPS, ti = ITEM_TIERS.indexOf(T.tier), pool = AFFIX_POOLS[item.slot] || [], affixes = [];
  for (let i = 0; i < Math.min(pool.length, T.affixes); i++) affixes.push({ id: pool[i], value: rollAffixValue(r, pool[i], ti) });
  const basePower = Math.max(1, Math.floor(Number(item.basePower ?? item.power) || 1));
  const shaped = { ...item, tier: T.tier, affixes, basePower, upgradeRank: rank, power: basePower + rankPower(item, rank) };
  if (rank > itemCap(shaped) + LATE_UPGRADE.ranks) shaped.refined = true; // past a relic's late cap (+9): refined, as the named copy
  return normalizeSockets(normalizeItemUpgrade(shaped));
}
// One kill's roll. `kill`: { cls, ring, floor, key } as rollRelicDrop's. `make(seed)`: the ordinary drop for that seed. Returns
// null, or { item, cls, points, rank }.
export function rollRelicTierDrop(save, kill, make) {
  const cls = kill?.cls; if (!save || !RELIC_DROP_CLASSES.includes(cls) || typeof make !== 'function') return null;
  const chance = relicTierChance(cls); if (!(chance > 0)) return null;
  const S = RELIC_TIER_DROPS.stream, r = rng(`${save.seed}:${S}:${kill.key}`); if (!(r() < chance)) return null;
  const points = relicThreatPoints(kill.ring, kill.floor), rank = relicTierRank(cls, points, r);
  const base = make(`${save.seed}:${S}:item:${kill.key}`); if (!base || typeof base !== 'object') return null;
  return { item: shapeRelicTierDrop(base, rank, r), cls, points, rank };
}

// Quiet relic notices (Tim, 2026-12-31: "it should only let me know if I get a relic drop that's higher than the gear that I'm
// wearing... otherwise it'll just salvage it, but doesn't need to tell you all the time... put it up in the HUD"). A relic drop
// or relic-tier piece raises its brass banner only when it is kept AND beats what the Wayfarer wears in its slot
// (relicUpgradeForPresets; 2027-01-01: or beats the other preset's piece). Every other drop, and every piece auto-salvage or spare gear takes, is one quiet line on the HUD's
// message line (#message, where a Wardrobe cache or a relic nearby is said), merged with the line before while that line is still
// the one shown and no older than `coalesceMs` (game.ts Game.noteRelicQuiet and noteAuto). Nothing new is saved.
// - coalesceMs: how long a quiet line keeps merging (ms of game time, game.lastUpdateNow).
// - upgradeTail / presetTail: the banner's ending for an upgrade of what is worn / of the other preset's piece (a RELIC_POWER
//   strong roll over what is worn keeps its own words).
export const RELIC_NOTICE = f({
  coalesceMs: 12000,
  upgradeTail: 'better than what you wear',
  presetTail: (n, what) => `an upgrade for preset ${n}'s ${what}`, // the other preset's (build-presets.ts: 'Preset 2')
  emptyTail: (what) => `fills your empty ${what} slot`, // nothing worn there (build-presets.ts presetUpgradeFor `empty`)
  slotWords: f({ primary: 'weapon', secondary: 'tool', armor: 'armour', charm: 'charm' }),
  one: (detail) => `Relic drop: ${detail}`,
  many: (count, detail) => `Relic drops ×${count} · latest ${detail}`,
});
// Better than a preset's piece in its slot (build-presets.ts presetUpgradeFor, the comparison auto-salvage's "Keep upgrades"
// reads too): { preset, active, slot } or null. 2027-01-01: either preset counts, not only what is worn now.
export const relicUpgradeForPresets = (save, item) => presetUpgradeFor(save, item);
// The banner's ending for an upgrade: what you wear, or the other preset's weapon or tool.
export const relicUpgradeTail = (up) => (up?.empty ? RELIC_NOTICE.emptyTail(RELIC_NOTICE.slotWords[up.slot] || up.slot) : up?.active ? RELIC_NOTICE.upgradeTail : RELIC_NOTICE.presetTail(up.preset + 1, RELIC_NOTICE.slotWords[up.slot] || up.slot));
