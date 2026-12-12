// Close View frame cost (2026-12-11): the ground texture's upload covers only the rows that can have changed, and the GPU's
// error flag is sampled, not read every frame. Both must leave the picture and the GL failure fallback exactly as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLabFixture } from '../src/proving-ground-labs.ts';
import { render } from '../src/renderer.ts';
import { CLOSE_VIEW_HOOKS, closeViewShowing, resetCloseViewCamera, setCloseViewCanvasFactory } from '../src/close-view.ts';
import { closeViewGLStats, resetCloseViewGL, GL_ERROR_CHECK } from '../src/close-view-gl.ts';

const W = 390, H = 844;
// A GL that records the ground texture's uploads (texture unit 0 holds it while drawSceneGL uploads) and its getError calls.
class UploadGL {
  lost = false; error = 0; errorCalls = 0; uploads: any[] = []; rectFails = false; active = 0; bound: any = null;
  constructor() { let next = 1; const constants = new Map(); return new Proxy(this, { get: (o: any, k: any) => {
    if (k in o) return o[k];
    if (typeof k === 'string' && /^[A-Z][A-Z0-9_]+$/.test(k)) { if (!constants.has(k)) constants.set(k, next++); return constants.get(k); }
    return () => {};
  } }); }
  isContextLost() { return this.lost; }
  getError() { this.errorCalls++; const e = this.error; this.error = 0; return e || (this as any).NO_ERROR; }
  getExtension() { return null; }
  createShader() { return {}; } getShaderParameter() { return true; } createProgram() { return {}; } createBuffer() { return {}; } createVertexArray() { return {}; }
  createTexture() { return { id: Symbol('texture') }; }
  getProgramParameter(_p: any, k: any) { return k === (this as any).ACTIVE_UNIFORMS || k === (this as any).ACTIVE_ATTRIBUTES ? 0 : true; }
  activeTexture(unit: any) { this.active = unit; } bindTexture(_t: any, tex: any) { this.bound = tex; }
  texImage2D(...a: any[]) { if (this.active === (this as any).TEXTURE0 && a.length === 6) this.uploads.push({ kind: 'alloc', rows: a[5].height, width: a[5].width }); }
  texSubImage2D(...a: any[]) {
    if (this.active !== (this as any).TEXTURE0) return;
    if (a.length === 7) this.uploads.push({ kind: 'whole', rows: a[6].height });
    else { if (this.rectFails) throw new TypeError('no sub-rectangle uploads'); assert.equal(a[2], 0); assert.equal(a[3], 0); assert.equal(a[4], a[8].width); this.uploads.push({ kind: 'rows', rows: a[5] }); }
  }
  drawArrays() {}
}
function ctx2d() { return new Proxy({ canvas: null as any, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) },
  { get: (o: any, k: any) => k in o ? o[k] : () => {}, set: (o: any, k: any, v: any) => { o[k] = v; return true; } }); }
function withGPU(run: (h: any) => void, options: any = {}) {
  const previous = (globalThis as any).WebGL2RenderingContext, gl: any = new UploadGL(); Object.assign(gl, options);
  const screen: any = ctx2d(), ground: any = { width: W, height: H, getContext: () => ctx2d() }; let made = 0; screen.canvas = { width: W, height: H };
  (globalThis as any).WebGL2RenderingContext = UploadGL;
  setCloseViewCanvasFactory(() => { if (++made === 1) return ground; const c: any = { width: W, height: H, addEventListener() {}, getContext: (kind: string) => kind === 'webgl2' ? gl : ctx2d() }; return c; });
  CLOSE_VIEW_HOOKS.gl = true; resetCloseViewGL(); resetCloseViewCamera();
  try { run({ gl, screen, ground }); }
  finally { CLOSE_VIEW_HOOKS.gl = null; resetCloseViewGL(); resetCloseViewCamera(); setCloseViewCanvasFactory(null); if (previous === undefined) delete (globalThis as any).WebGL2RenderingContext; else (globalThis as any).WebGL2RenderingContext = previous; }
}
function game() {
  const g: any = createLabFixture({ lab: 'combat-assets', scenario: 'cleaver-echo-inspection', now: 100000 }).game;
  g.presentation = { effectiveQuality: 'low', reduceMotion: false }; g.lastUpdateNow = 100000; return g;
}
const frame = (h: any, g: any) => { g.lastUpdateNow += 16; render(h.screen, g, W, H, g.lastUpdateNow); return closeViewShowing(g); };

