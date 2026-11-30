// Tim (2026-11-30, live r1120, Android): "I'm standing in front of a door and I have the robot suit on... it won't let me in the
// door of the building." His save: the robot put to sea (boat.aboard, boat.mechSub) as the power armor (mech.empowered), at the
// south door of a Dilapidated Keep standing in shallows. footprintSailable keeps the skiff off a building's tiles and stepping
// ashore wanted ground that is not water, so every push at the door was refused with no word. Now the push steps in (boats.ts
// SAIL_INTO_BUILDING): the robot stands up in the doorway, still the power armor, and walks in; a wall still holds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { render } from '../src/renderer.ts';
import { BOAT, aboard, submersible, ensureBoatState, SAIL_INTO_BUILDING } from '../src/boats.ts';
import { closeViewPlayerForm, closeViewWaterState } from '../src/close-view-player-presentation.ts';

const move = (x, y) => ({ state: { x, y }, consume: () => false, held: () => false });
const MOORED = { rx: 9, ry: 8, x: 12, y: 13.8 };
// A keep in shallows like Tim's (bounds 4..12 x 21..26, a two-tile door at 7-8 on the south wall), deep water below row 27.
function flooded(s) {
  const g = new Game(s, 0);
  g.map.tiles = g.map.tiles.map((t) => {
    const inB = t.x >= 4 && t.x <= 12 && t.y >= 21 && t.y <= 26, door = t.y === 26 && (t.x === 7 || t.x === 8);
    const sides = []; if (inB && !door) { if (t.y === 21) sides.push('north'); if (t.y === 26) sides.push('south'); if (t.x === 4) sides.push('west'); if (t.x === 12) sides.push('east'); }
    return { x: t.x, y: t.y, kind: t.y >= 28 ? 'deepOcean' : 'shallows', blocked: false, elev: 0, landscape: 'coast', detail: 0,
      ...(inB ? { structure: door ? 'shackDoor' : sides.length ? 'shackWall' : 'shackInterior', buildingId: 'keep-test', wallSides: sides, ...(door ? { doorSide: 'south' } : {}) } : {}) };
  });
  g.map.objects = []; g.enemies = []; g.map.enemySpawns = [];
  return g;
}
function suitAtSea(seed = 'SUITDOOR') {
  const s = freshSave(); s.seed = seed; s.perception.aperture = 3255; s.farArray = { listeners: 3, gate: 3 }; s.materials.cinderIron = 20;
  s.mech = { built: true, active: true, plate: 60, fuel: 3.2, cooldown: 0, empowered: true, burnIn: .58 };
  s.boat = { owned: true, hull: 24, aboard: true, moored: null, home: MOORED, mechSub: true, mechSubFrom: MOORED }; ensureBoatState(s);
  s.position = { area: 'overworld', rx: 0, ry: 0, x: 7.5, y: 26.5 };
  return s;
}
function recorder() { const stops = []; const grad = () => ({ addColorStop: (_o, c) => stops.push(c) });
  const base = { createRadialGradient: grad, createLinearGradient: grad, createPattern: () => null, measureText: () => ({ width: 10 }), getImageData: () => ({ data: new Uint8ClampedArray(4) }) };
  return { ctx: new Proxy(base, { get: (o, k) => k in o ? o[k] : () => {}, set: () => true }), stops }; }
const SUIT_PLATE = '#5d636b'; // renderer.ts drawPowerSuit's plate gradient (drawn only for the power suit)
const suitDrawn = (g, now) => { const r = recorder(); render(r.ctx, g, 360, 640, now); return r.stops.includes(SUIT_PLATE); };

test('the power armor at sea reads the same in state, Standard View and Close View', () => {
  const s = suitAtSea(), g = flooded(s);
  Object.assign(g.player, { x: 7.5, y: 26.5 });
  assert.ok(aboard(s) && submersible(s) && s.mech.active && s.mech.empowered); assert.equal(g.mechUp(), false, 'aboard, the robot is the sea form');
  assert.ok(suitDrawn(g, 5000), 'Standard View draws the power suit'); assert.equal(g._seaSuit, true);
  assert.equal(closeViewWaterState(g)?.mode, 'suitSea'); assert.equal(closeViewPlayerForm(g)?.kind, 'playerPowerSuit');
});

