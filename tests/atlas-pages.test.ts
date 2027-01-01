// Atlas pages (2026-12-30; Tim: past a thousand sections, at the widest zoom "there's still so much" to pan back and forth through
// to find Wayglasses). The world is cut into 15 × 15 folios; one zoom step past the widest world view shows the explored folios as
// a growing octagon mosaic; a tap opens a folio; a page bar steps between folios; the Wayglass finder lists every Wayglass by folio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave } from '../src/types.ts';
import {
  ATLAS_PAGES, ATLAS_ZOOM, pageCoord, pageOf, pageKey, pageBounds, pageCentre, folioNumber, folioPage, pageName, pageCompass, pageTitle,
  pageZoom, pageOpenZoom, sectionPixels, atlasPageModel, modelPage, muralCells, overviewOpen, overviewZoom, overviewScreen, overviewPageAt,
  overviewClip, renderPageOverview, pageOverviewImage, wayglassFinder, pageSummaryText, fitsWorldView, exploredSections, pageLandmarks, pageCells,
  drawOverviewTargets, pageOpenAt, PAGE_LANDMARKS, knownBeastHomes, muralOpts, pageLabel, drawPageCell, drawPageLabel,
} from '../src/atlas-view.ts';
import { drawAtlasMural, MURAL } from '../src/atlas-mural.ts';

const MAIN = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
const HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function lift(src: string, name: string) {
  const at = src.indexOf(`function ${name}(`); assert.ok(at >= 0, `has ${name}`);
  let depth = 0; for (let j = src.indexOf('{', src.indexOf(')', at)); j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}' && --depth === 0) return src.slice(at, j + 1); }
  throw new Error(name);
}
// A canvas context that counts every call (and keeps the last few) and accepts any property.
function recorder() {
  const state: any = { calls: 0, byName: {} as Record<string, number> };
  return new Proxy(state, {
    get(t, k) { if (k in t) return t[k]; return (..._a: unknown[]) => { t.calls++; t.byName[k as string] = (t.byName[k as string] || 0) + 1; }; },
    set(t, k, v) { t[k] = v; return true; },
  });
}
// A synthetic journey: `n` sections along walks out from the Refuge, every 25th with a Wayglass (two of three lit).
function bigSave(n = 1500, seed = 'pages-synth') {
  const s: any = freshSave(); s.seed = seed; s.explored = {}; s.atlas = {}; s.checkpoints = {};
  let r = 7; const rnd = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
  s.explored['0,0'] = true; s.atlas['0,0'] = { terrain: 'ash', color: '#51464a', sites: [] }; s.checkpoints['0,0'] = { rx: 0, ry: 0, x: 16, y: 16, name: 'Ember Refuge' };
  const arms = [[-1, -1], [1, 0], [0, 1], [-1, 0], [1, -1]]; let i = 0;
  while (Object.keys(s.explored).length < n) { const [dx, dy] = arms[i % arms.length], t = Math.floor(i / arms.length); const x = dx * t + Math.round(rnd() * 4 - 2), y = dy * t + Math.round(rnd() * 4 - 2), k = `${x},${y}`; i++;
    if (s.explored[k]) continue; s.explored[k] = true; const c = Object.keys(s.explored).length; s.atlas[k] = { terrain: 'ash', color: ['#51464a', '#315b62', '#794735'][c % 3], sites: [] };
    if (c % 25 === 0) { s.atlas[k].sites.push({ kind: 'checkpoint', name: `Glass ${c}`, x: 16, y: 16 }); if (c % 75) s.checkpoints[k] = { rx: x, ry: y, x: 16, y: 16, name: `Glass ${c}` }; } }
  return s;
}

test('pages are 51 × 51 sections, centred on the Refuge, with negative coordinates floored', () => {
  // (Tim, 2026-12-31: 15 × 15 was too small to ever see the mosaic; 51, odd, so the Refuge is the exact centre of its page)
  assert.equal(ATLAS_PAGES.size * ATLAS_PAGES.size, 2601);
  for (const [s, p] of [[0, 0], [25, 0], [-25, 0], [26, 1], [-26, -1], [76, 1], [77, 2], [-76, -1], [-77, -2], [-526, -10], [-157, -3]]) assert.equal(pageCoord(s), p, `section ${s}`);
  assert.deepEqual(pageOf(-157, -526), { px: -3, py: -10 });
  assert.deepEqual(pageBounds(0, 0), { minX: -25, minY: -25, maxX: 25, maxY: 25 });
  for (const [px, py] of [[0, 0], [-1, -1], [3, -2], [-40, 41]]) {
    const b = pageBounds(px, py), c = pageCentre(px, py);
    assert.equal(b.maxX - b.minX + 1, 51); assert.equal(b.maxY - b.minY + 1, 51);
    for (const [x, y] of [[b.minX, b.minY], [b.maxX, b.maxY], [c.x, c.y]]) assert.deepEqual(pageOf(x, y), { px, py });
    assert.notDeepEqual(pageOf(b.minX - 1, b.minY), { px, py }); assert.notDeepEqual(pageOf(b.maxX + 1, b.maxY), { px, py });
  }
});

test('every page has one folio number, spiralling out from the Refuge, and a stable name and compass label', () => {
  assert.equal(folioNumber(0, 0), 1); assert.equal(pageName(0, 0), 'the First Leaf'); assert.equal(pageCompass(0, 0), 'Home');
  const seen = new Set<number>();
  for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) { const n = folioNumber(x, y); assert.ok(!seen.has(n), `folio ${n} twice`); seen.add(n); assert.deepEqual(folioPage(n), { px: x, py: y }); }
  assert.equal(Math.max(...seen), 25 * 25, 'ring by ring: the 25 × 25 pages round the Refuge are folios 1 to 625');
  for (let n = 1; n <= 3000; n++) { const p = folioPage(n)!; assert.equal(folioNumber(p.px, p.py), n); }
  assert.equal(folioPage(0), null);
  assert.equal(pageCompass(2, -3), 'N3 E2'); assert.equal(pageCompass(-5, 4), 'S4 W5'); assert.equal(pageCompass(0, 1), 'S1');
  assert.equal(pageName(3, -2), pageName(3, -2), 'stable'); assert.match(pageName(3, -2), /^the [A-Z][a-z]+ [A-Z][a-z]+$/);
  assert.equal(pageTitle(1, 0), `Folio ${folioNumber(1, 0)} · ${pageName(1, 0)}`);
  assert.match(pageSummaryText(null, 4, 4), /not explored · sections 179 to 229, 179 to 229$/);
});

