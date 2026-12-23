// The Painted Hills (landscape version 37; the daily world-regions work, Tim 2026-10-29: "beautiful collections of regions... rich and
// vibrant"). Far Pillar Lands, deserts, bare plains and savanna whose site is at least REGIONS_V37.minRing sections out, deep enough in
// painted country, may become a badland of banded clay: rounded hills stepping up one level at a time, each level a stratum of its own
// colour, the cliff faces striped with the strata beneath; pale washes with sage scrub and turquoise alkali pools; banded hoodoo spires on
// the crowns; now and then a prospector's cache. Ground first seen at version 36 or older regenerates byte for byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave } from '../src/types.ts';
import { Game, REGION_BANNER } from '../src/game.ts';
import { generateRegion, sectionExits } from '../src/world.ts';
import { STRATA, STRATA_BANDS, STRATA_BLOCKED, REGIONS_V37, REGION_GROUNDS, REGION_NAMES, REGIONS, applyLandscape, applyDream, DREAM_VERSION, sectionRegion, regionName, reachableFromPlaza, trappedTiles,
  coherenceCore, joinsCore, cohereSection, isLandscapeKind, canStep, LETHAL_KINDS, fallDamage, strataAt, strataBand, LANDSCAPE_VERSION, DEEP_WATER } from '../src/landscape.ts';
import { ATLAS_TILE_COLORS, sectionAtlasColor } from '../src/atlas-colors.ts';
import { drawLandscapeTile, landscapeTileAnimated, landscapeAtlasColor } from '../src/landscape-render.ts';
import { FAR_POCKETS } from '../src/far-realms.ts';
import { REGION_FAMILIES } from '../src/region-leads.ts';
import { OUTDOOR, outdoorOutcropHeight } from '../src/close-view-outdoor.ts';
import { closeViewHazardCode } from '../src/close-view-gl.ts';
import { mireSpeed } from '../src/water-traversal.ts';

const SEED = 'STRATA37', W = 32, idx = (x, y) => y * W + x, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const KINDS = ['washSand', 'sageScrub', 'alkaliPool', ...STRATA_BANDS, 'strataSpire'];
const make = (x, y, version = 37, opts = {}, seed = SEED) => { const m = generateRegion(seed, x, y); applyLandscape(m, seed, x, y, { version, ...opts }); return m; };
const walk = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// the same fingerprint as the Cloudfells' and the Oasis Ergs' tests
const fp = (m) => createHash('sha1').update(JSON.stringify({ tiles: m.tiles, objects: m.objects, spawns: m.enemySpawns || null, canopy: m.canopy || null, mushrooms: m.mushrooms || null, weather: m.weather || null, landscape: m.landscape?.biome === 'dream' ? { ...m.landscape, version: 0 } : m.landscape || null })).digest('hex').slice(0, 16);
const pinned = (seed, x, y, v) => { const m = generateRegion(seed, x, y); applyLandscape(m, seed, x, y, { version: v }); applyDream(m, seed, x, y, DREAM_VERSION); return m; };
let found = null;
const sections = () => found ||= (() => { const out = []; for (const seed of [SEED, 'AUDIT-A']) for (let x = 40; x < 400 && out.length < (seed === SEED ? 18 : 32); x += 3) for (let y = 40; y < 400 && out.length < (seed === SEED ? 18 : 32); y += 5) { const r = sectionRegion(seed, x, y, 37); if (r.type !== 'strata' || r.hold < .5) continue; const m = make(x, y, 37, {}, seed); if (m.paintedHills) out.push({ seed, x, y, m }); } return out; })();

