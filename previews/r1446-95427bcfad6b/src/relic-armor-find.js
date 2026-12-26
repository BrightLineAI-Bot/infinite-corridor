// Relic armour's finds (relic-armor.ts holds the pieces and their numbers). One deterministic find a world for each of the eleven
// pieces, laid as the Architect's Compass's cairn is: candidates on its own square ring of sections round Ember Refuge (its own key,
// `relic-armor-find:v1:<id>`, so no other find's roll moves), the first unexplored one chosen, the site laid only on a section
// seen for the first time (no atlas entry), so ground already seen never gains one, and a section that cannot host it passes it on.
// Existing journeys are given the records on load (relic-armor.ts ensureRelicArmor: save[id] = { v, unlocked, find }) and meet the sites only on ground they have not seen yet.
// Each site is one object kind, `relicArmorStand` (its `piece` names which), registered with the Relic Hunter as a relic source
// (it senses, leads to, hunts and re-homes it as every once-a-world relic: relic-hunter.ts registerRelicSource) and as an object a
// treasure annex may keep (registerFindObject). Taking it gives the piece once (its record's state and `unlocked`), and from then the piece rolls
// with armour drops (items.ts generateItem, relic-armor.ts RELIC_ARMOR_LOOT) and strong foes' relic drops (relic-drops.ts).
// The Golden Needle (relic-armor.ts GOLDEN_NEEDLE) is laid and taken the same way, on its own record; it gives no item and never drops.
// This module appends objects after terrain generation; it never edits tiles, regenerates a section or grants gear on load.
import { homePass, registerFindObject, registerRelicSource } from './relic-hunter.js?v=r1446-95427bcfad6b';
import { hashSeed } from './random.js?v=r1446-95427bcfad6b';
import { FIND_PLACE, reachableFindTile, settleFindSpot } from './landscape.js?v=r1446-95427bcfad6b';
import { normalizeSockets } from './glyphs.js?v=r1446-95427bcfad6b';
import { RELIC_ARMOR, RELIC_ARMOR_IDS, GOLDEN_NEEDLE, ensureRelicArmorPiece, ensureGoldenNeedle, isRelicArmorId } from './relic-armor.js?v=r1446-95427bcfad6b';

const f = Object.freeze;
// Where each piece's site lies (sections out from Ember Refuge, Chebyshev ring). Gentler pieces nearer, the heavy ones farther.
export const RELIC_ARMOR_FIND = f({
  v: 1,
  key: 'relic-armor-find:v1',
  kind: 'relicArmorStand',
  rings: f({ apothecaryCoat: f({ min: 14, max: 28 }), marathonGambeson: f({ min: 16, max: 30 }), spiderSilkCloak: f({ min: 18, max: 34 }), trickShotMantle: f({ min: 20, max: 36 }),
    berserkerEmblem: f({ min: 22, max: 38 }), pressureSuit: f({ min: 24, max: 40 }), tacticalBodyArmor: f({ min: 26, max: 42 }), spellshaperVestments: f({ min: 30, max: 46 }), adamantPlate: f({ min: 32, max: 48 }), timemastersGarb: f({ min: 28, max: 44 }), soldiersUniform: f({ min: 20, max: 34 }), goldenNeedle: f({ min: 16, max: 30 }) }),
  tries: 64,
  scent: 1,
  away: 5,
  edge: 2,
});
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
// Every find this module lays: the pieces, and the Golden Needle (relic-armor.ts GOLDEN_NEEDLE), each under its own save record.
export const RELIC_ARMOR_FINDS = f([...RELIC_ARMOR_IDS, GOLDEN_NEEDLE.id]);
const isFind = (id) => isRelicArmorId(id) || id === GOLDEN_NEEDLE.id;
const spec = (id) => (id === GOLDEN_NEEDLE.id ? GOLDEN_NEEDLE : RELIC_ARMOR[id]);
const record = (save, id) => { if (!isFind(id)) return null; const r = plain(save?.[id]) && save[id].v === 1 ? save[id] : id === GOLDEN_NEEDLE.id ? ensureGoldenNeedle(save) : ensureRelicArmorPiece(save, id); return r?.v === 1 ? r : null; };

