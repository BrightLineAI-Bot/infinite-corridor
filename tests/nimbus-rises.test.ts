// The Nimbus rides over rises (Tim, 2026-12-26: "the Nimbus can just ride over it, similar to the Strider Rig... but it won't let
// you do the wall climb like the Strider Rig"; nimbus.ts NIMBUS.stepUp, nimbusStepUp; game.ts sets player.stepUp each frame;
// landscape.ts canStep; then "the Nimbus can do two levels, and it can help you get out of water"). Riding the cloud she rides up
// two levels without a jump (NIMBUS.stepUp; the Strider Rig stays at its one), on every move; anything taller still stops her, a jump
// adds nothing to it, steps down and falls are hers on foot, she never gets the rig's wall climb, and swimming it lifts her out onto
// a bank as high, never onto higher water. The rig itself is unchanged (tests/strider-rig.test.ts, tests/strider-wall-climb.test.ts
// run unchanged).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { NIMBUS, NIMBUS_WET, nimbusRiding, nimbusStepUp, nimbusStepNot, nimbusText } from '../src/nimbus.ts';
import { STRIDER_RIG } from '../src/strider-rig.ts';
import { elevationAt } from '../src/landscape.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const DT = 1000 / 60;
const inp = (x: number, y: number, jump = false) => { let j = jump; return { state: { x, y }, consume: (k: string) => (k === 'jump' && j ? ((j = false), true) : false), held: () => false, reset() {} }; };
function driver(g: any, t0 = 1000) {
  let t = t0; const step = (x = 0, y = 0, jump = false) => { t += DT; g.update(DT / 1000, inp(x, y, jump), t); g.enemies = []; };
  return { step, hold: (ms: number, x = 0, y = 0) => { for (let i = 0; i < ms / DT; i++) step(x, y); }, now: () => t };
}
// A plain open overworld section (as tests/strider-wall-climb.test.ts), reshaped by `build`; `nimbus`: found and worn (Lattice shut).
const reshape = (g: any, build: (t: any) => void) => {
  g.enemies = []; g.map.objects = []; g.map.enemySpawns = []; g.map.landscape = { version: 1, biome: 'plains', name: null };
  for (const t of g.map.tiles) { for (const k of ['structure', 'buildingId', 'environment', 'perch', 'pentagon', 'canopy', 'skyPlatform', 'towerAir', 'greatBuilding', 'wallSides', 'encSides', 'chasm', 'pit']) delete t[k]; Object.assign(t, { kind: 'grass', blocked: false, elev: 0, slope: false, landscape: 'plains' }); build(t); }
};
function plain(build: (t: any) => void = () => {}, { nimbus = true, grip = false, rig = false, swim = false } = {}) {
  const s: any = freshSave(); s.seed = 'NIMBUS-RISES'; if (swim) s.capabilities = { ...(s.capabilities || {}), swim: true };
  if (nimbus) s.nimbus = { v: 2, owned: true, worn: true, handed: false, find: null };
  if (grip) { s.echoes.owned.wildStego = true; s.echoes.equipped = ['wildStego']; }
  if (rig) { s.consumables.striderRig = 1; s.striderRig = { v: 1, unlocked: true, riding: true, dodges: 0, plate: 1, find: null }; }
  Object.assign(s.session, { area: 'overworld', rx: 5, ry: 5, x: 16, y: 16 });
  const g: any = new Game(s, 0); reshape(g, build);
  Object.assign(g.player, { x: 10, y: 15, hp: 400, maxHp: 400, stamina: 999 }); s.maxHp = 400; s.maxStamina = 999;
  return { s, g, d: driver(g) };
}
const level = (g: any) => elevationAt(g.map, 32, g.player.x, g.player.y);
// a rise of `first` levels at x 13, and `second` more at x 16
const rises = (first: number, second = first) => (t: any) => { if (t.x >= 13) t.elev = first; if (t.x >= 16) t.elev = first + second; };

