// The Trephining Blade's acquisition (as the Greatbow's): one deterministic shrine find a world on unvisited ground, which gives the
// Blade and opens its forge recipe. (Tim, 2026-12-18: the Injector has its own find, injector-find.ts; a journey whose reliquary
// gave both before the split keeps both.)
// This module appends one object after terrain generation; it never edits tiles, regenerates a section or grants gear on load.
import { homePass, registerFindObject } from './relic-hunter.js?v=r1373-7d14ea6f7d4c'; // re-homing's pass-on (2026-12-21)
import { hashSeed } from './random.js?v=r1373-7d14ea6f7d4c';
import { FIND_PLACE, reachableFindTile, settleFindSpot } from './landscape.js?v=r1373-7d14ea6f7d4c'; // where a find may stand (reachable ground)
import { ensureTrephiningBlade, TREPHINING_ITEM, INJECTOR_ITEM } from './items.js?v=r1373-7d14ea6f7d4c';

export const BLADE_FIND = Object.freeze({
  v: 1,
  key: 'trephining-shrine-find:v1', // its own key: no other find's roll moves
  ring: Object.freeze({ min: 28, max: 44 }),
  tries: 64,
  scent: 1,
  away: 5,
  edge: 2,
  name: 'Bloodletter\'s reliquary',
  opened: 'Bloodletter\'s reliquary (empty)',
});

// Forged copies: the Blade at the Greatbow's price (a rare weapon found once a world); the Injector, a tool, for less.
export const BLADE_RECIPE = Object.freeze({ cinderIron: 12, lumenDust: 10 });
export const INJECTOR_RECIPE = Object.freeze({ cinderIron: 8, lumenDust: 6 });
const plain = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const record = (save) => { const value = plain(save?.trephiningBlade) && save.trephiningBlade.v === 1 ? save.trephiningBlade : ensureTrephiningBlade(save); return value?.v === 1 ? value : null; };

export function bladeItem(save, forged = false) {
  const level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + 2, n = forged ? record(save)?.forged || 0 : 0;
  return { id: forged ? `${TREPHINING_ITEM.key}-forged-${n}` : TREPHINING_ITEM.key, name: TREPHINING_ITEM.name, slot: 'primary', power, basePower: power, upgradeRank: 0, property: TREPHINING_ITEM.property, tier: 'rare', affixes: [] };
}
export function injectorItem(save, forged = false) {
  const level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + 1, n = forged ? record(save)?.injectorForged || 0 : 0;
  return { id: forged ? `${INJECTOR_ITEM.key}-forged-${n}` : INJECTOR_ITEM.key, name: INJECTOR_ITEM.name, slot: 'secondary', power, basePower: power, upgradeRank: 0, property: INJECTOR_ITEM.property, tier: 'rare', affixes: [] };
}

export const bladeRecipeOpen = (save) => record(save)?.unlocked === true;
const injectorOpen = (save) => record(save)?.injectorUnlocked === true; // injector-find.ts injectorRecipeOpen

function forgeOne(save, store, R, itemOf, counter, label, open = bladeRecipeOpen, where = 'at the bloodletter\'s reliquary') {
  const materials = (save.materials ||= {}), iron = Math.max(0, Number(materials.cinderIron) || 0), dust = Math.max(0, Number(materials.lumenDust) || 0);
  if (!open(save)) return { ok: false, message: `Find the ${label} ${where} before forging copies.` };
  if (iron < R.cinderIron || dust < R.lumenDust) return { ok: false, message: `A ${label} needs ${R.cinderIron} cinder iron and ${R.lumenDust} lumen dust (you have ${iron} and ${dust}).` };
  const state = record(save); state[counter] += 1; const item = itemOf(save, true);
  if (typeof store === 'function' && store(item) === false) { state[counter] -= 1; return { ok: false, message: 'Your pack is full.' }; }
  materials.cinderIron = iron - R.cinderIron; materials.lumenDust = dust - R.lumenDust;
  return { ok: true, item, message: `Forged a ${label} for ${R.cinderIron} cinder iron and ${R.lumenDust} lumen dust. It is in your pack.` };
}
export const forgeBlade = (save, store) => forgeOne(save, store, BLADE_RECIPE, bladeItem, 'forged', TREPHINING_ITEM.name);
export const forgeInjector = (save, store) => forgeOne(save, store, INJECTOR_RECIPE, injectorItem, 'injectorForged', INJECTOR_ITEM.name, injectorOpen, 'in the overturned infirmary cart');

export function bladeFindCandidate(seed, i) {
  const h = hashSeed(`${seed}:${BLADE_FIND.key}:${i}`), R = BLADE_FIND.ring, d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}

