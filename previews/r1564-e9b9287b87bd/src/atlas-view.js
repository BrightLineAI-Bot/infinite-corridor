// The Atlas at every scale (release 205; Tim, 2026-10-19: "I need to be able to zoom out way farther … a region view or
// a worldview … zoom to region … see more of the map at large"). Pure helpers for main.ts: the zoom range, framing a
// set of sections, and the places a player can jump to (the explored world, each region they have heard, and the
// towns, districts and Wayglasses inside it), plus the shared optional route-panel renderer.
import { calcineTarget, calcineFollowQuest } from "./calcine.js?v=r1564-e9b9287b87bd"; // the Calcine's outer quests
import { secondWayfarerTarget } from "./second-wayfarer.js?v=r1564-e9b9287b87bd";
import { watcherQuestTarget } from "./watcher-gate.js?v=r1564-e9b9287b87bd"; // the Watcher's arc, step 3: Kept, Out There
import { trailOfFollow, trailTarget } from "./thread-trails.js?v=r1564-e9b9287b87bd"; // 2026-11-21: a followed thread (the Washing at Sallowby)
import { nearestCrossing } from "./leads.js?v=r1564-e9b9287b87bd"; // Progression Phase 4: the Cairn Keeper's errand on an Exploration journey
import { exploring } from "./journey-start.js?v=r1564-e9b9287b87bd";
import { questOfFollow } from "./quests.js?v=r1564-e9b9287b87bd"; import { questTarget } from "./quest-places.js?v=r1564-e9b9287b87bd"; // progression Phase 7: a followed quest
import { READINGS, READING_ORDER, readingAt, readingKnown } from "./lore.js?v=r1564-e9b9287b87bd";
import { hamletStands, legacyMouthHamlet, hamletIdentity } from "./settlements.js?v=r1564-e9b9287b87bd";
import { PENTAGON, parsePentagonId, pentagonPlan, pentagonLinkKey, pentagonCentre, pentagonCompleted } from "./pentagon.js?v=r1564-e9b9287b87bd";
import { dungeonPointDiscovered } from "./dungeon-framework.js?v=r1564-e9b9287b87bd";
import { labFogOf, labFogState } from "./labyrinths.js?v=r1564-e9b9287b87bd";
import { TALL_TOWERS } from "./tall-towers.js?v=r1564-e9b9287b87bd";
import { sectionSignals } from "./world.js?v=r1564-e9b9287b87bd"; import { wonderAt } from "./wonders.js?v=r1564-e9b9287b87bd"; import { APERTURE_BANDS, apertureBand, compareSplit } from "./items.js?v=r1564-e9b9287b87bd"; import { hashSeed, rng } from "./random.js?v=r1564-e9b9287b87bd"; // the compass's nearby places (2026-11-25; 2026-11-26: only the five kinds Tim named)
import { worldBeastsHeld, WORLD_BEASTS, WORLD_BEAST_IDS } from "./world-beasts.js?v=r1564-e9b9287b87bd"; import { guideHost } from "./waymark-guides.js?v=r1564-e9b9287b87bd";

const DUNGEON_ROUTE_TAGS = { exit: "OUT", deepReturn: "RETURN", buildingStair: "STAIR", deepTransition: "PASSAGE", deepStair: "DEEP STAIR", annexStair: "DOWN", warpDais: "DAIS", deepPortal: "PORTAL", deepShortcut: "SHORTCUT", emberDoor: "EMBER DOOR", labGate: "DOOR" };
export const DUNGEON_DOOR_WAYPOINTS = { max: 3 };

// Door-navigation receipts use area-scoped IDs so repeated generator-local names
// (for example `building-exit`) cannot collide. Keep this pure: Atlas inspection
// must neither create navigation state nor repair a save as a side effect.
export const dungeonDoorId = (areaId, door) => { const id = String(typeof door === "string" ? door : door?.id); return id.startsWith(`${areaId}::`) ? id : `${areaId}::${id}`; };
export function dungeonDoorWaypointIds(save, areaId) {
  const raw = save?.dungeonDoorNavigation?.areas?.[areaId]?.waypointDoorIds;
  const out = [];
  for (const id of Array.isArray(raw) ? raw : []) if (typeof id === "string" && id.startsWith(`${areaId}::`) && !out.includes(id) && out.length < DUNGEON_DOOR_WAYPOINTS.max) out.push(id);
  return out;
}

function markDungeonDoors(save, areaId, doors, candidates = null) {
  const area = save?.dungeonDoorNavigation?.areas?.[areaId] || {}, visited = new Set(Array.isArray(area.visitedDoorIds) ? area.visitedDoorIds : []);
  const marks = dungeonDoorWaypointIds(save, areaId), byId = new Map(marks.map((id, i) => [id, i + 1]));
  const selectable = Array.isArray(candidates) ? new Set(candidates.map(d => dungeonDoorId(areaId, d))) : null;
  return doors.map((door) => {
    const doorId = dungeonDoorId(areaId, door), mark = byId.get(doorId) || null;
    return { ...door, doorId, areaId, selected: mark !== null, mark, visitMark: area.arrivalDoorId === doorId ? "arrival" : visited.has(doorId) ? "visited" : "known", selectable: !selectable || selectable.has(doorId) };
  });
}

// Shared pure model for the floor map, Compass and close-view door rendering.
// A route is disclosed by the same chunk/fog rules as the dungeon map. Secret
// objects and hidden state never leak merely because their object was generated.
export function discoveredDungeonDoors(save, map, { areaId = map?.id, previous = null, candidates = null } = {}) {
  if (!map || !areaId) return [];
  const visible = point => point && dungeonPointDiscovered(map, point) && labFogState(map, point.x, point.y) > 0;
  const pentagon = map.building?.pentagon && parsePentagonId(map.id);
  if (pentagon) return markDungeonDoors(save, areaId, pentagonDoorRows(save, map, previous).filter(door=>visible(door)&&pentagonDoorSeen(save,areaId,door)), candidates);
  const knownLevels = new Set(map.deepProgress?.discoveredLevelIds || save?.consequences?.dungeons?.[areaId]?.deep?.discoveredLevelIds || []), levels = map.levels || [];
  const synthetic = (Array.isArray(candidates) ? candidates : []).filter(o => o.synthetic && o.kind === "doorway");
  const doors = [...(map.objects || []), ...synthetic].filter(o => (DUNGEON_ROUTE_TAGS[o.kind] || o.kind === "doorway") && o.state !== "hidden" && !o.secretDoor && visible(o)).map(o => {
    const targetId = o.toLevelId || o.targetLevelId, targetLevel = knownLevels.has(targetId) && levels.find(q => q.id === targetId);
    const dir = o.dir || o.direction, direction = o.kind === "doorway" ? "DOOR" : dir === "up" ? "UP" : dir === "down" ? "DOWN" : dir === "door" ? "DOOR" : dir === "roof" || dir === "roofExit" ? "ROOF / OUT" : DUNGEON_ROUTE_TAGS[o.kind];
    return { id: o.id, x: o.x, y: o.y, kind: o.kind, direction, tag: direction, back: false, blocked: o.kind === "labGate" && o.state !== "open",
      target: targetId ? targetLevel?.name || "Unexplored level" : o.toId ? "Another chamber" : o.kind === "exit" || o.kind === "deepReturn" ? "Way out" : o.kind === "labGate" || o.kind === "doorway" ? "The other side" : "Route marker" };
  });
  return markDungeonDoors(save, areaId, doors, candidates);
}

const navigationDoorMemo = new WeakMap();
const navigationRoute = o => !!(DUNGEON_ROUTE_TAGS[o?.kind] || o?.kind === "pentShortcut");
function navigationInputsMatch(prior, map, areaId, state, fog, candidates, history) {
  if (!prior || prior.areaId !== areaId || prior.revealed !== map._dungeonRevealed || prior.revealedSize !== (map._dungeonRevealed?.size || 0) || prior.fogStamp !== (fog?.stamp || 0) || prior.arrival !== state.arrivalDoorId || prior.seen !== state.seenDoorIds || prior.visited !== state.visitedDoorIds || prior.waypoints !== state.waypointDoorIds || prior.labOpen !== history?.labOpen || prior.labKeys !== history?.labKeys || prior.pentBosses !== history?.pentBosses) return false;
  for (const p of prior.plates) if (p.tile.build !== p.build) return false;
  if (candidates !== prior.candidateSource) { const list = Array.isArray(candidates) ? candidates : [], oldCandidates = prior.candidates; if (list.length !== oldCandidates.length) return false;
    for (let i = 0; i < list.length; i++) { const a = list[i], b = oldCandidates[i]; if (a.id !== b.id || a.x !== b.x || a.y !== b.y || a.kind !== b.kind || !!a.synthetic !== b.synthetic) return false; } }
  let n = 0; for (const o of map.objects || []) if (navigationRoute(o)) { const b = prior.routes[n++]; if (!b || o !== b.object || o.id !== b.id || o.x !== b.x || o.y !== b.y || o.state !== b.state || !!o.secretDoor !== b.secret || o.unsealed !== b.unsealed || o.kind !== b.kind || o.toId !== b.toId) return false; }
  return n === prior.routes.length;
}
// Allocation-free on an unchanged frame. The key follows every input that can
// disclose or alter a door: dungeon chunks, labyrinth fog, object state, and
// the area's durable arrival/visited/waypoint receipts.
export function dungeonNavigationDoors(save, map, areaId = map?.id, candidates = null) {
  if (!map || !areaId || !(map.building?.labyrinth || map.building?.pentagon)) return [];
  const state = save?.dungeonDoorNavigation?.areas?.[areaId] || {}, fog = labFogOf(map), history = save?.consequences?.dungeons?.[map.building?.base ? `${map.building.base}:f1` : areaId];
  const prior = navigationDoorMemo.get(map); if (navigationInputsMatch(prior, map, areaId, state, fog, candidates, history)) return prior.value;
  const visited = new Set(Array.isArray(state.visitedDoorIds) ? state.visitedDoorIds : []), slots = new Map(dungeonDoorWaypointIds(save, areaId).map((id, i) => [id, i + 1]));
  const value = discoveredDungeonDoors(save, map, { areaId, candidates }).filter(door=>door.selectable).map(door => ({
    id: door.doorId, x: door.x, y: door.y, label: `${door.tag} · ${door.target}`,
    mark: state.arrivalDoorId === door.doorId ? "arrival" : visited.has(door.doorId) ? "visited" : "known",
    slot: slots.get(door.doorId) || null, kind: door.kind, blocked: !!door.blocked
  }));
  const candidateSnapshot = (Array.isArray(candidates) ? candidates : []).map(o => ({ id: o.id, x: o.x, y: o.y, kind: o.kind, synthetic: !!o.synthetic })), routes = [], plates = [];
  for (const o of map.objects || []) if (navigationRoute(o)) routes.push({ object: o, id: o.id, x: o.x, y: o.y, state: o.state, secret: !!o.secretDoor, unsealed: o.unsealed, kind: o.kind, toId: o.toId });
  for (const tile of map.tiles || []) if (tile.plate) plates.push({ tile, build: tile.build });
  navigationDoorMemo.set(map, { areaId, revealed: map._dungeonRevealed, revealedSize: map._dungeonRevealed?.size || 0, fogStamp: fog?.stamp || 0, arrival: state.arrivalDoorId, seen: state.seenDoorIds, visited: state.visitedDoorIds, waypoints: state.waypointDoorIds, labOpen: history?.labOpen, labKeys: history?.labKeys, pentBosses: history?.pentBosses, candidateSource: candidates, candidates: candidateSnapshot, routes, plates, value }); return value;
}

// The same floor and visibility contract as the Atlas, with no destination generation.
export function dungeonWayfinding(save, map, player, { current = true, areaId = map?.id, previous = null, candidates = null } = {}) {
  if (!map) return null;
  const pentagon = pentagonWayfinding(save, map, player, previous, candidates);
  if (pentagon) return { ...pentagon, position: current ? pentagon.position : null, arrival: current ? pentagon.arrival : null, arrivalLabel: "ARRIVAL", previous: current ? pentagon.previous : null };
  const visible = point => point && dungeonPointDiscovered(map, point) && labFogState(map, point.x, point.y) > 0;
  const doors = discoveredDungeonDoors(save, map, { areaId, previous, candidates });
  const saved = save?.session?.floorEntry, arrival = current && !map.multiLevel && saved?.id === areaId && visible(saved) ? { x: saved.x, y: saved.y } : null;
  return { doors, previous: null, arrival: arrival || (current && visible(map.entry) ? { x: map.entry.x, y: map.entry.y } : null), arrivalLabel: arrival ? "ARRIVAL" : "FLOOR ENTRY",
    position: current ? { x: Math.round(player.x), y: Math.round(player.y) } : null };
}

// Read-only Pentagon wayfinding. Chamber discovery is already durable in labSeen;
// never generate another chamber, infer visit order from it, or name an unseen room.
export function pentagonWayfinding(save, map, player, previous = null, candidates = null) {
  const B = map?.building, p = B?.pentagon && parsePentagonId(map.id);
  if (!p) return null;
  const plan = pentagonPlan(p.seed, p.cx, p.cy, p.V), history = save?.consequences?.dungeons?.[`${B.base}:f1`] || {};
  const seen = new Set((Array.isArray(history.labSeen) ? history.labSeen : []).filter(Number.isInteger));
  seen.add(p.n);
  const rooms = plan.nodes.filter(n => seen.has(n.n)).map(n => ({ id: `${p.base}:f${n.n + 1}`, name: n.name, current: n.n === p.n,
    floor: n.kind === "outer" ? "Outer ring" : n.kind === "heart" ? `Heart ${Number(n.id.slice(1)) + 1}` : "Inner ring" }));
  const known = new Map(rooms.map(n => [n.id, n])), prior = previous?.to === map.id && known.get(previous.from);
  const byNode = new Map(plan.nodes.filter(n => seen.has(n.n)).map(n => [n.id, known.get(`${p.base}:f${n.n + 1}`)]));
  const opened = new Set(history.labOpen || []), connections = [];
  // A known pair proves only a mapped connection, never which door was traversed.
  // Secret edges and optional parallel landings have no durable traversal receipt.
  for (const edge of plan.edges) {
    const from = byNode.get(edge.a), to = byNode.get(edge.b);
    if (!from || !to || edge.secret || (edge.shortcut && !opened.has(edge.shortcut))) continue;
    const heart = edge.a.startsWith("h") && edge.b.startsWith("h"), upper = heart && plan.nodes.find(n => n.id === edge.a);
    const sealed = edge.sigil && !(p.V >= 4 ? (history.pentOpened || []).includes(`e:${edge.a}-${edge.b}`) : history.pentSigil);
    const plate = edge.plate && !opened.has(`plate:${plan.nodes.find(n => n.id === edge.plate)?.n}`);
    const keeper = heart && upper?.boss && (p.V === 2 || p.V >= 4) && !(history.pentBosses || []).includes(upper.n);
    connections.push({ from: from.id, to: to.id, source: from.name, destination: to.name,
      kind: heart ? "Stair" : edge.shortcut ? "Opened door shortcut" : "Door", note: sealed ? "sigil sealed" : plate ? "pressure plate" : keeper ? "descent held by keeper" : "" });
  }
  for (const link of plan.links || []) {
    const from = byNode.get(link.near), to = byNode.get(link.deep);
    if (from && to && opened.has(pentagonLinkKey(link.id))) connections.push({ from: from.id, to: to.id, source: from.name, destination: to.name, kind: "Opened shortcut", note: "" });
  }
  const doorRows = pentagonDoorRows(save, map, previous, known);
  const doors = markDungeonDoors(save, map.id, candidates ? doorRows.filter(door=>pentagonDoorSeen(save,map.id,door)) : doorRows, candidates);
  const entry = save?.session?.floorEntry;
  const arrival = entry?.id === map.id && Number.isFinite(entry.x) && Number.isFinite(entry.y) ? { x: entry.x, y: entry.y } : null;
  return { rooms, connections, doors, previous: prior?.name || null, arrival, position: { x: Math.round(player.x), y: Math.round(player.y) } };
}

function pentagonDoorSeen(save,areaId,door){
  const nav=save?.dungeonDoorNavigation?.areas?.[areaId],id=dungeonDoorId(areaId,door);
  return !!(nav?.seenDoorIds?.includes(id)||nav?.visitedDoorIds?.includes(id)||nav?.arrivalDoorId===id);
}
function pentagonDoorRows(save, map, previous = null, knownRooms = null) {
  const B = map?.building, p = B?.pentagon && parsePentagonId(map.id);
  if (!p) return [];
  const plan = pentagonPlan(p.seed, p.cx, p.cy, p.V), history = save?.consequences?.dungeons?.[`${B.base}:f1`] || {};
  const seen = new Set((Array.isArray(history.labSeen) ? history.labSeen : []).filter(Number.isInteger)); seen.add(p.n);
  const known = knownRooms || new Map(plan.nodes.filter(n => seen.has(n.n)).map(n => [`${p.base}:f${n.n + 1}`, { id: `${p.base}:f${n.n + 1}`, name: n.name }]));
  const prior = previous?.to === map.id && known.get(previous.from);
  return (map.objects || []).filter(o => ["buildingStair", "exit", "pentShortcut"].includes(o.kind) && o.state !== "hidden" && (!o.secretDoor || known.has(o.toId))).map(o => {
    const destination = known.get(o.toId), back = !!prior && o.toId === prior.id;
    const blocked = !!((o.lock && !(history.labKeys || []).includes(o.lock)) || (o.barred && !(history.labOpen || []).includes(o.shortcutKey)) || (o.sigil && !o.unsealed) || (o.bossGate && !(history.pentBosses || []).includes(B.node)) || (o.plateLock && !(history.labOpen || []).includes(`plate:${B.node}`) && !map.tiles?.some(t => t.plate && t.build === "stone")) || (o.gate === "levers" && (history.pentLevers || []).length < PENTAGON.levers) || (o.kind === "pentShortcut" && o.end !== "deep" && !(history.labOpen || []).includes(pentagonLinkKey(o.link))));
    const direction = o.kind === "exit" ? "OUT" : o.kind === "pentShortcut" ? "SHORTCUT" : o.dir === "up" ? "UP" : o.dir === "down" ? "DOWN" : "DOOR";
    return { id: o.id, x: o.x, y: o.y, kind: o.kind, direction, back, blocked, target: destination?.name || (o.kind === "exit" ? "Outside" : "Unexplored"), tag: `${back ? "BACK · " : ""}${direction}${blocked ? " · LOCKED" : ""}` };
  });
}

// The compass points only at an objective (Tim, 2026-11-12: "I don't think the compass should point at anything unless you
// have an objective, like if he gives you a quest... Otherwise you can just wander."). Tim, 2026-11-19: the compass is sticky and
// points at exactly the one target the player last actively chose (save.guidance, written only by types.ts setCompassChoice): a
// pin (the Journal's "Point compass here", a quest row of the compass menu), a followed source (a hunt or quest accepted, or one of
// the player's own markers chosen in the menu; compassFollowTarget), or an objective chosen by tapping the compass or in the menu
// (a pick). Nothing else retargets it: no tracked hunt, far quest, waymark cue, nearer seed hunt or marker leads by itself. A
// chosen target that is finished or gone gives no needle until the next choice. Pure: main.ts navigationTargets passes what it
// already has (the pin, the follow, the pick's objective, the section's waymark objects, the hatchling's rescue).
export const COMPASS_HUNT_LIVE = Object.freeze(["accepted", "tracking", "target-located"]);
export const COMPASS_QUEST_CUES = Object.freeze({
  leads: Object.freeze(["crossing", "danger", "event"]), // the relay leads (Viewport tracking hunt): "follow the wayfinding marks toward the buried crossings", as since release 153
  errand: Object.freeze(["crossing"]),                    // the Cairn Keeper's errand: "go into any crossing"
});
// Which quest-without-a-section is open, if any: the relay leads first, then the Cairn Keeper's errand.
export function compassQuest(save) {
  const f = save?.narrative?.facts || {};
  if (f["leads.active"] && !f["leads.complete"]) return "leads";
  if (save?.arcana?.starter === "set" && !(save?.lore?.surveyor?.links || []).length) return "errand";
  return null;
}
// A waymark that leads to a crossing: a buried-crossing mark on ground seen before the guides, or a red mark that leads to a
// crossing (waymark guides, before any world beast wakes). An amber mark on guided ground leads to a skyway, not a crossing.
const crossingCue = (q) => q.guide ? !!q.crossing : q.signalKind === "crossing";
export function compassQuestCue(quest, cues) {
  const kinds = COMPASS_QUEST_CUES[quest]; if (!kinds) return null;
  const list = (cues || []).filter((q) => q?.kind === "wayfindingCue");
  if (quest === "errand") return list.find(crossingCue) || null;
  for (const kind of kinds) { const cue = list.find((q) => q.signalKind === kind); if (cue) return cue; }
  return null;
}
// Where a seed hunt (tall-towers.ts TALL_TOWERS.seedHunt) leads: in its own section the needle points at the seed itself, or at
// the door of the crossing it lies in. Since 2026-11-19 (Tim) only a hunt the player chose (a pick, seedHuntObjectives) leads it;
// the nearest live hunt is never followed by itself.
export function seedHuntGuidance(hunt, names = {}) {
  if (!hunt || hunt.state !== "active" || !Number.isInteger(hunt.rx) || !Number.isInteger(hunt.ry)) return null;
  const at = hunt.where === "crossing" ? hunt.door : (hunt.where === "ground" || hunt.where === "tree") ? hunt : null;
  return { area: "overworld", rx: hunt.rx, ry: hunt.ry, ...(at && Number.isInteger(at.x) && Number.isInteger(at.y) ? { x: at.x, y: at.y } : {}), kind: "guidance", name: `Seed hunt: ${names[hunt.kind] || "a seed"}` };
}
// Seed hunts in the compass's quest list (Tim, 2026-11-19: the seed hunt should be one of the quests the player cycles through
// by tapping the compass, so he can select it and have the compass point to it). Each live hunt (`hunts`, tall-towers.ts
// activeSeedHunts) is one entry, named by TALL_TOWERS.seedHunt.compassLabel, nearest first (then by tower id): a tracked entry is
// the compass's pick, so compassGuidance points at the hunt's section and, inside it, at the seed or at the door of its crossing
// (seedHuntGuidance's spot). Its pick key (`objectiveKey`) is the tower's, so it never stands in for another objective in the
// same section. Pure: a few objects per live hunt, built when main.ts rebuilds its objective list.
export const SEED_HUNT_PICK = "seed-hunt:";
export const objectiveKey = (o) => o?.kind === "seedHunt" ? `${SEED_HUNT_PICK}${o.tower}` : `${o?.rx},${o?.ry}`;
export function seedHuntObjectives(hunts, names = {}, rx = 0, ry = 0) {
  const out = [];
  for (const h of hunts || []) {
    const g = seedHuntGuidance(h, names); if (!g || typeof h.tower !== "string") continue;
    out.push({ kind: "seedHunt", tower: h.tower, rx: g.rx, ry: g.ry, ...(Number.isInteger(g.x) ? { x: g.x, y: g.y } : {}), name: TALL_TOWERS.seedHunt.compassLabel.replace("{seed}", names[h.kind] || "a seed") });
  }
  const far = (o) => Math.max(Math.abs(o.rx - rx), Math.abs(o.ry - ry));
  return out.sort((a, b) => far(a) - far(b) || (a.tower < b.tower ? -1 : a.tower > b.tower ? 1 : 0));
}
// 2026-11-25 (the compass, rebuilt): a pin on the Array Mouth (the Far Gate journal's "The Array Mouth", Paths' "The Far Array")
// follows the live Mouth, so it is never left at a coordinate the Listener has moved from; a rumour's pin keeps its hint zone.
export const MOUTH_PINS = Object.freeze(["The Array Mouth", "The Far Array"]);
export const mouthPin = (pin) => !!pin && MOUTH_PINS.includes(pin.name);
export function compassGuidance(save, { area = "overworld", pin = null, follow = null, pick = null, cues = [], rescue = null, here = null } = {}) {
  if (pin) { const c = mouthPin(pin) ? save?.relayNetwork?.coordinate : null, live = c && Number.isInteger(c.rx) && Number.isInteger(c.ry);
    const fo = save?.relicHunt?.spider?.focus, step = !live && typeof fo?.step === "string" && fo.step && fo.rx === pin.rx && fo.ry === pin.ry ? ` · ${fo.step}` : ""; // (2026-12-22) a relic reached in steps: the compass says which
    return { area: "overworld", rx: live ? c.rx : pin.rx, ry: live ? c.ry : pin.ry, kind: "guidance", name: `${pin.name}${step}`, ...(pin.zone && !live ? { zone: { ...pin.zone } } : {}) }; }
  if (follow) return compassFollowTarget(save, follow, { area, cues, rescue, here });
  if (area !== "overworld") return null;
  if (pick) return { area: "overworld", rx: pick.rx, ry: pick.ry, x: pick.x, y: pick.y, kind: "guidance", name: pick.name };
  return null;
}
// Where a followed source (save.guidance.follow) is now, or null when it is finished or gone. A hunt points at its target section
// while it is live (shown dormant indoors); a tracking hunt with no target yet follows the relay leads' waymarks, as since release
// 153. A far quest points at its centre while open; the rescue at its site; a quest with no fixed section at the section's
// waymarks (COMPASS_QUEST_CUES) while it is open; a marker at the Atlas waypoint or mark while it stands. Progression Phase 4
// (docs/progression-design.md 4.1): on an Exploration journey the Cairn Keeper's errand points at the nearest crossing instead
// from `here` ({ rx, ry, objects }: the Wayfarer's section and its loaded objects; leads.ts nearestCrossing); Classic keeps the waymarks.
export function compassFollowTarget(save, f, { area = "overworld", cues = [], rescue = null, here = null } = {}) {
  const at = (rx, ry, name, extra = {}) => ({ area: "overworld", rx, ry, ...extra, kind: "guidance", name });
  const ok = (o) => !!o && Number.isInteger(o.rx) && Number.isInteger(o.ry);
  const cue = (quest) => { if (area !== "overworld" || compassQuest(save) !== quest) return null; const c = compassQuestCue(quest, cues); return c ? at(c.targetRx, c.targetRy, c.name || "Quest signal") : null; };
  if (!f) return null;
  if (f.kind === "hunt") {
    const h = save?.viewport?.contracts?.[f.id];
    if (!h || !COMPASS_HUNT_LIVE.includes(h.status)) return null;
    return ok(h.target) ? at(h.target.rx, h.target.ry, h.title || "Viewport guidance") : h.kind === "tracking" ? cue("leads") : null;
  }
  if (f.kind === "far") { const q = save?.farQuests?.[f.id]; return q?.status === "open" && ok(q) ? at(q.rx, q.ry, f.name || "Far quest") : null; }
  if (f.kind === "rescue") return ok(rescue) ? { ...rescue } : null;
  if (f.kind === "quest" && questOfFollow(f.id)) return questTarget(save, questOfFollow(f.id)); // progression Phase 7: the step's place (the giver's section, a Starfield crossing)
  if (f.kind === "quest" && trailOfFollow(f.id)) return trailTarget(save, trailOfFollow(f.id), area === "overworld" ? here : null); // a followed thread: the crossing that holds its next piece
  if (f.kind === "quest" && (f.id === "calcine" || calcineFollowQuest(f.id))) return calcineTarget(save, area === "overworld" ? here : null, f.id); // the Calcine's outer quests (calcine.ts): the chain's choice (the nearest open quest) or one quest's step
  if (f.kind === "quest" && f.id === "watcher") { const t = watcherQuestTarget(save); return t ? at(t.rx, t.ry, f.name || "Kept, Out There") : null; } // the Watcher's arc (watcher-gate.ts): the Lidwardens' shrine, then (step 4) the eye site
  if (f.kind === "quest") return f.id === "second" ? secondWayfarerTarget(save) : f.id === "errand" && here && area === "overworld" && compassQuest(save) === "errand" && exploring(save) ? nearestCrossing(save, here.rx | 0, here.ry | 0, here.objects) || cue(f.id) : cue(f.id); // the Second Wayfarer: the next sighting, and its trace once laid
  if (f.kind === "marker") {
    if (f.id === "waypoint") { const w = save?.manualWaypoint; return ok(w) && (w.area == null || w.area === "overworld") ? at(w.rx, w.ry, String(w.label || COMPASS_MENU.waypointName)) : null; }
    const color = Number(String(f.id).slice(5)), m = normalizeMapMarks(save?.mapMarks).find((q) => q.color === color);
    return m ? at(m.rx, m.ry, `${MAP_MARKS.names[m.color]} mark`) : null;
  }
  return null;
}

