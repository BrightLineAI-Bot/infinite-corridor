// The Midwife's Ribbons (2026-11-28, the daily narrative pass; docs/narrative-bible.md section 6 items 5 and 6, story version 9).
// A thread of the deep reaches (band `reaches`: 71 sections walked out to the far realms) in the shared roll, home south-west 72
// to 110: it splits the slots of crossings first entered from story version 9 and adds none, so every crossing pinned before offers
// exactly what it did, the density is unchanged, and nothing inside 71 walked or past 1000 straight-line changes. Once its first
// ribbon is read the compass follows it (thread-trails.ts); its end writes the Journal and the Tome and leaves 60 marks
// (threads.ts THREAD_GIFTS), no ability. A traveller's rumour names it, but only from 50 sections walked out (leads.ts `from`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave, normalizeCompassFollow } from '../src/types.ts';
import { Game, pinDungeonLayout } from '../src/game.ts';
import { THREADS, THREAD_ORDER, THREAD_BANDS, THREAD_TRAILS, THREAD_GIFTS, THREAD_CERTAIN, STORY_BUDGET, budgetFor, threadIn, inBand, sharedThreads, sharedRate, threadPays, threadEligible, readThreadRelic, threadFound, threadsDone, settleThreadGifts, arcanaProgress } from '../src/threads.ts';
import { ARCANA_REGIONS, arcanaHint, arcanaToward, inArcanaHome } from '../src/lore.ts';
import { saveFrame, IDENTITY_FRAME, useJourneyFrame } from '../src/journey-start.ts';
import { startJourney } from '../src/progression.ts';
import { trailBegun, trailPlace, trailLeads, trailFollowId, trailOfFollow, nearestTrailCrossing, settleCrossingThread, TRAIL_IDS } from '../src/thread-trails.ts';
import { compassFollowTarget } from '../src/atlas-view.ts';
import { nextRumour, recordRumour, rumourLive, questLeadCount, RUMOURS, RUMOUR_ORDER } from '../src/leads.ts';
import { crossingAt } from '../src/quest-places.ts';
import { regionSettled } from '../src/world.ts';
import { FAR_REALMS, farDistance } from '../src/far-realms.ts';

const ID = 'ribbons', T = THREADS[ID], V = 9;
const floorMap = () => ({ width: 24, height: 24, entry: { x: 4, y: 5 }, objects: [], tiles: Array.from({ length: 576 }, (_, i) => ({ x: i % 24, y: Math.floor(i / 24), kind: 'floor', blocked: false })) });
// Crossings on the ring `d` sections walked out, spread round it, over several seeds.
const ring = (d, n, tag = 't') => Array.from({ length: n }, (_, i) => { const seed = `EBB${i % 9}`, x = ((i * 7919) % (2 * d + 1)) - d, y = (i % 2 ? 1 : -1) * (d - Math.abs(x)); return [seed, `dungeon:${seed}:g1:${x}:${y}:dungeon-g1-${x}-${y}-${tag}${i}`, x, y]; });
const DISTANCES = [3, 12, 19, 35, 36, 60, 70, 71, 72, 90, 110, 150, 400, 999, 1000, 1500];
// threadIn as it would be with the Ribbons never written (the pools read THREAD_ORDER as they roll).
function without(fn) { const t = THREADS[ID], at = THREAD_ORDER.indexOf(ID); delete THREADS[ID]; THREAD_ORDER.splice(at, 1); try { return fn(); } finally { THREADS[ID] = t; THREAD_ORDER.splice(at, 0, ID); } }
function homeMid(s) { const h = ARCANA_REGIONS.sets[ID], a = (ARCANA_REGIONS.headings[arcanaToward(ID, saveFrame(s))] * Math.PI) / 180, d = (h.from + h.to) / 2; return { rx: Math.round(Math.cos(a) * d), ry: Math.round(-Math.sin(a) * d) }; }
function homeEdge(s) { const h = ARCANA_REGIONS.sets[ID], a = (ARCANA_REGIONS.headings[arcanaToward(ID, saveFrame(s))] * Math.PI) / 180; return { rx: Math.round(Math.cos(a) * h.from), ry: Math.round(-Math.sin(a) * h.from) }; }
const enter = (s, id) => { pinDungeonLayout(s, id); const held = settleCrossingThread(floorMap(), s, id); s.consequences.dungeons[id].visits = 1; return held; };
const journey = (seed, mode = 1) => { const s = freshSave(); s.seed = seed; startJourney(s, mode ? {} : { mode: 0 }); useJourneyFrame(s); return s; };

