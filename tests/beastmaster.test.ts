// Beastmaster (Tim, 2026-12-27: "a passive called Beastmaster that makes your Triceratops not die. It just keeps fighting, it stays
// with you, so you could stay bouncing on it forever. Right now it dies so quickly it's almost useless"). A general Transit Lattice
// passive (field:beastmaster), offered once a persistent Triceratops is in the stable. Set, the ridden Triceratops takes a share of
// its rider's blows, gets back up at nothing (a punctured lung too) with no fall counted and no Beast Hotel stay, and comes back for
// her when she is set down by anything but her own choice. Without it, as before. Exact resume: the record is saved.
import test from "node:test";
import assert from "node:assert/strict";
import { freshSave } from "../src/types.ts";
import { Game } from "../src/game.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { BEASTMASTER, TRICERATOPS_RIDE, beastmasterOffered, damagePersistentMount, stableMount, startRide, ridingMount, mountById, ensureMounts } from "../src/beast-mounts.ts";
import { FIELD_PASSIVES, GENERAL_FIELD_KEYS, fieldOn } from "../src/lattice-fields.ts";
import { toggleLatticePassive } from "../src/constellation.ts";
import { ensureLattice, latticeOpen } from "../src/transit-lattice.ts";
import { PROGRESSION_ROWS, ownedV0 } from "../src/progression.ts";

const H = TRICERATOPS_RIDE.health, KEY = BEASTMASTER.key;
const reload = (save) => deserializeSave(serializeSave(save));
const flat = () => ({ width: 32, height: 32, exits: { west: 16, east: 16, north: 16, south: 16 }, tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: "savannaGrass", elev: 0, blocked: false })), objects: [], enemySpawns: [] });
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
function openSave({ set = true, trike = true } = {}) {
  const save = freshSave(); save.seed = "BEASTMASTER"; save.level = 40; save.maxHp = 1400; save.hp = 1400;
  save.perception.aperture = 3255; save.farArray = { listeners: 1 }; ensureLattice(save);
  const m = trike ? stableMount(save, "triceratops", { triceratopsDisposition: "good" }).mount : null;
  if (set) save.lattice.passives = [KEY];
  return { save, m };
}
function world(opts = {}) {
  const { save, m } = openSave(opts);
  const g = new Game(save, 0); g.map = flat(); g.enemies = []; g.builds = []; g.projectiles = [];
  Object.assign(g.player, { x: 10, y: 10, facing: "right", stamina: 100, hp: save.maxHp, maxHp: save.maxHp });
  if (m) { startRide(save, m.id); g._mountHp = g.player.hp; }
  return { g, m: m && mountById(save, m.id), save };
}
// A long fight: every frame she takes `hit` and is mended back (so she never falls); the mount reads the loss each frame.
function fight(g, seconds, hit = 40, dt = .05, t0 = 1000) {
  let t = t0; const log = { dismounts: 0, rallies: 0, riding: 0, frames: 0 };
  for (let i = 0; i < seconds / dt; i++) {
    const p = g.player, before = ridingMount(g.save), hpBefore = before?.hp;
    p.hp = Math.max(1, p.hp - hit); g.update(dt, idle, (t += dt * 1000));
    const after = ridingMount(g.save); if (before && !after) log.dismounts++; if (after && after.hp > hpBefore) log.rallies++; if (after) log.riding++;
    p.hp = g.save.maxHp; g._mountHp = after ? p.hp : null; log.frames++;
  }
  return log;
}

test("Beastmaster: a frozen data table, a general Lattice passive with its numbers in its text, and a progression row", () => {
  assert.ok(Object.isFrozen(BEASTMASTER)); assert.equal(KEY, `field:${BEASTMASTER.id}`);
  assert.ok(BEASTMASTER.share > 0 && BEASTMASTER.share < 1, "sturdier, never untouched"); assert.ok(BEASTMASTER.rally > 0 && BEASTMASTER.rally <= 1);
  const f = FIELD_PASSIVES.beastmaster; assert.equal(f.general, true); assert.ok(GENERAL_FIELD_KEYS.includes(KEY));
  assert.match(f.text, new RegExp(`${Math.round(BEASTMASTER.share * 100)}%`)); assert.match(f.text, new RegExp(`${Math.round(BEASTMASTER.rally * 100)}%`)); assert.match(f.text, /attacks are unchanged/);
  const row = PROGRESSION_ROWS.find((r) => r.id === KEY); assert.ok(row); assert.equal(row.group, "lattice");
  assert.equal(ownedV0(openSave().save, KEY), true); assert.equal(ownedV0(openSave({ trike: false }).save, KEY), false);
});

