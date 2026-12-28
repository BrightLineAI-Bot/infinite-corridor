// The canopy stands where it is drawn (Tim, 2026-12-28, in a Hollow Grove: "at the top, the canopy: you just walk through it and fall all
// the time... you get put in random places... the top of the canopy shouldn't be visible when you're on the ground... at the top you
// shouldn't see the bottom"). What was wrong, and what these tests hold (game.ts CANOPY_STAND, close-view.ts deckFeetLift,
// close-view-outdoor.ts CANOPY_BANDS):
// 1. Close View drew her feet on the wood or floor far under the canopy deck the game had her on, in every Grove Ascent (deckFeetLift ran
//    in the open world alone): she was seen walking on the climb 20 levels down, and fell where nothing drawn showed an edge.
// 2. A pause (every menu) and a reload set her down by the floor's rules: on a deck beside a glowcap, root knot or lantern post far below
//    she was moved to the floor, or off the deck to fall (recoverPosition, the load's relocation and the dungeon's arrival settle).
// 3. A deck dropped her the moment her feet left its cells, inside its drawn rim, and a jump that ended on the rim fell (CANOPY_STAND.lip).
// 4. Off a deck onto the tree's wood a level down was a fall (a trunk's crown beside a deck), not a step.
// 5. The floor's knots and caps far below stood as invisible walls beside a deck's edge.
// 6. The tree's levels are seen apart in Close View (CANOPY_BANDS): from the floor the canopy far overhead is lost in the air, at the top
//    the floor far below is, with a cloud deck under the canopy; the grove's goal is never faded.
// No generator changes: every grove and tree keeps its layout byte for byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, CANOPY_STAND, footprintOpen } from '../src/game.ts';
import { dungeonHistory } from '../src/interactions.ts';
import { GROVE_ASCENT } from '../src/grove-ascent.ts';
import { roofDeckIndex, roofDeckAt, roofDecksOfTile, roofDeckById } from '../src/roof-decks.ts';
import { render } from '../src/renderer.ts';
import { OUTDOOR, outdoorRelief, outdoorRoofZ, canopyBands, canopyBandFade, CANOPY_BANDS } from '../src/close-view-outdoor.ts';
import { CLOSE_VIEW_HOOKS, closeViewHeroFeetZ, closeViewShowing, resetCloseViewCamera, setCloseViewCanvasFactory } from '../src/close-view.ts';
import { resetCloseViewGL } from '../src/close-view-gl.ts';

const W = 32, HZ = 30, K = OUTDOOR.terrain.canopyLevel;
const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [.7071, .7071], [-.7071, -.7071], [.7071, -.7071], [-.7071, .7071]];
const SEEDS = ['CANOPY-STAND-1', 'CANOPY-STAND-2', 'CANOPY-STAND-3'];
function loadGrove(seed: string) {
  const s: any = freshSave(); s.seed = seed; s.maxHp = 400; const id = `dungeon:${seed}:g1:5:7:dungeon-gate`;
  const h: any = dungeonHistory(s, id); h.groveAscent = GROVE_ASCENT.version; h.groveDir = 'ascent'; h.generatorVersion = 5;
  const g: any = new Game(s, 0); g.rx = 5; g.ry = 7; g.loadArea('overworld', false);
  s.session.dungeonReturn = { rx: 5, ry: 7, x: 16, y: 16 }; s.session.activeDungeonId = id; g.loadArea('dungeon'); g.player.x = g.map.entry.x; g.player.y = g.map.entry.y; g.settleArrival(); g.player.hp = g.player.maxHp = 400;
  assert.ok(g.map.groveAscent && g.map.canopyDecks?.length, `${seed}: a grove with a canopy`); return g;
}
const inp = (x: number, y: number, jump = false) => { let j = jump; return { state: { x, y }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: () => false }; };
function place(g: any, x: number, y: number, deck: any) { const p = g.player; Object.assign(p, { x, y, jumping: false, hp: 400 }); p.invulnerableUntil = 1e15;
  g.fall = null; g.glide = null; g.jumpUntil = 0; g.skyAir = null; g.deckHop = false; g.wallCling = null; g.droneLift = null; g.coyoteFall = null; g.enemies = []; g.projectiles = []; g.setRoofDeck(deck); }
