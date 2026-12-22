// A walked maze gives way (Tim, 2026-12-22: "I can't cut through the walls or tunnel through the walls, even though I've
// explored the whole room... It should be a threshold: if you haven't explored it, you can't tunnel; once you've explored it,
// you can"). labyrinths.ts LAB_WALK: in a labyrinth chamber (and a room maze's room) once `share` of the floor is walked, the
// shovel breaks through onto any of it; the walked record is kept on the chamber's history, so it survives a reload.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { DIG_GATES, planDig, markWalked, reachable, ensureDigging } from '../src/digging.ts';
import { labyrinthPlan, generateLabyrinthChamber, LAB_WALK, labWalkOn, labWalkOf, labWalkOpen, labWalkMark, labWalkProgress, ensureLabFog, encodeLabFog } from '../src/labyrinths.ts';
import { pentagonPlan, generatePentagonChamber } from '../src/pentagon.ts';
import { generateCastleFloor } from '../src/castles.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const SEED = 'LW';
const newGame = (id, save = null) => { const s = save || freshSave(); if (!save) { s.seed = SEED; s.materials = { ...(s.materials || {}), wood: 40, stone: 40 }; ensureDigging(s); }
  s.session.activeDungeonId = id; s.session.dungeonReturn ||= { rx: 5, ry: 5, x: 16, y: 16 }; const g = new Game(s, 0); g.loadArea('dungeon', false); return g; };
// A corridor maze chamber (a cellar or a court) with a 1-thick hedge between two corridors, away from objects and the edge.
let found = null;
function chamber() {
  if (found) return found;
  for (let i = 0; i < 60 && !found; i++) { const base = `labyrinth:LW${i}:7:-3:${['keep', 'hive', 'apartment'][i % 3]}`;
    for (const q of labyrinthPlan(base).nodes) { if (found || (q.kind !== 'cellar' && q.kind !== 'court')) continue;
      const id = `${base}:f${q.n + 1}`, g = newGame(id), m = g.map, W = m.width, mine = reachable(m, m.entry.x, m.entry.y), taken = new Set(m.objects.map((o) => o.y * W + o.x));
      const free = (x, y) => mine.has(y * W + x) && !taken.has(y * W + x) && !m.objects.some((o) => Math.abs(o.x - x) + Math.abs(o.y - y) <= 1);
      for (const t of m.tiles) { if (found || !t.blocked || t.x < 2 || t.y < 2 || t.x > W - 3 || t.y > m.height - 3) continue;
        for (const [f, [dx, dy]] of Object.entries(DIRS)) if (!found && free(t.x - dx, t.y - dy) && free(t.x + dx, t.y + dy)) found = { id, x: t.x, y: t.y, f, a: { x: t.x - dx, y: t.y - dy }, b: { x: t.x + dx, y: t.y + dy } }; } } }
  return found;
}
const at = (g, p) => { g.player.x = p.x; g.player.y = p.y; };
const face = (g, S) => { at(g, S.a); g.player.facing = S.f; };
// Walk floor tiles (reachable on foot) in order, marking as the game does each frame, until `stop()` says so; never the far side `b`
// nor a tile within 1 of it (so the walked rule alone would still refuse the hedge).
function walk(g, S, stop) {
  const m = g.map, W = m.width, mine = [...reachable(m, S.a.x, S.a.y)].sort((p, q) => p - q);
  for (const k of mine) { if (stop()) return true; const x = k % W, y = (k / W) | 0; if (Math.abs(x - S.b.x) <= 1 && Math.abs(y - S.b.y) <= 1) continue; at(g, { x, y }); g.markWalked(); }
  return stop();
}
const pct = (g) => { g.walkedHere(); return labWalkProgress(g.map, 0, 0).pct; };

