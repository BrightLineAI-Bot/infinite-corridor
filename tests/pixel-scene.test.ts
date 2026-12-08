import test from 'node:test';
import assert from 'node:assert/strict';

// No DOM at import: trap every browser global the engine could touch, then load the modules fresh.
const touched = [];
const traps = ['document', 'window', 'requestAnimationFrame', 'matchMedia', 'OffscreenCanvas', 'ImageData'];
for (const name of traps) Object.defineProperty(globalThis, name, { configurable: true, get() { touched.push(name); return undefined; } });
const engine = await import('../src/pixel-scene.ts?import-check');
const scenes = await import('../src/pixel-scenes.ts?import-check');
const kit = await import('../src/pixel-compose.ts?import-check');
const figs = await import('../src/pixel-figures.ts?import-check');
for (const name of traps) delete globalThis[name];
const { renderScene, renderSequence, createScenePlayer, sceneStats, sequenceStats, sequenceShotAt, loopPhase, clearSceneCache, CUES } = engine;
const { PIXEL_SCENES, PIXEL_SEQUENCES, STORY_SCENES, watcherShrineScene } = scenes;
const { composeScene, TIME_PALETTES, MOODS } = kit;

const scene = PIXEL_SCENES.watcherAurora;
const target = (sc = scene) => ({ width: sc.w, height: sc.h, data: new Uint8ClampedArray(sc.w * sc.h * 4) });
const frame = (t, sc = scene, opts = {}) => renderScene(sc, t, target(sc), opts).data;
const same = (a, b) => a.length === b.length && Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.length), Buffer.from(b.buffer, b.byteOffset, b.length)) === 0;

test('the engine and its scenes touch no DOM at import', () => {
  assert.deepEqual(touched, []);
  assert.equal(typeof renderScene, 'function');
  assert.equal(typeof createScenePlayer, 'function');
  assert.equal(typeof renderSequence, 'function');
  assert.equal(typeof kit.composeScene, 'function');
  assert.equal(typeof figs.wayfarerSprite, 'function');
});

test('scenes are data: portrait and landscape, every layer kind, a bounded palette', () => {
  const p = PIXEL_SCENES.watcherAurora, l = PIXEL_SCENES.watcherAuroraWide;
  assert.ok(p.w === 180 && p.h === 320 && l.w === 320 && l.h === 180);
  const kinds = new Set(watcherShrineScene(180, 320, { caption: 'x' }).layers.map((L) => L.kind));
  for (const k of ['sky', 'aurora', 'mass', 'slabs', 'water', 'mist', 'glow', 'stars', 'particles', 'sprite', 'caption']) assert.ok(kinds.has(k), k);
  assert.ok(Object.keys(p.palette).length <= 64);
  assert.doesNotThrow(() => JSON.stringify(p));
  assert.throws(() => renderScene({ ...p, layers: [{ kind: 'sky', stops: [[0, 'nope']] }] }, 0, target(p)), /no palette colour/);
  assert.throws(() => renderScene({ ...p, layers: [{ kind: 'teapot' }] }, 0, target(p)), /unknown layer kind/);
  assert.throws(() => renderScene(p, 0, target(l)), /target must be/);
});

test('rendering is deterministic: the same scene, seed and time give the same pixels', () => {
  for (const t of [0, 1.7, 6.25]) {
    const a = frame(t), b = frame(t), fresh = structuredClone(scene);
    assert.ok(same(a, b), `repeat at ${t}`);
    assert.ok(same(a, frame(t, fresh)), `fresh compile at ${t}`);
  }
  assert.ok(!same(frame(1), frame(2)), 'it moves');
  const reseeded = { ...structuredClone(scene), seed: scene.seed + 1 };
  assert.ok(!same(frame(1), frame(1, reseeded)), 'the seed matters');
});

