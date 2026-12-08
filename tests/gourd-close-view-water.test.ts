// The Bender's Gourd's water standing up in Close View (Tim, after r1202: the attacks in the real Close View). The fists on their
// columns, the Tide Fist, the clap's two palms and the ward are handed to close-view.ts as upright cards (capture.captureActor,
// no model); the floor keeps the ripples, rings, pools, the vortex and Slipstream's trail. One spec per fixed slot, reused every
// frame (no allocation), bounded by the pools; the Standard View draws them flat as before.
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

test('Close View: the fists, the Tide Fist, the palms and the ward stand up as cards (no model), one reused spec a slot; the Standard View draws them flat', () => {
  const game = scene(), seen: any[] = [], capture = { captureActor: (spec: any) => { seen.push(spec); return true; } };
  const a = stub(); drawGourd(a.ctx, game, toScreen, 40, 1.2, capture);
  assert.equal(a.out.bad, 0, 'no NaN on the floor');
  // two of hers rising (a tap and a crash), the mirror hand, the Tide Fist, two palms, the ward: seven cards
  assert.equal(seen.length, 7, `${seen.length} cards`);
  const max = G.pools.ripples + G.pools.extras + 1 + 2 + 1;
  for (const u of seen) {
    assert.equal(u.sample(), null, 'no model: drawn as an upright card'); assert.ok(u.source && typeof u.source === 'object', 'a stable source');
    assert.ok([u.x, u.y, u.height].every(Number.isFinite) && u.height > 0 && u.height < 2.35, `a card ${u.height.toFixed(2)} tall, inside the card`);
    const c = stub(); u.draw(c.ctx, 40); assert.equal(c.out.bad, 0, 'its card draws finite'); assert.ok(c.out.calls > 0, 'and draws something');
  }
  assert.ok(seen.length <= max, `bounded by the slots (${max})`);
  // the next frame reuses the very same specs (nothing allocated for them)
  const again: any[] = []; drawGourd(stub().ctx, game, toScreen, 40, 1.3, { captureActor: (spec: any) => { again.push(spec); return true; } });
  assert.equal(again.length, seen.length); for (let i = 0; i < seen.length; i++) assert.equal(again[i], seen[i], 'the same spec object');
  // a refused card falls back to the flat drawing (the Standard View path)
  const flat = stub(), none = stub(); drawGourd(flat.ctx, game, toScreen, 40, 1.2, { captureActor: () => false }); drawGourd(none.ctx, game, toScreen, 40, 1.2, null);
  assert.equal(flat.out.calls, none.out.calls, 'refused cards are drawn flat, exactly as the Standard View draws them');
  assert.ok(none.out.calls > a.out.calls, 'the Standard View draws the standing water itself');
});

test('the water\'s shapes are data (GOURD_LOOK), frozen, and the ward fits its card', () => {
  for (const k of ['fist', 'tide', 'clap', 'ward', 'trail'] as const) assert.ok(Object.isFrozen((GOURD_LOOK as any)[k]), k);
  assert.ok(GOURD_LOOK.ward.radius < 1.05, 'the ward\'s ring inside the card\'s half width (1.05 tiles)');
  assert.ok(GOURD_LOOK.fist.size > 0 && GOURD_LOOK.fist.crash > GOURD_LOOK.fist.size && GOURD_LOOK.tide.size > GOURD_LOOK.fist.size, 'the tap the smallest fist, the crash larger, the Tide Fist the largest');
});
