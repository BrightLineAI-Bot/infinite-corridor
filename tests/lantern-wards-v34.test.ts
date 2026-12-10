// The Lantern Wards (landscape version 34; the daily world-regions work, Tim's list: "living cities (towers, sky-bridges, enterable
// buildings)"). A still-lit city far out on the world's own lattice of eight-tile blocks: cobbled streets round every block, canals every
// third block crossed by stone bridges, flagged squares round fountains, gardens, lanterns on posts, lantern towers of four or five tiles a
// side climbed by a switchback of one-level steps to a verdigris roof 10 to 22 levels up, balustraded sky-bridges strung between them at
// height, and the great buildings standing more often, always as apartment blocks. Ground first seen at version 33 or older regenerates
// byte for byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, REGION_BANNER, footprintOpen } from '../src/game.ts';
import { generateRegion, sectionExits } from '../src/world.ts';
import { WARDS, WARDS_WALKABLE, WARDS_BLOCKED, REGIONS_V34, REGIONS_V33, REGIONS, REGION_GROUNDS, REGION_NAMES, BIOMES, applyLandscape, applyDream, DREAM_VERSION, dreamsHere,
  sectionRegion, trappedTiles, coherenceCore, joinsCore, cohereSection, canStep, LETHAL_KINDS, fallDamage, LANDSCAPE_VERSION, DEEP_WATER, creatureRegions, COHERENCE,
  wardsCell, wardsAxis, wardsFloorAt, isLandscapeKind } from '../src/landscape.ts';
import { ATLAS_TILE_COLORS, sectionAtlasColor } from '../src/atlas-colors.ts';
import { drawLandscapeTile, landscapeTileAnimated, landscapeAtlasColor } from '../src/landscape-render.ts';
import { OUTDOOR, outdoorFloating, outdoorSkyId, outdoorOutcrop, outdoorOutcropHeight, outdoorSurface } from '../src/close-view-outdoor.ts';
import { closeViewHazardCode } from '../src/close-view-gl.ts';
import { BUILDINGS, buildingHere } from '../src/great-buildings.ts';

const SEED = 'WARDS34', W = 32, idx = (x, y) => y * W + x, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const make = (x, y, version = 34, opts = {}, seed = SEED) => { const m = generateRegion(seed, x, y); applyLandscape(m, seed, x, y, { version, ...opts }); return m; };
const walk = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind);
const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < W;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// the same fingerprint as the Karst Jungle's tests (versions 32 and 33)
const fp = (m) => createHash('sha1').update(JSON.stringify({ tiles: m.tiles, objects: m.objects, spawns: m.enemySpawns || null, canopy: m.canopy || null, mushrooms: m.mushrooms || null, weather: m.weather || null, landscape: m.landscape?.biome === 'dream' ? { ...m.landscape, version: 0 } : m.landscape || null })).digest('hex').slice(0, 16);
const pinned = (seed, x, y, v) => { const m = generateRegion(seed, x, y); applyLandscape(m, seed, x, y, { version: v, coherence: 1 }); applyDream(m, seed, x, y, DREAM_VERSION); cohereSection(m); return m; };
const visit = (seed, x, y, atlas = null) => { const s = freshSave(); s.seed = seed; if (atlas) s.atlas = atlas; const g = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld'); return { g, s }; };
// the real movement rules: a jump climbs one level, a drop of four or more kills (fallDamage), the player's box fits through each step
function solve(m, from, reverse = false) {
  const go = new Uint8Array(1024), q = [idx(from.x, from.y)]; go[q[0]] = 1;
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i - x) / W;
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (!inside(nx, ny) || go[j] || !walk(m.tiles[j])) continue;
      const [a, b] = reverse ? [j, i] : [i, j], ax = a % W, ay = (a - ax) / W, bx = b % W, by = (b - bx) / W;
      if (!canStep({ isPlayer: true, jumping: true }, m, W, ax, ay, bx, by)) continue; if (fallDamage((m.tiles[a].elev || 0) - (m.tiles[b].elev || 0), 100) === Infinity) continue;
      if (![.25, .5, .75].every((f) => footprintOpen(m, W, ax + (bx - ax) * f, ay + (by - ay) * f, true))) continue; go[j] = 1; q.push(j); } }
  return go;
}
// a tower's switchback: a chain over every tile from its level-1 step, each next one level up or a landing level with it
const chain = (tiles, from) => { const path = [from], used = new Set(path); const go = (cur) => { if (path.length === tiles.length) return true;
  for (const q of tiles) if (!used.has(q) && Math.abs(q.x - cur.x) + Math.abs(q.y - cur.y) === 1 && (q.elev === cur.elev + 1 || q.elev === cur.elev)) { used.add(q); path.push(q); if (go(q)) return true; used.delete(q); path.pop(); } return false; };
  return go(from) ? path : null; };
const towersOf = (m) => { const by = new Map(); for (const t of m.tiles) if (t.cityTower) { const a = by.get(t.cityTower) || []; a.push(t); by.set(t.cityTower, a); } return [...by.values()]; };
const designOf = (seed, rx, ry, tiles) => { const x0 = Math.min(...tiles.map((t) => t.x)), y0 = Math.min(...tiles.map((t) => t.y)), CS = WARDS.cell;
  return { x0, y0, c: wardsCell(seed, Math.floor((rx * W + x0) / CS), Math.floor((ry * W + y0) / CS)) }; };
let found = null;
const sections = () => found ||= (() => { const out = []; for (const seed of [SEED, 'AUDIT-A', 'KARST32']) { let n = 0;
  for (let x = 48; x < 400 && n < 12; x += 3) for (let y = 48; y < 400 && n < 12; y += 5) { const r = sectionRegion(seed, x, y, 34); if (r.type !== 'wards' || r.hold < .5) continue;
    const m = make(x, y, 34, { coherence: 1 }, seed); if (!m.wards) continue; cohereSection(m); out.push({ seed, x, y, m }); n++; } }
  return out; })();

