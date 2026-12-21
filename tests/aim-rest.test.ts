// AIM_AT_REST (Tim, 2026-12-21, "I'm not able to attack some enemies"). The Moon Phase (and the Greatbow and the Architect's
// Compass, which share its press aim: Game.heldAimNow) aims, with the stick at rest, at the lock or else the swings' auto aim, and
// only with no foe in range along the stick's last direction; with the stick moving, along the stick. And a lock the swing cannot
// reach (two or more levels away: bodyReach) does not steer a swing (Game.meleeAimAt); the lock itself stays.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELEVATION_REACH } from '../src/game.ts';
import { moonbeamItem } from '../src/moonbeam-find.ts';
import { arena, foe, frame, run, hold, lost } from './gourd-helpers.ts';

function moonRoom(foes: any[]) {
  const r: any = arena({ foeAt: 30 }); r.s.equipment.primary = moonbeamItem(r.s); r.g.player.attackReadyAt = 0;
  r.g.enemies = foes; r.s.lastAim = { x: -1, y: 0 }; r.g.player.facing = 'left'; // the stick last pointed away from them
  const aims: any[] = [], vis = r.g.moonbeamVisual.bind(r.g);
  r.g.moonbeamVisual = (move: string, now: number, d: any, ...rest: any[]) => { if (/^tap|auger|spin|medium/.test(move)) aims.push({ move, x: d.x, y: d.y }); return vis(move, now, d, ...rest); };
  return { ...r, aims };
}
const below = () => [foe('ashling', 10, 10.8, 'h1', 5000), foe('ashling', 10.3, 10.8, 'h2', 5000), foe('ashling', 9.7, 10.8, 'h3', 5000)];

test('at rest, foes beside her: Moon Phase taps and a charge let go both turn to them, not the stick\'s last direction', () => {
  const r = moonRoom(below()), { g, clock } = r;
  run(g, clock, 50); frame(g, clock, 'attack'); run(g, clock, 400);
  assert.ok(lost(g) > 0, 'the tap struck the foes beside her');
  assert.ok(r.aims[0].y > .9, `the tap went at them (aim ${JSON.stringify(r.aims[0])})`);
  const tapLoss = lost(g); run(g, clock, 300);
  hold(g, clock, 1500); run(g, clock, 800); // a charge, let go with the stick at rest (freshAim: moonbeamAimNow)
  assert.ok(lost(g) > tapLoss, 'the charge struck them too');
  const charge = r.aims[r.aims.length - 1]; assert.ok(charge.y > .9, `the charge went at them (aim ${JSON.stringify(charge)})`);
  assert.deepEqual(g.save.lastAim, { x: -1, y: 0 }, 'the stick\'s last direction is kept for later');
});

test('with the stick moving: a tap keeps the swing wrapper\'s auto aim (as in 1342); a charge let go keeps the stick', () => {
  const r = moonRoom([foe('ashling', 11.2, 10, 'right', 5000)]), { g, clock } = r, move = { x: 0, y: -1 };
  run(g, clock, 50, null, { move }); frame(g, clock, 'attack', null, { move }); run(g, clock, 300, null, { move });
  assert.ok(r.aims.length > 0); assert.ok(r.aims[0].x > .9, `the tap turned to the foe in reach (aim ${JSON.stringify(r.aims[0])})`);
  assert.ok(lost(g) > 0, 'and struck it'); assert.equal(g.stickMoving(), true);
  const c = moonRoom([foe('ashling', 11.2, 10, 'right', 5000)]); c.g.enemies[0].x = 30; // no foe near: the charge follows the stick
  run(c.g, c.clock, 50, null, { move }); hold(c.g, c.clock, 1500, { move }); run(c.g, c.clock, 300, null, { move });
  const last = c.aims[c.aims.length - 1]; assert.ok(last.y < -.9, `the charge went along the stick (aim ${JSON.stringify(last)})`);
});

