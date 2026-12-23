// CLOSE_VIEW_FRAME_FAILURE_DETAIL (Tim, 2026-12-22, live r1374: "a lot of reliability and consistency issues... it's just kind of
// chopping up"). His diagnostics showed Close View with two failed GPU frames (switches 3, failures 2, holds 1) and lastFailure
// "frame-error", which says only that a frame failed: a GL error flag or an exception, with nothing about which. A headless replay of
// his journey (validating GL and headless Chrome's own WebGL2) drew thousands of frames without one, so the cause is on his device.
// The diagnostics now name it coarsely (the GL error code's name, or the exception's class and the function it was thrown in) and
// how many GPU frames the context had drawn before it, so the next copy says what failed. Nothing else about a frame changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLabFixture } from '../src/proving-ground-labs.ts';
import { render } from '../src/renderer.ts';
import { closeViewRenderDiagnostics, closeViewShowing, closeViewSwitchStats, CLOSE_VIEW_HOOKS, resetCloseViewCamera, setCloseViewCanvasFactory } from '../src/close-view.ts';
import { closeViewGLDiagnostics, closeViewGLErrorDetail, closeViewExceptionDetail, resetCloseViewGL } from '../src/close-view-gl.ts';

class GL {
  lost = false; fault = ''; error = 0; draws = 0;
  constructor() { let id = 1; const constants = new Map(); return new Proxy(this, { get: (o: any, k: any) => {
    if (k in o) return o[k];
    if (typeof k === 'string' && /^[A-Z][A-Z0-9_]+$/.test(k)) { if (!constants.has(k)) constants.set(k, id++); return constants.get(k); }
    return () => {};
  } }); }
  createShader() { return {}; } getShaderParameter() { return true; } createProgram() { return {}; } createBuffer() { return {}; } createTexture() { return {}; } createVertexArray() { return {}; }
  getProgramParameter(_p: any, k: any) { return k === (this as any).ACTIVE_UNIFORMS || k === (this as any).ACTIVE_ATTRIBUTES ? 0 : true; }
  getExtension() { return null; } isContextLost() { return this.lost; }
  getError() { const e = this.error; this.error = 0; return e || (this as any).NO_ERROR; }
  drawArrays() { this.draws++;
    if (this.fault === 'invalid-operation') this.error = (this as any).INVALID_OPERATION;
    if (this.fault === 'out-of-memory') this.error = (this as any).OUT_OF_MEMORY;
    if (this.fault === 'type') { const frame: any = null; return frame.mesh; } // a TypeError thrown in the frame (the message is never reported)
    if (this.fault === 'loss') this.lost = true; }
}
const ctx2d = () => new Proxy({ canvas: null, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) } as any, { get: (o: any, k: any) => k in o ? o[k] : () => {}, set: (o: any, k: any, v: any) => (o[k] = v, true) });
function gpu(run: (h: { gl: any, screen: any }) => void) {
  const previous = (globalThis as any).WebGL2RenderingContext, gl: any = new GL(), screen: any = ctx2d(); screen.canvas = { width: 390, height: 844 }; (globalThis as any).WebGL2RenderingContext = GL;
  setCloseViewCanvasFactory(() => ({ width: 390, height: 844, addEventListener() {}, getContext: (k: string) => k === 'webgl2' ? gl : ctx2d() }) as any);
  CLOSE_VIEW_HOOKS.gl = true; resetCloseViewGL(); resetCloseViewCamera();
  try { run({ gl, screen }); } finally { CLOSE_VIEW_HOOKS.gl = null; resetCloseViewGL(); resetCloseViewCamera(); setCloseViewCanvasFactory(null); if (previous === undefined) delete (globalThis as any).WebGL2RenderingContext; else (globalThis as any).WebGL2RenderingContext = previous; }
}
const game = () => { const g: any = createLabFixture({ lab: 'combat-assets', scenario: 'cleaver-echo-inspection', now: 100000 } as any).game; g.presentation = { effectiveQuality: 'balanced', reduceMotion: false }; return g; };

