// The Hiders of Pinfold Lane (2026-12-09, the daily narrative pass; docs/narrative-bible.md section 6 items 6, 7 and 8, story
// version 14). A far thread (band `beyond`: past 1000 straight-line) in the shared roll, at the far threads' weight, and the third far
// thread with a home (west, 1000 to 1100): it splits the slots of crossings first entered from story version 14 and adds none, so
// every crossing pinned before offers exactly what it did, the density is unchanged, and nothing inside 1000 straight-line changes.
// Kept light (Tim, 2026-12-09: exploration and randomness first): four chalk marks and a short ending, found only by wandering the
// far realms, with no compass trail, no banner, no rumour and no Leads entry, gating nothing. Its end writes the Journal and the Tome
// and opens an Arcana passive, Found You (lore.ts ARCANA_UNLOCKS: the first blow you land on each foe deals more), once, kept across
// a reload and an exact resume, and had no other way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, pinDungeonLayout } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { THREADS, THREAD_ORDER, THREAD_TRAILS, THREAD_GIFTS, THREAD_CERTAIN, STORY_BUDGET, budgetFor, threadIn, threadHeld, inBand, sharedThreads, sharedRate, threadWeight, threadPays, threadEligible, readThreadRelic, threadFound, threadsDone, settleThreadGifts, settleArcanaUnlocks, arcanaUnlockFrom, arcanaProgress } from '../src/threads.ts';
import { ARCANA_REGIONS, ARCANA_UNLOCKS, ARCANA_PASSIVES, arcanaHas, arcanaHint, arcanaToward, inArcanaHome, ensureArcanaState } from '../src/lore.ts';
import { saveFrame, IDENTITY_FRAME, useJourneyFrame } from '../src/journey-start.ts';
import { startJourney, PROGRESSION_ROWS, ROW_BY_ID, stateV0, ownership } from '../src/progression.ts';
import { STORY_OWN, storyWithheld } from '../src/quests.ts';
import { worldWithheld } from '../src/world-routes.ts';
import { trailBegun, trailLeads, trailFollowId, settleCrossingThread, TRAIL_IDS } from '../src/thread-trails.ts';
import { compassFollowTarget } from '../src/atlas-view.ts';
import { nextRumour, liveRumours, questLeadCount, RUMOURS, RUMOUR_ORDER } from '../src/leads.ts';
import { crossingAt } from '../src/quest-places.ts';
import { regionSettled } from '../src/world.ts';
import { FAR_REALMS, farDistance } from '../src/far-realms.ts';

import { mainSource, MENU_MODULES } from "./main-source.ts";
const ID = 'hiders', T = THREADS[ID], V = 14, KEY = 'passive:found-you', U = ARCANA_UNLOCKS[KEY], BONUS = ARCANA_PASSIVES['found-you'].bonus;
const FAR = ['tallSlates', 'sporePrints', 'inkBlotters', 'enumerator', 'tinkerTags']; // the far threads with no home
const floorMap = () => ({ width: 24, height: 24, entry: { x: 4, y: 5 }, objects: [], tiles: Array.from({ length: 576 }, (_, i) => ({ x: i % 24, y: Math.floor(i / 24), kind: 'floor', blocked: false })) });
// Crossings on the ring `d` sections walked out, spread round it, over several seeds.
const ring = (d, n, tag = 't') => Array.from({ length: n }, (_, i) => { const seed = `PIN${i % 9}`, x = ((i * 7919) % (2 * d + 1)) - d, y = (i % 2 ? 1 : -1) * (d - Math.abs(x)); return [seed, `dungeon:${seed}:g1:${x}:${y}:dungeon-g1-${x}-${y}-${tag}${i}`, x, y]; });
// Crossings in a square of sections round (cx, cy).
const square = (cx, cy, r, n, tag = 'q') => Array.from({ length: n }, (_, i) => { const seed = `PIN${i % 7}`, x = cx + ((i * 7919) % (2 * r + 1)) - r, y = cy + ((i * 104729) % (2 * r + 1)) - r; return [seed, `dungeon:${seed}:g1:${x}:${y}:dungeon-g1-${x}-${y}-${tag}${i}`, x, y]; });
const DISTANCES = [3, 12, 19, 36, 71, 150, 400, 999, 1000, 1001, 1050, 1100, 1414, 1500, 2200];
// threadIn as it would be with the Hiders never written (the pools read THREAD_ORDER as they roll).
function without(fn) { const t = THREADS[ID], at = THREAD_ORDER.indexOf(ID); delete THREADS[ID]; THREAD_ORDER.splice(at, 1); try { return fn(); } finally { THREADS[ID] = t; THREAD_ORDER.splice(at, 0, ID); } }
function homeMid(s) { const h = ARCANA_REGIONS.sets[ID], a = (ARCANA_REGIONS.headings[arcanaToward(ID, saveFrame(s))] * Math.PI) / 180, d = (h.from + h.to) / 2; return { rx: Math.round(Math.cos(a) * d), ry: Math.round(-Math.sin(a) * d) }; }
const enter = (s, id) => { pinDungeonLayout(s, id); const held = settleCrossingThread(floorMap(), s, id); s.consequences.dungeons[id].visits = 1; return held; };
const journey = (seed, mode = 1) => { const s = freshSave(); s.seed = seed; startJourney(s, mode ? {} : { mode: 0 }); useJourneyFrame(s); return s; };

