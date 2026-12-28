// Water seams (Tim, 2026-12-28, in the power armor: "I can't transition between the different waters... if I enter it from land...
// but I can't enter it from other water sources. It becomes a barrier"). The robot's voyage (boats.ts mechSub) sails as a skiff,
// and a skiff never sails a river, so from the lake the river was a wall. Now the robot unseals and wades on (boats.ts ROBOT_WADE),
// seals again on sailable water, and a real rise between waters still holds; a plain skiff keeps its rule; swimming was never barred.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, footprintWadeable } from '../src/game.ts';
import { aboard, BOAT, ensureBoatState, ROBOT_WADE } from '../src/boats.ts';
import { setEmpowered, mechEmpowered } from '../src/vehicle-gates.ts';

const move = (x, y) => ({ state: { x, y }, consume: () => false, held: () => false });
// x < 6 ash | 6..13 lakeWater | 14..19 river (blocked, as generated) | 20..25 lakeWater | x >= 26 ash. `riverElev` lifts the river.
function seams({ robot = true, empowered = false, riverElev = 0, swim = false } = {}) {
  const s = freshSave(); s.seed = 'SEAM'; s.perception.aperture = 3255; s.farArray = { listeners: 3, gate: 3 }; s.consumables.submersible = 1; s.capabilities = { ...(s.capabilities || {}), swim };
  s.boat = { owned: true, hull: BOAT.maxHull, aboard: false, home: { rx: 0, ry: 0, x: 5, y: 5 }, moored: { rx: 0, ry: 0, x: 5, y: 5 } }; ensureBoatState(s);
  const g: any = new Game(s, 0); g.rx = 3; g.ry = 3; g.loadArea('overworld'); g.enemies = [];
  if (robot) { assert.equal(g.useConsumable('submersible', 0), true, g.message); assert.ok(g.mechUp()); if (empowered) { s.materials.cinderIron = 99; assert.equal(setEmpowered(s, true).ok, true); assert.ok(mechEmpowered(s)); } }
  const kind = (x) => x < 6 || x >= 26 ? 'ash' : x >= 14 && x < 20 ? 'river' : 'lakeWater';
  g.map.tiles = g.map.tiles.map((t) => { const k = kind(t.x); return { ...t, kind: k, blocked: k === 'river', structure: null, buildingId: null, environment: k === 'river' ? 'river' : null, elev: k === 'river' ? riverElev : 0, slope: false }; });
  g.map.objects = []; g.map.exits = { west: 16, east: 16, north: 16, south: 16 }; Object.assign(g.player, { x: 4, y: 16, hp: 100 }); s.maxHp = 100;
  return { s, g };
}
const col = (g) => Math.floor(g.player.x + .5);
function drive(g, dx, until, t, n = 200) { for (let i = 0; i < n && !until(); i++) { t.v += 50; g.update(.05, move(dx, 0), t.v); } }

test('footprintWadeable: all water, at least one tile a skiff refuses, never a building', () => {
  const { g } = seams({ robot: false }); const M = g.map;
  assert.equal(footprintWadeable(M, 32, 10, 16), false, 'all lake: a skiff sails it');
  assert.equal(footprintWadeable(M, 32, 13.5, 16), true, 'lake and river');
  assert.equal(footprintWadeable(M, 32, 16, 16), true, 'all river');
  assert.equal(footprintWadeable(M, 32, 5.5, 16), false, 'touches the bank');
  M.tiles[16 * 32 + 16].buildingId = 'b'; assert.equal(footprintWadeable(M, 32, 16, 16), false, 'a building in the water');
});

