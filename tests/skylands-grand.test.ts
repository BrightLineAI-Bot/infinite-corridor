// Skylands v3 (Tim, 2026-12-26: "the Skylands need a total visual overhaul... plain and barren... just a flat area... more majestic,
// more beautiful, as regal as the divine challenge... add gold, cream and ivory... the sky islands are too small, no winding paths").
// New runs are named `:v3` and laid out by arenas.ts generateSkyIslesGrand (skylands.ts SKY_GRAND): larger islands at several heights
// over a sea of cloud, winding sky-paths that climb by stairs, colonnades, statues, braziers, pools, arches, cloud falls, shafts of
// light and a set piece on the last island, in one of four looks. `:v2` runs keep generateSkyIslands byte for byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, generatePinnedDungeon } from '../src/game.ts';
import { generateSkyIslesGrand } from '../src/arenas.ts';
import { canStep, elevationAt } from '../src/landscape.ts';
import { render } from '../src/renderer.ts';
import { SKY_GRAND, SKY_ISLES, SKY_ANGELS, SKY_LOOK_IDS, skyIslesOf, skyIsleCount, skylandPlan, beginSkyland, rerunId, skyAngelKinds, skyAngelPerch, skyLookOf, skyLookTile } from '../src/skylands.ts';
import { OUTDOOR, SKY_PROPS, SKY_FACE, outdoorProps, outdoorScene, outdoorSkyId, outdoorMoodId, outdoorTreeDressQuality, outdoorRelief, outdoorSurfaceZ, skySeaSkirt } from '../src/close-view-outdoor.ts';
import { CLOSE_VIEW_HOOKS, closeViewShowing, resetCloseViewCamera, setCloseViewCanvasFactory } from '../src/close-view.ts';
import { resetCloseViewGL } from '../src/close-view-gl.ts';
import { ATLAS_TILE_COLORS } from '../src/atlas-colors.ts';
import { ANGEL_ROSTER, rosterKinds } from '../src/sky-angels.ts'; // the angels on the roster (2026-12-26)

const BEASTS = { tremorWorm: { slain: 1 }, lightningGiant: { slain: 2 }, morphingBlob: { slain: 1 } };
const runId = (seed: string, i: number, mode = ['rush', 'cloud', 'gauntlet'][i % 3], tier = i % 9) => `skyland:${seed}:${i % 29},${-(i % 13)}:m${mode}:v3:t${tier}:r${i}`;
const grand = (seed: string, id: string, islands?: number) => generateSkyIslesGrand(seed, id, { islands: islands ?? skyIsleCount(id, { worldBeasts: BEASTS }) });
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const WALKER = { isPlayer: true, jumping: false }, FOE = {};
// Every walkable tile reached from `from` by `body` under canStep (the game's own step rule), four ways.
function walk(m: any, from: number, body: any) {
  const W = m.width, seen = new Uint8Array(m.tiles.length), q = [from]; seen[from] = 1;
  for (let k = 0; k < q.length; k++) { const x = q[k] % W, y = (q[k] / W) | 0;
    for (const [dx, dy] of N4) { const X = x + dx, Y = y + dy, j = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= m.height || seen[j] || m.tiles[j].blocked || !canStep(body, m, W, x, y, X, Y)) continue; seen[j] = 1; q.push(j); } }
  return seen;
}