test('version 37 turns some far pillar lands, deserts, bare plains and savanna into painted hills, about 1-3% of far sections, gathered into badlands; every other region, the heartland and the near world keep their version 36 type', () => {
  assert.equal(LANDSCAPE_VERSION, 40); assert.equal(STRATA.version, 37); assert.equal(REGIONS_V37.to, 'strata'); assert.equal(REGIONS_V37.minRing, 40);
  assert.deepEqual(Object.keys(REGIONS_V37.chance), ['pillars', 'desert', 'emberlands', 'glasslands', 'ashfields', 'savanna']); assert.ok(REGIONS_V37.minRing > REGIONS.heartland + REGIONS.fadeIn);
  for (const seed of [SEED, 'LUNA25', 'AUDIT-A']) {
    const seen = new Set(); let far = 0, hills = 0, from = 0, turned = 0;
    for (let x = -300; x <= 300; x += 3) for (let y = -300; y <= 300; y += 3) {
      const a = sectionRegion(seed, x, y, 36), b = sectionRegion(seed, x, y, 37); seen.add(b.type); assert.equal(a.id, b.id); assert.equal(a.hold, b.hold);
      if (!REGIONS_V37.chance[a.type]) assert.equal(b.type, a.type, `${seed} ${x},${y}`); else if (b.type !== 'strata') assert.equal(b.type, a.type);
      if (Math.hypot(x, y) < REGIONS.heartland) assert.equal(b.type, 'wild', 'the heartland keeps the old mix');
      if (b.type === 'strata') { const [cx, cy] = b.id.split(',').map(Number); assert.ok(Math.hypot((cx + .5) * REGIONS.cell, (cy + .5) * REGIONS.cell) >= REGIONS_V37.minRing - REGIONS.cell, 'the painted hills lie far out'); }
      if (Math.hypot(x, y) >= 40) { far++; if (b.type === 'strata') hills++; if (REGIONS_V37.chance[a.type]) { from++; if (b.type === 'strata') turned++; } }
    }
    console.log(`  ${seed}: ${(hills / far * 100).toFixed(2)}% of far sections, ${turned} of ${from} pool sections`);
    assert.ok(seen.has('strata') && seen.has('pillars') && seen.has('desert'), `${seed}: painted hills, and pillar lands and deserts still`);
    assert.ok(hills / far > .008 && hills / far < .03, `${seed}: ${(hills / far * 100).toFixed(2)}% of far sections are painted hills`);
    assert.ok(turned / from > .08 && turned / from < .45, `${seed}: ${turned} of ${from} pool sections`);
    for (let x = -24; x <= 24; x++) for (let y = -24; y <= 24; y++) if (Math.hypot(x, y) < 24) assert.notEqual(sectionRegion(seed, x, y, 37).type, 'strata', 'none near the Refuge');
  }
  const { x, y } = sections()[0]; assert.notEqual(sectionRegion(SEED, x, y, 36).type, 'strata', 'version 36 has no painted hills');
  assert.ok(REGION_GROUNDS.strata && REGION_GROUNDS.strata.id === REGIONS_V37.to && REGION_GROUNDS.strata.name === 'Painted Hills' && REGION_BANNER.kinds.strata === 'Painted hills' && REGION_NAMES.nouns.strata.length >= 5);
  const names = new Set(sections().map((s) => regionName(s.seed, sectionRegion(s.seed, s.x, s.y, 37))));
  for (const n of names) assert.ok(REGION_NAMES.nouns.strata.some((k) => n.startsWith('the ') && n.endsWith(` ${k}`)), n);
  assert.ok(names.size >= 3, [...names].join(', '));
  assert.equal(FAR_POCKETS.blobByRegion.strata, 'saltBlob'); assert.ok(REGION_FAMILIES.desert.regions.includes('strata'), 'a Region Lead to the deserts may find them');
  assert.equal(landscapeAtlasColor('strata'), REGION_GROUNDS.strata.atlas);
  assert.ok(!sections().some((s) => s.m.tiles.some((t) => t.landscape === 'pillars' || t.landscape === 'savanna') && sectionRegion(s.seed, s.x, s.y, 37).hold >= 1), 'the Pillar Lands and the Savanna do not lay their ground over it');
});

