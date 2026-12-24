// Two edges of the spider's way (2026-12-24), met when the relic records of another branch moved relics and skin caches on some
// seeds. Both on small synthetic maps, so neither depends on where a seed's relics fall.
// 1. FOLLOW-A in a Starfield cistern at 11,22: the entry's floor island ringed by the drop, its only ways off a raft and the
//    cistern's pool (neither is ground the way field walks), and the area's own relic (a Wardrobe cache) across the drop. The
//    spider held that cache as its target for good, standing at her side (no walkable way), and the walk ended there. An area's own
//    relic it took itself is now passed over as a focus with no way is in the open world (relic-hunter.ts RELIC_UNREACH); a hunt
//    she chose on it never is.
// 2. STEADY-4 on an islet in the deep ocean: toward a diagonal hunt both sides' lanes were goals, their lane tiles all sea; the field
//    was left unbuilt under the sides' key (wayOk false, wayW unset) until the lanes' sea answers came, and a side whose lane is
//    walled (no sea answer ever shuts it) held the way there for good. A side with no lane tile she can stand on is shut at once.
// relic-hunter-run.ts ownTarget, passOver, look, laneStand, wayField; relic-hunter.ts senseRelic (the area's own relic).
import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.ts";
import { freshSave } from "../src/types.ts";
import { RELIC_HUNTER, RELIC_UNREACH, unreachable, huntLock, lockFor, setFocus } from "../src/relic-hunter.ts";
import { relicRuntime, tickRelicHunter } from "../src/relic-hunter-run.ts";

// Nothing waits anywhere (every find spoken for), so a test sees only what it lays.
function noSites(save) {
  for (const k of Object.keys(save)) { const r = save[k]; if (!r || typeof r !== "object" || Array.isArray(r)) continue; if ("find" in r) r.find = null; if (Array.isArray(r.finds)) r.finds = []; if ("injectorFind" in r) r.injectorFind = null; if ("clampFind" in r) r.clampFind = null; }
  if (save.relicHunt?.region) save.relicHunt.region.sites = [];
}
// A level-6 spider out with her (the exact route), on `map` in `area`, nothing else waiting.
function spiderOn(seed, map, area, at) {
  const save: any = freshSave(); save.seed = seed; const g: any = new Game(save, 0); g.paused = false; save.session.paused = false; noSites(save);
  g.area = area; g.map = map; g.enemies = []; g.builds = []; g.projectiles = []; if (area === "dungeon") g.areaStateId = () => `dungeon:${seed}:test`;
  g.seaBeyondLane = () => false; // land beyond every lane: what shuts a side here is the lane's own ground
  Object.assign(g.player, { x: at.x, y: at.y, facing: "up", hp: 100, stamina: 100, lastMoveVector: { x: 0, y: -1 } });
  Object.assign(save.relicHunt.spider, { owned: true, out: true, perched: false, xp: RELIC_HUNTER.levels[5].xp, level: 6, lock: null }); delete save.relicHunt.spider.focus;
  g.relicHunt = null; return { g, save, sp: save.relicHunt.spider, S: relicRuntime(g) };
}
const tick = (g, ms, t, each = null) => { const end = t + ms; while (t < end) { t += 50; tickRelicHunter(g, .05, t); each?.(t); } return t; };
const tile = (x, y, kind, extra = {}) => ({ x, y, kind, elev: 0, blocked: false, ...extra });
const CHASM = { blocked: false, environment: "canyon", chasm: true };

// A 24 x 24 Starfield floor: her island (2..7, 2..7) and the far floor (14..21, 14..21), the drop between, a raft's track across it
// (map.movers: data only, the way field never rides one); `bridge`: a walkway of floor across instead (the control).
function isle(bridge = false) {
  const W = 24, tiles = [];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const edge = !x || !y || x === W - 1 || y === W - 1, island = x >= 2 && x <= 7 && y >= 2 && y <= 7, far = x >= 14 && x <= 21 && y >= 14 && y <= 21;
    const walk = bridge && ((y >= 4 && y <= 6 && x >= 7 && x <= 16) || (x >= 14 && x <= 16 && y >= 4 && y <= 14));
    tiles.push(edge ? tile(x, y, "cisternWall", { blocked: true }) : island || far || walk ? tile(x, y, "cisternFloor") : tile(x, y, "canyon", CHASM));
  }
  const cache = { id: "wardrobe-cache:dungeon:edge", kind: "wardrobeCache", site: "dungeon:edge", rarity: "rare", name: "A Wardrobe cache", x: 18, y: 18, state: "closed", actions: ["open"] };
  return { width: W, height: W, chasm: 1, tiles, objects: [{ id: "dungeon-exit", kind: "exit", x: 4, y: 4, state: "open", actions: ["exit"] }, cache], enemySpawns: [],
    movers: [{ id: "raft-0", pts: [{ x: 8, y: 5 }, { x: 13, y: 5 }, { x: 13, y: 17 }], amp: 0, phase: 0 }], entry: { x: 4, y: 4 } };
}
const CACHE = (g) => `${g.areaStateId()}|wardrobe-cache:dungeon:edge`;

