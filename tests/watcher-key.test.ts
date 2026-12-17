// The Watcher's arc, step 2 (docs/narrative-bible.md section 9, "The Uncut Key"; 2026-12-14): a blank key that lies with the first
// witness piece taken, six wards that appear as the witness journeys end, two new beats with scenes (Five Things on a Ring, Inside
// the Lid), one line for the Pentagon mural, and the scenes fix (a save with nothing pending and a scene waiting plays it).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { WATCHER_ARC, WATCHER_KEY_RULES, WATCHER_MURAL_LINE, ensureWatcher, uncutKey, cutWatcherWards, watcherKeyHeld, watcherKeyStatus, watcherKeyOwed, watcherKnown, watcherBeat, watcherBeatsOwed, watcherMural } from '../src/watcher-arc.ts';
import { SCENE_DEFINITIONS, ensureSceneState, queueScene, queueOrWaitScene, commitScene, recoverInterruptedScene } from '../src/scenes.ts';
import { GAME_STORY_SCENES } from '../src/pixel-scenes.ts';
import { bellIn, bellsRung, BELLS } from '../src/bells.ts';
import { pageIn } from '../src/torn-pages.ts';
import { marginIn } from '../src/margins.ts';
import { READING_ORDER } from '../src/lore.ts';
import { takeSurveyorLink, surveyorCrossing } from '../src/surveyor.ts';
import { secondFootprintsIn, SECOND_WAYFARER } from '../src/second-wayfarer.ts';
import { threadIn, THREADS, THREAD_ORDER, threadsDone } from '../src/threads.ts';
import { knownLore, runHunterTool } from '../src/hunter-rules.ts';

import { mainSource } from "./main-source.ts";
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const fresh = (seed = 'UNCUT') => { const s = freshSave(); s.seed = seed; return s; };
const keyLines = (s) => s.narrative.journal.filter((j) => j.recordId === 'watcher-key' || String(j.recordId).startsWith('watcher-ward:'));
const here = (g) => ({ x: g.player.x, y: g.player.y });
// Pieces put down where the Wayfarer stands, in the shapes the game's own generators give them.
const bell = (g, n, dungeonId) => { const o = { id: `bell-${n}`, kind: 'crackedBell', bell: n, ...here(g), state: 'waiting', actions: ['ring'], dungeonId }; g.map.objects.push(o); return o; };
const page = (g, reading, dungeonId) => { const o = { id: `torn-page-${reading}`, kind: 'tornPage', reading, ...here(g), state: 'waiting', actions: ['read'], dungeonId }; g.map.objects.push(o); return o; };
const relic = (g, id, dungeonId) => { const o = { id: `thread-${id}`, kind: 'threadRelic', thread: id, ...here(g), dungeonId, state: 'waiting', actions: ['read'] }; g.map.objects.push(o); return o; };
const fiveThreads = THREAD_ORDER.slice(0, WATCHER_KEY_RULES.threadsForRing);
// Every witness journey ended (as on a journey from before this step), with no key and nothing of it written.
function endedAll(seed = 'ENDED') {
  const s = fresh(seed);
  s.lore.bells = '1234567';
  const sv = (s.lore.surveyor ||= { links: [], where: {} }); sv.links = Array.from({ length: 12 }, (_, i) => i); sv.statueSeen = true;
  s.lore.pages = Object.fromEntries(READING_ORDER.map((id) => [id, `dungeon:${seed}:g1:9:9:${id}`]));
  s.lore.second = { trail: Array.from({ length: SECOND_WAYFARER.sightings }, (_, i) => ({ rx: 12 + i * 4, ry: 0 })), found: SECOND_WAYFARER.sightings, passed: [], begun: 'x' };
  s.lore.threads = Object.fromEntries(fiveThreads.map((id) => [id, THREADS[id].pieces.map((_, i) => `dungeon:${seed}:g1:${i}:1:${id}`)]));
  s.feats.reliquary.firsts.pentagon = 'pent:1:1'; s.feats.reliquary.sites['pent:1:1'] = { kind: 'pentagon', area: 'dungeon:p', x: 3, y: 3, state: 'opened', gave: null };
  return s;
}

