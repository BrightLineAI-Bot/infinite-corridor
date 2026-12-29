import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, settleInfiniteTrio } from '../src/game.ts';
import { TRIO_WORKS } from '../src/trio-texts.ts';
import { INFINITE_TRIO, TRIO_KIND, TRIO_TEXT, TRIO_MODEL_TONES, trioPlan, trioCrystalObject, hearTrioCrystal, trioProgress, trioTomeBook, ensureInfiniteTrio, trioNative, drawTrioCrystal, trioTones, trioRewardDue } from '../src/infinite-trio.ts';
import { addTrioCrystal, tickTravelers } from '../src/travelers.ts';
import { takeCompletedReading } from '../src/lore.ts';
import { modelSupported, modelTriangleCount } from '../src/close-view-models.ts';

const COUNTS = { library: 11, flatland: 10, pascal: 12 };
function field(width = 32) { return Array.from({ length: width * width }, (_, i) => ({ x: i % width, y: Math.floor(i / width), kind: 'grass' })); }
function crystalFor(work, n = 0) { return trioCrystalObject({ work, seed: 1234 + n, hue: INFINITE_TRIO.looks[work].hue, light: 0 }, `trio:test:${work}:${n}`, { x: 10, y: 10 }); }

test('the three texts are in the game, in passages sized like the other recitations', () => {
  assert.deepEqual(TRIO_WORKS.map((w) => w.id), ['library', 'flatland', 'pascal']);
  for (const w of TRIO_WORKS) {
    assert.equal(w.passages.length, COUNTS[w.id], w.id);
    assert.ok(w.title && w.author && w.source, w.id);
    for (const p of w.passages) { assert.ok(p.length >= 50 || w.id === 'pascal', p); assert.ok(p.length <= 700, `${w.id}: ${p.length}`); assert.equal(new Set(w.passages).size, w.passages.length); }
  }
  assert.match(TRIO_WORKS[0].passages[3], /Five hundred pages; say forty lines to a page and fifty letters to a line/);
  assert.match(TRIO_WORKS[1].passages[1], /^I call our world Flatland/);
  assert.equal(TRIO_WORKS[2].passages[9], 'The eternal silence of these infinite spaces frightens me.');
  assert.equal(trioProgress(freshSave()).total, 33);
});

test('crystals drift only on ground pinned with a version; presence is the seed and the section alone', () => {
  const s = freshSave(); s.seed = 'trio-roll';
  let hits = 0, none = 0; const N = 40000, before = [];
  for (let i = 0; i < N; i++) { const rx = 3 + (i % 200), ry = Math.floor(i / 200) - 100; if (trioPlan(s.seed, rx, ry, undefined, s)) none++; const p = trioPlan(s.seed, rx, ry, 1, s); before.push(!!p); if (p) hits++; }
  assert.equal(none, 0, 'unpinned ground never holds one');
  assert.ok(hits > N * INFINITE_TRIO.chance.wild * .85 && hits < N * INFINITE_TRIO.chance.wild * 1.15, String(hits));
  assert.equal(trioPlan(s.seed, 1, 1, 1, s), null, 'not right by the Refuge');
  // Hearing passages never moves a crystal: the same sections hold one, only the text leans to one unfinished.
  s.infiniteTrio = { v: 1, heard: { library: 11, flatland: 10 } };
  let pascal = 0;
  for (let i = 0; i < N; i++) { const rx = 3 + (i % 200), ry = Math.floor(i / 200) - 100, p = trioPlan(s.seed, rx, ry, 1, s); assert.equal(!!p, before[i]); if (p) { assert.equal(p.work, 'pascal'); pascal++; } }
  assert.equal(pascal, hits);
  const fresh = freshSave(), seen = new Set(); fresh.seed = s.seed;
  for (let i = 0; i < 4000; i++) { const p = trioPlan(fresh.seed, 3 + i, 7, 1, fresh); if (p) { seen.add(p.work); assert.ok(Math.abs(((p.hue - INFINITE_TRIO.looks[p.work].hue + 540) % 360) - 180) <= INFINITE_TRIO.hueJitter + 1e-9); } }
  assert.deepEqual([...seen].sort(), ['flatland', 'library', 'pascal'], 'each text has its crystals');
});

