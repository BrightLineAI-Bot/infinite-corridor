// Orbs round the Wayfarer ride at her waist in Close View (Tim, 2026-12-11: "the aether or its... floating orbs just lay on the
// floor or rotate around you on the floor; they should be around waist height"). The Aether Orrery's ring (and its orb round the
// Shadow Clone, and the orbs it looses) and Orbit Volley's gathered orbs are native orbs placed by close-view.ts
// CLOSE_VIEW_ORB_WAIST over her drawn body. Standard View is unchanged. Synthetic fixtures, a mock GPU.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLabFixture } from '../src/proving-ground-labs.ts';
import { render } from '../src/renderer.ts';
import { drawRangedEffects } from '../src/combat-visuals.ts';
import { drawOrrery } from '../src/tool-forms.ts';
import { drawOrbit, orbitCount, ORBIT } from '../src/orbit-volley.ts';
import { CLOSE_VIEW_HOOKS, CLOSE_VIEW_ORB_WAIST, closeViewAuxActor, resetCloseViewCamera, setCloseViewCanvasFactory } from '../src/close-view.ts';
import { closeViewGLStats, resetCloseViewGL } from '../src/close-view-gl.ts';

function fixture(id: string) { const { game: g }: any = createLabFixture({ lab: 'creature-assets', scenario: id, now: 100000 }); g.enemies = []; g.presentation = { effectiveQuality: 'full', reduceMotion: true }; return g; }
function layer(g: any, run: () => void) { const fn = (c: any, w: number, h: number, shots: any) => drawRangedEffects(c, g, w, h, shots); CLOSE_VIEW_HOOKS.groundLayers.push(fn); try { run(); } finally { CLOSE_VIEW_HOOKS.groundLayers.splice(CLOSE_VIEW_HOOKS.groundLayers.indexOf(fn), 1); } }
const ctx=(log=[])=>new Proxy({canvas:null,globalAlpha:1,measureText:()=>({width:10}),getTransform:()=>({a:1,b:0,c:0,d:1,e:0,f:0}),createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),createPattern:()=>({})},{get:(o,k)=>k in o?o[k]:(...args)=>log.push([k,...args]),set:(o,k,v)=>{o[k]=v;return true;}});
class MockGL {
  uploads=[];program=null;
  constructor(){let n=1;const c=new Map();return new Proxy(this,{get:(o,k)=>{if(k in o)return o[k];if(typeof k==='string'&&/^[A-Z][A-Z0-9_]+$/.test(k)){if(!c.has(k))c.set(k,n++);return c.get(k);}return()=>{};}});}
  isContextLost(){return false;}createShader(){return{};}createProgram(){return{shaders:[]};}shaderSource(s,t){s.text=t;}attachShader(p,s){p.shaders.push(s);}useProgram(p){this.program=p;}createBuffer(){return{};}createTexture(){return{};}createVertexArray(){return{};}getShaderParameter(){return true;}getProgramParameter(p,k){return k===this.ACTIVE_UNIFORMS||k===this.ACTIVE_ATTRIBUTES?0:true;}getExtension(){return null;}
  bufferData(t,d){if(d instanceof Float32Array&&this.program?.shaders?.some(s=>s.text.includes('in float a_alpha')))this.uploads.push(Float32Array.from(d));}
}
function gpu(run: (screen: any) => void) {
  const old = (globalThis as any).WebGL2RenderingContext; (globalThis as any).WebGL2RenderingContext = MockGL; const gl = new MockGL(), screen = ctx(), canvas = { width: 390, height: 844, addEventListener() {}, getContext: (k: string) => (k === 'webgl2' ? gl : ctx()) };
  screen.canvas = canvas; setCloseViewCanvasFactory(() => canvas); CLOSE_VIEW_HOOKS.gl = true; resetCloseViewGL();
  try { run(screen); } finally { CLOSE_VIEW_HOOKS.gl = null; resetCloseViewGL(); setCloseViewCanvasFactory(null); if (old === undefined) delete (globalThis as any).WebGL2RenderingContext; else (globalThis as any).WebGL2RenderingContext = old; }
}
const W = CLOSE_VIEW_ORB_WAIST, frame = (g: any, screen: any) => { resetCloseViewCamera(); layer(g, () => render(screen, g, 390, 844, 100050)); };
const heroWaist = (g: any, head = W.height) => { const hero = closeViewAuxActor(g.player); assert.ok(hero, 'the Wayfarer is drawn as a model'); return hero.z + W.share * head; };