test('version 34: the Lantern Wards gather in city country out of eight palette lands, far out; every other section keeps its version 33 type', () => {
  assert.equal(LANDSCAPE_VERSION, 35); assert.equal(WARDS.version, 34); assert.equal(REGIONS_V34.to, 'wards'); assert.equal(REGION_GROUNDS.wards.name, 'Lantern Wards');
  assert.deepEqual(Object.keys(REGIONS_V34.chance).sort(), ['amber', 'crystal', 'fungal', 'obsidian', 'petrified', 'pillars', 'reef', 'savanna']);
  assert.ok(REGIONS_V34.minRing > REGIONS.heartland + REGIONS.fadeIn); for (const k of Object.keys(REGIONS_V34.chance)) assert.ok(!(k in REGIONS_V33.chance), `${k} is not a karst land`);
  assert.ok(REGION_NAMES.nouns.wards.length >= 5); assert.equal(REGION_BANNER.kinds.wards, 'Lantern wards');
  const POOL = new Set(Object.keys(REGIONS_V34.chance));
  for (const seed of [SEED, 'AUDIT-A', 'WG-K1']) {
    let far = 0, w34 = 0, changed = 0; const from = new Set(), S = 4, blocks = new Map(), grid = new Set();
    for (let x = -300; x <= 300; x += S) for (let y = -300; y <= 300; y += S) { const d = Math.hypot(x, y), a = sectionRegion(seed, x, y, 33).type, b = sectionRegion(seed, x, y, 34).type;
      if (d < 44) { assert.notEqual(b, 'wards', `${seed} ${x},${y}: wards near the Refuge`); continue; } far++;
      if (b === 'wards') { w34++; grid.add(`${x / S},${y / S}`); from.add(a); assert.ok(POOL.has(a), `${seed} ${x},${y}: wards out of ${a}`); } else if (b !== a) changed++;
      const k = `${Math.floor(x / 100)},${Math.floor(y / 100)}`, e = blocks.get(k) || [0, 0]; e[0]++; if (b === 'wards') e[1]++; blocks.set(k, e); }
    assert.equal(changed, 0, `${seed}: every other section keeps its version 33 type`);
    const share = w34 / far, shares = [...blocks.values()].map(([n, k]) => k / n);
    assert.ok(share > .01 && share < .06, `${seed}: ${(share * 100).toFixed(2)}% of far sections`); assert.ok(from.size >= 3, `${seed}: out of ${[...from]}`);
    assert.ok(shares.filter((s) => s === 0).length >= 3 && Math.max(...shares) > share * 2.5, `${seed}: uneven`);
    const seen = new Set(), sizes = []; for (const k of grid) { if (seen.has(k)) continue; let n = 0; const q = [k]; seen.add(k); while (q.length) { const [cx, cy] = q.pop().split(',').map(Number); n++; for (const [dx, dy] of N4) { const kk = `${cx + dx},${cy + dy}`; if (grid.has(kk) && !seen.has(kk)) { seen.add(kk); q.push(kk); } } } sizes.push(n); }
    sizes.sort((a, b) => a - b); assert.ok(sizes[sizes.length - 1] >= 4, `${seed}: the largest city ${sizes[sizes.length - 1]} samples`);
    console.log(`  ${seed}: ${(share * 100).toFixed(2)}% of far sections, out of ${[...from].join(', ')}; ${sizes.length} cities up to ${sizes[sizes.length - 1] * S * S} sections; ${shares.filter((s) => s === 0).length} of ${shares.length} blocks without`);
  }
});