test('pushing the power armor through a flooded building\'s door stands the robot up inside, still the power armor', () => {
  const s = suitAtSea(), g = flooded(s); Object.assign(g.player, { x: 7.5, y: 26.5 }); let t = 1000;
  for (let i = 0; i < 6 && aboard(s); i++) g.update(.05, move(0, -1), t += 50);
  assert.ok(!aboard(s), `stepped in: ${g.message}`); assert.ok(g.mechUp(), 'the robot stands'); assert.equal(s.mech.empowered, true, 'still the power armor');
  assert.equal(s.boat.mechSub, false); assert.equal(s.boat.mechSubFrom, undefined); assert.deepEqual(s.boat.moored, MOORED, 'the skiff stays where it was moored');
  assert.equal(g.message, SAIL_INTO_BUILDING.robot);
  assert.ok(suitDrawn(g, t), 'Standard View still draws the suit'); assert.equal(closeViewPlayerForm(g)?.kind, 'playerPowerSuit', 'and Close View');
  for (let i = 0; i < 30; i++) g.update(.05, move(0, -1), t += 50);
  assert.ok(g.player.y < 25, `walked on into the keep (y ${g.player.y.toFixed(2)})`); assert.ok(g.mechUp() && !aboard(s), 'and stays the robot, not the sea form');
});

test('a wall of the flooded building still holds the sea form, as it holds a walker; the plain skiff steps in at the door too', () => {
  const s = suitAtSea(), g = flooded(s); Object.assign(g.player, { x: 5.07, y: 26.5 }); let t = 1000;
  for (let i = 0; i < 30; i++) g.update(.05, move(0, -1), t += 50);
  assert.ok(aboard(s) && s.boat.mechSub, 'still at sea'); assert.ok(Math.abs(g.player.y - 26.5) < 1e-6, 'held at the wall');
  const k = freshSave(); k.seed = 'SKIFFDOOR'; k.boat = { owned: true, hull: BOAT.maxHull, aboard: true, home: MOORED, moored: null }; ensureBoatState(k);
  const h = flooded(k); Object.assign(h.player, { x: 7.5, y: 26.5 }); t = 1000;
  for (let i = 0; i < 6 && aboard(k); i++) h.update(.05, move(0, -1), t += 50);
  assert.ok(!aboard(k), h.message); assert.equal(h.message, SAIL_INTO_BUILDING.skiff); assert.ok(h.player.y < 26.5);
  assert.deepEqual([k.boat.moored.x, k.boat.moored.y], [8, 27], 'the skiff waits where it was, outside the door');
});

test('exact resume: saved at the door at sea and saved inside, each reload comes back in the same place and form', () => {
  const s = suitAtSea(), g = flooded(s); Object.assign(g.player, { x: 7.5, y: 26.5 }); let t = 1000;
  g.update(.05, move(0, 0), t += 50); g.sync();
  const atSea = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.deepEqual([atSea.boat.aboard, atSea.boat.mechSub, atSea.mech.active, atSea.mech.empowered], [true, true, true, true]);
  assert.deepEqual(atSea.boat.mechSubFrom, MOORED); assert.deepEqual([atSea.position.x, atSea.position.y], [g.player.x, g.player.y]);
  for (let i = 0; i < 12; i++) g.update(.05, move(0, -1), t += 50);
  assert.ok(g.mechUp()); g.sync();
  const raw = JSON.parse(JSON.stringify(s)); raw.futureField = { kept: 1 };
  const inside = migrateSave(raw);
  assert.deepEqual([inside.boat.aboard, inside.boat.mechSub, inside.mech.active, inside.mech.empowered], [false, false, true, true]);
  assert.deepEqual([inside.position.x, inside.position.y], [g.player.x, g.player.y]); assert.deepEqual(inside.futureField, { kept: 1 }, 'unknown fields kept');
  const back = flooded(inside); Object.assign(back.player, { x: inside.position.x, y: inside.position.y });
  assert.ok(back.mechUp() && !aboard(inside), 'reloaded: the robot, not the sea form'); assert.ok(suitDrawn(back, 9000), 'drawn as the power suit');
  assert.equal(closeViewPlayerForm(back)?.kind, 'playerPowerSuit');
});
