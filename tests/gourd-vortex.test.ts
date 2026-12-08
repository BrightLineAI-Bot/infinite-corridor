// The Bender's Gourd's vortex (benders-gourd.ts tickVortex, clapVortex): it erupts at the target at the full point, draws the
// unanchored in (at most maxPull), Soaks and ticks everything in it, moves with a drag, claps, and then waits out its cooldown.
// A Soaked foe freezes faster (tool-sweep.ts sweepFreezeHit x BENDERS_GOURD.soakedFreeze).
import test from 'node:test';
import assert from 'node:assert/strict';
import { BENDERS_GOURD } from '../src/benders-gourd.ts';
import { soaked } from '../src/cloudfront.ts';
import { sweepFreezeHit } from '../src/tool-sweep.ts';
import { arena, frame, run, lost } from './gourd-helpers.ts';

const G = BENDERS_GOURD, FULL = (G.hold.grace + G.tiers.full) * 1000;

test('the vortex erupts at the target, draws ordinary foes in (anchored never), Soaks and ticks them', () => {
  const { g, clock } = arena({ foes: 3, foeAt: 3 }); g.enemies[1].y = 11.2; g.enemies[2].y = 8.8; g.enemies[2].boss = true;
  const y1 = g.enemies[1].y, y2 = g.enemies[2].y;
  frame(g, clock, 'attack', 'attack'); run(g, clock, FULL + 20, 'attack', { pin: false }); assert.equal(g.gourd.vortex.on, true);
  const V = g.gourd.vortex, d0 = Math.abs(g.enemies[1].y + .45 - V.y);
  for (const e of g.enemies) e.speedMultiplier = 0;
  run(g, clock, 400, 'attack', { pin: false });
  assert.ok(Math.abs(g.enemies[1].y + .45 - V.y) < d0 && g.enemies[1].y !== y1, 'drawn in');
  assert.ok(!V.grab.includes(g.enemies[2].id) && V.grab.includes(g.enemies[1].id), 'a boss is never drawn in (it holds its ground); the ordinary foe is'); void y2;
  assert.ok(g.enemies.every((e: any) => soaked(e, clock.t - 20)), 'all Soaked'); assert.ok(lost(g) > 0);
  assert.ok(V.n <= G.vortex.maxPull);
});

test('a drag moves the churning vortex; the clap starts the cooldown and a hold on cooldown gives no vortex', () => {
  const { g, clock } = arena(); frame(g, clock, 'attack', 'attack'); run(g, clock, FULL + 20, 'attack');
  const x0 = g.gourd.vortex.x, y0 = g.gourd.vortex.y; run(g, clock, 300, 'attack', { drag: { x: 0, y: 80 } });
  assert.ok(g.gourd.vortex.y > y0 + .2, `dragged (${y0} -> ${g.gourd.vortex.y})`); void x0;
  frame(g, clock); assert.equal(g.gourd.vortex.on, false); const ready = g.gourdVortexReadyAt;
  assert.ok(Math.abs(ready - (clock.t - 1000 / 60 + G.vortex.cooldown * 1000)) < 1, `cooldown ${ready - clock.t}`);
  frame(g, clock, 'attack', 'attack'); run(g, clock, FULL + 300, 'attack'); assert.equal(g.gourd.vortex.on, false, 'on cooldown');
});

test('the vortex with no foe erupts ahead (cut at a wall) and claps itself at churnMax', () => {
  const { g, clock } = arena({ foes: 0 }); for (const t of g.map.tiles) if (t.x === 12) t.blocked = true;
  frame(g, clock, 'attack', 'attack'); run(g, clock, FULL + 20, 'attack'); assert.ok(g.gourd.vortex.on && g.gourd.vortex.x < 12, `cut short ${g.gourd.vortex.x}`);
  run(g, clock, G.vortex.churnMax * 1000 + 50, 'attack'); assert.equal(g.gourd.vortex.on, false); assert.equal(g.gourd.clap.kind, 'auto');
});

test('a Soaked foe freezes soakedFreeze faster from a freezing touch', () => {
  const { g, clock } = arena({ foes: 2 }); const [a, b] = g.enemies; b.x = 25; b.y = 25;
  frame(g, clock, 'attack', 'attack'); run(g, clock, FULL + 300, 'attack'); // a is Soaked by the vortex; b stands far off
  assert.ok(soaked(a, g.lastUpdateNow)); for (const q of g.enemies) q.sweepFreeze = undefined;
  assert.ok(!soaked(b, g.lastUpdateNow + 1e7));
  sweepFreezeHit(g, a, .4); sweepFreezeHit(g, b, .4);
  assert.ok(Math.abs(a.sweepFreeze.build - .4 * G.soakedFreeze) < 1e-9 || a.sweepFreeze.left > 0, `wet ${JSON.stringify(a.sweepFreeze)}`);
  assert.ok(Math.abs(b.sweepFreeze.build - .4) < 1e-9, `dry ${JSON.stringify(b.sweepFreeze)}`);
});