test('a crystal drifts along a road, waits when she comes near, and recites its next passage once a meeting', () => {
  const s = freshSave(); s.seed = 'trio-road';
  const road = Array.from({ length: 20 }, (_, i) => ({ x: 6 + i, y: 16 }));
  let map = null, o = null;
  for (let rx = 3; rx < 2000 && !o; rx++) { map = { tiles: field(), objects: [], trails: [road] }; o = addTrioCrystal(map, s, rx, 0, 1); }
  assert.ok(o && o.kind === TRIO_KIND && TRIO_WORKS.some((w) => w.id === o.work));
  assert.equal(addTrioCrystal({ tiles: field(), objects: [], trails: [road] }, s, 9, 0, undefined), null, 'no version, no crystal');
  assert.ok(road.some((p) => p.x === o.x && p.y === o.y), 'starts on the road');
  const x0 = o.x; tickTravelers(map, { x: 0, y: 0 }, 1); assert.notEqual(o.x, x0, 'drifts'); assert.equal(o.state, 'drifting');
  tickTravelers(map, { x: o.x, y: o.y + 1 }, 1); assert.equal(o.state, 'listening', 'waits for her');
  const x1 = o.x; tickTravelers(map, { x: o.x, y: o.y + 1 }, 1); assert.equal(o.x, x1);
  // Off a road it strolls its patch of ground.
  let wild = null, wm = null; for (let rx = 3; rx < 2000 && !wild; rx++) { wm = { tiles: field(), objects: [], trails: [] }; wild = addTrioCrystal(wm, s, rx, 5, 1); }
  assert.ok(wild && wm.trioWalk.path.length > 1);
  // Reciting: the passages come in order, one a meeting.
  const W = TRIO_WORKS.find((w) => w.id === o.work), a = hearTrioCrystal(s, o);
  assert.ok(a.first && a.message.includes(W.passages[0]) && a.message.includes(TRIO_TEXT.heard));
  assert.equal(hearTrioCrystal(s, o).message, TRIO_TEXT.quiet, 'nothing more this meeting');
  const b = hearTrioCrystal(s, crystalFor(o.work, 1)); assert.ok(b.message.includes(W.passages[1]));
  assert.equal(trioProgress(s).works.find((w) => w.id === o.work).heard, 2);
});

test('passages heard are saved, survive a reload, and fill the Tome in order', () => {
  const s = freshSave(); s.seed = 'trio-save';
  assert.equal(s.infiniteTrio, undefined, 'a new journey writes nothing until a passage is heard');
  for (let i = 0; i < 3; i++) hearTrioCrystal(s, crystalFor('flatland', i));
  hearTrioCrystal(s, crystalFor('pascal'));
  const m = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(m.infiniteTrio.heard, { flatland: 3, pascal: 1 });
  const book = trioTomeBook(m);
  assert.equal(book.title, 'The Infinite Trio'); assert.equal(book.note, '4 of 33 passages');
  assert.deepEqual(book.works.map((w) => w.id), ['flatland', 'pascal']);
  assert.deepEqual(book.works[0].lines, TRIO_WORKS[1].passages.slice(0, 3));
  assert.equal(trioTomeBook(freshSave()), null);
  // The next meeting takes up where the save left off.
  assert.ok(hearTrioCrystal(m, crystalFor('flatland', 9)).message.includes(TRIO_WORKS[1].passages[3]));
});

