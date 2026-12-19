// Where the Nimbus is found (Tim, 2026-12-19: "Nimbus is not a granted drop for the game. You have to find it in the world."). One
// deterministic site a world on unexplored ground, as the Architect's Compass's cairn and the Injector's cart are: a cloud-rest, a
// low ring of weathered pale stones round a shallow basin where one small storm-grey cloud lies still, whatever the wind does.
// Stepping onto it makes the Nimbus hers for good (nimbus.ts save.nimbus.owned). This module appends one object after terrain
// generation; it never edits tiles, regenerates a section or grants anything on load.
//
// WHERE: candidates on a ring `ring.min`..`ring.max` sections out (|rx| + |ry|, its own key `nimbus-find:v1`, so no other
// find's roll moves), skipping explored ground; laid only on a section seen for the first time (no atlas entry), so ground already
// seen never gains it; a section that cannot host it passes it on to the next candidate. The band sits past the Strider Rig's wreck
// (12-24, the other find that moves her) and the Driver's post (22-34), short of the Compass (30-46) and the Greatbow (36-52):
// mid-game, never beside the Refuge. A journey that already owns the Nimbus (release 1326's Lattice key) never gets the site.
//
// LEADS: its scent one section off (every find's), and once, a rumour (leads.ts kind "nimbus") when she first comes within
// `lead.within` sections of it: a way and a distance, which the Journal, the Atlas and the compass show as an area, never a pin.
import { hashSeed } from "./random.js?v=r1328-d1e9c63962a0";
import { FIND_PLACE, reachableFindTile, settleFindSpot } from "./landscape.js?v=r1328-d1e9c63962a0";
import { ensureNimbus, NIMBUS } from "./nimbus.js?v=r1328-d1e9c63962a0";

export const NIMBUS_FIND = Object.freeze({
  v: 1,
  key: "nimbus-find:v1",
  ring: Object.freeze({ min: 24, max: 38 }),
  tries: 64,
  scent: 1,
  away: 5,
  edge: 2,
  name: "Cloud-rest",
  opened: "Cloud-rest (empty)",
  act: "Step onto the cloud",
  // The rumour: once, when she first comes within `within` sections (and more than the scent's one) of the waiting rest.
  lead: Object.freeze({ id: "nimbus:rest", kind: "nimbus", within: 8, name: "A cloud that keeps still", line: (way, d) => `Herders out here say the wind never moves one small cloud: it sits low over open ground, ${way}, about ${d} sections off.` }),
});

const plain = (value) => !!value && typeof value === "object" && !Array.isArray(value);
const cheb = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

export function nimbusFindCandidate(seed, i) {
  const h = hashSeed(`${seed}:${NIMBUS_FIND.key}:${i}`), R = NIMBUS_FIND.ring, d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}

// The cloud-rest's site (chosen once, kept): null when the Nimbus is already owned without a site of its own.
export function chooseNimbusFind(save, from = 0) {
  const state = ensureNimbus(save); if (!state) return null;
  if (state.find && from <= state.find.i) return state.find;
  if (state.owned && !state.find) return null;
  const explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + NIMBUS_FIND.tries; i++) {
    const at = nimbusFindCandidate(save.seed, i);
    if (!explored[`${at.rx},${at.ry}`]) return (state.find = { v: NIMBUS_FIND.v, i, rx: at.rx, ry: at.ry, state: "waiting" });
  }
  return (state.find = null);
}

const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openTiles(map) { // the tiles the find's own rule allows, in map order
  const width = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, height = Math.floor(map.tiles.length / width), entry = map.entry || { x: width / 2, y: height / 2 }, E = NIMBUS_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), spots = [];
  for (const tile of map.tiles) if (tile && !tile.blocked && !tile.environment && !tile.structure && !tile.chasm && !tile.elev && tile.x >= E && tile.y >= E && tile.x < width - E && tile.y < height - E && Math.hypot(tile.x - entry.x, tile.y - entry.y) >= NIMBUS_FIND.away && !taken.has(`${tile.x},${tile.y}`) && !HAZARD.test(String(tile.kind))) spots.push(tile);
  return spots;
}
function openSpot(map, seed, rx, ry) { return reachableFindTile(map, openTiles(map), hashSeed(`${seed}:${NIMBUS_FIND.key}-at:${rx},${ry}`)); }

