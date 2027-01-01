// The Wallwright's hooks into the game (wallwright.ts holds the creature; this file is what game.ts calls, each a line): its stonework on
// the map's tiles, the path check over the map, its stand-ins' birth, where it is laid, its window, its reward and its exact resume.
//
// Its stonework is the traversal blocks' stone (building.ts): a tile `{ build: "stone", perch, buildLevel, elev + level, buildOrig }`, marked
// `wallwright: <structure id>` so it is lifted again only by its own structure (and never stacked by the Wayfarer's builds, building.ts). The
// Standard View draws it as it draws her blocks (renderer.ts buildTile); the Close View's interiors rebuild through building.js?v=r1569-316910f9d19b's revision
// (touchBuildVisuals). Never saved on the map: a reload lays it again from the Wallwright's own record (wallRestore).
import { WALL, WALL_KIND, WORKS_KIND, MITE_KIND, WALL_SPAWN, WALL_PLACES, isWall, isWallWork, isWallMite, tuneWall, wallBuildOk, wallFieldSpawns, wallPlaceSpawns, wallRoll, liftWork, workHpFor, cellsOn,
  noteWallSlain, wallSlainBefore, wallWindowExtra, workGone, workOwner, workOf, wallPools, wallWhole, miteGone } from "./wallwright.js?v=r1569-316910f9d19b";
import { keepHere } from "./keeps.js?v=r1569-316910f9d19b";
import { castleSection, LETHAL_KINDS } from "./landscape.js?v=r1569-316910f9d19b";
import { touchBuildVisuals, setMasonEyeTest } from "./building.js?v=r1569-316910f9d19b";
import { hasEcho } from "./echoes.js?v=r1569-316910f9d19b";

// Mason's Eye (its Echo, beast-passives.ts MASON_EYE): building.ts asks here whether it is set (it may not import echoes.ts itself)
setMasonEyeTest((save) => hasEcho(save, WALL_KIND));

const NOT_BUILT = Object.freeze(["canyon", "river", "dungeonWater", "seaIce", "shallows", "bridge", "sealedGate"]);
const widthOf = (map) => map?.width || Math.round(Math.sqrt(map?.tiles?.length || 0)) || 32;
const heightOf = (map) => Math.floor((map?.tiles?.length || 0) / widthOf(map));
// whether she can walk tile (x, y) now (the path check's floor): never a wall, a block (hers or its own), lethal ground or deep water
const passTile = (t) => !!t && !t.blocked && !t.build && !t.perch && !t.enclosure && !t.pit && !t.hole && !t.chasm && !t.hallVoid && !LETHAL_KINDS.has(t.kind) && t.kind !== "dungeonWater";
// the ways out of a map (cached per map: tiles are swapped by builds, but doors, stairs, the entry and the edge are not): a dungeon's doors,
// doorways, stairs, exits and its entry; the overworld's section edge
const EXITS = new WeakMap();
function exitsOf(map, area) {
  let list = EXITS.get(map); if (list) return list; list = [];
  const W = widthOf(map), H = heightOf(map), T = map.tiles || [];
  if (area === "overworld") { for (let x = 0; x < W; x++) { list.push({ x, y: 0 }, { x, y: H - 1 }); } for (let y = 1; y < H - 1; y++) list.push({ x: 0, y }, { x: W - 1, y }); }
  else { for (let i = 0; i < T.length && list.length < 64; i++) { const t = T[i]; if (t && (t.door || t.doorway || t.stair || t.exit)) list.push({ x: i % W, y: (i / W) | 0 }); }
    for (const o of map.objects || []) if (list.length < 96 && Number.isFinite(o?.x) && /exit|door|stair|portal|gate/i.test(String(o.kind || ""))) list.push({ x: Math.round(o.x), y: Math.round(o.y) });
    if (map.entry) list.push({ x: Math.round(map.entry.x), y: Math.round(map.entry.y) }); }
  EXITS.set(map, list); return list;
}
const footX = (p) => Math.floor(p.x + .5), footY = (p) => Math.floor(p.y + .75);

