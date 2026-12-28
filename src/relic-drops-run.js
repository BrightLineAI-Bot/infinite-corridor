// Relic drops on the Game (relic-drops.ts holds the table and the rules). game.ts defeatEnemy calls relicDropOnKill once per
// rewarded kill, after the kill's other loot; nothing here runs per frame.
import { RELIC_DROPS, RELIC_TIER_DROPS, relicDropClass, rollRelicDrop, rollRelicTierDrop, relicDropDetail } from './relic-drops.js?v=r1501-545f70bf2e64';
import { AUTO_SALVAGE } from './smithy.js?v=r1501-545f70bf2e64'; // auto-salvage's relic banner (2026-12-27)
import { lootBonus, deepShaft } from './the-deep.js?v=r1501-545f70bf2e64'; // (2026-12-24) RELIC_POWER: a drop's ordinary power, as obtainDrop's
import { bladeItem, injectorItem } from './trephining-blade-find.js?v=r1501-545f70bf2e64';
import { rampartItem } from './rampart-staff-find.js?v=r1501-545f70bf2e64';
import { clampItem } from './skull-clamp-find.js?v=r1501-545f70bf2e64';
import { moonbeamItem } from './moonbeam-find.js?v=r1501-545f70bf2e64';
import { greatbowItem } from './greatbow-find.js?v=r1501-545f70bf2e64';
import { whipItem } from './drivers-whip.js?v=r1501-545f70bf2e64';
import { minesItem } from './plague-mines.js?v=r1501-545f70bf2e64';
import { nunchakuItem } from './tool-nunchaku.js?v=r1501-545f70bf2e64';
import { gourdItem } from './benders-gourd.js?v=r1501-545f70bf2e64';
import { skyHammerItem } from './sky-hammer.js?v=r1501-545f70bf2e64';
import { stormWinderItem } from './storm-winder.js?v=r1501-545f70bf2e64';
import { asceticItem } from './ascetic-headdress.js?v=r1501-545f70bf2e64';
import { sentinelItem } from './sentinel-rig.js?v=r1501-545f70bf2e64';
import { zipItem } from './zipcaster.js?v=r1501-545f70bf2e64';
import { atlasItem } from './atlas-stone.js?v=r1501-545f70bf2e64';
import { cloudItem } from './cloudfront.js?v=r1501-545f70bf2e64';
import { compassItem } from './architects-compass-find.js?v=r1501-545f70bf2e64';
import { relicArmorItem } from './relic-armor-find.js?v=r1501-545f70bf2e64';
import { RELIC_ARMOR_IDS } from './relic-armor.js?v=r1501-545f70bf2e64';

// Each droppable piece's maker: the found piece (not a forged copy), keyed by relic-drops.ts RELIC_DROP_FIELDS.
const RAW_DROP_MAKERS = Object.freeze({
  moonbeam: (save) => moonbeamItem(save, false), greatbow: (save) => greatbowItem(save, false), driversWhip: (save) => whipItem(save, false),
  plagueMines: (save) => minesItem(save, false), nunchaku: (save) => nunchakuItem(save, false), bendersGourd: (save) => gourdItem(save, false),
  skyHammer: (save) => skyHammerItem(save, 0), stormWinder: (save) => stormWinderItem(save, 0), asceticHeaddress: (save) => asceticItem(save, 0),
  sentinelRig: (save) => sentinelItem(save, 0), zipcaster: (save) => zipItem(save, 0), atlasStone: (save) => atlasItem(save, 0), cloudfront: (save) => cloudItem(save, 0), architectsCompass: (save) => compassItem(save, false),
  ...Object.fromEntries(RELIC_ARMOR_IDS.map((id) => [id, (save) => relicArmorItem(save, id)])), // relic armour (relic-armor-find.ts): each piece as found
});

export const RELIC_DROP_MAKERS = RAW_DROP_MAKERS;

// Every relic a trader may sell (relic-trade.ts RELIC_TRADE.relics; only those found): the drops' makers and the paired finds' four.
export const RELIC_TRADE_MAKERS = Object.freeze({
  ...RAW_DROP_MAKERS,
  trephiningBlade: (save) => bladeItem(save, false), injector: (save) => injectorItem(save, false),
  rampartStaff: (save) => rampartItem(save, false), skullClamp: (save) => clampItem(save, false),
});

