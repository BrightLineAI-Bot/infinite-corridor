// The Skull Clamp's acquisition (Tim, 2026-12-19): one deterministic find a world on unvisited ground, a ruined trepanner's chair:
// a tipped iron chair with a head-brace and straps, its brass trephine bits scattered in the weeds, the Clamp still bolted to the
// brace. Taking it gives the Clamp and opens its forge recipe. This module appends one object after terrain generation; it never
// edits tiles, regenerates a section or grants gear on load.
//
// WHERE: candidates on a square ring `ring.min`..`ring.max` sections out (its own key, `skull-clamp-find:v1`, so no other find's
// roll moves), skipping explored ground and any candidate within RAMPART_FIND.apart sections (Chebyshev) of the watch-wall's site;
// laid only on a section seen for the first time (no atlas entry), so ground already seen never gains it; a section that cannot
// host it (no reachable open tile, a settlement) passes it on.
//
// SAVE (additive at schema 14, items.ts ensureRampartStaff in freshSave and migrateSave; unknown fields kept):
//   save.rampartStaff.clampUnlocked  the Clamp found (opens its forge recipe)
//   save.rampartStaff.clampForged    forged copies
//   save.rampartStaff.clampFind      { v, i, rx, ry, state "waiting" | "opened", x?, y?, place? } or null
//
// THE PAIR'S LEADS: finding either the staff or the Clamp gives a lead (leads.ts, rumour kind "mindPair") toward the other's site
// while that one waits, as the Trephining Blade and the Injector do (injector-find.ts).
import { homePass, registerFindObject } from './relic-hunter.js?v=r1438-5692bcfa9c04'; // re-homing's pass-on (2026-12-21)
import { hashSeed } from './random.js?v=r1438-5692bcfa9c04';
import { FIND_PLACE, reachableFindTile, settleFindSpot } from './landscape.js?v=r1438-5692bcfa9c04';
import { ensureRampartStaff, CLAMP_ITEM, RAMPART_ITEM } from './items.js?v=r1438-5692bcfa9c04';
import { RAMPART_FIND, chooseRampartFind } from './rampart-staff-find.js?v=r1438-5692bcfa9c04';

export const CLAMP_FIND = Object.freeze({
  v: 1,
  key: 'skull-clamp-find:v1',
  ring: Object.freeze({ min: 18, max: 40 }),
  apart: RAMPART_FIND.apart, // never within this many sections (Chebyshev) of the watch-wall
  tries: 96,
  scent: 1,
  away: 5,
  edge: 2,
  name: "Ruined trepanner's chair",
  opened: "Ruined trepanner's chair (stripped)",
});
export const CLAMP_RECIPE = Object.freeze({ cinderIron: 10, lumenDust: 12 });
export const MIND_LEADS = Object.freeze({
  kind: 'mindPair',
  clamp: Object.freeze({ id: 'mindPair:clamp', name: "A trepanner's chair", line: (way, d) => `Scratched into the watch-post: the keeper's mind was "set right" by a trepanner who worked from a chair in the open, ${way}, about ${d} sections off.` }),
  staff: Object.freeze({ id: 'mindPair:staff', name: 'A fallen watch-wall', line: (way, d) => `A strap on the chair is stamped with a watch-company's mark; its wall stood ${way}, about ${d} sections off.` }),
});

const plain = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const record = (save) => { const value = plain(save?.rampartStaff) && save.rampartStaff.v === 1 ? save.rampartStaff : ensureRampartStaff(save); return value?.v === 1 ? value : null; };
const cheb = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
export const clampRecipeOpen = (save) => record(save)?.clampUnlocked === true;

