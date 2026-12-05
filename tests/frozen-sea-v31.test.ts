// The Frozen Sea (landscape version 31; the daily world-regions work; Tim's list: "a great ice world"). Far Frostlands and lake country
// whose site is at least REGIONS_V31.minRing sections out may become a sea frozen into plates of pack ice: open leads of black water
// between the plates (blocked, never lethal) crossed where they have refrozen thin, pressure ridges where the plates crushed together,
// icebergs frozen in that step up a level at a time to a snow crown, fields of penitente ice blades, now and then a cache in an iceberg's
// crown. Ground first seen at version 30 or older regenerates byte for byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave } from '../src/types.ts';
import { Game, REGION_BANNER, footprintOpen } from '../src/game.ts';
import { generateRegion, sectionExits } from '../src/world.ts';
import { FLOES, FLOES_BLOCKED, REGIONS_V31, REGION_GROUNDS, REGION_NAMES, REGIONS, BIOMES, applyLandscape, applyDream, DREAM_VERSION, sectionRegion, regionAt, regionName, reachableFromPlaza, trappedTiles,
  coherenceCore, joinsCore, cohereSection, isLandscapeKind, canStep, LETHAL_KINDS, fallDamage, floesAt, LANDSCAPE_VERSION, DEEP_WATER, MAX_LEVEL, creatureRegions, COHERENCE } from '../src/landscape.ts';
import { ATLAS_TILE_COLORS, sectionAtlasColor } from '../src/atlas-colors.ts';
import { drawLandscapeTile, landscapeTileAnimated, landscapeAtlasColor } from '../src/landscape-render.ts';
import { FAR_POCKETS } from '../src/far-realms.ts';
import { OUTDOOR, outdoorOutcropHeight, outdoorOutcrop } from '../src/close-view-outdoor.ts';
import { closeViewHazardCode } from '../src/close-view-gl.ts';
import { mireSpeed } from '../src/water-traversal.ts';

