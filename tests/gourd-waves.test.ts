// The Bender's Gourd's wave pass (Tim, after r1204): the ward a wall of curling wave crests that surges up, stands and crashes
// into a splash ring (after r1205: one continuous wave that sinks as one; tests/gourd-wave-body.test.ts), its perfect-parry flash white and pale cyan (not gold); the vortex's rim crests; the tap fists' one-two
// pair staggered apart; a Tide Fist 2.5-3x a tap fist; the Echo hands (the first Echo a mirror hand from the other side, the
// second a fist from above), visual only; Slipstream's wake growing with the stacks, bounded and off her feet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BENDERS_GOURD as G, gourdState, liveExtras } from '../src/benders-gourd.ts';
import { GOURD_LOOK, GOURD_WATER_SLOTS, GOURD_WATER_MODELS, drawGourd, gourdWardPhase, gourdWaterPlan, gourdWaterTriangles } from '../src/benders-gourd-view.ts';
import { arena, frame, run } from './gourd-helpers.ts';

const L = GOURD_LOOK, W = L.water;
const base = (now = 5000) => { const game: any = { player: { x: 10, y: 10, facing: 'right', hp: 10 }, lastUpdateNow: now, enemies: [], save: { equipment: {} } }; gourdState(game); return game; };
const slots = (game: any, now = 5000, tier = 'full', reduce = false) => { const n = gourdWaterPlan(game, 10.5, 10.8, 0, .3, now, reduce, tier); return GOURD_WATER_SLOTS.slice(0, n).map((q) => ({ ...q })); }; // copies: the slot records are reused

test('the ward\'s life: it surges up at the press (overshooting), stands, then crashes down into a splash after it ends; reduced motion stands at once', () => {
  const g: any = { gourdWardUntil: 10000 }, start = 10000 - G.ward.ms, P = (t: number, still = false) => ({ ...gourdWardPhase(g, t, still) });
  assert.equal(P(start - 1).on, false, 'nothing before the press');
  const a = P(start + 10), b = P(start + L.ward.rise * 1000 * .7), c = P(start + 300);
  assert.ok(a.on && a.grow > 0 && a.grow < b.grow, `it surges up (${a.grow.toFixed(2)} -> ${b.grow.toFixed(2)})`);
  assert.ok(b.grow > 1, 'and overshoots a little'); assert.equal(c.grow, 1, 'then stands'); assert.equal(c.fall, 0);
  const d = P(10000 + L.ward.collapse * 500), e = P(10000 + L.ward.collapse * 1000 + 1);
  assert.ok(d.on && d.fall > .4 && d.fall < .6, 'after the ward ends it crashes down (visual only)'); assert.equal(e.on, false, 'then it is gone');
  assert.equal(P(start + 5, true).grow, 1, 'reduced motion: up at once');
  g.gourdParryFlashAt = 9800; assert.ok(P(9900).flash > 0 && P(9800 + L.ward.flash * 1000 + 1).flash === 0, 'the parry flash, then not');
  assert.equal(P(NaN).on, false); assert.doesNotThrow(() => gourdWardPhase(null as any, 0));
});

test('the ward in Close View: one wave in three arcs standing; on collapse it sinks and spreads as one; a perfect parry flashes white and pale cyan', () => {
  const g = base(); g.gourdWardUntil = 5000 + 300;
  let s = slots(g); assert.deepEqual(s.slice(0, 3).map((q) => q.kind), ['waterWard', 'waterWard', 'waterWard']); const hold = s[0].sz;
  g.gourdWardUntil = 5000 - L.ward.collapse * 500; s = slots(g);
  assert.ok(s[0].kind === 'waterWard' && s[0].sz < hold && s[0].alpha < 1, 'collapsing: lower and fading'); assert.ok(!s.some((q) => q.kind === 'waterSlipRing' || q.kind === 'waterCrown'), 'no pieces apart from it');
  g.gourdWardUntil = 5000 + 300; g.gourdParryFlashAt = 4950; s = slots(g); const flash = s[0].palette;
  g.gourdParryFlashAt = -1e9; assert.notEqual(flash, slots(g)[0].palette, 'the flash has its own palette');
  const F = W.palette.flash; assert.ok(Array.isArray(F) || Object.isFrozen(F));
  for (const c of F) { const r = parseInt(c.slice(1, 3), 16), gg = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16); assert.ok(b >= r && b >= gg - 1, `${c}: white or pale cyan, never gold`); }
  // every crest model is a curl: wide at its root, many triangles, finite
  for (const k of ['waterWard', 'waterWardLow', 'waterVortexRim', 'waterVortexRimLow', 'waterPool', 'waterFlick', 'waterSlipRing']) assert.ok(gourdWaterTriangles(k) > 0 && GOURD_WATER_MODELS[k].every(Number.isFinite), k);
});

