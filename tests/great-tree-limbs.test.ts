// A great tree's limbs as branches (Tim, 2026-12-23: "why are there all these horizontal slats connecting the branches? Why can't
// the branches just extend outward, and be walkways and pathways that wind and twist and go up?"). Close View drew each limb tile as
// its own slab with a strut back to the trunk; now each run of limb tiles is one swept branch (close-view-outdoor.ts
// GREAT_TREE_DRESS.limbs, greatTreeLimbPaths, greatTreeLimbs) whose walkable top lies on the game's footing height, and the
// standard view draws a worn trail down the limbs' middle (landscape-render.ts CANOPY_TRAIL). Drawing only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { outdoorRelief, outdoorSurfaceZ, outdoorMesh, outdoorSky, outdoorTerrainMesh, outdoorTreeDressQuality, outdoorLimbSwept, outdoorLimbMesh, greatTreeLimbPaths, GREAT_TREE_DRESS, OUTDOOR, OUTDOOR_FLOATS } from '../src/close-view-outdoor.ts';
import { CANOPY_TRAIL, drawLandscapeTile } from '../src/landscape-render.ts';

const W = 32, F = OUTDOOR_FLOATS;
const loadAt = (seed: string, x: number, y: number, pin = 0) => { const s: any = freshSave(); s.seed = seed; if (pin) s.atlas = { [`${x},${y}`]: { landscapeVersion: pin } }; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); return g.map; };
// an old spire (landscape 37), a canopy grove (37) and new ground's broad tree (38)
const MAPS = () => [['spire v21', loadAt('CLIMB18', 70, 14, 37)], ['canopy grove v21', loadAt('CLIMB18', 73, 14, 37)], ['broad v22', loadAt('SURVEY19', 184, 16, 38)], ['broad v23 (canopy layer)', loadAt('SURVEY19', 184, 16)]] as const;

test('every limb tile is in exactly one run, the runs follow the climb a level at a time', () => {
  for (const [name, m] of MAPS()) {
    const runs = greatTreeLimbPaths(m), own = new Map<number, number>();
    for (const r of runs) { const body = r.tiles.slice(r.joinStart ? 1 : 0, r.tiles.length - (r.joinEnd ? 1 : 0)); for (const [x, y] of body) own.set(y * W + x, (own.get(y * W + x) || 0) + 1);
      for (let i = 1; i < r.tiles.length; i++) { const [ax, ay] = r.tiles[i - 1], [bx, by] = r.tiles[i]; assert.equal(Math.abs(ax - bx) + Math.abs(ay - by), 1, `${name}: a run steps tile to tile`); assert.ok(Math.abs((m.tiles[ay * W + ax].elev || 0) - (m.tiles[by * W + bx].elev || 0)) <= 1, `${name}: a level at a time`); } }
    const limbs = m.tiles.filter(outdoorLimbSwept); assert.ok(limbs.length > 10);
    for (const t of limbs) assert.equal(own.get(t.y * W + t.x), 1, `${name}: ${t.x},${t.y} in one run`);
  }
});

