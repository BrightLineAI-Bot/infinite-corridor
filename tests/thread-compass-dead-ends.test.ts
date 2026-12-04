// Thread compass never leads to a dead end (2026-12-04; Tim: "If you're pointing at something you always get to where you're
// going — you don't get a dead end"). A followed thread's compass (thread-trails.ts) pointed at the nearest crossing whose rolls
// hold the next piece, but the floor could refuse it: a Sunless Chasm's whole floor is `chasmLedge`, which the old floor rule
// read as a chasm, and the old rule picked among all open floor, so a piece could lie where no step reaches. Floor version 1
// (threads.ts THREAD_FLOOR, pinned on a crossing first generated from now on) lays a piece only on floor walked to from the entry;
// the compass asks the same rule (threadPieceSpot) of the crossing generated as a first entry would (game.ts threadFloorProbe),
// so it never points where the piece cannot be. Crossings generated before keep the old rule exactly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, generatePinnedDungeon, threadFloorProbe } from '../src/game.ts';
import { THREADS, THREAD_FLOOR, threadPieceSpot, threadRelicFloor, threadFloorOf, addThreadRelic, resettleThreadRelic, threadFound, readThreadRelic } from '../src/threads.ts';
import { trailPlace, nearestTrailCrossing, setTrailFloorProbe, TRAIL_IDS, settleCrossingThread } from '../src/thread-trails.ts';
import { ARCANA_REGIONS, arcanaToward } from '../src/lore.ts';
import { saveFrame, useJourneyFrame } from '../src/journey-start.ts';
import { startJourney } from '../src/progression.ts';
import { surveyorReach } from '../src/surveyor.ts';
import { hashSeed } from '../src/random.ts';
import { crossingAt } from '../src/quest-places.ts';

