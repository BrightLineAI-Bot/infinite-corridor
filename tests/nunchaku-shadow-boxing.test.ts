// The Nunchaku under Shadow Boxing (Tim, 2026-12-07: "the same as the Iron Fists, including the teleport"): a press with no
// explicit direction is carried to the foe by spell-aegis.ts shadowBoxStep, under the fists' own rules (the lock or the nearest
// foe within reach + stick, a step only when the gap is past reach x .9 and within reach + stick + 1, stopping at
// max(.8, reach x .7), never through a wall), on the shared gate. Links and the beat carry across the step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NUNCHAKU, nunchakuState } from '../src/tool-nunchaku.ts';
import { BRAWLER } from '../src/brawler-spells.ts';
import { arena, frame, run, DT } from './nunchaku-helpers.ts';

const S = NUNCHAKU.slash, B = BRAWLER['shadow-boxing'];
const boxed = (opts: any = {}) => { const a = arena({ foeAt: 3.5, ...opts }); a.g.boxingUntil = 1e12; return a; };
const press = (g: any, t: number, dir: any = null) => { g.lastUpdateNow = t; return g.brawlerTool('nunchaku', t, dir); };
const gap = (g: any, e = g.enemies[0]) => Math.hypot(e.x - g.player.x, e.y - g.player.y);

test('with Shadow Boxing a press carries the Wayfarer to the foe, as a fist press does; the slash lands', () => {
  const { g, clock } = boxed(); const hp = g.enemies[0].hp, x0 = g.player.x;
  assert.equal(press(g, clock.t), true); const fx0 = g.effects.filter((f: any) => f.kind === 'nunchaku')[0]; assert.ok(g.player.x > x0 + 1, `carried from ${x0} to ${g.player.x}`);
  assert.ok(gap(g) <= Math.max(.8, S.boxReach * .7) + .26, `stops at the reach: ${gap(g)}`);
  frame(g, clock); assert.ok(g.enemies[0].hp < hp, 'the slash lands');
  // its damage: + Shadow Boxing's share
  const plain = arena(); plain.g.toolReadyAt = 0; press(plain.g, plain.clock.t); const fx = (x: any) => x.effects.filter((f: any) => f.kind === 'nunchaku')[0];
  assert.equal(fx0.damage, Math.round(plain.g.toolPower() * S.share * (1 + B.damage))); assert.equal(fx0.healShare, B.heal); assert.ok(fx(plain.g).damage < fx0.damage);
  // a fist's later step under Shadow Boxing goes the same way (the rule the press follows)
  const f = boxed(); f.g.fistCombo = { step: 1, until: f.clock.t + 900, landed: [true], lead: 'right', level: 0 }; f.g.lastUpdateNow = f.clock.t;
  const px0 = f.g.player.x; f.g.fistPress(f.clock.t, null, null); assert.ok(f.g.player.x > px0 + 1, 'the fist is carried too');
});

test('without Shadow Boxing, with an explicit direction, out of range or past a wall: no step', () => {
  { const { g, clock } = arena({ foeAt: 3.5 }); const x0 = g.player.x; press(g, clock.t); assert.equal(g.player.x, x0, 'no boxing'); }
  { const { g, clock } = boxed(); const x0 = g.player.x; press(g, clock.t, { x: 1, y: 0 }); assert.equal(g.player.x, x0, 'an explicit aim'); }
  { const { g, clock } = boxed({ foeAt: S.boxReach + B.stick + 2 }); const x0 = g.player.x; press(g, clock.t); assert.equal(g.player.x, x0, 'too far'); }
  { const { g, clock } = boxed({ foeAt: 1.5 }); const x0 = g.player.x; press(g, clock.t); assert.equal(g.player.x, x0, 'already within reach'); }
  { const { g, clock } = boxed(); g.map.tiles[10 * 32 + 12].blocked = true; press(g, clock.t); assert.ok(g.player.x < 11.6, `stopped short of the wall: ${g.player.x}`);
    assert.equal(g.map.tiles[Math.round(g.player.y) * 32 + Math.round(g.player.x)].blocked, false); }
  { const { g, clock } = boxed(); g.enemies[0].boss = true; const x0 = g.player.x; press(g, clock.t); assert.ok(g.player.x > x0 + 1, 'a boss is reached the same way'); }
});

test('the shared gate holds across a step, and links and the beat carry across it', () => {
  const { g, clock } = boxed({ foeAt: 1.2 }); frame(g, clock, 'attack'); for (let i = 0; i < 20 && g.nunchaku?.last !== 'fist'; i++) frame(g, clock); // the jab lands
  assert.equal(g.nunchaku.last, 'fist');
  g.enemies[0].x = g.player.x + 3.5; const B0 = g.fistBeat; assert.ok(B0);
  while (clock.t < B0.opens + 5) frame(g, clock); g.toolReadyAt = 0; const x0 = g.player.x; frame(g, clock, 'tool');
  assert.ok(g.player.x > x0 + 1, 'carried'); assert.match(g.message, /Perfect timing/, `on the beat across the step (${g.message}; ${clock.t} vs ${JSON.stringify(B0)} gate ${g.fistRecoverUntil})`);
  assert.ok(g.fistRecoverUntil > clock.t, 'the gate closed behind it'); run(g, clock, 100); assert.equal(nunchakuState(g).links, NUNCHAKU.link.beatGain, 'linked');
  // the next fist on the nunchaku's beat
  const B1 = g.fistBeat; while (clock.t < B1.opens + 5) frame(g, clock); frame(g, clock, 'attack'); run(g, clock, 150);
  assert.equal(g.nunchaku.links, NUNCHAKU.link.beatGain * 2);
});

test('bounds: 60 s of boxed presses against a foe that keeps backing off: no NaN, the pools fixed, never in a wall', () => {
  const { g, clock } = boxed({ foes: 3 }); frame(g, clock); const N = nunchakuState(g), pools = [N.strikes, N.crescents, N.slashes, N.bursts].map((a: any) => a.length);
  let maxFx = 0;
  for (let i = 0; i < 3600; i++) {
    if (i % 20 === 0) for (const e of g.enemies) { e.x = Math.min(28, g.player.x + 3 + (i % 3)); e.y = 10 + (e.id === 'foe1' ? .4 : 0); }
    g.toolReadyAt = 0; g.fistRecoverUntil = 0; frame(g, clock, i % 2 ? 'tool' : 'attack', i % 7 ? null : 'tool');
    if (g.player.x > 26) g.player.x = 6;
    assert.ok(Number.isFinite(g.player.x) && Number.isFinite(g.player.y)); assert.equal(g.map.tiles[Math.round(g.player.y) * 32 + Math.round(g.player.x)].blocked, false);
    maxFx = Math.max(maxFx, g.effects.length);
  }
  assert.deepEqual([N.strikes, N.crescents, N.slashes, N.bursts].map((a: any) => a.length), pools); assert.ok(N.scratch.length <= S.maxHits);
  assert.ok(maxFx < 60, `effects bounded: ${maxFx}`); assert.ok(N.links >= 0 && N.links <= 16 && Number.isFinite(N.since) && Number.isFinite(N.idle));
  assert.ok(DT > 0);
});