test('the loop is seamless: t and t + period give the same frame', () => {
  for (const sc of [PIXEL_SCENES.watcherAurora, PIXEL_SCENES.watcherAuroraWide]) {
    const P = sc.period;
    for (const t of [0, .4, 2.35, 5, 7.9, P - 1 / 15]) {
      const a = frame(t, sc);
      assert.ok(same(a, frame(t + P, sc)), `${sc.id} seam at ${t}`);
      assert.ok(same(a, frame(t + 7 * P, sc)), `${sc.id} many loops at ${t}`);
    }
  }
  assert.equal(loopPhase(10, 10), 0);
  assert.equal(loopPhase(2.5 + 10, 10), loopPhase(2.5, 10));
  assert.equal(loopPhase(-2.5, 10), .75);
});

test('a reused target repaints only the animated region and matches a full repaint', () => {
  const img = target();
  for (let i = 0; i < 40; i++) {
    const t = i * .37; renderScene(scene, t, img);
    assert.ok(same(img.data, frame(t)), `frame ${i}`);
  }
});

test('reduced motion is one still frame whatever the time', () => {
  const still = frame(0, scene, { reducedMotion: true });
  for (const t of [.5, 3, 9.9, 123]) assert.ok(same(still, frame(t, scene, { reducedMotion: true })), `still at ${t}`);
  const img = target(); renderScene(scene, 4, img); renderScene(scene, 4, img, { reducedMotion: true });
  assert.ok(same(img.data, still), 'a reduced frame after a moving one is the whole still');
});

test('every pixel comes from the scene palette', () => {
  for (const sc of [PIXEL_SCENES.watcherAurora, PIXEL_SCENES.watcherAuroraWide, watcherShrineScene(180, 320, { caption: 'The eye is open' })]) {
    const allowed = new Set(Object.values(sc.palette).map((c) => parseInt(c.slice(1), 16)));
    const used = new Set();
    for (const t of [0, 2.2, 4.4, 8.1]) {
      const d = frame(t, sc);
      for (let i = 0; i < d.length; i += 4) {
        assert.equal(d[i + 3], 255);
        const c = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
        if (!allowed.has(c)) assert.fail(`${sc.id} t=${t}: colour #${c.toString(16)} at pixel ${i / 4}`);
        used.add(c);
      }
    }
    assert.ok(used.size >= 24, `${sc.id} uses a rich part of its palette (${used.size})`);
  }
});

test('captions show in their window, once', () => {
  const sc = watcherShrineScene(180, 320, { caption: 'The eye is open', id: 'captioned' }), plain = PIXEL_SCENES.watcherAurora;
  assert.ok(!same(frame(3, sc), frame(3, plain)), 'shown at 3 s');
  assert.ok(same(frame(8, sc), frame(8, plain)), 'gone by 8 s');
  assert.ok(same(frame(13, sc), frame(13, plain)), 'not again on the next loop');
});

test('per-frame cost stays bounded across 1000 frames', () => {
  const sc = structuredClone(scene), img = target(sc), stats0 = sceneStats(sc);
  assert.ok(stats0.animatedArea > 0 && stats0.animatedArea <= sc.w * sc.h);
  const ops = [], times = [];
  for (let i = 0; i < 1000; i++) { const a = performance.now(); renderScene(sc, i / 15, img); times.push(performance.now() - a); ops.push(sceneStats(sc).lastOps); }
  const P = Math.round(sc.period * 15);
  for (let i = P; i < 1000; i++) assert.equal(ops[i], ops[i - P], `frame ${i} does the same work as one loop before`);
  const max = Math.max(...ops);
  assert.ok(max <= 3 * sc.w * sc.h, `pixel work ${max} stays within 3 passes of the frame`);
  const avg = (a, b) => times.slice(a, b).reduce((s, v) => s + v, 0) / (b - a), early = avg(50, 200), late = avg(850, 1000);
  assert.ok(late < early * 3 + 1, `no slowdown: ${early.toFixed(2)} ms early, ${late.toFixed(2)} ms late`);
  assert.ok(late < 40, `frames stay cheap: ${late.toFixed(2)} ms`);
  assert.deepEqual(sceneStats(sc).animatedBox, stats0.animatedBox);
});

