// The Greatbow's acquisition (as Moon Phase's and the Bender's Gourd's): one deterministic shrine find on unvisited ground, then forged copies.
// This module appends one object after terrain generation; it never edits tiles, regenerates a section or grants gear on load.
import { homePass, registerFindObject } from './relic-hunter.js?v=r1353-4cc28d0ef71e'; // re-homing's pass-on (2026-12-21)
import { hashSeed } from './random.js?v=r1353-4cc28d0ef71e';
import { FIND_PLACE, reachableFindTile, settleFindSpot } from './landscape.js?v=r1353-4cc28d0ef71e'; // where a find may stand (reachable ground)
import { ensureGreatbow, GREATBOW_ITEM } from './items.js?v=r1353-4cc28d0ef71e';

export const GREATBOW_FIND = Object.freeze({
  v: 1,
  key: 'greatbow-shrine-find:v1',
  ring: Object.freeze({ min: 36, max: 52 }),
  tries: 64,
  scent: 1,
  away: 5,
  edge: 2,
  name: `${GREATBOW_ITEM.name} shrine`,
  opened: `${GREATBOW_ITEM.name} shrine (empty)`,
});

// Forged copies: the same price as Moon Phase's (a rare weapon found once a world).
export const GREATBOW_RECIPE = Object.freeze({ cinderIron: 12, lumenDust: 10 });
const plain = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const record = (save) => { const value = plain(save?.greatbow) && save.greatbow.v === 1 ? save.greatbow : ensureGreatbow(save); return value?.v === 1 ? value : null; };

export function greatbowItem(save, forged = false) {
  const level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + 2, n = forged ? record(save)?.forged || 0 : 0;
  return { id: forged ? `${GREATBOW_ITEM.key}-forged-${n}` : GREATBOW_ITEM.key, name: GREATBOW_ITEM.name, slot: 'primary', power, basePower: power, upgradeRank: 0, property: GREATBOW_ITEM.property, tier: 'rare', affixes: [] };
}

export const greatbowRecipeOpen = (save) => record(save)?.unlocked === true;

export function forgeGreatbow(save, store) {
  const R = GREATBOW_RECIPE, materials = (save.materials ||= {}), iron = Math.max(0, Number(materials.cinderIron) || 0), dust = Math.max(0, Number(materials.lumenDust) || 0);
  if (!greatbowRecipeOpen(save)) return { ok: false, message: `Find the ${GREATBOW_ITEM.name} at its shrine before forging copies.` };
  if (iron < R.cinderIron || dust < R.lumenDust) return { ok: false, message: `A ${GREATBOW_ITEM.name} needs ${R.cinderIron} cinder iron and ${R.lumenDust} lumen dust (you have ${iron} and ${dust}).` };
  const state = record(save); state.forged += 1; const item = greatbowItem(save, true);
  if (typeof store === 'function' && store(item) === false) { state.forged -= 1; return { ok: false, message: 'Your pack is full.' }; }
  materials.cinderIron = iron - R.cinderIron; materials.lumenDust = dust - R.lumenDust;
  return { ok: true, item, message: `Forged a ${GREATBOW_ITEM.name} for ${R.cinderIron} cinder iron and ${R.lumenDust} lumen dust. It is in your pack.` };
}

export function greatbowFindCandidate(seed, i) {
  const h = hashSeed(`${seed}:${GREATBOW_FIND.key}:${i}`), R = GREATBOW_FIND.ring, d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}

export function chooseGreatbowFind(save, from = 0) {
  const state = record(save); if (!state || state.v !== 1) return null;
  if (state.find && from <= state.find.i) return state.find;
  const explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + GREATBOW_FIND.tries; i++) {
    const at = greatbowFindCandidate(save.seed, i);
    if (!explored[`${at.rx},${at.ry}`]) return (state.find = { v: GREATBOW_FIND.v, i, rx: at.rx, ry: at.ry, state: 'waiting' });
  }
  return (state.find = null);
}