test('written in full, never a wave: four chalk marks in order, an ending, its own relic drawn, a home west in the far realms, in the bible', () => {
  assert.equal(T.title, 'The Hiders of Pinfold Lane'); assert.equal(T.band, 'beyond'); assert.ok(!T.wave && !T.layer, 'never a wave');
  assert.deepEqual(T.shared, { 14: ['beyond'] }); assert.deepEqual(T.weight, { 14: 3 }); assert.equal(T.relic, 'chalk'); assert.match(T.colour, /^#[0-9a-f]{6}$/i);
  assert.equal(threadWeight(ID, V), 3); for (const id of [...FAR, 'biscuits', 'swallows']) assert.equal(threadWeight(id, V), 3, `${id}: the far threads' weight`);
  assert.equal(T.pieces.length, 4, 'few stages'); assert.equal(new Set(T.pieces).size, 4); assert.ok(T.pieces.every((p) => p.length > 200 && p.length < 380), 'each mark a short read');
  assert.ok(T.ending.length > 200 && T.ending.length < 340, 'a short ending');
  const all = T.pieces.join(' ') + ' ' + T.ending;
  assert.ok(!/corridor|density|remember|forget|render|viewport|perceiv|far realm/i.test(all), 'never says what it shows');
  assert.ok(!/elder|wanderer|listener|wayfarer|mask/i.test(all), 'never points at a named thing, nor names the Wayfarer');
  const others = THREAD_ORDER.filter((id) => id !== ID).map((id) => [...THREADS[id].pieces, THREADS[id].ending].join(' ')).join(' ');
  for (const sentence of all.split(/(?<=[.!?]["]?)\s+/).filter((x) => x.length > 24)) assert.ok(!others.includes(sentence), sentence);
  for (const name of ['Arnott', 'Pinfold', 'Hatherby', 'Corder', 'Rudge', 'FOUND', 'READY OR NOT']) assert.ok(!others.includes(name), `${name} is new`);
  // read in order: the count, the lane's twins, nobody's and something under a hill, and last the pump
  assert.match(T.pieces[0], /COMING READY OR NOT/); assert.match(T.pieces[0], /I was it/);
  T.pieces.slice(1).forEach((p, i) => assert.match(p, /FOUND/, `mark ${i + 2} finds someone`));
  T.pieces.slice(0, 3).forEach((p, i) => assert.match(p, /K\.(?: Arnott|A)\.\"$/, `mark ${i + 1} is signed`));
  assert.match(T.pieces[1], /FOUND ROSE AND MAY CORDER/); assert.match(T.pieces[2], /nobody ever came for them/); assert.match(T.pieces[2], /under a hill/);
  assert.match(T.pieces[3], /FOUND DANNY RUDGE/); assert.match(T.pieces[3], /your turn/);
  assert.match(T.ending, /It would only be fair to look\.$/);
  const relics = THREAD_ORDER.map((id) => THREADS[id].relic); assert.equal(new Set(relics).size, relics.length, 'every thread has its own relic');
  assert.match(readFileSync(new URL('../src/renderer.ts', import.meta.url), 'utf8'), /case "chalk"/);
  const bible = readFileSync(new URL('../docs/narrative-bible.md', import.meta.url), 'utf8'); assert.ok(bible.includes(T.title)); assert.match(bible, /Story version 14/); assert.match(bible, /Found You/);
  assert.deepEqual(ARCANA_REGIONS.sets[ID], { toward: 'w', from: 1000, to: 1100 });
  for (let x = -1150; x <= -650; x++) for (let y = -820; y <= 820; y += 3) if (inArcanaHome(ID, x, y, IDENTITY_FRAME)) assert.ok(inBand('beyond', x, y), `${x},${y} is in the far realms`);
  for (let y = -1150; y <= 1150; y += 5) for (let x = -1150; x <= 1150; x += 5) if (inArcanaHome(ID, x, y, IDENTITY_FRAME)) for (const id of Object.keys(ARCANA_REGIONS.sets)) if (id !== ID && inArcanaHome(id, x, y, IDENTITY_FRAME)) assert.ok(id === 'swallows' && x < 0 && Math.abs(x) === Math.abs(y), `no other home at ${x},${y} (${id}): only the Swallows', and only on the diagonal edge both sectors include`);
  assert.ok(THREAD_ORDER.indexOf(ID) === THREAD_ORDER.indexOf('grafts') + 1, 'listed after the Grafts');
  assert.deepEqual(THREAD_ORDER.slice(-5), FAR, 'the older far threads keep their places');
  // light: no compass trail, no banner, no rumour; it is found by wandering the far realms, and gates nothing
  assert.ok(!TRAIL_IDS.includes(ID) && !THREAD_TRAILS[ID], 'no compass trail'); assert.ok(!RUMOUR_ORDER.includes(ID) && !RUMOURS[ID], 'no rumour');
  assert.ok(!Object.values(RUMOURS).some((r) => r.set === ID), 'no rumour names it');
  assert.equal(THREAD_GIFTS[ID], undefined, 'no gift: its end opens a passive'); assert.ok(threadPays(freshSave(), ID), 'it pays, so a begun journey is never stranded (THREAD_CERTAIN)');
});

test('story version 14 is the gate: the budget stays 0.12, and crossings pinned at 0 to 13 roll exactly as with the Hiders never written', () => {
  assert.ok(STORY_BUDGET.version >= V); assert.equal(STORY_BUDGET.byVersion[V], .12); assert.equal(budgetFor(V), .12); assert.equal(THREAD_CERTAIN.storyVersion, 7);
  const sample = []; for (const d of DISTANCES) sample.push(...ring(d, 1400, 'g'));
  const vs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], now = sample.map(([seed, id]) => vs.map((v) => [0, 1, 2].map((r) => threadIn(seed, id, v, r))));
  const was = without(() => sample.map(([seed, id]) => vs.map((v) => [0, 1, 2].map((r) => threadIn(seed, id, v, r)))));
  assert.deepEqual(now, was, 'every older version, every region version, crossing for crossing');
  assert.ok(sample.length * 42 >= 850000, `${sample.length * 42} rolls`); assert.ok(!now.flat(2).includes(ID), 'no older crossing ever offers it');
  for (let d = 3; d <= 3000; d += d < 100 ? 1 : 37) for (const v of vs) { assert.equal(sharedThreads(v, d, 0).includes(ID), false); assert.equal(sharedThreads(v, d, -d).includes(ID), false); assert.equal(sharedThreads(v, -d, 0).includes(ID), false); }
  for (const v of vs) assert.equal(threadWeight(ID, v), 1, `no weight read before version 14 (v${v})`);
  // through the game's own reading: a save's crossings pinned at version 13 (and 12) hold what they held, journey frame and all
  const s = journey('PIN-OLD'), ids = [...ring(1050, 3000, 'p'), ...ring(1500, 3000, 'p')];
  ids.forEach(([, id], i) => { s.consequences.dungeons[id.replace(/PIN\d/, 'PIN-OLD')] = { storyVersion: i % 2 ? 13 : 12, regionVersion: 1 }; });
  const held = () => ids.map(([, id]) => threadHeld(s, id.replace(/PIN\d/, 'PIN-OLD')));
  const a = held(), b = without(held); assert.deepEqual(a, b, 'a version 12 or 13 crossing out there keeps its thread'); assert.ok(!a.includes(ID)); assert.ok(a.filter(Boolean).length > 400, 'and they hold far threads');
});

test('version 14 holds a piece exactly where version 13 does; only the far realms\' shared slots are re-split', () => {
  let n = 0, held = 0, moved = 0, took = 0;
  for (const d of DISTANCES) for (const [seed, id, x, y] of ring(d, 2400, 's')) for (const r of [0, 1, 2]) {
    n++; const v13 = threadIn(seed, id, 13, r), v14 = threadIn(seed, id, V, r); assert.equal(v14, threadIn(seed, id, V, r), 'deterministic');
    assert.equal(!!v14, !!v13, `${id}: a slot is a slot`); if (v14) held++;
    if (!inBand('beyond', x, y)) { assert.equal(v14, v13, `${id}: inside 1000 straight-line nothing changes`); continue; }
    if (v14 !== v13) { moved++; assert.ok(THREADS[v13].shared && (v14 === ID || THREADS[v14].shared), 'only shared slots are re-split'); if (v14 === ID) took++; }
  }
  assert.ok(n >= 100000, `${n} crossings`); assert.ok(held > n * .1, 'the budget places pieces'); assert.ok(took > 200 && moved >= took, `${took} slots taken, ${moved} re-split`);
});

test('measured: density at version 14 is the budget in every stretch, the same count as version 13; the Hiders take a share of the far realms, likelier at home', () => {
  for (const [lo, hi] of [[3, 6], [7, 18], [19, 35], [36, 70], [71, 150], [400, 420], [990, 1010], [1000, 1100], [1450, 1500]]) {
    let n = 0, h13 = 0, h14 = 0; for (let d = lo; d <= hi; d++) for (const [seed, id] of ring(d, Math.ceil(24000 / (hi - lo + 1)), 'm')) { n++; if (threadIn(seed, id, 13, 1)) h13++; if (threadIn(seed, id, V, 1)) h14++; }
    assert.equal(h14, h13, `${lo}-${hi}: the same slots`); assert.ok(Math.abs(h14 / n - .12) < .01, `${lo}-${hi}: ${(h14 / n).toFixed(4)}`);
  }
  let home = 0, homeN = 0, away = 0, awayN = 0, far5 = 0, farN = 0;
  for (const [seed, id, x, y] of [...square(-1050, 0, 140, 60000, 'h'), ...square(0, -1300, 100, 30000, 'h'), ...square(-1000, -1000, 60, 10000, 'h')]) { // home west; away north (no far home there), never the Biscuits' east or the Swallows' south
    if (!inBand('beyond', x, y)) continue; const t = threadIn(seed, id, V, 1);
    if (inArcanaHome(ID, x, y, IDENTITY_FRAME)) { homeN++; if (t === ID) home++; } else if (!inArcanaHome('swallows', x, y, IDENTITY_FRAME) && !inArcanaHome('biscuits', x, y, IDENTITY_FRAME)) { awayN++; if (t === ID) away++; if (FAR.includes(t)) far5++; farN++; }
  }
  const at = home / homeN, off = away / awayN; assert.ok(at > .045 && at < .08, `at home ${at.toFixed(4)}`); assert.ok(off > .008 && off < .02, `away ${off.toFixed(4)}`); assert.ok(at > 3 * off, 'likelier at home');
  assert.ok(Math.abs(far5 / farN / 5 - off) < .006, `away from its home it is one far thread among eight (${(far5 / farN / 5).toFixed(4)} each for the homeless five)`);
  console.log(`hiders: ${at.toFixed(4)} a crossing at home, ${off.toFixed(4)} elsewhere past 1000; the five older far threads ${(far5 / farN / 5).toFixed(4)} each away from its home`);
  for (const d of [3, 70, 400, 999]) for (const [seed, id] of ring(d, 3000, 'o')) assert.notEqual(threadIn(seed, id, V, 1), ID, `never ${d} walked out`);
  for (const [seed, id, x, y] of square(-690, 690, 20, 3000, 'o')) if (farDistance(x, y) < FAR_REALMS.start) assert.notEqual(threadIn(seed, id, V, 1), ID, 'never inside 1000 straight-line');
  assert.equal(sharedRate(-1500, 0, V), sharedRate(-1500, 0, 13), 'the shared roll keeps its chance'); assert.equal(sharedRate(-1500, 0, V), .12);
});

test('the passive: Found You, an Arcana passive opened only by the Hiders\' end, registered in the progression table, its number in a data table', () => {
  assert.equal(U.kind, 'passive'); assert.equal(U.name, 'Found You'); assert.equal(U.from, ID); assert.equal(arcanaUnlockFrom(ID), KEY);
  assert.equal(BONUS, .4); assert.equal(U.text, `The first blow you land on each foe deals ${Math.round(BONUS * 100)}% more.`); assert.ok(U.line && U.line.length < 60);
  assert.equal(Object.values(ARCANA_UNLOCKS).filter((u) => u.from === ID).length, 1);
  const row = ROW_BY_ID[KEY]; assert.ok(row); assert.equal(row.group, 'arcana'); assert.equal(row.name, 'Found You'); assert.equal(row.v0.route, 'd'); assert.equal(row.v1.route, 'd'); assert.equal(row.tier, 'R5');
  assert.ok(PROGRESSION_ROWS.filter((r) => r.group === 'arcana').map((r) => r.id).includes(KEY)); assert.ok(STORY_OWN[KEY], 'its own route, as the other Arcana passives');
  for (const mode of [0, 1]) { const s = journey(`PIN-ROW-${mode}`, mode); assert.equal(stateV0(s, row), 'locked'); assert.equal(ownership(s)[KEY], 'locked', 'locked in either mode until the thread is whole');
    assert.ok(!storyWithheld(s, KEY) && !worldWithheld(s, KEY), 'never withheld by the progression routes: it simply is not had');
    s.arcana = { unlocked: { [KEY]: true } }; assert.equal(stateV0(s, row), 'owned'); assert.equal(ownership(s)[KEY], 'owned'); }
  // nothing else in the game opens it: only settleArcanaUnlocks writes save.arcana.unlocked, and only from a finished set
  const src = ['game.ts', 'main.ts', ...MENU_MODULES, 'quest-run.ts', 'world-finds.ts', 'proving-ground.ts', 'proving-ground-labs.ts'].map((f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')).join('\n');
  assert.doesNotMatch(src, /found-you/, 'no other code names it'); assert.doesNotMatch(src, /arcana\.unlocked\s*\[[^\]]*\]\s*=/, 'nothing else writes an unlock');
});

const arena = (owned, foes = 3) => {
  const s = freshSave(); s.seed = 'PIN-ARENA'; if (owned) s.arcana = { unlocked: { [KEY]: true } };
  const g = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: 100 });
  g.enemies = Array.from({ length: foes }, (_, i) => Object.assign(createCombatant('rootBrute', 12 + i, 10), { id: `foe-${i}`, hp: 50000, maxHp: 50000, damage: 0, cooldown: 99 }));
  return { s, g };
};
const extra = (g, e, actual, now, src = 'melee') => { const b = e.hp; g.landHit(e, actual, now, src); return b - e.hp; };

test('its effect: the first hit landed on each foe deals 40% more (melee, a tool shot or a spell alike), once a foe; none without it, none for a blow sent back', () => {
  const { g } = arena(false), [a] = g.enemies; assert.equal(extra(g, a, 100, 1000), 0, 'without the passive, nothing more');
  const { g: h } = arena(true), [x, y, z] = h.enemies;
  assert.equal(extra(h, x, 100, 1000), Math.round(100 * BONUS), 'the first hit on a foe: 40% more');
  assert.equal(extra(h, x, 100, 1200), 0, 'the second hit on the same foe: nothing more'); assert.equal(extra(h, x, 100, 5000), 0, 'nor later');
  assert.equal(extra(h, y, 50, 1300, { kind: 'shot', glyphHost: 'tool' }), Math.round(50 * BONUS), 'a tool shot on a new foe: its own first');
  assert.equal(extra(h, z, 30, 1400, { aegisReflected: true }), 0, 'a blow sent back by the Aegis takes nothing');
  assert.equal(extra(h, z, 30, 1500, null), Math.round(30 * BONUS), 'and does not spend the foe\'s first hit: a spell\'s next blow takes it');
  assert.equal(extra(h, z, 30, 1600, null), 0);
  // the mark is runtime only: nothing about it is written to the save
  assert.ok(!JSON.stringify({ ...h.save, uniqueFinds: undefined /* the first-find record (2026-12-29) has its own 'found' list */ }).includes('"found"'), 'no per-foe state in the save');
});

// ------------------------------------------------------------------------------- walked in the game, start to finish
// No compass and no rumour: a player simply wanders the crossings of the far realms, nearest first, and comes on the marks.
function* around(s, cx, cy, upTo = 80) {
  for (let d = 0; d <= upTo; d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue; const x = cx + dx, y = cy + dy, id = crossingAt(s, x, y);
    if (id && !regionSettled(x, y, s.seed)) yield { dungeon: id, rx: x, ry: y };
  }
}
const enterGame = (s, p) => { s.session.activeDungeonId = p.dungeon; s.session.dungeonReturn = { rx: p.rx, ry: p.ry, x: 16, y: 16 }; const g = new Game(s, 0); g.loadArea('dungeon', false); return g; };
const waiting = (g) => g.map.objects.find((q) => q.kind === 'threadRelic' && q.state === 'waiting' && q.thread === ID);
const readIn = (g) => { const o = waiting(g); assert.ok(o, 'laid in the crossing'); g.enemies = []; Object.assign(g.player, { x: o.x, y: o.y }); return { o, r: g.interact('read', o.id) }; };
// Walk on through the game itself until a crossing holds the next mark; returns the game there and how many crossings it took.
function wanderGame(s, seen, cx, cy) {
  let n = 0;
  for (const p of around(s, cx, cy)) { if (seen.has(p.dungeon)) continue; seen.add(p.dungeon); n++; const g = enterGame(s, p); if (waiting(g)) return { g, p, n }; assert.ok(n < 400, 'found while wandering'); }
  assert.fail('no mark in the far realms round here');
}
// The same, at the save's level (faster, for many worlds): enter, and read the mark where there is one.
function wander(s, cx, cy) {
  let n = 0, at = null;
  for (const p of around(s, cx, cy)) { if (s.consequences.dungeons[p.dungeon]?.visits) continue; n++; if (enter(s, p.dungeon) === ID) { at = p; break; } }
  assert.ok(at, 'a mark found while wandering'); readThreadRelic(s, { thread: ID, dungeonId: at.dungeon }); return { at, n };
}

for (const mode of [0, 1]) test(`in the game (${mode ? 'exploration' : 'classic'}): found by wandering, with no compass, banner, rumour or lead; read in order; the end writes the Journal and the Tome and opens Found You, once, and only then`, () => {
  const s = journey(`PINFOLD-${mode}`, mode), seen = new Set(), m = homeMid(s);
  const leadsBefore = questLeadCount(s), followBefore = JSON.stringify(s.guidance?.follow ?? null), marks = s.currency;
  for (const [x, y] of [[0, 0], [300, 0], [m.rx, m.ry]]) { const r0 = nextRumour(s, x, y); assert.ok(!r0 || r0.kind !== ID, 'no traveller tells it'); }
  let walked = 0, g, o, r, p, n;
  for (let i = 0; i < T.pieces.length; i++) {
    assert.ok(!arcanaHas(s, KEY), `not yet: ${i} of 4`); assert.deepEqual(settleArcanaUnlocks(s), [], 'nothing opens before the end');
    ({ g, p, n } = wanderGame(s, seen, m.rx, m.ry)); walked += n;
    if (i === 0) assert.equal(s.consequences.dungeons[p.dungeon].storyVersion, STORY_BUDGET.version, 'a new crossing pins to the current version');
    assert.ok(farDistance(p.rx, p.ry) >= FAR_REALMS.start, 'in the far realms');
    ({ o, r } = readIn(g)); assert.equal(o.index, i, 'the next mark, in order'); assert.equal(o.relic, 'chalk'); assert.ok(r.ok && r.first); assert.equal(r.done, i === T.pieces.length - 1);
    assert.ok(s.narrative.journal.some((j) => j.recordId === `thread:hiders:${i}` && j.text === T.pieces[i]), `mark ${i + 1} in the Journal`);
    if (i < T.pieces.length - 1) {
      assert.equal(JSON.stringify(s.guidance?.follow ?? null), followBefore, 'the compass is never taken'); assert.equal(trailBegun(s, ID), false);
      assert.equal(compassFollowTarget(s, { kind: 'quest', id: trailFollowId(ID) }), null, 'nothing to point at');
      assert.equal(questLeadCount(s), leadsBefore, 'no lead in the Journal'); assert.ok(!trailLeads(s).some((q) => q.title === T.title));
      assert.ok(!(g.questNotices || []).some((q) => q.title === 'READY OR NOT' || q.title === T.title), 'no banner');
    }
  }
  console.log(`hiders (${mode ? 'exploration' : 'classic'}): four marks in ${walked} crossings wandered round its home`);
  assert.ok(threadsDone(s).includes(ID)); assert.equal(threadFound(s, ID).length, 4);
  assert.ok(s.narrative.journal.some((j) => j.recordId === 'thread:hiders:end' && j.text === T.ending), 'the ending in the Journal');
  assert.ok(arcanaHas(s, KEY), 'the end opens Found You'); assert.equal(s.currency, marks, 'and leaves no gift');
  assert.ok(g.questNotices.some((q) => q.title === 'ARCANA' && q.detail === `Found You opens · ${U.line}`), 'said as it opens');
  const jr = s.narrative.journal.filter((j) => j.recordId === `arcana:${KEY}`); assert.equal(jr.length, 1); assert.equal(jr[0].title, 'Arcana'); assert.equal(jr[0].text, `${U.line} Found You opens to you. ${U.text}`);
  assert.ok(jr[0].text.length < 140, 'a short entry');
  assert.deepEqual(settleArcanaUnlocks(s, () => assert.fail('opened twice')), [], 'never twice'); g.settleArcana(); assert.equal(s.narrative.journal.filter((j) => j.recordId === `arcana:${KEY}`).length, 1);
  assert.deepEqual(settleThreadGifts(s), []); assert.equal(s.lore.arcanaClaimed?.hiders, undefined, 'no ability claimed');
  const back = migrateSave(JSON.parse(JSON.stringify(s))); assert.ok(arcanaHas(back, KEY), 'kept across a reload'); assert.deepEqual(settleArcanaUnlocks(back, () => assert.fail('opened again')), []);
  const snap = new Game(migrateSave(structuredClone(g.exportSnapshot(9000))), 9000); assert.ok(arcanaHas(snap.save, KEY), 'and across an exact resume'); snap.settleArcana(); assert.equal(snap.save.narrative.journal.filter((j) => j.recordId === `arcana:${KEY}`).length, 1);
  assert.equal(questLeadCount(s), leadsBefore);
  const card = arcanaProgress(s).find((q) => q.id === ID); assert.ok(card.complete, 'the Arcana card is whole'); assert.equal(card.band, 'beyond');
});

test('optional throughout: a journey that never touches it loses nothing, and nothing else reads it', () => {
  // no progression route withholds anything for it, nothing else names the thread, and an untouched journey's leads and rumours are as they were
  for (const row of PROGRESSION_ROWS) if (row.id !== KEY) assert.ok(!JSON.stringify(row).includes('Pinfold'), `${row.id} asks nothing of it`);
  for (const mode of [0, 1]) { const s = journey(`PIN-OPT-${mode}`, mode); assert.ok(!liveRumours(s).length || !liveRumours(s).some((r) => r.kind === ID)); assert.equal(trailLeads(s).length, 0); }
  const names = /hiders|found-you/;
  for (const f of ['game.ts', 'main.ts', ...MENU_MODULES, 'leads.ts', 'thread-trails.ts', 'quest-run.ts', 'world-finds.ts', 'world-routes.ts', 'proving-ground.ts', 'proving-ground-labs.ts'])
    assert.doesNotMatch(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), names, `${f} never names it`);
});

test('the Journal\'s Arcana names its home, and its card says what completing it opens; other far threads still give no hint', () => {
  const s = journey('PIN-ARCANA', 1), row = (id) => arcanaProgress(s, true).find((q) => q.id === id);
  assert.equal(arcanaHint(ID, saveFrame(s)), `${ARCANA_REGIONS.words[arcanaToward(ID, saveFrame(s))]} of the Refuge, 1000 to 1100 sections out`);
  assert.equal(arcanaHint(ID, IDENTITY_FRAME), 'west of the Refuge, 1000 to 1100 sections out');
  assert.match(row(ID).where, /1000 to 1100 sections out/); assert.equal(row(ID).found, 0); assert.equal(row(ID).total, 4); assert.equal(row('tallSlates').where, null, 'the older far threads keep no home');
  assert.match(mainSource(), /Completing it opens \$\{U\.name\}/, 'the Arcana card names the passive, as for the Seven Bells');
});

test('exact resume: a crossing saved with its chalk mark waiting, and again once read, reloads with the mark where it lay and as it was; a thread half read goes on', () => {
  const s = journey('PIN-RESUME'), m = homeMid(s), { g } = wanderGame(s, new Set(), m.rx, m.ry), o = waiting(g); assert.equal(o.index, 0);
  const back = new Game(migrateSave(structuredClone(g.exportSnapshot(1000))), 1000); assert.equal(back.area, 'dungeon'); assert.equal(back.save.version, 14);
  const o2 = waiting(back); assert.deepEqual([o2.thread, o2.index, o2.x, o2.y, o2.state], [ID, 0, o.x, o.y, 'waiting'], 'the same mark in the same place');
  back.enemies = []; Object.assign(back.player, { x: o2.x, y: o2.y }); assert.ok(back.interact('read', o2.id).ok); assert.equal(threadFound(back.save, ID).length, 1);
  const again = new Game(migrateSave(structuredClone(back.exportSnapshot(2000))), 2000), o3 = again.map.objects.find((q) => q.kind === 'threadRelic' && q.thread === ID);
  assert.deepEqual([o3.thread, o3.index, o3.state], [ID, 0, 'read'], 'read, and kept read'); assert.equal(threadFound(again.save, ID).length, 1, 'recorded once');
  // half read, then a reload: the count goes on from two, and the end across a reload opens Found You once
  const s2 = journey('PIN-MID'), m2 = homeMid(s2); for (let i = 0; i < 2; i++) wander(s2, m2.rx, m2.ry);
  const re = migrateSave(JSON.parse(JSON.stringify(s2))); assert.equal(threadFound(re, ID).length, 2);
  const seen = new Set(Object.keys(re.consequences.dungeons)), next = wanderGame(re, seen, m2.rx, m2.ry), r3 = readIn(next.g); assert.equal(r3.o.index, 2); assert.ok(r3.r.first && !r3.r.done);
  assert.ok(!arcanaHas(re, KEY)); wander(re, m2.rx, m2.ry);
  assert.deepEqual(settleArcanaUnlocks(re), [KEY]); const loaded = migrateSave(JSON.parse(JSON.stringify(re))); assert.ok(arcanaHas(loaded, KEY)); assert.deepEqual(settleArcanaUnlocks(loaded), [], 'once, across a reload');
});

// On many worlds, both modes: a player wandering the far realms, round its home or a long way from it, comes on all four marks.
test('found by wandering: 16 worlds, both modes, round its home and far from it, every mark in the far realms, the passive once', () => {
  const home = [], away = [];
  for (let k = 0; k < 16; k++) {
    const s = journey(`PINWALK${k}`, k % 2), m = homeMid(s), start = k < 8 ? m : { rx: -m.ry, ry: m.rx }; // half round its home; half a quarter turn off, where only its share of the far slots holds it
    let n = 0;
    for (let i = 0; i < T.pieces.length; i++) { const w = wander(s, start.rx, start.ry); n += w.n; assert.ok(farDistance(w.at.rx, w.at.ry) >= FAR_REALMS.start, 'only in the far realms'); }
    (k < 8 ? home : away).push(n);
    assert.ok(threadsDone(s).includes(ID)); assert.deepEqual(settleArcanaUnlocks(s), [KEY], 'Found You, once'); assert.deepEqual(settleArcanaUnlocks(s), []); assert.ok(arcanaHas(migrateSave(JSON.parse(JSON.stringify(s))), KEY));
  }
  const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
  console.log(`hiders: crossings wandered for all four marks, round its home median ${med(home)} (most ${Math.max(...home)}); a quarter turn off median ${med(away)} (most ${Math.max(...away)})`);
  assert.ok(med(home) < med(away), 'likelier round its home'); assert.ok(Math.max(...home, ...away) < 400, 'never a long hunt once begun (THREAD_CERTAIN)');
});

test('save: nothing new; the unlock is the existing Arcana record, normalised, kept across a reload, unknown fields kept', () => {
  const s = journey('PIN-SAVE'), m = homeMid(s), { at } = wander(s, m.rx, m.ry);
  const back = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(back.version, 14); assert.deepEqual(back.lore.threads[ID], [at.dungeon]); assert.equal(back.lore.trails?.[ID], undefined, 'no trail written');
  const raw = JSON.parse(JSON.stringify(freshSave())); raw.arcana = { unlocked: { [KEY]: true, bad: 'x' }, extra: 1 }; raw.lore.threads = { hiders: ['a', 'b', 'c', 'd', 'e', 9] };
  const mig = migrateSave(raw); assert.equal(mig.version, 14); assert.deepEqual(mig.arcana, { unlocked: { [KEY]: true }, extra: 1 }, 'the unlock kept, normalised, unknown fields kept'); assert.ok(arcanaHas(mig, KEY));
  assert.deepEqual(ensureArcanaState(JSON.parse(JSON.stringify(mig))).arcana, mig.arcana, 'normalising again changes nothing');
  assert.deepEqual(mig.lore.threads.hiders, ['a', 'b', 'c', 'd'], 'never more marks than it has');
  // eligibility for the certain next piece (story version 7's rule) reads the far realms only
  assert.equal(threadEligible(ID, -1050, 0, V), true); assert.equal(threadEligible(ID, -600, 600, V), false); assert.equal(threadEligible(ID, -999, 0, V), false);
});