// The piece as found (the drops start from the same item): ordinary armour of the Wayfarer's level plus two, rare (its sockets).
export function relicArmorItem(save, id, suffix = '') {
  const A = RELIC_ARMOR[id]; if (!A) return null;
  const level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + 2;
  return normalizeSockets({ id: `relic-armor-${id}${suffix}`, name: A.name, slot: 'armor', power, basePower: power, upgradeRank: 0, property: A.property, tier: 'rare', affixes: [], relicArmor: id });
}
export function relicArmorCandidate(seed, id, i) {
  const R = RELIC_ARMOR_FIND.rings[id], h = hashSeed(`${seed}:${RELIC_ARMOR_FIND.key}:${id}:${i}`), d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}
// The piece's find record, chosen once (from candidate `from` on): never a section explored, nor one another piece waits in.
export function chooseRelicArmorFind(save, id, from = 0) {
  const state = record(save, id); if (!state) return null;
  if (state.find && from <= state.find.i) return state.find;
  const explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + RELIC_ARMOR_FIND.tries; i++) {
    const at = relicArmorCandidate(save.seed, id, i); if (explored[`${at.rx},${at.ry}`]) continue;
    if (RELIC_ARMOR_FINDS.some((o) => o !== id && save[o]?.find?.state === 'waiting' && save[o].find.rx === at.rx && save[o].find.ry === at.ry)) continue;
    return (state.find = { v: RELIC_ARMOR_FIND.v, i, rx: at.rx, ry: at.ry, state: 'waiting' });
  }
  return (state.find = null);
}

const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openTiles(map) {
  const width = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, height = Math.floor(map.tiles.length / width), entry = map.entry || { x: width / 2, y: height / 2 }, E = RELIC_ARMOR_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), spots = [];
  for (const tile of map.tiles) if (tile && !tile.blocked && !tile.environment && !tile.structure && !tile.chasm && !tile.elev && tile.x >= E && tile.y >= E && tile.x < width - E && tile.y < height - E && Math.hypot(tile.x - entry.x, tile.y - entry.y) >= RELIC_ARMOR_FIND.away && !taken.has(`${tile.x},${tile.y}`) && !HAZARD.test(String(tile.kind))) spots.push(tile);
  return spots;
}
const openSpot = (map, seed, id, rx, ry) => reachableFindTile(map, openTiles(map), hashSeed(`${seed}:${RELIC_ARMOR_FIND.key}-at:${id}:${rx},${ry}`));

