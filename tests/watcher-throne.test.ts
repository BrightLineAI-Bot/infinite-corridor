// The Throne (Tim, 2026-12-31): the scene between the Watcher's second life and its last (src/watcher-throne.ts, the rules;
// src/watcher-throne-scene.ts, the painting). It plays at the start of life III in every fight (re-fights included), never mid-life,
// never on a last breath loaded from a save; a tap skips it after .4 s; it pauses the fight and hands back to it; under reduced
// motion it is calm stills; it paints deterministically, inside its palette, within its budget; nothing is saved.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { travelerPlan } from '../src/travelers.ts';
import { uncutKey } from '../src/watcher-arc.ts';
import { eyeWayMessage } from '../src/watcher-eye.ts';
import { passWatcherSlash } from '../src/watcher-slash.ts';
import { passWatcherTools } from '../src/watcher-tools.ts';
import { WATCHER_FIGHT, tickWatcher, watcherLifeHold, watcherLivesBegin, watcherFightOf } from '../src/watcher-fight.ts';
import { THRONE, throneCue } from '../src/watcher-throne.ts';
import { THRONE_SCENE, THRONE_VIEW, THRONE_TOTAL, THRONE_PALETTE, THRONE_MODEL, renderThrone, throneBuild, throneBuildStep, throneBuilt, throneRelease, throneShotAt, throneStep, throneFrameIndices, playThroneScene } from '../src/watcher-throne-scene.ts';

const V = WATCHER_FIGHT.v2, A = WATCHER_FIGHT.arena, src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const W = THRONE_VIEW.w, H = THRONE_VIEW.h, target = () => ({ width: W, height: H, data: new Uint8ClampedArray(W * H * 4) });

// The fight's rules alone (tests/watcher-three.test.ts's bench): a Watcher at the pupil and a world that records what it does.
function bench(save = { seed: 'T', farArray: {} }) {
  const e = { id: 'w', x: A.centre.x, y: A.centre.y, hp: 1500, maxHp: 1500, damage: 10, watcherBoss: true };
  const w = { dt: 1 / 30, save, player: { x: 16, y: 24 }, enemies: [e], projectiles: [], kit: { tool: true, spell: true }, map: null, open: () => true, hurt: () => true, say: () => {}, reflect: () => null, fold: () => true };
  watcherLivesBegin(e); let cues = 0, cuedAt = null, ticks = 0;
  const tick = (seconds) => { for (let i = 0; i < Math.round(seconds * 30); i++) { tickWatcher(e, w); ticks++; if (throneCue(e)) { cues++; cuedAt = { life: e.watcherFight.life, page: !!e.watcherFight.page, shift: !!e.watcherFight.shift, tick: ticks }; } } };
  return { e, w, tick, get cues() { return cues; }, get cuedAt() { return cuedAt; } };
}

test('the cue: once, at the start of life III (the page laid), never in life I or II, never mid-life; every fight, re-fights included', () => {
  for (const pass of [1, 2, 3]) { // three fights in a row: each plays it (Tim: "every single time you fight the Watcher")
    const B = bench({ seed: `T${pass}`, farArray: {} });
    B.tick(4); assert.equal(B.cues, 0, 'life I: no scene');
    watcherLifeHold(B.e); B.tick(V.shift + .2); assert.equal(watcherFightOf(B.e).life, 2); B.tick(6); assert.equal(B.cues, 0, 'life II: no scene');
    watcherLifeHold(B.e); assert.equal(watcherFightOf(B.e).life, 3);
    B.tick(V.shift + .2); assert.equal(B.cues, 1, 'life III begins: the scene, once');
    assert.deepEqual([B.cuedAt.life, B.cuedAt.page], [3, true]); assert.ok(B.cuedAt.shift, 'cued in the turn into life III (at the white fade\'s middle, as the page is laid), before the fight resumes');
    B.tick(20); assert.equal(B.cues, 1, 'never again in the same life');
  }
  // never on a last breath (the one fight state a save keeps): a breath is not the start of a life
  const B = bench(); watcherLifeHold(B.e); B.tick(V.shift + .2); watcherLifeHold(B.e); const F = watcherFightOf(B.e); F.breath = { t: 0 }; F.page = true;
  assert.equal(throneCue(B.e), false); delete F.breath; assert.equal(throneCue(B.e), true); assert.equal(throneCue(B.e), false);
  assert.equal(throneCue(null), false); assert.equal(throneCue({ watcherBoss: true, dead: true, watcherFight: { life: 3, page: true } }), false);
  assert.equal(THRONE.skipAfter, .4); assert.equal(THRONE.life, 3);
});