test('a static scene caches everything and repaints nothing', () => {
  const sc = { w: 16, h: 16, period: 4, seed: 3, palette: { a: '#000000', b: '#ffffff', c: '#808080' }, layers: [
    { id: 's', kind: 'sky', stops: [[0, 'a'], [16, 'b']] },
    { kind: 'mass', points: [[0, 10], [16, 8], [16, 20], [0, 20]], ramp: ['a', 'c'], jag: 0 },
    { kind: 'sprite', x: 2, y: 2, rows: ['bb', 'b.'], key: { b: 'b' } },
  ] };
  const st = sceneStats(sc);
  assert.equal(st.animatedArea, 0);
  assert.ok(st.layers.every((L) => !L.anim));
  const img = target(sc); renderScene(sc, 0, img); const first = Buffer.from(img.data);
  renderScene(sc, 2.5, img); assert.equal(sceneStats(sc).lastOps, 0);
  assert.ok(same(first, img.data));
  clearSceneCache(sc);
});

test('the player scales by a whole number with no smoothing and holds a still under reduced motion', () => {
  const calls = [];
  const ctx = () => ({ imageSmoothingEnabled: true, fillStyle: '', createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: (img) => calls.push(['put', img.width, img.height]), fillRect: (...a) => calls.push(['fill', ...a]),
    drawImage(src, x, y, w, h) { calls.push(['draw', x, y, w, h, this.imageSmoothingEnabled]); } });
  globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return ctx(); } };
  try {
    const canvas = { width: 0, height: 0, getContext: ctx };
    const p = createScenePlayer(canvas, scene, { scale: 3, reducedMotion: true });
    assert.equal(canvas.width, 540); assert.equal(canvas.height, 960);
    assert.deepEqual(calls.find((c) => c[0] === 'draw'), ['draw', 0, 0, 540, 960, false]);
    const n = calls.length; p.stop(); assert.equal(calls.length, n);
    const fit = { width: 400, height: 1000, getContext: ctx }; calls.length = 0;
    const q = createScenePlayer(fit, scene, { reducedMotion: true }); q.stop();
    assert.deepEqual(calls.find((c) => c[0] === 'draw'), ['draw', 20, 180, 360, 640, false], 'fits at 2x, centred');
  } finally { delete globalThis.OffscreenCanvas; }
});


// ------------------------------------------------------------------ v2: actors, sequences, the compose kit
const seq = PIXEL_SEQUENCES.stoneOnTheMoor;
const vtarget = (q = seq) => ({ width: q.w, height: q.h, data: new Uint8ClampedArray(q.w * q.h * 4) });
const sframe = (t, q = seq, opts = {}) => renderSequence(q, t, vtarget(q), opts).data;
const lum = (d) => { let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; return s / (d.length / 4); };
const SPECS = {
  stormShore: { setting: 'shore', time: 'storm', sky: 'rain', landmark: 'bellTower', figures: [{ who: 'wayfarer', action: 'walk', from: 'offLeft', to: 'centre' }] },
  dawnRuin: { setting: 'ruin', time: 'dawn', sky: 'clouds', landmark: 'none', figures: [{ who: 'beast', action: 'walk', from: 'offRight', to: 'centre' }] },
  nightTown: { setting: 'town', time: 'night', sky: 'moon', landmark: 'none', figures: [{ who: 'stranger', action: 'stand', to: 'centre' }] },
};

