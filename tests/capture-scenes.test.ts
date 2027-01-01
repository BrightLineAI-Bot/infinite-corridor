// Capture scenes (Tim, 2026-12-30/31): a pixel scene the first time a creature is caught, a mount forged, the Beast Hotel Triceratops
// grows, or a beast that can never be penned first falls. capture-scenes.ts (rules and save), capture-scene-art.ts (the paintings),
// capture-scene-run.ts (the player main.ts drives).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// No DOM at import.
const touched = [];
const traps = ['document', 'window', 'requestAnimationFrame', 'matchMedia', 'OffscreenCanvas', 'ImageData'];
for (const name of traps) Object.defineProperty(globalThis, name, { configurable: true, get() { touched.push(name); return undefined; } });
const rules = await import('../src/capture-scenes.ts?import-check');
const art = await import('../src/capture-scene-art.ts?import-check');
const runMod = await import('../src/capture-scene-run.ts?import-check');
for (const name of traps) delete globalThis[name];
const { CAPTURE_SCENE, CAPTURE_SCENES, CAPTURE_SCENE_IDS, ensureCaptureScenes, sweepCaptureScenes, nextCaptureScene, finishCaptureScene, captureMomentCome, captureSceneSeen } = rules;
const { CAPTURE_SEQUENCE_BUILDERS, captureSequence, CAPTURE_FLASH, CAPTURE_VIEW } = art;
const { createCaptureSceneRunner, CAPTURE_RUN } = runMod;
const { captureScenesOf, seenCaptureScenes } = rules;
const { renderSequence, sequenceStats, sequenceCaptions, FLASH_LIMITS } = await import('../src/pixel-scene.ts');
const { freshSave, migrateSave } = await import('../src/types.ts');
const { stableMount, ensureMounts } = await import('../src/beast-mounts.ts');
const { grantForgeMount } = await import('../src/forge-mounts.ts');
const { HATCHLING } = await import('../src/hatchling.ts');
const { Game } = await import('../src/game.ts');
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const view = () => ({ width: CAPTURE_VIEW.w, height: CAPTURE_VIEW.h, data: new Uint8ClampedArray(CAPTURE_VIEW.w * CAPTURE_VIEW.h * 4) });
const same = (a, b) => Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.length), Buffer.from(b.buffer, b.byteOffset, b.length)) === 0;
const save0 = () => { const s = freshSave(); s.seed = 'CAPTURE-SCENES'; return s; };
const roundTrip = (s) => migrateSave(JSON.parse(JSON.stringify(s)));

test('the capture scene modules touch no DOM at import', () => {
  assert.deepEqual(touched, []);
  assert.equal(typeof createCaptureSceneRunner, 'function');
});

test('every scene row has a full and a calm sequence that compile, end on the creature\'s name, and last a few seconds', () => {
  assert.ok(CAPTURE_SCENE_IDS.length >= 42, 'every world beast that can be met (phase 2), the Void Walker too');
  for (const id of CAPTURE_SCENE_IDS) {
    assert.equal(typeof CAPTURE_SEQUENCE_BUILDERS[id], 'function', `${id} has paintings`);
    const R = CAPTURE_SCENES[id]; assert.ok(R.title && R.line && R.trigger && R.since <= CAPTURE_SCENE.version, id);
    for (const calm of [false, true]) {
      const seq = captureSequence(id, { calm }), st = sequenceStats(seq);
      assert.equal(captureSequence(id, { calm }), seq, 'built once');
      assert.ok(st.w === 180 && st.h === 320, id);
      assert.ok(st.total >= 5 && st.total <= 12, `${id}${calm ? ' calm' : ''} lasts ${st.total} s`);
      assert.ok(st.shots.length >= 1 && st.shots.length <= 6, id);
      const caps = sequenceCaptions(seq); assert.ok(caps.some((c) => c.text === R.title.toUpperCase() && c.at[1] >= st.total - .001), `${id} ends on its name`);
      assert.ok(st.end && st.end.kind === 'fade', 'it fades out');
    }
  }
});

test('the paintings are deterministic: a fresh build renders the same pixels; a frame painted after others matches one painted fresh', () => {
  for (const id of CAPTURE_SCENE_IDS) {
    const seq = captureSequence(id), total = sequenceStats(seq).total, live = view();
    for (let i = 0; i < 24; i++) renderSequence(seq, (total * i) / 24, live); // partial repaints, in order
    const at = total * 23 / 24, fresh = view(); renderSequence(CAPTURE_SEQUENCE_BUILDERS[id](false), at, fresh);
    assert.ok(same(live.data, fresh.data), `${id}: no stale pixels after partial repaints`);
    const a = view(), b = view(); renderSequence(CAPTURE_SEQUENCE_BUILDERS[id](false), total * .5, a); renderSequence(CAPTURE_SEQUENCE_BUILDERS[id](false), total * .5, b);
    assert.ok(same(a.data, b.data), `${id}: same pixels each build`);
    const c = view(); renderSequence(seq, total * .2, c); assert.ok(!same(a.data, c.data), `${id}: it moves`);
  }
  assert.doesNotMatch(src('src/capture-scene-art.ts') + src('src/capture-scenes.ts') + src('src/capture-scene-run.ts'), /Math\.random/);
});

test('bounded for phones: small paintings, palettes and layer counts; vector shapes inside the engine caps', () => {
  for (const id of CAPTURE_SCENE_IDS) for (const calm of [false, true]) {
    const seq = captureSequence(id, { calm });
    for (const sc of Object.values(seq.scenes)) {
      assert.ok(sc.w * sc.h <= 110000, `${id} ${sc.id} is small`); // about a third of a phone screen's pixels at most (the widest: the pod and the marsh, panned)
      assert.ok(Object.keys(sc.palette).length <= 48, `${id} palette`);
      assert.ok(sc.layers.length <= 16, `${id} ${sc.id} has ${sc.layers.length} layers`);
      for (const L of sc.layers) if (L.kind === 'vector') { assert.ok(L.shapes.length <= 96, `${id} ${L.id} shapes`); for (const q of L.shapes) if (q.points) assert.ok(q.points.length <= 64, `${id} ${L.id} points`); }
      for (const L of sc.layers) if (L.kind === 'particles') assert.ok(L.count <= 60, `${id} particles`);
    }
  }
});