// A journey at the eye (tests/watcher-three.test.ts's): the arc walked to the Watcher's arena.
function atEye(seed) {
  const s = freshSave(); s.seed = seed; s.lore.bells = '1'; uncutKey(s, 'bells'); s.farArray.listeners = 3;
  let g = null; for (let k = 0; k < 400 && !g; k++) { const rx = 1000 + k, ry = 200 + (k % 5); if (travelerPlan(seed, rx, ry, false)) { g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); } }
  assert.equal(g.beginWatcherQuest(), true);
  s.calcine = { ...(s.calcine || {}), mitre: { stair: true, crown: { felled: true, lens: true } } }; g.holdQueensLens();
  g.watcherEyeWay(eyeWayMessage(s, 'sewer', null)); assert.equal(passWatcherSlash(s, 'seam'), true); assert.equal(passWatcherTools(s, 'dig'), true);
  s.scenes.pending = null; s.scenes.waiting = []; return s;
}
function walkIn(s) { const T = s.watcher.target, k = new Game(s, 0); k.rx = T.rx - 1; k.ry = T.ry; k.loadArea('overworld', false); k.enemies = []; k.player.x = 31; k.player.y = 16; k.transitionSection(1, 0); return k; }
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
function run(g, seconds, now) { let cued = 0; for (let i = 0; i < Math.round(seconds * 30); i++) { now.t += 1000 / 30; g.player.hp = g.save.maxHp; g.player.invulnerableUntil = now.t + 1e6; g.update(1 / 30, idle, now.t); if (g.throneCue) { cued++; g.throneCue = false; } } return cued; }
const strike = (g, e) => { e.hp = 0; e.dead = true; g.defeatEnemy(e); };

test('in the game: the cue reaches main.ts as game.throneCue at life III, every fight; nothing is saved for it', () => {
  const s = atEye('THRONE-G'), rec = () => JSON.stringify({ ...s.watcher, seen: undefined }), before = rec();
  for (const fight of [1, 2]) {
    const g = walkIn(s), e = g.enemies.find((q) => q.watcherBoss), now = { t: 5000 }; s.scenes.pending = null;
    assert.equal(run(g, 2, now), 0); strike(g, e); assert.equal(e.watcherFight.life, 2); assert.equal(run(g, V.shift + 2, now), 0, `fight ${fight}: not in life II`);
    strike(g, e); assert.equal(e.watcherFight.life, 3); assert.equal(run(g, V.shift + .3, now), 1, `fight ${fight}: once as life III begins`); assert.ok(e.watcherFight.page);
    assert.equal(run(g, 3, now), 0, 'not again in life III');
    g.leaveWatcherArena(); // leave: the fight is gone; walking in again is a fresh fight, and it plays again
  }
  assert.equal(rec(), before, 'the Watcher\'s save record untouched by the scene');
  const m = migrateSave(JSON.parse(JSON.stringify(s))); assert.ok(!('throne' in m.watcher) && !('throne' in m), 'no save field for it');
  assert.ok(/tickWatcher\(e,this\.watcherWorld\(dt,now\)\);if\(throneCue\(e\)\)this\.throneCue=true;/.test(src('src/game.ts')), 'game.ts asks the cue right after the Watcher\'s tick');
});

test('main.ts: the scene pauses the fight, a tap skips it after THRONE.skipAfter, it hands back with resume; reduced motion and safe mode give stills', () => {
  const m = src('src/main.ts'), fn = m.slice(m.indexOf('function playThrone()'), m.indexOf('// Release 791'));
  assert.ok(/if\(game\.throneCue\)\{game\.throneCue=false;playThrone\(\)\}/.test(m), 'the cue starts it');
  assert.ok(/pauseForOverlay\(\)/.test(fn) && /resume\(\)/.test(fn), 'paused over, resumed after');
  assert.ok(/performance\.now\(\)-started>THRONE\.skipAfter\*1000\)close\(\)/.test(fn), 'a tap skips it once .4 s have gone');
  assert.ok(/reducedMotion:!!\(settings\.reduceMotion\|\|settings\.safeMode\)/.test(fn), 'stills under reduced motion and safe mode');
  assert.ok(/if \(throneRun\) \{ game\.setPaused\(true, now\); return; \}/.test(m), 'nothing else runs while it plays');
  for (const f of ['scripts/build.mjs']) for (const mod of ['watcher-throne', 'watcher-throne-scene']) assert.ok(src(f).includes(`'${mod}'`), `${mod} in ${f}`);
  for (const f of ['sw.js', 'proving-ground/sw.js']) for (const mod of ['watcher-throne', 'watcher-throne-scene']) assert.ok(src(f).includes(`/src/${mod}.js?v=`), `${mod} in ${f}`);
});