test('at rest with no foe in range, the stick\'s last direction is used', () => {
  const r = moonRoom([foe('ashling', 10, 16, 'far', 5000)]), { g, clock } = r;
  run(g, clock, 50); frame(g, clock, 'attack'); run(g, clock, 300);
  assert.ok(r.aims[0].x < -.99, `along lastAim (aim ${JSON.stringify(r.aims[0])})`); assert.equal(lost(g), 0);
  assert.equal(g.restAutoAim(), null);
});

test('Moon Phase: a lock it can strike steers it at rest; a lock far below does not', () => {
  const near = foe('ashling', 10, 11, 'near', 5000), far = foe('ashling', 13, 10, 'far', 5000);
  const r = moonRoom([near, far]), { g } = r;
  g.lockTarget('far'); g.noteLockSeen(); const d = g.heldAimNow(); assert.ok(d.x > .99, 'a reachable lock wins at rest, as before');
  assert.ok(g.moonbeamAim({ x: 0, y: 1 }).x > .99, 'and steers the action');
  far.farBelow = true;
  const e = g.heldAimNow(); assert.ok(e.y > .99, `a lock far below gives way to the auto aim (${JSON.stringify(e)})`);
  assert.ok(g.moonbeamAim(e).y > .99, 'and does not steer the action'); assert.ok(g.greatbowAim(e).y > .99); assert.ok(g.compassAim(e).y > .99);
  far.farBelow = false; g.lockTarget('far'); far.y = 10; g.map.landscape = { v: 1 }; for (const t of g.map.tiles) t.elev = t.x === 13 ? ELEVATION_REACH.levels : 0;
  assert.ok(g.heldAimNow().x > .99, 'two levels up (not far below): Moon Phase blows ignore height, so the lock still steers it');
});

// A flat floor with a ledge two levels up at x 11-13 (y 9-11), on a landscape section; a salvage blade in hand.
function ledgeRoom() {
  const r: any = arena({ foeAt: 30 }), { g, s } = r;
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 6, basePower: 6, upgradeRank: 0, property: 'steady', glyphs: [null] };
  g.map.landscape = { v: 1 };
  for (const t of g.map.tiles) t.elev = t.x >= 11 && t.x <= 13 && t.y >= 9 && t.y <= 11 ? ELEVATION_REACH.levels : 0;
  const up = foe('ashling', 11.3, 10, 'on-ledge', 5000), behind = foe('ashling', 8.9, 10.2, 'behind', 5000);
  g.enemies = [up, behind]; g.player.facing = 'right'; g.player.attackReadyAt = 0; return { ...r, up, behind };
}

test('a lock two levels up does not steer the swing: that press auto-aims at a reachable foe, and the lock stays', () => {
  const { g, clock, up, behind } = ledgeRoom();
  g.lockTarget('on-ledge'); assert.equal(g.bodyReach(up), false);
  const d = g.meleeAimAt(1.7, 32); assert.ok(d && d.x < 0, 'the swing turns to the reachable foe'); assert.equal(g.aimMark?.id, 'behind');
  run(g, clock, 50); frame(g, clock, 'attack'); run(g, clock, 500);
  assert.ok(behind.hp < behind.maxHp, 'the reachable foe was struck'); assert.equal(up.hp, up.maxHp);
  assert.equal(g.lockedTarget()?.id, 'on-ledge', 'the lock is kept (Close View lock-on still tracks it)');
  g.enemies = [up]; assert.equal(g.meleeAimAt(1.7, 32), null, 'alone, nothing to aim at: the stick\'s direction is used');
});

test('a reachable lock still steers the swing over a nearer foe', () => {
  const { g, up, behind } = ledgeRoom();
  for (const t of g.map.tiles) t.elev = t.x >= 11 && t.x <= 13 && t.y >= 9 && t.y <= 11 ? 1 : 0; // one level up: reachable
  g.lockTarget('on-ledge'); assert.equal(g.bodyReach(up), true);
  const d = g.meleeAimAt(1.7, 32); assert.ok(d && d.x > 0, 'the lock wins'); assert.equal(g.aimMark?.id, 'on-ledge');
  assert.ok(behind);
});
