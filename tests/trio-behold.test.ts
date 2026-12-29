// Omnividence (trio-behold.ts): the Infinite Trio's eighth Flatland passage as a drawn story scene.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { TRIO_WORKS, FLATLAND_BEHOLD_CONTINUATION } from '../src/trio-texts.ts';
import { INFINITE_TRIO, TRIO_TEXT, trioCrystalObject, hearTrioCrystal, trioTomeBook } from '../src/infinite-trio.ts';
import { BEHOLD, BEHOLD_SCENE_ID, beholdFlash, beholdStage, beholdScreenText, createBeholdState, drawBehold } from '../src/trio-behold.ts';
import { DRAWN_SCENE_DEFINITIONS, SCENE_DEFINITIONS, sceneDefinition, scenePlaybackPlan, commitScene, queueScene, recoverInterruptedScene, replayableScenes, sceneFinalState } from '../src/scenes.ts';
import { hasDrawnStory, hasPixelStory, createDrawnPainter, storyMenuTitle, DRAWN_STORIES } from '../src/pixel-story.ts';

const src = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const ID = BEHOLD_SCENE_ID, FLAT = TRIO_WORKS.find((w) => w.id === 'flatland');
const crystal = (n = 0) => trioCrystalObject({ work: 'flatland', seed: 4000 + n, hue: INFINITE_TRIO.looks.flatland.hue, light: 0 }, `trio:test:flatland:${n}`, { x: 4, y: 4 });
const fresh = (seed = 'BEHOLD') => { const s = freshSave(); s.seed = seed; return s; };
let met = 1000; const hearTo = (s, n) => { let r = null; for (let i = 0; i < n; i++) r = hearTrioCrystal(s, crystal(met++)); return r; };

