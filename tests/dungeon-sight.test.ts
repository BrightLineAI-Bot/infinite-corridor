// Dungeon sight (Tim, 2026-12-22): "I'm in a Starfield dungeon right now and it's not tight... what we can see, and when the floor
// becomes visible. I just keep dying. The same thing happens in the Threefold Deep." And: "It's not showing me the percentage of a
// dungeon I've traversed, of the walkable squares."
// Before: discovery revealed only the 6x6 chunk holding the Wayfarer's sprite origin (her top-left), so the one-tile walkway she stood
// on could stay fogged while the void beside it showed, the floor a step ahead stayed fog until she was on it, a Starfield too large
// to cache (most phones at 2x) drew no rafts in the standard view, and the charted share sat at the end of an ellipsised title.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, chasmRoll } from '../src/game.ts';
import * as DF from '../src/dungeon-framework.ts';
const { dungeonTileVisibility, chartableGround, DUNGEON_CHUNK_SIZE } = DF;
// Read through the module so that, run against the code before this change, each test fails on what it checks (not on a missing name).
const DUNGEON_SIGHT = DF.DUNGEON_SIGHT || { reach: 2.5, margin: 2, around: 4.5, ahead: 7.5 }, dungeonSightOf = (m) => DF.dungeonSightOf?.(m) ?? null;
import { drawHazardBrinks } from '../src/landscape-render.ts';
import { render, CHASM_STARS } from '../src/renderer.ts';
import { farSleepSection } from '../src/landscape.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const seen = (m, x, y) => dungeonTileVisibility(m, x, y) !== 'unseen';
function starfield(seed, n, sleep = false) { const out = []; for (let x = 1; x < 900 && out.length < n; x++) { const id = `dungeon:${seed}:g1:${x}:${x % 7}:room`; if (chasmRoll(seed, id) && (sleep || !farSleepSection(x, x % 7))) out.push({ id, rx: x, ry: x % 7 }); } return out; }
function enter(seed, id, rx = 3, ry = 2) {
  const s = freshSave(); s.seed = seed; s.session.activeDungeonId = id; s.session.dungeonReturn = { rx, ry, x: 16, y: 16 };
  const g = new Game(s, 0); g.loadArea('dungeon', false); g.enemies = []; return { s, g };
}
// Stand with feet on tile (tx, ty), the sprite's origin `lift` above the tile's top edge (Tim stood at y = row - .08), moving `dir`.
function stand(g, tx, ty, dir, lift = .5) { Object.assign(g.player, { x: tx - .12, y: ty - .75 + lift, lastMoveVector: dir }); g.updateDungeonDiscovery(true); }
const DIRS = [{ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: 0, y: 1 }];
// Tiles a step or jump can reach from (tx, ty): open ground within the jump's reach, joined to her through open ground in a few steps.
function inReach(m, tx, ty) {
  const W = m.width, H = m.height, r = DUNGEON_SIGHT.reach, out = [], dist = new Map([[ty * W + tx, 0]]), q = [ty * W + tx];
  for (let i = 0; i < q.length; i++) { const k = q[i], x = k % W, y = (k - x) / W, d = dist.get(k); if (Math.hypot(x - tx, y - ty) <= r) out.push(m.tiles[k]); if (d >= 4) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, n = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || dist.has(n) || m.tiles[n].blocked) continue; dist.set(n, d + 1); q.push(n); } }
  return out;
}

test('the sight is data: a jump\'s reach plus a margin all round, more ahead; only Starfields and the Threefold Deep', () => {
  assert.equal(DUNGEON_SIGHT.around, DUNGEON_SIGHT.reach + DUNGEON_SIGHT.margin);
  assert.ok(DUNGEON_SIGHT.reach >= 2.4, 'at least a quickened jump (JUMP.base 520 ms and ranks at 2.4 tiles a second) and a dodge');
  assert.ok(DUNGEON_SIGHT.ahead > DUNGEON_SIGHT.around);
  assert.ok(CHASM_STARS.penumbra.inner >= DUNGEON_SIGHT.around, 'the Starfield dark starts past her sight, not inside it');
  const [{ id }] = starfield('SIGHT0', 1), { g } = enter('SIGHT0', id); assert.equal(dungeonSightOf(g.map), DUNGEON_SIGHT);
  const tf = enter('SIGHT0', 'dungeon:SIGHT0:g1:4:3:d:deep-v2:threefold').g; assert.equal(dungeonSightOf(tf.map), DUNGEON_SIGHT);
  const plain = enter('SIGHT0', 'dungeon:SIGHT0:g1:1:1:plain-room'); if (!plain.g.map.chasm) assert.equal(dungeonSightOf(plain.g.map), null, 'other dungeons keep the chunk rule');
});

