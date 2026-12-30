// Where a mount may be ridden (Tim, 2026-12-29: "we shouldn't be able to use mounts in the dungeon. Let's just revert to the way the
// mounts functioned previously, as far as where we can use them"; beast-mounts.ts MOUNT_PLACES). As before release 1513: every mount
// in the open world; indoors (every area that is not the overworld: dungeons, Pentagons, buildings, keeps, castles, the Deep, groves)
// none, but for the Triceratops in her own Beast Hotel. The forged mounts keep the caught mounts' rule. A ride carried indoors is set
// down at the door, the mount kept in the stable (Beastmaster's comes back once she is outside again).
import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.ts";
import { freshSave, migrateSave } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/persistence.ts";
import { MOUNT_PLACES, INDOOR_MOUNT_IDS, FORGED_MOUNT_IDS, PERSISTENT_MOUNT_IDS, BEASTMASTER, stableMount, startRide, mountById, beastHotelId, hotelMount, indoorMount } from "../src/beast-mounts.ts";
import { ensureForgedRecord, forgeRiding } from "../src/forge-mounts.ts";
import { ensureLattice } from "../src/transit-lattice.ts";

const KINDS = ["briarStag", "triceratops", ...FORGED_MOUNT_IDS];
const flat = () => ({ width: 32, height: 32, exits: { west: 16, east: 16, north: 16, south: 16 }, tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: "dungeonFloor", elev: 0, blocked: false })), objects: [] as any[], enemySpawns: [] });
// One area of each kind she can walk into: all are the "dungeon" area to the game, told apart by their state id.
const PLACES = ["dungeon:SEED:g1", "building:SEED:3:4:pentagon:5", "building:SEED:1:1:keep:4:f1", "castle:SEED:2:2:hall:3", "deep-annex:SEED:0:0", "grove:2,3:SEED", "arcology:SEED:0:0"];
function game(seed = "MOUNT-PLACES") {
  const s: any = freshSave(); s.seed = seed; const g: any = new Game(s, 0); g.loadArea("overworld", false); g.enemies = []; g.player.x = 10; g.player.y = 6; g.player.hp = s.maxHp;
  return g;
}
function inside(g: any, id: string) { g.area = "dungeon"; g.map = flat(); g.enemies = []; g.save.session.activeDungeonId = id; g._roomy = null; Object.assign(g.player, { x: 16, y: 16 }); return g; }
const keep = (g: any, beast: string) => { const m = stableMount(g.save, beast).mount; if (FORGED_MOUNT_IDS.includes(beast)) ensureForgedRecord(m); return m; };

test("the rule is data: no mount comes indoors; the Beast Hotel takes the Triceratops alone", () => {
  assert.deepEqual([...MOUNT_PLACES.indoors], []); assert.equal(INDOOR_MOUNT_IDS, MOUNT_PLACES.indoors);
  assert.deepEqual([...MOUNT_PLACES.hotel], [...PERSISTENT_MOUNT_IDS]); assert.ok(Object.isFrozen(MOUNT_PLACES) && Object.isFrozen(MOUNT_PLACES.hotel));
  for (const b of KINDS) { assert.equal(indoorMount({ beast: b }), false, b); assert.equal(hotelMount({ beast: b }), b === "triceratops", b); }
});

test("the open world: every kind answers the call and is ridden", () => {
  for (const b of KINDS) {
    const g = game(`OUT-${b}`), m = keep(g, b), r = g.summonMount(m.id);
    assert.ok(r.ok, `${b}: ${r.message}`); assert.equal(g.mountRide()?.id, m.id, `${b} ridden`);
    if (FORGED_MOUNT_IDS.includes(b)) assert.equal(forgeRiding(g)?.id, m.id, `${b}: its moves are hers`);
  }
});

test("every interior refuses every kind, forged mounts included; Act indoors reads as it does without mounts", () => {
  for (const id of PLACES) for (const b of KINDS) {
    const g = inside(game(), id), m = keep(g, b), r = g.summonMount(m.id);
    assert.equal(r.ok, false, `${b} in ${id}`); assert.match(r.message, /Mounts cannot be ridden in here: call one in the open world/); assert.equal(g.save.mounts.riding, null);
    assert.equal(g.mountCallable(), false, `${id}: the hold of Act is not taken`); assert.equal(g.mountRide(), null);
  }
});

