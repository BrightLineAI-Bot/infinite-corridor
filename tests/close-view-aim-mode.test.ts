// Close View's aim mode for Rift Step and Shadow Clone. Release 1362 (Tim, 2026-12-22: "the aiming mode where you have a reticle,
// and you can look around") put a crosshair on the camera's ray and looked round with the held button's drag; release 1369 let a
// step rise its whole reach. Tim (2026-12-23) then set how the mode works: "When you hold the spell or skill button long enough,
// it opens a mode... The joystick moves the character around like normal. The only thing that changes is that there's a reticle
// on the screen. The reticle stays on the screen until you hit attack... once you press the spell or skill button again, you do
// the teleport." spell-skills.ts AIM_LATCH: the hold latches the mode (letting go keeps it), the stick and the camera work as ever,
// the button again confirms (spending only then; a red target stays, nothing spent), Attack cancels, Dodge does not, a reload
// drops it. Rewritten 2026-12-23 for the latch (the held-drag look of 1362 is gone).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { render } from '../src/renderer.ts';
import * as CON from '../src/constellation.ts';
import * as CV from '../src/close-view.ts';
import * as LATE from '../src/late-spells.ts';
import { resetCloseViewGL } from '../src/close-view-gl.ts';
import { ensureSlots } from '../src/spell-slots.ts';
import * as SK from '../src/spell-skills.ts';
import { APERTURE_SKILLS, APERTURE_BANDS } from '../src/items.ts';
import { fallDamage } from '../src/landscape.ts';
// namespace imports, so each test fails on its own on a build without the fix (not the whole file at import)
const { learnRank, BRANCHES, RIFT_AIM } = CON as any, RIFT_AIM_PLAY = (CON as any).RIFT_AIM_PLAY;
const { SHADOW_CLONE, CLONE_AIM } = LATE as any, AIM_LATCH = (SK as any).AIM_LATCH || {};

class MockGL {
  program: any = null;
  constructor() { let n = 1; const c = new Map(); return new Proxy(this, { get: (o: any, k: any) => { if (k in o) return o[k]; if (typeof k === 'string' && /^[A-Z][A-Z0-9_]+$/.test(k)) { if (!c.has(k)) c.set(k, n++); return c.get(k); } return () => {}; } }); }
  isContextLost() { return false; } getError() { return (this as any).NO_ERROR; } createShader() { return {}; } createProgram() { return { shaders: [] }; } shaderSource(s: any, t: any) { s.text = t; } attachShader(p: any, s: any) { p.shaders.push(s); } useProgram(p: any) { this.program = p; }
  createBuffer() { return {}; } createTexture() { return {}; } createVertexArray() { return {}; } getShaderParameter() { return true; } getProgramParameter(_p: any, k: any) { return k === (this as any).ACTIVE_UNIFORMS || k === (this as any).ACTIVE_ATTRIBUTES ? 0 : true; } getExtension() { return null; }
}
let arcs = 0;
const ctx2d = () => new Proxy({ canvas: { width: 390, height: 844 } as any, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), arc: () => { arcs++; }, createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) },
  { get: (o: any, k: any) => k in o ? o[k] : () => {}, set: (o: any, k: any, v: any) => { o[k] = v; return true; } });
function withGPU(run: () => void) {
  const prev = (globalThis as any).WebGL2RenderingContext, gl: any = new MockGL(); (globalThis as any).WebGL2RenderingContext = MockGL;
  CV.setCloseViewCanvasFactory(() => ({ width: 390, height: 844, addEventListener() {}, getContext: (k: string) => k === 'webgl2' ? gl : ctx2d() }));
  CV.CLOSE_VIEW_HOOKS.gl = true; resetCloseViewGL(); CV.resetCloseViewCamera();
  try { run(); } finally { CV.CLOSE_VIEW_HOOKS.gl = null; resetCloseViewGL(); CV.resetCloseViewCamera(); CV.setCloseViewCanvasFactory(null); if (prev === undefined) delete (globalThis as any).WebGL2RenderingContext; else (globalThis as any).WebGL2RenderingContext = prev; }
}

