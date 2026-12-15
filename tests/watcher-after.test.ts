// The Watcher's arc, step 8 (docs/narrative-bible.md section 9, "After either ending"; 2026-12-15): ground first seen after the Watcher's
// ending carries atlas `watcherVersion` 2 and `wayfarerDreadVersion` 2 (a crossing first entered then, the dread's 2 on its history); there
// the tombs above ground stand open, people hush more often and from a pool of their own, lesser creatures cower more readily, and the
// returning Glimpses may be offered. Ground first seen before keeps exactly what it had, before the ending and after it (a sweep here;
// the release's own before/after sweep against the previous commit covered 12,000 sections).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, pinDungeonLayout } from '../src/game.ts';
import { WATCHER } from '../src/watcher.ts';
import { WAYFARER_DREAD, HUSHED_LINES, HUSHED_AFTER_LINES, HUSHED_AFTER_WARDEN_LINES, HUSHED_WARDEN_LINES, dreadLive, dreadWatched, hushesNow, hushedLine, hushedSpeech, cowerChance, cowerRoll, ensureLore } from '../src/lore.ts';
import { WATCHER_AFTER, watcherEnded, watcherGroundVersion, dreadGroundVersion, watchedGround, openWatcherShrines, watcherShrineSeen, watchedGlimpseNext, watchedGlimpseOffered } from '../src/watcher-after.ts';
import { watcherKnown } from '../src/watcher-arc.ts';
import { GLIMPSES, GLIMPSE_ORDER, GLIMPSE_PLACED, GLIMPSE_CHANCE, glimpseFor, glimpseAllowed, witnessGlimpse } from '../src/glimpses.ts';
import { hasGlimpseRenderer } from '../src/glimpse-render.ts';
import { PIXEL_SEQUENCES, GAME_STORY_SCENES } from '../src/pixel-scenes.ts';
import { sequenceStats, renderSequence } from '../src/pixel-scene.ts';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const fresh = (seed, felled = 0) => { const s = freshSave(); s.seed = seed; if (felled) s.watcher.felled = felled; return s; };
const copy = (s) => JSON.parse(JSON.stringify(s));
const load = (s, rx, ry) => { const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const objs = (g) => g.map.objects.map((o) => (o.reciter ? { id: o.id, reciter: o.reciter, x: o.x, y: o.y } : { ...o, talk: undefined }));
const hash = (g) => JSON.stringify({ t: g.map.tiles, o: objs(g), e: g.map.enemySpawns, a: g.save.atlas[`${g.rx},${g.ry}`] });
const tombs = (g) => g.map.objects.filter((o) => o.kind === 'watcherTomb');
// A section holding a Watcher's tomb above ground, for this seed (the first along a row).
function shrineSection(seed) { const s = fresh(seed); for (let i = 0; i < 200; i++) { const g = load(copy(s), 30 + i, 7); if (tombs(g).length) return { rx: 30 + i, ry: 7 }; } assert.fail('no shrine found'); }

test('the pins: ground first seen after an ending carries watcherVersion 2 and the dread raised; before it, 1 as always', () => {
  assert.equal(WATCHER_AFTER.version, 2); assert.equal(WATCHER.version, 1); assert.equal(WAYFARER_DREAD.version, 1); assert.equal(WAYFARER_DREAD.watched.version, 2);
  const none = fresh('W8-PIN'), felled = fresh('W8-PIN', 1);
  assert.equal(watcherEnded(none), false); assert.equal(watcherEnded(felled), true); assert.equal(watcherEnded({ watcher: { ascended: true } }), true, 'step 9 counts too');
  assert.equal(watcherGroundVersion(none), 1); assert.equal(watcherGroundVersion(felled), 2); assert.equal(dreadGroundVersion(none), 1); assert.equal(dreadGroundVersion(felled), 2);
  assert.equal(watchedGround(1), false); assert.equal(watchedGround(2), true); assert.equal(watchedGround(undefined), false);
  const a = load(none, 12, 5).save.atlas['12,5'], b = load(felled, 12, 5).save.atlas['12,5'];
  assert.equal(a.watcherVersion, 1); assert.equal(a.wayfarerDreadVersion, 1); assert.equal(b.watcherVersion, 2); assert.equal(b.wayfarerDreadVersion, 2);
  // seen before the ending: reloaded after it, the pins stay
  none.watcher.felled = 1; const c = load(none, 12, 5).save.atlas['12,5']; assert.equal(c.watcherVersion, 1); assert.equal(c.wayfarerDreadVersion, 1);
  // crossings: the dread's pin on a history first written after the ending; one written before keeps its own
  const x = fresh('W8-PIN'); pinDungeonLayout(x, 'dungeon:W8-PIN:a'); x.watcher.felled = 1; pinDungeonLayout(x, 'dungeon:W8-PIN:a'); pinDungeonLayout(x, 'dungeon:W8-PIN:b');
  assert.equal(x.consequences.dungeons['dungeon:W8-PIN:a'].wayfarerDreadVersion, 1); assert.equal(x.consequences.dungeons['dungeon:W8-PIN:b'].wayfarerDreadVersion, 2);
  assert.equal(x.consequences.dungeons['dungeon:W8-PIN:b'].watcherVersion, WATCHER.version, 'crossings keep the Watcher\'s own pin as it was (their tombs unchanged)');
});

test('opened shrines: on watched ground the tombs above ground stand open where they always would stand; one line, once', () => {
  const at = shrineSection('W8S'), none = load(fresh('W8S'), at.rx, at.ry), g = load(fresh('W8S', 1), at.rx, at.ry);
  const before = tombs(none), after = tombs(g); assert.ok(before.length >= 1);
  assert.deepEqual(after.map((o) => [o.id, o.x, o.y, o.where]), before.map((o) => [o.id, o.x, o.y, o.where]), 'the same tombs in the same places');
  assert.ok(before.every((o) => o.state === 'sealed' && !o.stoodOpen));
  assert.ok(after.every((o) => o.state === 'opened' && o.stoodOpen === true && o.name === WATCHER_AFTER.shrine.name));
  assert.equal(g.message, WATCHER_AFTER.shrine.arrive); assert.equal(g.save.narrative.journal.filter((j) => j.recordId === WATCHER_AFTER.shrine.journalId).length, 1);
  assert.ok(watcherKnown(g.save).some((k) => k.journal === WATCHER_AFTER.shrine.line), 'the spider is told the line once written');
  // a second load, or another open shrine, writes nothing more; the section reloads open from its pin, through a save and migration
  assert.equal(watcherShrineSeen(g.save), false);
  const back = migrateSave(JSON.parse(JSON.stringify(g.save))), h = load(back, at.rx, at.ry); assert.ok(tombs(h).every((o) => o.state === 'opened' && o.stoodOpen));
  // only tombs above ground; a crypt's is left
  const m = { objects: [{ kind: 'watcherTomb', where: 'crypt', state: 'sealed' }, { kind: 'watcherTomb', where: 'shelter', state: 'sealed' }, { kind: 'shrine' }] };
  assert.equal(openWatcherShrines(m), 1); assert.equal(m.objects[0].state, 'sealed'); assert.equal(m.objects[1].state, 'opened');
  // still folds, with its own word
  assert.match(src('src/game.ts'), /this\.message=o\.stoodOpen\?WATCHER_AFTER\.shrine\.fold:/);
});

test('the hushed after: more often, from the after pool (save.lore.hushedAfter), the wardens their own; nothing on ground seen before', () => {
  const W = WAYFARER_DREAD.watched;
  for (const k of Object.keys(WAYFARER_DREAD.speech)) assert.ok(W.speech[k] > WAYFARER_DREAD.speech[k] && W.speech[k] <= .05, `${k} raised, still rare`);
  assert.ok(dreadLive(2) && dreadWatched(2) && !dreadWatched(1) && !dreadWatched(0));
  const mk = (i) => ({ id: `t${i}`, name: 'Traveller', kind: 'traveler' });
  let base = 0, raised = 0; const N = 20000;
  for (let i = 0; i < N; i++) { if (hushesNow('W8H', mk(i), 1, 1)) base++; if (hushesNow('W8H', mk(i), 1, 2)) raised++; assert.equal(hushesNow('W8H', mk(i), 1, 0), false); }
  assert.ok(Math.abs(base / N - WAYFARER_DREAD.speech.traveler) < .005, `${base}`); assert.ok(Math.abs(raised / N - W.speech.traveler) < .006, `${raised}`);
  assert.ok(HUSHED_AFTER_LINES.includes('They kept it shut for a reason.')); assert.ok(HUSHED_AFTER_LINES.length <= 64 && HUSHED_AFTER_WARDEN_LINES.length >= 1);
  for (const l of HUSHED_AFTER_LINES) assert.ok(!HUSHED_LINES.includes(l), 'a new pool');
  const s = fresh('W8H'), heard = []; for (let i = 0; i < HUSHED_AFTER_LINES.length; i++) heard.push(hushedLine(s, mk(i), 1, true));
  assert.equal(new Set(heard).size, HUSHED_AFTER_LINES.length, 'no line repeats until all are heard'); assert.equal(s.lore.hushed, undefined, 'the old record untouched');
  assert.ok(HUSHED_AFTER_WARDEN_LINES.includes(hushedLine(s, { ...mk(1), guard: true }, 1, true))); assert.ok(HUSHED_WARDEN_LINES.includes(hushedLine(s, { ...mk(1), guard: true }, 1, false)));
  // hushedSpeech on watched ground speaks from the after pool
  const t = fresh('W8H2'); let said = null; for (let i = 0; i < 3000 && !said; i++) said = hushedSpeech(t, mk(i), 2);
  assert.ok(said && HUSHED_AFTER_LINES.some((l) => said.includes(l)), said);
  // the record normalised, kept through migration; a damaged one reset; unknown fields kept
  const m = fresh('W8H3'); m.lore.hushedAfter = 'zz'; m.lore.mystery = 7; ensureLore(m); assert.equal(m.lore.hushedAfter, ''); assert.equal(m.lore.mystery, 7);
  const k = fresh('W8H4'); k.lore.hushedAfter = '3f'; assert.equal(migrateSave(copy(k)).lore.hushedAfter, '3f'); assert.equal(fresh('W8H5').lore.hushedAfter, undefined, 'absent stays absent');
});

test('cowering raised on watched ground: the same creatures, each chance half as great again; the board carries it, allocating nothing', () => {
  const e = { id: 'gw1', kind: 'gloomwisp' };
  assert.ok(Math.abs(cowerChance(e, 40, true, true) - cowerChance(e, 40, true) * WAYFARER_DREAD.watched.cower) < 1e-12); assert.equal(WAYFARER_DREAD.watched.cower, 1.5);
  assert.equal(cowerChance({ id: 'r', kind: 'ratling' }, 40, true, true), 0, 'rats never'); assert.equal(cowerChance({ ...e, boss: true }, 40, true, true), 0);
  let a = 0, b = 0; for (let i = 0; i < 20000; i++) { const q = { id: `gw${i}`, kind: 'gloomwisp' }; if (cowerRoll(q, 40)) a++; if (cowerRoll(q, 40, true, true)) b++; }
  assert.ok(b > a * 1.3 && b < a * 1.7, `${a} -> ${b}`);
  assert.match(src('src/enemy-behaviour.ts'), /cowerRoll\(e, D\.level, true, D\.watched === true\)/);
  assert.match(src('src/game.ts'), /_dreadBoard\|\|=\{level:1,next:0,watched:false\}/);
});

test('the returning Glimpses: three, placed, family-safe, drawn by the pixel engine for 15 s; offered on watched ground only, in order, each once', () => {
  const ids = ['watchedRoad', 'watchedShore', 'watchedLamp'];
  assert.deepEqual(GLIMPSE_PLACED.watched, ids); assert.equal(GLIMPSE_CHANCE.watched, 1);
  for (const id of ids) { const G = GLIMPSES[id], seq = PIXEL_SEQUENCES[G.pixel], st = sequenceStats(seq);
    assert.ok(!GLIMPSE_ORDER.includes(id) && !G.mature && glimpseAllowed(id, true) && hasGlimpseRenderer(id));
    assert.equal(st.total, G.seconds); assert.deepEqual(st.shots.map((q) => +(q.start + q.key).toFixed(3)), G.reduced.map((f) => +(f * G.seconds).toFixed(3)));
    assert.equal(seq.shots.some((q) => q.captions?.length || q.caption), false, 'wordless');
    const img = { width: 180, height: 320, data: new Uint8ClampedArray(180 * 320 * 4) }; renderSequence(seq, 7, img); let lit = 0; for (let p = 0; p < 180 * 320; p++) if (img.data[p * 4 + 3]) lit++; assert.ok(lit > 180 * 320 * .9, `${id} draws`); }
  for (const k of ['watchedRoad', 'watchedShore', 'watchedLamp', 'watchedLampOut']) assert.ok(GAME_STORY_SCENES[k]);
  const s = fresh('W8G'); let offered = 0; const N = 4000;
  for (let i = 0; i < N; i++) { const id = `dungeon:W8G:${i}`; assert.equal(watchedGlimpseOffered(s, id, 1), false, 'ground seen before: never'); assert.equal(watchedGlimpseOffered(s, id, 0), false); if (watchedGlimpseOffered(s, id, 2)) offered++; assert.equal(watchedGlimpseOffered(s, id, 2), watchedGlimpseOffered(s, id, 2), 'the same answer'); }
  assert.ok(Math.abs(offered / N - WATCHER_AFTER.glimpse.chance) < .03, `${offered}`);
  // in order, each once; then none
  assert.equal(watchedGlimpseNext(s), 'watchedRoad'); assert.equal(glimpseFor(s, 'watched', 0, 0, () => 0), 'watchedRoad');
  witnessGlimpse(s, 'watchedRoad', 0, 0); assert.equal(watchedGlimpseNext(s), 'watchedShore'); witnessGlimpse(s, 'watchedShore', 0, 0); witnessGlimpse(s, 'watchedLamp', 0, 0);
  assert.equal(watchedGlimpseNext(s), null); assert.equal(glimpseFor(s, 'watched', 0, 0, () => 0), null);
  for (let i = 0; i < 400; i++) assert.equal(watchedGlimpseOffered(s, `dungeon:W8G:${i}`, 2), false, 'all seen: never again');
  assert.match(src('src/game.ts'), /this\.glimpseCue = watchedGlimpseOffered\(this\.save, o\.dungeonId \|\| o\.id, this\.wayfarerDreadHere\(\)\) \? WATCHER_AFTER\.glimpse\.place/);
});

test('the sweep: ground first seen before the ending regenerates byte for byte after it; ground first seen after differs only in its tombs and pins', () => {
  const at = shrineSection('W8S'), cells = [{ rx: at.rx, ry: at.ry }];
  for (let i = 0; i < 60; i++) cells.push({ rx: -20 + (i % 10) * 3, ry: -15 + Math.floor(i / 10) * 5 });
  for (let i = 0; i < 60; i++) cells.push({ rx: 1050 + i * 2, ry: 300 - i });
  // two journeys walk the same ground in the same order; one of them then fells the Watcher, and both walk it again
  const ended = fresh('W8S'), never = fresh('W8S'), after = fresh('W8S', 1), g0 = new Game(ended, 0), g1 = new Game(never, 0), g2 = new Game(after, 0);
  const walk = (g) => cells.map((q) => { g.rx = q.rx; g.ry = q.ry; g.loadArea('overworld', false); return hash(g); });
  assert.deepEqual(walk(g0), walk(g1), 'the same ground first seen');
  ended.watcher.felled = 1; const a = walk(g0), b = walk(g1);
  cells.forEach((q, i) => assert.equal(a[i], b[i], `${q.rx},${q.ry}: seen before, walked again after the ending`));
  const norm = (g) => { const x = { ...g.save.atlas[`${g.rx},${g.ry}`] }; delete x.watcherVersion; delete x.wayfarerDreadVersion; return JSON.stringify({ t: g.map.tiles, o: objs(g).map((o) => (o.kind === 'watcherTomb' ? { ...o, state: undefined, name: undefined, stoodOpen: undefined } : o)), e: g.map.enemySpawns, a: x }); };
  const fresh1 = fresh('W8S'), g3 = new Game(fresh1, 0); let open = 0;
  for (const q of cells) { g2.rx = g3.rx = q.rx; g2.ry = g3.ry = q.ry; g2.loadArea('overworld', false); g3.loadArea('overworld', false);
    assert.equal(norm(g2), norm(g3), `${q.rx},${q.ry}: first seen after, the same but for its tombs and pins`); if (tombs(g2).length) { open++; assert.ok(tombs(g2).every((o) => o.stoodOpen)); assert.ok(tombs(g3).every((o) => !o.stoodOpen)); } }
  assert.ok(open >= 1);
});

test('the docs: the bible ticks step 8; the module is listed for the build and both workers', () => {
  const bible = src('docs/narrative-bible.md');
  assert.match(bible, /- \[x\] 8\. `watcherVersion` 2 ground after an ending/); assert.match(bible, /- \[x\] 9\./); /* step 9 ticked */ assert.match(bible, /\(release 1298\)\./);
  for (const f of ['scripts/build.mjs', 'sw.js', 'proving-ground/sw.js']) assert.match(src(f), /watcher-after/);
  assert.equal(/Math\.hypot/.test(src('src/watcher-after.ts')), false);
});
