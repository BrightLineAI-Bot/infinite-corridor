// The Injector's own find (Tim, 2026-12-18: "the injector should be a separate location... if you get one, it can give you like a
// lead to go get the other one... but they're not gonna be together"). One deterministic site a world on unexplored ground, as
// the Trephining Blade's reliquary (trephining-blade-find.ts) and the Greatbow's shrine: an overturned infirmary cart, its
// bloodletter's tools spilled in the grass. Taking the Injector opens its forge recipe. The reliquary now gives the Blade alone.
// This module appends one object after terrain generation; it never edits tiles, regenerates a section or grants gear on load.
//
// WHERE: candidates on a square ring `ring.min`..`ring.max` sections out (its own key, so no other find's roll moves), skipping
// explored ground and any candidate within `apart` sections (Chebyshev) of the reliquary's site; laid only on a section seen for
// the first time (no atlas entry), so ground already seen never gains it; a section that cannot host passes it on.
//
// SAVE (additive at schema 14, items.ts ensureTrephiningBlade in freshSave and migrateSave; unknown fields kept):
//   save.trephiningBlade.injectorUnlocked  the Injector found (opens its forge recipe). A journey from before the split whose
//                                          reliquary was opened (it gave both) keeps it: true when the field is absent and
//                                          `unlocked` is true.
//   save.trephiningBlade.injectorFind      { v, i, rx, ry, state "waiting" | "opened", x?, y?, place? } or null.
// A journey that already holds the Injector from the reliquary never gets the site.
//
// THE PAIR'S LEADS: finding either gives a lead (leads.ts, rumour kind "bladePair") toward the other's site while that one waits.
import { homePass, registerFindObject } from './relic-hunter.js?v=r1426-f456f7887cf4'; // re-homing's pass-on (2026-12-21)
import { hashSeed } from './random.js?v=r1426-f456f7887cf4';
import { FIND_PLACE, reachableFindTile, settleFindSpot } from './landscape.js?v=r1426-f456f7887cf4';
import { ensureTrephiningBlade, INJECTOR_ITEM, TREPHINING_ITEM } from './items.js?v=r1426-f456f7887cf4';
import { chooseBladeFind, injectorItem, INJECTOR_RECIPE } from './trephining-blade-find.js?v=r1426-f456f7887cf4';

export const INJECTOR_FIND = Object.freeze({
  v: 1,
  key: 'injector-find:v1',
  ring: Object.freeze({ min: 18, max: 40 }), // overlaps the reliquary's 28..44, but never within `apart` of it
  apart: 12,
  tries: 96,
  scent: 1,
  away: 5,
  edge: 2,
  name: 'Overturned infirmary cart',
  opened: 'Overturned infirmary cart (emptied)',
});
// The pair's leads: what each find tells of the other (a hint, not a pin: a way and a distance in sections).
export const PAIR_LEADS = Object.freeze({
  kind: 'bladePair',
  injector: Object.freeze({ id: 'bladePair:injector', name: 'A bloodletter\'s cart', line: (way, d) => `A ledger in the reliquary lists a bloodletter's tools sent off by cart and never delivered: ${way}, about ${d} sections off.` }),
  blade: Object.freeze({ id: 'bladePair:blade', name: 'A bloodletter\'s reliquary', line: (way, d) => `A delivery note in the cart names the reliquary it was bound for: ${way}, about ${d} sections off.` }),
});

const plain = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const record = (save) => { const value = plain(save?.trephiningBlade) && save.trephiningBlade.v === 1 ? save.trephiningBlade : ensureTrephiningBlade(save); return value?.v === 1 ? value : null; };
const cheb = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

export const injectorRecipeOpen = (save) => record(save)?.injectorUnlocked === true;

export function injectorFindCandidate(seed, i) {
  const h = hashSeed(`${seed}:${INJECTOR_FIND.key}:${i}`), R = INJECTOR_FIND.ring, d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}

// The Injector's site (chosen once, kept): null when the journey already holds the Injector without a site of its own.
export function chooseInjectorFind(save, from = 0) {
  const state = record(save); if (!state) return null;
  if (state.injectorFind && from <= state.injectorFind.i) return state.injectorFind;
  if (state.injectorUnlocked === true && !state.injectorFind) return null; // given by the reliquary before the split
  const blade = state.find || chooseBladeFind(save), explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + INJECTOR_FIND.tries; i++) {
    const at = injectorFindCandidate(save.seed, i);
    if (explored[`${at.rx},${at.ry}`]) continue;
    if (blade && cheb(at.rx, at.ry, blade.rx, blade.ry) < INJECTOR_FIND.apart) continue;
    return (state.injectorFind = { v: INJECTOR_FIND.v, i, rx: at.rx, ry: at.ry, state: 'waiting' });
  }
  return (state.injectorFind = null);
}

const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openTiles(map) {
  const width = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, height = Math.floor(map.tiles.length / width), entry = map.entry || { x: width / 2, y: height / 2 }, E = INJECTOR_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), spots = [];
  for (const tile of map.tiles) if (tile && !tile.blocked && !tile.environment && !tile.structure && !tile.chasm && !tile.elev && tile.x >= E && tile.y >= E && tile.x < width - E && tile.y < height - E && Math.hypot(tile.x - entry.x, tile.y - entry.y) >= INJECTOR_FIND.away && !taken.has(`${tile.x},${tile.y}`) && !HAZARD.test(String(tile.kind))) spots.push(tile);
  return spots;
}
function openSpot(map, seed, rx, ry) { return reachableFindTile(map, openTiles(map), hashSeed(`${seed}:${INJECTOR_FIND.key}-at:${rx},${ry}`)); }