test("an area's own relic across the drop, with no walkable way: passed over a while, not held at her side for good", () => {
  const { g, sp, S } = spiderOn("EDGE-ISLE", isle(), "dungeon", { x: 4, y: 4 }); let t = tick(g, 600, 1000);
  assert.equal(S.target?.id, CACHE(g), "the area's own relic, where nothing else is followed"); assert.ok(S.wayOk && S.noWay, "a field toward it, and none of it near her island");
  t = tick(g, (RELIC_UNREACH.after + 1.5) * 1000, t);
  assert.ok(unreachable(S, CACHE(g)), "passed over (RELIC_UNREACH)"); assert.notEqual(S.target?.id, CACHE(g), "not held as its target");
  t = tick(g, 3000, t); assert.notEqual(S.target?.id, CACHE(g), "and not taken up again at the next looks"); assert.equal(sp.lock, null);
});

test("the same relic with a walkway across: led to, never passed over", () => {
  const { g, S } = spiderOn("EDGE-ISLE", isle(true), "dungeon", { x: 4, y: 4 }); let t = tick(g, 600, 1000); let noWay = 0;
  t = tick(g, 6000, t, () => { if (S.noWay) noWay++; });
  assert.equal(S.target?.id, CACHE(g)); assert.ok(S.wayOk); assert.equal(noWay, 0, "a walkable way throughout"); assert.ok(!unreachable(S, CACHE(g)));
});

test("a hunt she chose on it is never passed over: it keeps pointing the way across", () => {
  const { g, save, S } = spiderOn("EDGE-ISLE", isle(), "dungeon", { x: 4, y: 4 }); let t = tick(g, 600, 1000);
  assert.ok(huntLock(save, lockFor(S.target, g.areaStateId()))); t = tick(g, 6000, t);
  assert.equal(S.target?.id, CACHE(g), "her hunt holds"); assert.ok(!unreachable(S, CACHE(g)));
});

// A 32 x 32 overworld section with lanes at 16 on each side; `sides` lists the edges ("W", "E", "N", "S") laid as deep ocean, or
// as a rock wall when the letter is lower case.
function section(sides) {
  const W = 32, tiles = [];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const on = (c) => (c === "W" && x === 0) || (c === "E" && x === W - 1) || (c === "N" && y === 0) || (c === "S" && y === W - 1);
    const sea = [...sides].some((c) => c === c.toUpperCase() && on(c)), wall = [...sides].some((c) => c !== c.toUpperCase() && on(c.toUpperCase()));
    tiles.push(sea ? tile(x, y, "deepOcean", { blocked: true }) : wall ? tile(x, y, "cliffRock", { blocked: true }) : tile(x, y, "savannaGrass"));
  }
  return { width: W, height: W, exits: { west: 16, east: 16, north: 16, south: 16 }, tiles, objects: [], enemySpawns: [] };
}
// A hunt she chose on a fallen star 13 sections west and 10 south of her (a diagonal: both the west and the south lanes face it).
function diagonalHunt(seed, sides) {
  const o = spiderOn(seed, section(sides), "overworld", { x: 16, y: 16 }); const { g, save } = o; g.rx = 20; g.ry = 0;
  save.skyHammer.finds = [{ t: 0, i: 0, rx: 7, ry: 10, state: "waiting" }];
  setFocus(save, { id: "find:skyHammer:0", src: "find", field: "skyHammer", t: 0, rx: 7, ry: 10, name: "a fallen star", cls: "relic", by: "pick" }); return o;
}

test("a diagonal hunt whose facing lanes she cannot stand on (sea one side, a wall the other): the way out by another side, ready at once", () => {
  const { g, S } = diagonalHunt("EDGE-DIAG", "wS"); let t = tick(g, 600, 1000);
  assert.equal(S.target?.id, "find:skyHammer:0");
  t = tick(g, 900, t); // within the walkers' 1.5 s settle (tests/spider-steady.test.ts)
  assert.ok(S.wayOk, `a way is ready (${S.wayKey})`); assert.equal(S.wayW, 32); assert.match(S.wayKey, /^s:0,-1/, "north, the best side left (its score against the target's bearing)"); assert.ok(!S.noWay && !S.shut);
  const D = S.wayD, i = Math.round(g.player.y + .25) * 32 + Math.round(g.player.x); assert.ok(D[i] > 0, "her tile is on the field");
  for (let k = 15; k <= 17; k++) { assert.equal(S.wayD[k], 0, "the north lane is its goal"); assert.equal(S.wayD[31 * 32 + k], -1, "the south lane (the sea) is none"); }
});

test("a diagonal hunt from an islet, every lane the sea: shut in at once, the spider at her side (no unbuilt field under a side's key)", () => {
  const { g, S } = diagonalHunt("EDGE-ISLET", "WESN"); let t = tick(g, 1500, 1000);
  assert.equal(S.target?.id, "find:skyHammer:0"); assert.ok(S.shut, "shut in"); assert.equal(S.wayKey, ""); assert.ok(!S.wayOk); assert.ok(S.noWay, "it waits at her side");
  t = tick(g, 1000, t); assert.ok(Math.hypot(S.x - g.player.x, S.y - g.player.y) <= RELIC_HUNTER.station.wait + .05, "close at her side");
});

test("a diagonal hunt with both facing lanes open: both sides' fields, as release 1394 made them (unchanged)", () => {
  const { g, S } = diagonalHunt("EDGE-OPEN", ""); tick(g, 1500, 1000);
  assert.match(S.wayKey, /^s:-1,1/); assert.ok(S.wayOk); assert.ok(S.wayDX && S.wayDY, "a field for each side");
});
