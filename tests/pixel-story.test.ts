// The pixel engine in the game (2026-12-08): scenes.ts story scenes drawn in pixels, the Sky Glimpse, the Scene Theatre.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { mainSource } from "./main-source.ts";
// No DOM at import.
const touched = [];
const traps = ['document', 'window', 'requestAnimationFrame', 'matchMedia', 'OffscreenCanvas', 'ImageData'];
for (const name of traps) Object.defineProperty(globalThis, name, { configurable: true, get() { touched.push(name); return undefined; } });
const story = await import('../src/pixel-story.ts?import-check');
for (const name of traps) delete globalThis[name];
const { storySequence, demoPlan, hasPixelStory, storyShotStart, createStoryPainter, startPixelGlimpse, theatreEntries, theatreSubject, playTheatreEntry, STORY_EFFECTS, STORY_EFFECTS_UNDRAWN } = story;
const { SCENE_DEFINITIONS, scenePlaybackPlan, queueScene } = await import('../src/scenes.ts');
const { GAME_STORY_SCENES, PIXEL_SCENES, PIXEL_SEQUENCES, storyScene } = await import('../src/pixel-scenes.ts');
const { renderSequence, renderScene, sequenceStats, sceneStats, wrapText, textWidth, LINE_H } = await import('../src/pixel-scene.ts');
const { composeScene } = await import('../src/pixel-compose.ts');
const { GLIMPSES } = await import('../src/glimpses.ts');
const { startGlimpse } = await import('../src/glimpse-render.ts');
const { freshSave } = await import('../src/types.ts');
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// A headless canvas: records draws; OffscreenCanvas stands in for the player's buffer.
function fakeCanvas(calls = []) {
  const ctx = () => ({ imageSmoothingEnabled: true, fillStyle: '', createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: () => calls.push('put'), fillRect: () => calls.push('fill'), drawImage(s, x, y, w, h) { calls.push(['draw', x, y, w, h, this.imageSmoothingEnabled]); } });
  globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return ctx(); } };
  return { width: 0, height: 0, clientWidth: 390, clientHeight: 844, getContext: ctx };
}
const view = () => ({ width: 180, height: 320, data: new Uint8ClampedArray(180 * 320 * 4) });

test('pixel story modules touch no DOM at import', () => { assert.deepEqual(touched, []); });

test('every scenes.ts shot names a pixel scene and keeps its painted panel', () => {
  for (const def of Object.values(SCENE_DEFINITIONS)) for (const [i, shot] of def.shots.entries()) {
    assert.ok(GAME_STORY_SCENES[shot.scene], `${def.id} shot ${i} names a pixel scene`);
    assert.equal(typeof shot.panel, 'number', `${def.id} shot ${i} keeps its panel`);
    for (const c of shot.choreography || []) assert.ok(storyScene(shot.scene).layers.some((L) => L.kind === 'actor' && L.id === c.actor), `${shot.scene} has an actor slot for ${c.actor}`);
  }
});

test('a scenes.ts plan maps shot for shot onto a pixel sequence, for every quality and for reduced motion', () => {
  for (const id of Object.keys(SCENE_DEFINITIONS)) for (const opts of [{ quality: 'high' }, { quality: 'medium' }, { quality: 'low' }, { reduceMotion: true }, { quality: 'high', replay: true }]) {
    const s = freshSave(); s.seed = 'PIXEL'; const plan = scenePlaybackPlan(s, id, opts);
    assert.ok(hasPixelStory(plan), `${id} ${JSON.stringify(opts)} is a pixel story`);
    const seq = storySequence(plan), st = sequenceStats(seq);
    assert.equal(storySequence(plan), seq, 'cached');
    assert.equal(st.shots.length, plan.shots.length);
    let start = 0; for (const [i, sh] of plan.shots.entries()) { assert.ok(Math.abs(st.shots[i].start - start) < 1e-9, 'shot starts follow the plan'); assert.ok(Math.abs(st.shots[i].duration - sh.duration / 1000) < 1e-9); start += sh.duration / 1000; }
    const img = view(); renderSequence(seq, .5, img, { reducedMotion: !!opts.reduceMotion }); renderSequence(seq, st.total * .7, img, { reducedMotion: !!opts.reduceMotion });
    assert.equal(seq.w, 180); assert.equal(seq.h, 320);
  }
});

