// The great tree's crown relics (Tim, 2026-12-24: "the Divine Viscera, and the gate to go to the Skylands, or to enter the great-tree
// dungeon, are still flat two-dimensional things, not beautiful ornate doors or things that speak of a civilization that has come and
// gone... we need to fix that"). In Close View a crown door stands as an authored solid by where it leads (the Sky Gate to a cloud
// hold, the Star Door to a Starfield), with its veil while open and a seal otherwise, and the bloom of Divine Viscera as a reliquary
// with a floating heart; each on the crown's own surface in place of its card. The standard view draws a richer sprite of each,
// lifted to the crown. Presentation only: generation, placement and the save are unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { ASCENDANCY, riteKey, riteRecord } from '../src/ascendancy.ts';
import { validActions } from '../src/interactions.ts';
import { migrateSave } from '../src/types.ts';
import { render, STD_BANDS, STD_BANDS_SWITCH } from '../src/renderer.ts';
import { CLOSE_VIEW_CROWN_RELIC_MODELS, CROWN_RELICS, CROWN_RELIC_KINDS, crownRelicModels, crownRelicPose, crownRelicTriangles, crownDoorFacing } from '../src/close-view-crown-relics.ts';
import { CROWN_RELIC_DRAW, drawCrownDoor, drawVisceraReliquary, drawCrownRest } from '../src/crown-relics-render.ts';
import { modelSupported, modelTriangleCount, writeCloseViewModel, MODEL_MAX_VERTICES, MODEL_FLOATS, LIT_ALPHA } from '../src/close-view-models.ts';
import { CLOSE_VIEW_HOOKS, closeViewHeroFeetZ, closeViewShowing, resetCloseViewCamera, setCloseViewCanvasFactory } from '../src/close-view.ts';
import { closeViewGLStats, resetCloseViewGL } from '../src/close-view-gl.ts';

// The sections, pinned to the versions they were generated at (so a later landscape or feature version never moves them).
const PIN = { landscapeVersion: 45, hamletVersion: 2, travelVersion: 1, seaVersion: 3, dreamVersion: 4, watcherVersion: 1, guideVersion: 1, skyVersion: 3, skyPlace: 2, starPlace: 2, triceratopsHerdVersion: 1, pachyAmbushVersion: 1, landCrabVersion: 1, mireCrocVersion: 1, ironCrocVersion: 1, lemurVersion: 1, skySummitVersion: 1, wayfarerDreadVersion: 1, seedFindVersion: 1, bizarroVersion: 1, quietBossVersion: 1, cacheVersion: 1, deepVersion: 1, buildingVersion: 3, towerVersion: 1, farVersion: 6, compoundVersion: 2, labVersion: 4, castleVersion: 3, pentVersion: 9, sigilVersion: 1, canyonVersion: 1, ascendVersion: 1, coherenceVersion: 1, indoorDungeonVersion: 1 };
const SITES = {
  sky: { x: 78, y: 18, pin: PIN, fp: '05fb74ad8d91354d', stand: [8, 25], far: [6, 25] }, // a Sky Gate on a broad crown (4 x 4)
  star: { x: 80, y: 23, pin: { ...PIN, starPlace: 1 }, fp: '63c51edd5ca0e7c9', stand: [6, 19], far: [4, 19] }, // a Star Door (first Starfield placement)
  rite: { x: 0, y: 11, pin: PIN, fp: 'ace2496ac9bfd778', rite: true, stand: [21, 8], far: [23, 8] }, // a risen rite tree: its bloom and its door
};
// The Crown Sling (crown-sling.ts, laid at load beside the Crown Rest) is left out: it is presentation and interaction, not generation.
const fp = (m: any) => createHash('sha256').update(JSON.stringify([m.canopy, m.canopyDecks || null, m.canopyPaths || null, m.tiles.map((t: any) => [t.kind, t.elev, t.slope, t.leaves, t.pad, t.walk, t.bridge, t.canopy, t.blocked]), m.objects.filter((o: any) => o.kind !== 'crownSling').map((o: any) => [o.id, o.kind, o.x, o.y, o.dest || null, o.state || null])])).digest('hex').slice(0, 16);
function site(key: string, at: number[] | null = null, closeView = true) {
  const S = (SITES as any)[key], s: any = freshSave(); s.seed = 'CLIMB18'; s.maxHp = 400; s.atlas = { [`${S.x},${S.y}`]: { ...S.pin } };
  if (S.rite) s.ascendancy = { [riteKey(S.x, S.y)]: { tries: 1, done: true, risen: true, bloom: false, tree: ASCENDANCY.treeVersion } };
  if (at) { Object.assign(s.session, { area: 'overworld', rx: S.x, ry: S.y, x: at[0], y: at[1] - .25 }); s.overworldCloseView = closeView; s.closeView = closeView; s.closeViewPreset = 'standard'; s.closeViewAutoFollow = false; }
  const g: any = new Game(s, 0); if (!at) { g.rx = S.x; g.ry = S.y; g.loadArea('overworld', false); }
  g.enemies = []; g.presentation = { effectiveQuality: 'full', reduceMotion: true }; return g;
}
const relicsOf = (m: any) => m.objects.filter((o: any) => crownRelicModels(o));
const rgb = (c: number) => [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];