test('six wards, six witnesses, two new beats; quiet, original, and never saying what it opens', () => {
  assert.deepEqual(WATCHER_ARC.wards.map((w) => w.id), ['door', 'measure', 'page', 'suit', 'thread', 'fold']);
  assert.deepEqual(WATCHER_ARC.wards.map((w) => w.beat), ['door', 'map', 'book', 'suit', 'ring', 'fold']);
  assert.deepEqual(Object.keys(WATCHER_ARC.witnesses), ['bells', 'chain', 'pages', 'second', 'threads', 'pentagon']);
  assert.equal(new Set(WATCHER_ARC.wards.map((w) => w.witness)).size, 6);
  for (const w of WATCHER_ARC.wards) { assert.ok(WATCHER_ARC.witnesses[w.witness], w.id); assert.ok(w.shape.length > 40 && w.shape.length < 200, w.id); }
  for (const id of ['watcher-ring', 'watcher-fold']) {
    const def = SCENE_DEFINITIONS[id]; assert.ok(def.shots.length >= 2 && def.shots.length <= 4);
    for (const q of def.shots) { assert.ok(GAME_STORY_SCENES[q.scene], q.scene); assert.ok(q.caption.length <= 90, q.caption); assert.ok(q.duration >= 2000 && q.duration <= 3200); }
  }
  assert.equal(SCENE_DEFINITIONS['watcher-ring'].title, 'Five Things on a Ring'); assert.equal(SCENE_DEFINITIONS['watcher-fold'].title, 'Inside the Lid');
  const words = [WATCHER_ARC.key.blank, WATCHER_MURAL_LINE, ...WATCHER_ARC.wards.map((w) => w.shape), ...Object.values(WATCHER_ARC.witnesses).map((w) => w.found),
    ...WATCHER_ARC.beats.slice(6).flatMap((b) => [b.line, ...SCENE_DEFINITIONS[b.scene].shots.map((q) => q.caption)])].join(' ');
  assert.doesNotMatch(words, /unlock|it opens|will open|opens the|gate|density|is made of|remember|forget|the Corridor is|Watcher (says|speaks)/i);
  assert.doesNotMatch(src('src/watcher-arc.ts'), /\b(claude|gpt|gemini|llama)\b/i);
  assert.equal(WATCHER_KEY_RULES.threadsForRing, 5);
});

test('the blank lies with the first witness piece taken in the game, and only once', () => {
  const s = fresh('FIRST-BELL'); const g = new Game(s, 0); g.enemies = [];
  assert.equal(watcherKeyHeld(s), false); assert.deepEqual(s.watcher, { v: 1, key: null, wards: [] });
  const r = g.interact('ring', bell(g, 3, 'dungeon:FIRST-BELL:g1:5:5:a').id); assert.ok(r.ok, g.message);
  assert.deepEqual(s.watcher.key, { from: 'bells' }); assert.deepEqual(s.watcher.wards, []);
  assert.equal(keyLines(s).length, 1); assert.match(keyLines(s)[0].text, /^Under the cracked bell/); assert.equal(keyLines(s)[0].title, 'The Watcher');
  assert.ok(g.questNotices.some((n) => n.title === 'A KEY'));
  assert.deepEqual(watcherKeyStatus(s), { title: 'The Uncut Key', from: 'bells', wards: [], cut: 0, of: 6 });
  // A torn page next: no second key.
  g.interact('read', page(g, READING_ORDER[0], 'dungeon:FIRST-BELL:g1:6:6:b').id); assert.equal(keyLines(s).length, 1); assert.equal(s.watcher.key.from, 'bells');
  // Each witness has its own words where the blank lies.
  const found = {};
  { const t = fresh('K-PAGE'); const h = new Game(t, 0); h.interact('read', page(h, READING_ORDER[2], 'dungeon:K-PAGE:g1:2:2:x').id); found.pages = t.watcher.key?.from; }
  { const t = fresh('K-LINK'); const h = new Game(t, 0); h.map.objects.push({ id: 'surveyor-link', kind: 'surveyorLink', ...here(h), state: 'lying', actions: ['take'], dungeonId: 'dungeon:K-LINK:g1:9:-3:d' }); h.interact('take', 'surveyor-link'); found.chain = t.watcher.key?.from; }
  { const t = fresh('K-THREAD'); const h = new Game(t, 0); h.interact('read', relic(h, THREAD_ORDER[0], 'dungeon:K-THREAD:g1:3:4:r').id); found.threads = t.watcher.key?.from; }
  assert.deepEqual(found, { pages: 'pages', chain: 'chain', threads: 'threads' });
  // Nothing taken, nothing found: uncutKey with no witness begun changes nothing.
  const u = fresh('NONE'); const before = JSON.stringify(u); assert.equal(uncutKey(u, 'bells'), null); assert.equal(uncutKey(u), null); assert.equal(JSON.stringify(u), before);
});