test('a failed Close View GPU frame names its GL error (or exception) and how many frames the context drew before it', () => gpu(({ gl, screen }) => {
  const g = game(); let now = 100000;
  for (let i = 0; i < 5; i++, now += 16) render(screen, g, 390, 844, now);
  assert.equal(closeViewShowing(g), true, 'Close View is drawn by the GPU');
  const healthy = closeViewGLDiagnostics(); assert.equal(healthy.lastFailure, 'none'); assert.equal(healthy.lastFailureDetail, 'none'); assert.equal(healthy.lastFailureAfter, -1);
  const failures = closeViewSwitchStats.failures;
  gl.fault = 'invalid-operation'; render(screen, g, 390, 844, now); now += 16; gl.fault = '';
  assert.equal(closeViewSwitchStats.failures, failures + 1, 'the frame failed over as before');
  let d = closeViewGLDiagnostics();
  assert.equal(d.lastFailure, 'frame-error'); assert.equal(d.lastFailureDetail, 'gl-invalid-operation'); assert.equal(d.lastFailureAfter, 5, 'five GPU frames drawn in that context before the failure');
  // the retry draws in a fresh context; a good frame leaves the history as it was
  render(screen, g, 390, 844, now); now += 16; assert.equal(closeViewShowing(g), true);
  d = closeViewGLDiagnostics(); assert.equal(d.lastFailureDetail, 'gl-invalid-operation'); assert.equal(d.lastFailureAfter, 5);
  assert.deepEqual(closeViewRenderDiagnostics().gpu, d, 'Copy diagnostics carries the same record');
  // the next failure, on the context's second frame: out of memory
  render(screen, g, 390, 844, now); now += 16;
  gl.fault = 'out-of-memory'; render(screen, g, 390, 844, now + 20000); now += 20016; gl.fault = '';
  d = closeViewGLDiagnostics(); assert.equal(d.lastFailureDetail, 'gl-out-of-memory'); assert.equal(d.lastFailureAfter, 2);
  // an exception thrown while drawing: its class and where, never its message
  render(screen, g, 390, 844, now + 20000); now += 20016;
  gl.fault = 'type'; render(screen, g, 390, 844, now + 20000); now += 20016; gl.fault = '';
  d = closeViewGLDiagnostics(); assert.equal(d.lastFailure, 'frame-error'); assert.match(d.lastFailureDetail, /^exception-typeerror@[\w$.]+$/); assert.doesNotMatch(JSON.stringify(d), /null|reading|mesh/i);
  // a lost context stays its own category, with no stale detail
  render(screen, g, 390, 844, now + 20000); now += 20016;
  gl.fault = 'loss'; render(screen, g, 390, 844, now + 20000); gl.fault = ''; gl.lost = false;
  d = closeViewGLDiagnostics(); assert.equal(d.lastFailure, 'context-lost'); assert.equal(d.lastFailureDetail, 'context-lost');
}));

test('the detail is coarse: a fixed GL error vocabulary, and an exception class plus a function name only', () => {
  const gl = { INVALID_ENUM: 0x500, INVALID_VALUE: 0x501, INVALID_OPERATION: 0x502, OUT_OF_MEMORY: 0x505, INVALID_FRAMEBUFFER_OPERATION: 0x506, CONTEXT_LOST_WEBGL: 0x9242 };
  assert.deepEqual([0x500, 0x501, 0x502, 0x505, 0x506, 0x9242, 0x123].map((e) => closeViewGLErrorDetail(gl, e)), ['gl-invalid-enum', 'gl-invalid-value', 'gl-invalid-operation', 'gl-out-of-memory', 'gl-invalid-framebuffer-operation', 'gl-context-lost', 'gl-other']);
  const e1 = new TypeError('Cannot read properties of undefined (reading "skin") at https://private.invalid/'); e1.stack = 'TypeError: Cannot read properties of undefined\n    at drawBeastsGL (https://x.invalid/src/close-view-beast-gl.js?v=1:2:3)\n    at drawSceneGL (https://x.invalid/a.js:1:1)';
  assert.equal(closeViewExceptionDetail(e1), 'exception-typeerror@drawBeastsGL');
  const e2 = new RangeError('offset is out of bounds'); e2.stack = 'RangeError: offset is out of bounds\n    at Float32Array.set (<anonymous>)\n    at x';
  assert.equal(closeViewExceptionDetail(e2), 'exception-rangeerror@Float32Array.set');
  const e3 = new Error('private'); e3.stack = 'Error: private\n    at https://private.invalid/a.js:1:1';
  assert.equal(closeViewExceptionDetail(e3), 'exception-other');
  assert.equal(closeViewExceptionDetail('a string'), 'exception-other');
  assert.equal(closeViewExceptionDetail(Object.assign(new TypeError('x'), { stack: 'TypeError: x\n    at ' + 'a'.repeat(200) + ' (f.js:1:1)' })), 'exception-typeerror', 'an over-long name is left out');
});