class MockGL {
  uploads: Float32Array[] = []; program: any = null;
  constructor() { let n = 1; const c = new Map(); return new Proxy(this, { get: (o: any, k: any) => { if (k in o) return o[k]; if (typeof k === 'string' && /^[A-Z][A-Z0-9_]+$/.test(k)) { if (!c.has(k)) c.set(k, n++); return c.get(k); } return () => {}; } }); }
  isContextLost() { return false; } getError() { return (this as any).NO_ERROR; } createShader() { return {}; } createProgram() { return { shaders: [] }; } shaderSource(s: any, t: any) { s.text = t; } attachShader(p: any, s: any) { p.shaders.push(s); } useProgram(p: any) { this.program = p; }
  createBuffer() { return {}; } createTexture() { return {}; } createVertexArray() { return {}; } getShaderParameter() { return true; } getProgramParameter(_p: any, k: any) { return k === (this as any).ACTIVE_UNIFORMS || k === (this as any).ACTIVE_ATTRIBUTES ? 0 : true; } getExtension() { return null; }
  bufferData(_t: any, d: any) { if (d instanceof Float32Array && this.program?.shaders?.some((s: any) => s.text.includes('in float a_alpha'))) this.uploads.push(Float32Array.from(d)); }
}
const ctx2d = () => new Proxy({ canvas: null as any, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) },
  { get: (o: any, k: any) => k in o ? o[k] : () => {}, set: (o: any, k: any, v: any) => { o[k] = v; return true; } });
function withGPU(run: (gl: any) => void) {
  const prev = (globalThis as any).WebGL2RenderingContext, gl: any = new MockGL(); (globalThis as any).WebGL2RenderingContext = MockGL;
  setCloseViewCanvasFactory(() => ({ width: 390, height: 844, addEventListener() {}, getContext: (k: string) => k === 'webgl2' ? gl : ctx2d() }));
  CLOSE_VIEW_HOOKS.gl = true; resetCloseViewGL(); resetCloseViewCamera();
  try { run(gl); } finally { CLOSE_VIEW_HOOKS.gl = null; resetCloseViewGL(); resetCloseViewCamera(); setCloseViewCanvasFactory(null); if (prev === undefined) delete (globalThis as any).WebGL2RenderingContext; else (globalThis as any).WebGL2RenderingContext = prev; }
}
const still = (x: number, y: number) => ({ state: { x, y }, consume: () => false, held: () => false });
function frames(g: any, n = 12) { const screen: any = ctx2d(); screen.canvas = { width: 390, height: 844 }; let T = 1000; for (let i = 0; i < n; i++) { T += 16; g.update(.016, still(0, 0), T); render(screen, g, 390, 844, T); } }
// the vertices of one colour in the last model upload: their count and mean height
function colourAt(gl: any, c: number) { const d = gl.uploads.at(-1), [r, gg, b] = rgb(c); let z = 0, n = 0; if (!d) return { n, z };
  for (let i = 0; i < d.length; i += MODEL_FLOATS) if (Math.abs(d[i + 6] - r) < 1e-4 && Math.abs(d[i + 7] - gg) < 1e-4 && Math.abs(d[i + 8] - b) < 1e-4) { z += d[i + 2]; n++; } return { n, z: n ? z / n : NaN }; }

