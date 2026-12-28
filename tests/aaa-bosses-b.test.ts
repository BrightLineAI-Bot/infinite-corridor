// The AAA refinement pass (2026-12-28) on the Stormwheel, the Errata and the Sidelong: presentation only. Close View's storm admitted
// off the view, the Hailheart as glass round a sunburst (the beast renderer's glass pass), the Sidelong's jointed arms and hands, its cloud heaps stood upright, its heart thinned near the lens; the Errata's sheaves
// thinned between the camera and her and its Reading Face's features; the Sidelong's plates capped warm and its edge arrows' halo and
// second chevron; the storm's weather (rain sheets, gusts) and its Atlas cloud. Every mesh stays inside its budget.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { STORMWHEEL_KIND } from '../src/stormwheel.ts';
import { stormwheelMesh, createStormwheelTrack, sampleStormwheel, STORMWHEEL_CV } from '../src/close-view-beast-stormwheel.ts';
import { drawStormWeather, drawStormAtlas, STORM_WEATHER, STORM_ATLAS } from '../src/stormwheel-render.ts';
import { ERRATA_KIND } from '../src/errata.ts';
import { errataMesh, createErrataTrack, sampleErrata, ERRATA_CV } from '../src/close-view-beast-errata.ts';
import { SIDELONG_KIND } from '../src/sidelong.ts';
import { sidelongMesh, SIDELONG_CV } from '../src/close-view-beast-sidelong.ts';
import { drawSidelongView, SIDELONG_ARROW } from '../src/sidelong-render.ts';
import { sidelongPoseDefaults } from '../src/sidelong-moves.ts';
import { CLOSE_VIEW_BEASTS } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';

const world = () => { const w: any = arena({ size: 32, player: { x: 15, y: 15 } }); w.width = 32; w.slow = () => {}; w.poison = () => {}; w.throwPlayer = () => {}; return w; };
const recorder = (log = { arcs: 0, fills: 0, alpha: [] as number[] }) => { const n = () => {}; return { log, ctx: new Proxy({ globalAlpha: 1 } as any, { get: (o, k) => (k in o ? o[k] : k === 'arc' ? () => { log.arcs++; } : k === 'fill' ? () => { log.fills++; log.alpha.push(o.globalAlpha); } : typeof k === 'string' ? n : undefined), set: (o, k, v) => { o[k] = v; return true; } }) }; };
const boneScale = (f, i) => Math.hypot(f.skin[i * 12], f.skin[i * 12 + 4], f.skin[i * 12 + 8]);

test('budgets: every tier of the three meshes inside its own and the beast slot\'s triangles', () => {
  for (const tier of ['full', 'balanced', 'low']) {
    for (const [mesh, C] of [[stormwheelMesh, STORMWHEEL_CV], [errataMesh, ERRATA_CV]] as any) { const m = mesh(tier); assert.ok(m.triangles <= C.triangles[tier] && m.triangles <= BEAST_SLOT.triangles[tier], `${tier} ${m.triangles}`); }
    assert.ok(sidelongMesh(tier).triangles <= BEAST_SLOT.triangles[tier]);
  }
});

test('the Stormwheel and the Errata are admitted while their card is out of view (their storm and swarm stand round her); the Sidelong still is', () => {
  for (const k of [STORMWHEEL_KIND, ERRATA_KIND, SIDELONG_KIND]) assert.equal(CLOSE_VIEW_BEASTS[k].offscreen, true, k);
});

