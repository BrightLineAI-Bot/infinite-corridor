// The Architect's Compass's acquisition (as the Greatbow's): one deterministic cairn find on unvisited ground, then forged copies.
// Its own key (architects-compass-cairn-find:v1): placing it never moves or changes any other find, and ground already seen is never laid.
// This module appends one object after terrain generation; it never edits tiles, regenerates a section or grants gear on load.
import { homePass, registerFindObject } from './relic-hunter.js?v=r1442-62507ce56e49'; // re-homing's pass-on (2026-12-21)
import { hashSeed } from './random.js?v=r1442-62507ce56e49';
import { FIND_PLACE, reachableFindTile, settleFindSpot } from './landscape.js?v=r1442-62507ce56e49'; // where a find may stand (reachable ground)
import { ensureArchitectsCompass, COMPASS_ITEM } from './items.js?v=r1442-62507ce56e49';

export const COMPASS_FIND = Object.freeze({
  v: 1,
  key: 'architects-compass-cairn-find:v1',
  ring: Object.freeze({ min: 30, max: 46 }),
  tries: 64,
  scent: 1,
  away: 5,
  edge: 2,
  name: `${COMPASS_ITEM.name} cairn`,
  opened: `${COMPASS_ITEM.name} cairn (empty)`,
});

// Forged copies: the Greatbow's price (a rare weapon found once a world).
export const COMPASS_RECIPE = Object.freeze({ cinderIron: 12, lumenDust: 10 });
const plain = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const record = (save) => { const value = plain(save?.architectsCompass) && save.architectsCompass.v === 1 ? save.architectsCompass : ensureArchitectsCompass(save); return value?.v === 1 ? value : null; };

export function compassItem(save, forged = false) {
  const level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + 2, n = forged ? record(save)?.forged || 0 : 0;
  return { id: forged ? `${COMPASS_ITEM.key}-forged-${n}` : COMPASS_ITEM.key, name: COMPASS_ITEM.name, slot: 'primary', power, basePower: power, upgradeRank: 0, property: COMPASS_ITEM.property, tier: 'rare', affixes: [] };
}

export const compassRecipeOpen = (save) => record(save)?.unlocked === true;

export function forgeCompass(save, store) {
  const R = COMPASS_RECIPE, materials = (save.materials ||= {}), iron = Math.max(0, Number(materials.cinderIron) || 0), dust = Math.max(0, Number(materials.lumenDust) || 0);
  if (!compassRecipeOpen(save)) return { ok: false, message: `Find the ${COMPASS_ITEM.name} at its cairn before forging copies.` };
  if (iron < R.cinderIron || dust < R.lumenDust) return { ok: false, message: `An ${COMPASS_ITEM.name} needs ${R.cinderIron} cinder iron and ${R.lumenDust} lumen dust (you have ${iron} and ${dust}).` };
  const state = record(save); state.forged += 1; const item = compassItem(save, true);
  if (typeof store === 'function' && store(item) === false) { state.forged -= 1; return { ok: false, message: 'Your pack is full.' }; }
  materials.cinderIron = iron - R.cinderIron; materials.lumenDust = dust - R.lumenDust;
  return { ok: true, item, message: `Forged an ${COMPASS_ITEM.name} for ${R.cinderIron} cinder iron and ${R.lumenDust} lumen dust. It is in your pack.` };
}

export function compassFindCandidate(seed, i) {
  const h = hashSeed(`${seed}:${COMPASS_FIND.key}:${i}`), R = COMPASS_FIND.ring, d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}

export function chooseCompassFind(save, from = 0) {
  const state = record(save); if (!state || state.v !== 1) return null;
  if (state.find && from <= state.find.i) return state.find;
  const explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + COMPASS_FIND.tries; i++) {
    const at = compassFindCandidate(save.seed, i);
    if (!explored[`${at.rx},${at.ry}`]) return (state.find = { v: COMPASS_FIND.v, i, rx: at.rx, ry: at.ry, state: 'waiting' });
  }
  return (state.find = null);
}