export const nimbusRestObject = (find) => ({
  id: `nimbus-rest:${find.rx},${find.ry}`,
  kind: find.state === "opened" ? "nimbusRestEmpty" : "nimbusRest", // two kinds, so Close View's prop shows the empty basin
  name: find.state === "opened" ? NIMBUS_FIND.opened : NIMBUS_FIND.name,
  x: find.x,
  y: find.y,
  state: find.state === "opened" ? "opened" : "closed",
  actions: find.state === "opened" ? [] : ["open"],
  actionLabels: { open: NIMBUS_FIND.act },
});

// Lays the rest on its section (the last object, after every other find): its spot is chosen only on ground seen for the first time.
export function layNimbusFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const find = chooseNimbusFind(save); if (!find || find.rx !== rx || find.ry !== ry) return null;
  if (!Number.isFinite(find.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { chooseNimbusFind(save, find.i + 1); return null; }
    find.x = at.x; find.y = at.y; find.place = FIND_PLACE.v;
  } else if (!(find.place >= FIND_PLACE.v)) settleFindSpot(map, find, openTiles(map));
  if (map.objects?.some((o) => o.kind === "nimbusRest" || o.kind === "nimbusRestEmpty")) return null;
  const object = nimbusRestObject(find); (map.objects ||= []).push(object); return object;
}

const direction = (dx, dy) => `${dy < 0 ? "north" : dy > 0 ? "south" : ""}${dx > 0 ? "east" : dx < 0 ? "west" : ""}`;
export function nimbusScent(save, rx, ry) {
  const find = save?.nimbus?.find; if (!plain(find) || find.state !== "waiting") return null;
  const dx = find.rx - rx, dy = find.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > NIMBUS_FIND.scent) return null;
  return `The air goes still and cool: a cloud lies low nearby, ${direction(dx, dy)}, one section away.`;
}

// Stepping onto the cloud: the Nimbus is hers for good, riding (the Arcanum's toggle sets it aside).
export function openNimbusRest(save, object) {
  const state = ensureNimbus(save), find = state?.find;
  const canonical = (object?.kind === "nimbusRest" || object?.kind === "nimbusRestEmpty") && !!find && object.id === `nimbus-rest:${find.rx},${find.ry}` && Number.isFinite(find.x) && Number.isFinite(find.y) && object.x === find.x && object.y === find.y;
  if (!canonical) return { ok: false, first: false, message: "Nothing rests here." };
  if (find.state === "opened" || state.owned) { find.state = "opened"; Object.assign(object, { kind: "nimbusRestEmpty", state: "opened", actions: [], name: NIMBUS_FIND.opened }); return { ok: true, first: false, message: "The basin is empty: the cloud already rides with you." }; }
  if (find.state !== "waiting") return { ok: false, first: false, message: "Nothing rests here." };
  Object.assign(object, { kind: "nimbusRestEmpty", state: "opened", actions: [], name: NIMBUS_FIND.opened });
  find.state = "opened"; state.owned = true; state.ride = true;
  return { ok: true, first: true, message: `The little cloud slides under your feet and stays. ${NIMBUS.name} is yours: you move faster, and your dodges go quicker and farther. (Arcanum → Wayfarer to set it aside.)` };
}

// ---------------------------------------------------------------- the lead
const WAYS = Object.freeze(["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"]);
const wayOf = (dx, dy) => (!dx && !dy ? "here" : WAYS[((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8]);
// The rumour to record now at (rx, ry), or null: the rest waits, she is within `lead.within` sections but beyond the scent, and none
// was heard before (`heard`: the save's rumours).
export function nimbusLead(save, rx, ry, heard = save?.leads?.rumours) {
  const find = save?.nimbus?.find, L = NIMBUS_FIND.lead; if (!plain(find) || find.state !== "waiting" || save.nimbus.owned) return null;
  const d = cheb(find.rx, find.ry, rx, ry); if (d > L.within || d <= NIMBUS_FIND.scent) return null;
  if (Array.isArray(heard) && heard.some((r) => r?.kind === L.kind)) return null;
  return { id: L.id, kind: L.kind, text: L.line(wayOf(find.rx - rx, find.ry - ry), d), rx: find.rx, ry: find.ry, name: L.name };
}
// Whether the rumour still points at something (leads.ts rumourLive): the rest still waits.
export const nimbusLeadLive = (save, r) => r?.kind === NIMBUS_FIND.lead.kind && plain(save?.nimbus?.find) && save.nimbus.find.state === "waiting" && save.nimbus.owned !== true;
