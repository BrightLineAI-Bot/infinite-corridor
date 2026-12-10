// Journeys that saw Calcine ground before landscape version 35 (pre-publish review of r1226): crossing out of old capital ground
// never lands in the Seam Wall, and a Pentagon that old ground's waysigns, sigils or hunts point at keeps standing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, footprintOpen } from '../src/game.ts';
import { sectionExits } from '../src/world.ts';
import { MACHINE_HOMEWORLD, homeworldCentre, homeworldZone, wallSides, unsealedSides, oldGroundNear, capitalSealed } from '../src/machine-homeworld.ts';

const game = (seed, atlas = {}, extra = {}) => { const s = freshSave(); s.seed = seed; s.atlas = atlas; Object.assign(s, extra); return { s, g: new Game(s, 0) }; };
const DIRS = [[1, 0, 'east'], [-1, 0, 'west'], [0, 1, 'south'], [0, -1, 'north']];

test('crossing out of capital ground seen before version 35 lands on open ground: no Seam Wall on that edge, the two sections agree', () => {
  let crossings = 0;
  for (const seed of ['RV-A', 'RV-B', 'MH1', 'EDGE-4']) { const c = homeworldCentre(seed);
    for (const [dx, dy, side] of DIRS) { let x = c.rx, y = c.ry; while (homeworldZone(seed, x + dx, y + dy) === 'capital') { x += dx; y += dy; }
      const { s, g } = game(seed, { [`${x},${y}`]: { landscapeVersion: 34 } }); g.rx = x; g.ry = y; g.loadArea('overworld');
      assert.equal(capitalSealed(s, seed, x, y), false, 'old capital ground is open to this journey');
      const lane = sectionExits(seed, x, y)[side]; g.player.x = dx > 0 ? 31.2 : dx < 0 ? 0 : lane; g.player.y = dy > 0 ? 31.1 : dy < 0 ? 0 : lane;
      g.transitionSection(dx, dy); assert.equal(g.rx, x + dx); assert.equal(g.ry, y + dy, `${seed} ${side}: crossed`); crossings++;
      const p = g.player, t = g.map.tiles[Math.round(p.y) * 32 + Math.round(p.x)], back = { east: 'west', west: 'east', south: 'north', north: 'south' }[side];
      assert.ok(!t.blocked && footprintOpen(g.map, 32, p.x, p.y, true), `${seed} ${side}: lands on open ground (${t.kind})`);
      assert.equal(unsealedSides(s, seed, g.rx, g.ry)?.[back], true); assert.equal(g.map.homeworld.wall?.[back] || false, false, 'no wall toward the old ground');
      assert.ok(!g.map.tiles.some((q) => q.kind === 'suturePortal' && Math.hypot(q.x + .5 - p.x, q.y + .5 - p.y) < 2), 'no shut portal at the landing');
      // and back again over the same edge
      p.x = dx > 0 ? 0 : dx < 0 ? 31.2 : p.x; p.y = dy > 0 ? 0 : dy < 0 ? 31.1 : p.y; g.transitionSection(-dx, -dy); assert.equal(g.rx, x); assert.equal(g.ry, y, `${seed} ${side}: back onto the old ground`);
      // a save made there resumes on open ground
      const g2 = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(5000)))), 5000); assert.equal(g2.rx, x); }
    // a fresh journey keeps its wall on every capital-facing side
    const { s } = game(seed); for (let y = c.ry - 8; y <= c.ry + 8; y++) for (let x = c.rx - 8; x <= c.rx + 8; x++) if (wallSides(seed, x, y)) assert.equal(unsealedSides(s, seed, x, y), null); }
  assert.equal(crossings, 16);
});

test('a Pentagon that ground seen before version 35 points at keeps standing in the Calcine; on a fresh journey there is none', () => {
  const seed = 'RV-B', x = 264, y = 1353, old = { [`${x},${y}`]: { landscapeVersion: 34, sigilVersion: 1, hamletVersion: 2 } };
  const { s, g } = game(seed, structuredClone(old)); g.rx = x; g.ry = y; g.loadArea('overworld');
  const w = g.map.objects.find((o) => o.kind === 'pentWaysign'); assert.ok(w, 'the old section keeps its Pentagon waysign');
  assert.ok(g.pentagonHere(w.targetRx, w.targetRy)); assert.ok(oldGroundNear(s, seed, w.targetRx, w.targetRy));
  assert.equal(game(seed).g.pentagonHere(w.targetRx, w.targetRy), false, 'a fresh journey: no Pentagon in the Calcine');
  // reading the sigil and walking there finds the Pentagon
  g.readPentagonSigil(w); assert.deepEqual([s.pentagonFinding.follow.cx, s.pentagonFinding.follow.cy], [w.targetRx, w.targetRy]);
  g.rx = w.targetRx; g.ry = w.targetRy; g.loadArea('overworld'); assert.ok(g.map.pentagon, 'it stands where the sigil pointed');
  // a recorded follow or hunt keeps it too, with no old ground near
  for (const finding of [{ follow: { cx: w.targetRx, cy: w.targetRy, rx: x, ry: y } }, { hunts: [{ cx: w.targetRx, cy: w.targetRy, status: 'open' }] }]) {
    const r = game(seed, {}, { pentagonFinding: { version: 1, n: 0, read: 1, hunts: [], follow: null, ...finding } }); assert.ok(r.g.pentagonHere(w.targetRx, w.targetRy), JSON.stringify(finding)); }
  assert.ok(MACHINE_HOMEWORLD.keepNear >= 28);
});
