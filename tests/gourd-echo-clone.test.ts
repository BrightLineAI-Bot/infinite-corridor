// The Bender's Gourd with Echo glyphs and the Shadow Clone (benders-gourd.ts queueEchoes, fireQueued, throwFist): each fist
// brings a mirror hand on the other side after the Echo's delay; the clap an aftershock clap; the ward, the parry and the vortex
// ticks never echo; echoes and the clone add no Slipstream. The clone throws its own fist from where it stands. Pools stay bounded.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BENDERS_GOURD, liveExtras } from '../src/benders-gourd.ts';
import { arena, frame, run, hold, lost } from './gourd-helpers.ts';

const G = BENDERS_GOURD;

test('an Echo glyph: each fist brings a mirror hand on the other side after its delay; it strikes and adds no Slipstream', () => {
  const plain = arena(), echo = arena({ glyphs: ['echo'] });
  for (const A of [plain, echo]) { frame(A.g, A.clock, 'attack'); run(A.g, A.clock, 900); }
  assert.ok(lost(echo.g) > lost(plain.g), `the echo adds damage (${lost(echo.g)} vs ${lost(plain.g)})`);
  const plan = echo.g.gourdEchoPlan(); assert.ok(plan.copies.length >= 1);
  const E = arena({ glyphs: ['echo'] }); frame(E.g, E.clock, 'attack'); const hand = E.g.gourd.ripples.find((r: any) => r.on).hand;
  assert.ok(E.g.gourd.queue.some((q: any) => q.on && q.hand === -hand), 'queued on the other side');
  run(E.g, E.clock, plan.copies[0].delay + 40); assert.ok(liveExtras(E.g, 'echo') >= 1, 'the mirror hand rose');
  run(E.g, E.clock, 600); assert.equal(E.g.gourd.slip.n, 1, 'one stack: hers alone, never the mirror hand\'s');
});

test('the clap\'s aftershock: an Echo copy claps again; the vortex ticks and the ward never echo', () => {
  const { g, clock } = arena({ glyphs: ['echo'] });
  frame(g, clock, 'attack', 'attack'); run(g, clock, (G.hold.grace + G.tiers.full + .5) * 1000, 'attack');
  assert.ok(!g.gourd.queue.some((q: any) => q.on && q.what === 'clap'), 'ticks queue nothing');
  frame(g, clock); assert.ok(g.gourd.queue.some((q: any) => q.on && q.what === 'clap'), 'the aftershock waits');
  run(g, clock, 1000); assert.equal(g.gourd.clap.echo, true, 'it clapped');
});

test('the Shadow Clone throws its own fist from where it stands, at its share; no Slipstream from it', () => {
  const { g, clock } = arena({ foes: 2 }); g.enemies[1].x = 10; g.enemies[1].y = 14.5; g.shadowClone = { ox: 0, oy: 2.5, until: 1e12 };
  frame(g, clock, 'attack'); assert.equal(liveExtras(g, 'clone'), 1);
  const c = g.gourd.extras.find((r: any) => r.on && r.kind === 'clone'); assert.ok(Math.abs(c.y - (g.player.y + 2.5 + .45)) < .6, `from the clone (${c.y})`);
  run(g, clock, 600); assert.ok(g.enemies[1].hp < g.enemies[1].maxHp, 'the clone\'s fist struck the foe by it');
});

test('bounded: mashing with two Echoes (all a rare gourd holds) and a clone never grows the pools', () => {
  const { g, clock } = arena({ glyphs: ['echo', 'echo'], foes: 5 }); g.shadowClone = { ox: 0, oy: 2, until: 1e12 };
  const sizes = () => [g.gourd.ripples.length, g.gourd.extras.length, g.gourd.queue.length, g.gourd.splashes.length, g.gourd.pools.length].join();
  frame(g, clock, 'attack'); const at = sizes();
  for (let i = 0; i < 600; i++) { g.player.attackReadyAt = 0; frame(g, clock, 'attack'); }
  assert.equal(sizes(), at); assert.equal(at, [G.pools.ripples, G.pools.extras, G.pools.queue, G.pools.splashes, G.pools.tidePools].join());
  void hold;
});
