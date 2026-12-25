// The Rampart Staff's acquisition (as the Trephining Blade's reliquary): one deterministic find a world on unvisited ground, a fallen
// watch-wall: a short run of toppled wall with a broken watch-post, the staff lying across the rubble where its keeper fell. Taking
// it gives the staff and opens its forge recipe. This module appends one object after terrain generation; it never edits tiles,
// regenerates a section or grants gear on load.
//
// WHERE: candidates on a square ring `ring.min`..`ring.max` sections out (its own key, `rampart-wall-find:v1`, so no other find's roll
// moves); the first unexplored candidate is chosen, and the wall is laid only on a section seen for the first time (no atlas entry),
// so ground already seen never gains it; a section that cannot host it (no reachable open tile, a settlement) passes it on.
// Phase 2 (the Skull Clamp): the Clamp gets its own find on its own key, at least `apart` sections from this one, and each find then
// gives a lead toward the other while that one waits (leads.ts, a new rumour kind), as the Blade and the Injector do. `apart` is
// recorded here so the Clamp's rule reads it.
import { homePass, registerFindObject } from './relic-hunter.js?v=r1433-f83246364211'; // re-homing's pass-on (2026-12-21)
import { hashSeed } from './random.js?v=r1433-f83246364211';
import { FIND_PLACE, reachableFindTile, settleFindSpot } from './landscape.js?v=r1433-f83246364211';
import { ensureRampartStaff, RAMPART_ITEM } from './items.js?v=r1433-f83246364211';

export const RAMPART_FIND = Object.freeze({
  v: 1,
  key: 'rampart-wall-find:v1', // its own key: no other find's roll moves
  ring: Object.freeze({ min: 20, max: 40 }),
  apart: 12, // phase 2: the Skull Clamp's site is never within this many sections (Chebyshev) of this one
  tries: 64,
  scent: 1,
  away: 5,
  edge: 2,
  name: 'Fallen watch-wall',
  opened: 'Fallen watch-wall (searched)',
});
// Forged copies at Sela's forge, at the price of the other once-a-world weapons.
export const RAMPART_RECIPE = Object.freeze({ cinderIron: 12, lumenDust: 10 });
const plain = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const record = (save) => { const value = plain(save?.rampartStaff) && save.rampartStaff.v === 1 ? save.rampartStaff : ensureRampartStaff(save); return value?.v === 1 ? value : null; };

export function rampartItem(save, forged = false) {
  const level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + 2, n = forged ? record(save)?.forged || 0 : 0;
  return { id: forged ? `${RAMPART_ITEM.key}-forged-${n}` : RAMPART_ITEM.key, name: RAMPART_ITEM.name, slot: 'primary', power, basePower: power, upgradeRank: 0, property: RAMPART_ITEM.property, tier: 'rare', affixes: [] };
}
export const rampartRecipeOpen = (save) => record(save)?.unlocked === true;
export function forgeRampart(save, store) {
  const R = RAMPART_RECIPE, materials = (save.materials ||= {}), iron = Math.max(0, Number(materials.cinderIron) || 0), dust = Math.max(0, Number(materials.lumenDust) || 0);
  if (!rampartRecipeOpen(save)) return { ok: false, message: `Find the ${RAMPART_ITEM.name} at the fallen watch-wall before forging copies.` };
  if (iron < R.cinderIron || dust < R.lumenDust) return { ok: false, message: `A ${RAMPART_ITEM.name} needs ${R.cinderIron} cinder iron and ${R.lumenDust} lumen dust (you have ${iron} and ${dust}).` };
  const state = record(save); state.forged += 1; const item = rampartItem(save, true);
  if (typeof store === 'function' && store(item) === false) { state.forged -= 1; return { ok: false, message: 'Your pack is full.' }; }
  materials.cinderIron = iron - R.cinderIron; materials.lumenDust = dust - R.lumenDust;
  return { ok: true, item, message: `Forged a ${RAMPART_ITEM.name} for ${R.cinderIron} cinder iron and ${R.lumenDust} lumen dust. It is in your pack.` };
}

export function rampartFindCandidate(seed, i) {
  const h = hashSeed(`${seed}:${RAMPART_FIND.key}:${i}`), R = RAMPART_FIND.ring, d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}
export function chooseRampartFind(save, from = 0) {
  const state = record(save); if (!state || state.v !== 1) return null;
  if (state.find && from <= state.find.i) return state.find;
  const explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + RAMPART_FIND.tries; i++) {
    const at = rampartFindCandidate(save.seed, i);
    if (!explored[`${at.rx},${at.ry}`]) return (state.find = { v: RAMPART_FIND.v, i, rx: at.rx, ry: at.ry, state: 'waiting' });
  }
  return (state.find = null);
}