for (const empowered of [false, true]) test(`the robot${empowered ? ' in the power armor' : ''} crosses lake, river and lake both ways from the water`, () => {
  const { s, g } = seams({ empowered }); const t = { v: 1000 };
  drive(g, 1, () => aboard(s), t); assert.ok(aboard(s) && s.boat.mechSub, `put to sea on the lake: ${g.message}`); assert.ok(col(g) < 14);
  drive(g, 1, () => col(g) >= 16, t);
  assert.ok(col(g) >= 16, `into the river from the lake (x ${g.player.x.toFixed(2)}): ${g.message}`);
  assert.ok(!aboard(s), 'unsealed in the river'); assert.ok(g.mechUp(), 'the robot stands, wading'); assert.ok(g.swimming); assert.equal(s.boat.mechSub, false);
  assert.deepEqual(s.boat.moored, { rx: 0, ry: 0, x: 5, y: 5 }, 'the skiff stays where it was moored');
  drive(g, 1, () => col(g) >= 22, t); assert.ok(col(g) >= 22 && aboard(s) && s.boat.mechSub, `out the far side onto the lake, sealed again: ${g.message}`);
  drive(g, -1, () => col(g) <= 10, t); assert.ok(col(g) <= 10, `and back west across the river (x ${g.player.x.toFixed(2)}): ${g.message}`);
  assert.equal(g.player.hp, 100, 'unhurt'); assert.equal(mechEmpowered(s), empowered, 'the power armor stays on (or off) throughout');
});

test('a real rise or drop between waters still holds: the robot will not wade off onto a river a level up, nor down from one', () => {
  const { s, g } = seams({ riverElev: 1 }); const t = { v: 1000 };
  drive(g, 1, () => aboard(s), t); assert.ok(aboard(s));
  drive(g, 1, () => col(g) >= 15, t, 120);
  assert.ok(g.player.x < 13.5, `held at the rise (x ${g.player.x.toFixed(2)})`); assert.ok(aboard(s) && s.boat.mechSub, 'still at sea, sealed');
  assert.equal(footprintWadeable(g.map, 32, 13.5, 16, 0), false, 'a river a level up is no seam');
  assert.equal(footprintWadeable(g.map, 32, 16, 16, 1), true, 'all river at its own level'); assert.equal(footprintWadeable(g.map, 32, 16, 16, 2), false, 'a river a level down is no seam either'); assert.equal(footprintWadeable(g.map, 32, 13.5, 16, 1), false);
});

test('a plain skiff keeps its rule: it never sails a river', () => {
  const { s, g } = seams({ robot: false, swim: true }); Object.assign(g.player, { x: 10, y: 16 }); Object.assign(s.boat, { aboard: true, moored: null }); const t = { v: 1000 };
  drive(g, 1, () => col(g) >= 15, t, 120);
  assert.ok(g.player.x < 13.5 && aboard(s), `the skiff stops at the river (x ${g.player.x.toFixed(2)})`);
  assert.equal(ROBOT_WADE.on, true);
});

test('swimming with the Tidemantle crosses lake and river both ways', () => {
  const { g } = seams({ robot: false, swim: true }); s0(g); const t = { v: 1000 };
  Object.assign(g.player, { x: 10, y: 16 }); drive(g, 1, () => col(g) >= 22, t); assert.ok(col(g) >= 22, `east across (x ${g.player.x.toFixed(2)}): ${g.message}`);
  drive(g, -1, () => col(g) <= 10, t); assert.ok(col(g) <= 10, `west across (x ${g.player.x.toFixed(2)})`); assert.ok(g.player.hp > 0);
});
function s0(g) { g.save.boat.owned = false; }

test('exact resume: a save made just after the robot waded off reloads ashore of the skiff, in the river', () => {
  const { s, g } = seams(); const t = { v: 1000 };
  drive(g, 1, () => aboard(s), t); drive(g, 1, () => !aboard(s), t); assert.ok(!aboard(s) && g.swimming);
  const snap = JSON.parse(JSON.stringify(g.exportSnapshot(t.v))), back: any = migrateSave(snap);
  assert.equal(back.boat.aboard, false); assert.equal(back.boat.mechSub, false); assert.equal(back.mech.active, true);
  assert.ok(Math.abs(back.position.x - g.player.x) < 1e-9 && Math.abs(back.position.y - g.player.y) < 1e-9, 'position kept');
  assert.deepEqual(back.boat.moored, s.boat.moored);
});

test('control: with the seam rule off the river is the wall Tim met (the robot at sea stops at the lake edge)', () => {
  const { s, g } = seams(); const t = { v: 1000 }; ROBOT_WADE.on = false;
  try { drive(g, 1, () => aboard(s), t); drive(g, 1, () => col(g) >= 15, t, 120); assert.ok(g.player.x < 13.5 && aboard(s), `stopped (x ${g.player.x.toFixed(2)})`); }
  finally { ROBOT_WADE.on = true; }
});