const journey = (seed) => { const s = freshSave(); s.seed = seed; startJourney(s, {}); useJourneyFrame(s); return s; };
const homeMid = (s, id) => { const h = ARCANA_REGIONS.sets[id], a = (ARCANA_REGIONS.headings[arcanaToward(id, saveFrame(s))] * Math.PI) / 180, d = (h.from + h.to) / 2; return { rx: Math.round(Math.cos(a) * d), ry: Math.round(-Math.sin(a) * d) }; };
const enterGame = (s, p) => { s.session.activeDungeonId = p.dungeon; s.session.dungeonReturn = { rx: p.rx, ry: p.ry, x: 16, y: 16 }; const g = new Game(s, 0); g.loadArea('dungeon', false); return g; };
const reachable = (map, o) => surveyorReach(map).has(Math.round(o.y) * (map.width || 24) + Math.round(o.x));
// A crossing generated on scratch history, as a first entry would: the map and the history it pinned.
const scratchMap = (s, cid) => { const c = structuredClone(s); const map = generatePinnedDungeon(c, cid); return { map, save: c, h: c.consequences.dungeons[cid] }; };
// The floor rule before floor version 1, as it was written (addThreadRelic's spot).
function legacySpot(map, save, dungeonId) {
  if (!map?.tiles?.length || map.multiLevel || map.arena || map.underwater || map.objects?.some((o) => o.kind === 'threadRelic')) return null;
  const w = map.width || 24, entry = map.entry || { x: 4, y: 5 }, taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`));
  const open = map.tiles.filter((t) => !t.blocked && !t.environment && !t.structure && !t.chasm && t.x > 1 && t.y > 1 && t.x < w - 2 && Math.hypot(t.x - entry.x, t.y - entry.y) >= 6 && !taken.has(`${t.x},${t.y}`) && !/water|lava|pit|chasm|canyon|void|Gate/i.test(String(t.kind)));
  return open.length ? open[hashSeed(`${save.seed}:threads-at:v1:${dungeonId}`) % open.length] : null;
}
// Ordinary crossings of a world, as the Atlas finds them (crossingAt), round the given sections.
function crossings(s, n, spread = 60) { const out = []; for (let i = 0; out.length < n && i < n * 20; i++) { const x = ((i * 7919) % (2 * spread + 1)) - spread, y = ((i * 104729) % (2 * spread + 1)) - spread; if (Math.abs(x) + Math.abs(y) < 3) continue; const cid = crossingAt(s, x, y); if (cid) out.push({ rx: x, ry: y, dungeon: cid }); } return out; }

test('floor version 1 is pinned once, on a crossing first generated from now on; one generated before keeps version 0', () => {
  assert.deepEqual(THREAD_FLOOR, { version: 1, far: 6, near: 2 });
  const s = journey('FLOOR-PIN'), [p] = crossings(s, 1);
  const { h } = scratchMap(s, p.dungeon); assert.equal(h.threadFloor, 1, 'a first generation pins it');
  const old = structuredClone(s); old.consequences.dungeons[p.dungeon] = { discovered: true, visits: 1, generatorVersion: 5, layoutVersion: 1, storyVersion: 12 };
  generatePinnedDungeon(old, p.dungeon); assert.equal(old.consequences.dungeons[p.dungeon].threadFloor, undefined, 'a crossing generated before never gains it');
  assert.equal(threadFloorOf(old, p.dungeon), 0); assert.equal(threadFloorOf({ consequences: { dungeons: { [p.dungeon]: { threadFloor: 'x' } } } }, p.dungeon), 0, 'nonsense reads as 0');
  const back = migrateSave(JSON.parse(JSON.stringify({ ...s, consequences: { ...s.consequences, dungeons: { [p.dungeon]: h } } })));
  assert.equal(back.consequences.dungeons[p.dungeon].threadFloor, 1, 'kept across a reload (schema 14, additive)'); assert.equal(back.version, 14);
});

test('version 0 lays every piece exactly where it lay before, crossing for crossing', () => {
  let n = 0, laid = 0;
  for (const seed of ['OLD-A', 'OLD-B', 'OLD-C']) { const s = journey(seed);
    for (const p of crossings(s, 40, 300)) {
      const { map, save } = scratchMap(s, p.dungeon); delete save.consequences.dungeons[p.dungeon].threadFloor; n++;
      const was = legacySpot(map, save, p.dungeon), now = threadPieceSpot(map, save, p.dungeon);
      assert.equal(now, was, `${p.dungeon}: the same tile`); assert.equal(!!threadRelicFloor(map), !!was); if (was) laid++;
      save.lore.threads = {}; const o = addThreadRelic({ ...map, objects: [...map.objects] }, save, p.dungeon); if (o) assert.deepEqual([o.x, o.y], [was.x, was.y]);
    } }
  assert.ok(n >= 100 && laid > n * .5, `${laid} of ${n} crossings lay a piece`);
  assert.equal(resettleThreadRelic({ tiles: [{ x: 0, y: 0 }], width: 1, objects: [{ kind: 'threadRelic', x: 0, y: 0 }] }, { consequences: { dungeons: {} } }, 'dungeon:x:g1:3:3:d'), null, 'a version 0 piece never moves');
});

test('version 1: a piece always lies on floor the Wayfarer walks to from the entry, a Sunless Chasm included', () => {
  let n = 0, chasms = 0, chasmsBefore = 0, unreachBefore = 0;
  for (const seed of ['NEW-A', 'NEW-B', 'NEW-C', 'NEW-D']) { const s = journey(seed);
    for (const p of crossings(s, 45, 300)) {
      const { map, save, h } = scratchMap(s, p.dungeon); n++; assert.equal(h.threadFloor, 1);
      const at = threadPieceSpot(map, save, p.dungeon); assert.ok(at, `${p.dungeon}: a spot`);
      assert.ok(reachable(map, at), `${p.dungeon}: walked to from the entry`); assert.ok(!at.blocked && !at.chasm && !at.structure && !/water|lava|pit|void|Gate|Stair|canyon|abyss/i.test(at.kind));
      assert.equal(threadPieceSpot(map, save, p.dungeon), at, 'deterministic');
      const was = legacySpot(map, save, p.dungeon); if (!was) chasmsBefore++; else if (!reachable(map, was)) unreachBefore++;
      if (/Sunless Chasm/.test(map.name || '')) { chasms++; assert.ok(map.tiles.some((t) => t.kind === 'chasmLedge')); }
    } }
  console.log(`floor v1: ${n} crossings, all hold a reachable spot (${chasms} Sunless Chasms); the old rule held none in ${chasmsBefore} and an unreachable one in ${unreachBefore}`);
  assert.ok(chasms > 0 && chasmsBefore > 0, 'the sample holds Sunless Chasms, which the old rule refused');
});

test('a piece the laid floor cuts off moves to where it can be reached (version 1 only)', () => {
  const s = journey('RESETTLE'), [p] = crossings(s, 1), { map, save } = scratchMap(s, p.dungeon); save.lore.threads = {};
  const o = addThreadRelic(map, save, p.dungeon) || (() => { const t = threadPieceSpot(map, save, p.dungeon); const q = { kind: 'threadRelic', x: t.x, y: t.y }; map.objects.push(q); return q; })();
  const w = map.width, k = Math.round(o.y) * w + Math.round(o.x); map.tiles[k] = { ...map.tiles[k], kind: 'dungeonWater', blocked: true }; // a pool laid over it
  assert.equal(resettleThreadRelic(map, save, p.dungeon), o); assert.ok(reachable(map, o), 'moved onto reachable floor');
  assert.equal(resettleThreadRelic(map, save, p.dungeon), null, 'and stays');
});

test('the floor probe changes nothing in the journey and agrees with the game\'s own first entry', () => {
  const s = journey('PROBE-AGREE'), list = crossings(s, 24, 300), before = JSON.stringify(s);
  const said = list.map((p) => threadFloorProbe(s, p.dungeon)); assert.equal(JSON.stringify(s), before, 'scratch history only');
  assert.ok(said.every(Boolean), 'every crossing first entered now lays a reachable piece');
  // through Game.loadArea: a crossing made certain to hold a begun thread's piece lays it where the probe said it could be walked to
  for (const p of list.slice(0, 6)) { const c = structuredClone(s); c.lore.threads = {}; const g = enterGame(c, p), spot = threadPieceSpot({ ...g.map, objects: g.map.objects.filter((o) => o.kind !== 'threadRelic') }, g.save, p.dungeon);
    assert.ok(spot && reachable(g.map, spot), `${p.dungeon}: the floor as laid holds it`); const o = g.map.objects.find((q) => q.kind === 'threadRelic'); if (o) assert.ok(reachable(g.map, o), 'a piece laid is reachable'); }
});

test('an old trail record pointing at a dead end is pointed somewhere the piece can be found; a good one keeps its needle', () => {
  const ID = 'washing', s = journey('REPOINT'), m = homeMid(s, ID), first = nearestTrailCrossing(s, ID, m.rx, m.ry); assert.ok(first);
  pinAndRead(s, ID, first.dungeon);
  const at = trailPlace(s, ID); assert.ok(at?.dungeon); assert.equal(s.lore.trails[ID].floor, THREAD_FLOOR.version, 'probed, and the answer kept');
  // a record written before the probe (no `floor`) at a good crossing keeps its needle
  const legacy = structuredClone(s); delete legacy.lore.trails[ID].floor; const re = migrateSave(JSON.parse(JSON.stringify(legacy)));
  assert.deepEqual(trailPlace(re, ID), at, 'the needle does not move'); assert.equal(re.lore.trails[ID].floor, 1);
  // the same record at a crossing that would hold no piece: searched again, never back to it
  const dead = structuredClone(legacy); delete dead.lore.trails[ID].floor;
  setTrailFloorProbe((save, cid) => cid !== at.dungeon && threadFloorProbe(save, cid));
  try { const next = trailPlace(dead, ID); assert.ok(next && next.dungeon && next.dungeon !== at.dungeon, 'pointed at another crossing'); assert.equal(dead.lore.trails[ID].floor, 1);
    assert.equal(nearestTrailCrossing(dead, ID, at.rx, at.ry)?.dungeon === at.dungeon, false, 'the search skips it');
    const g = enterGame(dead, next), o = g.map.objects.find((q) => q.kind === 'threadRelic' && q.state === 'waiting'); assert.ok(o && o.thread === ID && reachable(g.map, o), 'and the piece is there');
  } finally { setTrailFloorProbe(threadFloorProbe); }
  const back = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(back.lore.trails[ID].floor, 1); assert.deepEqual(trailPlace(back, ID), at, 'kept across a reload');
});
function pinAndRead(s, id, cid) { const map = generatePinnedDungeon(s, cid); settleCrossingThread(map, s, cid); s.consequences.dungeons[cid].visits = 1; readThreadRelic(s, { thread: id, dungeonId: cid }); }

test('measured: every crossing a followed thread points at, entered and reloaded, holds its piece where it can be walked to', () => {
  let targets = 0;
  for (const id of TRAIL_IDS) for (const k of [0, 1]) {
    let s = journey(`NO-DEAD-${id}-${k}`); const m = homeMid(s, id); let at = nearestTrailCrossing(s, id, m.rx, m.ry);
    for (let step = 0; step < 3 && at?.dungeon; step++) {
      const g = enterGame(s, at), o = g.map.objects.find((q) => q.kind === 'threadRelic' && q.state === 'waiting'); targets++;
      assert.ok(o, `${id} ${k} step ${step}: ${at.dungeon} (${g.map.name}) holds the piece`); assert.equal(o.thread, id); assert.ok(reachable(g.map, o), `${at.dungeon}: reachable`);
      g.enemies = []; Object.assign(g.player, { x: o.x, y: o.y }); assert.ok(g.interact('read', o.id).ok);
      s = migrateSave(JSON.parse(JSON.stringify(g.save))); s.session.activeDungeonId = null; at = trailPlace(s, id);
      if (at?.dungeon) assert.deepEqual(trailPlace(migrateSave(JSON.parse(JSON.stringify(s))), id), at, 'the needle holds across a reload');
    }
    assert.ok(threadFound(s, id).length >= 3 || threadFound(s, id).length === THREADS[id].pieces.length);
  }
  console.log(`thread compass: ${targets} crossings pointed at, 0 dead ends`);
});
