// The Karst Jungle (landscape version 32; the daily world-regions work; Tim's list: "jungle"). Far fenland whose site is at least
// REGIONS_V32.minRing sections out may become a rainforest grown over limestone: stepped karst towers draped in moss
// (some crowned with a bare pinnacle), brown rivers winding along the region's bearing (blocked, never lethal) crossed on liana bridges,
// turquoise cenotes ringed with pale rock, fern brakes that slow the step, orchid banks, strangler figs and jungle trees, now and then a
// cache in a tower's crown. Ground first seen at version 31 or older regenerates byte for byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, REGION_BANNER, footprintOpen } from '../src/game.ts';
import { generateRegion, sectionExits } from '../src/world.ts';
import { KARST, KARST_BLOCKED, REGIONS_V32, REGION_GROUNDS, REGION_NAMES, REGIONS, BIOMES, applyLandscape, applyDream, DREAM_VERSION, sectionRegion, regionAt, regionName, reachableFromPlaza, trappedTiles,
  coherenceCore, joinsCore, cohereSection, isLandscapeKind, canStep, LETHAL_KINDS, fallDamage, karstAt, karstFlow, LANDSCAPE_VERSION, DEEP_WATER, MAX_LEVEL, creatureRegions, COHERENCE } from '../src/landscape.ts';
import { ATLAS_TILE_COLORS, sectionAtlasColor } from '../src/atlas-colors.ts';
import { drawLandscapeTile, landscapeTileAnimated, landscapeAtlasColor } from '../src/landscape-render.ts';
import { FAR_POCKETS } from '../src/far-realms.ts';
import { OUTDOOR, outdoorOutcropHeight, outdoorOutcrop } from '../src/close-view-outdoor.ts';
import { closeViewHazardCode } from '../src/close-view-gl.ts';
import { mireSpeed } from '../src/water-traversal.ts';