const SEED = 'FLOE31', W = 32, idx = (x, y) => y * W + x, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], N8 = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]];
const KINDS = ['floeIce', 'sastrugiSnow', 'blackIce', 'nilasIce', 'hummockIce', 'ridgeIce', 'bergIce', 'bergSnow', 'leadWater', 'penitente'];
const make = (x, y, version = 31, opts = {}, seed = SEED) => { const m = generateRegion(seed, x, y); applyLandscape(m, seed, x, y, { version, ...opts }); return m; };
const walk = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind);
const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < W;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// the same fingerprint as the Great Ranges', Cloudfells' and Oasis Ergs' tests
const fp = (m) => createHash('sha1').update(JSON.stringify({ tiles: m.tiles, objects: m.objects, spawns: m.enemySpawns || null, canopy: m.canopy || null, mushrooms: m.mushrooms || null, weather: m.weather || null, landscape: m.landscape?.biome === 'dream' ? { ...m.landscape, version: 0 } : m.landscape || null })).digest('hex').slice(0, 16);
const pinned = (seed, x, y, v) => { const m = generateRegion(seed, x, y); applyLandscape(m, seed, x, y, { version: v }); applyDream(m, seed, x, y, DREAM_VERSION); return m; };
const visit = (seed, x, y, atlas = null) => { const s = freshSave(); s.seed = seed; if (atlas) s.atlas = atlas; const g = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld'); return { g, s }; };
let found = null;
const sections = () => found ||= (() => { const out = []; for (const seed of [SEED, 'AUDIT-A', 'LUNA25']) { let n = 0; for (let x = 48; x < 400 && n < 14; x += 3) for (let y = 48; y < 400 && n < 14; y += 5) { const r = sectionRegion(seed, x, y, 31); if (r.type !== 'floes' || r.hold < .5) continue; const m = make(x, y, 31, {}, seed); if (m.floes) { out.push({ seed, x, y, m }); n++; } } } return out; })();

test('version 31 turns some far Frostlands and lake country into a frozen sea, about 1.5-5% of far sections; every other region, the heartland and the near world keep their version 30 type', () => {
  assert.equal(LANDSCAPE_VERSION, 34); assert.deepEqual(Object.keys(REGIONS_V31.chance), ['frost', 'lakes']); assert.equal(REGIONS_V31.minRing, 48); assert.equal(REGIONS_V31.to, 'floes');
  assert.ok(REGIONS_V31.minRing > REGIONS.heartland + REGIONS.fadeIn);
  for (const seed of [SEED, 'LUNA25', 'AUDIT-A']) {
    const seen = new Set(); let far = 0, floes = 0, from = 0, turned = 0;
    for (let x = -300; x <= 300; x += 3) for (let y = -300; y <= 300; y += 3) {
      const a = sectionRegion(seed, x, y, 30), b = sectionRegion(seed, x, y, 31); seen.add(b.type); assert.equal(a.id, b.id); assert.equal(a.hold, b.hold);
      if (!REGIONS_V31.chance[a.type]) assert.equal(b.type, a.type, `${seed} ${x},${y}`); else if (b.type !== 'floes') assert.equal(b.type, a.type);
      if (Math.hypot(x, y) < REGIONS.heartland) assert.equal(b.type, 'wild', 'the heartland keeps the old mix');
      if (b.type === 'floes') { const [cx, cy] = b.id.split(',').map(Number); assert.ok(Math.hypot((cx + .5) * REGIONS.cell, (cy + .5) * REGIONS.cell) >= REGIONS_V31.minRing - REGIONS.cell, 'the frozen seas lie far out'); }
      if (Math.hypot(x, y) >= 40) { far++; if (b.type === 'floes') floes++; if (REGIONS_V31.chance[a.type]) { from++; if (b.type === 'floes') turned++; } }
    }
    assert.ok(seen.has('floes') && seen.has('frost') && seen.has('lakes') && seen.has('ranges'), `${seed}: frozen seas, and Frostlands, lake country and great ranges still`);
    assert.ok(floes / far > .015 && floes / far < .05, `${seed}: ${(floes / far * 100).toFixed(2)}% of far sections are a frozen sea`);
    assert.ok(turned / from > .25 && turned / from < .7, `${seed}: ${turned} of ${from} pool sections`);
    for (let x = -36; x <= 36; x++) for (let y = -36; y <= 36; y++) if (Math.hypot(x, y) < 36) assert.notEqual(sectionRegion(seed, x, y, 31).type, 'floes', 'none near the Refuge');
  }
  const { x, y, seed } = sections()[0]; assert.notEqual(sectionRegion(seed, x, y, 30).type, 'floes', 'version 30 has no frozen sea');
  assert.ok(REGION_GROUNDS.floes && REGION_GROUNDS.floes.id === REGIONS_V31.to && REGION_GROUNDS.floes.name === 'Frozen Sea' && REGION_BANNER.kinds.floes === 'Frozen sea' && REGION_NAMES.nouns.floes.length >= 5);
  const names = new Set(sections().map((s) => regionName(s.seed, sectionRegion(s.seed, s.x, s.y, 31))));
  for (const n of names) assert.ok(REGION_NAMES.nouns.floes.some((k) => n.startsWith('the ') && n.endsWith(` ${k}`)), n);
  assert.ok(names.size >= 4, [...names].join(', '));
  assert.equal(FAR_POCKETS.blobByRegion.floes, 'frostBlob'); assert.equal(landscapeAtlasColor('floes'), REGION_GROUNDS.floes.atlas);
  for (const s of sections()) for (const t of s.m.tiles) if (t.landscape === 'frost' || t.landscape === 'lake') { const r = regionAt(s.seed, s.x + (t.x + .5) / 32, s.y + (t.y + .5) / 32, 31); assert.ok(r.type !== 'floes' || r.hold < 1, `${s.x},${s.y}: the Frostlands and the lakes do not lay their ground over it (${t.x},${t.y} ${t.kind})`); }
});

test('the field: plates of floe ice with seams between them, open leads or pressure ridges along the seams, icebergs and penitente fields on some plates; one world field', () => {
  const n0 = 200 * 200, kinds = {}, levels = [0, 0, 0, 0, 0, 0]; let seams = 0, leadOnSeam = 0, berg = 0;
  for (let gy = 3000; gy < 3200; gy++) for (let gx = 3000; gx < 3200; gx++) { const q = floesAt(SEED, gx, gy); levels[q.level]++; kinds[q.kind] = (kinds[q.kind] || 0) + 1;
    assert.ok(KINDS.includes(q.kind), q.kind); assert.ok(q.level >= 0 && q.level <= MAX_LEVEL && q.level <= FLOES.berg.levels); assert.ok(q.seam >= 0);
    if (q.kind === 'leadWater' || q.kind === 'nilasIce') { assert.ok(q.seam < FLOES.lead.width && q.level === 0, 'a lead runs along a seam'); leadOnSeam++; }
    if (q.fam === 1) { assert.ok(q.seam < FLOES.ridge.width && q.level >= 1, 'a ridge stands on a seam'); seams++; }
    if (q.fam === 2) { berg++; assert.ok(q.level >= 1 && q.seam >= FLOES.ridge.width - 1e-9 || q.seam >= FLOES.lead.width - 1e-9); }
    if (q.kind === 'penitente') assert.ok((gx & 1) === 0 && (gy & 1) === 0, 'blades on every other tile both ways'); }
  const share = (k) => (kinds[k] || 0) / n0;
  console.log(`  ${Object.entries(kinds).map(([k, v]) => `${k} ${(v / n0 * 100).toFixed(1)}%`).join(', ')}; levels ${levels.map((v) => (v / n0 * 100).toFixed(1) + '%').join('/')}`);
  assert.ok(share('leadWater') > .06 && share('leadWater') < .22, 'leads'); assert.ok(share('nilasIce') > .005, 'refrozen crossings'); assert.ok(seams / n0 > .1 && seams / n0 < .3, 'pressure ridges');
  assert.ok(berg / n0 > .05 && share('bergSnow') > .02, 'icebergs with snow crowns'); assert.ok(share('penitente') > .01, 'penitente fields'); assert.ok(share('floeIce') > .15 && share('blackIce') > .02 && share('sastrugiSnow') > .08);
  assert.ok(levels[0] > n0 * .55 && levels[0] < n0 * .8 && levels[3] + levels[4] > n0 * .03 && levels[5] === 0, `levels ${levels}`);
  for (let gy = 0; gy < 64; gy++) assert.deepEqual(floesAt(SEED, 31, gy), floesAt(SEED, 31, gy)); assert.notDeepEqual(floesAt(SEED, 3000, 3000), floesAt('OTHER', 3000, 3000).seam === floesAt(SEED, 3000, 3000).seam ? null : floesAt('OTHER', 3000, 3000));
});

test('the surface: kinds, leads that never kill, ridges and bergs one level a step, blades with room round them, caches in a berg crown; Atlas colours; drawn once; bounded', () => {
  const list = sections(); assert.ok(list.length >= 36, `${list.length} sections`);
  let tiles = 0, leads = 0, blades = 0, caches = 0, high = 0, crossings = 0; const kinds = {};
  for (const { seed, x, y, m } of list) {
    const mine = m.tiles.filter((t) => t.landscape === 'floes'); tiles += mine.length; assert.ok(mine.length <= 1024);
    for (const t of mine) { assert.ok(KINDS.includes(t.kind), t.kind); kinds[t.kind] = (kinds[t.kind] || 0) + 1; assert.equal(!!t.blocked, FLOES_BLOCKED.includes(t.kind), `${x},${y} ${t.kind}`);
      assert.ok(!LETHAL_KINDS.has(t.kind) && !DEEP_WATER.includes(t.kind), 'nothing on the frozen sea kills'); const e = t.elev || 0;
      if (t.blocked || ['floeIce', 'sastrugiSnow', 'blackIce', 'nilasIce'].includes(t.kind)) assert.equal(e, 0, `${t.kind} lies flat`);
      if (t.kind === 'hummockIce') assert.equal(e, 1); if (t.kind === 'ridgeIce') assert.equal(e, 2); if (t.kind === 'bergIce') assert.ok(e >= 1 && e < FLOES.berg.snow); if (t.kind === 'bergSnow') assert.ok(e >= FLOES.berg.snow && e <= FLOES.berg.levels);
      if (!t.blocked && e >= 3) high++; if (t.kind === 'nilasIce') crossings++;
      if (walk(t)) for (const [dx, dy] of N4) { if (!inside(t.x + dx, t.y + dy)) continue; const q = m.tiles[idx(t.x + dx, t.y + dy)]; if (walk(q) && q.landscape === 'floes') assert.ok(Math.abs(e - (q.elev || 0)) <= 1 || q.slope || t.slope, `${x},${y}: a step of ${e - (q.elev || 0)} at ${t.x},${t.y}`); }
      if (t.kind === 'penitente') { blades++; for (const [dx, dy] of N8) { const q = m.tiles[idx(t.x + dx, t.y + dy)]; assert.ok(q && q.kind !== 'penitente', 'no two blades touch'); } }
      if (t.kind === 'leadWater') { leads++; assert.ok(t.x > 0 && t.y > 0 && t.x < 31 && t.y < 31, 'the border stays firm'); } }
    assert.equal(m.leads || 0, mine.filter((t) => t.kind === 'leadWater').length); assert.equal(m.penitentes || 0, mine.filter((t) => t.kind === 'penitente').length); assert.ok((m.penitentes || 0) <= FLOES.pen.max);
    assert.ok(!m.objects.some((o) => o.kind === 'tree' && m.tiles[idx(Math.round(o.x), Math.round(o.y))].landscape === 'floes'), 'no tree on the sea');
    for (const o of m.objects) { const t = m.tiles[idx(Math.round(o.x), Math.round(o.y))]; if (t?.landscape === 'floes') assert.ok(!t.blocked, `${x},${y}: ${o.kind} on firm ice`); }
    const added = m.objects.filter((o) => String(o.id).startsWith('floes-')); assert.ok(added.length <= 1);
    for (const o of added) { caches++; assert.equal(o.kind, 'chest'); assert.equal(o.rewardSource, 'chest'); assert.equal(o.name, FLOES.cache.name); const t = m.tiles[idx(o.x, o.y)];
      assert.ok(t.kind === 'bergSnow' && t.elev >= FLOES.cache.minLevel, `${t.kind} ${t.elev}`); assert.ok(reachableFromPlaza(m)[idx(o.x, o.y)], 'the cache is reached'); }
    for (const s of m.enemySpawns || []) assert.ok(walk(m.tiles[idx(Math.round(s.x), Math.round(s.y))]), `${x},${y}: a creature on open ice`);
    if (m.landscape.biome === 'floes') assert.equal(m.weather, generateRegion(seed, x, y).weather, 'no weather of its own: nothing more each frame');
    assert.equal(sectionRegion(seed, x, y, 31).type, REGIONS_V31.to, 'the section\'s region id names the frozen sea');
  }
  for (const k of KINDS) assert.ok(kinds[k] > tiles * (k === 'penitente' ? .002 : .01), `${k}: ${kinds[k]} of ${tiles}`);
  console.log(`  ${list.length} sections, ${tiles} tiles: ${leads} lead, ${crossings} refrozen, ${blades} blades, ${caches} caches, ${high} tiles at level 3+`);
  assert.ok(leads > tiles * .05 && leads < tiles * .2, `${leads} lead tiles`); assert.ok(blades > list.length * 2, `${blades} blades`); assert.ok(caches >= 6, `${caches} caches`); assert.ok(high > tiles * .01, `${high} tiles at level 3+`);
  for (const k of KINDS) { assert.ok(ATLAS_TILE_COLORS[k], `${k} on the Atlas`); assert.ok(isLandscapeKind(k), k); assert.ok(!/pit|hole|void|abyss|lava|magma|cinder|ember|sea/i.test(k), `${k} is not read as a hazard or the open sea by the Close View`); }
  for (const k of KINDS) { assert.equal(landscapeTileAnimated({ kind: k, landscape: 'floes' }), false, `${k}: drawn once into the ground cache`); assert.equal(closeViewHazardCode({ kind: k, blocked: FLOES_BLOCKED.includes(k) }), 0, `${k}: no hazard in the Close View`); }
  const ctx = new Proxy({}, { get: (_, k) => k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
  for (const { m } of list.filter((s) => s.m.penitentes).slice(0, 4)) for (const t of m.tiles) if (t.landscape === 'floes') assert.equal(drawLandscapeTile(ctx, t, t.x, t.y, 32, m.tiles, W), true);
  // the Atlas: the mean of the fullest sections reads as sea-ice aquamarine, near the region's own colour and apart from every other land's
  const full = list.map((s) => s.m).sort((a, b) => b.tiles.filter((t) => t.landscape === 'floes').length - a.tiles.filter((t) => t.landscape === 'floes').length).slice(0, 8);
  const mean = [0, 0, 0]; for (const m of full) hex(sectionAtlasColor(m)).forEach((v, k) => mean[k] += v / full.length);
  const own = hex(REGION_GROUNDS.floes.atlas); assert.ok(mean[2] > mean[0] + 30 && mean[1] > mean[0] + 30, `${mean.map(Math.round)}: aquamarine`); assert.ok(dist(mean, own) < 25, `${mean.map(Math.round)}: near ${REGION_GROUNDS.floes.atlas}`);
  for (const [id, g] of Object.entries({ ...BIOMES, ...REGION_GROUNDS })) if (id !== 'floes') assert.ok(dist(own, hex(g.atlas)) > 25, `${REGION_GROUNDS.floes.atlas}: apart from ${g.name} ${g.atlas}`);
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
test('traversable (solver): no trap, every exit, cache and berg crown joins the plaza both ways; the leads and the blades never cut ground off', () => {
  let unOld = 0, unNew = 0, checked = 0, crowns = 0;
  for (const { seed, x, y } of sections().slice(0, 36)) {
    const m = make(x, y, 31, { coherence: 1 }, seed); cohereSection(m); assert.equal(trappedTiles(m, W, W, { x: 16, y: 16 }, true).length, 0, `${x},${y}: a trap`);
    const core = coherenceCore(m), ex = sectionExits(seed, x, y), go = solve(m, { x: 16, y: 16 }), back = solve(m, { x: 16, y: 16 }, true);
    for (const [ex_, ey] of [[ex.north, 0], [ex.south, 31], [0, ex.west], [31, ex.east]]) { const t = m.tiles[idx(ex_, ey)]; if (!walk(t)) continue; assert.ok(joinsCore(m, { x: ex_, y: ey }, core), `${x},${y}: exit ${ex_},${ey}`); assert.ok(go[idx(ex_, ey)] && back[idx(ex_, ey)], `${x},${y}: exit ${ex_},${ey} and back`); checked++; }
    for (const o of m.objects.filter((q) => String(q.id).startsWith('floes-cache'))) { assert.ok(joinsCore(m, o, core), `${x},${y}: the cache`); assert.ok(go[idx(o.x, o.y)] && back[idx(o.x, o.y)], 'to the cache and back'); }
    for (const t of m.tiles) if (t.kind === 'bergSnow' && go[idx(t.x, t.y)] && back[idx(t.x, t.y)]) crowns++;
    // with every lead refrozen and every blade gone, the ground reached both ways is no larger than with them
    const plain = structuredClone(m); for (const t of plain.tiles) if (FLOES_BLOCKED.includes(t.kind)) { t.kind = 'floeIce'; t.blocked = false; }
    const pg = solve(plain, { x: 16, y: 16 }), pb = solve(plain, { x: 16, y: 16 }, true); for (let i = 0; i < 1024; i++) if (pg[i] && pb[i] && walk(m.tiles[i]) && !(go[i] && back[i])) assert.fail(`${x},${y}: ${i % 32},${i >> 5} cut off by a lead or a blade`);
    const old = make(x, y, 30, { coherence: 1 }, seed); cohereSection(old); const ra = solve(old, { x: 16, y: 16 }); for (let i = 0; i < 1024; i++) { if (!ra[i] && walk(old.tiles[i])) unOld++; if (!go[i] && walk(m.tiles[i])) unNew++; }
  }
  console.log(`  ${checked} exits, ${crowns} berg crown tiles reached both ways; unreached walkable ${unNew} (v30 ${unOld})`);
  assert.ok(checked > 100, `${checked} exits`); assert.ok(crowns > 60, `${crowns} crown tiles`); assert.ok(unNew <= unOld + 30, `walkable ground the plaza cannot reach: ${unNew} (version 30 on the same ground: ${unOld})`);
});

test('the real movement rules and the game: a jump climbs each step, the ice is full speed, creatures keep room, the game lays the same sea', () => {
  const { x, y, seed, m } = sections().find(({ seed, m, x, y }) => seed === SEED && m.leads && m.penitentes && !visit(seed, x, y).g.map.hamlet);
  let up = 0; for (const a of m.tiles) for (const [dx, dy] of N4) { if (!inside(a.x + dx, a.y + dy)) continue; const b = m.tiles[idx(a.x + dx, a.y + dy)]; if (!walk(a) || !walk(b) || b.landscape !== 'floes' || (b.elev || 0) !== (a.elev || 0) + 1) continue;
    assert.ok(canStep({ isPlayer: true, jumping: true }, m, W, a.x, a.y, b.x, b.y), `${x},${y}: jump ${a.x},${a.y} -> ${b.x},${b.y}`); up++; }
  assert.ok(up > 10, `${up} steps up`);
  for (const k of KINDS) assert.equal(mireSpeed(k), 1, `${k}: full speed`);
  for (const t of m.tiles.filter((q) => q.kind === 'leadWater').slice(0, 20)) assert.equal(canStep({ isPlayer: true, jumping: true }, m, W, t.x, t.y - 1 < 0 ? t.y + 1 : t.y - 1, t.x, t.y) && !t.blocked, false, 'no one walks into a lead');
  const { g } = visit(seed, x, y);
  assert.ok(g.map.tiles.some((t) => t.kind === 'leadWater') && g.map.tiles.some((t) => t.kind === 'penitente'), 'the game lays the same sea');
  assert.ok((g.map.enemySpawns || []).length > 0, 'creatures still place'); for (const e of g.map.enemySpawns) assert.ok(walk(g.map.tiles[idx(Math.round(e.x), Math.round(e.y))]), 'on open ice');
  assert.equal(g.map.landscape.name, 'Frozen Sea'); assert.equal(g.map.landscape.biome, 'floes', 'a clean region id for whatever later asks which land this is');
});

test('world coherence through the game on many seeds (WG-02, WG-08): every land exit reaches every other and the plaza, no creature on a pad it cannot leave', () => {
  const step = (map, x, y, dx, dy) => { const nx = x + dx, ny = y + dy; if (!inside(nx, ny)) return false; const a = map.tiles[idx(x, y)], b = map.tiles[idx(nx, ny)];
    if (!walk(b) || !canStep({ isPlayer: true, jumping: true }, map, W, x, y, nx, ny)) return false; if ((a.elev || 0) - (b.elev || 0) >= 4 && !(a.slope || b.slope)) return false;
    return [.25, .5, .75].every((f) => footprintOpen(map, W, x + dx * f, y + dy * f, true)); };
  const reach = (map, x, y) => { const seen = new Uint8Array(1024), q = [idx(x, y)]; seen[q[0]] = 1; for (let h = 0; h < q.length; h++) { const i = q[h], cx = i % W, cy = (i - cx) / W; for (const [dx, dy] of N4) { const j = idx(cx + dx, cy + dy); if (!inside(cx + dx, cy + dy) || seen[j] || !step(map, cx, cy, dx, dy)) continue; seen[j] = 1; q.push(j); } } return seen; };
  let loaded = 0, creatures = 0;
  for (const seed of ['FLOE31', 'WG-F1', 'WG-F2', 'WG-F3', 'WG-F4', 'WG-F5']) { let n = 0;
    for (let x = 49; x < 500 && n < 3; x += 7) for (let y = 51; y < 500 && n < 3; y += 9) { if (sectionRegion(seed, x, y, 31).type !== 'floes' || sectionRegion(seed, x, y, 31).hold < .5) continue;
      const { g, s } = visit(seed, x, y); if (!g.map.floes || g.map.tiles.some((t) => t.pentagon)) continue; n++; /* a Pentagon's roof (pentagon.ts) joins its own sections, as on any land */ loaded++; assert.equal(s.atlas[`${x},${y}`].landscapeVersion, 34);
      const ex = g.map.exits, lands = [[ex.north, 0], [ex.south, 31], [0, ex.west], [31, ex.east]].filter(([ax, ay]) => walk(g.map.tiles[idx(ax, ay)]) && !DEEP_WATER.includes(g.map.tiles[idx(ax, ay)].kind));
      const hub = reach(g.map, 16, 16); for (const a of lands) { assert.ok(hub[idx(...a)], `${seed} ${x},${y}: exit ${a} from the plaza`); const r = reach(g.map, ...a); for (const b of lands) assert.ok(r[idx(...b)], `${seed} ${x},${y}: exit ${a} to exit ${b}`); }
      for (const o of g.map.objects.filter((q) => String(q.id).startsWith('floes-cache'))) assert.ok(hub[idx(o.x, o.y)], `${seed} ${x},${y}: the cache from the plaza`);
      const R = creatureRegions(g.map); for (const e of g.map.enemySpawns) { if (!/^pack-overworld/.test(e.id || '') && !e.settled) continue; creatures++; assert.ok(R.at(e.x, e.y) >= COHERENCE.creatureRegion, `${seed} ${x},${y}: ${e.id || e.kind} has ${R.at(e.x, e.y)} tiles`); } } }
  console.log(`  ${loaded} sections loaded through the game, ${creatures} creatures checked`);
  assert.ok(loaded >= 12, `${loaded} sections`);
});

test('neighbours agree on their shared edge: the same exit, open and at ground level on both sides; the plates and leads run on over the border', () => {
  let pair = null; for (let x = 48; x < 400 && !pair; x += 2) for (let y = 48; y < 400 && !pair; y += 3) if (sectionRegion(SEED, x, y, 31).type === 'floes' && sectionRegion(SEED, x + 1, y, 31).type === 'floes' && sectionRegion(SEED, x, y, 31).hold >= 1 && sectionRegion(SEED, x + 1, y, 31).id === sectionRegion(SEED, x, y, 31).id) {
    const e = sectionExits(SEED, x, y).east, a = make(x, y, 31, { coherence: 1 }), b = make(x + 1, y, 31, { coherence: 1 }); cohereSection(a); cohereSection(b); if (walk(a.tiles[idx(31, e)]) && walk(b.tiles[idx(0, e)])) pair = [x, y, a, b]; }
  assert.ok(pair); const [x, y, a, b] = pair, e = sectionExits(SEED, x, y).east; assert.equal(sectionExits(SEED, x + 1, y).west, e);
  const ta = a.tiles[idx(31, e)], tb = b.tiles[idx(0, e)]; assert.ok(walk(ta) && walk(tb)); assert.deepEqual([ta.elev || 0, tb.elev || 0], [0, 0]);
  assert.ok(joinsCore(a, { x: 31, y: e }) && joinsCore(b, { x: 0, y: e }));
  let n = 0, near = 0; for (let yy = 1; yy < 31; yy++) { const p = a.tiles[idx(31, yy)], q = b.tiles[idx(0, yy)]; if (!walk(p) || !walk(q)) continue; n++; if (Math.abs((p.elev || 0) - (q.elev || 0)) <= 1) near++; }
  assert.ok(n >= 1, `${n}`); assert.equal(near, n, 'no cliff opens where the border is open');
  let same = 0; for (let yy = 0; yy < 32; yy++) { const p = floesAt(SEED, x * 32 + 31, y * 32 + yy), q = floesAt(SEED, x * 32 + 32, y * 32 + yy); if (Math.abs(p.level - q.level) <= 1 && Math.abs(p.seam - q.seam) <= 1.01) same++; }
  assert.ok(same >= 28, `${same} of 32 border rows agree`);
});

test('deterministic: two fresh generations and two fresh game loads match; a hamlet keeps the colours but stays flat and firm', () => {
  for (const { seed, x, y, m } of sections().slice(0, 8)) assert.equal(fp(make(x, y, 31, {}, seed)), fp(m), `${x},${y}`);
  const { x, y, seed } = sections()[1], one = visit(seed, x, y), two = visit(seed, x, y);
  assert.equal(JSON.stringify(one.g.map.tiles), JSON.stringify(two.g.map.tiles)); assert.deepEqual(one.g.map.objects.map((o) => o.id), two.g.map.objects.map((o) => o.id));
  assert.equal(one.s.atlas[`${x},${y}`].landscapeVersion, 34); assert.ok(one.g.map.tiles.some((t) => t.landscape === 'floes'));
  assert.equal(one.s.schemaVersion ?? 14, 14);
  const h = make(x, y, 31, { hamlet: true }, seed); assert.ok(h.tiles.some((t) => t.landscape === 'floes')); assert.ok(h.tiles.filter((t) => t.landscape === 'floes').every((t) => !t.elev && !t.blocked));
  assert.ok(!h.objects.some((o) => String(o.id).startsWith('floes-')));
});

test('older ground regenerates byte for byte: sections fingerprinted on main (c346e375b, release 1111) before this change', () => {
  for (const [seed, v, x, y, hash] of PINS) assert.equal(fp(pinned(seed, x, y, v)), hash, `${seed} v${v} ${x},${y}`);
  const [seed, , x, y] = PINS.find((p) => sectionRegion(p[0], p[2], p[3], 31).type === 'floes'); assert.ok(!pinned(seed, x, y, 30).tiles.some((t) => t.landscape === 'floes') && make(x, y, 31, {}, seed).tiles.some((t) => t.landscape === 'floes'), 'the same ground first seen at 31 is a frozen sea');
});

test('in the game: ground first seen at version 30 keeps its version 30 ground; new ground pins 31', () => {
  const { x, y, seed } = sections()[0], old = visit(seed, x, y, { [`${x},${y}`]: { landscapeVersion: 30 } });
  assert.equal(old.s.atlas[`${x},${y}`].landscapeVersion, 30); assert.ok(!old.g.map.tiles.some((t) => t.landscape === 'floes'), 'no frozen sea on version 30 ground');
  const now = visit(seed, x, y); assert.equal(now.s.atlas[`${x},${y}`].landscapeVersion, 34); assert.ok(now.g.map.tiles.some((q) => q.landscape === 'floes'));
});

test('Close View: a polar dusk over a flat far line of ice; the ice reads as snow and ice, the leads as water, the blades stand up as ice', () => {
  assert.equal(OUTDOOR.skyOf.floes, 'polar'); const sky = OUTDOOR.skies.polar; assert.ok(sky);
  for (const k of Object.keys(OUTDOOR.skies.cold)) assert.ok(k in sky, `the sky has ${k}`);
  assert.ok(sky.sunEl < OUTDOOR.skies.cold.sunEl && sky.ridgeH < OUTDOOR.skies.cold.ridgeH && sky.stars > 0 && sky.frost >= OUTDOOR.skies.cold.frost, 'a low sun, a flat horizon, stars, frost');
  const surface = (kind) => OUTDOOR.surfaces.find(([, re]) => re.test(kind))?.[0] || 'earth';
  for (const k of KINDS.filter((k) => !FLOES_BLOCKED.includes(k))) assert.equal(surface(k), 'snow', k);
  assert.ok(OUTDOOR.waterKinds.test('leadWater')); for (const k of KINDS.filter((k) => k !== 'leadWater')) assert.ok(!OUTDOOR.waterKinds.test(k), k);
  assert.equal(outdoorOutcrop({ kind: 'leadWater', blocked: true }), false, 'a lead is open water, not a wall'); assert.equal(outdoorOutcrop({ kind: 'penitente', blocked: true }), true);
  const blade = outdoorOutcropHeight({ kind: 'penitente', x: 3, y: 4, elev: 0 }); assert.ok(blade >= 1.2 && blade <= 1.8, `${blade}`);
});

test('cost: generation only, within the cost of the Magma Rivers on this machine; nothing per frame', () => {
  const pick = (type, v) => { const out = []; for (let x = 48; x < 600 && out.length < 16; x += 3) for (let y = 48; y < 600 && out.length < 16; y += 5) { const r = sectionRegion(SEED, x, y, v); if (r.type === type && r.hold >= .5) out.push([x, y]); } return out; };
  const time = (list, v) => { let best = Infinity; for (let k = 0; k < 2; k++) { let ms = 0; for (const [x, y] of list) { const m = generateRegion(SEED, x, y); const t0 = performance.now(); applyLandscape(m, SEED, x, y, { version: v }); ms += performance.now() - t0; } best = Math.min(best, ms / list.length); } return best; };
  const floes = pick('floes', 31), magma = pick('magma', 31); assert.ok(floes.length >= 12 && magma.length >= 12);
  time(floes, 31); const a = time(floes, 31), b = time(magma, 31), c = time(floes, 30);
  console.log(`  frozen sea (v31) ${a.toFixed(1)} ms a section; magma rivers ${b.toFixed(1)} ms; the same ground at v30 ${c.toFixed(1)} ms`);
  assert.ok(a < b * 1.6 + 6, `frozen sea ${a.toFixed(1)} ms vs magma ${b.toFixed(1)} ms a section`);
});

// Fingerprints taken on main (c346e375b, release 1111) before this change, with the fingerprint above: Frostlands and lake country (the
// pool) at versions 30, 29, 24, 9, 5 and 4, some turning to frozen sea at 31 and some not, and other ground at 30; 66 of the 2,011 maps
// compared byte for byte against main for this change.
const PINS = [
  ['FLOE31', 30, -330, -330, '04c3e6a1dc677f86'], // terraces
  ['FLOE31', 30, -330, -317, 'fd9256bf767a67fa'], // sea
  ['FLOE31', 30, -330, -304, 'ca471f3d3305a292'], // swamp
  ['FLOE31', 30, -330, -291, '0a2155c4ca4ac02c'], // glacier
  ['FLOE31', 30, -330, -200, 'e26acb438de83aab'], // frost (floes at 31)
  ['FLOE31', 29, -330, -200, 'e26acb438de83aab'], // frost (floes at 31)
  ['FLOE31', 24, -330, -200, '3f02bf1c4809a1fd'], // frost (floes at 31)
  ['FLOE31', 9, -330, -200, '3f02bf1c4809a1fd'], // frost (floes at 31)
  ['FLOE31', 5, -330, -200, '3f02bf1c4809a1fd'], // frost (floes at 31)
  ['FLOE31', 4, -330, -200, 'd9e3e8184afb06fc'], // frost (floes at 31)
  ['FLOE31', 30, -330, 47, '5d037e1353bb1936'], // lakes (floes at 31)
  ['FLOE31', 29, -330, 47, '482752cc0a2d08b9'], // lakes (floes at 31)
  ['FLOE31', 24, -330, 47, '9f6af18e3f3729fe'], // lakes (floes at 31)
  ['FLOE31', 9, -330, 47, '6ac461de1c99c5e9'], // lakes (floes at 31)
  ['FLOE31', 5, -330, 47, '5fd64e3620cc2fca'], // lakes (floes at 31)
  ['FLOE31', 4, -330, 47, '1507d2ee1d867909'], // lakes (floes at 31)
  ['FLOE31', 30, -319, -44, '285a186a033afa0e'], // lakes
  ['FLOE31', 29, -319, -44, 'f4ac326d0211b34e'], // lakes
  ['FLOE31', 24, -319, -44, 'a74c06d7713fa82c'], // lakes
  ['FLOE31', 9, -319, -44, '39e1a8fb6b01a9e8'], // lakes
  ['FLOE31', 5, -319, -44, '011c1d230dbd790d'], // lakes
  ['FLOE31', 4, -319, -44, '91600451549891f2'], // lakes
  ['AUDIT-A', 30, -330, -330, 'c811b85755e28ff2'], // reckoning
  ['AUDIT-A', 30, -330, -317, '8d18669d94915a32'], // marrow
  ['AUDIT-A', 30, -330, -304, 'b1d57974504e5541'], // swamp
  ['AUDIT-A', 30, -330, -291, '5cc968d1f47a6674'], // dream
  ['AUDIT-A', 30, -330, -278, '9941e0c84e36b9e5'], // frost
  ['AUDIT-A', 29, -330, -278, '614d05dc250c0cfb'], // frost
  ['AUDIT-A', 24, -330, -278, '178e8646f4c9dd9a'], // frost
  ['AUDIT-A', 9, -330, -278, 'ce465f74b556ca1f'], // frost
  ['AUDIT-A', 5, -330, -278, 'd6c62b514702de57'], // frost
  ['AUDIT-A', 4, -330, -278, 'fe216f4aeb2ac018'], // frost
  ['AUDIT-A', 30, -330, -135, 'd0e69d7e94acc6c5'], // lakes (floes at 31)
  ['AUDIT-A', 29, -330, -135, '546ce755cd2a0743'], // lakes (floes at 31)
  ['AUDIT-A', 24, -330, -135, 'e57bdd39f5c06ce8'], // lakes (floes at 31)
  ['AUDIT-A', 9, -330, -135, 'ae0870ee1c740bc8'], // lakes (floes at 31)
  ['AUDIT-A', 5, -330, -135, '88f4057b2b5e5271'], // lakes (floes at 31)
  ['AUDIT-A', 4, -330, -135, 'e8da9b05395f61fe'], // lakes (floes at 31)
  ['AUDIT-A', 30, -330, 21, 'e57aeb5eb456b19c'], // lakes (floes at 31)
  ['AUDIT-A', 29, -330, 21, '33dc7da5f033f0f7'], // lakes (floes at 31)
  ['AUDIT-A', 24, -330, 21, '2288a7be0bd8959b'], // lakes (floes at 31)
  ['AUDIT-A', 9, -330, 21, 'e60330f44618df78'], // lakes (floes at 31)
  ['AUDIT-A', 5, -330, 21, 'a1b9935c7474c7fe'], // lakes (floes at 31)
  ['AUDIT-A', 4, -330, 21, 'fc26d481278db57e'], // lakes (floes at 31)
  ['LUNA25', 30, -330, -330, '552d00d1d87bf1f0'], // magma
  ['LUNA25', 30, -330, -317, 'fa8124850fb7022b'], // forest
  ['LUNA25', 30, -330, -304, '19d298286156acd4'], // crystal
  ['LUNA25', 30, -330, -278, '29867d1a49f95e40'], // sea
  ['LUNA25', 30, -330, 112, 'ee54536736fa45c2'], // lakes
  ['LUNA25', 29, -330, 112, 'ee54536736fa45c2'], // lakes
  ['LUNA25', 24, -330, 112, 'ee54536736fa45c2'], // lakes
  ['LUNA25', 9, -330, 112, 'ee54536736fa45c2'], // lakes
  ['LUNA25', 5, -330, 112, 'ee54536736fa45c2'], // lakes
  ['LUNA25', 4, -330, 112, 'ee54536736fa45c2'], // lakes
  ['LUNA25', 30, -319, -161, 'd8a525636e3987d9'], // lakes (floes at 31)
  ['LUNA25', 29, -319, -161, 'ba8b16e5528d819c'], // lakes (floes at 31)
  ['LUNA25', 24, -319, -161, '84698c4a60815e3d'], // lakes (floes at 31)
  ['LUNA25', 9, -319, -161, '62dade99100b3846'], // lakes (floes at 31)
  ['LUNA25', 5, -319, -161, '34f27d246904a676'], // lakes (floes at 31)
  ['LUNA25', 4, -319, -161, 'ccc3775bbb2e1fc0'], // lakes (floes at 31)
  ['LUNA25', 30, -319, 99, 'e548dd22d0ab35ad'], // lakes (floes at 31)
  ['LUNA25', 29, -319, 99, 'd1ecd5adb77b1f12'], // lakes (floes at 31)
  ['LUNA25', 24, -319, 99, '57519d6f8b27eb76'], // lakes (floes at 31)
  ['LUNA25', 9, -319, 99, '12007c44128cf611'], // lakes (floes at 31)
  ['LUNA25', 5, -319, 99, 'd70e098cf19afba1'], // lakes (floes at 31)
  ['LUNA25', 4, -319, 99, '8d538808299a1966'], // lakes (floes at 31)
];