test('calm versions (Reduced Motion, Safe Mode) hold no flash, bolt, burst or shaking camera; the Lightning Giant\'s full strikes stay inside the photosensitivity limits', () => {
  const bright = (sc) => sc.layers.filter((L) => L.kind === 'glow' && L.fall && L.rise && (L.fall[1] - L.rise[0]) * 1000 <= FLASH_LIMITS.ms + 1);
  for (const id of CAPTURE_SCENE_IDS) {
    const seq = captureSequence(id, { calm: true }), st = sequenceStats(seq);
    assert.deepEqual(st.flashes, [], `${id} calm: no flashes`);
    for (const sh of seq.shots) assert.ok(!(sh.camera && typeof sh.camera === 'object' && sh.camera.shake), `${id} calm: no shake`);
    for (const sc of Object.values(seq.scenes)) {
      assert.deepEqual(bright(sc), [], `${id} calm: no flash of light`);
      assert.ok(!sc.layers.some((L) => L.kind === 'flash' || L.kind === 'streaks'), `${id} calm: no lightning layer`);
      for (const L of sc.layers) if (L.kind === 'vector') assert.ok(!L.shapes.some((q) => q.dots && q.keys?.length), `${id} calm: no bursts`);
    }
  }
  // the full Giant: three strikes, each lighting the sky only, briefly, never two within a second's double limit
  const full = captureSequence('lightningGiant'), storm = Object.values(full.scenes)[0], strikes = bright(storm);
  assert.ok(strikes.length >= 1 && strikes.length <= FLASH_LIMITS.count, 'at most three flashes');
  for (const L of strikes) { assert.ok(L.only && L.only.every((k) => ['sky', 'cloudsA', 'cloudsB'].includes(k)), 'the sky only: the Giant stays black'); assert.ok((L.fall[1] - L.rise[0]) * 1000 <= CAPTURE_FLASH.duration + 1); }
  const onsets = strikes.map((L) => L.rise[0]).sort((a, b) => a - b);
  for (let k = FLASH_LIMITS.perSecond; k < onsets.length; k++) assert.ok(onsets[k] - onsets[k - FLASH_LIMITS.perSecond] > 1, 'two a second at most');
  const bolts = storm.layers.find((L) => L.id === 'bolts');
  for (const q of bolts.shapes) { const on = q.keys.filter((k) => k.alpha > 0), off = q.keys.filter((k) => k.alpha === 0 && k.t > on[0].t); assert.ok(off[0].t - on[0].t <= CAPTURE_FLASH.bolt + 1e-9, 'a bolt lasts no longer than its flash'); }
  const calm = Object.values(captureSequence('lightningGiant', { calm: true }).scenes)[0];
  assert.equal(calm.layers.find((L) => L.id === 'bolts').shapes.length, 0, 'calm: no bolts');
});

test('a first catch queues its scene once; it plays when the queue reaches it and is seen for good, a second catch never queues it again', () => {
  const s = save0(); assert.equal(sweepCaptureScenes(s), 0); assert.equal(nextCaptureScene(s), null);
  stableMount(s, 'doomChaser'); assert.equal(captureMomentCome(s, 'doomChaser'), true);
  assert.equal(sweepCaptureScenes(s), 1); assert.equal(sweepCaptureScenes(s), 0, 'once');
  assert.equal(nextCaptureScene(s), 'doomChaser');
  assert.equal(finishCaptureScene(s, 'doomChaser'), true); assert.equal(finishCaptureScene(s, 'doomChaser'), false);
  assert.equal(nextCaptureScene(s), null); assert.ok(captureSceneSeen(s, 'doomChaser'));
  stableMount(s, 'doomChaser'); assert.equal(sweepCaptureScenes(s), 0, 'a second catch: nothing');
  // the Stalker and the Blob come through the same catch count
  stableMount(s, 'stalker'); stableMount(s, 'morphingBlob'); assert.equal(sweepCaptureScenes(s), 2);
  assert.deepEqual(s.captureScenes.queue, ['stalker', 'morphingBlob']);
});

test('forged mounts, the Triceratops\'s forms and first fellings each have their moment', () => {
  const s = save0(); ensureMounts(s);
  grantForgeMount(s, 'hodback'); assert.equal(sweepCaptureScenes(s), 1); assert.equal(nextCaptureScene(s), 'hodback');
  const h = s.mounts.hatchling; h.owned = true; sweepCaptureScenes(s); assert.ok(s.captureScenes.queue.includes('tricBaby') && !s.captureScenes.queue.includes('tricYoung'));
  h.xp = HATCHLING.growth.young; sweepCaptureScenes(s); assert.ok(s.captureScenes.queue.includes('tricYoung'));
  for (const id of [...s.captureScenes.queue]) finishCaptureScene(s, id);
  h.xp = HATCHLING.growth.big; assert.equal(sweepCaptureScenes(s), 1); assert.equal(nextCaptureScene(s), 'tricBig');
  finishCaptureScene(s, 'tricBig');
  const n = CAPTURE_SCENE.fellCount; assert.equal(n, 5, 'the fifth felling (Tim)');
  (s.codex ||= {}).kills = { ...s.codex.kills, gnashmane: n - 1 }; s.questingBeast = { ...s.questingBeast, slain: n - 1 }; s.worldBeasts.lightningGiant.slain = n - 1;
  assert.equal(sweepCaptureScenes(s), 0, 'not on the fourth');
  s.codex.kills.gnashmane = n; s.questingBeast.slain = n; s.worldBeasts.lightningGiant.slain = n;
  assert.equal(sweepCaptureScenes(s), 3); assert.deepEqual(new Set(s.captureScenes.queue), new Set(['gnashmane', 'questingBeast', 'lightningGiant']));
});

test('a catchable beast\'s scene plays on its capture only, never on a felling', () => {
  const s = save0(); s.codex = { ...s.codex, kills: { doomChaser: 9, crimsonTyrant: 9, morphingBlob: 9 } }; s.stalker = { ...s.stalker, kills: 9 };
  for (const b of ['doomChaser', 'crimsonTyrant', 'morphingBlob']) s.worldBeasts[b].slain = 9;
  assert.equal(sweepCaptureScenes(s), 0); assert.deepEqual(s.captureScenes.seen, []);
  stableMount(s, 'crimsonTyrant'); assert.equal(sweepCaptureScenes(s), 1); assert.deepEqual(s.captureScenes.queue, ['crimsonTyrant']);
});

test('a burst of moments queues at most queueMax; the rest are marked seen, never a backlog', () => {
  const s = save0();
  for (const b of ['stalker', 'morphingBlob', 'crimsonTyrant', 'doomChaser']) stableMount(s, b);
  s.codex = { ...s.codex, kills: { gnashmane: 5, lumenLynx: 6, skyWhale: 9 } };
  sweepCaptureScenes(s);
  assert.equal(s.captureScenes.queue.length, CAPTURE_SCENE.queueMax);
  assert.equal(s.captureScenes.seen.length, 7 - CAPTURE_SCENE.queueMax);
});

test('seen flags and the queue survive a save round trip; unknown fields and newer ids are kept', () => {
  const s = save0(); stableMount(s, 'crimsonTyrant'); stableMount(s, 'stalker'); sweepCaptureScenes(s); finishCaptureScene(s, 'crimsonTyrant');
  s.captureScenes.seen.push('someLaterScene'); s.captureScenes.note = 'kept';
  const t = roundTrip(s);
  assert.deepEqual(t.captureScenes.seen, ['crimsonTyrant', 'someLaterScene']); assert.deepEqual(t.captureScenes.queue, ['stalker']); assert.equal(t.captureScenes.note, 'kept');
  assert.equal(t.version, 14);
  const u = roundTrip(t); assert.deepEqual(u.captureScenes, t.captureScenes, 'stable');
  // garbage is cleaned
  const g = roundTrip({ ...s, captureScenes: { v: 1, seen: 'x', queue: ['nope', 'stalker', 'stalker', 7] } });
  assert.deepEqual(g.captureScenes.seen, []); assert.deepEqual(g.captureScenes.queue, ['stalker']);
});