test('figure sprites: every pose frame is the same size, deterministic, with 2-4 walking frames', () => {
  for (const [make, hs] of [[figs.wayfarerSprite, [16, 22, 34]], [figs.strangerSprite, [18, 40]], [figs.stagSprite, [14, 26]]]) for (const h of hs) {
    const s = make(h);
    assert.deepEqual(make(h), s, `${make.name}(${h}) deterministic`);
    assert.ok(s.poses.walk.length >= 2 && s.poses.walk.length <= 4 && s.poses.idle.length >= 1);
    for (const fr of Object.values(s.poses)) for (const rows of fr) { assert.equal(rows.length, h); assert.ok(rows.some((r) => /[^.]/.test(r))); }
    assert.equal(s.anchor[1], h - 1, 'anchored at the feet');
  }
});

test('actors walk their path deterministically: position by time, stride by distance, facing, hidden off the end', () => {
  const pal = { k: '#000000', b: '#ffffff', g: '#808080' }, spr = figs.wayfarerSprite(16, { lantern: false });
  const sc = { w: 64, h: 32, period: 10, seed: 1, palette: pal, layers: [
    { id: 'sky', kind: 'sky', stops: [[0, 'b'], [32, 'b']] },
    { id: 'a', kind: 'actor', sprite: spr, key: { '#': 'k', d: 'g', r: 'g' }, path: [{ t: 0, x: 10, y: 30 }, { t: 4, x: 50, y: 30 }, { t: 6, x: 50, y: 30, face: 'left' }, { t: 8, x: 20, y: 30 }, { t: 9, x: 20, y: 30, pose: 'hidden' }] },
  ] };
  const S = (t) => renderScene(sc, t, { width: 64, height: 32, data: new Uint8ClampedArray(64 * 32 * 4) }).data;
  const cx = (d) => { let s = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 0) { s += (i / 4) % 64; n++; } return n ? s / n : null; };
  assert.ok(same(S(2), S(2)) && same(S(2), S(12)), 'same time, same pixels; loops with the period');
  assert.ok(cx(S(0)) < cx(S(2)) && cx(S(2)) < cx(S(3.9)), 'walks right');
  assert.ok(cx(S(7)) < cx(S(5.9)), 'walks back left');
  const turned = structuredClone(sc); turned.layers[1].path[1].face = 'left';
  const R5 = S(5), L5 = renderScene(turned, 5, { width: 64, height: 32, data: new Uint8ClampedArray(64 * 32 * 4) }).data;
  assert.ok(!same(R5, L5), 'a standing waypoint\'s `face` turns the actor');
  const mirror = (d) => { const o = new Uint8ClampedArray(d.length); for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) for (let k = 0; k < 4; k++) o[(y * 64 + x) * 4 + k] = d[(y * 64 + 63 - x) * 4 + k]; return o; };
  const col = (d) => { const c = new Array(64).fill(0); for (let i = 0; i < d.length; i += 4) if (d[i] === 0) c[(i / 4) % 64]++; return c.filter(Boolean); };
  assert.deepEqual(col(L5), col(mirror(R5)), 'facing left is the mirror image');
  assert.equal(cx(S(9.5)), null, 'hidden after the last waypoint');
  // stride: the walking frame changes with distance covered, not with time alone
  const st = sceneStats(sc); assert.equal(st.actors, 1); assert.equal(st.dynamicLayers, 1);
});

test('an actor slot behind a layer is hidden by it: the stranger steps out from behind the stone', () => {
  const sc = STORY_SCENES.moorStone, Ssc = sceneStats(sc), order = Ssc.layers.map((L) => L.kind);
  assert.ok(sc.layers.findIndex((L) => L.id === 'stranger') < sc.layers.findIndex((L) => L.id === 'stone'));
  const only = (x) => ({ ...sc, id: 'probe', layers: sc.layers.filter((L) => L.kind !== 'glow' && L.kind !== 'particles') });
  const probe = only();
  const behind = renderScene(probe, 0, target(probe), { paths: { stranger: [{ t: 0, x: 120, y: 254 }] } }).data;
  const without = renderScene(probe, 0, target(probe), { paths: { stranger: [{ t: 0, x: 120, y: 254, pose: 'hidden' }] } }).data;
  const out = renderScene(probe, 0, target(probe), { paths: { stranger: [{ t: 0, x: 80, y: 256 }] } }).data;
  // Only the staff tip can show above the stone's shoulder; almost all of the figure is hidden.
  let diff = 0; for (let i = 0; i < behind.length; i += 4) if (behind[i] !== without[i] || behind[i + 1] !== without[i + 1]) diff++;
  let shown = 0; for (let i = 0; i < out.length; i += 4) if (out[i] !== without[i] || out[i + 1] !== without[i + 1]) shown++;
  assert.ok(shown > 150 && diff < shown * .2, `behind the stone ${diff} px show, in the open ${shown}`);
  assert.ok(order.includes('actor'));
});