// The pack world's entries (game.ts packWorld spreads them in). `make(kind, x, y)`: a combatant as the game makes one; `cap` creatures at most.
export function wallWorld(game, make = null, cap = 32) {
  if (make) game._wallMake = make;
  const k = game._wallWorld || (game._wallWorld = {
    // a tile it may build on: floor inside the map, never a wall, a door, a stair, a slope, a hazard, lethal ground or water, a chest, an
    // object, anyone's feet or its own body
    wallCellOk(x, y, owner) {
      const map = game.map, W = widthOf(map), H = heightOf(map); if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return false;
      const t = map.tiles[y * W + x]; if (!t || t.blocked || t.build || t.perch || t.structure || t.door || t.doorway || t.stair || t.slope || t.hazard || t.environment || t.water || t.pit || t.chasm || t.plate || t.trap || t.enclosure || t.hole || t.hallVoid || t.exit) return false;
      if (LETHAL_KINDS.has(t.kind) || NOT_BUILT.includes(t.kind)) return false;
      for (const o of map.objects || []) if (Number.isFinite(o?.x) && Math.abs(o.x - x) < .9 && Math.abs(o.y - y) < .9) return false;
      const p = game.player; if (p.x + .86 > x && p.x + .14 < x + 1 && p.y + .98 > y && p.y + .4 < y + 1) return false;
      for (const e of game.enemies || []) { if (e.dead || isWallWork(e) || (isWallMite(e) && e.wallMiteRole === "swarm")) continue; if (e === owner || isWall(e)) { if (Math.hypot(e.x - x, e.y - y) < WALL.body.hit + .3) return false; continue; } if (Math.floor(e.x + .5) === x && Math.floor(e.y + .75) === y) return false; }
      return true;
    },
    // the path check (wallwright.ts wallBuildOk) over the map as it stands
    wallCanBuild(owner, cells) {
      const map = game.map, W = widthOf(map), H = heightOf(map), T = map.tiles, p = game.player;
      const grid = { w: W, h: H, pass: (x, y) => passTile(T[y * W + x]) };
      return wallBuildOk(grid, { x: footX(p), y: footY(p) }, { x: owner.x, y: owner.y }, cells, exitsOf(map, game.area)).ok;
    },
    // lays a structure's cells as stone blocks; lifts one again (only its own)
    wallLay(owner, Wk) {
      const map = game.map, W = widthOf(map);
      for (const c of Wk.cells) { if (!c.on) continue; const i = c.y * W + c.x, t = map.tiles[i]; if (!t) { c.on = false; continue; }
        map.tiles[i] = { ...t, build: "stone", perch: true, buildLevel: c.level, landscapeElev: t.elev || 0, elev: (t.elev || 0) + c.level, buildOrig: t, wallwright: Wk.id, wallKind: Wk.kind }; } // wallKind: how Close View dresses it (close-view-outdoor.ts drawnKind: a barracks box's timber)
      touchBuildVisuals(map);
    },
    wallLift(owner, Wk, c) {
      const map = game.map, W = widthOf(map), i = c.y * W + c.x, t = map.tiles[i];
      if (t?.wallwright === Wk.id) { map.tiles[i] = t.buildOrig || { ...t, build: undefined, perch: false, wallwright: undefined }; touchBuildVisuals(map); }
    },
    // a structure's stand-in: the stonework a blow can strike (wallwright.ts worksFrame); null when the field is full
    spawnWallWork(owner, Wk) {
      const list = game.enemies || []; if (list.length >= cap) return null;
      const c = game._wallMake?.(WORKS_KIND, Wk.cells[0].x, Wk.cells[0].y); if (!c) return null;
      Object.assign(c, { id: Wk.id, wallWork: true, wallOf: owner.id, wallWorkId: Wk.id, wallKind: Wk.kind, hp: Wk.hp, maxHp: Wk.maxHp, damage: owner.damage, baseDamage: owner.damage, threatRing: owner.threatRing,
        xpMultiplier: 0, summonedBy: owner.id, noRewards: true, passiveBehavior: true, aggro: true, speedMultiplier: 0, bodyRadius: .5, packAttacks: [], boss: false, affixes: [], traits: [],
        packName: Wk.kind === "pillbox" ? "The Wallwright's pillbox" : Wk.kind === "ramp" ? "The Wallwright's ramp" : "The Wallwright's course" });
      list.push(c); return c;
    },
    // one of its workers (the rework): a creature of its own kind, its role's share of a worker's health, then the region's
    // scaling as everything born in this ground (game.ts scaleToRegion); null when the field is full
    spawnWallMite(owner, role, x, y, id) {
      const list = game.enemies || []; if (list.length >= cap) return null; const T = WALL.mites[role]; if (!T) return null;
      const c = game._wallMake?.(MITE_KIND, x, y); if (!c) return null;
      const hp = Math.max(1, Math.round((Number(c.maxHp) || 1) * T.hp)), dmg = Math.max(1, Math.round(Number(c.damage) || 1)); // (its role's share of the blow is taken as it strikes: wallMiteFrame)
      Object.assign(c, { id, wallMiteOf: owner.id, wallMiteRole: role, wallMiteLife: WALL.mites.life, wallMiteCd: .6, wallMiteWind: 0, wallMiteStep: 0, hp, maxHp: hp, damage: dmg, baseDamage: dmg,
        summonedBy: owner.id, noRewards: true, xpMultiplier: 0, aggro: true, packAttacks: [], boss: false, affixes: [], traits: [], bodyRadius: role === "swarm" ? .45 : .4, flying: role === "swarm",
        packName: role === "gunner" ? "Soldier Ant" : role === "swarm" ? "Mason Swarm" : "Worker Beetle" });
      game.scaleToRegion?.(c); list.push(c); return c;
    },
  });
  return k;
}

