// The Bender's Gourd's waves as one body (Tim, after r1205: "the crests read as separate pieces floating around"): the ward and the
// vortex's rim are each one connected sheet (benders-gourd-view.ts waveArc; L.water.waves) whose arcs close the ring seamlessly,
// the ward's lips curling outward and the vortex's inward; the vortex ends at its clap by collapsing in on itself and bursting
// from the eye as the palms meet (K.clap.vortex, drawing only), with no burst under reduced motion; the low tier's lighter models.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BENDERS_GOURD as G, gourdState } from '../src/benders-gourd.ts';
import { GOURD_LOOK, GOURD_WATER_SLOTS, GOURD_WATER_MODELS, gourdWaterPlan, gourdWaterTriangles } from '../src/benders-gourd-view.ts';
import { arena, frame, run } from './gourd-helpers.ts';

const W = GOURD_LOOK.water, WIN = 8, TAU = Math.PI * 2;
const verts = (k: string) => { const m = GOURD_WATER_MODELS[k], o: number[][] = []; for (let i = 0; i < m.length; i += WIN) o.push([m[i], m[i + 1], m[i + 2]]); return o; };
const key = (p: number[]) => p.map((v) => Math.round(v * 1e4)).join(',');

// union-find over the triangles, joining any two that share a vertex position
function components(k: string) {
  const v = verts(k), ids = new Map<string, number>(), par: number[] = [];
  const id = (p: number[]) => { const s = key(p); if (!ids.has(s)) { ids.set(s, par.length); par.push(par.length); } return ids.get(s)!; };
  const find = (a: number): number => (par[a] === a ? a : (par[a] = find(par[a])));
  for (let t = 0; t < v.length; t += 3) { const a = find(id(v[t])), b = find(id(v[t + 1])), c = find(id(v[t + 2])); par[b] = a; par[find(c)] = a; }
  return new Set(par.map((_, i) => find(i))).size;
}

test('the ward and the vortex rim are each one connected sheet, and their arcs close the ring without a seam', () => {
  for (const k of ['waterWard', 'waterWardLow', 'waterVortexRim', 'waterVortexRimLow']) {
    assert.equal(components(k), 1, `${k}: one body, no pieces apart`);
    assert.ok(GOURD_WATER_MODELS[k].every(Number.isFinite), `${k} finite`);
    const S = k.startsWith('waterWard') ? W.waves.ward : W.waves.vortex, span = TAU / S.copies, v = verts(k), have = new Set(v.map(key));
    const start = v.filter((p) => Math.hypot(p[0], p[1]) > 1e-6 && Math.abs(Math.atan2(p[1], p[0])) < 1e-6);
    const ends = new Set(start.map((p) => key([p[0] * Math.cos(span) - p[1] * Math.sin(span), p[0] * Math.sin(span) + p[1] * Math.cos(span), p[2]])));
    assert.ok(ends.size >= 5, `${k}: its start column (${ends.size} points)`);
    for (const e of ends) assert.ok(have.has(e), `${k}: the start column turned by one arc lands on the arc's end (${e})`);
  }
  assert.ok(gourdWaterTriangles('waterWard') <= 256 && gourdWaterTriangles('waterVortexRim') <= 256, 'one actor slot each');
  assert.ok(gourdWaterTriangles('waterWardLow') < gourdWaterTriangles('waterWard') && gourdWaterTriangles('waterVortexRimLow') < gourdWaterTriangles('waterVortexRim'), 'the low tier is lighter');
});

test('the ward\'s lips curl outward over her and the vortex\'s inward over the eye', () => {
  const r = (k: string) => verts(k).map((p) => Math.hypot(p[0], p[1]));
  const ward = r('waterWard'), vort = r('waterVortexRim');
  assert.ok(Math.max(...ward) > W.waves.ward.base * 1.15, `the ward reaches out (${Math.max(...ward).toFixed(2)})`);
  assert.ok(Math.min(...ward) > W.waves.ward.base * .9, 'and never folds in on her');
  assert.ok(Math.min(...vort) < W.waves.vortex.base * .85, `the vortex rim hooks in (${Math.min(...vort).toFixed(2)})`);
  assert.ok(Math.max(...vort) < W.waves.vortex.base * 1.1, 'and never out');
  // the lip is higher than the wall it rose from and the crest tips are higher than the troughs
  const z = verts('waterWard').map((p) => p[2]); assert.ok(Math.max(...z) > W.waves.ward.wall * 1.3);
});

const base = (now = 5000) => { const game: any = { player: { x: 10, y: 10, facing: 'right', hp: 10 }, lastUpdateNow: now, enemies: [], save: { equipment: {} } }; gourdState(game); return game; };
const plan = (game: any, now = 5000, tier = 'full', reduce = false) => { const n = gourdWaterPlan(game, 10.5, 10.8, 0, .3, now, reduce, tier); return GOURD_WATER_SLOTS.slice(0, n).map((q) => ({ ...q })); };
const atClap = (k: number) => { const g = base(), C = g.gourd.clap; Object.assign(C, { life: G.clap.life * (1 - k), x: 13, y: 10.5, ax: 1, ay: 0, neg: .8, pos: .8, kind: 'auto', vortex: true }); return g; };