test('each witness journey, ended in the game, leaves its ward on the key held, and the two new beats play', () => {
  // The seventh bell: the Door.
  { const s = fresh('W-DOOR'); s.lore.bells = '123456'; s.watcher.key = { from: 'bells' }; const g = new Game(s, 0); g.enemies = [];
    assert.ok(g.interact('ring', bell(g, 7, 'dungeon:W-DOOR:g1:4:4:z').id).done); assert.equal(bellsRung(s).length, BELLS.count);
    assert.deepEqual(s.watcher.wards, ['door']); assert.ok(g.questNotices.some((n) => n.title === 'A WARD' && /1 of 6/.test(n.detail)));
    const ids = s.narrative.journal.map((j) => j.recordId); assert.ok(ids.indexOf('watcher-beat:door') < ids.indexOf('watcher-ward:door'), 'the beat, then the ward'); }
  // Corwin's statue: the Measure.
  { const s = fresh('W-MEASURE'); for (let i = 0; i < 12; i++) takeSurveyorLink(s, { state: 'lying' }, `dungeon:W-MEASURE:g1:${9 + i}:${-3 - i}:d${i}`); s.watcher.key = { from: 'chain' };
    const g = new Game(s, 0); g.map.objects.push({ id: 'surveyor-statue', kind: 'surveyorStatue', ...here(g), state: 'standing', actions: ['inspect'] }); g.interact('inspect', 'surveyor-statue');
    assert.deepEqual(s.watcher.wards, ['measure']); }
  // The last Torn Page: the Page.
  { const s = fresh('W-PAGE'); const last = READING_ORDER[READING_ORDER.length - 1]; s.lore.pages = Object.fromEntries(READING_ORDER.slice(0, -1).map((id) => [id, `dungeon:W-PAGE:g1:3:3:${id}`])); s.watcher.key = { from: 'pages' };
    const g = new Game(s, 0); assert.ok(g.interact('read', page(g, last, 'dungeon:W-PAGE:g1:4:4:x').id).done); assert.deepEqual(s.watcher.wards, ['page']); }
  // The Second Wayfarer's end: the Suit, after her ending and the beat.
  { const s = fresh('W-SUIT'); s.lore.second = { trail: Array.from({ length: SECOND_WAYFARER.sightings }, (_, i) => ({ rx: 12 + i * 4, ry: 0 })), found: SECOND_WAYFARER.sightings, passed: [], begun: 'x' }; s.watcher.key = { from: 'second' };
    const g = new Game(s, 0); g.noteSecondSighting({ index: SECOND_WAYFARER.sightings - 1, done: true, text: 'x', first: true }); assert.deepEqual(s.watcher.wards, ['suit']);
    const ids = s.narrative.journal.map((j) => j.recordId); assert.ok(ids.indexOf('second-wayfarer:end') < ids.indexOf('watcher-ward:suit')); }
  // The fifth thread ended: the Thread, and Five Things on a Ring plays.
  { const s = fresh('W-THREAD'); const [a, b, c, d, e] = fiveThreads; s.lore.threads ||= {}; for (const id of [a, b, c, d]) s.lore.threads[id] = THREADS[id].pieces.map((_, i) => `dungeon:W-THREAD:g1:${i}:9:${id}`);
    s.lore.threads[e] = THREADS[e].pieces.slice(1).map((_, i) => `dungeon:W-THREAD:g1:${i}:8:${e}`);
    const g = new Game(s, 0); assert.equal(threadsDone(s).length, 4); assert.equal(watcherBeat(s, 'ring'), false, 'four is not five');
    const r = g.interact('read', relic(g, e, 'dungeon:W-THREAD:g1:7:7:last').id); assert.ok(r.done, g.message);
    assert.equal(s.watcher.key.from, 'threads', 'the key lay with this piece'); assert.deepEqual(s.watcher.wards, ['thread']);
    assert.ok(s.narrative.journal.some((j) => j.recordId === 'watcher-beat:ring')); assert.equal(s.scenes.pending.sceneId, 'watcher-ring');
    commitScene(s, 'watcher-ring'); assert.equal(s.narrative.facts['scene.watcherRing'], true); }
  // A Pentagon's reliquary opened: the Fold, and Inside the Lid plays. Another reliquary does nothing of the kind.
  { const s = fresh('W-FOLD'); s.watcher.key = { from: 'bells' }; s.lore.bells = '2'; const g = new Game(s, 0), at = here(g);
    const R = s.feats.reliquary; R.firsts.horde = 'horde:1'; R.sites['horde:1'] = { kind: 'horde', area: 'x', x: at.x, y: at.y, state: 'waiting' };
    g.map.objects.push({ id: 'reliquary:horde:1', kind: 'reliquary', site: 'horde:1', ...at, state: 'closed', actions: ['open'] }); g.interact('open', 'reliquary:horde:1');
    assert.deepEqual(s.watcher.wards, []); assert.equal(s.scenes?.pending ?? null, null);
    R.firsts.pentagon = 'pent:A'; R.sites['pent:A'] = { kind: 'pentagon', area: 'x', x: at.x, y: at.y, state: 'waiting' };
    g.map.objects.push({ id: 'reliquary:pent:A', kind: 'reliquary', site: 'pent:A', ...at, state: 'closed', actions: ['open'] }); const r = g.interact('open', 'reliquary:pent:A');
    assert.ok(r.ok && r.first); assert.deepEqual(s.watcher.wards, ['fold']); assert.equal(s.scenes.pending.sceneId, 'watcher-fold');
    // Pruned from the record once opened, it still counts.
    delete R.sites['pent:A']; assert.equal(WATCHER_ARC.beats.find((b) => b.id === 'fold').passed(s), true); }
  // The mural The Eye That Does Not Close: one line, once.
  { const s = fresh('W-MURAL'); const g = new Game(s, 0);
    g.map.objects.push({ id: 'pent-mural-0', kind: 'pentMural', muralId: 'unclosingEye', ...here(g), state: 'waiting', actions: ['read'] }); g.interact('read', 'pent-mural-0'); g.interact('read', 'pent-mural-0');
    assert.equal(s.narrative.journal.filter((j) => j.recordId === 'watcher-mural').length, 1); assert.equal(watcherMural(s), false);
    g.map.objects.push({ id: 'pent-mural-1', kind: 'pentMural', muralId: 'sevenBells', ...here(g), state: 'waiting', actions: ['read'] }); const n = s.narrative.journal.length; g.interact('read', 'pent-mural-1');
    assert.equal(s.narrative.journal.filter((j) => j.title === 'The Watcher').length, 1, 'another mural writes nothing under The Watcher'); assert.ok(s.narrative.journal.length > n); }
  // No key, no ward: a journey ended before the key is held leaves the wards for when it is.
  { const s = endedAll('NOKEY'); assert.deepEqual(cutWatcherWards(s), []); assert.deepEqual(s.watcher.wards, []); }
});