test('its own number: the Nimbus rides up two levels, the Strider Rig stays at one; the text says so', () => {
  assert.equal(NIMBUS.stepUp, 2); assert.equal(STRIDER_RIG.climb, 1, 'the rig unchanged');
  const t = nimbusText(); assert.ok(t.includes('rides up a rise up to 2 levels high without a jump'), t); assert.ok(t.includes('out of the water onto a bank')); assert.ok(t.includes('never up a wall')); assert.ok(t.includes('changes nothing else'));
});

test('riding the Nimbus she rides up one- and two-level rises without a jump, smoothly, and a three-level rise stops her; on foot the first stops her', () => {
  for (const first of [1, 2]) {
    const on = plain(rises(first, 3)), off = plain(rises(first, 3), { nimbus: false });
    assert.equal(nimbusRiding(on.g), true);
    const xs: number[] = []; for (let i = 0; i < 150; i++) { on.d.step(1, 0); xs.push(on.g.player.x); } off.d.hold(2500, 1, 0);
    assert.equal(on.g.player.stepUp, NIMBUS.stepUp, 'the step is set while she rides'); assert.equal(off.g.player.stepUp || 0, 0, 'none on foot');
    assert.ok(off.g.player.x < 12.5, `on foot the ${first}-level ledge stops her (${off.g.player.x})`);
    assert.ok(on.g.player.x > 13.2 && on.g.player.x < 15.55, `riding she rides up ${first} level(s) and the three-level rise stops her (${on.g.player.x})`); assert.equal(level(on.g), first);
    // smooth: no stall at the rise (every frame until the next rise moves her on at about the flat pace)
    const flat = plain(); for (let i = 0; i < 20; i++) flat.d.step(1, 0); const pace = (flat.g.player.x - 10) / 20;
    const upTo = xs.findIndex((x) => x > 14.8); assert.ok(upTo > 0);
    for (let i = 1; i <= upTo; i++) assert.ok(xs[i] - xs[i - 1] > pace * .8, `${first}: frame ${i}: moved ${xs[i] - xs[i - 1]} (flat ${pace})`);
    assert.ok(!on.g.fall, 'no fall');
  }
});

test('three- and four-level rises stop her even with a jump; one- and two-level stairs carry her all the way up', () => {
  for (const h of [3, 4]) { const { g, d } = plain(rises(h)); d.hold(1500, 1, 0); assert.ok(g.player.x < 12.5, `${h} levels: stopped walking (${g.player.x})`);
    d.step(1, 0, true); d.hold(1500, 1, 0); assert.ok(g.player.x < 12.5 && level(g) === 0, `${h} levels: stopped jumping (${g.player.x})`); assert.match(String(g.message), /Too high to climb/); }
  const stairs = plain((t) => { t.elev = Math.max(0, Math.min(5, t.x - 11)); }); stairs.d.hold(2500, 1, 0); assert.ok(level(stairs.g) >= 4, `up the stairs (${level(stairs.g)}, x ${stairs.g.player.x})`); assert.ok(!stairs.g.fall);
  const steep = plain((t) => { t.elev = Math.max(0, Math.min(8, 2 * (t.x - 11))); }); steep.d.hold(2500, 1, 0); assert.ok(level(steep.g) >= 6, `up two-level stairs (${level(steep.g)})`); assert.ok(!steep.g.fall);
  const foot = plain((t) => { t.elev = Math.max(0, Math.min(5, t.x - 11)); }, { nimbus: false }); foot.d.hold(2500, 1, 0); assert.equal(level(foot.g), 0, 'on foot the stairs need jumps');
});

test('a dodge rides up a two-level rise, never three', () => {
  const dodge = (first: number) => { const { g, d } = plain(rises(first, 0)); g.player.x = 12; let t = d.now(); const press = { state: { x: 1, y: 0 }, consume: (k: string) => k === 'dodge', held: () => false, reset() {} };
    t += DT; g.update(DT / 1000, press, t); for (let i = 0; i < 30; i++) { t += DT; g.update(DT / 1000, inp(0, 0), t); } return { x: g.player.x, lv: level(g) }; };
  const two = dodge(2), three = dodge(3); assert.ok(two.x > 13.2 && two.lv === 2, `two levels (${two.x})`); assert.ok(three.x < 12.6 && three.lv === 0, `three levels (${three.x})`);
});

