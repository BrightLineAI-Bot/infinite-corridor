// Tim, 2026-12-26 ("for the Triceratops... you have to go back through the Beast Hotel all the time. So he takes a share of your
// healing"): while the Wayfarer rides the persistent Triceratops, a potion, the Skull Clamp's Mending Refrain, Ember Mend, the
// hatchling's heal and a Rune Well's pulse also mend the mount by MOUNT_HEAL.share of what she received, as fractions of each one's
// maximum health. A mount in the stable (not ridden) or at the Beast Hotel is never healed; the stable's full heal is unchanged; a
// reload resumes exactly with no second heal.
import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.ts";
import { freshSave } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { MOUNT_HEAL, TRICERATOPS_RIDE, shareMountHeal, stableMount, startRide, stopRide, ridingMount, mountById, damagePersistentMount, retrieveBeast } from "../src/beast-mounts.ts";
import { POTIONS, potionHeal } from "../src/potions.ts";
import { ALT_UNLOCK_TIER, BRANCHES, tickConstellation, toggleAlt, altOn } from "../src/constellation.ts";
import { APERTURE_BANDS } from "../src/items.ts";
import { RUNE_WELLS, dungeonFloorsTick } from "../src/dungeon-floors.ts";

const H = TRICERATOPS_RIDE.health;
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);
const flat = () => ({ width: 32, height: 32, exits: { west: 16, east: 16, north: 16, south: 16 }, tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: "savannaGrass", elev: 0, blocked: false })), objects: [], enemySpawns: [] });
function world({ ride = true, level = 30 } = {}) {
  const save = freshSave(); save.seed = "MOUNT-HEAL"; save.level = level;
  const g = new Game(save, 0); g.map = flat(); g.enemies = []; g.builds = []; g.projectiles = [];
  Object.assign(g.player, { x: 10, y: 10, facing: "right", stamina: 100 });
  const m = stableMount(save, "triceratops", { triceratopsDisposition: "good" }).mount; if (ride) startRide(save, m.id);
  return { g, m, save };
}
const potionPad = (t) => ({ state: { x: 0, y: 0 }, consume: (k) => k === "potion" && t.once && !(t.once = false), held: () => false });
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };

test("the share is a data-table half, taken as fractions of each one's maximum health, and capped at full", () => {
  assert.equal(MOUNT_HEAL.share, .5);
  const save = freshSave(), m = stableMount(save, "triceratops").mount; startRide(save, m.id);
  m.hp = 60;
  close(shareMountHeal(save, 60, 200), .5 * .3 * H, "30% of her health heals 15% of the Triceratops'"); close(m.hp, 60 + .15 * H, "applied");
  m.hp = H - 5; assert.equal(shareMountHeal(save, 200, 200), 5, "never past full"); assert.equal(m.hp, H);
  assert.equal(shareMountHeal(save, 50, 200), 0, "full health takes nothing");
  m.hp = 10; close(shareMountHeal(save, 999, 200), .5 * H, "a heal larger than her maximum counts as a whole one");
  assert.equal(shareMountHeal(save, 0, 200), 0); assert.equal(shareMountHeal(save, -5, 200), 0); assert.equal(shareMountHeal(save, 10, 0), 0);
  assert.equal(m.defeats, 0, "a heal never touches defeats");
});

test("only the ridden persistent mount takes a share: a stabled one, a Beast Hotel patient and a hunt mount never do", () => {
  const save = freshSave(), m = stableMount(save, "triceratops").mount; m.hp = 50;
  assert.equal(shareMountHeal(save, 100, 200), 0, "dismounted: she is in the stable, not in the world"); assert.equal(m.hp, 50);
  startRide(save, m.id); stopRide(save); assert.equal(shareMountHeal(save, 100, 200), 0);
  const stag = stableMount(save, "briarStag").mount; startRide(save, stag.id);
  assert.equal(shareMountHeal(save, 100, 200), 0, "hunt mounts carry riding life, not health"); assert.equal(stag.hp, undefined);
  stopRide(save); startRide(save, m.id); damagePersistentMount(save, 1, { puncture: true, home: "0,0", location: "world:0,0" });
  assert.ok(m.recovery); assert.equal(ridingMount(save), null); m.hp = 50;
  assert.equal(shareMountHeal(save, 100, 200), 0, "at the Beast Hotel"); assert.equal(m.recovery.progress, 0, "recovery is not shortened");
});

