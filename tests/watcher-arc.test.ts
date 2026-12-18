// The Watcher's arc, step 1 (docs/narrative-bible.md section 9, "Build order"; 2026-12-13): scenes for the beats already in the
// game, and the Watcher heading in the Journal. Six beats (the first fold by a Watcher's tomb, the first Listener felled, the
// seventh bell, Corwin's statue, the last Torn Page, the Second Wayfarer's end) each write one Journal line under The Watcher and
// play their scene once; a journey that passed a beat before this release is offered its scene from the Watcher tab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { WATCHER_ARC, watcherBeat, watcherBeatOf, watcherBeatsOwed, watcherScenesWitnessed, watcherEntries, watcherTabShown, watcherKnown } from '../src/watcher-arc.ts';
import { SCENE_DEFINITIONS, SCENE_WAIT_MAX, queueScene, queueOrWaitScene, commitScene, ensureSceneState, sceneVariant, scenePlaybackPlan, recoverInterruptedScene } from '../src/scenes.ts';
import { GAME_STORY_SCENES, storyScene } from '../src/pixel-scenes.ts';
import { bellIn, bellsRung, BELLS } from '../src/bells.ts';
import { pageIn, pagesFound } from '../src/torn-pages.ts';
import { READING_ORDER } from '../src/lore.ts';
import { takeSurveyorLink, surveyorCrossing } from '../src/surveyor.ts';
import { secondFootprintsIn, secondDone, SECOND_WAYFARER } from '../src/second-wayfarer.ts';
import { threadIn } from '../src/threads.ts';
import { knownLore, runHunterTool } from '../src/hunter-rules.ts';

import { mainSource } from "./main-source.ts";
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const SCENES = WATCHER_ARC.beats.map((b) => b.scene);
const fresh = (seed = 'WATCHER-ARC') => { const s = freshSave(); s.seed = seed; return s; };
const beatLines = (s) => s.narrative.journal.filter((j) => String(j.recordId).startsWith(WATCHER_ARC.journalPrefix));
// A journey that has passed every beat (as one from before this release would have), with nothing of the arc written.
function passedAll(seed = 'WATCHER-OLD') {
  const s = fresh(seed);
  s.narrative.journal.push({ recordId: 'watcher-tomb', instanceKey: 'record:watcher-tomb', title: 'The Watcher', text: 'A pristine tomb bore the Watcher\'s sigil.', provenance: 'original' });
  s.farArray.listeners = 1;
  s.lore.bells = '1234567';
  (s.lore.surveyor ||= { links: [], where: {} }).statueSeen = true;
  s.lore.pages = Object.fromEntries(READING_ORDER.map((id) => [id, `dungeon:${seed}:g1:9:9:${id}`]));
  s.lore.second = { trail: Array.from({ length: SECOND_WAYFARER.sightings }, (_, i) => ({ rx: 12 + i * 4, ry: 0 })), found: SECOND_WAYFARER.sightings, passed: [], begun: 'x' };
  return s;
}

test('six beats, each with its own scene, painting and Journal line; original, quiet writing', () => {
  // Step 2 (2026-12-14) added the ring and the fold: eight beats.
  assert.deepEqual(WATCHER_ARC.beats.map((b) => b.id), ['eye', 'answered', 'door', 'map', 'book', 'suit', 'ring', 'fold', 'kept', 'lid', 'castle', 'slash', 'tools', 'seen', 'felled', 'gate', 'woke']); /* step 7 (2026-12-15): the arena seen, the felling, the waking; step 9: the gate */ // step 3 (2026-12-15) added the gate's beat; step 4 the Lid's; step 5 the Eye's; step 6 the Slash's and the Tools'
  assert.equal(WATCHER_ARC.heading, 'The Watcher');
  assert.equal(new Set(SCENES).size, 17); /* step 7: three more; step 9: Through the Gate */
  for (const b of WATCHER_ARC.beats) {
    const def = SCENE_DEFINITIONS[b.scene]; assert.ok(def, b.scene); assert.equal(def.id, b.scene); assert.equal(def.replay, true); assert.equal(def.skippable, true);
    assert.ok(def.shots.length >= 2 && def.shots.length <= 4, `${b.scene}: a short scene`);
    for (const shot of def.shots) { assert.ok(GAME_STORY_SCENES[shot.scene], `${b.scene} names a painting`); assert.ok(shot.caption && shot.caption.length <= 90, shot.caption); assert.ok(shot.duration >= 2000 && shot.duration <= 3200); }
    assert.ok(def.commit?.fact?.startsWith('scene.watcher'), b.scene);
    assert.ok(b.line.length > 40 && b.line.length < 240, b.id);
    assert.equal(watcherBeatOf(b.id), b);
  }
  // The Watcher never speaks and is never named for what it is; nothing explains the Corridor.
  const words = WATCHER_ARC.beats.map((b) => [b.line, ...SCENE_DEFINITIONS[b.scene].shots.map((q) => q.caption)].join(' ')).join(' ');
  assert.doesNotMatch(words, /\bWatcher (says|said|speaks|spoke)\b|density|is made of|remember|forget|coextensive|the Corridor is/i);
  assert.doesNotMatch(src('src/watcher-arc.ts') + src('src/scenes.ts'), /\b(claude|gpt|gemini|llama)\b/i);
  assert.equal(SCENE_DEFINITIONS['watcher-door'].title, 'Seven at the Door'); assert.equal(SCENE_DEFINITIONS['watcher-eye'].title, 'The Eye That Does Not Close');
});