test('the field: rounded hills cut by gullies into levels 0-4, the wash at level 0, a stratum per level that dips slowly across the country; one world field', () => {
  const kinds = {}, levels = [0, 0, 0, 0, 0]; let steps = 0, sameBand = 0, pairs = 0; const at = new Map();
  for (let gy = 4000; gy < 4160; gy++) for (let gx = 4000; gx < 4160; gx++) { const q = strataAt(SEED, gx, gy); at.set(gx * 9999 + gy, q); kinds[q.kind] = (kinds[q.kind] || 0) + 1; levels[q.level]++;
    assert.ok(q.level >= 0 && q.level <= STRATA.height.levels);
    if (['washSand', 'sageScrub', 'alkaliPool'].includes(q.kind)) assert.equal(q.level, 0, 'the wash lies at the foot'); else { assert.ok(q.level > 0); assert.equal(q.kind, STRATA_BANDS[strataBand(SEED, gx, gy, q.level)]); } }
  for (let gy = 4000; gy < 4159; gy++) for (let gx = 4000; gx < 4159; gx++) { const p = at.get(gx * 9999 + gy), q = at.get((gx + 1) * 9999 + gy), r = at.get(gx * 9999 + gy + 1); if (Math.abs(p.level - q.level) > 1 || Math.abs(p.level - r.level) > 1) steps++;
    if (p.level > 0 && p.level === q.level) { pairs++; if (p.kind === q.kind) sameBand++; } }
  const n = 160 * 160; console.log(`  levels ${levels.map((v) => (v / n * 100).toFixed(0) + '%').join('/')}`);
  assert.ok(levels[0] > n * .15 && levels[0] < n * .45, `${levels[0]} tiles in the washes`); for (let l = 1; l <= 4; l++) assert.ok(levels[l] > n * .05, `level ${l}: ${levels[l]}`);
  assert.ok(steps < n * .1, `${steps} natural steps of two (gully banks: the sweeps take them out)`);
  assert.ok(sameBand > pairs * .95, `${sameBand} of ${pairs}: a level keeps its band across a hill (the dip is slow)`);
  for (const k of KINDS.filter((k) => k !== 'strataSpire')) assert.ok(kinds[k] > n * .02, `${k}: ${kinds[k]}`);
  const bands = new Set(); for (let gx = 0; gx < 4000; gx += 40) bands.add(strataBand(SEED, gx, 77, 1)); assert.ok(bands.size >= 3, 'across the country the first stratum changes colour');
  for (let l = 1; l <= 4; l++) assert.equal(strataBand(SEED, 5, 9, l), (strataBand(SEED, 5, 9, 1) + l - 1) % STRATA_BANDS.length, 'the bands stack in order');
  for (let gy = 0; gy < 64; gy++) assert.deepEqual(strataAt(SEED, 31, gy), strataAt(SEED, 31, gy));
});

