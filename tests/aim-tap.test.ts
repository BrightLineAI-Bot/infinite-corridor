// AIM_TAP (Tim, 2026-12-28, on his phone in a Hollow Grove: "I can't tap on something and aim. It always tries to make me move this
// white reticle into position, and it's not very reliable"): with Rift Step's or Shadow Clone's aim mode open in Close View, a tap
// aims where the finger is. close-view.ts closeViewTapPick reads the surface drawn under the finger (a raised ledge, not the ground
// behind it; over a blocked tile far below the ray, not stopped by it); spell-skills.ts aimTap takes a spot it can reach at once and
// pins the nearest point it can take to a spot past the reach or with no footing (nothing spent, the reticle there; a tap on it or the
// button confirms).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { render } from '../src/renderer.ts';
import * as CON from '../src/constellation.ts';
import * as CV from '../src/close-view.ts';
import * as LATE from '../src/late-spells.ts';
import { resetCloseViewGL } from '../src/close-view-gl.ts';
import { ensureSlots } from '../src/spell-slots.ts';
import * as SK from '../src/spell-skills.ts';
import { APERTURE_SKILLS, APERTURE_BANDS } from '../src/items.ts';
const { learnRank, BRANCHES } = CON as any, { SHADOW_CLONE } = LATE as any, AIM_TAP = (SK as any).AIM_TAP || {};
const tapPick = (g: any, sx: number, sy: number, reach = 0) => (CV as any).closeViewTapPick(g, 390, 844, sx, sy, reach);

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

// A plateau `elev` levels high over rows ROW+a..ROW+b (columns 13..19) ahead of her (she faces +y), the rest flat ground.
const plateau = (elev: number, a = 3, b = 6, wallRow = -1) => (g: any) => { for (let y = 2; y <= 30; y++) for (let x = 2; x <= 30; x++) open(g, x, y, y >= ROW + a && y <= ROW + b && x >= 13 && x <= 19 ? elev : 0);
  if (wallRow >= 0) for (let x = 13; x <= 19; x++) Object.assign(g.map.tiles[(ROW + wallRow) * W + x], { kind: 'rock', blocked: true }); };
// The screen point where the surface at (x, y) of `level` is drawn.
const screenOf = (g: any, x: number, y: number, level: number) => { const z = (CV as any).CLOSE_VIEW_AIM_SURFACE.z(g.map, x, y, level), q = CV.closeViewProject(x, y, z); assert.ok(q, 'on screen'); return q!; };
const openRift = (g: any) => { hold(g, 'spell'); assert.equal(g.riftAim?.latched, true, 'Rift Step\'s aim mode is open'); };
const openClone = (g: any) => { hold(g, 'spell2'); assert.ok(g.cloneLook, 'Shadow Clone\'s aim mode is open'); };

test('a tap on a raised ledge picks the ledge\'s top under the finger, not the ground behind or under it', () => withGPU(() => {
  const g = scene(plateau(2)), f = feet(g);
  for (const [x, y] of [[16.5, ROW + 4.5], [15.2, ROW + 3.6], [17.8, ROW + 5.2]]) { const q = screenOf(g, x, y, 2), at = tapPick(g, q.sx, q.sy);
    assert.ok(at && at.air == null, 'a surface'); assert.ok(Math.hypot(at.x - x, at.y - y) < .1, `the point tapped (${at.x.toFixed(2)}, ${at.y.toFixed(2)} vs ${x}, ${y})`); assert.equal(at.level, 2, 'on the ledge\'s level'); }
  const q0 = screenOf(g, 16.5, ROW + 1.8, 0), g0 = tapPick(g, q0.sx, q0.sy); assert.ok(Math.hypot(g0.x - 16.5, g0.y - (ROW + 1.8)) < .1 && g0.level === 0, 'the ground in front, at its own level');
  assert.ok(Math.hypot(f.x - 16.5, f.y - ROW - .75) < 1, 'she stands where the scene put her');
}));

