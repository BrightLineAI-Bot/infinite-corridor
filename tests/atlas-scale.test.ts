// Atlas page scales (Tim, 2026-12-31): pages of 51 × 51 sections (15 × 15 was too small to ever see the mosaic), and two larger
// layers, 153 and 459, each exactly 3 × 3 of the one below, the Ember Refuge the exact centre of page 0 at every layer. Each
// layer has its own look: the first the tattoo, the second the colour mosaic, the third an organic pattern. Landmarks are the
// first layer's alone. The overview picks the smallest layer at which the journey reads.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ATLAS_TIERS, ATLAS_PAGES, tierSize, tierSpan, tierPage, tierLook, pageCoord, pageBounds, pageCentre, pageTitle, pageLabel, pageName, atlasAutoTier, atlasPageModel, pageCells, pageOpenAt, overviewOpen, pageLandmarks, wayglassFinder, muralOpts } from '../src/atlas-view.ts';
import { drawAtlasMural, muralOrganicGrowth, MURAL_ORGANIC } from '../src/atlas-mural.ts';
import { freshSave } from '../src/types.ts';

const MAIN = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
// A journey like Tim's, at the new size: an L of long bands about 60 pages across and 50 down with a cluster at its end; one
// section a page (and a few landmarks on it).
function corridor() {
  const s: any = freshSave(); s.seed = 'corridor'; s.explored = {}; s.atlas = {}; s.checkpoints = {};
  const page = (px: number, py: number, sites: any[] = []) => { const k = `${px * 51 + ((px * 7 + py * 3) % 9) - 4},${py * 51 + ((px * 3 + py * 5) % 9) - 4}`; s.explored[k] = true; s.atlas[k] = { terrain: 'ash', color: ['#51464a', '#315b62'][(px + py) & 1], sites }; };
  for (let px = 0; px <= 60; px++) for (let py = -2; py <= 1; py++) page(px, py + Math.round(3 * Math.sin(px / 9)), px % 11 === 5 ? [{ kind: 'arenaEntrance', name: 'A ring' }] : []);
  for (let py = 0; py <= 50; py++) for (let px = 56; px <= 59; px++) page(px + Math.round(3 * Math.sin(py / 8)), py);
  for (let py = -6; py <= 6; py++) for (let px = -6; px <= 6; px++) if (px * px + py * py <= 30) page(58 + px, 52 + py);
  s.explored['0,0'] = true; s.atlas['0,0'] = { terrain: 'ash', color: '#51464a', sites: [] }; s.checkpoints['0,0'] = { rx: 0, ry: 0, name: 'Ember Refuge' };
  return s;
}

test('three layers of 51, 153 and 459 sections nest exactly 3 × 3, the Ember Refuge the exact centre of page 0 at every layer', () => {
  assert.equal(ATLAS_PAGES.size, 51); assert.deepEqual([0, 1, 2].map(tierSize), [51, 153, 459]); assert.equal(ATLAS_TIERS.max, 2);
  for (let t = 0; t <= ATLAS_TIERS.max; t++) {
    const b = pageBounds(0, 0, t); assert.deepEqual(b, { minX: -(tierSize(t) - 1) / 2, minY: -(tierSize(t) - 1) / 2, maxX: (tierSize(t) - 1) / 2, maxY: (tierSize(t) - 1) / 2 });
    assert.equal((b.minX + b.maxX) / 2, 0, `layer ${t}: the Refuge is the exact centre`); assert.deepEqual(pageCentre(0, 0, t), { x: 0, y: 0 });
    for (let s = -1500; s <= 1500; s++) { const p = pageCoord(s, t), q = pageBounds(p, 0, t); assert.ok(s >= q.minX && s <= q.maxX, `section ${s} in its layer-${t} page`);
      for (let u = 0; u < t; u++) assert.equal(tierPage(pageCoord(s, u), 0, u, t).px, p, `section ${s}: layer ${u}'s page inside layer ${t}'s`); }
  }
  for (let t = 1; t <= ATLAS_TIERS.max; t++) for (const [px, py] of [[0, 0], [2, -3], [-5, 4]]) {   // a page is exactly the union of its 3 × 3 children
    const b = pageBounds(px, py, t), lo = pageBounds(px * 3 - 1, py * 3 - 1, t - 1), hi = pageBounds(px * 3 + 1, py * 3 + 1, t - 1);
    assert.deepEqual([b.minX, b.minY, b.maxX, b.maxY], [lo.minX, lo.minY, hi.maxX, hi.maxY]);
  }
});

test('the overview picks the smallest layer that reads: a larger one for a long corridor journey, its cells at least the minimum', () => {
  const s = corridor(), w = 390, h = 560, base = atlasPageModel(s);
  const auto = atlasAutoTier(s, w, h);
  assert.ok(auto.tiers[0].cell < ATLAS_TIERS.minCell, `at 51 sections the cells are ${auto.tiers[0].cell.toFixed(1)} px`);
  assert.ok(auto.tier >= 1, `layer ${auto.tier}`); assert.ok(auto.cell >= ATLAS_TIERS.minCell, `cells ${auto.cell.toFixed(1)} px`); assert.ok(auto.pages <= ATLAS_TIERS.maxPages);
  const m = atlasPageModel(s, { tier: auto.tier }); assert.equal(m.tier, auto.tier); assert.equal(m.list.length, auto.pages); assert.equal(m.sections, base.sections);
  assert.ok(overviewOpen(m, w, h).cell >= ATLAS_TIERS.minCell);
  const small: any = freshSave(); small.seed = 'small'; small.explored = {}; for (let x = -300; x <= 300; x++) small.explored[`${x},${x % 7}`] = true;
  assert.equal(atlasAutoTier(small, w, h).tier, 0, 'a short journey stays on the first layer');
});