test('Tim\'s walkway: standing on a one-tile walkway at a chunk\'s top row, facing west, its floor and the turn ahead are in sight', () => {
  // A synthetic Starfield with the layout he died on: a walkway along the top row of a chunk, void above and below, the chunk to the
  // east charted, the Wayfarer at x - .12, y = row - .08 (her origin in the chunk above, her feet on the walkway), moving west.
  let hit = null;
  for (const { id, rx, ry } of starfield('SYNTH-STAR', 400, true)) { const { g, s } = enter('SYNTH-STAR', id, rx, ry), m = g.map, W = m.width, at = (x, y) => m.tiles[y * W + x], fl = (t) => t && !t.blocked && !t.chasm;
    const t = m.tiles.find((t) => t.x % 6 === 5 && t.y % 6 === 0 && t.y >= 6 && [0, 1, 2, 3, 4, 5].every((k) => fl(at(t.x - 2 + k, t.y)) && at(t.x - 2 + k, t.y - 1)?.chasm && at(t.x - 2 + k, t.y + 1)?.chasm));
    if (t) { hit = { g, s, t }; break; } }
  assert.ok(hit, 'a Starfield with that walkway'); const { g, t } = hit, m = g.map;
  stand(g, t.x, t.y, { x: -1, y: 0 }, .67);
  for (let x = t.x - 2; x <= t.x; x++) assert.ok(seen(m, x, t.y), `the walkway tile ${x},${t.y} under and ahead of her is in sight`);
  for (let x = t.x - 2; x <= t.x + 1; x++) { assert.ok(seen(m, x, t.y - 1), 'the void above is drawn as void'); assert.ok(seen(m, x, t.y + 1), 'and below'); }
  assert.ok(seen(m, Math.max(0, t.x - 7), t.y), 'the way ahead, 7 tiles west');
});

test('walkable floor and the drop within a step or jump of the Wayfarer are never fogged (Starfields, many seeds and spots)', () => {
  let spots = 0;
  for (const seed of ['SIGHT1', 'SIGHT2', 'SIGHT3']) for (const { id, rx, ry } of starfield(seed, 4)) {
    const { g } = enter(seed, id, rx, ry), m = g.map, W = m.width;
    const floor = m.tiles.filter((t) => !t.blocked && !t.chasm);
    for (let i = 0; i < floor.length; i += 9) { const t = floor[i];
      for (const [j, lift] of [.5, .67, .92].entries()) { // feet anywhere on the tile, the origin above it as it may be
        // a fresh floor each time: nothing charted before
        g.map._dungeonRevealed = new Set(); g.save.consequences.dungeons[g.areaId()].discovery = { schema: 1, levels: {} };
        stand(g, t.x, t.y, DIRS[(i + j) % 4], lift); spots++;
        for (const q of inReach(m, t.x, t.y)) assert.ok(seen(m, q.x, q.y), `${id}: ${q.chasm ? 'drop' : 'floor'} ${q.x},${q.y} within reach of ${t.x},${t.y} is fogged`);
      } }
    assert.ok(W > 0);
  }
  assert.ok(spots > 300, `${spots} spots`);
});