test('below the threshold a hedge toward floor not walked is refused, saying how much of the maze is walked; nothing is spent', () => {
  const S = chamber(); assert.ok(S, 'a maze chamber with a hedge'); const g = newGame(S.id), m = g.map, W = m.width, before = JSON.stringify(m.tiles[S.y * W + S.x]);
  assert.ok(labWalkOn(m), 'a labyrinth chamber counts its walk'); assert.equal(LAB_WALK.share, .75, 'the threshold lives in LAB_WALK');
  walk(g, S, () => pct(g) >= 40); assert.ok(pct(g) >= 40 && pct(g) < 75, `${pct(g)}% walked`);
  face(g, S); const r = g.digAhead(); assert.ok(r && !r.ok);
  assert.match(r.message, new RegExp(`^The maze holds: ${pct(g)}% walked\\. Walk more of it \\(75%\\) to break through\\.$`)); assert.ok(!labWalkOpen(m, S.b.x, S.b.y));
  assert.equal(JSON.stringify(m.tiles[S.y * W + S.x]), before, 'the wall is untouched'); assert.equal(g.save.digging.shovel, 0, 'no shovel lashed or spent');
  assert.equal(g.save.consequences.dungeons[S.id].labWalkSaid, undefined, 'no line yet');
});

test('at the threshold the walls give: a one-time line, then the hedge breaks through onto floor never walked', () => {
  const S = chamber(), g = newGame(S.id), m = g.map, W = m.width; let lines = 0, line = null;
  const stop = () => { if (g.message && /You have walked this maze/.test(g.message) && g.message !== line) { lines++; line = g.message; } return pct(g) >= 75; };
  assert.ok(walk(g, S, stop), `${pct(g)}% walked`); stop();
  assert.equal(lines, 1, 'the line once'); assert.equal(line, LAB_WALK.messages.reached.replace('{need}', '75'));
  assert.equal(g.defeatNotice?.title, 'THE MAZE IS WALKED'); const h = g.save.consequences.dungeons[S.id]; assert.equal(h.labWalkSaid & 1, 1, 'kept on the history');
  assert.ok(!g.walkedHere()[S.b.y * W + S.b.x], 'the far side itself was never walked'); assert.ok(labWalkOpen(m, S.b.x, S.b.y));
  // walking on says nothing more
  g.message = ''; for (const k of reachable(m, S.a.x, S.a.y)) { at(g, { x: k % W, y: (k / W) | 0 }); g.markWalked(); } assert.ok(!/You have walked/.test(g.message), 'never said twice');
  face(g, S); const r = g.digAhead(); assert.ok(r?.ok, r?.message); assert.ok(m.tiles[S.y * W + S.x].tunnel); assert.deepEqual(g.save.digging.dug[S.id], [`${S.x},${S.y}`]);
});