test('the models: each relic is an authored solid of the model stream, within its triangle budget, baked once', () => {
  assert.ok(CROWN_RELICS.budget <= MODEL_MAX_VERTICES / 3, 'the relics\' own budget is within the model cap');
  const budgets: Record<string, number> = {};
  for (const k of CROWN_RELIC_KINDS) { const t = crownRelicTriangles(k); budgets[k] = t;
    assert.ok(modelSupported(k), `${k} is a model`); assert.equal(modelTriangleCount(k), t, `${k}: the model stream carries it whole`);
    assert.ok(t > 0 && t <= CROWN_RELICS.budget, `${k}: ${t} triangles within ${CROWN_RELICS.budget}`); }
  for (const [frame, open, sealed] of Object.values(CROWN_RELICS.gate)) { assert.ok(budgets[frame] >= 200, `${frame} is a real structure (${budgets[frame]})`); assert.ok(budgets[open] > budgets[sealed], 'the open veil is the richer'); }
  assert.ok(budgets.visceraReliquary >= 200 && budgets.visceraHeart >= 150, 'the reliquary and its heart');
  // the glowing parts are lit from within; a seal is dead stone
  const litParts = (k: string) => (CLOSE_VIEW_CROWN_RELIC_MODELS as any)[k].filter((p: any) => p.lit === true).length;
  for (const k of ['crownSkyVeil', 'crownStarVeil', 'visceraHeart', 'visceraReliquary', 'crownRestLit']) assert.ok(litParts(k) > 0, `${k} glows`);
  for (const k of ['crownSkySeal', 'crownStarSeal', 'crownSkyGate', 'crownStarDoor', 'visceraReliquarySpent', 'crownRest']) assert.equal(litParts(k), 0, `${k} does not glow`);
  assert.ok(budgets.crownRest >= 150 && budgets.crownRestLit > budgets.crownRest && budgets.visceraReliquarySpent >= 200, 'the Crown Rest and the empty reliquary are real structures');
  assert.ok(Object.isFrozen(CLOSE_VIEW_CROWN_RELIC_MODELS) && Object.isFrozen(CROWN_RELICS));
  // written twice, the same model: nothing rebuilt or allocated into it per frame
  const out = new Float32Array(MODEL_MAX_VERTICES * MODEL_FLOATS), before = (CLOSE_VIEW_CROWN_RELIC_MODELS as any).crownSkyGate[0].mesh;
  for (const k of CROWN_RELIC_KINDS) { const a = writeCloseViewModel(out, 0, { kind: k, x: 3, y: 4, z: 5, yaw: 1, phase: 0, pace: 0, amount: 0, pose: 'idle', alpha: 1, reduceMotion: true, scale: 1 }); assert.equal(a, crownRelicTriangles(k) * 3 * MODEL_FLOATS, `${k} written whole`); }
  assert.equal((CLOSE_VIEW_CROWN_RELIC_MODELS as any).crownSkyGate[0].mesh, before);
  console.log(`crown relic triangles: ${JSON.stringify(budgets)}`);
});

