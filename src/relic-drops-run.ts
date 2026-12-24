// Relic drops on the Game (relic-drops.ts holds the table and the rules). game.ts defeatEnemy calls relicDropOnKill once per
// rewarded kill, after the kill's other loot; nothing here runs per frame.
import { RELIC_DROPS, relicDropClass, rollRelicDrop, relicDropDetail, relicThreatPoints, shapeRelicDrop } from './relic-drops.ts';
import { RELIC_FINDS, rollRelicFind, markRelicFound, usefulRelicItem } from './relic-trade.ts'; // relic trade (2026-12-24): new relics from kills
import { rng } from './random.ts';
import { bladeItem, injectorItem } from './trephining-blade-find.ts';
import { rampartItem } from './rampart-staff-find.ts';
import { clampItem } from './skull-clamp-find.ts';
import { moonbeamItem } from './moonbeam-find.ts';
import { greatbowItem } from './greatbow-find.ts';
import { whipItem } from './drivers-whip.ts';
import { minesItem } from './plague-mines.ts';
import { nunchakuItem } from './tool-nunchaku.ts';
import { gourdItem } from './benders-gourd.ts';
import { skyHammerItem } from './sky-hammer.ts';
import { stormWinderItem } from './storm-winder.ts';
import { asceticItem } from './ascetic-headdress.ts';
import { sentinelItem } from './sentinel-rig.ts';
import { zipItem } from './zipcaster.ts';
import { atlasItem } from './atlas-stone.ts';
import { cloudItem } from './cloudfront.ts';
import { compassItem } from './architects-compass-find.ts';

// Each droppable piece's maker: the found piece (not a forged copy), keyed by relic-drops.ts RELIC_DROP_FIELDS.
const RAW_DROP_MAKERS = Object.freeze({
  moonbeam: (save) => moonbeamItem(save, false), greatbow: (save) => greatbowItem(save, false), driversWhip: (save) => whipItem(save, false),
  plagueMines: (save) => minesItem(save, false), nunchaku: (save) => nunchakuItem(save, false), bendersGourd: (save) => gourdItem(save, false),
  skyHammer: (save) => skyHammerItem(save, 0), stormWinder: (save) => stormWinderItem(save, 0), asceticHeaddress: (save) => asceticItem(save, 0),
  sentinelRig: (save) => sentinelItem(save, 0), zipcaster: (save) => zipItem(save, 0), atlasStone: (save) => atlasItem(save, 0), cloudfront: (save) => cloudItem(save, 0), architectsCompass: (save) => compassItem(save, false),
});

// (2026-12-24, RELIC_POWER) every maker's piece at today's useful power: the best piece held in its slot (or her level) plus its own margin.
const useful = (makers) => Object.freeze(Object.fromEntries(Object.entries(makers).map(([k, make]) => [k, (save) => usefulRelicItem(save, make(save))])));
export const RELIC_DROP_MAKERS = useful(RAW_DROP_MAKERS);

// Every relic a trader sells or a kill finds (relic-trade.ts RELIC_TRADE.relics): the drops' makers and the paired finds' four.
export const RELIC_TRADE_MAKERS = useful({
  ...RAW_DROP_MAKERS,
  trephiningBlade: (save) => bladeItem(save, false), injector: (save) => injectorItem(save, false),
  rampartStaff: (save) => rampartItem(save, false), skullClamp: (save) => clampItem(save, false),
});

// A rewarded kill, before its relic drop (game.ts defeatEnemy): a relic not owned yet may drop (relic-trade.ts RELIC_FINDS, its own
// seeded stream and pity counter), shaped as a relic drop from the foe's threat, and marked found. Returns the find or null; a
// kill that finds one rolls no copy as well.
export function relicFindOnKill(game, e, store) {
  const save = game?.save, cls = relicDropClass(e); if (!save || !cls || cls === 'ordinary') return null;
  const ring = Number.isFinite(Number(e.threatRing)) ? Number(e.threatRing) : Math.floor(Math.hypot(Number(game.rx) || 0, Number(game.ry) || 0));
  const floor = game.area === 'dungeon' ? Math.max(0, Number(game.map?.deepFloor) || 0) : 0, key = `${game.areaId()}:${e.id}:${save.dropCounter}`;
  const hit = rollRelicFind(save, { cls, key }, RELIC_TRADE_MAKERS); if (!hit) return null;
  const points = relicThreatPoints(ring, floor), item = shapeRelicDrop(RELIC_TRADE_MAKERS[hit.id](save), cls, points, rng(`${save.seed}:${RELIC_FINDS.stream}:shape:${key}`), save.relicTrade.found, 'find');
  markRelicFound(save, hit.id);
  const r = typeof store === 'function' ? store(item) : null, stored = r?.stored !== false;
  const detail = `${relicDropDetail(item, stored)} · new: forge or find more of it now`;
  (game.questNotices ||= []).push({ title: RELIC_FINDS.banner, detail, kind: 'discovery relic' });
  return { item, id: hit.id, cls, points, pity: hit.pity, stored, detail };
}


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
