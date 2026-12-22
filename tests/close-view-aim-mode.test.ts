// Tim (2026-12-22): "We should be having the aiming mode of close view, the aiming mode for the shadow clone. And the Rift Step
// doesn't work right. It doesn't take you to the aiming mode where you have a reticle, and you can look around and just shoot the
// Rift Step and go one direction, up into space." Reproduced on main r1361 with the production camera (render, the orbit, a GPU
// stand-in): the held Rift Step armed, but its reticle stayed on the ground at the reach along the camera's yaw whatever the
// camera's tilt (spell-skills.ts riftAimPreview/riftAimAhead never read the pitch), the held button's drag steered a flat world
// vector instead of the view, and Shadow Clone's hold only grew the shadow behind or beside her. Close View's aim mode
// (close-view.ts CLOSE_VIEW_AIM): a crosshair on the screen, the camera's ray through it is the aim (up and down too), the held
// button's drag looks round, and letting go (or Rift Step again) takes the step; the held Shadow Clone goes to the crosshair.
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
import { APERTURE_SKILLS, APERTURE_BANDS } from '../src/items.ts';
import { fallDamage } from '../src/landscape.ts';
// namespace imports, so each test fails on its own on a build without the fix (not the whole file at import)
const { learnRank, BRANCHES, RIFT_AIM } = CON as any, RIFT_AIM_PLAY = (CON as any).RIFT_AIM_PLAY;
const { SHADOW_CLONE, CLONE_AIM } = LATE as any;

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
// Hold slot A (Rift Step) until its aim arms, the pointer still on the button.
function arm(g: any) { step(g, held('spell', true, { x: 0, y: 0 }, true)); for (let i = 0; i < 60 && !g.riftAimArmed(); i++) step(g, held('spell', true, { x: 0, y: 0 })); assert.equal(g.riftAimArmed(), true, 'the hold arms the aim'); }
// Drag the held button's pointer to `to` CSS px over `n` frames (from `from`), then hold it there a few frames (the reticle catches up).
function drag(g: any, action: string, from: { x: number, y: number }, to: { x: number, y: number }, n = 30) { for (let i = 1; i <= n; i++) step(g, held(action, true, { x: from.x + (to.x - from.x) * i / n, y: from.y + (to.y - from.y) * i / n })); for (let i = 0; i < 8; i++) step(g, held(action, true, to)); return to; }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

test('aim mode opens for Rift Step and for Shadow Clone in Close View: a crosshair on the screen and the aim on the camera\'s ray', () => withGPU(() => {
  const g = scene(); arm(g);
  const P = g.riftAim.preview; assert.ok(P && P.cv === true, 'the reticle comes from the camera (aim mode)'); assert.equal(P.ok, true);
  assert.equal(g.message, RIFT_AIM.armedLook, 'it says how to look and step');
  const A = CV.CLOSE_VIEW_AIM, pt = g.aimCameraPoint(g.riftReach()); assert.ok(pt && pt.sx === 390 * A.x && pt.sy === 844 * A.y, 'the crosshair\'s ray');
  const c = CV.closeViewCamera(), f = feet(g), ahead = Math.atan2(P.y - f.y, P.x - f.x); assert.ok(Math.abs(wrap(ahead - c.yaw)) < .2, `ahead of the camera (${ahead.toFixed(2)} vs ${c.yaw.toFixed(2)})`);
  arcs = 0; step(g, held('spell', true, { x: 0, y: 0 })); assert.ok(arcs >= 2, 'the crosshair is drawn (its two strokes)');
  // Shadow Clone: held past CLONE_AIM.hold, the hold becomes the aim
  const k = scene(); step(k, held('spell2', true, { x: 0, y: 0 }, true)); assert.ok(k.shadowClone?.charging, 'the hold carries the shadow');
  for (let i = 0; i < Math.ceil(CLONE_AIM.hold * 60) + 4; i++) step(k, held('spell2', true, { x: 0, y: 0 }));
  assert.equal(k.shadowClone.charging.look, true, 'aim mode'); assert.equal(k.message, CLONE_AIM.look);
  arcs = 0; step(k, held('spell2', true, { x: 0, y: 0 })); assert.ok(arcs >= 2, 'its crosshair is drawn');
  // the standard view keeps its own aim (no camera): no aim mode there
  const s = scene(); s.riftAimView = () => false; arm(s); assert.equal(s.riftAim.preview.cv, false); assert.equal(s.message, RIFT_AIM.armed);
}));