test('the waist is data: about half way up the drawn Wayfarer', () => {
  assert.ok(W.share > .45 && W.share < .65 && Math.abs(W.height - 1.68 * .82) < 1e-9 && W.seated > 0);
});

test('the Orrery\'s ring rides at her waist over her drawn body, on foot and in the robot; what it looses, at a waist over the ground', () => gpu((screen) => {
  for (const robot of [false, true]) {
    const g = fixture('aether-orrery'); if (robot) g.save.mech = { built: true, active: true, plate: 15, fuel: 3, cooldown: 0, empowered: false };
    const h = g.orrery.halo; assert.ok(h?.n >= 1, 'the ring is up'); frame(g, screen);
    assert.ok(closeViewGLStats.auxKinds.nativeOrb >= 1, 'drawn as native orbs');
    const hero = closeViewAuxActor(g.player), head = robot ? 1.49 * .82 * 1.12 : W.height;
    if (robot) assert.ok(hero.kind.startsWith('playerRobot'), hero.kind);
    for (let i = 0; i < h.n; i++) { const orb = closeViewAuxActor(h.pts[i]); assert.ok(orb, `ring orb ${i} drawn`); assert.ok(Math.abs(orb.z - heroWaist(g, head)) < 1e-9, `${robot ? 'robot' : 'foot'}: ring orb ${i} at her waist (${orb.z})`);
      assert.ok(orb.z - hero.z > .6, 'off the floor'); }
    for (const p of g.projectiles.filter((q: any) => q.orrery === 'orb')) { const orb = closeViewAuxActor(p); if (orb) assert.ok(Math.abs(orb.z - hero.z - W.share * W.height) < 1e-6, `a loosed orb at a standing waist over the (flat) ground (${orb.z - hero.z})`); }
  }
}));

test('the Orrery\'s ring follows her drawn body as it rises (a lifted body carries it)', () => gpu((screen) => {
  const g = fixture('aether-orrery'); frame(g, screen); const z0 = closeViewAuxActor(g.orrery.halo.pts[0]).z, hero0 = closeViewAuxActor(g.player).z;
  g.save.mech = { built: true, active: true, plate: 15, fuel: 3, cooldown: 0, empowered: true }; g.mechBoosting = true; frame(g, screen); // the power suit, lifted on its thrust
  const hero1 = closeViewAuxActor(g.player); assert.ok(hero1.kind.startsWith('playerPowerSuit'), hero1.kind);
  assert.ok(hero1.z >= hero0, 'the suit rides at least as high'); assert.ok(Math.abs(closeViewAuxActor(g.orrery.halo.pts[0]).z - (hero1.z + W.share * 1.68 * .82)) < 1e-9, 'the ring rides with the body');
  assert.ok(Number.isFinite(z0));
}));

test('Orbit Volley\'s gathered orbs circle her waist in Close View; Standard View draws them as before', () => gpu((screen) => {
  const g = fixture('aether-orrery'); g.orrery.halo = null; g.projectiles = []; g.lastUpdateNow = 100040; g.orbit = { start: 100000, where: `${g.area}:${g.areaId()}` };
  const n = orbitCount(.04), plain: any[] = [], floor: any[] = [], specs: any[] = [];
  drawOrbit(ctx(plain), g, (q: any) => [q.x * 32, q.y * 32], 32, 0);
  drawOrbit(ctx(floor), g, (q: any) => [q.x * 32, q.y * 32], 32, 0, { captureActor: (q: any) => (specs.push(q), true) });
  assert.equal(plain.filter((x) => x[0] === 'arc').length, n * 2 + 1, 'Standard View: a glow and a body per orb, and the time ring');
  assert.equal(specs.length, n); assert.equal(floor.filter((x) => x[0] === 'arc').length, n + 1, 'captured: only the glow per orb stays on the ground');
  for (const q of specs) { assert.equal(q.sample().waist, 'hero'); assert.ok(Math.abs(Math.hypot(q.x - g.player.x - .5, q.y - g.player.y - .75) - ORBIT.orbitRadius) < 1e-9, 'round her drawn feet'); }
  const again: any[] = []; drawOrbit(ctx(), g, (q: any) => [q.x * 32, q.y * 32], 32, 0, { captureActor: (q: any) => (again.push(q), true) });
  assert.ok(again.every((q, i) => q === specs[i] && q.source === specs[i].source), 'the same pooled slots every frame (nothing made per frame)');
  frame(g, screen);
  for (const q of specs) { const orb = closeViewAuxActor(q.source); assert.ok(orb, 'drawn as a native orb'); assert.ok(Math.abs(orb.z - heroWaist(g)) < 1e-9, `at her waist (${orb.z})`); }
}));
