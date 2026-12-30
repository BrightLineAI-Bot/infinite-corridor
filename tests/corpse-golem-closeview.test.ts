// The Flesh Giant in Close View's real frame (src/corpse-golem-view.ts golemPlan through close-view.ts buildActorModels): with the
// Charnel Censer in hand, the golem formed and in Wraith form, the GPU path (a stub WebGL2 context, as
// tests/close-view-default-framing.test.ts runs it) draws every frame with no failure and Close View stays on screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLabFixture } from '../src/proving-ground-labs.ts';
import * as CV from '../src/close-view.ts';
import { resetCloseViewGL } from '../src/close-view-gl.ts';
import { render } from '../src/renderer.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { censerItem } from '../src/charnel-censer-find.ts';
import { censerRelease, censerState } from '../src/charnel-censer.ts';
import { remainsState, remainsLay } from '../src/remains.ts';
import { CORPSE_GOLEM as G0, golemSmoke } from '../src/corpse-golem.ts';

const ctx: any = new Proxy({ canvas: null, measureText: () => ({ width: 10 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) }, { get: (o: any, k: any) => k in o ? o[k] : () => {}, set: (o: any, k: any, v: any) => { o[k] = v; return true; } });
class StubGL { constructor() { let next = 1; const c = new Map(); return new Proxy(this, { get: (o: any, k: any) => { if (k in o) return o[k]; if (typeof k === 'string' && /^[A-Z][A-Z0-9_]+$/.test(k)) { if (!c.has(k)) c.set(k, next++); return c.get(k); } return () => {}; } }); }
  isContextLost() { return false; } getError() { return (this as any).NO_ERROR; } getExtension() { return null; } createShader() { return {}; } getShaderParameter() { return true; }
  createProgram() { return {}; } getProgramParameter(_p: any, k: any) { return k === (this as any).ACTIVE_UNIFORMS || k === (this as any).ACTIVE_ATTRIBUTES ? 0 : true; } createBuffer() { return {}; } createVertexArray() { return {}; } createTexture() { return {}; } }

test('Close View draws the Censer and the Flesh Giant (his skinned body, and his Wraith form) with no failed frame', () => {
  const w = 624, h = 868, prev = (globalThis as any).WebGL2RenderingContext, gl: any = new StubGL(); let made = 0;
  (globalThis as any).WebGL2RenderingContext = StubGL; CV.CLOSE_VIEW_HOOKS.gl = true; resetCloseViewGL();
  CV.setCloseViewCanvasFactory(() => { if (++made === 1) return { width: w, height: h, getContext: () => ctx }; return { width: w, height: h, addEventListener() {}, getContext: (k: string) => k === 'webgl2' ? gl : ctx }; });
  try {
    const g: any = createLabFixture({ lab: 'test-tile', scenario: '', now: 1000 }).game, s = g.save; g.enemies = []; s.overworldCloseView = true; s.closeViewAutoFollow = false;
    g.player.x = 16; g.player.y = 26; g.presentation = { effectiveQuality: 'low', reduceMotion: false }; CV.resetCloseViewCamera();
    s.equipment.primary = censerItem(s); s.activeWeaponSlot = 'primary'; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = [G0.field];
    const screen: any = new Proxy({ canvas: { width: w, height: h }, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) }, { get: (o: any, k: any) => k in o ? o[k] : () => {}, set: (o: any, k: any, v: any) => { o[k] = v; return true; } });
    let now = 300000; const f0 = CV.closeViewSwitchStats.failures; const frames = (n) => { for (let i = 0; i < n; i++) { now += 16; g.update(.016, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, aimDrag: () => null }, now); render(screen, g, w, h, now); } };
    frames(60); assert.equal(CV.closeViewShowing(g), true, 'Close View shows with the Censer');
    remainsState(g); for (let i = 0; i < 6; i++) remainsLay(g, g.player.x + .5 + Math.cos(i) * 1.8, g.player.y + .45 + Math.sin(i) * 1.4, 'full');
    censerState(g); g.censer.cd.full = 0; assert.ok(censerRelease(g, now, 2.2)); frames(90); assert.ok(g.corpseGolem?.on, 'the golem stands');
    { const B = CV.closeViewBeasts(); let giant = null; for (let i = 0; i < B.count; i++) if (B.items[i]?.kind === 'flesh-giant') giant = B.items[i]; assert.ok(giant, 'his skinned body is drawn with the beasts'); assert.ok(giant.mesh.triangles <= 1200, `the low tier's body: ${giant.mesh.triangles} triangles`); for (const v of giant.skin) assert.ok(Number.isFinite(v)); }
    for (let i = 0; i < 5; i++) golemSmoke(g, 1); frames(60); assert.ok(g.corpseGolem.wraith > 0, 'Wraith form');
    assert.equal(CV.closeViewShowing(g), true, 'Close View still shows'); assert.equal(CV.closeViewSwitchStats.failures - f0, 0, 'no failed frame');
  } finally { CV.resetCloseViewCamera(); CV.setCloseViewCanvasFactory(null); CV.CLOSE_VIEW_HOOKS.gl = null; resetCloseViewGL(); if (prev === undefined) delete (globalThis as any).WebGL2RenderingContext; else (globalThis as any).WebGL2RenderingContext = prev; }
});