test('the crosshair decides where the step goes: a look to the side turns it, a look up lifts it, and letting go steps there', () => withGPU(() => {
  // turn right a quarter turn with the held button's drag: the step goes the camera's new way
  const g = scene(), f = feet(g), yaw0 = CV.closeViewCamera().yaw; arm(g);
  const to = drag(g, 'spell', { x: 0, y: 0 }, { x: (Math.PI / 2) / CV.CLOSE_VIEW.drag.yaw, y: 0 });
  const yaw1 = CV.closeViewCamera().yaw; assert.ok(Math.abs(wrap(yaw1 - yaw0 - Math.PI / 2)) < .15, `the drag turned the view (${(yaw1 - yaw0).toFixed(2)})`);
  const P = g.riftAim.preview; assert.ok(Math.abs(wrap(Math.atan2(P.y - f.y, P.x - f.x) - yaw1)) < .2, 'the reticle turned with it');
  step(g, held('spell', false)); assert.equal(g.riftAimArmed(), false, 'let go: stepped');
  const e = feet(g), went = Math.atan2(e.y - f.y, e.x - f.x); assert.ok(Math.abs(wrap(went - yaw1)) < .2, `along the crosshair (${went.toFixed(2)} vs ${yaw1.toFixed(2)})`); assert.ok(Math.hypot(e.x - f.x, e.y - f.y) > 2, 'a real step');
  void to;
  // looking down puts the aim on the ground near her; looking up puts it in the air at the reach
  const d = scene(); arm(d); drag(d, 'spell', { x: 0, y: 0 }, { x: 0, y: 120 }); const low = { ...d.riftAim.preview };
  const u = scene(); arm(u); drag(u, 'spell', { x: 0, y: 0 }, { x: 0, y: -240 }); const high = { ...u.riftAim.preview };
  const cu = CV.closeViewCamera(); assert.ok(CV.closeViewAimLift() > .1, 'looking up: past the camera\'s floor the crosshair rises up the screen');
  assert.ok(cu.elevation >= CV.CLOSE_VIEW_AIM.floor * Math.PI / 180 - .02 && cu.height > .5, `the camera never goes under the ground to look up (${cu.elevation.toFixed(2)}, ${cu.height.toFixed(2)})`);
  assert.equal(low.air, null, 'down: on the ground'); assert.ok(high.ok && high.air > 1, `up: in the air (${high.air})`);
  assert.ok(Math.hypot(low.x - feet(d).x, low.y - feet(d).y) < Math.hypot(high.x - feet(u).x, high.y - feet(u).y), 'down is nearer than up');
}));

test('an upward Rift Step goes up into open air (as high as the reach along the aim allows) and falls from there by the ordinary rule', () => withGPU(() => {
  // 2026-12-22 (Tim: "as high as your Rift Step can take you"; tests/rift-aim-up.test.ts): no longer capped at RIFT_AIM.rise
  const g = scene(), f = feet(g), hp0 = g.player.hp; arm(g); drag(g, 'spell', { x: 0, y: 0 }, { x: 0, y: -130 });
  const P = g.riftAim.preview, flat = Math.hypot(P.x - f.x, P.y - f.y); assert.ok(P.air > RIFT_AIM.rise && P.air <= (CON as any).riftUpReach(g.riftReach(), flat) + 1e-6, `past the old rise, within the reach along the aim (${P.air})`);
  const air = P.air; step(g, held('spell', false)); assert.ok(g.fall, 'in the air'); assert.ok(Math.abs(g.fall.from - air) < 1e-6, 'from that height');
  assert.ok(Math.hypot(feet(g).x - f.x, feet(g).y - f.y) > 2, 'out along the look');
  for (let i = 0; i < 400 && g.fall; i++) step(g);
  const dmg = fallDamage(air, g.save.maxHp); assert.equal(g.fall, null, 'landed'); if (Number.isFinite(dmg)) assert.equal(g.player.hp, hp0 - dmg, 'the ordinary fall damage'); else assert.match(String(g.message), /Felled/, 'a lethal height is lethal');
  // a ledge two levels up straight ahead: looking at it level steps up onto it (no fall)
  const L = scene((q) => { for (let y = 2; y <= 30; y++) for (let x = 2; x <= 30; x++) open(q, x, y, y >= ROW + 3 ? 2 : 0); }); arm(L); drag(L, 'spell', { x: 0, y: 0 }, { x: 0, y: -60 });
  step(L, held('spell', false)); for (let i = 0; i < 120 && L.fall; i++) step(L);
  assert.equal(L.elevationHere(L.player.x, L.player.y), 2, 'up on the ledge'); assert.ok(L.player.y >= ROW + 2, 'beyond its lip');
}));