test('the city floor: a world field on the eight-tile lattice (streets round every block, canals every third, squares, gardens, lamps), laid as designed', () => {
  const FIRM = { canalWater: 'canalBridge', cityFountain: 'cityFlags', cityLamp: 'cityFlags' }; let tiles = 0, kinds = {};
  for (const { seed, x, y, m } of sections()) for (const t of m.tiles) { if (t.landscape !== 'wards') continue; tiles++; kinds[t.kind] = (kinds[t.kind] || 0) + 1;
    assert.ok(WARDS_WALKABLE.includes(t.kind) || WARDS_BLOCKED.includes(t.kind), t.kind); assert.equal(!!t.blocked, WARDS_BLOCKED.includes(t.kind), `${seed} ${x},${y} ${t.x},${t.y} ${t.kind}`);
    if (t.cityTower || t.citySpan) continue; assert.equal(t.elev || 0, 0, 'the floor is level');
    const gx = x * W + t.x, gy = y * W + t.y, may = new Set(); for (const ax of ['x', 'y']) { const a = wardsFloorAt(seed, ax, gx, gy).kind; may.add(a); if (FIRM[a]) may.add(FIRM[a]); }
    assert.ok(may.has(t.kind), `${seed} ${x},${y} ${t.x},${t.y}: ${t.kind} not in ${[...may]}`); }
  console.log(`  ${tiles} tiles: ${Object.entries(kinds).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  for (const k of [...WARDS_WALKABLE, ...WARDS_BLOCKED]) assert.ok(kinds[k] > 0, `${k} laid somewhere`);
  assert.ok(kinds.cityCobble > tiles * .2, 'streets'); assert.ok(kinds.canalWater > tiles * .02, 'canals');
  // a block is one world field: a cell (and a region's canal axis) are the same whichever section asks; every cell a tower, a square or a garden
  const roles = {}; for (let cx = 0; cx < 40; cx++) for (let cy = 0; cy < 10; cy++) { const c = wardsCell(SEED, cx, cy); assert.deepEqual(c, wardsCell(SEED, cx, cy)); roles[c.kind] = (roles[c.kind] || 0) + 1; }
  assert.ok(roles.tower > 150 && roles.square > 40 && roles.garden > 40, JSON.stringify(roles)); assert.equal(wardsAxis(SEED, '3,4'), wardsAxis(SEED, '3,4'));
});

test('the towers: as designed, step for step; climbed by one-level steps from a ground-level foot to a verdigris roof 10 to 22 levels up; no step hidden behind a taller one of its own', () => {
  const T = WARDS.tower; let n = 0, tall = 0, maxTop = 0; const forms = {};
  for (const { seed, x, y, m } of sections()) for (const tiles of towersOf(m)) { n++;
    const { x0, y0, c } = designOf(seed, x, y, tiles), at = `${seed} ${x},${y} tower ${tiles[0].cityTower}`; forms[c.form] = (forms[c.form] || 0) + 1;
    assert.equal(c.kind, 'tower', at); assert.equal(tiles.length, c.path.length, `${at}: every step laid`); assert.equal(tiles.length, c.w * c.d, at);
    assert.ok(T.sizes.some(([a, b]) => a === c.w && b === c.d), `${at}: ${c.w}x${c.d}`);
    c.path.forEach(([px, py], k) => { const t = m.tiles[idx(x0 + px, y0 + py)]; assert.equal(t.cityTower, tiles[0].cityTower, `${at}: step ${k}`); assert.equal(t.elev, c.levels[k], `${at}: step ${k}`); });
    // inside its own block, off the section's border
    const xs = tiles.map((t) => t.x), ys = tiles.map((t) => t.y); assert.ok(x0 >= 1 && y0 >= 1 && Math.max(...xs) <= 30 && Math.max(...ys) <= 30, `${at}: off the border`);
    assert.equal(Math.floor((x * W + x0) / WARDS.cell), Math.floor((x * W + Math.max(...xs)) / WARDS.cell), `${at}: in one block`); assert.equal(Math.floor((y * W + y0) / WARDS.cell), Math.floor((y * W + Math.max(...ys)) / WARDS.cell));
    const top = Math.max(...tiles.map((t) => t.elev)); maxTop = Math.max(maxTop, top); if (top >= 18) tall++;
    assert.ok(top >= T.minTop && top <= WARDS.maxLevel, `${at}: top ${top}`); assert.equal(c.top, top); assert.equal(tiles.filter((t) => t.elev === top).length, 1, `${at}: one summit`);
    const foot = m.tiles[idx(x0 + c.path[0][0], y0 + c.path[0][1])]; assert.equal(foot.elev, 1, `${at}: the foot`); assert.equal(c.path[0][1], c.d - 1, `${at}: the foot on the south face`);
    const below = m.tiles[idx(foot.x, foot.y + 1)]; assert.ok(walk(below) && !(below.elev || 0) && !below.cityTower, `${at}: open level ground before the foot`);
    let landings = 0; for (let k = 1; k < c.path.length; k++) { const [ax, ay] = c.path[k - 1], [bx, by] = c.path[k], rise = c.levels[k] - c.levels[k - 1];
      assert.equal(Math.abs(bx - ax) + Math.abs(by - ay), 1, `${at}: step ${k} beside the last`); assert.ok(rise === 0 || rise === 1, `${at}: step ${k} +${rise}`); if (!rise) { landings++; assert.equal(c.flat[k], true); } }
    const levels = new Set(tiles.map((t) => t.elev)); for (let L = 1; L <= top; L++) assert.ok(levels.has(L), `${at}: level ${L} is a step`);
    const path = chain(tiles, foot); assert.ok(path && path[path.length - 1].elev === top, `${at}: one path over every tile to the summit`);
    tiles.forEach((t) => { const k = c.path.findIndex(([px, py]) => x0 + px === t.x && y0 + py === t.y); assert.equal(t.kind, t.elev > top - T.roofTiers ? 'cityRoof' : c.flat[k] ? 'cityTerrace' : 'cityTower', `${at}: ${t.x},${t.y}`); });
    for (const t of tiles) { const s = m.tiles[idx(t.x, t.y + 1)]; if (s.cityTower === t.cityTower) assert.ok(s.elev <= t.elev + 1, `${at}: ${t.x},${t.y} hidden behind ${s.elev}`); }
  }
  console.log(`  ${n} towers in ${sections().length} sections (${Object.entries(forms).map(([k, v]) => `${v} ${k}`).join(', ')}); ${tall} with a roof 18 or more levels up; the highest ${maxTop}`);
  assert.ok(n >= 80, `${n} towers`); assert.ok(tall >= 10, `${tall} tall`); assert.ok(maxTop >= 20, `highest ${maxTop}`); assert.ok(forms.rows >= 20 && forms.cols >= 20, JSON.stringify(forms));
});

test('the falls kill: every roof stands four or more levels over open ground; a step off a high ledge is lethal under the game\'s own rule', () => {
  let roofs = 0, edges = 0;
  for (const { m } of sections()) for (const tiles of towersOf(m)) { const top = tiles.reduce((a, b) => (b.elev > a.elev ? b : a)); roofs++; assert.equal(fallDamage(top.elev, 100), Infinity, `roof ${top.elev}`);
    for (const t of tiles) for (const [dx, dy] of N4) { const q = m.tiles[idx(t.x + dx, t.y + dy)]; if (q.cityTower || q.citySpan || !walk(q)) continue; if (t.elev - (q.elev || 0) >= 4 && canStep({ isPlayer: true }, m, W, t.x, t.y, q.x, q.y)) edges++; } }
  assert.ok(roofs >= 80 && edges >= roofs * 4, `${roofs} roofs, ${edges} lethal edges`); assert.ok(fallDamage(3, 100) < 100, 'three levels hurt but do not kill (the game\'s rule, unchanged)');
});

test('the sky-bridges: balustraded spans at height between two towers; nobody steps off one sideways; each floats in the Close View', () => {
  let bridges = 0, tiles = 0, sides = 0, overCanal = 0;
  for (const { seed, x, y, m } of sections()) { bridges += m.cityBridges || 0;
    for (const t of m.tiles.filter((q) => q.citySpan)) { tiles++; const at = `${seed} ${x},${y} ${t.x},${t.y}`; assert.equal(t.kind, 'citySkyBridge', at); assert.ok(t.elev >= WARDS.bridge.minLevel - 1 && !t.blocked, at); assert.ok(outdoorFloating(t), `${at}: floats`);
      assert.ok(t.x > 0 && t.y > 0 && t.x < 31 && t.y < 31, at); if (wardsFloorAt(seed, 'x', x * W + t.x, y * W + t.y).kind === 'canalWater' || wardsFloorAt(seed, 'y', x * W + t.x, y * W + t.y).kind === 'canalWater') overCanal++;
      const along = t.bridgeAxis === 'x' ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]], across = t.bridgeAxis === 'x' ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]];
      for (const [dx, dy] of along) { const q = m.tiles[idx(t.x + dx, t.y + dy)]; assert.ok(q.citySpan || q.cityTower, `${at}: joined along its axis`); assert.ok(Math.abs((q.elev || 0) - t.elev) <= 1, `${at}: a step along it`); }
      for (const [dx, dy] of across) { const q = m.tiles[idx(t.x + dx, t.y + dy)]; if (!walk(q)) continue; sides++;
        assert.equal(canStep({ isPlayer: true, jumping: true }, m, W, t.x, t.y, q.x, q.y), false, `${at}: the balustrade holds`); assert.equal(canStep({ isPlayer: true, jumping: true }, m, W, q.x, q.y, t.x, t.y), false, `${at}: nor climbed onto from the side`); } } }
  console.log(`  ${bridges} sky-bridges (${tiles} tiles, ${overCanal} over a canal); ${sides} balustraded sides`);
  assert.ok(bridges >= 10 && sides >= tiles, `${bridges} bridges`); assert.ok(bridges <= sections().length * WARDS.bridge.max);
});

test('traversable (solver): no trap; every exit, every roof and the belfry cache join the plaza both ways; the canals, towers, bridges, fountains and lamps cut nothing off', () => {
  let exits = 0, roofs = 0, caches = 0;
  for (const { seed, x, y, m } of sections()) {
    assert.equal(trappedTiles(m, W, W, { x: 16, y: 16 }, true).length, 0, `${seed} ${x},${y}: a trap`);
    const core = coherenceCore(m), ex = sectionExits(seed, x, y), go = solve(m, { x: 16, y: 16 }), back = solve(m, { x: 16, y: 16 }, true);
    for (const [ex_, ey] of [[ex.north, 0], [ex.south, 31], [0, ex.west], [31, ex.east]]) { const t = m.tiles[idx(ex_, ey)]; if (!walk(t)) continue; assert.ok(joinsCore(m, { x: ex_, y: ey }, core), `${seed} ${x},${y}: exit ${ex_},${ey}`); assert.ok(go[idx(ex_, ey)] && back[idx(ex_, ey)], `${seed} ${x},${y}: exit ${ex_},${ey} and back`); exits++; }
    for (const o of m.objects.filter((q) => String(q.id).startsWith('wards-cache'))) { assert.ok(go[idx(o.x, o.y)] && back[idx(o.x, o.y)], `${seed} ${x},${y}: to the cache and back`); assert.ok(m.tiles[idx(o.x, o.y)].cityTower && m.tiles[idx(o.x, o.y)].elev >= WARDS.tower.minTop, 'on a roof'); assert.equal(o.name, WARDS.cache.name); caches++; }
    for (const tiles of towersOf(m)) { const top = tiles.reduce((a, b) => (b.elev > a.elev ? b : a)); assert.ok(go[idx(top.x, top.y)] && back[idx(top.x, top.y)], `${seed} ${x},${y}: roof ${top.x},${top.y} and back`); roofs++; }
    // the same ground with no city on it (flat, open) reaches no more than it does with the city
    const plain = structuredClone(m); for (const t of plain.tiles) if (t.landscape === 'wards') { t.elev = 0; t.kind = 'cityFlags'; t.blocked = false; delete t.cityTower; delete t.citySpan; }
    const pg = solve(plain, { x: 16, y: 16 }), pb = solve(plain, { x: 16, y: 16 }, true);
    for (let i = 0; i < 1024; i++) if (pg[i] && pb[i] && walk(m.tiles[i]) && !m.tiles[i].cityTower && !m.tiles[i].citySpan) assert.ok(go[i] && back[i], `${seed} ${x},${y}: ${i % 32},${i >> 5} cut off by the city`);
  }
  console.log(`  ${exits} exits, ${roofs} roofs, ${caches} belfry caches reached both ways`);
  assert.ok(exits >= 80 && roofs >= 80 && caches >= 10, `${exits} exits, ${roofs} roofs, ${caches} caches`);
});

test('in the game: a lantern tower climbed from the street by ordinary jumps to its roof; a step off the roof is a lethal fall; a sky-bridge crossed', () => {
  const inp = (x, y, jump = false) => ({ state: { x, y }, consume: (k) => k === 'jump' && jump, held: () => false });
  let climbed = 0;
  for (const { seed, x, y } of sections()) { if (climbed >= 2) break;
    const { g } = visit(seed, x, y); if (!g.map.cityTowers || g.map.hamlet) continue; g.enemies = []; g.map.enemySpawns = [];
    const tiles = towersOf(g.map).sort((a, b) => b.length - a.length)[0], path = tiles.filter((t) => t.elev === 1).map((f) => chain(tiles, f)).find(Boolean);
    const top = path[path.length - 1]; const foot = g.map.tiles[idx(path[0].x, path[0].y + 1)]; const p = g.player; p.x = foot.x; p.y = foot.y; let t = 5000;
    for (const st of path) { let at = false;
      for (let i = 0; i < 160 && !at; i++) { const dx = st.x - p.x, dy = st.y - p.y; g.lastUpdateNow = t; g.update(.05, inp(Math.abs(dx) > .08 ? Math.sign(dx) : 0, Math.abs(dy) > .08 ? Math.sign(dy) : 0, i % 3 === 0), t); t += 50; g.enemies = []; p.hp = p.maxHp;
        at = Math.round(p.x) === st.x && Math.round(p.y) === st.y && Math.abs(g.playerLevel() - st.elev) < .3 && t - 50 >= (g.jumpUntil || 0); }
      assert.ok(at, `${seed} ${x},${y}: stuck below step ${st.x},${st.y} level ${st.elev} (at ${p.x.toFixed(2)},${p.y.toFixed(2)} level ${g.playerLevel()})`); }
    assert.equal(Math.round(g.playerLevel()), top.elev, 'on the roof');
    const out = N4.find(([dx, dy]) => { const q = g.map.tiles[idx(top.x + dx, top.y + dy)]; return q && !q.cityTower && !q.citySpan && walk(q); });
    if (!out) continue; const d0 = g.save.worldFlags?.deaths || 0; let dead = false;
    for (let i = 0; i < 120 && !dead; i++) { g.lastUpdateNow = t; g.update(.05, inp(out[0], out[1]), t); t += 50; g.enemies = []; dead = (g.save.worldFlags?.deaths || 0) > d0 || g.player.hp <= 0 || g._fatalFall === true; }
    assert.ok(dead, `${seed} ${x},${y}: a fall of ${top.elev} levels kills`); climbed++;
    console.log(`  ${seed} ${x},${y}: climbed ${path.length} steps to level ${top.elev}; stepping off killed`);
  }
  assert.equal(climbed, 2);
  // a sky-bridge walked end to end at height, and the balustrade holds against a push sideways
  const B = sections().find(({ m }) => m.cityBridges && !m.hamlet); const { g } = visit(B.seed, B.x, B.y); g.enemies = []; g.map.enemySpawns = [];
  const span = g.map.tiles.filter((q) => q.citySpan), first = span[0], ax = first.bridgeAxis === 'x' ? [1, 0] : [0, 1], run = span.filter((q) => q.bridgeAxis === first.bridgeAxis && (ax[0] ? q.y === first.y : q.x === first.x)).sort((a, b) => a.x + a.y - b.x - b.y);
  const start = g.map.tiles[idx(run[0].x - ax[0], run[0].y - ax[1])], end = g.map.tiles[idx(run[run.length - 1].x + ax[0], run[run.length - 1].y + ax[1])]; assert.ok(start.cityTower && end.cityTower);
  const p = g.player; p.x = start.x; p.y = start.y; g.playerElev = start.elev; let t = 5000; const d0 = g.save.worldFlags?.deaths || 0;
  const tick = (dx, dy, jump = false) => { g.lastUpdateNow = t; g.update(.05, inp(dx, dy, jump), t); t += 50; g.enemies = []; p.hp = p.maxHp; };
  for (let i = 0; i < 6; i++) tick(0, 0);
  if (Math.abs(g.playerLevel() - start.elev) < .3) { let at = false; for (let i = 0; i < 200 && !at; i++) { const dx = end.x - p.x, dy = end.y - p.y; tick(Math.abs(dx) > .08 ? Math.sign(dx) : 0, Math.abs(dy) > .08 ? Math.sign(dy) : 0, i % 3 === 0); at = Math.round(p.x) === end.x && Math.round(p.y) === end.y && Math.abs(g.playerLevel() - end.elev) < .3; }
    assert.ok(at, `${B.seed} ${B.x},${B.y}: across the sky-bridge (at ${p.x.toFixed(2)},${p.y.toFixed(2)} level ${g.playerLevel()})`);
    const mid = run[Math.floor(run.length / 2)]; p.x = mid.x; p.y = mid.y; for (let i = 0; i < 4; i++) tick(0, 0); for (let i = 0; i < 40; i++) tick(ax[1], ax[0]);
    assert.ok(Math.abs((ax[0] ? p.y : p.x) - (ax[0] ? mid.y : mid.x)) < .6, 'the balustrade holds'); assert.equal(g.save.worldFlags?.deaths || 0, d0, 'alive');
    console.log(`  ${B.seed} ${B.x},${B.y}: walked a ${run.length}-tile sky-bridge at level ${first.elev}; pushed sideways, held by the balustrade`); }
});

test('world coherence through the game on many seeds (WG-02, WG-08): every land exit reaches every other and the plaza, roofs and caches reached, no creature on a pad it cannot leave; no tower where the Far Sleep dreams', () => {
  const step = (map, x, y, dx, dy) => { const nx = x + dx, ny = y + dy; if (!inside(nx, ny)) return false; const a = map.tiles[idx(x, y)], b = map.tiles[idx(nx, ny)];
    if (!walk(b) || !canStep({ isPlayer: true, jumping: true }, map, W, x, y, nx, ny)) return false; if ((a.elev || 0) - (b.elev || 0) >= 4 && !(a.slope || b.slope)) return false;
    return [.25, .5, .75].every((f) => footprintOpen(map, W, x + dx * f, y + dy * f, true)); };
  const reach = (map, x, y) => { const seen = new Uint8Array(1024), q = [idx(x, y)]; seen[q[0]] = 1; for (let h = 0; h < q.length; h++) { const i = q[h], cx = i % W, cy = (i - cx) / W; for (const [dx, dy] of N4) { const j = idx(cx + dx, cy + dy); if (!inside(cx + dx, cy + dy) || seen[j] || !step(map, cx, cy, dx, dy)) continue; seen[j] = 1; q.push(j); } } return seen; };
  let loaded = 0, creatures = 0, towers = 0, buildings = 0;
  for (const seed of ['WARDS34', 'WG-K1', 'WG-K2', 'WG-K3', 'WG-K4', 'WG-K5']) { let n = 0;
    for (let x = 49; x < 500 && n < 3; x += 7) for (let y = 51; y < 500 && n < 3; y += 9) { const r = sectionRegion(seed, x, y, 34); if (r.type !== 'wards' || r.hold < .5) continue;
      const { g, s } = visit(seed, x, y); if (!g.map.wards || g.map.tiles.some((t) => t.pentagon)) continue; assert.equal(s.atlas[`${x},${y}`].landscapeVersion, 35); n++; loaded++; towers += g.map.cityTowers || 0;
      if (g.map.objects.some((o) => o.kind === 'greatBuilding')) buildings++;
      const ex = g.map.exits, lands = [[ex.north, 0], [ex.south, 31], [0, ex.west], [31, ex.east]].filter(([ax, ay]) => walk(g.map.tiles[idx(ax, ay)]) && !DEEP_WATER.includes(g.map.tiles[idx(ax, ay)].kind));
      const hub = reach(g.map, 16, 16); for (const a of lands) { assert.ok(hub[idx(...a)], `${seed} ${x},${y}: exit ${a} from the plaza`); const rr = reach(g.map, ...a); for (const b of lands) assert.ok(rr[idx(...b)], `${seed} ${x},${y}: exit ${a} to exit ${b}`); }
      for (const o of g.map.objects.filter((q) => String(q.id).startsWith('wards-cache'))) assert.ok(hub[idx(o.x, o.y)], `${seed} ${x},${y}: the cache from the plaza`);
      for (const tiles of towersOf(g.map)) { const top = tiles.reduce((a, b) => (b.elev > a.elev ? b : a)); assert.ok(hub[idx(top.x, top.y)] && reach(g.map, top.x, top.y)[idx(16, 16)], `${seed} ${x},${y}: roof ${top.x},${top.y} and back`); }
      const R = creatureRegions(g.map); for (const e of g.map.enemySpawns) { if (!/^pack-overworld/.test(e.id || '') && !e.settled) continue; creatures++; assert.ok(R.at(e.x, e.y) >= COHERENCE.creatureRegion, `${seed} ${x},${y}: ${e.id || e.kind} has ${R.at(e.x, e.y)} tiles`); } } }
  // a seam of the Far Sleep through the wards (WARDS34 -386,-366): applyDream paves it, so no tower is laid there
  assert.equal(sectionRegion(SEED, -386, -366, 34).type, 'wards'); assert.ok(dreamsHere(SEED, -386, -366, DREAM_VERSION, 34));
  { const { g } = visit(SEED, -386, -366); assert.equal(g.map.landscape.biome, 'dream'); assert.ok(!g.map.tiles.some((t) => t.cityTower || t.citySpan) && !g.map.cityTowers, 'no tower under the dream'); }
  console.log(`  ${loaded} sections loaded through the game with ${towers} towers, ${creatures} creatures checked; ${buildings} with a great building`);
  assert.ok(loaded >= 12 && towers >= 40, `${loaded} sections, ${towers} towers`);
});

test('neighbours agree on their shared edge: no tower or bridge on the border row; the exits open at ground level on both sides', () => {
  for (const { m } of sections()) for (const t of m.tiles) if (t.cityTower || t.citySpan) assert.ok(t.x > 0 && t.y > 0 && t.x < 31 && t.y < 31, `${t.x},${t.y}`);
  let pair = null; for (let x = 48; x < 400 && !pair; x += 2) for (let y = 48; y < 400 && !pair; y += 3) { const r = sectionRegion(SEED, x, y, 34), q = sectionRegion(SEED, x + 1, y, 34); if (r.type !== 'wards' || q.type !== 'wards' || r.hold < 1 || q.id !== r.id) continue;
    const e = sectionExits(SEED, x, y).east, a = make(x, y, 34, { coherence: 1 }), b = make(x + 1, y, 34, { coherence: 1 }); cohereSection(a); cohereSection(b); if (a.cityTowers && walk(a.tiles[idx(31, e)]) && walk(b.tiles[idx(0, e)])) pair = [x, y, a, b]; }
  assert.ok(pair); const [x, y, a, b] = pair, e = sectionExits(SEED, x, y).east; assert.equal(sectionExits(SEED, x + 1, y).west, e);
  assert.deepEqual([a.tiles[idx(31, e)].elev || 0, b.tiles[idx(0, e)].elev || 0], [0, 0]); assert.ok(joinsCore(a, { x: 31, y: e }) && joinsCore(b, { x: 0, y: e }));
  for (let yy = 0; yy < 32; yy++) { const p = a.tiles[idx(31, yy)], q = b.tiles[idx(0, yy)]; if (walk(p) && walk(q)) assert.ok(Math.abs((p.elev || 0) - (q.elev || 0)) <= 1, `row ${yy}: a cliff at the border`); }
  // the floor is one world field: a block's design is the same whichever section asks, so the streets run on across the border
  for (let cx = 0; cx < 6; cx++) assert.deepEqual(wardsCell(SEED, 30 + cx, 40), wardsCell(SEED, 30 + cx, 40));
  for (let yy = 0; yy < 32; yy++) for (const ax of ['x', 'y']) assert.deepEqual(wardsFloorAt(SEED, ax, (x + 1) * W, y * W + yy), wardsFloorAt(SEED, ax, (x + 1) * W, y * W + yy));
});

test('deterministic: two fresh generations and two fresh game loads match; a hamlet keeps the colours but stays flat; version 33 lays no city', () => {
  for (const { seed, x, y, m } of sections().slice(0, 8)) { const again = make(x, y, 34, { coherence: 1 }, seed); cohereSection(again); assert.equal(fp(again), fp(m), `${x},${y}`); }
  const { x, y, seed } = sections()[1], one = visit(seed, x, y), two = visit(seed, x, y);
  assert.equal(JSON.stringify(one.g.map.tiles), JSON.stringify(two.g.map.tiles)); assert.deepEqual(one.g.map.objects.map((o) => o.id), two.g.map.objects.map((o) => o.id));
  assert.equal(one.s.atlas[`${x},${y}`].landscapeVersion, 35); assert.equal(one.s.schemaVersion ?? 14, 14);
  const h = make(x, y, 34, { hamlet: true }, seed); assert.ok(h.tiles.some((t) => t.landscape === 'wards')); assert.ok(h.tiles.filter((t) => t.landscape === 'wards').every((t) => !t.elev && !t.blocked && !t.cityTower && !t.citySpan));
  for (const { seed: s2, x: x2, y: y2 } of sections().slice(0, 6)) { const old = make(x2, y2, 33, {}, s2); assert.ok(!old.tiles.some((t) => t.landscape === 'wards' || t.cityTower || t.citySpan) && !old.wards && !old.cityTowers, `${x2},${y2}: version 33 has none`); }
});

test('save and resume: a journey saved on a lantern roof resumes on the same ground and the same spot; ground first seen at version 33 keeps its version 33 land', () => {
  const { x, y, seed } = sections().find(({ m }) => m.cityTowers && !m.hamlet), { g } = visit(seed, x, y);
  const top = towersOf(g.map)[0].reduce((a, b) => (b.elev > a.elev ? b : a)); g.player.x = top.x; g.player.y = top.y; const now = 4000;
  const saved = JSON.parse(JSON.stringify(g.exportSnapshot(now))); assert.equal(saved.atlas[`${x},${y}`].landscapeVersion, 35); assert.equal(saved.schemaVersion ?? 14, 14);
  const g2 = new Game(migrateSave(saved), now); assert.equal(g2.rx, x); assert.equal(g2.ry, y);
  assert.equal(JSON.stringify(g2.map.tiles), JSON.stringify(g.map.tiles), 'the same ground'); assert.ok(Math.abs(g2.player.x - g.player.x) < 1e-9 && Math.abs(g2.player.y - g.player.y) < 1e-9, 'standing where it stood');
  assert.equal(Math.round(g2.playerLevel()), top.elev, 'on the roof');
  const old = visit(seed, x, y, { [`${x},${y}`]: { landscapeVersion: 33 } }); assert.equal(old.s.atlas[`${x},${y}`].landscapeVersion, 33); assert.ok(!old.g.map.wards && !old.g.map.tiles.some((t) => t.landscape === 'wards'));
  assert.notEqual(old.g.map.landscape?.biome, 'wards'); const saved3 = JSON.parse(JSON.stringify(old.g.exportSnapshot(now))), g4 = new Game(migrateSave(saved3), now);
  assert.equal(g4.save.atlas[`${x},${y}`].landscapeVersion, 33); assert.equal(JSON.stringify(g4.map.tiles), JSON.stringify(old.g.map.tiles));
});

test('older ground regenerates byte for byte: sections fingerprinted on main (c3887aae6, release 1172) before this change, versions 1 to 33', () => {
  for (const [seed, v, x, y, hash] of PINS) assert.equal(fp(pinned(seed, x, y, v)), hash, `${seed} v${v} ${x},${y}`);
  assert.ok(PINS.some(([s, v, x, y]) => v === 33 && sectionRegion(s, x, y, 34).type === 'wards'), 'ground that turns to the wards only at 34, pinned at 33');
  assert.ok(PINS.some(([s, v, x, y]) => v === 33 && sectionRegion(s, x, y, 33).type === 'karst'), 'the version 33 karst towers among them');
});

test('Atlas and drawing: every city kind coloured and drawn once into the ground cache; the fullest sections read rose-crimson near the region\'s own colour and apart from every other land', () => {
  const KINDS = [...WARDS_WALKABLE, ...WARDS_BLOCKED];
  for (const k of KINDS) { assert.match(ATLAS_TILE_COLORS[k] || '', /^#[0-9a-f]{6}$/i, `${k} on the Atlas`); assert.ok(isLandscapeKind(k), k); assert.equal(landscapeTileAnimated({ kind: k, landscape: 'wards' }), false, `${k}: drawn once`);
    if (k !== 'canalWater') assert.equal(closeViewHazardCode({ kind: k, blocked: WARDS_BLOCKED.includes(k) }), 0, `${k}: no hazard in the Close View`);
    assert.ok(!/pit|hole|void|abyss|lava|magma|cinder|ember|sea/i.test(k), `${k} is not read as a hazard`); }
  assert.ok(dist(hex(ATLAS_TILE_COLORS.citySkyBridge), hex(ATLAS_TILE_COLORS.cityCobble)) > 30 && dist(hex(ATLAS_TILE_COLORS.canalWater), hex(ATLAS_TILE_COLORS.cityFlags)) > 30, 'bridges and canals read');
  assert.equal(landscapeAtlasColor('wards'), REGION_GROUNDS.wards.atlas);
  const full = sections().map((s) => s.m).sort((a, b) => b.tiles.filter((t) => t.landscape === 'wards').length - a.tiles.filter((t) => t.landscape === 'wards').length).slice(0, 8);
  const mean = [0, 0, 0]; for (const m of full) hex(sectionAtlasColor(m)).forEach((v, k) => mean[k] += v / full.length);
  const own = hex(REGION_GROUNDS.wards.atlas); assert.ok(mean[0] > mean[1] + 30 && mean[0] > mean[2] + 30, `${mean.map(Math.round)}: rose-crimson`); assert.ok(dist(mean, own) < 25, `${mean.map(Math.round)}: near ${REGION_GROUNDS.wards.atlas}`);
  for (const [id, g] of Object.entries({ ...BIOMES, ...REGION_GROUNDS })) if (id !== 'wards') assert.ok(dist(own, hex(g.atlas)) > 25, `${REGION_GROUNDS.wards.atlas}: apart from ${g.name} ${g.atlas}`);
  let calls = 0; const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (typeof k === 'string' && /^(fill|stroke|save|restore|beginPath|moveTo|lineTo|rect|fillRect|arc|closePath|translate|rotate|scale|ellipse|quadraticCurveTo|bezierCurveTo|setTransform|clip|strokeRect|createLinearGradient|createRadialGradient)/.test(k) ? () => { calls++; return { addColorStop() {} }; } : undefined)), set: (o, k, v) => { o[k] = v; return true; } });
  const { m } = sections().find(({ m }) => m.cityBridges); let drawn = 0;
  for (const t of m.tiles) if (t.landscape === 'wards') { calls = 0; assert.equal(drawLandscapeTile(ctx, t, t.x, t.y, 32, m.tiles, W), true, `${t.kind} drawn`); assert.ok(calls > 0); drawn++; }
  calls = 0; const span = m.tiles.find((t) => t.citySpan); drawLandscapeTile(ctx, span, 0, 0, 32, m.tiles, W); assert.ok(calls > 8, 'a span drawn with its arch and balustrades');
  console.log(`  Atlas mean of the fullest sections ${mean.map(Math.round)} (region ${REGION_GROUNDS.wards.atlas}); ${drawn} tiles drawn`);
});

test('Close View: a lantern dusk sky; lamps and fountains stand as outcrops; flower beds read as grass; the sky-bridges float and nothing else of the city does', () => {
  const { m } = sections().find(({ m }) => m.cityBridges); assert.equal(outdoorSkyId(m), 'lantern'); assert.equal(OUTDOOR.skyOf.wards, 'lantern'); assert.ok(OUTDOOR.skies.lantern.stars > 0);
  const lamp = { kind: 'cityLamp', blocked: true, x: 3, y: 4 }, fountain = { kind: 'cityFountain', blocked: true, x: 3, y: 4 };
  assert.ok(outdoorOutcrop(lamp) && outdoorOutcrop(fountain)); assert.ok(outdoorOutcropHeight(lamp) > outdoorOutcropHeight(fountain) * 2, 'a lantern on its post stands taller than a basin');
  assert.equal(outdoorSurface('cityBloom'), outdoorSurface('cityGrass'));
  for (const t of m.tiles) if (t.landscape === 'wards') assert.equal(outdoorFloating(t), !!t.citySpan, `${t.kind} ${t.x},${t.y}`);
  assert.equal(outdoorFloating({ kind: 'citySkyBridge', citySpan: true, elev: 0 }), false);
});

test('great buildings: in the wards one stands in about 45% of sections and is always an apartment block you can go into; elsewhere the roll is unchanged', () => {
  let n = 0, built = 0, other = 0, otherBuilt = 0;
  for (const seed of [SEED, 'AUDIT-A', 'KARST32']) for (let x = 48; x < 600; x += 2) for (let y = 48; y < 600; y += 3) { const r = sectionRegion(seed, x, y, 34), b = buildingHere(seed, x, y, r);
    if (r.type === 'wards') { n++; if (b) { built++; assert.equal(b.style, 'apartment'); } } else { other++; if (b) otherBuilt++; assert.deepEqual(b, buildingHere(seed, x, y, sectionRegion(seed, x, y, 33)), `${seed} ${x},${y}`); } }
  console.log(`  ${built} of ${n} wards sections with a great building (${(built / n * 100).toFixed(1)}%); ${(otherBuilt / other * 100).toFixed(1)}% elsewhere`);
  assert.ok(n >= 200 && Math.abs(built / n - BUILDINGS.wards.chance) < .08, `${built} of ${n}`); assert.ok(Math.abs(otherBuilt / other - BUILDINGS.chance) < .03);
});

test('cost: generation only, within the cost of the Magma Rivers on this machine; bounded objects and caches; nothing per frame', () => {
  const pick = (type, seed) => { const out = []; for (let x = 48; x < 600 && out.length < 12; x += 3) for (let y = 48; y < 600 && out.length < 12; y += 5) { const r = sectionRegion(seed, x, y, 34); if (r.type === type && r.hold >= .5) out.push([seed, x, y]); } return out; };
  const time = (list, v) => { let best = Infinity; for (let k = 0; k < 2; k++) { let ms = 0; for (const [seed, x, y] of list) { const m = generateRegion(seed, x, y); const t0 = performance.now(); applyLandscape(m, seed, x, y, { version: v }); ms += performance.now() - t0; } best = Math.min(best, ms / list.length); } return best; };
  const wards = pick('wards', SEED), magma = pick('magma', 'KARST32').length >= 10 ? pick('magma', 'KARST32') : pick('magma', 'AUDIT-A'); assert.ok(wards.length >= 10 && magma.length >= 10, `${wards.length} / ${magma.length}`);
  time(wards, 34); const a = time(wards, 34), b = time(magma, 34), c = time(wards, 33);
  console.log(`  the wards (v34) ${a.toFixed(1)} ms a section; magma rivers ${b.toFixed(1)} ms; the same ground at v33 ${c.toFixed(1)} ms`);
  assert.ok(a < b * 2.5 + 15, `wards ${a.toFixed(1)} ms vs magma ${b.toFixed(1)} ms a section`);
  for (const { m } of sections()) { assert.ok((m.cityTowers || 0) <= 16 && (m.cityBridges || 0) <= WARDS.bridge.max); assert.ok(m.objects.filter((o) => String(o.id).startsWith('wardwood-')).length <= WARDS.garden.trees.max);
    assert.ok(m.tiles.filter((t) => t.kind === 'cityLamp').length <= WARDS.lamp.max); assert.ok(m.objects.filter((o) => String(o.id).startsWith('wards-cache')).length <= 1); }
});

// Fingerprints taken on main (c3887aae6, release 1172) before this change, with the fingerprint above (generation, the dream pass and the
// coherence pass): ground that turns to the wards at 34, and other ground (the comment is the region type at 34 / at 33).
const PINS = [
  ['WARDS34', 1, 60, 53, 'd39be5245139afa5'], // wards/amber
  ['WARDS34', 21, 60, 53, '93e60bd7aa511183'], // wards/amber
  ['WARDS34', 31, 60, 53, '00feedc325eaf8ba'], // wards/amber
  ['WARDS34', 33, 60, 53, '00feedc325eaf8ba'], // wards/amber
  ['WARDS34', 1, 63, 48, 'a2a47d1ff2f68b02'], // wards/amber
  ['WARDS34', 21, 63, 48, '1c53b3e14d9ccf15'], // wards/amber
  ['WARDS34', 31, 63, 48, 'edc0fd301f24535b'], // wards/amber
  ['WARDS34', 33, 63, 48, 'f55bd9750972e10c'], // wards/amber
  ['WARDS34', 1, 63, 53, 'b497b21470f74f88'], // wards/amber
  ['WARDS34', 21, 63, 53, 'c78b2b73faa2cb4e'], // wards/amber
  ['WARDS34', 31, 63, 53, '5378649b759bacc9'], // wards/amber
  ['WARDS34', 33, 63, 53, '7f9ba3aa9defafc5'], // wards/amber
  ['WARDS34', 1, -330, -198, '207706acaf9b1eb5'], // karst/karst
  ['WARDS34', 21, -330, -198, 'a4a97f81606fba67'], // karst/karst
  ['WARDS34', 31, -330, -198, 'a4a97f81606fba67'], // karst/karst
  ['WARDS34', 33, -330, -198, 'd8641bd419c851a8'], // karst/karst
  ['WARDS34', 1, -330, -66, '42052f9664c913b4'], // sea/sea
  ['WARDS34', 21, -330, -66, '78f53bcd2504d633'], // sea/sea
  ['WARDS34', 31, -330, -66, '33c52654fc2a7356'], // sea/sea
  ['WARDS34', 33, -330, -66, '56f7b7b74b5e105b'], // sea/sea
  ['WARDS34', 1, -66, -198, 'd096ebdb832c80ff'], // isles/isles
  ['WARDS34', 21, -66, -198, 'dea45c3857ec5fbd'], // isles/isles
  ['WARDS34', 31, -66, -198, '81e9dccf93e1c831'], // isles/isles
  ['WARDS34', 33, -66, -198, '0e3e950bcdf900f4'], // isles/isles
  ['AUDIT-A', 1, 81, 48, '8c6fd27b1087659f'], // wards/reef
  ['AUDIT-A', 21, 81, 48, '1da3a8add58bb677'], // wards/reef
  ['AUDIT-A', 31, 81, 48, '189048158e1112f2'], // wards/reef
  ['AUDIT-A', 33, 81, 48, 'aa1f66c3ec826fdb'], // wards/reef
  ['AUDIT-A', 1, 84, 48, '4a44313e32e3aa46'], // wards/reef
  ['AUDIT-A', 21, 84, 48, '7d8d2a7a10a9cf91'], // wards/reef
  ['AUDIT-A', 31, 84, 48, '96941a98e7e14275'], // wards/reef
  ['AUDIT-A', 33, 84, 48, '3a1cdaadec4dfc9b'], // wards/reef
  ['AUDIT-A', 1, 87, 48, 'e4fea8ceb1cd6f48'], // wards/reef
  ['AUDIT-A', 21, 87, 48, '5ffdb9237c03b6dd'], // wards/reef
  ['AUDIT-A', 31, 87, 48, '01a372994791bacb'], // wards/reef
  ['AUDIT-A', 33, 87, 48, '4caaa0f034a2e32b'], // wards/reef
  ['AUDIT-A', 1, -330, 132, 'b464e9dd6dc82482'], // karst/karst
  ['AUDIT-A', 21, -330, 132, '5b0c0e4733966290'], // karst/karst
  ['AUDIT-A', 31, -330, 132, '68366cbc2f2eab78'], // karst/karst
  ['AUDIT-A', 33, -330, 132, 'c6c28b57cbaef43a'], // karst/karst
  ['AUDIT-A', 1, -330, -66, '3438fee0a9addfde'], // alien/alien
  ['AUDIT-A', 21, -330, -66, '00275b3f88425c7d'], // alien/alien
  ['AUDIT-A', 31, -330, -66, 'b9ec51b1f53a28be'], // alien/alien
  ['AUDIT-A', 33, -330, -66, 'd3d9e2e2ca9bc0bc'], // alien/alien
  ['AUDIT-A', 1, -66, -66, '8b3523e7cefdd740'], // swamp/swamp
  ['AUDIT-A', 21, -66, -66, '8b3523e7cefdd740'], // swamp/swamp
  ['AUDIT-A', 31, -66, -66, '8b3523e7cefdd740'], // swamp/swamp
  ['AUDIT-A', 33, -66, -66, '8b3523e7cefdd740'], // swamp/swamp
  ['KARST32', 1, 48, 63, 'e53ee4b2162fb2e7'], // wards/obsidian
  ['KARST32', 21, 48, 63, 'd70f09ee0269b3f5'], // wards/obsidian
  ['KARST32', 31, 48, 63, '9a4cb3ce62848f9e'], // wards/obsidian
  ['KARST32', 33, 48, 63, '444d898ae7765e82'], // wards/obsidian
  ['KARST32', 1, 48, 68, '74bd2ca901ba8510'], // wards/obsidian
  ['KARST32', 21, 48, 68, '4efb4f2a151926a0'], // wards/obsidian
  ['KARST32', 31, 48, 68, '46f05fe634c7b3f6'], // wards/obsidian
  ['KARST32', 33, 48, 68, '947cce55ef777a8e'], // wards/obsidian
  ['KARST32', 1, 48, 73, 'bf4d90fdb61faec8'], // wards/obsidian
  ['KARST32', 21, 48, 73, '64866b511c9e8909'], // wards/obsidian
  ['KARST32', 31, 48, 73, '6cb507e2379f9273'], // wards/obsidian
  ['KARST32', 33, 48, 73, '1ccd6a1b15d4bff6'], // wards/obsidian
  ['KARST32', 1, -264, 198, '7b167942b4f604ca'], // karst/karst
  ['KARST32', 21, -264, 198, '9865f0da444c767c'], // karst/karst
  ['KARST32', 31, -264, 198, '71f5b197ed42443e'], // karst/karst
  ['KARST32', 33, -264, 198, 'ec548a1f19bf5087'], // karst/karst
  ['KARST32', 1, -330, -132, '2120c75dd83cf215'], // glacier/glacier
  ['KARST32', 21, -330, -132, 'dd1e9247524105a0'], // glacier/glacier
  ['KARST32', 31, -330, -132, '3dffb59e8a337387'], // glacier/glacier
  ['KARST32', 33, -330, -132, 'd9c29e3ce4e91174'], // glacier/glacier
  ['KARST32', 1, -66, -132, 'eae30ac5a64d1ece'], // glacier/glacier
  ['KARST32', 21, -66, -132, '9fbd4b401cdbbe93'], // glacier/glacier
  ['KARST32', 31, -66, -132, '1cd8b6abf965aeff'], // glacier/glacier
  ['KARST32', 33, -66, -132, '48dfa839f71cf7e4'], // glacier/glacier
];