test('old saves migrate: nothing written for them, bad values cleaned, unknown fields kept', () => {
  const old = freshSave(); delete old.infiniteTrio; const m = migrateSave(JSON.parse(JSON.stringify(old)));
  assert.equal(m.version, 14); assert.equal(m.infiniteTrio, undefined);
  const bad = freshSave(); bad.infiniteTrio = { v: 0, heard: { library: 99, flatland: -2, pascal: 'x', later: 4 }, complete: 'yes', granted: true, note: 'kept' };
  const b = migrateSave(JSON.parse(JSON.stringify(bad))).infiniteTrio;
  assert.deepEqual(b, { v: 1, heard: { library: 11, later: 4 }, note: 'kept' });
  assert.deepEqual(ensureInfiniteTrio({ infiniteTrio: 'junk' }).infiniteTrio, { v: 1, heard: {} });
  const done = freshSave(); done.infiniteTrio = { v: 1, heard: { ...COUNTS }, complete: true, granted: true };
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(done))).infiniteTrio, done.infiniteTrio);
});

function nearGame(seed) { const s = freshSave(); s.seed = seed; s.maxHp = 1e7; const g = new Game(s, 0); g.rx = 2; g.ry = 2; g.loadArea('overworld', false); return g; }
function listen(g, work, n) { const o = crystalFor(work, n); o.id = `trio:g:${work}:${n}`; o.x = g.player.x; o.y = g.player.y; g.map.objects.push(o); const r = g.interact('speak', o.id); g.map.objects.splice(g.map.objects.indexOf(o), 1); return r; }

test('hearing every passage of all three calls the completion hook exactly once, and writes the Journal', () => {
  const g = nearGame('trio-done'); let calls = 0; g.infiniteTrioComplete = () => { calls++; };
  takeCompletedReading();
  let last = null;
  for (const w of TRIO_WORKS) for (let i = 0; i < w.passages.length; i++) { last = listen(g, w.id, i); assert.ok(last.ok && (last.message.includes(w.passages[i]) || last.scene === 'trio-behold'), `${w.id} ${i}`); /* Flatland's eighth plays as a scene instead (trio-behold.ts) */ assert.equal(calls, w.id === 'pascal' && i === w.passages.length - 1 ? 1 : 0); }
  assert.ok(last.completed && last.message.includes(TRIO_TEXT.complete));
  assert.equal(takeCompletedReading(), 'trio');
  assert.deepEqual({ complete: g.save.infiniteTrio.complete, granted: g.save.infiniteTrio.granted }, { complete: true, granted: true });
  for (const id of ['trio:library:end', 'trio:flatland:end', 'trio:pascal:end', 'trio:complete']) assert.equal(g.save.narrative.journal.filter((j) => j.recordId === id).length, 1, id);
  assert.equal(listen(g, 'library', 99).message, TRIO_TEXT.spent);
  g.loadArea('overworld', false); settleInfiniteTrio(g);
  const again = new Game(migrateSave(JSON.parse(JSON.stringify(g.save))), 0); again.infiniteTrioComplete = () => { calls++; }; again.rx = 2; again.ry = 2; again.loadArea('overworld', false);
  assert.equal(calls, 1, 'never again, through reloads');
  assert.equal(trioTomeBook(g.save).done, true);
});

test('a journey that finished before the hook existed is settled once, on its next load', () => {
  const g = nearGame('trio-late'); g.infiniteTrioComplete = undefined; // an older build: no reward hook to call yet (Two Infinities now defines one on Game)
  for (const w of TRIO_WORKS) for (let i = 0; i < w.passages.length; i++) listen(g, w.id, i);
  assert.ok(trioRewardDue(g.save), 'owed: no hook was there to call');
  // The real hook (Game.infiniteTrioComplete, Two Infinities) settles it on load; later loads and settles grant nothing more.
  const h = new Game(migrateSave(JSON.parse(JSON.stringify(g.save))), 0); let calls = 0; const real = h.infiniteTrioComplete.bind(h); h.infiniteTrioComplete = () => { calls++; return real(); };
  h.rx = 2; h.ry = 3; h.loadArea('overworld', false); h.loadArea('overworld', false); settleInfiniteTrio(h);
  assert.equal(h.save.infiniteTrio.granted, true); assert.equal(h.save.twinArms?.owned, true, 'the reward is granted'); assert.equal(calls, 0, 'settled once, at load, before any further call');
});