test('deterministic: the same journey always sees the same painting, and a beat plays the same way twice over', () => {
  for (const id of SCENES) { const a = fresh('DET'), b = fresh('DET'); assert.equal(sceneVariant(a, id, 'beat'), sceneVariant(b, id, 'beat')); }
  for (const name of Object.keys(GAME_STORY_SCENES)) for (const v of [0, 1, 2]) assert.equal(storyScene(name, v), storyScene(name, v), 'cached');
  const run = () => { const s = passedAll('DET-RUN'); for (const b of WATCHER_ARC.beats) watcherBeat(s, b.id); return JSON.stringify({ j: beatLines(s), sc: s.scenes }); };
  assert.equal(run(), run());
});

test('a beat writes its line once and plays its scene once; the rest wait their turn behind it', () => {
  const s = passedAll('ONCE');
  assert.equal(watcherBeat(s, 'door'), true); assert.equal(watcherBeat(s, 'door'), false, 'once');
  assert.equal(beatLines(s).length, 1); assert.equal(beatLines(s)[0].title, 'The Watcher');
  assert.equal(s.scenes.pending.sceneId, 'watcher-door');
  watcherBeat(s, 'map'); watcherBeat(s, 'book'); watcherBeat(s, 'map');
  assert.deepEqual(s.scenes.waiting, ['watcher-map', 'watcher-book'], 'each waits once, in order');
  commitScene(s, 'watcher-door'); assert.equal(s.scenes.pending.sceneId, 'watcher-map', 'the next plays when one ends');
  commitScene(s, 'watcher-map'); assert.equal(s.scenes.pending.sceneId, 'watcher-book');
  commitScene(s, 'watcher-book'); assert.equal(s.scenes.pending, null); assert.deepEqual(s.scenes.waiting, []);
  assert.equal(watcherBeat(s, 'door'), false); assert.equal(s.scenes.pending, null, 'a witnessed scene never queues again');
  assert.equal(s.narrative.facts['scene.watcherDoor'], true);
  // Another scene pending (a rift arrival): the beat's scene waits and follows it.
  const t = passedAll('BEHIND'); assert.ok(queueScene(t, 'rift-arrival', 'boss')); watcherBeat(t, 'eye');
  assert.equal(t.scenes.pending.sceneId, 'rift-arrival'); assert.deepEqual(t.scenes.waiting, ['watcher-eye']);
  commitScene(t, 'rift-arrival'); assert.equal(t.scenes.pending.sceneId, 'watcher-eye');
  // A beat not passed writes and plays nothing.
  const u = fresh('NOT-YET'); for (const b of WATCHER_ARC.beats) assert.equal(watcherBeat(u, b.id), false);
  assert.equal(beatLines(u).length, 0); assert.equal(u.scenes?.pending ?? null, null); assert.equal(watcherBeat(u, 'nonsense'), false);
});

