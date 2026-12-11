// The Machine Homeworld (landscape version 35; Tim 2026-12-10, phase 1 of the Machine Queen's city): the Calcine, the Machine Queen's
// own round country far out past a thousand sections at a seeded bearing, clear of every far civilisation and far domain. Porcelain
// ground seamed with red sinew, silver plating and sensor moss; domes, bishop-cleft domes, spires and stepped halls on stepped daises;
// biomechanical plants; the capital Sinter's footprint reserved round its centre behind the Seam Wall, its crossing refused. Older
// ground regenerates byte for byte (fingerprinted on main b244b41e1, release 1224, before this change).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, REGION_BANNER, footprintOpen } from '../src/game.ts';
import { generateRegion, sectionExits, wayfindingCues } from '../src/world.ts';
import { LANDSCAPE_VERSION, REGION_GROUNDS, applyLandscape, applyDream, DREAM_VERSION, cohereSection, canStep, fallDamage, LETHAL_KINDS, trappedTiles,
  sectionRegion, regionAt, regionName, isLandscapeKind } from '../src/landscape.ts';
import { MACHINE_HOMEWORLD, HOMEWORLD_LOOK, HOMEWORLD_WALKABLE, HOMEWORLD_BLOCKED, HOMEWORLD_FORMS, HOMEWORLD_FLORA, HOMEWORLD_ATLAS, HOMEWORLD_REGION_ATLAS,
  homeworldCentre, homeworldZone, homeworldDistance, isCapitalSection, capitalFootprint, wallSides, homeworldInner, homeworldRecord, capitalSealed } from '../src/machine-homeworld.ts';
import { HOMEWORLD_PAINT, STANDARD, CLOSE, homeworldReach, homeworldSolidVerts } from '../src/machine-homeworld-render.ts';
import { FAR_REALMS, FAR_CIVS, FAR_DOMAINS, farCivCentre, farDomainCentre } from '../src/far-realms.ts';
import { ATLAS_TILE_COLORS } from '../src/atlas-colors.ts';
import { drawLandscapeTile, landscapeTileAnimated, landscapeAtlasColor, landscapeTileReach, landscapeTileLift } from '../src/landscape-render.ts';
import { OUTDOOR, outdoorMesh, outdoorRelief, outdoorSkyId, outdoorSurface, outdoorOutcrop } from '../src/close-view-outdoor.ts';
import { closeViewHazardCode } from '../src/close-view-gl.ts';
import { LABORATORIES, scenariosForLab, createLabFixture } from '../src/proving-ground-labs.ts';

