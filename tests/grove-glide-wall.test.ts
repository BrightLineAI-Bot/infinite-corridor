// Pre-publish review of release 1432: an open glide in an ascending Grove Ascent, steered at the map's edge, flew over the root
// wall and out of the crossing (glideStep's section seam). In a grove the edge is a wall to the glide (game.ts glideStep).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { dungeonHistory } from '../src/interactions.ts';
import { GROVE_ASCENT, groveSurfaces } from '../src/grove-ascent.ts';
const W = 32, HZ = 30, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function loadGrove(seed: string) {
  const s: any = freshSave(); s.seed = seed; s.maxHp = 400; s.glider = true; const id = `dungeon:${seed}:g1:5:7:dungeon-gate`;
  const h: any = dungeonHistory(s, id); h.groveAscent = GROVE_ASCENT.version; h.groveDir = 'ascent'; h.generatorVersion = 5;
  const g: any = new Game(s, 0); g.rx = 5; g.ry = 7; g.loadArea('overworld', false);
  s.session.dungeonReturn = { rx: 5, ry: 7, x: 16, y: 16 }; s.session.activeDungeonId = id; g.loadArea('dungeon');
  g.player.x = g.map.entry.x; g.player.y = g.map.entry.y; g.settleArrival(); g.player.hp = g.player.maxHp = 400;
  return { g, id };
}
function highEdge(m: any) { const S = groveSurfaces(m), at = new Map<number, number[]>(); for (const n of S.nodes) { if (!at.has(n.i)) at.set(n.i, []); at.get(n.i)!.push(n.level); }
  for (const n of S.nodes) { if (n.level < 12 || n.deck) continue; const x = n.i % W, y = Math.floor(n.i / W);
    for (const [dx, dy] of N4) { const L = at.get((y + dy) * W + x + dx); if (L && Math.max(...L) === 0 && x + dx * 2 > 0 && x + dx * 2 < W - 1 && y + dy * 2 > 0 && y + dy * 2 < W - 1 && Math.max(...(at.get((y + 2 * dy) * W + x + 2 * dx) || [99])) === 0) return { x, y, dx, dy }; } }
  return null; }
test('an open glide in a Grove Ascent, steered at each edge and each corner, never leaves the crossing or the map', () => {
  let opened = 0;
  for (const seed of ['FALL-1', 'G2', 'G3']) for (const [sx, sy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, .25], [.3, 1], [1, 1], [-1, -1]]) {
    const { g, id } = loadGrove(seed), e = highEdge(g.map); assert.ok(e, `${seed}: a high bough over the floor`);
    g.player.x = e.x; g.player.y = e.y - .25; let t = 5000, open = false;
    const go = (x: number, y: number, jump: boolean) => { let j = jump; g.enemies = []; g.update(1 / HZ, { state: { x, y }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: () => false }, t += 1000 / HZ); };
    for (let n = 0; n < HZ * 40; n++) {
      if (!open) go(n < HZ ? e.dx : 0, n < HZ ? e.dy : 0, !!(g.fall && !g.glide && n % 6 === 0)); else go(sx, sy, false);
      if (g.glide?.open) open = true;
      assert.ok(g.area === 'dungeon' && g.map?.groveAscent, `${seed} ${sx},${sy}: still in the grove at frame ${n} (area ${g.area} ${g.rx},${g.ry})`);
      assert.equal(g.save.session.activeDungeonId, id);
      assert.ok(g.player.x > -1 && g.player.x < W && g.player.y > -1 && g.player.y < W, `${seed} ${sx},${sy}: on the map`);
      if (open && !g.glide && !g.fall) break;
    }
    if (open) opened++;
  }
  assert.ok(opened >= 12, `the sweep opens the glider in most runs (${opened}/24)`);
});