test("a mount knocked to 0 is down and back in the stable at full (as before): a later heal finds no ridden mount", () => {
  const save = freshSave(), m = stableMount(save, "triceratops").mount; startRide(save, m.id);
  const r = damagePersistentMount(save, H + 50, { location: "world:0,0" });
  assert.equal(r.defeated, true); assert.equal(r.admitted, false); assert.equal(m.defeats, 1);
  assert.equal(ridingMount(save), null, "downed gets the Wayfarer off"); assert.equal(m.hp, H, "the stable's full heal is unchanged");
  assert.equal(shareMountHeal(save, 100, 200), 0); assert.equal(m.defeats, 1, "no heal clears a defeat");
  // the third defeat goes to the Beast Hotel; retrieval still restores full health
  for (let i = 0; i < 2; i++) { startRide(save, m.id); damagePersistentMount(save, H, { location: `world:${i},1` }); }
  assert.ok(m.recovery); m.recovery.encounterComplete = true; assert.equal(retrieveBeast(save, m.id)?.hp, H); assert.equal(m.defeats, 0);
});

test("a potion drunk while riding heals the Triceratops by the share, says so, and every tier counts", () => {
  for (const id of Object.keys(POTIONS)) {
    const { g, m, save } = world(), max = save.maxHp; assert.ok(max >= 160, `max ${max}`);
    save.consumables[id] = 1; save.potionChoice = id; g.player.hp = 20; m.hp = 40;
    assert.equal(g.drinkPotion(1000), true, `${id}: drunk (the Potion button's path)`);
    const healed = Math.min(max, 20 + potionHeal(id, max)) - 20;
    assert.equal(g.player.hp, 20 + healed, `${id}: the Wayfarer's heal is unchanged`);
    close(m.hp, Math.min(H, 40 + MOUNT_HEAL.share * healed / max * H), id);
    assert.match(g.message, /shares it: \d+ health/, id);
  }
});

test("a potion drunk dismounted heals only the Wayfarer; at full health it is refused and the mount is untouched", () => {
  const { g, m, save } = world({ ride: false }); save.consumables.restorativeDraught = 2; m.hp = 40; g.player.hp = 20;
  g.update(.016, potionPad({ once: true }), 1000); assert.equal(g.player.hp, 50); assert.equal(m.hp, 40, "in the stable: no share");
  assert.doesNotMatch(g.message, /shares/);
  const r = world(); r.save.consumables.restorativeDraught = 1; r.m.hp = 40; r.g.player.hp = r.save.maxHp;
  r.g.update(.016, potionPad({ once: true }), 1000); assert.equal(r.m.hp, 40, "full: nothing drunk"); assert.equal(r.save.consumables.restorativeDraught, 1);
  // nearly full: the share is of what she actually received
  const n = world(); n.save.consumables.highPotion = 1; n.save.potionChoice = "highPotion"; n.m.hp = 40; n.g.player.hp = n.save.maxHp - 10;
  n.g.update(.016, potionPad({ once: true }), 1000); close(n.m.hp, 40 + .5 * 10 / n.save.maxHp * H, "ten points received");
});

test("healing refrains and skills share: the Mending Refrain's burst does, its slow heal does not; Ember Mend does", () => {
  const { g, m, save } = world(), max = save.maxHp; m.hp = 40; g.player.hp = 20;
  const got = g.clampHeal(.08, 1000); close(got, .08 * max, "the burst"); close(m.hp, 40 + .5 * .08 * H, "the mount's share");
  const before = m.hp; g.clampHeal(.01, 1100, true); assert.equal(m.hp, before, "the slow heal while it sounds is regeneration, left out");
  // Ember Mend (constellation.ts ALT_PASSIVES.colossus) over Ember Form
  const e = world(); e.save.perception.aperture = APERTURE_BANDS[ALT_UNLOCK_TIER].threshold;
  for (const [k, b] of Object.entries(BRANCHES)) { e.save.magicSkills.learned[b.active] = 5; e.save.constellation.mods[b.mod.id] = true; e.save.constellation.caps[k] = b.caps[0].id; e.save.constellation.caps2[k] = b.caps[1].id; }
  toggleAlt(e.save, "colossus"); assert.equal(altOn(e.save, "colossus"), true, "Ember Mend on");
  e.save.magicSkills.active = { id: "ember-form", rank: 1, remaining: 5 }; e.m.hp = 40; e.g.player.hp = 20;
  let t = 1000; for (let i = 0; i < 100; i++) { const was = e.g.player.hp; tickConstellation(e.g, .05, t += 50); assert.ok(e.g.player.hp >= was); }
  const gained = e.g.player.hp - 20; assert.ok(gained >= 1, `Ember Mend healed ${gained}`);
  close(e.m.hp, 40 + .5 * gained / e.save.maxHp * H, "the mount shares Ember Mend");
});