test("offered once a Triceratops of your own is in the stable (one at the Beast Hotel counts), and it takes one ordinary slot", () => {
  const none = openSave({ set: false, trike: false }).save; assert.ok(latticeOpen(none));
  assert.equal(beastmasterOffered(none), false); const r = toggleLatticePassive(none, KEY); assert.equal(r.ok, false); assert.match(r.message, /Triceratops of your own/);
  const { save, m } = openSave({ set: false }); assert.equal(beastmasterOffered(save), true);
  const slots = save.lattice.passives.length; assert.equal(toggleLatticePassive(save, KEY).ok, true); assert.equal(save.lattice.passives.length, slots + 1); assert.equal(fieldOn(save, BEASTMASTER.id), true);
  const hotel = openSave({ set: false }); startRide(hotel.save, hotel.m.id); damagePersistentMount(hotel.save, 1, { puncture: true }); assert.ok(mountById(hotel.save, hotel.m.id).recovery); assert.equal(beastmasterOffered(hotel.save), true);
  // a hunt mount is not a Triceratops
  const stag = openSave({ set: false, trike: false }).save; stableMount(stag, "briarStag"); assert.equal(beastmasterOffered(stag), false);
  assert.ok(m);
});

test("the rules: a share of the blow; at nothing it gets back up, still ridden, no fall counted; a punctured lung too", () => {
  const { save, m } = openSave(); startRide(save, m.id);
  const a = damagePersistentMount(save, 50, { beastmaster: true }); assert.equal(a.defeated, false); assert.ok(Math.abs(m.hp - (H - 50 * BEASTMASTER.share)) < 1e-9);
  const b = damagePersistentMount(save, H * 10, { beastmaster: true }); assert.equal(b.rallied, true); assert.equal(b.defeated, false); assert.equal(b.admitted, false);
  assert.equal(m.hp, BEASTMASTER.rally * H); assert.equal(m.defeats, 0); assert.equal(ridingMount(save)?.id, m.id, "still ridden");
  const c = damagePersistentMount(save, 1, { puncture: true, beastmaster: true }); assert.equal(c.rallied, true); assert.equal(c.puncture, true); assert.equal(m.recovery, null, "no Beast Hotel");
  // without it, as before: a fall, back to the stable at full; a puncture admits
  const o = openSave({ set: false }); startRide(o.save, o.m.id);
  const d = damagePersistentMount(o.save, H, {}); assert.equal(d.defeated, true); assert.equal(o.m.defeats, 1); assert.equal(ridingMount(o.save), null);
});

test("a long fight in the game: with Beastmaster the Triceratops never falls; without it, it falls and is taken to the Beast Hotel", () => {
  const w = world(); const on = fight(w.g, 120);
  assert.equal(on.dismounts, 0, "never set down"); assert.equal(on.riding, on.frames, "ridden every frame"); assert.ok(on.rallies >= 10, `got back up ${on.rallies} times`);
  assert.equal(w.m.defeats, 0); assert.equal(w.m.recovery, null); assert.ok(w.m.hp > 0);
  const o = world({ set: false }); const off = fight(o.g, 120);
  assert.ok(off.dismounts >= 1, "it falls"); assert.ok(off.riding < 30, `ridden only ${off.riding} frames`); assert.equal(o.m.defeats, 1, "one fall; nobody calls it back");
  // and called back each time it falls, three falls take it to the Beast Hotel
  for (let i = 0; i < 2; i++) { o.g.summonMount(o.m.id); fight(o.g, 10); }
  assert.ok(mountById(o.save, o.m.id).recovery, "admitted to the Beast Hotel");
});

test("a Bad Triceratops's puncture: with Beastmaster it shakes it off and stays ridden", () => {
  const { g, m, save } = world();
  g.triceratopsPuncture({ kind: "triceratops", triceratopsDisposition: "bad" });
  assert.equal(ridingMount(save)?.id, m.id); assert.equal(m.recovery, null); assert.match(g.message, /Beastmaster/);
  const o = world({ set: false }); o.g.triceratopsPuncture({ kind: "triceratops", triceratopsDisposition: "bad" });
  assert.ok(mountById(o.save, o.m.id).recovery); assert.equal(ridingMount(o.save), null);
});

