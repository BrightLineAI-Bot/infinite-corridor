// Treasure annexes, the deep sweep (a deep-tier candidate): thousands of generated crossings across seeds, positions and aperture tiers.
// Every annex is walkable on base movement (4-way steps, nothing lethal, no tool): its threshold from the entry, its lamps while the gate
// holds, its altar once open, every open annex tile, and the way back; nothing reachable before is cut off. Then the rate as played.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { generatePinnedDungeon } from '../src/game.ts';
import { LETHAL_KINDS } from '../src/landscape.ts';
import { TREASURE_ANNEX, applyTreasureAnnex, annexChance } from '../src/treasure-annex.ts';

const standable = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind) && !t.hole;
function flood(map, x0, y0) {
  const W = map.width, H = map.tiles.length / W, seen = new Uint8Array(W * H), q = [y0 * W + x0]; seen[q[0]] = 1;
  for (let n = 0; n < q.length; n++) { const i = q[n], x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[j] || !standable(map.tiles[j])) continue; seen[j] = 1; q.push(j); } }
  return seen;
}
const near = (map, seen, p) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen[(p.y + dy) * map.width + p.x + dx]);

test('sweep: 1800 pinned crossings, every annex solvable on base movement with a way out', () => {
  const tiers = [0, 30, 90, 200, 400, 800], count = { lamps: 0, walkway: 0, maze: 0 }; let plans = 0;
  for (let k = 0; k < 1800; k++) {
    const seed = `SW${k % 23}`, id = `dungeon:${seed}:g1:${(k * 13) % 97 - 48}:${(k * 29) % 89 - 44}:dungeon-gate`, s: any = freshSave(); s.seed = seed;
    s.perception.aperture = tiers[k % tiers.length]; s.consequences.dungeons[id] = { treasureAnnex: TREASURE_ANNEX.version };
    const map: any = generatePinnedDungeon(s, id), plan = map?.treasureAnnex; if (!plan) continue; plans++; count[plan.type]++;
    const ex = Math.round(map.entry.x), ey = Math.round(map.entry.y), before = flood(map, ex, ey);
    const site = { stage: plan.type === 'lamps' ? 'woken' : 'open', lit: [] }; applyTreasureAnnex(map, plan, site);
    let from = flood(map, ex, ey);
    for (let i = 0; i < before.length; i++) if (before[i]) assert.equal(from[i], 1, `${id}: tile ${i} cut off`);
    assert.ok(from[plan.threshold.y * map.width + plan.threshold.x], `${id}: threshold`);
    if (plan.type === 'lamps') {
      for (const q of plan.lamps) assert.ok(from[q.y * map.width + q.x], `${id}: lamp ${q.order}`);
      assert.equal(near(map, from, plan.altar), false, `${id}: the gate holds`);
      site.stage = 'open'; applyTreasureAnnex(map, plan, site); from = flood(map, ex, ey);
    }
    assert.ok(near(map, from, plan.altar), `${id}: altar`);
    for (const c of plan.cells) if (standable(map.tiles[c.i])) assert.ok(from[c.i], `${id}: annex tile ${c.x},${c.y}`);
    assert.ok(flood(map, plan.altar.x, plan.altar.y)[ey * map.width + ex] || near(map, flood(map, plan.threshold.x, plan.threshold.y), map.entry), `${id}: the way back`);
  }
  assert.ok(plans >= 800, `${plans} annexes`); for (const t in count) assert.ok(count[t] >= 220, `${t}: ${count[t]}`);
});

test('sweep: the rate as played, fresh crossings one after another (rolls, then room to fit)', () => {
  let crossings = 0, found = 0; const gaps = [];
  for (let w = 0; w < 8; w++) {
    const seed = `RATE${w}`, s: any = freshSave(); s.seed = seed; let gap = 0;
    for (let k = 0; k < 90; k++) { const id = `dungeon:${seed}:g1:${k}:${(k * 7) % 31 - 15}:dungeon-gate`; generatePinnedDungeon(s, id); crossings++; gap++;
      if (s.consequences.dungeons[id].treasureAnnex === 1) { found++; gaps.push(gap); gap = 0; } }
  }
  const mean = crossings / Math.max(1, found), worst = Math.max(...gaps);
  // the rule's own mean is about one in 6.5 rolls (annexChance); a crossing with no room is a miss and raises the next chance
  assert.ok(annexChance(0) < .1, 'rare at first'); assert.ok(mean > 5 && mean < 14, `one annex per ${mean.toFixed(1)} crossings`); assert.ok(worst <= 30, `longest gap ${worst}`);
  console.log(`# treasure annex rate: ${found} in ${crossings} crossings (one per ${mean.toFixed(1)}), longest gap ${worst}`);
});