export function clampItem(save, forged = false) {
  const level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + 2, n = forged ? record(save)?.clampForged || 0 : 0;
  return { id: forged ? `${CLAMP_ITEM.key}-forged-${n}` : CLAMP_ITEM.key, name: CLAMP_ITEM.name, slot: 'secondary', power, basePower: power, upgradeRank: 0, property: CLAMP_ITEM.property, tier: 'rare', affixes: [] };
}
export function forgeClamp(save, store) {
  const R = CLAMP_RECIPE, materials = (save.materials ||= {}), iron = Math.max(0, Number(materials.cinderIron) || 0), dust = Math.max(0, Number(materials.lumenDust) || 0);
  if (!clampRecipeOpen(save)) return { ok: false, message: `Find the ${CLAMP_ITEM.name} at the trepanner's chair before forging copies.` };
  if (iron < R.cinderIron || dust < R.lumenDust) return { ok: false, message: `A ${CLAMP_ITEM.name} needs ${R.cinderIron} cinder iron and ${R.lumenDust} lumen dust (you have ${iron} and ${dust}).` };
  const state = record(save); state.clampForged += 1; const item = clampItem(save, true);
  if (typeof store === 'function' && store(item) === false) { state.clampForged -= 1; return { ok: false, message: 'Your pack is full.' }; }
  materials.cinderIron = iron - R.cinderIron; materials.lumenDust = dust - R.lumenDust;
  return { ok: true, item, message: `Forged a ${CLAMP_ITEM.name} for ${R.cinderIron} cinder iron and ${R.lumenDust} lumen dust. It is in your pack.` };
}

export function clampFindCandidate(seed, i) {
  const h = hashSeed(`${seed}:${CLAMP_FIND.key}:${i}`), R = CLAMP_FIND.ring, d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}
// The chair's site (chosen once, kept).
export function chooseClampFind(save, from = 0) {
  const state = record(save); if (!state) return null;
  if (state.clampFind && from <= state.clampFind.i) return state.clampFind;
  const wall = state.find || chooseRampartFind(save), explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + CLAMP_FIND.tries; i++) {
    const at = clampFindCandidate(save.seed, i);
    if (explored[`${at.rx},${at.ry}`]) continue;
    if (wall && cheb(at.rx, at.ry, wall.rx, wall.ry) < CLAMP_FIND.apart) continue;
    return (state.clampFind = { v: CLAMP_FIND.v, i, rx: at.rx, ry: at.ry, state: 'waiting' });
  }
  return (state.clampFind = null);
}

const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openTiles(map) {
  const width = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, height = Math.floor(map.tiles.length / width), entry = map.entry || { x: width / 2, y: height / 2 }, E = CLAMP_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), spots = [];
  for (const tile of map.tiles) if (tile && !tile.blocked && !tile.environment && !tile.structure && !tile.chasm && !tile.elev && tile.x >= E && tile.y >= E && tile.x < width - E && tile.y < height - E && Math.hypot(tile.x - entry.x, tile.y - entry.y) >= CLAMP_FIND.away && !taken.has(`${tile.x},${tile.y}`) && !HAZARD.test(String(tile.kind))) spots.push(tile);
  return spots;
}
function openSpot(map, seed, rx, ry) { return reachableFindTile(map, openTiles(map), hashSeed(`${seed}:${CLAMP_FIND.key}-at:${rx},${ry}`)); }