test('version pin: new climbs and reruns are :v3; :v2 runs regenerate byte for byte (digest from main before v3), the old arena too', () => {
  assert.equal(SKY_ISLES.version, 3); assert.equal(SKY_GRAND.version, 3);
  const s = freshSave(); s.seed = 'S'; assert.match(beginSkyland(s, { rx: 4, ry: 2 }, 0, 'cloud').id, /:mcloud:v3:t0:r1$/);
  assert.equal(rerunId('skyland:S:3,-1:mrush:v2:t0:r1', 5), 'skyland:S:3,-1:mrush:v3:t1:r5');
  assert.equal(skyIslesOf('skyland:S:3,-1:mrush:v2:t0:r1'), 2); assert.equal(skyIslesOf('skyland:S:3,-1:mrush:t0:r1'), 1); assert.equal(skyIslesOf('skyland:S:3,-1:mrush:v3:t0:r1'), 3);
  // 216 :v2 runs, every mode and three Ascensions, digested on main at 5d1ae7421e (before v3) with this same recipe
  const d = createHash('sha256'); let n = 0;
  for (const seed of ['SKY', 'VISCERA', 'G1']) for (let r = 1; r <= 8; r++) for (const mode of ['rush', 'cloud', 'gauntlet']) for (const t of [0, 3, 7]) {
    const id = `skyland:${seed}:${r * 3},${-r}:m${mode}:v2:t${t}:r${r}`, q = freshSave(); q.seed = seed; q.worldBeasts = structuredClone(BEASTS);
    const m: any = generatePinnedDungeon(q, id); n++; assert.equal(m.layout, 'sky-isles'); assert.equal(m.skyGrand, undefined);
    d.update(JSON.stringify([id, m.width, m.height, m.tiles, m.objects, m.enemySpawns, m.skyPlan, m.name, m.entry, m.objective, m.skyIsles, m.layout, m.landscape ?? null]));
  }
  assert.equal(n, 216); assert.equal(d.digest('hex'), 'e4db5f452335d454b7338ae2762bda6638f4f11ab9bcfd5efc8d20517d0c2a9d', ':v2 islands unchanged');
  const q = freshSave(); q.seed = 'S'; const m: any = generatePinnedDungeon(q, 'skyland:S:3,1:mrush:v3:t2:r4'); assert.equal(m.layout, 'sky-grand'); assert.equal(m.skyGrand.version, 3); assert.equal(m.skyland, true);
  assert.equal(generatePinnedDungeon(q, 'skyland:S:3,1:mrush:t2:r4').width, 36, 'a 571 run keeps its arena');
  // the plan of a :v3 run is the :v2 plan with the angels added (sky-angels.ts, 2026-12-26): the roster among the winged kinds and one lead
  const shape = (plan: any[]) => plan.map((w) => ({ kinds: w.boss || w.echoes?.length ? w.kinds : w.kinds.filter((k: string) => !rosterKinds('winged').includes(k)), traits: w.traits, boss: w.boss, echoes: w.echoes?.length ?? null })); // which echoes come is hashed from the run's own id
  for (const mode of ['rush', 'cloud', 'gauntlet']) for (const t of [0, 3, 6, 9]) { const id = `skyland:S:1,1:m${mode}:v3:t${t}:r2`, a = skylandPlan(id, { worldBeasts: BEASTS }), b = skylandPlan(id.replace(':v3:', ':v2:'), { worldBeasts: BEASTS });
    assert.deepEqual(shape(a), shape(b)); assert.equal(a.filter((w: any) => w.lead).length, 1, 'one lead'); a.forEach((w: any, i: number) => assert.ok(w.count <= b[i].count && w.count + (w.lead ? 1 : 0) <= SKY_ISLES.maxFoes)); assert.ok(b.every((w: any) => !w.lead)); }
});

test('determinism: the same run lays the same islands every time, from fresh saves and after a reload', () => {
  for (let i = 0; i < 12; i++) { const id = runId('D', i); assert.equal(JSON.stringify(grand('D', id)), JSON.stringify(grand('D', id)), id); }
  const id = 'skyland:DET:5,-3:mgauntlet:v3:t4:r9', a = freshSave(), b = freshSave(); a.seed = b.seed = 'DET';
  const ma: any = generatePinnedDungeon(a, id), mb: any = generatePinnedDungeon(b, id); assert.equal(JSON.stringify([ma.tiles, ma.objects, ma.skyIsles, ma.skyGrand]), JSON.stringify([mb.tiles, mb.objects, mb.skyIsles, mb.skyGrand]), 'two fresh loads match');
  const s = freshSave(); s.seed = 'DET'; s.consequences.dungeons[id] = { discovered: true, bypassed: false, visits: 1, abandoned: 0, guardianDefeated: false, resolved: false, visitOpen: true, skyWave: 0 } as any;
  Object.assign(s.session, { area: 'dungeon', rx: 5, ry: -3, x: 10, y: 10, activeDungeonId: id, dungeonReturn: { rx: 5, ry: -3, x: 16, y: 16 } });
  const g: any = new Game(s, 0); assert.equal(g.map.layout, 'sky-grand'); const tiles = JSON.stringify(g.map.tiles);
  const back: any = new Game(migrateSave(structuredClone(g.exportSnapshot(100))), 100); assert.equal(JSON.stringify(back.map.tiles), tiles, 'the same islands after a reload');
  assert.deepEqual(back.map.objects.filter((o: any) => o.skyDecor).map((o: any) => [o.kind, o.x, o.y]), g.map.objects.filter((o: any) => o.skyDecor).map((o: any) => [o.kind, o.x, o.y]));
});