test('the Standard View ward: crests drawn (not the old columns), its flash ring white or pale cyan and never the gold', () => {
  const styles: string[] = [], st: any = { globalAlpha: 1, lineWidth: 1, lineCap: '', lineJoin: '' }; let bad = 0;
  const ctx: any = new Proxy(st, { get: (t, k) => (k in t ? t[k] : (...a: any[]) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad++; }),
    set: (t, k, v) => { if (k === 'strokeStyle' || k === 'fillStyle') styles.push(v); if (typeof v === 'number' && !Number.isFinite(v)) bad++; t[k] = v; return true; } });
  const g = base(); g.gourdWardUntil = 5300; g.gourdParryFlashAt = 4950;
  drawGourd(ctx, g, (q: any) => [200 + (q.x - 10) * 40, 200 + (q.y - 10) * 40], 40, 1.2, null);
  assert.equal(bad, 0); assert.ok(styles.includes(L.colors.foam) || styles.includes(L.colors.white), 'the crests\' foam');
  assert.ok(!styles.includes(L.colors.perfect), 'no gold on the ward or its flash');
});

test('the vortex\'s rim crests travel round with it (the same model, turned with time); still under reduced motion', () => {
  const g = base(); Object.assign(g.gourd.vortex, { on: true, x: 13, y: 10.5, ax: 1, ay: 0, age: .1 });
  const yaw = (t: number, still = false) => slots(g, t, 'full', still).find((q) => q.kind === 'waterVortexRim')!.yaw;
  assert.notEqual(yaw(5000), yaw(5100), 'turning'); assert.equal(yaw(5000, true), yaw(5100, true), 'reduced motion: still');
  assert.equal(W.vortex.heights.length >= 1 && W.vortex.crests > 0, true);
});

test('the tap fists\' one-two pair stands apart across the aim; the Tide Fist is 2.5-3x a tap fist in both views', () => {
  const g = base(), K = g.gourd;
  for (const [i, hand] of [[0, 1], [1, -1]]) Object.assign(K.ripples[i], { on: true, kind: 'own', phase: 'rise', hand, x: 13, y: 10.5, dx: 1, dy: 0, t: G.fist.contact, crash: false, scale: 1 });
  const f = slots(g).filter((q) => q.kind === 'waterFist'); assert.equal(f.length, 2);
  assert.ok(Math.abs(f[0].y - f[1].y) > .4, `apart across the aim (${Math.abs(f[0].y - f[1].y).toFixed(2)} tiles)`); assert.ok(Math.abs(f[0].x - f[1].x) > .1, 'and staggered along it');
  assert.ok(Math.sign(f[0].sy) !== Math.sign(f[1].sy), 'a left and a right hand');
  const close = W.tide.size / W.fist.size, flat = L.tide.size / L.fist.size;
  assert.ok(close >= 2.5 && close <= 3, `Close View: ${close.toFixed(2)}x`); assert.ok(flat >= 2.5 && flat <= 3, `Standard View: ${flat.toFixed(2)}x`);
  Object.assign(K.tide, { life: G.tide.life * .7, x: 12, y: 10.5, ax: 1, ay: 0, r: G.tide.slam, punch: false });
  const t = slots(g).find((q) => q.kind === 'waterFist' && q.sx === W.tide.size)!; assert.ok(t && t.pitch > 0, 'the slam angled down-forward');
});

test('the Echo hands (visual only): copies carry their place; the first a mirror hand from the other side, the second a fist from above; fainter', () => {
  const A = arena({ glyphs: ['echo'] }); A.g.gourdEchoPlan = () => ({ copies: [{ delay: 40, share: .3 }, { delay: 80, share: .3 }] });
  frame(A.g, A.clock, 'attack'); const q = A.g.gourd.queue.filter((x: any) => x.on).map((x: any) => x.ix); assert.deepEqual(q.sort(), [0, 1]);
  run(A.g, A.clock, 140); assert.ok(liveExtras(A.g, 'echo') >= 2); assert.deepEqual(A.g.gourd.extras.filter((r: any) => r.on && r.kind === 'echo').map((r: any) => r.ix).sort(), [0, 1]);
  const g = base(), K = g.gourd; Object.assign(K.ripples[0], { on: true, kind: 'own', phase: 'rise', hand: 1, x: 13, y: 10.5, dx: 1, dy: 0, t: G.fist.contact, crash: false, scale: 1 });
  for (const ix of [0, 1]) Object.assign(K.extras[ix], { on: true, kind: 'echo', phase: 'rise', hand: -1, x: 13, y: 10.5, dx: 1, dy: 0, t: G.fist.contact, crash: false, scale: G.extra.scale, ix });
  const f = slots(g).filter((s) => s.kind === 'waterFist'), own = f[0], mirror = f[1], above = f[2];
  assert.ok(Math.sign(own.y - 10.5) !== Math.sign(mirror.y - 10.5), 'the mirror hand on the other side'); assert.ok(Math.sign(own.sy) !== Math.sign(mirror.sy));
  assert.ok(above.pitch > 1 && above.lift < own.lift + 1, 'the second: knuckles down, onto the mark'); assert.ok(mirror.alpha < own.alpha && above.alpha < own.alpha, 'fainter');
});

