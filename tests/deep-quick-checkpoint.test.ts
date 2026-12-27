// The Deep's quick tap (Tim, 2026-12-27: "it keeps starting me at level one... take me to the deepest checkpoint"): Act on a shaft
// with no floor chosen goes to the deepest checkpoint reached; the panel still offers floor 1 and each checkpoint by name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { shaftHere, deepIdFor, deepShaft, startFloors, THE_DEEP } from '../src/the-deep.ts';

const SEED = 'DEEP677';
function atShaft(best: number) {
  for (let rx = 6; rx < 90; rx++) for (let ry = -30; ry < 30; ry++) if (shaftHere(SEED, rx, ry)) {
    const s: any = freshSave(); s.seed = SEED; s.level = 30; deepShaft(s, deepIdFor(SEED, rx, ry)).best = best;
    const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
    const o = g.map.objects.find((q: any) => q.kind === 'deepShaft'); if (o) { g.player.x = o.x; g.player.y = o.y; return { s, g, o }; }
  }
  throw new Error('no shaft');
}

test('a quick tap takes the deepest checkpoint; a chosen floor is honoured; with none reached it is floor 1', () => {
  const a = atShaft(11); assert.deepEqual(a.o.actions, ['descend:1', 'descend:5', 'descend:10']);
  assert.ok(a.g.interact(null, a.o.id).ok); assert.equal(a.g.area, 'dungeon'); assert.equal(a.g.map.deepFloor, 10, 'the deepest checkpoint');
  const b = atShaft(11); assert.ok(b.g.interact('descend:1', b.o.id).ok); assert.equal(b.g.map.deepFloor, 1, 'floor 1 when chosen');
  const c = atShaft(11); assert.ok(c.g.interact('descend:5', c.o.id).ok); assert.equal(c.g.map.deepFloor, 5);
  const d = atShaft(3); assert.ok(d.g.interact(null, d.o.id).ok); assert.equal(d.g.map.deepFloor, 1, 'no checkpoint yet: floor 1');
  assert.equal(startFloors({ best: 11 }).at(-1), 2 * THE_DEEP.checkpointEvery);
});