// Arriving at the compass's target (Tim, 2026-11-19: "WAYPOINT REACHED" for whatever the compass points at, once per arrival). The
// rule is the needle's: a target with no site position is reached on its section; a site within a section, and a dungeon door
// point, within `radius` tiles (the door needle's own .45). The banner fires once as the arrival starts; it re-arms when the
// Wayfarer leaves, the target changes, or the player chooses again (compassArrivalReset). The state is one small object reused
// every HUD frame (no per-frame allocation); `id` and the coordinates say which target was reached.
export const COMPASS_ARRIVAL = Object.freeze({ radius: .45, site: 1.5, banner: "WAYPOINT REACHED" }); // site: an overworld spot, measured in the open (the door radius is too tight there)
// An overworld target `g` (navigationTargets' guidance) reached by a Wayfarer at (px, py) in section (rx, ry) of `area`. A site
// is measured to the middle of its tile, as the needle aims.
export function compassTargetArrived(g, area, rx, ry, px, py) {
  if (!g || area !== g.area) return false;
  // a hinted lead (2026-11-25): with a site, its section; without one, anywhere inside its zone (the warm glow)
  const z = g.zone; if (z && !z.site) { const S = COMPASS_RIBBON.section, zx = (z.rx - rx) * S + S / 2 - px, zy = (z.ry - ry) * S + S / 2 - py; return Math.sqrt(zx * zx + zy * zy) / S <= Math.max(.5, Math.min(COMPASS_RIBBON.hint.maxRadius, Number(z.r) || 1)); }
  if (g.rx !== rx || g.ry !== ry) return false;
  if (!Number.isFinite(g.x)) return true;
  return Math.hypot(g.x + .5 - px, g.y + .5 - py) < COMPASS_ARRIVAL.site;
}
// `quiet` (2026-11-25): a journey resumed while standing at its target records the arrival without a second banner.
export const compassArrivalState = (quiet = false) => ({ on: false, id: null, rx: NaN, ry: NaN, x: NaN, y: NaN, quiet, count: 0 }); // count: arrivals announced (the Ribbon's collapse and the haptic tick follow it)
export function compassArrivalReset(s) { s.on = false; return s; }
// One HUD frame: `on` whether the target is reached now. True only on the frame an arrival starts (show the banner then).
export function compassArrivalStep(s, on, id = null, rx = NaN, ry = NaN, x = NaN, y = NaN) {
  if (!on) { s.on = false; s.quiet = false; return false; }
  if (s.on && s.id === id && Object.is(s.rx, rx) && Object.is(s.ry, ry) && Object.is(s.x, x) && Object.is(s.y, y)) return false;
  s.on = true; s.id = id; s.rx = rx; s.ry = ry; s.x = x; s.y = y; if (s.quiet) { s.quiet = false; return false; } s.count = (s.count | 0) + 1; return true;
}

// A section is `base × zoom` pixels across. Below `detail` the Atlas switches to its world view: one coloured cell per
// section from a cached image, with markers at a fixed size. `step` is the factor of one zoom press.
export const ATLAS_ZOOM = { base: 52, min: .02, max: 3.2, detail: .45, step: 1.35, placeZoom: 1.6 };
export const clampZoom = (z) => { const n = Number(z); return Number.isFinite(n) ? Math.max(ATLAS_ZOOM.min, Math.min(ATLAS_ZOOM.max, n)) : 1; };
export function sectionPixels(zoom) { return ATLAS_ZOOM.base * zoom; }
export function worldView(zoom) { return zoom < ATLAS_ZOOM.detail; }

export function exploredSections(save) {
  return Object.keys(save?.explored || {}).map((k) => k.split(",").map(Number)).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
}
export function boundsOf(list) {
  if (!list.length) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of list) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  return { minX, minY, maxX, maxY };
}
// The centre and zoom that show `bounds` whole in a w × h view, with a section of margin.
export function frame(bounds, w, h) {
  if (!bounds) return null;
  const sw = bounds.maxX - bounds.minX + 3, sh = bounds.maxY - bounds.minY + 3;
  return { x: Math.round((bounds.minX + bounds.maxX) / 2), y: Math.round((bounds.minY + bounds.maxY) / 2), zoom: clampZoom(Math.min(w / sw, h / sh) / ATLAS_ZOOM.base) };
}
// Tapping a Wayglass on the zoomed-out Atlas (Tim, 2026-12-27: "I still can't [warp] to [Wayglasses] beyond 526"). In the
// world view a section is a pixel or three, so a finger rarely lands on (or one section beside) the Wayglass it aims at; the
// tap then chose nothing and the "Activated Wayglass" list stayed on the section the Atlas opened on. There a tap within `px`
// screen pixels of a Wayglass marker means that Wayglass: the nearest one, lit or not (`sites` are the Wayglass markers drawn,
// `lit` the Wayglasses travel can reach). Detail view (a section wider than `px`) keeps the section-and-neighbour rule.
export const ATLAS_WAYGLASS_TAP = { px: 18 };
// The Wayglass section a tap at fractional section coordinates (fx, fy) means, at `cell` pixels a section, or null.
// `lit` is save.checkpoints; `sites` is a list of { rx, ry } Wayglass markers (lit or not).
export function wayglassAtTap(lit, sites, fx, fy, cell, px = ATLAS_WAYGLASS_TAP.px) {
  if (!(cell > 0) || !Number.isFinite(fx) || !Number.isFinite(fy)) return null;
  const reach = px / cell; let best = null, bd = Infinity;
  const consider = (rx, ry) => { if (!Number.isInteger(rx) || !Number.isInteger(ry)) return; const d = Math.hypot(rx - fx, ry - fy); if (d <= reach && (d < bd || (d === bd && lit?.[`${rx},${ry}`]))) { bd = d; best = { rx, ry }; } };
  for (const c of Object.values(lit || {})) consider(c?.rx, c?.ry);
  for (const s of sites || []) consider(s?.rx, s?.ry);
  return best;
}
// How far an arrow press moves the view: a third of what is on screen, at least one section.
export function panStep(zoom, w) { return Math.max(1, Math.round(w / sectionPixels(zoom) / 3)); }

const PLACE_KINDS = { checkpoint: "Wayglass", architecturalDistrict: "District", watcherTomb: "Watcher's Shrine" }; // release 465: Watcher's shrines in Go to… // shelters are no longer listed (release 213)
// Everywhere worth jumping to, grouped by region. Regions not yet heard are grouped as "Elsewhere" and never named.
export function atlasPlaces(save) {
  const groups = new Map(), all = exploredSections(save);
  const groupFor = (rx, ry) => { const id = readingAt(rx, ry), known = readingKnown(save, id), key = known ? id : "elsewhere"; if (!groups.has(key)) groups.set(key, { id: key, name: known ? READINGS[id].name : "Elsewhere", sections: [], places: [] }); return groups.get(key); };
  for (const [rx, ry] of all) {
    const g = groupFor(rx, ry), record = save.atlas?.[`${rx},${ry}`];
    g.sections.push([rx, ry]);
    if (rx === 0 && ry === 0) g.places.push({ name: "Ember Refuge", kind: "refuge", rx, ry });
    if (record?.hamletVersion && (hamletStands(save.seed, rx, ry, record.landscapeVersion || 0) || legacyMouthHamlet(save, rx, ry) || (save.hometowns?.towns || []).some((t) => t.rx === rx && t.ry === ry))) g.places.push({ name: hamletIdentity(save.seed, rx, ry).name, kind: "hamlet", rx, ry });
    for (const s of record?.sites || []) if (PLACE_KINDS[s.kind]) g.places.push({ name: s.name && s.name !== s.kind ? s.name : PLACE_KINDS[s.kind], kind: s.kind, rx, ry });
  }
  const order = [...READING_ORDER, "elsewhere"];
  return [...groups.values()].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)).map((g) => ({ ...g, bounds: boundsOf(g.sections), places: g.places.sort((a, b) => a.name.localeCompare(b.name)) }));
}

// Map marks (release 355; Tim, 2026-10-23: "three... points of interest markers that you can just set on some place on
// the map. The compass won't navigate to them... whenever you open up the map... places can be highlighted... with a
// couple different colors"). save.mapMarks (additive): up to `max` sections, each with its own colour. Marking a marked
// section clears it. Only the Atlas draws them; navigation never reads them.
export const MAP_MARKS = { max: 3, colors: ["#ff7ab6", "#7dffa0", "#b48cff"], names: ["Rose", "Green", "Violet"] };
export function normalizeMapMarks(list) {
  const out = [], used = new Set();
  for (const m of Array.isArray(list) ? list : []) {
    const rx = Number(m?.rx), ry = Number(m?.ry), c = Number(m?.color);
    if (!Number.isInteger(rx) || !Number.isInteger(ry) || out.some((q) => q.rx === rx && q.ry === ry) || out.length >= MAP_MARKS.max) continue;
    const color = Number.isInteger(c) && c >= 0 && c < MAP_MARKS.colors.length && !used.has(c) ? c : MAP_MARKS.colors.findIndex((_, i) => !used.has(i));
    used.add(color); out.push({ rx, ry, color });
  }
  return out;
}
export const mapMarkAt = (save, rx, ry) => (save?.mapMarks || []).find((m) => m.rx === rx && m.ry === ry) || null;
export function toggleMapMark(save, rx, ry) {
  const marks = (save.mapMarks = normalizeMapMarks(save.mapMarks)), here = mapMarkAt(save, rx, ry);
  if (here) { save.mapMarks = marks.filter((m) => m !== here); return { ok: true, message: `${MAP_MARKS.names[here.color]} mark cleared.` }; }
  if (marks.length >= MAP_MARKS.max) return { ok: false, message: `All ${MAP_MARKS.max} marks are set. Select a marked section to clear one.` };
  const color = MAP_MARKS.colors.findIndex((_, i) => !marks.some((m) => m.color === i));
  marks.push({ rx, ry, color });
  return { ok: true, message: `${MAP_MARKS.names[color]} mark set on ${rx}, ${ry}.` };
}

// Shared by the production Atlas and the scratch-only Proving Ground witness.
export function renderDungeonWayfindingPanel(panel, view, map, { onToggleDoor = null } = {}) {
  const doc = panel.ownerDocument; panel.classList.add("dungeon-wayfinding");
  panel.hidden=!view;panel.replaceChildren();if(!view)return;
  const heading=doc.createElement("p");heading.textContent=view.position?`You are here: ${map.name} · ${view.position.x}, ${view.position.y}. ${view.previous?`Previous chamber: ${view.previous}. BACK marks doors returning there.`:"Previous route unavailable."}`:`Inspecting ${map.levelName||map.name}. Your position and arrival are on the current floor.`;panel.append(heading);
  if(view.arrival){const entry=doc.createElement("p");entry.textContent=`${view.arrivalLabel}: ${view.arrival.x}, ${view.arrival.y}`;panel.append(entry)}
  const routes=doc.createElement("ul");routes.setAttribute("aria-label","Known floor routes");const selected=view.doors.filter(d=>d.selected).length;for(const [i,door] of view.doors.entries()){const row=doc.createElement("li"),text=doc.createElement("span"),receipt=door.visitMark==="arrival"?"ARRIVAL · ":door.visitMark==="visited"?"TRAVERSED · ":"";row.className="dungeon-door-row";row.setAttribute("data-door-id",door.doorId||"");text.textContent=`${i+1}. ${door.mark?`MARK ${door.mark} · `:""}${receipt}${door.tag} · ${door.back?"Return to":door.direction==="OUT"?"Leave for":"Onward to"} ${door.target} · ${door.x}, ${door.y}`;row.append(text);if(onToggleDoor&&door.doorId&&door.selectable!==false){const button=doc.createElement("button");button.type="button";button.className="dungeon-door-waypoint";button.textContent=door.selected?"Remove":"Add";button.setAttribute("aria-pressed",door.selected?"true":"false");button.setAttribute("aria-label",`${door.selected?"Remove":"Add"} waypoint for ${door.tag} at ${door.x}, ${door.y}`);button.disabled=!door.selected&&selected>=DUNGEON_DOOR_WAYPOINTS.max;button.onclick=()=>onToggleDoor(door,!door.selected);row.append(button)}routes.append(row)}panel.append(routes);
  if(!view.rooms){const note=doc.createElement("p");note.textContent="Only discovered markers are listed. Doors and routes may still require a key, objective or mechanism.";panel.append(note);return}
  const known=doc.createElement("details"),summary=doc.createElement("summary");summary.textContent=`Discovered chambers (${view.rooms.length})`;known.append(summary);const list=doc.createElement("ul");for(const room of view.rooms){const row=doc.createElement("li");row.textContent=`${room.floor} · ${room.name}${room.current?" · YOU ARE HERE":""}`;list.append(row)}known.append(list);panel.append(known);
  const connections=doc.createElement("details"),connectionTitle=doc.createElement("summary");connectionTitle.textContent=`Mapped connections (${view.connections.length})`;connections.append(connectionTitle);const explanation=doc.createElement("p");explanation.textContent="Between discovered chambers. This is not a record of travel order; secret doors and unrecorded side routes are omitted.";connections.append(explanation);const edges=doc.createElement("ul");for(const edge of view.connections){const row=doc.createElement("li");row.textContent=`${edge.source} ↔ ${edge.destination} · ${edge.kind}${edge.note?` · ${edge.note}`:""}`;edges.append(row)}connections.append(edges);panel.append(connections);
}

// The compass's quick menu (Tim, 2026-11-19: "holding the compass opens a quick compass menu... listing everything the compass
// can point at"; then "purely a quick chooser: pick which of your existing quests/objectives (or existing map markers) the
// compass points you toward. It must not create or place new markers. Keep it fast: open, tap one, done"). Pure: main.ts
// gathers what the compass can already point at and this groups it into rows. Each row's `choose` says how main.ts points the
// compass, by the mechanisms it already has: "pin" (save.guidance.pin, as the Journal's "Point compass here"), "pick"
// (save.guidance.pick, the tap cycle's choice), "door" (the dungeon tap cycle's door point) or "none" (let the compass go, as the
// cycle's last tap). The marks (save.mapMarks) and the waypoint (save.manualWaypoint) are only read: never added, moved or cleared.
// 2026-11-19 (Tim: the compass is sticky; markers are opt-in): a row may also choose "follow" (types.ts save.guidance.follow): a
// quest that carries a followed source (a hunt, far quest, the rescue, a quest that follows waymarks) and each of your markers,
// which the needle then follows only because it was chosen here. The followed row is exactly the choice, never a guess.
export const COMPASS_MENU = Object.freeze({
  title: "Point the compass",
  groups: Object.freeze({ quests: "Quests", seedHunts: "Seed hunts", nearby: "Nearby objectives", markers: "Your markers", doors: "Door points" }),
  order: Object.freeze(["quests", "seedHunts", "nearby", "markers", "doors"]),
  waypointName: "Your waypoint",
  waymarksHint: "follows the waymarks",
});
export function compassHeadingWords(dx, dy) {
  if (!dx && !dy) return "here";
  return `${dy < 0 ? "north" : dy > 0 ? "south" : ""}${dy && dx ? "-" : ""}${dx < 0 ? "west" : dx > 0 ? "east" : ""}`;
}
// "3 sections north-east" or "this section": the cheap hint each overworld row carries.
export function compassSectionHint(rx, ry, hereRx, hereRy) {
  const dx = rx - hereRx, dy = ry - hereRy, away = Math.max(Math.abs(dx), Math.abs(dy));
  return away ? `${away} section${away === 1 ? "" : "s"} ${compassHeadingWords(dx, dy)}` : "this section";
}
const sectionOk = (o) => !!o && Number.isInteger(o.rx) && Number.isInteger(o.ry);
// opts: area ("overworld" | "dungeon" | other), here {rx, ry, x, y}, quests [{title, at:{rx,ry}|null, follow?}] (main.ts activeQuests),
// objectives [{kind, rx, ry, name, tag?}] (the tap cycle's list, seed hunts first), waypoint (save.manualWaypoint), marks
// (save.mapMarks), doors [{id, slot, label, x, y}] (the dungeon tap cycle's points), and what the needle follows now: pin
// (save.guidance.pin), follow (save.guidance.follow), pickKey (the tap cycle's pick), doorPick (the dungeon pick). Returns { groups: [{ id, title, rows: [{ id, label, hint, tag, color, current, choose }] }],
// count, clearable }. At most one row is `current`. Built only when the menu opens (never per frame).
export function compassMenuModel({ area = "overworld", here = {}, quests = [], objectives = [], waypoint = null, marks = [], doors = [], pin = null, follow = null, pickKey = null, doorPick = null } = {}) {
  const groups = Object.fromEntries(COMPASS_MENU.order.map((id) => [id, []]));
  const hint = (o) => compassSectionHint(o.rx, o.ry, here.rx | 0, here.ry | 0);
  if (area === "dungeon") {
    const list = (doors || []).filter((d) => d && d.id != null);
    const live = list.find((d) => d.id === doorPick) || list[0] || null; // as the dungeon compass points (main.ts pointDungeonCompass)
    for (const d of list) {
      const dx = Number(d.x) - Number(here.x), dy = Number(d.y) - Number(here.y), far = Math.hypot(dx, dy);
      const words = compassHeadingWords(Math.abs(dx) < .5 ? 0 : Math.sign(dx), Math.abs(dy) < .5 ? 0 : Math.sign(dy));
      groups.doors.push({ id: `door:${d.id}`, label: `Door point ${d.slot}: ${d.label}`, hint: !Number.isFinite(far) ? "" : far < .45 ? "here" : `${Math.max(1, Math.round(far))} paces ${words}`, tag: "", current: d === live, choose: { kind: "door", id: d.id } });
    }
  } else if (area === "overworld") {
    for (const q of quests || []) {
      const f = q?.follow && typeof q.follow === "object" && q.follow.kind ? q.follow : null;
      if (f) groups.quests.push({ id: `follow:${f.kind}:${f.id ?? ""}`, label: String(q.title), hint: sectionOk(q.at) ? hint(q.at) : COMPASS_MENU.waymarksHint, tag: "", ...(sectionOk(q.at) ? { rx: q.at.rx, ry: q.at.ry } : {}), choose: { kind: "follow", follow: f, name: String(q.title) } });
      else if (sectionOk(q?.at)) groups.quests.push({ id: `quest:${q.pin || q.title}:${q.at.rx},${q.at.ry}`, label: String(q.title), hint: q.zone && sectionOk(q.zone) ? `about ${hint(q.zone)}` : hint(q.at), tag: "", /* 2026-11-26: a rumour is an area: its middle, never its site */ rx: q.at.rx, ry: q.at.ry, choose: { kind: "pin", rx: q.at.rx, ry: q.at.ry, name: String(q.pin || q.title), /* menus phase 2: a lead's pin name, when its title changed (main.ts activeQuests) */ ...(q.zone ? { zone: q.zone } : {}) } });
    }
    for (const o of objectives || []) {
      if (!sectionOk(o)) continue;
      const key = objectiveKey(o), row = { id: `pick:${key}`, label: String(o.name), hint: hint(o), tag: o.kind === "seedHunt" ? "" : String(o.tag || ""), rx: o.rx, ry: o.ry, key, choose: { kind: "pick", key, rx: o.rx, ry: o.ry, name: String(o.name) } };
      (o.kind === "seedHunt" ? groups.seedHunts : groups.nearby).push(row);
    }
    if (sectionOk(waypoint) && (waypoint.area == null || waypoint.area === "overworld")) { const name = String(waypoint.label || COMPASS_MENU.waypointName); groups.markers.push({ id: "waypoint", label: name, hint: hint(waypoint), tag: "Waypoint", color: "#5fe7ee", rx: waypoint.rx, ry: waypoint.ry, choose: { kind: "follow", follow: { kind: "marker", id: "waypoint" }, name } }); }
    for (const m of normalizeMapMarks(marks)) { const name = `${MAP_MARKS.names[m.color]} mark`; groups.markers.push({ id: `mark:${m.color}`, label: name, hint: hint(m), tag: `Section ${m.rx}, ${m.ry}`, color: MAP_MARKS.colors[m.color], rx: m.rx, ry: m.ry, choose: { kind: "follow", follow: { kind: "marker", id: `mark:${m.color}` }, name } }); }
    // the one row the needle follows now, exactly the choice: a pin (by section and name, then by section alone), else the
    // followed source, else the tap cycle's pick. Nothing is highlighted for a needle the player did not choose.
    const all = COMPASS_MENU.order.flatMap((id) => groups[id]), at = (r, t) => r.rx === t.rx && r.ry === t.ry;
    const live = sectionOk(pin) ? (all.find((r) => r.choose.kind === "pin" && at(r, pin) && r.choose.name === pin.name) || all.find((r) => r.choose.kind === "pin" && at(r, pin)))
      : follow?.kind ? all.find((r) => r.choose.kind === "follow" && r.choose.follow.kind === follow.kind && (r.choose.follow.id ?? null) === (follow.id ?? null))
      : pickKey != null ? all.find((r) => r.key === pickKey) : null;
    for (const r of all) r.current = r === live;
  }
  const out = COMPASS_MENU.order.filter((id) => groups[id].length).map((id) => ({ id, title: COMPASS_MENU.groups[id], rows: groups[id] }));
  return { groups: out, count: out.reduce((n, g) => n + g.rows.length, 0), clearable: area === "overworld" && (sectionOk(pin) || !!follow?.kind || pickKey != null) };
}