test('which model: a crown door by where it leads, its veil while open and a seal otherwise; the bloom as its reliquary and heart', () => {
  const G = CROWN_RELICS.gate;
  assert.deepEqual(crownRelicModels({ kind: 'canopyGate', dest: 'cloud', state: 'open' }), [G.cloud[0], G.cloud[1]]);
  assert.deepEqual(crownRelicModels({ kind: 'canopyGate', dest: 'starfield', state: 'open' }), [G.starfield[0], G.starfield[1]]);
  assert.deepEqual(crownRelicModels({ kind: 'canopyGate', dest: 'cloud', state: 'sealed' }), [G.cloud[0], G.cloud[2]]);
  assert.deepEqual(crownRelicModels({ kind: 'canopyGate', dest: 'starfield', state: 'closed' }), [G.starfield[0], G.starfield[2]]);
  assert.deepEqual(crownRelicModels({ kind: 'visceraBloom', state: 'open' }), CROWN_RELICS.bloom);
  assert.deepEqual(crownRelicModels({ kind: 'visceraBloom', state: 'spent' }), ['visceraReliquarySpent'], 'a gathered bloom: its empty reliquary alone');
  assert.deepEqual(crownRelicModels({ kind: 'crownRest', name: 'Crown Rest' }), ['crownRest']); assert.deepEqual(crownRelicModels({ kind: 'crownRest', name: 'Crown Rest' }, true), ['crownRestLit'], 'lit while it is the rest point');
  for (const o of [null, {}, { kind: 'crownRest', keepRest: true }, { kind: 'visceraAltar' }, { kind: 'chest' }]) assert.equal(crownRelicModels(o), null);
  assert.ok(CROWN_RELICS.bloom.length + CROWN_RELICS.rest.length + 2 <= 6, 'a rite crown (rest, reliquary and heart, a door) fits the six prop slots');
  // the doors face the bottom of the map; the heart floats over its bowl, beating and turning, still under reduced motion
  for (const k of ['crownSkyGate', 'crownStarVeil']) assert.deepEqual(crownRelicPose(k, {}, 1234), { lift: 0, yaw: CROWN_RELICS.face, scale: 1 });
  const a = crownRelicPose('visceraHeart', {}, 1000), b = crownRelicPose('visceraHeart', {}, 1700);
  assert.notDeepEqual(a, b, 'it moves'); assert.ok(Math.abs(a.scale - 1) <= CROWN_RELICS.heart.beat && Math.abs(a.lift - CROWN_RELICS.heart.lift) <= CROWN_RELICS.heart.float + 1e-9, 'gently');
  assert.deepEqual(crownRelicPose('visceraHeart', {}, 1000, true), crownRelicPose('visceraHeart', {}, 9000, true), 'still under reduced motion');
  // the veils turn on the model clock (axialSpin), and not under reduced motion
  const out = new Float32Array(MODEL_MAX_VERTICES * MODEL_FLOATS), w = (k: string, t: number, reduce: boolean) => { const n = writeCloseViewModel(out, 0, { kind: k, x: 0, y: 0, z: 0, yaw: 0, phase: 0, pace: 0, amount: 0, pose: 'idle', alpha: 1, reduceMotion: reduce, scale: 1, effectTime: t }); return out.slice(0, n).join(); };
  for (const k of ['crownSkyVeil', 'crownStarVeil']) { assert.ok((CLOSE_VIEW_CROWN_RELIC_MODELS as any)[k].some((p: any) => p.axialSpin), `${k} has turning parts`); assert.notEqual(w(k, 1000, false), w(k, 4000, false), `${k} turns`); assert.equal(w(k, 1000, true), w(k, 4000, true), `${k} still under reduced motion`); }
  for (const k of ['crownSkyGate', 'crownStarDoor', 'visceraReliquary', 'crownSkySeal']) assert.equal(w(k, 1000, false), w(k, 4000, false), `${k} never moves`);
});

test('the crown doors face the middle of their crowns (Tim: "face the centre"), the same way every time', () => {
  let turned = 0;
  for (const [x, y] of [[78, 18], [80, 23], [80, 15], [79, 13], [80, 14], [78, 13], [80, 20], [80, 22]]) { const s: any = freshSave(); s.seed = 'CLIMB18'; s.atlas = { [`${x},${y}`]: { ...PIN } }; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false);
    const m = g.map, door = m.objects.find((o: any) => o.kind === 'canopyGate'); if (!door) continue; const crown = m.tiles.filter((t: any) => t.kind === 'canopyTrunk' && t.elev === m.canopy.top);
    const cx = crown.reduce((q: number, t: any) => q + t.x + .5, 0) / crown.length - door.x - .5, cy = crown.reduce((q: number, t: any) => q + t.y + .5, 0) / crown.length - door.y - .5, yaw = crownDoorFacing(m, door);
    if (Math.hypot(cx, cy) < CROWN_RELICS.facing.least) assert.equal(yaw, CROWN_RELICS.face, `${x},${y}: at the middle it keeps facing south`);
    else { assert.ok(Math.cos(yaw - Math.atan2(cy, cx)) > Math.cos(CROWN_RELICS.facing.snap / 2) - 1e-9, `${x},${y}: toward the middle`); turned++; }
    assert.equal(crownRelicPose('crownSkyGate', door, 1000, false, yaw).yaw, yaw);
    const s2: any = freshSave(); s2.seed = 'CLIMB18'; s2.atlas = { [`${x},${y}`]: { ...PIN } }; const again: any = new Game(s2, 0); again.rx = x; again.ry = y; again.loadArea('overworld', false);
    assert.equal(crownDoorFacing(again.map, again.map.objects.find((o: any) => o.kind === 'canopyGate')), yaw, `${x},${y}: the same on a fresh load`); }
  assert.ok(turned >= 4, `most doors turn to their crowns (${turned})`);
  assert.equal(crownDoorFacing(null, { x: 1, y: 1 }), CROWN_RELICS.face); assert.equal(crownDoorFacing({ tiles: [], canopy: { top: 9 } }, { x: 1, y: 1 }), CROWN_RELICS.face, 'no crown: south');
});