test('deterministic: the same journey gets the same key, the same wards in the same order, and the same words', () => {
  const run = () => { const s = endedAll('DET'); uncutKey(s); return JSON.stringify({ w: s.watcher, j: keyLines(s) }); };
  assert.equal(run(), run());
  const s = endedAll('DET2'); const r = uncutKey(s);
  assert.equal(r.found, true); assert.equal(s.watcher.key.from, 'bells', 'the first witness this journey began, in the table\'s order');
  assert.deepEqual(r.wards, ['door', 'measure', 'page', 'suit', 'thread', 'fold']); assert.equal(r.cut, 6);
  assert.equal(uncutKey(s), null, 'nothing more'); assert.equal(keyLines(s).length, 7);
});

test('journeys from before: nothing generated changes, the save migrates additively, and the key is there to look for', () => {
  // The key writes only save.watcher and the Journal, which no roll reads: 20,000 crossings each, before and after.
  const s = endedAll('SWEEP'), before = [], after = [];
  const roll = (out) => { for (let k = 0; k < 20000; k++) { const rx = (k % 200) - 100, ry = Math.floor(k / 200) - 50, id = `dungeon:SWEEP:g1:${rx}:${ry}:c${k % 7}`;
    out.push(bellIn(s.seed, id, bellsRung(s), k % 2), pageIn(s.seed, id) || '', surveyorCrossing(s.seed, id, k % 2) ? 1 : 0, secondFootprintsIn(s.seed, id, 5 + (k % 10), k % 2) ? 1 : 0, threadIn(s.seed, id, k % 15, k % 2) || '', JSON.stringify(marginIn(s.seed, id) ?? null)); } };
  roll(before); uncutKey(s); for (const b of WATCHER_ARC.beats) { watcherBeat(s, b.id); commitScene(s, b.scene); } roll(after);
  assert.equal(before.length, 120000); assert.deepEqual(after, before);
  // A journey from before has no save.watcher: it migrates to an empty one, with nothing written and nothing queued.
  const old = endedAll('OLD'); delete old.watcher; delete old.scenes; const m = migrateSave(JSON.parse(JSON.stringify(old)));
  assert.deepEqual(m.watcher, { v: 1, key: null, wards: [] }); assert.deepEqual(m.narrative.journal, old.narrative.journal); assert.equal(m.scenes.pending, null);
  assert.equal(watcherKeyOwed(m), true); assert.deepEqual(watcherBeatsOwed(m).map((b) => b.id), ['door', 'map', 'book', 'suit', 'ring', 'fold']);
  // Its next witness piece, in the game, brings the key and every ward earned.
  const g = new Game(m, 0); g.enemies = []; g.interact('read', relic(g, THREAD_ORDER[6], 'dungeon:OLD:g1:30:30:n').id);
  assert.equal(m.watcher.key.from, 'threads'); assert.equal(m.watcher.wards.length, 6); assert.equal(watcherKeyOwed(m), false);
  assert.ok(g.questNotices.some((n) => n.title === 'WARDS' && /6 of 6/.test(n.detail)));
  // A fresh journey owes nothing.
  assert.equal(watcherKeyOwed(fresh('NEW')), false);
});

