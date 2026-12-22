// Tim (2026-12-22): "The robot's booster should hold your height. You should be able to just go horizontal. The drone is the one that
// arrests your flight, can take you up in a different direction, and prevents fall damage if you boost it." The robot's held booster
// (FALL_MODES.boostBurn) keeps a fall at its height while the stick moves it level, then lets the fall go on from there; one catch an
// airtime (FALL_MODES.boostFuel, 1366). The drone (DRONE_LIFT.catchClimb, holdCatch; game.droneCatchFall) arrests a fall at once, held
// or pressed, may climb over the catch and steer, and a later drop is charged from where it lets go.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import * as GAME from '../src/game.ts';
import { fallDamage } from '../src/landscape.ts';
import * as GATES from '../src/vehicle-gates.ts';

const { Game } = GAME as any, FALL_MODES: any = (GAME as any).FALL_MODES || {}, { ensureMech, DRONE } = GATES as any, DRONE_LIFT: any = (GATES as any).DRONE_LIFT;
const W = 32, ROW = 27, HZ = 60;
const inp = (x: number, jump = false, hold = false) => { let j = jump; return { state: { x, y: 0 }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: (k: string) => k === 'jump' && hold }; };
const deaths = (g: any) => g.save.worldFlags.deaths || 0;
function game(mode: 'robot' | 'drone', at: (x: number) => number) {
  const s: any = freshSave(); s.seed = 'ROOF'; s.maxHp = 100; s.farArray = { listeners: 10, gate: 5 }; Object.assign(s.session, { area: 'overworld', rx: -2, ry: 0, x: 16, y: 16 });
  s.mech = mode === 'robot' ? { built: true, active: true, fuel: 3, cooldown: 0, plate: 3 } : { built: true, active: true, mode: 'drone', fuel: DRONE.carry }; ensureMech(s);
  const g: any = new Game(s, 0); g.enemies = []; g.map.enemySpawns = [];
  for (let y = ROW - 2; y <= ROW + 1; y++) for (let x = 1; x <= 28; x++) Object.assign(g.map.tiles[y * W + x], { kind: 'ash', blocked: false, elev: at(x), slope: false, environment: undefined, structure: undefined, buildingId: undefined, chasm: undefined, canopy: undefined });
  g.player.x = 3.6; g.player.y = ROW - .25; g.update(1 / HZ, inp(0), 4000); g.enemies = []; g.player.hp = g.save.maxHp; return g;
}
function clock(g: any, t0 = 5000) { let t = t0; return { step(x = 0, jump = false, hold = false) { t += 1000 / HZ; g.update(1 / HZ, inp(x, jump, hold), t); g.enemies = []; }, now: () => t }; }

test('the robot\'s booster holds the fall\'s height and goes level across a three-tile gap, at the burn rate in data', () => {
  assert.equal(FALL_MODES.boostBurn, 1, 'fuel a second, as data');
  const g = game('robot', (x) => x <= 4 ? 6 : x <= 7 ? 0 : 6), d = clock(g), hp0 = g.player.hp; // a six-level gap three tiles wide, the far side as high
  for (let i = 0; i < HZ * 2 && !g.fall; i++) d.step(1);
  assert.ok(g.fall, 'off the edge'); d.step(1, true, true); assert.equal(g.message, FALL_MODES.boosted, 'caught'); const z = g.fall.z, f0 = g.save.mech.fuel; let lo = z, hi = z, frames = 0, burning = 0;
  for (let i = 0; i < HZ * 3 && g.fall; i++) { d.step(1, false, true); if (g.mechBoosting) burning++; if (g.fall) { lo = Math.min(lo, g.fall.z); hi = Math.max(hi, g.fall.z); frames++; } }
  assert.ok(hi - lo < .01, `held within a hundredth of a level (${lo.toFixed(3)}..${hi.toFixed(3)})`); assert.ok(hi <= z + 1e-9, 'it never climbs');
  assert.equal(g.fall, null, 'over the far side: down on it'); assert.ok(g.player.x > 7.5, 'across the gap'); assert.equal(g.player.hp, hp0, 'unhurt: the far side is at the held height');
  assert.ok(Math.abs((f0 - g.save.mech.fuel) - burning / HZ * FALL_MODES.boostBurn) < 1.5 / HZ, 'fuel at the held-booster rate');
});

test('the robot\'s fuel runs out: the fall goes on from the held height and is charged from there, by the table', () => {
  const g = game('robot', (x) => x <= 4 ? 6 : x <= 20 ? 3 : 0), d = clock(g), d0 = deaths(g);
  for (let i = 0; i < HZ * 2 && !g.fall; i++) d.step(1);
  // let it come down to about four and a half levels, then catch: three levels over the ground below
  for (let i = 0; i < HZ && g.fall.z > 4.5; i++) d.step(0);
  d.step(0, true, true); const z = g.fall.z; assert.equal(g.fall.from, z, 'counted from the catch');
  let gone = false; for (let i = 0; i < HZ * 4 && g.fall; i++) { d.step(0, false, true); if (!(g.save.mech.fuel > 0)) gone = true; }
  assert.ok(gone, 'the fuel ran out'); assert.equal(deaths(g), d0);
  const lost = g.save.maxHp - g.player.hp; assert.ok(lost <= fallDamage(z - 3, g.save.maxHp), `charged the ${(z - 3).toFixed(2)} levels from the held height only, the plating taking its share (lost ${lost})`);
  assert.ok(lost < fallDamage(3, g.save.maxHp) * (1 - .3) - 1, 'far less than the three levels from the edge');
});

