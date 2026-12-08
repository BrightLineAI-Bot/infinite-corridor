// The Atlas leaves game.ts (part 1; Tim, 2026-12-05: on the region turn, a behaviour-identical split). The Atlas's travel and
// waypoints: Wayglass travel and Return home (travelToCheckpoint, returnHome, returnToCheckpoint, safeCheckpoint, routeOut after
// a displacement), Waystone warp (WAYSTONE_WARP: the Wayglass list's rested Waystones, restedWaystones, travelToWaystone, the
// last Wayglass noted for a Waystone's Travel out, travelOutOfPentagon), the Crossing Sigil (CROSSING_SIGIL, sigilBlocked,
// sigilWayOut, useCrossingSigil), Stuck? (unstick), and the dungeon Atlas's door waypoints (the area-scoped door ids and
// records, setDungeonDoorWaypoint, toggleDungeonDoorWaypoint, and the doorways walked through, noteInternalDoorCrossings).
// Each Game function takes the Game first and calls every Game method through `game.` (tests and the Proving Ground replace
// some on the instance); game.ts keeps a one-line delegating method of the same name for each, and re-exports the tables and
// pure helpers under their old names. This module never imports game.ts and keeps no game state: the runtime stays on the Game
// (`unstickReadyAt`, `_doorCrossing`, `rite`, ...) and the save; its only memos are the bounded caches it always had (door
// candidates per map, Waystone labels).
import { REFUGE_CHECKPOINT, ensureDungeonDoorNavigation, validCheckpoint } from "./types.js?v=r1202-8c784dbfaa8c";
import { PENTAGON, parsePentagonFinaleId, parsePentagonId, pentagonFrontDoor, pentagonPlan } from "./pentagon.js?v=r1202-8c784dbfaa8c";
import { parsePentagonArenaId } from "./pentagon-arena.js?v=r1202-8c784dbfaa8c";
import { ADVENTURE_PENTAGON, ADVENTURE_THEMES } from "./adventures.js?v=r1202-8c784dbfaa8c";
import { ASCENDANCY } from "./ascendancy.js?v=r1202-8c784dbfaa8c";
import { aboard, disembark, ensureBoatState } from "./boats.js?v=r1202-8c784dbfaa8c";
import { canReturnTo, nearestReturnable, reachableFrom } from "./landscape.js?v=r1202-8c784dbfaa8c";
import { dungeonHistory } from "./interactions.js?v=r1202-8c784dbfaa8c";
import { buildingArrival } from "./great-buildings.js?v=r1202-8c784dbfaa8c";
import { mapHeight, mapWidth } from "./tool-kit.js?v=r1202-8c784dbfaa8c";
import { homeKey } from "./hometowns.js?v=r1202-8c784dbfaa8c";
import { DIVE } from "./diving.js?v=r1202-8c784dbfaa8c";
import { labFogState } from "./labyrinths.js?v=r1202-8c784dbfaa8c";