test('the ground texture uploads the ground and the cards in use, and the texture always equals the whole canvas', () => withGPU(h => {
  const g = game(), all = g.enemies.slice();
  // The canvas modelled row by row: a row below this frame's extent (closeViewGLStats.groundRows) is clear, as packBillboards
  // leaves it; each upload copies its rows into the texture model. After every frame the two must match row for row.
  let tex: Int32Array | null = null, sawRows = false, last = 0;
  const crowd = [all.length, 0, all.length, 1, 0, all.length, all.length];
  for (let f = 0; f < crowd.length; f++) {
    g.enemies = all.slice(0, crowd[f]); h.gl.uploads.length = 0;
    assert.equal(frame(h, g), true, `frame ${f} drew with the GPU`);
    const height = h.ground.height, extent = closeViewGLStats.groundRows, canvas = new Int32Array(height).fill(-1).fill(f, 0, extent);
    assert.equal(h.gl.uploads.length, 1, 'one ground upload a frame');
    const up = h.gl.uploads[0];
    if (up.kind === 'alloc') tex = canvas.slice(); else { assert.ok(tex); tex!.set(canvas.subarray(0, up.rows), 0); }
    assert.deepEqual(Array.from(tex!), Array.from(canvas), `frame ${f}: the texture holds exactly the canvas`);
    assert.ok(extent >= Math.ceil(H * .75) && extent <= height, 'the whole ground part always goes up');
    if (up.kind === 'rows') { sawRows = true; assert.ok(up.rows < height, 'the unused atlas stays put'); assert.equal(up.rows, Math.max(extent, last)); }
    last = extent;
  }
  assert.ok(sawRows, 'a partial upload happened');
}));

test('a browser without sub-rectangle uploads falls back to the whole canvas, once and for good', () => withGPU(h => {
  const g = game(); assert.equal(frame(h, g), true); assert.equal(h.gl.uploads[0].kind, 'alloc');
  h.gl.rectFails = true; h.gl.uploads.length = 0; assert.equal(frame(h, g), true); assert.deepEqual(h.gl.uploads.map((u: any) => u.kind), ['whole']);
  h.gl.rectFails = false; h.gl.uploads.length = 0; assert.equal(frame(h, g), true); assert.deepEqual(h.gl.uploads.map((u: any) => u.kind), ['whole']);
}));

test('getError is read every frame (GL_ERROR_CHECK); an error fails over and the rebuilt context is checked again', () => withGPU(h => {
  const g = game(); const n = GL_ERROR_CHECK.warm + 3 * GL_ERROR_CHECK.every;
  // (closeViewGLStats.errorChecks counts the frame's own check; setting a context up reads the flag too)
  const per: number[] = []; for (let i = 0; i < n; i++) { const c0 = closeViewGLStats.errorChecks, e0 = h.gl.errorCalls; assert.equal(frame(h, g), true); per.push(closeViewGLStats.errorChecks - c0);
    if (i > 0) assert.equal(h.gl.errorCalls - e0, per[i], 'no other getError on a steady frame'); }
  assert.deepEqual(per.slice(0, GL_ERROR_CHECK.warm), Array(GL_ERROR_CHECK.warm).fill(1), 'every frame while warm');
  assert.equal(per.reduce((a, b) => a + b, 0), GL_ERROR_CHECK.warm + 3, 'then one in every GL_ERROR_CHECK.every');
  // an error raised on an unsampled frame stays set until the next sampled frame, which falls back to the ordinary view
  h.gl.error = h.gl.INVALID_OPERATION; let shown = 0, failed = -1;
  for (let i = 0; i < GL_ERROR_CHECK.every; i++) { if (frame(h, g)) shown++; else { failed = i; break; } }
  assert.ok(failed >= 0 && failed < GL_ERROR_CHECK.every, 'the error was found within one sampling period');
  assert.equal(h.gl.error, 0, 'and read');
  // the context is rebuilt and checked closely again
  const before = closeViewGLStats.errorChecks; for (let i = 0; i < GL_ERROR_CHECK.warm; i++) frame(h, g);
  assert.equal(closeViewGLStats.errorChecks - before, GL_ERROR_CHECK.warm);
  // context loss is still noticed on the very frame
  const drawn = closeViewGLStats.frames; h.gl.lost = true; frame(h, g); assert.equal(closeViewGLStats.frames, drawn, 'no GPU frame once the context is lost'); assert.equal(closeViewGLStats.lost, true);
}));
