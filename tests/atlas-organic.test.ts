// The Atlas's larger layers (Tim, 2026-12-31): the 153-section pages a star mural (the world dissolving into a sky: stars,
// faint constellation lines home, haze and dust, no emblems or markers, the Ember Refuge the brightest), the 459 a Wolfram
// automaton grown outward from the Refuge that goes on and on, its rule changing by zone. Deterministic, bounded; the automaton
// is built in slices.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { muralOrganicJob, muralOrganicGrowth, muralWolframRule, MURAL_ORGANIC, drawAtlasMural, MURAL } from '../src/atlas-mural.ts';
import { ATLAS_TIERS } from '../src/atlas-view.ts';

const MAIN = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
const disc = (r: number, fraction = .1) => { const o: any[] = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.hypot(x, y) <= r + .3) o.push({ px: x, py: y, explored: 1, fraction, region: (x + y) & 1 ? 'sea' : 'yellowCity' }); return o; };

test('the star mural: deterministic and bounded, stars and dust and lines home, the Refuge the brightest, no emblems or markers', () => {
  const O = MURAL_ORGANIC.stars, cells = disc(6), a = muralOrganicGrowth(cells, 'stars'), b = muralOrganicGrowth(disc(6), 'stars');
  assert.equal(JSON.stringify(a), JSON.stringify(b), 'deterministic');
  assert.ok(a.stars.length / 7 >= cells.length && a.stars.length / 7 <= O.maxStars * (1 + O.clusterN));
  assert.ok(a.dust.length / 3 > 0 && a.dust.length / 3 <= O.maxDust, `${a.dust.length / 3} dust`);
  assert.equal(a.lines.length / 4, cells.length - 1, 'one line home from every star but the Refuge');
  let brightest = -1, bi = -1; for (let q = 0; q < a.stars.length; q += 7) if (a.stars[q + 2] > brightest) { brightest = a.stars[q + 2]; bi = q; }
  assert.deepEqual([a.stars[bi], a.stars[bi + 1], a.stars[bi + 5]], [0, 0, 1], 'the Refuge is the largest star');
  // dust only in the void round the read ground, thinning out to its reach
  for (let q = 0; q < a.dust.length; q += 3) { const u = a.dust[q], v = a.dust[q + 1]; assert.ok(Math.hypot(u, v) <= 6.3 + O.dust.reach + 1.5, 'dust stays near'); }
  // no emblem is drawn: the mural's emblem pen draws quadratic and bezier curves, the sky none
  let curves = 0; const ctx: any = new Proxy({}, { get: (t: any, k) => k in t ? t[k] : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : (...args: any[]) => { if (k === 'quadraticCurveTo' || k === 'bezierCurveTo' || k === 'fillText') curves++; }, set: (t: any, k, v) => { t[k] = v; return true; } });
  const marked = disc(4).map((c) => ({ ...c, landmark: 'arena' })); for (const style of ['stars', 'nebula']) drawAtlasMural(ctx, 0, 0, 400, 400, marked, { cell: 30, organic: true, organicStyle: style });
  assert.equal(curves, 0, 'no emblems, no labels'); assert.ok(MURAL.landmarkMotifs.arena, '(an arena would have an emblem on the first layer)');
  // a larger sky keeps its bounds
  const big = muralOrganicGrowth(disc(40), 'stars'); assert.ok(big.dust.length / 3 <= O.maxDust && big.stars.length / 7 <= O.maxStars * (1 + O.clusterN));
});

test('the Wolfram automaton: deterministic, rules by zone from the data table, built in slices within budget', () => {
  const O = MURAL_ORGANIC.wolfram;
  assert.equal(muralWolframRule(0), 90); assert.equal(muralWolframRule(3), 30); assert.equal(muralWolframRule(6), 110); assert.equal(muralWolframRule(8), 150);
  const job = muralOrganicJob(disc(9), 'wolfram'); assert.ok(!job.done, 'not built until stepped');
  let last = 0, slices = 0; while (!job.step(1024)) { assert.ok(job.work - last <= 1024, `a slice did ${job.work - last}`); last = job.work; slices++; assert.ok(slices < 100000); }
  assert.ok(job.work - last <= 1024); assert.ok(job.W * job.W <= O.maxGrid, 'the grid within its budget');
  const again = muralOrganicGrowth(disc(9).slice(), 'wolfram'); assert.equal(JSON.stringify(again), JSON.stringify(job.result), 'slicing does not change it');
  assert.ok(job.result.pts.length / 3 <= O.maxDraw);
  // the rules differ by zone: the lit share of cells under Rule 90 (a sparse Sierpinski) is far below Rule 30's chaos
  // and Rule 110's structures clump more than Rule 30's chaos (the share of lit cells with a lit neighbour)
  const stat = (lo: number, hi: number) => { const { cells, W, RR, g } = job; let n = 0, on = 0, pair = 0; for (let j = 1; j < W - 1; j++) for (let i = 1; i < W - 1; i++) { const d = Math.max(Math.abs(i - RR), Math.abs(j - RR)) / g; if (d < lo || d >= hi) continue; n++; const c = cells[j * W + i]; on += c; if (c && cells[j * W + i + 1]) pair++; } return [on / n, pair / on]; };
  const [r90] = stat(.5, 2.4), [r30, c30] = stat(2.6, 4.9), [, c110] = stat(5.1, 7.4);
  assert.ok(r90 < r30 - .1, `Rule 90 ${r90.toFixed(2)} vs Rule 30 ${r30.toFixed(2)}`); assert.ok(c110 > c30 + .06, `clumping: Rule 110 ${c110.toFixed(2)} vs Rule 30 ${c30.toFixed(2)}`);
  // drawn only over the read pages
  for (let q = 0; q < job.result.pts.length; q += 3) assert.ok(Math.hypot(Math.round(job.result.pts[q]), Math.round(job.result.pts[q + 1])) <= 9.3);
  // the zones are tuned so a journey reaching ten pages out on the third layer shows at least three rules
  assert.ok(new Set([0, 3, 6, 9].map(muralWolframRule)).size >= 3);
});

test('while the automaton builds the Atlas shows a faint wash, then fades it in; a few ms a frame', () => {
  assert.equal(ATLAS_TIERS.buildMs, 4); assert.ok(ATLAS_TIERS.fadeMs > 0);
  const cells = disc(7), job = muralOrganicJob(cells, 'wolfram'); assert.ok(!job.done);
  let rects = 0; const ctx: any = new Proxy({}, { get: (t: any, k) => k in t ? t[k] : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : (...a: any[]) => { if (k === 'rect') rects++; }, set: (t: any, k, v) => { t[k] = v; return true; } });
  drawAtlasMural(ctx, 0, 0, 300, 300, cells, { cell: 20, organic: true, organicStyle: 'wolfram', sliced: true }); assert.ok(rects >= cells.length, 'the wash'); assert.ok(!job.done, 'drawing never builds it');
  assert.match(MAIN, /if\(organicStyle==="wolfram"&&atlasMuralMod\?\.muralOrganicJob\)\{const job=atlasMuralMod\.muralOrganicJob\(cells,"wolfram"\);if\(!job\.done\)\{job\.step\(Infinity,performance\.now\(\)\+ATLAS_TIERS\.buildMs\);/);
  assert.match(MAIN, /atlasFade=\{prev:atlasOverviewCache,t0:performance\.now\(\)\};atlasOverviewCache=null/);
});