test('the player: skip ends it at once (onEnd once), the clock runs on frames, the build is sliced', () => {
  throneRelease();
  // a stand-in canvas and frame clock (no DOM in tests)
  const ctx = { createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), putImageData() {}, drawImage() {}, fillRect() {}, imageSmoothingEnabled: true, fillStyle: '' };
  globalThis.OffscreenCanvas ??= class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return ctx; } };
  const canvas = { width: W * 3, height: H * 3, getContext: () => ctx }, frames = []; let ended = 0;
  const p = playThroneScene(canvas, { onEnd: () => ended++, raf: (fn) => frames.push(fn) });
  let ms = 0; for (let i = 0; i < 30; i++) { const fn = frames.shift(); if (!fn) break; fn(ms); ms += 1000 / 60; }
  assert.ok(p.time > 0 && p.time < THRONE_SCENE.shots[0].d, 'playing its first shot'); assert.equal(ended, 0);
  p.skip(); assert.equal(ended, 1, 'skipped: ended'); p.skip(); assert.equal(ended, 1, 'once'); assert.equal(throneBuilt(), false, 'its painting let go');
  // played through, it ends by itself
  frames.length = 0; const q = playThroneScene(canvas, { onEnd: () => ended++, raf: (fn) => frames.push(fn) }); ms = 0;
  const pump = () => { const fn = frames.shift(); if (fn) fn(ms); ms += 1000 / 60; };
  pump(); for (let i = 0; i < 60 * (THRONE_TOTAL + 8) && ended < 2; i++) pump();
  assert.equal(ended, 2, 'played through: ended'); void q;
});

// Tim, 2027-01-01: sent to the background mid-Throne it holds in place, as any full-screen scene (capture-scene-run.ts holdSceneOnHide).
test('the Throne in the background: held in place (its clock stops), "Tap to continue" on return, a tap runs it on from the same frame; skip still works', async () => {
  const { holdSceneOnHide, CAPTURE_RUN } = await import('../src/capture-scene-run.ts');
  throneRelease();
  const ctx = { createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), putImageData() {}, drawImage() {}, fillRect() {}, imageSmoothingEnabled: true, fillStyle: '' };
  globalThis.OffscreenCanvas ??= class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return ctx; } };
  const canvas = { width: W * 3, height: H * 3, getContext: () => ctx }, frames = []; let ended = 0, ms = 0;
  const L = []; const doc = { hidden: false, addEventListener(k, f) { L.push(f); }, removeEventListener(k, f) { const i = L.indexOf(f); if (i >= 0) L.splice(i, 1); } }, fire = () => { for (const f of [...L]) f(); };
  const hint = { textContent: 'Tap to skip', className: 'glimpse-hint' };
  let p = null; const hold = holdSceneOnHide(doc, hint, () => p);
  p = playThroneScene(canvas, { onEnd: () => ended++, raf: (fn) => frames.push(fn) });
  const pump = (n) => { for (let i = 0; i < n; i++) { const fn = frames.shift(); if (!fn) break; fn(ms); ms += 1000 / 60; } };
  pump(40); const at = p.time; assert.ok(at > 0);
  doc.hidden = true; fire(); assert.ok(hold.held && p.paused, 'held'); assert.equal(hint.textContent, CAPTURE_RUN.held); assert.equal(hint.className, 'glimpse-hint shown');
  pump(200); ms += 60000; assert.equal(p.time, at, 'its clock stops'); assert.equal(frames.length, 0, 'nothing scheduled'); assert.equal(ended, 0);
  doc.hidden = false; fire(); assert.ok(hold.held, 'back: held until a tap');
  assert.equal(hold.tap(), true, 'the tap runs it on'); assert.equal(hint.textContent, 'Tap to skip'); assert.equal(hint.className, 'glimpse-hint'); assert.equal(hold.tap(), false, 'the next tap is the scene\'s own');
  pump(1); assert.ok(Math.abs(p.time - at) < .02, `from the same frame (${at} -> ${p.time})`); pump(10); assert.ok(p.time > at);
  doc.hidden = true; fire(); doc.hidden = false; hold.tap(); p.skip(); assert.equal(ended, 1, 'skip ends it'); hold.release(); assert.equal(L.length, 0);
  throneRelease();
});