test('save and migration: the key and wards round-trip; damaged records are cleaned; unknown fields kept', () => {
  const s = endedAll('ROUND'); uncutKey(s); s.watcher.begun = 'later step'; s.watcher.sites = { lid: { rx: 1, ry: 2 } };
  const back = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back.watcher, s.watcher); assert.deepEqual(keyLines(back), keyLines(s));
  const d = fresh('DAMAGED'); d.watcher = { v: 'x', key: { from: 'nowhere' }, wards: ['door', 'nonsense', 7], future: [1] };
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(d))).watcher, { v: 1, key: null, wards: [], future: [1] }, 'no key, so no wards');
  d.watcher = { key: { from: 'pages', at: 9 }, wards: ['page', 'page', 'door', 'bogus'] };
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(d))).watcher, { v: 1, key: { from: 'pages', at: 9 }, wards: ['page', 'door'] });
  for (const bad of [null, 7, 'x', []]) { const e = fresh('BAD'); e.watcher = bad; assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(e))).watcher, { v: 1, key: null, wards: [] }); }
  // ensureWatcher is idempotent.
  const i = endedAll('IDEM'); uncutKey(i); const once = JSON.stringify(ensureWatcher(i)); assert.equal(JSON.stringify(ensureWatcher(i)), once);
});