test('the vortex ends at its clap: it falls in on itself as the palms close, then bursts out of the eye as they meet', () => {
  const VW = W.vortex, R = G.vortex.radius;
  const on = base(); Object.assign(on.gourd.vortex, { on: true, x: 13, y: 10.5, ax: 1, ay: 0, age: .5 });
  const full = plan(on).find((q) => q.kind === 'waterVortex')!.sx;
  const early = plan(atClap(VW.collapse * .2)).find((q) => q.kind === 'waterVortex')!, late = plan(atClap(VW.collapse * .9)).find((q) => q.kind === 'waterVortex')!;
  assert.ok(early.sx <= full && late.sx < early.sx && late.sz < early.sz, `collapsing (${full.toFixed(2)} -> ${early.sx.toFixed(2)} -> ${late.sx.toFixed(2)})`);
  assert.ok(late.sx < R * VW.r * .5, 'well in by the time the palms meet');
  const mid = plan(atClap(VW.collapse * .9)); assert.equal(mid.filter((q) => q.kind === 'waterVortexRim').length, W.waves.vortex.copies, 'its rim falls in with it, whole');
  const burst = plan(atClap(VW.collapse + (1 - VW.collapse) * .4)), arcs = burst.filter((q) => q.kind === 'waterWard');
  assert.equal(arcs.length, W.waves.ward.copies, 'a crown of crests bursts out, one wave');
  assert.ok(arcs.every((q) => q.x === 13 && q.y === 10.5 && q.sz > 0 && q.alpha > 0), 'out of the eye');
  assert.ok(!burst.some((q) => q.kind === 'waterVortex' || q.kind === 'waterCrown'), 'the bowl is gone and the ordinary clap crown is not drawn');
  const later = plan(atClap(VW.collapse + (1 - VW.collapse) * .8)).filter((q) => q.kind === 'waterWard');
  assert.ok(later[0].sx > arcs[0].sx && later[0].alpha < arcs[0].alpha, 'spreading and fading');
  // reduced motion: the collapse holds, no burst
  assert.ok(plan(atClap(VW.collapse * .2), 5000, 'full', true).some((q) => q.kind === 'waterVortex'));
  assert.ok(!plan(atClap(VW.collapse + .2), 5000, 'full', true).some((q) => q.kind === 'waterWard'), 'reduced motion: no burst');
  // an ordinary clap keeps its crown
  const g = atClap(.95); g.gourd.clap.vortex = false; assert.ok(plan(g).some((q) => q.kind === 'waterCrown'));
});

test('the low tier draws the lighter wave models; every slot stays finite', () => {
  const g = base(); g.gourdWardUntil = 5300; Object.assign(g.gourd.vortex, { on: true, x: 13, y: 10.5, ax: 1, ay: 0, age: .5 });
  const low = plan(g, 5000, 'low'), full = plan(g, 5000, 'full');
  assert.ok(low.some((q) => q.kind === 'waterWardLow') && low.some((q) => q.kind === 'waterVortexRimLow'));
  assert.ok(!low.some((q) => q.kind === 'waterWard' || q.kind === 'waterVortexRim'));
  assert.ok(full.some((q) => q.kind === 'waterWard') && full.some((q) => q.kind === 'waterVortexRim'));
  for (const q of [...low, ...full]) for (const v of Object.values(q)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${q.kind} finite`);
});

test('a real vortex claps itself at churnMax and marks its clap; 60 s of vortex, ward and clap with cooldowns wiped stays finite and bounded', () => {
  const FULL = (G.hold.grace + G.tiers.full) * 1000, { g, clock } = arena({ foes: 0 });
  frame(g, clock, 'attack', 'attack'); run(g, clock, FULL + 20, 'attack'); assert.equal(g.gourd.vortex.on, true);
  run(g, clock, G.vortex.churnMax * 1000 + 50, 'attack'); assert.equal(g.gourd.vortex.on, false); assert.equal(g.gourd.clap.vortex, true, 'the clap ends a vortex');
  let worst = 0, seen = new Set<string>();
  for (let f = 0; f < 60 * 60; f++) {
    g.gourdVortexReadyAt = 0; if (f % 90 === 0) g.gourdWardUntil = clock.t + 400;
    const p = f % 240; frame(g, clock, p === 0 ? 'attack' : null, p < 200 ? 'attack' : null, { pin: false });
    for (const tier of f % 2 ? ['full'] : ['low']) { const n = gourdWaterPlan(g, g.player.x, g.player.y, 0, 0, clock.t, f % 600 > 560, tier); worst = Math.max(worst, n);
      for (let i = 0; i < n; i++) { const q = GOURD_WATER_SLOTS[i]; seen.add(q.kind); for (const v of [q.x, q.y, q.z, q.sx, q.sy, q.sz, q.yaw, q.alpha]) assert.ok(Number.isFinite(v), `${q.kind} finite at frame ${f}`); } }
  }
  assert.ok(worst <= W.slots, `bounded (${worst} of ${W.slots})`);
  assert.ok(seen.has('waterVortex') && (seen.has('waterWard') || seen.has('waterWardLow')), [...seen].join());
});