test('protected walls stay protected past the threshold: the outer wall, doors and ladders, sealed floor, barrier bands, and other interiors', () => {
  const S = chamber(), g = newGame(S.id), m = g.map, W = m.width, H = m.height;
  for (const k of reachable(m, m.entry.x, m.entry.y)) { at(g, { x: k % W, y: (k / W) | 0 }); g.markWalked(); } assert.ok(pct(g) >= 75);
  // the outer wall: from a floor tile beside it, facing out
  let outer = null; for (const t of m.tiles) { if (outer || t.blocked) continue; for (const [f, [dx, dy]] of Object.entries(DIRS)) { const x = t.x + dx, y = t.y + dy; if (!outer && (x === 0 || y === 0 || x === W - 1 || y === H - 1) && m.tiles[y * W + x]?.blocked && reachable(m, t.x, t.y).has(m.entry.y * W + m.entry.x)) outer = { x: t.x, y: t.y, f }; } }
  assert.ok(outer); at(g, outer); g.player.facing = outer.f; const o = g.digAhead(); assert.ok(o && !o.ok); assert.equal(o.message, DIG_GATES.messages.outerWall);
  // a door or ladder block never digs (planDig with the lift on everywhere)
  const all = () => true, walked = g.walkedHere();
  for (const d of m.objects.filter((q) => q.kind === 'buildingStair' || q.kind === 'exit')) for (const [f, [dx, dy]] of Object.entries(DIRS)) { const px = d.x - dx, py = d.y - dy; if (m.tiles[py * W + px] && !m.tiles[py * W + px].blocked) assert.ok(!planDig(m, px, py, f, S.id, { walked, explored: all }).ok, `${d.kind} at ${d.x},${d.y}`); }
  // sealed floor: a pocket nobody can walk to, behind a tunnel, refused as sealed with the lift on
  const W2 = 12, H2 = 9, tiles = []; for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { const wall = x === 0 || y === 0 || x === W2 - 1 || y === H2 - 1 || x >= 5; tiles.push({ x, y, kind: 'wall', blocked: wall }); }
  tiles[1 * W2 + 8] = { x: 8, y: 1, kind: 'floor', blocked: false }; for (const x of [5, 6]) tiles[1 * W2 + x] = { x, y: 1, kind: 'tunnel', blocked: false, tunnel: true };
  const box = { width: W2, height: H2, tiles, objects: [], entry: { x: 2, y: 2 } }, p = planDig(box, 6, 1, 'right', 'labyrinth:S:1:2:keep:f3', { walked: new Uint8Array(W2 * H2), explored: all });
  assert.equal(p.ok, false); assert.equal(p.sealed, true); assert.equal(p.reason, DIG_GATES.messages.sealed);
  // a room maze's barrier band never opens by the walk
  const rm = generateLabyrinthChamber('LWR', 'labyrinth:LWR:7:-3:keep~r2:f2', 4); assert.ok(rm.building.barriers?.length, 'a ground floor with a barrier');
  const fw = new Uint8Array(rm.tiles.length).fill(1); labWalkOf(rm, fw); const b = rm.building.barriers[0];
  for (let y = 0; y < rm.height; y++) assert.ok(!labWalkOpen(rm, b.x0, y) && !labWalkOpen(rm, b.x1, y), 'the band holds'); assert.ok(labWalkOpen(rm, 1, 1) || labWalkOf(rm).unit[1 * rm.width + 1] === 255);
  // the Pentagon and castles keep DIG_GATES unchanged
  const P = pentagonPlan('LWP', 8, 8, 6), pm = generatePentagonChamber('LWP', `${P.base}:f2`); assert.ok(!labWalkOn(pm) && labWalkOf(pm) === null, 'the Pentagon');
  let cm = null; for (const part of ['k', 'w0']) { try { cm = cm || generateCastleFloor('LWC', `castle:LWC:3:3:${part}:3:f2`, 2); } catch { /* not this part */ } } if (cm) assert.ok(!labWalkOn(cm), 'a castle');
});

test('on a room maze floor the unit is the room the tunnel opens into; the whole floor walked opens them all', () => {
  const m = generateLabyrinthChamber('LWR', 'labyrinth:LWR:7:-3:keep~r2:f2', 4), W = m.width, rooms = m.building.rooms; assert.ok(rooms.length >= 3);
  const w = new Uint8Array(m.tiles.length), F = labWalkOf(m, w); assert.equal(F.total.length, rooms.length + 1);
  const q = rooms.find((r) => !r.vault && (r.x1 - r.x0) >= 2), other = rooms.find((r) => r !== q && !r.vault);
  for (let y = q.y0; y <= q.y1; y++) for (let x = q.x0; x <= q.x1; x++) labWalkMark(m, w, x, y, markWalked);
  const mid = (r) => ({ x: (r.x0 + r.x1) >> 1, y: (r.y0 + r.y1) >> 1 });
  assert.ok(labWalkOpen(m, mid(q).x, mid(q).y), 'the walked room opens'); assert.ok(!labWalkOpen(m, mid(other).x, mid(other).y), 'another does not');
  assert.equal(labWalkProgress(m, mid(other).x, mid(other).y).room, other.name.toLowerCase());
  for (let k = 0; k < m.tiles.length; k++) labWalkMark(m, w, k % W, (k / W) | 0, markWalked); assert.ok(labWalkOpen(m, mid(other).x, mid(other).y), 'the whole floor walked');
});