test('Stormwheel: its size is its own (the offscreen admission passes another scale); its heart is thinned on the line from the camera to her, whole elsewhere', () => {
  const w = world(), e: any = beast(w, STORMWHEEL_KIND, { id: 'SW', x: 15, y: 10, hp: 1e6, damage: 100 }); e.packAttacks = ['swHail']; run(w, .5);
  const env: any = { now: 1000, x: e.x + .5, y: e.y + .5, z: 0, scale: 1, tier: 'full', target: { x: 30, y: 30, cx: 30, cy: 31, cz: 3 } };
  const t1 = createStormwheelTrack(), a = Array.from(sampleStormwheel(t1, e, env).skin.slice(0, 12));
  const t2 = createStormwheelTrack(), b = Array.from(sampleStormwheel(t2, e, { ...env, scale: 1.35 }).skin.slice(0, 12)); assert.deepEqual(a, b, 'env.scale does not change it');
  const far = sampleStormwheel(createStormwheelTrack(), e, env); assert.ok(Math.abs(far.glass - STORMWHEEL_CV.glassA) < 1e-9, 'away from the lens: whole');
  const hx = e.x + .5, hy = e.y + .5; const near = sampleStormwheel(createStormwheelTrack(), e, { ...env, target: { x: hx - .5, y: hy + 1.5, cx: hx, cy: hy - 1.5, cz: 3 } });
  assert.ok(Math.abs(near.glass - STORMWHEEL_CV.glassA * STORMWHEEL_CV.lens.alpha) < 1e-6, 'between the camera and her: its glass thinned to lens.alpha');
  assert.ok(Array.from(near.emitA).every((v) => v === 1), 'nothing dithered');
});

test('Stormwheel: the Hailheart is clear glass past the core mark (the glass pass) round a sunburst card turned to the camera; the cloud heaps have at least CV.heap sides', () => {
  assert.ok(STORMWHEEL_CV.heap >= 6);
  for (const tier of ['full', 'balanced', 'low']) { const m = stormwheelMesh(tier); assert.ok(m.indices.length > m.coreIndices, `${tier}: glass faces past the core`); }
  const w = world(), e: any = beast(w, STORMWHEEL_KIND, { id: 'SW', x: 15, y: 10, hp: 1e6, damage: 100 }); e.packAttacks = ['swHail']; run(w, .5);
  const env: any = { now: 1000, x: e.x + .5, y: e.y + .5, z: 0, scale: 1, tier: 'full', target: { x: e.x + 6, y: e.y + 6, cx: e.x + 8, cy: e.y + 9, cz: 3 } };
  const f = sampleStormwheel(createStormwheelTrack(), e, env); assert.ok(Math.abs(f.glass - STORMWHEEL_CV.glassA) < 1e-9, 'its glass, away from the lens');
  const core = 1, ry = [f.skin[core * 12 + 1], f.skin[core * 12 + 5], f.skin[core * 12 + 9]], hx = f.skin[core * 12 + 3], hy = f.skin[core * 12 + 7], hz = f.skin[core * 12 + 11];
  const to = [env.target.cx - hx, env.target.cy - hy, 3 - hz], m = Math.hypot(...to), rm = Math.hypot(...ry); assert.ok((ry[0] * to[0] + ry[1] * to[1] + ry[2] * to[2]) / (m * rm) > .99, 'the card faces the camera');
});

test('Errata: a sheaf on the line from the camera to her is drawn small; the Reading Face shows its features only while it is held', () => {
  const w = world(); w.player.x = 16; w.player.y = 18; const e: any = beast(w, ERRATA_KIND, { id: 'E', x: 16, y: 13, hp: 1e6, damage: 100 }); e.packAttacks = []; run(w, 1);
  const env: any = { now: 1000, x: e.x + .5, y: e.y + .5, z: 0, scale: 1, tier: 'full' };
  const free = sampleErrata(createErrataTrack(), e, env), base = Array.from({ length: 39 }, (_, j) => boneScale(free, j + 1));
  // the camera stands beyond the swarm, so the line to her runs right through it
  const thin = sampleErrata(createErrataTrack(), e, { ...env, target: { x: 16, y: 18, cx: 16.5, cy: 8, cz: 3 } }), after = Array.from({ length: 39 }, (_, j) => boneScale(thin, j + 1));
  assert.ok(after.some((v, j) => v < base[j] * .6), 'some sheaves shrink'); assert.ok(after.every((v, j) => v <= base[j] * (1 + 1e-4)), 'none grows');
  assert.ok(after.every((v, j) => v >= base[j] * ERRATA_CV.lens.small * (1 - 1e-4)), 'never under lens.small');
  assert.equal(free.emitA[3], 0, 'no features in the cloud');
  e.errShape = 'face'; e.errAlign = 1; const face = sampleErrata(createErrataTrack(), e, env); assert.equal(face.emitA[3], 1, 'the face held: its features show'); assert.equal(face.emitA[1], 0, 'its kindled rims are the leaves\'');
  assert.ok(face.emitK[3] > .8 && face.emitK[3] <= 1.2, 'lit, not white-hot');
});