test("entering a dungeon mounted: set down at the door with no loss, the mount kept in the stable", () => {
  for (const b of KINDS) {
    const g = game(`IN-${b}`), m = keep(g, b); assert.ok(g.summonMount(m.id).ok, b);
    const hp = g.player.hp, mhp = m.health;
    g.loadArea("dungeon", false);
    assert.equal(g.save.mounts.riding, null, `${b}: set down`);
    assert.equal(g.mountRide(), null); assert.equal(forgeRiding(g), null); assert.equal(g.player.hp, hp, "no harm");
    const kept = mountById(g.save, m.id); assert.ok(kept, `${b} kept`); assert.equal(kept.health, mhp, "its health unchanged");
    assert.equal(g.player.riderShift || 0, 0, "the rider's lift is off: she stands on the floor");
  }
});

test("a ride saved indoors (an older save) is set down on its first frame there; nothing is lost", () => {
  for (const b of KINDS) {
    const g = inside(game(`OLD-${b}`), "building:SEED:3:4:pentagon:5"), m = keep(g, b); startRide(g.save, m.id);
    const copy = deserializeSave(serializeSave(g.save)), h: any = new Game(copy, 0); inside(h, "building:SEED:3:4:pentagon:5");
    assert.equal(h.mountRide(), null, `${b}: never drawn or moved as ridden`); h.tickMount(.05);
    assert.equal(h.save.mounts.riding, null); assert.ok(mountById(h.save, m.id), `${b} kept`);
  }
});

test("the Beast Hotel: the Triceratops is ridden there, a caught or forged mount is refused and set down", () => {
  const g = inside(game("HOTEL"), beastHotelId("0,0")), t = keep(g, "triceratops");
  assert.ok(g.summonMount(t.id).ok); assert.equal(g.mountRide()?.id, t.id); for (let i = 0; i < 10; i++) g.tickMount(.05); assert.equal(g.save.mounts.riding, t.id);
  g.dismount();
  for (const b of ["briarStag", ...FORGED_MOUNT_IDS]) {
    const m = keep(g, b), r = g.summonMount(m.id); assert.equal(r.ok, false, b); assert.match(r.message, /Mounts cannot be ridden in here/);
    startRide(g.save, m.id); assert.equal(g.mountRide(), null); g.tickMount(.05); assert.equal(g.save.mounts.riding, null, `${b} set down`);
  }
});

test("Beastmaster: a kept mount set down at a dungeon door comes back once she is outside again", () => {
  for (const b of ["triceratops", ...FORGED_MOUNT_IDS]) {
    const g = game(`BM-${b}`); assert.ok(BEASTMASTER.mounts.includes(b));
    g.beastmasterOn = () => true; void ensureLattice;
    const m = keep(g, b); assert.ok(g.summonMount(m.id).ok); g.tickMount(.05); assert.equal(g.save.mounts.beastmaster?.with, m.id);
    g.loadArea("dungeon", false); assert.equal(g.save.mounts.riding, null);
    for (let i = 0; i < 400; i++) g.tickMount(.05); assert.equal(g.save.mounts.riding, null, `${b}: never called back indoors`);
    g.loadArea("overworld", false); g.enemies = []; g.player.x = 10; g.player.y = 6; g.jumpUntil = 0;
    for (let i = 0; i < 400 && !g.save.mounts.riding; i++) g.tickMount(.05);
    assert.equal(g.save.mounts.riding, m.id, `${b} comes back outside`);
  }
});

test("exact resume outdoors: a mid-ride save reloads riding the same mount at the same spot; the save stays schema 14", () => {
  const g = game("RESUME"), m = keep(g, "hodback"); assert.ok(g.summonMount(m.id).ok); g.player.x = 12.25; g.player.y = 7.5;
  const copy = migrateSave(deserializeSave(serializeSave(g.exportSnapshot(1000))));
  assert.equal(copy.version, 14); assert.equal(copy.mounts.riding, m.id); assert.equal(copy.session.x, 12.25); assert.equal(copy.session.y, 7.5);
  const h: any = new Game(copy, 0); assert.equal(h.area, "overworld"); assert.equal(h.mountRide()?.id, m.id, "riding the same mount");
  assert.equal(h.player.x, 12.25); assert.equal(h.player.y, 7.5);
});