// ================================================================ the Quests page (menus phase 3; Tim, 2026-12-17: "every kind of quest in one place")
// The Journal's Quests tab holds every lead the game keeps, in sub-groups, each as the same card. main.ts questBoard() gathers the
// live leads once (activeQuests, the rumours, milestones, hinted threads and challenges) and both this page and the compass's hold
// menu read that one list (the menu takes the rows with a place, as before). Each entry names its `kind`; KINDS says its sub-group
// and its small type tag. Pure: no DOM, no save writes; the page is built only when it is opened, never per frame. The last
// sub-tab is a per-device convenience (main.ts QUEST_TAB_KEY in localStorage), never the save.
export const QUEST_PAGE = Object.freeze({
  tabs: Object.freeze([["arcs", "Main arcs"], ["quests", "Quests"], ["stories", "Stories"], ["relics", "Relic hunts"], ["region", "Region & world"], ["rumours", "Rumours"], ["done", "Done"]]),
  first: "quests", // a first look, or a remembered sub-tab no longer shown
  // the Journal's old tabs, and pointers from elsewhere, land on their sub-group (and, in Main arcs, open that arc's page)
  modes: Object.freeze({ quests: Object.freeze({}), arcana: Object.freeze({ sub: "stories" }), gate: Object.freeze({ sub: "arcs", focus: "listener" }), watcher: Object.freeze({ sub: "arcs", focus: "watcher" }), dungeons: Object.freeze({ sub: "region", focus: "deep" }), relics: Object.freeze({ sub: "relics" }) }),
  kinds: Object.freeze({
    watcher: Object.freeze({ group: "arcs", tag: "Watcher" }), listener: Object.freeze({ group: "arcs", tag: "Listener" }), calcine: Object.freeze({ group: "arcs", tag: "Calcine" }), second: Object.freeze({ group: "arcs", tag: "Second Wayfarer" }),
    quest: Object.freeze({ group: "quests", tag: "Quest" }), deed: Object.freeze({ group: "quests", tag: "Deed" }), errand: Object.freeze({ group: "quests", tag: "Errand" }), rescue: Object.freeze({ group: "quests", tag: "Rescue" }),
    thread: Object.freeze({ group: "stories", tag: "Thread" }), story: Object.freeze({ group: "stories", tag: "Story" }),
    relic: Object.freeze({ group: "relics", tag: "Relic lead" }),
    hunt: Object.freeze({ group: "region", tag: "Hunt" }), far: Object.freeze({ group: "region", tag: "Far quest" }), beast: Object.freeze({ group: "region", tag: "World beast" }), enemy: Object.freeze({ group: "region", tag: "Great enemy" }), relay: Object.freeze({ group: "region", tag: "Relays" }), challenge: Object.freeze({ group: "region", tag: "Challenge" }),
    rumour: Object.freeze({ group: "rumours", tag: "Rumour" }), milestone: Object.freeze({ group: "rumours", tag: "Milestone" }),
  }),
  // a sub-group shown with nothing in it says, in a line, where to go (a group that cannot hold anything yet is hidden instead)
  empty: Object.freeze({
    quests: "No one has asked anything of you yet. Talk to the people of the Refuge: Maud by the cairn has work, and Old Quillon gives errands on the road.",
    region: "Nothing out in the wide world yet. Viewport's board in the Refuge posts hunts; far quests, world beasts and the challenges you find wait here.",
    rumours: "No rumours yet. Townsfolk and travellers tell them as you talk.",
  }),
  tracked: Object.freeze({ title: "Tracked", none: "The needle rests. Point it at a quest below, or hold the compass to choose.", stop: "Stop pointing", point: "Point compass here", pointed: "Compass points here" }),
});
// A Journal mode ("quests", "quests:stories", or an old tab's id) as { sub, focus }, or null when it is not the Quests page.
export function questModeOf(mode) {
  const m = String(mode ?? "");
  if (m.startsWith("quests:")) { const sub = m.slice(7); return QUEST_PAGE.tabs.some(([id]) => id === sub) ? { sub } : {}; }
  return Object.hasOwn(QUEST_PAGE.modes, m) ? { ...QUEST_PAGE.modes[m] } : null;
}
// The sub-group and tag of an entry's kind (an unknown kind is a plain quest).
export const questKind = (kind) => QUEST_PAGE.kinds[kind] || QUEST_PAGE.kinds.quest;
// The entries sorted into their sub-groups, in the order given (the compass menu's order within each).
export function questGroups(entries = []) {
  const out = Object.fromEntries(QUEST_PAGE.tabs.map(([id]) => [id, []]));
  for (const e of entries || []) if (e && e.title) out[questKind(e.kind).group].push(e);
  return out;
}
// The sub-tabs shown: Relic hunts once the spider is owned or a relic is found (`relics`), Done once something is (`done` > 0);
// every other sub-group always, with its empty line when it holds nothing.
export function questTabsShown({ relics = false, done = 0 } = {}) {
  return QUEST_PAGE.tabs.filter(([id]) => (id === "relics" ? !!relics : id === "done" ? done > 0 : true));
}
// The sub-tab to open: the one asked for, else the one remembered, else the first, each only while it is shown.
export function questTabPick(want, remembered, shown) {
  const ok = (id) => typeof id === "string" && shown.some(([s]) => s === id);
  return ok(want) ? want : ok(remembered) ? remembered : ok(QUEST_PAGE.first) ? QUEST_PAGE.first : shown[0]?.[0] || QUEST_PAGE.first;
}
// The one entry the compass follows now (main.ts marks it `current` through types.ts compassChoiceIs), or null.
export const questTracked = (entries = []) => (entries || []).find((e) => e && e.current) || null;
// "section 4, -2 · 3 sections north-east": where a card's lead lies from here; a rumour is an area (its zone), never its site.
export function questWhere(e, hereRx = 0, hereRy = 0) {
  const zone = e?.zone && Number.isFinite(e.zone.rx) ? e.zone : null, near = zone || (e?.at && Number.isInteger(e.at.rx) && Number.isInteger(e.at.ry) ? e.at : null);
  if (!near) return "";
  const dx = near.rx - (hereRx | 0), dy = near.ry - (hereRy | 0), away = Math.max(Math.abs(dx), Math.abs(dy));
  const place = zone ? `somewhere within ${Math.round(zone.r)} sections of ${near.rx},${near.ry}` : `section ${near.rx},${near.ry}`;
  return `${place} · ${away ? `${away} section${away === 1 ? "" : "s"} ${compassHeadingWords(dx, dy)}` : zone ? "around here" : "in this section"}`;
}

// ================================================================ the menu hub (menus phase 4; Tim, 2026-12-17; phase 5 the same day)
// The pause menu is the hub: Resume first, then five tiles (Pack · Quests · World · Arcanum · Options), two to a row with Options
// across the bottom, each with a small drawn icon (index.html) and one live line, worked out only as the hub opens (main.ts
// refreshHub). Phase 5 (Tim: "nobody pauses needing the bestiary"): no Bestiary tile, it is a World sub-tab; "Build" is the
// Arcanum again (spells, glyphs, echoes and passives; the Pack holds gear). Every section panel wears one header (the section's
// icon and name, "‹ Menu" and the X). Back goes up one level (menuBackStep). The last tab of a section is a per-device convenience
// (main.ts MENU_TAB_KEY in localStorage); its scroll position lasts the session. No save change. Pure: no DOM.
export const MENU_HUB = Object.freeze({
  // [section, tile label, the tile's button id in index.html]
  tiles: Object.freeze([["pack", "Pack", "pausedPack"], ["quests", "Quests", "pausedJournal"], ["world", "World", "pausedMap"], ["arcanum", "Arcanum", "pausedArcanum"], ["options", "Options", "pausedOptions"]]),
  // the panel behind each section (World opens its last sub-tab: the Atlas, or a page of the Journal panel)
  routes: Object.freeze({ pack: "pack", quests: "journal:quests", world: "world", arcanum: "arcanum", options: "options" }),
  fadeMs: 140, // hub ↔ section and tab ↔ tab (styles.css --menu-fade); none under Reduce motion or Safe mode
  // Soft synthesized cues on the Effects volume, silent in Safe mode or muted: [Hz, start s, length s, wave, peak gain, glide to Hz].
  sounds: Object.freeze({
    tick: Object.freeze([Object.freeze([2093, 0, 0.035, "sine", 0.035, 0])]), // a tab
    confirm: Object.freeze([Object.freeze([523.25, 0, 0.05, "triangle", 0.06, 0]), Object.freeze([196, 0.008, 0.11, "sine", 0.07, 0])]), // a tile, an advance button
    close: Object.freeze([Object.freeze([620, 0, 0.16, "sine", 0.04, 240])]), // the X, Resume, back to the game
  }),
});
export const hubSection = (id) => MENU_HUB.tiles.find(([s]) => s === id) || null;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
// The tiles' one-line summaries from a few counts main.ts gathers as the hub opens.
export function hubLines({ carried = 0, marks = 0, quests = 0, tracked = false, met = 0, place = "", explored = 0, level = 1, free = 0, slot = 1, muted = false } = {}) {
  const n = (v) => Math.max(0, Math.floor(Number(v) || 0)), fmt = (v) => n(v).toLocaleString("en-US");
  return {
    pack: `${plural(n(carried), "piece")} carried · ${fmt(marks)} marks`,
    quests: n(quests) ? `${plural(n(quests), "quest")} · ${tracked ? "1 tracked" : "none tracked"}` : tracked ? "1 tracked" : "No quests yet",
    world: [place, plural(n(explored), "section"), ...(n(met) ? [plural(n(met), "creature")] : [])].filter(Boolean).join(" · "),
    arcanum: `Level ${n(level) || 1} · ${n(free) ? `${plural(n(free), "point")} to spend` : "no points to spend"}`,
    options: `Journey ${n(slot) || 1} · sound ${muted ? "off" : "on"}`,
  };
}

// ================================================================ menus phase 7: the finishing pass (Tim, 2026-12-17)
// "New" dots: a small gold dot on a hub tile, a section tab and a list row while something inside is new and unseen. What has
// been seen is save.menuSeen (additive at schema 14; ensureMenuSeen runs in types.ts freshSave and migrateSave), kept small:
//   creatures, foundry, echoes, glyphs: how many entries of an append-only record (codex.creatures, codex.foundry, echoes.owned,
//     glyphCodex.glyphs, in their stored order) had been seen; the entries after that count are new.
//   gear: short hashes of the ids of the gear seen (the pack, what is worn, the sling, the other preset's), at most `gearCap`, replaced on each look.
//   quests: short hashes (questSeenKey) of the quest rows and story steps seen, at most `questCap`, oldest dropped first; null
//     until the Quests page is first worked out, when everything on it is taken as seen (menu-journal.ts questNews).
// A save without the record (every save before this) is seeded as all seen, so no dot lights at once. Unknown fields are kept.
// Viewing a tab marks what it shows as seen (markMenuSeen); the dots are worked out only as the hub or a tab opens, never per frame.
export const MENU_SEEN = Object.freeze({
  version: 1,
  counts: Object.freeze(["creatures", "foundry", "echoes", "glyphs"]),
  gearCap: 96, // EQUIPMENT_CAPACITY (60) + four worn + the sling's ten + the other preset's, with room
  questCap: 160, // quest rows and story steps: a board holds a few dozen
  questTabs: Object.freeze(["arcs", "quests", "stories", "region"]), // the Quests sub-tabs that carry dots (not rumours, relic hunts or Done)
});
const seenPlain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const keysOn = (o) => (seenPlain(o) ? Object.keys(o).filter((k) => o[k]) : []);
// The entries of each counted record, in stored order.
export function menuSeenRecords(save) {
  return { creatures: keysOn(save?.codex?.creatures), foundry: keysOn(save?.codex?.foundry), echoes: keysOn(save?.echoes?.owned), glyphs: keysOn(save?.glyphCodex?.glyphs) };
}
// A piece of gear's key: a short hash of its id (drops carry their own), else of its name.
export const gearSeenKey = (item) => hashSeed(String(item?.id ?? item?.name ?? "")).toString(36);
// Every piece the journey holds: the pack, what is worn, the sling, the other preset's.
export function gearHeld(save) {
  const out = [], put = (q) => { if (seenPlain(q) && q.slot) out.push(gearSeenKey(q)); };
  for (const q of Array.isArray(save?.inventory) ? save.inventory : []) put(q);
  for (const q of Object.values(seenPlain(save?.equipment) ? save.equipment : {})) put(q);
  for (const q of Array.isArray(save?.sling) ? save.sling : []) put(q);
  for (const set of Array.isArray(save?.presetGear) ? save.presetGear : []) for (const q of Object.values(seenPlain(set) ? set : {})) put(q);
  return [...new Set(out)];
}
const capTail = (list, cap) => (list.length > cap ? list.slice(list.length - cap) : list);
const cleanKeys = (v, cap) => capTail([...new Set((Array.isArray(v) ? v : []).filter((k) => typeof k === "string" && k))], cap);
// `raw`: the stored journey as read (migrateSave passes it: the save it builds starts from a fresh one, whose record must not stand
// in for a journey that never had one).
export function ensureMenuSeen(save, raw = save) {
  if (!save || typeof save !== "object") return save;
  const m = seenPlain(raw?.menuSeen) ? save.menuSeen : null;
  if (!seenPlain(m)) { // never recorded: everything the journey holds now counts as seen
    const r = menuSeenRecords(save);
    save.menuSeen = { v: MENU_SEEN.version, ...Object.fromEntries(MENU_SEEN.counts.map((k) => [k, r[k].length])), gear: capTail(gearHeld(save), MENU_SEEN.gearCap), quests: null };
    return save;
  }
  const out = { ...m, v: MENU_SEEN.version };
  for (const k of MENU_SEEN.counts) out[k] = Math.max(0, Math.floor(Number(m[k]) || 0));
  out.gear = cleanKeys(m.gear, MENU_SEEN.gearCap);
  out.quests = m.quests === null || m.quests === undefined ? null : cleanKeys(m.quests, MENU_SEEN.questCap);
  save.menuSeen = out;
  return save;
}
// What is new in one kind: for a counted kind the record's entries past the count; for "gear" the held pieces' keys not yet seen
// (pack pieces only: the pack is where they arrive); for "quests" the given keys not yet seen (none while it is still unseeded).
export function menuNew(save, kind, keys = null) {
  const m = save?.menuSeen;
  if (!seenPlain(m)) return [];
  if (MENU_SEEN.counts.includes(kind)) return menuSeenRecords(save)[kind].slice(Math.max(0, Number(m[kind]) || 0));
  if (kind === "gear") { const seen = new Set(Array.isArray(m.gear) ? m.gear : []); return [...new Set((Array.isArray(save.inventory) ? save.inventory : []).filter((q) => seenPlain(q) && q.slot).map(gearSeenKey))].filter((k) => !seen.has(k)); }
  if (kind === "quests") { if (!Array.isArray(m.quests)) return []; const seen = new Set(m.quests); return (keys || []).filter((k) => !seen.has(k)); }
  return [];
}
// Marks a kind seen (for "quests", the given keys). Returns true when the record changed (the caller then saves soon).
export function markMenuSeen(save, kind, keys = null) {
  if (!save || typeof save !== "object") return false;
  if (!seenPlain(save.menuSeen)) ensureMenuSeen(save);
  const m = save.menuSeen;
  if (MENU_SEEN.counts.includes(kind)) { const n = menuSeenRecords(save)[kind].length; if (m[kind] === n) return false; m[kind] = n; return true; }
  if (kind === "gear") { const next = capTail(gearHeld(save), MENU_SEEN.gearCap), was = Array.isArray(m.gear) ? m.gear : []; if (next.length === was.length && next.every((k, i) => k === was[i])) return false; m.gear = next; return true; }
  if (kind === "quests") {
    const was = Array.isArray(m.quests) ? m.quests : [], have = new Set(was), add = [...new Set(keys || [])].filter((k) => !have.has(k));
    if (Array.isArray(m.quests) && !add.length) return false;
    m.quests = capTail([...was, ...add], MENU_SEEN.questCap); return true;
  }
  return false;
}
// A quest row's key: its kind, its title and the first sentence of what to do next with the numbers taken out, so a count
// ticking ("3 of 5") is not a new step but a new instruction is. A story's step is its title and how far it has gone.
export function questSeenKey(e) {
  const next = String(e?.detail || "").split(/(?<=[.!?])\s/)[0].replace(/[-\u2212]?[\d,.]*\d/g, "#");
  return hashSeed(`${e?.kind || "quest"}|${e?.title || ""}|${next}`).toString(36);
}
export const storySeenKey = (title, count) => hashSeed(`story|${title}|${Math.max(0, Math.floor(Number(count) || 0))}`).toString(36);

// Gear compare chips (menus phase 7; Tim: only what changes against what you wear, as small + and − chips, green and red; a stat
// at 0% hidden). From items.ts compareItemStats: `shown` the changes (`text` "+4 Power", "−3% Reach"; `tone` up or down; a piece
// for an empty slot shows its non-zero stats as gains), `rest` the unchanged ones that are not zero (behind "+N more").
export function gearCompare(stats) {
  const { shown, rest } = compareSplit(stats), pct = (id) => ["reach", "movement", "ward"].includes(id);
  const mag = (q, v) => (pct(q.id) ? Math.round(Math.abs(v) * 100) : Math.round(Math.abs(v) * 100) / 100), unit = (q) => (pct(q.id) ? "%" : "");
  const chips = [];
  for (const q of shown) {
    const d = q.direction === "empty" ? q.value : q.difference, m = mag(q, d), up = d > 0;
    if (!m) continue; // a change that rounds to nothing (0%) is not shown
    chips.push({ id: q.id, tone: up ? "up" : "down", text: `${up ? "+" : "\u2212"}${m}${unit(q)} ${q.label}`, title: q.direction === "empty" ? "Into an empty slot" : `${m}${unit(q)} ${up ? "more" : "less"} than worn: ${q.formatted} against ${mag(q, q.current)}${unit(q)}` });
  }
  return { shown: chips, rest: rest.filter((q) => mag(q, q.value) !== 0).map((q) => ({ id: q.id, tone: "same", text: `${q.label} ${q.formatted}`, title: `Matches worn ${q.label.toLowerCase()}` })) };
}

// ================================================================ World (menus phase 5; Tim, 2026-12-17)
// World is one section with one sideways row of sub-tabs, the same row in the Atlas and on the other pages: the Atlas (its own
// panel), then the Bestiary, Regions & places, the Chronicle, Lore and the Map key (pages of the Journal panel, which now only
// hosts). It opens on its last sub-tab (per device, main.ts MENU_TAB_KEY); the HUD's Map button always opens the Atlas. The
// Journal's old tab ids still route here (worldModeOf), as the Quests page's do (questModeOf). Pure: no DOM.
export const WORLD_PAGE = Object.freeze({
  tabs: Object.freeze([["atlas", "Atlas"], ["bestiary", "Bestiary"], ["regions", "Regions & places"], ["chronicle", "Chronicle"], ["lore", "Lore"], ["key", "Map key"]]),
  first: "atlas",
  // the Journal's old tab ids (and the Tome's own sub-views) and where each now lands: { sub, focus }
  modes: Object.freeze({
    chronicle: Object.freeze({ sub: "chronicle" }), creatures: Object.freeze({ sub: "bestiary" }), bestiary: Object.freeze({ sub: "bestiary" }),
    places: Object.freeze({ sub: "regions", focus: "people" }), features: Object.freeze({ sub: "regions", focus: "features" }), regions: Object.freeze({ sub: "regions" }),
    rules: Object.freeze({ sub: "key" }), glossary: Object.freeze({ sub: "key", focus: "glossary" }), key: Object.freeze({ sub: "key" }),
    tome: Object.freeze({ sub: "lore" }), lore: Object.freeze({ sub: "lore" }), theatre: Object.freeze({ sub: "lore", focus: "theatre" }),
    taught: Object.freeze({ sub: "lore", view: "taught" }), atlas: Object.freeze({ sub: "atlas" }),
  }),
});
// A Journal mode as { sub, focus?, view?, creature? }, or null when it is not a World page. "world:<sub>" opens a sub-tab,
// "world:bestiary:<id>" a creature's page, "howto:<id>" an ability's how-to page (under Lore, as the Tome's compendium was).
export function worldModeOf(mode) {
  const m = String(mode ?? "");
  if (m.startsWith("howto:")) return { sub: "lore", view: "howto", howto: m.slice(6) };
  if (m.startsWith("world:")) {
    const [sub, ...rest] = m.slice(6).split(":"), id = rest.join(":");
    if (!WORLD_PAGE.tabs.some(([t]) => t === sub)) return { sub: WORLD_PAGE.first };
    return sub === "bestiary" && id ? { sub, creature: id } : id ? { sub, focus: id } : { sub };
  }
  return Object.hasOwn(WORLD_PAGE.modes, m) ? { ...WORLD_PAGE.modes[m] } : null;
}
// The sub-tab World opens on: the one asked for, else the one remembered on this device, else the Atlas.
export const worldTabPick = (want, remembered) => [want, remembered].find((id) => typeof id === "string" && WORLD_PAGE.tabs.some(([t]) => t === id)) || WORLD_PAGE.first;
// The section a Journal mode belongs to, for its header: the Quests page is Quests; everything else the Journal shows is World's.
export function journalSection(mode) {
  return questModeOf(String(mode ?? "")) ? "quests" : "world";
}
// Back, one level at a time: the compass's quick menu, then the creature viewer, then a sub-view (a creature's page, a how-to
// page, salvage picking) back to its section, then a section back to the hub, then the hub back to the game; in play, Back opens
// the hub.
export function menuBackStep({ compass = false, viewer = false, sub = false, section = false, hub = false } = {}) {
  return compass ? "compass" : viewer ? "viewer" : sub ? "sub" : section ? "hub" : hub ? "game" : "pause";
}

// ================================================================ menus phase 6: the Arcanum (Tim, 2026-12-17: the name stays)
// Its tabs in order: who you are (Wayfarer: the readouts and the five attributes, moved in from the Pack), what you cast and
// learn, what you set (Glyphs, Echoes, the Lattice), where to go next (Paths), and how each thing works (How-tos: the Tome's
// how-to entries for what the Arcanum holds). The Lattice tab is not drawn until the Lattice opens (transit-lattice.ts
// latticeOpen). The compendium groups the How-tos tab shows are progression.ts GROUPS ids; Lattice field passives only once
// the Lattice is open. Gear, supplies, mounts and marginalia stay in the Reciter's Tome (World → Lore). Pure: no DOM.
export const ARCANUM_PAGE = Object.freeze({
  tabs: Object.freeze([["wayfarer", "Wayfarer"], ["constellation", "Spells"], ["board", "Aperture"], ["glyphs", "Glyphs"], ["echoes", "Echoes"], ["lattice", "Lattice"], ["paths", "Paths"], ["howto", "How-tos"]].map((t) => Object.freeze(t))),
  howtoGroups: Object.freeze(["disciplines", "spells", "nodes", "forms", "lattice", "arcana", "arts", "awakened", "traversal", "echoes", "glyphs"]),
});
// The Aperture board's tab (aperture-board.ts, 2026-12-20) is not drawn until the board opens (boardOpen), as the Lattice's.
export const arcanumTabs = ({ lattice = false, board = false } = {}) => ARCANUM_PAGE.tabs.filter(([id]) => (id !== "lattice" || lattice) && (id !== "board" || board));
export const arcanumTabShown = (id, { lattice = false, board = false } = {}) => arcanumTabs({ lattice, board }).some(([t]) => t === id);
export const arcanumHowtoGroups = ({ lattice = false } = {}) => ARCANUM_PAGE.howtoGroups.filter((g) => g !== "lattice" || lattice);
// The readouts at the top of Arcanum → Wayfarer, from figures the menu already reads (game.ts characterStats, the damage as it
// lands: combat.ts wayfarerDamage): plain words, whole numbers, and only what counts: the weapon's own line only with a weapon
// held, reach and speed only above zero, the Threat Sigil only once it is set. Each is { label, value, note }.
export function wayfarerDials({ maxHp = 0, maxStamina = 0, reduction = 0, toughness = 0, melee = 0, magic = 0, weapon = null, reach = 0, speed = 0, threat = null } = {}) {
  const n = (v) => Number(v) || 0, whole = (v) => Math.round(n(v)).toLocaleString("en-US"), pct = (v) => Math.round(n(v) * 100), signed = (v) => `${n(v) < 0 ? "−" : "+"}${whole(Math.abs(n(v)))}`;
  const rows = [["Health", whole(maxHp)], ["Stamina", whole(maxStamina)], ["Resistance", `${pct(reduction)}%`, `toughness ${whole(toughness)}`], ["Melee", signed(melee)], ["Spells & shots", signed(magic)]];
  if (weapon && weapon.name) rows.push([String(weapon.name), signed(weapon.bonus), weapon.scaling ? `scales with ${weapon.scaling}` : ""]);
  if (pct(reach) > 0) rows.push(["Reach", `+${pct(reach)}%`, "melee and shots"]);
  if (pct(speed) > 0) rows.push(["Speed", `+${pct(speed)}%`, "on foot"]);
  if (threat && n(threat.step) > 0) rows.push(["Threat Sigil", `${n(threat.step)} of ${n(threat.max)}`, `foes +${pct(n(threat.damage) * n(threat.step))}% damage, +${pct(n(threat.health) * n(threat.step))}% health`]);
  return rows.map(([label, value, note = ""]) => ({ label, value, note }));
}
// Menus tighten (Tim, 2026-12-18: "if I have something in slot A and I want it to be in slot C I should just be able to drag it
// up into slot C and then those just swap"): Arcanum → Spells' slot rows swap by drag or by two taps. The gesture's numbers:
// a press on a row (not its letter) becomes a drag after `longPressMs` held still; moving more than `slopPx` first is a scroll and
// ends it; the letter (the handle) drags after `slopPx` of movement, and a press that never moves that far is a tap.
export const SLOT_DRAG = Object.freeze({ longPressMs: 380, slopPx: 8 });
// The setSlot calls (spell-slots.ts) that swap slots `from` and `to` of `slots`, in the order to try: setSlot puts a key in a slot
// and swaps whatever the other slot held, so one call swaps the pair. The first moves `to`'s key into `from`; the second, `from`'s
// key into `to` (the only one when `to` is empty, and the fallback when setSlot turns the first down). [] when nothing would move.
export function slotSwapPlan(slots, from, to) {
  if (!slots || from === to || !Object.hasOwn(slots, from) || !Object.hasOwn(slots, to)) return [];
  const x = slots[from] ?? null, y = slots[to] ?? null;
  if (x === y) return [];
  return [...(y ? [[from, y]] : []), ...(x ? [[to, x]] : [])];
}
// Which row a drag is over: the index of the [top, bottom] span holding `y` (the rows' rectangles, read once when the drag
// starts), else the nearest row while `y` is within `reach` of the list, else -1.
export function slotDropIndex(spans, y, reach = 24) {
  let best = -1, gap = Infinity;
  for (let i = 0; i < spans.length; i++) { const [top, bottom] = spans[i]; if (y >= top && y <= bottom) return i; const d = y < top ? top - y : y - bottom; if (d < gap) { gap = d; best = i; } }
  return gap <= reach ? best : -1;
}