test('old journeys never replay: a save from before the scenes, holding catches, forged mounts, a grown Triceratops and fellings, loads with them all seen', () => {
  const s = save0(); stableMount(s, 'doomChaser'); stableMount(s, 'stalker'); grantForgeMount(s, 'littleKeel');
  Object.assign(s.mounts.hatchling, { owned: true, xp: HATCHLING.growth.big }); s.worldBeasts.skyWhale.slain = 7; s.worldBeasts.greatOctopus.slain = 2;
  delete s.captureScenes;
  const t = roundTrip(s);
  assert.deepEqual(new Set(t.captureScenes.seen), new Set(['doomChaser', 'stalker', 'littleKeel', 'tricBaby', 'tricYoung', 'tricBig', 'skyWhale']));
  assert.deepEqual(t.captureScenes.queue, []); assert.equal(sweepCaptureScenes(t), 0, 'nothing plays on load');
  t.worldBeasts.greatOctopus.slain = 5; assert.equal(sweepCaptureScenes(t), 1, 'two fellings before: the fifth, later, plays it'); assert.deepEqual(t.captureScenes.queue, ['greatOctopus']);
  // a stable mount from before the catch count was kept counts too
  const o = save0(); o.mounts.stable.push({ id: 'mount-old', beast: 'crimsonTyrant', caughtAt: 1, left: 600, seen: [] }); delete o.captureScenes;
  assert.ok(roundTrip(o).captureScenes.seen.includes('crimsonTyrant'));
  // a record older than the table (a row added later): rows whose moment is behind the journey are marked seen, never queued
  const r = save0(); stableMount(r, 'doomChaser'); r.captureScenes = { v: 0, seen: [], queue: [] }; ensureCaptureScenes(r);
  assert.ok(r.captureScenes.seen.includes('doomChaser')); assert.equal(r.captureScenes.v, CAPTURE_SCENE.version); assert.equal(sweepCaptureScenes(r), 0);
  // and a fresh journey starts with nothing seen
  assert.deepEqual(freshSave().captureScenes, { seen: [], queue: [], v: CAPTURE_SCENE.version });
});

// A headless document for the runner: elements that record, a canvas whose context draws nowhere.
function fakeDoc() {
  const listeners = {}, body = { kids: [], append(n) { this.kids.push(n); n.parent = this; } };
  const ctx = () => ({ imageSmoothingEnabled: true, fillStyle: '', createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), putImageData() {}, fillRect() {}, drawImage() {} });
  const el = (tag) => ({ tag, attrs: {}, style: {}, kids: [], width: 0, height: 0, clientWidth: 390, clientHeight: 844, setAttribute(k, v) { this.attrs[k] = v; }, append(...n) { this.kids.push(...n); }, remove() { body.kids = body.kids.filter((k) => k !== this); }, getContext: ctx });
  globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return ctx(); } };
  return { hidden: false, body, createElement: el, addEventListener(k, f) { (listeners[k] ||= []).push(f); }, removeEventListener(k, f) { listeners[k] = (listeners[k] || []).filter((g) => g !== f); }, fire(k) { for (const f of listeners[k] || []) f(); }, listeners };
}
function harness(save, { ready = true, reduced = false, extra = {} } = {}) {
  const doc = fakeDoc(), log = [], frames = [], savedR = globalThis.requestAnimationFrame, savedC = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = (f) => { frames.push(f); return frames.length; }; globalThis.cancelAnimationFrame = () => {};
  const flags = { ready, reduced };
  const runner = createCaptureSceneRunner({ doc, save: () => save, ready: () => flags.ready, reduced: () => flags.reduced, pause: () => log.push('pause'), resume: () => log.push('resume'), persist: () => log.push('persist'), reopen: (id) => log.push(`reopen:${id}`), ...(typeof extra === 'function' ? extra(log) : extra) });
  const done = () => { globalThis.requestAnimationFrame = savedR; globalThis.cancelAnimationFrame = savedC; delete globalThis.OffscreenCanvas; };
  return { doc, log, frames, runner, flags, done };
}

test('the runner: waits for calm play and its delay, pauses under the scene, a tap skips it (seen), it ends by itself (seen), the background holds it in place', () => {
  const s = save0(); stableMount(s, 'doomChaser'); stableMount(s, 'stalker');
  const H = harness(s, { ready: false, extra: { prepare: () => ({ step: () => true }) } }); // built at once: this test times the wait, not the build (see the build test)
  try {
    assert.equal(H.runner.frame(0), false); assert.deepEqual(s.captureScenes.queue, ['doomChaser', 'stalker'], 'swept');
    assert.equal(H.runner.frame(5000), false, 'not while play is not calm');
    H.flags.ready = true; assert.equal(H.runner.frame(5100), false, 'the delay starts');
    assert.equal(H.runner.frame(5100 + CAPTURE_SCENE.delay * 1000 - 10), false);
    assert.equal(H.runner.frame(5100 + CAPTURE_SCENE.delay * 1000 + 10), true, 'it starts');
    assert.ok(H.runner.running && H.log.includes('pause')); assert.equal(H.runner.playing, 'doomChaser');
    const root = H.runner.root(); assert.equal(root.attrs['aria-label'], 'The Doom Chaser'); assert.equal(root.kids[0].attrs.role, 'img'); assert.equal(root.kids[1].textContent, CAPTURE_RUN.hint);
    assert.equal(H.doc.body.kids.length, 1);
    assert.equal(H.runner.frame(99999), true, 'while it plays the game does nothing else');
    root.onclick(); assert.ok(H.runner.running, 'a tap in its first moment is ignored');
    const t0 = performance.now(); while (performance.now() - t0 < CAPTURE_RUN.skipAfter + 20) { /* the skip guard is wall-clock */ }
    root.onclick(); assert.equal(H.runner.running, false, 'a tap skips it');
    assert.ok(captureSceneSeen(s, 'doomChaser')); assert.equal(H.doc.body.kids.length, 0); assert.equal(H.log[H.log.length - 1], 'resume');
    // the next: sent to the background, it holds in place (Tim, 2027-01-01: it was stopped and left queued before); a tap runs it on
    H.runner.frame(200000); H.runner.frame(200000 + CAPTURE_SCENE.delay * 1000 + 1); assert.equal(H.runner.playing, 'stalker');
    H.doc.hidden = true; H.doc.fire('visibilitychange'); H.doc.hidden = false;
    assert.equal(H.runner.running, true); assert.equal(H.runner.held, true); assert.ok(!captureSceneSeen(s, 'stalker')); assert.equal(nextCaptureScene(s), 'stalker');
    H.runner.root().onclick(); assert.equal(H.runner.held, false, 'a tap runs it on');
    // played to its end: the player's own clock finishes it
    const total = sequenceStats(captureSequence('stalker')).total; let ms = 1000, guard = 0;
    while (H.frames.length && guard++ < 200) H.frames.shift()(ms += 250);
    assert.ok(ms - 1000 >= total * 1000, 'it ran its whole length');
    assert.equal(H.runner.running, false, 'it ended'); assert.ok(captureSceneSeen(s, 'stalker')); assert.equal(nextCaptureScene(s), null);
    assert.equal(H.frames.length, 0, 'nothing left scheduled');
  } finally { H.done(); }
});

test('Reduced Motion or Safe Mode plays the calm sequence; a scene still plays once after a reload in its middle', () => {
  const s = save0(); stableMount(s, 'crimsonTyrant');
  const H = harness(s, { reduced: true, extra: { prepare: () => ({ step: () => true }) } }); // built at once (see the build test)
  try {
    H.runner.frame(0); H.runner.frame(CAPTURE_SCENE.delay * 1000 + 1); assert.equal(H.runner.playing, 'crimsonTyrant');
    const reload = roundTrip(s); assert.deepEqual(reload.captureScenes.queue, ['crimsonTyrant'], 'interrupted by a reload: still queued');
    H.runner.skip(); assert.ok(captureSceneSeen(s, 'crimsonTyrant'));
    assert.deepEqual(roundTrip(s).captureScenes.queue, []);
  } finally { H.done(); }
});