// The dungeon's pin (game.ts generateDungeon, one line, after the Hinge Pair's): a keep's floor, a Pentagon grand hall or an ordinary crossing
// first generated from this version on, from ring WALL.ring, rolls once, pinned `wallwright` (the version, or 0) with `wallPlace`; a place
// generated before has no pin and never gains one. Nothing is laid here (wallLayArea lays it at load, after every other creature).
export function wallPin(seed, id, history, fresh, kind, ring, room) {
  if (!fresh || !history || history.wallwright !== undefined || !room || !kind || !((Number(ring) || 0) >= WALL.ring)) return;
  const hit = wallRoll(seed, id, kind, ring, WALL_PLACES.version); history.wallwright = hit ? WALL_PLACES.version : 0; if (hit) history.wallPlace = kind;
}
// Lays its spawn into the area's spawns (game.ts loadArea, one line, last before the creatures are made): a dungeon floor's pinned place, or
// a section's Atlas pin (`wallVersion`, new ground only), at home in keep country. Never one already slain (save.wallwrights).
export function wallLayArea(game, area) {
  const map = game.map, save = game.save; if (!map) return [];
  const list = (map.enemySpawns ||= []); if (list.some((q) => q.wallwright)) return [];
  const slain = (id) => wallSlainBefore(save, id); let laid = [];
  if (area === "dungeon") { const id = game.areaId(), h = save.consequences?.dungeons?.[id]; if (h?.wallwright >= 1 && h.wallPlace) laid = wallPlaceSpawns(map, save.seed, id, h.wallPlace, slain); }
  else if (area === "overworld" && !map.settlement && !map.hamlet && !map.farDomain) {
    const V = save.atlas?.[`${game.rx},${game.ry}`]?.wallVersion; if (V) laid = wallFieldSpawns(map, save.seed, game.rx, game.ry, V, wallHome(save.seed, game.rx, game.ry, V), slain); }
  for (const q of laid) list.push(q);
  return laid;
}
// its home: version 1, keep country (within WALL_SPAWN.castleNear sections of an Overland Castle, as the Belfry's home, world-beasts.ts
// poolFreshHome); version 2 (the rework), within WALL_SPAWN.roam.castleNear of a castle or WALL_SPAWN.roam.keepNear of a great keep (keeps.ts)
export function wallHome(seed, rx, ry, V = 1) {
  const R = WALL_SPAWN.roam, n = V === 1 ? WALL_SPAWN.castleNear : R.castleNear, k = V === 1 ? -1 : R.keepNear, x = Number(rx) || 0, y = Number(ry) || 0;
  for (let dx = -n; dx <= n; dx++) for (let dy = -n; dy <= n; dy++) { if (castleSection(seed, x + dx, y + dy)) return true; if (Math.abs(dx) <= k && Math.abs(dy) <= k && keepHere(seed, x + dx, y + dy)) return true; }
  return false;
}
// The Atlas pin a section first seen from now on takes (game.ts loadArea's atlas record, one line).
export const wallAtlasPin = () => ({ wallVersion: WALL_SPAWN.version });