const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openTiles(map) { // the tiles the find's own rule allows, in map order
  const width = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, height = Math.floor(map.tiles.length / width), entry = map.entry || { x: width / 2, y: height / 2 }, E = RAMPART_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), spots = [];
  for (const tile of map.tiles) if (tile && !tile.blocked && !tile.environment && !tile.structure && !tile.chasm && !tile.elev && tile.x >= E && tile.y >= E && tile.x < width - E && tile.y < height - E && Math.hypot(tile.x - entry.x, tile.y - entry.y) >= RAMPART_FIND.away && !taken.has(`${tile.x},${tile.y}`) && !HAZARD.test(String(tile.kind))) spots.push(tile);
  return spots;
}
function openSpot(map, seed, rx, ry) { return reachableFindTile(map, openTiles(map), hashSeed(`${seed}:${RAMPART_FIND.key}-at:${rx},${ry}`)); }

export const rampartWallObject = (find) => ({
  id: `rampart-wall:${find.rx},${find.ry}`,
  kind: 'rampartWall',
  name: find.state === 'opened' ? RAMPART_FIND.opened : RAMPART_FIND.name,
  x: find.x,
  y: find.y,
  state: find.state === 'opened' ? 'opened' : 'closed',
  actions: find.state === 'opened' ? [] : ['open'],
  actionLabels: { open: `Take the ${RAMPART_ITEM.name}` },
});
export function layRampartFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const find = chooseRampartFind(save); if (!find || find.rx !== rx || find.ry !== ry || find.home?.in) return null; /* phase 2: one kept in a crossing is laid there (treasure-annex.ts) */
  if (!Number.isFinite(find.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { if (!homePass(save, find, 'rampartStaff')) chooseRampartFind(save, find.i + 1); return null; } /* a re-homed site passes on round its new place (relic-hunter.ts RELIC_LEADS.rehome) */
    find.x = at.x; find.y = at.y; find.place = FIND_PLACE.v;
  } else if (!(find.place >= FIND_PLACE.v)) settleFindSpot(map, find, openTiles(map));
  if (map.objects?.some((o) => o.kind === 'rampartWall')) return null;
  const object = rampartWallObject(find); (map.objects ||= []).push(object); return object;
}
export function rampartScent(save, rx, ry) {
  const find = save?.rampartStaff?.v === 1 ? save.rampartStaff.find : null; if (!find || find.state !== 'waiting') return null;
  const dx = find.rx - rx, dy = find.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > RAMPART_FIND.scent) return null;
  const direction = `${dy < 0 ? 'north' : dy > 0 ? 'south' : ''}${dx > 0 ? 'east' : dx < 0 ? 'west' : ''}`;
  return `A fallen watch-wall nearby: ${direction}, one section away.`;
}
export function openRampartWall(save, object, store) {
  const state = record(save), find = state?.find;
  const canonical = object?.kind === 'rampartWall' && !!find && object.id === `rampart-wall:${find.rx},${find.ry}` && Number.isFinite(find.x) && Number.isFinite(find.y) && object.x === find.x && object.y === find.y;
  if (!canonical) return { ok: false, first: false, message: 'Nothing here to take.' };
  if (find.state === 'opened') { Object.assign(object, { state: 'opened', actions: [], name: RAMPART_FIND.opened }); return { ok: true, first: false, message: `The ${RAMPART_ITEM.name} has already been taken.` }; }
  if (find.state !== 'waiting') return { ok: false, first: false, message: 'Nothing here to take.' };
  const staff = rampartItem(save, false);
  if (typeof store === 'function' && store(staff) === false) return { ok: false, first: false, message: `Your pack is full: make room to take the ${RAMPART_ITEM.name}.` };
  Object.assign(object, { state: 'opened', actions: [], name: RAMPART_FIND.opened });
  find.state = 'opened'; state.unlocked = true;
  return { ok: true, first: true, item: staff, message: `The ${RAMPART_ITEM.name} is in your pack: its keeper's staff, iron-shod at both ends. Forge copies at Sela's forge for ${RAMPART_RECIPE.cinderIron} cinder iron and ${RAMPART_RECIPE.lumenDust} lumen dust.` };
}
registerFindObject('rampartStaff', rampartWallObject); // phase 2: a treasure annex may keep it (relic-hunter.ts RELIC_LEADS.rehome.annexShare)
