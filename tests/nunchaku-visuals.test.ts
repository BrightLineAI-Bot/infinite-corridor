// The Nunchaku's look (tool-nunchaku.ts NUNCHAKU_VIEW; Tim, 2026-12-07): the flame, frost and void swooshes, the slash's trail
// and the pair whipping round in hand. Drawing only: these tests drive real presses in the arena, then draw every frame on a
// recording context and check that each element draws, nothing is NaN, Close View's cards are made once per pooled record (no
// new spec a frame), Reduced motion draws the same thing every frame, and the hit shapes are the ones the slash always had.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, frame, run } from './nunchaku-helpers.ts';
import { NUNCHAKU, NUNCHAKU_VIEW, drawNunchaku, drawNunchakuStd, drawSwoosh, swingAngle, nunchakuState } from '../src/tool-nunchaku.ts';

// A 2D context that records every call and every style set, and fails on a non-finite number.
function recorder() {
  const log: string[] = [], fills: string[] = [];
  let calls = 0, alpha = 1, fill = '';
  const check = (name: string, args: any[]) => { calls++; for (const a of args) if (typeof a === 'number') assert.ok(Number.isFinite(a), `${name}(${args.join(',')}) has a non-finite argument`); log.push(name); };
  const ctx: any = new Proxy({}, {
    get(_t, k: string) {
      if (k === 'globalAlpha') return alpha; if (k === 'fillStyle') return fill; if (k === 'canvas') return { width: 860, height: 1864 };
      if (k === 'calls') return calls; if (k === 'log') return log; if (k === 'fills') return fills;
      return (...args: any[]) => { check(k, args); if (k === 'fill') fills.push(fill); };
    },
    set(_t, k: string, v: any) { if (k === 'globalAlpha') { assert.ok(Number.isFinite(v), 'globalAlpha is finite'); alpha = v; } else if (k === 'fillStyle') fill = v; else if (k === 'lineWidth') assert.ok(Number.isFinite(v) && v > 0, 'lineWidth'); return true; },
  });
  return ctx;
}
const toScreen = (g: any) => (q: any) => [430 + (q.x - g.player.x) * 36, 466 + (q.y - g.player.y) * 36];

test('each element\'s swoosh draws in its own colours, without NaN, on Standard View', () => {
  const St = NUNCHAKU_VIEW.styles;
  for (const [el, style] of [[0, St.flame], [1, St.frost], [2, St.void], [-1, St.steel]] as const) {
    for (const low of [false, true]) for (const still of [false, true]) {
      const ctx = recorder();
      drawSwoosh(ctx, el, false, 200, 200, 30, -1, 1, 14, 1, 3.7, still, low);
      assert.ok(ctx.fills.includes(style.body), `element ${el} fills its body colour`);
      assert.ok(ctx.fills.includes(style.glow), `element ${el} fills its glow`);
      assert.ok(ctx.log.includes('quadraticCurveTo'), 'the blunt head is curved');
      if (el === 2) assert.ok(ctx.fills.includes(St.void.core), 'the void is a dark tear');
      if (el === 2 && !low) assert.ok(ctx.log.includes('fillRect'), 'stars in the tear');
      if (el === 1 && !low) assert.ok(ctx.fills.includes(St.frost.facet) && ctx.fills.includes(St.frost.deep), 'frost facets, lit and in shadow');
      if (el === 0) assert.ok(ctx.fills.includes(St.flame.red) && ctx.fills.includes(St.flame.hot), 'flame: red edges and a white-hot heart');
      if (low && el >= 0) assert.ok(!ctx.log.includes('fillRect'), 'the low tier drops the stars');
    }
  }
  const echo = recorder(); drawSwoosh(echo, 0, true, 200, 200, 30, -1, 1, 14, .5); assert.ok(echo.fills.includes(St.echo.body), 'an Echo copy is the violet ghost');
});

test('the swing whips from its start side to past the aim, eased, and holds; still draws its end', () => {
  const W = NUNCHAKU_VIEW.swing, D = Math.PI / 180;
  assert.ok(Math.abs(swingAngle(0, 1, 0) + W.from * D) < 1e-9);
  assert.ok(Math.abs(swingAngle(0, 1, W.whip) - W.to * D) < 1e-9);
  assert.ok(Math.abs(swingAngle(0, -1, W.whip * 5) + W.to * D) < 1e-9, 'the other side mirrors it, and it holds');
  assert.ok(swingAngle(0, 1, W.whip / 2) > (W.to - W.from) / 2 * D, 'eased out: past halfway at half time');
  assert.equal(swingAngle(0, 1, 0, true), swingAngle(0, 1, W.whip));
  assert.equal(W.ms, 240, 'the press visual lasts as it did');
});