// what is drawn under the feet at her level: a deck within a step, the tree's wood within a step, or a deck's rim (CANOPY_STAND.lip, less a hair)
function drawnUnder(g: any, L: number, fx: number, fy: number) {
  const tx = Math.floor(fx), ty = Math.floor(fy), t = g.map.tiles[ty * W + tx];
  if (roofDecksOfTile(g.map, ty * W + tx).some((d: any) => Math.abs(d.level - L) <= 1 + 1e-6)) return 'deck';
  if (t?.canopy && Math.abs((t.elev || 0) - L) <= 1 + 1e-6) return 'wood';
  const r = CANOPY_STAND.lip - .01; for (const ox of [-r, 0, r]) for (const oy of [-r, 0, r]) { const X = Math.floor(fx + ox), Y = Math.floor(fy + oy); if (roofDecksOfTile(g.map, Y * W + X).some((d: any) => Math.abs(d.level - L) <= 1e-6)) return 'rim'; }
  return null;
}
// every `stride`th canopy deck cell walked in eight directions until she falls or leaves the canopy
function sweep(g: any, stride: number) {
  const out = { runs: 0, bad: [] as string[], edgeFalls: 0, pastEdge: 0 }; let t = 1e6, k = 0;
  for (const d of roofDeckIndex(g.map).decks) if (d.canopy) for (const i of d.cells) { if (k++ % stride) continue; const x = i % W, y = Math.floor(i / W);
    for (const [dx, dy] of D8) { place(g, x, y - .25, d); out.runs++; const p = g.player;
      for (let n = 0; n < 50; n++) { const lv = g.playerLevel(), had = !!g.fall; g.update(1 / HZ, inp(dx, dy), t += 1000 / HZ);
        if (!had && g.fall) { const L = Math.max(lv, g.fall.from ?? lv), u = drawnUnder(g, L, p.x + .5, p.y + .75); if (u) out.bad.push(`${d.id} ${u} at ${(p.x + .5).toFixed(2)},${(p.y + .75).toFixed(2)} from ${L}`); else out.edgeFalls++; break; }
        if (g.fall || p.hp <= 0) break; const tx = Math.floor(p.x + .5), ty = Math.floor(p.y + .75); if (!g.roofDeck && !roofDecksOfTile(g.map, ty * W + tx).length && !g.map.tiles[ty * W + tx]?.canopy) break; } } }
  return out;
}

test('walking the canopy of fresh groves: no fall while a deck, a bough or a deck\'s rim is drawn under her feet at her level; past the drawn edge she falls', () => {
  for (const seed of SEEDS) { const g = loadGrove(seed), r = sweep(g, 3);
    assert.deepEqual(r.bad.slice(0, 5), [], `${seed}: ${r.bad.length} of ${r.runs} walks fell over drawn canopy`);
    assert.ok(r.edgeFalls > r.runs / 10, `${seed}: walks off the canopy's edges fall (${r.edgeFalls} of ${r.runs})`); }
});

test('a deck\'s edge holds her on its drawn rim (CANOPY_STAND.lip) and drops her once she steps past it', () => {
  const g = loadGrove(SEEDS[0]); let checked = 0, t = 5000;
  for (const d of roofDeckIndex(g.map).decks) { if (!d.canopy || checked >= 6) continue;
    for (const i of d.cells) { const x = i % W, y = Math.floor(i / W); if (roofDecksOfTile(g.map, y * W + x + 1).length || g.map.tiles[y * W + x + 1]?.blocked || g.map.tiles[y * W + x + 1]?.canopy) continue; // open air east
      place(g, x + .2, y - .25, d); let fellAt = NaN;
      for (let n = 0; n < 40 && !Number.isFinite(fellAt); n++) { g.update(1 / HZ, inp(.25, 0), t += 1000 / HZ); if (g.fall) fellAt = g.player.x + .5 - (x + 1); }
      if (!Number.isFinite(fellAt)) continue; checked++;
      assert.ok(fellAt >= CANOPY_STAND.lip - 1e-6 && fellAt < CANOPY_STAND.lip + .08, `${d.id}: the fall begins just past the rim (${fellAt.toFixed(3)} past the cell)`); break; } }
  assert.ok(checked >= 3, `edges checked (${checked})`);
});