export const clampChairObject = (find) => ({
  id: `clamp-chair:${find.rx},${find.ry}`,
  kind: 'clampChair',
  name: find.state === 'opened' ? CLAMP_FIND.opened : CLAMP_FIND.name,
  x: find.x,
  y: find.y,
  state: find.state === 'opened' ? 'opened' : 'closed',
  actions: find.state === 'opened' ? [] : ['open'],
  actionLabels: { open: `Take the ${CLAMP_ITEM.name}` },
});
export function layClampFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const find = chooseClampFind(save); if (!find || find.rx !== rx || find.ry !== ry || find.home?.in) return null; /* phase 2: one kept in a crossing is laid there (treasure-annex.ts) */
  if (!Number.isFinite(find.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { if (!homePass(save, find, 'clampChair')) chooseClampFind(save, find.i + 1); return null; } /* a re-homed site passes on round its new place (relic-hunter.ts RELIC_LEADS.rehome) */
    find.x = at.x; find.y = at.y; find.place = FIND_PLACE.v;
  } else if (!(find.place >= FIND_PLACE.v)) settleFindSpot(map, find, openTiles(map));
  if (map.objects?.some((o) => o.kind === 'clampChair')) return null;
  const object = clampChairObject(find); (map.objects ||= []).push(object); return object;
}
export function clampScent(save, rx, ry) {
  const find = save?.rampartStaff?.v === 1 ? save.rampartStaff.clampFind : null; if (!find || find.state !== 'waiting') return null;
  const dx = find.rx - rx, dy = find.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > CLAMP_FIND.scent) return null;
  const direction = `${dy < 0 ? 'north' : dy > 0 ? 'south' : ''}${dx > 0 ? 'east' : dx < 0 ? 'west' : ''}`;
  return `A hum like a struck glass nearby: ${direction}, one section away.`;
}
export function openClampChair(save, object, store) {
  const state = record(save), find = state?.clampFind;
  const canonical = object?.kind === 'clampChair' && !!find && object.id === `clamp-chair:${find.rx},${find.ry}` && Number.isFinite(find.x) && Number.isFinite(find.y) && object.x === find.x && object.y === find.y;
  if (!canonical) return { ok: false, first: false, message: 'Nothing here to take.' };
  if (find.state === 'opened') { Object.assign(object, { state: 'opened', actions: [], name: CLAMP_FIND.opened }); return { ok: true, first: false, message: `The ${CLAMP_ITEM.name} has already been taken.` }; }
  if (find.state !== 'waiting') return { ok: false, first: false, message: 'Nothing here to take.' };
  const tool = clampItem(save, false);
  if (typeof store === 'function' && store(tool) === false) return { ok: false, first: false, message: `Your pack is full: make room to take the ${CLAMP_ITEM.name}.` };
  Object.assign(object, { state: 'opened', actions: [], name: CLAMP_FIND.opened });
  find.state = 'opened'; state.clampUnlocked = true;
  return { ok: true, first: true, item: tool, message: `The ${CLAMP_ITEM.name} is in your pack: iron bands round a bolt of thoughtglass, still warm. Wear it as your tool. Forge copies at Sela's forge for ${CLAMP_RECIPE.cinderIron} cinder iron and ${CLAMP_RECIPE.lumenDust} lumen dust.` };
}

// ---------------------------------------------------------------- the pair's leads
const WAYS = Object.freeze(['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east']);
const wayOf = (dx, dy) => (!dx && !dy ? 'here' : WAYS[((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8]);
const leadTo = (P, q, rx, ry) => { const d = cheb(q.rx, q.ry, rx, ry); return { id: P.id, kind: MIND_LEADS.kind, field: P === MIND_LEADS.clamp ? 'clamp' : 'staff', text: P.line(wayOf(q.rx - rx, q.ry - ry), d), rx: q.rx, ry: q.ry, name: P.name }; };
// After the staff is taken at (rx, ry): a lead toward the chair while the Clamp is not found, or null.
export function leadAfterStaff(save, rx, ry) {
  const state = record(save); if (!state || state.clampUnlocked === true) return null;
  const q = chooseClampFind(save); return q && q.state === 'waiting' ? leadTo(MIND_LEADS.clamp, q, rx, ry) : null;
}
// After the Clamp is taken at (rx, ry): a lead toward the watch-wall while the staff is not found, or null.
export function leadAfterClamp(save, rx, ry) {
  const state = record(save); if (!state || state.unlocked === true) return null;
  const q = state.find || chooseRampartFind(save); return q && q.state === 'waiting' ? leadTo(MIND_LEADS.staff, q, rx, ry) : null;
}
export function mindLeadLive(save, r) {
  const t = save?.rampartStaff; if (!plain(t) || r?.kind !== MIND_LEADS.kind) return false;
  const q = r.field === 'clamp' ? t.clampFind : r.field === 'staff' ? t.find : null;
  return plain(q) && q.state === 'waiting' && Number.isInteger(q.rx) && Number.isInteger(q.ry);
}
export const MIND_NAMES = Object.freeze({ clamp: CLAMP_ITEM.name, staff: RAMPART_ITEM.name });
registerFindObject('clampChair', clampChairObject); // phase 2: a treasure annex may keep it (relic-hunter.ts RELIC_LEADS.rehome.annexShare)
