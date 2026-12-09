// The Swallows of Withy Fen (2026-12-04, the daily narrative pass; docs/narrative-bible.md section 6 items 6 and 7, story version 12).
// A far thread (band `beyond`: past 1000 straight-line) in the shared roll, at the far threads' weight, and the second far thread
// with a home (south, 1000 to 1100): it splits the slots of crossings first entered from story version 12 and adds none, so every
// crossing pinned before offers exactly what it did, the density is unchanged, and nothing inside 1000 straight-line changes. Once
// its first ring is read the compass follows it (thread-trails.ts); its end writes the Journal and the Tome and leaves 100 marks
// (threads.ts THREAD_GIFTS), once, kept across a reload; no ability. A traveller's rumour names it, but only from 500 sections
// walked out (leads.ts `from`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave, normalizeCompassFollow } from '../src/types.ts';
import { Game, pinDungeonLayout } from '../src/game.ts';
import { THREADS, THREAD_ORDER, THREAD_BANDS, THREAD_TRAILS, THREAD_GIFTS, THREAD_CERTAIN, STORY_BUDGET, budgetFor, threadIn, threadHeld, inBand, sharedThreads, sharedRate, threadWeight, threadPays, threadEligible, readThreadRelic, threadFound, threadsDone, settleThreadGifts, arcanaProgress } from '../src/threads.ts';
import { ARCANA_REGIONS, arcanaHint, arcanaToward, inArcanaHome } from '../src/lore.ts';
import { saveFrame, IDENTITY_FRAME, useJourneyFrame } from '../src/journey-start.ts';
import { startJourney } from '../src/progression.ts';
import { trailBegun, trailPlace, trailLeads, trailFollowId, trailOfFollow, nearestTrailCrossing, settleCrossingThread, TRAIL_IDS } from '../src/thread-trails.ts';
import { compassFollowTarget } from '../src/atlas-view.ts';
import { nextRumour, recordRumour, rumourLive, questLeadCount, RUMOURS, RUMOUR_ORDER } from '../src/leads.ts';
import { crossingAt } from '../src/quest-places.ts';
import { regionSettled } from '../src/world.ts';
import { FAR_REALMS, farDistance } from '../src/far-realms.ts';

const ID = 'swallows', T = THREADS[ID], V = 12;
const FAR = ['tallSlates', 'sporePrints', 'inkBlotters', 'enumerator', 'tinkerTags']; // the far threads with no home
const floorMap = () => ({ width: 24, height: 24, entry: { x: 4, y: 5 }, objects: [], tiles: Array.from({ length: 576 }, (_, i) => ({ x: i % 24, y: Math.floor(i / 24), kind: 'floor', blocked: false })) });
// Crossings on the ring `d` sections walked out, spread round it, over several seeds.
const ring = (d, n, tag = 't') => Array.from({ length: n }, (_, i) => { const seed = `FEN${i % 9}`, x = ((i * 7919) % (2 * d + 1)) - d, y = (i % 2 ? 1 : -1) * (d - Math.abs(x)); return [seed, `dungeon:${seed}:g1:${x}:${y}:dungeon-g1-${x}-${y}-${tag}${i}`, x, y]; });
// Crossings in a square of sections round (cx, cy).
const square = (cx, cy, r, n, tag = 'q') => Array.from({ length: n }, (_, i) => { const seed = `FEN${i % 7}`, x = cx + ((i * 7919) % (2 * r + 1)) - r, y = cy + ((i * 104729) % (2 * r + 1)) - r; return [seed, `dungeon:${seed}:g1:${x}:${y}:dungeon-g1-${x}-${y}-${tag}${i}`, x, y]; });
const DISTANCES = [3, 12, 19, 36, 71, 150, 400, 999, 1000, 1001, 1050, 1100, 1414, 1500, 2200];
// threadIn as it would be with the Swallows never written (the pools read THREAD_ORDER as they roll).
function without(fn) { const t = THREADS[ID], at = THREAD_ORDER.indexOf(ID); delete THREADS[ID]; THREAD_ORDER.splice(at, 1); try { return fn(); } finally { THREADS[ID] = t; THREAD_ORDER.splice(at, 0, ID); } }
function homeMid(s) { const h = ARCANA_REGIONS.sets[ID], a = (ARCANA_REGIONS.headings[arcanaToward(ID, saveFrame(s))] * Math.PI) / 180, d = (h.from + h.to) / 2; return { rx: Math.round(Math.cos(a) * d), ry: Math.round(-Math.sin(a) * d) }; }
function homeEdge(s) { const h = ARCANA_REGIONS.sets[ID], a = (ARCANA_REGIONS.headings[arcanaToward(ID, saveFrame(s))] * Math.PI) / 180; return { rx: Math.round(Math.cos(a) * h.from), ry: Math.round(-Math.sin(a) * h.from) }; }
const enter = (s, id) => { pinDungeonLayout(s, id); const held = settleCrossingThread(floorMap(), s, id); s.consequences.dungeons[id].visits = 1; return held; };
const journey = (seed, mode = 1) => { const s = freshSave(); s.seed = seed; startJourney(s, mode ? {} : { mode: 0 }); useJourneyFrame(s); return s; };

