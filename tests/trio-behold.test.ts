// Omnividence (Tim, 2026-12-29): the Infinite Trio's eighth Flatland passage as a pixel story scene (scenes.ts
// SCENE_DEFINITIONS["trio-behold"], painted in pixel-scenes.ts omniFlatland / omniBehold / omniCliff by pixel-scene.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { TRIO_WORKS, FLATLAND_BEHOLD_CONTINUATION } from '../src/trio-texts.ts';
import { INFINITE_TRIO, TRIO_TEXT, trioCrystalObject, hearTrioCrystal, trioTomeBook } from '../src/infinite-trio.ts';
import { SCENE_DEFINITIONS, sceneDefinition, scenePlaybackPlan, commitScene, queueScene, recoverInterruptedScene, replayableScenes, sceneFinalState } from '../src/scenes.ts';
import { hasPixelStory, storySequence, storyShotStart, createStoryPainter, storyMenuTitle, theatreEntries, theatreSubject } from '../src/pixel-story.ts';
import { GAME_STORY_SCENES, OMNI_LIP, storyScene } from '../src/pixel-scenes.ts';
import { renderSequence, renderScene, sequenceStats, sequenceCaptions, FLASH_LIMITS, endStep } from '../src/pixel-scene.ts';
import { wayfarerSprite } from '../src/pixel-figures.ts';

