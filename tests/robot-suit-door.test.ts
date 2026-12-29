// The robot at a building's entrance (Tim, 2026-12-29: "when I'm wearing the robot and the character goes near the entrance to a
// building the suit kind of disappears, and you just see the standard Wayfarer's character model. I don't lose ... my robot
// abilities or powers"). Standing in front of a shelter (a shack or a great building: its door row and the ground below it) the
// Standard View draws the Wayfarer a second time over the facade (renderer.ts drawFrontShelterFrame). That second draw was the
// bare Wayfarer sprite, so the frame vanished at doors while mechUp() stayed true. It now draws the figure the main draw chose.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createShelterFixture } from '../src/proving-ground-fixtures.ts';
import { render, FRONT_SHELTER_LAST, frontShelterFigure } from '../src/renderer.ts';
import { ensureMech } from '../src/vehicle-gates.ts';
import { closeViewPlayerForm } from '../src/close-view-player-presentation.ts';

const SUIT_PLATE = '#5d636b'; // drawPowerSuit's plate gradient (renderer.ts)
function recorder() {
  const fills: string[] = [], stops: string[] = []; let fill: any = '', mark = -1;
  const grad = () => ({ addColorStop: (_o: number, c: string) => { stops.push(c); } });
  const base: any = { createRadialGradient: grad, createLinearGradient: grad, createPattern: () => ({}), measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, d: 1, e: 0, f: 0 }), getImageData: () => ({ data: new Uint8ClampedArray(4) }), canvas: { width: 360, height: 640 } };
  const ctx: any = new Proxy(base, { get: (o, k) => k === 'fillStyle' ? fill : k in o ? o[k] : () => {}, set: (o, k, v) => { if (k === 'fillStyle') { fill = v; fills.push(typeof v === 'string' ? v : '<grad>'); } return true; } });
  return { ctx, fills, stops, at: () => fills.length, stopsAt: () => stops.length };
}
function atDoor(family = 'timber') {
  const f = createShelterFixture(family, 0), g: any = f.game, b = f.shelter.bounds;
  // the door row's front, as the renderer's front-of-shelter test reads it
  const door = f.shelter.door || f.approach; g.player.x = Math.min(b.x + b.w - 1, Math.max(b.x, Math.round(door.x))); g.player.y = b.y + b.h + .2; g.player.facing = 'up';
  return { f, g };
}
function wear(g: any, empowered = false) { const s = g.save; s.materials.cinderIron = 500; s.mech = { ...(s.mech || {}), built: true, active: true, mode: 'robot', plate: 1e9, empowered }; ensureMech(s); s.mech.active = true; s.mech.empowered = empowered; }

test('the redraw in front of a shelter picks the frame the Wayfarer is wearing', () => {
  const { g } = atDoor();
  assert.equal(frontShelterFigure(g), 'wayfarer', 'on foot: the Wayfarer, as before');
  wear(g); assert.equal(g.mechUp(), true); assert.equal(frontShelterFigure(g), 'robot');
  wear(g, true); assert.equal(frontShelterFigure(g), 'suit');
});

for (const empowered of [false, true]) {
  const name = empowered ? 'the power suit' : 'the robot';
  test(`Standard View: ${name} stays drawn walking up to a building's entrance and standing in it`, () => {
    const { f, g } = atDoor(); wear(g, empowered); const b = f.shelter.bounds, x = g.player.x;
    for (const y of [b.y + b.h + 3, b.y + b.h + 1.2, b.y + b.h + .2, b.y + b.h - .5]) { // the approach, then at the door
      g.player.x = x; g.player.y = y; FRONT_SHELTER_LAST.figure = ''; FRONT_SHELTER_LAST.frame = -1;
      const r = recorder(), now = 5000 + y; render(r.ctx, g, 360, 640, now);
      assert.equal(g.mechUp(), true, 'the frame is still on');
      if (FRONT_SHELTER_LAST.frame !== now) { assert.ok(y > b.y + b.h + 1.35, `at ${y.toFixed(1)} the front redraw ran`); continue; } // out of the door's reach: one draw only
      assert.equal(FRONT_SHELTER_LAST.figure, empowered ? 'suit' : 'robot', `at ${y.toFixed(1)}: the redraw over the facade drew ${FRONT_SHELTER_LAST.figure}`);
      assert.equal(closeViewPlayerForm(g)?.kind, empowered ? 'playerPowerSuit' : 'playerRobot', 'Close View keys its body on the same frame there');
    }
    assert.equal(FRONT_SHELTER_LAST.frame > 0, true, 'the redraw ran at the door');
  });
}

const POD_SHELL = '#3a4048'; // drawSubmersible's shell (renderer.ts), the robot's pod round her
test('at the door the frame is painted a second time over the facade (the suit\'s plates, the robot\'s pod), not the bare Wayfarer', () => {
  for (const empowered of [false, true]) {
    const { g } = atDoor(); wear(g, empowered);
    const near = recorder(); render(near.ctx, g, 360, 640, 6000); assert.equal(FRONT_SHELTER_LAST.frame, 6000, 'the front redraw ran');
    const y = g.player.y; g.player.y = y + 6; FRONT_SHELTER_LAST.frame = -1;
    const far = recorder(); render(far.ctx, g, 360, 640, 6001); g.player.y = y; assert.equal(FRONT_SHELTER_LAST.frame, -1, 'away from the door: one draw');
    if (empowered) { const n = (r: any) => r.stops.filter((c: string) => c === SUIT_PLATE).length; assert.ok(n(near) >= 2 * n(far) && n(far) > 0, `the suit's plates: ${n(near)} at the door, ${n(far)} away`); }
    else { const n = (r: any) => r.fills.filter((c: string) => c === POD_SHELL).length; assert.ok(n(near) >= 2 * n(far) && n(far) > 0, `the pod's shell: ${n(near)} at the door, ${n(far)} away`); }
  }
});

test('on foot the redraw is still the Wayfarer, as before', () => {
  const { g } = atDoor(); render(recorder().ctx, g, 360, 640, 7000);
  assert.equal(FRONT_SHELTER_LAST.frame, 7000); assert.equal(FRONT_SHELTER_LAST.figure, 'wayfarer');
});