test('a gathered bloom leaves its reliquary standing, empty: nothing to gather again, kept through a reload and a save; old journeys show it too', () => {
  const g = site('rite', SITES.rite.stand), bloom = () => g.map.objects.filter((o: any) => o.kind === 'visceraBloom'), before = Number(g.save.skylands?.viscera) || 0;
  assert.equal(bloom().length, 1); const o = bloom()[0]; assert.equal(o.state, 'open'); g.player.x = o.x; g.player.y = o.y - .25;
  const r = g.interact(undefined, o.id); assert.equal(r.ok, true); assert.equal(g.save.skylands.viscera, before + ASCENDANCY.viscera, 'gathered once');
  assert.equal(bloom().length, 1, 'its reliquary stays'); assert.equal(o.state, 'spent'); assert.deepEqual(o.actions, []); assert.deepEqual(validActions(o, g.save), [], 'nothing to do there');
  assert.deepEqual(crownRelicModels(o), ['visceraReliquarySpent']);
  const again = g.interact('gather', o.id); assert.notEqual(again?.ok, true); assert.equal(g.save.skylands.viscera, before + ASCENDANCY.viscera, 'never paid twice');
  g.snapshotArea(false); g.loadArea('overworld', false); assert.equal(bloom().length, 1, 'one reliquary after a reload'); assert.equal(bloom()[0].state, 'spent'); assert.deepEqual(validActions(bloom()[0], g.save), []);
  const saved: any = migrateSave(JSON.parse(JSON.stringify(g.save))); assert.equal(riteRecord(saved, SITES.rite.x, SITES.rite.y).bloom, true, 'the record is the one it always was (schema unchanged)');
  // an old journey that gathered its bloom before (no object kept): the empty reliquary stands where the bloom was
  const fresh = site('rite').map.objects.find((q: any) => q.kind === 'visceraBloom'), S = SITES.rite, s: any = freshSave(); s.seed = 'CLIMB18'; s.maxHp = 400; s.atlas = { [`${S.x},${S.y}`]: { ...S.pin } };
  s.ascendancy = { [riteKey(S.x, S.y)]: { tries: 1, done: true, risen: true, bloom: true, tree: ASCENDANCY.treeVersion } }; const old: any = new Game(s, 0); old.rx = S.x; old.ry = S.y; old.loadArea('overworld', false);
  const left = old.map.objects.filter((q: any) => q.kind === 'visceraBloom'); assert.equal(left.length, 1); assert.deepEqual([left[0].x, left[0].y, left[0].state, left[0].actions.length], [fresh.x, fresh.y, 'spent', 0]);
  const v0 = Number(old.save.skylands?.viscera) || 0; old.interact('gather', left[0].id); assert.equal(Number(old.save.skylands?.viscera) || 0, v0, 'an old journey is never paid again');
});