const W = 32, ROW = 16, screen: any = ctx2d();
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
// `action`'s button held (or not) with its pointer `drag` CSS px from where it was pressed; pressed on the first read when `press`
const held = (action: string, hold: boolean, drag: { x: number, y: number } | null = null, press = false) => { let p = press; return { state: { x: 0, y: 0 }, reset() {}, consume: (k: string) => k === action && p ? (p = false, true) : false, held: (k: string) => k === action && hold, aimDrag: (k: string) => (k === action && hold && drag ? drag : null) }; };
const open = (g: any, x: number, y: number, elev: number) => Object.assign(g.map.tiles[y * W + x], { kind: 'ash', blocked: false, elev, slope: false, environment: undefined, structure: undefined, buildingId: undefined, canopy: false, skyPlatform: false, towerAir: undefined });
// The open world in Close View (production camera, a GPU stand-in), Rift Step in slot A and Shadow Clone in slot B, the Wayfarer at
// (16, ROW) on a flat open field (or `field`'s ground), the camera settled behind her.
function scene(field = (g: any) => { for (let y = 2; y <= 30; y++) for (let x = 2; x <= 30; x++) open(g, x, y, 0); }) {
  const s: any = freshSave(); s.seed = 'CV-AIM-MODE'; s.maxHp = 100; s.level = 20; s.perception.aperture = Math.max(3255, APERTURE_BANDS[13].threshold); s.farArray = { listeners: 10, gate: 5 };
  s.materials.lumenDust = 50; for (let i = 0; i < APERTURE_SKILLS[BRANCHES.rift.active].maxRank; i++) learnRank(s, 'rift');
  Object.assign(s.session, { area: 'overworld', rx: -2, ry: 0, x: 16, y: ROW }); s.overworldCloseView = true; s.closeView = true; s.closeViewPreset = 'standard'; s.closeViewAutoFollow = false;
  const g: any = new Game(s, 0); g.paused = false; s.session.paused = false; g.enemies = []; g.projectiles = []; g.map.enemySpawns = []; g.map.objects = [];
  g.presentation = { effectiveQuality: 'low', safeMode: false, reduceMotion: true };
  field(g); CV.resetCloseViewCamera(); const sl = ensureSlots(s); sl.a = 'skill:rift-step'; sl.b = 'spell:shadow-clone';
  g.player.x = 16; g.player.y = ROW; g.player.hp = g.player.maxHp = 100; g.player.lastMoveVector = { x: 0, y: 1 }; s.lastAim = { x: 0, y: 1 }; g.fall = null;
  g.now = 5000; for (let i = 0; i < 2; i++) step(g);
  for (let k = 0; k < 4; k++) CV.closeViewPan(0, -CV.closeViewCamera().pitchUser / CV.CLOSE_VIEW.crescent.pitch, g.now); // the camera keeps a tilt across resets: level it (as close-view-camera-targeting does)
  for (let i = 0; i < 58; i++) step(g);
  assert.ok(Math.abs(CV.closeViewCamera().pitchUser) < .02, 'no tilt left over');
  assert.equal(CV.closeViewShowing(g), true, 'Close View shows the world');
  return g;
}
function step(g: any, input: any = idle) { g.now += 16; g.update(.016, input, g.now); g.enemies = []; render(screen, g, 390, 844, g.now); }

const feet = (g: any) => ({ x: g.player.x + .5, y: g.player.y + .75 });
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const D = () => CV.CLOSE_VIEW.drag;
// Hold `action`'s button past its threshold, then let go: the aim mode stays latched.
function hold(g: any, action = 'spell') { step(g, held(action, true, null, true)); for (let i = 0; i < 40; i++) step(g, held(action, true)); step(g, held(action, false)); step(g); }
// The other thumb's camera drag (the drag-anywhere camera's own mapping, closeViewAimLook): (dx, dy) CSS px over n frames.
function look(g: any, dx: number, dy: number, n = 30) { for (let i = 0; i < n; i++) { CV.closeViewAimLook(g, dx / n, dy / n, g.now); step(g); } for (let i = 0; i < 8; i++) step(g); }
// The button pressed again (a tap): the confirm.
function press(g: any, action = 'spell') { step(g, held(action, true, null, true)); step(g, held(action, false)); }
const quarter = () => (Math.PI / 2) / D().yaw;
const stick = (x: number, y: number) => ({ state: { x, y }, consume: () => false, held: () => false, reset() {} });