test('route proofs over 1800 maps: every island, landing, round, chest and way reached on foot by the Wayfarer and by foes, no fall, nothing cut off', () => {
  let maps = 0, layered = 0, flat = 0; const counts = new Set(), looks = new Set(), motifs = new Set(), shapes = new Set();
  for (const seed of ['A', 'B', 'SKY', 'VISCERA', 'CORRIDOR-X', 'Z9']) for (let i = 0; i < 300; i++) {
    const id = runId(seed, i), n = 3 + (i % 3), m: any = grand(seed, id, n), W = m.width, T = m.tiles; maps++;
    assert.ok(m.diagnostic.reachable, id); assert.equal(m.skyIsles.length, n); counts.add(n); looks.add(m.skyGrand.look); motifs.add(m.skyGrand.motif); shapes.add(createHash('md5').update(JSON.stringify(T.map((t: any) => t.blocked ? 0 : t.elev + 1))).digest('hex'));
    if (m.skyGrand.attempt < 0) flat++; if (new Set(m.skyGrand.levels).size >= 2 || T.some((t: any) => t.slope)) layered++;
    const entry = m.entry.y * W + m.entry.x, me = walk(m, entry, WALKER), foe = walk(m, entry, FOE);
    for (let i2 = 0; i2 < T.length; i2++) { const t = T[i2]; if (t.blocked) continue; assert.ok(me[i2] && foe[i2], `${id}: ${t.x},${t.y} cut off`);
      for (const [dx, dy] of N4) { const u = T[i2 + dy * W + dx]; if (u && !u.blocked) assert.ok(Math.abs((u.elev || 0) - (t.elev || 0)) <= 1, `${id}: a drop of two levels at ${t.x},${t.y}`); }
      if (t.landscape !== 'skylands') assert.fail('every tile is the Skylands\' own'); }
    for (const q of m.skyIsles) { const at = (p: any) => me[p.y * W + p.x] === 1; assert.ok(at(q.landing), `${id}: island ${q.k} landing`); assert.ok(q.open.length >= SKY_GRAND.minOpen, `${id}: room on island ${q.k}`);
      assert.ok(q.open.every((p: any) => at(p) && T[p.y * W + p.x].skyIsle === q.k && !T[p.y * W + p.x].slope)); }
    for (const o of m.objects) if (!o.skyDecor) { assert.ok(me[o.y * W + o.x] === 1 && !T[o.y * W + o.x].blocked, `${id}: ${o.id} on open ground`); assert.ok(!m.skyIsles.some((q: any) => q.landing.x === o.x && q.landing.y === o.y), `${id}: ${o.id} not where you land`); }
    const last = m.skyIsles[n - 1], chest = m.objects.find((o: any) => o.skyChest), down = m.objects.find((o: any) => o.skyFinal);
    assert.equal(T[chest.y * W + chest.x].skyIsle, last.k); assert.equal(T[down.y * W + down.x].skyIsle, last.k); assert.equal(T[m.entry.y * W + m.entry.x].skyIsle, 0);
    assert.ok(T.some((t: any) => t.skyPath), 'sky-paths join the islands');
  }
  assert.ok(maps >= 1800); assert.deepEqual([...counts].sort(), [3, 4, 5]); assert.deepEqual([...looks].sort(), [...SKY_LOOK_IDS].sort()); assert.deepEqual([...motifs].sort(), [...SKY_GRAND.motifs].sort());
  assert.equal(shapes.size, maps, 'no two Skylands alike'); assert.ok(layered / maps > .97, `layered: ${layered}/${maps}`); assert.ok(flat / maps < .01, `flat fallback: ${flat}/${maps}`);
});