export const relicArmorObject = (id, find) => {
  const A = spec(id), open = find.state === 'opened';
  return { id: `relic-armor:${id}:${find.rx},${find.ry}`, kind: RELIC_ARMOR_FIND.kind, piece: id, name: open ? `${A.siteName} (empty)` : A.siteName, x: find.x, y: find.y,
    state: open ? 'opened' : 'closed', actions: open ? [] : ['open'], actionLabels: { open: `Take the ${A.name}` } };
};
// Lays every piece whose site is this section (after the other finds). Returns the objects laid.
export function layRelicArmorFinds(map, save, rx, ry, firstSeen) {
  const out = []; if (!map?.tiles?.length) return out;
  for (const id of RELIC_ARMOR_FINDS) {
    const find = chooseRelicArmorFind(save, id); if (!find || find.rx !== rx || find.ry !== ry || find.home?.in) continue; // one kept in a crossing is laid there (treasure-annex.ts)
    if (!Number.isFinite(find.x)) {
      const at = firstSeen && !map.settlement ? openSpot(map, save.seed, id, rx, ry) : null;
      if (!at) { if (!homePass(save, find, id)) chooseRelicArmorFind(save, id, find.i + 1); continue; } // a re-homed site passes on round its new place
      find.x = at.x; find.y = at.y; find.place = FIND_PLACE.v;
    } else if (!(find.place >= FIND_PLACE.v)) settleFindSpot(map, find, openTiles(map));
    const object = relicArmorObject(id, find); if (map.objects?.some((o) => o.id === object.id)) continue;
    (map.objects ||= []).push(object); out.push(object);
  }
  return out;
}
export function relicArmorScent(save, rx, ry) {
  for (const id of RELIC_ARMOR_FINDS) {
    const find = save?.[id]?.v === 1 ? save[id].find : null; if (!find || find.state !== 'waiting') continue;
    const dx = find.rx - rx, dy = find.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > RELIC_ARMOR_FIND.scent) continue;
    const direction = `${dy < 0 ? 'north' : dy > 0 ? 'south' : ''}${dx > 0 ? 'east' : dx < 0 ? 'west' : ''}`;
    return `${spec(id).siteName} nearby: ${direction}, one section away.`;
  }
  return null;
}
// Takes the piece from its site, once. `store(item)` false: the pack is full and nothing changes.
export function openRelicArmorStand(save, object, store) {
  const id = object?.piece, state = record(save, id), find = state?.find || null, A = spec(id);
  const canonical = object?.kind === RELIC_ARMOR_FIND.kind && !!find && object.id === `relic-armor:${id}:${find.rx},${find.ry}` && Number.isFinite(find.x) && Number.isFinite(find.y) && object.x === find.x && object.y === find.y;
  if (!canonical) return { ok: false, first: false, message: 'Nothing here to take.' };
  const empty = () => Object.assign(object, { state: 'opened', actions: [], name: `${A.siteName} (empty)` });
  if (find.state === 'opened') { empty(); return { ok: true, first: false, message: `The ${A.name} has already been taken.` }; }
  if (find.state !== 'waiting') return { ok: false, first: false, message: 'Nothing here to take.' };
  if (id === GOLDEN_NEEDLE.id) { // nothing to carry: the Wardrobe's looks open (relic-armor.ts relicArmorLooks)
    empty(); find.state = 'opened'; state.unlocked = true;
    return { ok: true, first: true, item: null, piece: id, name: A.name, message: `${A.found} ${A.flavour} Choose your look in Pack → Wardrobe.` };
  }
  const item = relicArmorItem(save, id);
  if (typeof store === 'function' && store(item) === false) return { ok: false, first: false, message: `Your pack is full: make room to take the ${A.name}.` };
  empty(); find.state = 'opened'; state.unlocked = true;
  return { ok: true, first: true, item, piece: id, name: A.name, message: `${A.found} The ${A.name} is in your pack. ${A.flavour}` };
}

// 2D: an armour stand (a post, a crossbar, the garment in the piece's colour); bare once taken.
const STAND_COLOUR = f({ spiderSilkCloak: '#c9c6d6', adamantPlate: '#9aa6b4', berserkerEmblem: '#8a2b24', apothecaryCoat: '#eef0ea', pressureSuit: '#3f6f8a',
  tacticalBodyArmor: '#5a6048', spellshaperVestments: '#5b3f8c', marathonGambeson: '#b08a55', trickShotMantle: '#6e4a2e', timemastersGarb: '#2f5d6b', soldiersUniform: '#6b2f4a', goldenNeedle: '#e9c46a' });
export function drawRelicArmorStand(ctx, o, s) {
  const x = (o.x + .5) * s, y = (o.y + .8) * s; ctx.save(); try {
    ctx.fillStyle = '#5a4630'; ctx.fillRect(x - s * .04, y - s * .78, s * .08, s * .78); ctx.fillRect(x - s * .26, y - s * .7, s * .52, s * .06); ctx.fillRect(x - s * .2, y - s * .04, s * .4, s * .06);
    if (o.state !== 'opened') { ctx.fillStyle = STAND_COLOUR[o.piece] || '#aaa'; ctx.beginPath(); ctx.moveTo(x - s * .24, y - s * .66); ctx.lineTo(x + s * .24, y - s * .66); ctx.lineTo(x + s * .18, y - s * .2); ctx.lineTo(x - s * .18, y - s * .2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e9c46a'; ctx.beginPath(); ctx.arc(x, y - s * .5, s * .045, 0, Math.PI * 2); ctx.fill(); }
  } finally { ctx.restore(); } }

for (const id of RELIC_ARMOR_FINDS) {
  registerRelicSource({ kind: RELIC_ARMOR_FIND.kind, cls: 'relic', field: id, site: spec(id).site }); // its record is save[id], as save.greatbow
  registerFindObject(id, (find) => relicArmorObject(id, find)); // a treasure annex may keep it (relic-hunter.ts RELIC_LEADS.rehome.annexShare)
}