export const injectorCartObject = (find) => ({
  id: `injector-cart:${find.rx},${find.ry}`,
  kind: 'injectorCart',
  name: find.state === 'opened' ? INJECTOR_FIND.opened : INJECTOR_FIND.name,
  x: find.x,
  y: find.y,
  state: find.state === 'opened' ? 'opened' : 'closed',
  actions: find.state === 'opened' ? [] : ['open'],
  actionLabels: { open: `Take the ${INJECTOR_ITEM.name}` },
});

export function layInjectorFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const find = chooseInjectorFind(save); if (!find || find.rx !== rx || find.ry !== ry || find.home?.in) return null; /* phase 2: one kept in a crossing is laid there (treasure-annex.ts) */
  if (!Number.isFinite(find.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { if (!homePass(save, find, 'injectorCart')) chooseInjectorFind(save, find.i + 1); return null; } /* a re-homed site passes on round its new place (relic-hunter.ts RELIC_LEADS.rehome) */
    find.x = at.x; find.y = at.y; find.place = FIND_PLACE.v;
  } else if (!(find.place >= FIND_PLACE.v)) settleFindSpot(map, find, openTiles(map));
  if (map.objects?.some((o) => o.kind === 'injectorCart')) return null;
  const object = injectorCartObject(find); (map.objects ||= []).push(object); return object;
}

export function injectorScent(save, rx, ry) {
  const find = save?.trephiningBlade?.v === 1 ? save.trephiningBlade.injectorFind : null; if (!find || find.state !== 'waiting') return null;
  const dx = find.rx - rx, dy = find.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > INJECTOR_FIND.scent) return null;
  const direction = `${dy < 0 ? 'north' : dy > 0 ? 'south' : ''}${dx > 0 ? 'east' : dx < 0 ? 'west' : ''}`;
  return `An overturned cart nearby, smelling of old blood: ${direction}, one section away.`;
}

export function openInjectorCart(save, object, store) {
  const state = record(save), find = state?.injectorFind;
  const canonical = object?.kind === 'injectorCart' && !!find && object.id === `injector-cart:${find.rx},${find.ry}` && Number.isFinite(find.x) && Number.isFinite(find.y) && object.x === find.x && object.y === find.y;
  if (!canonical) return { ok: false, first: false, message: 'Nothing here to take.' };
  if (find.state === 'opened') { Object.assign(object, { state: 'opened', actions: [], name: INJECTOR_FIND.opened }); return { ok: true, first: false, message: `The ${INJECTOR_ITEM.name} has already been taken.` }; }
  if (find.state !== 'waiting') return { ok: false, first: false, message: 'Nothing here to take.' };
  const tool = injectorItem(save, false);
  if (typeof store === 'function' && store(tool) === false) return { ok: false, first: false, message: `Your pack is full: make room to take the ${INJECTOR_ITEM.name}.` };
  Object.assign(object, { state: 'opened', actions: [], name: INJECTOR_FIND.opened });
  find.state = 'opened'; state.injectorUnlocked = true;
  return { ok: true, first: true, item: tool, message: `The ${INJECTOR_ITEM.name} is in your pack. Forge copies at Sela's forge for ${INJECTOR_RECIPE.cinderIron} cinder iron and ${INJECTOR_RECIPE.lumenDust} lumen dust.` };
}

// ---------------------------------------------------------------- the pair's leads
const WAYS = Object.freeze(['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east']);
const wayOf = (dx, dy) => (!dx && !dy ? 'here' : WAYS[((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8]);
const leadTo = (P, q, rx, ry) => { const d = cheb(q.rx, q.ry, rx, ry); return { id: P.id, kind: PAIR_LEADS.kind, field: P === PAIR_LEADS.injector ? 'injector' : 'blade', text: P.line(wayOf(q.rx - rx, q.ry - ry), d), rx: q.rx, ry: q.ry, name: P.name }; };
// After the Blade is taken at (rx, ry): a lead toward the Injector's cart while the Injector is not held, or null.
export function leadAfterBlade(save, rx, ry) {
  const state = record(save); if (!state || state.injectorUnlocked === true) return null;
  const q = chooseInjectorFind(save); return q && q.state === 'waiting' ? leadTo(PAIR_LEADS.injector, q, rx, ry) : null;
}
// After the Injector is taken at (rx, ry): a lead toward the reliquary while the Blade is not found, or null.
export function leadAfterInjector(save, rx, ry) {
  const state = record(save); if (!state || state.unlocked === true) return null;
  const q = state.find || chooseBladeFind(save); return q && q.state === 'waiting' ? leadTo(PAIR_LEADS.blade, q, rx, ry) : null;
}
// Whether a pair lead still points at something to take (leads.ts rumourLive): its find still waiting.
export function pairLeadLive(save, r) {
  const t = save?.trephiningBlade; if (!plain(t) || r?.kind !== PAIR_LEADS.kind) return false;
  const q = r.field === 'injector' ? t.injectorFind : r.field === 'blade' ? t.find : null;
  return plain(q) && q.state === 'waiting' && Number.isInteger(q.rx) && Number.isInteger(q.ry);
}
export const PAIR_NAMES = Object.freeze({ blade: TREPHINING_ITEM.name, injector: INJECTOR_ITEM.name });
registerFindObject('injectorCart', injectorCartObject); // phase 2: a treasure annex may keep it (relic-hunter.ts RELIC_LEADS.rehome.annexShare)