test('a hold of Rift Step or Shadow Clone latches the aim mode; letting go keeps it, with the crosshair on the camera\'s ray', () => withGPU(() => {
  const g = scene(); hold(g);
  assert.equal(g.riftAim?.latched, true, 'latched'); assert.equal(g.aimLatched(), true); assert.equal(g.message, AIM_LATCH.rift);
  const P = g.riftAim.preview; assert.ok(P.cv && P.ok, 'the crosshair\'s point'); const f = feet(g), c = CV.closeViewCamera(); assert.ok(Math.abs(wrap(Math.atan2(P.y - f.y, P.x - f.x) - c.yaw)) < .25, 'ahead of the camera');
  for (let i = 0; i < (RIFT_AIM.window + 2) * 62; i++) step(g); assert.equal(g.riftAim?.latched, true, 'no time limit');
  assert.equal(g.save.magicSkills.cooldowns['rift-step'] || 0, 0, 'nothing spent to open it');
  arcs = 0; step(g); assert.ok(arcs >= 2, 'the crosshair is drawn');
  // Shadow Clone: the hold opens its mode; nothing is cast until the confirm
  const k = scene(); hold(k, 'spell2'); assert.ok(k.cloneLook, 'latched'); assert.equal(k.shadowClone ?? null, null, 'no shadow yet'); assert.equal(k.message, AIM_LATCH.clone);
  assert.equal(k.save.spellCooldowns?.['shadow-clone'] || 0, 0); arcs = 0; step(k); assert.ok(arcs >= 2, 'its crosshair is drawn');
  // the standard view keeps its own aim (no latch)
  const s = scene(); s.riftAimView = () => false; hold(s); assert.equal(s.riftAim?.latched, false); assert.equal(s.message, RIFT_AIM.armed);
}));

test('in the mode the stick moves her as ever and the target moves with her and with the camera; the button again steps there', () => withGPU(() => {
  const g = scene(); hold(g); const x0 = g.player.x, y0 = g.player.y, P0 = { ...g.riftAim.preview };
  for (let i = 0; i < 40; i++) step(g, stick(1, 0));
  for (let i = 0; i < 10; i++) step(g);
  assert.ok(Math.hypot(g.player.x - x0, g.player.y - y0) > 1, `the stick moved her (${(g.player.x - x0).toFixed(2)}, ${(g.player.y - y0).toFixed(2)})`); assert.equal(g.riftAim?.latched, true, 'still aiming');
  assert.ok(Math.hypot(g.riftAim.preview.x - P0.x, g.riftAim.preview.y - P0.y) > .5, 'the target moved with her');
  const yaw0 = CV.closeViewCamera().yaw; look(g, quarter(), 0); const yaw1 = CV.closeViewCamera().yaw; assert.ok(Math.abs(wrap(yaw1 - yaw0 - Math.PI / 2)) < .2, 'the camera turned');
  const f = feet(g), P = g.riftAim.preview; assert.ok(Math.abs(wrap(Math.atan2(P.y - f.y, P.x - f.x) - yaw1)) < .25, 'the target turned with the camera');
  const want = { x: P.x, y: P.y }; press(g); assert.equal(g.riftAim ?? null, null, 'stepped: the mode closes');
  assert.ok(Math.hypot(feet(g).x - want.x, feet(g).y - want.y) < .05, 'to the crosshair\'s target'); assert.ok((g.save.magicSkills.cooldowns['rift-step'] || 0) > 0, 'the cooldown only now');
  // straight up into the air: the confirm lifts her and she falls by the ordinary rule
  const u = scene(); hold(u); look(u, 0, -200); assert.ok(u.riftAim.preview.air > RIFT_AIM.rise, `up into the air (${u.riftAim.preview.air})`); press(u); assert.ok(u.fall, 'up there, falling');
}));