test('drawing a real weave every frame: every element and the Torrent, no NaN, the pools and the hit shape unchanged', () => {
  const { g, clock } = arena({ foes: 3, foeAt: 1.4 });
  const S0 = JSON.stringify(NUNCHAKU.slash), crescentShape = JSON.stringify(NUNCHAKU.crescent);
  const seen = new Set<number>(); let slashes = 0, swings = 0;
  for (let i = 0; i < 60; i++) {
    frame(g, clock, i % 2 ? 'tool' : 'attack');
    for (let f = 0; f < 14; f++) {
      frame(g, clock);
      const N = nunchakuState(g); for (const c of N.crescents) if (c.on) seen.add(c.el); for (const v of N.slashes) if (v.on) slashes++;
      const ctx = recorder(); drawNunchaku(ctx, g, toScreen(g), 36, clock.t / 1000);
      const p = g.player, until = Math.max(p.attackUntil || 0, p.actionVisualUntil || 0);
      if (p.attackVisual?.toolAppearance?.kind === 'nunchaku' && clock.t < until) { swings++; const c2 = recorder(); drawNunchakuStd(c2, 430, 466, 36, 'right', true, p.attackVisual.aim, N.side, until - clock.t); assert.ok(c2.calls > 6); }
    }
  }
  assert.deepEqual([...seen].sort(), [0, 1, 2], 'flame, frost and void crescents were all drawn');
  assert.ok(slashes > 0 && swings > 0, 'slashes and swings were drawn');
  const N = nunchakuState(g);
  assert.equal(N.crescents.length, NUNCHAKU.crescent.pool); assert.equal(N.slashes.length, NUNCHAKU.pools.slashes);
  assert.equal(JSON.stringify(NUNCHAKU.slash), S0); assert.equal(JSON.stringify(NUNCHAKU.crescent), crescentShape);
  for (const c of N.crescents) assert.ok(c.side === 1 || c.side === -1);
  // the Torrent: three crescents at once, one of each element
  const t2 = arena({ foes: 1, foeAt: 1.4 }); nunchakuState(t2.g).links = 16;
  frame(t2.g, t2.clock, 'tool', 'tool'); for (let f = 0; f < 60; f++) frame(t2.g, t2.clock, null, 'tool'); frame(t2.g, t2.clock);
  const on = nunchakuState(t2.g).crescents.filter((c: any) => c.on); assert.equal(on.length >= 3, true, 'the Torrent loosed');
  frame(t2.g, t2.clock); const ctx = recorder(); drawNunchaku(ctx, t2.g, toScreen(t2.g), 36, 1.2); // a frame on: a crescent fades in over its first `fadeIn` s
  for (const st of [NUNCHAKU_VIEW.styles.flame, NUNCHAKU_VIEW.styles.frost, NUNCHAKU_VIEW.styles.void]) assert.ok(ctx.fills.includes(st.body), 'the Torrent shows all three styles');
});

test('Close View: the slash and crescents stand up as cards, one spec per pooled record, reused every frame', () => {
  const { g, clock } = arena({ foes: 3, foeAt: 1.4 }); nunchakuState(g).links = 16;
  const specs = new Set<any>(); let captures = 0, drawn = 0;
  for (let i = 0; i < 40; i++) {
    frame(g, clock, i % 2 ? 'tool' : 'attack');
    for (let f = 0; f < 6; f++) {
      frame(g, clock);
      const shots = { captureActor: (spec: any) => { captures++; specs.add(spec); assert.equal(typeof spec.draw, 'function'); assert.equal(spec.sample(), null, 'no native model: drawn on its card');
        assert.ok(Number.isFinite(spec.x) && Number.isFinite(spec.y)); const c = recorder(); spec.draw(c, 36); drawn += c.calls; return true; } };
      const floor = recorder(); drawNunchaku(floor, g, toScreen(g), 36, clock.t / 1000, shots);
      assert.ok(!floor.fills.includes(NUNCHAKU_VIEW.styles.flame.body), 'a captured crescent is not also laid on the floor');
    }
  }
  const N = nunchakuState(g);
  assert.ok(captures > 20 && drawn > 0, 'cards were captured and drawn');
  assert.ok(specs.size <= N.crescents.length + N.slashes.length, `specs made once per pooled record (${specs.size})`);
});

test('Reduced motion: the same frame draws the same thing whatever the clock', () => {
  const { g, clock } = arena({ foes: 1, foeAt: 1.4 }); nunchakuState(g).links = 16; g.presentation = { reduceMotion: true };
  frame(g, clock, 'tool'); frame(g, clock);
  const a = recorder(), b = recorder(); drawNunchaku(a, g, toScreen(g), 36, 1); drawNunchaku(b, g, toScreen(g), 36, 7.3);
  assert.deepEqual(a.log, b.log); assert.ok(a.calls > 10);
  run(g, clock, 2000); const done = recorder(); drawNunchaku(done, g, toScreen(g), 36, 9); assert.ok(!done.log.includes('fill'), 'nothing left once it is all over');
});