test("the baby hatchling's heal, out beside a ridden Triceratops, shares too", () => {
  const { g, m, save } = world(), h = save.mounts.hatchling; Object.assign(h, { owned: true, xp: 0, form: "baby" }); Object.assign(h.quest, { state: "rescued", rx: 3, ry: 0 });
  g.sendHatchlingOut(); assert.ok(h.out); m.hp = 40; g.player.hp = 40;
  let t = 1000, heals = 0; for (; t < 20000 && !heals; t += 50) { const was = g.player.hp, hp0 = m.hp; g.update(.05, idle, t); if (g.player.hp > was + 5) { heals++; close(m.hp - hp0, .5 * (g.player.hp - was) / save.maxHp * H, "the hatchling's heal shared"); } }
  assert.equal(heals, 1, "he healed her"); assert.equal(ridingMount(save)?.id, m.id);
});

test("a Rune Well's pulse that steadies the Wayfarer shares with the ridden Triceratops (dungeon-floors.ts)", () => {
  const save = freshSave(); save.maxHp = 200; const m = stableMount(save, "triceratops").mount; startRide(save, m.id); m.hp = 40;
  save.dungeonFloors = { v: 1, sites: { w: { k: "wells", c: [RUNE_WELLS.charges], paid: [1] } } };
  const R = { plan: { kind: "wells", id: "w", wells: [{ x: 5, y: 5 }] }, pending: 0, rest: [0], pulses: new Float64Array(RUNE_WELLS.pulse.pool * 3), pulseNext: 0 };
  const player = { x: 5, y: 6, hp: 20 }, g = { save, player, enemies: [], map: { _floor: R }, shareMountHeal(n) { return shareMountHeal(save, n, save.maxHp); } };
  dungeonFloorsTick(g, 1000); const got = player.hp - 20; assert.ok(got > 0, `steadied ${got}`); assert.equal(got, Math.round(200 * RUNE_WELLS.pulse.heal));
  close(m.hp, 40 + .5 * got / 200 * H, "the well's heal shared");
});

test("lifesteal and per-dodge heals are left out: they never reach the mount", () => {
  const { g, m } = world(); m.hp = 40; g.player.hp = 20;
  g.grantHitHeal?.(5, 1000); g.player.hp += 3; // a hit heal and a plain hp change: neither calls the share
  g.update(.016, idle, 1000); assert.equal(m.hp, 40);
});

test("a mount heal rises as a green number when damage numbers are on, bounded by the cap", () => {
  const { g, m } = world(); g.damageNumbers = true; m.hp = 10;
  for (let i = 0; i < 80; i++) { g.player.hp = 20; m.hp = 10; g.clampHeal(.08, 1000 + i); }
  const mends = g.damageFloaters.filter((f) => f.kind === "mend"); assert.ok(mends.length >= 1); assert.match(mends[0].text, /^\+\d+$/);
  assert.ok(g.damageFloaters.length <= 48);
  const off = world(); off.g.damageNumbers = false; off.m.hp = 10; off.g.player.hp = 20; off.g.clampHeal(.08, 1000); assert.equal((off.g.damageFloaters || []).length, 0);
});

test("exact resume: a save just after the heal reloads with the same mount health and ride, and never heals twice", () => {
  const { g, m, save } = world(); save.consumables.maxPotion = 1; save.potionChoice = "maxPotion"; g.player.hp = 20; m.hp = 40;
  g.update(.016, potionPad({ once: true }), 1000); const after = m.hp; assert.ok(after > 40);
  g.sync?.(); const back = deserializeSave(serializeSave(g.save));
  assert.equal(back.version, 14); assert.equal(back.mounts.riding, m.id); assert.equal(mountById(back, m.id).hp, after); assert.equal(back.consumables.maxPotion, 0);
  const g2 = new Game(back, 0); g2.map = flat(); g2.enemies = []; g2.builds = []; g2.projectiles = [];
  for (let t = 2000; t < 3000; t += 50) g2.update(.05, idle, t);
  assert.equal(mountById(g2.save, m.id).hp, after, "nothing pending: no second heal on reload"); assert.equal(ridingMount(g2.save)?.id, m.id);
});