const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openTiles(map) { // the tiles the find's own rule allows, in map order
  const width = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, height = Math.floor(map.tiles.length / width), entry = map.entry || { x: width / 2, y: height / 2 }, E = COMPASS_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), spots = [];
  for (const tile of map.tiles) if (tile && !tile.blocked && !tile.environment && !tile.structure && !tile.chasm && !tile.elev && tile.x >= E && tile.y >= E && tile.x < width - E && tile.y < height - E && Math.hypot(tile.x - entry.x, tile.y - entry.y) >= COMPASS_FIND.away && !taken.has(`${tile.x},${tile.y}`) && !HAZARD.test(String(tile.kind))) spots.push(tile);
  return spots;
}
// The find's tile (FIND_PLACE.v 2: reachable; landscape.ts reachableFindTile keeps the hash's own tile when it is).
function openSpot(map, seed, rx, ry) { return reachableFindTile(map, openTiles(map), hashSeed(`${seed}:${COMPASS_FIND.key}-at:${rx},${ry}`)); }

export const compassCairnObject = (find) => ({
  id: `compass-cairn:${find.rx},${find.ry}`,
  kind: 'compassCairn',
  name: find.state === 'opened' ? COMPASS_FIND.opened : COMPASS_FIND.name,
  x: find.x,
  y: find.y,
  state: find.state === 'opened' ? 'opened' : 'closed',
  actions: find.state === 'opened' ? [] : ['open'],
  actionLabels: { open: `Take the ${COMPASS_ITEM.name}` },
});

export function layCompassFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const find = chooseCompassFind(save); if (!find || find.rx !== rx || find.ry !== ry || find.home?.in) return null; /* phase 2: one kept in a crossing is laid there (treasure-annex.ts) */
  if (!Number.isFinite(find.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { if (!homePass(save, find, 'architectsCompass')) chooseCompassFind(save, find.i + 1); return null; } /* a re-homed site passes on round its new place (relic-hunter.ts RELIC_LEADS.rehome) */
    find.x = at.x; find.y = at.y; find.place = FIND_PLACE.v;
  } else if (!(find.place >= FIND_PLACE.v)) settleFindSpot(map, find, openTiles(map)); // laid before FIND_PLACE.v 2: a waiting find in a walled pocket moves once to reachable ground
  if (map.objects?.some((o) => o.kind === 'compassCairn')) return null;
  const object = compassCairnObject(find); (map.objects ||= []).push(object); return object;
}

export function compassScent(save, rx, ry) {
  const find = save?.architectsCompass?.v === 1 ? save.architectsCompass.find : null; if (!find || find.state !== 'waiting') return null; // told from the section alone, like every find's scent
  const dx = find.rx - rx, dy = find.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > COMPASS_FIND.scent) return null;
  const direction = `${dy < 0 ? 'north' : dy > 0 ? 'south' : ''}${dx > 0 ? 'east' : dx < 0 ? 'west' : ''}`;
  return `${COMPASS_ITEM.name} cairn nearby: ${direction}, one section away.`;
}

export function openCompassCairn(save, object, store) {
  const state = record(save), find = state?.find;
  const canonical = object?.kind === 'compassCairn' && !!find && object.id === `compass-cairn:${find.rx},${find.ry}` && Number.isFinite(find.x) && Number.isFinite(find.y) && object.x === find.x && object.y === find.y;
  if (!canonical) return { ok: false, first: false, message: 'Nothing here to take.' };
  if (find.state === 'opened') { Object.assign(object, { state: 'opened', actions: [], name: COMPASS_FIND.opened }); return { ok: true, first: false, message: `The ${COMPASS_ITEM.name} has already been taken.` }; }
  if (find.state !== 'waiting') return { ok: false, first: false, message: 'Nothing here to take.' };
  const item = compassItem(save, false);
  if (typeof store === 'function' && store(item) === false) return { ok: false, first: false, message: `Your pack is full: make room to take the ${COMPASS_ITEM.name}.` };
  Object.assign(object, { state: 'opened', actions: [], name: COMPASS_FIND.opened });
  find.state = 'opened'; state.unlocked = true;
  return { ok: true, first: true, item, message: `The ${COMPASS_ITEM.name} is in your pack. Forge copies for ${COMPASS_RECIPE.cinderIron} cinder iron and ${COMPASS_RECIPE.lumenDust} lumen dust.` };
}
registerFindObject('architectsCompass', compassCairnObject); // phase 2: a treasure annex may keep it (relic-hunter.ts RELIC_LEADS.rehome.annexShare)
