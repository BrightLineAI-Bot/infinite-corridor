// The Nimbus set in a Transit Lattice slot is ridden exactly as if worn (Tim, 2026-12-27: "I have it in my Transit Lattice, and it's
// not activated... I can't see it"). Built from a fresh save in the state of his report: the Lattice open, the Nimbus found and
// handed over (`worn` false), `field:nimbus` set among other passives, the Ascetic's Headdress as primary. On foot she rides it: it
// is active, both views draw it, and she rides up a two-level rise. In the robot (his save had the power armor up) it gives way, as
// Tim set on 2026-12-19 ("mounts override it"), and now says so on its cards and when the robot unfolds; folded away, she rides.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { ensureLattice, latticeOpen } from '../src/transit-lattice.ts';
import { NIMBUS, NIMBUS_WORDS, nimbusHeld, nimbusRiding, nimbusStepUp, nimbusLift, nimbusAside, nimbusWhyNot } from '../src/nimbus.ts';
import { drawNimbusStd, drawNimbusGround } from '../src/nimbus-view.ts';
import { asceticItem } from '../src/ascetic-headdress.ts';
import { APERTURE_BANDS } from '../src/items.ts';
import { elevationAt } from '../src/landscape.ts';

const DT = 1000 / 60;
const inp = (x: number, y: number) => ({ state: { x, y }, consume: () => false, held: () => false, reset() {} });
function latticeSave({ robot = false } = {}) {
  const s: any = freshSave(); s.seed = 'NIMBUS-LATTICE-ACTIVE';
  s.perception.aperture = APERTURE_BANDS[APERTURE_BANDS.length - 1].threshold; s.farArray = { ...(s.farArray || {}), listeners: 1, gate: 10 }; ensureLattice(s);
  s.lattice.extra = { ...(s.lattice.extra || {}), passive: 3 };
  s.lattice.passives = ['field:double-major', 'field:wandering-stars', 'field:viscera-spikes', 'field:rapid-reload', NIMBUS.key];
  s.nimbus = { v: 2, owned: true, worn: false, handed: true, find: null, quest: { granted: true, told: true } };
  s.equipment.primary = asceticItem(s);
  if (robot) s.mech = { ...(s.mech || {}), built: true, active: true, mode: 'robot', empowered: true, burnIn: 999, plate: 100, fuel: 3, cooldown: 0 };
  Object.assign(s.session, { area: 'overworld', rx: 5, ry: 5, x: 16, y: 16 });
  return s;
}
function plainGame(s: any) {
  const g: any = new Game(s, 0); g.paused = false;
  g.enemies = []; g.map.objects = []; g.map.enemySpawns = []; g.map.landscape = { version: 1, biome: 'plains', name: null };
  for (const t of g.map.tiles) { for (const k of ['structure', 'buildingId', 'environment', 'perch', 'pentagon', 'canopy', 'skyPlatform', 'towerAir', 'greatBuilding', 'wallSides', 'encSides', 'chasm', 'pit']) delete t[k]; Object.assign(t, { kind: 'grass', blocked: false, elev: t.x >= 13 ? 2 : 0, slope: false, landscape: 'plains' }); }
  Object.assign(g.player, { x: 10, y: 15, hp: 400, maxHp: 400, stamina: 999 }); s.maxHp = 400; s.maxStamina = 999;
  let t = 1000; const step = (x = 0, y = 0) => { t += DT; g.update(DT / 1000, inp(x, y), t); g.enemies = []; };
  return { g, step, now: () => t };
}
const level = (g: any) => elevationAt(g.map, 32, g.player.x, g.player.y);
const rec = (): any => { let calls = 0; const r: any = new Proxy({ calls: () => calls }, { get: (o: any, k) => k in o ? o[k] : () => { calls++; }, set: (o: any, k, v) => { o[k] = v; return true; } }); return r; };