test('a red target stays in the mode and spends nothing; Attack cancels (and swings) and spends nothing; Dodge does not cancel', () => withGPU(() => {
  // nowhere the step can take (the crosshair's ray meets no point it can use)
  const g = scene(), st = g.save.magicSkills, c0 = st.riftCharges ?? 1; hold(g); g.aimCameraPoint = () => ({ x: NaN, y: NaN, air: null }); g.riftAim.due = 0; step(g); assert.equal(g.riftAim.preview.ok, false, 'red');
  press(g); assert.equal(g.riftAim?.latched, true, 'still aiming'); assert.equal(g.message, AIM_LATCH.riftNowhere); assert.equal(g.player.x, 16); assert.equal(st.riftCharges ?? 1, c0); assert.equal(st.cooldowns['rift-step'] || 0, 0, 'nothing spent');
  // Dodge does not cancel
  const d = scene(); hold(d); step(d, held('dodge', true, null, true)); step(d, held('dodge', false)); for (let i = 0; i < 30; i++) step(d); assert.equal(d.riftAim?.latched, true, 'Dodge keeps the mode');
  // Attack cancels, nothing spent (both spells)
  step(d, held('attack', true, null, true)); step(d, held('attack', false)); assert.equal(d.riftAim ?? null, null, 'Attack closes it'); assert.ok(d.player.attackVisual, 'and swings in the same press (Tim, 2026-12-23)'); assert.equal(d.save.magicSkills.cooldowns['rift-step'] || 0, 0); assert.equal(d.message, AIM_LATCH.cancelled);
  const k = scene(); hold(k, 'spell2'); step(k, held('attack', true, null, true)); assert.equal(k.cloneLook ?? null, null); assert.equal(k.shadowClone ?? null, null, 'no shadow cast'); assert.equal(k.save.spellCooldowns?.['shadow-clone'] || 0, 0);
  // the clone's red target: nowhere the crosshair meets
  const r = scene(); hold(r, 'spell2'); r.aimCameraPoint = () => null; r.cloneLook.due = 0; step(r); press(r, 'spell2'); assert.ok(r.cloneLook, 'still aiming'); assert.equal(r.shadowClone ?? null, null); assert.equal(r.message, AIM_LATCH.cloneNowhere);
  // a stun, the other aim spell, an area change and the pause menu's cancel close it too
  const s = scene(); hold(s); s.player.stunnedUntil = s.now + 2000; step(s); assert.equal(s.aimLatched(), false, 'a stun');
  const o = scene(); hold(o); step(o, held('spell2', true, null, true)); assert.equal(o.riftAim?.latched ?? false, false, 'the other aim spell');
  const m = scene(); hold(m); assert.equal(m.cancelAimModes('menu'), true); assert.equal(m.aimLatched(), false);
  const a = scene(); hold(a); a.loadArea('overworld'); assert.equal(a.aimLatched(), false, 'an area change');
}));

test('a quick tap does the quick thing: Rift Step along the way she faces, Shadow Clone beside her; no mode', () => withGPU(() => {
  const g = scene(), x0 = g.player.x, y0 = g.player.y; press(g); assert.equal(g.riftAim ?? null, null, 'no mode'); assert.ok(Math.hypot(g.player.x - x0, g.player.y - y0) > 1, 'stepped');
  const k = scene(); press(k, 'spell2'); for (let i = 0; i < 4; i++) step(k); assert.equal(k.cloneLook ?? null, null); assert.ok(k.shadowClone, 'cast'); assert.ok(Math.hypot(k.shadowClone.ox, k.shadowClone.oy) <= SHADOW_CLONE.near + 1e-6, 'beside her');
}));

test('Shadow Clone in the mode: a look turns the target; the button again sets the shadow at the crosshair (its cooldown only then)', () => withGPU(() => {
  const g = scene(), yaw0 = CV.closeViewCamera().yaw; hold(g, 'spell2'); look(g, -quarter(), 0); const yaw1 = CV.closeViewCamera().yaw; assert.ok(Math.abs(wrap(yaw1 - yaw0 + Math.PI / 2)) < .2, 'looked');
  const P = g.cloneLookPreview(g.now, true); assert.equal(P.ok, true); const f = feet(g); assert.ok(Math.abs(wrap(Math.atan2(P.y - f.y, P.x - f.x) - yaw1)) < .25, 'the way the camera looks');
  const want = { ox: P.ox, oy: P.oy }; press(g, 'spell2'); assert.equal(g.cloneLook ?? null, null, 'the mode closes'); assert.ok(g.shadowClone && !g.shadowClone.charging, 'cast, set');
  assert.ok(Math.abs(g.shadowClone.ox - want.ox) < 1e-6 && Math.abs(g.shadowClone.oy - want.oy) < 1e-6 && Math.hypot(want.ox, want.oy) <= SHADOW_CLONE.distance + 1e-6, 'at the crosshair, in range');
  assert.ok((g.save.spellCooldowns?.['shadow-clone'] || g.spellCooldowns?.['shadow-clone'] || 1) > 0, 'its cooldown');
}));

test('the mode is runtime only: a reload drops it, where she stood', () => withGPU(() => {
  for (const action of ['spell', 'spell2']) { const g = scene(); hold(g, action); look(g, 0, -120); assert.equal(g.aimLatched(), true);
    const back: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(g.now)))), g.now);
    assert.equal(back.riftAim ?? null, null); assert.equal(back.cloneLook ?? null, null); assert.equal(back.aimLatched(), false); assert.equal(back.player.x, g.player.x); assert.equal(back.player.y, g.player.y); }
}));