test('resume at pending.shot: the painter starts at that shot of the sequence', () => {
  const s = freshSave(); s.seed = 'RESUME'; queueScene(s, 'aperture-rite', 'test'); s.scenes.pending.shot = 2;
  const plan = scenePlaybackPlan(s, 'aperture-rite', { quality: 'high' }), seq = storySequence(plan);
  assert.equal(plan.startShot, 2);
  const want = plan.shots[0].duration / 1000 + plan.shots[1].duration / 1000;
  assert.ok(Math.abs(storyShotStart(seq, plan.startShot) - want) < 1e-9);
  const p = createStoryPainter(fakeCanvas(), seq); assert.ok(Math.abs(p.shotStart(2) - want) < 1e-9); p.stop();
  delete globalThis.OffscreenCanvas;
});

test('limited plans hold the figures still and drop the effect overlays; full plans draw embers, fog and signal', () => {
  const s = freshSave(); s.seed = 'FX';
  const full = storySequence(scenePlaybackPlan(s, 'rift-arrival', { quality: 'high' })), low = storySequence(scenePlaybackPlan(s, 'rift-arrival', { quality: 'low' }));
  const layersOf = (seq, i) => seq.scenes[seq.shots[i].scene].layers.length;
  assert.ok(layersOf(full, 1) > layersOf(low, 1), 'the embers overlay is added at high quality only');
  assert.deepEqual(Object.keys(STORY_EFFECTS).sort(), ['embers', 'fog', 'signal']);
  for (const fx of STORY_EFFECTS_UNDRAWN) assert.ok(Object.values(SCENE_DEFINITIONS).some((d) => d.shots.some((q) => q.effect === fx)), `${fx} is a scenes.ts effect`);
  const lowAperture = storySequence(scenePlaybackPlan(s, 'aperture-rite', { quality: 'low' }));
  for (const st of sequenceStats(lowAperture).shots) for (const path of Object.values(st.paths || {})) assert.ok(path.every((q) => q.x === path[0].x), 'held cues do not walk');
});

test('the Theatre lists every pixel sequence, story and scene, and each one plays', () => {
  const list = theatreEntries(), keys = new Set(list.map((e) => e.key));
  for (const id of Object.keys(PIXEL_SEQUENCES)) assert.ok(keys.has(`sequence:${id}`), id);
  for (const id of Object.keys(PIXEL_SCENES)) assert.ok(keys.has(`scene:${id}`), id);
  for (const id of Object.keys(SCENE_DEFINITIONS)) assert.ok(keys.has(`story:${id}`), id);
  assert.equal(keys.size, list.length, 'keys are unique');
  for (const e of list) {
    assert.ok(e.title && typeof e.title === 'string', `${e.key} has a title`);
    const subject = theatreSubject(e); assert.ok(subject, e.key);
    if (subject.shots) { const img = { width: subject.w, height: subject.h, data: new Uint8ClampedArray(subject.w * subject.h * 4) }; renderSequence(subject, 1, img); }
    else { const img = { width: subject.w, height: subject.h, data: new Uint8ClampedArray(subject.w * subject.h * 4) }; renderScene(subject, 1, img); assert.ok(sceneStats(subject).colours <= 256); }
  }
});