test("it comes back for her: set down by something else, it returns once the way is clear; climbing down herself, it waits", () => {
  const { g, m, save } = world(); g.update(.05, idle, 1000); assert.equal(save.mounts.beastmaster.with, m.id, "remembered while ridden");
  // set down: something blocks the ride (water, a skiff, the glider, the robot...)
  let blocked = true; const real = g.mountBlock.bind(g); g.mountBlock = (q) => (blocked ? "Get out of the water first." : real(q));
  g.update(.05, idle, 1050); assert.equal(ridingMount(save), null, "set down");
  let t = 1100; for (let i = 0; i < 60; i++) g.update(.05, idle, (t += 50)); assert.equal(ridingMount(save), null, "not while it is blocked"); assert.equal(save.mounts.beastmaster.wait, 0);
  blocked = false; g.update(.05, idle, (t += 50)); assert.equal(ridingMount(save), null, "not at once");
  for (let i = 0; i < Math.ceil(BEASTMASTER.returnSeconds / .05) + 1; i++) g.update(.05, idle, (t += 50));
  assert.equal(ridingMount(save)?.id, m.id, "back on its back"); assert.match(g.message, /comes back for you/);
  // her own choice: hold Act to climb down, and it waits
  g.actMount(); assert.equal(ridingMount(save), null); assert.equal(save.mounts.beastmaster.with, null);
  for (let i = 0; i < 80; i++) g.update(.05, idle, (t += 50)); assert.equal(ridingMount(save), null, "it waits in the stable");
});

test("after her death it comes back for her where she wakes; without Beastmaster, she calls it herself", () => {
  const { g, m, save } = world(); g.update(.05, idle, 1000);
  g.player.hp = 0; g.update(.05, idle, 1050); assert.equal(ridingMount(save), null);
  g.recoverFromDeath(2000); g.map = flat(); g.enemies = []; Object.assign(g.player, { x: 10, y: 10 }); g.area = "overworld";
  let t = 2000; for (let i = 0; i < 60 && !ridingMount(save); i++) g.update(.05, idle, (t += 50));
  assert.equal(ridingMount(save)?.id, m.id, "it came back");
  const o = world({ set: false }); o.g.update(.05, idle, 1000); o.g.player.hp = 0; o.g.update(.05, idle, 1050); o.g.recoverFromDeath(2000); o.g.map = flat(); o.g.area = "overworld"; Object.assign(o.g.player, { x: 10, y: 10 });
  for (let i = 0; i < 60; i++) o.g.update(.05, idle, 2000 + i * 50); assert.equal(ridingMount(o.save), null);
});

test("clearing the passive forgets it; the record is additive, normalised, kept across a reload, and resumes its count exactly", () => {
  const { g, m, save } = world(); g.update(.05, idle, 1000);
  let blocked = true; const real = g.mountBlock.bind(g); g.mountBlock = (q) => (blocked ? "Land first." : real(q));
  g.update(.05, idle, 1050); blocked = false; for (let i = 0; i < 10; i++) g.update(.05, idle, 1100 + i * 50);
  const wait = save.mounts.beastmaster.wait; assert.ok(wait > 0 && wait < BEASTMASTER.returnSeconds, `mid-wait ${wait}`);
  save.mounts.beastmaster.extra = "kept"; m.hp = 77;
  const back = reload(save); assert.equal(back.version, 14); assert.equal(back.mounts.beastmaster.with, m.id); assert.ok(Math.abs(back.mounts.beastmaster.wait - wait) < 1e-9); assert.equal(back.mounts.beastmaster.extra, "kept");
  assert.equal(mountById(back, m.id).hp, 77, "its health resumes");
  const g2 = new Game(back, 0); g2.map = flat(); g2.enemies = []; Object.assign(g2.player, { x: 10, y: 10 }); g2.area = "overworld";
  const left = Math.ceil((BEASTMASTER.returnSeconds - wait) / .05); for (let i = 0; i < left - 1; i++) g2.update(.05, idle, 5000 + i * 50);
  assert.equal(ridingMount(back), null, "not before its time"); for (let i = 0; i < 2; i++) g2.update(.05, idle, 9000 + i * 50); assert.equal(ridingMount(back)?.id, m.id, "on time after the reload");
  // clearing the passive: forgotten
  g2.dismount(); back.mounts.beastmaster.with = m.id; back.lattice.passives = []; g2.update(.05, idle, 10000); assert.equal(back.mounts.beastmaster.with, null);
  // normalisation: junk is dropped, an absent record stays absent, a missing mount is forgotten
  const s = freshSave(); assert.equal("beastmaster" in ensureMounts(s), false, "a fresh save has none");
  s.mounts.beastmaster = "junk"; assert.equal("beastmaster" in ensureMounts(s), false);
  s.mounts.beastmaster = { with: "mount-404", wait: 99 }; ensureMounts(s); assert.deepEqual(s.mounts.beastmaster, { with: null, wait: BEASTMASTER.returnSeconds });
});