test('generation is untouched: the crowns, their doors and the bloom regenerate exactly, and nothing here writes the map', () => {
  for (const key of Object.keys(SITES)) { const g = site(key), m = g.map, S = (SITES as any)[key];
    if (key !== 'star') assert.equal(fp(m), S.fp, `${key}: the section regenerates byte for byte`);
    const before = JSON.stringify(m.objects), rel = relicsOf(m); assert.ok(rel.length, `${key} has a crown relic`);
    for (const o of rel) { const top = m.tiles[o.y * 32 + o.x]; assert.equal(top.kind, 'canopyTrunk', `${o.kind} stands on the crown`); assert.equal(top.elev, m.canopy.top);
      crownRelicModels(o); for (const k of crownRelicModels(o)!) crownRelicPose(k, o, 5000);
      const c: any = ctx2d(); if (o.kind === 'canopyGate') drawCrownDoor(c, o, 32, 5000); else drawVisceraReliquary(c, o, 32, 5000); }
    assert.equal(JSON.stringify(m.objects), before, `${key}: presentation never writes the objects`); }
  const star = site('star').map; assert.equal(fp(star), SITES.star.fp, 'star: the section regenerates byte for byte');
  assert.equal(star.objects.find((o: any) => o.kind === 'canopyGate').dest, 'starfield');
  assert.equal(site('sky').map.objects.find((o: any) => o.kind === 'canopyGate').dest, 'cloud');
  assert.ok(site('rite').map.objects.some((o: any) => o.kind === 'visceraBloom'));
});

test('Close View: each relic stands as its model on the crown, up close and from across it, not as a card', () => withGPU((gl) => {
  const C = CROWN_RELICS.colours, mark: Record<string, number> = { crownSkyVeil: C.sky, crownStarVeil: C.starRune, visceraHeart: C.heart, visceraReliquary: C.altarDark, crownSkyGate: C.pillar, crownRest: C.restMoss, crownRestLit: C.restMoss };
  const centre: Record<string, number> = { crownSkyVeil: 1.72, visceraHeart: CROWN_RELICS.heart.lift - .02 };
  for (const key of Object.keys(SITES)) for (const where of ['stand', 'far']) {
    const S = (SITES as any)[key], g = site(key, S[where]); frames(g);
    assert.equal(closeViewShowing(g), true, `${key} ${where}: Close View draws the crown`);
    assert.ok(g.map.objects.some((o: any) => o.kind === 'crownRest' && crownRelicModels(o)), `${key}: its Crown Rest stands as a relic too`);
    const rel = relicsOf(g.map), want = rel.reduce((n: number, o: any) => n + crownRelicModels(o)!.length, 0);
    assert.ok(closeViewGLStats.props >= want, `${key} ${where}: ${closeViewGLStats.props} props for ${want} relic models`);
    const feet = closeViewHeroFeetZ();
    for (const o of rel) for (const k of crownRelicModels(o)!) { const c = mark[k]; if (c === undefined) continue; const at = colourAt(gl, c);
      assert.ok(at.n > 0, `${key} ${where}: ${k} is in the scene`);
      if (centre[k] !== undefined) assert.ok(Math.abs(at.z - feet - centre[k]) < .2, `${key} ${where}: ${k} stands on the crown (${(at.z - feet).toFixed(2)} over her feet)`); }
    if (key === 'sky') { const d = gl.uploads.at(-1), [r, gg, b] = rgb(C.pillar), P: number[][] = []; // the pillars stand across the way the door faces
      for (let i = 0; i < d.length; i += MODEL_FLOATS) if (Math.abs(d[i + 6] - r) < 1e-4 && Math.abs(d[i + 7] - gg) < 1e-4 && Math.abs(d[i + 8] - b) < 1e-4) P.push([d[i], d[i + 1]]);
      const mx = P.reduce((q, p) => q + p[0], 0) / P.length, my = P.reduce((q, p) => q + p[1], 0) / P.length; let xx = 0, xy = 0, yy = 0; for (const [x, y] of P) { xx += (x - mx) ** 2; xy += (x - mx) * (y - my); yy += (y - my) ** 2; }
      const axis = .5 * Math.atan2(2 * xy, xx - yy), yaw = crownDoorFacing(g.map, rel.find((o: any) => o.kind === 'canopyGate')); assert.ok(Math.abs(Math.cos(axis - yaw)) < .05, `${key} ${where}: the door faces the crown's middle`); }
    if (where !== 'stand') continue;
    // not a card: taking the relics away leaves the billboards as they were and removes their props
    const boards = closeViewGLStats.boards, props = closeViewGLStats.props; g.map.objects = g.map.objects.filter((o: any) => !crownRelicModels(o)); frames(g, 4);
    assert.equal(closeViewGLStats.boards, boards, `${key}: no card stood for a relic`); assert.equal(props - closeViewGLStats.props, want, `${key}: its models were the props`);
  }
}));

