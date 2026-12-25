// Moonbeam's prototype acquisition: one deterministic rare shrine find on unvisited ground, then forgeable copies.
// This module appends one object after terrain generation; it never edits tiles or regenerates a section. The shrine never
// grants gear on load; the one exception is the one-time Moon Phase gift (giftMoonPhase, below), which the production start runs.
import { homePass, registerFindObject } from './relic-hunter.js?v=r1441-7a8e23b33a63'; // re-homing's pass-on (2026-12-21)
import { hashSeed } from './random.js?v=r1441-7a8e23b33a63';
import { FIND_PLACE, reachableFindTile, settleFindSpot } from './landscape.js?v=r1441-7a8e23b33a63'; // where a find may stand (reachable ground)
import { ensureMoonbeam, ensureMoonPhaseGift, isMoonbeam, MOONBEAM_GIFT, MOONBEAM_ITEM } from './items.js?v=r1441-7a8e23b33a63';
import { normalizeSockets } from './glyphs.js?v=r1441-7a8e23b33a63';

export const MOONBEAM_FIND = Object.freeze({
  v: 1,
  key: 'moonbeam-shrine-find:v1',
  ring: Object.freeze({ min: 32, max: 48 }),
  tries: 64,
  scent: 1,
  away: 5,
  edge: 2,
  name: 'Moon Phase shrine',
  opened: 'Moon Phase shrine (empty)',
});

export const MOONBEAM_RECIPE = Object.freeze({ cinderIron: 12, lumenDust: 10 });
const plain = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const record = (save) => { const value = plain(save?.moonbeam) && save.moonbeam.v === 1 ? save.moonbeam : ensureMoonbeam(save); return value?.v === 1 ? value : null; };

export function moonbeamItem(save, forged = false) {
  const level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + 2, n = forged ? record(save)?.forged || 0 : 0;
  return { id: forged ? `${MOONBEAM_ITEM.key}-forged-${n}` : MOONBEAM_ITEM.key, name: MOONBEAM_ITEM.name, slot: 'primary', power, basePower: power, upgradeRank: 0, property: MOONBEAM_ITEM.property, tier: 'rare', affixes: [] };
}

export const moonbeamRecipeOpen = (save) => record(save)?.unlocked === true;

export function forgeMoonbeam(save, store) {
  const R = MOONBEAM_RECIPE, materials = (save.materials ||= {}), iron = Math.max(0, Number(materials.cinderIron) || 0), dust = Math.max(0, Number(materials.lumenDust) || 0);
  if (!moonbeamRecipeOpen(save)) return { ok: false, message: 'Find Moon Phase at its shrine before forging copies.' };
  if (iron < R.cinderIron || dust < R.lumenDust) return { ok: false, message: `Moon Phase requires ${R.cinderIron} cinder iron and ${R.lumenDust} lumen dust (you have ${iron} and ${dust}).` };
  const state = record(save); state.forged += 1; const item = moonbeamItem(save, true);
  if (typeof store === 'function' && store(item) === false) { state.forged -= 1; return { ok: false, message: 'Your pack is full.' }; }
  materials.cinderIron = iron - R.cinderIron; materials.lumenDust = dust - R.lumenDust;
  return { ok: true, item, message: `Forged Moon Phase for ${R.cinderIron} cinder iron and ${R.lumenDust} lumen dust. It is in your pack.` };
}

export function moonbeamFindCandidate(seed, i) {
  const h = hashSeed(`${seed}:${MOONBEAM_FIND.key}:${i}`), R = MOONBEAM_FIND.ring, d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}

export function chooseMoonbeamFind(save, from = 0) {
  const state = record(save); if (!state || state.v !== 1) return null;
  if (state.find && from <= state.find.i) return state.find;
  const explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + MOONBEAM_FIND.tries; i++) {
    const at = moonbeamFindCandidate(save.seed, i);
    if (!explored[`${at.rx},${at.ry}`]) return (state.find = { v: MOONBEAM_FIND.v, i, rx: at.rx, ry: at.ry, state: 'waiting' });
  }
  return (state.find = null);
}

const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openTiles(map) { // the tiles the find's own rule allows, in map order
  const width = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, height = Math.floor(map.tiles.length / width), entry = map.entry || { x: width / 2, y: height / 2 }, E = MOONBEAM_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), spots = [];
  for (const tile of map.tiles) if (tile && !tile.blocked && !tile.environment && !tile.structure && !tile.chasm && !tile.elev && tile.x >= E && tile.y >= E && tile.x < width - E && tile.y < height - E && Math.hypot(tile.x - entry.x, tile.y - entry.y) >= MOONBEAM_FIND.away && !taken.has(`${tile.x},${tile.y}`) && !HAZARD.test(String(tile.kind))) spots.push(tile);
  return spots;
}
// The find's tile (FIND_PLACE.v 2: reachable; landscape.ts reachableFindTile keeps the hash's own tile when it is).
function openSpot(map, seed, rx, ry) { return reachableFindTile(map, openTiles(map), hashSeed(`${seed}:${MOONBEAM_FIND.key}-at:${rx},${ry}`)); }

export const moonbeamShrineObject = (find) => ({
  id: `moonbeam-shrine:${find.rx},${find.ry}`,
  kind: 'moonbeamShrine',
  name: find.state === 'opened' ? MOONBEAM_FIND.opened : MOONBEAM_FIND.name,
  x: find.x,
  y: find.y,
  state: find.state === 'opened' ? 'opened' : 'closed',
  actions: find.state === 'opened' ? [] : ['open'],
  actionLabels: { open: 'Take Moon Phase' },
});