test('the surface: kinds, every step one level, the band follows the level, spires on the crowns, pools in the washes, caches on a crown; Atlas colours; drawn once; bounded', () => {
  const list = sections(); assert.ok(list.length >= 28, `${list.length} sections`);
  let pools = 0, spires = 0, caches = 0, tiles = 0, high = 0; const kinds = {};
  for (const { seed, x, y, m } of list) {
    const mine = m.tiles.filter((t) => t.landscape === 'strata'); tiles += mine.length; assert.ok(mine.length <= 1024);
    for (const t of mine) { assert.ok(KINDS.includes(t.kind), t.kind); kinds[t.kind] = (kinds[t.kind] || 0) + 1; assert.equal(!!t.blocked, STRATA_BLOCKED.includes(t.kind), `${x},${y} ${t.kind}`);
      assert.ok(!LETHAL_KINDS.has(t.kind) && !DEEP_WATER.includes(t.kind), 'nothing in the hills kills');
      if (t.kind === 'alkaliPool' || t.kind === 'washSand' || t.kind === 'sageScrub') assert.equal(t.elev || 0, 0, `${t.kind} lies in the wash`);
      if (STRATA_BANDS.includes(t.kind) && (t.elev || 0) > 0) assert.equal(t.kind, STRATA_BANDS[strataBand(seed, x * 32 + t.x, y * 32 + t.y, t.elev)], 'the band follows the level the sweeps left');
      if (t.kind === 'alkaliPool') pools++; if (!t.blocked && (t.elev || 0) >= 3) high++; }
    for (const t of mine) if (walk(t)) for (const [dx, dy] of N4) { const n = m.tiles[idx(t.x + dx, t.y + dy)]; if (t.x + dx < 0 || t.x + dx > 31 || !n || n.landscape !== 'strata' || !walk(n)) continue; assert.ok(Math.abs((n.elev || 0) - (t.elev || 0)) <= 1, `${x},${y}: a step of two at ${t.x},${t.y}`); }
    const st = mine.filter((t) => t.kind === 'strataSpire'); assert.equal(m.strataSpires || 0, st.length); assert.ok(st.length <= STRATA.spire.max); spires += st.length;
    for (const t of st) { assert.ok((t.elev || 0) >= STRATA.spire.minLevel, 'a spire stands on a crown'); assert.ok(t.band >= 0 && t.band < STRATA_BANDS.length); }
    assert.equal(m.alkaliPools || 0, mine.filter((t) => t.kind === 'alkaliPool').length);
    const added = m.objects.filter((o) => String(o.id).startsWith('strata-')); assert.ok(added.length <= 1);
    for (const o of added) { caches++; assert.equal(o.kind, 'chest'); assert.equal(o.rewardSource, 'chest'); assert.equal(o.name, STRATA.cache.name); assert.ok(STRATA_BANDS.includes(m.tiles[idx(o.x, o.y)].kind)); assert.ok(m.tiles[idx(o.x, o.y)].elev >= STRATA.cache.minLevel); assert.ok(reachableFromPlaza(m)[idx(o.x, o.y)], 'the cache is reached'); }
    for (const s of m.enemySpawns || []) assert.ok(walk(m.tiles[idx(Math.round(s.x), Math.round(s.y))]), `${x},${y}: a creature on open ground`);
    assert.equal(m.weather, generateRegion(seed, x, y).weather, 'no weather of its own: nothing more each frame');
    assert.equal(sectionRegion(seed, x, y, 37).type, REGIONS_V37.to, 'the section\'s region id names the hills');
  }
  for (const k of KINDS.filter((k) => k !== 'strataSpire')) assert.ok(kinds[k] > tiles * .015, `${k}: ${kinds[k]} of ${tiles}`);
  console.log(`  ${list.length} sections, ${tiles} tiles: ${pools} pool, ${spires} spires, ${caches} caches, ${high} tiles at level 3+`);
  assert.ok(pools > tiles * .015 && pools < tiles * .12, `${pools} pool tiles in ${tiles}`);
  assert.ok(spires >= list.length * 2 && caches >= 4, `${spires} spires, ${caches} caches`); assert.ok(high > tiles * .08, `${high} tiles at level 3+`);
  for (const k of KINDS) { assert.ok(ATLAS_TILE_COLORS[k], `${k} on the Atlas`); assert.ok(isLandscapeKind(k), k); assert.ok(!/sea|pit|hole|void|abyss|lava|magma|cinder|ember/i.test(k), `${k} is not read as a hazard by the Close View`); }
  for (const k of KINDS) { assert.equal(landscapeTileAnimated({ kind: k, landscape: 'strata' }), false, `${k}: drawn once into the ground cache`); assert.equal(closeViewHazardCode({ kind: k }), 0, `${k}: firm ground in the Close View`); }
  const ctx = new Proxy({}, { get: (_, k) => k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
  for (const { m } of list.filter((s) => s.m.strataSpires).slice(0, 4)) for (const t of m.tiles) if (t.landscape === 'strata') assert.equal(drawLandscapeTile(ctx, t, t.x, t.y, 32, m.tiles, W), true);
  // the Atlas: the bands are bright and apart; the section reads a warm dusty rose, near the region's own colour, apart from its neighbours
  for (let i = 0; i < STRATA_BANDS.length; i++) for (let j = i + 1; j < STRATA_BANDS.length; j++) assert.ok(dist(rgb(ATLAS_TILE_COLORS[STRATA_BANDS[i]]), rgb(ATLAS_TILE_COLORS[STRATA_BANDS[j]])) > 45, `${STRATA_BANDS[i]} and ${STRATA_BANDS[j]} read apart`);
  const full = list.map((s) => s.m).sort((a, b) => b.tiles.filter((t) => t.landscape === 'strata').length - a.tiles.filter((t) => t.landscape === 'strata').length)[0];
  const c = sectionAtlasColor(full), q = rgb(c); console.log(`  the fullest section on the Atlas: ${c}`);
  assert.ok(q[0] > q[1] + 15 && q[0] > q[2] + 15 && q[0] > 150, `${c}: the Atlas reads warm (red over green and blue)`);
  assert.ok(dist(q, rgb(REGION_GROUNDS.strata.atlas)) < 30, `${c}: near the region's own colour ${REGION_GROUNDS.strata.atlas}`);
  for (const [name, hex] of [['Pillar Lands', '#b9784c'], ['Dune Sea', '#d6b26e'], ['Savanna', '#c9a84a'], ['Reef Flats', '#e48f7a'], ['Amberwood', '#b8652a'], ['Oasis Ergs', REGION_GROUNDS.oasis.atlas], ['Magma Rivers', REGION_GROUNDS.magma.atlas], ['Lantern Wards', REGION_GROUNDS.wards.atlas], ['Petrified Wood', '#8d8a82']]) assert.ok(dist(q, rgb(hex)) > 25, `${c}: apart from the ${name}`);
});

// The solver: the real movement rules (landscape.ts canStep for the Wayfarer: walk level, jump one up, drop any height; lethal
// ground excluded; thin walls counted), searched both ways from the plaza.
function solve(m, from, reverse = false) {
  const go = new Uint8Array(1024), q = [idx(from.x, from.y)]; go[q[0]] = 1;
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i - x) / W; for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (nx < 0 || ny < 0 || nx >= W || ny >= W || go[j] || !walk(m.tiles[j])) continue;
    const [a, b] = reverse ? [j, i] : [i, j], ax = a % W, ay = (a - ax) / W, bx = b % W, by = (b - bx) / W;
    if (!canStep({ isPlayer: true, jumping: true }, m, W, ax, ay, bx, by)) continue; if (fallDamage((m.tiles[a].elev || 0) - (m.tiles[b].elev || 0), 100) === Infinity) continue; go[j] = 1; q.push(j); } }
  return go;
}
test('traversable (solver): no trap, every exit, cache and crown joins the plaza both ways, no drop kills, the spires never cut ground off', () => {
  let unOld = 0, unNew = 0, checked = 0, crowns = 0;
  for (const { seed, x, y } of sections().slice(0, 28)) {
    const m = make(x, y, 37, { coherence: 1 }, seed); cohereSection(m); assert.equal(trappedTiles(m, W, W, { x: 16, y: 16 }, true).length, 0, `${x},${y}: a trap`);
    const core = coherenceCore(m), ex = sectionExits(seed, x, y), go = solve(m, { x: 16, y: 16 }), back = solve(m, { x: 16, y: 16 }, true);
    for (const [ex_, ey] of [[ex.north, 0], [ex.south, 31], [0, ex.west], [31, ex.east]]) { const t = m.tiles[idx(ex_, ey)]; if (!walk(t)) continue; assert.ok(joinsCore(m, { x: ex_, y: ey }, core), `${x},${y}: exit ${ex_},${ey}`); assert.ok(go[idx(ex_, ey)], `${x},${y}: the solver reaches exit ${ex_},${ey}`); assert.ok(back[idx(ex_, ey)], `${x},${y}: from exit ${ex_},${ey} back to the plaza`); checked++; }
    for (const o of m.objects.filter((q) => String(q.id).startsWith('strata-cache'))) { assert.ok(joinsCore(m, o, core), `${x},${y}: the cache`); assert.ok(go[idx(o.x, o.y)] && back[idx(o.x, o.y)], 'to the cache and back'); }
    for (const t of m.tiles) if (t.landscape === 'strata' && !t.blocked && (t.elev || 0) >= 3 && go[idx(t.x, t.y)] && back[idx(t.x, t.y)]) crowns++;
    for (let i = 0; i < 1024; i++) if (go[i]) for (const [dx, dy] of N4) { const a = m.tiles[i], b = m.tiles[idx(a.x + dx, a.y + dy)]; if (b && walk(b) && a.landscape === 'strata') assert.ok((a.elev || 0) - (b.elev || 0) < 4, 'no fatal ledge'); }
    // with every spire lifted, the ground reached both ways is no larger than with them
    const plain = structuredClone(m); for (const t of plain.tiles) if (STRATA_BLOCKED.includes(t.kind)) { t.kind = 'strataRed'; t.blocked = false; }
    const pg = solve(plain, { x: 16, y: 16 }), pb = solve(plain, { x: 16, y: 16 }, true); for (let i = 0; i < 1024; i++) if (pg[i] && pb[i] && walk(m.tiles[i]) && !(go[i] && back[i])) assert.fail(`${x},${y}: ${i % 32},${i >> 5} cut off by a spire`);
    const old = make(x, y, 36, {}, seed), ra = reachableFromPlaza(old), rb = solve(m, { x: 16, y: 16 }); for (let i = 0; i < 1024; i++) { if (!ra[i] && walk(old.tiles[i])) unOld++; if (!rb[i] && walk(m.tiles[i])) unNew++; }
  }
  assert.ok(checked > 60, `${checked} exits`); assert.ok(crowns > 60, `${crowns} crown tiles reached both ways`);
  assert.ok(unNew <= unOld + 30, `walkable ground the plaza cannot reach: ${unNew} (version 36 on the same ground: ${unOld})`);
});