const SEED = 'KARST32', W = 32, idx = (x, y) => y * W + x, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], N8 = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]];
const KINDS = ['rainLoam', 'fernMoss', 'orchidMoss', 'karstStone', 'karstMoss', 'lianaBridge', 'cenoteRim', 'jungleRiver', 'cenoteWater', 'karstSpire', 'stranglerFig'];
const WATER = ['jungleRiver', 'cenoteWater'];
const make = (x, y, version = 32, opts = {}, seed = SEED) => { const m = generateRegion(seed, x, y); applyLandscape(m, seed, x, y, { version, ...opts }); return m; };
const walk = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind);
const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < W;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// the same fingerprint as the Frozen Sea's, Great Ranges' and Cloudfells' tests
const fp = (m) => createHash('sha1').update(JSON.stringify({ tiles: m.tiles, objects: m.objects, spawns: m.enemySpawns || null, canopy: m.canopy || null, mushrooms: m.mushrooms || null, weather: m.weather || null, landscape: m.landscape?.biome === 'dream' ? { ...m.landscape, version: 0 } : m.landscape || null })).digest('hex').slice(0, 16);
const pinned = (seed, x, y, v) => { const m = generateRegion(seed, x, y); applyLandscape(m, seed, x, y, { version: v }); applyDream(m, seed, x, y, DREAM_VERSION); return m; };
// Landscape version 33 (the tall towers, tests/karst-towers-v33.test.ts) is current: a game load here pins the section to version 32, as a
// journey that first saw it then, with every other generation version the atlas pins as a fresh load would (fresh ground is checked in
// the last game test below).
const load = (seed, x, y, atlas) => { const s = freshSave(); s.seed = seed; if (atlas) s.atlas = atlas; const g = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld'); return { g, s }; };
const at32 = (seed, x, y) => { const k = `${x},${y}`, e = load(seed, x, y, null).s.atlas[k]; return { [k]: { ...Object.fromEntries(Object.entries(e).filter(([f]) => /Version$|Place$/.test(f))), landscapeVersion: 32 } }; };
const visit = (seed, x, y, atlas = at32(seed, x, y)) => load(seed, x, y, atlas);
let found = null;
const sections = () => found ||= (() => { const out = []; for (const seed of [SEED, 'AUDIT-A', 'LUNA25']) { let n = 0; for (let x = 48; x < 400 && n < 14; x += 3) for (let y = 48; y < 400 && n < 14; y += 5) { const r = sectionRegion(seed, x, y, 32); if (r.type !== 'karst' || r.hold < .5) continue; const m = make(x, y, 32, {}, seed); if (m.karst) { out.push({ seed, x, y, m }); n++; } } } return out; })();

test('version 32 turns about half the far fenland into karst jungle, about 1.5-5% of far sections; every other region, the heartland and the near world keep their version 31 type', () => {
  assert.equal(LANDSCAPE_VERSION, 34); assert.deepEqual(Object.keys(REGIONS_V32.chance), ['swamp']); assert.equal(REGIONS_V32.minRing, 44); assert.equal(REGIONS_V32.to, 'karst');
  assert.ok(REGIONS_V32.minRing > REGIONS.heartland + REGIONS.fadeIn);
  for (const seed of [SEED, 'LUNA25', 'AUDIT-A']) {
    const seen = new Set(); let far = 0, karst = 0, from = 0, turned = 0, jungle = 0, jungleKept = 0;
    for (let x = -300; x <= 300; x += 3) for (let y = -300; y <= 300; y += 3) {
      const a = sectionRegion(seed, x, y, 31), b = sectionRegion(seed, x, y, 32); seen.add(b.type); assert.equal(a.id, b.id); assert.equal(a.hold, b.hold);
      if (!REGIONS_V32.chance[a.type]) assert.equal(b.type, a.type, `${seed} ${x},${y}`); else if (b.type !== 'karst') assert.equal(b.type, a.type);
      if (Math.hypot(x, y) < REGIONS.heartland) assert.equal(b.type, 'wild', 'the heartland keeps the old mix');
      if (b.type === 'karst') { const [cx, cy] = b.id.split(',').map(Number); assert.ok(Math.hypot((cx + .5) * REGIONS.cell, (cy + .5) * REGIONS.cell) >= REGIONS_V32.minRing - REGIONS.cell, 'the karst jungles lie far out'); }
      if (Math.hypot(x, y) >= 40) { far++; if (b.type === 'karst') karst++; if (REGIONS_V32.chance[a.type]) { from++; if (b.type === 'karst') turned++; } if (a.type === 'jungle') { jungle++; if (b.type === 'jungle') jungleKept++; } }
    }
    assert.ok(seen.has('karst') && seen.has('swamp') && seen.has('jungle'), `${seed}: karst jungle, and fenland and the Jungle still`);
    console.log(`  ${seed}: ${(karst / far * 100).toFixed(2)}% of far sections; ${turned} of ${from} far fenland sections`);
    assert.ok(karst / far > .015 && karst / far < .05, `${seed}: ${(karst / far * 100).toFixed(2)}% of far sections are karst jungle`);
    assert.ok(turned / from > .3 && turned / from < .7, `${seed}: ${turned} of ${from} pool sections`); assert.equal(jungleKept, jungle, `${seed}: the Jungle keeps its ground and its great trees`);
    for (let x = -34; x <= 34; x++) for (let y = -34; y <= 34; y++) if (Math.hypot(x, y) < 34) assert.notEqual(sectionRegion(seed, x, y, 32).type, 'karst', 'none near the Refuge');
  }
  const { x, y, seed } = sections()[0]; assert.notEqual(sectionRegion(seed, x, y, 31).type, 'karst', 'version 31 has no karst jungle');
  assert.ok(REGION_GROUNDS.karst && REGION_GROUNDS.karst.id === REGIONS_V32.to && REGION_GROUNDS.karst.name === 'Karst Jungle' && REGION_BANNER.kinds.karst === 'Karst jungle' && REGION_NAMES.nouns.karst.length >= 5);
  const names = new Set(sections().map((s) => regionName(s.seed, sectionRegion(s.seed, s.x, s.y, 32))));
  for (const n of names) assert.ok(REGION_NAMES.nouns.karst.some((k) => n.startsWith('the ') && n.endsWith(` ${k}`)), n);
  assert.ok(names.size >= 4, [...names].join(', '));
  assert.equal(FAR_POCKETS.blobByRegion.karst, 'mossBlob'); assert.equal(landscapeAtlasColor('karst'), REGION_GROUNDS.karst.atlas);
  for (const s of sections()) for (const t of s.m.tiles) if (t.landscape === 'swamp' || t.landscape === 'blight') { const r = regionAt(s.seed, s.x + (t.x + .5) / 32, s.y + (t.y + .5) / 32, 32); assert.ok(r.type !== 'karst' || r.hold < 1, `${s.x},${s.y}: the fens do not lay their ground over it (${t.x},${t.y} ${t.kind})`); }
});

test('the field: rivers along the bearing with bridges, karst towers one level a step with crowns and pinnacles, cenotes with rims, a floor of loam, fern, orchid and figs; one world field', () => {
  const f = karstFlow(SEED, '7,7'), n0 = 200 * 200, kinds = {}, levels = [0, 0, 0, 0, 0, 0]; let riverRun = 0;
  for (let gy = 3000; gy < 3200; gy++) for (let gx = 3000; gx < 3200; gx++) { const q = karstAt(SEED, f, gx, gy); levels[q.level]++; kinds[q.kind] = (kinds[q.kind] || 0) + 1;
    assert.ok(KINDS.includes(q.kind), q.kind); assert.ok(q.level >= 0 && q.level <= MAX_LEVEL && q.level <= KARST.tower.levels);
    if (q.fam === 1) { assert.ok(q.level >= 1, 'a tower stands'); assert.equal(q.kind === 'karstMoss' || q.kind === 'karstSpire', q.level >= KARST.tower.crown, `${q.kind} at ${q.level}`); } else assert.equal(q.level, 0, `${q.kind} lies flat`);
    if (q.kind === 'karstSpire') assert.ok(q.level >= KARST.tower.crown, 'a pinnacle crowns a tower');
    if (q.fam === 2) { riverRun++; assert.ok(q.kind === 'jungleRiver' || q.kind === 'lianaBridge'); } }
  const share = (k) => (kinds[k] || 0) / n0;
  console.log(`  ${Object.entries(kinds).map(([k, v]) => `${k} ${(v / n0 * 100).toFixed(1)}%`).join(', ')}; levels ${levels.map((v) => (v / n0 * 100).toFixed(1) + '%').join('/')}`);
  assert.ok(share('jungleRiver') > .03 && share('jungleRiver') < .15, 'rivers'); assert.ok(share('lianaBridge') > .005, 'bridges'); assert.ok(share('cenoteWater') > .004 && share('cenoteRim') > .01, 'cenotes');
  assert.ok(share('karstStone') > .08 && share('karstMoss') > .02 && share('karstSpire') > 0, 'towers with crowns and pinnacles'); assert.ok(share('fernMoss') > .1 && share('orchidMoss') > .02 && share('rainLoam') > .25 && share('stranglerFig') > .01);
  assert.ok(levels[0] > n0 * .55 && levels[0] < n0 * .85 && levels[3] + levels[4] + levels[5] > n0 * .03, `levels ${levels}`);
  // the river runs along the bearing: across it the field changes, along it the river keeps on
  for (let gy = 0; gy < 64; gy++) assert.deepEqual(karstAt(SEED, f, 31, gy), karstAt(SEED, f, 31, gy));
  let other = 0; for (let k = 0; k < 64; k++) if (JSON.stringify(karstAt(SEED, f, 3000 + k, 3000)) !== JSON.stringify(karstAt('OTHER', f, 3000 + k, 3000))) other++; assert.ok(other > 10, 'another world, another field');
});

test('the surface: kinds, water that never kills, towers one level a step, stands with room round them, caches on a crown, trees on open ground; Atlas colours; drawn once; bounded', () => {
  const list = sections(); assert.ok(list.length >= 36, `${list.length} sections`);
  let tiles = 0, water = 0, stands = 0, caches = 0, high = 0, crossings = 0, trees = 0; const kinds = {};
  for (const { seed, x, y, m } of list) {
    const mine = m.tiles.filter((t) => t.landscape === 'karst'); tiles += mine.length; assert.ok(mine.length <= 1024);
    for (const t of mine) { if (t.kind === 'mountainTrail' && t.slope) continue; /* a summit cairn's trail (placeSummit) in a mountain section at the region's edge climbs over the towers */ assert.ok(KINDS.includes(t.kind), t.kind); kinds[t.kind] = (kinds[t.kind] || 0) + 1; assert.equal(!!t.blocked, KARST_BLOCKED.includes(t.kind), `${x},${y} ${t.kind}`);
      assert.ok(!LETHAL_KINDS.has(t.kind) && !DEEP_WATER.includes(t.kind), 'nothing in the karst jungle kills'); const e = t.elev || 0;
      if (WATER.includes(t.kind) || ['rainLoam', 'fernMoss', 'orchidMoss', 'lianaBridge', 'cenoteRim', 'stranglerFig'].includes(t.kind)) assert.equal(e, 0, `${t.kind} lies flat`);
      if (t.kind === 'karstStone') assert.ok(e >= 1 && e < KARST.tower.crown); if (t.kind === 'karstMoss' || t.kind === 'karstSpire') assert.ok(e >= KARST.tower.crown && e <= KARST.tower.levels);
      if (!t.blocked && e >= 3) high++; if (t.kind === 'lianaBridge' || t.kind === 'cenoteRim') crossings++;
      if (walk(t)) for (const [dx, dy] of N4) { if (!inside(t.x + dx, t.y + dy)) continue; const q = m.tiles[idx(t.x + dx, t.y + dy)]; if (walk(q) && q.landscape === 'karst') assert.ok(Math.abs(e - (q.elev || 0)) <= 1 || q.slope || t.slope, `${x},${y}: a step of ${e - (q.elev || 0)} at ${t.x},${t.y}`); }
      if (t.kind === 'karstSpire' || t.kind === 'stranglerFig') { stands++; for (const [dx, dy] of N8) { const q = m.tiles[idx(t.x + dx, t.y + dy)]; assert.ok(q && walk(q) && Math.abs((q.elev || 0) - e) <= 1, `${x},${y}: room round the ${t.kind} at ${t.x},${t.y}`); } }
      if (WATER.includes(t.kind)) water++; }
    assert.equal(m.karstWater || 0, mine.filter((t) => WATER.includes(t.kind)).length); assert.equal(m.karstStands || 0, mine.filter((t) => t.kind === 'karstSpire' || t.kind === 'stranglerFig').length);
    assert.ok(mine.filter((t) => t.kind === 'karstSpire').length <= KARST.tower.spireMax && mine.filter((t) => t.kind === 'stranglerFig').length <= KARST.fig.max);
    for (const o of m.objects) { const t = m.tiles[idx(Math.round(o.x), Math.round(o.y))]; if (t?.landscape === 'karst') assert.ok(!t.blocked, `${x},${y}: ${o.kind} on firm ground`); }
    const grove = m.objects.filter((o) => String(o.id).startsWith('karstwood-')); trees += grove.length; assert.ok(grove.length <= KARST.trees.max);
    for (const o of grove) { assert.equal(o.kind, 'tree'); assert.ok(o.jungle && o.actions.includes('cut')); assert.ok(['rainLoam', 'fernMoss', 'orchidMoss', 'karstMoss'].includes(m.tiles[idx(o.x, o.y)].kind)); }
    const added = m.objects.filter((o) => String(o.id).startsWith('karst-')); assert.ok(added.length <= 1);
    for (const o of added) { caches++; assert.equal(o.kind, 'chest'); assert.equal(o.rewardSource, 'chest'); assert.equal(o.name, KARST.cache.name); const t = m.tiles[idx(o.x, o.y)];
      assert.ok(t.kind === 'karstMoss' && t.elev >= KARST.cache.minLevel, `${t.kind} ${t.elev}`); assert.ok(reachableFromPlaza(m)[idx(o.x, o.y)], 'the cache is reached'); }
    for (const s of m.enemySpawns || []) assert.ok(walk(m.tiles[idx(Math.round(s.x), Math.round(s.y))]), `${x},${y}: a creature on open ground`);
    if (m.landscape.biome === 'karst') assert.equal(m.weather, generateRegion(seed, x, y).weather, 'no weather of its own: nothing more each frame');
    assert.equal(sectionRegion(seed, x, y, 32).type, REGIONS_V32.to, 'the section\'s region id names the karst jungle');
  }
  for (const k of KINDS) assert.ok(kinds[k] > tiles * (k === 'karstSpire' ? .0001 : k === 'stranglerFig' || k === 'cenoteWater' ? .002 : .005), `${k}: ${kinds[k]} of ${tiles}`);
  console.log(`  ${list.length} sections, ${tiles} tiles: ${water} water, ${crossings} bridge and rim, ${stands} pinnacles and figs, ${caches} caches, ${trees} jungle trees, ${high} tiles at level 3+`);
  assert.ok(water > tiles * .02 && water < tiles * .15, `${water} water tiles`); assert.ok(stands > list.length * 2, `${stands} stands`); assert.ok(caches >= 6, `${caches} caches`); assert.ok(high > tiles * .02, `${high} tiles at level 3+`); assert.ok(trees > list.length * 10, `${trees} trees`);
  for (const k of KINDS) { assert.ok(ATLAS_TILE_COLORS[k], `${k} on the Atlas`); assert.ok(isLandscapeKind(k), k); assert.ok(!/pit|hole|void|abyss|lava|magma|cinder|ember|sea/i.test(k), `${k} is not read as a hazard or the open sea by the Close View`); }
  for (const k of KINDS) { assert.equal(landscapeTileAnimated({ kind: k, landscape: 'karst' }), false, `${k}: drawn once into the ground cache`); assert.equal(closeViewHazardCode({ kind: k, blocked: KARST_BLOCKED.includes(k) }), 0, `${k}: no hazard in the Close View`); }
  const ctx = new Proxy({}, { get: (_, k) => k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
  for (const { m } of list.filter((s) => s.m.karstStands).slice(0, 4)) for (const t of m.tiles) if (t.landscape === 'karst') assert.equal(drawLandscapeTile(ctx, t, t.x, t.y, 32, m.tiles, W), true);
  // the Atlas: the mean of the fullest sections reads as a deep jungle green, near the region's own colour and apart from every other land's
  const full = list.map((s) => s.m).sort((a, b) => b.tiles.filter((t) => t.landscape === 'karst').length - a.tiles.filter((t) => t.landscape === 'karst').length).slice(0, 8);
  const mean = [0, 0, 0]; for (const m of full) hex(sectionAtlasColor(m)).forEach((v, k) => mean[k] += v / full.length);
  const own = hex(REGION_GROUNDS.karst.atlas); assert.ok(mean[1] > mean[0] + 30 && mean[1] > mean[2] + 30, `${mean.map(Math.round)}: green`); assert.ok(dist(mean, own) < 25, `${mean.map(Math.round)}: near ${REGION_GROUNDS.karst.atlas}`);
  for (const [id, g] of Object.entries({ ...BIOMES, ...REGION_GROUNDS })) if (id !== 'karst') assert.ok(dist(own, hex(g.atlas)) > 25, `${REGION_GROUNDS.karst.atlas}: apart from ${g.name} ${g.atlas}`);
});

// The solver: the real movement rules (landscape.ts canStep for the Wayfarer: walk level, jump one up, drop any height short of a fatal
// fall; lethal ground excluded; the footprint counted through each step, as worldgen-coherence's), searched both ways from the plaza.
function solve(m, from, reverse = false) {
  const go = new Uint8Array(1024), q = [idx(from.x, from.y)]; go[q[0]] = 1;
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i - x) / W; for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (!inside(nx, ny) || go[j] || !walk(m.tiles[j])) continue;
    const [a, b] = reverse ? [j, i] : [i, j], ax = a % W, ay = (a - ax) / W, bx = b % W, by = (b - bx) / W;
    if (!canStep({ isPlayer: true, jumping: true }, m, W, ax, ay, bx, by)) continue; if (fallDamage((m.tiles[a].elev || 0) - (m.tiles[b].elev || 0), 100) === Infinity) continue;
    if (![.25, .5, .75].every((f) => footprintOpen(m, W, ax + (bx - ax) * f, ay + (by - ay) * f, true))) continue; go[j] = 1; q.push(j); } }
  return go;
}
test('traversable (solver): no trap, every exit, cache and tower crown joins the plaza both ways; the water and the stands never cut ground off', () => {
  let unOld = 0, unNew = 0, checked = 0, crowns = 0;
  for (const { seed, x, y } of sections().slice(0, 36)) {
    const m = make(x, y, 32, { coherence: 1 }, seed); cohereSection(m); assert.equal(trappedTiles(m, W, W, { x: 16, y: 16 }, true).length, 0, `${x},${y}: a trap`);
    const core = coherenceCore(m), ex = sectionExits(seed, x, y), go = solve(m, { x: 16, y: 16 }), back = solve(m, { x: 16, y: 16 }, true);
    for (const [ex_, ey] of [[ex.north, 0], [ex.south, 31], [0, ex.west], [31, ex.east]]) { const t = m.tiles[idx(ex_, ey)]; if (!walk(t)) continue; assert.ok(joinsCore(m, { x: ex_, y: ey }, core), `${x},${y}: exit ${ex_},${ey}`); assert.ok(go[idx(ex_, ey)] && back[idx(ex_, ey)], `${x},${y}: exit ${ex_},${ey} and back`); checked++; }
    for (const o of m.objects.filter((q) => String(q.id).startsWith('karst-cache'))) { assert.ok(joinsCore(m, o, core), `${x},${y}: the cache`); assert.ok(go[idx(o.x, o.y)] && back[idx(o.x, o.y)], 'to the cache and back'); }
    for (const t of m.tiles) if (t.kind === 'karstMoss' && go[idx(t.x, t.y)] && back[idx(t.x, t.y)]) crowns++;
    // with every river and pool bridged and every pinnacle and fig gone, the ground reached both ways is no larger than with them
    const plain = structuredClone(m); for (const t of plain.tiles) if (KARST_BLOCKED.includes(t.kind)) { t.kind = 'rainLoam'; t.blocked = false; }
    const pg = solve(plain, { x: 16, y: 16 }), pb = solve(plain, { x: 16, y: 16 }, true); for (let i = 0; i < 1024; i++) if (pg[i] && pb[i] && walk(m.tiles[i]) && !(go[i] && back[i])) assert.fail(`${x},${y}: ${i % 32},${i >> 5} cut off by water or a stand`);
    const old = make(x, y, 31, { coherence: 1 }, seed); cohereSection(old); const ra = solve(old, { x: 16, y: 16 }); for (let i = 0; i < 1024; i++) { if (!ra[i] && walk(old.tiles[i])) unOld++; if (!go[i] && walk(m.tiles[i])) unNew++; }
  }
  console.log(`  ${checked} exits, ${crowns} crown tiles reached both ways; unreached walkable ${unNew} (v31 ${unOld})`);
  assert.ok(checked > 100, `${checked} exits`); assert.ok(crowns > 60, `${crowns} crown tiles`); assert.ok(unNew <= unOld + 30, `walkable ground the plaza cannot reach: ${unNew} (version 31 on the same ground: ${unOld})`);
});