test('written in full, never a wave: six ribbons in order, an ending, its own relic drawn, a home south-west inside its band, in the bible', () => {
  assert.equal(T.title, "The Midwife's Ribbons"); assert.equal(T.band, 'reaches'); assert.ok(!T.wave && !T.layer, 'never a wave');
  assert.deepEqual(T.shared, { 9: ['reaches'] }); assert.equal(T.relic, 'ribbon'); assert.match(T.colour, /^#[0-9a-f]{6}$/i);
  assert.deepEqual(THREAD_BANDS.reaches, [71, FAR_REALMS.start - 1]); assert.equal(THREAD_BANDS.far[1], 70, 'it begins where the far band ends');
  assert.equal(T.pieces.length, 6); assert.equal(new Set(T.pieces).size, 6); assert.ok(T.pieces.every((p) => p.length > 200 && p.length < 460), 'each ribbon a short read');
  assert.ok(T.ending.length > 300 && T.ending.length < 650);
  const all = T.pieces.join(' ') + ' ' + T.ending;
  assert.ok(!/corridor|density|remember|render|viewport|perceiv/i.test(all), 'never says what it shows'); assert.ok(!/elder|wanderer|listener|wayfarer|mask/i.test(all), 'never points at a named thing, nor at the Wayfarer');
  const others = THREAD_ORDER.filter((id) => id !== ID).map((id) => [...THREADS[id].pieces, THREADS[id].ending].join(' ')).join(' ');
  for (const sentence of all.split(/(?<=[.!?]["]?)\s+/).filter((x) => x.length > 24)) assert.ok(!others.includes(sentence), sentence);
  assert.match(T.pieces[0], /a boy, at the turn of the night, both well/i); assert.match(T.pieces[5], /a boy, at the turn of the night, both well/, 'the last birth is told in the words of the first');
  assert.match(T.ending, /and is well\.$/);
  const relics = THREAD_ORDER.map((id) => THREADS[id].relic); assert.equal(new Set(relics).size, relics.length, 'every thread has its own relic');
  assert.match(readFileSync(new URL('../src/renderer.ts', import.meta.url), 'utf8'), /case "ribbon"/);
  assert.match(readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), /reaches: "the deep reaches/, 'the Journal words its band');
  const bible = readFileSync(new URL('../docs/narrative-bible.md', import.meta.url), 'utf8'); assert.ok(bible.includes(T.title)); assert.match(bible, /Story version 9/);
  assert.deepEqual(ARCANA_REGIONS.sets[ID], { toward: 'sw', from: 72, to: 110 });
  for (let x = -120; x <= 120; x++) for (let y = -120; y <= 120; y++) if (inArcanaHome(ID, x, y, IDENTITY_FRAME)) assert.ok(inBand('reaches', x, y), `${x},${y} is in the deep reaches`);
  assert.ok(THREAD_ORDER.indexOf(ID) > THREAD_ORDER.indexOf('turves') && THREAD_ORDER.indexOf(ID) < THREAD_ORDER.indexOf('tallSlates'), 'listed after the Turves, before the far threads');
  assert.ok(TRAIL_IDS.includes(ID)); assert.equal(THREAD_TRAILS[ID].radius, 40); assert.equal(THREAD_TRAILS[ID].unit, 'ribbons'); assert.equal(THREAD_TRAILS[ID].notice, 'SENT FOR');
  assert.equal(THREAD_GIFTS[ID].marks, 60); assert.ok(threadPays(freshSave(), ID), 'it pays, so a begun journey is never stranded (THREAD_CERTAIN)');
  assert.ok(RUMOUR_ORDER.includes(ID) && RUMOURS[ID].set === ID && !RUMOURS[ID].passive && RUMOURS[ID].from === 50, 'a rumour names it, told only far out, and no passive');
});

test('story version 9 is the gate: the budget stays 0.12, and crossings pinned at 0 to 8 roll exactly as with the Ribbons never written', () => {
  assert.ok(STORY_BUDGET.version >= V); assert.equal(STORY_BUDGET.byVersion[V], .12); assert.equal(budgetFor(V), .12); assert.equal(THREAD_CERTAIN.storyVersion, 7);
  const sample = []; for (const d of DISTANCES) sample.push(...ring(d, 1500, 'g'));
  const vs = [0, 1, 2, 3, 4, 5, 6, 7, 8], now = sample.map(([seed, id]) => vs.map((v) => [0, 1, 2].map((r) => threadIn(seed, id, v, r))));
  const was = without(() => sample.map(([seed, id]) => vs.map((v) => [0, 1, 2].map((r) => threadIn(seed, id, v, r)))));
  assert.deepEqual(now, was, 'every older version, every region version, crossing for crossing');
  assert.ok(sample.length * 27 >= 600000, `${sample.length * 27} rolls`); assert.ok(!now.flat(2).includes(ID), 'no older crossing ever offers it');
  for (let d = 3; d <= 3000; d += d < 100 ? 1 : 37) for (const v of vs) assert.equal(sharedThreads(v, d, 0).includes(ID), false);
});

test("version 9 holds a piece exactly where version 8 does; only the deep reaches' shared slots are re-split, and the first ten keep theirs", () => {
  let n = 0, held = 0, moved = 0, took = 0;
  for (const d of DISTANCES) for (const [seed, id, x, y] of ring(d, 2500, 's')) for (const r of [0, 1, 2]) {
    n++; const v8 = threadIn(seed, id, 8, r), v9 = threadIn(seed, id, V, r); assert.equal(v9, threadIn(seed, id, V, r), 'deterministic');
    assert.equal(!!v9, !!v8, `${id}: a slot is a slot`); if (v9) held++;
    if (!inBand('reaches', x, y)) { assert.equal(v9, v8, `${id}: outside the deep reaches nothing changes`); continue; }
    assert.ok(farDistance(x, y) < FAR_REALMS.start, 'never in the far realms');
    if (v8 && !THREADS[v8].shared && !THREADS[v8].wave) assert.equal(v9, v8, 'a first-ten crossing holds the same thread');
    if (v9 !== v8) { moved++; assert.ok(THREADS[v8].shared && (v9 === ID || THREADS[v9].shared), 'only shared slots are re-split'); if (v9 === ID) took++; }
  }
  assert.ok(n >= 100000, `${n} crossings`); assert.ok(held > n * .1, 'the budget places pieces'); assert.ok(took > 200 && moved >= took, `${took} slots taken, ${moved} re-split`);
});

test('measured: density at version 9 is the budget in every stretch, the same count as version 8; the Ribbons take a share of the deep reaches, likelier at home', () => {
  for (const [lo, hi] of [[3, 6], [7, 18], [19, 35], [36, 70], [71, 150], [400, 420], [990, 1010]]) {
    let n = 0, h8 = 0, h9 = 0; for (let d = lo; d <= hi; d++) for (const [seed, id] of ring(d, Math.ceil(24000 / (hi - lo + 1)), 'm')) { n++; if (threadIn(seed, id, 8, 1)) h8++; if (threadIn(seed, id, V, 1)) h9++; }
    assert.equal(h9, h8, `${lo}-${hi}: the same slots`); assert.ok(Math.abs(h9 / n - .12) < .01, `${lo}-${hi}: ${(h9 / n).toFixed(4)}`);
  }
  let home = 0, homeN = 0, away = 0, awayN = 0;
  for (let d = 71; d <= 160; d++) for (const [seed, id, x, y] of ring(d, 2000, 'h')) { const t = threadIn(seed, id, V, 1) === ID; if (inArcanaHome(ID, x, y, IDENTITY_FRAME)) { homeN++; if (t) home++; } else { awayN++; if (t) away++; } }
  const at = home / homeN, off = away / awayN; assert.ok(at > .02 && at < .05, `at home ${at.toFixed(4)}`); assert.ok(off > .005 && off < .015, `away ${off.toFixed(4)}`); assert.ok(at > 2.4 * off, 'likelier at home');
  console.log(`ribbons: ${(at).toFixed(4)} a crossing at home, ${(off).toFixed(4)} away`);
  for (const d of [3, 18, 40, 70, 1000, 1200]) for (const [seed, id] of ring(d, 3000, 'o')) assert.notEqual(threadIn(seed, id, V, 1), ID, `never ${d} out`);
  assert.equal(sharedRate(100, 0, V), sharedRate(100, 0, 8), 'the shared roll keeps its chance');
});

// ------------------------------------------------------------------------------- walked in the game, start to finish
const enterGame = (s, p) => { s.session.activeDungeonId = p.dungeon; s.session.dungeonReturn = { rx: p.rx, ry: p.ry, x: 16, y: 16 }; const g = new Game(s, 0); g.loadArea('dungeon', false); return g; };
const readIn = (g) => { const o = g.map.objects.find((q) => q.kind === 'threadRelic' && q.state === 'waiting'); assert.ok(o, 'laid in the crossing'); g.enemies = []; Object.assign(g.player, { x: o.x, y: o.y }); return { o, r: g.interact('read', o.id) }; };

for (const mode of [0, 1]) test(`in the game (${mode ? 'exploration' : 'classic'}): the first ribbon takes it up and points the compass; each crossing pointed at holds the next; the end writes the Journal and the Tome and pays once`, () => {
  const s = journey(`EBB-COMMON-${mode}`, mode);
  assert.equal(trailBegun(s, ID), false); assert.equal(trailPlace(s, ID), null);
  assert.equal(compassFollowTarget(s, { kind: 'quest', id: trailFollowId(ID) }), null, 'never pointed at before it is taken up');
  const leadsBefore = questLeadCount(s), marks = s.currency, m = homeMid(s);
  const p = nearestTrailCrossing(s, ID, m.rx, m.ry); assert.ok(p, 'a crossing near its home holds the first ribbon');
  let g = enterGame(s, p); assert.equal(s.consequences.dungeons[p.dungeon].storyVersion, STORY_BUDGET.version, 'a new crossing pins to the current version');
  let { o, r } = readIn(g); assert.ok(r.ok && r.first && !r.done, g.message); assert.equal(o.thread, ID); assert.equal(o.index, 0);
  assert.deepEqual(s.guidance.follow, { kind: 'quest', id: trailFollowId(ID) }, 'taking it up chooses it for the compass');
  assert.ok(g.questNotices.some((q) => q.title === 'SENT FOR')); assert.ok(s.narrative.journal.some((j) => j.recordId === 'thread:ribbons:0'));
  assert.equal(questLeadCount(s), leadsBefore + 1, 'a quest in progress is a lead');
  for (let i = 1; i < T.pieces.length; i++) {
    const at = trailPlace(s, ID); assert.ok(at && at.dungeon, `ribbon ${i + 1}: a crossing to point at`);
    assert.equal(crossingAt(s, at.rx, at.ry), at.dungeon, 'an ordinary crossing not yet entered'); assert.ok(!regionSettled(at.rx, at.ry, s.seed), 'never a town');
    assert.ok(inBand('reaches', at.rx, at.ry), 'in the deep reaches');
    assert.deepEqual(trailPlace(migrateSave(JSON.parse(JSON.stringify(s))), ID), at, 'the needle does not move across a reload');
    assert.deepEqual(compassFollowTarget(s, s.guidance.follow), { area: 'overworld', rx: at.rx, ry: at.ry, kind: 'guidance', name: T.title });
    const row = trailLeads(s).find((q) => q.title === T.title); assert.match(row.detail, new RegExp(`^Margery Tull's ribbons, tied where a child came safe: ${i} of 6 ribbons found`));
    g = enterGame(s, at); ({ o, r } = readIn(g)); assert.equal(o.index, i, 'the next ribbon, in order'); assert.ok(r.ok && r.first); assert.equal(r.done, i === T.pieces.length - 1);
  }
  assert.ok(threadsDone(s).includes(ID)); assert.equal(threadFound(s, ID).length, 6);
  assert.ok(s.narrative.journal.some((j) => j.recordId === 'thread:ribbons:end' && j.text === T.ending), 'the ending in the Journal');
  assert.ok(s.narrative.journal.some((j) => j.recordId === 'thread-gift:ribbons')); assert.equal(s.currency, marks + 60, '60 marks, once');
  assert.deepEqual(settleThreadGifts(s), [], 'never paid twice'); g.settleArcana(); assert.equal(s.currency, marks + 60);
  assert.equal(s.lore.threadGifts.ribbons, true); assert.equal(s.lore.arcanaClaimed?.ribbons, undefined, 'no ability, nothing claimed');
  assert.equal(trailBegun(s, ID), false); assert.equal(compassFollowTarget(s, s.guidance.follow), null, 'nothing left to follow'); assert.equal(questLeadCount(s), leadsBefore);
  assert.ok(arcanaProgress(s).find((q) => q.id === ID).complete, 'the Arcana card is whole');
});

test('exact resume: a crossing saved with its ribbon waiting, and again once read, reloads with the ribbon where it lay and as it was', () => {
  const s = journey('EBB-RESUME'), m = homeMid(s), p = nearestTrailCrossing(s, ID, m.rx, m.ry);
  const g = enterGame(s, p), o = g.map.objects.find((q) => q.kind === 'threadRelic'); assert.equal(o.thread, ID); assert.equal(o.state, 'waiting');
  const back = new Game(migrateSave(structuredClone(g.exportSnapshot(1000))), 1000); assert.equal(back.area, 'dungeon'); assert.equal(back.save.version, 14);
  const o2 = back.map.objects.find((q) => q.kind === 'threadRelic'); assert.deepEqual([o2.thread, o2.index, o2.x, o2.y, o2.state], [ID, 0, o.x, o.y, 'waiting'], 'the same ribbon in the same place');
  back.enemies = []; Object.assign(back.player, { x: o2.x, y: o2.y }); assert.ok(back.interact('read', o2.id).ok); assert.deepEqual(threadFound(back.save, ID), [p.dungeon]);
  const again = new Game(migrateSave(structuredClone(back.exportSnapshot(2000))), 2000), o3 = again.map.objects.find((q) => q.kind === 'threadRelic');
  assert.deepEqual([o3.thread, o3.index, o3.state], [ID, 0, 'read'], 'read, and kept read'); assert.deepEqual(threadFound(again.save, ID), [p.dungeon], 'recorded once');
  assert.deepEqual(trailPlace(again.save, ID), trailPlace(back.save, ID), 'the compass points where it did');
  assert.deepEqual(again.save.guidance.follow, { kind: 'quest', id: trailFollowId(ID) });
});

// On many worlds, from the rumour to the gift: a player out in the deep reaches hears it, goes to the home, and then follows only
// the compass (or, where it points only at the home, wanders the crossings round there).
test('every step resolves to a real crossing: 16 worlds, both modes, walked from the rumour to the gift', () => {
  let pointed = 0, wandered = 0, gaps = [], farthest = 0, nearest = Infinity;
  for (let k = 0; k < 16; k++) {
    const s = journey(`RIBBONWALK${k}`, k % 2), m = homeMid(s), e = homeEdge(s);
    for (let i = 0; i < 12; i++) { const r0 = nextRumour(s, 0, 0); if (!r0) break; assert.notEqual(r0.kind, ID, 'never told at the Refuge'); recordRumour(s, r0, 'test'); }
    s.leads.rumours = [];
    let r = null; for (let i = 0; i < 10 && (!r || r.kind !== ID); i++) { r = nextRumour(s, e.rx, e.ry); assert.ok(r, 'a rumour to tell'); if (r.kind !== ID) recordRumour(s, r, 'test'); }
    assert.equal(r.kind, ID, 'a traveller out there names it'); assert.ok(r.text.includes(arcanaHint(ID, saveFrame(s))), r.text); recordRumour(s, r, 'test');
    const first = nearestTrailCrossing(s, ID, r.rx, r.ry) || nearestTrailCrossing(s, ID, m.rx, m.ry); assert.ok(first, `world ${k}: a first ribbon near where the rumour points`);
    assert.equal(enter(s, first.dungeon), ID); readThreadRelic(s, { thread: ID, dungeonId: first.dungeon }); assert.equal(rumourLive(s, r), false, 'the rumour gives way to the quest');
    let last = first;
    while (!threadsDone(s).includes(ID)) {
      const at = trailPlace(s, ID); assert.ok(at, `world ${k}: always somewhere to go`);
      if (at.dungeon) {
        assert.equal(crossingAt(s, at.rx, at.ry), at.dungeon, 'an ordinary crossing not yet entered');
        assert.equal(enter(s, at.dungeon), ID, `world ${k}: the crossing pointed at holds the ribbon`); pointed++;
        gaps.push(Math.min(Math.max(Math.abs(at.rx - last.rx), Math.abs(at.ry - last.ry)), Math.max(Math.abs(at.rx - m.rx), Math.abs(at.ry - m.ry)))); last = at;
        const w = Math.abs(at.rx) + Math.abs(at.ry); farthest = Math.max(farthest, w); nearest = Math.min(nearest, w);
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
  console.log(`ribbons: ${pointed} pointed, ${wandered} by wandering; steps ${gaps.sort((x, y) => x - y)[gaps.length >> 1]} median, ${Math.max(...gaps)} most; walked ${nearest} to ${farthest}`);
  assert.ok(pointed >= 16 * 5 * .8, `${pointed} ribbons found where the compass pointed, ${wandered} by wandering the home`);
  assert.ok(Math.max(...gaps) <= THREAD_TRAILS[ID].radius, `each next ribbon within the search window (largest ${Math.max(...gaps)})`);
  assert.ok(nearest >= THREAD_BANDS.reaches[0] && farthest <= THREAD_BANDS.reaches[1], `only in the deep reaches (${nearest} to ${farthest} walked)`);
});

test('save and compass: the trail is additive at schema 14, normalised, survives a reload; the follow id is valid only for a trail', () => {
  const s = journey('EBB-SAVE'), m = homeMid(s), p = nearestTrailCrossing(s, ID, m.rx, m.ry);
  enter(s, p.dungeon); readThreadRelic(s, { thread: ID, dungeonId: p.dungeon }); const at = trailPlace(s, ID);
  const back = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(back.version, 14); assert.deepEqual(back.lore.trails[ID], s.lore.trails[ID]); assert.deepEqual(trailPlace(back, ID), at);
  assert.deepEqual(back.lore.threads[ID], [p.dungeon]);
  const raw = JSON.parse(JSON.stringify(freshSave())); raw.lore.trails = { ribbons: { n: '2', rx: -60, ry: 60, dungeon: 'dungeon:X:g1:-60:60:a', extra: 'kept' }, future: 1 }; raw.lore.threadGifts = { ribbons: true, later: true, bad: 'x' };
  const mig = migrateSave(raw); assert.deepEqual(mig.lore.trails, { ribbons: { n: 2, rx: -60, ry: 60, dungeon: 'dungeon:X:g1:-60:60:a', extra: 'kept' }, future: 1 }); assert.deepEqual(mig.lore.threadGifts, { ribbons: true, later: true });
  assert.deepEqual(normalizeCompassFollow({ kind: 'quest', id: 'thread:ribbons' }), { kind: 'quest', id: 'thread:ribbons' }); assert.equal(trailOfFollow('thread:ribbons'), ID);
  // a save from before the thread (no ribbons anywhere) loads unchanged and offers nothing in an old crossing
  const old = JSON.parse(JSON.stringify(freshSave())); delete old.lore.trails; const o2 = migrateSave(old); assert.equal(o2.lore.trails, undefined, 'created only on first use');
  // eligibility for the certain next piece (story version 7's rule) reads the deep reaches only
  assert.equal(threadEligible(ID, -50, 50, V), true); assert.equal(threadEligible(ID, -30, 30, V), false); assert.equal(threadEligible(ID, 600, 600, V), false);
});