test('a blocked tile far under the ray does not stop the tap: only below its drawn top is it a wall', () => withGPU(() => {
  const g = scene(plateau(2, 4, 7, 2)), x = 16.5, y = ROW + 5.5, q = screenOf(g, x, y, 2), at = tapPick(g, q.sx, q.sy);
  assert.ok(at && at.air == null && Math.hypot(at.x - x, at.y - y) < .1 && at.level === 2, `the ledge beyond the rocks (${JSON.stringify(at)})`);
  const W0 = (CV as any).closeViewRayWall; assert.equal(W0(g.map, 16.5, ROW + 2.5, .3), true, 'low on the rock: a wall'); assert.equal(W0(g.map, 16.5, ROW + 2.5, 40), false, 'high over it: open air'); assert.equal(W0(g.map, -1, ROW, 40), true, 'off the map: always');
}));

test('with the aim mode open, a tap on a spot Rift Step can reach steps exactly there (a raised ledge too)', () => withGPU(() => {
  const g = scene(plateau(2)); openRift(g); const x = 16.5, y = ROW + 4.5, q = screenOf(g, x, y, 2), at = tapPick(g, q.sx, q.sy, g.riftReach());
  assert.equal(g.aimTap(at), true, 'the tap is taken'); for (let i = 0; i < 40; i++) step(g);
  const f = feet(g); assert.ok(Math.hypot(f.x - x, f.y - y) < .3, `landed on the spot tapped (${f.x.toFixed(2)}, ${f.y.toFixed(2)})`); assert.equal(Math.round(g.playerLevel(true)), 2, 'on the ledge');
  assert.equal(g.riftAim, null, 'the aim mode closes with the step');
}));

test('with Shadow Clone\'s aim mode open, a tap sets the shadow exactly on the spot tapped', () => withGPU(() => {
  const g = scene(); openClone(g); const f = feet(g), x = f.x + 1.2, y = f.y + 3, q = screenOf(g, x, y, 0), at = tapPick(g, q.sx, q.sy, SHADOW_CLONE.distance);
  assert.equal(g.aimTap(at), true); assert.ok(g.shadowClone, 'the shadow is cast'); assert.equal(g.cloneLook, null, 'the aim mode closes');
  const sx = g.player.x + g.shadowClone.ox + .5, sy = g.player.y + g.shadowClone.oy + .75; assert.ok(Math.hypot(sx - x, sy - y) < .1, `on the spot (${sx.toFixed(2)}, ${sy.toFixed(2)})`);
}));

test('a tap past the reach is met at the reach along its line and shown there; nothing is spent until a tap on it or the button', () => withGPU(() => {
  const g = scene(); openRift(g); const R = g.riftReach(), f = feet(g), x = f.x + 1, y = f.y + R + 4, q = screenOf(g, x, y, 0), at = tapPick(g, q.sx, q.sy, R);
  assert.ok(Math.hypot(at.x - x, at.y - y) < .15, 'the pick is the spot tapped, past the reach'); const charges = g.save.magicSkills.riftCharges;
  assert.equal(g.aimTap({ ...at }), true); assert.ok(g.riftAim?.pin, 'pinned'); const P = g.riftAim.preview; assert.equal(P.ok, true, 'a point it can take');
  const d = Math.hypot(P.x - f.x, P.y - f.y), cross = ((P.x - f.x) * (y - f.y) - (P.y - f.y) * (x - f.x)) / Math.hypot(x - f.x, y - f.y);
  assert.ok(d <= R + 1e-6 && d > R - .5, `at the reach (${d.toFixed(2)} of ${R})`); assert.ok(Math.abs(cross) < .1, 'on the line to the spot tapped');
  assert.ok(Math.hypot(P.ax - at.x, P.ay - at.y) < 1e-6, 'the spot tapped is kept for its red mark'); assert.equal(g.message, String(AIM_TAP.riftFar).replace('{reach}', String(R)));
  assert.equal(g.save.magicSkills.riftCharges, charges, 'nothing spent'); assert.ok(Math.hypot(feet(g).x - f.x, feet(g).y - f.y) < .01, 'she has not moved');
  for (let i = 0; i < 20; i++) step(g); assert.ok(g.riftAim?.pin, 'the pin holds while the frames run');
  const px = P.x, py = P.y; assert.equal(g.aimTap({ x: px + .2, y: py - .1, z: 0, air: null, level: 0 }), true, 'a tap on the marked point'); for (let i = 0; i < 30; i++) step(g);
  assert.ok(Math.hypot(feet(g).x - px, feet(g).y - py) < .3, 'goes to the marked point');
}));