// A 2D context that follows the transform and records the filled rectangles and ellipses with their colour, in canvas pixels.
function recorder() {
  let m = [1, 0, 0, 1, 0, 0]; const stack: number[][] = [], calls: any[] = [];
  const mul = (a: number[], b: number[]) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const pt = (x: number, y: number) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const o: any = { canvas: { width: 390, height: 844 }, globalAlpha: 1, fillStyle: '', strokeStyle: '', calls,
    save() { stack.push(m.slice()); }, restore() { m = stack.pop() || [1, 0, 0, 1, 0, 0]; },
    setTransform(a: any, b = 0, c = 0, d = 1, e = 0, f = 0) { m = typeof a === 'object' ? [a.a, a.b, a.c, a.d, a.e, a.f] : [a, b, c, d, e, f]; }, resetTransform() { m = [1, 0, 0, 1, 0, 0]; },
    transform(a: number, b: number, c: number, d: number, e: number, f: number) { m = mul(m, [a, b, c, d, e, f]); }, translate(x: number, y: number) { m = mul(m, [1, 0, 0, 1, x, y]); }, scale(x: number, y: number) { m = mul(m, [x, 0, 0, y, 0, 0]); },
    rotate(r: number) { m = mul(m, [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]); }, getTransform() { return { a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] }; },
    fillRect(x: number, y: number, w: number, h: number) { const [px, py] = pt(x, y); calls.push({ op: 'rect', fill: String(o.fillStyle), x: px, y: py, w: w * Math.hypot(m[0], m[1]), h: h * Math.hypot(m[2], m[3]) }); },
    ellipse(x: number, y: number, rx: number) { const [px, py] = pt(x, y); calls.push({ op: 'ellipse', fill: String(o.fillStyle), x: px, y: py, rx: rx * Math.hypot(m[0], m[1]) }); },
    fill() { calls.push({ op: 'fill', fill: String(o.fillStyle) }); }, stroke() { calls.push({ op: 'stroke', fill: String(o.strokeStyle) }); },
    measureText: () => ({ width: 10 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}), getImageData: () => ({ data: new Uint8ClampedArray(4) }) };
  return new Proxy(o, { get: (t: any, k: any) => k in t ? t[k] : () => {}, set: (t: any, k: any, v: any) => { t[k] = v; return true; } });
}