// A blow lands (game.ts landHit, after its damage): dazed, the Wallwright takes its window's extra.
export function wallLandHit(game, e, actual) {
  if (!isWall(e) || e.dead) return 0; const extra = wallWindowExtra(e, actual); if (extra > 0) e.hp = Math.max(0, e.hp - extra);
  e.aggro = true; if (e.hp <= 0 && !e.dead) { e.dead = true; game.defeatEnemy?.(e); }
  return extra;
}
// A stand-in falls (game.ts defeatEnemy, first): it is stonework, not a foe. Its structure comes down; nothing is paid and nothing counts it.
export function wallWorkFell(game, e) {
  if (!isWallWork(e)) return false;
  const owner = workOwner(e, game.enemies), W = workOf(owner, e); if (owner && W) liftWork(owner, wallWorld(game), W);
  workGone(e); return true;
}
// Its spoils (game.ts defeatEnemy, before the experience is reckoned): × WALL.rewards.xp and WALL.rewards.drops more drops, once.
export function wallPay(game, e) {
  if (!isWall(e) || e.noRewards || e.summonedBy || e.wallPaid) return false;
  e.wallPaid = true; e.xpMultiplier = (Number(e.xpMultiplier) || 1) * WALL.rewards.xp;
  for (let i = 0; i < WALL.rewards.drops; i++) game.obtainDrop?.(e.kind);
  return true;
}
// It falls for good (game.ts defeatEnemy, the paying one): its structures come down, its stand-ins go, and it is noted (save.wallwrights), so
// its ground never lays it again.
export function wallSlain(game, e) {
  if (!isWall(e)) return false;
  const F = e.wallFx, w = wallWorld(game); if (F) { for (const W of F.works) liftWork(e, w, W); for (const k of ["bolts", "marks", "patches", "stones", "blasts"]) for (const q of F[k] || []) q.on = false; }
  for (const q of game.enemies || []) { if (isWallWork(q) && q.wallOf === e.id && !q.dead) workGone(q); if (isWallMite(q) && q.wallMiteOf === e.id && !q.dead) miteGone(q, e); }
  return typeof e.id === "string" ? noteWallSlain(game.save, e.id) : false;
}
// Exact resume (game.ts loadArea, after the snapshot's creatures are back): a Wallwright saved standing lays its structures again where they
// stood (a cell that can no longer take stone, her feet on it say, stays down) and each gets its stand-in back with the health it had.
export function wallRestore(game, make = null) {
  const w = wallWorld(game, make);
  for (const e of [...(game.enemies || [])]) {
    if (!isWall(e) || e.dead || !e.wallFx) continue; const F = wallPools(e);
    for (const Wk of F.works) { if (!Wk.on) continue;
      for (const c of Wk.cells) if (c.on && !w.wallCellOk(c.x, c.y, e)) c.on = false;
      if (!cellsOn(Wk) || (wallWhole(Wk) && cellsOn(Wk) < Wk.n)) { for (const c of Wk.cells) c.on = false; Wk.on = false; continue; }
      if ((game.enemies || []).some((q) => q.id === Wk.id && !q.dead)) continue;
      w.wallLay(e, Wk); const hp = Math.max(1, Math.min(workHpFor(e, Wk), Math.round(Number(Wk.hp) || workHpFor(e, Wk))));
      Wk.hp = hp; const c = w.spawnWallWork(e, Wk); if (!c) { liftWork(e, w, Wk); continue; } c.hp = hp; }
  }
}
export const wallTune = (c, ring) => tuneWall(c, WALL.vitals, ring);
export { WALL, WALL_KIND };