export function layMoonbeamFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const find = chooseMoonbeamFind(save); if (!find || find.rx !== rx || find.ry !== ry || find.home?.in) return null; /* phase 2: one kept in a crossing is laid there (treasure-annex.ts) */
  if (!Number.isFinite(find.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { if (!homePass(save, find, 'moonbeam')) chooseMoonbeamFind(save, find.i + 1); return null; } /* a re-homed site passes on round its new place (relic-hunter.ts RELIC_LEADS.rehome) */
    find.x = at.x; find.y = at.y; find.place = FIND_PLACE.v;
  } else if (!(find.place >= FIND_PLACE.v)) settleFindSpot(map, find, openTiles(map)); // laid before FIND_PLACE.v 2: a waiting find in a walled pocket moves once to reachable ground
  if (map.objects?.some((o) => o.kind === 'moonbeamShrine')) return null;
  const object = moonbeamShrineObject(find); (map.objects ||= []).push(object); return object;
}

export function moonbeamScent(save, rx, ry) {
  const find = save?.moonbeam?.v === 1 ? save.moonbeam.find : null; if (!find || find.state !== 'waiting') return null; // from the section alone, as every other find's scent: told before the shrine's section is first loaded
  const dx = find.rx - rx, dy = find.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > MOONBEAM_FIND.scent) return null;
  const direction = `${dy < 0 ? 'north' : dy > 0 ? 'south' : ''}${dx > 0 ? 'east' : dx < 0 ? 'west' : ''}`;
  return `Moon Phase shrine nearby: ${direction}, one section away.`;
}

export function openMoonbeamShrine(save, object, store) {
  const state = record(save), find = state?.find;
  const canonical = object?.kind === 'moonbeamShrine' && !!find && object.id === `moonbeam-shrine:${find.rx},${find.ry}` && Number.isFinite(find.x) && Number.isFinite(find.y) && object.x === find.x && object.y === find.y;
  if (!canonical) return { ok: false, first: false, message: 'Nothing here to take.' };
  if (find.state === 'opened') { Object.assign(object, { state: 'opened', actions: [], name: MOONBEAM_FIND.opened }); return { ok: true, first: false, message: 'Moon Phase has already been taken.' }; }
  if (find.state !== 'waiting') return { ok: false, first: false, message: 'Nothing here to take.' };
  const item = moonbeamItem(save, false);
  if (typeof store === 'function' && store(item) === false) return { ok: false, first: false, message: 'Your pack is full: make room to take Moon Phase.' };
  Object.assign(object, { state: 'opened', actions: [], name: MOONBEAM_FIND.opened });
  find.state = 'opened'; state.unlocked = true;
  return { ok: true, first: true, item, message: `Moon Phase is in your pack. Forge copies for ${MOONBEAM_RECIPE.cinderIron} cinder iron and ${MOONBEAM_RECIPE.lumenDust} lumen dust.` };
}

// The Moon Phase gift (Tim, 2026-12-09: "give everyone in the game a free Moon Phase"; items.ts MOONBEAM_GIFT). Once per journey:
// an ordinary, un-awakened Moon Phase at the level a shrine find has (moonbeamItem, upgrade rank 0, no awakening) goes into the
// pack. It is never equipped and the current weapon is never changed. A journey that already holds one (equipped, in the pack,
// in a build preset's gear or in the sling) is only marked 'owned': a second ordinary copy would be a spare the game salvages.
// A full pack still takes it (as the Aether Orrery's re-gift does), so nothing is salvaged for room and the gift is never lost;
// the record is written in the same step as the push. The shrine is left as it was: it is still found in the world, gives its
// own copy and unlocks forging. Pure on the save; main.ts calls it through Game.giftMoonPhase for production journeys only,
// so Proving Ground scratch and handoff saves (which build their Games directly) never receive it.
// Returns null when already settled, else { given, item, message }.
const GIFT_STORES = ['equipment', 'inventory', 'presetGear', 'sling'];
export function holdsMoonPhase(save) {
  const stack = GIFT_STORES.map((k) => save?.[k]);
  for (let n = 0; stack.length && n < 4096; n++) {
    const o = stack.pop(); if (!o || typeof o !== 'object') continue;
    if (!Array.isArray(o) && isMoonbeam(o) && o.slot === 'primary') return true;
    for (const v of Array.isArray(o) ? o : Object.values(o)) if (v && typeof v === 'object') stack.push(v);
  }
  return false;
}
export function giftMoonPhase(save) {
  if (!save || typeof save !== 'object' || ensureMoonPhaseGift(save)) return null;
  const G = MOONBEAM_GIFT;
  if (holdsMoonPhase(save)) { save[G.flag] = 'owned'; return { given: false, item: null, message: null }; }
  const item = normalizeSockets({ ...moonbeamItem(save, false), id: G.id });
  if (!Array.isArray(save.inventory)) save.inventory = [];
  save.inventory.push(item); save[G.flag] = 'given';
  return { given: true, item, message: G.message };
}
registerFindObject('moonbeam', moonbeamShrineObject); // phase 2: a treasure annex may keep it (relic-hunter.ts RELIC_LEADS.rehome.annexShare)