test('walked with the real movement rules: from the way in up every stair to every island, the chest and the way down, never falling', () => {
  const idle = (x: number, y: number) => ({ state: { x, y }, consume: () => false, held: () => false });
  for (const id of ['skyland:WALK:2,3:mrush:v3:t0:r1', 'skyland:WALK:4,-1:mcloud:v3:t3:r2', 'skyland:WALK:-6,2:mgauntlet:v3:t6:r3']) {
    const s = freshSave(); s.seed = 'WALK'; s.worldBeasts = structuredClone(BEASTS) as any; s.consequences.dungeons[id] = { discovered: true, bypassed: false, visits: 1, abandoned: 0, guardianDefeated: false, resolved: true, visitOpen: true, skyWave: 9 } as any;
    Object.assign(s.session, { area: 'dungeon', rx: 2, ry: 3, x: 0, y: 0, activeDungeonId: id, dungeonReturn: { rx: 2, ry: 3, x: 16, y: 16 } });
    const g: any = new Game(s, 0), m = g.map, W = m.width; g.enemies = []; g.player.invulnerableUntil = 1e15; const hp = g.player.hp;
    const beside = (o: any) => N4.map(([dx, dy]) => ({ x: o.x + dx, y: o.y + dy })).find((p) => { const t = m.tiles[p.y * W + p.x]; return t && !t.blocked && !m.objects.some((q: any) => q.x === p.x && q.y === p.y); }); // a thing is reached from beside it
    const goals = [...m.skyIsles.map((q: any) => q.landing), beside(m.objects.find((o: any) => o.skyChest)), beside(m.objects.find((o: any) => o.skyFinal))];
    let at = { ...beside(m.objects.find((o: any) => o.id === 'arena-exit')) }, t = 1000, levels = new Set<number>(); const solid = new Set(m.objects.filter((o: any) => !o.skyDecor).map((o: any) => o.y * W + o.x)); // the chest, the ways and the dais stand solid
    g.player.x = at.x; g.player.y = at.y - .25;
    for (const goal of goals) { // the tile path (canStep, the Wayfarer on foot), then steered along it a frame at a time
      const prev = new Int32Array(m.tiles.length).fill(-1), from = at.y * W + at.x, to = goal.y * W + goal.x, q = [from]; prev[from] = from;
      for (let k = 0; k < q.length && prev[to] < 0; k++) { const x = q[k] % W, y = (q[k] / W) | 0; for (const [dx, dy] of N4) { const j = (y + dy) * W + x + dx; if (prev[j] >= 0 || m.tiles[j]?.blocked !== false || solid.has(j) || !canStep(WALKER, m, W, x, y, x + dx, y + dy)) continue; prev[j] = q[k]; q.push(j); } }
      assert.ok(prev[to] >= 0, `${id}: a way to ${goal.x},${goal.y}`); const path: number[] = []; for (let c = to; c !== from; c = prev[c]) path.unshift(c);
      for (const c of path) { const tx = c % W, ty = (c / W) | 0; let k = 0;
        for (; k < 90; k++) { const dx = tx - g.player.x, dy = ty - .25 - g.player.y, d = Math.hypot(dx, dy); if (d < .18) break; t += 16; g.update(.016, idle(dx / d, dy / d), t); assert.equal(g.fall?.z ?? null, null, `${id}: no fall`); }
        assert.ok(k < 90, `${id}: stuck short of ${tx},${ty}`); levels.add(Math.round(elevationAt(m, W, g.player.x, g.player.y))); }
      at = { x: goal.x, y: goal.y };
    }
    assert.equal(g.player.hp, hp, `${id}: unhurt`); assert.ok(levels.size >= 2, `${id}: climbed (${[...levels]})`);
  }
});

