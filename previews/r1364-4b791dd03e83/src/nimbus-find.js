// Where the Nimbus is found (Tim, 2026-12-19: "you have to find it in the world"; then: "it should be tied to the relic spider and
// the other quests... once you've satisfied those conditions you get the lead for the quest, similar to other leads and quests").
// A cloud-rest, a low ring of weathered pale stones round a shallow basin where one small storm-grey cloud lies still. Stepping onto
// it makes the Nimbus hers for good (nimbus.ts). This module appends one object after terrain generation; it never edits tiles,
// regenerates a section or grants anything on load.
//
// VERSION 2 (this release): THE LEAD YOU EARN. Hidden conditions (NIMBUS_QUEST, never told) are read from what the save already
// keeps. Once they hold, as an overworld section loads, the lead is granted the normal way: the site is placed then, from where she
// stands (seeded rings `rings.min`..`rings.max` sections out, Chebyshev, on its own key `nimbus-find:v2`: the first section that is
// unexplored, unseen, no town, and may host a shrine, waymark-guides.ts guideHostable), a rumour (leads.ts kind "nimbus": the Journal's
// Quests → Rumours with "Point compass here", the compass's area and the Atlas's) and a banner. With the Relic Hunter owned, the
// lead is its own ("The Relic Hunter's lens turns..."), and it locks its hunt on the rest when it is hunting nothing else, so it
// walks her there; the rest is a relic source it senses as it does every find (nimbus.ts registerRelicSource). Its tile is chosen on
// first sight, the section's last object; a section that cannot host it passes it to the next candidate, and the lead follows.
// No site within the rings (all seen): it tries again `retry` new sections later. The ambient scent one section off stays.
//
// VERSION 1 (release 1328): one fixed site, 24 to 38 sections out, chosen at load. A 1328 site already laid (seen) is kept where it
// is, and its lead is told; one never laid (never seen) is dropped by nimbus.ts ensureNimbus, and the lead places a new one.
import { hashSeed } from "./random.js?v=r1364-4b791dd03e83";
import { FIND_PLACE, reachableFindTile, settleFindSpot } from "./landscape.js?v=r1364-4b791dd03e83";
import { guideHostable } from "./waymark-guides.js?v=r1364-4b791dd03e83";
import { townAt } from "./hometowns.js?v=r1364-4b791dd03e83";
import { ensureNimbus, NIMBUS, nimbusOwned, nimbusHandOver } from "./nimbus.js?v=r1364-4b791dd03e83";
import { recordRumour, rumourZone } from "./leads.js?v=r1364-4b791dd03e83";
import { huntLock, homePass } from "./relic-hunter.js?v=r1364-4b791dd03e83"; // re-homing's pass-on (2026-12-21 review)
import { setCompassChoice } from "./types.js?v=r1364-4b791dd03e83";

export const NIMBUS_FIND = Object.freeze({
  v: 2,
  key: "nimbus-find:v2",
  rings: Object.freeze({ min: 8, max: 16 }), // sections (Chebyshev) round where the lead is granted (region leads: 6 to 12-20)
  retry: 5, // new sections explored before a grant that found no site tries again
  scent: 1,
  away: 5,
  edge: 2,
  name: "Cloud-rest",
  opened: "Cloud-rest (empty)",
  act: "Step onto the cloud",
  lead: Object.freeze({ id: "nimbus:rest", kind: "nimbus", name: "A cloud that keeps still", banner: "A LEAD: A CLOUD THAT KEEPS STILL",
    line: (way, d) => `Herders out here say the wind never moves one small cloud: it sits low over open ground, ${way}, about ${d} sections off.`,
    spider: (way, d) => `The Relic Hunter's lens turns ${way} and holds: something still and pale rests out there, about ${d} sections off, and the wind does not move it.`,
    detail: (way, d) => `A cloud that keeps still · ${way} · about ${d} sections` }),
  v1: Object.freeze({ key: "nimbus-find:v1", ring: Object.freeze({ min: 24, max: 38 }) }), // release 1328 (kept for its laid sites)
});
// The hidden conditions (Tim: "any number of conditions you might not be aware of"). All of `all`, and at least one of `any`; each
// reads a count the save already keeps. Fitting a cloud: far travel, and the high, open, wind-bound ways.
//   explored  sections explored (save.explored)            level  the Wayfarer's level
//   falls     deaths from falls and pits (save.nimbus.quest.falls; Tim 2026-12-19, in place of tiles glided)  skyway Cloud Hold summit skyways crossed (feats summitSkyways)
//   hunts     relics found with the Relic Hunter (relicHunt.spider.finds)
//   peaks     the Relic Hunter's sense of the peaks (relicHunt.region.weights.peaks: new ground, entries, clears among the heights)
export const NIMBUS_QUEST = Object.freeze({
  v: 2,
  all: Object.freeze({ explored: 45, level: 8 }),
  any: Object.freeze({ falls: 150, skyway: 1, hunts: 2, peaks: 8 }),
});
const plain = (value) => !!value && typeof value === "object" && !Array.isArray(value);
const cheb = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
const exploredCount = (save) => Object.keys(plain(save?.explored) ? save.explored : {}).length;

