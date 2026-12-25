// The Shell-Labyrinth's floor and sight (Tim, 2026-12-25: "the floor isn't lining up with the walls... and the fog of war is
// strange: it's not like it is in the Pentagon... things get darker when you're not close enough, but not in the way it's getting
// darker now"). FLAT_INTERIOR_TILES (renderer.ts): an interior heightfield dressed in a landscape's tiles is drawn flat in the
// standard view, every tile on its own cell; LAB_SIGHT_DARK (labyrinths.ts LAB_FOG.penumbra): a labyrinth chamber's dark is the
// Starfield's soft penumbra round her, the ground seen remembered undimmed, the ground never seen dark. Presentation only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { render, rendererDiagnostics, CHASM_STARS, STANDARD_VIEW_FLOOR } from '../src/renderer.ts';
import { LAB_FOG, labyrinthPlan, labFogOf, labFogAt, labFogTile } from '../src/labyrinths.ts';
import { DUNGEON_SIGHT } from '../src/dungeon-framework.ts';
import { interiorTerrain } from '../src/landscape.ts';
import { landscapeTileLift } from '../src/landscape-render.ts';

const W0 = 360, H0 = 640, S = Math.round(Math.max(28, Math.min(44, W0 / 12))); // render()'s tile size at 360 wide
const shellBase = (seed) => `labyrinth:${seed}~shell1:4:4:shell`;
const enter = (seed, base, node) => { const s = freshSave(); s.seed = seed; const g = new Game(s, 0); g.rx = 4; g.ry = 4; g.loadArea('overworld', false);
  s.session.activeDungeonId = `${base}:f${node + 1}`; s.session.dungeonReturn = { rx: 4, ry: 4, x: 16, y: 16 }; g.loadArea('dungeon', false); g.enemies = []; return g; };
