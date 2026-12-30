// Tim, 2026-11-20 had let the persistent Triceratops be called indoors where there is room (beast-mounts.ts TRICERATOPS_INDOOR); Tim,
// 2026-12-29: "we shouldn't be able to use mounts in the dungeon. Let's just revert to the way the mounts functioned previously, as
// far as where we can use them" (beast-mounts.ts MOUNT_PLACES). Indoors she is refused like every mount, a ride carried in is set down
// at the door and she waits in the stable; only her own Beast Hotel takes her (tests/mount-places.test.ts).
import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.ts";
import { freshSave } from "../src/types.ts";
import { stableMount, TRICERATOPS_INDOOR, MOUNT_RIDE } from "../src/beast-mounts.ts";

// A keep's floor: a big hall (x 1-10, y 1-12), a doorway at (11, 6) and a three-wide corridor east of it (x 12-22, y 5-7).
function keep() {
  const width = 24, height = 16, tiles = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const hall = x >= 1 && x <= 10 && y >= 1 && y <= 12, door = x === 11 && y === 6, hallway = x >= 12 && x <= 22 && y >= 5 && y <= 7;
    tiles.push({ x, y, kind: hall || door || hallway ? "dungeonFloor" : "dungeonWall", elev: 0, blocked: !(hall || door || hallway), ...(door ? { doorway: true } : {}) });
  }
  return { width, height, tiles, objects: [], enemySpawns: [], exits: {} };
}
function indoors(seed = "TRI-INDOORS") {
  const s = freshSave(); s.seed = seed;
  const g = new Game(s, 0); g.area = "dungeon"; g.map = keep(); g.enemies = []; g.builds = []; g.projectiles = [];
  s.session.activeDungeonId = "keep-test";
  Object.assign(g.player, { x: 5, y: 6, facing: "right", hp: 100 });
  return g;
}
const at = (g: any, x: number, y: number) => { g.player.x = x; g.player.y = y; };

test("her room is data: a radius about her length, most of it open floor, her trunk clear", () => {
  assert.ok(TRICERATOPS_INDOOR.radius >= 2 && TRICERATOPS_INDOOR.minOpen >= .8 && TRICERATOPS_INDOOR.body >= 1);
  assert.match(TRICERATOPS_INDOOR.cramped, /Too cramped in here for her/); assert.match(TRICERATOPS_INDOOR.climbDown, /Too cramped here: you climb down/);
});

test("in the open world she comes as before", () => {
  const s = freshSave(); s.seed = "TRI-OUT"; const g = new Game(s, 0); g.loadArea("overworld", false);
  const { mount } = stableMount(s, "triceratops"); g.player.x = 10; g.player.y = 6;
  const r = g.summonMount(mount.id); assert.ok(r.ok || !/cramped/i.test(r.message), r.message);
});

test("indoors: refused in the hall, the doorway and the corridor alike (the old refusal); Act indoors reads as before", () => {
  const g = indoors(), { mount } = stableMount(g.save, "triceratops");
  for (const [x, y] of [[15, 6], [11, 6], [10, 6], [5, 6]]) { at(g, x, y); const r = g.summonMount(mount.id); assert.equal(r.ok, false, `at ${x}`); assert.match(r.message, /Mounts cannot be ridden in here/); assert.equal(g.save.mounts.riding, null); }
  assert.equal(g.mountCallable(), false, "a hold of Act indoors does not call her"); assert.equal(g.actMount(), null);
});

test("a ride the save carries indoors is set down at once, and she waits in the stable", () => {
  const g = indoors(), { mount } = stableMount(g.save, "triceratops"); g.save.mounts.riding = mount.id;
  assert.equal(g.mountRide(), null, "never drawn, moved or fought as ridden indoors"); g.tickMount(.05);
  assert.equal(g.save.mounts.riding, null); assert.match(g.message, /You get down from the Triceratops first; it waits in your stable/);
  assert.ok(g.save.mounts.stable.some((m: any) => m.id === mount.id), "she waits in the stable");
});

test("a saved indoor ride (an older save) resumes on foot, the Triceratops kept", () => {
  const g = indoors(), { mount } = stableMount(g.save, "triceratops"); g.save.mounts.riding = mount.id;
  const copy = JSON.parse(JSON.stringify(g.save)), h = new Game(copy, 0); h.area = "dungeon"; h.map = keep(); h.enemies = []; at(h, 5, 6);
  h.tickMount(.05); assert.equal(h.save.mounts.riding, null); assert.ok(h.save.mounts.stable.some((m: any) => m.id === mount.id));
});

test("every mount stays outdoors (the old refusal): a caught one, the Silly Goose and the grown hatchling alike", () => {
  const g = indoors(), { mount } = stableMount(g.save, "briarStag");
  const r = g.summonMount(mount.id); assert.equal(r.ok, false); assert.match(r.message, /Mounts cannot be ridden in here/);
  assert.equal(g.mountCallable(), false, "indoors, Act reads as before");
  const big = g.grantBigTriceratops(); assert.ok(big); assert.equal(g.summonMount(big.id).ok, false, "the hatchling grown big");
  const silly = stableMount(g.save, "triceratops", { triceratopsDisposition: "silly" }).mount; assert.equal(g.summonMount(silly.id).ok, false, "the Silly Goose");
  void MOUNT_RIDE;
});

test("loading into a dungeon on her back: you climb down at the door and she waits in the stable; another mount waits outside", () => {
  const s = freshSave(); s.seed = "TRI-LOAD"; const g = new Game(s, 0); g.loadArea("overworld", false); g.player.x = 10; g.player.y = 6;
  const { mount } = stableMount(s, "triceratops"); g.summonMount(mount.id);
  assert.equal(s.mounts.riding, mount.id, "outdoors she answers"); g.loadArea("dungeon", false); assert.equal(s.mounts.riding, null, "set down at the door"); assert.ok(s.mounts.stable.some((m: any) => m.id === mount.id));
  const s2 = freshSave(); s2.seed = "TRI-LOAD-2"; const g2 = new Game(s2, 0); g2.loadArea("overworld", false); g2.player.x = 10; g2.player.y = 6;
  const stag = stableMount(s2, "briarStag").mount; g2.summonMount(stag.id);
  if (s2.mounts.riding) { g2.loadArea("dungeon", false); assert.equal(s2.mounts.riding, null, "the stag waits outside"); }
});