// a canopy deck cell with a blocked floor tile (a glowcap, knot, post or root) beside it and no deck over that tile
function besideBlocker(g: any) {
  for (const d of roofDeckIndex(g.map).decks) if (d.canopy) for (const i of d.cells) { const x = i % W, y = Math.floor(i / W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1]]) { const j = (y + dy) * W + x + dx, t = g.map.tiles[j]; if (t?.blocked && !t.canopy && !roofDecksOfTile(g.map, j).length && x + dx > 0 && x + dx < W - 1 && y + dy > 0) return { d, x, y, dx, dy }; } }
  return null;
}
test('a pause, a reload and the deck\'s edge beside a floor blocker far below: she stays where she stood on the deck (no relocation, no invisible wall)', () => {
  let found = 0;
  for (const seed of [...SEEDS, 'CANOPY-STAND-4', 'CANOPY-STAND-5']) { const g = loadGrove(seed), b = besideBlocker(g); if (!b) continue; found++;
    // the box over the blocker, the feet still on the deck
    const x = b.x + b.dx * .3, y = b.y - .25 + (b.dy < 0 ? -.3 : 0); place(g, x, y, b.d); assert.equal(roofDeckAt(g.map, x + .5, y + .75, b.d.level)?.id, b.d.id);
    assert.equal(footprintOpen(g.map, W, x, y, false, false, false, true, b.d.level), true, `${seed}: the floor's blocker ${b.d.level} levels down is no wall beside the deck`);
    g.paused = false; g.setPaused(true, 1000); g.setPaused(false, 1001);
    assert.deepEqual([g.player.x, g.player.y, g.roofDeck?.id], [x, y, b.d.id], `${seed}: a pause keeps her on the deck`);
    const r: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot()))), 9000);
    assert.deepEqual([r.player.x, r.player.y, r.roofDeck?.id, r.playerLevel()], [x, y, b.d.id, b.d.level], `${seed}: a reload keeps her on the deck`);
    // and walked along the edge she is not stopped by the blocker below
    place(g, b.x, b.y - .25, b.d); let t = 7000; for (let n = 0; n < 12; n++) g.update(1 / HZ, inp(b.dx * .5, b.dy * .5), t += 1000 / HZ);
    assert.ok(Math.hypot(g.player.x - b.x, g.player.y + .25 - b.y) > .2, `${seed}: she walks toward the edge over the blocker`); }
  assert.ok(found >= 2, `groves with a deck beside a floor blocker (${found})`);
});

test('off a canopy deck onto the tree\'s wood a level down is a step, not a fall', () => {
  let steps = 0, t = 3000;
  for (const seed of [...SEEDS, 'GA-6', 'GA-7']) { const g = loadGrove(seed);
    for (const d of roofDeckIndex(g.map).decks) if (d.canopy) for (const i of d.cells) { const x = i % W, y = Math.floor(i / W);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + dy) * W + x + dx, q = g.map.tiles[j]; if (!q?.canopy || q.blocked || roofDecksOfTile(g.map, j).length || q.elev !== d.level - 1) continue;
        place(g, x, y - .25, d); let fell = false; const inT = () => Math.floor(g.player.x + .5) === x + dx && Math.floor(g.player.y + .75) === y + dy;
        for (let n = 0; n < 40 && !inT(); n++) { g.update(1 / HZ, inp(dx * .4, dy * .4), t += 1000 / HZ); if (g.fall) fell = true; } for (let n = 0; n < 12 && inT() && g.roofDeck; n++) { g.update(1 / HZ, inp(dx * .2, dy * .2), t += 1000 / HZ); if (g.fall) fell = true; }
        if (Math.floor(g.player.x + .5) !== x + dx || Math.floor(g.player.y + .75) !== y + dy) continue; steps++;
        assert.equal(fell, false, `${seed} ${d.id}: stepped down onto the wood without a fall`); assert.equal(g.playerLevel(), d.level - 1); } }
  }
  assert.ok(steps >= 1, `deck to wood steps found (${steps})`);
});