test('each layer has its own look, and landmarks belong to the first layer alone', () => {
  assert.deepEqual([0, 1, 2].map(tierLook), ['tattoo', 'mosaic', 'organic']);
  const s = corridor(), lm = pageLandmarks(s), cells = (t: number) => pageCells(atlasPageModel(s, { tier: t, landmarks: lm }));
  assert.ok(cells(0).some((c: any) => c.landmark && c.landmark !== 'refuge'), 'the first layer shows its places');
  for (const t of [1, 2]) assert.ok(cells(t).every((c: any) => !c.landmark), `layer ${t}: no landmarks (the Refuge is drawn by the mural itself)`);
  // the organic look: the mural's third style, asked for by the overview
  assert.equal(muralOpts(20, 0, 0, 100, 100, { organic: true }).organic, true); assert.equal('organic' in muralOpts(20, 0, 0, 100, 100, {}), false);
  assert.match(MAIN, /const atlasLook=\(\)=>tierLook\(atlasTier\),atlasOrganic=\(\)=>!!atlasMural&&atlasLook\(\)==="organic";/);
  assert.match(MAIN, /const atlasTattoo=\(\)=>!!atlasMural&&!atlasOrganic\(\)&&\(\(atlasLook\(\)==="tattoo"\)!==atlasInk\);/, 'Ink swaps the tattoo and the mosaic');
  assert.match(MAIN, /k\.hidden=!\(ov&&atlasMural\)\|\|atlasLook\(\)==="organic";k\.textContent=atlasLook\(\)==="tattoo"\?"Colour":"Ink";/);
});

test('the organic pattern is deterministic, bounded and drawn in a few batched strokes, the Refuge always marked', () => {
  const s = corridor(), cells = pageCells(atlasPageModel(s, { tier: 2 }));
  for (const style of MURAL_ORGANIC.styles) {
    const a = muralOrganicGrowth(cells.slice(), style), b = muralOrganicGrowth(cells.slice(), style);
    assert.equal(JSON.stringify(a), JSON.stringify(b), `${style}: deterministic`); assert.equal(a.kind, style); assert.ok(!a.empty);
    if (style === 'venation') { assert.ok(a.NX.length > 10 && a.NX.length <= MURAL_ORGANIC.venation.maxNodes); assert.ok(a.load.every((x: number) => x >= 1)); }
    if (style === 'turing') assert.ok(a.segs.every((g: number[]) => g.length > 0 && g.every(Number.isFinite)));
    if (style === 'tissue') assert.ok(a.polys.length / 2 <= MURAL_ORGANIC.tissue.maxSites && a.polys.length > 0);
    let calls = 0, refuge = 0; const ctx: any = new Proxy({}, { get: (t: any, k) => k in t ? t[k] : (...args: any[]) => { if (k === 'stroke' || k === 'fill') calls++; if (k === 'arc' && Math.abs(args[0] - 200) < 1e-6 && Math.abs(args[1] - 200) < 1e-6) refuge++; }, set: (t: any, k, v) => { t[k] = v; return true; } });
    drawAtlasMural(ctx, 0, 0, 400, 400, cells, { cell: 20, cx: 0, cy: 0, organic: true, organicStyle: style });
    assert.ok(calls > 0 && calls <= 12, `${style}: ${calls} strokes and fills`); assert.ok(refuge >= 2, `${style}: the Refuge marked`);
  }
  // bounded on a large set: the grids shrink to their budget
  const big: any[] = []; for (let y = -40; y <= 40; y++) for (let x = -40; x <= 40; x++) big.push({ px: x, py: y, explored: 1 });
  const t = muralOrganicGrowth(big, 'tissue'); assert.ok(t.polys.length / 2 <= MURAL_ORGANIC.tissue.maxSites);
});

test('page views, the finder and taps work on the 51-section pages; a tap on a larger layer zooms in a layer', () => {
  const s = corridor(), g = wayglassFinder(s, { rx: 0, ry: 0 });
  assert.equal(g[0].px, 0); assert.match(g[0].title, /^Folio 1 · the First Leaf$/);
  assert.equal(pageTitle(0, 0, 1), 'Quire 1 · the First Quire'); assert.match(pageTitle(2, 1, 2), /^Volume \d+ · the \w+ \w+$/);
  assert.equal(pageName(3, 4), pageName(3, 4, 0)); assert.notEqual(pageName(3, 4, 1), pageName(3, 4, 0)); assert.equal(pageLabel(2, -1, 1), 'N3 E6', 'read in first-layer pages');
  const p = atlasPageModel(s, { tier: 1 }).list.find((q: any) => !q.targets)!; assert.deepEqual(pageOpenAt(p), { x: p.px * 153, y: p.py * 153, target: null, landmark: null, wayglass: null });
  assert.equal(tierSpan(2), 9);
  assert.match(MAIN, /function atlasOpenOrDescend\(px,py\)\{if\(atlasTier>0\)\{atlasOv\.x=px;atlasOv\.y=py;mapView\.panX=mapView\.panY=0;atlasStepTier\(-1\);return\}openAtlasPage\(px,py,\{tier:0\}\)\}/);
  assert.match(MAIN, /function enterAtlasPages\(whole=false\)\{if\(mapMode==="dungeon"\)return;const\[w,h\]=atlasViewSize\(\);atlasTier=atlasChooseTier\(w,h\);/);
  assert.match(MAIN, /const p=modelPage\(atlasPages\(0\),here\.px,here\.py\)/, 'the page views keep the first layer');
  assert.doesNotMatch(MAIN.slice(MAIN.indexOf('function atlasChooseTier'), MAIN.indexOf('function enterAtlasPages')), /persist|localStorage/, 'nothing saved');
});
