// The Strider Rig's wall climb in Close View, and with a double jump (Tim, 2026-12-27: "I have Stegosaur's Grip and the Strider
// enabled, so I should be able to walk up this wall by double jumping and pressing towards the wall"). His Grip was set through a
// Transit Lattice Echo slot, the wall a city tower's face, the view Close View. Close View hands Game.update a stick already turned
// by its camera (close-view.ts closeViewSteer), so "toward the wall the camera faces" arrived as a push into a side wall, which only
// held; and the double jump's second press let go of the hold the first had just taken. The stick is now read as the screen shows
// it in both views (game.ts rigClimbSteer), and a Jump within STRIDER_RIG.wallClimb.jumpGrace ms of the grab keeps it.
// The standard view's rules are unchanged (tests/strider-wall-climb.test.ts, run unchanged).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { STRIDER_RIG } from '../src/strider-rig.ts';
import { hasEcho } from '../src/echoes.ts';
import { ensureLattice, latticeOpen } from '../src/transit-lattice.ts';

const DT = 1000 / 60, CL = STRIDER_RIG.wallClimb;
const inp = (x: number, y: number, jump = false) => { let j = jump; return { state: { x, y }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: () => false }; };
function driver(g: any, t0 = 1000) {
  let t = t0; const step = (x = 0, y = 0, jump = false) => { t += DT; g.update(DT / 1000, inp(x, y, jump), t); g.enemies = []; };
  return { step, hold: (ms: number, x = 0, y = 0) => { for (let i = 0; i < ms / DT; i++) step(x, y); }, now: () => t };
}
// An open overworld section with a city tower's face to the east (x >= 13, 8 levels), riding the rig, Stegosaur's Grip set only
// through a Transit Lattice Echo slot (three other Echoes in the notches). `yaw`: Close View's camera (screen up is (cos, sin)).
function tower(yaw: number | null) {
  const s: any = freshSave(); s.seed = 'RIG-CLIMB-CLOSE';
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); // the Lattice open (as tests/forestroke.test.ts)
  for (const id of ['machineQueen', 'skyWhale', 'pallidCrawler', 'wildStego']) s.echoes.owned[id] = true;
  s.echoes.equipped = ['machineQueen', 'skyWhale', 'pallidCrawler']; s.lattice.echoes = ['wildStego'];
  s.consumables.striderRig = 1; s.striderRig = { v: 1, unlocked: true, riding: true, dodges: 0, plate: 1, broken: false, find: null };
  Object.assign(s.session, { area: 'overworld', rx: 5, ry: 5, x: 16, y: 16 });
  const g: any = new Game(s, 0); g.enemies = []; g.map.objects = []; g.map.enemySpawns = []; g.map.landscape = { version: 1, biome: 'jungle', name: null };
  for (const t of g.map.tiles) {
    for (const k of ['structure', 'buildingId', 'environment', 'perch', 'pentagon', 'canopy', 'skyPlatform', 'towerAir', 'greatBuilding', 'wallSides', 'encSides', 'cityTower']) delete t[k];
    Object.assign(t, { kind: 'cityFlags', blocked: false, elev: 0, slope: false, landscape: 'wards' });
    if (t.x >= 13) Object.assign(t, { kind: 'cityTower', elev: 8, cityTower: 1 });
  }
  g.player.x = 11.5; g.player.y = 15; if (yaw != null) g.stickYaw = () => yaw;
  const d = driver(g); d.hold(600, 1, 0); // walked up against the face, as Tim stood (the mover stops the box at it)
  return { s, g, d };
}
// Close View, the camera looking east at the face: the stick pushed up the screen arrives as world (1, 0).
const EAST = 0;

test('his state: the Grip set through a Lattice slot counts, and the face is one the climb may take', () => {
  const { s, g, d } = tower(EAST);
  assert.ok(latticeOpen(s) && !s.echoes.equipped.includes('wildStego') && hasEcho(s, 'wildStego'), 'the Lattice Echo is set');
  assert.ok(g.rigClimbReady(d.now()), 'riding with the Grip: ready to climb');
  assert.ok(g.clingWallAhead(1, 0, 0) >= 0, 'the city tower\'s face is a surface');
});

test('Close View: a double jump into the face the camera looks at, then pushing toward it, climbs it', () => {
  const { g, d } = tower(EAST);
  d.step(1, 0, true); assert.ok(g.wallCling?.climb, 'the first jump grabs the face');
  for (let i = 0; i < 9; i++) d.step(1, 0); // 150 ms later, the double jump's second press
  d.step(1, 0, true); assert.ok(g.wallCling?.climb && !g.wallCling.slide, 'the second press keeps the hold');
  const z0 = g.skyAir; d.hold(1000, 1, 0);
  assert.ok(g.wallCling?.climb && !g.wallCling.slide && g.skyAir > z0 + CL.speed * .8, `pushed toward the wall it climbs (${z0} -> ${g.skyAir})`);
  const x0 = g.player.x; assert.ok(x0 > 12.4 && x0 < 12.5, `against the face (${x0})`);
  // the rest of the stick, as the screen shows it: back down the screen climbs down; screen right (world +y here) runs along it
  const z1 = g.skyAir; d.hold(300, -1, 0); assert.ok(g.wallCling?.climb && !g.wallCling.slide && g.skyAir < z1, 'pulled back: climbs down');
  const y0 = g.player.y; d.hold(400, 0, 1); assert.ok(g.wallCling?.climb && !g.wallCling.slide && g.player.y > y0 + .15, `screen right runs along the face (${y0} -> ${g.player.y})`);
  // its limits are the climb's own: as far as its seconds carry it (the face is 8), then the safe slide when the seconds are spent
  let hi = 0; for (let i = 0; i < 400 && g.wallCling && !g.wallCling.slide; i++) { d.step(1, 0); hi = Math.max(hi, g.skyAir || 0); }
  assert.ok(hi > 5 && hi <= Math.min(8, CL.speed * CL.seconds) + 1e-6, `past the old 5 levels (${hi})`);
  const hp = g.player.hp; d.hold(3000); assert.ok(!g.wallCling && !g.fall && g.player.hp === hp, 'down unhurt');
});

test('a Jump after the grace still lets go, in either view; the standard view reads the stick as before', () => {
  const late = tower(EAST); late.d.step(1, 0, true); late.d.hold(CL.jumpGrace + 100, 1, 0); late.d.step(1, 0, true);
  assert.ok(late.g.wallCling?.slide, 'a later Jump: it slides');
  // the standard view (no camera): into a side wall holds, up the screen climbs, exactly as tests/strider-wall-climb.test.ts
  const std = tower(null); std.d.step(1, 0, true); assert.ok(std.g.wallCling?.climb);
  std.d.hold(500, 1, 0); assert.ok(std.g.wallCling?.climb && !std.g.wallCling.slide && std.g.skyAir === 0, 'held into a side wall: holds');
  std.d.hold(500, 0, -1); assert.ok(std.g.skyAir > .5, 'up climbs');
  // Close View looking north along the face: it is a side wall on screen, so up the screen (world -y) climbs and into it holds
  const along = tower(-Math.PI / 2); along.d.step(1, 0, true); along.d.hold(400, 1, 0); assert.equal(along.g.skyAir, 0, 'into it: holds');
  along.d.hold(400, 0, -1); assert.ok(along.g.skyAir > .4 && Math.abs(along.g.player.y - 15) < 1e-6, 'up the screen: climbs');
});