test('the explored pages are read from the save: sections, colour, Wayglasses lit and unlit, home, quests and the fringe', () => {
  const s: any = freshSave(); s.seed = 'model'; s.explored = {}; s.atlas = {}; s.checkpoints = {};
  const put = (x: number, y: number, rec: any = {}) => { s.explored[`${x},${y}`] = true; s.atlas[`${x},${y}`] = { terrain: 'ash', sites: [], ...rec }; };
  put(0, 0, { color: '#ff0000' }); put(1, 1, { color: '#0000ff' }); put(26, 0, { sites: [{ kind: 'checkpoint', name: 'Unlit' }] }); put(-102, -102); put(-103, -102, { sites: [{ kind: 'checkpoint', name: 'Far' }] });
  s.checkpoints['0,0'] = { rx: 0, ry: 0, name: 'Ember Refuge' }; s.checkpoints['-103,-102'] = { rx: -103, ry: -102, name: 'Far' };
  const m = atlasPageModel(s, { home: '-103,-102', quests: [{ rx: 30, ry: 1 }, { rx: 136, ry: 0 }] });
  assert.equal(m.sections, 5); assert.equal(m.list.length, 3);
  const home = modelPage(m, 0, 0)!, east = modelPage(m, 1, 0)!, far = modelPage(m, -2, -2)!;
  assert.equal(home.n, 2); assert.equal(home.refuge, true); assert.equal(home.wayglasses, 1); assert.equal(home.color, 'rgb(128,0,128)'); assert.equal(home.explored, 2 / 2601);
  assert.equal(east.unlit, 1); assert.equal(east.wayglasses, 0); assert.equal(east.quests, 1); assert.equal(east.color, null);
  assert.equal(far.n, 2); assert.equal(far.home, true); assert.equal(far.wayglasses, 1); assert.equal(far.unlit, 0);
  assert.deepEqual(m.bounds, { minX: -2, minY: -2, maxX: 1, maxY: 0 });
  assert.ok(m.fringeMap.has('2,0') && m.fringeMap.has('-3,-3') && m.fringeMap.has('-1,-1'), 'unexplored pages touching explored ones');
  assert.ok(!m.fringeMap.has('0,0') && !m.fringeMap.has('5,0'));
  const lone = modelPage(m, 3, 0)!; assert.equal(lone.far, true, 'a quest on a page neither explored nor beside one keeps a page of its own'); assert.equal(lone.n, 0); assert.ok(!m.pages.has('3,0') && !m.fringeMap.has('3,0'));
  assert.deepEqual(muralCells(m).slice(0, 3).map((c) => [c.px, c.py, c.kind]), [[0, 0, 'refuge'], [1, 0, 'quest'], [-2, -2, 'home']]);
  assert.ok(muralCells(m).every((c) => c.explored >= 0 && c.explored <= 1));
});

test('one zoom step past the widest world view opens the pages; + from their largest folios and a tapped folio open a page', () => {
  // The Atlas's own zooms are unchanged (release 205's range), and − at the minimum, the wheel and a pinch past it open the pages.
  assert.deepEqual([ATLAS_ZOOM.min, ATLAS_ZOOM.max, ATLAS_ZOOM.detail], [.02, 3.2, .45]);
  const minus = MAIN.slice(MAIN.indexOf('$("#mapMinus").onclick'), MAIN.indexOf('$("#mapUnstick").onclick'));
  assert.match(minus, /if\(mapView\.zoom<=ATLAS_ZOOM\.min\)\{enterAtlasPages\(\);return\}[\s\S]*mapView\.zoom = clampZoom\(mapView\.zoom \/ ATLAS_ZOOM\.step\);/);
  assert.match(MAIN, /if \(e\.deltaY > 0 && mapView\.zoom <= ATLAS_ZOOM\.min\) \{ enterAtlasPages\(\); return; \}/);
  assert.match(MAIN, /atlasPinch\.zoom \* distance \/ atlasPinch\.distance < ATLAS_ZOOM\.min \/ 1\.3\) \{ enterAtlasPages\(\);/);
  assert.match(lift(MAIN, 'drawMap'), /if\(mapView\.overview\)\{drawAtlasOverview\(w,h,d\);return\}/);
  assert.match(lift(MAIN, 'openMap'), /mapView\.overview = false;/, 'the Atlas always opens on the map, at you');
  // World opens the pages once the journey no longer fits the widest world view.
  assert.ok(fitsWorldView({ minX: -100, maxX: 100, minY: -50, maxY: 50 }, 427, 400));
  assert.ok(!fitsWorldView({ minX: -628, maxX: 121, minY: -658, maxY: 118 }, 427, 400), 'a journey 750 sections across');
  assert.match(lift(MAIN, 'showWholeWorld'), /if\(b&&!fitsWorldView\(b,w,h\)\)enterAtlasPages\(true\);else fitAtlas\(b\)/);
  // The overview's own zoom: it opens fitted, − goes down to the whole journey (then centred), + up to the largest folios, then the page.
  const m = atlasPageModel(bigSave(1500)), ov: any = overviewOpen(m, 427, 400, { px: 0, py: 0 });
  assert.ok(ov.cell >= ATLAS_PAGES.cell.open && ov.cell <= ATLAS_PAGES.cell.fitMax);
  for (let i = 0; i < 20; i++) overviewZoom(ov, 1 / ATLAS_ZOOM.step);
  assert.equal(ov.cell, ov.least); assert.deepEqual([ov.x, ov.y], [ov.bx, ov.by]);
  const b = m.bounds!; assert.ok((b.maxX - b.minX + 1) * ov.cell <= 427 && (b.maxY - b.minY + 1) * ov.cell <= 400, 'at its least the whole journey shows');
  let out = ''; for (let i = 0; i < 40 && out !== 'page'; i++) out = overviewZoom(ov, ATLAS_ZOOM.step);
  assert.equal(out, 'page'); assert.equal(ov.cell, ATLAS_PAGES.cell.max);
  assert.match(MAIN.slice(MAIN.indexOf('$("#mapPlus").onclick'), MAIN.indexOf('$("#mapMinus").onclick')), /overviewZoom\(atlasOv,ATLAS_ZOOM\.step\)==="page"&&!atlasStepTier\(-1\)\)\{const p=atlasCentrePage\(\);openAtlasPage\(p\.px,p\.py,\{tier:atlasTier\}\)\}/);
});