// Close View, headless (a stand-in GPU, as tests/roof-decks-close-view.test.ts)
class StubGL { constructor() { let next = 1; const c = new Map(); return new Proxy(this, { get: (o: any, k: any) => { if (k in o) return o[k]; if (typeof k === 'string' && /^[A-Z][A-Z0-9_]+$/.test(k)) { if (!c.has(k)) c.set(k, next++); return c.get(k); } return () => {}; } }); }
  isContextLost() { return false; } getError() { return (this as any).NO_ERROR; } getExtension() { return null; } createShader() { return {}; } getShaderParameter() { return true; }
  createProgram() { return {}; } getProgramParameter(_p: any, k: any) { return k === (this as any).ACTIVE_UNIFORMS || k === (this as any).ACTIVE_ATTRIBUTES ? 0 : true; } createBuffer() { return {}; } createVertexArray() { return {}; } createTexture() { return {}; } }
function ctx2d() { return new Proxy({ canvas: null as any, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) },
  { get: (o: any, k: any) => k in o ? o[k] : () => {}, set: (o: any, k: any, v: any) => { o[k] = v; return true; } }); }
function withGPU(run: () => void) {
  const prev = (globalThis as any).WebGL2RenderingContext, gl: any = new StubGL(); let made = 0; (globalThis as any).WebGL2RenderingContext = StubGL;
  setCloseViewCanvasFactory(() => { if (++made === 1) return { width: 390, height: 844, getContext: () => ctx2d() }; return { width: 390, height: 844, addEventListener() {}, getContext: (k: string) => k === 'webgl2' ? gl : ctx2d() }; });
  CLOSE_VIEW_HOOKS.gl = true; resetCloseViewGL(); resetCloseViewCamera();
  try { run(); } finally { CLOSE_VIEW_HOOKS.gl = null; resetCloseViewGL(); resetCloseViewCamera(); setCloseViewCanvasFactory(null); if (prev === undefined) delete (globalThis as any).WebGL2RenderingContext; else (globalThis as any).WebGL2RenderingContext = prev; }
}
test('Close View in a grove draws her feet on the canopy deck she stands on, wherever she walks on it (it drew them on the wood or floor far below)', () => withGPU(() => {
  for (const seed of SEEDS) { const g = loadGrove(seed); g.save.closeView = g.save.overworldCloseView = true; g.save.closeViewPreset = 'standard'; g.save.closeViewAutoFollow = false; g.presentation = { effectiveQuality: 'low', reduceMotion: false };
    const screen: any = ctx2d(); screen.canvas = { width: 390, height: 844 }; let T = 1000, checks = 0;
    const big = roofDeckIndex(g.map).decks.filter((d: any) => d.canopy).sort((a: any, b: any) => b.cells.length - a.cells.length)[0], i = big.cells[Math.floor(big.cells.length / 2)];
    place(g, i % W, Math.floor(i / W) - .25, big);
    for (let n = 0; n < 90; n++) { T += 16; g.update(.016, inp(D8[Math.floor(n / 12) % 8][0] * .5, D8[Math.floor(n / 12) % 8][1] * .5), T); g.enemies = []; render(screen, g, 390, 844, T);
      if (n < 20 || !g.roofDeck || g.fall || g.player.jumping) continue; assert.equal(closeViewShowing(g), true);
      const d = roofDeckById(g.map, g.roofDeck.id), fx = g.player.x + .5, fy = g.player.y + .75, z = outdoorRoofZ(d, fx, fy, outdoorRelief(g.map));
      assert.ok(Math.abs(closeViewHeroFeetZ() - z) < .05, `${seed}: feet drawn at ${closeViewHeroFeetZ().toFixed(2)}, the deck at ${z.toFixed(2)}`); checks++; }
    assert.ok(checks > 20, `${seed}: frames checked (${checks})`); }
}));

