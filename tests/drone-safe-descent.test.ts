// Pre-publish review of r1372 (Tim: the drone should "prevent fall damage if you boost it"): a held-Jump catch climbs (held Jump is
// thrust), and letting go, or the fuel running out, dropped the Wayfarer from over the catch: off a 3-level ledge with Jump held for
// 0.4 s she coasted to 4.67 and died where the uncaught fall is survived; off a 2-level ledge with 0.53 fuel she coasted to 4.0 and died.
// vehicle-gates.ts DRONE_LIFT.safeDescent / descentBurn and the lift's `caught` (game.droneCatchFall, droneLiftStep, endDroneLift): let go,
// a caught lift lowers her at safeDescent while fuel lasts (a free touchdown), and a caught lift is never charged from over the catch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { fallDamage } from '../src/landscape.ts';
import * as GATES from '../src/vehicle-gates.ts';

const { ensureMech, DRONE } = GATES as any, DRONE_LIFT: any = (GATES as any).DRONE_LIFT;
const W = 32, ROW = 27, HZ = 60;
const inp = (x: number, hold = false) => ({ state: { x, y: 0 }, consume: () => false, held: (k: string) => k === 'jump' && hold });
const deaths = (g: any) => g.save.worldFlags.deaths || 0;
function ledge(h: number, drone = true) {
  const s: any = freshSave(); s.seed = 'ROOF'; s.maxHp = 100; s.farArray = { listeners: 10, gate: 5 }; Object.assign(s.session, { area: 'overworld', rx: -2, ry: 0, x: 16, y: 16 });
  if (drone) { s.mech = { built: true, active: true, mode: 'drone', fuel: DRONE.carry }; ensureMech(s); }
  const g: any = new Game(s, 0); g.enemies = []; g.map.enemySpawns = [];
  for (let y = ROW - 2; y <= ROW + 1; y++) for (let x = 1; x <= 28; x++) Object.assign(g.map.tiles[y * W + x], { kind: 'ash', blocked: false, elev: x <= 4 ? h : 0, slope: false, environment: undefined, structure: undefined, buildingId: undefined, chasm: undefined, canopy: undefined });
  g.player.x = 3.6; g.player.y = ROW - .25; g.update(1 / HZ, inp(0), 4000); g.enemies = []; g.player.hp = g.save.maxHp; return g;
}
// Walk off east; from the first frame of the fall hold Jump for `holdMs` (setting `fuel` then, if given). Returns what it cost.
function run(g: any, holdMs: number, fuel: number | null = null, t0 = 5000, onFrame: (k: number) => void = () => {}) {
  let t = t0, from = -1, top = 0; const hp0 = g.player.hp, d0 = deaths(g); let low = hp0;
  for (let i = 0; i < HZ * 10; i++) { t += 1000 / HZ; if (from < 0 && g.fall) { from = i; if (fuel != null) g.save.mech.fuel = fuel; }
    const hold = from >= 0 && (i - from) * 1000 / HZ < holdMs; g.update(1 / HZ, inp(i < 40 ? 1 : 0, hold), t); g.enemies = []; low = Math.min(low, g.player.hp);
    if (g.droneLift) top = Math.max(top, g.droneLift.z); if (from >= 0) onFrame(i - from); if (deaths(g) > d0) return { dead: true, lost: Infinity, top };
    if (from >= 0 && !g.fall && !g.droneLift && i > from + 10) break; }
  return { dead: false, lost: hp0 - low, top };
}
const uncaught = (h: number) => run(ledge(h, false), 0);

test('the review\'s 3-level ledge: Jump held 0.4 s then let go is no death and costs no more than the uncaught fall', () => {
  const free = uncaught(3); assert.equal(free.dead, false); const g = ledge(3), r = run(g, 400);
  assert.ok(r.top > 4, `it climbed over the catch (${r.top.toFixed(2)})`); assert.equal(r.dead, false, 'was death'); assert.ok(r.lost <= free.lost, `${r.lost} <= ${free.lost}`);
});

test('the review\'s 2-level ledge with low fuel: the fuel runs out over the catch, and the touchdown is charged from no higher than the catch', () => {
  const free = uncaught(2); const g = ledge(2), r = run(g, 8000, .53);
  assert.ok(r.top >= 3.5, `it climbed (${r.top.toFixed(2)})`); assert.equal(r.dead, false, 'was death'); assert.ok(r.lost <= free.lost, `${r.lost} <= ${free.lost}`);
  assert.ok(DRONE_LIFT.safeDescent > 0 && DRONE_LIFT.descentBurn > 0, 'data');
});