test('the Threefold Deep: floor within a step or jump is in sight; a wall still hides the next room', () => {
  let spots = 0, hidden = 0;
  for (const seed of ['TF1', 'TF2']) { const { g } = enter(seed, `dungeon:${seed}:g1:4:3:d:deep-v2:threefold`, 4, 3), m = g.map;
    const floor = m.tiles.filter((t) => !t.blocked);
    for (let i = 0; i < floor.length; i += 23) { const t = floor[i]; g.map._dungeonRevealed = new Set(); g.save.consequences.dungeons[g.areaId()].discovery = { schema: 1, levels: {} };
      stand(g, t.x, t.y, DIRS[i % 4], .5); spots++;
      for (const q of inReach(m, t.x, t.y)) assert.ok(seen(m, q.x, q.y), `${seed}: floor ${q.x},${q.y} within reach of ${t.x},${t.y} is fogged`);
      hidden += m.dungeonContract.graph.chunks.filter((c) => !m._dungeonRevealed.has(c.id) && Math.hypot(c.x + 3 - t.x, c.y + 3 - t.y) < DUNGEON_SIGHT.around + 3).length; } }
  assert.ok(spots > 100, `${spots}`); assert.ok(hidden > 0, 'chunks near her but behind walls stay fogged');
});

test('the reveal reaches ahead of her movement, farther than all round, and follows a turn at once', () => {
  const [{ id, rx, ry }] = starfield('AHEAD', 1), { g } = enter('AHEAD', id, rx, ry), m = g.map, C = DUNGEON_CHUNK_SIZE;
  const t = m.tiles.find((q) => !q.blocked && !q.chasm && q.x > 12 && q.x < m.width - 12 && q.y > 12 && q.y < m.height - 12);
  for (const dir of DIRS) { g.map._dungeonRevealed = new Set(); g.save.consequences.dungeons[g.areaId()].discovery = { schema: 1, levels: {} };
    stand(g, t.x, t.y, dir); const fx = g.player.x + .5, fy = g.player.y + .75, ax = fx + dir.x * DUNGEON_SIGHT.ahead, ay = fy + dir.y * DUNGEON_SIGHT.ahead;
    assert.ok(seen(m, Math.floor(ax), Math.floor(ay)), `ahead ${dir.x},${dir.y}: ${DUNGEON_SIGHT.ahead} tiles`);
    const bx = fx - dir.x * DUNGEON_SIGHT.ahead, by = fy - dir.y * DUNGEON_SIGHT.ahead, near = (x, y) => Math.abs(Math.floor(x / C) - Math.floor(fx / C)) + Math.abs(Math.floor(y / C) - Math.floor(fy / C));
    if (near(bx, by) >= 2) assert.ok(!seen(m, Math.floor(bx), Math.floor(by)), 'behind her, as far back, is not revealed: the reach is ahead');
  }
  // In play: the frame her feet reach a tile the sight is current (a turn re-sights without a step).
  g.map._dungeonRevealed = new Set(); g.save.consequences.dungeons[g.areaId()].discovery = { schema: 1, levels: {} }; stand(g, t.x, t.y, { x: 1, y: 0 });
  g.player.lastMoveVector = { x: 0, y: 1 }; g.updateDungeonDiscovery(); assert.ok(seen(m, t.x, Math.floor(g.player.y + .75 + DUNGEON_SIGHT.ahead)));
});

test('the void edge is drawn: a walkway beside the drop gets its rim the moment it is in sight', () => {
  const edge = (m) => m.tiles.find((q) => !q.blocked && !q.chasm && m.tiles[(q.y - 1) * m.width + q.x]?.chasm && q.y % 6 === 0 && q.y > 0);
  const { g } = starfield('RIM', 20).map(({ id, rx, ry }) => enter('RIM', id, rx, ry)).find(({ g }) => g.map.chasm && edge(g.map)), m = g.map, W = m.width, t = edge(m);
  assert.ok(t, 'a walkway edge at a chunk corner'); g.map._dungeonRevealed = new Set(); g.save.consequences.dungeons[g.areaId()].discovery = { schema: 1, levels: {} };
  stand(g, t.x, t.y, { x: -1, y: 0 }, .5);
  const fills = []; const ctx = new Proxy({}, { get: (o, k) => k === 'fillRect' ? (...a) => fills.push([o.fillStyle, ...a]) : (o[k] ?? (() => {})), set: (o, k, v) => (o[k] = v, true) });
  drawHazardBrinks(ctx, m, W, t.x - 3, t.y - 3, t.x + 3, t.y + 3, 40, (x, y) => seen(m, x, y));
  assert.ok(fills.some(([c, x, y]) => c === '#e9dfc6' && Math.floor(x / 40) === t.x && Math.floor(y / 40) === t.y), 'the rim on the walkway she stands on');
});