const W = 32, idx = (x, y) => y * W + x, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], SEEDS = ['MH1', 'AUDIT-A', 'WARDS34'];
const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < W, walk = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind);
const fp = (m) => createHash('sha1').update(JSON.stringify({ tiles: m.tiles, objects: m.objects, spawns: m.enemySpawns || null, canopy: m.canopy || null, mushrooms: m.mushrooms || null, weather: m.weather || null, landscape: m.landscape?.biome === 'dream' ? { ...m.landscape, version: 0 } : m.landscape || null })).digest('hex').slice(0, 16);
const pinned = (seed, x, y, v) => { const m = generateRegion(seed, x, y); applyLandscape(m, seed, x, y, { version: v, coherence: 1 }); applyDream(m, seed, x, y, DREAM_VERSION); cohereSection(m); return m; };
const visit = (seed, x, y, atlas = null) => { const s = freshSave(); s.seed = seed; if (atlas) s.atlas = atlas; const g = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld'); return { g, s }; };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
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
// sections of the Machine Homeworld (outer ring) on rings round its centre, generated as new ground (coherence on, as the game does)
let found = null;
const sections = () => found ||= (() => { const out = [];
  for (const seed of SEEDS) { const c = homeworldCentre(seed); let n = 0;
    for (const ring of [.25, .375, .54, .75, .92].map((f) => Math.round(f * MACHINE_HOMEWORLD.place.radius))) /* 6, 9, 13, 18, 22 at radius 24 */ for (let k = 0; k < 6; k++) { const a = (k + ring * .37) / 6 * Math.PI * 2, x = c.rx + Math.round(Math.cos(a) * ring), y = c.ry + Math.round(Math.sin(a) * ring);
      if (homeworldZone(seed, x, y) !== 'reach') continue; const m = generateRegion(seed, x, y); applyLandscape(m, seed, x, y, { version: 35, coherence: 1 }); applyDream(m, seed, x, y, DREAM_VERSION); cohereSection(m); assert.ok(m.homeworld && m.landscape?.biome === 'homeworld' && !m.dream, `${seed} ${x},${y}: homeworld ground, never a Far Sleep dream`); out.push({ seed, x, y, m }); n++; } }
  return out; })();
const wallSections = (seed) => { const c = homeworldCentre(seed), out = []; for (let y = c.ry - 8; y <= c.ry + 8; y++) for (let x = c.rx - 8; x <= c.rx + 8; x++) if (wallSides(seed, x, y)) out.push({ x, y }); return out; };
// fingerprinted on main (b244b41e1, release 1224) before this change: versions 33 and 34 of sections in and round the homeworld, and
// game loads of ground first seen at version 34 there (tiles, objects without the wonder cue, creatures, far realm)
const PINS = {
  'MH1:-1285,-342:v33': 'edbb47f2fe19a270',
  'MH1:-1285,-342:v34': '4eff351eb32cf4ca',
  'MH1:-1302,-336:v33': 'eb85bd3d96b93d41',
  'MH1:-1302,-336:v34': 'edb37343d01e50ec',
  'MH1:-1289,-345:v33': 'aa95651dc97bde96',
  'MH1:-1289,-345:v34': '0a61b08923fa5527',
  'MH1:-1295,-339:v33': '2405d8fb5b26f198',
  'MH1:-1295,-339:v34': 'b25e5278822dcfbf',
  'AUDIT-A:701,-1209:v33': '6f933b22733bc1a5',
  'AUDIT-A:701,-1209:v34': 'c4c9050ac1a96c36',
  'AUDIT-A:691,-1206:v33': 'b4dd1e0d12800bfc',
  'AUDIT-A:691,-1206:v34': 'b4dd1e0d12800bfc',
  'WARDS34:33,-1317:v33': '7e6ef3825e43eaaa',
  'WARDS34:33,-1317:v34': 'b28820a6fe6ea581',
  'WARDS34:39,-1323:v33': 'b3c81ae4c93fb1da',
  'WARDS34:39,-1323:v34': 'ea5119f1b41a0097',
  'MH1:60,41:v33': 'e65381f34602c059',
  'MH1:60,41:v34': 'dfda3710a3510e75',
  'AUDIT-A:-120,300:v33': '44e8a7f4322f043a',
  'AUDIT-A:-120,300:v34': '4f348d141ab91e24',
  'WARDS34:250,-90:v33': '26f85edb3899df89',
  'WARDS34:250,-90:v34': '1c144a203c3e11a1',
  'MH1:-1285,-342:game34:tiles': '3941eceb0cf0a407',
  'MH1:-1285,-342:game34:objects': 'beacd868c7b27791',
  'MH1:-1285,-342:game34:enemies': '9d10e328427bdb72',
  'MH1:-1285,-342:game34:far': '2be88ca4242c76e8',
  'MH1:-1302,-336:game34:tiles': 'c65a2c339658adb8',
  'MH1:-1302,-336:game34:objects': '841954915c60900f',
  'MH1:-1302,-336:game34:enemies': '25852f259057039f',
  'MH1:-1302,-336:game34:far': '2be88ca4242c76e8',
  'MH1:-1289,-345:game34:tiles': 'e28a6e9449bf2a6c',
  'MH1:-1289,-345:game34:objects': 'ee4f310dd64c3fb5',
  'MH1:-1289,-345:game34:enemies': '070156cf66c9e13f',
  'MH1:-1289,-345:game34:far': '2be88ca4242c76e8',
  'MH1:-1295,-339:game34:tiles': '753b38b200c1da85',
  'MH1:-1295,-339:game34:objects': '97912b1a66635d58',
  'MH1:-1295,-339:game34:enemies': 'a0fc668e725131f8',
  'MH1:-1295,-339:game34:far': '2be88ca4242c76e8',
  'AUDIT-A:701,-1209:game34:tiles': '1c34bbbafe47e2e2',
  'AUDIT-A:701,-1209:game34:objects': 'eff7dab86fcb7ec8',
  'AUDIT-A:701,-1209:game34:enemies': 'd8f0365044d1e5aa',
  'AUDIT-A:701,-1209:game34:far': '2be88ca4242c76e8',
  'AUDIT-A:691,-1206:game34:tiles': 'f61335970dfe73b9',
  'AUDIT-A:691,-1206:game34:objects': '2b130276db1e8234',
  'AUDIT-A:691,-1206:game34:enemies': '961d65b23f2b25eb',
  'AUDIT-A:691,-1206:game34:far': '2be88ca4242c76e8',
};

test('version 35: the Machine Homeworld is one region far out (the Calcine), its tables, names and palette in data', () => {
  assert.equal(LANDSCAPE_VERSION, 36); assert.equal(MACHINE_HOMEWORLD.version, 35); assert.equal(MACHINE_HOMEWORLD.id, 'homeworld');
  assert.equal(MACHINE_HOMEWORLD.name, 'the Calcine'); assert.equal(MACHINE_HOMEWORLD.capitalName, 'Sinter'); assert.equal(MACHINE_HOMEWORLD.citadelName, 'the White Mitre');
  assert.equal(REGION_GROUNDS.homeworld.name, 'Calcine'); assert.equal(REGION_GROUNDS.homeworld.atlas, HOMEWORLD_REGION_ATLAS); assert.equal(REGION_BANNER.kinds.homeworld, MACHINE_HOMEWORLD.text.banner);
  assert.equal(landscapeAtlasColor('homeworld'), HOMEWORLD_REGION_ATLAS);
  const roles = Object.values(MACHINE_HOMEWORLD.roles).reduce((a, b) => a + b, 0); assert.ok(Math.abs(roles - 1) < 1e-9, `roles sum ${roles}`);
  const flora = MACHINE_HOMEWORLD.flora.kinds.reduce((a, [, w]) => a + w, 0); assert.ok(Math.abs(flora - 1) < 1e-9, `flora sum ${flora}`);
  for (const f of Object.values(MACHINE_HOMEWORLD.forms)) { assert.ok(f.r[0] <= f.r[1] && f.h[0] <= f.h[1] && f.dais[0] <= f.dais[1] && f.dais[1] <= 2, 'a form'); }
  // the palette: porcelain white the foundation, crimson the connective tissue, silver and black accents, a little blue
  const lum = (h) => { const [r, g, b] = hex(h); return (r + g + b) / 3; };
  for (const k of ['plate', 'glaze', 'window']) assert.ok(lum(HOMEWORLD_LOOK[k]) > 225, `${k} is white`);
  for (const k of ['sinew', 'sinewLit', 'seam']) { const [r, g, b] = hex(HOMEWORLD_LOOK[k]); assert.ok(r > 2 * g && r > 2 * b, `${k} is red`); }
  for (const k of ['silver', 'silverLit', 'silverDark']) { const [r, g, b] = hex(HOMEWORLD_LOOK[k]); assert.ok(Math.max(r, g, b) - Math.min(r, g, b) < 24 && b >= r, `${k} is a cool grey`); }
  assert.ok(lum(HOMEWORLD_LOOK.black) < 30); { const [r, g, b] = hex(HOMEWORLD_LOOK.blue); assert.ok(b > r + 100, 'blue'); }
  // every kind: walkable or blocked as listed, coloured on the Atlas, painted, a landscape kind, never read as a hazard
  for (const k of [...HOMEWORLD_WALKABLE, ...HOMEWORLD_BLOCKED]) {
    assert.match(ATLAS_TILE_COLORS[k] || '', /^#[0-9a-f]{6}$/i, `${k} on the Atlas`); assert.equal(ATLAS_TILE_COLORS[k], HOMEWORLD_ATLAS[k]); assert.ok(HOMEWORLD_PAINT[k], `${k} painted`);
    assert.ok(isLandscapeKind(k), k);
    assert.ok(!/sea|pit|hole|void|abyss|lava|magma|cinder|ember|water|pool|river|gate|sky|star/i.test(k), `${k} is not read as a hazard`);
    assert.equal(closeViewHazardCode({ kind: k, blocked: HOMEWORLD_BLOCKED.includes(k) }), 0, `${k}: no hazard in the Close View`); assert.equal(landscapeTileAnimated({ kind: k, landscape: 'homeworld' }), false, `${k}: drawn once`); }
  assert.deepEqual(HOMEWORLD_BLOCKED, [...HOMEWORLD_FORMS, ...HOMEWORLD_FLORA, 'sutureWall', 'suturePortal', 'porcelainBlock', 'saggarStack', 'mouldRack', 'secondsShelf']); // mouldRack: the Pattern Store's racks (calcine-store.ts), laid only there; secondsShelf: the vault of seconds' shelves (calcine-seconds.ts), laid only there; saggarStack: the Saggars' stacks (calcine.ts), laid only there
});

test('placement: past a thousand sections at a seeded bearing, clear of every far civilisation and far domain; the capital footprint reserved round its centre', () => {
  for (const seed of [...SEEDS, 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8']) {
    const c = homeworldCentre(seed), d = Math.hypot(c.rx, c.ry), P = MACHINE_HOMEWORLD.place;
    assert.equal(c, homeworldCentre(seed), 'memoised'); assert.deepEqual({ ...c }, { ...homeworldCentre(String(seed)) });
    assert.ok(d >= P.min - 1 && d <= P.min + P.span + 1, `${seed}: ${d.toFixed(0)} sections out`); assert.ok(homeworldInner(seed) > 1000 && homeworldInner(seed) > FAR_REALMS.start, `${seed}: its nearest edge ${homeworldInner(seed).toFixed(0)}`);
    for (const id of Object.keys(FAR_CIVS)) { const q = farCivCentre(seed, id); assert.ok(Math.hypot(c.rx - q.rx, c.ry - q.ry) - q.radius - P.radius >= P.avoid, `${seed}: clear of ${id}`); }
    for (const id of Object.keys(FAR_DOMAINS)) { const q = farDomainCentre(seed, id); assert.ok(Math.hypot(c.rx - q.rx, c.ry - q.ry) - P.radius >= P.avoid, `${seed}: clear of ${id}'s arena`); }
    const cap = capitalFootprint(seed); assert.ok(cap.length >= 80 && cap.length <= 120, `${seed}: ${cap.length} capital sections`);
    for (const s of cap) { assert.equal(homeworldZone(seed, s.rx, s.ry), 'capital'); assert.ok(isCapitalSection(seed, s.rx, s.ry)); }
    assert.equal(homeworldZone(seed, c.rx, c.ry), 'capital'); assert.equal(homeworldZone(seed, c.rx + 12, c.ry), 'reach'); assert.equal(homeworldZone(seed, c.rx + 30, c.ry), null);
    const R = homeworldRecord(seed, c.rx + 10, c.ry); assert.deepEqual(R.capital, { rx: c.rx, ry: c.ry, radius: P.capital, name: 'Sinter', citadel: 'the White Mitre' }); assert.equal(R.zone, 'reach');
  }
});

test('the region: version 35 makes the whole round country one land (one id, one name); outside it every section keeps its version 34 region', () => {
  for (const seed of SEEDS) { const c = homeworldCentre(seed);
    for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2, rr = (k % 5) * 5, x = c.rx + .5 + Math.cos(a) * rr, y = c.ry + .5 + Math.sin(a) * rr, r = regionAt(seed, x, y, 35);
      assert.equal(r.type, 'homeworld'); assert.equal(r.id, 'homeworld'); assert.ok(r.hold > 0); assert.equal(regionName(seed, r), 'the Calcine'); assert.notEqual(regionAt(seed, x, y, 34).type, 'homeworld'); }
    for (let k = 0; k < 60; k++) { const a = k / 60 * Math.PI * 2, rr = MACHINE_HOMEWORLD.place.radius + 1 + (k % 4) * 9, x = c.rx + .5 + Math.cos(a) * rr, y = c.ry + .5 + Math.sin(a) * rr;
      assert.deepEqual(regionAt(seed, x, y, 35), regionAt(seed, x, y, 34), `${seed} ${x.toFixed(1)},${y.toFixed(1)}`); }
    for (const [x, y] of [[40, 30], [-200, 150], [700, -20]]) assert.deepEqual(sectionRegion(seed, x, y, 35), sectionRegion(seed, x, y, 34)); }
  // ground outside it at version 35 is the version 34 ground, tile for tile
  for (const [seed, x, y] of [['MH1', 60, 41], ['AUDIT-A', -120, 300], ['WARDS34', 250, -90]]) { const a = pinned(seed, x, y, 34), b = pinned(seed, x, y, 35);
    assert.equal(JSON.stringify(b.tiles), JSON.stringify(a.tiles), `${seed} ${x},${y}`); assert.equal(JSON.stringify(b.objects), JSON.stringify(a.objects)); assert.equal(b.weather, a.weather); }
});

test('the ground: porcelain, sinew veins, silver plate and sensor moss; courts on the lanes and plaza; forms on stepped daises; plants; no tree or rock on it', () => {
  let forms = 0, plants = 0, terraces = 0; const kinds = {}, shapes = {};
  assert.ok(sections().length >= 30, `${sections().length} sections`);
  for (const { seed, x, y, m } of sections()) {
    assert.equal(m.landscape.biome, 'homeworld', `${seed} ${x},${y} reads as the homeworld`); assert.equal(m.landscape.name, 'Calcine'); assert.equal(m.weather, 'motes');
    assert.equal(m.homeworld.v, 1); assert.equal(m.homeworld.zone, 'reach'); assert.equal(m.homeworld.capital.name, 'Sinter');
    for (const t of m.tiles) { if (t.landscape !== 'homeworld') continue; kinds[t.kind] = (kinds[t.kind] || 0) + 1;
      assert.ok(HOMEWORLD_WALKABLE.includes(t.kind) || HOMEWORLD_BLOCKED.includes(t.kind), t.kind); assert.equal(!!t.blocked, HOMEWORLD_BLOCKED.includes(t.kind), `${seed} ${x},${y} ${t.x},${t.y} ${t.kind}`);
      if (!t.mhPart) assert.equal(t.elev || 0, 0, `${t.x},${t.y}: the floor is level`); }
    assert.ok(!(m.objects || []).some((o) => (o.kind === 'tree' || o.kind === 'rock') && m.tiles[idx(Math.round(o.x), Math.round(o.y))].landscape === 'homeworld'), 'no tree or rock on the porcelain');
    // each form: whole inside the section, its anchor carrying its shape; the dais steps one level at a time from the floor to the footprint
    const anchors = m.tiles.filter((t) => t.mhForm); assert.equal(anchors.length, m.homeworld.forms); forms += anchors.length;
    for (const a of anchors) { shapes[a.mhForm] = (shapes[a.mhForm] || 0) + 1; assert.ok(a.mhR > 0 && a.mhH > 0 && a.mhLv >= 0 && a.mhLv <= 2);
      assert.ok(a.mhCx - a.mhR - a.mhLv >= 1 && a.mhCx + a.mhR + a.mhLv <= 31 && a.mhCy - a.mhR - a.mhLv >= 1 && a.mhCy + a.mhR + a.mhLv <= 31, 'inside the section');
      const foot = m.tiles.filter((t) => t.mhPart === 'form' && Math.hypot(t.x + .5 - a.mhCx, t.y + .5 - a.mhCy) <= a.mhR + 1e-6); assert.ok(foot.length >= 2); for (const t of foot) { assert.ok(t.blocked); assert.equal(t.elev, a.mhLv); }
      const last = Math.max(...m.tiles.filter((t) => t.mhPart && t.mhPart !== 'wall' && Math.hypot(t.x + .5 - a.mhCx, t.y + .5 - a.mhCy) <= a.mhR + a.mhLv + .02).map((t) => idx(t.x, t.y))); assert.equal(idx(a.x, a.y), last, 'the anchor is its last tile in row order'); }
    for (const t of m.tiles) if (t.mhPart === 'dais') { terraces++; assert.equal(t.kind, 'porcelainTerrace'); for (const [dx, dy] of N4) { const n = m.tiles[idx(t.x + dx, t.y + dy)]; if (n && walk(n)) assert.ok(Math.abs((n.elev || 0) - (t.elev || 0)) <= 1, `${t.x},${t.y}: a dais step of one level`); } }
    // each plant: one tile, every neighbour open
    const P = m.tiles.filter((t) => t.mhPlant); assert.equal(P.length, m.homeworld.plants); assert.ok(P.length <= MACHINE_HOMEWORLD.flora.max); plants += P.length;
    for (const t of P) { assert.ok(HOMEWORLD_FLORA.includes(t.kind) && t.blocked); for (const [dx, dy] of N4) assert.ok(!m.tiles[idx(t.x + dx, t.y + dy)].mhPlant, 'plants stand apart'); }
  }
  for (const k of [...HOMEWORLD_WALKABLE.filter((k) => k !== 'clinkerYard' && k !== 'slipClay' && k !== 'silverRung' && k !== 'silverCrown'), ...HOMEWORLD_FORMS, ...HOMEWORLD_FLORA, 'porcelainBlock']) assert.ok(kinds[k] > 0, `${k} laid somewhere`); // clinkerYard: the Saggars' yard only (calcine.ts); slipClay: the Slip Pits' only (calcine-slip.ts); silverRung, silverCrown: the Signal Pylons' only (calcine-pylons.ts) // porcelainBlock: the old ruins and borders recast
  for (const s of ['dome', 'bishop', 'spire', 'stepped']) assert.ok(shapes[s] > 0, `a ${s}`); assert.ok((shapes.greatDome || 0) + (shapes.greatBishop || 0) > 0, 'a great form');
  console.log(`  ${sections().length} sections: ${forms} forms ${JSON.stringify(shapes)}, ${terraces} dais tiles, ${plants} plants; ${JSON.stringify(kinds)}`);
  assert.ok(forms >= sections().length * 2 && plants >= sections().length * 6, `${forms} forms, ${plants} plants`);
});

test('traversable (solver): no trap; every exit not facing the capital joins the plaza and every other exit both ways; every dais top reached; the forms and plants cut nothing off', () => {
  let exits = 0, tops = 0;
  const all = [...sections(), ...SEEDS.flatMap((seed) => wallSections(seed).slice(0, 8).map(({ x, y }) => { const m = pinned(seed, x, y, 35); return { seed, x, y, m }; }))];
  for (const { seed, x, y, m } of all) {
    assert.equal(trappedTiles(m, W, W, { x: 16, y: 16 }, true).length, 0, `${seed} ${x},${y}: a trap`);
    const ex = sectionExits(seed, x, y), go = solve(m, { x: 16, y: 16 }), back = solve(m, { x: 16, y: 16 }, true), sides = wallSides(seed, x, y) || {};
    const lands = [['north', ex.north, 0], ['south', ex.south, 31], ['west', 0, ex.west], ['east', 31, ex.east]];
    for (const [side, ax, ay] of lands) { const t = m.tiles[idx(ax, ay)];
      if (sides[side]) { assert.equal(t.kind, 'suturePortal', `${seed} ${x},${y}: the ${side} lane meets the shut portal`); continue; }
      if (!walk(t)) continue; exits++; assert.ok(go[idx(ax, ay)] && back[idx(ax, ay)], `${seed} ${x},${y}: exit ${side} both ways`);
      const from = solve(m, { x: ax, y: ay }); for (const [s2, bx, by] of lands) if (!sides[s2] && walk(m.tiles[idx(bx, by)])) assert.ok(from[idx(bx, by)], `${seed} ${x},${y}: exit ${side} to ${s2}`); }
    for (const t of m.tiles) if (t.mhPart === 'dais' && t.elev === Math.max(...m.tiles.filter((q) => q.mhPart === 'dais').map((q) => q.elev))) { if (!(go[idx(t.x, t.y)] && back[idx(t.x, t.y)])) continue; tops++; break; }
    for (const a of m.tiles.filter((t) => t.mhForm && t.mhLv > 0)) { const ring = m.tiles.filter((t) => t.mhPart === 'dais' && t.elev === a.mhLv && Math.hypot(t.x + .5 - a.mhCx, t.y + .5 - a.mhCy) <= a.mhR + a.mhLv);
      assert.ok(ring.some((t) => go[idx(t.x, t.y)] && back[idx(t.x, t.y)]), `${seed} ${x},${y}: the dais top of the form at ${a.mhCx},${a.mhCy} reached both ways`); }
    for (const o of m.enemySpawns || []) { const ox = Math.round(o.x), oy = Math.round(o.y); assert.ok(!m.tiles[idx(ox, oy)].blocked, `${seed} ${x},${y}: ${o.kind} stands on open ground`); }
  }
  console.log(`  ${all.length} sections, ${exits} exits joined both ways, ${tops} sections with a dais top reached`);
  assert.ok(exits >= all.length * 3 - 10, `${exits} exits`);
});

test('the Seam Wall: every outer-ring section beside the capital raises it along that edge, its lane shut by a portal; neighbours agree; the capital\'s skyline anchored behind it', () => {
  for (const seed of SEEDS) { const list = wallSections(seed); assert.ok(list.length >= 20, `${seed}: ${list.length} wall sections`);
    for (const { x, y } of list) { const s = wallSides(seed, x, y);
      assert.equal(s.north, isCapitalSection(seed, x, y - 1)); assert.equal(s.south, isCapitalSection(seed, x, y + 1)); assert.equal(s.west, isCapitalSection(seed, x - 1, y)); assert.equal(s.east, isCapitalSection(seed, x + 1, y)); assert.equal(homeworldZone(seed, x, y), 'reach'); }
    // the ring of sections round the capital is closed: every capital section's outer neighbour is walled on the side that faces it
    for (const c of capitalFootprint(seed)) for (const [dx, dy, side] of [[0, -1, 'south'], [0, 1, 'north'], [-1, 0, 'east'], [1, 0, 'west']]) { const nx = c.rx + dx, ny = c.ry + dy; if (isCapitalSection(seed, nx, ny)) continue; assert.ok(wallSides(seed, nx, ny)?.[side], `${seed}: ${nx},${ny} walls its ${side}`); } }
  const seed = 'MH1', list = wallSections(seed).slice(0, 10); let pairs = 0;
  for (const { x, y } of list) { const m = pinned(seed, x, y, 35), s = wallSides(seed, x, y), D = MACHINE_HOMEWORLD.wall.depth; assert.ok(m.homeworld.wall && m.homeworld.wall.tiles > 0);
    for (const [side, test] of [['north', (t) => t.y < D], ['south', (t) => t.y >= 32 - D], ['west', (t) => t.x < D], ['east', (t) => t.x >= 32 - D]]) if (s[side]) for (const t of m.tiles.filter(test)) { if (t.structure || t.buildingId) continue; assert.ok(t.kind === 'sutureWall' || t.kind === 'suturePortal', `${x},${y} ${t.x},${t.y}: walled (${t.kind})`); assert.ok(t.blocked && t.elev === MACHINE_HOMEWORLD.wall.levels && t.mhPart === 'wall'); }
    if (s.north || s.south || s.west || s.east) assert.ok(m.tiles.some((t) => t.mhSky), 'skyline anchors'); assert.ok(!(m.objects || []).some((o) => m.tiles[idx(Math.round(o.x), Math.round(o.y))].mhPart === 'wall'), 'nothing stands in the wall');
  }
  // the next section along the wall: the wall runs on across their shared edge (a north wall east to west, a west wall north to south)
  const isWall = (t) => t.kind === 'sutureWall' || t.kind === 'suturePortal', D = MACHINE_HOMEWORLD.wall.depth;
  for (const { x, y } of wallSections(seed)) { if (pairs >= 6) break; const s = wallSides(seed, x, y);
    if (s.north && wallSides(seed, x + 1, y)?.north) { const a = pinned(seed, x, y, 35), b = pinned(seed, x + 1, y, 35); pairs++; for (let yy = 0; yy < D; yy++) assert.equal(isWall(a.tiles[idx(31, yy)]), isWall(b.tiles[idx(0, yy)]), `${x},${y} row ${yy}`); }
    if (s.west && wallSides(seed, x, y + 1)?.west) { const a = pinned(seed, x, y, 35), b = pinned(seed, x, y + 1, 35); pairs++; for (let xx = 0; xx < D; xx++) assert.equal(isWall(a.tiles[idx(xx, 31)]), isWall(b.tiles[idx(xx, 0)]), `${x},${y} column ${xx}`); } }
  assert.ok(pairs >= 4, `${pairs} pairs`);
  console.log(`  ${pairs} neighbouring wall sections compared at their shared edge`);
});

test('in the game: the arrival is journaled; creatures stand as the Queen\'s thralls already changed; no far realm, labyrinth, castle or tall tower; the capital\'s crossing is refused and nothing of it explored', () => {
  const seed = 'MH1', c = homeworldCentre(seed); let thralls = 0, all = 0;
  for (const [dx, dy] of [[6, 0], [-7, 9], [10, 3], [0, -12], [-15, -8]]) { const x = c.rx + dx, y = c.ry + dy, { g, s } = visit(seed, x, y);
    assert.ok(g.map.homeworld, `${dx},${dy}`); assert.equal(s.atlas[`${x},${y}`].landscapeVersion, 36); assert.equal(g.farRealm, null); assert.equal(g.farPocket, null);
    assert.ok(!g.map.labyrinth && !g.map.compound && !g.map.castle && !g.map.pentagon && !g.map.bizarro && !g.map.tiles.some((t) => t.towerStep || t.kind === 'towerStone'), 'no structure from elsewhere');
    assert.ok(s.narrative.journal.some((j) => j.recordId === 'machine-homeworld'));
    for (const e of g.enemies) { all++; if (e.thrall) { thralls++; assert.equal(e.thrallConv, 1, 'already changed'); assert.ok(e.homeworldThrall); } } }
  assert.ok(all > 0 && thralls / all > .8, `${thralls} of ${all} creatures are thralls`);
  // the capital: walking into it from the wall section is refused, the Wayfarer kept on this side, the capital section never explored
  const w = wallSections(seed).find(({ x, y }) => wallSides(seed, x, y).west && !wallSides(seed, x, y).north), { g, s } = visit(seed, w.x, w.y);
  g.player.x = .4; g.player.y = 16; const ok = g.transitionSection(-1, 0);
  assert.equal(ok, false); assert.equal(g.rx, w.x); assert.equal(g.ry, w.y); assert.equal(g.message, MACHINE_HOMEWORLD.text.sealed); assert.ok(!s.atlas[`${w.x - 1},${w.y}`], 'the capital is not explored'); assert.ok(g.capitalSealed(w.x - 1, w.y));
  // ground of the capital first seen before version 35 is old ground, and stays open to that journey
  const old = visit(seed, w.x, w.y, { [`${w.x - 1},${w.y}`]: { landscapeVersion: 34 } }); assert.equal(old.g.capitalSealed(w.x - 1, w.y), false);
  // no waymark ever points into the sealed capital (a crossing, a shrine or a story site there is out of reach)
  for (const { x, y } of wallSections(seed).slice(0, 6)) { const v = visit(seed, x, y), cues = wayfindingCues(seed, x, y, v.s.worldGeneration, v.s, v.g.map);
    for (const q of cues) assert.ok(!capitalSealed(v.s, seed, q.targetRx, q.targetRy), `${x},${y}: ${q.name} points into the capital`);
    for (const q of (v.g.map.objects || []).filter((o) => o.kind === 'wayfindingCue')) assert.ok(!capitalSealed(v.s, seed, q.targetRx, q.targetRy), `${x},${y}: a waymark into the capital`); }
});

test('deterministic: two fresh generations and two fresh game loads match; a hamlet keeps the porcelain but stays flat; version 34 lays none of it', () => {
  for (const { seed, x, y, m } of sections().slice(0, 8)) { const again = generateRegion(seed, x, y); applyLandscape(again, seed, x, y, { version: 35, coherence: 1 }); applyDream(again, seed, x, y, DREAM_VERSION); cohereSection(again); assert.equal(fp(again), fp(m), `${x},${y}`); }
  const { x, y, seed } = sections()[2], one = visit(seed, x, y), two = visit(seed, x, y);
  assert.equal(JSON.stringify(one.g.map.tiles), JSON.stringify(two.g.map.tiles)); assert.deepEqual(one.g.map.objects.map((o) => o.id), two.g.map.objects.map((o) => o.id));
  assert.deepEqual(one.g.enemies.map((e) => [e.kind, e.thrall, e.maxHp]), two.g.enemies.map((e) => [e.kind, e.thrall, e.maxHp]));
  const h = generateRegion(seed, x, y); applyLandscape(h, seed, x, y, { version: 35, hamlet: true }); assert.ok(h.tiles.some((t) => t.landscape === 'homeworld')); assert.ok(h.tiles.filter((t) => t.landscape === 'homeworld').every((t) => !t.elev && !t.blocked && !t.mhPart && !t.mhPlant));
  for (const { seed: s2, x: x2, y: y2 } of sections().slice(0, 6)) { const old = pinned(s2, x2, y2, 34); assert.ok(!old.tiles.some((t) => t.landscape === 'homeworld' || t.mhPart || t.mhPlant) && !old.homeworld, `${x2},${y2}: version 34 has none`); }
});

test('save and resume: a journey saved on a dais resumes on the same ground and spot at schema 14; ground first seen at version 34 keeps its version 34 land', () => {
  let found2 = null; for (const { x, y, seed } of sections()) { if (!sections().find((q) => q.x === x && q.y === y).m.tiles.some((t) => t.mhPart === 'dais' && t.elev >= 1)) continue; const v = visit(seed, x, y); if (v.g.map.tiles.some((t) => t.mhPart === 'dais' && t.elev >= 1 && !t.blocked)) { found2 = { x, y, seed, g: v.g }; break; } } // (a hamlet's section stays flat)
  const { x, y, seed, g } = found2, top = g.map.tiles.find((t) => t.mhPart === 'dais' && t.elev >= 1 && !t.blocked); g.player.x = top.x; g.player.y = top.y; const now = 4000;
  const saved = JSON.parse(JSON.stringify(g.exportSnapshot(now))); assert.equal(saved.atlas[`${x},${y}`].landscapeVersion, 36); assert.equal(saved.schemaVersion ?? 14, 14);
  const g2 = new Game(migrateSave(saved), now); assert.equal(g2.rx, x); assert.equal(g2.ry, y); assert.equal(JSON.stringify(g2.map.tiles), JSON.stringify(g.map.tiles), 'the same ground');
  assert.ok(Math.abs(g2.player.x - g.player.x) < 1e-9 && Math.abs(g2.player.y - g.player.y) < 1e-9, 'standing where it stood');
  const old = visit(seed, x, y, { [`${x},${y}`]: { landscapeVersion: 34 } }); assert.equal(old.s.atlas[`${x},${y}`].landscapeVersion, 34); assert.ok(!old.g.map.homeworld && !old.g.map.tiles.some((t) => t.landscape === 'homeworld')); assert.notEqual(old.g.map.weather, 'motes');
  const g4 = new Game(migrateSave(JSON.parse(JSON.stringify(old.g.exportSnapshot(now)))), now); assert.equal(g4.save.atlas[`${x},${y}`].landscapeVersion, 34); assert.equal(JSON.stringify(g4.map.tiles), JSON.stringify(old.g.map.tiles));
  assert.deepEqual(Object.keys(freshSave()).sort(), Object.keys(migrateSave(freshSave())).sort(), 'no new save field');
});

test('older ground regenerates byte for byte: sections in and round the homeworld fingerprinted on main (b244b41e1, release 1224) at versions 33 and 34, and game loads of version 34 ground', () => {
  let n = 0;
  for (const [key, hash] of Object.entries(PINS)) { const [seed, xy, what, part] = key.split(':'), [x, y] = xy.split(',').map(Number);
    if (what.startsWith('v')) { assert.equal(fp(pinned(seed, x, y, Number(what.slice(1)))), hash, key); n++; continue; }
    const { g } = visit(seed, x, y, { [`${x},${y}`]: { landscapeVersion: 34 } });
    const v = { tiles: g.map.tiles, objects: g.map.objects.filter((o) => o.id !== 'waymark-wonder'), enemies: g.enemies.map((e) => [e.kind, e.x, e.y, e.maxHp, e.damage, !!e.thrall]), far: g.farRealm?.type || null }[part];
    assert.equal(createHash('sha1').update(JSON.stringify(v)).digest('hex').slice(0, 16), hash, key); n++; }
  assert.ok(Object.keys(PINS).some((k) => { const [seed, xy] = k.split(':'), [x, y] = xy.split(',').map(Number); return homeworldZone(seed, x, y) === 'reach'; }), 'ground inside the homeworld pinned at 33 and 34');
  console.log(`  ${n} fingerprints match`);
});

test('drawing: every kind painted into the ground cache once; forms, plants and the skyline drawn whole at their anchors with headroom; the Atlas reads porcelain', () => {
  let calls = 0; const noop = () => { calls++; return { addColorStop() {} }; };
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && /^(fill|stroke|save|restore|beginPath|moveTo|lineTo|rect|fillRect|arc|closePath|translate|rotate|scale|ellipse|quadraticCurveTo|bezierCurveTo|setTransform|clip|strokeRect|createLinearGradient|createRadialGradient|drawImage)/.test(k) ? noop : undefined), set: (o, k, v) => { o[k] = v; return true; } });
  const { m } = sections().find(({ m }) => m.homeworld.forms >= 3 && m.homeworld.plants >= 4); let drawn = 0, tall = 0;
  for (const t of m.tiles) if (t.landscape === 'homeworld') { calls = 0; assert.equal(drawLandscapeTile(ctx, t, t.x, t.y, 32, m.tiles, W), true, `${t.kind} drawn`); assert.ok(calls > 0); assert.ok(calls < 2500, `${t.kind}: ${calls} calls`); drawn++;
    if (t.mhForm || t.mhPlant) { tall++; assert.ok(landscapeTileReach(t, 32) > landscapeTileLift(t, 32), 'headroom for its height'); } }
  const side = wallSections('MH1').find(({ x, y }) => { const q = wallSides('MH1', x, y); return q.north || q.west; }), sky = pinned('MH1', side.x, side.y, 35).tiles.find((t) => t.mhSky); assert.ok(sky && homeworldReach(sky, 32, .34) > 0);
  assert.ok(STANDARD.skyline.south < .3, 'no tall skyline over the playfield to the south');
  // the Atlas: the section's colour near the region's own and apart from every other land
  const own = hex(HOMEWORLD_REGION_ATLAS); for (const [id, g] of Object.entries(REGION_GROUNDS)) if (id !== 'homeworld') assert.ok(dist(own, hex(g.atlas)) > 20, `${HOMEWORLD_REGION_ATLAS}: apart from ${g.name} ${g.atlas}`);
  console.log(`  ${drawn} tiles drawn, ${tall} of them forms or plants`);
});

