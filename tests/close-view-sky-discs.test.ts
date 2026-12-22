// CLOSE_VIEW_SKY_DISCS (Tim, 2026-12-22: "the platforms should be 3D floating platforms in Close View, so they look realistic";
// "your shadow should just show where you are actually going to fall"): a skyway's floating discs are solids at their real
// height in Close View, the Wayfarer stands on them, hops between them and falls off them at Close View's level height, and
// her shadow lies on the disc she will land on (the ground under a gap). Before, the discs were painted flat on the ground and
// she stood on the ground under them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { render } from '../src/renderer.ts';
import { skylandSection } from '../src/skylands.ts';
import { LIFT_PER_LEVEL } from '../src/landscape.ts';
import { OUTDOOR, OUTDOOR_FLOATS, CLOSE_VIEW_SKY_DISCS, outdoorDiscMesh, outdoorRelief, outdoorScene, outdoorSurfaceZ } from '../src/close-view-outdoor.ts';
import { CLOSE_VIEW_HOOKS, closeViewHeroFeetZ, closeViewShowing, closeViewDiscShadowZ, resetCloseViewCamera, setCloseViewCanvasFactory } from '../src/close-view.ts';
import { resetCloseViewGL } from '../src/close-view-gl.ts';

const L = OUTDOOR.terrain.level;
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
// Close View over the skyway of seed SKY, section 38,0 (a chain north, then west); each frame a game update and a render.
function skyway() {
  const s: any = freshSave(); s.seed = 'SKY'; assert.ok(skylandSection('SKY', 38, 0)); s.maxHp = 400; Object.assign(s.session, { area: 'overworld', rx: 38, ry: 0, x: 16, y: 16 });
  const g: any = new Game(s, 0); g.enemies = []; g.player.hp = 400; assert.ok(g.map.skyDiscs?.length >= 4);
  g.save.overworldCloseView = true; g.save.closeViewPreset = 'standard'; g.save.closeViewAutoFollow = false; g.presentation = { effectiveQuality: 'low', reduceMotion: false };
  const screen: any = ctx2d(); screen.canvas = { width: 390, height: 844 }; let T = 1000;
  const frame = (x = 0, y = 0, jump = false) => { T += 16; g.update(.016, inp(x, y, jump), T); render(screen, g, 390, 844, T); return T; };
  return { g, frame, D: g.map.skyDiscs };
}
const inp = (x: number, y: number, jump = false) => { let j = jump; return { state: { x, y }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: () => false }; };
const top = (g: any, d: any) => outdoorSurfaceZ(outdoorRelief(g.map), d.x, d.y) + d.level * L;
const standOn = (g: any, d: any, dx = 0, dy = 0) => { g.skyLevel = d.level; g.player.x = d.x + dx - .5; g.player.y = d.y + dy - .75; };

const near = (a: number, b: number, e = .02) => Math.abs(a - b) <= e;

test('the discs are solids at their real height: a top at level x the level height over the ground, a rim and an underside below', () => {
  const { g, D } = skyway(), R = outdoorRelief(g.map), sc: any = outdoorScene(g.map, true), V = sc.solids.data, K = OUTDOOR_FLOATS, C = CLOSE_VIEW_SKY_DISCS;
  assert.equal(sc.mesh.discs, D.length, 'every disc is built');
  for (const d of D) { let hi = -Infinity, lo = Infinity, onTop = 0;
    for (let v = 0; v < sc.solids.verts; v++) { const o = v * K, x = V[o], y = V[o + 1], z = V[o + 2]; if (Math.hypot(x - d.x, y - d.y) > d.r + 1e-3) continue; if (z > hi) hi = z; if (z < lo) lo = z; if (near(z, top(g, d), 1e-4)) onTop++; }
    assert.ok(near(hi, top(g, d), 1e-4), `disc ${d.level}: its top at ${top(g, d).toFixed(2)} (${hi.toFixed(2)})`);
    assert.ok(near(hi, outdoorSurfaceZ(R, d.x, d.y) + d.level * L, 1e-4) && hi > .9 * L, 'a level is Close View\'s level height, not flat on the ground');
    assert.ok(onTop >= C.sides * 3, `disc ${d.level}: a whole top (${onTop})`);
    assert.ok(near(lo, top(g, d) - C.rim - C.under - C.keel, 1e-4), `disc ${d.level}: a rim and underside under the top`); }
  const flat = outdoorDiscMesh(g.map, null); let hi = -Infinity; for (let v = 0; v < flat.verts; v++) hi = Math.max(hi, flat.data[v * K + 2]);
  assert.ok(near(hi, D.at(-1).level * LIFT_PER_LEVEL, 1e-6), 'off the relief, at the flat floor\'s level height');
  assert.equal(outdoorDiscMesh({ tiles: [] }, null).verts, 0, 'no discs, nothing built');
});

