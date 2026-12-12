// A held-weapon press follows the live stick (2026-12-11): the Greatbow, the Bender's Gourd, the Quandrix Staff and the Moon Phase
// aim a press by Game.pressAimNow (the lock, else the stick's last direction), never by player.meleeAim, the record of a swing
// these weapons do not own. Each test swings the Verge Cleaver one way, switches to the weapon, then presses through the real
// update loop with the stick held the other way: the press must go along the stick. Synthetic journeys only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, frame, run, gourd } from './gourd-helpers.ts';
import { bow } from './greatbow-helpers.ts';
import { greatbowState } from '../src/greatbow.ts';
import { gourdState } from '../src/benders-gourd.ts';
import { quandrixState } from '../src/quandrix-staff.ts';
import { moonbeamItem } from '../src/moonbeam-find.ts';
import { MOONBEAM_GIFT, QUANDRIX_STAFF } from '../src/items.ts';

const cleaver = () => ({ id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 5, property: 'impact' });
const LEFT = { x: -1, y: 0 }, UP = { x: 0, y: -1 };
const near = (d: any, want: any, what: string) => assert.ok(d && Math.abs(d.x - want.x) < 1e-6 && Math.abs(d.y - want.y) < 1e-6, `${what}: ${JSON.stringify(d)}`);

// The Cleaver swung left (its swing leaves player.meleeAim pointing left), then `weapon` in hand and the stick held up.
function afterCleaver(weapon: (s: any) => any) {
  const r: any = arena({ foes: 0 }); r.s.equipment.primary = cleaver(); r.g.player.attackReadyAt = 0;
  frame(r.g, r.clock, 'attack', null, { move: LEFT }); run(r.g, r.clock, 1500);
  near(r.g.player.meleeAim, LEFT, 'the Cleaver\'s swing went left');
  r.s.equipment.primary = weapon(r.s); frame(r.g, r.clock, null, null, { move: UP });
  near(r.s.lastAim, UP, 'the stick is held up');
  return r;
}
const press = (r: any) => frame(r.g, r.clock, 'attack', 'attack', { move: UP });

test('the Greatbow draws along the live stick after another weapon\'s swing', () => {
  const r = afterCleaver((s) => bow(s)); press(r);
  near(greatbowState(r.g).hold?.dir, UP, 'the draw\'s aim'); near(r.g.player.attackVisual?.aim, UP, 'the draw pose');
});
test('the Bender\'s Gourd throws along the live stick after another weapon\'s swing', () => {
  const r = afterCleaver((s) => gourd(s)); press(r);
  const P = gourdState(r.g).press; near({ x: P.dx, y: P.dy }, UP, 'the press\'s aim'); near(r.g.player.attackVisual?.aim, UP, 'the fist\'s pose');
});
test('the Quandrix Staff casts along the live stick after another weapon\'s swing', () => {
  const r = afterCleaver(() => ({ id: QUANDRIX_STAFF.key, name: QUANDRIX_STAFF.name, slot: 'primary', power: 10, property: 'arcane' })); press(r);
  const hand = quandrixState(r.g).hands.find((h: any) => h.on); assert.ok(hand, 'a hand is cast'); near({ x: hand.dx, y: hand.dy }, UP, 'the hand\'s heading');
  near(r.g.player.attackVisual?.aim, UP, 'the cast pose');
});
test('the Moon Phase strikes along the live stick after another weapon\'s swing', () => {
  const r = afterCleaver((s) => ({ ...moonbeamItem(s), id: MOONBEAM_GIFT.id })); press(r);
  near(r.g.player.attackVisual?.aim, UP, 'the thrust\'s aim');
});
test('pressAimNow: the lock first, else the stick; Moon Phase keeps its name for it', () => {
  const r: any = arena({ foes: 1, foeAt: 3 }); r.s.lastAim = UP;
  near(r.g.pressAimNow(), UP, 'no lock: the stick'); r.g.player.meleeAim = LEFT; near(r.g.pressAimNow(), UP, 'a stale swing aim is never read');
  r.g.lockSeen = { id: r.g.enemies[0].id, x: r.g.enemies[0].x, y: r.g.player.y, at: r.g.lastUpdateNow || 0, map: r.g.map };
  r.g.save.lockedTargetId = r.g.enemies[0].id;
  const d = r.g.pressAimNow(); assert.ok(d.x > .99, `the lock wins: ${JSON.stringify(d)}`); assert.deepEqual(r.g.moonbeamAimNow(), d);
});