export function chooseBladeFind(save, from = 0) {
  const state = record(save); if (!state || state.v !== 1) return null;
  if (state.find && from <= state.find.i) return state.find;
  const explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + BLADE_FIND.tries; i++) {
    const at = bladeFindCandidate(save.seed, i);
    if (!explored[`${at.rx},${at.ry}`]) return (state.find = { v: BLADE_FIND.v, i, rx: at.rx, ry: at.ry, state: 'waiting' });
  }
  return (state.find = null);
}

const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openTiles(map) { // the tiles the find's own rule allows, in map order
  const width = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, height = Math.floor(map.tiles.length / width), entry = map.entry || { x: width / 2, y: height / 2 }, E = BLADE_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), spots = [];
  for (const tile of map.tiles) if (tile && !tile.blocked && !tile.environment && !tile.structure && !tile.chasm && !tile.elev && tile.x >= E && tile.y >= E && tile.x < width - E && tile.y < height - E && Math.hypot(tile.x - entry.x, tile.y - entry.y) >= BLADE_FIND.away && !taken.has(`${tile.x},${tile.y}`) && !HAZARD.test(String(tile.kind))) spots.push(tile);
  return spots;
}
// The find's tile (FIND_PLACE.v 2: reachable; landscape.ts reachableFindTile keeps the hash's own tile when it is).
function openSpot(map, seed, rx, ry) { return reachableFindTile(map, openTiles(map), hashSeed(`${seed}:${BLADE_FIND.key}-at:${rx},${ry}`)); }

export const bladeShrineObject = (find) => ({
  id: `blade-shrine:${find.rx},${find.ry}`,
  kind: 'bladeShrine',
  name: find.state === 'opened' ? BLADE_FIND.opened : BLADE_FIND.name,
  x: find.x,
  y: find.y,
  state: find.state === 'opened' ? 'opened' : 'closed',
  actions: find.state === 'opened' ? [] : ['open'],
  actionLabels: { open: `Take the ${TREPHINING_ITEM.name}` },
});

export function layBladeFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const find = chooseBladeFind(save); if (!find || find.rx !== rx || find.ry !== ry || find.home?.in) return null; /* phase 2: one kept in a crossing is laid there (treasure-annex.ts) */
  if (!Number.isFinite(find.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { if (!homePass(save, find, 'trephiningBlade')) chooseBladeFind(save, find.i + 1); return null; } /* a re-homed site passes on round its new place (relic-hunter.ts RELIC_LEADS.rehome) */
    find.x = at.x; find.y = at.y; find.place = FIND_PLACE.v;
  } else if (!(find.place >= FIND_PLACE.v)) settleFindSpot(map, find, openTiles(map)); // laid before FIND_PLACE.v 2: a waiting find in a walled pocket moves once to reachable ground
  if (map.objects?.some((o) => o.kind === 'bladeShrine')) return null;
  const object = bladeShrineObject(find); (map.objects ||= []).push(object); return object;
}

export function bladeScent(save, rx, ry) {
  const find = save?.trephiningBlade?.v === 1 ? save.trephiningBlade.find : null; if (!find || find.state !== 'waiting') return null; // told from the section alone, like every find's scent
  const dx = find.rx - rx, dy = find.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > BLADE_FIND.scent) return null;
  const direction = `${dy < 0 ? 'north' : dy > 0 ? 'south' : ''}${dx > 0 ? 'east' : dx < 0 ? 'west' : ''}`;
  return `A bloodletter's reliquary nearby: ${direction}, one section away.`;
}

export function openBladeShrine(save, object, store) {
  const state = record(save), find = state?.find;
  const canonical = object?.kind === 'bladeShrine' && !!find && object.id === `blade-shrine:${find.rx},${find.ry}` && Number.isFinite(find.x) && Number.isFinite(find.y) && object.x === find.x && object.y === find.y;
  if (!canonical) return { ok: false, first: false, message: 'Nothing here to take.' };
  if (find.state === 'opened') { Object.assign(object, { state: 'opened', actions: [], name: BLADE_FIND.opened }); return { ok: true, first: false, message: `The ${TREPHINING_ITEM.name} has already been taken.` }; }
  if (find.state !== 'waiting') return { ok: false, first: false, message: 'Nothing here to take.' };
  const blade = bladeItem(save, false);
  if (typeof store === 'function' && store(blade) === false) return { ok: false, first: false, message: `Your pack is full: make room to take the ${TREPHINING_ITEM.name}.` };
  Object.assign(object, { state: 'opened', actions: [], name: BLADE_FIND.opened });
  find.state = 'opened'; state.unlocked = true;
  return { ok: true, first: true, item: blade, message: `The ${TREPHINING_ITEM.name} is in your pack. Forge copies at Sela's forge for ${BLADE_RECIPE.cinderIron} cinder iron and ${BLADE_RECIPE.lumenDust} lumen dust.` };
}
registerFindObject('trephiningBlade', bladeShrineObject); // phase 2: a treasure annex may keep it (relic-hunter.ts RELIC_LEADS.rehome.annexShare)