test('the Triceratops grows only while he is out (or ridden in his big form); a new form queues its scene', () => {
  const save = save0(), g = new Game(save, 0), h = save.mounts.hatchling;
  Object.assign(h, { owned: true, xp: 0, form: 'baby', out: null }); Object.assign(h.quest, { state: 'rescued', rx: 3, ry: 0 });
  g.hatchlingFeed(10000); assert.equal(h.xp, 0, 'resting, he earns nothing');
  g.sendHatchlingOut(); assert.ok(h.out);
  const grown = g.hatchlingFeed(Math.ceil(HATCHLING.growth.young / HATCHLING.growth.share)); assert.deepEqual(grown, ['young']);
  sweepCaptureScenes(save); assert.ok(save.captureScenes.queue.includes('tricYoung'));
  h.out = null; const before = h.xp; g.hatchlingFeed(5000); assert.equal(h.xp, before, 'sent to rest, nothing');
});


test('phase 2: every remaining world beast has a scene; the catchable ones play on capture only, the rest on the fifth felling', async () => {
  const { MOUNT_BEASTS, MOUNT_NEVER } = await import('../src/beast-mounts.ts');
  const { WORLD_BEASTS } = await import('../src/world-beasts.ts');
  for (const id of Object.keys(WORLD_BEASTS)) {
    const rows = captureScenesOf(id); assert.ok(rows.length >= 1, `${id} has a scene`);
    for (const r of rows) { const T = CAPTURE_SCENES[r].trigger;
      if (MOUNT_BEASTS[id] && !MOUNT_NEVER.includes(id)) assert.equal(T.kind, 'catch', `${id}: catchable, so its capture`);
      else assert.equal(T.kind, 'fell', `${id}: never penned, so its felling`); }
  }
  assert.ok(captureScenesOf('stalker').length && captureScenesOf('questingBeast').length && captureScenesOf('voidWalker').length);
  const s = save0(); s.codex = { ...s.codex, kills: { voidWalker: 4, kaiju: 4 } }; s.worldBeasts.tremorWorm.slain = 9;
  assert.equal(sweepCaptureScenes(s), 0, 'four fellings, and a catchable beast felled: nothing');
  s.codex.kills.voidWalker = 5; s.codex.kills.kaiju = 6; stableMount(s, 'tremorWorm'); stableMount(s, 'triceratops');
  assert.equal(sweepCaptureScenes(s), 4); assert.deepEqual(new Set(s.captureScenes.queue), new Set(['voidWalker', 'kaiju', 'tremorWorm', 'triceratops']));
});

test('a record from phase 1 (table version 1) meeting the phase 2 rows marks seen every moment already behind it; nothing replays', () => {
  const s = save0(); stableMount(s, 'briarStag'); s.worldBeasts.belfry.slain = 7; s.worldBeasts.gnomon.slain = 3;
  s.captureScenes = { v: 1, seen: ['doomChaser'], queue: [] };
  const t = roundTrip(s);
  assert.ok(t.captureScenes.seen.includes('briarStag') && t.captureScenes.seen.includes('belfry') && !t.captureScenes.seen.includes('gnomon'));
  assert.equal(t.captureScenes.v, CAPTURE_SCENE.version); assert.equal(sweepCaptureScenes(t), 0);
  t.worldBeasts.gnomon.slain = 5; assert.equal(sweepCaptureScenes(t), 1, 'the Gnomon on its own fifth felling, later');
});