test('the step never ends in rock: a look at a wall\'s face stops in front of it, in the air, and falls; never inside, never off the map', () => withGPU(() => {
  // a wall across the way, three tiles ahead (the camera looks +y)
  const g = scene((q) => { for (let y = 2; y <= 30; y++) for (let x = 2; x <= 30; x++) { open(q, x, y, 0); if (y === ROW + 3) Object.assign(q.map.tiles[y * W + x], { kind: 'wall', blocked: true }); } });
  CV.closeViewPan(wrap(Math.PI / 2 - CV.closeViewCamera().yaw) / CV.CLOSE_VIEW.crescent.yaw, 0, g.now); for (let i = 0; i < 20; i++) step(g);
  assert.ok(Math.abs(wrap(CV.closeViewCamera().yaw - Math.PI / 2)) < .1, 'the camera looks +y, at the wall');
  arm(g); drag(g, 'spell', { x: 0, y: 0 }, { x: 0, y: -260 });
  const P = g.riftAim.preview; assert.equal(P.ok, true); assert.ok(P.y < ROW + 3, `in front of the wall (${P.y})`); assert.ok(P.air > 0, 'up its face');
  step(g, held('spell', false)); assert.ok(g.fall, 'in the air before the wall');
  for (let i = 0; i < 240 && g.fall; i++) step(g);
  const t = g.map.tiles[Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5)]; assert.equal(t.blocked, false, 'standing on open ground'); assert.ok(g.player.y + .75 < ROW + 3, 'on this side');
  // facing the map's edge (the field ends in rock past x 30, the section's edge past 31): every step stays on open ground
  for (const turn of [-1, 1]) { const e = scene(); arm(e); drag(e, 'spell', { x: 0, y: 0 }, { x: turn * (Math.PI / 2) / CV.CLOSE_VIEW.drag.yaw, y: -200 }); step(e, held('spell', false)); for (let i = 0; i < 240 && e.fall; i++) step(e);
    const q = e.map.tiles[Math.floor(e.player.y + .75) * W + Math.floor(e.player.x + .5)]; assert.ok(q && q.blocked === false && e.player.x >= 1 && e.player.x <= 30, `open ground (${e.player.x}, ${e.player.y})`); }
}));