test('steps down are hers on foot: a one-level step down is a step, a tall drop falls and hurts the same as on foot', () => {
  const down = (t: any) => { t.elev = t.x < 13 ? 4 : t.x < 15 ? 3 : 0; };
  const run = (nimbus: boolean) => { const { g, d } = plain(down, { nimbus }); g.player.x = 11; let fell = false, minHp = g.player.hp; for (let i = 0; i < 240; i++) { d.step(i < 140 ? 1 : 0, 0); if (g.fall) fell = true; minHp = Math.min(minHp, g.player.hp); } return { g, fell, lost: 400 - minHp }; };
  const n = run(true), f = run(false);
  assert.equal(level(n.g), 0, 'riding she came down'); assert.equal(level(f.g), 0, 'on foot too');
  assert.equal(n.fell, f.fell, 'the same fall'); assert.ok(n.fell, 'the three-level drop is a fall'); assert.ok(f.lost > 0, `the drop hurts on foot (${f.lost})`); assert.equal(n.lost, f.lost, `and the same riding (${n.lost} / ${f.lost})`);
  // a one-level step down alone is no fall, riding or not
  for (const nimbus of [true, false]) { const { g, d } = plain((t) => { t.elev = t.x < 13 ? 1 : 0; }, { nimbus }); g.player.x = 11.5; for (let i = 0; i < 60; i++) d.step(1, 0); assert.equal(level(g), 0); assert.equal(g.player.hp, 400, `no harm (${nimbus})`); }
});

test('no wall climb and no cling of its own: with Stegosaur\'s Grip a jump into a tall wall is the Grip\'s on-foot cling, never the rig\'s climb', () => {
  const { g, d } = plain(rises(9, 0), { grip: true }); g.player.x = 11.5;
  assert.equal(g.rigClimbReady(d.now()), false, 'the rig\'s climb is the rig\'s');
  d.step(1, 0, true); let climbed = false; for (let i = 0; i < 120; i++) { d.step(1, 0); if (g.wallCling?.climb) climbed = true; } d.hold(800, 0, -1);
  assert.equal(climbed, false, 'never the rig\'s climb'); assert.ok(level(g) === 0 && g.player.x < 13, 'and not up the wall');
  const bare = plain(rises(9, 0)); bare.g.player.x = 11.5; bare.d.step(1, 0, true); for (let i = 0; i < 60; i++) bare.d.step(1, 0); assert.equal(bare.g.wallCling, null, 'without the Grip no cling at all');
  // the same as on foot with the Grip
  const foot = plain(rises(9, 0), { grip: true, nimbus: false }); foot.g.player.x = 11.5; foot.d.step(1, 0, true); let footCling = false; for (let i = 0; i < 120; i++) { foot.d.step(1, 0); if (foot.g.wallCling) footCling = true; }
  const nim = plain(rises(9, 0), { grip: true }); nim.g.player.x = 11.5; nim.d.step(1, 0, true); let nimCling = false; for (let i = 0; i < 120; i++) { nim.d.step(1, 0); if (nim.g.wallCling) nimCling = true; }
  assert.equal(nimCling, footCling, 'the Grip\'s cling is as on foot');
});

test('only while she rides the cloud: mounted, set aside, dead or on the rig it gives nothing of its own; the rig keeps its own step', () => {
  const { g } = plain(); assert.equal(nimbusStepUp(g), NIMBUS.stepUp);
  g.swimming = true; assert.equal(nimbusStepUp(g), NIMBUS.stepUp, 'swimming: it lifts her out'); assert.equal(nimbusStepNot(g), NIMBUS_WET, 'but never onto water'); g.swimming = false; assert.equal(nimbusStepNot(g), null);
  g.mountRide = () => ({ beast: 'x' }); assert.equal(nimbusStepUp(g), 0, 'mounted'); delete g.mountRide;
  g.save.nimbus.worn = false; const d = driver(g); d.step(); assert.equal(g.player.stepUp, 0, 'set aside: nothing');
  const r = plain(rises(1, 2), { rig: true }); assert.equal(r.g.player.stepUpNot ?? null, null); assert.equal(nimbusStepUp(r.g), 0, 'on the rig the cloud gives nothing'); r.d.hold(2500, 1, 0); assert.equal(r.g.player.stepUp, STRIDER_RIG.climb, 'the rig\'s own');
  assert.ok(r.g.player.x > 13.2 && r.g.player.x < 15.55, `the rig steps one level and two stop it, as before (${r.g.player.x})`);
  const r2 = plain(rises(2, 0), { rig: true }); r2.d.hold(2000, 1, 0); assert.ok(r2.g.player.x < 12.5, `two levels stop the rig even with the Nimbus held (${r2.g.player.x})`);
  const dead = plain(); dead.g.player.hp = 0; assert.equal(nimbusStepUp(dead.g), 0, 'dead: nothing');
});