test('every beat is reached through the game itself: ring, read, inspect, touch, fell, the last sighting', () => {
  // The seventh bell, rung in a real crossing.
  { const s = fresh('BELLS-ARC'); let c = null;
    for (let rx = -14; rx <= 14 && !c; rx++) for (let ry = -14; ry <= 14 && !c; ry++) { const id = `dungeon:BELLS-ARC:g1:${rx}:${ry}:room`; if (bellIn(s.seed, id, '123456', 0) === 7) c = { id, rx, ry }; }
    assert.ok(c, 'a crossing holding the seventh bell'); s.lore.bells = '123456'; s.session.activeDungeonId = c.id; s.session.dungeonReturn = { rx: c.rx, ry: c.ry, x: 16, y: 16 };
    const g = new Game(s, 0); g.loadArea('dungeon', false); const o = g.map.objects.find((q) => q.kind === 'crackedBell');
    if (o) { g.enemies = []; Object.assign(g.player, { x: o.x, y: o.y + .2 }); const r = g.interact('ring', o.id); assert.ok(r.ok && r.done, g.message); assert.equal(bellsRung(s).length, BELLS.count);
      assert.ok(s.narrative.journal.some((j) => j.recordId === 'watcher-beat:door')); assert.equal(s.scenes.pending.sceneId, 'watcher-door'); }
    else { const g2 = new Game(s, 0); g2.map.objects.push({ id: 'bell-7', kind: 'crackedBell', bell: 7, x: g2.player.x, y: g2.player.y, state: 'waiting', actions: ['ring'], dungeonId: c.id });
      assert.ok(g2.interact('ring', 'bell-7').done); assert.equal(s.scenes.pending.sceneId, 'watcher-door'); } }
  // Corwin's statue.
  { const s = fresh('CORWIN'); for (let i = 0; i < 12; i++) takeSurveyorLink(s, { state: 'lying' }, `dungeon:CORWIN:g1:${9 + i}:${-3 - i}:d${i}`);
    const g = new Game(s, 0); g.map.objects.push({ id: 'surveyor-statue', kind: 'surveyorStatue', x: g.player.x, y: g.player.y, state: 'standing', actions: ['inspect'] });
    g.interact('inspect', 'surveyor-statue'); assert.ok(s.narrative.journal.some((j) => j.recordId === 'watcher-beat:map')); assert.equal(s.scenes.pending.sceneId, 'watcher-map'); }
  // The last Torn Page.
  { const s = fresh('PAGES'); const last = READING_ORDER[READING_ORDER.length - 1]; s.lore.pages = Object.fromEntries(READING_ORDER.slice(0, -1).map((id) => [id, `dungeon:PAGES:g1:3:3:${id}`]));
    const g = new Game(s, 0); g.map.objects.push({ id: `torn-page-${last}`, kind: 'tornPage', reading: last, x: g.player.x, y: g.player.y, state: 'waiting', actions: ['read'], dungeonId: 'dungeon:PAGES:g1:4:4:x' });
    assert.ok(g.interact('read', `torn-page-${last}`).done); assert.equal(pagesFound(s).length, READING_ORDER.length);
    assert.ok(s.narrative.journal.some((j) => j.recordId === 'watcher-beat:book')); assert.equal(s.scenes.pending.sceneId, 'watcher-book'); }
  // The first fold by a Watcher's tomb (a crypt's, below ground), then a second tomb writes nothing more.
  { const s = fresh('TOMB'); const g = new Game(s, 0); g.rx = 3; g.ry = 2; g.loadArea('overworld', false);
    const tomb = { id: 'watcher-tomb-shrine-3-2', kind: 'watcherTomb', name: 'Pristine Tomb of the Watcher', x: Math.floor(g.player.x), y: Math.floor(g.player.y) + 1, state: 'sealed', actions: ['touch'], where: 'shrine' };
    g.map.objects.push(tomb); assert.ok(g.touchWatcherTomb(tomb).ok);
    assert.ok(s.narrative.journal.some((j) => j.recordId === 'watcher-beat:eye')); assert.equal(s.scenes.pending.sceneId, 'watcher-eye');
    const crypt = { id: 'watcher-tomb-crypt-1', kind: 'watcherTomb', x: Math.floor(g.player.x), y: Math.floor(g.player.y), state: 'sealed', actions: ['touch'], where: 'crypt' };
    g.map.objects.push(crypt); g.touchWatcherTomb(crypt); assert.equal(beatLines(s).length, 1); }
  // The Second Wayfarer's end (the sighting's record as the trail hands it to the game).
  { const s = fresh('CALLOW'); s.lore.second = { trail: Array.from({ length: SECOND_WAYFARER.sightings }, (_, i) => ({ rx: 12 + i * 4, ry: 0 })), found: SECOND_WAYFARER.sightings, passed: [], begun: 'x' };
    assert.ok(secondDone(s)); const g = new Game(s, 0); g.noteSecondSighting({ index: SECOND_WAYFARER.sightings - 1, done: true, text: 'NO ONE IS AHEAD OF YOU NOW', first: true });
    assert.ok(s.narrative.journal.some((j) => j.recordId === 'watcher-beat:suit')); assert.equal(s.scenes.pending.sceneId, 'watcher-suit'); }
  // The first Listener: the kill writes the beat right after the Far Gate's line (game.ts), and the beat reads save.farArray.
  const game = src('src/game.ts'), at = game.indexOf('listenerFelled(this.save) : guardianFelled');
  assert.ok(at > 0); assert.match(game.slice(at, at + 1400), /if \(listener\) watcherBeat\(this\.save, "answered"\)/);
  { const s = fresh('LISTENER'); assert.equal(watcherBeat(s, 'answered'), false); s.farArray.listeners = 1; assert.equal(watcherBeat(s, 'answered'), true); assert.equal(s.scenes.pending.sceneId, 'watcher-answered'); }
});