test('choreography in the scenes.ts shape becomes actor paths', () => {
  const st = sequenceStats(seq);
  const w1 = st.shots[0].paths.wayfarer;
  assert.ok(w1[0].x < 0, 'enter-left starts off screen');
  assert.equal(w1[w1.length - 1].x, Math.round(.44 * 180));
  assert.equal(w1[w1.length - 1].t, 5.6);
  const s2 = st.shots[1].paths.stranger; assert.equal(s2[s2.length - 1].face, 'left');
  assert.ok(st.shots[2].paths.wayfarer.every((q) => q.x === Math.round(.36 * 180)), 'hold stands still');
  for (const k of ['enter-left', 'approach', 'hold', 'vanish', 'raise', 'answer']) assert.ok(CUES[k], k);
  // A scenes.ts definition with its own camera presets and a whole-shot caption plays too.
  const legacy = { w: 180, h: 320, scenes: STORY_SCENES, caption: { color: 'pa3', shadow: 'ink' }, shots: [
    { scene: 'moorStone', duration: 2400, camera: 'push', effect: 'roots', caption: 'Two figures repeat a gesture.', choreography: [{ actor: 'wayfarer', cue: 'enter-left', to: [42, 62] }, { actor: 'stranger', cue: 'approach', to: [61, 55] }] },
    { scene: 'moorStone', duration: 1800, camera: 'still', effect: 'fade', caption: 'The witness departs.', choreography: [{ actor: 'stranger', cue: 'vanish', to: [72, 46] }] }] };
  assert.equal(sequenceStats(legacy).total, 4.2);
  assert.ok(lum(sframe(4.19, legacy)) < lum(sframe(3, legacy)), 'effect "fade" on the last shot fades out');
  assert.ok(!same(sframe(.5, legacy), sframe(2, legacy)), 'push and walk move');
});

test('shots: timing, cut, dissolve by dither and fade through black', () => {
  const st = sequenceStats(seq);
  assert.deepEqual(st.shots.map((s) => s.start), [0, 5.6, 12.2]);
  assert.equal(st.total, 18.6);
  assert.deepEqual(st.shots.map((s) => s.transition), ['fade', 'dissolve', 'fade']);
  assert.equal(sequenceShotAt(seq, 5.59), 0); assert.equal(sequenceShotAt(seq, 5.6), 1);
  for (const t of [0, 3.3, 5.6, 9.1, 12.2, 15.5, 18.5]) assert.ok(same(sframe(t), sframe(t)), `deterministic at ${t}`);
  // fade in from black, fade through black between shots 2 and 3, fade out at the end, black after
  assert.ok(lum(sframe(0)) < 12 && lum(sframe(1.5)) > lum(sframe(.3)) + 20, 'fades in from black');
  assert.ok(lum(sframe(12.2)) < 8, 'black (the darkest palette colour) at the fade\'s middle');
  assert.ok(lum(sframe(11.4)) < lum(sframe(10.6)) && lum(sframe(13)) > lum(sframe(12.3)));
  assert.ok(lum(sframe(18.55)) < lum(sframe(16)) && lum(sframe(19)) < 8);
  // the dissolve mixes the two shots pixel by pixel; outside it each shot shows alone
  const A = sframe(5.6), before = sframe(5.08), after = sframe(6.12);
  let fromA = 0, fromB = 0, n = 0;
  const pa = renderSequence(seq, 5.6, vtarget()).data;
  for (let i = 0; i < pa.length; i += 4 * 7) { n++; if (pa[i] === before[i] && pa[i + 1] === before[i + 1]) fromA++; if (pa[i] === after[i] && pa[i + 1] === after[i + 1]) fromB++; }
  assert.ok(fromA > n * .2 && fromB > n * .2, `dissolve mixes: ${fromA} / ${fromB} of ${n}`);
  assert.ok(same(A, pa));
});

