// Atlas page scales (Tim, 2026-12-31: on a long journey the 15 × 15 pages are too small to ever see the mosaic): larger pages,
// each exactly 3 × 3 of the one below, centred on the Refuge; the overview picks the smallest scale at which the journey reads.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ATLAS_TIERS, ATLAS_PAGES, tierSize, tierSpan, tierPage, pageCoord, pageBounds, pageCentre, pageTitle, pageLabel, pageName, atlasAutoTier, atlasPageModel, pageCells, pageOpenAt, overviewOpen } from '../src/atlas-view.ts';
import { freshSave } from '../src/types.ts';

const MAIN = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
// A journey like Tim's: an L of long bands, about 60 pages across and 50 down, with a cluster at its end; one section a page.
function corridor() {
  const s: any = freshSave(); s.seed = 'corridor'; s.explored = {}; s.atlas = {}; s.checkpoints = {};
  const page = (px: number, py: number) => { const k = `${px * 15 + ((px * 7 + py * 3) % 5) - 2},${py * 15 + ((px * 3 + py * 5) % 5) - 2}`; s.explored[k] = true; s.atlas[k] = { terrain: 'ash', color: ['#51464a', '#315b62', '#794735'][(px + py) & 1 ? 1 : 0], sites: [] }; };
  for (let px = 0; px <= 60; px++) for (let py = -4; py <= 3; py++) page(px, py + Math.round(3 * Math.sin(px / 9)));
  for (let py = 0; py <= 50; py++) for (let px = 54; px <= 61; px++) page(px + Math.round(3 * Math.sin(py / 8)), py);
  for (let py = -9; py <= 9; py++) for (let px = -9; px <= 9; px++) if (px * px + py * py <= 70) page(58 + px, 52 + py);
  s.explored['0,0'] = true; s.atlas['0,0'] = { terrain: 'ash', color: '#51464a', sites: [] };
  return s;
}

test('the page scales nest exactly: every tier\'s page holds 3 × 3 whole pages of the one below, centred on the Refuge', () => {
  assert.deepEqual([0, 1, 2, 3].map(tierSize), [15, 45, 135, 405]);
  for (let t = 0; t <= ATLAS_TIERS.max; t++) {
    assert.deepEqual(pageBounds(0, 0, t), { minX: -(tierSize(t) - 1) / 2, minY: -(tierSize(t) - 1) / 2, maxX: (tierSize(t) - 1) / 2, maxY: (tierSize(t) - 1) / 2 }, 'centred on the Refuge');
    for (let s = -700; s <= 700; s++) { const p = pageCoord(s, t), b = pageBounds(p, 0, t); assert.ok(s >= b.minX && s <= b.maxX, `section ${s} in its tier-${t} page`);
      for (let u = 0; u < t; u++) assert.equal(tierPage(pageCoord(s, u), 0, u, t).px, p, `section ${s}: tier ${u} page inside tier ${t}'s`); }
  }
  // a tier page's bounds are exactly the union of its 3 × 3 children
  for (let t = 1; t <= ATLAS_TIERS.max; t++) for (const [px, py] of [[0, 0], [2, -3], [-5, 4]]) {
    const b = pageBounds(px, py, t), lo = pageBounds(px * 3 - 1, py * 3 - 1, t - 1), hi = pageBounds(px * 3 + 1, py * 3 + 1, t - 1);
    assert.deepEqual([b.minX, b.minY, b.maxX, b.maxY], [lo.minX, lo.minY, hi.maxX, hi.maxY]);
    assert.deepEqual(pageCentre(px, py, t), { x: px * tierSize(t), y: py * tierSize(t) });
  }
});

test('the overview picks a larger page scale for a long corridor journey, and its cells stay readable', () => {
  const s = corridor(), w = 390, h = 560, base = atlasPageModel(s);
  assert.ok(base.list.length >= 1000, `${base.list.length} pages at 15 sections`);
  const auto = atlasAutoTier(s, w, h);
  assert.ok(auto.tier >= 1, `tier ${auto.tier}`); assert.ok(auto.cell >= ATLAS_TIERS.minCell, `cells ${auto.cell.toFixed(1)} px`); assert.ok(auto.pages <= ATLAS_TIERS.maxPages);
  assert.ok(auto.tiers[0].cell < ATLAS_TIERS.minCell, `at 15 sections the cells are ${auto.tiers[0].cell.toFixed(1)} px`);
  const m = atlasPageModel(s, { tier: auto.tier }); assert.equal(m.tier, auto.tier); assert.equal(m.list.length, auto.pages);
  assert.ok(overviewOpen(m, w, h).cell >= ATLAS_TIERS.minCell, 'it opens at least that large');
  // each tier page gathers its children: the sections add up, every page names its tier
  assert.equal(m.sections, base.sections); assert.ok(m.list.every((p: any) => p.tier === auto.tier));
  // a small journey stays on the 15-section pages
  const small: any = freshSave(); small.seed = 'small'; small.explored = {}; for (let x = -40; x <= 40; x++) small.explored[`${x},${x % 7}`] = true;
  assert.equal(atlasAutoTier(small, w, h).tier, 0);
});

test('a tier\'s pages are deterministic, named for their scale, labelled in base pages, and open at their centre', () => {
  const s = corridor(), a = atlasPageModel(s, { tier: 1 }), b = atlasPageModel(s, { tier: 1 });
  const sig = (m: any) => JSON.stringify(pageCells(m).map((c: any) => [c.px, c.py, c.explored, c.landmark || null, c.region || null]));
  assert.equal(sig(a), sig(b)); assert.notEqual(a.key, atlasPageModel(s).key, 'cached apart from the 15-section pages');
  assert.equal(pageTitle(0, 0, 1), 'Quire 1 · the First Quire'); assert.match(pageTitle(2, 1, 2), /^Volume \d+ · the \w+ \w+$/);
  assert.equal(pageName(3, 4), pageName(3, 4, 0)); assert.notEqual(pageName(3, 4, 1), pageName(3, 4, 0));
  assert.equal(pageLabel(2, -1, 1), 'N3 E6', 'a tier page reads in base pages from its centre');
  const p = a.list.find((q: any) => !q.landmark && !q.targets)!; assert.deepEqual(pageOpenAt(p), { x: p.px * 45, y: p.py * 45, target: null, landmark: null, wayglass: null });
  assert.equal(tierSpan(2), 9);
});

test('the Atlas chooses the scale when the pages open, steps it with − and +, and opens a page at its scale; nothing is saved', () => {
  assert.match(MAIN, /function enterAtlasPages\(whole=false\)\{if\(mapMode==="dungeon"\)return;const\[w,h\]=atlasViewSize\(\);atlasTier=atlasChooseTier\(w,h\);/);
  assert.match(MAIN, /function atlasStepTier\(k\)\{/);
  assert.match(MAIN, /if\(atlasOv\.cell<=atlasOv\.least\+1e-6&&atlasStepTier\(1\)\)return;/, '− past the whole journey: a scale up');
  assert.match(MAIN, /atlasPageModel\(save,\{home,quests,key,tier,/);
  assert.match(MAIN, /const p=modelPage\(atlasPages\(0\),here\.px,here\.py\)/, 'the page views keep the 15-section pages');
  assert.doesNotMatch(MAIN.slice(MAIN.indexOf('function atlasChooseTier'), MAIN.indexOf('function enterAtlasPages')), /persist|localStorage/);
});