test('standing on a disc the feet are on its top; on the ground beneath it they stay on the ground', () => withGPU(() => {
  const { g, frame, D } = skyway();
  for (const d of D) { standOn(g, d); for (let i = 0; i < 30; i++) frame(); assert.equal(closeViewShowing(g), true); assert.equal(g.skyLevel, d.level);
    assert.ok(near(closeViewHeroFeetZ(), top(g, d)), `on disc ${d.level}: feet ${closeViewHeroFeetZ().toFixed(2)}, top ${top(g, d).toFixed(2)}`);
    assert.ok(near(closeViewDiscShadowZ(g, 1e12), top(g, d)), 'her shadow on it'); }
  g.skyLevel = 0; g.player.x = D[2].x - .5; g.player.y = D[2].y - .75; for (let i = 0; i < 40; i++) frame(); assert.equal(g.skyLevel, 0);
  assert.ok(closeViewHeroFeetZ() < top(g, D[0]) - .9 * L, `under disc 3 she stands on the ground (${closeViewHeroFeetZ().toFixed(2)})`);
  assert.ok(Number.isNaN(closeViewDiscShadowZ(g, 1e12)), 'and her shadow is on the ground');
}));

test('a hop from disc to disc: held at the launch top over the gap, shadow on the ground there, and onto the next top', () => withGPU(() => {
  const { g, frame, D } = skyway(), a = D[1], b = D[2], dir = Math.sign(b.x - a.x); assert.ok(dir && near(a.y, b.y, .01));
  standOn(g, a, .6 * dir); for (let i = 0; i < 40; i++) frame();
  const rows: any[] = []; for (let i = 0; i < 70; i++) { const T = frame(dir, 0, i === 0); rows.push({ lvl: g.skyLevel, jump: T < g.jumpUntil, fx: g.player.x + .5, feet: closeViewHeroFeetZ(), shadow: closeViewDiscShadowZ(g, T) }); }
  assert.equal(g.skyLevel, b.level, 'landed on the next disc');
  const air = rows.filter((r) => r.jump); assert.ok(air.length > 10);
  assert.ok(air.every((r) => r.feet >= top(g, a) - 1e-6), 'never under the top she left while in the air');
  assert.ok(Math.max(...air.map((r) => r.feet)) > top(g, a) + .5 * L, 'a real arc');
  for (const r of air) { const over = Math.abs(r.fx - a.x) <= a.r ? a : Math.abs(r.fx - b.x) <= b.r ? b : null; // a and b share a row
    if (over) assert.ok(near(r.shadow, top(g, over)), `over disc ${over.level}: shadow on its top (${r.shadow})`); else assert.ok(Number.isNaN(r.shadow), 'over the gap: the ground'); }
  assert.ok(air.some((r) => Number.isNaN(r.shadow)), 'the gap was crossed');
  assert.ok(near(rows.at(-1).feet, top(g, b)), `on the next disc's top (${rows.at(-1).feet.toFixed(2)})`);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i].feet - rows[i - 1].feet < .35 * L, `no pop up at frame ${i}`);
}));

test('a jump up from beneath the first disc rises onto its top; a step off a disc falls to the ground, its shadow there', () => withGPU(() => {
  const { g, frame, D } = skyway(), d = D[0]; g.skyLevel = 0; g.player.x = d.x - .5; g.player.y = d.y - .75 + .3; for (let i = 0; i < 40; i++) frame();
  for (let i = 0; i < 60; i++) frame(0, 0, i === 0); assert.equal(g.skyLevel, 1); assert.ok(near(closeViewHeroFeetZ(), top(g, d)), `up on it (${closeViewHeroFeetZ().toFixed(2)})`);
  // off disc 2 away from the chain: a fall (release 1365, FALL_MODES.discs), drawn at the fall's height down to the ground
  const c = D[1]; standOn(g, c); for (let i = 0; i < 30; i++) frame(); const away = Math.sign(c.x - D[2].x) || 1; let fell = false, last = closeViewHeroFeetZ();
  for (let i = 0; i < 120; i++) { const T = frame(away, 0); if (g.fall) { fell = true; assert.ok(Number.isNaN(closeViewDiscShadowZ(g, T)) || near(closeViewDiscShadowZ(g, T), top(g, D[0])), 'the shadow on what the fall comes down on');
      assert.ok(closeViewHeroFeetZ() <= last + 1e-6, 'falling, never rising'); } last = closeViewHeroFeetZ(); }
  assert.ok(fell, 'stepping off fell'); assert.equal(g.skyLevel, 0); assert.ok(closeViewHeroFeetZ() < top(g, D[0]) - .5 * L, `down on the ground (${closeViewHeroFeetZ().toFixed(2)})`);
  // a fall over a disc it can be caught by: the shadow on that disc's top; under its top, the ground
  standOn(g, D[1]); g.skyLevel = 0; g.fall = { z: 2.6, vz: -1 }; assert.ok(near(closeViewDiscShadowZ(g, 1e12), top(g, D[1])));
  g.fall = { z: 1.6, vz: -1 }; assert.ok(Number.isNaN(closeViewDiscShadowZ(g, 1e12)) || closeViewDiscShadowZ(g, 1e12) < top(g, D[1])); g.fall = null;
}));