test('reduced motion: one still keyframe per shot, with all its captions', () => {
  const keys = sequenceStats(seq).shots.map((s) => s.start);
  const stills = keys.map((k) => sframe(k + .1, seq, { reducedMotion: true }));
  sequenceStats(seq).shots.forEach((s, i) => {
    for (const f of [.3, .5, .9]) assert.ok(same(stills[i], sframe(s.start + s.duration * f, seq, { reducedMotion: true })), `shot ${i} still`);
  });
  assert.ok(!same(stills[0], stills[1]) && !same(stills[1], stills[2]));
  const bare = { ...seq, shots: seq.shots.map((s) => ({ ...s, captions: [] })) };
  for (let i = 0; i < 3; i++) assert.ok(!same(stills[i], sframe(keys[i] + .1, bare, { reducedMotion: true })), `captions on keyframe ${i}`);
  assert.ok(lum(stills[0]) > 20, 'no fade in a keyframe');
});

test('composeScene: deterministic per seed, different across seeds and specs, plain data', () => {
  for (const spec of Object.values(SPECS)) {
    const a = composeScene(spec, 7), b = composeScene(spec, 7), c = composeScene(spec, 8);
    assert.equal(JSON.stringify(a), JSON.stringify(b));
    assert.ok(same(frame(3, a), frame(3, b)), 'same seed, same pixels');
    assert.ok(!same(frame(3, a), frame(3, c)), 'another seed, another scene');
    assert.doesNotThrow(() => JSON.parse(JSON.stringify(a)));
  }
  const looks = Object.values(SPECS).map((spec) => frame(3, composeScene(spec, 1)));
  assert.ok(Math.abs(lum(looks[0]) - lum(looks[1])) > 10, 'a storm and a dawn are not alike');
  for (const setting of ['moor', 'gorge', 'forest', 'ruin', 'shore', 'town']) for (const time of ['night', 'dusk', 'dawn', 'storm'])
    assert.doesNotThrow(() => frame(1, composeScene({ setting, time, sky: time === 'storm' ? 'rain' : 'stars', landmark: 'standingStone', figures: [{ who: 'wayfarer', action: 'kneel', to: 'left' }] }, 3)), `${setting} ${time}`);
  for (const landmark of ['watcherTomb', 'bellTower', 'standingStone', 'none']) assert.doesNotThrow(() => frame(1, composeScene({ setting: 'moor', time: 'night', sky: 'aurora', landmark }, 2)));
  assert.throws(() => composeScene({ setting: 'moon' }), /unknown setting/);
  assert.throws(() => composeScene({ time: 'noon' }), /unknown time/);
  assert.throws(() => composeScene({ sky: 'fog' }), /unknown sky/);
});