// Stable, area-scoped ids shared by traversal receipts and the dungeon Atlas. Ordinary Cube doorways are tile geometry,
// so expose small synthetic door records without changing the pinned generator or its maps.
export const dungeonDoorId=(areaId,door)=>`${String(areaId)}::${String(door?.id||`doorway-${door?.x}-${door?.y}`)}`;
const dungeonDoorCache=new WeakMap();
function dungeonDoorCandidate(areaId,o){const d={...o,id:dungeonDoorId(areaId,o),objectId:o.id,synthetic:false};for(const key of['state','opened','unlocked','unsealed','sealed','barred','blocked'])Object.defineProperty(d,key,{enumerable:true,configurable:true,get:()=>o[key]});return d;}
export function currentDungeonDoors(map,areaId){
 if(!map||typeof map!=='object')return[];const cached=dungeonDoorCache.get(map);if(cached&&cached.areaId===areaId&&cached.objects===map.objects&&cached.tiles===map.tiles)return cached.list;
 const objects=(map?.objects||[]).filter(o=>['buildingStair','pentShortcut','labGate','exit'].includes(o.kind)||o.kind==='dungeon'&&o.buildingDoor).map(o=>dungeonDoorCandidate(areaId,o));
 if(map.building?.roomMaze){
  const occupied=new Set(objects.map(d=>`${d.x},${d.y}`));
  for(const t of map.tiles||[])if(t?.doorway&&!occupied.has(`${t.x},${t.y}`))objects.push({id:dungeonDoorId(areaId,t),objectId:null,kind:'doorway',name:'Doorway',x:t.x,y:t.y,synthetic:true});
 }
 dungeonDoorCache.set(map,{areaId,objects:map.objects,tiles:map.tiles,list:objects});return objects;
}
export const currentDungeonDoorIds=(map,areaId)=>currentDungeonDoors(map,areaId).map(d=>d.id);
export function dungeonDoorAreaState(save,areaId){const raw=save?.dungeonDoorNavigation,nav=raw?.schema===1&&raw.areas&&typeof raw.areas==='object'&&!Array.isArray(raw.areas)?raw:ensureDungeonDoorNavigation(save),key=String(areaId);return nav.areas[key]||=( {arrivalDoorId:null,seenDoorIds:[],visitedDoorIds:[],waypointDoorIds:[]} );}
export function setDungeonDoorWaypoint(save,areaId,doorId,on=true){const state=dungeonDoorAreaState(save,areaId),id=String(doorId||''),prefix=`${areaId}::`;if(!id.startsWith(prefix))return false;const has=state.waypointDoorIds.includes(id);if(!on){state.waypointDoorIds=state.waypointDoorIds.filter(q=>q!==id);return has;}if(has)return true;if(state.waypointDoorIds.length>=3)return false;state.waypointDoorIds=[...state.waypointDoorIds,id];return true;}
export function recordDungeonDoorTraversal(save,{fromAreaId,fromDoorId,toAreaId=fromAreaId,toDoorId=null}){const from=dungeonDoorAreaState(save,fromAreaId),source=String(fromDoorId||'');if(!source.startsWith(`${fromAreaId}::`))return false;if(!from.visitedDoorIds.includes(source))from.visitedDoorIds.push(source);from.visitedDoorIds=from.visitedDoorIds.slice(-512);if(toDoorId){const target=String(toDoorId),to=dungeonDoorAreaState(save,toAreaId);if(!target.startsWith(`${toAreaId}::`))return true;if(!to.visitedDoorIds.includes(target))to.visitedDoorIds.push(target);to.visitedDoorIds=to.visitedDoorIds.slice(-512);to.arrivalDoorId=target;}return true;}

