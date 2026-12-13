// The Wayfarer held or swatted aloft is drawn aloft in Close View too (Tim, 2026-12-12): the height the Standard View gives her while a
// Foundry Bailiff lifts her or swats her along the relay, a Land Crab holds her up in a pincer, or a crocodile has her in its jaws, reaches
// the Close View's drawn feet through the captured Wayfarer card (renderer.ts `lift`, close-view.ts closeViewActorLift), and on release she
// is drawn on the ground again. Headless Close View, as tests/jump-landing-smooth.test.ts renders it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { render } from '../src/renderer.ts';
import { createLabFixture } from '../src/proving-ground-labs.ts';
import { OUTDOOR, outdoorSurfaceZ, outdoorRelief } from '../src/close-view-outdoor.ts';
import { CLOSE_VIEW, CLOSE_VIEW_HOOKS, closeViewHeroFeetZ, resetCloseViewCamera, setCloseViewCanvasFactory } from '../src/close-view.ts';
import { resetCloseViewGL } from '../src/close-view-gl.ts';
import { createCombatant } from '../src/combat.ts';
import { bruiserHeldLift } from '../src/bruiser-hooks.ts';
import { squadFrame } from '../src/bruiser-squad.ts';
import { crabHeldLift } from '../src/land-crab-render.ts';
import { crocHeldLift } from '../src/croc-render.ts';
import { BRUISER } from '../src/bruisers.ts';

const L = OUTDOOR.terrain.level, V = CLOSE_VIEW.camera.vertical;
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

// One beast holding (or swatting) her, then letting go: [feet over the ground while held, the Standard View's lift, feet after release].
function heldThenLetGo(make, hold, letGo) {
  let out = null;
  withGPU(() => {
    const g: any = createLabFixture({ lab: 'test-tile', scenario: '', now: 1000 }).game, screen: any = ctx2d(); screen.canvas = { width: 390, height: 844 };
    g.save.overworldCloseView = true; g.save.closeViewPreset = 'standard'; g.save.closeViewAutoFollow = false; g.presentation = { effectiveQuality: 'low', reduceMotion: false };
    const p = g.player; p.x = 10; p.y = 10; const e = make(g); g.enemies = [e]; let T = 50000; const frame = () => { T += 33; render(screen, g, 390, 844, T); };
    for (let i = 0; i < 4; i++) frame(); hold(g, e, p); for (let i = 0; i < 6; i++) frame();
    const ground = outdoorSurfaceZ(outdoorRelief(g.map), p.x + .5, p.y + .75), held = closeViewHeroFeetZ() - ground, flat = Math.max(crabHeldLift(g), crocHeldLift(g), bruiserHeldLift(g) * .9);
    letGo(g, e, p); p.heldUntil = 0; p.heldFirm = false; p.heldBy = null; for (let i = 0; i < 8; i++) frame();
    out = { held, flat, after: closeViewHeroFeetZ() - ground };
  });
  return out;
}
const holdBy = (p, e) => { p.heldBy = e.id; p.heldUntil = 1e12; p.heldFirm = true; };
const CASES = {
  'a Foundry Bailiff\'s Seize (lifted in its hands)': [(g) => Object.assign(createCombatant('bruiserSkull', 10, 9.2, false, []), { id: 'B', bruiser: true, bruTrio: 'T', hp: 50, maxHp: 50 }), (g, e, p) => { e.bruHolding = true; e.bruLift = 1; holdBy(p, e); }, (g, e) => { e.bruHolding = false; e.bruLift = 0; }],
  'the Swat Relay (in the air between catchers)': [(g) => Object.assign(createCombatant('bruiserScreen', 10, 8, false, []), { id: 'S', bruiser: true, bruTrio: 'R', hp: 50, maxHp: 50 }), (g, e, p) => { const b = squadFrame(e, { enemies: [e], player: p, now: 0, dt: 0 }); b.relay = { stage: 'fly', holder: e, swatter: e, catchers: [], spots: [], hop: 0, t: .25, from: { x: 10, y: 10 }, to: { x: 12, y: 10 }, lift: BRUISER.relay.arc, seq: 1, dir: { x: 1, y: 0 } }; holdBy(p, e); }, (g, e) => { squadFrame(e, { enemies: [e], player: g.player, now: 0, dt: 0 }).relay = null; }],
  'a Land Crab\'s pincer grab': [(g) => Object.assign(createCombatant('landCrab', 10, 8.6, false, []), { id: 'C', landCrab: true, hp: 50, maxHp: 50 }), (g, e, p) => { e.crabHolding = true; e.crabPose = 'grab1Hold'; holdBy(p, e); }, (g, e) => { e.crabHolding = false; e.crabPose = null; }],
  'the Augerjaw\'s jaw clamp': [(g) => Object.assign(createCombatant('ironCroc', 10, 8.6, false, []), { id: 'I', croc: true, hp: 50, maxHp: 50 }), (g, e, p) => { e.crocHolding = true; e.crocLift = 1; holdBy(p, e); }, (g, e) => { e.crocHolding = false; e.crocLift = 0; }],
  'the Loamwake\'s death roll': [(g) => Object.assign(createCombatant('mireCroc', 10, 8.6, false, []), { id: 'M', croc: true, hp: 50, maxHp: 50 }), (g, e, p) => { e.crocHolding = true; holdBy(p, e); }, (g, e) => { e.crocHolding = false; }],
};
for (const [name, [make, hold, letGo]] of Object.entries(CASES) as any) {
  test(`Close View: held by ${name}, the Wayfarer is drawn at the Standard View's lift, and on the ground again once let go`, () => {
    const r = heldThenLetGo(make, hold, letGo);
    assert.ok(r.flat > 0, `the Standard View lifts her (${r.flat})`);
    assert.ok(Math.abs(r.held - r.flat) < .02, `Close View draws her ${r.held.toFixed(3)} up, the Standard View ${r.flat.toFixed(3)}`);
    assert.ok(Math.abs(r.after) < .02, `and on the ground once let go (${r.after.toFixed(3)})`);
  });
}