// A rewarded kill: roll, and on a drop store it (`store(item)`: game.ts storeInventoryItem, so a spare is salvaged as any drop's)
// and say so with a banner. Returns the drop or null.
export function relicDropOnKill(game, e, store) {
  const save = game?.save, cls = relicDropClass(e); if (!save || !cls) return null;
  const ring = Number.isFinite(Number(e.threatRing)) ? Number(e.threatRing) : Math.floor(Math.hypot(Number(game.rx) || 0, Number(game.ry) || 0));
  const floor = game.area === 'dungeon' ? Math.max(0, Number(game.map?.deepFloor) || 0) : 0;
  const deep = game.area === 'dungeon' && game.map?.deepFloor ? lootBonus(game.map.deepFloor, deepShaft(save, game.areaId()).best) : 0; // the Deep's loot bonus, as game.ts obtainDrop reads it
  const drop = rollRelicDrop(save, { cls, ring, floor, deep, key: `${game.areaId()}:${e.id}:${save.dropCounter}` }, RELIC_DROP_MAKERS);
  if (!drop) return null;
  const r = typeof store === 'function' ? store(drop.item) : null, stored = r?.stored !== false;
  if (r?.spare?.length && typeof game.noteSpare === 'function') game.noteSpare(r.spare);
  const auto = !stored && r?.salvaged === drop.item && r?.auto?.length > 0 && typeof game.autoRelicTail === 'function' ? game.autoRelicTail(drop.item) : null; // auto-salvage took it (smithy.ts AUTO_SALVAGE.relicNotice): said so, with its forge
  const detail = `${relicDropDetail(drop.item, stored, auto)}${drop.strong ? ' · stronger than the one you have equipped' : ''}`; // RELIC_POWER's rare strong roll
  (game.questNotices ||= []).push({ title: auto ? AUTO_SALVAGE.relicNotice.title : RELIC_DROPS.banner, detail, kind: 'discovery relic' }); // 'relic': its own brass banner (styles.css #eventBanner.relic; presentation polish 2026-12-12)
  return { ...drop, stored, detail };
}

// The kill's grading and threat, as relicDropOnKill reads them: { cls, ring, floor, key }, or null when the foe drops nothing of this kind.
function killOf(game, e) {
  const save = game?.save, cls = relicDropClass(e); if (!save || !cls || e.noLoot) return null; // noLoot: a foe a cold section laid again (types.ts COLD_AREAS)
  const ring = Number.isFinite(Number(e.threatRing)) ? Number(e.threatRing) : Math.floor(Math.hypot(Number(game.rx) || 0, Number(game.ry) || 0));
  const floor = game.area === 'dungeon' ? Math.max(0, Number(game.map?.deepFloor) || 0) : 0;
  return { cls, ring, floor, key: `${game.areaId()}:${e.id}:${save.dropCounter}` };
}
// A rewarded kill's relic-tier gear (relic-drops.ts RELIC_TIER_DROPS): roll; on a drop make the ordinary piece (`game.dropItem`, an
// ordinary drop's level and pool), store it (`store(item)`: game.ts storeInventoryItem, so auto-salvage, spares and the full pack
// judge it as any drop) and, when it was kept, say so with a banner. Returns the drop or null. Called once per kill, after the named copy's roll.
export function relicTierDropOnKill(game, e, store) {
  const kill = killOf(game, e); if (!kill || typeof game.dropItem !== 'function') return null;
  const drop = rollRelicTierDrop(game.save, kill, (seed) => game.dropItem(seed, false, 0)); if (!drop) return null;
  const r = typeof store === 'function' ? store(drop.item) : null, stored = r?.stored !== false;
  if (r?.spare?.length && typeof game.noteSpare === 'function') game.noteSpare(r.spare);
  const detail = relicDropDetail(drop.item, stored); // "Verge Cleaver +7 · relic · +5 attack, + 14% reach · in your Pack"
  if (stored) (game.questNotices ||= []).push({ title: RELIC_TIER_DROPS.banner, detail, kind: 'discovery' }); // a salvaged one is said by auto-salvage's own line
  return { ...drop, stored, detail };
}