test('held, then let go, under the drone is a gentle descent at safeDescent that lands at no cost; the climb still works', () => {
  const g = ledge(3); let sink = 0; const r = run(g, 1200, null, 5000, () => { if (g.droneLift && g.droneLift.vz < 0) sink = Math.max(sink, -g.droneLift.vz); });
  assert.ok(r.top > 4.5, `the climb (${r.top.toFixed(2)} over a catch near 3)`); assert.equal(r.dead, false); assert.equal(r.lost, 0, 'nothing on touchdown');
  assert.ok(sink <= DRONE_LIFT.safeDescent + 1e-9, `never faster than safeDescent (${sink.toFixed(2)})`);
  // an ordinary jump lift (not a catch) is unchanged: no `caught`, so let go it falls under gravity as before
  const k = ledge(0); let t = 5000; k.droneJumpLift(t); assert.ok(k.droneLift && !Number.isFinite(k.droneLift.caught), 'a jump lift carries no catch');
});

test('exact resume mid-descent', () => {
  const g = ledge(3); let snap: any = null, at = 0; let t = 5000, from = -1;
  for (let i = 0; i < HZ * 4 && !snap; i++) { t += 1000 / HZ; if (from < 0 && g.fall) from = i; const hold = from >= 0 && i - from < 30; g.update(1 / HZ, inp(i < 40 ? 1 : 0, hold), t); g.enemies = [];
    if (g.droneLift && from >= 0 && i - from > 60 && g.droneLift.vz < 0) { snap = migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(t)))); at = t; } }
  assert.ok(snap, 'descending'); assert.equal(snap.session.playerRuntime.droneLift.caught, g.droneLift.caught, 'the catch height is saved with the lift');
  const back: any = new Game(snap, at); back.enemies = []; back.map.tiles = g.map.tiles;
  assert.deepEqual([back.droneLift.z, back.droneLift.vz, back.droneLift.caught, back.player.x, back.save.mech.fuel], [g.droneLift.z, g.droneLift.vz, g.droneLift.caught, g.player.x, g.save.mech.fuel]);
  let ta = at, tb = at; for (let i = 0; i < 40; i++) { ta += 1000 / HZ; tb += 1000 / HZ; g.update(1 / HZ, inp(0), ta); back.update(1 / HZ, inp(0), tb); g.enemies = []; back.enemies = [];
    assert.equal(!!back.droneLift, !!g.droneLift); if (g.droneLift) assert.ok(Math.abs(back.droneLift.z - g.droneLift.z) < 1e-12); assert.equal(back.player.hp, g.player.hp); }
  assert.ok(fallDamage(1, 100) === 0);
});

// Delta review of r1373: the safe descent ran out of fuel part way down from an early, high catch, so a catch near the top of a tall drop
// could no longer be landed by letting go and braking near the ground as r1372 and live allowed. 1374: settle only when the fuel covers the
// whole descent; otherwise she drops and can brake with thrust.
test('an early catch high up with too little fuel to settle the whole way can still be braked near the ground and landed free', () => {
  for (const fuel of [1, 2]) {
    const g = ledge(13); let t = 5000, from = -1; const d0 = deaths(g), hp0 = g.player.hp; let low = hp0;
    for (let i = 0; i < HZ * 20; i++) { t += 1000 / HZ; if (from < 0 && g.fall) { from = i; g.save.mech.fuel = fuel; }
      const L = g.droneLift, near = L && L.z < 2.2, hold = from >= 0 && ((i - from) * 1000 / HZ < 80 || near);
      g.update(1 / HZ, inp(i < 40 ? 1 : 0, hold), t); g.enemies = []; low = Math.min(low, g.player.hp);
      if (deaths(g) > d0) break; if (from >= 0 && !g.fall && !g.droneLift && i > from + 10) break; }
    assert.equal(deaths(g), d0, `fuel ${fuel}: let go then braked near the ground, no death`); assert.ok(hp0 - low <= 9, `fuel ${fuel}: lost ${hp0 - low}`);
  }
});