test('in a Lattice slot (worn false, handed, Headdress primary) the Nimbus is active, drawn in both views and rides up two levels', () => {
  const s = latticeSave(); assert.ok(latticeOpen(s)); assert.equal(s.nimbus.worn, false);
  const { g, step, now } = plainGame(s);
  assert.ok(nimbusHeld(g.save), 'held through the Lattice slot'); assert.equal(nimbusAside(g), ''); assert.equal(nimbusWhyNot(g), '');
  for (let i = 0; i < 5; i++) step();
  assert.equal(nimbusRiding(g), true, 'active'); assert.equal(nimbusStepUp(g), NIMBUS.stepUp); assert.equal(g.player.stepUp, NIMBUS.stepUp, 'the frame sets her step');
  assert.ok(nimbusLift(g, now()) > 0, 'she stands on it'); assert.equal(g.nimbus?.riding, true, 'Close View draws the lifted cloud (drawNimbus reads riding)');
  const ctx = rec(); assert.equal(drawNimbusStd(ctx, g, 40, now(), (g.player.y + .82) * 40, 0), true, 'Standard View draws it'); drawNimbusGround(ctx, g, (q: any) => [q.x * 40, q.y * 40], 40, now(), 0); assert.ok(ctx.calls() > 10);
  assert.equal(level(g), 0); for (let i = 0; i < 90 && g.player.x < 15; i++) step(1, 0);
  assert.ok(g.player.x >= 14, `rode up the 2-level rise (x ${g.player.x.toFixed(2)})`); assert.equal(level(g), 2);
});

test('the power armor carries the Nimbus (2026-12-27); the plain robot gives way and says why; folded away she rides it; unfolding says so', () => {
  const s = latticeSave({ robot: true }); const { g, step } = plainGame(s);
  assert.ok(g.mechUp(), 'the power armor is up'); assert.ok(nimbusHeld(g.save));
  for (let i = 0; i < 5; i++) step();
  assert.equal(nimbusRiding(g), true, 'in the power armor she rides it (Tim, 2026-12-27)'); assert.equal(g.player.stepUp, NIMBUS.stepUp); assert.equal(nimbusAside(g), ''); assert.equal(nimbusWhyNot(g), '');
  assert.equal(drawNimbusStd(rec(), g, 40, 2000, 0, 0), true, 'drawn under the suit');
  s.mech.empowered = false; step(); assert.equal(nimbusRiding(g), false, 'the plain robot overrides it (Tim, 2026-12-19)'); assert.equal(g.player.stepUp, 0); assert.equal(nimbusAside(g), 'robot'); assert.equal(nimbusWhyNot(g), NIMBUS_WORDS.aside.robot);
  assert.equal(drawNimbusStd(rec(), g, 40, 2000, 0, 0), false);
  s.mech.active = false; step(); assert.equal(nimbusRiding(g), true, 'folded away: she rides'); assert.equal(g.player.stepUp, NIMBUS.stepUp); assert.equal(nimbusWhyNot(g), '');
  assert.ok(g.toggleMech(), 'the robot unfolds'); assert.ok(g.message.includes(NIMBUS_WORDS.unfolds), g.message); assert.equal(nimbusRiding(g), false);
  // without the Nimbus the robot's own line is unchanged
  const t: any = latticeSave(); t.lattice.passives = t.lattice.passives.filter((k: string) => k !== NIMBUS.key); t.mech = { ...(t.mech || {}), built: true, active: false, mode: 'robot', empowered: false, plate: 100, fuel: 3, cooldown: 0 }; const h = plainGame(t).g; assert.equal(nimbusHeld(h.save), false);
  assert.ok(h.toggleMech()); assert.equal(h.message, 'The robot unfolds around you. Hold Jump in the air to boost.'); assert.equal(nimbusWhyNot(h), '');
});

test('every reason the Nimbus gives way has its line', () => {
  for (const k of ['suit', 'robot', 'drone', 'mount', 'rig', 'boat', 'glide', 'dive', 'mire']) assert.ok(typeof NIMBUS_WORDS.aside[k] === 'string' && NIMBUS_WORDS.aside[k].length > 10, k);
  assert.equal(nimbusAside(null), 'off'); assert.equal(nimbusWhyNot(null), '');
});