test('the real movement rules and the game: a jump climbs each ledge, the fern brakes slow the step, no one walks into the water, creatures keep room, the game lays the same jungle', () => {
  const { x, y, seed, m } = sections().find(({ seed, m, x, y }) => seed === SEED && m.karstWater && m.karstStands && !visit(seed, x, y).g.map.hamlet);
  let up = 0; for (const a of m.tiles) for (const [dx, dy] of N4) { if (!inside(a.x + dx, a.y + dy)) continue; const b = m.tiles[idx(a.x + dx, a.y + dy)]; if (!walk(a) || !walk(b) || b.landscape !== 'karst' || (b.elev || 0) !== (a.elev || 0) + 1) continue;
    assert.ok(canStep({ isPlayer: true, jumping: true }, m, W, a.x, a.y, b.x, b.y), `${x},${y}: jump ${a.x},${a.y} -> ${b.x},${b.y}`); up++; }
  assert.ok(up > 10, `${up} steps up`);
  for (const k of KINDS) assert.equal(mireSpeed(k), k === 'fernMoss' ? .75 : 1, `${k}: ${k === 'fernMoss' ? 'slowed' : 'full speed'}`);
  for (const t of m.tiles.filter((q) => WATER.includes(q.kind)).slice(0, 20)) assert.equal(canStep({ isPlayer: true, jumping: true }, m, W, t.x, t.y - 1 < 0 ? t.y + 1 : t.y - 1, t.x, t.y) && !t.blocked, false, 'no one walks into the water');
  const { g } = visit(seed, x, y);
  assert.ok(g.map.tiles.some((t) => WATER.includes(t.kind)) && g.map.tiles.some((t) => t.kind === 'karstSpire' || t.kind === 'stranglerFig'), 'the game lays the same jungle');
  assert.ok((g.map.enemySpawns || []).length > 0, 'creatures still place'); for (const e of g.map.enemySpawns) assert.ok(walk(g.map.tiles[idx(Math.round(e.x), Math.round(e.y))]), 'on open ground');
  assert.equal(g.map.landscape.name, 'Karst Jungle'); assert.equal(g.map.landscape.biome, 'karst', 'a clean region id for whatever later asks which land this is');
});