test('a tap on a folio opens that page, framed whole', () => {
  const m = atlasPageModel(bigSave(1500)), w = 427, h = 400;
  for (const cell of [8, 14, 40, 112]) {
    const ov: any = { x: 0, y: 0, cell };
    for (const p of m.list.slice(0, 40)) { const [x, y] = overviewScreen(ov, w, h, p.px, p.py); if (x < 0 || y < 0 || x > w || y > h) continue; assert.equal(overviewPageAt(m, ov, w, h, x + cell * .3, y - cell * .3), p, `cell ${cell}: folio ${p.folio}`); }
  }
  const ov: any = { x: 0, y: 0, cell: 40 }; assert.equal(overviewPageAt(m, ov, w, h, w / 2 + 40 * 30, h / 2), null, 'nothing out where nothing is explored');
  const fringe = m.fringe[0], [fx, fy] = overviewScreen({ x: 0, y: 0, cell: 40 } as any, w, h, fringe.px, fringe.py);
  assert.equal(overviewPageAt(m, { x: 0, y: 0, cell: 40 } as any, w, h, fx, fy), fringe, 'a faint fringe folio opens too');
  // openAtlasPage centres on the page (its waypoint, landmark or centre) at a zoom that reads: the whole page when that is
  // readable, else ATLAS_PAGES.openView sections across the smaller side; the detail view when it is just short of it.
  const open = lift(MAIN, 'openAtlasPage');
  assert.match(open, /const c=pageCentre\(px,py,tier\)[\s\S]*at=onTarget\?pageOpenAt\(p,px,py\):\{\.\.\.c,target:null,landmark:null,wayglass:null\};mapView\.overview=false;mapView\.x=at\.x;mapView\.y=at\.y;mapView\.zoom=pageOpenZoom\(w,h,tier\);/);
  for (const [W, H] of [[427, 330], [406, 318], [680, 520], [300, 160], [427, 250]]) {
    assert.ok(ATLAS_PAGES.size * sectionPixels(pageZoom(W, H)) <= Math.min(W, H));
    const z = pageOpenZoom(W, H), across = ATLAS_PAGES.size * sectionPixels(z);
    const view = (ATLAS_PAGES.openView + 1) * sectionPixels(z); void across;
    assert.ok(z >= pageZoom(W, H) && (view <= Math.min(W, H) + 1 || z === ATLAS_ZOOM.detail), `${W} × ${H}`);
  }
  assert.ok(sectionPixels(pageOpenZoom(406, 318)) >= 318 / (ATLAS_PAGES.openView + 1) - 1e-9, "Tim's phone (a 406 × 318 map): sections large enough to read");
  assert.match(MAIN, /if \(mapView\.overview\) \{ const r = mapCanvas\.getBoundingClientRect\(\), p = overviewPageAt\(atlasPages\(\), atlasOv, r\.width, r\.height, e\.clientX - r\.left, e\.clientY - r\.top\); if \(p\) atlasOpenOrDescend\(p\.px, p\.py\); return; \}/);
  // The page bar: arrows to the next page each way, My page, and Pages.
  for (const id of ['mapPages', 'mapPageW', 'mapPageN', 'mapPageS', 'mapPageE', 'mapMyPage', 'mapFinder', 'mapFinderPanel', 'mapFinderFilter', 'mapFinderList']) assert.match(HTML, new RegExp(`id="${id}"`));
  assert.match(MAIN, /const p=pageOf\(mapView\.x,mapView\.y\);openAtlasPage\(p\.px\+dx,p\.py\+dy,\{onTarget:false\}\)/);
  assert.match(MAIN, /\$\("#mapMyPage"\)\.onclick=\(\)=>\{[^\n]*const p=pageOf\(game\.rx,game\.ry\);openAtlasPage\(p\.px,p\.py,\{onTarget:false\}\)\}/);
});

test('the Wayglass finder groups every Wayglass by page, nearest first, and a pick reuses the Atlas travel choice', () => {
  const s = bigSave(1500), here = { rx: 0, ry: 0 }, groups = wayglassFinder(s, here);
  const all = groups.flatMap((g) => g.items), lit = all.filter((i) => i.lit), unlit = all.filter((i) => !i.lit);
  assert.equal(lit.length, Object.keys(s.checkpoints).length, 'every lit Wayglass');
  assert.equal(unlit.length, Object.entries(s.atlas).filter(([k, r]: any) => !s.checkpoints[k] && r.sites.some((q: any) => q.kind === 'checkpoint')).length, 'and every one seen, not lit');
  for (const g of groups) { for (const it of g.items) { assert.deepEqual(pageOf(it.rx, it.ry), { px: g.px, py: g.py }); assert.equal(it.far, Math.max(Math.abs(it.rx), Math.abs(it.ry))); } assert.equal(g.near, Math.min(...g.items.map((i) => i.far))); assert.equal(g.title, pageTitle(g.px, g.py)); }
  for (let i = 1; i < groups.length; i++) assert.ok(groups[i - 1].near <= groups[i].near, 'nearest page first');
  for (const g of groups) for (let i = 1; i < g.items.length; i++) assert.ok(g.items[i - 1].lit >= g.items[i].lit, 'lit before unlit');
  assert.equal(groups[0].items[0].name, 'Ember Refuge');
  const one = wayglassFinder(s, here, 'glass 50'); assert.ok(one.flatMap((g) => g.items).every((i) => /glass 50/i.test(i.name)) && one.length >= 1);
  const byFolio = wayglassFinder(s, here, `Folio ${groups[3].folio} `); assert.ok(byFolio.some((g) => g.folio === groups[3].folio));
  assert.deepEqual(wayglassFinder(s, here, 'no such glass'), []);
  // A pick moves the Atlas to the Wayglass and, when lit, picks it in the Wayglass list and calls the same detail and Travel
  // button updates a tap does; it never travels by itself.
  const pick = lift(MAIN, 'pickFinderWayglass');
  assert.match(pick, /mapView\.x=it\.rx;mapView\.y=it\.ry;/);
  assert.match(pick, /if\(it\.lit\)\{const sel=\$\("#mapWayglassSelect"\);[^}]*refreshWayglassDestinations\(\);sel\.value=it\.key\}/);
  assert.match(pick, /showMapDetail\(it\.rx,it\.ry\);updateMapTravelButton\(\);/);
  assert.doesNotMatch(pick, /travelToCheckpoint|useCrossingSigil|travelToWaystone|persist\(/);
});