// What the conditions read now (for the tests and the field guide; never shown).
// The ground a death counts as a fall into (game.ts resolveDeath): the drops and pits, never lava or deep water.
export const NIMBUS_FALL_KINDS = Object.freeze(["abyss", "canyon", "slipMere"]);
// A death by falling, counted on the Nimbus's own record until its lead is given (game.ts resolveDeath).
export function noteNimbusFall(save) { const q = save?.nimbus?.quest; if (!q || q.granted === true) return; q.falls = Math.min(1e6, (Number.isInteger(q.falls) && q.falls > 0 ? q.falls : 0) + 1); }
export function nimbusQuestCounts(save) {
  const c = save?.feats?.counts || {};
  return { explored: exploredCount(save), level: Math.max(1, Math.floor(Number(save?.level) || 1)), falls: Number(save?.nimbus?.quest?.falls) || 0, skyway: Number(c.summitSkyways) || 0,
    hunts: Number(save?.relicHunt?.spider?.finds) || 0, peaks: Number(save?.relicHunt?.region?.weights?.peaks) || 0 };
}
export function nimbusQuestMet(save) {
  const n = nimbusQuestCounts(save), Q = NIMBUS_QUEST;
  for (const k in Q.all) if (!(n[k] >= Q.all[k])) return false;
  for (const k in Q.any) if (n[k] >= Q.any[k]) return true;
  return false;
}

// ---------------------------------------------------------------- the site (version 2: placed when the lead is granted)
function ringAt(d, k) { const s = 2 * d, side = Math.floor(k / s), j = k % s; return side === 0 ? [-d + j, -d] : side === 1 ? [d, -d + j] : side === 2 ? [d - j, d] : [-d, d - j]; }
const RING_TOTAL = (() => { let c = 0; for (let d = NIMBUS_FIND.rings.min; d <= NIMBUS_FIND.rings.max; d++) c += 8 * d; return c; })();
// The candidate with index i round (ox, oy): rings outward, each from a seeded start. Null past the last ring.
export function nimbusFindCandidate(seed, ox, oy, i) {
  let k = i; for (let d = NIMBUS_FIND.rings.min; d <= NIMBUS_FIND.rings.max; d++) { const m = 8 * d; if (k < m) { const st = hashSeed(`${seed}:${NIMBUS_FIND.key}:${ox},${oy}:${d}`) % m, [x, y] = ringAt(d, (k + st) % m); return { rx: ox + x, ry: oy + y }; } k -= m; }
  return null;
}
const hostable = (save, rx, ry) => { const key = `${rx},${ry}`; return !save?.explored?.[key] && !save?.atlas?.[key] && !townAt(save, rx, ry) && guideHostable(save?.seed, "shrine", rx, ry); };
// The first hostable candidate from index `from`, or null.
export function nimbusSiteFrom(save, ox, oy, from = 0) {
  for (let i = from; i < RING_TOTAL; i++) { const c = nimbusFindCandidate(save.seed, ox, oy, i); if (c && hostable(save, c.rx, c.ry)) return { rx: c.rx, ry: c.ry, i }; }
  return null;
}
// The site as it stands (never chosen here: a lead places it).
export function chooseNimbusFind(save) { const n = ensureNimbus(save); return n?.find || null; }

const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openTiles(map) { // the tiles the find's own rule allows, in map order
  const width = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, height = Math.floor(map.tiles.length / width), entry = map.entry || { x: width / 2, y: height / 2 }, E = NIMBUS_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), spots = [];
  for (const tile of map.tiles) if (tile && !tile.blocked && !tile.environment && !tile.structure && !tile.chasm && !tile.elev && tile.x >= E && tile.y >= E && tile.x < width - E && tile.y < height - E && Math.hypot(tile.x - entry.x, tile.y - entry.y) >= NIMBUS_FIND.away && !taken.has(`${tile.x},${tile.y}`) && !HAZARD.test(String(tile.kind))) spots.push(tile);
  return spots;
}
const spotKey = (find) => (find.v === 2 ? NIMBUS_FIND.key : NIMBUS_FIND.v1.key);
function openSpot(map, seed, find) { return reachableFindTile(map, openTiles(map), hashSeed(`${seed}:${spotKey(find)}-at:${find.rx},${find.ry}`)); }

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