// ================================================================ the Bestiary (menus phase 5; a World sub-tab)
// Every creature met, never one unmet (no spoilers), in two columns (one at large text), grouped by family with the world beasts
// and bosses first; filter chips with counts and a search over name and epithet. The old Creatures page ran about 52 screens on a
// level 41 journey; this one about 3. A row reads "Met", "Met · slain" or "Met · slain 3 · echo held". Kill counts come only from
// what the save already counts (world and room beasts, the Questing Beast, the Stalker, the Listener): elsewhere a kind is "slain"
// when its Echo is held or its record says defeated, and otherwise only met. No save change. Pure: no DOM.
export const BESTIARY = Object.freeze({
  families: Object.freeze([["world", "World beasts & bosses"], ["elite", "Elites"], ["corridor", "Corridor creatures"], ["beast", "Beasts"], ["spirit", "Spirits"], ["construct", "Constructs"], ["flesh", "Flesh & ooze"], ["sea", "Sea & grotto"], ["roof", "Roof dwellers"], ["foundry", "Foundry records"], ["other", "Others"]]),
  // The Bestiary's lore (2026-12-18, bestiary-lore.ts): two top-level categories, the major threats (the world family) apart from
  // every other creature, the families grouped inside each. Tim: each has its own story; the Corridor is as wide as an ocean.
  categories: Object.freeze([["threats", "Major threats", "The Corridor is as wide as an ocean, and all kinds of things are found in it. Each of these has its own story, and each goes after its own ends, as you do."], ["creatures", "Creatures", ""]]),
  threatFamilies: Object.freeze(["world"]),
  chips: Object.freeze([["all", "All"], ["threats", "Major threats"], ["creatures", "Creatures"], ["slain", "Slain"], ["met", "Not yet slain"]]),
  // the kinds that are not in the Monster Pack, by family
  kinds: Object.freeze({
    corridor: Object.freeze(["ashling", "glassMite", "sparkWarden", "ashenHound", "veilMoth", "rootBrute", "coilStalker", "cinderWisp", "voidSentinel", "hollowMarshal", "riftColossus", "mossGrazer", "lanternDoe", "hushling", "gateRevenant"]),
    sea: Object.freeze(["lanceeel", "ringcoil", "sinewake", "breachfin", "mireLeech", "bogLurker", "grottoEel", "angler", "abyssalBeast", "elderWyrm", "greywhale", "tyrantMosasaur", "undertowLeviathan", "reefKraken", "abyssalKraken", "stormkraken", "tentacle"]),
    elite: Object.freeze(["vesperwing", "gravitantBell", "mireApostle", "knifeChoir"]),
  }),
  bosses: Object.freeze(["world", "elite"]), // the Bosses chip
  // a Monster Pack kind's family from its tags (the first that names one); a unique elder, the Listener and the Questing Beast are World's
  tagFamily: Object.freeze({ roof: "roof", beast: "beast", dinosaur: "beast", reptile: "beast", spirit: "spirit", fiend: "spirit", ink: "spirit", construct: "construct", machine: "construct", humanoid: "construct", flesh: "flesh", ooze: "flesh", plant: "flesh", fungus: "flesh", thrall: "construct", crab: "beast", dormant: "beast" }),
  worldKinds: Object.freeze(["listener", "questingBeast", "stalker"]),
  thumb: 44, // CSS px; each row's portrait is painted once, as it scrolls into view
  empty: "No creatures met yet. They are written here as you meet them.",
  none: "Nothing here matches.",
});
// Which family a kind belongs to. `pack` is its Monster Pack record (tags, unique), or null.
export function bestiaryFamily(id, pack = null) {
  for (const [fam, list] of Object.entries(BESTIARY.kinds)) if (list.includes(id)) return fam;
  if (!pack && BESTIARY.worldKinds.includes(id)) return "world"; // the Stalker (no Monster Pack record)
  if (pack) {
    const tags = Array.isArray(pack.tags) ? pack.tags : [];
    if (tags.includes("roof") || pack.roofKin) return "roof";
    if (BESTIARY.worldKinds.includes(id) || (pack.unique && tags.includes("elder"))) return "world";
    for (const t of tags) if (BESTIARY.tagFamily[t]) return BESTIARY.tagFamily[t];
  }
  return "other";
}
// The kill count the save already keeps for a kind, or null where it keeps none (never invented): the larger of the Bestiary's own
// count (save.codex.kills, 2026-12-18) and the older counters below, so a kill both keep is never counted twice.
export function bestiaryKills(save, id) {
  const own = save?.codex?.kills?.[id], old = savedKills(save, id);
  if (!(Number(own) > 0)) return old;
  return Math.max(Math.floor(Number(own)), old || 0);
}
function savedKills(save, id) {
  const n = (v) => Math.max(0, Math.floor(Number(v) || 0));
  if (id === "questingBeast") return n(save?.questingBeast?.slain);
  if (id === "stalker") return n(save?.stalker?.kills);
  if (id === "listener") return n(save?.farArray?.listeners);
  const wb = save?.worldBeasts?.[id];
  if (wb && typeof wb === "object" && "slain" in wb) return n(wb.slain);
  const rooms = save?.roomBeastSlain;
  if (rooms && typeof rooms === "object" && id in rooms) return n(rooms[id]);
  return null;
}
// One row's record: { id, name, epithet, family, kills, slain, echo, held, boss }. `entry` is the codex's [title, lore];
// `echo` the Echo record for the kind (or null); `defeated` a record's own word that it fell (the Foundry's).
export function bestiaryRow(save, id, entry, { pack = null, echo = null, defeated = false, family = null } = {}) {
  const [title = id, lore = ""] = Array.isArray(entry) ? entry : [];
  const cut = String(title).indexOf(" — "), name = cut > 0 ? String(title).slice(0, cut) : String(title), epithet = cut > 0 ? String(title).slice(cut + 3) : "";
  const kills = bestiaryKills(save, id), held = !!(echo && save?.echoes?.owned?.[id]);
  const fam = family || bestiaryFamily(id, pack), slain = (kills || 0) > 0 || held || !!defeated;
  return { id, name, epithet, lore: String(lore), family: fam, kills, slain, echo: echo ? { name: echo.name, text: echo.text } : null, held, boss: BESTIARY.bosses.includes(fam), threat: BESTIARY.threatFamilies.includes(fam) };
}
// "Met", "Met · slain", "Met · slain 3 · echo held".
export function bestiaryLine(row) {
  const bits = ["Met"];
  if (row?.slain) bits.push(row.kills > 0 ? `slain ${row.kills}` : "slain");
  if (row?.held) bits.push("echo held");
  return bits.join(" · ");
}
// The kill line of a creature's page.
export function bestiaryKillLine(row) {
  if (!row?.slain) return "Met, not yet slain.";
  if (row.kills > 0) return `Slain ${row.kills === 1 ? "once" : `${row.kills.toLocaleString("en-US")} times`}.`;
  return "Slain.";
}
// The chips' counts, and the rows a chip and a search keep (name and epithet, any case; spaces between words).
export function bestiaryCounts(rows = []) {
  const out = { all: 0, threats: 0, creatures: 0, slain: 0, met: 0 };
  for (const r of rows) { out.all++; if (r.slain) out.slain++; else out.met++; if (r.threat) out.threats++; else out.creatures++; }
  return out;
}
export function bestiaryKeeps(row, chip = "all", query = "") {
  if (chip === "met" && row.slain) return false;
  if (chip === "slain" && !row.slain) return false;
  if (chip === "threats" && !row.threat) return false;
  if (chip === "creatures" && row.threat) return false;
  const words = String(query || "").toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = `${row.name} ${row.epithet}`.toLowerCase();
  return words.every((w) => hay.includes(w));
}
// The rows in families, in BESTIARY.families order (empty families left out), each family sorted by name.
export function bestiaryGroups(rows = []) {
  const by = new Map(BESTIARY.families.map(([id]) => [id, []]));
  for (const r of rows) (by.get(r.family) || by.get("other")).push(r);
  const bare = (s) => String(s).replace(/^The /, "");
  return BESTIARY.families.map(([id, label]) => ({ id, label, rows: by.get(id).sort((a, b) => bare(a.name).localeCompare(bare(b.name))) })).filter((g) => g.rows.length);
}
// The two top-level categories, each with its families (empty categories left out): [{ id, label, intro, groups }].
export function bestiaryCategories(rows = []) {
  const threat = (r) => BESTIARY.threatFamilies.includes(r.family);
  return BESTIARY.categories.map(([id, label, intro]) => ({ id, label, intro, groups: bestiaryGroups(rows.filter((r) => (id === "threats") === threat(r))) })).filter((c) => c.groups.length);
}
// A painting's crop: the bounding box of the pixels a creature's drawing covered (alpha over `floor`), padded by `pad` of its
// size and made square, inside the canvas. `data` is ImageData-like ({ data, width, height }). Null when nothing was drawn.
export function portraitCrop({ data, width, height }, { floor = 24, pad = .08, step = 2 } = {}) {
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y += step) { const row = y * width * 4; for (let x = 0; x < width; x += step) if (data[row + x * 4 + 3] > floor) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 < 0) return null;
  x1 += step; y1 += step;
  const side = Math.min(Math.max(width, height), Math.max(x1 - x0, y1 - y0) * (1 + 2 * pad)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const sx = Math.max(0, Math.min(width - side, cx - side / 2)), sy = Math.max(0, Math.min(height - side, cy - side / 2));
  return { sx: Math.round(sx), sy: Math.round(sy), side: Math.round(Math.min(side, width - Math.max(0, sx), height - Math.max(0, sy))), touches: x0 <= 0 || y0 <= 0 || x1 >= width || y1 >= height };
}

// ================================================================ the compass, rebuilt (Tim, 2026-11-25)
// "Fix the compass so it's consistent, shows all the things, and just works; it needs to be reliable." One target, resolved once
// (main.ts navigationTargets → compassGuidance, or the dungeon's door point), and one readout of it per HUD frame (compassReadout,
// a small object changed in place): the dial's needle, the Close View Ribbon's gold diamond (the standard view's edge arrow went
// 2026-11-27: the dial shows the target and distance there), the
// arrival banner and the distance all read that readout, so no two views can disagree. The Journal's Leads, Paths and the quick
// menu say which row is followed through one matcher (types.ts compassChoiceIs). Every kind of target and how it resolves:
// COMPASS_TARGET_KINDS (also the field guide's table). Pure: no DOM, no allocation per frame (the readout and the marks are reused).
export const COMPASS_TARGET_KINDS = Object.freeze([
  Object.freeze({ id: "pick", choice: "pick 'rx,ry'", from: "tap cycle / menu row", resolves: "the objective in main.ts objectiveList (a far signal the list no longer holds is kept while its section is unexplored: objectiveList keeps it in `all`)", ends: "challenge cleared, signal section explored, story/danger gone" }),
  Object.freeze({ id: "seedHunt", choice: "pick 'seed-hunt:<tower>'", from: "tap cycle / menu / a lookout", resolves: "seedHuntGuidance: the seed, or its crossing's door, in its section", ends: "hunt no longer active" }),
  Object.freeze({ id: "pin", choice: "pin {rx,ry,name,zone?}", from: "Journal / Leads / Paths / menu quest row", resolves: "the section (a rumour's pin carries a hint zone: an uncertainty arc, warm inside)", ends: "only by another choice" }),
  Object.freeze({ id: "mouth", choice: "pin named The Array Mouth / The Far Array", from: "Far Gate journal, Paths ladder", resolves: "the live Mouth (save.relayNetwork.coordinate), so it follows the Listener when it moves", ends: "no coordinate: the pin's own section" }),
  Object.freeze({ id: "hunt", choice: "follow hunt", from: "Viewport accept / Guidance active", resolves: "the contract's target; a tracking hunt with none follows the relay waymarks", ends: "status not live" }),
  Object.freeze({ id: "far", choice: "follow far", from: "a far quest opening", resolves: "the quest's centre", ends: "quest not open" }),
  Object.freeze({ id: "rescue", choice: "follow rescue", from: "the hatchling's mother", resolves: "rescueGuidance: the rescue site", ends: "rescue done" }),
  Object.freeze({ id: "quest", choice: "follow quest progress:<id>", from: "a quest taken / Leads / Paths", resolves: "quest-places.ts questTarget: the step's place", ends: "quest finished" }),
  Object.freeze({ id: "thread", choice: "follow quest thread:<id>", from: "the first piece read / Leads", resolves: "thread-trails.ts trailTarget: the crossing holding the next piece (its door in that section); with none near, its home as a hint zone", ends: "thread finished" }),
  Object.freeze({ id: "second", choice: "follow quest second", from: "the Second Wayfarer's footprints", resolves: "secondWayfarerTarget", ends: "trail done" }),
  Object.freeze({ id: "errand", choice: "follow quest errand", from: "the Cairn Keeper", resolves: "Exploration: the nearest crossing (leads.ts nearestCrossing); Classic: the section's waymarks", ends: "first link found" }),
  Object.freeze({ id: "calcine", choice: "follow quest calcine | calcine:<slip|mould|pylons|seconds|toll|sinter>", from: "the Calcine's chain beginning / an outer quest offered / Leads", resolves: "calcine.ts calcineTarget: the Tithe Road's step (the wagon, the sluice, the Saggars' hearth); then, for `calcine`, the open outer quest nearest the Wayfarer, for `calcine:<quest>` that quest's step (the Saggars' outlet; the Levigator's berth; the Keeper, the warden's mould, Dorcas; the next lens not turned; the next second not taken, the Finisher, Wick; the Tollwarden, the gate pass; for `calcine:sinter`, the nearest way in the journey holds, or inside the city the goal in hand: the Kept Streets or the Gallery, the Assayer's hall, the Kiln Door, in the Great Kiln the bridge's top)", ends: "never (with no outer quest open, the way back in to the Saggars; a followed quest finished falls back to `calcine`)" }),
  Object.freeze({ id: "watcher", choice: "follow quest watcher", from: "the gate (a hushed traveller past a thousand) / Leads", resolves: "watcher-gate.ts watcherQuestTarget: the lid site (the Lidwardens' shrine); once the Lid is passed (watcher-lid.ts), the eye site (the castle corner's south-east quarter); once the Eye is passed, the slash site (watcher-slash.ts); once the Slash is, the tools site (watcher-tools.ts); once the Tools are, the eye itself (the target)", ends: "quest not begun" }),
  Object.freeze({ id: "leads", choice: "follow quest leads", from: "the relay leads", resolves: "the section's waymarks", ends: "leads complete" }),
  Object.freeze({ id: "marker", choice: "follow marker waypoint|mark:<n>", from: "the quick menu", resolves: "the Atlas waypoint or coloured mark", ends: "marker removed" }),
  Object.freeze({ id: "door", choice: "door (save.guidance.door)", from: "dungeon tap cycle / menu / Map", resolves: "the numbered door point on this floor (local map frame)", ends: "point cleared: the first point, else idle" }),
]);
export const COMPASS_RIBBON = Object.freeze({
  spanDeg: 75, // the bar covers ±spanDeg of facing
  widthPct: 56, // of the safe width (styles.css .compass-ribbon)
  section: 32, // tiles a section
  walk: 2.4, // tiles a second, the Wayfarer's base walk (game.ts), for "14 sec" across sections
  metresPerTile: 1,
  minuteAt: 100, // seconds: from here the distance reads in minutes
  level: 1, // tile elevation levels (tile.elev) that make a ↑ or ↓
  marksMax: 4, // nearby places on the bar
  knownRadius: 2, // sections round the Wayfarer whose known places are marked
  minDist: 6, // tiles: a place closer than this (the one being stood in) is not marked
  sense: Object.freeze({ base: 1, perBand: 1, max: 4 }), // sections sensed: base + Aperture band index × perBand, at most max
  hint: Object.freeze({ maxDeg: 70, minDeg: 12, fullAt: 10, maxRadius: 16, siteRadius: 2 }), // the uncertainty arc (sections)
  collapseMs: 480, haptic: 14, discovered: "DISCOVERED",
});
// Math.sqrt, not Math.hypot, in the per-frame helpers: V8's hypot allocates on every call.
const TAU = Math.PI * 2, wrapRad = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const SPAN = COMPASS_RIBBON.spanDeg * Math.PI / 180;
// The readout's shape, made once by the caller and changed in place every frame.
export const compassReadoutState = () => ({ on: false, dormant: false, local: false, dx: 0, dy: 0, dist: 0, sections: 0, bearing: 0, arrivedSection: false,
  level: 0, hinted: false, warm: false, halfDeg: 0, zoneDist: 0, rel: 0, x: .5, behind: false, distKey: NaN });
// One frame of the compass. `t`: the resolved target (overworld guidance { area, rx, ry, x?, y?, zone? } or a local door point
// { local: true, x, y, level? }); `here`: { area, rx, ry, x, y, yaw, elev, targetElev }; `yaw`: Close View facing (world radians: 0
// east, -PI/2 north) or NaN for north-up. The bearing is world: atan2(dy, dx); everything else follows from it.
// The facing is `here.yaw` (NaN: north-up), read inside: a changing double passed as an argument (or a default parameter) is boxed by V8.
export function compassReadout(out, t, here) {
  const yaw = here.yaw; // no `here ? … : NaN`: a ternary of a field and a constant double is boxed by V8 (`here` is always given)
  out.on = !!t; out.hinted = false; out.warm = false; out.halfDeg = 0; out.level = 0; out.behind = false;
  if (!t) { out.dormant = false; out.distKey = NaN; out.x = .5; return out; }
  const S = COMPASS_RIBBON.section, hx = here ? here.x : 0, hy = here ? here.y : 0, px = typeof hx === "number" && hx === hx ? hx : 0, py = typeof hy === "number" && hy === hy ? hy : 0;
  out.local = !!t.local;
  out.dormant = !out.local && t.area !== here?.area;
  if (out.dormant) { out.dx = out.dy = out.dist = out.sections = 0; out.bearing = 0; out.arrivedSection = false; out.x = .5; out.rel = 0; out.distKey = -1; return out; }
  if (out.local) { out.dx = t.x - px; out.dy = t.y - py; out.sections = 0; out.arrivedSection = false; out.level = t.level | 0; }
  else {
    out.dx = (t.rx - here.rx) * S + (Number.isFinite(t.x) ? t.x + .5 : S / 2) - px;
    out.dy = (t.ry - here.ry) * S + (Number.isFinite(t.y) ? t.y + .5 : S / 2) - py;
    out.sections = Math.max(Math.abs(t.rx - here.rx), Math.abs(t.ry - here.ry));
    out.arrivedSection = out.sections === 0 && !Number.isFinite(t.x);
    if (out.sections === 0 && Number.isFinite(here.elev) && Number.isFinite(here.targetElev)) { const d = here.targetElev - here.elev; out.level = d >= COMPASS_RIBBON.level ? 1 : d <= -COMPASS_RIBBON.level ? -1 : 0; }
    const z = t.zone;
    if (z && Number.isFinite(z.rx) && Number.isFinite(z.ry)) {
      // a hinted lead: aim at the zone's centre; the arc narrows from maxDeg to minDeg as the zone's edge comes near; inside, warm
      const zx = (z.rx - here.rx) * S + S / 2 - px, zy = (z.ry - here.ry) * S + S / 2 - py, H = COMPASS_RIBBON.hint;
      out.hinted = true; out.dx = zx; out.dy = zy; out.zoneDist = Math.sqrt(zx * zx + zy * zy) / S; out.arrivedSection = false;
      const r = Math.max(.5, Math.min(H.maxRadius, Number(z.r) || 1));
      if (out.zoneDist <= r) out.warm = true;
      else out.halfDeg = H.minDeg + (H.maxDeg - H.minDeg) * Math.min(1, Math.max(0, (out.zoneDist - r) / H.fullAt));
    }
  }
  out.dist = Math.sqrt(out.dx * out.dx + out.dy * out.dy); out.bearing = Math.atan2(out.dy, out.dx);
  // inline (no helper call returning a double, which V8 would box): the bearing relative to the facing, wrapped to ±PI, and its place
  let rel = out.bearing - (yaw === yaw ? yaw : -Math.PI / 2); rel = (rel + Math.PI) % TAU; if (rel < 0) rel += TAU; rel -= Math.PI;
  out.rel = rel; out.behind = rel > SPAN || rel < -SPAN; let bx = .5 + rel / (2 * SPAN); if (bx < 0) bx = 0; else if (bx > 1) bx = 1; out.x = bx;
  out.distKey = compassDistanceKey(out);
  return out;
}
// A hinted lead's zone on the Atlas (Tim, 2026-11-26: "show a rumour as an area, a region of sections where it will be found"):
// the sections whose middle lies within the zone's radius of its middle, the radius clamped as compassReadout clamps it, so the
// Atlas area is where the compass turns warm (standing at a section's middle: warm there exactly when it is in the area). Empty for no zone.
export const zoneRadius = (z) => Math.max(.5, Math.min(COMPASS_RIBBON.hint.maxRadius, Number(z?.r) || 1));
export function zoneSections(z) {
  if (!z || !Number.isFinite(z.rx) || !Number.isFinite(z.ry)) return [];
  const r = zoneRadius(z), n = Math.floor(r), out = [];
  for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) if (dx * dx + dy * dy <= r * r) out.push({ rx: z.rx + dx, ry: z.ry + dy });
  return out;
}
// Where a relative bearing sits on the bar: 0 the left end, 1 the right, clamped (a target behind sits at the nearer edge).
export function ribbonX(rel) { return Math.min(1, Math.max(0, .5 + rel / (2 * SPAN))); }
// A small integer that changes exactly when the distance words would: main.ts builds the words only then (no string per frame).
// kind × 1e7 + value × 3 + level (0 level, 1 up, 2 down); kinds: 0 metres, 1 seconds, 2 minutes, 3 hinted half-minutes, 4 warm;
// -1 dormant. Integers only: a fractional key would make V8 box the return value every frame.
export function compassDistanceKey(r) {
  if (!r || !r.on) return NaN; if (r.dormant) return -1;
  const lv = r.level > 0 ? 1 : r.level < 0 ? 2 : 0, W = COMPASS_RIBBON.walk;
  if (r.warm) return 4e7 + lv;
  if (r.hinted) return 3e7 + Math.min(3e6, Math.round(r.dist / W / 30)) * 3 + lv;
  if (r.sections > 0) { const s = r.dist / W; return s < COMPASS_RIBBON.minuteAt ? 1e7 + Math.max(1, Math.round(s)) * 3 + lv : 2e7 + Math.min(3e6, Math.round(s / 60)) * 3 + lv; }
  return Math.min(3e6, Math.round(r.dist * COMPASS_RIBBON.metresPerTile)) * 3 + lv;
}
export function compassDistanceText(r) {
  const k = compassDistanceKey(r); if (!Number.isFinite(k)) return "";
  if (k === -1) return "outside";
  const arrow = r.level > 0 ? " ↑" : r.level < 0 ? " ↓" : "";
  if (r.warm) return `close${arrow}`;
  const s = r.dist / COMPASS_RIBBON.walk;
  if (r.hinted) return `≈${Math.max(1, Math.round(s / 30) / 2)} min`;
  if (r.sections > 0) return (s < COMPASS_RIBBON.minuteAt ? `${Math.max(1, Math.round(s))} sec` : `${Math.round(s / 60)} min`) + arrow;
  return `${Math.max(0, Math.round(r.dist * COMPASS_RIBBON.metresPerTile))} m${arrow}`;
}
// The uncertainty arc on the bar: [x0, x1] (0..1, clamped), or null when not hinted or warm.
export function ribbonArc(r, out = { x0: 0, x1: 0 }) {
  if (!r?.hinted || r.warm || r.dormant) return null;
  const h = r.halfDeg * Math.PI / 180, k = 2 * SPAN; let a = .5 + (r.rel - h) / k, b = .5 + (r.rel + h) / k; out.x0 = a < 0 ? 0 : a > 1 ? 1 : a; out.x1 = b < 0 ? 0 : b > 1 ? 1 : b; return out;
}
// The cardinal letters and the intercardinal ticks of the bar, by world bearing.
export const RIBBON_CARDINALS = Object.freeze([["N", -Math.PI / 2], ["NE", -Math.PI / 4], ["E", 0], ["SE", Math.PI / 4], ["S", Math.PI / 2], ["SW", 3 * Math.PI / 4], ["W", Math.PI], ["NW", -3 * Math.PI / 4]].map(([label, bearing]) => Object.freeze({ label, bearing, major: label.length === 1 })));
// A world bearing's place on the bar for a facing `yaw`, or NaN when it is outside the bar's span.
export function ribbonPlace(bearing, yaw) { const rel = wrapRad(bearing - yaw); return Math.abs(rel) > SPAN ? NaN : .5 + rel / (2 * SPAN); }
// One frame of the bar's layout, into `places` (a Float64Array the caller keeps; NaN = not drawn): the cardinals first
// (RIBBON_CARDINALS order), then the nearby places `marks` (nearbyPlaces). Everything comes in objects (`here`: { area, rx, ry, x, y,
// yaw }) and goes out in the typed array, so a turning Wayfarer allocates nothing.
export const RIBBON_SLOTS = 8 + COMPASS_RIBBON.marksMax; // cardinals, then marks;
export function ribbonLayout(places, here, marks) {
  const yaw = here.yaw === here.yaw ? here.yaw : -Math.PI / 2, n = RIBBON_CARDINALS.length, S = COMPASS_RIBBON.section;
  for (let i = 0; i < n; i++) places[i] = placeOf(RIBBON_CARDINALS[i].bearing - yaw);
  for (let i = 0; i < COMPASS_RIBBON.marksMax; i++) {
    const m = marks && i < marks.length ? marks[i] : null;
    places[n + i] = m && here.area === "overworld" ? placeOf(Math.atan2((m.ry - here.ry) * S + m.y + .5 - here.y, (m.rx - here.rx) * S + m.x + .5 - here.x) - yaw) : NaN;
  }
  return places;
}
function placeOf(a) { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; a -= Math.PI; return a > SPAN || a < -SPAN ? NaN : .5 + a / (2 * SPAN); }