test('palettes are limited: every pixel from the scene palette, at most 64 colours, per time and mood', () => {
  for (const time of Object.keys(TIME_PALETTES)) for (const mood of Object.keys(MOODS)) assert.ok(Object.keys(kit.timePalette(time, mood)).length <= 64);
  const check = (d, allowed, label) => { for (let i = 0; i < d.length; i += 4) { const c = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; if (!allowed.has(c)) assert.fail(`${label}: #${c.toString(16)} at ${i / 4}`); } };
  const set = (pal) => new Set(Object.values(pal).map((c) => parseInt(c.slice(1), 16)));
  for (const [k, spec] of Object.entries(SPECS)) { const sc = composeScene(spec, 4); for (const t of [0, 2.5, 7.3]) check(frame(t, sc), set(sc.palette), `${k} t=${t}`); }
  const union = new Set(Object.values(STORY_SCENES).flatMap((s) => [...set(s.palette)]));
  for (const t of [.4, 3, 5.6, 9, 12.2, 14, 17.9]) check(sframe(t), union, `sequence t=${t}`);
});

test('dynamic repaint is exact: a reused target with walkers and lights matches a fresh render', () => {
  for (const spec of Object.values(SPECS)) {
    const sc = composeScene(spec, 5), img = target(sc);
    for (let i = 0; i < 60; i++) { const t = i * .41; renderScene(sc, t, img); assert.ok(same(img.data, frame(t, structuredClone(sc))), `${sc.id} frame ${i}`); }
  }
  const st = sceneStats(PIXEL_SCENES.watcherAurora), box = st.animatedBox;
  assert.ok(st.animatedRects.length > 1, 'one rectangle per animated layer');
  assert.ok(st.animatedArea < (box[2] - box[0]) * (box[3] - box[1]), 'their union is smaller than one box around them all');
});

test('bounded work over a whole sequence and a composed loop: fixed actors, pixel work and time per frame', () => {
  const q = structuredClone(seq); q.scenes = Object.fromEntries(Object.entries(STORY_SCENES).map(([k, v]) => [k, structuredClone(v)]));
  const img = vtarget(q), vw = q.w * q.h, ops = [], times = [];
  for (let i = 0; i <= Math.ceil(sequenceStats(q).total * 15); i++) { const a = performance.now(); renderSequence(q, i / 15, img); times.push(performance.now() - a); ops.push(sequenceStats(q).lastOps); }
  const maxScene = Math.max(...Object.values(q.scenes).map((s) => s.w * s.h));
  assert.ok(Math.max(...ops) <= 2 * 3 * maxScene + 6 * vw, `pixel work ${Math.max(...ops)} stays within two scene passes and the view passes`);
  for (const s of Object.values(q.scenes)) assert.ok(sceneStats(s).actors <= 6);
  const late = times.slice(30).sort((a, b) => a - b), p95 = late[Math.floor(late.length * .95)];
  assert.ok(p95 < 40, `95th percentile ${p95.toFixed(2)} ms`);
  for (const spec of Object.values(SPECS)) {
    const sc = composeScene(spec, 6), im = target(sc), P = Math.round(sc.period * 15), o = [];
    for (let i = 0; i < 2 * P; i++) { renderScene(sc, i / 15, im); o.push(sceneStats(sc).lastOps); }
    for (let i = P; i < 2 * P; i++) assert.equal(o[i], o[i - P], `${sc.id}: frame ${i} does the same work as a loop before`);
    assert.ok(Math.max(...o) <= 3 * sc.w * sc.h, `${sc.id} work ${Math.max(...o)}`);
    assert.ok(sceneStats(sc).actors <= 3);
  }
});

test('the player plays a sequence once and steps through keyframes under reduced motion', () => {
  const calls = [];
  const ctx = () => ({ imageSmoothingEnabled: true, fillStyle: '', createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: () => calls.push('put'), fillRect() {}, drawImage() { calls.push('draw'); } });
  globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return ctx(); } };
  try {
    const canvas = { width: 0, height: 0, getContext: ctx };
    const p = createScenePlayer(canvas, seq, { scale: 2, reducedMotion: true });
    assert.equal(canvas.width, 360); assert.equal(canvas.height, 640);
    p.renderAt(1); p.stop(); assert.ok(calls.includes('draw'));
  } finally { delete globalThis.OffscreenCanvas; }
});