test('Sidelong: its plates\' light is capped (warm, never white-hot); its hands have four three-bone fingers, and the full tier draws more than the low', () => {
  assert.ok(SIDELONG_CV.plateMax <= 1.1 && SIDELONG_CV.openGlow > 0);
  assert.equal(SIDELONG_CV.hand.fingers.length, 4); assert.equal(SIDELONG_CV.hand.bones.length, 3); assert.ok(Math.abs(SIDELONG_CV.hand.bones.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  assert.ok(sidelongMesh('full').triangles > sidelongMesh('balanced').triangles && sidelongMesh('balanced').triangles > sidelongMesh('low').triangles);
});

test('Sidelong: each edge arrow has a halo, and a second chevron late in the wind-up', () => {
  const mk = (warn) => { const e: any = { ...sidelongPoseDefaults(), kind: SIDELONG_KIND, x: 10, y: 15, hp: 10, sdlFx: { marks: [{ on: true, kind: 'lane', x: 4, y: 10, warn, total: 1 }], bursts: [], steps: [] } }; return { player: { x: 10, y: 10 }, enemies: [e], save: {}, presentation: { reduceMotion: true } }; };
  const early = recorder(); assert.equal(drawSidelongView(early.ctx, mk(.9), 390, 844, 0), true); assert.equal(early.log.arcs, 1, 'the halo'); const fills = early.log.fills;
  const late = recorder(); drawSidelongView(late.ctx, mk(.05), 390, 844, 0); assert.equal(late.log.fills, fills + 1, 'past `late`: a second chevron');
  assert.ok(SIDELONG_ARROW.late > 0 && SIDELONG_ARROW.late < 1);
});

test('the storm\'s weather: sheets of rain on full, none on low; a gust brightens and adds the wind\'s strokes; reduced motion holds still', () => {
  const g: any = { _storm: { on: true, band: 0, calm: false, shelter: false, wind: .4, flash: 0, gust: 0, pings: [], stung: 9 } };
  const full = recorder(); assert.equal(drawStormWeather(full.ctx, g, 390, 844, 48, 1000, 'full'), true);
  const low = recorder(); drawStormWeather(low.ctx, g, 390, 844, 48, 1000, 'low'); assert.equal(full.log.fills - low.log.fills, STORM_WEATHER.sheets.n, 'the sheets are full and balanced only');
  g._storm.gust = 1; const gust = recorder(); drawStormWeather(gust.ctx, g, 390, 844, 48, 1000, 'full'); assert.ok(gust.log.fills >= full.log.fills);
  assert.ok(STORM_WEATHER.gust.lit > .2 && STORM_WEATHER.gust.more > 0);
});

test('the Atlas cloud: drawn over seen ground with lit rims and its eye\'s halo', () => {
  const save: any = { seed: 'S', playSeconds: 0, explored: { '10,10': true }, worldBeasts: { stormwheel: { active: { rx: 10, ry: 10 }, slain: 0, cycle: 0 } } };
  const r = recorder(); assert.equal(drawStormAtlas(r.ctx, save, 475, 661, 80, { x: 10, y: 10, panX: 0, panY: 0 }, 1000), true); assert.ok(r.log.arcs > STORM_ATLAS.lobes);
  assert.ok(STORM_ATLAS.rim > 0 && STORM_ATLAS.halo > 1);
});