// Waystone warp (Tim, 2026-11-28: "you get lost... until you find the shortcut central hub, and then... it'll be easy for you to
// get to that central area. So you don't have to traverse the whole Pentagon again"). Two ways, both through the Wayglass line:
// - into a Pentagon: every Waystone of a version-11 Pentagon the Wayfarer has rested at (the base history's `advWaystones`, and
//   its `advRest`, so rests from before this release count) joins the Atlas's Wayglass list (restedWaystones), named for its
//   Pentagon's theme, its hall or ward, and its ring (|cx| + |cy|). Taken wherever Wayglass travel is (Game.travelToWaystone):
//   a plain arrival at the stone, not a rest; resting is left to the Wayfarer.
// - out of one: "Travel out" at any Waystone returns to the last Wayglass used (`save.waystoneWarp.lastWayglass`, types.ts),
//   where Wayglass travel would set you down, or with none to the Pentagon's outer gate (pentagonFrontDoor). Never in a fight.
// Older Pentagons (before version 11) have no Waystones, so nothing changes for them; no generation changes.
export const WAYSTONE_WARP = Object.freeze({
  prefix: "waystone:", // the Atlas list's value for a Waystone: the prefix and its chamber's id
  out: "travelOut", gateName: "the outer gate",
  clear: 3, // an arrival stands at least this many tiles from any living creature (a small, bounded search of the hall's floor)
  search: 10, // how far from the stone that search looks, in tiles
  fightReach: 14, // a hunting creature this near (or a guardian anywhere awake) keeps Travel out shut, as the autosave reads a fight
  group: "Pentagon Waystones",
  label: (theme, place, ring) => `Waystone · ${theme} Pentagon, ${place} (ring ${ring})`,
  outLabel: (name) => `Travel out · ${name}`,
  messages: Object.freeze({
    unknown: "That Waystone does not know you yet. Rest against it first.",
    sealed: "Waystone travel answers only where Wayglass travel does. Reach an exit, or use a Crossing Sigil.",
    displaced: "Wayglass travel cannot find you after the displacement. Reach a physical Wayglass, or die, to restore the line.",
    arrived: (name) => `The Wayglass line folds, and you stand beside ${name}. Its warmth is at your back.`,
    fight: "Not with something hunting you. The stone will wait until the fight is done.",
    out: (name) => `You lay a hand on the stone, and the Wayglass line carries you out to ${name}. Nothing carried was lost.`,
    gate: "You lay a hand on the stone, and it sets you down outside, at the Pentagon's outer gate. Nothing carried was lost.",
    notPentagon: "The stone is cold.",
  }),
});
// The Waystone a Travel out returns to: the last Wayglass used, unless the Wayglass line cannot find you (a displacement), or null.
export function waystoneOutTarget(save) { const c = save?.waystoneWarp?.lastWayglass; return !save?.session?.displacementJourney && validCheckpoint(c) ? c : null; }
// One rested Waystone's Atlas entry, or null (not a version-11 Pentagon's Waystone chamber). Bounded memo of labels by chamber id.
const WAYSTONE_LABELS = new Map();
function waystoneEntry(id, w) {
  const q = parsePentagonId(id); if (!q || q.V < ADVENTURE_PENTAGON.version || !Number.isFinite(w?.x) || !Number.isFinite(w?.y)) return null;
  let label = WAYSTONE_LABELS.get(id);
  if (label === undefined) { const P = pentagonPlan(q.seed, q.cx, q.cy, q.V), node = P.adventure ? P.nodes[q.n] : null;
    label = node && (node.kind === "waystone" || node.waystone) ? WAYSTONE_WARP.label(ADVENTURE_THEMES[P.adventure.primary]?.name || PENTAGON.name, node.kind === "waystone" ? node.name : String(node.name || "").split(" · ")[0], Math.abs(q.cx) + Math.abs(q.cy)) : null;
    if (WAYSTONE_LABELS.size > 64) WAYSTONE_LABELS.clear(); WAYSTONE_LABELS.set(id, label); }
  return label ? { key: `${WAYSTONE_WARP.prefix}${id}`, id, base: q.base, cx: q.cx, cy: q.cy, ring: Math.abs(q.cx) + Math.abs(q.cy), x: w.x, y: w.y, name: w.name || ADVENTURE_PENTAGON.waystone.name, label } : null;
}
// Every Waystone rested at in this journey, ordered by ring, then section, then name: the Atlas's Waystone entries.
export function restedWaystones(save) {
  const D = save?.consequences?.dungeons, out = [], seen = new Set(); if (!D || typeof D !== "object") return out;
  for (const k in D) { if (!k.startsWith("pentagon:") || !k.endsWith(":f1")) continue; const H = D[k], p = parsePentagonId(k); if (!H || typeof H !== "object" || !p || p.V < ADVENTURE_PENTAGON.version) continue;
    for (const w of [...(Array.isArray(H.advWaystones) ? H.advWaystones : []), ...(H.advRest ? [H.advRest] : [])]) {
      if (!w || typeof w.id !== "string" || seen.has(w.id) || parsePentagonId(w.id)?.base !== p.base) continue; const e = waystoneEntry(w.id, w); if (e) { seen.add(w.id); out.push(e); } } }
  return out.sort((a, b) => a.ring - b.ring || a.cx - b.cx || a.cy - b.cy || a.label.localeCompare(b.label));
}