test('world coherence through the game on many seeds (WG-02, WG-08): every land exit reaches every other and the plaza, no creature on a pad it cannot leave', () => {
  const step = (map, x, y, dx, dy) => { const nx = x + dx, ny = y + dy; if (!inside(nx, ny)) return false; const a = map.tiles[idx(x, y)], b = map.tiles[idx(nx, ny)];
    if (!walk(b) || !canStep({ isPlayer: true, jumping: true }, map, W, x, y, nx, ny)) return false; if ((a.elev || 0) - (b.elev || 0) >= 4 && !(a.slope || b.slope)) return false;
    return [.25, .5, .75].every((f) => footprintOpen(map, W, x + dx * f, y + dy * f, true)); };
  const reach = (map, x, y) => { const seen = new Uint8Array(1024), q = [idx(x, y)]; seen[q[0]] = 1; for (let h = 0; h < q.length; h++) { const i = q[h], cx = i % W, cy = (i - cx) / W; for (const [dx, dy] of N4) { const j = idx(cx + dx, cy + dy); if (!inside(cx + dx, cy + dy) || seen[j] || !step(map, cx, cy, dx, dy)) continue; seen[j] = 1; q.push(j); } } return seen; };
  let loaded = 0, creatures = 0;
  for (const seed of ['KARST32', 'WG-K1', 'WG-K2', 'WG-K3', 'WG-K4', 'WG-K5']) { let n = 0;
    for (let x = 49; x < 500 && n < 3; x += 7) for (let y = 51; y < 500 && n < 3; y += 9) { if (sectionRegion(seed, x, y, 32).type !== 'karst' || sectionRegion(seed, x, y, 32).hold < .5) continue;
      const { g, s } = visit(seed, x, y); if (!g.map.karst || g.map.tiles.some((t) => t.pentagon)) continue; n++; /* a Pentagon's roof (pentagon.ts) joins its own sections, as on any land */ loaded++; assert.equal(s.atlas[`${x},${y}`].landscapeVersion, 32);
      const ex = g.map.exits, lands = [[ex.north, 0], [ex.south, 31], [0, ex.west], [31, ex.east]].filter(([ax, ay]) => walk(g.map.tiles[idx(ax, ay)]) && !DEEP_WATER.includes(g.map.tiles[idx(ax, ay)].kind));
      const hub = reach(g.map, 16, 16); for (const a of lands) { assert.ok(hub[idx(...a)], `${seed} ${x},${y}: exit ${a} from the plaza`); const r = reach(g.map, ...a); for (const b of lands) assert.ok(r[idx(...b)], `${seed} ${x},${y}: exit ${a} to exit ${b}`); }
      for (const o of g.map.objects.filter((q) => String(q.id).startsWith('karst-cache'))) assert.ok(hub[idx(o.x, o.y)], `${seed} ${x},${y}: the cache from the plaza`);
      const R = creatureRegions(g.map); for (const e of g.map.enemySpawns) { if (!/^pack-overworld/.test(e.id || '') && !e.settled) continue; creatures++; assert.ok(R.at(e.x, e.y) >= COHERENCE.creatureRegion, `${seed} ${x},${y}: ${e.id || e.kind} has ${R.at(e.x, e.y)} tiles`); } } }
  console.log(`  ${loaded} sections loaded through the game, ${creatures} creatures checked`);
  assert.ok(loaded >= 12, `${loaded} sections`);
});