const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openTiles(map) { // the tiles the find's own rule allows, in map order
  const width = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, height = Math.floor(map.tiles.length / width), entry = map.entry || { x: width / 2, y: height / 2 }, E = GREATBOW_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), spots = [];
  for (const tile of map.tiles) if (tile && !tile.blocked && !tile.environment && !tile.structure && !tile.chasm && !tile.elev && tile.x >= E && tile.y >= E && tile.x < width - E && tile.y < height - E && Math.hypot(tile.x - entry.x, tile.y - entry.y) >= GREATBOW_FIND.away && !taken.has(`${tile.x},${tile.y}`) && !HAZARD.test(String(tile.kind))) spots.push(tile);
  return spots;
}
// The find's tile (FIND_PLACE.v 2: reachable; landscape.ts reachableFindTile keeps the hash's own tile when it is).
function openSpot(map, seed, rx, ry) { return reachableFindTile(map, openTiles(map), hashSeed(`${seed}:${GREATBOW_FIND.key}-at:${rx},${ry}`)); }

export const greatbowShrineObject = (find) => ({
  id: `greatbow-shrine:${find.rx},${find.ry}`,
  kind: 'greatbowShrine',
  name: find.state === 'opened' ? GREATBOW_FIND.opened : GREATBOW_FIND.name,
  x: find.x,
  y: find.y,
  state: find.state === 'opened' ? 'opened' : 'closed',
  actions: find.state === 'opened' ? [] : ['open'],
  actionLabels: { open: `Take the ${GREATBOW_ITEM.name}` },
});

export function layGreatbowFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const find = chooseGreatbowFind(save); if (!find || find.rx !== rx || find.ry !== ry || find.home?.in) return null; /* phase 2: one kept in a crossing is laid there (treasure-annex.ts) */
  if (!Number.isFinite(find.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { if (!homePass(save, find, 'greatbow')) chooseGreatbowFind(save, find.i + 1); return null; } /* a re-homed site passes on round its new place (relic-hunter.ts RELIC_LEADS.rehome) */
    find.x = at.x; find.y = at.y; find.place = FIND_PLACE.v;
  } else if (!(find.place >= FIND_PLACE.v)) settleFindSpot(map, find, openTiles(map)); // laid before FIND_PLACE.v 2: a waiting find in a walled pocket moves once to reachable ground
  if (map.objects?.some((o) => o.kind === 'greatbowShrine')) return null;
  const object = greatbowShrineObject(find); (map.objects ||= []).push(object); return object;
}

export function greatbowScent(save, rx, ry) {
  const find = save?.greatbow?.v === 1 ? save.greatbow.find : null; if (!find || find.state !== 'waiting') return null; // told from the section alone, like every find's scent
  const dx = find.rx - rx, dy = find.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > GREATBOW_FIND.scent) return null;
  const direction = `${dy < 0 ? 'north' : dy > 0 ? 'south' : ''}${dx > 0 ? 'east' : dx < 0 ? 'west' : ''}`;
  return `${GREATBOW_ITEM.name} shrine nearby: ${direction}, one section away.`;
}

export function openGreatbowShrine(save, object, store) {
  const state = record(save), find = state?.find;
  const canonical = object?.kind === 'greatbowShrine' && !!find && object.id === `greatbow-shrine:${find.rx},${find.ry}` && Number.isFinite(find.x) && Number.isFinite(find.y) && object.x === find.x && object.y === find.y;
  if (!canonical) return { ok: false, first: false, message: 'Nothing here to take.' };
  if (find.state === 'opened') { Object.assign(object, { state: 'opened', actions: [], name: GREATBOW_FIND.opened }); return { ok: true, first: false, message: `The ${GREATBOW_ITEM.name} has already been taken.` }; }
  if (find.state !== 'waiting') return { ok: false, first: false, message: 'Nothing here to take.' };
  const item = greatbowItem(save, false);
  if (typeof store === 'function' && store(item) === false) return { ok: false, first: false, message: `Your pack is full: make room to take the ${GREATBOW_ITEM.name}.` };
  Object.assign(object, { state: 'opened', actions: [], name: GREATBOW_FIND.opened });
  find.state = 'opened'; state.unlocked = true;
  return { ok: true, first: true, item, message: `The ${GREATBOW_ITEM.name} is in your pack. Forge copies for ${GREATBOW_RECIPE.cinderIron} cinder iron and ${GREATBOW_RECIPE.lumenDust} lumen dust.` };
}
registerFindObject('greatbow', greatbowShrineObject); // phase 2: a treasure annex may keep it (relic-hunter.ts RELIC_LEADS.rehome.annexShare)