test('written in full, never a wave: six rings in order, an ending, its own relic drawn, a home south in the far realms, in the bible', () => {
  assert.equal(T.title, 'The Swallows of Withy Fen'); assert.equal(T.band, 'beyond'); assert.ok(!T.wave && !T.layer, 'never a wave');
  assert.deepEqual(T.shared, { 12: ['beyond'] }); assert.deepEqual(T.weight, { 12: 3 }); assert.equal(T.relic, 'swallowring'); assert.match(T.colour, /^#[0-9a-f]{6}$/i);
  assert.equal(threadWeight(ID, V), 3); for (const id of [...FAR, 'biscuits']) assert.equal(threadWeight(id, V), 3, `${id}: the far threads' weight`);
  assert.equal(T.pieces.length, 6); assert.equal(new Set(T.pieces).size, 6); assert.ok(T.pieces.every((p) => p.length > 200 && p.length < 460), 'each ring a short read');
  assert.ok(T.ending.length > 300 && T.ending.length < 650);
  const all = T.pieces.join(' ') + ' ' + T.ending;
  assert.ok(!/corridor|density|remember|forget|render|viewport|perceiv|far realm|ledger/i.test(all), 'never says what it shows (and the ringing book is not the schoolmistress\'s ledger)');
  assert.ok(!/elder|wanderer|listener|wayfarer|mask/i.test(all), 'never points at a named thing, nor at the Wayfarer');
  const others = THREAD_ORDER.filter((id) => id !== ID).map((id) => [...THREADS[id].pieces, THREADS[id].ending].join(' ')).join(' ');
  for (const sentence of all.split(/(?<=[.!?]["]?)\s+/).filter((x) => x.length > 24)) assert.ok(!others.includes(sentence), sentence);
  for (const name of ['Mossop', 'Withy Fen', 'Hale', 'swallow', 'ringing book']) assert.ok(!others.includes(name), `${name} is new`);
  const rings = T.pieces.map((p) => Number(/\b(\d{4})\b/.exec(p)?.[1]));
  assert.deepEqual(rings, [4471, 5102, 5960, 6218, 6630, 4471], 'each piece a ring, numbered in the order she put them on; the last is the first bird\'s');
  T.pieces.slice(1, 5).forEach((p, i) => assert.match(p, /4471/, `ring ${i + 2} is still about her`));
  assert.match(T.pieces[3], /built on it/, 'the barn is gone and the beam is kept'); assert.match(T.pieces[5], /stands eleven feet up on nothing/, 'and kept out here');
  assert.match(T.ending, /in case anybody wants it\.$/);
  const relics = THREAD_ORDER.map((id) => THREADS[id].relic); assert.equal(new Set(relics).size, relics.length, 'every thread has its own relic');
  assert.match(readFileSync(new URL('../src/renderer.ts', import.meta.url), 'utf8'), /case "swallowring"/);
  const bible = readFileSync(new URL('../docs/narrative-bible.md', import.meta.url), 'utf8'); assert.ok(bible.includes(T.title)); assert.match(bible, /Story version 12/);
  assert.deepEqual(ARCANA_REGIONS.sets[ID], { toward: 's', from: 1000, to: 1100 });
  for (let y = 900; y <= 1150; y++) for (let x = -820; x <= 820; x += 3) if (inArcanaHome(ID, x, y, IDENTITY_FRAME)) assert.ok(inBand('beyond', x, y), `${x},${y} is in the far realms`);
  for (let y = -1150; y <= 1150; y += 5) for (let x = -1150; x <= 1150; x += 5) if (inArcanaHome(ID, x, y, IDENTITY_FRAME)) for (const id of Object.keys(ARCANA_REGIONS.sets)) if (id !== ID && inArcanaHome(id, x, y, IDENTITY_FRAME)) assert.ok(((id === 'biscuits' && x > 0) || (id === 'hiders' && x < 0)) && Math.abs(x) === Math.abs(y), `no other home at ${x},${y} (${id}): only the Biscuits' (south-east) and, from story version 14, the Hiders' (south-west), and only on the diagonal edge both sectors include`);
  assert.ok(THREAD_ORDER.indexOf(ID) === THREAD_ORDER.indexOf('bounds') + 1 && THREAD_ORDER.indexOf(ID) < THREAD_ORDER.indexOf('tallSlates'), 'listed after the Bounds, before the older far threads');
  assert.deepEqual(THREAD_ORDER.slice(-2), ['enumerator', 'tinkerTags'], 'the older far threads keep their places');
  assert.ok(TRAIL_IDS.includes(ID)); assert.equal(THREAD_TRAILS[ID].radius, 40); assert.equal(THREAD_TRAILS[ID].unit, 'rings'); assert.equal(THREAD_TRAILS[ID].notice, 'WHERE THEY WINTER');
  assert.equal(THREAD_GIFTS[ID].marks, 100); assert.ok(threadPays(freshSave(), ID), 'it pays, so a begun journey is never stranded (THREAD_CERTAIN)');
  assert.ok(RUMOUR_ORDER.includes(ID) && RUMOURS[ID].set === ID && !RUMOURS[ID].passive && RUMOURS[ID].from === 500, 'a rumour names it, told only far out, and no passive');
  assert.ok(RUMOUR_ORDER.indexOf(ID) === RUMOUR_ORDER.indexOf('bounds') + 1, 'after the Bounds');
});

test('story version 12 is the gate: the budget stays 0.12, and crossings pinned at 0 to 11 roll exactly as with the Swallows never written', () => {
  assert.ok(STORY_BUDGET.version >= V); assert.equal(STORY_BUDGET.byVersion[V], .12); assert.equal(budgetFor(V), .12); assert.equal(THREAD_CERTAIN.storyVersion, 7);
  const sample = []; for (const d of DISTANCES) sample.push(...ring(d, 1400, 'g'));
  const vs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], now = sample.map(([seed, id]) => vs.map((v) => [0, 1, 2].map((r) => threadIn(seed, id, v, r))));
  const was = without(() => sample.map(([seed, id]) => vs.map((v) => [0, 1, 2].map((r) => threadIn(seed, id, v, r)))));
  assert.deepEqual(now, was, 'every older version, every region version, crossing for crossing');
  assert.ok(sample.length * 36 >= 750000, `${sample.length * 36} rolls`); assert.ok(!now.flat(2).includes(ID), 'no older crossing ever offers it');
  for (let d = 3; d <= 3000; d += d < 100 ? 1 : 37) for (const v of vs) { assert.equal(sharedThreads(v, d, 0).includes(ID), false); assert.equal(sharedThreads(v, d, -d).includes(ID), false); }
  for (const v of vs) assert.equal(threadWeight(ID, v), 1, `no weight read before version 12 (v${v})`);
  // through the game's own reading: a save's crossings pinned at version 11 (and 10) hold what they held, journey frame and all
  const s = journey('FEN-OLD'), ids = [...ring(1050, 3000, 'p'), ...ring(1500, 3000, 'p')];
  ids.forEach(([, id], i) => { s.consequences.dungeons[id.replace(/FEN\d/, 'FEN-OLD')] = { storyVersion: i % 2 ? 11 : 10, regionVersion: 1 }; });
  const held = () => ids.map(([, id]) => threadHeld(s, id.replace(/FEN\d/, 'FEN-OLD')));
  const a = held(), b = without(held); assert.deepEqual(a, b, 'a version 10 or 11 crossing out there keeps its thread'); assert.ok(!a.includes(ID)); assert.ok(a.filter(Boolean).length > 400, 'and they hold far threads');
});

test('version 12 holds a piece exactly where version 11 does; only the far realms\' shared slots are re-split', () => {
  let n = 0, held = 0, moved = 0, took = 0;
  for (const d of DISTANCES) for (const [seed, id, x, y] of ring(d, 2400, 's')) for (const r of [0, 1, 2]) {
    n++; const v9 = threadIn(seed, id, 11, r), v10 = threadIn(seed, id, V, r); assert.equal(v10, threadIn(seed, id, V, r), 'deterministic');
    assert.equal(!!v10, !!v9, `${id}: a slot is a slot`); if (v10) held++;
    if (!inBand('beyond', x, y)) { assert.equal(v10, v9, `${id}: inside 1000 straight-line nothing changes`); continue; }
    if (v10 !== v9) { moved++; assert.ok(THREADS[v9].shared && (v10 === ID || THREADS[v10].shared), 'only shared slots are re-split'); if (v10 === ID) took++; }
  }
  assert.ok(n >= 100000, `${n} crossings`); assert.ok(held > n * .1, 'the budget places pieces'); assert.ok(took > 200 && moved >= took, `${took} slots taken, ${moved} re-split`);
});

test('measured: density at version 12 is the budget in every stretch, the same count as version 11; the Swallows take a share of the far realms, likelier at home', () => {
  for (const [lo, hi] of [[3, 6], [7, 18], [19, 35], [36, 70], [71, 150], [400, 420], [990, 1010], [1000, 1100], [1450, 1500]]) {
    let n = 0, h9 = 0, h10 = 0; for (let d = lo; d <= hi; d++) for (const [seed, id] of ring(d, Math.ceil(24000 / (hi - lo + 1)), 'm')) { n++; if (threadIn(seed, id, 11, 1)) h9++; if (threadIn(seed, id, V, 1)) h10++; }
    assert.equal(h10, h9, `${lo}-${hi}: the same slots`); assert.ok(Math.abs(h10 / n - .12) < .01, `${lo}-${hi}: ${(h10 / n).toFixed(4)}`);
  }
  let home = 0, homeN = 0, away = 0, awayN = 0, far5 = 0, farN = 0;
  for (const [seed, id, x, y] of [...square(0, 1050, 140, 60000, 'h'), ...square(0, -1300, 100, 20000, 'h'), ...square(-1250, 0, 100, 20000, 'h')]) { // home south; away north and west (never the Biscuits' east, where they weigh more)
    if (!inBand('beyond', x, y)) continue; const t = threadIn(seed, id, V, 1);
    if (inArcanaHome(ID, x, y, IDENTITY_FRAME)) { homeN++; if (t === ID) home++; } else { awayN++; if (t === ID) away++; if (FAR.includes(t)) far5++; farN++; }
  }
  const at = home / homeN, off = away / awayN; assert.ok(at > .05 && at < .085, `at home ${at.toFixed(4)}`); assert.ok(off > .01 && off < .024, `away ${off.toFixed(4)}`); assert.ok(at > 3 * off, 'likelier at home');
  assert.ok(Math.abs(far5 / farN / 5 - off) < .006, `away from its home it is one far thread among seven (${(far5 / farN / 5).toFixed(4)} each for the homeless five)`);
  console.log(`swallows: ${at.toFixed(4)} a crossing at home, ${off.toFixed(4)} elsewhere past 1000; the five older far threads ${(far5 / farN / 5).toFixed(4)} each away from its home`);
  for (const d of [3, 70, 400, 999]) for (const [seed, id] of ring(d, 3000, 'o')) assert.notEqual(threadIn(seed, id, V, 1), ID, `never ${d} walked out`);
  for (const [seed, id, x, y] of square(690, 690, 20, 3000, 'o')) if (farDistance(x, y) < FAR_REALMS.start) assert.notEqual(threadIn(seed, id, V, 1), ID, 'never inside 1000 straight-line');
  assert.equal(sharedRate(1500, 0, V), sharedRate(1500, 0, 11), 'the shared roll keeps its chance'); assert.equal(sharedRate(1500, 0, V), .12);
});

// ------------------------------------------------------------------------------- walked in the game, start to finish
const enterGame = (s, p) => { s.session.activeDungeonId = p.dungeon; s.session.dungeonReturn = { rx: p.rx, ry: p.ry, x: 16, y: 16 }; const g = new Game(s, 0); g.loadArea('dungeon', false); return g; };
// A crossing whose ground takes no piece at all (threadRelicFloor: a chasm with no open floor, say) shows nothing; once it is entered
// the compass looks again and points at the next crossing not yet entered. `next` is where to look after such a crossing.
const SKIPPED = [];
const enterHolding = (s, at, next) => { for (let k = 0; k < 4; k++) { const g = enterGame(s, at); if (g.map.objects.some((q) => q.kind === 'threadRelic' && q.state === 'waiting')) return { g, at };
  SKIPPED.push(at.dungeon); const again = next(); assert.ok(again && again.dungeon && again.dungeon !== at.dungeon, 'a crossing that takes no piece: the compass moves on to another'); at = again; }
  assert.fail('four crossings in a row took no piece'); };
const readIn = (g) => { const o = g.map.objects.find((q) => q.kind === 'threadRelic' && q.state === 'waiting'); assert.ok(o, 'laid in the crossing'); g.enemies = []; Object.assign(g.player, { x: o.x, y: o.y }); return { o, r: g.interact('read', o.id) }; };

for (const mode of [0, 1]) test(`in the game (${mode ? 'exploration' : 'classic'}): the first ring takes it up and points the compass; each crossing pointed at holds the next; the end writes the Journal and the Tome and pays once`, () => {
  SKIPPED.length = 0;
  const s = journey(`WITHY-FEN-${mode}`, mode);
  assert.equal(trailBegun(s, ID), false); assert.equal(trailPlace(s, ID), null);
  assert.equal(compassFollowTarget(s, { kind: 'quest', id: trailFollowId(ID) }), null, 'never pointed at before it is taken up');
  const leadsBefore = questLeadCount(s), marks = s.currency, m = homeMid(s);
  const p = nearestTrailCrossing(s, ID, m.rx, m.ry); assert.ok(p, 'a crossing near its home holds the first ring');
  let { g } = enterHolding(s, p, () => nearestTrailCrossing(s, ID, m.rx, m.ry)); assert.equal(s.consequences.dungeons[p.dungeon].storyVersion, STORY_BUDGET.version, 'a new crossing pins to the current version');
  let { o, r } = readIn(g); assert.ok(r.ok && r.first && !r.done, g.message); assert.equal(o.thread, ID); assert.equal(o.index, 0); assert.equal(o.relic, 'swallowring');
  assert.deepEqual(s.guidance.follow, { kind: 'quest', id: trailFollowId(ID) }, 'taking it up chooses it for the compass');
  assert.ok(g.questNotices.some((q) => q.title === 'WHERE THEY WINTER')); assert.ok(s.narrative.journal.some((j) => j.recordId === 'thread:swallows:0' && j.text === T.pieces[0]));
  assert.equal(questLeadCount(s), leadsBefore + 1, 'a quest in progress is a lead');
  for (let i = 1; i < T.pieces.length; i++) {
    const at = trailPlace(s, ID); assert.ok(at && at.dungeon, `ring ${i + 1}: a crossing to point at`);
    assert.equal(crossingAt(s, at.rx, at.ry), at.dungeon, 'an ordinary crossing not yet entered'); assert.ok(!regionSettled(at.rx, at.ry, s.seed), 'never a town');
    assert.ok(inBand('beyond', at.rx, at.ry), 'in the far realms');
    assert.deepEqual(trailPlace(migrateSave(JSON.parse(JSON.stringify(s))), ID), at, 'the needle does not move across a reload');
    assert.deepEqual(compassFollowTarget(s, s.guidance.follow), { area: 'overworld', rx: at.rx, ry: at.ry, kind: 'guidance', name: T.title });
    const row = trailLeads(s).find((q) => q.title === T.title); assert.match(row.detail, new RegExp(`^Edie Mossop's rings, carried out by her swallows: ${i} of 6 rings found`));
    ({ g } = enterHolding(s, at, () => trailPlace(s, ID))); ({ o, r } = readIn(g)); assert.equal(o.index, i, 'the next ring, in order'); assert.ok(r.ok && r.first); assert.equal(r.done, i === T.pieces.length - 1);
    assert.ok(s.narrative.journal.some((j) => j.recordId === `thread:swallows:${i}`), `ring ${i + 1} in the Journal`);
  }
  assert.ok(threadsDone(s).includes(ID)); assert.equal(threadFound(s, ID).length, 6);
  assert.ok(s.narrative.journal.some((j) => j.recordId === 'thread:swallows:end' && j.text === T.ending), 'the ending in the Journal');
  assert.ok(s.narrative.journal.some((j) => j.recordId === 'thread-gift:swallows')); assert.equal(s.currency, marks + 100, '100 marks, once');
  assert.deepEqual(settleThreadGifts(s), [], 'never paid twice'); g.settleArcana(); assert.equal(s.currency, marks + 100);
  assert.equal(s.lore.threadGifts.swallows, true); assert.equal(s.lore.arcanaClaimed?.swallows, undefined, 'no ability, nothing claimed');
  const back = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(back.lore.threadGifts.swallows, true, 'the gift is kept across a reload'); assert.deepEqual(settleThreadGifts(back), [], 'and never paid again'); assert.equal(back.currency, marks + 100);
  assert.equal(trailBegun(s, ID), false); assert.equal(compassFollowTarget(s, s.guidance.follow), null, 'nothing left to follow'); assert.equal(questLeadCount(s), leadsBefore);
  const card = arcanaProgress(s).find((q) => q.id === ID); assert.ok(card.complete, 'the Arcana card is whole'); assert.equal(card.band, 'beyond');
  if (SKIPPED.length) console.log(`swallows (${mode ? 'exploration' : 'classic'}): ${SKIPPED.length} crossing(s) pointed at took no piece; the compass moved on`);
  assert.ok(SKIPPED.length <= 2, 'rarely');
});

test('the Journal\'s Arcana names its home before and while it is followed; other far threads still give no hint', () => {
  const s = journey('FEN-ARCANA', 1), row = (id) => arcanaProgress(s, true).find((q) => q.id === id);
  assert.equal(arcanaHint(ID, saveFrame(s)), 'south of the Refuge, 1000 to 1100 sections out'.replace('south', ARCANA_REGIONS.words[arcanaToward(ID, saveFrame(s))]));
  assert.match(row(ID).where, /1000 to 1100 sections out/); assert.equal(row('tallSlates').where, null, 'the older far threads keep no home');
});

test('exact resume: a crossing saved with its ring waiting, and again once read, reloads with the ring where it lay and as it was', () => {
  const s = journey('FEN-RESUME'), m = homeMid(s), p = nearestTrailCrossing(s, ID, m.rx, m.ry);
  const g = enterGame(s, p), o = g.map.objects.find((q) => q.kind === 'threadRelic'); assert.equal(o.thread, ID); assert.equal(o.state, 'waiting');
  const back = new Game(migrateSave(structuredClone(g.exportSnapshot(1000))), 1000); assert.equal(back.area, 'dungeon'); assert.equal(back.save.version, 14);
  const o2 = back.map.objects.find((q) => q.kind === 'threadRelic'); assert.deepEqual([o2.thread, o2.index, o2.x, o2.y, o2.state], [ID, 0, o.x, o.y, 'waiting'], 'the same ring in the same place');
  back.enemies = []; Object.assign(back.player, { x: o2.x, y: o2.y }); assert.ok(back.interact('read', o2.id).ok); assert.deepEqual(threadFound(back.save, ID), [p.dungeon]);
  const again = new Game(migrateSave(structuredClone(back.exportSnapshot(2000))), 2000), o3 = again.map.objects.find((q) => q.kind === 'threadRelic');
  assert.deepEqual([o3.thread, o3.index, o3.state], [ID, 0, 'read'], 'read, and kept read'); assert.deepEqual(threadFound(again.save, ID), [p.dungeon], 'recorded once');
  assert.deepEqual(trailPlace(again.save, ID), trailPlace(back.save, ID), 'the compass points where it did');
  assert.deepEqual(again.save.guidance.follow, { kind: 'quest', id: trailFollowId(ID) });
  // mid-thread: three rings read, then a reload; the fourth is where the compass said, and the count goes on from three
  const s2 = journey('FEN-MID'); let at = nearestTrailCrossing(s2, ID, homeMid(s2).rx, homeMid(s2).ry);
  for (let i = 0; i < 3; i++) { assert.equal(enter(s2, at.dungeon), ID); readThreadRelic(s2, { thread: ID, dungeonId: at.dungeon }); if (i < 2) at = trailPlace(s2, ID); }
  const next = trailPlace(s2, ID), re = migrateSave(JSON.parse(JSON.stringify(s2))); assert.deepEqual(trailPlace(re, ID), next); assert.equal(threadFound(re, ID).length, 3);
  const g4 = enterGame(re, next), r4 = readIn(g4); assert.equal(r4.o.index, 3); assert.ok(r4.r.first && !r4.r.done); assert.equal(threadFound(re, ID).length, 4);
});

// On many worlds, from the rumour to the gift: a player far out hears it, goes to the home, and then follows only the compass (or,
// where it points only at the home, wanders the crossings round there).
test('every step resolves to a real crossing: 12 worlds, both modes, walked from the rumour to the gift', () => {
  let pointed = 0, wandered = 0, gaps = [], farthest = 0, nearest = Infinity;
  for (let k = 0; k < 12; k++) {
    const s = journey(`FENWALK${k}`, k % 2), m = homeMid(s), e = homeEdge(s);
    for (const [x, y] of [[0, 0], [300, 0], [0, -450]]) for (let i = 0; i < 12; i++) { const r0 = nextRumour(s, x, y); if (!r0) break; assert.notEqual(r0.kind, ID, `never told ${Math.abs(x) + Math.abs(y)} out`); recordRumour(s, r0, 'test'); }
    s.leads.rumours = [];
    let r = null; for (let i = 0; i < 12 && (!r || r.kind !== ID); i++) { r = nextRumour(s, e.rx, e.ry); assert.ok(r, 'a rumour to tell'); if (r.kind !== ID) recordRumour(s, r, 'test'); }
    assert.equal(r.kind, ID, 'a traveller out there names it'); assert.ok(r.text.includes(arcanaHint(ID, saveFrame(s))), r.text); recordRumour(s, r, 'test');
    const first = nearestTrailCrossing(s, ID, r.rx, r.ry) || nearestTrailCrossing(s, ID, m.rx, m.ry); assert.ok(first, `world ${k}: a first ring near where the rumour points`);
    assert.equal(enter(s, first.dungeon), ID); readThreadRelic(s, { thread: ID, dungeonId: first.dungeon }); assert.equal(rumourLive(s, r), false, 'the rumour gives way to the quest');
    let last = first;
    while (!threadsDone(s).includes(ID)) {
      const at = trailPlace(s, ID); assert.ok(at, `world ${k}: always somewhere to go`);
      if (at.dungeon) {
        assert.equal(crossingAt(s, at.rx, at.ry), at.dungeon, 'an ordinary crossing not yet entered');
        assert.equal(enter(s, at.dungeon), ID, `world ${k}: the crossing pointed at holds the ring`); pointed++;
        gaps.push(Math.min(Math.max(Math.abs(at.rx - last.rx), Math.abs(at.ry - last.ry)), Math.max(Math.abs(at.rx - m.rx), Math.abs(at.ry - m.ry)))); last = at;
        const w = farDistance(at.rx, at.ry); farthest = Math.max(farthest, w); nearest = Math.min(nearest, w);
        readThreadRelic(s, { thread: ID, dungeonId: at.dungeon }); continue;
      }
      assert.ok(at.home); let found = null, n = 0;
      for (let d = 0; d <= 30 && !found; d++) for (let dy = -d; dy <= d && !found; dy++) for (let dx = -d; dx <= d && !found; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue; const x = at.rx + dx, y = at.ry + dy, id = crossingAt(s, x, y); if (!id || regionSettled(x, y, s.seed)) continue;
        n++; if (enter(s, id) === ID) { found = id; last = { rx: x, ry: y }; }
      }
      assert.ok(found && n <= 160, `world ${k}: wandering the home finds it (${n} crossings)`); wandered++; readThreadRelic(s, { thread: ID, dungeonId: found });
    }
    assert.deepEqual(settleThreadGifts(s), [ID], 'the gift, once'); assert.deepEqual(settleThreadGifts(s), []);
  }
  console.log(`swallows: ${pointed} pointed, ${wandered} by wandering; steps ${gaps.sort((x, y) => x - y)[gaps.length >> 1]} median, ${Math.max(...gaps)} most; ${Math.round(nearest)} to ${Math.round(farthest)} straight-line`);
  assert.ok(pointed >= 12 * 5 * .8, `${pointed} rings found where the compass pointed, ${wandered} by wandering the home`);
  assert.ok(Math.max(...gaps) <= THREAD_TRAILS[ID].radius, `each next ring within the search window (largest ${Math.max(...gaps)})`);
  assert.ok(nearest >= FAR_REALMS.start, `only in the far realms (${Math.round(nearest)} to ${Math.round(farthest)} straight-line)`);
});

test('save and compass: the trail is additive at schema 14, normalised, survives a reload; the follow id is valid only for a trail', () => {
  const s = journey('FEN-SAVE'), m = homeMid(s), p = nearestTrailCrossing(s, ID, m.rx, m.ry);
  enter(s, p.dungeon); readThreadRelic(s, { thread: ID, dungeonId: p.dungeon }); const at = trailPlace(s, ID);
  const back = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(back.version, 14); assert.deepEqual(back.lore.trails[ID], s.lore.trails[ID]); assert.deepEqual(trailPlace(back, ID), at);
  assert.deepEqual(back.lore.threads[ID], [p.dungeon]);
  const raw = JSON.parse(JSON.stringify(freshSave())); raw.lore.trails = { swallows: { n: '2', rx: 12, ry: 1040, dungeon: 'dungeon:X:g1:12:1040:a', extra: 'kept' }, future: 1 }; raw.lore.threadGifts = { swallows: true, later: true, bad: 'x' };
  raw.lore.threads = { swallows: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 9] };
  const mig = migrateSave(raw); assert.deepEqual(mig.lore.trails, { swallows: { n: 2, rx: 12, ry: 1040, dungeon: 'dungeon:X:g1:12:1040:a', extra: 'kept' }, future: 1 }); assert.deepEqual(mig.lore.threadGifts, { swallows: true, later: true });
  assert.deepEqual(mig.lore.threads.swallows, ['a', 'b', 'c', 'd', 'e', 'f'], 'never more rings than it has');
  assert.deepEqual(normalizeCompassFollow({ kind: 'quest', id: 'thread:swallows' }), { kind: 'quest', id: 'thread:swallows' }); assert.equal(trailOfFollow('thread:swallows'), ID);
  const old = JSON.parse(JSON.stringify(freshSave())); delete old.lore.trails; const o2 = migrateSave(old); assert.equal(o2.lore.trails, undefined, 'created only on first use');
  // eligibility for the certain next piece (story version 7's rule) reads the far realms only
  assert.equal(threadEligible(ID, 0, 1050, V), true); assert.equal(threadEligible(ID, 600, 600, V), false); assert.equal(threadEligible(ID, 0, 999, V), false);
  // the story version 11 note, as verified (threads.ts): the Bounds' band test reads its own band at any version from 7, never outside the reaches
  assert.equal(threadEligible('bounds', 150, 0, 10), true); assert.equal(threadEligible('bounds', 600, 600, 11), false); assert.equal(threadEligible('bounds', 1050, 0, 11), false); assert.equal(threadEligible('bounds', 40, 0, 11), false);
});
