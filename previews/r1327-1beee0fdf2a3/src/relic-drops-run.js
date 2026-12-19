// Relic drops on the Game (relic-drops.ts holds the table and the rules). game.ts defeatEnemy calls relicDropOnKill once per
// rewarded kill, after the kill's other loot; nothing here runs per frame.
import { RELIC_DROPS, relicDropClass, rollRelicDrop, relicDropDetail } from './relic-drops.js?v=r1327-1beee0fdf2a3';
import { moonbeamItem } from './moonbeam-find.js?v=r1327-1beee0fdf2a3';
import { greatbowItem } from './greatbow-find.js?v=r1327-1beee0fdf2a3';
import { whipItem } from './drivers-whip.js?v=r1327-1beee0fdf2a3';
import { minesItem } from './plague-mines.js?v=r1327-1beee0fdf2a3';
import { nunchakuItem } from './tool-nunchaku.js?v=r1327-1beee0fdf2a3';
import { gourdItem } from './benders-gourd.js?v=r1327-1beee0fdf2a3';
import { skyHammerItem } from './sky-hammer.js?v=r1327-1beee0fdf2a3';
import { stormWinderItem } from './storm-winder.js?v=r1327-1beee0fdf2a3';
import { asceticItem } from './ascetic-headdress.js?v=r1327-1beee0fdf2a3';
import { sentinelItem } from './sentinel-rig.js?v=r1327-1beee0fdf2a3';
import { zipItem } from './zipcaster.js?v=r1327-1beee0fdf2a3';
import { atlasItem } from './atlas-stone.js?v=r1327-1beee0fdf2a3';
import { cloudItem } from './cloudfront.js?v=r1327-1beee0fdf2a3';
import { compassItem } from './architects-compass-find.js?v=r1327-1beee0fdf2a3';

// Each droppable piece's maker: the found piece (not a forged copy), keyed by relic-drops.ts RELIC_DROP_FIELDS.
export const RELIC_DROP_MAKERS = Object.freeze({
  moonbeam: (save) => moonbeamItem(save, false), greatbow: (save) => greatbowItem(save, false), driversWhip: (save) => whipItem(save, false),
  plagueMines: (save) => minesItem(save, false), nunchaku: (save) => nunchakuItem(save, false), bendersGourd: (save) => gourdItem(save, false),
  skyHammer: (save) => skyHammerItem(save, 0), stormWinder: (save) => stormWinderItem(save, 0), asceticHeaddress: (save) => asceticItem(save, 0),
  sentinelRig: (save) => sentinelItem(save, 0), zipcaster: (save) => zipItem(save, 0), atlasStone: (save) => atlasItem(save, 0), cloudfront: (save) => cloudItem(save, 0), architectsCompass: (save) => compassItem(save, false),
});

// A rewarded kill: roll, and on a drop store it (`store(item)`: game.ts storeInventoryItem, so a spare is salvaged as any drop's)
// and say so with a banner. Returns the drop or null.
export function relicDropOnKill(game, e, store) {
  const save = game?.save, cls = relicDropClass(e); if (!save || !cls) return null;
  const ring = Number.isFinite(Number(e.threatRing)) ? Number(e.threatRing) : Math.floor(Math.hypot(Number(game.rx) || 0, Number(game.ry) || 0));
  const floor = game.area === 'dungeon' ? Math.max(0, Number(game.map?.deepFloor) || 0) : 0;
  const drop = rollRelicDrop(save, { cls, ring, floor, key: `${game.areaId()}:${e.id}:${save.dropCounter}` }, RELIC_DROP_MAKERS);
  if (!drop) return null;
  const r = typeof store === 'function' ? store(drop.item) : null, stored = r?.stored !== false;
  if (r?.spare?.length && typeof game.noteSpare === 'function') game.noteSpare(r.spare);
  const detail = relicDropDetail(drop.item, stored);
  (game.questNotices ||= []).push({ title: RELIC_DROPS.banner, detail, kind: 'discovery relic' }); // 'relic': its own brass banner (styles.css #eventBanner.relic; presentation polish 2026-12-12)
  return { ...drop, stored, detail };
}
