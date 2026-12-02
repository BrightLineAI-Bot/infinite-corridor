// Stone pickup (Tim, 2026-11-30: "Collecting them always says 'Nothing nearby responds'"). Act at an open-world rock chips its
// one stone, and the next Act breaks it to rubble (renderer.ts draws a broken rock as low rubble: the "it fell, I got it" cue).
// Breaking used to need Might 3 (release 225), so a journey retrained into Focus got the chip and then "Nothing nearby responds"
// beside a rock that never fell. Now a chipped open-world rock breaks at any Might; moving one, and a story rock, keep
// DIG.rockMight. Drives the real Game.interact path on generated overworld sections, on foot (both bodies), in the robot and the
// power suit, riding the Strider Rig, and with Close View on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { validActions } from '../src/interactions.ts';
import { DIG } from '../src/digging.ts';
import { STRIDER_RIG } from '../src/strider-rig.ts';

// A generated open-world rock with nothing else Act could pick within reach of the spot beside it.
function findRock(g: any) {
  for (let rx = -4; rx <= 4; rx++) for (let ry = -4; ry <= 4; ry++) {
    if (rx === 0 && ry === 0) continue;
    g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
    for (const o of g.map.objects) {
      if (o.kind !== 'rock' || !o.environmental || o.strange || o.state !== 'sealed') continue;
      const spot = { x: o.x + 1, y: o.y };
      if (g.map.objects.some((q: any) => q !== o && Math.hypot(q.x - spot.x, q.y - spot.y) < 3)) continue;
      return { rx, ry, id: o.id, spot };
    }
  }
  throw new Error('no lone rock found');
}

const STATES: Record<string, (g: any) => void> = {
  'on foot (male body)': (g) => { g.save.wayfarer = { ...(g.save.wayfarer || {}), body: 'male' }; },
  'on foot (female body)': (g) => { g.save.wayfarer = { ...(g.save.wayfarer || {}), body: 'female' }; },
  'in the robot': (g) => { g.save.mech = { ...(g.save.mech || {}), built: true, active: true, mode: 'robot', plate: 100, fuel: 1, cooldown: 0, empowered: false }; assert.ok(g.mechUp()); },
  'in the power suit': (g) => { g.save.mech = { ...(g.save.mech || {}), built: true, active: true, mode: 'robot', plate: 100, fuel: 1, cooldown: 0, empowered: true }; assert.ok(g.mechUp()); },
  'riding the Strider Rig': (g) => { g.save.consumables.striderRig = 1; assert.ok(g.useConsumable(STRIDER_RIG.item, 1000), g.message); assert.equal(g.save.striderRig.riding, true); },
  'with Close View on': (g) => { g.save.closeView = true; g.save.overworldCloseView = true; },
};

function setup(might: number, state: string) {
  const s: any = freshSave(); s.seed = 'STONE-PICKUP'; s.stats.Might = might; s.materials.stone = 0;
  const g: any = new Game(s, 0), at = findRock(g);
  g.rx = at.rx; g.ry = at.ry; g.loadArea('overworld', false);
  Object.assign(g.player, { x: at.spot.x, y: at.spot.y, facing: 'left' });
  STATES[state](g);
  return { g, s, at, rock: () => g.map.objects.find((o: any) => o.id === at.id) };
}

for (const might of [1, 5]) for (const state of Object.keys(STATES)) {
  test(`Might ${might}, ${state}: Act chips the rock's stone, then breaks it to rubble`, () => {
    const { g, s, at, rock } = setup(might, state);
    assert.equal(g.nearestObject()?.id, at.id, 'Act finds the rock');
    const first = g.interact(null);
    assert.equal(first.ok, true, first.message); assert.match(first.message, /chip a stone free/);
    assert.equal(s.materials.stone, DIG.stone.chip, 'one stone');
    assert.equal(rock().state, 'sealed', 'the chip leaves it standing');
    const second = g.interact(null);
    assert.equal(second.ok, true, `the second Act still responds: ${second.message}`);
    assert.notEqual(second.message, 'Nothing nearby responds.');
    assert.equal(rock().state, 'broken', `the rock falls to rubble (the gathered cue): ${second.message}`);
    assert.equal(s.materials.stone, DIG.stone.chip, 'breaking adds none (release 275: every rock gives one)');
    assert.deepEqual(validActions(rock(), s), [], 'rubble takes no more presses');
    assert.equal(g.nearestObject(), null);
    // leave and come back: the rubble stays rubble, the stone stays gathered
    g.snapshotArea(); g.rx = at.rx + 1; g.loadArea('overworld', false); g.snapshotArea(); g.rx = at.rx; g.loadArea('overworld', false);
    assert.equal(rock().state, 'broken'); assert.equal(s.materials.stone, DIG.stone.chip);
  });
}

test('a Might-1 Wayfarer moves no rock, and a story rock still needs DIG.rockMight to break', () => {
  const s: any = freshSave(); s.stats.Might = 1;
  const env = { id: 'env-rock-x', kind: 'rock', state: 'sealed', actions: ['move', 'break'], environmental: true };
  const story = { id: 'rock-1', kind: 'rock', state: 'sealed', actions: ['move', 'break'] };
  assert.deepEqual(validActions(env, s), ['chip']);
  s.worldFlags['env-rock-x:chip'] = true; s.worldFlags['rock-1:chip'] = true;
  assert.deepEqual(validActions(env, s), ['break'], 'never move');
  assert.deepEqual(validActions(story, s), [], 'a story rock keeps its Might gate');
  s.stats.Might = DIG.rockMight;
  assert.deepEqual(validActions(env, s), ['break', 'move']); assert.deepEqual(validActions(story, s), ['break', 'move']);
});

test('a full pouch: the chip refuses and leaves the stone for later; the rock is not broken past it', () => {
  const { g, s, rock } = setup(1, 'on foot (male body)');
  s.materials.stone = DIG.carryStone;
  const r = g.interact(null); assert.equal(r.ok, false); assert.match(r.message, /no more stone/);
  assert.equal(rock().state, 'sealed'); assert.deepEqual(validActions(rock(), s), ['chip']);
});