// ---------------------------------------------------------------- nearby places (the Ribbon's marks)
// Tim (2026-11-26): "the compass may sense only Pentagons, Skyways (Sky Stairs), great trees, Waystations / teleport shrines /
// Watcher shrines, and world bosses (a red mark). Nothing else." Known places within COMPASS_RIBBON.knownRadius sections or the
// Aperture's reach are filled; places on ground not yet seen, within the reach, are hollow. Nothing is marked that would not be
// there on arrival: a Sky Stair by the rule the game places it (wonders.ts wonderAt), a Wayglass the section's region lays
// (world.ts sectionSignals; with a probe, `signals(x, y)`: the kept ones only, null while not generated), a Watcher's Shrine on a guided host (waymark-guides.ts guideHost: it always stands), a great tree
// only once its terrain has been built and holds one, a Pentagon by its own rule (both through `probe`, from game.ts: { tree(x, y)
// true / false / null while unbuilt, pentagon(cx, cy) }), and a world beast where it is now. Never a hamlet, a crossing, a Starfield,
// loot, a cache or an ordinary monster. At most marksMax, nearest first. Built only when the section, the Atlas or the Aperture
// band changes (main.ts), into `out`, which is reused; `out.pending` lists the sections not yet built (a great tree's terrain,
// `kind` "tree") or generated (a region's Wayglass, "signals") that could still make the list: main.ts does them in idle time,
// one at a time, and asks again.
export const SENSED_PLACES = Object.freeze({
  pentagon: Object.freeze({ known: "Pentagon", sensed: "a Pentagon" }),
  skyway: Object.freeze({ known: "Sky Stair", sensed: "a Sky Stair" }),
  tree: Object.freeze({ known: "Great tree", sensed: "a great tree" }),
  wayglass: Object.freeze({ known: "Wayglass", sensed: "a Wayglass" }),
  shrine: Object.freeze({ known: "Watcher's Shrine", sensed: "a Watcher's shrine" }),
  boss: Object.freeze({ known: "World beast", sensed: "a world beast", red: true }),
});
// The Atlas site kinds a known section's marks come from, by sensed kind (everything else on the Atlas is never marked).
export const NEARBY_KINDS = Object.freeze({ checkpoint: "wayglass", watcherTomb: "shrine", skyStair: "skyway" });
export const senseRadius = (save) => { const S = COMPASS_RIBBON.sense, band = Math.max(0, APERTURE_BANDS.indexOf(apertureBand(Number(save?.perception?.aperture) || 0))); return Math.min(S.max, S.base + band * S.perBand); };
export function nearbyPlaces(save, rx, ry, px = 16, py = 16, out = [], probe = null) {
  out.length = 0; out.pending = []; if (!save) return out;
  const R = COMPASS_RIBBON, S = R.section, atlas = save.atlas || {}, seed = save.seed, gen = Number(save.worldGeneration) || 1, pool = [], taken = new Set();
  const push = (kind, key, known, x, y, sx, sy, name = null) => { if (taken.has(key)) return; taken.add(key); const P = SENSED_PLACES[kind];
    pool.push({ key, kind, known, rx: x, ry: y, x: sx, y: sy, name: name || (known ? P.known : P.sensed), ...(P.red ? { boss: true } : {}), d: Math.hypot((x - rx) * S + sx + .5 - px, (y - ry) * S + sy + .5 - py) }); };
  const K = R.knownRadius, sense = senseRadius(save), W = Math.max(K, sense), pent = new Set(), waits = [];
  const reach = (x, y, known) => Math.abs(x - rx) + Math.abs(y - ry) <= sense || (known && Math.max(Math.abs(x - rx), Math.abs(y - ry)) <= K);
  for (let y = ry - W; y <= ry + W; y++) for (let x = rx - W; x <= rx + W; x++) {
    const k = `${x},${y}`, rec = atlas[k], known = !!rec; if (!reach(x, y, known)) continue;
    if (known) {
      for (const s of rec.sites || []) { const kind = NEARBY_KINDS[s?.kind]; if (!kind || !Number.isFinite(s.x) || !Number.isFinite(s.y)) continue;
        push(kind, `${kind}:${k}`, true, x, y, s.x, s.y, kind === "wayglass" && s.name && s.name !== s.kind ? s.name : kind === "shrine" && s.name && s.name !== s.kind ? s.name : null); }
      const c = save.checkpoints?.[k]; if (c && Number.isFinite(c.x) && Number.isFinite(c.y)) push("wayglass", `wayglass:${k}`, true, x, y, c.x, c.y, c.name || null); // a Crown Rest, a buoy: attuned, so known
    } else if (x !== 0 || y !== 0) {
      if (wonderAt(seed, x, y, "skyway")) push("skyway", `skyway:${k}`, false, x, y, 15.5, 15.5);
      if (guideHost(seed, "shrine", x, y)) push("shrine", `shrine:${k}`, false, x, y, 15.5, 15.5);
      const sig = probe?.signals ? probe.signals(x, y) : sectionSignals(seed, x, y, gen);
      if (sig?.wayglass) push("wayglass", `wayglass:${k}`, false, x, y, 15.5, 15.5); else if (!sig) waits.push([x, y, "signals"]);
    }
    if (probe) {
      const t = probe.tree?.(x, y); if (t === true) push("tree", `tree:${k}`, known, x, y, 15.5, 15.5); else if (t == null && probe.tree) waits.push([x, y, "tree"]);
      const pc = pentagonCentre(x, y), pk = pc && `${pc.cx},${pc.cy}`;
      if (pc && !pent.has(pk)) { pent.add(pk); if (reach(pc.cx, pc.cy, !!atlas[pk]) && probe.pentagon?.(pc.cx, pc.cy)) push("pentagon", `pentagon:${pk}`, !!atlas[pk], pc.cx, pc.cy, 15.5, 15.5); }
    }
  }
  for (const b of worldBeastsHeld(save)) if (Number.isInteger(b.rx) && Number.isInteger(b.ry) && Math.abs(b.rx - rx) + Math.abs(b.ry - ry) <= W)
    push("boss", `boss:${b.id}`, !!atlas[`${b.rx},${b.ry}`], b.rx, b.ry, Number.isFinite(b.x) ? b.x : 15.5, Number.isFinite(b.y) ? b.y : 15.5, b.name);
  { const q = save.questingBeast?.active; if (q && Number.isInteger(q.rx) && Number.isInteger(q.ry) && Math.abs(q.rx - rx) + Math.abs(q.ry - ry) <= W) push("boss", "boss:questingBeast", !!atlas[`${q.rx},${q.ry}`], q.rx, q.ry, 15.5, 15.5, "the Questing Beast"); }
  pool.sort((a, b) => a.d - b.d || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  for (let i = 0; i < pool.length && out.length < R.marksMax; i++) if (pool[i].d >= R.minDist) out.push(pool[i]); // a place the Wayfarer stands at needs no mark
  // the sections still to build that could make the list: nearer than its last mark, or any while it has room
  const last = out.length >= R.marksMax ? out[out.length - 1].d : Infinity;
  for (const [x, y, kind] of waits) { const d = Math.hypot((x - rx) * S + 16 - px, (y - ry) * S + 16 - py); if (d < last && d >= R.minDist) out.pending.push({ rx: x, ry: y, d, kind }); }
  out.pending.sort((a, b) => a.d - b.d);
  return out;
}
// A hollow mark that became filled: the name to announce ("DISCOVERED · <place>"), or null. `prev` is the last marks list's
// sensed keys (a Set the caller keeps), `next` the new list. A sensed place is discovered when its section enters the Atlas.
export function compassDiscovery(save, prevSensed, next) {
  for (const m of next) if (m.known && !m.boss && prevSensed.has(m.key)) return m.name;
  for (const key of prevSensed) { const at = /^(pentagon|skyway|tree|wayglass|shrine):(-?\d+),(-?\d+)$/.exec(key); if (at && save?.atlas?.[`${at[2]},${at[3]}`]) return SENSED_PLACES[at[1]].known; }
  return null;
}

// ---------------------------------------------------------------- the Pentagons on the Atlas
// Tim (2026-11-28): "yellow for [not] completed... green for completed... I just want the color to look good"; and each marker
// covers the ground the Pentagon stands on, not a dot. The Pentagons marked are only the ones the save already records as found:
// a Pentagon's history (save.consequences.dungeons, ids `pentagon:<seed>:<cx>:<cy>[:v<V>]:f<n>`), which arrival in any of its
// nine sections opens (game.ts loadArea, dungeonHistory on `<base>:f1`), and a Pentagon hunt the Wayfarer found or finished
// (save.pentagonFinding.hunts, status found / done). Never a sigil's pointed-at Pentagon, the compass's sensed one, or a world
// scan. Complete: its Tesseract paid (`pentComplete` on the base floor's history) or its finale won (pentagon.ts
// pentagonCompleted, paid on the next start). The footprint is the five-sided wall itself: centred on the centre section, point
// up, its outer face `PENTAGON.bands.out` tiles from the centre (pentagon.ts regionAt), at least `minRadius` px on screen.
export const ATLAS_PENTAGONS = Object.freeze({
  layer: "pentagons", label: "Pentagons",
  section: 32, // tiles per section side
  minRadius: 12, // px: the shape's corner radius never drawn smaller, zoomed out
  open: Object.freeze({ line: "#ffc94d", fill: "rgba(255,201,77,.14)", width: 2.5, halo: "rgba(9,16,24,.85)" }), // warm amber outline
  done: Object.freeze({ line: "#d4f7e4", fill: "rgba(70,196,142,.5)", width: 1.5, halo: "rgba(9,16,24,.85)" }), // soft jade, filled
  words: Object.freeze({ open: "not yet completed", entered: "entered", done: "completed · Tesseract earned" }),
});
// The Pentagons the save records as found: [{ cx, cy, complete, entered }], sorted by section. Pure and cheap: one pass over the
// save's dungeon histories (only the `pentagon:` ones parsed) and its Pentagon hunts.
export function knownPentagons(save) {
  const seed = String(save?.seed ?? ""), byKey = new Map(), at = (cx, cy) => { const k = `${cx},${cy}`; let q = byKey.get(k); if (!q) byKey.set(k, q = { cx, cy, complete: false, entered: false }); return q; };
  const D = save?.consequences?.dungeons || {};
  for (const id in D) {
    const H = D[id]; if (!id.startsWith("pentagon:") || !H || typeof H !== "object") continue;
    const p = parsePentagonId(id); if (!p || p.seed !== seed || !Number.isInteger(p.cx) || !Number.isInteger(p.cy)) continue;
    const q = at(p.cx, p.cy); if (Number(H.visits) > 0) q.entered = true;
    if (p.n === 0 && (H.pentComplete || pentagonCompleted(H))) q.complete = true;
  }
  for (const h of save?.pentagonFinding?.hunts || []) if ((h?.status === "found" || h?.status === "done") && Number.isInteger(h.cx) && Number.isInteger(h.cy)) at(h.cx, h.cy);
  return [...byKey.values()].sort((a, b) => a.cy - b.cy || a.cx - b.cx);
}
// The known Pentagon whose nine sections hold (rx, ry), or null.
export function pentagonOnSection(list, rx, ry) { for (const q of list || []) if (Math.abs(rx - q.cx) <= 1 && Math.abs(ry - q.cy) <= 1) return q; return null; }
// Its Atlas words: "The Pentagon · completed · Tesseract earned", or "· entered · not yet completed".
export function pentagonAtlasText(q) { const W = ATLAS_PENTAGONS.words; return q ? `${PENTAGON.name} · ${q.complete ? W.done : `${q.entered ? `${W.entered} · ` : ""}${W.open}`}` : ""; }
// The footprint in sections: the wall's corner radius, its centre at the centre section's middle (as the Atlas draws a section).
export const pentagonAtlasRadius = () => PENTAGON.bands.out / Math.cos(Math.PI / 5) / ATLAS_PENTAGONS.section;
// The five corners on screen (point up), for a centre at (x, y) px and `cell` px per section, into `out` (reused).
export function pentagonCorners(x, y, cell, out = []) {
  const r = Math.max(ATLAS_PENTAGONS.minRadius, pentagonAtlasRadius() * cell); out.length = 10;
  for (let i = 0; i < 5; i++) { const a = (-90 + 72 * i) * Math.PI / 180; out[i * 2] = x + Math.cos(a) * r; out[i * 2 + 1] = y + Math.sin(a) * r; }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------------
// The map's marks and the Map key (2026-12-18, Tim: "the symbol for the linked crossing is actually used multiple times...
// this whole section, the symbols and the language isn't actually accurate"). Every mark the Atlas, its world view and the
// dungeon map draw is drawn by one of the functions below, and World → Map key (menu-journal.ts) and the Atlas's own
// "Map symbols" fold (main.ts) draw each key icon with the same function and the same colours, so the two cannot drift
// apart again. Paths only, into the canvas they are given; nothing allocated per call beyond what the map did before.

// Atlas places (the Places and Wayglasses layers): each recorded site kind (game.ts loadArea `sites`) is drawn as a glyph
// by its family; a kind not listed falls to "event", the violet hook. `sky` has no shape of its own and draws the hook's
// shape in its own pale colour, without the arrowhead (main.ts has always drawn it so).
export const ATLAS_SITE_SIGNAL = Object.freeze({ town: "town", checkpoint: "beacon", shrine: "array", dungeon: "crossing", bossCue: "danger", shack: "shack", architecturalDistrict: "district", supplyCache: "cache", watcherTomb: "watcher", skyStair: "sky", canyonCrater: "crater" });
export const ATLAS_GLYPH_COLORS = Object.freeze({ beacon: "#72d7df", array: "#8ed1c1", crossing: "#d5a464", danger: "#d16b62", event: "#a68ad2", shack: "#d8bd83", district: "#c9a58b", cache: "#d7b96f", town: "#f0c070", watcher: "#c9b8ff", sky: "#fff1c8", crater: "#ff9f4a" });
export const atlasSiteSignal = (kind) => ATLAS_SITE_SIGNAL[kind] || "event";
export function drawAtlasGlyph(context, kind, x, y, size) {
  const signal = atlasSiteSignal(kind); context.save(); context.translate(x, y); context.lineWidth = Math.max(1.4, size * .22); context.strokeStyle = ATLAS_GLYPH_COLORS[signal]; context.fillStyle = context.strokeStyle; context.beginPath();
  if (signal === "beacon") context.arc(0, 0, size * .7, 0, Math.PI * 1.65); else if (signal === "array") { context.arc(0, 0, size * .62, 0, Math.PI * 2); context.moveTo(-size * .7, 0); context.lineTo(size * .7, 0); context.moveTo(0, -size * .7); context.lineTo(0, size * .7); } else if (signal === "cache") { context.rect(-size * .65, -size * .45, size * 1.3, size * .9); context.moveTo(-size * .65, -size * .12); context.lineTo(size * .65, -size * .12); } else if (signal === "crossing") { context.moveTo(-size * .7, -size * .55); context.lineTo(size * .55, 0); context.lineTo(-size * .7, size * .55); } else if (signal === "danger") { context.moveTo(-size * .65, size * .6); context.lineTo(0, -size * .75); context.lineTo(size * .65, size * .6); context.closePath(); } else if (signal === "shack" || signal === "town") { context.moveTo(-size * .75, 0); context.lineTo(0, -size * .7); context.lineTo(size * .75, 0); context.lineTo(size * .55, 0); context.lineTo(size * .55, size * .7); context.lineTo(-size * .55, size * .7); context.lineTo(-size * .55, 0); context.closePath(); } else if (signal === "watcher") { context.moveTo(-size * .85, 0); context.quadraticCurveTo(0, -size * .8, size * .85, 0); context.quadraticCurveTo(0, size * .8, -size * .85, 0); context.moveTo(size * .3, 0); context.arc(0, 0, size * .3, 0, Math.PI * 2); } else if (signal === "crater") { context.arc(0, 0, size * .72, 0, Math.PI * 2); context.moveTo(size * .32, 0); context.arc(0, 0, size * .32, 0, Math.PI * 2); context.moveTo(size * .55, -size * .55); context.lineTo(size * 1.05, -size * 1.05); } else if (signal === "district") { context.rect(-size * .65, -size * .65, size * 1.3, size * 1.3); context.moveTo(-size * .65, 0); context.lineTo(size * .65, 0); context.moveTo(0, -size * .65); context.lineTo(0, size * .65); } else { context.arc(0, 0, size * .65, 0, Math.PI * 1.5); context.lineTo(size * .75, 0); }
  context.stroke(); if (signal === "danger") { context.beginPath(); context.moveTo(0, -size * .75); context.lineTo(-size * .18, -size * .42); context.lineTo(size * .18, -size * .42); context.closePath(); context.fill(); } else if (["beacon", "crossing", "event"].includes(signal)) { context.beginPath(); context.moveTo(size * .72, 0); context.lineTo(size * 1.05, -size * .3); context.lineTo(size * 1.05, size * .3); context.closePath(); context.fill(); } context.restore();
}
// The last death (the Waypoint & death layer, and the dungeon map): a rose ring crossed, faded while it cannot be reached.
export const DEATH_MARK = Object.freeze({ color: "#ff718f", faded: .45 });
export function drawDeathGlyph(context, x, y, size, faded = false) { context.save(); context.translate(x, y); context.globalAlpha = faded ? DEATH_MARK.faded : 1; context.strokeStyle = DEATH_MARK.color; context.lineWidth = Math.max(1.5, size * .2); context.beginPath(); context.arc(0, 0, size * .65, 0, 7); context.moveTo(-size * .42, -size * .42); context.lineTo(size * .42, size * .42); context.moveTo(size * .42, -size * .42); context.lineTo(-size * .42, size * .42); context.stroke(); context.restore(); }
// Release 217: a linked dungeon's two mouths, a dashed green line between double green rings.
export const LINKED_COLOR = "#7dff9e";
export function drawLinkedPair(context, ax, ay, bx, by, r) {
  context.save(); context.strokeStyle = LINKED_COLOR; context.lineWidth = 2; context.setLineDash([6, 5]); context.globalAlpha = .85; context.beginPath(); context.moveTo(ax, ay); context.lineTo(bx, by); context.stroke();
  context.setLineDash([]); context.globalAlpha = 1; for (const [x, y] of [[ax, ay], [bx, by]]) { context.beginPath(); context.arc(x, y, r, 0, 7); context.stroke(); context.beginPath(); context.arc(x, y, r * .45, 0, 7); context.stroke(); } context.restore();
}
// The Pentagons layer: the footprint's five corners (pentagonCorners) in its state's style; `scale` thickens the key's icon.
export function drawAtlasPentagonShape(context, P, S, scale = 1) {
  context.beginPath(); context.moveTo(P[0], P[1]); for (let i = 1; i < 5; i++) context.lineTo(P[i * 2], P[i * 2 + 1]); context.closePath();
  context.fillStyle = S.fill; context.fill(); context.strokeStyle = S.halo; context.lineWidth = S.width * scale + 2.5 * Math.max(1, scale * .8); context.stroke(); context.strokeStyle = S.line; context.lineWidth = S.width * scale; context.stroke();
}
// Pins (release 223: fixed size, at every zoom). `p` is { kind, color, inner? }: a map mark, the hatchling's rescue and Abel
// Corwin's statue are flags; a seed hunt is a seed; the rest (the waypoint, the compass target, the Stalker, a retreating
// beast) are round-headed pins. Off the map's edge each becomes an arrow in its colour (drawAtlasEdgeArrow).
export const ATLAS_PIN = Object.freeze({ size: 9, edge: 18 });
export const ATLAS_PIN_COLORS = Object.freeze({ crown: "#a6e07a", waypoint: "#5fe7ee", statue: "#d9d4c6", hatchling: "#f2cf35", stalker: "#d8e2ee", retreat: "#ff8f4a", chain: "#c79a3e", chainLink: "#e6c46a" });
export const ATLAS_FLAG_PINS = Object.freeze(["mark", "hatchling", "statue"]);
// The Crown Sling (another release): after a landing blown off course it records the nearest great-tree crown as
// save.crownSling.log.at(-1).crown, [rx, ry]. The Atlas pins it as "Nearest crown". Read defensively: before that release, or
// with anything malformed, there is none.
export function crownSlingCrown(save) {
  const log = save?.crownSling?.log; if (!Array.isArray(log) || !log.length) return null;
  const c = log[log.length - 1]?.crown; if (!Array.isArray(c) || c.length < 2) return null;
  const rx = c[0], ry = c[1]; return Number.isInteger(rx) && Number.isInteger(ry) && Math.abs(rx) < 1e6 && Math.abs(ry) < 1e6 ? { rx, ry } : null;
}
export function drawAtlasPin(context, x, y, p, S = ATLAS_PIN.size) {
  context.fillStyle = "rgba(0,0,0,.35)"; context.beginPath(); context.ellipse(x, y, S * .55, S * .22, 0, 0, 7); context.fill();
  if (ATLAS_FLAG_PINS.includes(p.kind)) { context.strokeStyle = "#091018"; context.lineWidth = 2; context.beginPath(); context.moveTo(x, y); context.lineTo(x, y - S * 2.6); context.stroke(); context.beginPath(); context.moveTo(x, y - S * 2.6); context.lineTo(x + S * 1.6, y - S * 2.1); context.lineTo(x, y - S * 1.6); context.closePath(); context.fillStyle = p.color; context.fill(); context.stroke(); return; } // release 355: a map mark is a small flag
  if (p.kind === "seedHunt") { const cy = y - S * 1.5; context.beginPath(); context.moveTo(x, cy - S * 1.3); context.quadraticCurveTo(x + S * .95, cy, x, cy + S * 1.1); context.quadraticCurveTo(x - S * .95, cy, x, cy - S * 1.3); context.closePath(); context.fillStyle = p.color; context.strokeStyle = "#091018"; context.lineWidth = 2; context.fill(); context.stroke(); context.fillStyle = p.inner || "#ffffff"; context.beginPath(); context.ellipse(x, cy + S * .1, S * .32, S * .55, 0, 0, 7); context.fill(); return; } // tall towers: the seed's own colour at its heart
  context.beginPath(); context.moveTo(x, y); context.bezierCurveTo(x - S * .2, y - S * .8, x - S, y - S * 1.3, x - S, y - S * 2); context.arc(x, y - S * 2, S, Math.PI, 0); context.bezierCurveTo(x + S, y - S * 1.3, x + S * .2, y - S * .8, x, y); context.closePath();
  context.fillStyle = p.color; context.strokeStyle = "#091018"; context.lineWidth = 2; context.fill(); context.stroke();
  context.fillStyle = "#091018"; context.beginPath(); context.arc(x, y - S * 2, S * .38, 0, 7); context.fill();
}
// The arrow at the map's edge for a pin out of view, pointing along +x from the origin (the caller translates and rotates).
export function drawAtlasEdgeArrow(context, color, S = ATLAS_PIN.size) { context.beginPath(); context.moveTo(S * 1.3, 0); context.lineTo(-S * .8, -S * .95); context.lineTo(-S * .35, 0); context.lineTo(-S * .8, S * .95); context.closePath(); context.fillStyle = color; context.strokeStyle = "#091018"; context.lineWidth = 2; context.fill(); context.stroke(); }
// Release 551: Corwin's chain, through the crossings its links lie in ([x, y] screen points), on to his statue (the last point).
export function drawSurveyorChain(context, points) { context.save(); context.strokeStyle = ATLAS_PIN_COLORS.chain; context.lineWidth = 2; context.setLineDash([5, 3]); context.beginPath(); points.forEach(([x, y], i) => { if (i) context.lineTo(x, y); else context.moveTo(x, y); }); context.stroke(); context.setLineDash([]); context.fillStyle = ATLAS_PIN_COLORS.chainLink; for (let i = 0; i < points.length - 1; i++) { const [x, y] = points[i]; context.beginPath(); context.ellipse(x, y, 3.5, 2, 0, 0, 7); context.fill(); } context.restore(); }
// Section frames (release 153 and after): the compass target's gold frame, an unfinished challenge's dashed violet one, the
// waypoint's cyan square, and a section charted from a tower's lookout (dashed tan; the caller fills it with the land's colour).
export const ATLAS_FRAMES = Object.freeze({ compassTarget: "#ffd34d", openChallenge: "#b48cff", waypoint: "#5fe7ee", charted: "#c9b98a" });
export function drawSectionFrame(context, kind, x, y, cell) {
  context.save(); context.strokeStyle = ATLAS_FRAMES[kind];
  if (kind === "openChallenge") { context.lineWidth = 2; context.setLineDash([5, 3]); context.strokeRect(x + 5, y + 5, cell - 10, cell - 10); }
  else if (kind === "compassTarget") { context.lineWidth = 3; context.strokeRect(x + 1.5, y + 1.5, cell - 3, cell - 3); }
  else if (kind === "waypoint") { context.lineWidth = 1; context.strokeRect(x + 8, y + 8, cell - 16, cell - 16); }
  else { context.lineWidth = 1; context.setLineDash([3, 3]); context.strokeRect(x + 2, y + 2, cell - 4, cell - 4); }
  context.restore();
}
// 2026-11-26: a rumour's area (a compass target with a hint zone), its sections tinted and outlined in the target's gold.
export const ATLAS_ZONE = Object.freeze({ fill: "rgba(255,211,77,.16)", line: "#ffd34d", width: 2, dash: Object.freeze([6, 4]) });
export function drawZoneCell(context, x, y, cell) { context.save(); context.fillStyle = ATLAS_ZONE.fill; context.fillRect(x, y, cell, cell); context.strokeStyle = ATLAS_ZONE.line; context.lineWidth = ATLAS_ZONE.width; context.setLineDash(ATLAS_ZONE.dash); context.strokeRect(x, y, cell, cell); context.restore(); }
// Small round marks: the world view's Wayglasses, towns, districts and signals, you, and the selected section.
export const ATLAS_DOTS = Object.freeze({ wayglass: "#5fe7ee", town: "#f0c070", district: "#c9a58b", signal: "#b8a0e0", you: "#fff4a8", youHalo: "rgba(255,244,168,.55)", selected: "#ffffff", crossing: "#e0a050" });
export function drawAtlasDot(context, x, y, r, fill, stroke) { context.beginPath(); context.arc(x, y, r, 0, 7); if (fill) { context.fillStyle = fill; context.fill(); context.strokeStyle = "#091018"; context.lineWidth = 1.5; context.stroke(); } if (stroke) { context.strokeStyle = stroke; context.lineWidth = 2; context.stroke(); } }
// The world view's crossings (dungeons and arenas): an amber triangle.
export function drawWorldCrossing(context, x, y, r) { context.fillStyle = ATLAS_DOTS.crossing; context.strokeStyle = "#091018"; context.lineWidth = 1.5; context.beginPath(); context.moveTo(x, y - r); context.lineTo(x + r, y + r * .8); context.lineTo(x - r, y + r * .8); context.closePath(); context.fill(); context.stroke(); }
// The Relays overlay: a crossing whose relay still waits (violet triangle), and an answered relay (restored: cyan; severed: dark).
export const RELAY_MARKS = Object.freeze({ waiting: "#c9a6ffdd", restored: Object.freeze({ fill: "#7fe7ff", line: "#e8fbff", glow: "#7fe7ff33" }), severed: Object.freeze({ fill: "#2a2236", line: "#9b86c4" }), link: "#7fe7ffaa", severedLink: "#6a5a7a99" });
export function drawRelayWaiting(context, x, y, r) { context.fillStyle = RELAY_MARKS.waiting; context.beginPath(); context.moveTo(x, y - r * 1.6); context.lineTo(x + r * 1.3, y + r * .9); context.lineTo(x - r * 1.3, y + r * .9); context.closePath(); context.fill(); }
export function drawRelayNode(context, x, y, r, choice, glow = true) { const M = choice === "restore" ? RELAY_MARKS.restored : RELAY_MARKS.severed; context.fillStyle = M.fill; context.strokeStyle = M.line; context.beginPath(); context.arc(x, y, r, 0, 7); context.fill(); context.stroke(); if (glow && choice === "restore") { context.fillStyle = RELAY_MARKS.restored.glow; context.beginPath(); context.arc(x, y, r * 2.4, 0, 7); context.fill(); } }
// The dungeon map: each object kind it marks, its colour; doors out and shortcuts are upright bars, traps triangles, a warp
// dais a ringed dot, the rest dots. Bosses still standing are pink diamonds; the numbered doors are pins by what you know.
export const DUNGEON_MAP_COLORS = Object.freeze({ warpDais: "#c9a6ff", annexAltar: "#ffd27a", pentShortcut: "#9fd0ae", annexStair: "#f2e6a8", buildingStair: "#f2e6a8", labKey: "#e8c45a", deepStair: "#e8c2ff", emberDoor: "#ffb35a", exit: "#72d7df", chest: "#d8bd83", supplyCache: "#7fc992", relayTerminal: "#b28cda", relayNode: "#ff7a7a", trap: "#d16b62", vine: "#77b98b", apertureDoor: "#c493dd", sealedGate: "#d16b62", deepReturn: "#7bc7d3", hubAnchor: "#e4cf7a", deepTransition: "#dbc18a", deepShortcut: "#9fd0ae", deepPortal: "#bbb4ef", storyActor: "#d9e7ef", storyScene: "#efb18f" });
export function drawDungeonMapMark(context, kind, x, y, cell) {
  context.fillStyle = DUNGEON_MAP_COLORS[kind]; context.strokeStyle = "#0b1014"; context.lineWidth = 2; context.beginPath();
  if (kind === "exit" || kind === "deepShortcut") context.rect(x - cell * .32, y - cell * .42, cell * .64, cell * .84);
  else if (kind === "trap") { context.moveTo(x, y - cell * .42); context.lineTo(x + cell * .4, y + cell * .35); context.lineTo(x - cell * .4, y + cell * .35); context.closePath(); }
  else if (kind === "warpDais") { context.arc(x, y, Math.max(4, cell * .42), 0, 7); context.fill(); context.stroke(); context.beginPath(); context.fillStyle = "#f3eaff"; context.arc(x, y, Math.max(1.5, cell * .13), 0, 7); }
  else context.arc(x, y, Math.max(3, cell * .28), 0, 7);
  context.fill(); context.stroke();
}
export const DUNGEON_BOSS_MARK = Object.freeze({ fill: "#ff5ab4", line: "#1a0710" });
export function drawDungeonBossMark(context, x, y, r) { context.fillStyle = DUNGEON_BOSS_MARK.fill; context.strokeStyle = DUNGEON_BOSS_MARK.line; context.lineWidth = 2; context.beginPath(); context.moveTo(x, y - r); context.lineTo(x + r, y); context.lineTo(x, y + r); context.lineTo(x - r, y); context.closePath(); context.fill(); context.stroke(); context.fillStyle = DUNGEON_BOSS_MARK.line; context.beginPath(); context.arc(x, y, Math.max(1.5, r * .28), 0, 7); context.fill(); }
export const DUNGEON_DOOR_COLOR = Object.freeze({ arrival: "#59cbff", visited: "#c285ff", known: "#f3d9a0" });
export function drawDungeonDoorMark(context, x, y, r, mark, slot) {
  context.beginPath(); context.arc(x, y, r, 0, Math.PI * 2); context.fillStyle = DUNGEON_DOOR_COLOR[mark] || DUNGEON_DOOR_COLOR.known; context.fill(); context.lineWidth = 2; context.strokeStyle = "#0b1014"; context.stroke();
  if (slot > 0) { context.beginPath(); context.arc(x, y, r + 2, 0, Math.PI * 2); context.strokeStyle = "#f6ffff"; context.stroke(); context.font = "bold 10px monospace"; context.lineWidth = 3; context.strokeStyle = "#0b1014"; context.fillStyle = "#f6ffff"; context.strokeText(String(slot), x + r + 3, y - 3); context.fillText(String(slot), x + r + 3, y - 3); }
}
export const DUNGEON_ARRIVAL_COLOR = "#89d7ed";
export function drawDungeonArrival(context, x, y) { context.strokeStyle = DUNGEON_ARRIVAL_COLOR; context.lineWidth = 2; context.strokeRect(x - 5, y - 5, 10, 10); }
// You: a gold dot (the Atlas), ringed and haloed in the world view, outlined on the dungeon map.
export function drawYouMark(context, x, y, view = "atlas", r = 5) {
  if (view === "world") { drawAtlasDot(context, x, y, 4, ATLAS_DOTS.you, "#091018"); drawAtlasDot(context, x, y, 8, null, ATLAS_DOTS.youHalo); return; }
  context.fillStyle = ATLAS_DOTS.you; context.beginPath(); context.arc(x, y, r, 0, 7);
  if (view === "dungeon") { context.strokeStyle = "#17140b"; context.lineWidth = 2; context.fill(); context.stroke(); } else context.fill();
}

// World → Map key: every mark the maps draw, grouped, each with the icon its map draws (`icon`, drawn by drawMapKeyIcon or,
// for the floor marks, by renderer.ts drawWaymarkIcon and drawPentagonSigilIcon) and the marks it explains (`marks`, the
// names tests/map-key-accuracy.test.ts checks against the map's own code). Words say what each is and when it shows.
// `atlas: true` entries are also listed in the Atlas's own "Map symbols" fold.
const MAP_KEY_SHORT = { places: "Places", world: "Zoomed out", travel: "You", marks: "Your marks", dangers: "Dangers", quests: "Quests", relays: "Relays", floor: "Floor marks", dungeon: "Dungeon", controls: "Controls" };
export const MAP_KEY_GROUPS = Object.freeze([
  ["places", "Places on the Atlas", "Drawn on the sections you have explored, under Places (Wayglasses have their own layer). Tap a section to read the names of what stands there."],
  ["world", "Zoomed out", "Zoomed far out, the Atlas becomes the world view: one pixel a section, with places as small marks."],
  ["travel", "You and the view", ""],
  ["marks", "Your marks", "Your waypoint and last death are under Waypoint & death."],
  ["dangers", "Dangers and challenges", ""],
  ["quests", "Quests and hunts", "Shown while a quest, rumour or hunt is under way."],
  ["relays", "Relays", "Only while the Relays button is on; the rest of the land dims."],
  ["floor", "Floor marks and signals", "Cut into the ground, they point the way to something nearby. On the Atlas, the same mark over a section you have not explored is an unresolved signal."],
  ["dungeon", "Dungeon map", "Inside a dungeon, its map marks only what you have found on the floor shown."],
  ["controls", "Compass and controls", ""],
].map(([id, title, note]) => Object.freeze({ id, title, note, short: MAP_KEY_SHORT[id] })));
const K = (group, id, label, text, icon, marks, atlas = false) => Object.freeze({ group, id, label, text, icon: Object.freeze(icon), marks: Object.freeze(marks), atlas });
export const MAP_KEY = Object.freeze([
  // Places
  K("places", "town", "Town", "Ember Refuge, the hamlets and the towns: people, trade and rest. A gold house.", { draw: "site", kind: "town" }, ["site:town"], true),
  K("places", "checkpoint", "Wayglass", "A cyan open ring. Activate one to travel to it from the Atlas and to make it your recovery point. Under Wayglasses.", { draw: "site", kind: "checkpoint" }, ["site:checkpoint"], true),
  K("places", "shrine", "Singing Array", "A green-grey ringed cross. A rest point: reaching it moves where death returns you, but you cannot travel to it.", { draw: "site", kind: "shrine" }, ["site:shrine"], true),
  K("places", "dungeon", "Crossing / Glass Kiln", "An amber chevron: the entrance to a bounded dungeon. A Glass Kiln is one built round heat, traps and stronger rewards.", { draw: "site", kind: "dungeon" }, ["site:dungeon"], true),
  K("places", "linkedDungeon", "Linked crossing", "Two green double rings joined by a dashed green line: the two mouths of one dungeon. Past its second level, the guardian's door leads out of the other mouth. Drawn once you know both mouths.", { draw: "linked" }, ["linked"], true),
  K("places", "canyonCrater", "Canyon Crater", "An orange ringed crater. Shown once the robot is yours (until then the crater shows as a crossing, its mouth sealed with hard clay): its auger drills down to the wreck and its Divine Viscera.", { draw: "site", kind: "canyonCrater" }, ["site:canyonCrater"], true),
  K("places", "architecturalDistrict", "District / Ruin", "A tan four-square grid: a larger group of buildings and streets you can enter, with residents, enemies and lore.", { draw: "site", kind: "architecturalDistrict" }, ["site:architecturalDistrict"], true),
  K("places", "skyStair", "Sky Stair", "A pale cream hook with no arrowhead: a way into the Skylands. What waits above changes; the Ascension Dais at its foot takes Divine Viscera to choose.", { draw: "site", kind: "skyStair" }, ["site:skyStair"], true),
  K("places", "watcherTomb", "Watcher's shrine", "A lilac eye: a pristine tomb with the Watcher's sigil. It folds the Corridor and carries you somewhere far off every time it is touched.", { draw: "site", kind: "watcherTomb" }, ["site:watcherTomb"], true),
  K("places", "otherSite", "Other site", "A violet hook with an arrowhead. It marks any of six kinds: an unusual site or ruin, a dive buoy, a shipwright, an arena, the Unwritten Meridian and a shaft into the Deep. The map draws them all alike: tap the section to read which.", { draw: "site", kind: "ruinMarker" }, ["site:ruinMarker", "site:diveSite", "site:shipwright", "site:arenaEntrance", "site:storyEcho", "site:deepShaft"], true),
  K("places", "pentagonOpen", "Pentagon, not yet completed", "An amber five-sided outline over the ground a Pentagon you have found covers. Under Pentagons.", { draw: "pentagon", state: "open" }, ["pentagon:open"], true),
  K("places", "pentagonDone", "Pentagon, completed", "The same shape filled jade: its Tesseract is earned.", { draw: "pentagon", state: "done" }, ["pentagon:done"], true),
  // The world view
  K("world", "worldWayglass", "Wayglass, zoomed out", "A cyan dot; a hollow cyan ring is a Wayglass not lit yet.", { draw: "dot", kind: "wayglass" }, ["dot:wayglass"]),
  K("world", "worldTown", "Town, zoomed out", "A gold dot.", { draw: "dot", kind: "town" }, ["dot:town"]),
  K("world", "worldDistrict", "District, zoomed out", "A tan dot.", { draw: "dot", kind: "district" }, ["dot:district"]),
  K("world", "worldCrossing", "Crossing or arena, zoomed out", "An amber triangle: a section holding a dungeon entrance or an arena.", { draw: "worldCrossing" }, ["worldCrossing"]),
  K("world", "worldSignal", "Signal, zoomed out", "A small lilac dot where a floor mark points (see Floor marks).", { draw: "dot", kind: "signal" }, ["dot:signal"]),
  // You and your way
  K("travel", "you", "You", "A gold dot where you stand; zoomed out, ringed with a soft halo. On a dungeon map it is labelled YOU.", { draw: "you" }, ["you"], true),
  K("travel", "selected", "Selected section, zoomed out", "A white ring round the section you tapped.", { draw: "dot", kind: "selected" }, ["dot:selected"]),
  K("marks", "waypoint", "Your waypoint", "A cyan pin, and a cyan square inside its section. Set it with Set waypoint; it is a marker only until you choose it in the compass's list.", { draw: "pin", kind: "waypoint" }, ["pin:waypoint", "frame:waypoint"], true),
  K("travel", "edgeArrow", "Off the map", "An arrow at the map's edge, in a pin's colour, points to a pin out of view; the number is how many sections away it is.", { draw: "edgeArrow" }, ["edgeArrow"], true),
  K("travel", "charted", "Charted from a lookout", "A dashed tan outline, tinted with the land: a section a tall tower's lookout charted, not yet walked. Labelled CHARTED close up.", { draw: "frame", kind: "charted" }, ["frame:charted"]),
  // Dangers
  K("dangers", "bossCue", "Major Danger", "A red triangle with a filled tip: a boss-scale or exceptional threat lives in this section.", { draw: "site", kind: "bossCue" }, ["site:bossCue"], true),
  K("dangers", "openChallenge", "Unfinished challenge", "A dashed violet frame inside a section whose crossing or arena you have not yet cleared. Under Objectives.", { draw: "frame", kind: "openChallenge" }, ["frame:openChallenge"], true),
  K("dangers", "stalker", "The Stalker", "A pale pin where the Stalker is, while it hunts you.", { draw: "pin", kind: "stalker" }, ["pin:stalker"], true),
  K("dangers", "retreat", "A beast retreating", "An orange pin: a world beast you drove off, on its way back to its lair.", { draw: "pin", kind: "retreat" }, ["pin:retreat"], true),
  // Your marks
  K("marks", "lastDeath", "Last death", "A rose ring crossed through, where you last fell (under Waypoint & death). A death in a dungeon is marked on its entrance section, and at the exact spot on that dungeon's map. Faded when the place can no longer be reached. Never a waypoint or a travel target.", { draw: "death" }, ["death", "death:dungeon"], true),
  K("marks", "mapMark", "Your marks", "Small flags in rose, green or violet: up to three sections you marked with Mark selected section. Only the Atlas shows them.", { draw: "pin", kind: "mark" }, ["pin:mark"], true),
  // Quests
  K("quests", "compassTarget", "Compass target", "A gold pin and a gold frame round its section: the one target your compass points at. Tap the compass for the next.", { draw: "pin", kind: "compassTarget" }, ["pin:compassTarget", "frame:compassTarget"], true),
  K("quests", "zone", "A rumour's area", "Sections tinted and outlined in dashed gold: a rumour's target is somewhere inside. The compass turns warm there.", { draw: "zone" }, ["zone"], true),
  K("quests", "crown", "Nearest crown", "A leaf-green pin: the nearest great-tree crown, marked after a Crown Sling landing blown off course.", { draw: "pin", kind: "crown" }, ["pin:crown"], true),
  K("quests", "seedHunt", "Seed hunt", "A gold seed with the seed's own colour at its heart: where a seed glimpsed from a tower lies.", { draw: "pin", kind: "seedHunt" }, ["pin:seedHunt"], true),
  K("quests", "hatchling", "The hatchling", "A yellow flag where the hatchling waits to be rescued.", { draw: "pin", kind: "hatchling" }, ["pin:hatchling"], true),
  K("quests", "surveyor", "Corwin's chain", "A dashed brass chain through the crossings his links lay in, ending in a pale flag at Abel Corwin's statue. Drawn once you hold his twelve links.", { draw: "chain" }, ["chain", "pin:statue"], true),
  // Relays
  K("relays", "relayWaiting", "Relay waiting", "A violet triangle: an explored crossing whose relay you have not answered.", { draw: "relay", kind: "waiting" }, ["relay:waiting"]),
  K("relays", "relayRestored", "Relay restored", "A bright cyan node, joined to its nearest answered neighbours.", { draw: "relay", kind: "restore" }, ["relay:restore"]),
  K("relays", "relaySevered", "Relay severed", "A dark node outlined in violet; links between two severed relays are dim.", { draw: "relay", kind: "sever" }, ["relay:sever"]),
  // Floor marks (drawn by renderer.ts; the waymark guides on ground first seen from their release, the older marks elsewhere)
  K("floor", "ring", "Open ring — Wayglass", "Cyan marks lead toward an activated recovery point and Atlas destination. The open side of the ring faces the route.", { draw: "waymark", kind: "beacon" }, ["floor:beacon"]),
  K("floor", "chevron", "Open chevron — Skyway or crossing", "Amber marks lead toward a skyway on newer ground: floating discs that climb to a door into the Skylands, often eight to ten sections on. On older ground they lead to a buried crossing. The vertex where the two lines meet points toward the crossing.", { draw: "waymark", kind: "crossing" }, ["floor:crossing"]),
  K("floor", "triangle", "Hollow triangle — World boss", "Red marks lead toward a world boss: a world beast's ground, or a dangerous hunt you accepted; before any has woken, the nearest crossing you have not entered. The corner filled with a red wedge faces the route.", { draw: "waymark", kind: "danger" }, ["floor:danger"]),
  K("floor", "spiral", "Open spiral — Watcher's Shrine or unusual site", "Violet marks lead toward a Watcher's Shrine on newer ground: the pristine tomb that folds the Corridor. On older ground they lead to an unusual site. The open end of the spiral faces the route.", { draw: "waymark", kind: "event" }, ["floor:event"]),
  K("floor", "story", "Pale spiral — Story", "Grey-tan marks lead toward a story you are following: a hunt, the Far Array, Quillon's satchel or the Unwritten Meridian.", { draw: "waymark", kind: "story" }, ["floor:story"]),
  K("floor", "wonder", "Gold pentagon with a line — Labyrinth or Pentagon", "On older ground, a small gold pentagon whose line points toward the nearest labyrinth or Pentagon on ground you have not explored.", { draw: "waymark", kind: "wonder" }, ["floor:wonder"]),
  K("floor", "pentagon", "Five-sided sigil — Pentagon", "Gold sigils cut into the ground point toward a Pentagon not yet complete. The long point is the way; read one to learn how far.", { draw: "sigil" }, ["floor:pentagonSigil"]),
  // The dungeon map
  K("dungeon", "dExit", "Way out", "A cyan bar, tagged EXIT, DOOR OUT or WAY BACK.", { draw: "dungeon", kind: "exit" }, ["dungeon:exit"]),
  K("dungeon", "dDeepReturn", "Way out of the Deep", "A teal dot tagged EXIT.", { draw: "dungeon", kind: "deepReturn" }, ["dungeon:deepReturn"]),
  K("dungeon", "dShortcut", "Shortcut in the Deep", "A green bar.", { draw: "dungeon", kind: "deepShortcut" }, ["dungeon:deepShortcut"]),
  K("dungeon", "dPentShortcut", "Shortcut in a Pentagon", "A green dot: a shortcut between a Pentagon's chambers.", { draw: "dungeon", kind: "pentShortcut" }, ["dungeon:pentShortcut"]),
  K("dungeon", "dStair", "Stair, ladder or door", "A cream dot in a great building or a treasure annex, tagged by where it goes (LADDER UP, DOOR, STAIR DOWN) or SEALED and BARRED.", { draw: "dungeon", kind: "buildingStair" }, ["dungeon:buildingStair", "dungeon:annexStair"]),
  K("dungeon", "dDeepStair", "Deep stair", "A lilac dot tagged DEEP STAIR.", { draw: "dungeon", kind: "deepStair" }, ["dungeon:deepStair"]),
  K("dungeon", "dTransition", "Level crossing", "A sand dot: a way to another level of a deep dungeon.", { draw: "dungeon", kind: "deepTransition" }, ["dungeon:deepTransition"]),
  K("dungeon", "dHub", "Hub", "A gold dot: a deep dungeon's hub.", { draw: "dungeon", kind: "hubAnchor" }, ["dungeon:hubAnchor"]),
  K("dungeon", "dPortal", "Return lattice", "A pale violet dot: a way back to the hub, which wakes once its task is done.", { draw: "dungeon", kind: "deepPortal" }, ["dungeon:deepPortal"]),
  K("dungeon", "dDais", "Warp dais", "A violet dot with a pale heart, tagged DAIS: a teleport dais you have found.", { draw: "dungeon", kind: "warpDais" }, ["dungeon:warpDais"]),
  K("dungeon", "dEmber", "Ember door", "An orange dot tagged EMBER DOOR.", { draw: "dungeon", kind: "emberDoor" }, ["dungeon:emberDoor"]),
  K("dungeon", "dAperture", "Unseen crossing", "A mauve dot: a door only a high Aperture opens.", { draw: "dungeon", kind: "apertureDoor" }, ["dungeon:apertureDoor"]),
  K("dungeon", "dKey", "Labyrinth key", "A gold dot tagged KEY.", { draw: "dungeon", kind: "labKey" }, ["dungeon:labKey"]),
  K("dungeon", "dChest", "Chest", "A tan dot.", { draw: "dungeon", kind: "chest" }, ["dungeon:chest"]),
  K("dungeon", "dCache", "Supply cache", "A green dot.", { draw: "dungeon", kind: "supplyCache" }, ["dungeon:supplyCache"]),
  K("dungeon", "dAltar", "Annex altar", "A gold dot: a treasure annex's altar, once found and seen.", { draw: "dungeon", kind: "annexAltar" }, ["dungeon:annexAltar"]),
  K("dungeon", "dTerminal", "Crossing terminal", "A violet dot: where you restore or sever this crossing's relay.", { draw: "dungeon", kind: "relayTerminal" }, ["dungeon:relayTerminal"]),
  K("dungeon", "dRelay", "Relay", "A coral dot: a relay inside the dungeon.", { draw: "dungeon", kind: "relayNode" }, ["dungeon:relayNode"]),
  K("dungeon", "dVine", "Vine", "A green dot: a vine to swing across on.", { draw: "dungeon", kind: "vine" }, ["dungeon:vine"]),
  K("dungeon", "dStoryActor", "Figure to witness", "A pale dot: someone a story wants you to see.", { draw: "dungeon", kind: "storyActor" }, ["dungeon:storyActor"]),
  K("dungeon", "dStoryScene", "Scene", "A peach dot: a scene a story left behind.", { draw: "dungeon", kind: "storyScene" }, ["dungeon:storyScene"]),
  K("dungeon", "dTrap", "Trap", "A red triangle.", { draw: "dungeon", kind: "trap" }, ["dungeon:trap"]),
  K("dungeon", "dGate", "Sealed gate", "A red dot.", { draw: "dungeon", kind: "sealedGate" }, ["dungeon:sealedGate"]),
  K("dungeon", "dBoss", "Boss", "A pink diamond: a boss still standing on this level.", { draw: "boss" }, ["dungeon:boss"]),
  K("dungeon", "dDoorArrival", "Door you came in by", "A blue dot (with a cyan square where you arrived, when it is not a door). Doors you can travel to are numbered as in the list below the map.", { draw: "door", mark: "arrival" }, ["door:arrival", "dungeon:arrival"]),
  K("dungeon", "dDoorVisited", "Door you have been through", "A violet dot.", { draw: "door", mark: "visited" }, ["door:visited"]),
  K("dungeon", "dDoorKnown", "Door you know of", "A cream dot.", { draw: "door", mark: "known" }, ["door:known"]),
]);
// The key's icon box: a 44 px canvas, the glyph centred at 22 with size 13 (the Atlas legend's size before 2026-12-18).
export const MAP_KEY_ICON = Object.freeze({ box: 44, c: 22, size: 13, pin: 10, cell: 20, zoom: 2 }); // pin: a pin's size; zoom: the tiny world-view marks drawn larger
const keyPinColor = (kind) => kind === "compassTarget" ? ATLAS_FRAMES.compassTarget : kind === "seedHunt" ? TALL_TOWERS.seedHunt.marker : ATLAS_PIN_COLORS[kind];
// Draw one key icon with the map's own drawer. Returns false for an icon this module does not draw (the floor marks, which
// renderer.ts draws, and text-only entries).
export function drawMapKeyIcon(context, icon) {
  const B = MAP_KEY_ICON, c = B.c;
  switch (icon?.draw) {
    case "site": drawAtlasGlyph(context, icon.kind, c, c, B.size); return true;
    case "death": drawDeathGlyph(context, c, c, B.size); return true;
    case "linked": drawLinkedPair(context, 10, 33, 33, 10, 6); return true;
    case "pentagon": drawAtlasPentagonShape(context, pentagonCorners(c, c + 2, 14 / pentagonAtlasRadius(), []), icon.state === "done" ? ATLAS_PENTAGONS.done : ATLAS_PENTAGONS.open, 1.4); return true;
    case "pin": if (icon.kind === "mark") { for (let i = 0; i < 3; i++) drawAtlasPin(context, 7 + i * 12, 40 - i * 5, { kind: "mark", color: MAP_MARKS.colors[i] }, 7); return true; } drawAtlasPin(context, ATLAS_FLAG_PINS.includes(icon.kind) ? c - 6 : c, 40, { kind: icon.kind, color: keyPinColor(icon.kind), inner: "#c79aff" }, B.pin); return true;
    case "edgeArrow": context.save(); context.translate(c, c); drawAtlasEdgeArrow(context, ATLAS_FRAMES.compassTarget, B.pin + 2); context.restore(); return true;
    case "chain": drawSurveyorChain(context, [[6, 34], [18, 26], [28, 20]]); drawAtlasPin(context, 33, 30, { kind: "statue", color: ATLAS_PIN_COLORS.statue }, 6); return true;
    case "frame": if (icon.kind === "charted") { context.save(); context.globalAlpha = .55; context.fillStyle = "#6a6a52"; context.fillRect(c - 16 + 2, c - 16 + 2, 28, 28); context.restore(); } if (icon.kind === "waypoint") drawSectionFrame(context, "waypoint", c - 18, c - 18, 36); else drawSectionFrame(context, icon.kind, c - 16, c - 16, 32); return true;
    case "zone": drawZoneCell(context, c - 14, c - 14, 28); return true;
    case "dot": context.save(); context.translate(c, c); context.scale(B.zoom, B.zoom); if (icon.kind === "selected") drawAtlasDot(context, 0, 0, 5, null, ATLAS_DOTS.selected); else drawAtlasDot(context, 0, 0, icon.kind === "signal" ? 2.5 : 4, ATLAS_DOTS[icon.kind]); context.restore(); return true;
    case "worldCrossing": drawWorldCrossing(context, c, c + 1, 10); return true;
    case "you": context.save(); context.translate(c, c); context.scale(B.zoom, B.zoom); drawYouMark(context, 0, 0, "world"); context.restore(); return true;
    case "relay": if (icon.kind === "waiting") drawRelayWaiting(context, c, c + 2, 7); else drawRelayNode(context, c, c, 6, icon.kind); return true;
    case "dungeon": drawDungeonMapMark(context, icon.kind, c, c, B.cell); return true;
    case "boss": drawDungeonBossMark(context, c, c, 10); return true;
    case "door": drawDungeonDoorMark(context, c, c, 8, icon.mark, 0); return true;
    default: return false;
  }
}
// The Atlas fold's short list: the key's Atlas entries, group by group as the Map key shows them.
export const atlasLegendEntries = () => MAP_KEY_GROUPS.flatMap((g) => MAP_KEY.filter((e) => e.atlas && e.group === g.id));

// ---------------------------------------------------------------- Atlas pages (2026-12-30)
// Tim (2026-12-30): past a thousand sections the Atlas "is just so huge": at its widest zoom he still pans back and forth to find
// Wayglasses. The world is cut into pages ("folios": the Corridor keeps everything on a page, and the Wayfarer is the one thing no
// page holds) of `size` × `size` sections, fixed in world section coordinates and centred so the Refuge stands in the middle of
// Folio 1. One zoom step past the widest world view the Atlas shows the pages themselves: each page explored is an octagon in a
// growing truncated-square mosaic, coloured by the land it holds; a gem sits where explored pages meet. Tap one to open it.
// Nothing here is saved: the pages are read from save.explored, save.atlas and save.checkpoints, and the view is runtime only.
export const ATLAS_PAGES = Object.freeze({
  size: 51, // sections a side: 2,601 sections a page (Tim, 2026-12-31: 15 × 15 was too small to ever see the mosaic; odd, so the Refuge is the exact centre)
  word: "Folio",
  // Overview cell sizes in CSS px. It opens fitted to the whole journey, no smaller than `open` (about the widest world view's
  // reach: 14 px a page is about one px a section) and no larger than `fitMax`; − zooms the mosaic down to the whole journey
  // (never under `min`), + up to `max` (the folio numbers from `labels`, names from `names`) and from there into the page.
  cell: Object.freeze({ min: 4, open: 14, fitMax: 64, max: 112, labels: 30, names: 64, icons: 18, tapPx: 16 }),
  grid: Object.freeze({ minPx: 36, line: "rgba(201,185,138,.32)", here: "rgba(240,213,138,.85)", dash: Object.freeze([4, 4]) }),
  openView: 21, // sections across a page view opens on (the old 15-section page and a margin)
  detailSnap: .8, // a page opens in the detail view (sections, sites, names) when it nearly fits it (a sixth cropped at most)
  cache: Object.freeze({ side: 4096, area: 12e6 }), // device px: the cached overview never grows past these
  colors: Object.freeze({ empty: "#1a2a31", edge: "#c9b98a", fringe: "rgba(201,185,138,.28)", gem: "#e3c777", arc: "#f0d58a", text: "#f4ead2", shade: "rgba(9,16,24,.85)", wayglass: "#5fe7ee", home: "#f0c070", quest: "#ffd34d", here: "#fff4a8" }),
  // Page names: two words from these lists, picked by the page's coordinates alone (the same page has the same name on every
  // journey). Original words from the Corridor's book-and-ink vocabulary; the folio number is what is unique.
  names: Object.freeze({
    first: "the First Leaf",
    lead: Object.freeze(["Ashen", "Lamplit", "Unread", "Ferried", "Tallow", "Salted", "Hollow", "Quiet", "Inked", "Gilded", "Torn", "Folded", "Sallow", "Ember", "Glassy", "Mossed", "Bellrung", "Riverworn", "Candled", "Pale", "Smoked", "Rubbed", "Foxed", "Bound"]),
    tail: Object.freeze(["Margin", "Leaf", "Verso", "Recto", "Quire", "Gloss", "Rubric", "Colophon", "Fold", "Gutter", "Catchword", "Palimpsest", "Signature", "Headpiece", "Blot", "Hand"]),
  }),
});
// Page scales, three layers (Tim, 2026-12-31): pages of 51 × 51 sections, then 153 and 459, each layer exactly `factor` ×
// `factor` pages of the one below. Odd sizes, so a page of S sections at index k holds S·k − (S−1)/2 … S·k + (S−1)/2 and the
// Ember Refuge (section 0) is the exact centre of page 0 at every layer; the layers nest exactly (the 153-page k is the
// 51-pages 3k − 1 … 3k + 1). Each layer has its own look (`looks`): the 51-section pages the tattoo (Ink: the colour
// mosaic), the 153 a star mural, the 459 a Wolfram automaton (atlas-mural.ts, the larger layers). Landmarks belong to the first layer only: the larger ones are the same pages seen from
// farther off. The overview picks the smallest layer at which the explored world fits with cells of at least `minCell` CSS px
// and at most `maxPages` pages (atlasAutoTier); − past the whole journey steps up a layer, + past the largest cells (or a tap
// on a larger layer's page) steps down one.
export const ATLAS_TIERS = Object.freeze({
  factor: 3, max: 2, minCell: 16, maxPages: 220, buildMs: 4, fadeMs: 450,   // the automaton: built at most `buildMs` a frame, then faded in
  words: Object.freeze(["Folio", "Quire", "Volume"]),
  first: Object.freeze(["the First Leaf", "the First Quire", "the First Volume"]),
  looks: Object.freeze(["tattoo", "stars", "wolfram"]),
});
export const tierOf = (tier) => Math.max(0, Math.min(ATLAS_TIERS.max, Math.floor(Number(tier) || 0)));
export const tierSize = (tier = 0) => ATLAS_PAGES.size * ATLAS_TIERS.factor ** tierOf(tier);   // sections a side
export const tierSpan = (tier = 0) => ATLAS_TIERS.factor ** tierOf(tier);                       // first-layer pages a side
export const tierLook = (tier = 0) => ATLAS_TIERS.looks[tierOf(tier)];
export const pageCoord = (s, tier = 0) => { const S = tierSize(tier); return Math.floor((Math.floor(Number(s) || 0) + (S - 1) / 2) / S); }; // page 0 holds −25…25
export function pageOf(rx, ry, tier = 0) { return { px: pageCoord(rx, tier), py: pageCoord(ry, tier) }; }
export const pageKey = (px, py) => `${px},${py}`;
export function pageBounds(px, py, tier = 0) { const S = tierSize(tier), H = (S - 1) / 2, x = px * S - H, y = py * S - H; return { minX: x, minY: y, maxX: x + S - 1, maxY: y + S - 1 }; }
export const pageCentre = (px, py, tier = 0) => ({ x: px * tierSize(tier), y: py * tierSize(tier) });
// The page of tier `to` holding page (px, py) of tier `from` (to ≥ from), exact: the tiers nest.
export function tierPage(px, py, from, to) { const k = tierSpan(to) / tierSpan(from), h = (k - 1) / 2; return { px: Math.floor((px + h) / k), py: Math.floor((py + h) / k) }; }
// The folio number: a square spiral out from the Refuge's page (Folio 1), ring by ring, each ring clockwise from its north-west
// corner. Every page has exactly one number and the numbers never change as the world grows.
export function folioNumber(px, py) {
  const r = Math.max(Math.abs(px), Math.abs(py)); if (!r) return 1;
  const before = (2 * r - 1) ** 2;
  const i = py === -r && px < r ? px + r : px === r && py < r ? 2 * r + py + r : py === r && px > -r ? 4 * r + r - px : 6 * r + r - py;
  return before + i + 1;
}
// The page a folio number names (the inverse of folioNumber), for "Go to folio".
export function folioPage(n) {
  n = Math.floor(Number(n)); if (!(n >= 1)) return null; if (n === 1) return { px: 0, py: 0 };
  const r = Math.ceil((Math.sqrt(n) - 1) / 2), i = n - 1 - (2 * r - 1) ** 2, side = Math.floor(i / (2 * r)), t = i % (2 * r);
  return side === 0 ? { px: t - r, py: -r } : side === 1 ? { px: r, py: t - r } : side === 2 ? { px: r - t, py: r } : { px: -r, py: r - t };
}
export function pageName(px, py, tier = 0) {
  const t = tierOf(tier); if (!px && !py) return t ? ATLAS_TIERS.first[t] : ATLAS_PAGES.names.first;
  const N = ATLAS_PAGES.names, r = rng(t ? `atlas-page|t${t}|${px},${py}` : `atlas-page|${px},${py}`);
  return `the ${N.lead[Math.floor(r() * N.lead.length)]} ${N.tail[Math.floor(r() * N.tail.length)]}`;
}
// Where a page lies from the Refuge's, in pages: "N2 E3", or "Home" for Folio 1.
// A larger tier's page reads in base pages from its centre ("N36 W35"), so the labels mean the same at every scale.
export function pageCompass(px, py, tier = 0) {
  const k = tierSpan(tier); px *= k; py *= k;
  const ns = py < 0 ? `N${-py}` : py > 0 ? `S${py}` : "", ew = px > 0 ? `E${px}` : px < 0 ? `W${-px}` : "";
  return ns || ew ? [ns, ew].filter(Boolean).join(" ") : "Home";
}
export const pageTitle = (px, py, tier = 0) => `${tierOf(tier) ? ATLAS_TIERS.words[tierOf(tier)] : ATLAS_PAGES.word} ${folioNumber(px, py)} · ${pageName(px, py, tier)}`;
// The label a page shows on the overview (Tim, 2026-12-30: compass labels, not folio numbers): "N36 W35"; joined without the
// space once it passes `PAGE_MARKS.tight` characters ("N120W87"), so far pages stay short. Home is "Home".
export const pageLabel = (px, py, tier = 0) => { const c = pageCompass(px, py, tier); return c.length > PAGE_MARKS.tight ? c.replace(" ", "") : c; };
// The zoom that shows one page whole in a w × h view, with half a section of margin each side.
export function pageZoom(w, h, tier = 0) { return clampZoom(Math.min(w, h) / (tierSize(tier) + 1) / ATLAS_ZOOM.base); }
// The zoom a page opens at: no smaller than shows `ATLAS_PAGES.openView` sections across the map's smaller side (a 51-section
// page whole on a phone is under 7 px a section: too small to read, so it opens on the part that matters, its waypoint, its
// landmark or its centre, with its edges drawn round it), or the detail view's threshold when it nearly reaches it.
export function pageOpenZoom(w, h, tier = 0) { const z = Math.max(pageZoom(w, h, tier), clampZoom(Math.min(w, h) / (ATLAS_PAGES.openView + 1) / ATLAS_ZOOM.base)); return z < ATLAS_ZOOM.detail && z >= ATLAS_ZOOM.detail * ATLAS_PAGES.detailSnap ? ATLAS_ZOOM.detail : z; }

const hexRgb = (c) => { const h = String(c || "").replace("#", ""), f = h.length === 3 ? h.replace(/./g, "$&$&") : h.slice(0, 6), n = parseInt(f, 16); return Number.isFinite(n) && f.length === 6 ? n : -1; };
const blankPage = (px, py, fringe = false) => ({ px, py, key: pageKey(px, py), folio: folioNumber(px, py), n: 0, explored: 0, wayglasses: 0, unlit: 0, home: false, refuge: false, quests: 0, targets: null, landmark: null, landmarkName: null, landmarkSection: null, landmarkWayglass: null, important: null, features: null, regionAt: null, region: null, regionN: 0, regions: null, sampled: 0, fringe, far: false, color: null, r: 0, g: 0, b: 0, tinted: 0 });
// The overview's landmarks are sparse (Tim, 2026-12-31: "not every page is gonna show something... the sparse view is much
// better"), named as the mural names them (atlas-mural.ts MURAL.landmarkMotifs); a page shows at most one:
//  1. an important place, always, by `important` order: the Refuge, the hometown (home, when not the Refuge), a Watcher site or
//     shrine, a world beast's home ("beast:<home>", world-beasts.ts BEAST_HOMES keys, and "beast:ink" for the Ink Wastes), a boss
//     arena;
//  2. a discovered feature on only some pages: about one explored page in `featureEvery`, none within `featureSpacing` pages
//     (the larger axis) of another landmark. Pages holding a feature are taken in the order of a hash of the page, each kept
//     if nothing is that near, until the count is reached (a Poisson-disc-like scatter: even, organic, never clumped, and the
//     same for the same pages). The kind on a page is picked by a weighted hash (rarer kinds weigh more), its section by the
//     lowest hash of that kind's sections;
//  3. otherwise nothing: the page's pane and thread. Every page can still be tapped.
// Only what the Wayfarer has found counts: explored sections' Atlas sites, Pentagons the save records as found with explored
// ground, Listener towns, far gates on explored ground, regions of explored sections. Nothing is generated.
// A beast's home is one page, the explored page with the most of its home ground (`beastRegions`), and only for a beast the
// journey has met, so they stay few. A tapped landmark opens on its section and picks the nearest lit Wayglass within
// `wayglassReach` sections of it for Travel.
export const PAGE_LANDMARKS = Object.freeze({
  important: Object.freeze(["refuge", "hometown", "watcher", "beast", "arena"]), regionSample: 24, wayglassReach: 8, featureEvery: 4, featureSpacing: 1,
  features: Object.freeze({ pentagon: 6, deep: 5, skyStair: 4, gate: 4, listener: 4, district: 3, bayou: 2, dive: 2, shrine: 1.5, crossing: 1 }),
  sites: Object.freeze({ arenaEntrance: "arena", watcherTomb: "watcher", deepShaft: "deep", dungeon: "crossing", shrine: "shrine", skyStair: "skyStair", architecturalDistrict: "district", diveSite: "dive" }),
  regionFeatures: Object.freeze({ swamp: "bayou" }),
  names: Object.freeze({ arena: "A boss arena", watcher: "Watcher's Shrine", deep: "The Deep", crossing: "A crossing", shrine: "A Singing Array", skyStair: "A Sky Stair", district: "A district", dive: "A dive site", bayou: "A bayou" }),
  beastRegions: Object.freeze({ mire: Object.freeze(["swamp"]), dunes: Object.freeze(["desert"]), water: Object.freeze(["sea", "lakes", "isles"]), glass: Object.freeze(["glasslands"]),
    firelands: Object.freeze(["ashfields", "emberlands", "volcanic"]), forest: Object.freeze(["forest"]), peaks: Object.freeze(["mountains"]), lumen: Object.freeze(["alien"]), ink: Object.freeze(["ink"]) }),
});
const landmarkRank = (kind) => { const i = PAGE_LANDMARKS.important.indexOf(String(kind).startsWith("beast:") ? "beast" : kind); return i < 0 ? 99 : i; };
const unitHash = (key) => rng(key)();
// The world beasts' homes the journey knows: each beast's BEAST_HOMES key once it has been met, and the Ink Wastes (always: a
// far realm the Wayfarer has stood in marks itself).
export function knownBeastHomes(save) {
  const out = new Set(["ink"]);
  for (const id of WORLD_BEAST_IDS) { const q = save?.worldBeasts?.[id], home = WORLD_BEASTS[id]?.home; if (home && q && (Number(q.slain) > 0 || Number(q.escaped) > 0 || Number(q.cycle) > 0 || q.active)) out.add(home); }
  return [...out].filter((h) => PAGE_LANDMARKS.beastRegions[h]);
}
export function pageLandmarks(save, { home = "0,0", farName = null } = {}) {
  const out = [], seen = (rx, ry) => !!save?.explored?.[`${rx},${ry}`], int = Number.isInteger;
  if (seen(0, 0)) out.push({ kind: "refuge", name: "Ember Refuge", rx: 0, ry: 0 });
  { const [hx, hy] = String(home || "").split(",").map(Number); if (int(hx) && int(hy) && (hx || hy) && seen(hx, hy)) out.push({ kind: "hometown", name: "Home", rx: hx, ry: hy }); }
  for (const t of save?.hometowns?.towns || []) if (int(t?.rx) && int(t?.ry) && seen(t.rx, t.ry)) out.push({ kind: "listener", name: t.name || "Listener town", rx: t.rx, ry: t.ry });
  for (const [k, w] of Object.entries(save?.watcher?.sites || {})) { const rx = int(w?.rx) ? w.rx : w?.X, ry = int(w?.ry) ? w.ry : w?.Y; if (int(rx) && int(ry) && seen(rx, ry)) out.push({ kind: "watcher", name: `The Watcher's ${k}`, rx, ry }); }
  for (const [id, q] of Object.entries(save?.farQuests || {})) if (int(q?.rx) && int(q?.ry) && seen(q.rx, q.ry)) { const n = typeof farName === "function" ? farName(id) : null; out.push({ kind: "gate", name: n?.name || id, rx: q.rx, ry: q.ry }); }
  for (const q of knownPentagons(save)) { let at = null; for (let j = -1; j <= 1 && !at; j++) for (let i = -1; i <= 1 && !at; i++) if (seen(q.cx + i, q.cy + j)) at = { rx: q.cx + i, ry: q.cy + j }; if (at) out.push({ kind: "pentagon", name: PENTAGON.name, ...at }); } // found, and stood on
  const S = PAGE_LANDMARKS.sites;
  for (const [k, rec] of Object.entries(save?.atlas || {})) {
    if (!save.explored?.[k] || !Array.isArray(rec?.sites)) continue; const c = k.indexOf(","), rx = Number(k.slice(0, c)), ry = Number(k.slice(c + 1)); if (!int(rx) || !int(ry)) continue;
    let mask = 0; for (const st of rec.sites) { const kind = S[st?.kind]; if (!kind) continue; const bit = 1 << Object.keys(S).indexOf(st.kind); if (mask & bit) continue; mask |= bit; out.push({ kind, name: st.name && st.name !== st.kind ? st.name : PAGE_LANDMARKS.names[kind] || kind, rx, ry }); }
  }
  return out;
}
// Every page the journey has explored, built once from the save (O(explored sections + Wayglasses)):
//   pages   Map key → { px, py, folio, n (sections explored), explored (n / 2,601), wayglasses (lit), unlit (seen, not lit), home,
//           refuge, quests, color (the mean colour of its sections' Atlas colours) }
//   fringe  the unexplored pages touching an explored one (drawn faintly), with any quest that lies in them
//   bounds  the explored pages' extent, in page coordinates
// `home` is the home Wayglass's section key; `quests` are the waypoints the Wayfarer is following ({ rx, ry, kind, label }: the
// compass target, the waypoint, map marks, seed hunts), each kept on its page's `targets`, on a page however far from the explored
// ones (those pages go to `farMap`, drawn lit over the mosaic but not part of it). `landmarks` (pageLandmarks) give each page its
// first landmark; `regionOf(rx, ry, record)` names a section's region, sampled (at most `PAGE_LANDMARKS.regionSample` sections a
// page) for the page's most common one. `key` names this build for the overview's image cache.
export function atlasPageModel(save, { home = "0,0", quests = [], key = "", landmarks = null, regionOf = null, beastHomes = null, tier = 0 } = {}) {
  const T = tierOf(tier), pc = (s) => pageCoord(s, T), blank = (px, py, fringe = false) => { const b = blankPage(px, py, fringe); b.tier = T; return b; };
  const pages = new Map(), fringeMap = new Map(), farMap = new Map(), S2 = tierSize(T) * tierSize(T), lit = save?.checkpoints || {}, atlas = save?.atlas || {};
  const at = (rx, ry) => { const px = pc(rx), py = pc(ry), k = pageKey(px, py); let p = pages.get(k); if (!p) pages.set(k, (p = blank(px, py))); return p; };
  let sections = 0;
  for (const k of Object.keys(save?.explored || {})) {
    if (!save.explored[k]) continue; const c = k.indexOf(","), rx = Number(k.slice(0, c)), ry = Number(k.slice(c + 1));
    if (c < 0 || !Number.isInteger(rx) || !Number.isInteger(ry)) continue;
    const p = at(rx, ry), rec = atlas[k]; p.n++; sections++;
    if (regionOf) { const h = unitHash(`page-region|${rx},${ry}`), q = (p.samples ||= []);   // the `regionSample` sections of lowest hash: an even sample, whatever order the save lists them in
      if (q.length < PAGE_LANDMARKS.regionSample) q.push({ h, rx, ry, rec }); else { let m = 0; for (let i = 1; i < q.length; i++) if (q[i].h > q[m].h) m = i; if (h < q[m].h) q[m] = { h, rx, ry, rec }; } }
    const rgb = hexRgb(rec?.color); if (rgb >= 0) { p.r += rgb >> 16; p.g += (rgb >> 8) & 255; p.b += rgb & 255; p.tinted++; }
    if (Array.isArray(rec?.sites)) for (const s of rec.sites) if (s?.kind === "checkpoint" && !lit[k]) { p.unlit++; break; }
    if (rx === 0 && ry === 0) p.refuge = true;
  }
  if (regionOf) for (const p of pages.values()) if (p.samples) {
    for (const { h, rx, ry, rec } of p.samples) { let id = null; try { id = regionOf(rx, ry, rec); } catch { id = null; } p.sampled++;
      if (id) { p.regions ||= {}; p.regions[id] = (p.regions[id] || 0) + 1; const r = (p.regionAt ||= {})[id]; if (!r || h < r.h) p.regionAt[id] = { h, rx, ry }; } } // the region's section: the lowest hash
    p.samples = null; }
  for (const c of Object.values(lit)) if (Number.isInteger(c?.rx) && Number.isInteger(c?.ry)) { const p = pages.get(pageKey(pc(c.rx), pc(c.ry))); if (p) p.wayglasses++; }
  { const [hx, hy] = String(home || "").split(",").map(Number); if (Number.isInteger(hx) && Number.isInteger(hy)) { const p = pages.get(pageKey(pc(hx), pc(hy))); if (p) p.home = true; } }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pages.values()) {
    p.explored = Math.min(1, p.n / S2);
    if (p.tinted) { const r = Math.round(p.r / p.tinted), g = Math.round(p.g / p.tinted), b = Math.round(p.b / p.tinted); p.color = `rgb(${r},${g},${b})`; }
    if (p.px < minX) minX = p.px; if (p.px > maxX) maxX = p.px; if (p.py < minY) minY = p.py; if (p.py > maxY) maxY = p.py;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = pageKey(p.px + i, p.py + j); if ((i || j) && !pages.has(k) && !fringeMap.has(k)) fringeMap.set(k, blank(p.px + i, p.py + j, true)); }
  }
  for (const p of pages.values()) if (p.regions) { let best = null, bn = 0; for (const [id, n] of Object.entries(p.regions)) if (n > bn) { bn = n; best = id; } p.region = best; p.regionN = bn; p.regions = null; }
  const homes = []; // a known beast's home: the explored page holding the most of its home ground (ties: the lower folio)
  for (const h of beastHomes || []) { const types = PAGE_LANDMARKS.beastRegions[h]; if (!types) continue; let best = null; for (const p of pages.values()) if (p.region && types.includes(p.region) && (!best || p.regionN > best.regionN || (p.regionN === best.regionN && p.folio < best.folio))) best = p; if (best) { const at = best.regionAt[best.region]; homes.push({ kind: `beast:${h}`, name: h, rx: at.rx, ry: at.ry }); } }
  for (const p of pages.values()) if (p.regionAt) for (const [id, kind] of Object.entries(PAGE_LANDMARKS.regionFeatures)) { const at = p.regionAt[id]; if (at) homes.push({ kind, name: PAGE_LANDMARKS.names[kind] || kind, rx: at.rx, ry: at.ry }); } // a bayou: swamp ground walked
  const targets = [];
  for (const q of quests || []) if (Number.isInteger(q?.rx) && Number.isInteger(q?.ry)) {
    const px = pc(q.rx), py = pc(q.ry), k = pageKey(px, py); let p = pages.get(k) || fringeMap.get(k) || farMap.get(k);
    if (!p) { p = blank(px, py); p.far = true; farMap.set(k, p); }
    p.quests++; (p.targets ||= []).push({ rx: q.rx, ry: q.ry, kind: q.kind || "quest", label: q.label || "", color: q.color || null }); if (p.targets.length === 1) targets.push(p);
  }
  // The landmarks: an important place by rank; else a feature, its kind by a weighted hash of the page and its section the
  // lowest hash of that kind's sections on the page (so neither depends on the order the save lists them in).
  const F = PAGE_LANDMARKS.features;
  for (const l of T ? [] : [...(landmarks || []), ...homes]) {   // landmarks are the first layer's alone: the larger ones are the same pages from farther off
    if (!Number.isInteger(l?.rx) || !Number.isInteger(l?.ry)) continue; const p = pages.get(pageKey(pc(l.rx), pc(l.ry))); if (!p) continue;
    const r = landmarkRank(l.kind), h = unitHash(`page-mark|${l.kind}|${l.rx},${l.ry}`);
    if (r < 99) { if (!p.important || r < p.important.r || (r === p.important.r && h < p.important.h)) p.important = { r, h, kind: l.kind, name: l.name, rx: l.rx, ry: l.ry }; }
    else if (F[l.kind]) { const f = (p.features ||= {}), q = f[l.kind]; if (!q || h < q.h) f[l.kind] = { h, kind: l.kind, name: l.name, rx: l.rx, ry: l.ry }; }
  }
  const litByPage = new Map(); for (const c of Object.values(lit)) if (Number.isInteger(c?.rx) && Number.isInteger(c?.ry)) { const k = pageKey(pc(c.rx), pc(c.ry)); let a = litByPage.get(k); if (!a) litByPage.set(k, (a = [])); a.push(c); }
  // The sparse features: candidates in hash order, each kept if no landmark lies within the spacing, up to the count.
  const L = PAGE_LANDMARKS, TF = { every: L.featureEvery, spacing: L.featureSpacing }, held = new Set(), picks = new Map(), near = (px, py) => { for (let j = -TF.spacing; j <= TF.spacing; j++) for (let i = -TF.spacing; i <= TF.spacing; i++) if (held.has(pageKey(px + i, py + j))) return true; return false; };
  for (const p of pages.values()) if (p.important) { held.add(p.key); picks.set(p.key, p.important); }
  const want = Math.round(pages.size / TF.every), cands = [];
  for (const p of pages.values()) if (!p.important && p.features) cands.push({ p, h: unitHash(`page-sparse|${p.px},${p.py}`) });
  cands.sort((a, b) => a.h - b.h || a.p.folio - b.p.folio);
  let placed = 0;
  for (const { p } of cands) {
    if (placed >= want) break; if (near(p.px, p.py)) continue;
    const kinds = Object.keys(p.features).sort(); let total = 0, pick = null; for (const k of kinds) total += F[k]; let roll = unitHash(`page-feature|${p.px},${p.py}`) * total; for (const k of kinds) { roll -= F[k]; if (roll < 0) { pick = p.features[k]; break; } } pick ||= p.features[kinds[kinds.length - 1]];
    held.add(p.key); picks.set(p.key, pick); placed++;
  }
  for (const p of pages.values()) {
    const pick = picks.get(p.key) || null;
    p.important = null; p.features = null; p.regionAt = null; if (!pick) continue;
    p.landmark = pick.kind; p.landmarkName = pick.name; p.landmarkSection = { rx: pick.rx, ry: pick.ry };
    let best = null, bd = Infinity; const R = PAGE_LANDMARKS.wayglassReach; // the nearest lit Wayglass within reach, for Travel
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const c of litByPage.get(pageKey(pc(pick.rx) + i, pc(pick.ry) + j)) || []) { const d = Math.max(Math.abs(c.rx - pick.rx), Math.abs(c.ry - pick.ry)); if (d <= R && (d < bd || (d === bd && `${c.rx},${c.ry}` < `${best.rx},${best.ry}`))) { bd = d; best = c; } }
    p.landmarkWayglass = best ? { key: `${best.rx},${best.ry}`, rx: best.rx, ry: best.ry, name: best.name || "Wayglass", far: bd } : null;
  }
  const list = [...pages.values()].sort((a, b) => a.folio - b.folio);
  return { tier: T, key: key || `${sections}:${list.length}:${Object.keys(lit).length}:${home}${T ? `:t${T}` : ""}`, pages, fringeMap, farMap, list, fringe: [...fringeMap.values()], targets, bounds: list.length ? { minX, minY, maxX, maxY } : null, sections };
}
// The overview's tier for a w × h view: the smallest at which the explored world fits with cells of at least
// `ATLAS_TIERS.minCell` px and holds at most `maxPages` pages; else the largest. One pass over the explored sections (each
// counted on every tier's page, the tiers nesting), so its cost is that of the page model's own pass.
export function atlasAutoTier(save, w, h) {
  const T = ATLAS_TIERS, n = T.max + 1, seen = [], box = [];
  for (let t = 0; t < n; t++) { seen.push(new Set()); box.push([Infinity, Infinity, -Infinity, -Infinity]); }
  for (const k of Object.keys(save?.explored || {})) {
    if (!save.explored[k]) continue; const c = k.indexOf(","), rx = Number(k.slice(0, c)), ry = Number(k.slice(c + 1)); if (c < 0 || !Number.isInteger(rx) || !Number.isInteger(ry)) continue;
    for (let t = 0; t < n; t++) { const px = pageCoord(rx, t), py = pageCoord(ry, t), b = box[t]; seen[t].add(pageKey(px, py)); if (px < b[0]) b[0] = px; if (py < b[1]) b[1] = py; if (px > b[2]) b[2] = px; if (py > b[3]) b[3] = py; }
  }
  const out = [];
  for (let t = 0; t < n; t++) { const b = box[t], cell = seen[t].size ? overviewFitCell({ minX: b[0], minY: b[1], maxX: b[2], maxY: b[3] }, w, h) : ATLAS_PAGES.cell.fitMax; out.push({ tier: t, cell, pages: seen[t].size }); }
  const pick = out.find((o) => o.cell >= T.minCell && o.pages <= T.maxPages) || out[n - 1];
  return { tier: pick.tier, cell: pick.cell, pages: pick.pages, tiers: out };
}
export const modelPage = (model, px, py) => model?.pages.get(pageKey(px, py)) || model?.fringeMap.get(pageKey(px, py)) || model?.farMap?.get(pageKey(px, py)) || null;
// The cells handed to the mural (src/atlas-mural.ts drawAtlasMural, when it ships): explored pages first, then the fringe at 0.
// Each { px, py, explored (0..1), kind, landmark, landmarkName, region }: `kind` the page's most telling mark (refuge, home,
// wayglass, quest; "fringe" for an unexplored neighbour), `landmark` its one landmark in the mural's names (PAGE_LANDMARKS: an
// important place or a discovered feature) or undefined, `landmarkSection` { rx, ry } where it stands, `landmarkWayglass` the lit
// Wayglass within reach of it ({ key, rx, ry, name, far }) or null,
// `region` its most common region (a landscape region type, a far realm's type, or "heartland") or undefined. Built from the
// cached page model, so as read-only and as cached as it is.
// `explored` is how read the page looks to the mural, not the share of its sections: a page walked through is read
// (`MURAL_READ.floor`), full from `MURAL_READ.full` of its sections (a journey of long walks rarely covers a fifth of a page, and
// the raw share dimmed every pane and emblem); `fraction` keeps the share.
export const MURAL_READ = Object.freeze({ floor: .7, full: .2 });
export const muralRead = (fraction) => fraction > 0 ? Math.min(1, MURAL_READ.floor + (1 - MURAL_READ.floor) * Math.min(1, fraction / MURAL_READ.full)) : 0;
export function pageCells(model, out = []) {
  out.length = 0; if (!model) return out;
  for (const p of model.list) out.push({ px: p.px, py: p.py, explored: muralRead(p.explored), fraction: p.explored, kind: p.refuge ? "refuge" : p.home ? "home" : p.wayglasses ? "wayglass" : p.quests ? "quest" : undefined, landmark: p.landmark || undefined, landmarkName: p.landmarkName || undefined, landmarkSection: p.landmarkSection || undefined, landmarkWayglass: p.landmarkWayglass || undefined, region: p.region || undefined });
  for (const p of model.fringe) out.push({ px: p.px, py: p.py, explored: 0, fraction: 0, kind: "fringe", landmark: undefined, landmarkName: undefined, landmarkSection: undefined, landmarkWayglass: undefined, region: undefined });
  return out;
}
export const muralCells = pageCells;