// Rafts in the standard view's per-tile ground (a Starfield too large to cache at the screen's density, as on most phones at 2x).
class Canvas { constructor(w, h) { this.width = w; this.height = h; this.calls = []; const calls = this.calls, state = {}; this.ctx = new Proxy({ canvas: this, createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), measureText: (s) => ({ width: String(s).length * 7 }) }, { get: (o, k) => k in o ? o[k] : k in state ? state[k] : (...a) => { calls.push([k, state.fillStyle, ...a]); }, set: (o, k, v) => { state[k] = v; return true; } }); } getContext() { return this.ctx; } }
test('a Starfield drawn tile by tile (no ground cache) still draws its rafts', () => {
  const prior = globalThis.OffscreenCanvas; delete globalThis.OffscreenCanvas;
  try {
    const { g } = starfield('RAFT', 20).map(({ id, rx, ry }) => enter('RAFT', id, rx, ry)).find(({ g }) => g.map.movers?.length), m = g.map; assert.ok(m.movers.length, 'rafts');
    const raft = m.movers[0], p = raft.pts[0]; Object.assign(g.player, { x: p.x - 1, y: p.y - .75 }); m._dungeonRevealMode = 'full';
    const c = new Canvas(576, 480); render(c.ctx, g, 576, 480, 1000);
    assert.ok(c.calls.some(([k, fill]) => k === 'fillRect' && (fill === '#cfc6b4' || fill === '#4d4a52')), 'a raft (risen or level #cfc6b4, sunken #4d4a52) is drawn');
  } finally { if (prior !== undefined) globalThis.OffscreenCanvas = prior; }
});

test('charted ground stays charted over a reload, counted in walkable squares, and shown on the HUD and first in the map title', () => {
  const [{ id, rx, ry }] = starfield('KEEP', 1), { g, s } = enter('KEEP', id, rx, ry), m = g.map, W = m.width;
  const st0 = g.chartFloor(), ground = chartableGround(m); assert.equal(st0.total, ground.tiles, 'the total is the floor\'s walkable squares');
  assert.ok(st0.total > ground.chunks.size, 'squares, not chunks');
  const floor = m.tiles.filter((t) => !t.blocked && !t.chasm); for (let i = 0; i < floor.length; i += 15) stand(g, floor[i].x, floor[i].y, DIRS[i % 4]);
  g.chartFloor(); const before = [...m._dungeonRevealed].sort(), line = g.chartLine(); assert.match(line, /^Charted \d+%$/);
  Object.assign(s.session, { area: 'dungeon', x: g.player.x, y: g.player.y }); s.position = { area: 'dungeon', rx, ry, x: g.player.x, y: g.player.y };
  const again = new Game(migrateSave(JSON.parse(JSON.stringify(s))), 0); assert.equal(again.area, 'dungeon');
  for (const id of before) assert.ok(again.map._dungeonRevealed.has(id), `${id} still charted after the reload`);
  assert.equal(again.chartLine(), line);
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  assert.match(main, /#apCompact"\),"text",`\$\{game\.area==="dungeon"&&game\.chartLine\?\.\(\)\?`\$\{game\.chartLine\(\)\} · `:""/, 'the HUD leads with the charted share in a dungeon');
  assert.match(main, /\$\("#mapTitle"\)\.textContent=local\?`\$\{game\.chartLine\?\.\(\)\?`\$\{game\.chartLine\(\)\} · `:""\}/, 'the map title leads with it (a long floor name was ellipsised over it)');
  // 100% pays once and never again after a reload.
  g.tickCharting(); const a0 = Number(s.perception.aperture) || 0; s.perception.aperture = a0 + 20; g.tickCharting(); // 20 Aperture earned on this floor
  for (const t of floor) stand(g, t.x, t.y, DIRS[0]); g._chartDirty = true; g.tickCharting(); const a1 = s.perception.aperture;
  assert.ok(g.chartFloor().done, 'every walkable square charted'); assert.equal(a1, a0 + 20 + 4, 'the bonus is paid: 20% of the 20 earned');
  const third = new Game(migrateSave(JSON.parse(JSON.stringify(s))), 0); third.tickCharting(); third._chartDirty = true; third.tickCharting(); assert.equal(third.save.perception.aperture, a1, 'once');
  assert.equal(W, m.width);
});