// Lays the rest on its section (the last object, after every other find): its spot is chosen only on ground seen for the first
// time; a v2 site that cannot be laid there passes to its next candidate (returns { moved: true } so the lead can follow).
export function layNimbusFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const find = chooseNimbusFind(save); if (!find || find.rx !== rx || find.ry !== ry) return null;
  if (!Number.isFinite(find.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, find) : null;
    if (!at) { if (!homePass(save, find, "nimbus")) passOn(save, find); return null; } /* a re-homed site passes on round its new place (relic-hunter.ts RELIC_LEADS.rehome), as every find's does */
    find.x = at.x; find.y = at.y; find.place = FIND_PLACE.v;
  } else if (!(find.place >= FIND_PLACE.v)) settleFindSpot(map, find, openTiles(map));
  if (map.objects?.some((o) => o.kind === "nimbusRest" || o.kind === "nimbusRestEmpty")) return null;
  const object = nimbusRestObject(find); (map.objects ||= []).push(object); return object;
}
// A site that cannot be laid moves to its next candidate (v2: the same rings round where the lead was granted; none left: the
// lead lapses and is granted again later). The rumour and a hunt locked on it follow (nimbusFollow).
function passOn(save, find) {
  const n = save.nimbus; if (find.v !== 2) { n.find = null; n.quest.granted = false; n.quest.told = false; return; }
  const next = nimbusSiteFrom(save, find.ox, find.oy, find.i + 1);
  if (next) { find.rx = next.rx; find.ry = next.ry; find.i = next.i; } else { n.find = null; n.quest.granted = false; n.quest.told = false; n.quest.tryAt = exploredCount(save); }
}

const direction = (dx, dy) => `${dy < 0 ? "north" : dy > 0 ? "south" : ""}${dx > 0 ? "east" : dx < 0 ? "west" : ""}`;
export function nimbusScent(save, rx, ry) {
  const find = save?.nimbus?.find; if (!plain(find) || find.state !== "waiting") return null;
  const dx = find.rx - rx, dy = find.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > NIMBUS_FIND.scent) return null;
  return `The air goes still and cool: a cloud lies low nearby, ${direction(dx, dy)}, one section away.`;
}

// Stepping onto the cloud: the Nimbus is hers for good, and equipped: its own slot before the Lattice opens, a free Lattice slot
// after (game.ts). Returns the message to say.
export function openNimbusRest(save, object) {
  const state = ensureNimbus(save), find = state?.find;
  const canonical = (object?.kind === "nimbusRest" || object?.kind === "nimbusRestEmpty") && !!find && object.id === `nimbus-rest:${find.rx},${find.ry}` && Number.isFinite(find.x) && Number.isFinite(find.y) && object.x === find.x && object.y === find.y;
  if (!canonical) return { ok: false, first: false, message: "Nothing rests here." };
  if (find.state === "opened" || state.owned) { find.state = "opened"; Object.assign(object, { kind: "nimbusRestEmpty", state: "opened", actions: [], name: NIMBUS_FIND.opened }); return { ok: true, first: false, message: "The basin is empty: the cloud already rides with you." }; }
  if (find.state !== "waiting") return { ok: false, first: false, message: "Nothing rests here." };
  Object.assign(object, { kind: "nimbusRestEmpty", state: "opened", actions: [], name: NIMBUS_FIND.opened });
  find.state = "opened"; state.owned = true; state.quest.granted = true;
  return { ok: true, first: true, message: `The little cloud slides under your feet and stays. ${NIMBUS.name} is yours: you move faster, and your dodges go quicker and farther.` };
}