test('Close View: a pale porcelain sky; plates read as paving; the forms, the skyline and the plants stand as bounded solids of revolution', () => {
  assert.equal(OUTDOOR.skyOf.homeworld, 'porcelain'); assert.ok(OUTDOOR.skies.porcelain);
  for (const k of HOMEWORLD_WALKABLE) assert.equal(outdoorSurface(k), OUTDOOR.surfaceIds.paved, `${k} is paving`);
  let most = 0;
  for (const { m } of [...sections().slice(0, 10), { m: pinned('MH1', ...Object.values(wallSections('MH1')[0])) }]) { assert.equal(outdoorSkyId(m), 'porcelain');
    const R = outdoorRelief(m), mesh = outdoorMesh(m, OUTDOOR.skies.porcelain, R), hw = homeworldSolidVerts(m, R, OUTDOOR.terrain.level);
    assert.ok(hw > 0); assert.ok(mesh.verts * 10 === mesh.data.length); for (let i = 0; i < mesh.data.length; i++) if (!Number.isFinite(mesh.data[i])) assert.fail('a vertex is not finite');
    for (const t of m.tiles) if (t.blocked && t.landscape === 'homeworld') assert.ok(outdoorOutcrop(t), `${t.kind} stands`);
    most = Math.max(most, mesh.verts); assert.ok(hw <= 60000, `${hw} homeworld vertices`); }
  assert.ok(most < 90000, `${most} vertices at most`); assert.ok(CLOSE.seg <= 12 && CLOSE.plantSeg <= 6);
  console.log(`  the fullest section ${most} vertices`);
});

test('Proving Ground: two scenarios under the landscape laboratory (the count of laboratories unchanged), on scratch state', () => {
  assert.equal(LABORATORIES.length, 25); const ids = scenariosForLab('landscape').map((q) => q.id); assert.ok(ids.includes('machine-homeworld') && ids.includes('machine-homeworld-wall'));
  const a = createLabFixture({ lab: 'landscape', scenario: 'machine-homeworld', now: 1000 }), b = createLabFixture({ lab: 'landscape', scenario: 'machine-homeworld-wall', now: 1000 });
  assert.ok(a.production && a.game.map.homeworld.forms >= 3 && a.diagnostics.zone === 'reach'); assert.ok(b.game.map.homeworld.wall && b.diagnostics.wall);
  assert.ok(a.game.enemies.every((e) => !e.thrall || e.thrallConv === 1));
});