test('the walked record survives a save and reload (and a fresh visit); a malformed one is dropped; generation is untouched', () => {
  const S = chamber(), g = newGame(S.id), m = g.map, W = m.width, digest = createHash('sha256').update(JSON.stringify(m.tiles)).digest('hex');
  walk(g, S, () => pct(g) >= 75); const was = pct(g), rec = g.save.consequences.dungeons[S.id].labWalk; assert.ok(was >= 75); assert.ok(typeof rec === 'string' && rec.length <= LAB_WALK.maxChars, 'kept on the history');
  assert.equal(rec, encodeLabFog(g.walkedHere(), W, m.height), 'exactly what was walked');
  // a fresh visit (the map made again) keeps it
  g.loadArea('dungeon', false); assert.equal(pct(g), was); assert.ok(g.walkedHere().some((v) => v), 'walked again from the record');
  // a save and reload (and the migration's normalising) keep it
  const back = migrateSave(deserializeSave(serializeSave(g.save))); assert.equal(back.consequences.dungeons[S.id].labWalk, rec); assert.equal(back.consequences.dungeons[S.id].labWalkSaid & 1, 1);
  const g2 = newGame(S.id, back); assert.equal(createHash('sha256').update(JSON.stringify(g2.map.tiles.map((t) => ({ ...t })))).digest('hex'), digest, 'the chamber regenerates byte for byte');
  assert.equal(pct(g2), was); g2.message = ''; face(g2, S); const r = g2.digAhead(); assert.ok(r?.ok, r?.message); assert.ok(!/You have walked this maze/.test(g2.message), 'the line is not said again');
  // malformed records are dropped on load; unknown fields kept
  const s = freshSave(); s.consequences.dungeons['labyrinth:X:1:2:keep:f2'] = { labWalk: 'nonsense!', labWalkSaid: -3, mine: 7 }; s.consequences.dungeons['labyrinth:X:1:2:keep:f3'] = { labWalk: '4x2:A_', labWalkSaid: 5 };
  ensureLabFog(s); assert.deepEqual(s.consequences.dungeons['labyrinth:X:1:2:keep:f2'], { mine: 7 }); assert.deepEqual(s.consequences.dungeons['labyrinth:X:1:2:keep:f3'], { labWalk: '4x2:A_', labWalkSaid: 5 });
});

test('a sweep of labyrinth chambers and room maze floors: every record fits, and walking what can be walked reaches the threshold', () => {
  let maps = 0, longest = 0; const short = [];
  const jumpFlood = (m) => { const W = m.width, H = m.height, seen = new Uint8Array(W * H), q = [m.entry.y * W + m.entry.x]; seen[q[0]] = 1; const ok = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !m.tiles[y * W + x].blocked && !m.tiles[y * W + x].hole && !m.tiles[y * W + x].environment;
    for (let i = 0; i < q.length; i++) { const k = q[i], x = k % W, y = (k / W) | 0; for (const [dx, dy] of Object.values(DIRS)) for (const s of [1, 2]) { const nx = x + dx * s, ny = y + dy * s; if (s === 2 && ok(x + dx, y + dy)) continue; if (s === 2 && m.tiles[(y + dy) * W + x + dx]?.blocked) continue; if (!ok(nx, ny) || seen[ny * W + nx]) continue; seen[ny * W + nx] = 1; q.push(ny * W + nx); } }
    return seen; };
  for (let i = 0; i < 24; i++) for (const base of [`labyrinth:SW${i}:${i - 9}:${4 - i}:${['keep', 'hive', 'apartment'][i % 3]}`, `labyrinth:SW${i}:${i - 9}:${4 - i}:${['keep', 'hive', 'apartment'][i % 3]}~r2`, `labyrinth:SW${i}~shell0:${i}:${-i}:shell`]) {
    const P = labyrinthPlan(base), ids = P ? P.nodes.map((q) => `${base}:f${q.n + 1}`) : [1, 2, 3, 4].map((f) => `${base}:f${f}`);
    for (const id of ids) { const m = generateLabyrinthChamber(`SW${i}`, id, 4); if (!m?.tiles || !labWalkOn(m)) continue; maps++;
      const w = new Uint8Array(m.tiles.length); longest = Math.max(longest, encodeLabFog(w, m.width, m.height).length);
      if (m.building.roomMaze || m.building.kind === 'gaps') continue; // a room maze's floor is crossed on other floors (its rooms open one by one, above); a gallery of platforms has no inner wall to dig
      const seen = jumpFlood(m); for (let k = 0; k < seen.length; k++) if (seen[k]) markWalked(w, m, k % m.width, (k / m.width) | 0);
      const F = labWalkOf(m, w); if (!(F.done[0] >= LAB_WALK.share * F.total[0])) short.push(`${id} ${F.done[0]}/${F.total[0]}`); } }
  assert.ok(maps > 200, `${maps} maps`); assert.ok(longest <= LAB_WALK.maxChars, `${longest} characters at most`);
  assert.deepEqual(short, [], 'every chamber can be walked past the threshold');
});