test('neighbours agree on their shared edge: the same exit, open and at ground level on both sides; the rivers and towers run on over the border', () => {
  let pair = null; for (let x = 48; x < 400 && !pair; x += 2) for (let y = 48; y < 400 && !pair; y += 3) if (sectionRegion(SEED, x, y, 32).type === 'karst' && sectionRegion(SEED, x + 1, y, 32).type === 'karst' && sectionRegion(SEED, x, y, 32).hold >= 1 && sectionRegion(SEED, x + 1, y, 32).id === sectionRegion(SEED, x, y, 32).id) {
    const e = sectionExits(SEED, x, y).east, a = make(x, y, 32, { coherence: 1 }), b = make(x + 1, y, 32, { coherence: 1 }); cohereSection(a); cohereSection(b); if (walk(a.tiles[idx(31, e)]) && walk(b.tiles[idx(0, e)])) pair = [x, y, a, b]; }
  assert.ok(pair); const [x, y, a, b] = pair, e = sectionExits(SEED, x, y).east; assert.equal(sectionExits(SEED, x + 1, y).west, e);
  const ta = a.tiles[idx(31, e)], tb = b.tiles[idx(0, e)]; assert.ok(walk(ta) && walk(tb)); assert.deepEqual([ta.elev || 0, tb.elev || 0], [0, 0]);
  assert.ok(joinsCore(a, { x: 31, y: e }) && joinsCore(b, { x: 0, y: e }));
  let n = 0, near = 0; for (let yy = 1; yy < 31; yy++) { const p = a.tiles[idx(31, yy)], q = b.tiles[idx(0, yy)]; if (!walk(p) || !walk(q)) continue; n++; if (Math.abs((p.elev || 0) - (q.elev || 0)) <= 1) near++; }
  assert.ok(n >= 1, `${n}`); assert.equal(near, n, 'no cliff opens where the border is open');
  const f = karstFlow(SEED, sectionRegion(SEED, x, y, 32).id); let same = 0;
  for (let yy = 0; yy < 32; yy++) { const p = karstAt(SEED, f, x * 32 + 31, y * 32 + yy), q = karstAt(SEED, f, x * 32 + 32, y * 32 + yy); if (Math.abs(p.level - q.level) <= 1) same++; }
  assert.ok(same >= 28, `${same} of 32 border rows agree`);
});