test('Theatre playback: a tap skips shot by shot, then ends once; stopping leaves no frame scheduled', () => {
  const queue = [], saved = globalThis.requestAnimationFrame, savedC = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = (f) => { queue.push(f); return queue.length; }; globalThis.cancelAnimationFrame = () => {};
  try {
    let ends = 0;
    const entry = theatreEntries().find((e) => e.key === 'sequence:stoneOnTheMoor'), run = playTheatreEntry(fakeCanvas(), entry, { onEnd: () => ends++ });
    queue.shift()(1000); queue.shift()(1100);
    const shots = sequenceStats(theatreSubject(entry)).shots.length;
    for (let i = 0; i < shots + 2; i++) { run.skip(); if (queue.length) queue.shift()(2000 + i * 10); }
    assert.equal(ends, 1, 'ends exactly once after the last shot');
    let sceneEnds = 0; const sc = playTheatreEntry(fakeCanvas(), theatreEntries().find((e) => e.kind === 'scene'), { onEnd: () => sceneEnds++ });
    sc.skip(); sc.skip(); assert.equal(sceneEnds, 1, 'a tap closes a still scene');
    queue.length = 0; const third = playTheatreEntry(fakeCanvas(), entry, {}); third.stop();
    while (queue.length) queue.shift()(5000);
    assert.equal(queue.length, 0, 'a stopped player schedules nothing more');
  } finally { globalThis.requestAnimationFrame = saved; globalThis.cancelAnimationFrame = savedC; delete globalThis.OffscreenCanvas; }
});

test('the story painter is driven by its caller: no timers, 15 steps a second, one still a shot under reduced motion', () => {
  let scheduled = 0; const saved = globalThis.requestAnimationFrame; globalThis.requestAnimationFrame = () => ++scheduled;
  try {
    const calls = [], seq = storySequence(demoPlan('memorial-release')), canvas = fakeCanvas(calls), p = createStoryPainter(canvas, seq);
    assert.equal(scheduled, 0, 'the painter schedules nothing');
    assert.equal(p.draw(0), true); assert.equal(p.draw(.03), false, 'same 1/15 s step'); assert.equal(p.draw(.07), true);
    const draw = calls.find((c) => Array.isArray(c)); assert.equal(draw[5], false, 'no smoothing');
    assert.equal(draw[3] % 180, 0, 'a whole-number scale'); assert.equal(draw[1], Math.floor((canvas.width - draw[3]) / 2), 'centred');
    const r = createStoryPainter(fakeCanvas(), seq, { reducedMotion: true });
    assert.equal(r.draw(.1), true); assert.equal(r.draw(1.5), false, 'held through the shot'); assert.equal(r.draw(seq.shots[0].duration / 1000 + .1), true, 'next shot');
    p.stop(); r.stop(); assert.equal(scheduled, 0);
  } finally { globalThis.requestAnimationFrame = saved; delete globalThis.OffscreenCanvas; }
});

test('the Sky Glimpse alone is drawn by the engine: same trigger data, a pixel flag, keyframes at its reduced stills', () => {
  const flagged = Object.keys(GLIMPSES).filter((id) => GLIMPSES[id].pixel && !GLIMPSES[id].place); // the Watcher's arc, step 8: the returning Glimpses (placed) are pixel-drawn too (tests/watcher-after.test.ts)
  assert.deepEqual(flagged, ['theSky']);
  const g = GLIMPSES.theSky, seq = PIXEL_SEQUENCES[g.pixel], st = sequenceStats(seq);
  assert.ok(seq, 'the flag names a sequence');
  assert.equal(st.total, g.seconds, 'plays for the Glimpse\'s seconds');
  assert.deepEqual(st.shots.map((s) => +(s.start + s.key).toFixed(3)), g.reduced.map((f) => +(f * g.seconds).toFixed(3)), 'reduced-motion stills where the painted Glimpse had them');
  const img = view(); renderSequence(seq, st.total - .02, img);
  let dark = 0; for (let p = 0; p < 180 * 320; p++) if (img.data[p * 4] + img.data[p * 4 + 1] + img.data[p * 4 + 2] < 60) dark++;
  assert.ok(dark > 180 * 320 * .9, 'the eyes have closed at the end');
  const frames = [], calls = []; let ended = 0;
  const run = startGlimpse(fakeCanvas(calls), 'theSky', { frame: (f) => frames.push(f), onEnd: () => ended++ });
  assert.equal(frames.length, 1, 'the pixel Glimpse runs on the frame scheduler it was given');
  frames.shift()(0); frames.shift()(100); assert.ok(calls.some((c) => Array.isArray(c)), 'it drew');
  run.stop(); const before = calls.length; while (frames.length) frames.shift()(200); assert.equal(calls.length, before, 'stopped');
  frames.length = 0; startPixelGlimpse(fakeCanvas(), g.pixel, { frame: (f) => frames.push(f), onEnd: () => ended++ });
  frames.shift()(0); frames.shift()(16000); assert.equal(ended, 1, 'ends after its seconds');
  delete globalThis.OffscreenCanvas;
});

