// The Bender's Gourd under stress: 60 s of play at 60 fps with every clock wiped each frame (cadence, ward, vortex), taps, holds
// and drags mixed, awakened, two Echoes, the Shadow Clone, a pack: no NaN anywhere, every pool its fixed size, and the drawing
// (benders-gourd-view.ts) runs every frame on a stub canvas without throwing, in every facing, still and moving.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BENDERS_GOURD } from '../src/benders-gourd.ts';
import { drawGourd, drawGourdBack, drawGourdShrine, GOURD_GLYPHS, GOURD_LOOK } from '../src/benders-gourd-view.ts';
import { arena, frame } from './gourd-helpers.ts';

const G = BENDERS_GOURD;
// A canvas context that accepts every call and records any non-finite number passed to it.
function stubCtx() {
  const bad: string[] = [];
  const ctx: any = new Proxy({}, { get: (t: any, k) => (k in t ? t[k] : (t[k] = (...a: any[]) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(String(k)); })), set: (t: any, k, v) => { t[k] = v; return true; } });
  return { ctx, bad };
}

test('60 s with every clock wiped each frame: no NaN, bounded pools, the drawing never throws', () => {
  const { g, clock } = arena({ awakened: true, glyphs: ['echo', 'echo'], foes: 6, foeAt: 2.2, hp: 1e12 });
  g.shadowClone = { ox: 0, oy: 2, until: 1e15 };
  const { ctx, bad } = stubCtx(), toScreen = (q: any) => [q.x * 32, q.y * 32];
  const sizes = () => [g.gourd?.ripples.length, g.gourd?.extras.length, g.gourd?.queue.length, g.gourd?.splashes.length, g.gourd?.pools.length, g.gourd?.vortex.grab.length, g.gourd?.slip.inside.length, g.gourd?.slip.trail.length].join();
  let first = '';
  for (let i = 0; i < 3600; i++) {
    g.player.attackReadyAt = 0; g.gourdWardReadyAt = 0; g.gourdVortexReadyAt = 0;
    const k = i % 150, press = k === 0 || i % 7 === 0 ? 'attack' : null, held = k < 110 ? 'attack' : null, drag = k > 60 && k < 100 ? { x: Math.sin(i) * 80, y: Math.cos(i) * 80 } : null;
    frame(g, clock, press, held, { drag, pin: i % 2 === 0, move: { x: Math.sin(i / 40), y: Math.cos(i / 55) } });
    if (!first && g.gourd) first = sizes();
    if (i % 10 === 0) drawGourd(ctx, g, toScreen, 32, clock.t / 1000);
  }
  assert.equal(sizes(), first, 'every pool its fixed size');
  const K = g.gourd, nums = [g.player.x, g.player.y, g.player.hp, K.vortex.x, K.vortex.y, K.clap.x, K.tide.x, g.gourdSlipUntil, ...K.ripples.flatMap((r: any) => [r.x, r.y, r.left]), ...K.extras.flatMap((r: any) => [r.x, r.y]), ...g.enemies.flatMap((e: any) => [e.x, e.y, e.hp]), ...K.slip.trail];
  assert.ok(nums.every(Number.isFinite), 'no NaN');
  assert.ok(g.enemies.every((e: any) => e.hp < e.maxHp), 'the pack was struck');
  assert.equal(bad.length, 0, `finite drawing: ${bad.slice(0, 5)}`);
  assert.ok(g.projectiles.length < 200, 'no projectile build-up');
});

test('the gourd on her back draws in every facing and layer, still and moving, with finite numbers; the shrine too', () => {
  const { ctx, bad } = stubCtx();
  for (const facing of ['down', 'up', 'left', 'right']) for (const layer of ['back', 'front']) for (const still of [true, false]) for (let t = 0; t < 2; t += .1) drawGourdBack(ctx, 100 + t * 30, 100, 48, facing, layer, still, t, t % .5);
  drawGourdShrine(ctx, { x: 3, y: 4, state: 'closed' }, 32, 1234); drawGourdShrine(ctx, { x: 3, y: 4, state: 'opened' }, 32, 1234);
  assert.equal(bad.length, 0);
});

test('the writing: real characters as hand-authored strokes in unit boxes (never fillText), yellow, two groups', () => {
  const W = GOURD_LOOK.writing;
  assert.deepEqual(W.map((w) => w.text.join('')), ['溺れ神', '通路']);
  for (const w of W) for (const ch of w.text) { const strokes = (GOURD_GLYPHS as any)[ch]; assert.ok(strokes?.length >= 2, ch);
    for (const st of strokes) { assert.ok(st.length >= 4 && st.length % 2 === 0, ch); for (const v of st) assert.ok(v >= 0 && v <= 1, `${ch}: ${v}`); } }
  assert.ok(GOURD_GLYPHS['溺'].length >= 10 && GOURD_GLYPHS['路'].length >= 10, 'the many-stroked characters keep their strokes');
  const { ctx } = stubCtx(); let filled = 0; ctx.fillText = () => { filled++; }; drawGourdBack(ctx, 300, 300, 400, 'down', 'back', true);
  assert.equal(filled, 0, 'no fillText');
  const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); const [r, gg, b] = hex(GOURD_LOOK.colors.mark);
  assert.ok(r > 200 && gg > 150 && b < 80, 'a yellow');
});