// Fixes from a 20-hour playthrough (I14): said when Return home or Wayglass travel finds a displaced Wayfarer with no way on
// (Game.routeOut); `near`, the tiles beside a physical Wayglass that count as reaching it.
export const DISPLACEMENT_STRAND = Object.freeze({ message: "Nothing here leads on. The Wayglass line finds you after all.", near: Object.freeze([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) });

// Using one (Tim, 2026-11-05: "a crossing sigil should still get you out of a labyrinth or the Pentagon. If you can't teleport
// from where you are, a crossing sigil should still work, across all dungeons and realities... even if you're in a boss fight,
// even if you're in the Rite. If you use it, you leave... a crossing sigil is a sure-fire 'I'm out of here'"). Game.useCrossingSigil:
// anywhere the Wayfarer lives (not while felled or falling to a death). Tim, 2026-11-28: "Crossing sigils should just take you
// out of the dungeon and should just take you to the front door of the dungeon, or the Pentagon... that's just how they work."
// Inside any interior (a dungeon, a labyrinth, the Deep, a building, a Pentagon chamber, its Stillworks or walkway) it takes you
// out to the front door and no farther (Game.sigilWayOut): where the ordinary way out leads (Game.leaveDungeon: the entrance; a
// Mislaid Threshold aborts back to its source; a dive surfaces at its buoy), and for a Pentagon its outer gate
// (pentagonFrontDoor), never the door of the chamber you are in. No Wayglass is chosen from inside. In the open world it takes
// you to the chosen Wayglass, or the active one. It never targets a Waystone. A Rite burning here is broken (that attempt is
// spent; the strange tree keeps its others); a dungeon boss fight left unfinished starts again (the Stillworks as after a death).
// `guard`: ms of the arrival's invulnerability, as after a Return Ember.
export const CROSSING_SIGIL = {
  guard: 2000,
  messages: {
    none: "No Crossing Sigil remains.",
    tooLate: "Too late: the Crossing Sigil needs a living hand.",
    out: (where, left) => `The Crossing Sigil burns away and tears you out to ${where}. ${left} left.`,
    boss: "The fight you left behind will begin again.",
    door: (place) => `the front door of ${place}`,
    dive: "the surface, beside the dive buoy",
    threshold: "where the Mislaid Threshold took you from",
    burn: (where, left) => `Burn a Crossing Sigil ×${left}: out to ${where}`,
    inside: (where) => `From in here a Crossing Sigil takes you out to ${where}, and no farther.`,
    waystone: "A Crossing Sigil never reaches a Waystone. Choose a Wayglass.",
  },
};
// A place's name inside a sentence: "The Pentagon" reads "the Pentagon".
const theName = (name) => String(name || "").replace(/^The /, "the ");

// Release 734 (S6/F2): where a death or Wayglass travel lands. A checkpoint with a null or NaN coordinate (a damaged save)
// threw on every death or stranded the Wayfarer at x=null; the active one is repaired to the Ember Refuge instead.
export function safeCheckpoint(game, c = game.save.activeCheckpoint) {
  if (validCheckpoint(c)) return c;
  const home = game.save.checkpoints?.["0,0"], fallback = validCheckpoint(home) ? home : { ...REFUGE_CHECKPOINT };
  if (c === game.save.activeCheckpoint) game.save.activeCheckpoint = fallback;
  return fallback;
}

export function travelToCheckpoint(game, key = null) {
  let strandedHome = false;
  const chosen = key ? game.save.checkpoints?.[key] : game.save.activeCheckpoint;
  if (!chosen || (key && !validCheckpoint(chosen))) return false;
  const c = game.safeCheckpoint(chosen); // release 734
  if (game.rite) { game.message = ASCENDANCY.messages.sealed; return false; } // the Rite of Ascendancy seals Wayglass travel (and returnHome); a Crossing Sigil breaks the rite before it travels
  if(game.save.session.displacementJourney){if(game.area!=="overworld"||game.routeOut()){game.message="Wayglass travel cannot find you after the displacement. Reach a physical Wayglass—or die—to restore the line, or use a Crossing Sigil.";return false}game.save.session.displacementJourney=null;strandedHome=true} // fixes from a 20-hour playthrough (I14): ground with no way on (routeOut) lets the line find you, sigil or none
  if (game.area === "dungeon") {
    game.message =
      "Wayglass travel is sealed inside a dungeon. Reach an exit, die and restart at the entrance, or use a Crossing Sigil.";
    return false;
  }
  game.snapshotArea();
  game.rx = c.rx;
  game.ry = c.ry;
  game.loadArea("overworld", false);
  game.player.x = c.x;
  game.player.y = c.y;
  game.projectiles = [];
  game.effects = [];
  game.traversal = null;
  game.clearCarriedStates(); // release 736 (review F8): you arrive on your feet, not gliding, swimming or held
  game.noteWayglass(c); // Waystone warp: the last Wayglass used
  game.message = `${strandedHome ? DISPLACEMENT_STRAND.message + " " : ""}Returned to ${c.name || "the active checkpoint"}. Nothing carried was lost.`;
  game.sync();
  return true;
}

// Fixes from a 20-hour playthrough (I14): after a Watcher's-tomb fold (session.displacementJourney) Wayglass travel and Return
// home wait for a physical Wayglass, a death or a Crossing Sigil. Ground the Wayfarer cannot walk out of, with no sigil and
// nothing to die to, held a player there for good. Whether they can walk on from where they stand, by the real movement rules
// (reachableFrom, thin walls included): to a lane into a section they can enter (not one onto sea they cannot cross), or to a
// physical Wayglass here. Overworld only; aboard a skiff, in the robot, gliding or lifted, or on ground without heights, always.
export function routeOut(game) {
  const M = game.map, p = game.player; if (game.area !== "overworld" || !M?.landscape || !M.exits || M.pentagon || aboard(game.save) || game.mechUp() || game.glide || game.droneLift || game.wading()) return true;
  const go = reachableFrom(M, 32, 32, { x: Math.max(0, Math.min(31, Math.floor(p.x + .5))), y: Math.max(0, Math.min(31, Math.floor(p.y + .72))) }, true), at = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 32 && !!go[y * 32 + x];
  for (const o of M.objects || []) if (o.kind === "checkpoint") for (const [dx, dy] of DISPLACEMENT_STRAND.near) if (at(Math.round(o.x) + dx, Math.round(o.y) + dy)) return true;
  const E = M.exits; for (const [dx, dy, x, y] of [[-1, 0, 0, E.west], [1, 0, 31, E.east], [0, -1, E.north, 0], [0, 1, E.south, 31]]) for (let k = -1; k <= 1; k++) if (at(dy ? x + k : x, dx ? y + k : y) && !game.seaBeyondLane(dx, dy)) return true;
  return false;
}

export function returnToCheckpoint(game) {
  return game.travelToCheckpoint();
}

// Waystone warp (WAYSTONE_WARP): the last Wayglass used, kept for a Waystone's Travel out (save.waystoneWarp, types.ts).
export function noteWayglass(game, c) { if (!validCheckpoint(c)) return; const w = game.save.waystoneWarp && typeof game.save.waystoneWarp === "object" ? game.save.waystoneWarp : (game.save.waystoneWarp = {}); w.lastWayglass = { rx: c.rx, ry: c.ry, x: c.x, y: c.y, name: c.name || "Wayglass" }; }

// Waystone warp, in: from the Atlas's Wayglass list (`key`: WAYSTONE_WARP.prefix and the chamber's id, or the id) to a Waystone
// rested at, wherever Wayglass travel answers (never inside a dungeon, the Deep or a Pentagon, in the Rite of Ascendancy or after
// a displacement). A plain arrival, not a rest: on clear floor beside the stone, no creature within WAYSTONE_WARP.clear, the
// states that belonged to where you were cleared as by Wayglass travel; a skiff sailed is rowed back to its dock by its crew.
export function travelToWaystone(game, key) {
  const W = WAYSTONE_WARP, M = W.messages, id = String(key || "").startsWith(W.prefix) ? String(key).slice(W.prefix.length) : String(key || "");
  const w = restedWaystones(game.save).find((q) => q.id === id); if (!w) { game.message = M.unknown; return false; }
  if (game.rite) { game.message = ASCENDANCY.messages.sealed; return false; }
  if (game.save.session.displacementJourney) { game.message = M.displaced; return false; }
  if (game.area === "dungeon") { game.message = M.sealed; return false; }
  const late = game.sigilBlocked(); if (late) { game.message = late; return false; }
  const P = parsePentagonId(id), plan = pentagonPlan(P.seed, P.cx, P.cy, P.V), p = game.player;
  if (aboard(game.save)) { disembark(game.save, ensureBoatState(game.save).home); p.sailVx = p.sailVy = 0; } // as when a skiff is carried onto ground
  game.snapshotArea();
  game.save.session.dungeonReturn = { ...pentagonFrontDoor(plan) }; // a way out with no door taken: the outer gate (each door still lets you out by itself)
  game.save.session.activeDungeonId = id; game.save.session.activeDungeonLevelId = null; game.save.session.viewportDungeonHuntId = null; game.save.session.activeDisplacement = null;
  game.pinLayout(id); const h = dungeonHistory(game.save, id); h.visits++; h.visitOpen = true;
  game.loadArea("dungeon", false);
  const stone = game.map.objects.find((o) => o.kind === "pentWaystone") || w, at = buildingArrival(game.map, stone.x, stone.y); p.x = at.x; p.y = at.y;
  game.relocateStranded(p, game.map, mapWidth(game.map, "dungeon")); game.settleArrival(); game.clearOfCreatures();
  game.projectiles = []; game.effects = []; game.traversal = null; game.clearCarriedStates(); game.fallen = null; game.jumpUntil = 0;
  p.invulnerableUntil = Math.max(p.invulnerableUntil || 0, (game.lastUpdateNow || 0) + 1500);
  game.message = M.arrived(stone.name || w.name); game.defeatNotice = { title: ADVENTURE_PENTAGON.waystone.notice, detail: w.label, kind: "discovery", sound: "shortcut" };
  game.sync(); return true;
}

// Waystone warp, out: from a Waystone to the last Wayglass used (where Wayglass travel would set you down), or to the Pentagon's
// outer gate with none. Never in a fight, a boss's above all, nor once fallen; a walk out, never a crossing left unresolved.
export function travelOutOfPentagon(game, o) {
  const W = WAYSTONE_WARP, M = W.messages, B = game.map?.building, P = game.area === "dungeon" && B?.pentagon && B.adventure ? parsePentagonId(game.areaId()) : null;
  if (!P || o?.kind !== "pentWaystone") return { ok: false, message: (game.message = M.notPentagon) };
  const late = game.sigilBlocked(); if (late) return { ok: false, message: (game.message = late) };
  if (game.rite) return { ok: false, message: (game.message = ASCENDANCY.messages.sealed) };
  if (game.waystoneFight()) return { ok: false, message: (game.message = M.fight) };
  const to = waystoneOutTarget(game.save), gate = pentagonFrontDoor(pentagonPlan(P.seed, P.cx, P.cy, P.V));
  dungeonHistory(game.save, game.areaId()).visitOpen = false; // a walk, not a crossing left unexplored (as the dais's Transit)
  game.save.session.dungeonReturn = to ? { rx: to.rx, ry: to.ry, x: to.x, y: to.y } : { ...gate };
  if (!game.leaveDungeon("")) return { ok: false, message: game.message };
  game.landSafely(); game.clearCarriedStates(); game.fallen = null; game.jumpUntil = 0; game.traversal = null;
  game.message = to ? M.out(to.name || "the Wayglass") : M.gate;
  game.defeatNotice = { title: "TRAVEL OUT", detail: to ? to.name || "the Wayglass" : W.gateName, kind: "discovery", sound: "shortcut" };
  game.sync(); return { ok: true, message: game.message };
}

// Stuck? (Atlas button): dungeons return you to this level's entrance; the overworld moves you to the nearest
// ground that can walk back to the section's plaza. Free, with a short cooldown; nothing is lost.
export function unstick(game, now = performance.now()) {
  if (now < (game.unstickReadyAt || 0)) { game.message = `Catch your breath: Stuck? is ready in ${Math.ceil((game.unstickReadyAt - now) / 1000)} s.`; return false; }
  const p = game.player, width = mapWidth(game.map, game.area), height = mapHeight(game.map, game.area);
  let to = null;
  if (game.area === "dungeon") { const e = game.map.entry || game.map.objects?.find((o) => o.kind === "exit"); if (e) to = { x: e.x, y: e.y }; game.message = "You retrace your steps to this level's entrance."; }
  else {
    const plaza = { x: 16, y: 16 }, here = { x: Math.floor(p.x + .5), y: Math.floor(p.y + .72) };
    const free = game.map.landscape ? canReturnTo(game.map, width, height, plaza)[here.y * width + here.x] : 1;
    const near = game.map.landscape ? nearestReturnable(game.map, width, height, plaza, here) : null;
    to = free && near && near.d < 1 ? plaza : near || plaza;
    game.message = to === plaza ? "You find your way back to the heart of the section." : "You scramble out onto ground that leads somewhere.";
  }
  if (!to) { game.message = "There is nowhere safer to go."; return false; }
  p.x = to.x; p.y = to.y; game.traversal = null; game.jumpUntil = 0; game.ledgeHint = null;
  game.unstickReadyAt = now + 30000;
  if (game.area === "dungeon") game.updateDungeonDiscovery(true);
  game.sync();
  return true;
}

export function returnHome(game) {
  return game.travelToCheckpoint(game.save.checkpoints?.[homeKey(game.save)] ? homeKey(game.save) : "0,0"); // release 371: the chosen home
}

// Release 449 (Tim: "Crossing sigil is still not something I can use"): it is usable from the Atlas and Supplies.
// CROSSING_SIGIL (Tim, 2026-11-05: "a sure-fire 'I'm out of here'"): it answers anywhere the Wayfarer is alive, inside or out;
// 2026-11-28: from inside, out to the front door only (sigilWayOut); `key` is a Wayglass, used in the open world only.
export function sigilBlocked(game) {
  const p = game.player;
  return !(p.hp > 0) || game.fallen || game._fatalFall || game._fatalFallPending || game.save.session?.holeDeath ? CROSSING_SIGIL.messages.tooLate : null;
}

// Where a sigil takes you from inside an interior, or null in the open world: { where, door, dive }. `where` names it for the
// message and the Atlas button; `door` is the Pentagon's outer gate (pentagonFrontDoor) when inside any part of a Pentagon,
// else null (the ordinary way out, session.dungeonReturn); `dive`: it surfaces at the buoy. Pure: nothing is changed.
export function sigilWayOut(game) {
  if (game.area !== "dungeon") return null;
  const M = CROSSING_SIGIL.messages, id = String(game.areaId() || "");
  if (id.startsWith("dive:") || game.map?.underwater) return { where: M.dive, door: null, dive: true };
  if (game.save.session?.activeDisplacement) return { where: M.threshold, door: null, dive: false };
  const P = parsePentagonId(id) || parsePentagonFinaleId(id) || parsePentagonArenaId(id);
  if (P) { let door = null; try { door = pentagonFrontDoor(pentagonPlan(P.seed, P.cx, P.cy, P.V)); } catch { door = null; } return { where: M.door(theName(PENTAGON.name)), door: validCheckpoint(door) ? door : null, dive: false }; }
  return { where: M.door(theName(game.map?.name || "the dungeon")), door: null, dive: false };
}

export function useCrossingSigil(game, key = null) {
  const c = game.save.consumables, S = CROSSING_SIGIL;
  if (!(c?.crossingSigil > 0)) { game.message = S.messages.none; return false; }
  const blocked = game.sigilBlocked(); if (blocked) { game.message = blocked; return false; }
  const way = game.sigilWayOut(), chosen = !way && key && validCheckpoint(game.save.checkpoints?.[key]) ? key : null, notes = []; // never a Waystone: only save.checkpoints
  c.crossingSigil--;
  if (game.rite) { game.riteFailed(); notes.push(game.message); } // the Rite of Ascendancy: this attempt is lost, the strange tree stays
  game.save.session.displacementJourney = null; // a sigil finds you even where the Wayglass line cannot
  let where = null;
  if (way) {
    if (game.calmBossFights()) notes.push(S.messages.boss);
    if (way.door) game.save.session.dungeonReturn = { ...way.door }; // a Pentagon: its outer gate, not the chamber's door
    else if (!validCheckpoint(game.save.session.dungeonReturn)) game.save.session.dungeonReturn = { ...game.safeCheckpoint() }; // a damaged way back: the active Wayglass
    game.canyonDrill = {};
    game.leaveDungeon("", { sigil: true });
    if (way.dive) game.save.session.breath = DIVE.breath; // surfaced at the buoy, as by the line
    else game.landSafely();
    where = way.where;
  } else {
    const to = game.save.checkpoints?.[chosen] || game.safeCheckpoint();
    if (game.travelToCheckpoint(chosen)) { game.landSafely(); where = to.name || "the Wayglass"; }
    else { c.crossingSigil++; return false; } // nothing moved (travelToCheckpoint said why): the sigil is kept
  }
  game.clearCarriedStates(); game.fallen = null; game.jumpUntil = 0; game.traversal = null;
  const p = game.player; p.invulnerableUntil = Math.max(p.invulnerableUntil || 0, (game.lastUpdateNow || 0) + S.guard);
  game.message = [S.messages.out(where || "safe ground", c.crossingSigil), ...notes].join(" ");
  game.sync();
  return true;
}

export function toggleDungeonDoorWaypoint(game, doorId) {
  if(game.area!=="dungeon"||!(game.map.building?.labyrinth||game.map.building?.pentagon))return false;
  const areaId=game.areaId(),state=game.save.dungeonDoorNavigation?.areas?.[areaId];
  if(state?.waypointDoorIds.includes(doorId))return setDungeonDoorWaypoint(game.save,areaId,doorId,false);
  const door=currentDungeonDoors(game.map,areaId).find(d=>d.id===doorId);
  if(!door||door.state==="hidden")return false;
  const known=game.map.building.pentagon?state?.seenDoorIds?.includes(doorId)||state?.visitedDoorIds?.includes(doorId):!door.secretDoor&&labFogState(game.map,door.x,door.y)>0;
  return !!known&&setDungeonDoorWaypoint(game.save,areaId,doorId);
}

export function noteInternalDoorCrossings(game, fromX,fromY,toX,toY) {
  const map=game.map;
  if(game.area!=="dungeon"||!map?.building?.roomMaze)return;
  if(game._doorCrossing?.map!==map)game._doorCrossing={map,x:fromX,y:fromY,sides:new Map()};
  const track=game._doorCrossing;
  if(Math.hypot(fromX-track.x,fromY-track.y)>.15)track.sides.clear(); // teleport/relocation, not a walk through a door
  track.x=toX;track.y=toY;
  const areaId=game.areaId(),w=mapWidth(map,"dungeon"),free=(x,y)=>{const t=map.tiles[y*w+x];return t&&t.x===x&&t.y===y&&!t.blocked};
  for(const door of currentDungeonDoors(map,areaId)){
    if(door.kind!=="doorway"&&door.kind!=="labGate")continue;
    const {x,y,id}=door;
    if(Math.abs(toX-x)>1.35||Math.abs(toY-y) > 1.6 || door.kind==="labGate"&&door.state!=="open"){track.sides.delete(id);continue}
    const ew=free(x-1,y)&&free(x+1,y),ns=free(x,y-1)&&free(x,y+1);
    const horizontal=door.kind==="labGate"||ew&&!ns;
    if(door.kind==="doorway"&&ew===ns){track.sides.delete(id);continue}
    const a=horizontal?fromX-x:fromY+.25-y,b=horizontal?toX-x:toY+.25-y;
    const lane=horizontal?toY+.25-y:toX-x;
    if(Math.abs(lane)>.49){track.sides.delete(id);continue}
    const end=Math.abs(b)>.51?Math.sign(b):0;
    const approach=track.sides.get(id)||((Math.abs(a)>.51)?Math.sign(a):0);
    if(end&&approach&&end!==approach){
      recordDungeonDoorTraversal(game.save,{fromAreaId:areaId,fromDoorId:id,toDoorId:id});
      track.sides.set(id,end);
    }else if(approach||end)track.sides.set(id,end||approach);
  }
}