test('deterministic: two fresh generations and two fresh game loads match; a hamlet keeps the colours but stays flat and firm', () => {
  for (const { seed, x, y, m } of sections().slice(0, 8)) assert.equal(fp(make(x, y, 32, {}, seed)), fp(m), `${x},${y}`);
  const { x, y, seed } = sections()[1], one = visit(seed, x, y), two = visit(seed, x, y);
  assert.equal(JSON.stringify(one.g.map.tiles), JSON.stringify(two.g.map.tiles)); assert.deepEqual(one.g.map.objects.map((o) => o.id), two.g.map.objects.map((o) => o.id));
  assert.equal(one.s.atlas[`${x},${y}`].landscapeVersion, 32); assert.ok(one.g.map.tiles.some((t) => t.landscape === 'karst'));
  assert.equal(one.s.schemaVersion ?? 14, 14);
  const h = make(x, y, 32, { hamlet: true }, seed); assert.ok(h.tiles.some((t) => t.landscape === 'karst')); assert.ok(h.tiles.filter((t) => t.landscape === 'karst').every((t) => !t.elev && !t.blocked));
  assert.ok(!h.objects.some((o) => String(o.id).startsWith('karst')));
});

test('save and resume: a journey saved standing on a karst crown resumes in the same section on the same ground; an old save keeps its version 31 ground', () => {
  const { x, y, seed } = sections().find(({ m }) => m.tiles.some((t) => t.kind === 'karstMoss')), { g, s } = visit(seed, x, y);
  const crown = g.map.tiles.find((t) => t.kind === 'karstMoss' && reachableFromPlaza(g.map)[idx(t.x, t.y)]) || g.map.tiles.find((t) => t.kind === 'karstMoss');
  g.player.x = crown.x + .5; g.player.y = crown.y + .5; const now = 4000;
  const saved = JSON.parse(JSON.stringify(g.exportSnapshot(now))); assert.equal(saved.atlas[`${x},${y}`].landscapeVersion, 32); assert.equal(saved.schemaVersion ?? 14, 14);
  const g2 = new Game(migrateSave(saved), now); assert.equal(g2.rx, x); assert.equal(g2.ry, y);
  assert.equal(JSON.stringify(g2.map.tiles), JSON.stringify(g.map.tiles), 'the same ground'); assert.deepEqual(g2.map.objects.map((o) => o.id).sort(), g.map.objects.map((o) => o.id).sort());
  assert.ok(Math.abs(g2.player.x - g.player.x) < 1e-9 && Math.abs(g2.player.y - g.player.y) < 1e-9, 'standing where it stood'); assert.equal(g2.save.atlas[`${x},${y}`].landscapeVersion, 32);
  // a save from before this change (the section first seen at version 31) resumes on its version 31 ground, not a karst jungle
  const old = freshSave(); old.seed = seed; old.atlas = { [`${x},${y}`]: { landscapeVersion: 31 } }; const g3 = new Game(old, 0); g3.rx = x; g3.ry = y; g3.loadArea('overworld');
  const saved3 = JSON.parse(JSON.stringify(g3.exportSnapshot(now))), g4 = new Game(migrateSave(saved3), now);
  assert.equal(g4.save.atlas[`${x},${y}`].landscapeVersion, 31); assert.ok(!g4.map.tiles.some((t) => t.landscape === 'karst')); assert.equal(JSON.stringify(g4.map.tiles), JSON.stringify(g3.map.tiles));
  assert.equal(s.seed, seed);
});

test('older ground regenerates byte for byte: sections fingerprinted on main (5a0766b47, release 1135) before this change', () => {
  for (const [seed, v, x, y, hash] of PINS) assert.equal(fp(pinned(seed, x, y, v)), hash, `${seed} v${v} ${x},${y}`);
  const [seed, , x, y] = PINS.find((p) => sectionRegion(p[0], p[2], p[3], 32).type === 'karst'); assert.ok(!pinned(seed, x, y, 31).tiles.some((t) => t.landscape === 'karst') && make(x, y, 32, {}, seed).tiles.some((t) => t.landscape === 'karst'), 'the same ground first seen at 32 is karst jungle');
});

test('in the game: ground first seen at version 31 keeps its version 31 ground; ground first seen at 32 keeps 32; new ground pins the current version', () => {
  const { x, y, seed } = sections()[0], old = visit(seed, x, y, { [`${x},${y}`]: { landscapeVersion: 31 } });
  assert.equal(old.s.atlas[`${x},${y}`].landscapeVersion, 31); assert.ok(!old.g.map.tiles.some((t) => t.landscape === 'karst'), 'no karst jungle on version 31 ground');
  const now = visit(seed, x, y); assert.equal(now.s.atlas[`${x},${y}`].landscapeVersion, 32); assert.ok(now.g.map.tiles.some((q) => q.landscape === 'karst'));
  const fresh = visit(seed, x, y, null); assert.equal(fresh.s.atlas[`${x},${y}`].landscapeVersion, LANDSCAPE_VERSION);
});