test('the caption font: 7 rows, open M N W, wrapped to the frame', () => {
  const lines = wrapText('The breach does not open. It remembers being open.', 168);
  assert.ok(lines.length >= 2 && lines.every((l) => textWidth(l) <= 168));
  assert.equal(LINE_H, 9);
  assert.equal(textWidth('M'), 5); assert.notEqual(textWidth('MW'), 0);
  assert.deepEqual(wrapText('a\nb', 100), ['a', 'b']);
});

test('the lantern lies in a pool at the walker\'s feet, not a halo', () => {
  const sc = composeScene({ setting: 'moor', time: 'night', sky: 'stars', figures: [{ who: 'wayfarer', action: 'stand', to: 'centre' }] }, 1);
  const pool = sc.layers.find((L) => L.kind === 'glow' && L.follow && L.feet != null);
  assert.ok(pool && pool.squash >= 2, 'a flattened pool on the ground');
  const fig = sc.layers.find((L) => L.kind === 'actor'), img = { width: sc.w, height: sc.h, data: new Uint8ClampedArray(sc.w * sc.h * 4) };
  // Warmth below the feet, not above the head.
  renderScene(sc, 1, img);
  const fx = fig.path[0].x, fy = fig.path[0].y, warm = (x, y) => { const p = (y * sc.w + x) * 4; return img.data[p] - img.data[p + 2]; };
  let below = 0, above = 0; for (let dx = -10; dx <= 14; dx++) { below += warm(fx + dx, fy + 2); above += warm(fx + dx, fy - 26); }
  assert.ok(below > above, `pool below the feet (${below}) is warmer than the air above the head (${above})`);
});

test('the game wires the engine in: story canvas from tickScene, clean stop, Theatre in Options, build lists', () => {
  const main = mainSource(), build = src('scripts/build.mjs'), sw = src('sw.js'), pg = src('proving-ground/sw.js'), render = src('src/glimpse-render.ts');
  assert.match(main, /from "\.\/pixel-story\.ts"/);
  assert.match(main, /sceneRuntime\.pixel=hasPixelStory\(plan\)\?pixelSceneStart\(\):null/);
  assert.match(main, /function tickScene\(now\)[\s\S]*?pixelSceneDraw\(now\);return true\}/, 'tickScene paints the pixel story');
  assert.match(main, /function finishScene\(\)\{[^}]*pixelSceneStop\(\)/, 'finishing (skip or end) removes the canvas');
  assert.match(main, /if\(gap>250\|\|pausePanel\.open\)sceneRuntime\.started\+=gap/, 'the shot clock holds while paused or backgrounded');
  assert.match(main, /if \(glimpseRun \|\| theatreRun\) \{ game\.setPaused\(true, now\); return; \}/);
  assert.match(main, /<strong>Scene Theatre<\/strong>/);
  assert.match(main, /shown=witnessedTheatreEntries\(\{stories:replayableScenes\(save\)/); assert.match(main, /for\(const entry of shown\)/); // menus phase 2: only what was witnessed
  assert.match(main, /document\.addEventListener\('visibilitychange',onHide\)/, 'the Theatre closes in the background');
  assert.doesNotMatch(main.slice(main.indexOf('function playTheatre'), main.indexOf('\n}\n', main.indexOf('function playTheatre')) + 2), /witnessGlimpse|commitScene|journal\.push|facts\[/, 'the Theatre records nothing');
  assert.match(render, /if \(def\.pixel\) return startPixelGlimpse/);
  for (const m of ['pixel-scene', 'pixel-figures', 'pixel-compose', 'pixel-scenes', 'pixel-story']) {
    assert.ok(build.includes(`'${m}'`), `build lists ${m}`); assert.ok(sw.includes(`"./src/${m}.js?v=`), `sw precaches ${m}`); assert.ok(pg.includes(`"../src/${m}.js?v=`), `PG sw precaches ${m}`);
  }
});