test('exact resume while riding over a rise: saved mid-way and reloaded, she carries on as if never stopped', () => {
  const a = plain(rises(2, 3)), b = plain(rises(2, 3));
  for (let i = 0; i < 66; i++) { a.d.step(1, 0); b.d.step(1, 0); }
  assert.ok(a.g.player.x > 12.4 && a.g.player.x < 13.6, `at the rise (${a.g.player.x})`);
  const now = a.d.now(); a.g.snapshotArea(false); const saved: any = deserializeSave(serializeSave(a.g.exportSnapshot(now)));
  assert.equal(saved.version, 14); assert.equal(migrateSave(structuredClone(saved)).nimbus.owned, true);
  const r: any = new Game(saved, now); reshape(r, rises(2, 3));
  assert.ok(Math.abs(r.player.x - a.g.player.x) < 1e-9 && Math.abs(r.player.y - a.g.player.y) < 1e-9, 'the same place');
  assert.equal(nimbusRiding(r), true, 'still riding');
  const rd = driver(r, now); for (let i = 0; i < 60; i++) { rd.step(1, 0); b.d.step(1, 0); }
  assert.ok(Math.abs(r.player.x - b.g.player.x) < 1e-6, `the same path (${r.player.x} / ${b.g.player.x})`); assert.equal(level(r), level(b.g)); assert.equal(level(r), 2, 'up on the rise');
  assert.equal(r.player.stepUp, NIMBUS.stepUp);
});

test('leaving water: swimming on the Nimbus she climbs out onto a one- or two-level bank, never three, never onto higher water; on foot each needs more', () => {
  const lake = (bank: number, wet = false) => (t: any) => { if (t.x < 13) t.kind = 'lakeWater'; else { t.elev = bank; if (wet && t.x < 16) t.kind = 'lakeWater'; } };
  const swimOut = (bank: number, nimbus = true, wet = false, swim = true) => { const { g, d } = plain(lake(bank, wet), { nimbus, swim }); let swam = false; for (let i = 0; i < 200; i++) { d.step(1, 0); if (g.swimming) swam = true; } return { g, swam }; };
  for (const bank of [1, 2]) { const { g, swam } = swimOut(bank); assert.ok(swam, 'she swam'); assert.ok(g.player.x > 14 && level(g) === bank, `out onto a ${bank}-level bank (${g.player.x})`); assert.equal(g.swimming, false, 'and out of the water'); }
  { const { g } = swimOut(3); assert.ok(g.player.x < 13 && level(g) === 0, `a three-level bank stops her (${g.player.x})`); }
  for (const bank of [1, 2]) { const { g } = swimOut(bank, false); assert.ok(g.player.x < 13 && level(g) === 0, `on foot a ${bank}-level bank needs a jump or more (${g.player.x})`); }
  { const { g } = swimOut(1, true, true); assert.ok(g.player.x < 13, `never up onto higher water (${g.player.x})`); }
  // no swimming of her own: the deep water is as it was (she is lost beneath it, the cloud or not)
  for (const nimbus of [true, false]) { const { g } = plain(lake(1), { nimbus }); g.player.x = 10; const d = driver(g); for (let i = 0; i < 120; i++) d.step(-1, 0); assert.match(String(g.message), /Lost beneath the water/, `drowned (${nimbus})`); }
});