// A recording context with no drawImage (so the ground is painted tile by tile, each tile translated to where it is drawn).
function recorder() {
  const calls = { translate: [], fill: [], gradients: [], fillRect: [] }; let fillStyle = '';
  const grad = (kind, a) => { const g = { kind, a, stops: [], addColorStop(o, c) { this.stops.push([o, c]); } }; calls.gradients.push(g); return g; };
  const base = { drawImage: undefined, measureText: (t) => ({ width: String(t).length * 7 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    createRadialGradient: (...a) => grad('radial', a), createLinearGradient: (...a) => grad('linear', a), createPattern: () => null,
    translate(x, y) { calls.translate.push([x, y]); }, fillRect(...a) { calls.fillRect.push([fillStyle, ...a]); } };
  const ctx = new Proxy(base, { get: (o, k) => k in o ? o[k] : k === 'fillStyle' ? fillStyle : () => {}, set: (o, k, v) => { if (k === 'fillStyle') fillStyle = v; return true; } });
  return { ctx, calls };
}

test('FLAT_INTERIOR_TILES: in every Shell-Labyrinth chamber of 6 shells, every raised floor tile in view is drawn on its own cell, flush with the walls beside it, with no lift, cliff face or level marks', () => {
  let chambers = 0, raised = 0, walls = 0; const bad = [];
  for (let i = 0; i < 6; i++) { const seed = `SLS${i}`, base = shellBase(seed), P = labyrinthPlan(base);
    for (const q of P.nodes) { const g = enter(seed, base, q.n), m = g.map, W = m.width; if (!interiorTerrain(m)) continue; chambers++;
      assert.equal(STANDARD_VIEW_FLOOR.flatInterior, true);
      // stand on a raised tile where there is one, so raised floor and its walls are in view
      const up = m.tiles.find((t) => !t.blocked && !t.hole && (t.elev || 0) >= 2 && !t.slope) || m.entry; g.player.x = up.x; g.player.y = up.y - .25; g.labFogTick();
      const { ctx, calls } = recorder(); render(ctx, g, W0, H0, 5000);
      const at = new Set(calls.translate.map(([x, y]) => `${x},${y}`));
      for (const t of m.tiles) { if (!t.landscape || Math.abs(t.x - up.x) > 4 || Math.abs(t.y - up.y) > 4) continue;
        if (t.blocked) { walls++; if (!at.has(`${t.x * S},${t.y * S}`)) bad.push(`${m.id} wall ${t.x},${t.y} not on its cell`); continue; }
        if (t.hole || !((t.elev || 0) > 0)) continue; raised++; const lift = landscapeTileLift(t, S);
        if (!at.has(`${t.x * S},${t.y * S}`)) bad.push(`${m.id}: raised ${t.kind} ${t.x},${t.y} (level ${t.elev}) not drawn on its cell`);
        if (lift > 0 && at.has(`${t.x * S},${t.y * S - lift}`)) bad.push(`${m.id}: raised ${t.kind} ${t.x},${t.y} drawn ${lift.toFixed(1)} px up, over the wall row above`); }
      if (calls.fillRect.some(([style]) => typeof style === 'string' && style.startsWith('rgba(255,246,226,'))) bad.push(`${m.id}: a level's wash drawn on the floor`); } }
  assert.deepEqual(bad.slice(0, 6), []);
  assert.ok(chambers >= 40, `${chambers} chambers with an interior heightfield`); assert.ok(raised > 500 && walls > 500, `${raised} raised floor tiles and ${walls} walls checked`);
  console.log(`# flat floor: ${chambers} chambers, ${raised} raised floor tiles and ${walls} wall tiles in view, every one on its own cell`);
});

test('the chambers themselves are untouched: a digest of 6 shells\' chambers as the game lays them (heights included), and walking and drawing one changes none of its tiles', () => {
  const hash = createHash('sha256'); let n = 0;
  for (let i = 0; i < 6; i++) { const seed = `SLS${i}`, base = shellBase(seed); for (const q of labyrinthPlan(base).nodes) { const m = enter(seed, base, q.n).map; hash.update(JSON.stringify([m.id, m.width, m.tiles, m.objects.map((o) => [o.id, o.kind, o.x, o.y]), m.enemySpawns, m.entry, m.interiorTerrain || null])); /* objects carry runtime state: where and what they are */ n++; } }
  const hex = hash.digest('hex'); console.log(`# ${n} chambers, digest ${hex}`); assert.equal(n, 109); assert.equal(hex, DIGEST, 'the chambers release 1427 lays (the same before this change: no generator is touched)');
  const g = enter('SLS0', shellBase('SLS0'), 0), before = JSON.stringify(g.map.tiles), W = g.map.width;
  for (const t of g.map.tiles) if (!t.blocked && !t.hole) { g.player.x = t.x; g.player.y = t.y - .25; g.labFogTick(); }
  render(recorder().ctx, g, W0, H0, 5000); assert.equal(JSON.stringify(g.map.tiles), before);
});
const DIGEST = '74972af4f5aff271ce433c36f510c4535e7bf04d192923935e8823ee8926fe7c';

test('LAB_SIGHT_DARK: a labyrinth chamber uses the shared sight model: the Starfield\'s penumbra round her (past DUNGEON_SIGHT), the seen ground remembered undimmed, only ground never seen painted dark', () => {
  assert.equal(LAB_FOG.dim, 0, 'no tile-by-tile dim out of sight');
  for (const k of ['inner', 'outer', 'dark']) assert.equal(LAB_FOG.penumbra[k], CHASM_STARS.penumbra[k], `the Starfield's ${k}`);
  assert.ok(LAB_FOG.penumbra.inner >= DUNGEON_SIGHT.around, 'the dark starts past her sight'); assert.ok(LAB_FOG.penumbra.outer <= LAB_FOG.radius + 2, 'and is deep by just past the fog\'s reach');
  assert.deepEqual(LAB_FOG.soft, { low: false, balanced: true, full: true }, 'the quality tiers keep their edges');
  for (const [seed, base] of [['SLS1', shellBase('SLS1')], ['KLS1', 'labyrinth:KLS1:4:4:keep']]) {
    const P = labyrinthPlan(base), q = P.nodes.find((n) => n.kind === 'hall'), g = enter(seed, base, q.n), m = g.map, W = m.width;
    // walk a while: some ground seen and now out of sight
    const open = m.tiles.filter((t) => !t.blocked && !t.hole); for (const t of open.slice(0, 60)) { g.player.x = t.x; g.player.y = t.y - .25; g.labFogTick(); }
    const F = labFogOf(m); let remembered = 0; for (let y = 0; y < F.H; y++) for (let x = 0; x < F.W; x++) if (labFogAt(F, x, y) === 1) remembered++;
    assert.ok(remembered > 0, 'ground seen and out of sight');
    const d0 = rendererDiagnostics(); let frames = 0, radial = null;
    for (let f = 0; f < 30; f++) { const { ctx, calls } = recorder(); render(ctx, g, W0, H0, 1000 + f * 16); frames++;
      // the fog's fills straight onto the view: only the never-seen dark, never a dim over a remembered tile
      const fog = calls.fillRect.filter(([st]) => typeof st === 'string' && st.startsWith(`rgba(${LAB_FOG.rgb},`));
      assert.ok(fog.length > 0 && fog.every(([st]) => st === `rgba(${LAB_FOG.rgb},${LAB_FOG.dark})`), 'only ground never seen is painted');
      const r = calls.gradients.filter((x) => x.kind === 'radial' && x.stops.some(([, c]) => c === `rgba(${LAB_FOG.rgb},${LAB_FOG.penumbra.dark})`)); if (r.length) radial = r[0]; }
    const d1 = rendererDiagnostics(); assert.equal(d1.labSightDraws - (d0.labSightDraws || 0), frames, 'the penumbra each frame');
    assert.ok(radial, 'the penumbra was made');
    const [x0, y0, r0, x1, y1, r1] = radial.a; assert.equal(x0, W0 / 2 + .5 * S); assert.equal(y0, H0 / 2 + .55 * S); assert.equal(x1, x0); assert.equal(y1, y0);
    assert.equal(r0, S * LAB_FOG.penumbra.inner); assert.equal(r1, S * LAB_FOG.penumbra.outer); assert.deepEqual(radial.stops, [[0, `rgba(${LAB_FOG.rgb},0)`], [1, `rgba(${LAB_FOG.rgb},${LAB_FOG.penumbra.dark})`]]);
    // a longer light widens it
    m.lightRadius = LAB_FOG.radius * 1.5; const { ctx, calls } = recorder(); render(ctx, g, W0, H0, 9000); m.lightRadius = 0;
    const wide = calls.gradients.find((x) => x.kind === 'radial' && x.stops.some(([, c]) => c === `rgba(${LAB_FOG.rgb},${LAB_FOG.penumbra.dark})`));
    assert.equal(wide.a[2], S * LAB_FOG.penumbra.inner * 1.5); assert.equal(wide.a[5], S * LAB_FOG.penumbra.outer * 1.5);
  }
  // the gradient is made once while nothing changes (one context, one screen): bounded, nothing new a frame
  const g = enter('SLS2', shellBase('SLS2'), 0), { ctx } = recorder(); render(ctx, g, W0, H0, 1000); const b0 = rendererDiagnostics().labSightBuilds;
  for (let f = 0; f < 60; f++) render(ctx, g, W0, H0, 1016 + f * 16); assert.equal(rendererDiagnostics().labSightBuilds, b0, 'standing still: no new gradient');
  // still: reduced motion draws the same dark
  g.presentation = { ...(g.presentation || {}), reduceMotion: true }; const rm = recorder(); render(rm.ctx, g, W0, H0, 2000);
  assert.ok(rm.calls.fillRect.some(([st]) => st && typeof st === 'object' && st.kind === 'radial'), 'reduced motion keeps the dark');
});

test('outside labyrinth chambers nothing changes: the overworld draws no labyrinth sight dark; in a chamber the tile under her is always in sight', () => {
  const g = enter('SLS3', shellBase('SLS3'), 0); g.labFogTick(); const F = labFogOf(g.map), at = labFogTile(g.player); assert.equal(labFogAt(F, at.x, at.y), 2);
  const s = freshSave(); s.seed = 'TIM1'; const p = new Game(s, 0); p.rx = 0; p.ry = 0; p.loadArea('overworld', false);
  const d0 = rendererDiagnostics().labSightDraws || 0; render(recorder().ctx, p, W0, H0, 1000); assert.equal(rendererDiagnostics().labSightDraws || 0, d0, 'the overworld: none');
});