test('tapping still gives one catch an airtime', () => {
  const g = game('robot', (x) => x <= 4 ? 6 : 0), d = clock(g); let catches = 0;
  for (let i = 0; i < HZ * 4; i++) { const tap = !!g.fall && i % 10 === 0; const before = g.message; d.step(i < 40 ? 1 : 0, tap, tap); if (tap && g.message === FALL_MODES.boosted && before !== FALL_MODES.boosted) catches++; if (!g.fall && i > 60 && !(d.now() < g.jumpUntil)) break; }
  assert.equal(catches, 1);
});

test('the drone arrests a six-level fall at once with nothing charged, lifts over the catch and sideways, and a later drop costs from the release', () => {
  assert.ok(DRONE_LIFT.catchClimb > 0 && DRONE_LIFT.holdCatch === true, 'data');
  const g = game('drone', (x) => x <= 4 ? 6 : x <= 11 ? 0 : 4), d = clock(g), hp0 = g.player.hp, d0 = deaths(g);
  for (let i = 0; i < HZ * 2 && !(g.fall && g.fall.z < 4.6); i++) d.step(1);
  assert.ok(g.fall && g.fall.vz < -2, 'falling fast'); d.step(1, false, true); // Jump held into the fall (no fresh press)
  assert.ok(g.droneLift, 'arrested'); assert.equal(g.fall, null); assert.ok(g.droneLift.vz >= 0, 'no downward speed left'); const z = g.droneLift.z, x0 = g.player.x;
  let top = z; for (let i = 0; i < HZ * 1.2; i++) { d.step(1, false, true); top = Math.max(top, g.droneLift?.z ?? 0); }
  assert.ok(top > z + .5, `it climbs over the catch (${z.toFixed(2)} -> ${top.toFixed(2)})`); assert.ok(g.player.x > x0 + 1.5, 'and goes sideways'); assert.equal(g.player.hp, hp0, 'the arrest cost nothing');
  for (let i = 0; i < HZ * 2 && g.player.x < 14; i++) d.step(1, false, true);
  assert.ok(g.player.x >= 13 && g.droneLift, 'over the ledge'); const rel = g.droneLift.z;
  for (let i = 0; i < HZ * 3 && (g.droneLift || g.fall); i++) d.step(0); // let go
  assert.equal(deaths(g), d0, 'alive: six levels to the ground would have killed');
  assert.ok(hp0 - g.player.hp <= fallDamage(Math.ceil(rel - 4), g.save.maxHp), `charged from the release (${rel.toFixed(2)} over a level-4 ledge): lost ${hp0 - g.player.hp}`);
});

test('exact resume: mid-hold in the robot and mid-carry under the drone', () => {
  { const g = game('robot', (x) => x <= 4 ? 6 : x <= 7 ? 0 : 6), d = clock(g); for (let i = 0; i < HZ * 2 && !g.fall; i++) d.step(1);
    d.step(1, true, true); for (let i = 0; i < 12; i++) d.step(1, false, true);
    const back: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(d.now())))), d.now()); back.enemies = []; back.map.tiles = g.map.tiles;
    assert.deepEqual([back.fall.z, back.fall.from, back.fall.boosted, back.player.x, back.save.mech.fuel], [g.fall.z, g.fall.from, true, g.player.x, g.save.mech.fuel]);
    const db = clock(back, d.now()); for (let i = 0; i < 20; i++) { d.step(1, false, true); db.step(1, false, true); assert.equal(back.player.x, g.player.x); assert.equal(!!back.fall, !!g.fall); if (g.fall) assert.equal(back.fall.z, g.fall.z); } }
  { const g = game('drone', (x) => x <= 4 ? 6 : 0), d = clock(g); for (let i = 0; i < HZ * 2 && !(g.fall && g.fall.z < 4.6); i++) d.step(1);
    d.step(1, true, true); for (let i = 0; i < 15; i++) d.step(1, false, true);
    const back: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(d.now())))), d.now()); back.enemies = []; back.map.tiles = g.map.tiles;
    assert.deepEqual([back.droneLift.z, back.droneLift.vz, back.droneLift.cap, back.player.x], [g.droneLift.z, g.droneLift.vz, g.droneLift.cap, g.player.x]);
    const db = clock(back, d.now()); for (let i = 0; i < 20; i++) { d.step(1, false, true); db.step(1, false, true); assert.equal(back.player.x, g.player.x); assert.ok(Math.abs(back.droneLift.z - g.droneLift.z) < 1e-12); } }
});