test('standard view: a richer sprite for each, drawn at the crown\'s height; still under reduced motion', () => {
  // each sprite's own paint: a door by where it leads and its state, the reliquary's gilt and heart
  const D = CROWN_RELIC_DRAW, paint = (fn: (c: any) => void) => { const c = recorder(); fn(c); return c.calls; };
  const fills = (calls: any[]) => new Set(calls.map((q: any) => q.fill));
  const sky = paint((c) => drawCrownDoor(c, { x: 2, y: 2, dest: 'cloud', state: 'open' }, 32, 1000)), sealed = paint((c) => drawCrownDoor(c, { x: 2, y: 2, dest: 'cloud', state: 'sealed' }, 32, 1000));
  const star = paint((c) => drawCrownDoor(c, { x: 2, y: 2, dest: 'starfield', state: 'open' }, 32, 1000)), rel = paint((c) => drawVisceraReliquary(c, { x: 2, y: 2 }, 32, 1000));
  assert.ok(fills(sky).has(D.sky.bronze) && fills(star).has(D.star.void) && !fills(sky).has(D.star.void) && fills(rel).has(D.reliquary.heart) && fills(rel).has(D.reliquary.gilt) && rel.filter((q: any) => q.op === 'rect' && q.fill === D.reliquary.hi).length === 1);
  assert.ok(sky.length >= 20 && star.length >= 20 && rel.length >= 15, 'ornate: many shapes each');
  assert.ok(fills(sealed).has(D.sky.seal) && !fills(sky).has(D.sky.seal), 'a sealed gate shows dead stone');
  const spentRel = paint((c) => drawVisceraReliquary(c, { x: 2, y: 2, state: 'spent' }, 32, 1000)), rest = paint((c) => drawCrownRest(c, { x: 2, y: 2 }, 32, 1000)), restLit = paint((c) => drawCrownRest(c, { x: 2, y: 2 }, 32, 1000, true));
  assert.ok(!fills(spentRel).has(D.reliquary.heart) && fills(spentRel).has(D.spent.bowl), 'an empty reliquary: no heart, a black hollow');
  assert.ok(rest.length >= 20 && fills(rest).has(D.rest.moss) && !fills(rest).has(D.rest.glow) && fills(restLit).has(D.rest.glow), 'the Crown Rest: a ring of stones, its runes lit while it holds you');
  for (const calls of [sky, star, rel]) for (const q of calls) if (q.op === 'rect' || q.op === 'ellipse') assert.ok(q.x > 64 - 32 && q.x < 96 + 32 && q.y > 64 - 32 * 1.4 && q.y < 96 + 8, 'drawn round its tile, rising over it');
  const at = (t: number, s: boolean) => JSON.stringify([paint((c) => drawCrownDoor(c, { x: 2, y: 2, dest: 'cloud', state: 'open' }, 32, t, s)), paint((c) => drawCrownDoor(c, { x: 2, y: 2, dest: 'starfield', state: 'open' }, 32, t, s)), paint((c) => drawVisceraReliquary(c, { x: 2, y: 2 }, 32, t, s))]);
  assert.notEqual(at(1000, false), at(2300, false), 'it moves'); assert.equal(at(1000, true), at(2300, true), 'still under reduced motion');
  // in the game's standard view: lifted to the crown (the same thing copied onto the ground beside the tree, where the Wayfarer stands,
  // is drawn far lower on the screen)
  for (const key of ['sky', 'rite']) { const S = (SITES as any)[key], m0 = site(key).map, pick = (m: any) => m.objects.find((o: any) => (key === 'sky' ? o.kind === 'canopyGate' : o.kind === 'visceraBloom'));
    const r0 = pick(m0), ground = m0.tiles.find((t: any) => t.y === r0.y && !t.canopy && !t.elev && !t.blocked && Math.abs(t.x - r0.x) >= 3 && Math.abs(t.x - r0.x) <= 7);
    assert.ok(ground, `${key}: a ground tile on the relic's row`);
    const g = site(key, [ground.x, ground.y], false), m = g.map, relic = pick(m); frames(g, 2); m.objects.push({ ...relic, id: 'copy', x: ground.x });
    // TREE_STANDARD (STD_CANOPY_BANDS): from the ground the crown and what stands on it are not drawn, only the copy on the ground beside her
    const colour = key === 'sky' ? D.sky.bronze : D.reliquary.hi, drawnFill = (calls: any[]) => calls.filter((q: any) => q.op === 'rect' && q.fill === colour).sort((a: any, b: any) => a.x - b.x);
    g.presentation.reduceMotion = true; const banded = recorder(); render(banded, g, 390, 844, 3000); const bandsOn = STD_BANDS.on, seen = drawnFill(banded.calls);
    STD_BANDS_SWITCH.on = false; const c = recorder(); try { render(c, g, 390, 844, 3000); } finally { STD_BANDS_SWITCH.on = true; } // the art as laid (bands off)
    const hits = drawnFill(c.calls);
    assert.ok(bandsOn && seen.length >= 1 && seen.length < hits.length, `${key}: from the ground only the copy beside her is drawn (${seen.length} of ${hits.length})`);
    // laid as it is drawn, with the bands off: lifted to the crown
    assert.ok(hits.length >= 2, `${key}: both drawn (${hits.length})`);
    const onCrown = (relic.x < ground.x ? hits[0] : hits.at(-1)), onGround = (relic.x < ground.x ? hits.at(-1) : hits[0]), tile = key === 'sky' ? onCrown.w / (.17 * 1.2) : onCrown.w / .04;
    const lift = (onGround.y - onCrown.y) / tile; assert.ok(lift > 3, `${key}: drawn ${lift.toFixed(1)} tiles up, at the crown`); }
});