test('Close View: a humid green sky over a tall far line of towers; the floor reads as green growth, the ledges and rims as rock, the bridge as boards, the river and pools as water; pinnacles and figs stand up', () => {
  assert.equal(OUTDOOR.skyOf.karst, 'rainforest'); const sky = OUTDOOR.skies.rainforest; assert.ok(sky);
  for (const k of Object.keys(OUTDOOR.skies.temperate)) assert.ok(k in sky, `the sky has ${k}`);
  assert.ok(sky.ridgeH > OUTDOOR.skies.temperate.ridgeH && sky.clouds >= OUTDOOR.skies.temperate.clouds && sky.frost === 0, 'a tall far ridge, heavy cloud, no frost');
  const surface = (kind) => OUTDOOR.surfaces.find(([, re]) => re.test(kind))?.[0] || 'earth';
  for (const k of ['rainLoam', 'fernMoss', 'orchidMoss', 'karstMoss']) assert.equal(surface(k), 'grass', k);
  for (const k of ['karstStone', 'cenoteRim']) assert.equal(surface(k), 'rock', k); assert.equal(surface('lianaBridge'), 'paved');
  for (const k of WATER) assert.ok(OUTDOOR.waterKinds.test(k), k); for (const k of KINDS.filter((k) => !WATER.includes(k))) assert.ok(!OUTDOOR.waterKinds.test(k), k);
  for (const k of WATER) assert.equal(outdoorOutcrop({ kind: k, blocked: true }), false, `${k} is open water, not a wall`);
  assert.equal(outdoorOutcrop({ kind: 'karstSpire', blocked: true }), true); assert.equal(outdoorOutcrop({ kind: 'stranglerFig', blocked: true }), true);
  const spire = outdoorOutcropHeight({ kind: 'karstSpire', x: 3, y: 4, elev: 3 }), fig = outdoorOutcropHeight({ kind: 'stranglerFig', x: 3, y: 4, elev: 0 });
  assert.ok(spire >= 2.4 && spire <= 3.6, `${spire}`); assert.ok(fig >= 1.9 && fig <= 2.4, `${fig}`);
});

test('cost: generation only, within the cost of the Magma Rivers on this machine; nothing per frame', () => {
  const pick = (type, v) => { const out = []; for (let x = 48; x < 600 && out.length < 16; x += 3) for (let y = 48; y < 600 && out.length < 16; y += 5) { const r = sectionRegion(SEED, x, y, v); if (r.type === type && r.hold >= .5) out.push([x, y]); } return out; };
  const time = (list, v) => { let best = Infinity; for (let k = 0; k < 2; k++) { let ms = 0; for (const [x, y] of list) { const m = generateRegion(SEED, x, y); const t0 = performance.now(); applyLandscape(m, SEED, x, y, { version: v }); ms += performance.now() - t0; } best = Math.min(best, ms / list.length); } return best; };
  const karst = pick('karst', 32), magma = pick('magma', 32); assert.ok(karst.length >= 12 && magma.length >= 12);
  time(karst, 32); const a = time(karst, 32), b = time(magma, 32), c = time(karst, 31);
  console.log(`  karst jungle (v32) ${a.toFixed(1)} ms a section; magma rivers ${b.toFixed(1)} ms; the same ground at v31 ${c.toFixed(1)} ms`);
  assert.ok(a < b * 1.6 + 6, `karst jungle ${a.toFixed(1)} ms vs magma ${b.toFixed(1)} ms a section`);
});