test('journeys from before: nothing generated changes, nothing is written on load, and each passed beat is offered once', () => {
  // The arc writes only the Journal and save.scenes, which no roll reads: every crossing's bell, page, link, footprints and
  // thread piece is the same before and after every beat has played (20,000 crossings each).
  const s = passedAll('SWEEP'), before = [], after = [];
  const roll = (out) => { for (let k = 0; k < 20000; k++) { const rx = (k % 200) - 100, ry = Math.floor(k / 200) - 50, id = `dungeon:SWEEP:g1:${rx}:${ry}:c${k % 7}`;
    out.push(bellIn(s.seed, id, bellsRung(s), k % 2), pageIn(s.seed, id) || '', surveyorCrossing(s.seed, id, k % 2) ? 1 : 0, secondFootprintsIn(s.seed, id, 5 + (k % 10), k % 2) ? 1 : 0, threadIn(s.seed, id, k % 15, k % 2) || ''); } };
  roll(before); for (const b of WATCHER_ARC.beats) { watcherBeat(s, b.id); commitScene(s, b.scene); } roll(after);
  assert.equal(before.length, 100000); assert.deepEqual(after, before);
  // An old save migrates with no Watcher line, no scene queued and no `waiting` list added.
  const old = passedAll('OLD'); delete old.scenes; const m = migrateSave(JSON.parse(JSON.stringify(old)));
  assert.equal(beatLines(m).length, 0); assert.equal(m.scenes.pending, null); assert.ok(!('waiting' in m.scenes));
  assert.deepEqual(m.narrative.journal, old.narrative.journal, 'the Journal is as it was');
  // The Watcher tab is shown (the tomb's line is under it) and offers every beat passed, in order; watching one writes its line.
  assert.ok(watcherTabShown(m)); assert.deepEqual(watcherBeatsOwed(m).map((b) => b.id), ['eye', 'answered', 'door', 'map', 'book', 'suit']);
  watcherBeat(m, 'map'); assert.deepEqual(watcherBeatsOwed(m).map((b) => b.id), ['eye', 'answered', 'door', 'book', 'suit'], 'pending is not owed');
  commitScene(m, 'watcher-map'); assert.deepEqual(watcherScenesWitnessed(m).map((d) => d.id), ['watcher-map']);
  assert.deepEqual(watcherEntries(m).map((j) => j.recordId), ['watcher-tomb', 'watcher-beat:map']);
  // A fresh journey has no tab at all.
  assert.equal(watcherTabShown(fresh('NEW')), false); assert.deepEqual(watcherBeatsOwed(fresh('NEW')), []);
});