// ---------------------------------------------------------------- the lead
const WAYS = Object.freeze(["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"]);
const wayOf = (dx, dy) => (!dx && !dy ? "here" : WAYS[((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8]);
export const nimbusHuntLock = (find) => ({ id: "find:nimbus:-1", src: "find", field: "nimbus", rx: find.rx, ry: find.ry, name: NIMBUS_FIND.lead.name, cls: "relic" });
// The lead's rumour for the site as it stands, from (rx, ry); `spider`: told by the Relic Hunter.
export function nimbusRumour(save, rx, ry, spider = false) {
  const find = save?.nimbus?.find, L = NIMBUS_FIND.lead; if (!plain(find)) return null;
  const way = wayOf(find.rx - rx, find.ry - ry), d = cheb(find.rx, find.ry, rx, ry);
  return { id: L.id, kind: L.kind, text: spider ? L.spider(way, d) : L.line(way, d), rx: find.rx, ry: find.ry, name: L.name, ...(spider ? { spider: true } : {}) };
}
// The grant: the conditions hold, nothing is owned or waiting, and (after a grant that found no site) `retry` new sections have
// passed. Places the site from (rx, ry) and returns { rumour, banner, detail, lock? } to tell, or null. Pure over the save.
export function nimbusGrant(save, rx, ry, spiderOwned = false) {
  const n = ensureNimbus(save); if (!n || n.owned || n.find || n.quest.granted) return null;
  if (n.quest.tryAt >= 0 && exploredCount(save) - n.quest.tryAt < NIMBUS_FIND.retry) return null;
  if (!nimbusQuestMet(save)) return null;
  const at = nimbusSiteFrom(save, rx, ry, 0); if (!at) { n.quest.tryAt = exploredCount(save); return null; }
  n.find = { v: NIMBUS_FIND.v, i: at.i, rx: at.rx, ry: at.ry, ox: rx, oy: ry, state: "waiting" }; n.quest.granted = true; n.quest.told = true; n.quest.tryAt = -1;
  const rumour = nimbusRumour(save, rx, ry, spiderOwned), L = NIMBUS_FIND.lead;
  return { rumour, banner: L.banner, detail: L.detail(wayOf(at.rx - rx, at.ry - ry), cheb(at.rx, at.ry, rx, ry)), lock: spiderOwned ? nimbusHuntLock(n.find) : null };
}
// A 1328 site kept (laid, still waiting) with no lead told yet: its lead now.
export function nimbusKeptLead(save, rx, ry, spiderOwned = false) {
  const n = save?.nimbus; if (!n || n.owned || !plain(n.find) || n.find.state !== "waiting" || n.quest.told) return null;
  n.quest.told = true; return { rumour: nimbusRumour(save, rx, ry, spiderOwned), banner: NIMBUS_FIND.lead.banner, detail: NIMBUS_FIND.lead.detail(wayOf(n.find.rx - rx, n.find.ry - ry), cheb(n.find.rx, n.find.ry, rx, ry)), lock: spiderOwned ? nimbusHuntLock(n.find) : null };
}
// Whether the rumour still points at something (leads.ts rumourLive): the rest still waits.
export const nimbusLeadLive = (save, r) => r?.kind === NIMBUS_FIND.lead.kind && plain(save?.nimbus?.find) && save.nimbus.find.state === "waiting" && !nimbusOwned(save);

// ---------------------------------------------------------------- on the Game (game.ts loadArea, overworld, after every other find)
// The hand-over to the Lattice, the lead (granted or a kept 1328 site's), laying the rest (and the lead following a site passed on),
// then the scent. `quiet`: nothing else said a message this load (release 1328's rule: never cover one). Returns what it told.
export function nimbusArrive(game, firstSeen, quiet) {
  const save = game.save, n = ensureNimbus(save); if (!n) return null;
  const notice = (title, detail) => { (game.questNotices ||= []).push({ title, detail, kind: "discovery" }); };
  const say = (text) => { if (quiet && text) { game.message = text; quiet = false; } };
  const hand = nimbusHandOver(save); if (hand?.message) { notice(NIMBUS.name.toUpperCase(), hand.message); say(hand.message); }
  const spider = save.relicHunt?.spider?.owned === true, told = nimbusGrant(save, game.rx, game.ry, spider) || nimbusKeptLead(save, game.rx, game.ry, spider);
  if (told?.rumour) {
    recordRumour(save, told.rumour, "nimbus-rest"); notice(told.banner, told.detail); say(told.rumour.text);
    if (told.lock && !save.relicHunt?.spider?.lock) huntLock(save, told.lock); // the spider walks her there when it hunts nothing else
    game.journalNimbus?.(told.rumour.text);
  }
  const was = n.find ? `${n.find.rx},${n.find.ry}` : "", lockedHere = save.relicHunt?.spider?.lock?.field === "nimbus";
  layNimbusFind(game.map, save, game.rx, game.ry, firstSeen);
  const f = save.nimbus.find, now = f ? `${f.rx},${f.ry}` : "";
  if (was && now !== was) follow(save, game.rx, game.ry, lockedHere); // passed on: the lead, a pin and a hunt follow it
  const ns = nimbusScent(save, game.rx, game.ry); if (ns) say(ns);
  return told;
}
function follow(save, rx, ry, relock) {
  const f = save.nimbus.find, L = NIMBUS_FIND.lead, old = (save.leads?.rumours || []).find((r) => r?.id === L.id), pinned = save.guidance?.pin?.name === L.name;
  if (!f) { if (pinned) setCompassChoice(save, {}); return; }
  if (old) { const { rumour } = recordRumour(save, { ...old, rx: f.rx, ry: f.ry }, old.by || "nimbus-rest", old.at); if (pinned) { const zone = rumourZone(save, rumour); setCompassChoice(save, { pin: { rx: f.rx, ry: f.ry, name: L.name, ...(zone ? { zone } : {}) } }); } }
  if (relock && save.relicHunt?.spider?.owned) huntLock(save, nimbusHuntLock(f));
}