test('the real movement rules: a jump climbs each stratum, nothing slows the step, creatures still have room, the game lays the same land', () => {
  const hamlet = (x, y) => { const s = freshSave(); s.seed = SEED; const g = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld'); return (g.map.objects || []).some((o) => o.kind === 'shelterMerchant' || o.kind === 'villager'); };
  const { x, y, m } = sections().find(({ seed, m, x, y }) => seed === SEED && m.strataSpires && m.tiles.some((t) => t.kind === 'alkaliPool') && !hamlet(x, y));
  let up = 0; for (const a of m.tiles) for (const [dx, dy] of N4) { const b = m.tiles[idx(a.x + dx, a.y + dy)]; if (a.x + dx < 0 || a.x + dx > 31 || !walk(a) || !walk(b) || b.landscape !== 'strata' || (b.elev || 0) !== (a.elev || 0) + 1) continue;
    assert.ok(canStep({ isPlayer: true, jumping: true }, m, W, a.x, a.y, b.x, b.y), `${x},${y}: jump ${a.x},${a.y} -> ${b.x},${b.y}`); assert.equal(canStep({ isPlayer: true, jumping: false }, m, W, a.x, a.y, b.x, b.y), !!(a.slope || b.slope)); up++; }
  assert.ok(up > 20, `${up} steps up`);
  for (const k of KINDS) assert.equal(mireSpeed(k), 1, `${k}: full speed`);
  const s = freshSave(); s.seed = SEED; const g = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld');
  assert.ok(g.map.tiles.some((t) => t.kind === 'strataSpire') && g.map.tiles.some((t) => STRATA_BANDS.includes(t.kind)), 'the game lays the same hills');
  assert.ok((g.map.enemySpawns || []).length > 0, 'creatures still place'); for (const e of g.map.enemySpawns) assert.ok(walk(g.map.tiles[idx(Math.round(e.x), Math.round(e.y))]), 'on open ground');
  assert.equal(g.map.landscape.name, 'Painted Hills'); assert.equal(g.map.landscape.biome, 'strata', 'a clean region id for whatever later asks which land this is');
});

test('neighbours agree on their shared edge: the same exit, open and at ground level on both sides; the hills run on over the border', () => {
  let pair = null; for (let x = 40; x < 400 && !pair; x += 2) for (let y = 40; y < 400 && !pair; y += 3) if (sectionRegion(SEED, x, y, 37).type === 'strata' && sectionRegion(SEED, x + 1, y, 37).type === 'strata' && sectionRegion(SEED, x, y, 37).hold >= 1 && sectionRegion(SEED, x + 1, y, 37).id === sectionRegion(SEED, x, y, 37).id) pair = [x, y];
  assert.ok(pair); const [x, y] = pair, a = make(x, y, 37, { coherence: 1 }), b = make(x + 1, y, 37, { coherence: 1 }); cohereSection(a); cohereSection(b);
  const e = sectionExits(SEED, x, y).east; assert.equal(sectionExits(SEED, x + 1, y).west, e);
  const ta = a.tiles[idx(31, e)], tb = b.tiles[idx(0, e)]; assert.ok(walk(ta) && walk(tb)); assert.deepEqual([ta.elev || 0, tb.elev || 0], [0, 0]);
  assert.ok(joinsCore(a, { x: 31, y: e }) && joinsCore(b, { x: 0, y: e }));
  let n = 0, near = 0;
  for (let yy = 1; yy < 31; yy++) { const p = a.tiles[idx(31, yy)], q = b.tiles[idx(0, yy)]; if (!walk(p) || !walk(q)) continue; n++; if (Math.abs((p.elev || 0) - (q.elev || 0)) <= 1) near++; }
  assert.ok(n >= 1, `${n}`); assert.equal(near, n, 'no cliff opens where the border is open');
  let same = 0, band = 0; for (let yy = 0; yy < 32; yy++) { const p = strataAt(SEED, x * 32 + 31, y * 32 + yy), q = strataAt(SEED, x * 32 + 32, y * 32 + yy); if (Math.abs(p.level - q.level) <= 1) same++; if (p.level === q.level) band += p.kind === q.kind ? 1 : 0; }
  assert.ok(same >= 26, `${same} of 32 border rows agree on the height`);
});

test('deterministic: two fresh generations and two fresh game loads match; a hamlet keeps the colours but stays flat and firm', () => {
  for (const { seed, x, y, m } of sections().slice(0, 8)) assert.equal(fp(make(x, y, 37, {}, seed)), fp(m), `${x},${y}`);
  const { x, y } = sections()[1], load = () => { const s = freshSave(); s.seed = SEED; const g = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld'); return { g, s }; };
  const one = load(), two = load(); assert.equal(JSON.stringify(one.g.map.tiles), JSON.stringify(two.g.map.tiles)); assert.deepEqual(one.g.map.objects.map((o) => o.id), two.g.map.objects.map((o) => o.id));
  assert.equal(one.s.atlas[`${x},${y}`].landscapeVersion, 40); assert.ok(one.g.map.tiles.some((t) => t.landscape === 'strata'));
  assert.equal(one.s.schemaVersion ?? 14, 14);
  const h = make(x, y, 37, { hamlet: true }); assert.ok(h.tiles.some((t) => t.landscape === 'strata')); assert.ok(h.tiles.filter((t) => t.landscape === 'strata').every((t) => !t.elev && !t.blocked && t.kind !== 'alkaliPool'));
  assert.ok(!h.objects.some((o) => String(o.id).startsWith('strata-')));
});

test('older ground regenerates byte for byte: sections fingerprinted on main (deacda462, release 1265) before this change', () => {
  for (const [seed, v, x, y, hash] of PINS) assert.equal(fp(pinned(seed, x, y, v)), hash, `${seed} v${v} ${x},${y}`);
  const [seed, , x, y] = PINS[0]; assert.ok(!pinned(seed, x, y, 36).tiles.some((t) => t.landscape === 'strata') && make(x, y, 37, {}, seed).tiles.some((t) => t.landscape === 'strata'), 'the same ground first seen at 37 is painted hills');
});

test('in the game: ground first seen at version 36 keeps its version 36 ground; new ground pins 37', () => {
  const { x, y } = sections()[0], s = freshSave(); s.seed = SEED; s.atlas = { [`${x},${y}`]: { landscapeVersion: 36 } }; const g = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld');
  assert.equal(s.atlas[`${x},${y}`].landscapeVersion, 36); assert.ok(!g.map.tiles.some((t) => t.landscape === 'strata'), 'no painted hills on version 36 ground');
  const t = freshSave(); t.seed = SEED; const h = new Game(t, 0); h.rx = x; h.ry = y; h.loadArea('overworld'); assert.equal(t.atlas[`${x},${y}`].landscapeVersion, 40); assert.ok(h.map.tiles.some((q) => q.landscape === 'strata'));
});

test('Close View: a hot clear sky over a rust far line of hills; the wash reads as sand, the pools as water; spires stand up as rock', () => {
  assert.equal(OUTDOOR.skyOf.strata, 'painted'); const sky = OUTDOOR.skies.painted; assert.ok(sky);
  for (const k of Object.keys(OUTDOOR.skies.cold)) assert.ok(k in sky, `the sky has ${k}`);
  assert.ok(sky.zenith[2] > sky.zenith[0] + 80, 'a deep clear sky'); assert.ok(sky.ridge[0] > sky.ridge[2] + 50, 'a rust far line');
  const surface = (kind) => OUTDOOR.surfaces.find(([, re]) => re.test(kind))?.[0] || 'earth';
  assert.equal(surface('washSand'), 'sand'); for (const k of STRATA_BANDS) assert.equal(surface(k), 'earth', `${k}: clay`);
  assert.ok(OUTDOOR.waterKinds.test('alkaliPool')); for (const k of KINDS.filter((k) => k !== 'alkaliPool')) assert.ok(!OUTDOOR.waterKinds.test(k), k);
  const rule = OUTDOOR.outcrops.find((r) => r.test.test('strataSpire')); assert.equal(rule.mat, 0, 'rock, not crystal');
  const spire = outdoorOutcropHeight({ kind: 'strataSpire', x: 3, y: 4, elev: 3 }); assert.ok(spire >= 1.6 && spire <= 2.8, `${spire}`);
});

test('cost: generation only, within the cost of the Cloudfells on this machine; nothing per frame', () => {
  const pick = (type, v) => { const out = []; for (let x = 40; x < 600 && out.length < 12; x += 3) for (let y = 40; y < 600 && out.length < 12; y += 5) { const r = sectionRegion(SEED, x, y, v); if (r.type === type && r.hold >= .5) out.push([x, y]); } return out; };
  const time = (list, v) => { let best = Infinity; for (let k = 0; k < 2; k++) { let ms = 0; for (const [x, y] of list) { const m = generateRegion(SEED, x, y); const t0 = performance.now(); applyLandscape(m, SEED, x, y, { version: v }); ms += performance.now() - t0; } best = Math.min(best, ms / list.length); } return best; };
  const hills = pick('strata', 37), fells = pick('fells', 37); assert.ok(hills.length >= 10 && fells.length >= 10);
  time(hills, 37); const a = time(hills, 37), b = time(fells, 37), c = time(hills, 36);
  console.log(`  painted hills (v37) ${a.toFixed(1)} ms a section; cloudfells ${b.toFixed(1)} ms; the same ground at v36 ${c.toFixed(1)} ms`);
  assert.ok(a < b * 1.6 + 6, `painted hills ${a.toFixed(1)} ms vs cloudfells ${b.toFixed(1)} ms a section`);
});

// Fingerprints taken on main (deacda462, release 1265) before this change, with the fingerprint above: sections that are painted hills
// at version 37 seen at versions 36, 34, 28, 8 and 4, and other ground at 36: 27 of the 2,880 maps (versions 1-36) compared byte for byte
// against main for this change.
const PINS = [
  ['STRATA37', 36, 40, -230, '1195e73d350c2765'],
  ['STRATA37', 34, 43, -230, 'b9b94fb08f703f36'],
  ['STRATA37', 28, 46, 106, '9f0ae7324e8b0458'],
  ['STRATA37', 8, 49, -153, 'b57a864400d7081f'],
  ['STRATA37', 4, 55, -167, '9f5429f221fc8e72'],
  ['STRATA37', 36, 85, 155, 'fb8a32f707ef729c'],
  ['STRATA37', 36, -80, -70, '0817d2c1f55c92de'],
  ['STRATA37', 36, 19, 21, '74859fbf6d372041'],
  ['STRATA37', 36, -42, -28, '89fbe1e7b152a502'],
  ['AUDIT-A', 36, 40, 85, '7e5e43f23cbbe28c'],
  ['AUDIT-A', 34, 49, -27, 'bfd4a688da0a2af6'],
  ['AUDIT-A', 28, 52, -27, '18a4695c109164a7'],
  ['AUDIT-A', 8, 58, -272, 'cb9a29f3c18c6e64'],
  ['AUDIT-A', 4, 70, 106, '0189a60c1f4498f6'],
  ['AUDIT-A', 36, 76, -153, 'e9fec5a75226ff3d'],
  ['AUDIT-A', 36, -80, -70, '2b5f59384841a65d'],
  ['AUDIT-A', 36, 19, 21, '3a001a52a8d2fbc9'],
  ['AUDIT-A', 36, -42, -28, '1580daf9f0915e8b'],
  ['LUNA25', 36, 40, -279, '0e0039fd93da14b3'],
  ['LUNA25', 34, 52, -6, '9defa87e14733b38'],
  ['LUNA25', 28, 67, -251, '18accf1fbdfb2bda'],
  ['LUNA25', 8, 79, -76, '91ca8d192859cd34'],
  ['LUNA25', 4, 88, -237, 'dcc28ea017fd55d3'],
  ['LUNA25', 36, 94, 1, 'b75e1c941cdee9ec'],
  ['LUNA25', 36, -80, -70, 'ce72ac588177a0f4'],
  ['LUNA25', 36, 19, 21, 'c8e9c82977351059'],
  ['LUNA25', 36, -42, -28, '80251cb828c5d422'],
];