test('save, resume and migration: a pending beat scene resumes at its shot, a waiting list survives and is cleaned', () => {
  const s = passedAll('RESUME'); watcherBeat(s, 'door'); watcherBeat(s, 'suit'); s.scenes.pending.shot = 2; s.scenes.pending.elapsed = 900;
  const back = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.equal(back.scenes.pending.sceneId, 'watcher-door'); assert.deepEqual(back.scenes.waiting, ['watcher-suit']);
  const p = recoverInterruptedScene(back); assert.equal(p.shot, 2); assert.equal(p.elapsed, 0);
  assert.equal(scenePlaybackPlan(back, 'watcher-door', { quality: 'high' }).startShot, 2);
  commitScene(back, 'watcher-door'); assert.equal(back.scenes.pending.sceneId, 'watcher-suit');
  // Damaged or hostile waiting lists: unknown, repeated, witnessed and pending ids go, and the list is bounded.
  const d = fresh('DAMAGED'); d.scenes = { schema: 'x', witnessed: { 'watcher-eye': true }, completed: {}, pending: { sceneId: 'watcher-map', variant: 0, shot: 0, elapsed: 0 },
    waiting: ['watcher-eye', 'nope', 7, 'watcher-map', 'watcher-book', 'watcher-book', ...Array(40).fill('rift-arrival'), 'memorial-release', 'relay-awakening', 'aperture-rite', 'watcher-answered'] };
  const st = ensureSceneState(migrateSave(JSON.parse(JSON.stringify(d))));
  assert.deepEqual(st.waiting, ['watcher-book', 'rift-arrival', 'memorial-release', 'relay-awakening', 'aperture-rite', 'watcher-answered']);
  assert.ok(st.waiting.length <= SCENE_WAIT_MAX);
  const many = fresh('MANY'); queueScene(many, 'rift-arrival'); for (const id of Object.keys(SCENE_DEFINITIONS)) queueOrWaitScene(many, id);
  assert.equal(many.scenes.waiting.length, Math.min(SCENE_WAIT_MAX, Object.keys(SCENE_DEFINITIONS).length - 1));
  // Unknown fields on save.scenes are kept.
  const u = fresh('UNKNOWN'); u.scenes = { ...ensureSceneState(u), futureField: { a: 1 } }; assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(u))).scenes.futureField, { a: 1 });
});

test('the spider knows only what was met: a beat line once written, a scene\'s words once seen, never a beat ahead', () => {
  const s = fresh('SPIDER');
  assert.deepEqual(watcherKnown(s), []); assert.ok(!('watcher' in knownLore(s)));
  assert.ok(!('watcher' in knownLore(s, { topic: 'Watcher' })));
  s.lore.bells = '1234567'; // the seventh bell rung, the scene not yet seen
  watcherBeat(s, 'door'); const before = JSON.stringify(s);
  let k = knownLore(s); assert.equal(k.watcher.length, 1); assert.equal(k.watcher[0].title, 'Seven at the Door'); assert.match(k.watcher[0].journal, /keyhole/); assert.ok(!('scene' in k.watcher[0]), 'no scene words before it is seen');
  assert.equal(JSON.stringify(s), before, 'read only');
  commitScene(s, 'watcher-door'); k = knownLore(s); assert.match(k.watcher[0].scene, /open eye/);
  const all = JSON.stringify(knownLore(s));
  for (const b of WATCHER_ARC.beats.filter((q) => q.id !== 'door')) { assert.ok(!all.includes(b.line.slice(0, 30)), `${b.id} not told`); for (const q of SCENE_DEFINITIONS[b.scene].shots) assert.ok(!all.includes(q.caption), `${b.scene} not told`); }
  // A topic filters it; the tool runs it read-only and bounded.
  assert.equal(knownLore(s, { topic: 'keyhole' }).watcher.length, 1); assert.ok(!('watcher' in knownLore(s, { topic: 'Ember Ring' })));
  const t = JSON.parse(runHunterTool(s, 'known_lore', { topic: 'watcher' })); assert.equal(t.watcher[0].title, 'Seven at the Door');
  // The tombs' line (already under The Watcher) is told once met, as written.
  const m = passedAll('SPIDER-OLD'); assert.deepEqual(knownLore(m).watcher, [{ title: 'The Watcher', journal: 'A pristine tomb bore the Watcher\'s sigil.' }], 'passed beats not yet shown are not told');
  assert.match(src('src/hunter-rules.ts'), /what is written under The Watcher/);
});

test('wired into the game, the Journal and the build', () => {
  const game = src('src/game.ts'), main = mainSource();
  for (const id of ['eye', 'map', 'book', 'door', 'suit', 'answered']) assert.match(game, new RegExp(`watcherBeat\\(this\\.save, ?"${id}"\\)`), id);
  assert.match(main, /function renderWatcher\(out\)/); assert.match(main, /if\(watcherTabShown\(save\)\|\|of\("watcher"\)\.length\)arc\("watcher",WATCHER_ARC\.heading,of\("watcher"\),renderWatcher,/); // menus phase 3: a main arc of the Quests page, shown once met
  assert.match(src('scripts/build.mjs'), /'watcher-arc'/);
  for (const sw of ['sw.js', 'proving-ground/sw.js']) assert.match(src(sw), /src\/watcher-arc\.js\?v=/);
  assert.match(src('docs/narrative-bible.md'), /Scenes for the existing beats, and the Watcher heading in the Journal\. \*Built/);
});