// a frame's arrays as close-view-gl.ts keeps them
const frame = () => ({ tower: new Float32Array(4), towerR: new Float32Array(4), towerC: new Float32Array(3), keep: new Float32Array(4), deck: new Float32Array(4), deckP: new Float32Array(4), fog: new Float32Array([.1, .12, .14]) });
test('CANOPY_BANDS: what is drawn at her height: from the floor the canopy far overhead is lost and the climb\'s foot stands clear; climbing, a band round her; at the top the floor is lost under a cloud deck; the goal is kept', () => {
  const g = loadGrove(SEEDS[1]), m = g.map, G = m.groveAscent, lo = Math.min(...m.canopyDecks.filter((d: any) => !(d.tier > 0)).map((d: any) => d.level)), eye = (L: number) => L * K + 2.5;
  const far = (i: number) => Math.hypot(i % W - G.goal.x, Math.floor(i / W) - G.goal.y) > 6, deckPt = m.canopyDecks.find((d: any) => d.level === lo && d.cells.some(far)), di = deckPt.cells.find(far), dx = di % W + .5, dy = Math.floor(di / W) + .5, deckZ = lo * K;
  const at = (L: number) => { const F: any = frame(); canopyBands(F, m, L, 1000, true); return F; };
  // the floor (a grove only): the canopy deck overhead faded to the cap, the climb's first levels clear
  const F0: any = at(0), cap = CANOPY_BANDS.cap;
  assert.ok(canopyBandFade(F0, eye(0), dx, dy, deckZ) >= cap - 1e-6, 'from the floor the canopy is not drawn');
  assert.ok(canopyBandFade(F0, eye(0), dx, dy, 3 * K) < .01, 'from the floor the climb\'s first levels are');
  assert.equal(F0.deck[2], 0, 'no cloud deck on the floor');
  // climbing, half way: what is within a few levels drawn, the floor and the canopy far off faded
  const mid = Math.round(lo / 2), F1: any = at(mid);
  assert.ok(canopyBandFade(F1, eye(mid), dx, dy, (mid + 2) * K) < .01 && canopyBandFade(F1, eye(mid), dx, dy, (mid - 4) * K) < .01, 'a band round her height is drawn');
  assert.ok(canopyBandFade(F1, eye(mid), dx, dy, deckZ) > .5 || lo - mid < 20, 'the canopy far over her fades');
  // the top: the deck she stands on drawn, the floor far below faded to the cap, a cloud deck under the canopy
  const F2: any = at(lo);
  assert.ok(canopyBandFade(F2, eye(lo), dx, dy, deckZ) < .01, 'the deck under her feet is drawn');
  assert.ok(canopyBandFade(F2, eye(lo), 16, 16, 0) >= cap - 1e-6, 'the floor is not drawn from the top');
  assert.ok(F2.deck[2] > .8 && Math.abs(F2.deck[0] - (lo * K - CANOPY_BANDS.top.clouds.under)) < 1e-6, 'a cloud deck lies under the canopy');
  // the goal (the warden's crown) is never faded, from the floor or the top
  for (const [F, L] of [[F0, 0], [F2, lo]] as any[]) assert.ok(canopyBandFade(F, eye(L), G.goal.x + .5, G.goal.y + .5, G.goal.level * K + 1) < .01, `the goal is kept (level ${L})`);
  // the open world keeps its look on the ground (no fade over the eye); off a great tree nothing is set
  const t: any = { map: { canopy: { top: 30 }, canopyDecks: [{ id: 'a', level: 30, cells: [0] }], tiles: [] } }; const F3: any = frame(); canopyBands(F3, t.map, 0, 1000, true);
  assert.equal(F3.towerR[0], 0); const F4: any = frame(); assert.equal(canopyBands(F4, { tiles: [] }, 0, 1000), 0); assert.equal(F4.towerR[0] + F4.tower[0] + F4.keep[3], 0);
});

test('CANOPY_BANDS eases between bands: a climb from the floor to the top changes the fade a little each frame, never in a jump', () => {
  const g = loadGrove(SEEDS[2]), m = g.map, lo = Math.min(...m.canopyDecks.map((d: any) => d.level)); const F: any = frame(); let prev = -1, worst = 0;
  for (let n = 0; n <= 600; n++) { const L = lo * n / 600, now = 1000 + n * 33; canopyBands(F, m, L, now, false); const k = canopyBandFade(F, L * K + 2.5, 16, 16, 0); if (prev >= 0) worst = Math.max(worst, Math.abs(k - prev)); prev = k; }
  assert.ok(worst < .08, `largest change of the floor's fade in one frame (${worst.toFixed(3)})`);
});