test('the painting: deterministic, its palette only, every shot distinct; the build sliced to the same result; a step within budget', () => {
  throneRelease(); let slices = 0; while (!throneBuildStep(1)) slices++; assert.ok(slices > 10, 'built in many small slices');
  const a = target(); const shots = THRONE_SCENE.shots.map((s, i) => { renderThrone(i ? THRONE_SCENE.shots.slice(0, i).reduce((q, r) => q + r.d, 0) + s.d * .6 : s.d * .6, a); return Uint8Array.from(throneFrameIndices()); });
  throneRelease(); throneBuild(); const b = target();
  THRONE_SCENE.shots.forEach((s, i) => { const t = THRONE_SCENE.shots.slice(0, i).reduce((q, r) => q + r.d, 0) + s.d * .6; renderThrone(t, b); assert.deepEqual(Uint8Array.from(throneFrameIndices()), shots[i], `shot ${s.id}: the same frame`); assert.equal(throneShotAt(t), i); });
  for (let i = 1; i < shots.length; i++) { let diff = 0; for (let p = 0; p < W * H; p++) if (shots[i][p] !== shots[i - 1][p]) diff++; assert.ok(diff > W * H * .2, `shot ${i} differs from the one before`); }
  for (const f of shots) for (const v of f) assert.ok(v < THRONE_PALETTE.length);
  // living motion: frames a step apart differ (dust, motes), within the same shot
  renderThrone(12.0, a); const f1 = Uint8Array.from(throneFrameIndices()); renderThrone(12.0 + 2 / 15, a); const f2 = throneFrameIndices(); let moved = 0; for (let p = 0; p < W * H; p++) if (f1[p] !== f2[p]) moved++; assert.ok(moved > 40, 'the air moves');
  // cost: a step paints well within a frame on this machine (phones are slower: the work is bounded, not measured here)
  let worst = 0; for (let t = 0; t < THRONE_TOTAL; t += 1 / 15) { const t0 = performance.now(); renderThrone(t, a); worst = Math.max(worst, performance.now() - t0); }
  assert.ok(worst < 25, `worst step ${worst.toFixed(1)} ms`);
  assert.equal(throneStep(1.01, false), 15); assert.equal(throneStep(1.01, true), 'k0');
  assert.equal(THRONE_VIEW.w * 3 >= 360 && THRONE_VIEW.h * 3 >= 640, true);
});

test('reduced motion: one calm still a shot (no fades, no flashes, no shake): the same frame anywhere in the shot', () => {
  throneBuild(); const a = target();
  let t = 0; for (const s of THRONE_SCENE.shots) {
    renderThrone(t + .01, a, { reducedMotion: true }); const k = Uint8Array.from(throneFrameIndices());
    renderThrone(t + s.d * .5, a, { reducedMotion: true }); assert.deepEqual(Uint8Array.from(throneFrameIndices()), k, `${s.id}: a still`);
    renderThrone(t + s.d - .01, a, { reducedMotion: true }); assert.deepEqual(Uint8Array.from(throneFrameIndices()), k, `${s.id}: still at its end`);
    let white = 0; for (const v of k) if (v === THRONE_PALETTE.indexOf('#ffffff')) white++; assert.ok(white < W * H * .05, `${s.id}: no white-out`);
    t += s.d;
  }
  // the motion version comes out of white and goes back into it (the game's own white fade either side); stills do not
  renderThrone(0, a); let w0 = 0; for (const v of throneFrameIndices()) if (v === THRONE_PALETTE.indexOf('#ffffff')) w0++; assert.ok(w0 > W * H * .8, 'from white');
});

test('the throne as Tim described it: asymmetric back (its high side opposite the sword arm), the orb over the chair\'s middle and above the high side', () => {
  const M = THRONE_MODEL; assert.ok(M.back.high > M.back.low + .8, 'one side of the back higher');
  assert.ok(M.armR.top < M.armL.top, 'the sword side (its right, -x) the low broken stub; the left hand rests on the left armrest');
  assert.ok(Math.abs(M.orb.x - (M.seat.x0 + M.seat.x1) / 2) < .03, 'the orb over the chair\'s middle'); assert.ok(M.orb.y - M.orb.r > M.back.high, 'higher than the high side');
  assert.ok(/no mouth/.test(src('src/watcher-throne-scene.ts')), 'the Swordsman has no mouth: the beard covers it');
  assert.ok(!/Math\.random\(/.test(src('src/watcher-throne-scene.ts')) && !/Math\.random\(/.test(src('src/watcher-throne.ts')));
});