test('Shadow Clone: a tap past its reach, or on a rock, marks the nearest spot it can stand on; the button sends it there', () => withGPU(() => {
  const g = scene((g: any) => { for (let y = 2; y <= 30; y++) for (let x = 2; x <= 30; x++) open(g, x, y, 0); Object.assign(g.map.tiles[(ROW + 3) * W + 17], { kind: 'rock', blocked: true }); });
  openClone(g); const f = feet(g), D = SHADOW_CLONE.distance;
  g.aimTap({ x: f.x, y: f.y + D + 3, z: 0, air: null, level: 0 }); const P = g.cloneLook.preview; assert.ok(g.cloneLook.pin && P.ok, 'pinned, a spot it can take');
  assert.ok(Math.abs(Math.hypot(P.x - f.x, P.y - f.y) - D) < .3 && Math.abs(P.x - f.x) < .05, 'at its reach on the line'); assert.equal(g.shadowClone ?? null, null, 'not cast yet'); assert.equal(g.message, String(AIM_TAP.cloneFar).replace('{reach}', String(D)));
  g.aimTap({ x: 17.5, y: ROW + 3.5, z: 0, air: null, level: 0 }); const Q = g.cloneLook.preview; assert.equal(Q.ok, true); assert.ok(Math.floor(Q.y) !== ROW + 3 || Math.floor(Q.x) !== 17, 'off the rock'); assert.equal(g.message, AIM_TAP.cloneBlocked);
  const qx = Q.x, qy = Q.y; press(g, 'spell2'); assert.ok(g.shadowClone, 'the button sends it'); const sx = g.player.x + g.shadowClone.ox + .5, sy = g.player.y + g.shadowClone.oy + .75; assert.ok(Math.hypot(sx - qx, sy - qy) < .1, 'to the marked spot');
}));

test('Shadow Clone: the spot marked short of a far tap is never far down a drop she did not tap (the ground under a canopy)', () => withGPU(() => {
  const g = scene((g: any) => { for (let y = 2; y <= 30; y++) for (let x = 2; x <= 30; x++) open(g, x, y, (y >= ROW - 3 && y <= ROW + 2) || (y >= ROW + 7 && y <= ROW + 12) ? 2 : 0); });
  assert.equal(Math.round(g.playerLevel(true)), 2, 'she stands on the near ledge'); openClone(g); const f = feet(g);
  g.aimTap({ x: f.x, y: ROW + 9.5, z: 2.4, air: null, level: 2 }); const P = g.cloneLook.preview;
  assert.ok(g.cloneLook.pin && P.ok, 'a spot marked'); assert.equal(P.level, 2, 'on a ledge, not the ground between'); assert.ok(P.y < ROW + 3, `back on her own ledge (${P.y.toFixed(2)})`);
  g.aimTap({ x: f.x, y: ROW + 9.5, z: 0, air: null, level: 0 }); assert.equal(g.cloneLook.preview.level, 0, 'a tap on the low ground itself may mark the low ground');
}));

test('both world taps send an open aim\'s tap to aimTap first, with the surface picked under the finger', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), pg = readFileSync(new URL('../src/proving-ground.ts', import.meta.url), 'utf8');
  assert.ok(main.indexOf('game.aimTap(at || q)') > 0 && main.indexOf('game.aimTap(at || q)') < main.indexOf('game.riftAimTap(at || q)'), 'the game');
  assert.match(main, /e\.detail\.aimAt \|\| closeViewTapPick\(game, r\.width, r\.height/); assert.match(pg, /game\.aimTap\(at\|\|point\)/);
  const cvs = readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8'); assert.match(cvs, /clientX: aimTap \? dragX0 : e\.clientX/, 'the aimed tap is read where the finger came down');
  assert.ok((CV as any).AIM_TAP_PICK.tapMove > CV.CLOSE_VIEW.drag.tapMove && (CV as any).AIM_TAP_PICK.tapMs > CV.CLOSE_VIEW.drag.tapMs, 'a looser tap while aiming');
});