test('scenes: a save with nothing pending and a scene waiting plays it (it no longer waits for another to end)', () => {
  const s = fresh('WAITING'); assert.ok(queueScene(s, 'rift-arrival')); queueOrWaitScene(s, 'watcher-eye'); queueOrWaitScene(s, 'watcher-ring');
  assert.deepEqual(s.scenes.waiting, ['watcher-eye', 'watcher-ring']);
  s.scenes.pending = null; // as a save written between a commit and the next scene, or edited, might hold
  const m = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.equal(m.scenes.pending.sceneId, 'watcher-eye'); assert.equal(m.scenes.pending.encounter, 'waited'); assert.equal(m.scenes.pending.shot, 0); assert.deepEqual(m.scenes.waiting, ['watcher-ring']);
  // recoverInterruptedScene does the same for a state already in memory.
  const t = fresh('WAITING2'); queueScene(t, 'rift-arrival'); queueOrWaitScene(t, 'watcher-fold'); t.scenes.pending = null;
  const p = recoverInterruptedScene(t); assert.equal(p.sceneId, 'watcher-fold'); assert.deepEqual(t.scenes.waiting, []);
  // Waiting scenes already witnessed or unknown are skipped; with none left nothing is pending.
  const u = fresh('WAITING3'); u.scenes = { ...ensureSceneState(u), pending: null, witnessed: { 'watcher-eye': true }, waiting: ['watcher-eye', 'nope'] };
  const n = migrateSave(JSON.parse(JSON.stringify(u))); assert.equal(n.scenes.pending, null); assert.deepEqual(n.scenes.waiting, []);
  // The normal path is unchanged: commit plays the next.
  const v = fresh('WAITING4'); queueScene(v, 'rift-arrival'); queueOrWaitScene(v, 'watcher-map'); commitScene(v, 'rift-arrival'); assert.equal(v.scenes.pending.sceneId, 'watcher-map');
});

test('the spider knows the key only once it is held, and only the wards that are there', () => {
  const s = fresh('SPIDER-KEY');
  assert.ok(!('watcher' in knownLore(s))); s.lore.bells = '1';
  assert.ok(!('watcher' in knownLore(s)), 'a bell rung, the key not yet taken: nothing told');
  uncutKey(s, 'bells'); const before = JSON.stringify(s);
  let k = knownLore(s); const key = k.watcher.find((q) => q.title === 'The Uncut Key'); assert.ok(key); assert.match(key.journal, /^0 of 6 wards\. Under the cracked bell/);
  assert.equal(JSON.stringify(s), before, 'read only');
  const all = () => JSON.stringify(knownLore(s));
  for (const w of WATCHER_ARC.wards) assert.ok(!all().includes(w.shape.slice(0, 30)), `${w.id} not told`);
  for (const id of ['watcher-ring', 'watcher-fold']) for (const q of SCENE_DEFINITIONS[id].shots) assert.ok(!all().includes(q.caption), `${id} not told`);
  s.lore.bells = '1234567'; watcherBeat(s, 'door'); cutWatcherWards(s);
  k = knownLore(s); assert.match(k.watcher.find((q) => q.title === 'The Uncut Key').journal, /^1 of 6 wards\. The key has a ward now\. It is cut square/);
  assert.ok(!all().includes(WATCHER_ARC.wards[1].shape.slice(0, 30)), 'the Measure not told');
  assert.equal(knownLore(s, { topic: 'uncut key' }).watcher.length, 1);
  const t = JSON.parse(runHunterTool(s, 'known_lore', { topic: 'key' })); assert.ok(t.watcher.some((q) => q.title === 'The Uncut Key'));
  // The mural line is told once written, as written.
  watcherMural(s); assert.ok(knownLore(s).watcher.some((q) => q.journal === WATCHER_MURAL_LINE));
  // A journey whose key is held says nothing of what it opens.
  assert.doesNotMatch(all(), /opens|unlock|gate/i);
  assert.deepEqual(watcherKnown(fresh('X')), []);
});

test('wired into the game, the Journal, the save and the bible', () => {
  const game = src('src/game.ts'), main = mainSource(), types = src('src/types.ts');
  for (const w of ['bells', 'chain', 'pages', 'second', 'threads', 'pentagon']) assert.match(game, new RegExp(`this\\.watcherKey\\("${w}"\\)`), w);
  assert.match(game, /watcherBeat\(this\.save, "ring"\)/); assert.match(game, /watcherBeat\(this\.save, "fold"\)/); assert.match(game, /watcherMural\(this\.save\)/);
  assert.match(main, /watcherKeyStatus\(save\)/); assert.match(main, /watcherKeyOwed\(save\)/);
  assert.equal((types.match(/ensureWatcher\(s\)/g) || []).length, 2, 'freshSave and migrateSave');
  assert.match(src('docs/narrative-bible.md'), /The Uncut Key: the blank, the six wards with their beats, and ward rumours[^\n]*\*Built in part/);
});