test('Slipstream\'s wake grows with the stacks, never covers her feet, adds the bow wave and the slip-through ring only at the cap, and allocates nothing', () => {
  const at = (n: number, turn = false) => { const g = base(), S = g.gourd.slip; S.n = n; S.max = n >= G.slipstream.cap; S.k = n / G.slipstream.cap; S.count = G.slipstream.trail; S.head = 0;
    for (let i = 0; i < S.count; i++) { const b = S.count - 1 - i; S.trail[i * 2] = 10.5 - b * .24; S.trail[i * 2 + 1] = 10.8 + (turn && b > 1 ? (b - 1) * .2 : 0); } return slots(g); };
  const lo = at(1), mid = at(4), max = at(G.slipstream.cap, true), tr = (s: any[]) => s.find((q) => q.kind === 'waterTrail');
  assert.ok(tr(lo) && tr(mid) && tr(max), 'a ribbon at every stack count'); assert.ok(tr(lo).alpha < tr(max).alpha, 'fuller with the stacks');
  const fl = (s: any[]) => s.filter((q) => q.kind === 'waterFlick').length; assert.ok(fl(lo) <= fl(mid) && fl(mid) <= fl(max) && fl(max) === W.slip.flicks, 'more crest flicks with more stacks');
  assert.ok(!mid.some((q) => q.kind === 'waterWake' || q.kind === 'waterSlipRing') && max.some((q) => q.kind === 'waterWake') && max.some((q) => q.kind === 'waterSlipRing'), 'the bow wave and the ring at the cap');
  assert.ok(max.some((q) => q.kind === 'waterSpray'), 'spray as she turns'); assert.ok(!at(G.slipstream.cap).some((q) => q.kind === 'waterSpray'), 'none going straight');
  assert.ok(W.slip.heel > 0 && W.slip.rise < .1, 'it starts behind her heels and stays low');
  assert.ok(max.filter((q) => q.kind === 'waterFlick').every((q) => Math.hypot(q.x - 10.5, q.y - 10.8) > .1), 'no flick on her feet');
  const g = base(); assert.equal(slots(g).length, 0, 'no stacks: nothing');
});

test('casting everything with cooldowns wiped every frame for 60 s in the Standard View: no NaN, the slot pool never grows', () => {
  const st: any = { globalAlpha: 1, lineWidth: 1, fillStyle: '', strokeStyle: '', lineCap: '', lineJoin: '' }; let bad = 0;
  const ctx: any = new Proxy(st, { get: (t, k) => (k in t ? t[k] : (...a: any[]) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad++; }), set: (t, k, v) => { if (typeof v === 'number' && !Number.isFinite(v)) bad++; t[k] = v; return true; } });
  const g = base(), K = g.gourd, n0 = GOURD_WATER_SLOTS.length, toScreen = (q: any) => [200 + (q.x - 10) * 40, 200 + (q.y - 10) * 40];
  for (let f = 0; f < 3600; f++) { const now = 5000 + f * 16.7; g.lastUpdateNow = now;
    for (const pool of [K.ripples, K.extras]) pool.forEach((r: any, i: number) => Object.assign(r, { on: true, kind: pool === K.ripples ? 'own' : 'echo', ix: i % 2, phase: ['run', 'rise', 'fade'][(f + i) % 3], t: (f % 7) * .01, x: 12 + Math.sin(f + i), y: 10 + Math.cos(f * .3 + i), dx: Math.cos(f * .1), dy: Math.sin(f * .1), hand: i % 2 ? 1 : -1, crash: (f + i) % 5 === 0, scale: 1 }));
    Object.assign(K.tide, { life: G.tide.life * ((f % 24) / 24), x: 12, y: 10.5, ax: Math.cos(f), ay: Math.sin(f), r: G.tide.slam, punch: f % 48 > 24 });
    Object.assign(K.clap, { life: G.clap.life * ((f % 21) / 21), x: 13, y: 10.5, ax: 1, ay: 0, neg: G.clap.spread, pos: G.clap.spread, kind: f % 2 ? 'perfect' : 'early', echo: false });
    K.vortex.on = f % 90 < 60; Object.assign(K.vortex, { x: 13, y: 10.5, age: (f % 60) / 60 });
    g.gourdWardUntil = now + G.ward.ms * (((f % 40) - 10) / 30); g.gourdParryFlashAt = f % 50 === 0 ? now : g.gourdParryFlashAt;
    const S = K.slip; S.n = f % G.slipstream.cap + 1; S.max = S.n >= G.slipstream.cap; S.k = S.n / G.slipstream.cap; S.count = G.slipstream.trail; S.head = (S.head + 1) % G.slipstream.trail; S.trail[S.head * 2] = 10 + f * .05; S.trail[S.head * 2 + 1] = 10.8 + Math.sin(f * .2);
    drawGourd(ctx, g, toScreen, 40, now / 1000, null); gourdWaterPlan(g, 10.5, 10.8, 0, .3, now, f % 600 < 30, ['full', 'balanced', 'low'][f % 3]);
  }
  assert.equal(bad, 0); assert.equal(GOURD_WATER_SLOTS.length, n0);
});