test('object and draw bounds: map, dressing, Close View props per tier and terrain, generation time measured', () => {
  const L = SKY_GRAND.grid, full = (L.cols * L.cell + 2 * L.pad) * (L.rows * L.cell + 2 * L.pad), ms: number[] = []; let maxDecor = 0, maxTiles = 0, maxTerrain = 0; const maxProps: any = { low: 0, balanced: 0, full: 0 };
  for (let i = 0; i < 240; i++) {
    const id = runId('BOUND', i), n = 3 + (i % 3), t0 = performance.now(), m: any = grand('BOUND', id, n); ms.push(performance.now() - t0);
    assert.ok(m.width <= 128 && m.height <= 128 && m.tiles.length <= Math.min(16384, full), 'within the open scene\'s map budget'); maxTiles = Math.max(maxTiles, m.tiles.length);
    const decor = m.objects.filter((o: any) => o.skyDecor).length; assert.ok(decor <= SKY_GRAND.decor.max); assert.ok(m.objects.length <= OUTDOOR.props.max, 'every prop drawn'); maxDecor = Math.max(maxDecor, decor);
    const R = outdoorRelief(m);
    for (const tier of ['low', 'balanced', 'full']) { outdoorTreeDressQuality(tier); const p = outdoorProps(m, (x: number, y: number) => outdoorSurfaceZ(R, x, y)); const sky = p.objects.filter((o: any) => o.skyDecor);
      const bound = sky.reduce((a: number, o: any) => a + OUTDOOR.props.kinds[o.kind].maxVerts, 0); assert.ok(bound <= SKY_PROPS.budget[tier], `${tier}: ${bound}`); maxProps[tier] = Math.max(maxProps[tier], p.verts);
      if (tier === 'low') assert.ok(!sky.some((o: any) => SKY_PROPS.lowSkip.includes(o.kind)), 'no falls or shafts on the low tier'); }
    outdoorTreeDressQuality('balanced'); const sc = outdoorScene(m, true); maxTerrain = Math.max(maxTerrain, sc.ground.verts);
    const kept = skySeaSkirt(m.tiles, m.width, m.height, SKY_PROPS.seaReach).reduce((a: number, v: number) => a + v, 0); assert.ok(sc.ground.verts <= kept * 30, 'the terrain only where it is kept');
  }
  ms.sort((a, b) => a - b); const med = ms[ms.length >> 1], p95 = ms[Math.floor(ms.length * .95)];
  console.log(`v3 generation ms median ${med.toFixed(1)} p95 ${p95.toFixed(1)}; tiles max ${maxTiles}; dressing max ${maxDecor}; prop verts max ${JSON.stringify(maxProps)}; terrain verts max ${maxTerrain}`);
  assert.ok(med < 60, `generation median ${med} ms`); assert.ok(maxTerrain <= 24000, `terrain ${maxTerrain}`); assert.ok(maxProps.full <= SKY_PROPS.budget.full);
  const src = readFileSync(new URL('../src/landscape-render.ts', import.meta.url), 'utf8'), body = src.slice(src.indexOf('const skyBox = '), src.indexOf('\n}\n', src.indexOf('export function drawSkyDecor')));
  assert.ok(!/grad\(|createLinearGradient|createRadialGradient|new [A-Z]|\bof \[/.test(body), 'the dressing draws without allocating a frame');
  const gen = readFileSync(new URL('../src/arenas.ts', import.meta.url), 'utf8'); assert.ok(!/new Map\(|setInterval/.test(gen.slice(gen.indexOf('export function generateSkyIslesGrand'))), 'no caches kept');
});

test('exact resume on a raised terrace mid-round: the same islands, place, height, island and round', () => {
  const id = 'skyland:RES:7,2:mcloud:v3:t0:r3', s = freshSave(); s.seed = 'RES'; s.consequences.dungeons[id] = { discovered: true, bypassed: false, visits: 1, abandoned: 0, guardianDefeated: false, resolved: false, visitOpen: true, skyWave: 1 } as any;
  Object.assign(s.session, { area: 'dungeon', rx: 7, ry: 2, x: 0, y: 0, activeDungeonId: id, dungeonReturn: { rx: 7, ry: 2, x: 16, y: 16 } });
  const g: any = new Game(s, 1000), m = g.map, W = m.width; assert.equal(m.layout, 'sky-grand'); g.player.invulnerableUntil = 1e15;
  const live = g.enemies.filter((e: any) => !e.dead); assert.ok(live.length >= 2, 'the second round stands');
  const terrace = m.tiles.find((t: any) => t.skyIsle === 1 && !t.blocked && !t.slope && t.elev > m.skyGrand.levels[1]); assert.ok(terrace, 'a terrace on island 2');
  g.player.x = terrace.x; g.player.y = terrace.y - .25; live[0].hp = 0; live[0].dead = true; g.defeatEnemy(live[0]);
  const back: any = new Game(migrateSave(structuredClone(g.exportSnapshot(2000))), 2000);
  assert.equal(back.areaId(), id); assert.equal(JSON.stringify(back.map.tiles), JSON.stringify(m.tiles)); assert.equal(back.playerIsle(), 1);
  assert.ok(Math.abs(back.player.x - g.player.x) < 1e-9 && Math.abs(back.player.y - g.player.y) < 1e-9, 'the same spot');
  assert.equal(elevationAt(back.map, W, back.player.x, back.player.y), terrace.elev, 'at the terrace\'s height');
  assert.deepEqual(back.enemies.filter((e: any) => !e.dead).map((e: any) => e.id).sort(), live.slice(1).map((e: any) => e.id).sort(), 'the round as it was left');
  assert.equal(back.save.consequences.dungeons[id].skyWave, 1);
});

class StubGL { constructor() { let next = 1; const c = new Map(); return new Proxy(this, { get: (o: any, k: any) => { if (k in o) return o[k]; if (typeof k === 'string' && /^[A-Z][A-Z0-9_]+$/.test(k)) { if (!c.has(k)) c.set(k, next++); return c.get(k); } return () => {}; } }); }
  isContextLost() { return false; } getError() { return (this as any).NO_ERROR; } getExtension() { return null; } createShader() { return {}; } getShaderParameter() { return true; }
  createProgram() { return {}; } getProgramParameter(_p: any, k: any) { return k === (this as any).ACTIVE_UNIFORMS || k === (this as any).ACTIVE_ATTRIBUTES ? 0 : true; } createBuffer() { return {}; } createVertexArray() { return {}; } createTexture() { return {}; } }
function ctx2d() { return new Proxy({ canvas: null as any, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) },
  { get: (o: any, k: any) => k in o ? o[k] : () => {}, set: (o: any, k: any, v: any) => { o[k] = v; return true; } }); }
test('Close View at every tier and in the ordinary view: drawn as open air (heaven sky, ivory faces, props), within the props budget, reduced motion too', () => {
  const id = 'skyland:CV:3,4:mgauntlet:v3:t3:r7', s = freshSave(); s.seed = 'CV'; s.consequences.dungeons[id] = { discovered: true, bypassed: false, visits: 1, abandoned: 0, guardianDefeated: false, resolved: true, visitOpen: true, skyWave: 9 } as any;
  Object.assign(s.session, { area: 'dungeon', rx: 3, ry: 4, x: 0, y: 0, activeDungeonId: id, dungeonReturn: { rx: 3, ry: 4, x: 16, y: 16 } });
  const g: any = new Game(s, 0); g.enemies = []; g.player.x = g.map.entry.x; g.player.y = g.map.entry.y - 1.25;
  assert.equal(outdoorSkyId(g.map), 'heaven'); assert.ok(SKY_GRAND.moods.includes(outdoorMoodId(g.map)), 'the run\'s own mood');
  const look = skyLookOf(g.map); assert.ok(look); for (const k of Object.values(SKY_GRAND.kinds)) { assert.ok(ATLAS_TILE_COLORS[k as string], `${k} has an Atlas colour`); assert.match(skyLookTile(look, k as string)!, /^#[0-9a-f]{6}$/); }
  const screen: any = ctx2d(); screen.canvas = { width: 390, height: 844 }; let T = 1000;
  // the ordinary view first (no Close View)
  for (let i = 0; i < 3; i++) { T += 16; render(screen, g, 390, 844, T); }
  const prev = (globalThis as any).WebGL2RenderingContext, gl: any = new StubGL(); let made = 0; (globalThis as any).WebGL2RenderingContext = StubGL;
  setCloseViewCanvasFactory(() => { if (++made === 1) return { width: 390, height: 844, getContext: () => ctx2d() }; return { width: 390, height: 844, addEventListener() {}, getContext: (k: string) => k === 'webgl2' ? gl : ctx2d() }; });
  CLOSE_VIEW_HOOKS.gl = true; resetCloseViewGL(); resetCloseViewCamera(); g.save.overworldCloseView = true;
  try {
    for (const tier of ['low', 'balanced', 'full']) for (const reduceMotion of [false, true]) { g.presentation = { effectiveQuality: tier, reduceMotion };
      for (let i = 0; i < 3; i++) { T += 16; g.update(.016, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, T); render(screen, g, 390, 844, T); }
      assert.equal(closeViewShowing(g), true, `${tier}${reduceMotion ? ' reduced' : ''}: Close View draws the islands`);
      const sc = outdoorScene(g.map, true); assert.ok(sc.props.verts > 0 && sc.props.verts <= SKY_PROPS.budget[tier] + 4 * OUTDOOR.props.maxVerts, `${tier}: props ${sc.props.verts}`);
      let faces = 0; for (let v = 9; v < sc.ground.data.length; v += 10) if (sc.ground.data[v] === 7) faces++; assert.ok(faces > 0, 'the islands\' ivory cliffs (face kind 7)'); }
  } finally { CLOSE_VIEW_HOOKS.gl = null; resetCloseViewGL(); resetCloseViewCamera(); setCloseViewCanvasFactory(null); outdoorTreeDressQuality('balanced'); if (prev === undefined) delete (globalThis as any).WebGL2RenderingContext; else (globalThis as any).WebGL2RenderingContext = prev; }
  assert.ok(SKY_FACE.light[0] > .5 && SKY_FACE.goldMix > 0, 'faces read ivory with a gold course');
});

test('the angels\' slot: an empty roster changes nothing; an entry joins only :v3 runs of its mode and tier; perches stand on the islands', () => {
  const kept = [...SKY_ANGELS.roster]; assert.deepEqual(kept.map((a: any) => a.kind), ANGEL_ROSTER.map((a: any) => a.kind), 'the angels on the roster (sky-angels.ts)'); assert.deepEqual(skyAngelKinds('skyland:S:1,1:mcloud:v3:t0:r1', 'winged'), rosterKinds('winged')); assert.deepEqual(skyAngelKinds('skyland:S:1,1:mcloud:v2:t0:r1', 'winged'), rosterKinds('winged'), '(the roster read by id; :v2 plans never call it)'); (SKY_ANGELS.roster as any[]).length = 0; // the slot itself, emptied
  assert.deepEqual(skyAngelKinds('skyland:S:1,1:mcloud:v3:t0:r1', 'winged'), []);
  const v3 = 'skyland:S:1,1:mcloud:v3:t4:r1', v2 = v3.replace(':v3:', ':v2:'), before2 = JSON.stringify(skylandPlan(v2, { worldBeasts: BEASTS }));
  (SKY_ANGELS.roster as any[]).push({ kind: 'testSeraph', role: 'winged', weight: 2, minTier: 3, modes: ['cloud', 'gauntlet'] }, { kind: 'testCherub', role: 'keeper', weight: 1, minTier: 0 });
  try {
    assert.deepEqual(skyAngelKinds(v3, 'winged'), ['testSeraph', 'testSeraph']); assert.deepEqual(skyAngelKinds('skyland:S:1,1:mcloud:v3:t2:r1', 'winged'), [], 'below its Ascension');
    assert.ok(skylandPlan(v3, { worldBeasts: BEASTS }).every((w: any) => w.kinds.includes('testSeraph')), 'in every winged round of a :v3 cloud hold');
    assert.ok(skylandPlan('skyland:S:1,1:mrush:v3:t0:r1', { worldBeasts: BEASTS }).every((w: any) => w.kinds.includes('testCherub')), 'keepers in a :v3 rush');
    assert.equal(JSON.stringify(skylandPlan(v2, { worldBeasts: BEASTS })), before2, ':v2 never takes them');
  } finally { (SKY_ANGELS.roster as any[]).length = 0; (SKY_ANGELS.roster as any[]).push(...kept); }
  for (let i = 0; i < 40; i++) { const m: any = grand('P', runId('P', i)); assert.equal(m.skyGrand.perches.length, m.skyIsles.length);
    const last = m.skyIsles.length - 1; assert.ok(m.skyGrand.perches[last].length >= 1, 'the set piece keeps a perch');
    for (let k = 0; k <= last; k++) for (let j = 0; j < 3; j++) { const p = skyAngelPerch(m, k, j); if (!p) continue; const t = m.tiles[p.y * m.width + p.x]; assert.ok(t && t.landscape === 'skylands', 'a perch on the map'); } }
});
