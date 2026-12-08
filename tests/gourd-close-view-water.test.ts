// The Bender's Gourd's water in Close View's floor layer (Tim, after r1202: the attacks in the real Close View). The fists on their
// columns, the Tide Fist, the clap's two palms, the ward and the rest that stands up are Close View models now
// (benders-gourd-view.ts GOURD_WATER_MODELS; tests/gourd-water-models.test.ts); the floor keeps the ripples, rings, pools, the
// vortex's spiral and Slipstream's trail. The Standard View draws them all flat as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BENDERS_GOURD as G, gourdState } from '../src/benders-gourd.ts';
import { drawGourd, GOURD_LOOK } from '../src/benders-gourd-view.ts';

// A canvas stub that only counts non-finite numbers and draw calls.
function stub() {
  const st: any = { globalAlpha: 1, lineWidth: 1, fillStyle: '', strokeStyle: '', lineCap: '', lineJoin: '' }, out = { bad: 0, calls: 0 };
  const ctx: any = new Proxy(st, { get: (t, k) => (k in t ? t[k] : (...a: any[]) => { out.calls++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) out.bad++; }),
    set: (t, k, v) => { if (typeof v === 'number' && !Number.isFinite(v)) out.bad++; t[k] = v; return true; } });
  return { ctx, out };
}
// Every effect at once: a rising fist and its mirror hand, a crash with its pool, the Tide Fist, the clap, the ward, the vortex, the trail.
function scene(now = 1000) {
  const game: any = { player: { x: 10, y: 10, facing: 'right', hp: 10 }, lastUpdateNow: now, enemies: [], save: { equipment: {} } }, K = gourdState(game);
  const rise = (r: any, kind: string, crash: boolean) => Object.assign(r, { on: true, kind, phase: 'rise', hand: 1, x: 13, y: 10.5, dx: 1, dy: 0, t: G.fist.contact * .6, crash, scale: kind === 'own' ? 1 : G.extra.scale });
  rise(K.ripples[0], 'own', false); rise(K.ripples[1], 'own', true); rise(K.extras[0], 'echo', false);
  Object.assign(K.pools[0], { on: true, x: 13, y: 10.5, left: 1 });
  Object.assign(K.tide, { life: G.tide.life * .7, x: 12, y: 10.5, ax: 1, ay: 0, r: G.tide.slam, punch: false });
  Object.assign(K.clap, { life: G.clap.life * .75, x: 13, y: 10.5, ax: 1, ay: 0, neg: G.clap.spread, pos: G.clap.spread, kind: 'perfect', echo: false });
  game.gourdWardUntil = now + G.ward.ms * .8; game.gourdPerfectUntil = now + 100;
  Object.assign(K.vortex, { on: true, x: 13, y: 10.5, ax: 1, ay: 0, age: .4 });
  const S = K.slip; S.n = G.slipstream.cap; S.max = true; S.k = 1; S.count = G.slipstream.trail; for (let i = 0; i < S.count; i++) { S.trail[i * 2] = 10 - i * .2; S.trail[i * 2 + 1] = 10.8; }
  return game;
}
const toScreen = (q: any) => [200 + (q.x - 10) * 40, 200 + (q.y - 10) * 40];

test('Close View: the standing water is models (gourd-water-models.test.ts), so the floor layer hands over no cards and draws only the floor; the Standard View draws it all flat', () => {
  const game = scene(), seen: any[] = [], capture = { captureActor: (spec: any) => { seen.push(spec); return true; } };
  const a = stub(); drawGourd(a.ctx, game, toScreen, 40, 1.2, capture);
  assert.equal(a.out.bad, 0, 'no NaN on the floor'); assert.equal(seen.length, 0, 'no upright cards any more');
  assert.ok(a.out.calls > 0, 'the floor still has its rings, pools, the vortex\'s spiral and the trail');
  const none = stub(); drawGourd(none.ctx, game, toScreen, 40, 1.2, null); assert.equal(none.out.bad, 0);
  assert.ok(none.out.calls > a.out.calls, 'the Standard View draws the standing water itself');
  const again = stub(); drawGourd(again.ctx, game, toScreen, 40, 1.3, capture); assert.equal(again.out.calls, a.out.calls, 'the same floor every frame');
});

test('the water\'s shapes are data (GOURD_LOOK), frozen, and the ward fits its card', () => {
  for (const k of ['fist', 'tide', 'clap', 'ward', 'trail'] as const) assert.ok(Object.isFrozen((GOURD_LOOK as any)[k]), k);
  assert.ok(GOURD_LOOK.ward.radius < 1.05, 'the ward\'s ring inside the card\'s half width (1.05 tiles)');
  assert.ok(GOURD_LOOK.fist.size > 0 && GOURD_LOOK.fist.crash > GOURD_LOOK.fist.size && GOURD_LOOK.tide.size > GOURD_LOOK.fist.size, 'the tap the smallest fist, the crash larger, the Tide Fist the largest');
});