test('explored ground is unchanged: no crystal and no pin on a section seen before, and the crystal is the only difference', () => {
  let placed = 0;
  for (let i = 0; i < 48; i++) {
    const rx = 3 + (i % 12), ry = Math.floor(i / 12) * 3 - 4;
    const s = freshSave(); s.seed = `trio-ground-${i % 6}`; s.maxHp = 1e7; const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
    const key = `${rx},${ry}`, rec = s.atlas[key]; assert.equal(rec.trioVersion, INFINITE_TRIO.version, 'new ground is pinned');
    const mine = g.map.objects.filter((o) => o.kind === TRIO_KIND); if (mine.length) placed++;
    // The same section in two journeys that have both been there: one first saw it from this release (pinned), one before
    // it (no pin). Loaded again, the unpinned one holds no crystal, is never pinned later, and differs in nothing else.
    const visit = (pin) => { const o = freshSave(); o.seed = s.seed; o.maxHp = 1e7; o.explored = { ...s.explored }; o.atlas = { [key]: structuredClone(rec) }; if (!pin) delete o.atlas[key].trioVersion; const h = new Game(o, 0); h.rx = rx; h.ry = ry; h.loadArea('overworld', false); return h; };
    const pinned = visit(true), old = visit(false);
    assert.equal(old.save.atlas[key].trioVersion, undefined, 'an old section is never pinned later');
    assert.ok(!old.map.objects.some((q) => q.kind === TRIO_KIND));
    assert.equal(pinned.map.objects.filter((q) => q.kind === TRIO_KIND).length, mine.length, 'the pinned section keeps its crystal');
    const plain = (m) => JSON.stringify({ tiles: m.tiles, objects: m.objects.filter((q) => q.kind !== TRIO_KIND).map(({ linesLeft, leaveAfter, ...q }) => q), spawns: m.enemySpawns.map((q) => [q.kind, q.x, q.y]) });
    const diff = plain(old.map) === plain(pinned.map); assert.ok(diff, key);
  }
  assert.ok(placed >= 1, `placed ${placed}`);
});

test('drawn small in both views within budget; reduced motion holds still', () => {
  assert.ok(modelSupported('trioCrystal'));
  const tris = modelTriangleCount('trioCrystal'); assert.ok(tris > 0 && tris <= 64, String(tris));
  const o = crystalFor('pascal'), T = trioTones(o);
  for (const k of Object.values(TRIO_MODEL_TONES)) assert.ok(Number.isInteger(T.palette[k]), 'every authored tone is mapped');
  assert.notDeepEqual(trioTones(crystalFor('library')).palette, T.palette, 'each text its own colour');
  const a = { ...trioNative(o, 1000, true) }, b = { ...trioNative(o, 9000, true) }; assert.deepEqual(a, b, 'no turn, no bob');
  const c = { ...trioNative(o, 1000, false) }, d = { ...trioNative(o, 1700, false) }; assert.notEqual(c.yaw, d.yaw); assert.equal(c.kind, 'trioCrystal'); assert.ok(c.lift > .7);
  const log = (out) => new Proxy({}, { get: (_, k) => typeof k === 'string' && ['fillStyle', 'strokeStyle', 'lineWidth'].includes(k) ? undefined : (...args) => out.push([k, ...args]), set: (_, k, v) => (out.push([k, v]), true) });
  const q1 = [], q2 = [], m1 = [], m2 = [];
  drawTrioCrystal(log(q1), o, 32, 1000, true); drawTrioCrystal(log(q2), o, 32, 5000, true); assert.deepEqual(q1, q2);
  drawTrioCrystal(log(m1), o, 32, 1000, false); drawTrioCrystal(log(m2), o, 32, 1600, false); assert.notDeepEqual(m1, m2);
  assert.ok(q1.length < 120, 'a handful of draw calls');
});