// A recording 2D context: every call and every fillText string, and the fill colour of each full-screen fillRect.
function fakeCtx(w = 400, h = 845) {
  const log = { calls: {}, text: [], fullFills: [], frameCalls: 0 };
  const ctx: any = { canvas: null, font: '10px serif', globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', textAlign: 'start', textBaseline: 'alphabetic', log };
  const rec = (name) => (...a) => { log.calls[name] = (log.calls[name] || 0) + 1; log.frameCalls++; };
  for (const m of ['beginPath', 'moveTo', 'lineTo', 'closePath', 'fill', 'stroke', 'arc', 'ellipse', 'save', 'restore', 'setTransform', 'translate', 'scale', 'drawImage', 'strokeText']) ctx[m] = rec(m);
  ctx.fillRect = (x, y, rw, rh) => { rec('fillRect')(); if (x <= 0 && y <= 0 && x + rw >= w && y + rh >= h && ctx.globalAlpha > 0) log.fullFills.push([ctx.fillStyle, ctx.globalAlpha]); };
  ctx.fillText = (t) => { rec('fillText')(); log.text.push(t); };
  ctx.measureText = (t) => { rec('measureText')(); const fs = Number(/(\d+)px/.exec(ctx.font)?.[1] || 10); return { width: t.length * fs * .5 }; };
  const grad = (name) => () => { rec(name)(); return { addColorStop() {} }; };
  ctx.createRadialGradient = grad('createRadialGradient'); ctx.createLinearGradient = grad('createLinearGradient');
  return ctx;
}
function fakeCanvas() { const ctx = fakeCtx(400, 845); const c: any = { clientWidth: 400, clientHeight: 845, width: 0, height: 0, getContext: () => ctx }; ctx.canvas = c; return c; }
const norm = (s) => s.replace(/[“”"]/g, '').replace(/--/g, '—').replace(/\s+/g, ' ').trim();

test('Flatland\'s eighth passage is whole in the recitation, as the Project Gutenberg edition has it', () => {
  const want = 'Awestruck at the sight of the mysteries of the earth, thus unveiled before my unworthy eye, I said to my Companion, "Behold, I am become as a God. For the wise men in our country say that to see all things, or as they express it, OMNIVIDENCE, is the attribute of God alone." There was something of scorn in the voice of my Teacher as he made answer: "Is it so indeed? Then the very pick-pockets and cut-throats of my country are to be worshipped by your wise men as being Gods: for there is not one of them that does not see as much as you see now. But trust me, your wise men are wrong."';
  assert.equal(FLAT.passages[7].replace(/[“”]/g, '"'), want);
  assert.ok(!FLAT.passages[7].includes('…'), 'nothing cut');
  assert.equal(FLAT.passages.length, 10, 'still ten passages');
  assert.deepEqual(FLATLAND_BEHOLD_CONTINUATION.map((q) => q.split(' ')[0]), ['I.', 'SPHERE.'], 'the continuation kept as the book sets it');
});

test('the scene shows the passage and its continuation word for word, in order, and every word on screen is the book\'s', () => {
  const book = norm(`${FLAT.passages[7]} ${FLATLAND_BEHOLD_CONTINUATION.map((q) => q.replace(/^(I|SPHERE)\. /, '')).join(' ')}`);
  let from = 0;
  for (const L of BEHOLD.lines) { const at = book.indexOf(norm(L.text), from); assert.ok(at >= from, `in order and verbatim: ${L.text.slice(0, 40)}`); from = at + norm(L.text).length; }
  const said = norm(BEHOLD.lines.map((L) => L.text).join(' '));
  for (const part of FLATLAND_BEHOLD_CONTINUATION) assert.ok(said.includes(norm(part.replace(/^(I|SPHERE)\. /, ''))), 'the whole continuation is in the scene');
  assert.ok(said.endsWith('Then how does it make you more divine?'), 'it ends on the last question');
  assert.ok(said.includes('Behold, I am become as a God.'));
  // The one who sees, then the one who answers, in turn: her lines near her, the dark's in the dark.
  assert.deepEqual(BEHOLD.lines.map((L) => L.voice), ['near', 'near', 'near', 'void', 'void', 'near', 'void', 'void', 'void']);
});

test('no speaker is named anywhere in the scene: who speaks is in how the words look', () => {
  // Everything actually drawn over the whole scene, at both motion settings.
  const drawn: string[] = [];
  for (const reducedMotion of [false, true]) { const ctx = fakeCtx(), st = createBeholdState(); for (let t = 0; t <= BEHOLD.seconds; t += .25) drawBehold(ctx, t, 400, 845, st, { reducedMotion }); for (const q of ctx.log.text) drawn.push(q); }
  const onScreen = drawn.join(''), lines = [...beholdScreenText()];
  assert.ok(onScreen.length > 400, 'the words are drawn');
  for (const label of [/\bSPHERE\b/i, /\bSquare\b/i, /\bWayfarer\b/i, /\bVoid\b/i, /\bTeacher\b/, /^I\.\s/m]) {
    for (const l of lines) assert.doesNotMatch(l, label, `no label ${label} in "${l.slice(0, 30)}"`);
  }
  assert.ok(lines.every((l) => !/^[A-Z][A-Za-z]*\.\s/.test(l)), 'no line begins with a speaker\'s name');
  assert.ok(sceneDefinition(ID).shots.every((q) => !/Wayfarer|Void|Sphere|SPHERE|Square/.test(q.caption)), 'nor do the screen-reader captions name anyone');
  // Two voices, two looks: her face is the game's own, warm; the dark's a serif, cold, tracked letter by letter.
  assert.match(BEHOLD.type.nearFont, /system-ui/); assert.match(BEHOLD.type.voidFont, /serif/); assert.notEqual(BEHOLD.colors.near, BEHOLD.colors.voidInk);
  const ctx = fakeCtx(), st = createBeholdState(); drawBehold(ctx, 31, 400, 845, st, {});
  assert.ok(ctx.log.text.every((q) => q.length === 1), 'the dark\'s words come letter by letter');
  const c2 = fakeCtx(); drawBehold(c2, 22.8, 400, 845, createBeholdState(), {}); assert.ok(c2.log.text.some((q) => q.length > 10), 'hers come a line at a time');
});

test('the green crystal plays the scene in place of the eighth passage, once', () => {
  const s = fresh();
  for (let i = 0; i < 7; i++) { const r = hearTrioCrystal(s, crystal(i)); assert.ok(r.message.includes(FLAT.passages[i])); assert.equal(r.scene, undefined); assert.equal(s.scenes?.pending ?? null, null); }
  const c7 = crystal(7), r = hearTrioCrystal(s, c7);
  assert.equal(r.scene, ID); assert.equal(r.index, 7); assert.ok(!r.message.includes('Behold'), 'the plain recitation gives way to the scene'); assert.ok(r.message.includes(TRIO_TEXT.scene.line));
  assert.equal(s.scenes.pending.sceneId, ID, 'queued'); assert.equal(s.infiniteTrio.heard.flatland, 8, 'and the passage is heard (kept in the Tome)');
  assert.equal(hearTrioCrystal(s, c7).message, TRIO_TEXT.quiet, 'the same crystal says nothing more this meeting');
  assert.equal(commitScene(s, ID), true); assert.equal(commitScene(s, ID), false, 'witnessed once');
  assert.deepEqual(sceneFinalState(s, ID), { witnessed: true, fact: true });
  for (let i = 8; i < 10; i++) { const q = hearTrioCrystal(s, crystal(i)); assert.equal(q.scene, undefined); assert.ok(q.message.includes(FLAT.passages[i])); }
  assert.equal(s.scenes.pending, null, 'nothing else queued');
  // While another scene is pending it waits its turn, then plays.
  const w = fresh('WAIT'); hearTo(w, 7); queueScene(w, 'rift-arrival'); const r2 = hearTrioCrystal(w, crystal(99));
  assert.equal(r2.scene, ID); assert.deepEqual(w.scenes.waiting, [ID]); commitScene(w, 'rift-arrival'); assert.equal(w.scenes.pending.sceneId, ID);
  // A save survives the round trip with the scene pending or witnessed.
  const m = migrateSave(JSON.parse(JSON.stringify(w))); assert.equal(m.scenes.pending.sceneId, ID); assert.equal(m.version, 14);
});

test('skip: tapping (or the button) finishes it, which commits it; a drawn story uses the same runtime as the pixel ones', () => {
  const main = src('src/main.ts');
  assert.match(main, /\$\("#storyScene"\)\.onclick=\(\)=>\{if\(!sceneRuntime\.active\)return;if\(!sceneRuntime\.revealSkip\)\{sceneRuntime\.revealSkip=true;showSceneShot\(\)\}else finishScene\(\)\};\$\("#sceneSkip"\)\.onclick=e=>\{e\.stopPropagation\(\);finishScene\(\)\}/);
  assert.match(main, /function finishScene\(\)\{const replay=sceneRuntime\.plan\?\.replay,id=sceneRuntime\.active;if\(!replay\)commitScene\(save,id\);pixelSceneStop\(\)/);
  assert.match(main, /if\(!sceneRuntime\.pixel&&hasDrawnStory\(plan\)\)sceneRuntime\.pixel=pixelSceneStart\(\)/);
  assert.match(main, /painter:drawn\?createDrawnPainter\(canvas,sceneRuntime\.plan,\{reducedMotion\}\)/);
  const s = fresh(); hearTo(s, 8); assert.equal(s.scenes.pending.sceneId, ID);
  const plan = scenePlaybackPlan(s, ID, { quality: 'high' }); assert.ok(hasDrawnStory(plan) && !hasPixelStory(plan));
  assert.equal(plan.shots.length, BEHOLD.shots.length); assert.equal(plan.skippable, true);
  commitScene(s, ID); // what skipping does
  assert.equal(scenePlaybackPlan(s, ID, { quality: 'high' }), null, 'not played again by itself');
  assert.equal(s.scenes.pending, null);
});

test('replay from the Reciter\'s Tome (and the Chronicle), recording nothing', () => {
  const s = fresh(); hearTo(s, 7);
  assert.equal(trioTomeBook(s).works.find((w) => w.id === 'flatland').scene, null, 'not before its passage');
  hearTo(s, 1); commitScene(s, ID);
  const w = trioTomeBook(s).works.find((q) => q.id === 'flatland'); assert.deepEqual(w.scene, { id: ID, title: BEHOLD.title });
  assert.ok(w.lines[7].includes('Behold, I am become as a God'), 'the Tome keeps the words');
  assert.match(src('src/menu-journal.ts'), /if\(w\.scene\)\{const sb=uiButton\(`Watch again · \$\{w\.scene\.title\}`,\(\)=>\{journal\.close\(\);startScene\(w\.scene\.id,\{replay:true\}\)\}\)/);
  const facts = JSON.stringify(s.narrative.facts), plan = scenePlaybackPlan(s, ID, { replay: true });
  assert.ok(plan && plan.replay && plan.startShot === 0);
  assert.equal(JSON.stringify(s.narrative.facts), facts);
  assert.ok(replayableScenes(s).some((q) => q.id === ID), 'the Chronicle lists it'); assert.equal(storyMenuTitle(ID), 'Omnividence');
  // A journey that heard the passage before the scene existed (no scene state) can still watch it from the Tome.
  const old = fresh('OLD'); old.infiniteTrio = { v: 1, heard: { flatland: 9 } };
  assert.equal(trioTomeBook(old).works[0].scene.id, ID); assert.ok(scenePlaybackPlan(old, ID, { replay: true }));
});

test('pause and resume mid-scene: the painter has no clock of its own; the runtime holds the shot clock and resumes at the shot', () => {
  const main = src('src/main.ts');
  assert.match(main, /if\(gap>250\|\|pausePanel\.open\)sceneRuntime\.started\+=gap/, 'the shot clock holds while paused or backgrounded');
  const canvas = fakeCanvas(), plan = scenePlaybackPlan(fresh(), ID, { replay: true }), p = createDrawnPainter(canvas, plan);
  const ctx = canvas.getContext();
  assert.equal(p.draw(20), true); const n = ctx.log.frameCalls;
  for (let k = 0; k < 50; k++) assert.equal(p.draw(20), false, 'a held clock draws nothing new'); assert.equal(ctx.log.frameCalls, n);
  assert.equal(p.draw(20 + 1 / 30), true, 'and it carries on from where it was');
  // Two painters given the same time paint the same frame (nothing depends on wall time).
  const a = fakeCanvas(), b = fakeCanvas(), pa = createDrawnPainter(a, plan), pb = createDrawnPainter(b, plan);
  for (const t of [3, 13.4, 15.53, 31, 47]) { pa.draw(t); pb.draw(t); } assert.deepEqual(a.getContext().log.text, b.getContext().log.text); assert.deepEqual(a.getContext().log.calls, b.getContext().log.calls);
  // Closed mid-scene: a reload resumes at the shot it was in.
  const s = fresh(); hearTo(s, 8); s.scenes.pending.shot = 6; s.scenes.pending.elapsed = 1800;
  const m = migrateSave(JSON.parse(JSON.stringify(s))), rec = recoverInterruptedScene(m); assert.equal(rec.shot, 6); assert.equal(rec.elapsed, 0);
  const rp = scenePlaybackPlan(m, ID, { quality: 'high' }), want = BEHOLD.shots.slice(0, 6).reduce((q, x) => q + x.ms / 1000, 0);
  assert.equal(rp.startShot, 6); assert.ok(Math.abs(createDrawnPainter(fakeCanvas(), rp).shotStart(6) - want) < 1e-9);
  assert.ok(Math.abs(BEHOLD.start.wrong - want) < 1e-9, 'shot starts are the timeline\'s');
});

test('reduced motion: no flash frames, no tears, no streaks, the same pace and every word', () => {
  for (let t = 0; t <= BEHOLD.seconds; t += 1 / 60) assert.equal(beholdFlash(t, true), 0);
  const ctx = fakeCtx(), st = createBeholdState(); let stages = new Set();
  for (let t = 0; t <= BEHOLD.seconds; t += 1 / BEHOLD.reducedFps) { assert.equal(drawBehold(ctx, t, 400, 845, st, { reducedMotion: true }), 0); stages.add(beholdStage(t, true)); }
  assert.ok(!ctx.log.fullFills.some(([c]) => c === BEHOLD.colors.flash), 'no white frame is ever drawn');
  assert.equal(ctx.log.calls.drawImage || 0, 0, 'no tears');
  assert.ok(stages.has('mix'), 'the world gives way to the dark by a crossfade, not a cut');
  // Between any two frames 1/15 s apart the screen never jumps: the darkening of the dips and fades moves slowly.
  for (let t = 0; t < BEHOLD.seconds; t += .05) { const a = beholdStage(t, true), b = beholdStage(t + .05, true); assert.ok(!(a === 'world' && b === 'void'), `no hard cut at ${t}`); }
  const normal = scenePlaybackPlan(fresh(), ID, { replay: true }), reduced = scenePlaybackPlan(fresh(), ID, { replay: true, reduceMotion: true });
  assert.deepEqual(reduced.shots.map((q) => q.duration), normal.shots.map((q) => q.duration), 'the words keep their time');
  const p = createDrawnPainter(fakeCanvas(), reduced, { reducedMotion: true }); assert.equal(p.total, BEHOLD.seconds);
});

test('normal motion: at most three brief white frames, never more than two in a second, each under an eighth of a second', () => {
  const onsets = []; let prev = 0, longest = 0, run = 0;
  for (let t = 0; t <= BEHOLD.seconds; t += 1 / 240) { const f = beholdFlash(t, false); if (f > 0 && prev === 0) onsets.push(t); run = f > 0 ? run + 1 / 240 : 0; longest = Math.max(longest, run); prev = f; assert.ok(f < .9); }
  assert.equal(onsets.length, 3); assert.ok(longest <= .125, `longest ${longest}`);
  for (let i = 0; i < onsets.length; i++) assert.ok(onsets.filter((o) => o >= onsets[i] && o < onsets[i] + 1).length <= 2, 'at most two in any second');
  // The painter draws them (at its 30 frames a second) and the cut intercuts her with the ascent.
  const ctx = fakeCtx(), st = createBeholdState(); let white = 0, runs = 0, was = false;
  for (let k = 0; k <= BEHOLD.seconds * BEHOLD.fps; k++) { const before = ctx.log.fullFills.length; drawBehold(ctx, k / BEHOLD.fps, 400, 845, st, {}); const is = ctx.log.fullFills.slice(before).some(([c]) => c === BEHOLD.colors.flash); if (is) white++; if (is && !was) runs++; was = is; }
  assert.equal(runs, 3, 'three flashes drawn'); assert.ok(white <= 12, `${white} frames (of ${Math.round(BEHOLD.seconds * BEHOLD.fps)}) with white in them, each fading out`);
  const seq = []; for (let t = BEHOLD.start.behold; t < BEHOLD.start.wise; t += .05) { const s = beholdStage(t); if (seq[seq.length - 1] !== s) seq.push(s); }
  assert.deepEqual(seq, ['world', 'void', 'world', 'void', 'world', 'void'], 'a glimpse of her, then the cut back and forth');
});

test('phone budget: gradients made once, text laid out once per size, bounded drawing per frame', () => {
  const ctx = fakeCtx(), st = createBeholdState();
  drawBehold(ctx, 0, 400, 845, st, {});
  const grads = (ctx.log.calls.createRadialGradient || 0) + (ctx.log.calls.createLinearGradient || 0), measured = ctx.log.calls.measureText;
  let most = 0;
  for (let k = 1; k <= BEHOLD.seconds * BEHOLD.fps; k++) { ctx.log.frameCalls = 0; drawBehold(ctx, k / BEHOLD.fps, 400, 845, st, {}); most = Math.max(most, ctx.log.frameCalls); }
  assert.equal((ctx.log.calls.createRadialGradient || 0) + (ctx.log.calls.createLinearGradient || 0), grads, 'no gradient made after the first frame');
  assert.equal(ctx.log.calls.measureText, measured, 'no text measured after the first frame');
  assert.ok(most < 6000, `at most ${most} canvas calls a frame`);
  drawBehold(ctx, 10, 800, 1690, st, {}); assert.ok(ctx.log.calls.measureText > measured, 'a new size lays the words out again');
  assert.equal((ctx.log.calls.createRadialGradient || 0) + (ctx.log.calls.createLinearGradient || 0), grads, 'but keeps its gradients');
  assert.match(src('src/trio-behold.ts'), /No DOM at import|no DOM at import/);
  assert.doesNotMatch(src('src/trio-behold.ts'), /Math\.random|performance\.now|Date\.now|requestAnimationFrame|setTimeout/);
});

test('a drawn story stays out of the pixel catalogue and is wired into the build', () => {
  assert.ok(!Object.hasOwn(SCENE_DEFINITIONS, ID) && Object.hasOwn(DRAWN_SCENE_DEFINITIONS, ID));
  const d = sceneDefinition(ID); assert.equal(d.drawn, 'behold'); assert.ok(DRAWN_STORIES[d.drawn]); assert.equal(d.replay, true); assert.equal(d.skippable, true);
  assert.equal(sceneDefinition('toString'), null);
  const secs = d.shots.reduce((q, x) => q + x.duration, 0) / 1000; assert.equal(secs, BEHOLD.seconds); assert.ok(secs >= 35 && secs <= 66, `${secs} s`);
  for (const f of ['scripts/build.mjs', 'sw.js', 'proving-ground/sw.js']) assert.match(src(f), /trio-behold/, f);
});