test('the Bestiary replays a scene already seen, writing nothing; one not yet seen cannot be played; the pages list them', () => {
  const s = save0(); stableMount(s, 'doomChaser'); sweepCaptureScenes(s); finishCaptureScene(s, 'doomChaser');
  const before = JSON.stringify(s.captureScenes);
  const H = harness(s); let ended = 0;
  try {
    assert.equal(H.runner.replay('crimsonTyrant', () => ended++), false, 'not seen: refused');
    assert.equal(H.runner.replay('doomChaser', () => ended++), true); assert.ok(H.runner.running); assert.ok(!H.log.includes('pause'), 'the menus already paused it');
    H.runner.skip(); assert.equal(ended, 1); assert.equal(H.runner.running, false);
    assert.equal(JSON.stringify(s.captureScenes), before, 'nothing written'); assert.ok(!H.log.includes('persist') && !H.log.includes('resume'));
  } finally { H.done(); }
  assert.deepEqual(seenCaptureScenes(s), ['doomChaser']); assert.deepEqual(captureScenesOf('triceratops'), ['tricBaby', 'tricYoung', 'tricBig', 'triceratops']);
  const menu = src('src/menu-journal.ts'), main = src('src/main.ts');
  assert.match(menu, /captureScenesOf\(kind\)/); assert.match(menu, /Scenes seen/); assert.match(menu, /playCaptureReplay\(k,/);
  assert.match(main, /function playCaptureReplay\(id,back\)/); assert.match(main, /bindMenuJournal\(\{ playCaptureReplay,/);
});

test('the game wires the runner in, and the new modules are built and cached offline', () => {
  const main = src('src/main.ts');
  assert.match(main, /createCaptureSceneRunner\(/); assert.match(main, /captureScenes\.frame\(now\)/); assert.match(main, /if \(captureScenes\.running\) \{ game\.setPaused\(true, now\); return; \}/);
  assert.match(src('src/types.ts'), /ensureCaptureScenes\(s\)/);
  for (const m of ['capture-scenes', 'capture-scene-kit', 'capture-scene-art', 'capture-scene-art-2', 'capture-scene-run']) {
    assert.ok(src('scripts/build.mjs').includes(`'${m}'`), `build lists ${m}`);
    assert.ok(src('sw.js').includes(`./src/${m}.js`), `sw.js caches ${m}`);
    assert.ok(src('proving-ground/sw.js').includes(`../src/${m}.js`), `the Proving Ground caches ${m}`);
  }
});

test('table version 3, the Kitefather (Tim: the lighthouse spider): no mount, so its fifth felling queues its scene once; an old journey past it never replays it', async () => {
  const { mountIdFor } = await import('../src/beast-mounts.ts');
  assert.ok(CAPTURE_SCENE.version >= 3); assert.equal(CAPTURE_SCENES.kitefather.since, 3);
  assert.equal(mountIdFor({ kind: 'kitefather' }), null, 'it can never be penned');
  assert.deepEqual(CAPTURE_SCENES.kitefather.trigger, { kind: 'fell', beast: 'kitefather' }); assert.deepEqual(captureScenesOf('kitefather'), ['kitefather']);
  const s = save0(); s.codex = { ...s.codex, kills: { kitefather: 4 } };
  assert.equal(sweepCaptureScenes(s), 0, 'not on the fourth');
  s.codex.kills.kitefather = 5; assert.equal(sweepCaptureScenes(s), 1); assert.equal(nextCaptureScene(s), 'kitefather');
  assert.equal(finishCaptureScene(s, 'kitefather'), true); s.codex.kills.kitefather = 9; assert.equal(sweepCaptureScenes(s), 0, 'once');
  // a record at version 2 whose journey has already felled it five times: marked seen, never queued; one short of it plays later
  const o = save0(); o.codex = { ...o.codex, kills: { kitefather: 6 } }; o.captureScenes = { v: 2, seen: [], queue: [] };
  const t = roundTrip(o); assert.ok(t.captureScenes.seen.includes('kitefather')); assert.deepEqual(t.captureScenes.queue, []); assert.equal(t.captureScenes.v, CAPTURE_SCENE.version); assert.equal(sweepCaptureScenes(t), 0);
  const q = save0(); q.codex = { ...q.codex, kills: { kitefather: 2 } }; q.captureScenes = { v: 2, seen: [], queue: [] };
  const u = roundTrip(q); assert.ok(!u.captureScenes.seen.includes('kitefather')); u.codex.kills.kitefather = 5; assert.equal(sweepCaptureScenes(u), 1);
  // its module is built and cached offline
  assert.ok(src('scripts/build.mjs').includes("'capture-scene-art-5'")); assert.ok(src('sw.js').includes('./src/capture-scene-art-5.js')); assert.ok(src('proving-ground/sw.js').includes('../src/capture-scene-art-5.js'));
});

test('table version 4, the Corridor hunters: each plays once on its fifth felling (the Fracture Warden on its fifth sealed area, the Mire Heart on its own tally); an old journey past them never replays them', async () => {
  const { tallyCaptureFelling } = rules;
  const HUNTERS = ['gateRevenant', 'hollowMarshal', 'riftColossus', 'fractureWarden', 'mireHeart', 'gloomvast'];
  assert.ok(CAPTURE_SCENE.version >= 4);
  for (const id of HUNTERS) { assert.equal(CAPTURE_SCENES[id].since, 4, id); assert.equal(CAPTURE_SCENES[id].trigger.kind, 'fell', id); assert.deepEqual(captureScenesOf(id), [id]); }
  // the Bestiary's count for four of them
  const s = save0(); s.codex = { ...s.codex, kills: { gateRevenant: 4, hollowMarshal: 4, riftColossus: 4, gloomvast: 4, morphingBlob: 40 } };
  assert.equal(sweepCaptureScenes(s), 0, 'not on the fourth; the Blob\'s kills are not the Mire Heart\'s');
  for (const k of ['gateRevenant', 'hollowMarshal', 'riftColossus', 'gloomvast']) s.codex.kills[k] = 5;
  assert.equal(sweepCaptureScenes(s), 4); assert.deepEqual(new Set(s.captureScenes.queue), new Set(['gateRevenant', 'hollowMarshal', 'riftColossus', 'gloomvast']));
  for (const k of ['gateRevenant', 'hollowMarshal', 'riftColossus', 'gloomvast']) assert.equal(finishCaptureScene(s, k), true);
  for (const k of ['gateRevenant', 'hollowMarshal', 'riftColossus', 'gloomvast']) s.codex.kills[k] = 12;
  assert.equal(sweepCaptureScenes(s), 0, 'each once');
  // the Fracture Warden: sealed areas, whatever body stepped through
  s.fractureSeals = { 'overworld:a': { kills: 36, sealed: true }, 'overworld:b': { kills: 36, sealed: true }, 'dungeon:c': { kills: 54, sealed: true }, 'overworld:d': { kills: 36, sealed: true }, 'overworld:e': { kills: 20, sealed: false } };
  assert.equal(captureMomentCome(s, 'fractureWarden'), false, 'four sealed');
  s.fractureSeals['overworld:e'].sealed = true; assert.equal(sweepCaptureScenes(s), 1); assert.equal(nextCaptureScene(s), 'fractureWarden'); finishCaptureScene(s, 'fractureWarden');
  // the Mire Heart: its own tally, counted by the game as it falls, kept through a save round trip
  for (let i = 0; i < 4; i++) tallyCaptureFelling(s, 'mireHeart');
  assert.equal(tallyCaptureFelling(s, 'morphingBlob'), 0, 'only the tallies the table names');
  let r = roundTrip(s); assert.equal(r.captureScenes.tally.mireHeart, 4); assert.equal(sweepCaptureScenes(r), 0);
  assert.equal(tallyCaptureFelling(r, 'mireHeart'), 5); assert.equal(sweepCaptureScenes(r), 1); assert.equal(nextCaptureScene(r), 'mireHeart');
  finishCaptureScene(r, 'mireHeart'); tallyCaptureFelling(r, 'mireHeart'); assert.equal(sweepCaptureScenes(r), 0, 'once');
  assert.match(src('src/game.ts'), /if \(e\.mireHeart\) tallyCaptureFelling\(this\.save, "mireHeart"\)/, 'the game counts its fellings');
  // a record at version 3 whose journey is already past them: marked seen, never queued; one short of it plays later
  const o = save0(); o.codex = { ...o.codex, kills: { gateRevenant: 9, gloomvast: 2 } }; o.fractureSeals = Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`overworld:${i}`, { kills: 36, sealed: true }]));
  o.captureScenes = { v: 3, seen: [], queue: [], tally: { mireHeart: 7 } };
  const u = roundTrip(o);
  for (const k of ['gateRevenant', 'fractureWarden', 'mireHeart']) assert.ok(u.captureScenes.seen.includes(k), k);
  assert.ok(!u.captureScenes.seen.includes('gloomvast')); assert.deepEqual(u.captureScenes.queue, []); assert.equal(u.captureScenes.v, CAPTURE_SCENE.version); assert.equal(sweepCaptureScenes(u), 0);
  u.codex.kills.gloomvast = 5; assert.equal(sweepCaptureScenes(u), 1, 'the Gloomvast on its own fifth felling, later');
  // its module is built and cached offline
  assert.ok(src('scripts/build.mjs').includes("'capture-scene-art-6'")); assert.ok(src('sw.js').includes('./src/capture-scene-art-6.js')); assert.ok(src('proving-ground/sw.js').includes('../src/capture-scene-art-6.js'));
});

test('table version 5, the Deep bosses and Margin Wardens: each plays once on its fifth felling by the Bestiary\'s count (every felling path files the elite\'s own kind); an old journey past them never replays them', async () => {
  const { mountIdFor } = await import('../src/beast-mounts.ts');
  const WARDENS = ['gravitantBell', 'knifeChoir', 'voidSentinel', 'vesperwing', 'mireApostle'];
  assert.equal(CAPTURE_SCENE.version, 5);
  for (const id of WARDENS) { assert.equal(CAPTURE_SCENES[id].since, 5, id); assert.deepEqual(CAPTURE_SCENES[id].trigger, { kind: 'fell', beast: id }, id); assert.deepEqual(captureScenesOf(id), [id]); assert.equal(mountIdFor({ kind: id }), null, `${id} can never be penned`); }
  // a Margin warden is the elite's own kind, so its fellings count in the Bestiary like the elite's own fight and a Deep's last boss
  assert.match(src('src/marginalia.ts'), /kind: E\[\(h0 >>> 8\) % E\.length\], x: at\.x, y: at\.y, marginWarden: true/);
  const { noteCodexKill } = await import('../src/bestiary-lore.ts'), c = save0();
  for (const id of WARDENS) for (const e of [{ kind: id, boss: true, deepDungeon: true }, { kind: id, elite: true, eliteId: id }, { kind: id, marginWarden: true }]) noteCodexKill(c, e);
  for (const id of WARDENS) assert.equal(c.codex.kills[id], 3, `${id}: a Deep's boss, the elite's own fight and a Margin warden each count`);
  const s = save0(); s.codex = { ...s.codex, kills: Object.fromEntries(WARDENS.map((k) => [k, 4])) };
  assert.equal(sweepCaptureScenes(s), 0, 'not on the fourth');
  for (const k of ['gravitantBell', 'knifeChoir', 'voidSentinel']) s.codex.kills[k] = 5;
  assert.equal(sweepCaptureScenes(s), 3); for (const k of ['gravitantBell', 'knifeChoir', 'voidSentinel']) assert.equal(finishCaptureScene(s, k), true);
  for (const k of ['vesperwing', 'mireApostle']) s.codex.kills[k] = 5;
  const r = roundTrip(s); assert.equal(sweepCaptureScenes(r), 2); assert.deepEqual(new Set(r.captureScenes.queue), new Set(['vesperwing', 'mireApostle']));
  for (const k of ['vesperwing', 'mireApostle']) finishCaptureScene(r, k);
  for (const k of WARDENS) r.codex.kills[k] = 30; assert.equal(sweepCaptureScenes(r), 0, 'each once');
  // a record at version 4 whose journey is already past them: marked seen, never queued; one short of it plays later
  const o = save0(); o.codex = { ...o.codex, kills: { gravitantBell: 7, knifeChoir: 5, voidSentinel: 12, vesperwing: 2 } }; o.captureScenes = { v: 4, seen: [], queue: [] };
  const u = roundTrip(o);
  for (const k of ['gravitantBell', 'knifeChoir', 'voidSentinel']) assert.ok(u.captureScenes.seen.includes(k), k);
  assert.ok(!u.captureScenes.seen.includes('vesperwing') && !u.captureScenes.seen.includes('mireApostle')); assert.deepEqual(u.captureScenes.queue, []); assert.equal(u.captureScenes.v, 5); assert.equal(sweepCaptureScenes(u), 0);
  u.codex.kills.vesperwing = 5; assert.equal(sweepCaptureScenes(u), 1, 'the Vesperwing on its own fifth felling, later'); assert.equal(nextCaptureScene(u), 'vesperwing');
  // its module is built and cached offline
  assert.ok(src('scripts/build.mjs').includes("'capture-scene-art-7'")); assert.ok(src('sw.js').includes('./src/capture-scene-art-7.js')); assert.ok(src('proving-ground/sw.js').includes('../src/capture-scene-art-7.js'));
});

test('a felling\'s scene (Tim, option two; batch 1: no banner of its own, the kill keeps the game\'s): the scene loads behind the calm wait and plays once, then the viewport opens again; catch scenes keep their flow; calm mode fades', async () => {
  const { viewportReopenStage, viewportReopenTotal } = await import('../src/combat-visuals.ts');
  assert.equal(rules.captureSlainNotice, undefined, 'no ARCH FIEND SLAIN override'); assert.ok(!src('src/capture-scenes.ts').includes('ARCH FIEND SLAIN'));
  const s = save0(); stableMount(s, 'doomChaser'); s.codex = { ...s.codex, kills: { gateRevenant: 4 } };
  const H = harness(s);
  try {
    assert.equal(H.runner.frame(0), false);
    s.codex.kills.gateRevenant = 5; // the triggering felling
    H.runner.frame(600); H.runner.frame(1200); assert.equal(H.runner.playing, null, 'the scene waits (loading) through the calm wait');
    let t = 1200; while (!H.runner.running && t < 20000) { t += 100; H.runner.frame(t); }
    assert.equal(H.runner.playing, 'doomChaser'); H.runner.skip(); assert.ok(!H.log.some((l) => l.startsWith('reopen')), 'no re-opening after a catch');
    while (!H.runner.running && t < 40000) { t += 100; H.runner.frame(t); }
    assert.equal(H.runner.playing, 'gateRevenant'); H.runner.skip();
    assert.deepEqual(H.log.filter((l) => l.startsWith('reopen')), ['reopen:gateRevenant'], 'the viewport opens again after the felling\'s scene');
    assert.ok(captureSceneSeen(s, 'gateRevenant')); s.codex.kills.gateRevenant = 6; H.runner.frame(t + 1000); H.runner.frame(t + 9000); assert.equal(H.runner.running, false, 'once');
  } finally { H.done(); }
  // the re-opening: black, then the picture widening from a line as the static thins; calm: a plain fade, no slit, no static
  const a = viewportReopenStage(.05), b = viewportReopenStage(.2), c = viewportReopenStage(viewportReopenTotal() + .01);
  assert.equal(a.black, 1); assert.ok(b.black < 1 && b.black > 0 && b.slit < 1 && b.noise > 0 && b.world); assert.equal(c.phase, 'done');
  const q = viewportReopenStage(.4, true); assert.ok(q.black > 0 && q.black < 1); assert.equal(q.slit, 1); assert.equal(q.noise, 0);
  const main = src('src/main.ts'); assert.ok(!/slain:\(n\)=>/.test(main), 'the kill keeps the game\'s own banner'); assert.match(main, /reopen:\(\)=>\{viewportPrepare\(\);captureReopen=\{t:0\};\}/); assert.match(main, /viewportFrame\(probeInterval \/ 1000, now\) \|\| captureReopenFrame\(/);
});

test('pacing (Tim, batch 1): one scene a dungeon visit, eight sections between scenes in the open world; a held scene plays later at a calm moment outside, after a white MEMORY RECALLED banner; rare and one-time rows bypass it; old saves normalise; the Bestiary replay is never paced', () => {
  const { SCENE_PACE, CAPTURE_RECALL, capturePaceExempt, captureRecalled } = rules;
  assert.ok(Object.isFrozen(SCENE_PACE)); assert.equal(SCENE_PACE.perDungeon, 1); assert.equal(SCENE_PACE.sectionGap, 8); assert.equal(SCENE_PACE.calmRadius, 8);
  assert.equal(CAPTURE_RECALL.title, 'MEMORY RECALLED'); assert.match(src('styles.css'), /#eventBanner\.recall\{[^}]*color:#f7f6f1/, 'a white banner');
  assert.ok(!/#eventBanner\.(?!recall)[a-z]+\{[^}]*color:#f[0-9a-f]f[0-9a-f]f[0-9a-f]\b/.test(src('styles.css').replace(/#eventBanner\.recall[^}]*\}/g, '')), 'no other banner is white');
  for (const id of CAPTURE_SCENE_IDS) assert.equal(capturePaceExempt(id), CAPTURE_SCENES[id].rare === true || CAPTURE_SCENES[id].trigger.fellCount === 1, id);
  assert.ok(capturePaceExempt('triceratops'), 'the wild Triceratops, a rare catch'); assert.ok(!capturePaceExempt('gateRevenant'));
  const s = save0(); s.codex = { ...s.codex, kills: { gateRevenant: 4, hollowMarshal: 4 } };
  const at = { place: { dungeon: 'dungeon:A' }, foes: false };
  const H = harness(s, { extra: (log) => ({ place: () => at.place, foesNear: (r) => { assert.equal(r, 8); return at.foes; }, recall: (n) => log.push(`recall:${n.title}:${n.detail}:${n.kind}`) }) });
  let t = 0; const until = (ms) => { const end = t + ms; while (!H.runner.running && t < end) { t += 100; H.runner.frame(t); } return H.runner.playing; };
  try {
    H.runner.frame(t);
    s.codex.kills.gateRevenant = 5; s.codex.kills.hollowMarshal = 5; // two fellings in the one dungeon
    assert.equal(until(4000), 'gateRevenant', 'the first plays at its own moment'); const startedAt = t; H.runner.skip();
    assert.ok(!H.log.some((l) => l.startsWith('recall')), 'no banner for a scene at its own moment');
    assert.equal(until(8000), null, 'the second is held in the same dungeon'); assert.ok(captureRecalled(s, 'hollowMarshal')); assert.ok(s.captureScenes.queue.includes('hollowMarshal'), 'not lost');
    at.place = { dungeon: 'dungeon:B' }; assert.equal(until(4000), null, 'nor in a later dungeon');
    // out in the open world: eight sections crossed since the last scene
    for (let i = 0; i < 7; i++) { at.place = { section: `${i},0` }; assert.equal(until(1000), null, `held after ${i + 1} crossings`); }
    at.place = { section: '7,0' }; at.foes = true; assert.equal(until(4000), null, 'it waits while a foe is within 8 tiles');
    at.foes = false; const calmAt = t; assert.equal(until(4000), 'hollowMarshal', 'then it plays');
    assert.deepEqual(H.log.filter((l) => l.startsWith('recall')), ['recall:MEMORY RECALLED:The Hollow Marshal:recall'], 'MEMORY RECALLED first');
    assert.ok(t - calmAt >= SCENE_PACE.recallHold * 1000, 'held about 1.5 s while it builds'); H.runner.skip(); void startedAt;
    assert.ok(!captureRecalled(s, 'hollowMarshal'));
    // a catch in the open world right after: held until eight more sections are crossed
    stableMount(s, 'doomChaser'); assert.equal(until(3000), null);
    for (let i = 0; i < 7; i++) { at.place = { section: `${i},1` }; assert.equal(until(800), null); }
    at.place = { section: '7,1' }; assert.equal(until(4000), 'doomChaser'); H.runner.skip();
    // a rare one bypasses the pace (and shows no banner)
    stableMount(s, 'triceratops'); const before = H.log.filter((l) => l.startsWith('recall')).length; assert.equal(until(4000), 'triceratops'); H.runner.skip();
    assert.equal(H.log.filter((l) => l.startsWith('recall')).length, before);
    // the Bestiary's replay is never paced: in the dungeon whose visit has had its scene, at once
    at.place = { dungeon: 'dungeon:A' }; H.runner.frame(t += 100); s.captureScenes.pace.lastDungeon = 'dungeon:A'; s.captureScenes.pace.inDungeon = 1;
    assert.equal(H.runner.replay('gateRevenant'), true); assert.equal(H.runner.playing, 'gateRevenant'); H.runner.skip();
  } finally { H.done(); }
  // an old save: no pace record stays without one; a damaged one is normalised, unknown fields kept
  const o = save0(); o.captureScenes = { v: 4, seen: [], queue: [] }; ensureCaptureScenes(o); assert.equal(o.captureScenes.pace, undefined);
  o.captureScenes.pace = { sections: '3', lastSection: -2, lastDungeon: 5, held: ['nope', 'gateRevenant', 'gateRevenant'], keep: 1 };
  const m = migrateSave(JSON.parse(JSON.stringify(o)));
  assert.deepEqual(m.captureScenes.pace, { sections: 3, lastSection: 0, lastDungeon: null, inDungeon: 0, at: null, held: ['gateRevenant'], keep: 1 });
  const main = src('src/main.ts'); assert.match(main, /recall:\(n\)=>\{game\.defeatNotice=n;\}/); assert.match(main, /foesNear:\(r\)=>/); assert.match(main, /place:\(\)=>game\.area==="overworld"/);
});

test('the build never finishes in one blocking go: past the wait it keeps stepping a slice a frame and starts the scene only once built; capped', () => {
  const s = save0(); stableMount(s, 'doomChaser');
  const mk = (slices) => { const asked = []; let left = slices; return { asked, prepare: () => ({ step(ms) { asked.push(ms); if (ms === Infinity) left = 0; else left--; return left <= 0; } }) }; };
  let A = mk(40); const H = harness(s, { extra: { prepare: (...a) => A.prepare(...a) } });
  try {
    let t = 0, startedAt = -1; H.runner.frame(t);
    while (t < 5000 && !H.runner.running) { t += 16; H.runner.frame(t); }
    startedAt = t; assert.ok(H.runner.running, 'it starts');
    assert.ok(A.asked.every((ms) => ms === CAPTURE_RUN.prepMs), 'every slice within the budget, also past the wait');
    assert.equal(A.asked.length, 40, 'started only once built'); assert.ok(startedAt > CAPTURE_SCENE.delay * 1000, 'the wait ran on while it built');
    H.runner.skip();
    // a build slower than the cap: past the wait plus buildOver, finished at once (never hangs)
    stableMount(s, 'stalker'); A = mk(100000); t += 100; H.runner.frame(t); const t0 = t;
    while (t < t0 + 10000 && !H.runner.running) { t += 16; H.runner.frame(t); }
    assert.ok(H.runner.running); assert.ok(t - t0 <= (CAPTURE_SCENE.delay + CAPTURE_RUN.buildOver) * 1000 + 100, 'capped'); assert.equal(A.asked.filter((ms) => ms === Infinity).length, 1);
    H.runner.skip();
  } finally { H.done(); }
});

test('build budget (Tim: "all scenes have to fit within that budget... no stuttering, no lag"): every scene\'s whole build, full and calm, fits the calm wait\'s painting slices, by the painter\'s own work count (deterministic, not timed)', async () => {
  const { PAINT_WORK } = await import('../src/capture-scene-paint.ts');
  const { CAPTURE_SEQUENCE_STEPS } = art; const { CAPTURE_BUILD, captureBuildBudgetMs, captureBuildMs } = runMod;
  assert.equal(captureBuildBudgetMs(), 420); const ceiling = captureBuildBudgetMs() * CAPTURE_BUILD.margin, over = [];
  for (const id of Object.keys(CAPTURE_SEQUENCE_STEPS)) for (const calm of [false, true]) {
    PAINT_WORK.by = {}; const g = CAPTURE_SEQUENCE_STEPS[id](calm); if (g && typeof g.next === 'function') { let r; do r = g.next(); while (!r.done); }
    const ms = captureBuildMs(PAINT_WORK.by); if (ms > ceiling) over.push(`${id}${calm ? ' (calm)' : ''}: ${ms.toFixed(0)} ms`);
  }
  assert.deepEqual(over, [], `over the build budget (${ceiling} ms): a defect, not a polish note`);
  assert.match(src('docs/art-bible.md'), /Build budget:\*\* every scene's whole build fits inside the calm wait's painting budget/);
});

// ---------------------------------------------------------------- Tim, 2027-01-01: a scene at its own moment plays foes near or not;
// only a held-back one (MEMORY RECALLED) waits for no hostile within SCENE_PACE.calmRadius.
test('pacing at the kill: a scene at its own moment plays with a hostile 3 tiles away; a held-back scene still waits for calm', () => {
  const { SCENE_PACE, captureRecalled } = rules;
  const s = save0(); s.codex = { ...s.codex, kills: { gateRevenant: 4, hollowMarshal: 4 } };
  const at = { place: { dungeon: 'dungeon:A' }, foeAt: 3 }; let asked = 0;
  const H = harness(s, { extra: () => ({ prepare: () => ({ step: () => true }), place: () => at.place, foesNear: (r) => { asked++; return at.foeAt <= r; } }) });
  let t = 0; const until = (ms) => { const end = t + ms; while (!H.runner.running && t < end) { t += 100; H.runner.frame(t); } return H.runner.playing; };
  try {
    H.runner.frame(t); s.codex.kills.gateRevenant = 5; s.codex.kills.hollowMarshal = 5;
    assert.ok(at.foeAt < SCENE_PACE.calmRadius);
    assert.equal(until(4000), 'gateRevenant', 'at its own moment, a foe 3 tiles off: it plays'); assert.equal(asked, 0, 'no foe check for it');
    assert.ok(H.log.includes('pause'), 'the world paused under it'); assert.equal(H.runner.frame(t + 100), true, 'nothing else runs'); H.runner.skip();
    assert.equal(until(4000), null); assert.ok(captureRecalled(s, 'hollowMarshal'), 'the second is held back');
    for (let i = 0; i < 8; i++) { at.place = { section: `${i},0` }; until(1000); }
    assert.equal(until(5000), null, 'held back, a foe 3 tiles off: it waits'); assert.ok(asked > 0);
    at.foeAt = 20; assert.equal(until(5000), 'hollowMarshal', 'calm: it plays'); H.runner.skip();
  } finally { H.done(); }
});

// ---------------------------------------------------------------- Tim, 2027-01-01: sent to the background mid-scene, as console games do
const pump = (H, ms, n) => { for (let i = 0; i < n && H.frames.length; i++) H.frames.shift()(ms.t += 100); };
const hide = (H) => { H.doc.hidden = true; H.doc.fire('visibilitychange'); };
const show = (H) => { H.doc.hidden = false; H.doc.fire('visibilitychange'); };
const wall = (ms) => { const t0 = performance.now(); while (performance.now() - t0 < ms) { /* the skip guard is wall-clock */ } };

test('the background mid-scene: held in place (its clock stops, the world stays paused); back, "Tap to continue"; a tap runs it on from the same frame; skip still works', () => {
  const s = save0(); stableMount(s, 'stalker');
  const H = harness(s, { extra: { prepare: () => ({ step: () => true }) } });
  try {
    H.runner.frame(0); H.runner.frame(CAPTURE_SCENE.delay * 1000 + 1); assert.equal(H.runner.playing, 'stalker');
    const ms = { t: 1000 }; pump(H, ms, 12); const at = H.runner.time; assert.ok(at > .5, `it has played (${at} s)`);
    const root = H.runner.root(), hint = root.kids[1], log0 = H.log.length;
    hide(H); assert.ok(H.runner.running && H.runner.held, 'held, not ended'); assert.equal(hint.textContent, CAPTURE_RUN.held);
    pump(H, ms, 50); ms.t += 60000; assert.equal(H.runner.time, at, 'its clock does not run while held'); assert.equal(H.frames.length, 0, 'nothing scheduled while held');
    assert.equal(H.runner.frame(999999), true, 'the game does nothing else: the world stays paused'); assert.ok(!H.log.slice(log0).includes('resume'), 'never resumed while held');
    show(H); assert.ok(H.runner.held, 'back in the app: still held until a tap'); assert.equal(hint.textContent, 'Tap to continue'); assert.ok(!captureSceneSeen(s, 'stalker'));
    root.onclick(); assert.ok(H.runner.running && !H.runner.held, 'a tap runs it on (and never skips it)'); assert.equal(hint.textContent, CAPTURE_RUN.hint);
    pump(H, ms, 1); assert.ok(Math.abs(H.runner.time - at) < .11, `from the same frame (${at} -> ${H.runner.time})`);
    pump(H, ms, 3); assert.ok(H.runner.time > at, 'and on');
    // held again, then skipped after its continue
    hide(H); show(H); root.onclick(); root.onclick(); assert.ok(H.runner.running, 'a tap right after the continue is too soon to skip');
    wall(CAPTURE_RUN.skipAfter + 20); root.onclick(); assert.equal(H.runner.running, false, 'a tap skips it'); assert.ok(captureSceneSeen(s, 'stalker'));
    assert.equal(H.log[H.log.length - 1], 'resume', 'the game resumes as after any scene'); assert.equal(H.doc.body.kids.length, 0);
    assert.equal((H.doc.listeners.visibilitychange || []).length, 0, 'its listener gone');
  } finally { H.done(); }
});

test('killed mid-scene (the page unloaded, held or not): never marked seen, still queued; after the reload it plays again, whole', () => {
  const s = save0(); stableMount(s, 'crimsonTyrant');
  const H = harness(s, { extra: { prepare: () => ({ step: () => true }) } });
  try {
    H.runner.frame(0); H.runner.frame(CAPTURE_SCENE.delay * 1000 + 1); assert.equal(H.runner.playing, 'crimsonTyrant'); hide(H);
    const saved = roundTrip(s); assert.deepEqual(saved.captureScenes.queue, ['crimsonTyrant']); assert.ok(!saved.captureScenes.seen.includes('crimsonTyrant'));
    const H2 = harness(saved, { extra: { prepare: () => ({ step: () => true }) } });
    try { H2.runner.frame(0); H2.runner.frame(CAPTURE_SCENE.delay * 1000 + 1); assert.equal(H2.runner.playing, 'crimsonTyrant', 'it plays again'); assert.ok(H2.runner.time === 0 || H2.runner.time < .2, 'from its start');
      H2.runner.skip(); assert.ok(captureSceneSeen(saved, 'crimsonTyrant')); } finally { H2.done(); }
  } finally { H.done(); }
});

test('a scene whose start throws leaves no overlay: the game resumes, the scene stays queued and unseen (behind the others), never retried this session', () => {
  const s = save0(); stableMount(s, 'stalker'); stableMount(s, 'doomChaser'); sweepCaptureScenes(s); s.captureScenes.queue = ['stalker', 'doomChaser'];
  const H = harness(s, { extra: { prepare: () => ({ step: () => true }) } }); const warn = console.warn; console.warn = () => {};
  const make = H.doc.createElement; let broken = true;
  H.doc.createElement = (tag) => { const e = make(tag); if (tag === 'canvas' && broken) e.getContext = () => { throw new Error('no canvas'); }; return e; };
  try {
    H.runner.frame(0); assert.equal(H.runner.frame(CAPTURE_SCENE.delay * 1000 + 1), false, 'it could not start');
    assert.equal(H.runner.running, false); assert.equal(H.doc.body.kids.length, 0, 'no stuck overlay'); assert.equal((H.doc.listeners.visibilitychange || []).length, 0);
    assert.deepEqual(H.log.slice(-3), ['pause', 'persist', 'resume'], 'paused, then resumed'); assert.ok(!captureSceneSeen(s, 'stalker'));
    assert.deepEqual(s.captureScenes.queue, ['doomChaser', 'stalker'], 'kept, behind the others');
    broken = false; H.runner.frame(20000); H.runner.frame(20000 + CAPTURE_SCENE.delay * 1000 + 1); assert.equal(H.runner.playing, 'doomChaser', 'the next plays'); H.runner.skip();
    const n = H.log.filter((l) => l === 'pause').length; for (let t = 40000; t < 60000; t += 500) H.runner.frame(t);
    assert.equal(H.log.filter((l) => l === 'pause').length, n, 'the broken one is not retried this session'); assert.deepEqual(s.captureScenes.queue, ['stalker']);
  } finally { console.warn = warn; H.done(); }
});

test('main.ts: back from the background over a held scene (a capture scene or the Throne) opens no pause menu', () => {
  const main = src('src/main.ts'), vis = main.slice(main.indexOf('document.addEventListener("visibilitychange", () => {'));
  assert.match(vis, /backgroundMusic\.onVisible\(\);\n    if \(captureScenes\.running \|\| throneRun\) return;[^\n]*\n    if \(game\.paused && !pausePanel\.open && !glimpseRun\) pausePanel\.showModal\(\);/);
  const fn = main.slice(main.indexOf('function playThrone()'), main.indexOf('// Release 791'));
  assert.match(fn, /holdSceneOnHide\(document,hint,\(\)=>player/); assert.match(fn, /hold\.release\(\)/); assert.match(fn, /if\(hold\.tap\(\)\)return;skipTap\(\)/);
});