// The overview's view: centre (x, y) in page coordinates and `cell` CSS px a page. It opens fitted to the explored pages, no
// smaller than `open` (then centred on `focus`, the page the Atlas was looking at) and no larger than `fitMax`.
export function overviewFitCell(bounds, w, h) { if (!bounds) return ATLAS_PAGES.cell.fitMax; return Math.min(w / (bounds.maxX - bounds.minX + 2), h / (bounds.maxY - bounds.minY + 2)); }
export function overviewOpen(model, w, h, focus = { px: 0, py: 0 }) {
  const C = ATLAS_PAGES.cell, fit = overviewFitCell(model?.bounds, w, h), b = model?.bounds, cell = Math.max(C.open, Math.min(C.fitMax, fit));
  const whole = b && fit >= C.open;
  const bx = b ? (b.minX + b.maxX) / 2 : 0, by = b ? (b.minY + b.maxY) / 2 : 0;
  return { x: whole ? bx : focus.px, y: whole ? by : focus.py, cell, open: cell, least: Math.max(C.min, Math.min(C.open, fit)), bx, by };
}
// Zooming the overview: + grows the cells and, once at `max`, asks for the page under the centre (returns "page"); − shrinks
// them down to the whole journey, which it then centres.
export function overviewZoom(ov, factor) {
  if (factor > 1 && ov.cell >= ATLAS_PAGES.cell.max - 1e-6) return "page";
  ov.cell = Math.max(ov.least, Math.min(ATLAS_PAGES.cell.max, ov.cell * factor));
  if (factor < 1 && ov.cell <= ov.least + 1e-6 && Number.isFinite(ov.bx)) { ov.x = ov.bx; ov.y = ov.by; }
  return "zoom";
}
export const overviewScreen = (ov, w, h, px, py, panX = 0, panY = 0) => [w / 2 + (px - ov.x) * ov.cell + panX, h / 2 + (py - ov.y) * ov.cell + panY];
// The page under a tap at (x, y): the explored or fringe page there; with small cells, the nearest one within `tapPx`.
export function overviewPageAt(model, ov, w, h, x, y) {
  const fx = ov.x + (x - w / 2) / ov.cell, fy = ov.y + (y - h / 2) / ov.cell, px = Math.round(fx), py = Math.round(fy), exact = modelPage(model, px, py);
  if (exact) return exact;
  for (const p of model?.targets || []) if (Math.hypot((p.px - fx) * ov.cell, (p.py - fy) * ov.cell) <= ATLAS_PAGES.cell.tapPx + ov.cell / 2) return p; // a lit waypoint page, however small
  const reach = Math.ceil(ATLAS_PAGES.cell.tapPx / ov.cell); let best = null, bd = Infinity;
  for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) { const p = model?.pages.get(pageKey(px + i, py + j)); if (!p) continue; const d = Math.hypot((p.px - fx) * ov.cell, (p.py - fy) * ov.cell); if (d < bd) { bd = d; best = p; } }
  return bd <= ATLAS_PAGES.cell.tapPx + ov.cell / 2 ? best : null;
}
// A regular octagon with flat sides, inscribed in the square of half-side r: side by side they tile as octagons and squares.
const OCT_K = Math.tan(Math.PI / 8);
export function octagonPath(ctx, cx, cy, r) {
  const k = r * OCT_K; ctx.moveTo(cx - k, cy - r); ctx.lineTo(cx + k, cy - r); ctx.lineTo(cx + r, cy - k); ctx.lineTo(cx + r, cy + k);
  ctx.lineTo(cx + k, cy + r); ctx.lineTo(cx - k, cy + r); ctx.lineTo(cx - r, cy + k); ctx.lineTo(cx - r, cy - k); ctx.closePath();
}
// One page's cell, centred at (cx, cy), `cell` px across. `muralOn`: the mural is drawn beneath, so the fill lets it through.
// `muralOn` (the mural drew the pane, outline and landmark): only the Atlas's own marks go on top (the explored arc, the folio
// number and name, Wayglasses, quests).
// `marks` false (the Labels toggle off): the plain pane alone, with no arc, label or counts.
export function drawPageCell(ctx, p, cx, cy, cell, muralOn = false, marks = true) {
  const C = ATLAS_PAGES.colors, Z = ATLAS_PAGES.cell, r = cell / 2 - Math.max(.5, cell * .02);
  if (muralOn && p.fringe) return;
  ctx.beginPath(); octagonPath(ctx, cx, cy, r);
  if (muralOn) { ctx.beginPath(); drawCellMarks(ctx, p, cx, cy, cell, r); return; }
  else {
  if (p.fringe) { ctx.strokeStyle = C.fringe; ctx.lineWidth = 1; ctx.stroke(); if (p.quests && cell >= Z.icons) { ctx.fillStyle = C.quest; ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, cell * .08), 0, 7); ctx.fill(); } return; }
  ctx.fillStyle = C.empty; ctx.fill();
  ctx.globalAlpha = .35 + .65 * Math.sqrt(p.explored); ctx.fillStyle = p.color || C.edge; ctx.fill(); ctx.globalAlpha = 1;
  ctx.strokeStyle = p.home || p.refuge ? C.home : C.edge; ctx.lineWidth = p.home || p.refuge ? Math.max(1.5, cell * .05) : 1; ctx.stroke();
  if (cell < Z.icons || !marks) { if (p.wayglasses && marks) { ctx.fillStyle = C.wayglass; ctx.fillRect(cx - 1, cy - 1, 2, 2); } return; } }
  // How much of the page is explored: a gold arc round the inside, clockwise from the top.
  ctx.strokeStyle = C.arc; ctx.lineWidth = Math.max(1.5, cell * .045); ctx.beginPath(); ctx.arc(cx, cy, r * .8, -Math.PI / 2, -Math.PI / 2 + Math.max(.08, p.explored) * Math.PI * 2); ctx.stroke();
  const s = cell / 64, line = (text, y, px, bold = true) => { ctx.font = `${bold ? "bold " : ""}${Math.round(px)}px system-ui, sans-serif`; ctx.lineWidth = 3; ctx.strokeStyle = C.shade; ctx.strokeText(text, cx, y); ctx.fillStyle = C.text; ctx.fillText(text, cx, y); };
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  if (cell >= PAGE_MARKS.label) line(pageLabel(p.px, p.py, p.tier), cy - 4 * s, Math.max(9, 10 * s), false); // the compass label, small (the folio and name are in the summary and the finder)
  // The marks along the bottom: Wayglasses (with their count), home or the Refuge, quests.
  const y = cy + r * .62, dot = Math.max(2.5, cell * .065); let x = cx - r * .5;
  if (p.wayglasses) { ctx.fillStyle = C.wayglass; ctx.beginPath(); ctx.arc(x, y, dot, 0, 7); ctx.fill(); ctx.strokeStyle = C.shade; ctx.lineWidth = 1; ctx.stroke(); if (cell >= Z.labels && p.wayglasses > 1) { ctx.font = `bold ${Math.max(9, Math.round(8 * s))}px system-ui, sans-serif`; ctx.textAlign = "left"; ctx.lineWidth = 3; ctx.strokeStyle = C.shade; ctx.strokeText(String(p.wayglasses), x + dot + 1, y); ctx.fillStyle = C.wayglass; ctx.fillText(String(p.wayglasses), x + dot + 1, y); ctx.textAlign = "center"; } }
  x = cx + r * .12; if ((p.home || p.refuge) && !muralOn) { drawAtlasGlyph(ctx, "town", x, y, dot * 1.5); x += dot * 3; } // with the mural, its emblem marks them
  if (p.quests) { ctx.fillStyle = C.quest; ctx.beginPath(); ctx.moveTo(x, y - dot * 1.4); ctx.lineTo(x + dot, y); ctx.lineTo(x, y + dot * 1.4); ctx.lineTo(x - dot, y); ctx.closePath(); ctx.fill(); }
  ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
}
// Over the mural the Atlas adds only the page's compass label (pageLabel), small along the bottom, from `label` px a page (the
// selected page, and yours, from `chosen` px). No explored arc and no Wayglass dot (Tim, 2026-12-31: the overview shows only
// significant places, each by its own emblem). The mural reads first, the labels second.
export const PAGE_MARKS = Object.freeze({ arc: .93, alpha: .72, label: 64, chosen: 30, tight: 7, font: Object.freeze([8, 10]), corner: Object.freeze({ x: .5, y: .7 }), below: .97 });
function drawCellMarks(ctx, p, cx, cy, cell, r) {
  const Z = ATLAS_PAGES.cell, M = PAGE_MARKS;
  if (cell < Z.icons || cell < M.label) return;   // no explored arc, no Wayglass dot: the overview marks only places, each by its emblem
  ctx.globalAlpha = M.alpha; drawPageLabel(ctx, p.px, p.py, cx, cy, cell, r, undefined, p.tier);
  ctx.globalAlpha = 1; ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
}
// The compass label, small, centred low in the cell below the emblem's ring (never over it).
export function drawPageLabel(ctx, px, py, cx, cy, cell, r = cell / 2, color = ATLAS_PAGES.colors.text, tier = 0) {
  const M = PAGE_MARKS, font = Math.round(Math.max(M.font[0], Math.min(M.font[1], cell * .13)));
  ctx.font = `${font}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = color; ctx.fillText(pageLabel(px, py, tier), cx, cy + r * M.below - font * .6);
}
// The mosaic into `ctx`, page (px, py) centred at (ox + px × cell, oy + py × cell): the mural beneath (when given, over the
// region 0, 0, width, height), the fringe, the gems where explored pages meet (the small squares of the tiling), then the
// explored pages. `clip` (page coordinates, optional) skips the pages outside it. Its cost is a fixed number of path calls per
// page drawn: the Atlas runs it when the cached image is rebuilt (pageOverviewImage) or, with large cells, for the few pages in
// view (overviewClip); never each frame.
export function renderPageOverview(ctx, model, { cell, ox, oy, width = 0, height = 0, mural = null, seed = "", clip = null, cells = null, tattoo = false, organic = false, organicStyle = "", sliced = false, quality = "balanced", here = null, marks = true } = {}) {
  const C = ATLAS_PAGES.colors, X = (px) => ox + px * cell, Y = (py) => oy + py * cell, out = (p) => clip && (p.px < clip.minX || p.px > clip.maxX || p.py < clip.minY || p.py > clip.maxY);
  let muralOn = false;
  if (typeof mural === "function") { try { ctx.save(); mural(ctx, 0, 0, width, height, cells || pageCells(model), muralOpts(cell, ox, oy, width, height, { layer: "static", tattoo, organic, organicStyle, sliced, quality, here, seed })); muralOn = true; } catch (error) { console.warn?.("Atlas mural failed", error); } finally { ctx.restore(); } }
  if (muralOn) { if (!tattoo && marks) for (const p of model.list) if (!out(p)) drawPageCell(ctx, p, X(p.px), Y(p.py), cell, true); return true; } // the tattoo is the mural alone
  for (const p of model.fringe) if (!out(p)) drawPageCell(ctx, p, X(p.px), Y(p.py), cell, false);
  const gem = cell * (1 - OCT_K) / 2 * .72; ctx.fillStyle = C.gem;
  if (cell >= 8) for (const p of model.list) if (!out(p)) for (const [dx, dy] of GEM_CORNERS) { // the four corners; each quad of pages is drawn once
    const ax = p.px + dx, ay = p.py + dy; let n = 0, first = null;
    for (const [i, j] of GEM_QUAD) { const q = model.pages.get(pageKey(ax + i, ay + j)); if (q) { n++; first ??= q; } }
    if (first !== p || n < 2) continue; // the quad's first explored page (in GEM_QUAD order) draws its gem
    const gx = X(ax) + cell / 2, gy = Y(ay) + cell / 2; ctx.globalAlpha = .35 + .16 * n; ctx.beginPath(); ctx.moveTo(gx, gy - gem); ctx.lineTo(gx + gem, gy); ctx.lineTo(gx, gy + gem); ctx.lineTo(gx - gem, gy); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const p of model.list) if (!out(p)) drawPageCell(ctx, p, X(p.px), Y(p.py), cell, false, marks);
  return false;
}
// The mural's options (atlas-mural.ts drawAtlasMural) for a rect 0, 0, w, h in which page (px, py) is centred at
// (ox + px × cell, oy + py × cell): `cx`, `cy` are the page coordinates at the rect's centre. `still`: the Atlas draws on events,
// not every frame, so the motion layer is its still pose.
export function muralOpts(cell, ox, oy, w, h, { layer = "all", tattoo = false, organic = false, organicStyle = "", sliced = false, quality = "balanced", here = null, seed = "", background = true } = {}) {
  return { cell, cx: (w / 2 - ox) / cell, cy: (h / 2 - oy) / cell, layer, tattoo: !!tattoo && !organic, ink: false, quality, still: true, here, seed, background, ...(organic ? { organic: true, organicStyle, sliced: !!sliced } : {}) };
}
// The pages a w × h view of the overview shows (with one page of margin), for drawing large cells directly.
export function overviewClip(ov, w, h, panX = 0, panY = 0) {
  const hx = (w / 2 + Math.abs(panX)) / ov.cell + 1, hy = (h / 2 + Math.abs(panY)) / ov.cell + 1;
  return { minX: Math.floor(ov.x - hx), maxX: Math.ceil(ov.x + hx), minY: Math.floor(ov.y - hy), maxY: Math.ceil(ov.y + hy) };
}
const GEM_CORNERS = Object.freeze([[-1, -1], [0, -1], [-1, 0], [0, 0]]), GEM_QUAD = Object.freeze([[0, 0], [1, 0], [0, 1], [1, 1]]);
// The overview's cached image: rebuilt only when the explored pages (model.key), the cell size, the pixel ratio or the mural
// change. `make(w, h)` returns a canvas. The image covers the explored pages and their fringe at the device's pixel ratio; when
// that would pass `ATLAS_PAGES.cache` (large cells over a large journey) it returns null and the Atlas draws the pages in view
// directly instead (overviewClip: only a few are, at that size). Returns the cache (the same object while nothing changed).
export function pageOverviewImage(cache, model, cell, dpr, make, { mural = null, seed = "", cells = null, tattoo = false, organic = false, organicStyle = "", sliced = false, quality = "balanced", marks = true } = {}) {
  if (!model?.bounds) return null;
  const key = `${model.key}|${cell}|${dpr}|${mural ? 1 : 0}|${seed}|${tattoo ? 1 : 0}${organic ? "o" + organicStyle : ""}|${quality}|${marks ? 1 : 0}`; if (cache?.key === key) return cache;
  const b = model.bounds, minX = b.minX - 1.5, minY = b.minY - 1.5, W = (b.maxX - b.minX + 3) * cell, H = (b.maxY - b.minY + 3) * cell;
  const L = ATLAS_PAGES.cache, scale = dpr; if (W * scale > L.side || H * scale > L.side || W * H * scale * scale > L.area) return null;
  const canvas = make(Math.max(1, Math.ceil(W * scale)), Math.max(1, Math.ceil(H * scale))), ctx = canvas.getContext("2d");
  ctx.setTransform?.(scale, 0, 0, scale, 0, 0);
  renderPageOverview(ctx, model, { cell, ox: -minX * cell, oy: -minY * cell, width: W, height: H, mural, seed, cells, tattoo, organic, organicStyle, sliced, quality, marks });
  return { key, canvas, cell, scale, minX, minY, width: W, height: H, builds: (cache?.builds || 0) + 1 };
}

// The Wayglass finder: every Wayglass known (lit ones, then those seen and not yet lit), grouped by page, nearest page first,
// each with its distance in sections (the larger of the two axes, as the Atlas's edge arrows count). `filter` matches a
// Wayglass's name, its page's name or folio number, or its coordinates.
export function wayglassFinder(save, here = { rx: 0, ry: 0 }, filter = "") {
  const groups = new Map(), q = String(filter || "").trim().toLowerCase(), lit = save?.checkpoints || {};
  const add = (key, rx, ry, name, isLit) => {
    const px = pageCoord(rx), py = pageCoord(ry), k = pageKey(px, py), title = pageTitle(px, py), far = Math.max(Math.abs(rx - here.rx), Math.abs(ry - here.ry));
    if (q && !`${name} ${title} ${rx}, ${ry} ${rx},${ry}`.toLowerCase().includes(q)) return;
    let g = groups.get(k); if (!g) groups.set(k, (g = { px, py, key: k, folio: folioNumber(px, py), title, compass: pageCompass(px, py), near: Infinity, items: [] }));
    g.items.push({ key, rx, ry, name, lit: isLit, far }); if (far < g.near) g.near = far;
  };
  for (const [key, c] of Object.entries(lit)) if (Number.isInteger(c?.rx) && Number.isInteger(c?.ry)) add(key, c.rx, c.ry, c.name || "Wayglass", true);
  for (const [key, rec] of Object.entries(save?.atlas || {})) {
    if (lit[key] || !save.explored?.[key] || !Array.isArray(rec?.sites)) continue; const s = rec.sites.find((x) => x?.kind === "checkpoint"); if (!s) continue;
    const [rx, ry] = key.split(",").map(Number); if (Number.isInteger(rx) && Number.isInteger(ry)) add(key, rx, ry, s.name && s.name !== s.kind ? s.name : "Wayglass", false);
  }
  const out = [...groups.values()].sort((a, b) => a.near - b.near || a.folio - b.folio);
  for (const g of out) g.items.sort((a, b) => (b.lit - a.lit) || a.far - b.far || a.name.localeCompare(b.name));
  return out;
}
// One line about a page for the Atlas's detail text.
export function pageSummaryText(p, px = p?.px, py = p?.py) {
  const t = tierOf(p?.tier), b = pageBounds(px, py, t), n = p?.n || 0, S2 = tierSize(t) * tierSize(t), wg = p?.wayglasses || 0;
  return `${pageTitle(px, py, t)} · ${pageCompass(px, py, t)} · ${n ? `${n} of ${S2} sections explored` : "not explored"}${wg ? ` · ${wg} Wayglass${wg === 1 ? "" : "es"}` : ""}${p?.unlit ? ` · ${p.unlit} not lit` : ""}${p?.refuge ? " · Ember Refuge" : ""}${p?.home && !p?.refuge ? " · home" : ""}${p?.quests ? ` · ${p.quests} quest mark${p.quests === 1 ? "" : "s"}` : ""} · sections ${b.minX} to ${b.maxX}, ${b.minY} to ${b.maxY}`;
}
// Whether the explored world fits the widest world view in a w × h map; when it does not, World opens the pages instead.
export function fitsWorldView(bounds, w, h) { if (!bounds) return true; return Math.min(w / (bounds.maxX - bounds.minX + 3), h / (bounds.maxY - bounds.minY + 3)) / ATLAS_ZOOM.base >= ATLAS_ZOOM.min; }
// The waypoints on the overview (Tim, 2026-12-30: a waypoint twelve pages away lights its page, and a tap there opens the page on
// it): each page holding one is lit gold over the mosaic (a fill only: no ring, no pin); off the view, an arrow at the edge points
// to it with how many pages away it is. Drawn over the cached image each draw (a handful of pages, no allocation per page).
export const PAGE_TARGET = Object.freeze({ glow: "rgba(255,211,77,.3)", line: "#ffd34d", quiet: .6, edge: 18 });
// `quiet` (the Labels toggle off): a softer light and no distance.
export function drawOverviewTargets(ctx, model, ov, w, h, panX = 0, panY = 0, from = null, quiet = false) {
  const T = PAGE_TARGET; if (!model?.targets?.length) return 0; let n = 0;
  for (const p of model.targets) {
    const [x, y] = overviewScreen(ov, w, h, p.px, p.py, panX, panY), r = Math.max(5, ov.cell / 2 + 1.5), color = p.targets[0].color || T.line;
    ctx.save();
    if (x >= T.edge && y >= T.edge && x <= w - T.edge && y <= h - T.edge) {
      ctx.beginPath(); octagonPath(ctx, x, y, r); ctx.fillStyle = T.glow; ctx.globalAlpha = quiet ? T.quiet : 1; ctx.fill(); ctx.globalAlpha = 1;   // the page lit: a fill, no ring and no pin
    } else {
      const cx = w / 2, cy = h / 2, dx = x - cx, dy = y - cy, k = Math.min((w / 2 - T.edge) / Math.abs(dx || 1e-6), (h / 2 - T.edge) / Math.abs(dy || 1e-6)), ex = cx + dx * k, ey = cy + dy * k, a = Math.atan2(dy, dx);
      ctx.translate(ex, ey); ctx.rotate(a); drawAtlasEdgeArrow(ctx, color); ctx.rotate(-a);
      const far = from && !quiet ? Math.max(Math.abs(p.px - from.px), Math.abs(p.py - from.py)) : null;
      // its distance on a dark pill just behind the arrow (toward the middle of the view), so it reads over whatever cell is there
      if (far !== null) { const txt = `${far}p`; ctx.font = "bold 10px monospace"; const tw = ctx.measureText(txt)?.width || txt.length * 6, bx = -ATLAS_PIN.size * 1.25 - tw / 2 - 5, ty = 0;
        const gx = Math.cos(a) * bx, gy = Math.sin(a) * bx; ctx.fillStyle = "rgba(9,16,24,.88)"; ctx.fillRect(gx - tw / 2 - 3, gy + ty - 7, tw + 6, 14); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = color; ctx.fillText(txt, gx, gy + ty); ctx.textBaseline = "alphabetic"; }
    }
    ctx.restore(); n++;
  }
  return n;
}
// Where a tapped page opens: on its first waypoint's section when it holds one, else on its landmark's section (with the lit
// Wayglass within reach of it, for Travel), else at the page's centre.
export function pageOpenAt(p, px = p?.px, py = p?.py) {
  const t = p?.targets?.[0]; if (t) return { x: t.rx, y: t.ry, target: t, landmark: null, wayglass: null };
  const l = p?.landmarkSection; if (l) return { x: l.rx, y: l.ry, target: null, landmark: p.landmark, wayglass: p.landmarkWayglass || null };
  return { ...pageCentre(px, py, p?.tier), target: null, landmark: null, wayglass: null };
}