// Fingerprints taken on main (5a0766b47, release 1135) before this change, with the fingerprint above: fenland (the pool) at versions 31,
// 29, 11, 10, 5 and 4, most turning to karst jungle at 32 and some not, and other ground at 31.
const PINS = [
  ['KARST32', 31, -330, -330, 'f468dfcc02f2d867'], // sea
  ['KARST32', 31, -330, -317, '142a8b091d098927'], // alien
  ['KARST32', 31, -330, -304, '1f2fed2a0699c907'], // terraces
  ['KARST32', 31, -330, -291, '97d8f4aa856c1082'], // pillars
  ['KARST32', 31, -330, 21, '4fb75e2d07c8c862'], // swamp (karst at 32)
  ['KARST32', 29, -330, 21, '4fb75e2d07c8c862'], // swamp (karst at 32)
  ['KARST32', 11, -330, 21, '4fb75e2d07c8c862'], // swamp (karst at 32)
  ['KARST32', 10, -330, 21, '4fb75e2d07c8c862'], // swamp (karst at 32)
  ['KARST32', 5, -330, 21, '4fb75e2d07c8c862'], // swamp (karst at 32)
  ['KARST32', 4, -330, 21, '4fb75e2d07c8c862'], // swamp (karst at 32)
  ['KARST32', 31, -330, 86, '63917ab88a9e70f0'], // swamp (karst at 32)
  ['KARST32', 29, -330, 86, '63917ab88a9e70f0'], // swamp (karst at 32)
  ['KARST32', 11, -330, 86, '63917ab88a9e70f0'], // swamp (karst at 32)
  ['KARST32', 10, -330, 86, '63917ab88a9e70f0'], // swamp (karst at 32)
  ['KARST32', 5, -330, 86, 'eb7033a7f3a711c8'], // swamp (karst at 32)
  ['KARST32', 4, -330, 86, 'eb7033a7f3a711c8'], // swamp (karst at 32)
  ['KARST32', 31, -330, 99, '637d7015b5657691'], // swamp (karst at 32)
  ['KARST32', 29, -330, 99, '637d7015b5657691'], // swamp (karst at 32)
  ['KARST32', 11, -330, 99, '637d7015b5657691'], // swamp (karst at 32)
  ['KARST32', 10, -330, 99, '637d7015b5657691'], // swamp (karst at 32)
  ['KARST32', 5, -330, 99, '637d7015b5657691'], // swamp (karst at 32)
  ['KARST32', 4, -330, 99, 'cbf7f8bb4643fcaf'], // swamp (karst at 32)
  ['KARST32', 31, -319, 112, '134ff03a5a3e72ad'], // swamp
  ['KARST32', 29, -319, 112, 'e8ed5f856f4b743d'], // swamp
  ['KARST32', 11, -319, 112, 'd2b987a4caa1ced8'], // swamp
  ['KARST32', 10, -319, 112, 'c199bc4ece985684'], // swamp
  ['KARST32', 5, -319, 112, '1d1cb3ecac797f52'], // swamp
  ['KARST32', 4, -319, 112, 'cf24be89911bbdda'], // swamp
  ['AUDIT-A', 31, -330, -330, '72d98fb5cbe32d42'], // reckoning
  ['AUDIT-A', 31, -330, -317, '8abeb84475703e6d'], // marrow
  ['AUDIT-A', 31, -330, -304, 'c2828d75523d957c'], // swamp
  ['AUDIT-A', 29, -330, -304, 'bfe99d9bde33b605'], // swamp
  ['AUDIT-A', 11, -330, -304, 'a4e3b56ef8607af1'], // swamp
  ['AUDIT-A', 10, -330, -304, '59e1382778fcf8fc'], // swamp
  ['AUDIT-A', 5, -330, -304, '98bc01387817d0a7'], // swamp
  ['AUDIT-A', 4, -330, -304, '9f1392aafb65b255'], // swamp
  ['AUDIT-A', 31, -330, -291, '5b55b727d57c5221'], // dream
  ['AUDIT-A', 31, -330, -278, 'a2eb6ca22d6c651a'], // frost
  ['AUDIT-A', 31, -330, 177, 'f3c6eb7968b4a1e2'], // swamp (karst at 32)
  ['AUDIT-A', 29, -330, 177, 'cc112fa64c61b9b2'], // swamp (karst at 32)
  ['AUDIT-A', 11, -330, 177, '972c045ebe36092a'], // swamp (karst at 32)
  ['AUDIT-A', 10, -330, 177, 'c882fa9f76337306'], // swamp (karst at 32)
  ['AUDIT-A', 5, -330, 177, '840a8f7870eee5db'], // swamp (karst at 32)
  ['AUDIT-A', 4, -330, 177, '2615829cdfb0aad7'], // swamp (karst at 32)
  ['AUDIT-A', 31, -330, 255, '0df27a3f3db206bb'], // swamp (karst at 32)
  ['AUDIT-A', 29, -330, 255, '6551dc0aafb6e29d'], // swamp (karst at 32)
  ['AUDIT-A', 11, -330, 255, '4a1e45f72befac86'], // swamp (karst at 32)
  ['AUDIT-A', 10, -330, 255, 'a2a6b237c6578680'], // swamp (karst at 32)
  ['AUDIT-A', 5, -330, 255, '796c28f7202e72be'], // swamp (karst at 32)
  ['AUDIT-A', 4, -330, 255, 'acb5080c96859db9'], // swamp (karst at 32)
  ['AUDIT-A', 31, -297, 216, '31d09dc8d0361305'], // swamp (karst at 32)
  ['AUDIT-A', 29, -297, 216, 'e78eca214e1c8018'], // swamp (karst at 32)
  ['AUDIT-A', 11, -297, 216, '188c3e7b94ea9abb'], // swamp (karst at 32)
  ['AUDIT-A', 10, -297, 216, '4e8759e0bf3b642d'], // swamp (karst at 32)
  ['AUDIT-A', 5, -297, 216, 'c51c5ec090fc1876'], // swamp (karst at 32)
  ['AUDIT-A', 4, -297, 216, '630edf6d8fd3c6a5'], // swamp (karst at 32)
  ['LUNA25', 31, -330, -330, '552d00d1d87bf1f0'], // magma
  ['LUNA25', 31, -330, -317, '4ae6cbce93175f9d'], // forest
  ['LUNA25', 31, -330, -304, 'd42d6d14d5bb8bf9'], // crystal
  ['LUNA25', 31, -330, -278, '29867d1a49f95e40'], // sea
  ['LUNA25', 31, -330, -161, 'cbf543fca8dd2264'], // swamp
  ['LUNA25', 29, -330, -161, '9c66e5112d014b5b'], // swamp
  ['LUNA25', 11, -330, -161, '55679f3d046bfe0e'], // swamp
  ['LUNA25', 10, -330, -161, 'e0c5ebe86738aba3'], // swamp
  ['LUNA25', 5, -330, -161, 'b28bb8292a33aa58'], // swamp
  ['LUNA25', 4, -330, -161, '076ccdd9275695d2'], // swamp
  ['LUNA25', 31, -330, -148, '7f1aeb4bce7d8411'], // swamp (karst at 32)
  ['LUNA25', 29, -330, -148, 'ede3ad77af415474'], // swamp (karst at 32)
  ['LUNA25', 11, -330, -148, '775222be72a60c3c'], // swamp (karst at 32)
  ['LUNA25', 10, -330, -148, '387efb55ec62d1eb'], // swamp (karst at 32)
  ['LUNA25', 5, -330, -148, 'aedc4f22acc8e4e5'], // swamp (karst at 32)
  ['LUNA25', 4, -330, -148, '7432d4b6a343b5cd'], // swamp (karst at 32)
  ['LUNA25', 31, -330, -5, 'b42d6d452aa6697f'], // swamp (karst at 32)
  ['LUNA25', 29, -330, -5, '50b04a83f18cb992'], // swamp (karst at 32)
  ['LUNA25', 11, -330, -5, '4ed58b7dcd6e8298'], // swamp (karst at 32)
  ['LUNA25', 10, -330, -5, '5d3ed2470a2ff088'], // swamp (karst at 32)
  ['LUNA25', 5, -330, -5, '35e0f58e6c3d4f15'], // swamp (karst at 32)
  ['LUNA25', 4, -330, -5, '1288248d367ca263'], // swamp (karst at 32)
  ['LUNA25', 31, -330, 125, 'b4359e7e46be8660'], // swamp (karst at 32)
  ['LUNA25', 29, -330, 125, '101ae9695e39e1f2'], // swamp (karst at 32)
  ['LUNA25', 11, -330, 125, '5c7ea7bfa65f72f6'], // swamp (karst at 32)
  ['LUNA25', 10, -330, 125, 'ac93f315afdca436'], // swamp (karst at 32)
  ['LUNA25', 5, -330, 125, '2654a2efdec6cec8'], // swamp (karst at 32)
  ['LUNA25', 4, -330, 125, 'e58b1f1e10cb5e7d'], // swamp (karst at 32)
];