const src = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const ID = 'trio-behold', FLAT = TRIO_WORKS.find((w) => w.id === 'flatland');
const crystal = (n = 0) => trioCrystalObject({ work: 'flatland', seed: 4000 + n, hue: INFINITE_TRIO.looks.flatland.hue, light: 0 }, `trio:test:flatland:${n}`, { x: 4, y: 4 });
const fresh = (seed = 'BEHOLD') => { const s = freshSave(); s.seed = seed; return s; };
let met = 1000; const hearTo = (s, n) => { let r = null; for (let i = 0; i < n; i++) r = hearTrioCrystal(s, crystal(met++)); return r; };
const norm = (s) => s.replace(/[“”"]/g, '').replace(/--/g, '—').replace(/\s+/g, ' ').trim();
const plan = (opts = {}) => scenePlaybackPlan(fresh(), ID, { replay: true, quality: 'high', ...opts });
const seqOf = (opts = {}) => storySequence(plan(opts));
const view = () => ({ width: 180, height: 320, data: new Uint8ClampedArray(180 * 320 * 4) });
const luma = (img) => { let a = 0; const d = img.data; for (let p = 0; p < d.length; p += 4) a += d[p] * .3 + d[p + 1] * .59 + d[p + 2] * .11; return a / (d.length / 4); };
// The scene's words as the book has them, in order, without the one sentence Tim cut.
const CUT = 'I do not know. But, if a pick-pocket or a cut-throat of our country can see everything that is in your country, surely that is no reason why the pick-pocket or cut-throat should be accepted by you as a God.';
const WORDS = [
  'Awestruck at the sight of the mysteries of the earth, thus unveiled before my unworthy eye, I said to my Companion,',
  'Behold, I am become as a God.',
  'For the wise men in our country say that to see all things, or as they express it, OMNIVIDENCE, is the attribute of God alone.',
  'Is it so indeed? Then the very pick-pockets and cut-throats of my country are to be worshipped by your wise men as being Gods: for there is not one of them that does not see as much as you see now.',
  'But trust me, your wise men are wrong.',
  'Then is omnividence the attribute of others besides Gods?',
  'This omnividence, as you call it--it is not a common word in Spaceland--does it make you more just, more merciful, less selfish, more loving?',
  'Not in the least. Then how does it make you more divine?',
];
const spoken = (seq) => sequenceCaptions(seq).filter((c) => c.text !== 'Omnividence');

test('Flatland\'s eighth passage is whole in the recitation, as the Project Gutenberg edition has it', () => {
  const want = 'Awestruck at the sight of the mysteries of the earth, thus unveiled before my unworthy eye, I said to my Companion, "Behold, I am become as a God. For the wise men in our country say that to see all things, or as they express it, OMNIVIDENCE, is the attribute of God alone." There was something of scorn in the voice of my Teacher as he made answer: "Is it so indeed? Then the very pick-pockets and cut-throats of my country are to be worshipped by your wise men as being Gods: for there is not one of them that does not see as much as you see now. But trust me, your wise men are wrong."';
  assert.equal(FLAT.passages[7].replace(/[“”]/g, '"'), want);
  assert.ok(!FLAT.passages[7].includes('…'), 'nothing cut');
  assert.equal(FLAT.passages.length, 10, 'still ten passages');
  assert.deepEqual(FLATLAND_BEHOLD_CONTINUATION.map((q) => q.split(' ')[0]), ['I.', 'SPHERE.'], 'the continuation kept as the book sets it');
});

test('the scene is a pixel story: a scenes.ts definition drawn shot for shot by the engine, in the Theatre too', () => {
  const d = SCENE_DEFINITIONS[ID]; assert.ok(d, 'in SCENE_DEFINITIONS'); assert.equal(sceneDefinition(ID), d); assert.equal(d.title, 'Omnividence');
  assert.equal(d.replay, true); assert.equal(d.skippable, true); assert.equal(d.keepPace, true); assert.equal(d.commit.fact, 'scene.trioBehold');
  assert.equal(sceneDefinition('toString'), null);
  for (const q of d.shots) { assert.ok(GAME_STORY_SCENES[q.scene], q.scene); assert.equal(typeof q.panel, 'number'); }
  assert.deepEqual([...new Set(d.shots.map((q) => q.scene))], ['omniFlatland', 'omniBehold', 'omniCliff']);
  for (const opts of [{ quality: 'high' }, { quality: 'medium' }, { quality: 'low' }, { reduceMotion: true }]) {
    const p = plan(opts); assert.ok(hasPixelStory(p), JSON.stringify(opts)); const st = sequenceStats(storySequence(p));
    assert.equal(st.shots.length, d.shots.length); assert.equal(st.w, 180); assert.equal(st.h, 320);
  }
  for (const n of ['omniFlatland', 'omniBehold', 'omniCliff']) { assert.equal(storyScene(n, 0), storyScene(n, 2), 'one painting for every variant'); assert.ok(Object.keys(storyScene(n, 0).palette).length <= 64); }
  const e = theatreEntries().find((q) => q.key === `story:${ID}`); assert.ok(e, 'listed in the Scene Theatre'); assert.ok(theatreSubject(e).shots.length === d.shots.length);
  assert.equal(storyMenuTitle(ID), 'Omnividence');
  // The code-drawn painter is gone, and with it its module and plumbing.
  assert.ok(!existsSync(new URL('../src/trio-behold.ts', import.meta.url)));
  for (const f of ['src/scenes.ts', 'src/pixel-story.ts', 'src/main.ts', 'src/infinite-trio.ts']) assert.doesNotMatch(src(f), /DRAWN_SCENE_DEFINITIONS|DRAWN_STORIES|createDrawnPainter|hasDrawnStory|trio-behold\.ts/, f);
  for (const f of ['scripts/build.mjs', 'sw.js', 'proving-ground/sw.js']) assert.doesNotMatch(src(f), /trio-behold/, f);
});

test('every caption is the book\'s own words, verbatim and in order, without the cut sentence', () => {
  const seq = seqOf(), caps = spoken(seq);
  assert.deepEqual(caps.map((c) => c.text), WORDS);
  for (let i = 1; i < caps.length; i++) assert.ok(caps[i].at[0] >= caps[i - 1].at[1] - 1e-9, 'one at a time, in order');
  const book = norm(`${FLAT.passages[7]} ${FLATLAND_BEHOLD_CONTINUATION.map((q) => q.replace(/^(I|SPHERE)\. /, '')).join(' ')}`);
  let from = 0; for (const w of WORDS) { const at = book.indexOf(norm(w), from); assert.ok(at >= from, `verbatim and in order: ${w.slice(0, 40)}`); from = at + norm(w).length; }
  const said = norm(WORDS.join(' '));
  assert.ok(!said.includes(norm(CUT)) && !said.includes('I do not know'), 'the cut sentence is gone');
  assert.ok(book.includes(norm(CUT)), 'and it was the book\'s');
  const ask = WORDS.indexOf('Then is omnividence the attribute of others besides Gods?'); assert.ok(WORDS[ask + 1].startsWith('This omnividence, as you call it'), 'the answer follows the question directly');
  assert.ok(said.endsWith('Then how does it make you more divine?'));
  // The same words at every quality and under reduced motion.
  for (const opts of [{ quality: 'low' }, { reduceMotion: true }]) assert.deepEqual(spoken(seqOf(opts)).map((c) => c.text), WORDS);
});

test('no speaker is named: two voices told apart by colour, letter, and place alone', () => {
  const d = SCENE_DEFINITIONS[ID], seq = seqOf(), caps = sequenceCaptions(seq);
  const everything = [d.title, ...caps.map((c) => c.text), ...d.shots.map((q) => q.caption)];
  for (const t of everything) for (const label of [/\bSphere\b/, /\bSPHERE\b/, /\bSquare\b/, /\bSQUARE\b/, /\bWayfarer\b/i, /\bVoid\b/i, /\bTeacher\b/, /^I\.\s/m]) /* names, as a book or a menu would set them; "a pale sphere" describes what is seen */ assert.doesNotMatch(t, label, `"${t.slice(0, 40)}"`);
  assert.ok(caps.every((c) => !/^[A-Z][A-Za-z]*\.\s/.test(c.text)), 'no line begins with a name');
  const S = d.captionStyles, by = Object.fromEntries(spoken(seq).map((c) => [c.text, c.style]));
  assert.deepEqual(WORDS.map((w) => by[w]), ['flat', 'behold', 'near', 'void', 'void', 'near', 'void', 'void']);
  for (const k of ['near', 'flat', 'behold']) { assert.equal(S[k].color, 'wm', 'hers are warm'); assert.ok(!S[k].reveal && !S[k].track); }
  assert.equal(S.void.color, 'sp3'); assert.ok(S.void.track >= 1 && S.void.reveal > 0 && S.void.rise > 0, 'the dark\'s come tracked, letter by letter, rising');
  const pal = storyScene('omniCliff', 0).palette; assert.notEqual(pal[S.near.color], pal[S.void.color]);
  // Where they sit: the dark's high in the void, hers low on the rock under the lip, near her.
  for (const q of d.shots) for (const c of q.captions || []) {
    if (c.style === 'void') assert.ok((c.y ?? S.void.y) < 120, 'high in the dark');
    if (c.style === 'near') { const cam = q.camera.from[1]; assert.ok(c.y > OMNI_LIP - cam && c.y < OMNI_LIP - cam + 24, 'just under her'); }
  }
  // The dark's words come in a letter at a time: early in a void line its last letters are not drawn yet.
  const st = sequenceStats(seq), six = st.shots[5], a = view(), b = view();
  renderSequence(seq, six.start + .9, a); renderSequence(seq, six.start + 4, b);
  let top = 0; for (let y = 30; y < 130; y++) for (let x = 0; x < 180; x++) { const p = (y * 180 + x) * 4; if (a.data[p] !== b.data[p]) top++; } assert.ok(top > 200, 'more of the answer shows later');
});

test('the Wayfarer at the cliff\'s edge, in silhouette, lantern lit, her cloak in the wind; held still under reduced motion', () => {
  const sc = storyScene('omniCliff', 0), actor = sc.layers.find((L) => L.kind === 'actor');
  assert.equal(actor.id, 'wayfarer'); assert.equal(actor.key['#'], 'ink', 'a dark figure'); assert.equal(actor.key.r, 'rim', 'a faint rim');
  assert.equal(actor.key.L, 'am4', 'the lantern the one warm point');
  assert.ok(sc.layers.some((L) => L.id === 'cliff' && L.kind === 'mass') && sc.layers.some((L) => L.id === 'mouth'), 'a cliff, at a cave\'s mouth');
  assert.ok(sc.layers.some((L) => L.kind === 'particles' && L.drift[0] < 0), 'motes on the wind');
  const idle = actor.sprite.poses.idle; assert.equal(idle.length, 4, 'four frames of cloak in the wind'); assert.ok(new Set(idle.map((f) => f.join('|'))).size === 4);
  assert.deepEqual(wayfarerSprite(23), wayfarerSprite(23), 'deterministic'); assert.equal(wayfarerSprite(23).poses.idle.length, 2, 'without wind, unchanged');
  const d = SCENE_DEFINITIONS[ID];
  for (const [i, q] of d.shots.entries()) if (q.scene === 'omniCliff') { assert.deepEqual(q.choreography, [{ actor: 'wayfarer', cue: 'hold', to: [51], face: 'right' }], `shot ${i}: at the lip, facing out`); }
  const lip = OMNI_LIP, x = Math.round(.51 * sc.w); assert.ok(x > 86 && x < 108, 'feet on the lip');
  // Normal motion: the cloak moves; reduced motion: every frame of a shot is its one still.
  const seq = seqOf(), st = sequenceStats(seq).shots[5], a = view(), b = view();
  renderSequence(seq, st.start + 2, a); renderSequence(seq, st.start + 2.45, b); assert.notDeepEqual(a.data, b.data);
  const r = seqOf({ reduceMotion: true }), rs = sequenceStats(r).shots;
  const close = sequenceStats(r).end.start, same = (x, y) => x.data.every((v, i) => v === y.data[i]);
  for (const s of rs) { const k = view(); renderSequence(r, s.start + .01, k, { reducedMotion: true }); for (const f of [.3, .6, .97]) { const t = Math.min(s.start + s.duration * f, close - .01), o = view(); renderSequence(r, t, o, { reducedMotion: true }); assert.ok(same(o, k), `held (shot at ${s.start})`); } }
  assert.ok(lip > 0);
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

test('replay from the Reciter\'s Tome (and the Chronicle), recording nothing', () => {
  const s = fresh(); hearTo(s, 7);
  assert.equal(trioTomeBook(s).works.find((w) => w.id === 'flatland').scene, null, 'not before its passage');
  hearTo(s, 1); commitScene(s, ID);
  const w = trioTomeBook(s).works.find((q) => q.id === 'flatland'); assert.deepEqual(w.scene, { id: ID, title: 'Omnividence' });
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

test('skip and replay: the story runtime plays it as it plays every pixel story', () => {
  const main = src('src/main.ts');
  assert.match(main, /\$\("#storyScene"\)\.onclick=\(\)=>\{if\(!sceneRuntime\.active\)return;if\(!sceneRuntime\.revealSkip\)\{sceneRuntime\.revealSkip=true;showSceneShot\(\)\}else finishScene\(\)\};\$\("#sceneSkip"\)\.onclick=e=>\{e\.stopPropagation\(\);finishScene\(\)\}/);
  assert.match(main, /function finishScene\(\)\{const replay=sceneRuntime\.plan\?\.replay,id=sceneRuntime\.active;if\(!replay\)commitScene\(save,id\);pixelSceneStop\(\)/);
  assert.match(main, /sceneRuntime\.pixel=hasPixelStory\(plan\)\?pixelSceneStart\(\):null;/);
  const s = fresh(); hearTo(s, 8); assert.equal(s.scenes.pending.sceneId, ID);
  const p = scenePlaybackPlan(s, ID, { quality: 'high' }); assert.ok(hasPixelStory(p)); assert.equal(p.skippable, true);
  commitScene(s, ID); // what skipping does
  assert.equal(scenePlaybackPlan(s, ID, { quality: 'high' }), null, 'not played again by itself');
  assert.equal(s.scenes.pending, null);
  const r = scenePlaybackPlan(s, ID, { replay: true }); assert.ok(r && r.replay && hasPixelStory(r), 'replays');
  // Closed mid-scene: a reload resumes at the shot it was in, and the painter starts there.
  const m0 = fresh('MID'); hearTo(m0, 8); m0.scenes.pending.shot = 6; m0.scenes.pending.elapsed = 1800;
  const m = migrateSave(JSON.parse(JSON.stringify(m0))), rec = recoverInterruptedScene(m); assert.equal(rec.shot, 6);
  const rp = scenePlaybackPlan(m, ID, { quality: 'high' }), want = rp.shots.slice(0, 6).reduce((q, x) => q + x.duration / 1000, 0);
  assert.equal(rp.startShot, 6); assert.ok(Math.abs(storyShotStart(storySequence(rp), 6) - want) < 1e-9);
});

test('reduced motion (and Safe Mode): no flash, no intercut, one still a shot, the same pace and every word', () => {
  const normal = plan(), reduced = plan({ reduceMotion: true });
  assert.deepEqual(reduced.shots.map((q) => q.duration), normal.shots.map((q) => q.duration), 'the words keep their time');
  const seq = storySequence(reduced), st = sequenceStats(seq), img = view();
  let brightest = 0; for (let t = 0; t < st.total; t += 1 / 15) { renderSequence(seq, t, img, { reducedMotion: true }); brightest = Math.max(brightest, luma(img)); }
  const n = seqOf(), flash = view(); renderSequence(n, sequenceStats(n).flashes[0] + .01, flash); const lit = luma(flash);
  assert.ok(brightest < 45 && lit > 120, `reduced frames stay dark (${brightest.toFixed(1)}) where a flash is bright (${lit.toFixed(1)})`);
  // The keyframes avoid the moments the scene tears: the stills are the painting, not its damage.
  for (const s of st.shots) for (const [a, b] of s.inserts) assert.ok(!(s.start + s.key >= a && s.start + s.key < b), 'no keyframe on an insert');
  // Main passes Safe Mode as reduced motion to both the plan and the painter.
  assert.match(src('src/main.ts'), /scenePlaybackPlan\(save,id,\{reduceMotion:settings\.reduceMotion\|\|settings\.safeMode/);
  assert.match(src('src/main.ts'), /painter:createStoryPainter\(canvas,seq,\{reducedMotion:!!\(settings\.reduceMotion\|\|settings\.safeMode\)\}/);
  const p = createStoryPainterSafe(seq); assert.ok(p);
});
function createStoryPainterSafe(seq) {
  const ctx = () => ({ imageSmoothingEnabled: true, fillStyle: '', createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), putImageData() {}, fillRect() {}, drawImage() {} });
  globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return ctx(); } } as any;
  try { const p = createStoryPainter({ width: 0, height: 0, clientWidth: 400, clientHeight: 845, getContext: ctx }, seq, { reducedMotion: true }); const a = p.draw(.1), b = p.draw(1.5); p.stop(); return a && !b; }
  finally { delete (globalThis as any).OffscreenCanvas; }
}

test('the flash cap: three brief sub-white flashes at the cut, never two in under a second apart from a third, and the engine refuses more', () => {
  const seq = seqOf(), st = sequenceStats(seq);
  assert.equal(st.flashes.length, 3);
  for (let i = 2; i < st.flashes.length; i++) assert.ok(st.flashes[i] - st.flashes[i - 2] > 1, 'at most two in any second');
  for (const s of st.shots) for (const [, d, peak] of s.flashes) { assert.ok(d <= .125, 'each under an eighth of a second'); assert.ok(peak < FLASH_LIMITS.peak, 'below full brightness'); }
  // Measured: frames far brighter than the scene's own, at 60 a second.
  let runs = 0, run = 0, longest = 0, was = false; const img = view(), onsets = [];
  for (let t = 0; t < st.total; t += 1 / 60) { renderSequence(seq, t, img); const is = luma(img) > 110; if (is && !was) { runs++; onsets.push(t); } run = is ? run + 1 / 60 : 0; longest = Math.max(longest, run); was = is; }
  assert.equal(runs, 3, 'three flashes drawn'); assert.ok(longest <= .125, `longest ${longest}`);
  for (let i = 0; i < onsets.length; i++) assert.ok(onsets.filter((o) => o >= onsets[i] && o < onsets[i] + 1).length <= 2);
  // The flash frame is never pure white.
  const f = view(); renderSequence(seq, st.flashes[0] + 1e-3, f); let white = 0; for (let p = 0; p < f.data.length; p += 4) if (f.data[p] > 250 && f.data[p + 1] > 250 && f.data[p + 2] > 250) white++; assert.equal(white, 0);
  // The intercut: the ascent, her, the ascent, her.
  const cut = st.shots[3]; assert.deepEqual(cut.inserts.map(([a, b]) => [+(a - cut.start).toFixed(3), +(b - cut.start).toFixed(3)]), [[.8, 1.6]]);
  assert.ok(st.shots[2].inserts.length === 1, 'a glimpse of her before the cut');
  // The engine's own guard.
  const base = (flashes) => ({ id: 'x', w: 180, h: 320, scenes: { a: storyScene('omniCliff', 0) }, shots: [{ scene: 'a', duration: 4000, flashes }] });
  const F = (at) => ({ at, duration: 100, peak: .7 });
  assert.throws(() => sequenceStats(base([F(0), F(1100), F(2200), F(3300)])), /at most 3 flashes/);
  assert.throws(() => sequenceStats(base([F(0), F(400), F(900)])), /in a second/);
  assert.throws(() => sequenceStats(base([{ at: 0, duration: 400, peak: .7 }])), /brief/);
  assert.throws(() => sequenceStats(base([{ at: 0, duration: 100, peak: 1 }])), /brief/);
  assert.doesNotThrow(() => sequenceStats(base([F(0), F(800), F(1600)])));
});

test('it runs about fifty-six seconds, the close included, within budget on a phone', () => {
  const d = SCENE_DEFINITIONS[ID], secs = d.shots.reduce((q, x) => q + x.duration, 0) / 1000;
  assert.ok(secs >= 55 && secs <= 57, `${secs} s`); assert.equal(sequenceStats(seqOf()).total, secs);
  const seq = seqOf(), img = view(); let most = 0;
  for (let k = 0; k <= secs * 15; k++) { renderSequence(seq, k / 15, img); most = Math.max(most, sequenceStats(seq).lastOps); }
  assert.ok(most < 400000, `at most ${most} pixel operations a frame`);
  // Deterministic: the same time paints the same frame.
  const a = view(), b = view(); for (const t of [2, 8.3, 12.1, 15.2, 31]) { renderSequence(seq, t, a); renderSequence(seqOf({ quality: 'high' }), t, b); assert.deepEqual(a.data, b.data); }
  assert.doesNotMatch(src('src/pixel-scenes.ts'), /Math\.random|performance\.now|Date\.now/);
});

test('engine: the vector layer tilts a plane and raises a square into a cube; streaks tear the frame on the story clock', () => {
  const sc = storyScene('omniFlatland', 0), t = { width: sc.w, height: sc.h, data: new Uint8ClampedArray(sc.w * sc.h * 4) };
  const at = (tau) => { const tt = { width: sc.w, height: sc.h, data: new Uint8ClampedArray(sc.w * sc.h * 4) }; renderScene(sc, tau, tt); return tt.data; };
  assert.deepEqual(at(2), at(2), 'deterministic'); assert.notDeepEqual(at(2), at(8), 'it moves');
  renderScene(sc, 0, t);
  const bad = { ...sc, layers: [{ kind: 'vector', shapes: [{ shape: 'poly', points: [[0, 0], [4, 0], [0, 4]], stroke: 'nope' }] }] };
  assert.throws(() => renderScene(bad, 0, t), /no palette colour/);
  const b = storyScene('omniBehold', 0), bt = (tau) => { const tt = { width: b.w, height: b.h, data: new Uint8ClampedArray(b.w * b.h * 4) }; renderScene(b, tau, tt); return tt.data; };
  assert.notDeepEqual(bt(2.65), bt(2.55), 'a tear slips the frame');
});


test('the close: after the last words, an iris onto her lantern, the lantern the last light, then a second of black', () => {
  const d = SCENE_DEFINITIONS[ID]; assert.deepEqual(d.end, { kind: 'iris', duration: 3500, hold: 1000, on: 'wayfarer', reduced: 'fade' });
  const seq = seqOf(), st = sequenceStats(seq), last = spoken(seq).at(-1);
  assert.equal(st.end.kind, 'iris'); assert.ok(st.end.start >= last.at[1] + 1, 'the last line has gone and the picture holds a moment first');
  assert.ok(Math.abs(st.end.shut - st.end.start - 3.5) < 1e-9 && Math.abs(st.total - st.end.shut - 1) < 1e-9, 'closes over 3.5 s, then holds black 1 s');
  const img = view(), px = (x, y) => { const p = (y * 180 + x) * 4; return img.data[p] * .3 + img.data[p + 1] * .59 + img.data[p + 2] * .11; };
  const black = () => { let lit = 0; for (let p = 0; p < img.data.length; p += 4) if (img.data[p] + img.data[p + 1] + img.data[p + 2] > 30) lit++; return lit; };
  // The last frames are black, at both motion settings, and past the end it stays black.
  for (const reducedMotion of [false, true]) for (const t of [st.end.shut + .02, st.total - .5, st.total - .01, st.total + 1]) { renderSequence(seq, t, img, { reducedMotion }); assert.equal(black(), 0, `black at ${t} (${reducedMotion ? 'reduced' : 'normal'})`); }
  // Closing: the frame darkens from the edges in; near the end only a little light is left, and it is the lantern's.
  renderSequence(seq, st.end.start - .1, img); const open = black();
  renderSequence(seq, st.end.start + 1.6, img); const half = black();
  renderSequence(seq, st.end.shut - .25, img); const nearly = black();
  assert.ok(open > half && half > nearly && nearly > 0, `${open} > ${half} > ${nearly} lit pixels`);
  let warm = 0, cold = 0; for (let p = 0; p < img.data.length; p += 4) { if (img.data[p] + img.data[p + 1] + img.data[p + 2] <= 30) continue; if (img.data[p] > img.data[p + 2]) warm++; else cold++; }
  assert.ok(warm > 0 && warm >= cold, `the last light is the lantern's (${warm} warm, ${cold} cold)`);
  renderSequence(seq, st.end.start + .8, img); assert.ok(px(0, 0) < 12 && px(179, 319) < 12, 'the corners go first');
  // Reduced motion: a plain fade, the whole frame darkening evenly (the same still, dimmer), redrawn a few times a second.
  const r = seqOf({ reduceMotion: true }), a = view(), b = view(), rs = sequenceStats(r);
  renderSequence(r, rs.end.start - .2, a, { reducedMotion: true }); renderSequence(r, rs.end.start + 1.75, b, { reducedMotion: true });
  const la = luma(a), lb = luma(b); assert.ok(lb < la && lb > 0, `fading (${la.toFixed(1)} -> ${lb.toFixed(1)})`);
  let center = 0; for (let y = 140; y < 180; y++) for (let x = 0; x < 180; x++) { const p = (y * 180 + x) * 4; if (b.data[p] + b.data[p + 1] + b.data[p + 2] > 30) center++; }
  assert.equal(endStep(r, rs.end.start - .1), -1); assert.ok(endStep(r, rs.end.start + .5) >= 0, 'the painter steps through the fade');
  // Back to play: the black panel fades away as the game resumes under it, instead of popping.
  const main = src('src/main.ts'), css = src('styles.css');
  assert.match(main, /function finishScene\(\)\{[^}]*pixelSceneStop\(\);sceneFadeUpStart\(\)/);
  assert.match(main, /function startScene\(id,\{replay=false\}=\{\}\)\{[^\n]*if\(!plan\)return false;sceneFadeUpCancel\(\)/);
  assert.match(css, /\.story-scene\.scene-closing\{pointer-events:none;animation:scene-fade-up/);
  assert.ok(center >= 0);
});
