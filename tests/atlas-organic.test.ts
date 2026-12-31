// The Atlas's third layer (Tim, 2026-12-31): an organic pattern whose paradigm shifts as the world widens. D "morpho": a
// reaction-diffusion gliding through Pearson's (feed, kill) map with distance from the Refuge; E "symmetry": a quasi-crystal whose
// order rises outward. Both are deterministic, bounded, and built in slices of a few ms a frame.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { muralOrganicJob, muralOrganicGrowth, muralOrganicZone, muralQuasi, MURAL_ORGANIC, drawAtlasMural } from '../src/atlas-mural.ts';
import { ATLAS_TIERS } from '../src/atlas-view.ts';

const MAIN = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
const disc = (r: number) => { const o: any[] = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.hypot(x, y) <= r + .3) o.push({ px: x, py: y, explored: 1 }); return o; };

test('the sliced builds: no slice over its budget, the same result however sliced, bounded and deterministic', () => {
  for (const style of ['morpho', 'symmetry']) {
    const O = (MURAL_ORGANIC as any)[style], cells = disc(5), job = muralOrganicJob(cells, style);
    assert.ok(!job.done, 'not built until stepped');
    let slices = 0, last = 0; while (!job.step(O.slice)) { assert.ok(job.work - last <= O.slice, `${style}: a slice did ${job.work - last} > ${O.slice}`); last = job.work; slices++; assert.ok(slices < 10000); }
    assert.ok(job.work - last <= O.slice); assert.ok(job.total > 0 && job.work >= job.total, 'all the work done');
    if (style === 'morpho') { assert.ok(job.cellsOn.length <= O.maxGrid, 'the grid within its budget'); assert.equal(job.total, job.cellsOn.length * O.steps); }
    const again = muralOrganicGrowth(disc(5), style);   // a fresh set: built at once, unsliced
    assert.equal(JSON.stringify(again), JSON.stringify(job.result), `${style}: slicing does not change the pattern`);
    assert.ok(job.result.segs.every((g: number[]) => g.every(Number.isFinite)) && job.result.segs[0].length > 0);
  }
  // a very large set still fits the budget (the grid shrinks)
  const big = muralOrganicJob(disc(30), 'morpho'); big.step(); assert.ok(big.cellsOn.length <= MURAL_ORGANIC.morpho.maxGrid);
});

test('D morpho: the regime changes with distance from the Refuge (sparse spots at home, a fuller skin far out), blended without seams', () => {
  const O = MURAL_ORGANIC.morpho;
  // the table: (feed, kill) glides smoothly between zones
  for (let d = 0; d < 14; d += .05) { const [f1, k1] = muralOrganicZone('morpho', d), [f2, k2] = muralOrganicZone('morpho', d + .05); assert.ok(Math.abs(f2 - f1) < .003 && Math.abs(k2 - k1) < .002, `no seam at ${d.toFixed(2)}`); }
  assert.notDeepEqual(muralOrganicZone('morpho', 0), muralOrganicZone('morpho', 7.5));
  const job = muralOrganicJob(disc(9), 'morpho'); job.step();
  const { gw, gh, mask, u0, v0, cs } = job.G, V = job.field, cover = (a: number, b: number) => { let n = 0, on = 0; for (let q = 0; q < gw * gh; q++) { if (!mask[q]) continue; const i = q % gw, j = (q - i) / gw, d = Math.hypot(u0 + i * cs, v0 + j * cs); if (d < a || d >= b) continue; n++; if (V[q] > .2) on++; } return on / n; };
  const near = cover(0, 2), mid = cover(2, 6), far = cover(6.5, 8.5);
  assert.ok(near < mid - .1 && mid < far - .1, `coverage near ${near.toFixed(2)}, mid ${mid.toFixed(2)}, far ${far.toFixed(2)}`);
  assert.ok(O.zones.length >= 5, 'at least five regimes');
});

test('E symmetry: the local order rises with distance (four waves at home, eight far out), the field n-fold symmetric', () => {
  assert.equal(muralOrganicZone('symmetry', 0)[0], 4); assert.equal(muralOrganicZone('symmetry', 10)[0], 8); assert.equal(muralOrganicZone('symmetry', 5)[0], 6);
  const rot = (n: number, m: number) => { let worst = 0; for (let k = 0; k < 40; k++) { const r = .2 + k * .07, a = k * .37, u = r * Math.cos(a), v = r * Math.sin(a), b = a + Math.PI / m; worst = Math.max(worst, Math.abs(muralQuasi(n, u, v) - muralQuasi(n, r * Math.cos(b), r * Math.sin(b)))); } return worst; };
  for (const n of [4, 5, 6, 7, 8]) { assert.ok(rot(n, n) < 1e-9, `${n} waves: symmetric under a turn of π/${n}`); assert.ok(rot(n, n === 8 ? 5 : n + 1) > .05, `${n} waves: not under π/${n === 8 ? 5 : n + 1}`); }
  const a = muralOrganicGrowth(disc(6), 'symmetry'), b = muralOrganicGrowth(disc(6).slice(), 'symmetry'); assert.equal(JSON.stringify(a), JSON.stringify(b));
});

test('while it builds the Atlas shows the venation, then fades the finished pattern in; a few ms a frame', () => {
  assert.equal(ATLAS_TIERS.buildMs, 4); assert.ok(ATLAS_TIERS.fadeMs > 0); assert.equal(MURAL_ORGANIC.fallback, 'venation');
  assert.ok(MURAL_ORGANIC.sliced.includes(MURAL_ORGANIC.style), 'the default third-layer style is a sliced one');
  // drawn while pending (opts.sliced): the fallback's strokes, not the build's
  const cells = disc(7), job = muralOrganicJob(cells, 'morpho'); assert.ok(!job.done);
  let n = 0; const ctx: any = new Proxy({}, { get: (t: any, k) => k in t ? t[k] : (...a: any[]) => { if (k === 'stroke') n++; }, set: (t: any, k, v) => { t[k] = v; return true; } });
  drawAtlasMural(ctx, 0, 0, 300, 300, cells, { cell: 20, organic: true, organicStyle: 'morpho', sliced: true }); assert.ok(n > 0); assert.ok(!job.done, 'drawing never builds it');
  assert.match(MAIN, /const job=atlasMuralMod\.muralOrganicJob\(cells\);if\(!job\.done\)\{job\.step\(Infinity,performance\.now\(\)\+ATLAS_TIERS\.buildMs\);/);
  assert.match(MAIN, /atlasFade=\{prev:atlasOverviewCache,t0:performance\.now\(\)\};atlasOverviewCache=null/);
});