test('the swept branch\'s walkable top lies on the footing height along every limb; nothing of the old slabs or struts is left', () => {
  try { for (const q of ['low', 'balanced', 'full']) { outdoorTreeDressQuality(q);
    for (const [name, m] of MAPS()) {
      const R = outdoorRelief(m), mesh = outdoorMesh(m, outdoorSky(m), R), limbs = outdoorLimbMesh(m, R), ter = outdoorTerrainMesh(m, R);
      // the top edge of every ring (the walkable strip) is the footing height where it stands on a limb tile
      let checked = 0, worst = 0;
      for (let v = 0; v < limbs.verts; v++) { const o = v * F; const x = limbs.data[o], y = limbs.data[o + 1], z = limbs.data[o + 2], t = m.tiles[Math.floor(y) * W + Math.floor(x)];
        if (!outdoorLimbSwept(t) || limbs.data[o + 5] < .5) continue; // an upward face of bark over a limb tile: the walkable top
        if (Math.min(x - Math.floor(x), Math.ceil(x) - x, y - Math.floor(y), Math.ceil(y) - y) < .03) continue; // on a tile's edge the footing belongs to either side
        const fz = outdoorSurfaceZ(R, x, y); if (Math.abs(z - fz) > .3) continue; worst = Math.max(worst, Math.abs(z - fz)); checked++; }
      assert.ok(checked >= m.tiles.filter(outdoorLimbSwept).length, `${name} ${q}: ${checked} top points checked`);
      assert.ok(worst < .02, `${name} ${q}: the top is on the footing (worst ${worst.toFixed(3)})`);
      // and the heightfield draws nothing over or under a limb tile but its shade on the ground: no slab, no step face, no strut
      for (let v = 0; v < ter.verts; v++) { const o = v * F, x = ter.data[o], y = ter.data[o + 1], z = ter.data[o + 2]; const cx = Math.min(W - 1e-3, Math.max(0, x)), cy = Math.min(W - 1e-3, Math.max(0, y));
        const t = m.tiles[Math.floor(cy) * W + Math.floor(cx)]; if (!outdoorLimbSwept(t) || Math.abs(x - Math.round(x)) < 1e-6 || Math.abs(y - Math.round(y)) < 1e-6) continue; // inside a limb tile's square
        assert.equal(z, 0, `${name} ${q}: only shade on the ground inside ${t.x},${t.y}`); }
      assert.ok(mesh.dressing <= GREAT_TREE_DRESS.maxVerts[q] * (m.canopy.trees?.length || 1) + GREAT_TREE_DRESS.limbs.maxVerts[q] + (m.canopyDecks ? GREAT_TREE_DRESS.layer.maxVerts[q] : 0), `${name} ${q}: ${mesh.dressing} within the budget`);
    } } }
  finally { outdoorTreeDressQuality('balanced'); }
});

test('fewer segments on low; the same mesh every build', () => {
  const m = loadAt('CLIMB18', 70, 14, 37), R = outdoorRelief(m), counts: any = {};
  try { for (const q of ['low', 'balanced', 'full']) { outdoorTreeDressQuality(q); const a = outdoorMesh(m, outdoorSky(m), R), b = outdoorMesh(m, outdoorSky(m), R); assert.deepEqual(Array.from(a.data.slice(0, 2000)), Array.from(b.data.slice(0, 2000))); counts[q] = a.dressing; } }
  finally { outdoorTreeDressQuality('balanced'); }
  assert.ok(counts.low < counts.balanced && counts.balanced < counts.full, JSON.stringify(counts));
  assert.ok(GREAT_TREE_DRESS.limbs.seg.low < GREAT_TREE_DRESS.limbs.seg.full);
});

test('the standard view: a trail down each limb\'s middle, onto the next limb, never over a drop', () => {
  const m = loadAt('CLIMB18', 70, 14, 37), s = 40, rects: any[] = []; let fill = '';
  const ctx = new Proxy({ set fillStyle(v: string) { fill = v; }, get fillStyle() { return fill; }, fillRect(x0: number, y0: number, w0: number, h0: number) { rects.push({ fill, x0, y0, w0, h0 }); }, drawImage() {}, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) } as any, { get: (o: any, k) => (k in o ? o[k] : () => {}), set: (o: any, k, v) => { o[k] = v; return true; } });
  const limb = m.tiles.find((t: any) => outdoorLimbSwept(t) && t.elev >= 4 && [[1, 0], [-1, 0]].every(([dx]) => { const n = m.tiles[t.y * W + t.x + dx]; return n && outdoorLimbSwept(n); }));
  assert.ok(limb, 'a limb tile with wood on both sides along x');
  drawLandscapeTile(ctx, limb, limb.x, limb.y, s, m.tiles, W);
  const trail = rects.filter((r) => r.fill === CANOPY_TRAIL.color); assert.ok(trail.length >= 3, 'the centre and both ways along');
  const ground = m.tiles.find((t: any) => !t.canopy && !t.blocked); rects.length = 0; drawLandscapeTile(ctx, ground, ground.x, ground.y, s, m.tiles, W); assert.ok(!rects.some((r) => r.fill === CANOPY_TRAIL.color), 'none on the ground');
});