test('the overview draws from a cached image at a bounded cost with 1500 sections explored', () => {
  const s = bigSave(1500), t0 = performance.now(), m = atlasPageModel(s, { key: 'k1' }), built = performance.now() - t0;
  assert.equal(m.sections, 1500); assert.ok(m.list.length > 20 && m.list.length < 200, `${m.list.length} pages`);
  assert.ok(built < 250, `the model builds in ${built.toFixed(1)} ms`);
  let made = 0; const make = (w: number, h: number) => { made++; const ctx = recorder(); return { width: w, height: h, getContext: () => ctx, ctx }; };
  const pages = m.list.length + m.fringe.length;
  for (const cell of [6, 14, 30, 64]) {
    const ctx = recorder(); renderPageOverview(ctx, m, { cell, ox: 0, oy: 0, width: 100, height: 100 });
    assert.ok(ctx.calls <= pages * 60, `cell ${cell}: ${ctx.calls} calls for ${pages} pages`);
  }
  const a = pageOverviewImage(null, m, 14, 2, make), b = pageOverviewImage(a, m, 14, 2, make);
  assert.ok(a); assert.equal(b, a, 'unchanged: the same image'); assert.equal(made, 1); assert.equal(a!.builds, 1);
  assert.ok(a!.canvas.width <= ATLAS_PAGES.cache.side && a!.canvas.height <= ATLAS_PAGES.cache.side);
  const c = pageOverviewImage(b, m, 20, 2, make); assert.notEqual(c, b, 'a new cell size rebuilds'); assert.equal(made, 2);
  s.explored['500,500'] = true; const m2 = atlasPageModel(s, { key: 'k2' }), d = pageOverviewImage(c, m2, 20, 2, make); assert.notEqual(d, c, 'more explored rebuilds'); assert.equal(made, 3);
  // Large cells over a large journey: no image past the cap; the pages in view are drawn directly, and only those.
  assert.equal(pageOverviewImage(null, m2, ATLAS_PAGES.cell.max, 2, make), null);
  const ov: any = { x: 0, y: 0, cell: ATLAS_PAGES.cell.max }, clip = overviewClip(ov, 427, 400), direct = recorder();
  renderPageOverview(direct, m2, { cell: ov.cell, ox: 213, oy: 200, width: 427, height: 400, clip });
  const inView = (clip.maxX - clip.minX + 1) * (clip.maxY - clip.minY + 1);
  assert.ok(inView <= 49, `${inView} pages in view`); assert.ok(direct.calls <= inView * 60, `${direct.calls} calls`);
  // main.ts keeps the image across draws (rebuilt only through pageOverviewImage's key) and never draws the overview each frame.
  assert.match(lift(MAIN, 'drawAtlasOverview'), /atlasOverviewCache=pageOverviewImage\(atlasOverviewCache,m,ov\.cell,d,atlasCanvasOf/);
  assert.match(lift(MAIN, 'atlasPages'), /if\(atlasPageCache\.key!==key\)atlasPageCache=\{key,model:atlasPageModel\(save,/);
});

test('nothing about the pages is saved', () => {
  const s = bigSave(800), before = JSON.stringify(s);
  const m = atlasPageModel(s, { home: '0,0', quests: [{ rx: 3, ry: 3 }] }); wayglassFinder(s, { rx: 0, ry: 0 }, 'glass');
  renderPageOverview(recorder(), m, { cell: 30, ox: 0, oy: 0 }); pageOverviewImage(null, m, 14, 2, () => ({ getContext: () => recorder() }));
  assert.equal(JSON.stringify(s), before);
  // The main.ts pages code writes no save field and never persists; the view lives on mapView (runtime only).
  const block = MAIN.slice(MAIN.indexOf('// ---------------------------------------------------------------- Atlas pages'), MAIN.indexOf('function drawDungeonDeathMarker(){'));
  assert.ok(block.length > 2000);
  assert.doesNotMatch(block, /save(\.\w+)+\s*=[^=]|persist\(/);
  assert.ok([...block.matchAll(/localStorage\.\w+\((\w+)/g)].every((m) => m[1] === 'ATLAS_MARKS_KEY'), 'the one UI pref here (Labels), per device (the tattoo style is an Options setting)');
  assert.doesNotMatch(MAIN, /#mapInk|ATLAS_INK_KEY/, 'no Ink button');
  assert.doesNotMatch(lift(MAIN, 'openAtlasPage') + lift(MAIN, 'enterAtlasPages'), /persist/);
});

test('the page grid and breadcrumb are drawn in both page views, under the pins', () => {
  assert.match(lift(MAIN, 'drawMap'), /drawAtlasPageGrid\(w,h,cell\);[^\n]*\n[\s\S]*drawAtlasPins\(w,h,cell\);/);
  assert.match(lift(MAIN, 'drawAtlasWorld'), /drawAtlasPageGrid\(w,h,cell\); \/\/ Atlas pages\n  drawAtlasPins\(w,h,cell\);/);
  const grid = lift(MAIN, 'drawAtlasPageGrid');
  assert.match(grid, /if\(S\*cell>=G\.minPx\)/, 'edges only once a page is wide enough to read');
  assert.match(grid, /line1=`\$\{pageLabel\(here\.px,here\.py\)\} · \$\{pageName\(here\.px,here\.py\)\}`/, 'the compass label leads');
  assert.equal(exploredSections(bigSave(100)).length, 100);
});

test('a waypoint lights its page however far out, and a tap there opens the page on its exact section', () => {
  const s = bigSave(600), far = { rx: 12 * 51 + 3, ry: -12 * 51 - 4 }; // twelve pages out, nowhere near explored ground
  const quests = [{ ...far, kind: 'compassTarget', label: 'The Thornglass Caldera', color: '#ffd34d' }, { rx: 1, ry: 2, kind: 'waypoint', label: 'Waypoint' }, { rx: far.rx + 1, ry: far.ry, kind: 'mark', label: 'Rose mark' }];
  const m = atlasPageModel(s, { quests });
  assert.equal(m.targets.length, 2, 'two pages hold waypoints');
  const lit = modelPage(m, 12, -12)!; assert.equal(lit.far, true); assert.equal(lit.n, 0); assert.equal(lit.targets!.length, 2); assert.equal(lit.quests, 2);
  assert.ok(!m.pages.has('12,-12') && !m.fringeMap.has('12,-12'), 'not explored, not part of the mosaic');
  assert.deepEqual(pageOpenAt(lit), { x: far.rx, y: far.ry, target: lit.targets![0], landmark: null, wayglass: null }, 'opens on the first waypoint');
  assert.deepEqual(pageOpenAt(modelPage(m, 3, 3), 3, 3), { x: 153, y: 153, target: null, landmark: null, wayglass: null }, 'a page with none opens at its centre');
  assert.equal(modelPage(m, 0, 0)!.targets![0].kind, 'waypoint');
  // Shown and tappable at any overview zoom: even at a few px a page, a tap near the lit page is that page.
  for (const cell of [4, 8, 40]) { const ov: any = { x: 0, y: 0, cell }, [x, y] = overviewScreen(ov, 2000, 2000, 12, -12); assert.equal(overviewPageAt(m, ov, 2000, 2000, x + 3, y + 3), lit); }
  // Drawn lit in view, or as an edge arrow with its distance in pages when off it.
  const inView = recorder(); assert.equal(drawOverviewTargets(inView, m, { x: 12, y: -12, cell: 30 } as any, 400, 400, 0, 0, { px: 0, py: 0 }), 2);
  const off = recorder(); drawOverviewTargets(off, m, { x: 0, y: 0, cell: 30 } as any, 400, 400, 0, 0, { px: 0, py: 0 }); assert.ok(off.byName.fillText >= 1, 'the distance in pages');
  // main.ts: the sources are the Atlas's own pins; the lit pages are drawn every overview draw; a tap opens on the waypoint.
  const pts = lift(MAIN, 'atlasQuestPoints');
  for (const k of ['compassTarget', 'waypoint', 'mark', 'seedHunt', 'hatchling']) assert.match(pts, new RegExp(`"${k}"`));
  assert.match(lift(MAIN, 'drawAtlasOverview'), /drawOverviewTargets\(mctx,m,ov,w,h,mapView\.panX,mapView\.panY,yp,!marks\)/);
  assert.match(lift(MAIN, 'openAtlasPage'), /if\(\(at\.target\|\|at\.landmark\)&&save\.explored\[`\$\{at\.x\},\$\{at\.y\}`\]\)\{mapView\.chosen=true;showMapDetail\(at\.x,at\.y,!at\.wayglass\);/);
});

test('a lone landing far from the rest (a canopy sling) is its own page; the pages between stay unexplored', () => {
  const s = bigSave(300); s.explored['-2040,1530'] = true; s.atlas['-2040,1530'] = { terrain: 'ash', color: '#315b62', sites: [] };
  const m = atlasPageModel(s), lone = modelPage(m, -40, 30)!;
  assert.equal(lone.n, 1); assert.equal(lone.fringe, false);
  for (let i = 1; i < 30; i++) { const p = modelPage(m, Math.round(-40 * i / 30), Math.round(30 * i / 30)); assert.ok(!p || p.n === 0, 'nothing in between is explored'); }
  assert.equal([...m.fringeMap.values()].filter((p) => Math.abs(p.px + 40) <= 1 && Math.abs(p.py - 30) <= 1).length, 8, 'its own faint ring');
  const ov: any = overviewOpen(m, 427, 400); for (let i = 0; i < 30; i++) overviewZoom(ov, 1 / 1.35);
  const [x, y] = overviewScreen(ov, 427, 400, -40, 30); assert.ok(x >= 0 && x <= 427 && y >= 0 && y <= 400, 'the whole journey view shows it');
  assert.equal(overviewPageAt(m, ov, 427, 400, x, y), lone);
  const img = pageOverviewImage(null, m, ov.cell, 2, (w: number, h: number) => ({ width: w, height: h, getContext: () => recorder() }));
  assert.ok(img && img.canvas.width <= ATLAS_PAGES.cache.side, 'the cached image stays bounded across the gap');
});

test('the mural draws the folios (static layer cached, motion layer still), the Atlas only its marks over them; plain octagons without it', () => {
  const m = atlasPageModel(bigSave(300)); let got: any = null;
  // the adapter: page (px, py) centred at (ox + px·cell, oy + py·cell) in a w × h rect becomes the page at the rect's centre
  assert.deepEqual(muralOpts(20, 5, 6, 300, 200, { layer: 'static', seed: 'x' }), { cell: 20, cx: (150 - 5) / 20, cy: (100 - 6) / 20, layer: 'static', tattoo: false, ink: false, quality: 'balanced', still: true, here: null, seed: 'x', background: true });
  const ctx = recorder(); assert.equal(renderPageOverview(ctx, m, { cell: 20, ox: 5, oy: 6, width: 300, height: 200, seed: 'x', mural: (...args: any[]) => { got = args; } }), true);
  assert.equal(got[0], ctx); assert.deepEqual(got.slice(1, 5), [0, 0, 300, 200]); assert.equal(got[5].length, m.list.length + m.fringe.length); assert.equal(got[6].layer, 'static'); assert.equal(got[6].cx, (150 - 5) / 20);
  // with the real mural: it draws the cells; the Atlas adds only its overlays (no octagon fills of its own); the tattoo is the mural alone
  const real = recorder(), plain = recorder(); renderPageOverview(real, m, { cell: 40, ox: 200, oy: 200, width: 400, height: 400, mural: drawAtlasMural }); renderPageOverview(plain, m, { cell: 40, ox: 200, oy: 200, width: 400, height: 400 });
  assert.ok(real.calls > 0 && plain.calls > 0);
  const ink = recorder(); let inkOpts: any = null; renderPageOverview(ink, m, { cell: 40, ox: 200, oy: 200, width: 400, height: 400, tattoo: true, mural: (_c: any, _x: any, _y: any, _w: any, _h: any, _cells: any, o: any) => { inkOpts = o; } });
  assert.equal(inkOpts.tattoo, true); assert.equal(ink.calls - (ink.byName.save || 0) - (ink.byName.restore || 0), 0, 'the tattoo: nothing over the mural');
  const motion = recorder(); assert.doesNotThrow(() => drawAtlasMural(motion, 0, 0, 400, 400, pageCells(m), muralOpts(40, 200, 200, 400, 400, { layer: 'motion', here: { px: 0, py: 0 }, background: false })));
  assert.ok(motion.calls < 80, `the motion layer is a handful of calls (${motion.calls})`);
  // a failing mural leaves the plain octagons
  const bad = recorder(); assert.equal(renderPageOverview(bad, m, { cell: 20, ox: 0, oy: 0, mural: () => { throw new Error('mural'); } }), false); assert.ok(bad.calls > m.list.length);
  assert.match(MAIN, /import\("\.\/atlas-mural\.ts"\)\.then\(\(m\)=>\{if\(typeof m\?\.drawAtlasMural!=="function"\)return;atlasMural=m\.drawAtlasMural;/);
  assert.match(lift(MAIN, 'drawAtlasOverview'), /atlasMural\(mctx,0,0,w,h,cells,muralOpts\(ov\.cell,ox,oy,w,h,\{layer:"motion",tattoo,quality,here:yp/);
  assert.match(lift(MAIN, 'drawAtlasOverview'), /pageOverviewImage\(atlasOverviewCache,m,ov\.cell,d,atlasCanvasOf,\{mural:atlasMural,seed:save\.seed,cells,tattoo,quality,marks,organic,organicStyle,sliced:organic\}\)/);
  // the build ships it and both workers precache it
  const build = readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), pg = readFileSync(new URL('../proving-ground/sw.js', import.meta.url), 'utf8');
  assert.match(build, /'movement-mastery','atlas-mural',/); assert.match(sw, /"\.\/src\/atlas-mural\.js\?v=\d+"/); assert.match(pg, /"\.\.\/src\/atlas-mural\.js\?v=\d+"/);
  // no Ink button on the Atlas's toolbar (2027-01-01): the tattoo style is Options → Accessibility → Atlas tattoo style
  assert.doesNotMatch(HTML, /id="mapInk"/); assert.doesNotMatch(lift(MAIN, 'updatePageBar'), /mapInk/);
});


test('pages are labelled by compass, small and only where there is room; the folio stays in the summary and the finder', () => {
  assert.equal(pageLabel(-35, -36), 'N36 W35'); assert.equal(pageLabel(0, 0), 'Home'); assert.equal(pageLabel(-87, -120), 'N120W87', 'long labels close up'); assert.equal(pageLabel(2, 0), 'E2');
  const m = atlasPageModel(bigSave(300)), p = m.list.find((q) => q.px || q.py)!;
  const texts = (cell: number, mural: boolean) => { const got: string[] = []; const ctx = recorder(); ctx.fillText = (t: string) => { got.push(t); }; ctx.strokeText = (t: string) => { got.push(t); }; drawPageCell(ctx, p, 100, 100, cell, mural); return got; };
  assert.ok(!texts(40, true).includes(pageLabel(p.px, p.py)) && texts(80, true).includes(pageLabel(p.px, p.py)), 'over the mural: from PAGE_MARKS.label px');
  assert.ok(texts(80, false).includes(pageLabel(p.px, p.py)), 'the plain octagons too');
  for (const cell of [40, 80, 112]) for (const mural of [true, false]) assert.ok(!texts(cell, mural).includes(String(p.folio)), 'no folio number on the cell');
  assert.match(pageSummaryText(p), new RegExp(`^Folio ${p.folio} · `)); assert.ok(wayglassFinder(bigSave(300), { rx: 0, ry: 0 })[0].title.startsWith('Folio '));
  // small: 8 to 10 px, below the emblem's ring
  let font = '', y = 0; const ctx = recorder(); ctx.fillText = (_t: string, _x: number, yy: number) => { font = ctx.font; y = yy; }; drawPageLabel(ctx, 3, 4, 100, 100, 112, 56);
  assert.match(font, /^(8|9|10)px /); const px = Number(font.slice(0, 2)) || 8; assert.ok(y - px / 2 - 100 >= 112 * (.5 - MURAL.gap) * MURAL.ring - 1, `under the emblem's ring (${y})`);
  assert.match(lift(MAIN, 'drawAtlasOverview'), /if\(marks&&ov\.cell>=PAGE_MARKS\.chosen&&ov\.cell<PAGE_MARKS\.label\)drawPageLabel\(mctx,yp\.px,yp\.py/, 'your own page labelled where the rest are not');
});

test('Labels off (the default) leaves the mural alone, with your page and the lit waypoints quiet; the overview hides the tools that do nothing there', () => {
  const m = atlasPageModel(bigSave(300), { quests: [{ rx: 400, ry: 0, kind: 'waypoint' }] });
  let calls = 0; const mural = () => { calls++; };
  const off = recorder(); renderPageOverview(off, m, { cell: 80, ox: 200, oy: 200, width: 400, height: 400, mural, marks: false });
  assert.equal(off.calls - (off.byName.save || 0) - (off.byName.restore || 0), 0, 'nothing over the mural'); assert.equal(calls, 1);
  const on = recorder(); renderPageOverview(on, m, { cell: 80, ox: 200, oy: 200, width: 400, height: 400, mural, marks: true }); assert.ok(on.byName.fillText > 0, 'Labels on: the compass labels');
  const plain = recorder(); renderPageOverview(plain, m, { cell: 80, ox: 200, oy: 200, width: 400, height: 400, marks: false }); assert.ok(!plain.byName.fillText && plain.calls > 0, 'plain octagons, no text');
  const make = (w: number, h: number) => ({ width: w, height: h, getContext: () => recorder() }), a = pageOverviewImage(null, m, 20, 2, make, { marks: false }), b = pageOverviewImage(a, m, 20, 2, make, { marks: true });
  assert.notEqual(a, b, 'the toggle rebuilds the cached image');
  const quiet = recorder(); drawOverviewTargets(quiet, m, { x: 0, y: 0, cell: 30 } as any, 400, 400, 0, 0, { px: 0, py: 0 }, true); assert.ok(!quiet.byName.fillText, 'quiet waypoints: no distance text');
  assert.match(MAIN, /const ATLAS_MARKS_KEY="corridor-atlas-labels";let atlasMarks=\(\(\)=>\{try\{return localStorage\.getItem\(ATLAS_MARKS_KEY\)==="1"\}catch\{return false\}\}\)\(\);/, 'off unless turned on, per device');
  const bar = lift(MAIN, 'updatePageBar');
  assert.match(bar, /l\.hidden=!ov/); assert.match(bar, /arrows\.hidden=ov/); assert.match(bar, /for\(const sel of\["#mapLayers","#mapRelays","#mapPanToggle","#mapPlaces"\]\)\{const e=\$\(sel\);if\(e\)e\.hidden=ov\}/);
  assert.match(HTML, /<span class="map-page-arrows" role="group" aria-label="Step a page">/, 'the four page steps, one cluster');
});

test("the Crown Sling's nearest crown is a pin and lights its page; with no log, or a malformed one, nothing", async () => {
  const { crownSlingCrown, ATLAS_PIN_COLORS, MAP_KEY } = await import('../src/atlas-view.ts');
  const s: any = bigSave(100);
  assert.equal(crownSlingCrown(s), null, 'before the Crown Sling release: no crownSling at all');
  for (const bad of [null, 5, {}, { log: null }, { log: [] }, { log: [{}] }, { log: [{ crown: 'x' }] }, { log: [{ crown: [1] }] }, { log: [{ crown: [1.5, 2] }] }, { log: [{ crown: ['3', 4] }] }]) { s.crownSling = bad; assert.equal(crownSlingCrown(s), null, JSON.stringify(bad)); }
  s.crownSling = { log: [{ crown: [10, 10] }, { crown: [212, -40], at: 99 }] };
  assert.deepEqual(crownSlingCrown(s), { rx: 212, ry: -40 }, 'the last landing');
  const m = atlasPageModel(s, { quests: [{ ...crownSlingCrown(s)!, kind: 'crown', label: 'Nearest crown', color: ATLAS_PIN_COLORS.crown }] });
  assert.equal(modelPage(m, pageCoord(212), pageCoord(-40))!.targets![0].label, 'Nearest crown');
  assert.match(lift(MAIN, 'drawAtlasPins'), /const c=crownSlingCrown\(save\);if\(c\)pins\.push\(\{kind:"crown",rx:c\.rx,ry:c\.ry,color:ATLAS_PIN_COLORS\.crown,label:"Nearest crown"\}\)/);
  assert.match(lift(MAIN, 'atlasQuestPoints'), /const c=crownSlingCrown\(save\);if\(c\)add\(c\.rx,c\.ry,"crown","Nearest crown",ATLAS_PIN_COLORS\.crown\)/);
  assert.ok(MAP_KEY.some((e) => e.id === 'crown' && e.label === 'Nearest crown'));
});

test("important places always show, and only those: no Wayglass, town, crossing, arena or Watcher's tomb is marked", () => {
  // (Tim, 2027-01-01: "most of it will be sparse, and just have the lines through the octagons")
  const s: any = bigSave(400);
  const put = (x: number, y: number, sites: any[] = []) => { s.explored[`${x},${y}`] = true; s.atlas[`${x},${y}`] = { terrain: 'ash', sites }; };
  put(103, 0); s.checkpoints['103,1'] = { rx: 103, ry: 1, name: 'Glass' }; put(103, 1);   // your home, a Wayglass beside it
  s.watcher = { sites: { eye: { rx: 2, ry: 103 } } }; put(2, 103, [{ kind: 'dungeon', name: 'A crossing' }]);   // the Watcher's own place
  s.relayNetwork = { coordinate: { rx: 306, ry: 2 } }; put(300, 0);   // the Listener's Mouth (its page explored)
  put(612, 0, [{ kind: 'arenaEntrance', name: 'The Ring' }, { kind: 'watcherTomb', name: "Watcher's Tomb" }, { kind: 'checkpoint', name: 'Glass' }]); s.checkpoints['612,0'] = { rx: 612, ry: 0, name: 'Glass' };
  put(-306, 306, [{ kind: 'dungeon', name: 'A crossing' }, { kind: 'architecturalDistrict', name: 'A district' }]);
  s.hometowns = { towns: [{ name: 'Wren Hollow', rx: 918, ry: 0 }] }; put(918, 0);   // a Listener town: ordinary
  s.worldBeasts = { tremorWorm: { slain: 1 } };
  const regionOf = (rx: number) => (rx < -20 ? 'desert' : 'heartland'), queenAt = { rx: 1224, ry: 5 }; put(1230, 0);
  const build = (save: any) => atlasPageModel(save, { home: '103,0', landmarks: pageLandmarks(save, { home: '103,0', queenAt }), regionOf, beastHomes: knownBeastHomes(save) });
  const before = JSON.stringify(s), cells = pageCells(build(s)), at = (px: number, py: number) => cells.find((c) => c.px === px && c.py === py);
  assert.equal(at(0, 0)!.landmark, 'refuge'); assert.equal(at(2, 0)!.landmark, 'hometown'); assert.deepEqual(at(2, 0)!.landmarkSection, { rx: 103, ry: 0 });
  assert.equal(at(0, 2)!.landmark, 'watcher', "the Watcher's own place");
  assert.equal(at(6, 0)!.landmark, 'mouth', "the Listener's Mouth, on its explored page"); assert.deepEqual(at(6, 0)!.landmarkSection, { rx: 306, ry: 2 });
  assert.equal(at(24, 0)!.landmark, 'queen', "the Machine Queen's homeworld");
  assert.equal(cells.filter((c) => c.landmark === 'beast:dunes').length, 1, "the met beast's home ground: one page");
  for (const [px, py] of [[12, 0], [-6, 6], [18, 0]]) { const l = at(px, py)!.landmark; assert.ok(l === undefined || PAGE_LANDMARKS.hunts.kinds.includes(l), `page ${px},${py}: an arena, a tomb, a Wayglass, a crossing, a district or a town is not marked (${l})`); }   // (a hunt may stand there)
  assert.ok(!cells.some((c) => ['wayglass', 'arena', 'crossing', 'district', 'listener', 'shrine'].includes(c.landmark!)), 'none of the ordinary kinds');
  assert.ok(!('wayglass' in MURAL.landmarkMotifs), 'no Wayglass emblem at all');
  for (const k of [...PAGE_LANDMARKS.important.filter((k) => k !== 'beast'), ...PAGE_LANDMARKS.hunts.kinds, ...Object.keys(PAGE_LANDMARKS.beastRegions).map((h) => `beast:${h}`)]) assert.ok(k in MURAL.landmarkMotifs, `${k} has a mural emblem`);
  assert.equal(JSON.stringify(s), before, 'nothing written');
  const sig = (cs: any[]) => cs.map((c) => `${c.px},${c.py}:${c.landmark}:${c.landmarkSection?.rx},${c.landmarkSection?.ry}`).sort();
  const shuffled: any = { ...s, explored: Object.fromEntries(Object.entries(s.explored).reverse()), atlas: Object.fromEntries(Object.entries(s.atlas).reverse()) };
  assert.deepEqual(sig(pageCells(build(shuffled))), sig(cells), 'whatever order the save lists them in');
});

test('hunts: a few pages show a feature that is really there (a Pentagon, a Sky Stair, a great tree), sparse and spaced apart', () => {
  const f: any = freshSave(); f.seed = 'field'; f.explored = {}; f.atlas = {}; f.checkpoints = {};
  for (let py = -12; py <= 12; py++) for (let px = -12; px <= 12; px++) { if ((px * 7 + py * 3) % 5 === 0 && (px || py)) continue; const x = px * 51, y = py * 51;
    for (let d = 0; d < 3; d++) { const k = `${x + d * 9},${y}`; f.explored[k] = true; f.atlas[k] = { terrain: 'ash', sites: [{ kind: 'dungeon', name: 'x' }] }; }
    f.checkpoints[`${x + 4},${y + 2}`] = { rx: x + 4, ry: y + 2, name: `Glass ${px},${py}` }; }
  const trees = new Set<string>(), probe = { pentagon: (cx: number, cy: number) => (cx * 31 + cy * 17) % 7 === 0, tree: (x: number, y: number) => trees.has(`${x},${y}`) };
  for (let i = 0; i < 400; i++) trees.add(`${(i * 97) % 1200 - 600},${(i * 61) % 1200 - 600}`);
  const m = atlasPageModel(f, { landmarks: pageLandmarks(f), probe }), hunts = m.list.filter((p) => p.hunt), H = PAGE_LANDMARKS.hunts;
  const share = hunts.length / m.list.length; assert.ok(share > 0 && share <= 1 / H.every + .01, `${hunts.length} of ${m.list.length} pages (${(share * 100).toFixed(1)}%)`);
  assert.ok(hunts.length >= 3, 'a handful');
  for (const a of hunts) for (const b of m.list) if (a !== b && b.landmark) assert.ok(Math.max(Math.abs(a.px - b.px), Math.abs(a.py - b.py)) > H.spacing, `${a.key} and ${b.key} too close`);
  for (const p of hunts) {
    assert.ok(H.kinds.includes(p.landmark!), p.landmark!);
    const { rx, ry } = p.landmarkSection!; assert.ok(p.landmarkWayglass && f.checkpoints[p.landmarkWayglass.key], 'with a lit Wayglass'); assert.ok(p.landmarkWayglass!.far <= PAGE_LANDMARKS.wayglassReach, 'within 8 sections of the feature');
    if (p.landmark === 'pentagon') assert.ok(probe.pentagon(rx, ry)); else if (p.landmark === 'tree') assert.ok(trees.has(`${rx},${ry}`));
  }
  const again = atlasPageModel(f, { landmarks: pageLandmarks(f), probe }); assert.deepEqual(again.list.map((p) => [p.landmark, p.landmarkSection]), m.list.map((p) => [p.landmark, p.landmarkSection]), 'deterministic');
  // no probe (no game): only the Sky Stairs, which the world's own rule places
  const bare = atlasPageModel(f, { landmarks: pageLandmarks(f) }); assert.ok(bare.list.filter((p) => p.hunt).every((p) => p.landmark === 'skyStair'));
  assert.deepEqual([H.every, H.spacing, PAGE_LANDMARKS.wayglassReach], [10, 2, 8]);
});

test("a tapped hunt opens on its feature and picks a lit Wayglass within 8 sections of it for Travel, never travelling by itself", () => {
  const s: any = bigSave(200);
  const put = (x: number, y: number) => { s.explored[`${x},${y}`] = true; s.atlas[`${x},${y}`] = { terrain: 'ash', sites: [] }; };
  put(1045, 0); put(1050, -5); s.checkpoints['1050,-5'] = { rx: 1050, ry: -5, name: 'Nearer Glass' };
  const probe = { pentagon: (cx: number, cy: number) => Math.abs(cx - 1050) <= 8 && Math.abs(cy + 5) <= 8 };
  const m = atlasPageModel(s, { landmarks: pageLandmarks(s), probe }), hunts = m.list.filter((p) => p.hunt);
  const a = hunts.find((p) => p.landmark === 'pentagon');
  if (a) { const at = pageOpenAt(a)!; assert.deepEqual([at.x, at.y], [a.landmarkSection!.rx, a.landmarkSection!.ry], 'on the feature, not the page centre'); assert.ok(at.wayglass && at.wayglass.far <= 8 && s.checkpoints[at.wayglass.key]); }
  for (const p of hunts) { const at = pageOpenAt(p)!; assert.ok(at.wayglass && Math.max(Math.abs(at.wayglass.rx - at.x), Math.abs(at.wayglass.ry - at.y)) <= 8); }
  const plain = m.list.find((p) => !p.landmark && !p.targets)!; assert.deepEqual(pageOpenAt(plain), { ...pageCentre(plain.px, plain.py), target: null, landmark: null, wayglass: null }, 'a page with no landmark opens at its centre');
  const w = atlasPageModel(s, { landmarks: pageLandmarks(s), probe, quests: [{ rx: 1044, ry: 1, kind: 'waypoint' }] }); assert.equal(pageOpenAt(modelPage(w, 20, 0))!.x, 1044, 'a waypoint still comes first');
  const open = lift(MAIN, 'openAtlasPage');
  assert.match(open, /if\(at\.wayglass&&save\.checkpoints\?\.\[at\.wayglass\.key\]\)\{const sel=\$\("#mapWayglassSelect"\);[^}]*sel\.value=at\.wayglass\.key\}/);
  assert.match(open, /updateMapTravelButton\(\);/); assert.doesNotMatch(open, /travelToCheckpoint|useCrossingSigil|persist\(/);
  assert.match(MAIN, /const atlasHuntProbe=\{pentagon:\(cx,cy\)=>pentagonSensed\(save,cx,cy\),tree:\(x,y\)=>greatTreeKnown\(save,x,y\)\};/);
});