test('cancel spends nothing: a look and back to the button keeps the aim; a lapsed aim spends nothing; standard view unchanged', () => withGPU(() => {
  const g = scene(), st = g.save.magicSkills, c0 = st.riftCharges ?? 1, x0 = g.player.x, y0 = g.player.y, pitch0 = CV.closeViewCamera().pitch; arm(g);
  for (let i = 0; i < (RIFT_AIM.window + .5) * 62; i++) step(g, held('spell', true, { x: 0, y: 0 })); assert.equal(g.riftAimArmed(), true, 'held past its window: still aiming (looking round takes as long as it takes)');
  drag(g, 'spell', { x: 0, y: 0 }, { x: 0, y: -200 }); assert.ok(Math.abs(CV.closeViewCamera().pitch - pitch0) > .2 && CV.closeViewAimLift() > .1, 'the held drag tilted the view, then lifted the crosshair');
  drag(g, 'spell', { x: 0, y: -200 }, { x: 3, y: -2 }); assert.ok(CV.closeViewAimLift() < .02, 'back on the button: the crosshair home'); step(g, held('spell', false));
  assert.equal(g.riftAimArmed(), true, 'back on the button: the let-go keeps the aim'); assert.equal(g.player.x, x0); assert.equal(g.player.y, y0);
  assert.equal(st.riftCharges ?? 1, c0, 'no charge spent'); assert.equal(st.cooldowns['rift-step'] || 0, 0, 'no cooldown');
  for (let i = 0; i < (RIFT_AIM.window + .3) * 62; i++) step(g);
  assert.equal(g.riftAimArmed(), false, 'lapsed'); assert.equal(g.player.x, x0); assert.equal(st.riftCharges ?? 1, c0); assert.equal(st.cooldowns['rift-step'] || 0, 0);
  // the aim is not saved: a snapshot taken while armed resumes unarmed, where she stood
  const a = scene(); arm(a); drag(a, 'spell', { x: 0, y: 0 }, { x: 0, y: -200 });
  const back: any = new Game(migrateSave(JSON.parse(JSON.stringify(a.exportSnapshot(a.now)))), a.now); assert.equal(back.riftAimArmed(), false); assert.equal(back.player.x, a.player.x); assert.equal(back.player.y, a.player.y);
  // Rift Step again while aimed steps to the crosshair (confirm), up into the air too
  const r = scene(); arm(r); step(r, held('spell', false)); for (let i = 0; i < 40; i++) { CV.closeViewPan(0, -12, r.now); step(r); }
  assert.ok(r.riftAimArmed() && r.riftAim.preview.air > 1, 'the other thumb\'s look aims too'); assert.equal(r.activateApertureSkill('rift-step'), true); assert.ok(r.fall, 'confirmed: up and falling');
  step(r); assert.equal(CV.closeViewAimLift(), 0, 'the aim closed: the crosshair home (runtime only)');
  assert.ok(RIFT_AIM_PLAY.previewEvery > 0, 'the reticle is worked out a few times a second, not every frame');
}));

test('Shadow Clone in aim mode: the shadow goes along the crosshair, a look turns it, letting go sets it there (in range)', () => withGPU(() => {
  const g = scene(), f = feet(g), yaw0 = CV.closeViewCamera().yaw; step(g, held('spell2', true, { x: 0, y: 0 }, true));
  for (let i = 0; i < Math.ceil(CLONE_AIM.hold * 60) + 4; i++) step(g, held('spell2', true, { x: 0, y: 0 }));
  drag(g, 'spell2', { x: 0, y: 0 }, { x: -(Math.PI / 2) / CV.CLOSE_VIEW.drag.yaw, y: 0 }, 30);
  const yaw1 = CV.closeViewCamera().yaw; assert.ok(Math.abs(wrap(yaw1 - yaw0 + Math.PI / 2)) < .15, `looked left (${(yaw1 - yaw0).toFixed(2)})`);
  for (let i = 0; i < 60; i++) step(g, held('spell2', true, { x: -(Math.PI / 2) / CV.CLOSE_VIEW.drag.yaw, y: 0 }));
  const want = g.aimCameraPoint(SHADOW_CLONE.distance), wx = want.x, wy = want.y; step(g, held('spell2', false));
  assert.equal(g.shadowClone.charging, undefined, 'let go: set'); assert.equal(g.cloneAimArmed(), false, 'placed by the aim, no tap armed');
  const at = g.cloneAimPoint(), d = Math.hypot(at.x - f.x, at.y - f.y); assert.ok(d <= SHADOW_CLONE.distance + 1e-6 && d > 1.5, `in range (${d.toFixed(2)})`);
  assert.ok(Math.abs(wrap(Math.atan2(at.y - f.y, at.x - f.x) - yaw1)) < .2, 'the way the crosshair looks'); assert.ok(Math.hypot(at.x - wx, at.y - wy) < .6, 'at the crosshair');
  // a quick tap still sets it beside her (release 417), no aim mode
  const n = scene(); step(n, held('spell2', true, { x: 0, y: 0 }, true)); step(n, held('spell2', false)); assert.ok(!n.shadowClone.look && Math.hypot(n.shadowClone.ox, n.shadowClone.oy) <= SHADOW_CLONE.near + 1e-6, 'beside her');
}));
