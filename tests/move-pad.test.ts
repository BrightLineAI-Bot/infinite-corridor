// Traversal feel, round 4 (Tim, 2026-12-24: a controller for traversal): input.ts and spell-skills.ts. The controller's hold-to-aim
// button (action "aim", LT in the new Traversal preset) opens Rift Step's or Shadow Clone's Close View aim mode on the press; letting go
// (or RT) is the confirm on the reticle shown, with the touch latch's rules (Attack cancels and swings, Dodge does not, red stays);
// rumble pulses (PAD_RUMBLE) on a hard landing, a mantle, a wall hold, the drone's catch, the red mark and a landing roll, never
// paused, hidden or turned off; the Traversal preset; and the hints' button glyphs after a controller (glyphText). Every press here
// goes through createInput's own Gamepad reading (a fake navigator.getGamepads), as a real controller's would.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, MOVE_FEEL, fallAirtime } from '../src/game.ts';
import { render } from '../src/renderer.ts';
import * as CON from '../src/constellation.ts';
import * as CV from '../src/close-view.ts';
import * as LATE from '../src/late-spells.ts';
import * as SK from '../src/spell-skills.ts';
import * as IN from '../src/input.ts';
import { resetCloseViewGL } from '../src/close-view-gl.ts';
import { ensureSlots } from '../src/spell-slots.ts';
import { APERTURE_SKILLS, APERTURE_BANDS } from '../src/items.ts';
import { normalizeSettings, DEFAULT_SETTINGS } from '../src/persistence.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import * as GATES from '../src/vehicle-gates.ts';
import { mainSource } from './main-source.ts';

const { learnRank, BRANCHES, ALT_UNLOCK_TIER } = CON as any, { SHADOW_CLONE } = LATE as any;
const I: any = IN, PAD_AIM: any = (SK as any).PAD_AIM || {}, AIM_LATCH: any = (SK as any).AIM_LATCH;
const B = (n: string) => I.PAD_BUTTON_NAMES.indexOf(n);

// ------------------------------------------------------------------------------------------------ a controller (the Gamepad API)
function fakeHost() {
  const L: any = {}, pads: any[] = [], plays: any[] = [];
  const el = () => ({ addEventListener() {}, querySelectorAll: () => [], dataset: {} });
  const canvas: any = el(), doc: any = { ...el(), hidden: false, querySelector: (s: string) => (s === '#game' ? canvas : null), querySelectorAll: () => [] };
  const win: any = { addEventListener(t: string, f: any) { (L[t] ||= []).push(f); }, removeEventListener() {}, navigator: { getGamepads: () => pads } };
  const fire = (t: string, ev: any) => { for (const f of L[t] || []) f(ev); };
  const pad = (rumble = true) => ({ id: 'Test pad', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    ...(rumble ? { vibrationActuator: { playEffect: (type: string, e: any) => { plays.push({ type, ...e }); return Promise.resolve('complete'); } } } : {}) });
  return { doc, win, canvas, pads, plays, fire, pad };
}
function controller(options: any = {}, rumble = true) {
  const H = fakeHost(), input: any = IN.createInput(H.doc, H.win, options), gp = H.pad(rumble); H.pads.push(gp); H.fire('gamepadconnected', { gamepad: gp }); input.update(1 / 60);
  return { H, input, gp };
}

// ------------------------------------------------------------------------------------------------ Close View (production camera, GPU stand-in)
class MockGL {
  program: any = null;
  constructor() { let n = 1; const c = new Map(); return new Proxy(this, { get: (o: any, k: any) => { if (k in o) return o[k]; if (typeof k === 'string' && /^[A-Z][A-Z0-9_]+$/.test(k)) { if (!c.has(k)) c.set(k, n++); return c.get(k); } return () => {}; } }); }
  isContextLost() { return false; } getError() { return (this as any).NO_ERROR; } createShader() { return {}; } createProgram() { return { shaders: [] }; } shaderSource(s: any, t: any) { s.text = t; } attachShader(p: any, s: any) { p.shaders.push(s); } useProgram(p: any) { this.program = p; }
  createBuffer() { return {}; } createTexture() { return {}; } createVertexArray() { return {}; } getShaderParameter() { return true; } getProgramParameter(_p: any, k: any) { return k === (this as any).ACTIVE_UNIFORMS || k === (this as any).ACTIVE_ATTRIBUTES ? 0 : true; } getExtension() { return null; }
}
const ctx2d = () => new Proxy({ canvas: { width: 390, height: 844 } as any, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), arc: () => {}, createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) },
  { get: (o: any, k: any) => k in o ? o[k] : () => {}, set: (o: any, k: any, v: any) => { o[k] = v; return true; } });
function withGPU(run: () => void) {
  const prev = (globalThis as any).WebGL2RenderingContext, gl: any = new MockGL(); (globalThis as any).WebGL2RenderingContext = MockGL;
  CV.setCloseViewCanvasFactory(() => ({ width: 390, height: 844, addEventListener() {}, getContext: (k: string) => k === 'webgl2' ? gl : ctx2d() }));
  CV.CLOSE_VIEW_HOOKS.gl = true; resetCloseViewGL(); CV.resetCloseViewCamera();
  try { run(); } finally { CV.CLOSE_VIEW_HOOKS.gl = null; resetCloseViewGL(); CV.resetCloseViewCamera(); CV.setCloseViewCanvasFactory(null); if (prev === undefined) delete (globalThis as any).WebGL2RenderingContext; else (globalThis as any).WebGL2RenderingContext = prev; }
}
const W = 32, ROW = 16, screen: any = ctx2d();
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const open = (g: any, x: number, y: number, elev: number) => Object.assign(g.map.tiles[y * W + x], { kind: 'ash', blocked: false, elev, slope: false, environment: undefined, structure: undefined, buildingId: undefined, canopy: false, skyPlatform: false, towerAir: undefined });
const flat = (g: any) => { for (let y = 2; y <= 30; y++) for (let x = 2; x <= 30; x++) open(g, x, y, 0); };
const plateau = (lv: number) => (g: any) => { for (let y = 2; y <= 30; y++) for (let x = 2; x <= 30; x++) open(g, x, y, y <= ROW - 3 ? lv : 0); };
// The open world in Close View, Rift Step in slot B (save slot a) and Shadow Clone in slot C (b), the Wayfarer on a flat field, the
// camera settled behind her and levelled; `close` false: the standard view. The controller holds the Traversal layout.
function scene(field = flat, { close = true, clone = false } = {}) {
  const s: any = freshSave(); s.seed = 'MOVE-PAD'; s.maxHp = 100; s.level = 20; s.perception.aperture = Math.max(3255, APERTURE_BANDS[13].threshold); s.farArray = { listeners: 10, gate: 5 };
  s.materials.lumenDust = 50; for (let i = 0; i < APERTURE_SKILLS[BRANCHES.rift.active].maxRank; i++) learnRank(s, 'rift');
  Object.assign(s.session, { area: 'overworld', rx: -2, ry: 0, x: 16, y: ROW }); s.overworldCloseView = close; s.closeView = close; s.closeViewPreset = 'standard'; s.closeViewAutoFollow = false;
  const g: any = new Game(s, 0); g.paused = false; s.session.paused = false; g.enemies = []; g.projectiles = []; g.map.enemySpawns = []; g.map.objects = [];
  g.presentation = { effectiveQuality: 'low', safeMode: false, reduceMotion: true };
  field(g); CV.resetCloseViewCamera(); const sl = ensureSlots(s); sl.a = clone ? 'spell:shadow-clone' : 'skill:rift-step'; sl.b = clone ? 'skill:rift-step' : 'spell:shadow-clone';
  if (clone) sl.b = 'spell:fireball';
  g.player.x = 16; g.player.y = ROW; g.player.hp = g.player.maxHp = 100; g.player.lastMoveVector = { x: 0, y: 1 }; s.lastAim = { x: 0, y: 1 }; g.fall = null;
  g.now = 5000; for (let i = 0; i < 2; i++) tick(g);
  if (close) { for (let k = 0; k < 4; k++) CV.closeViewPan(0, -CV.closeViewCamera().pitchUser / CV.CLOSE_VIEW.crescent.pitch, g.now); for (let i = 0; i < 58; i++) tick(g); assert.equal(CV.closeViewShowing(g), true); }
  const c = controller({ padBindings: I.TRAVERSAL_PAD_BINDINGS, controlSmoothing: 38 });
  return { g, ...c };
}
function tick(g: any, input: any = idle) { g.now += 16; g.update(.016, input, g.now); g.enemies = []; render(screen, g, 390, 844, g.now); }
// One frame with the controller: its buttons as `down` (standard-mapping indices), read by input.update, then the game's step.
function frame(r: any, down: number[] = []) { for (let i = 0; i < 17; i++) r.gp.buttons[i].pressed = down.includes(i); r.input.update(.016, !!r.g.paused); tick(r.g, r.input); }
const feet = (g: any) => ({ x: g.player.x + .5, y: g.player.y + .75 });
const LT = () => B('LT'), RT = () => B('RT');
const look = (g: any, dx: number, dy: number) => CV.closeViewAimLook(g, dx, dy, g.now);

// ------------------------------------------------------------------------------------------------ the Traversal preset
test('the Traversal preset: bumpers on slots A and B, LT aims, RT the Tool, the D-pad on C, D, the preset swap and Drink; Default and Souls unchanged', () => {
  assert.ok(I.TRAVERSAL_PAD_BINDINGS && I.PAD_PRESETS.traversal === I.TRAVERSAL_PAD_BINDINGS, 'a preset of its own');
  const T = I.TRAVERSAL_PAD_BINDINGS;
  const want: Record<string, string> = { utility: 'LB', spell: 'RB', aim: 'LT', tool: 'RT', spell2: 'D-pad up', spell3: 'D-pad right', preset: 'D-pad left', potion: 'D-pad down', jump: 'A', dodge: 'B', attack: 'X', interact: 'Y', menu: 'L3', lock: 'R3', pause: 'Start', oculus: 'Back' };
  for (const [a, b] of Object.entries(want)) assert.equal(T[a], B(b), `${a} on ${b}`);
  assert.deepEqual(I.normalizePadBindings(T), { ...T }, 'already whole'); const used = Object.values(T).filter((v: any) => v >= 0); assert.equal(new Set(used).size, used.length, 'one action a button');
  // the existing layouts keep every button (the r1317 default and the Souls layout), and neither binds the new aim button
  const R1317: any = { 0: 'jump', 1: 'dodge', 2: 'interact', 3: 'potion', 4: 'utility', 5: 'attack', 6: 'spell', 7: 'tool', 8: 'map', 9: 'pause', 10: 'menu', 11: 'lock', 12: 'spell2', 13: 'oculus', 14: 'preset', 15: 'spell3' };
  for (const [i, a] of Object.entries(R1317)) assert.equal(I.DEFAULT_PAD_BINDINGS[a as string], Number(i));
  assert.equal(I.DEFAULT_PAD_BINDINGS.aim, -1); assert.equal(I.SOULS_PAD_BINDINGS.aim, -1); assert.equal(I.SOULS_PAD_BINDINGS.attack, B('RB')); assert.equal(I.SOULS_PAD_BINDINGS.jump, B('L3'));
  assert.equal(I.normalizePadBindings({ attack: 2 }).aim, -1, 'a stored table from before has no aim button (and keeps its own)');
  // through the controller: each button does its action
  const { input, gp } = controller({ padBindings: T });
  for (const [a, b] of Object.entries(want)) { if (a === 'pause') continue; gp.buttons[B(b)].pressed = true; input.update(1 / 60); gp.buttons[B(b)].pressed = false; input.update(1 / 60); assert.equal(input.consume(a), true, `${b} -> ${a}`); }
  gp.buttons[LT()].value = .8; input.update(1 / 60); assert.equal(input.held('aim'), true, 'LT pulled past the trigger point is held'); gp.buttons[LT()].value = 0; input.update(1 / 60); assert.equal(input.held('aim'), false);
  // the Map: no button of its own, the Oculus button held (main.ts makes it a hold-or-tap after a controller press, as Pack's hold talks)
  assert.equal(T.map, -1); assert.equal(I.padMapOnHold(T), true); assert.equal(I.padMapOnHold(I.DEFAULT_PAD_BINDINGS), false); assert.equal(I.padMapOnHold(I.SOULS_PAD_BINDINGS), false);
  input.holdOrTap('oculus', { hold: 'map', ms: 40, active: () => input.lastDevice() === 'pad' && I.padMapOnHold(T) });
  gp.buttons[B('Back')].pressed = true; input.update(1 / 60); gp.buttons[B('Back')].pressed = false; input.update(1 / 60); assert.equal(input.consume('oculus'), true, 'Back tapped: the Oculus'); assert.equal(input.consume('map'), false);
  gp.buttons[B('Back')].pressed = true; input.update(1 / 60); const t0 = performance.now(); while (performance.now() - t0 < 60) { /* held */ } input.update(1 / 60);
  assert.equal(input.consume('map'), true, 'Back held: the Map'); gp.buttons[B('Back')].pressed = false; input.update(1 / 60); assert.equal(input.consume('oculus'), false, 'and not the Oculus too');
  const main = mainSource(); assert.match(main, /input\.holdOrTap\("oculus",\{hold:"map",ms:PACK_HOLD\.ms,active:\(\)=>input\.lastDevice\(\)==="pad"&&!game\.paused&&padMapOnHold\(settings\.padBindings\)\}\);/, 'main.ts wires it');
  // the preset swap keeps its hold on Dodge (MOVE_FEEL.presetHold): held B is still "dodge" held
  gp.buttons[B('B')].pressed = true; input.update(1 / 60); assert.equal(input.held('dodge'), true); gp.buttons[B('B')].pressed = false; input.update(1 / 60);
  const menu = readFileSync(new URL('../src/menu-options.ts', import.meta.url), 'utf8'); assert.ok(menu.includes('preset("Traversal","traversal"'), 'Options offers it'); assert.ok(menu.includes('Traversal is a button layout, not a mode you enter in play'), 'and says it is a layout you keep');
  assert.ok(MOVE_FEEL.presetHold.ms > 0);
});

// ------------------------------------------------------------------------------------------------ hold to aim
test('LT held opens the aim mode at once; letting go steps to the reticle that was shown, the camera moving in the very frame', () => withGPU(() => {
  let n = 0, match = 0;
  for (let k = 0; k < 16; k++) { const r = scene(k % 2 ? plateau(1) : flat), g = r.g;
    frame(r, [LT()]); assert.equal(g.riftAim?.latched, true, 'open on the press'); assert.ok(g.padAim, 'held by the aim button'); assert.equal(g.message, PAD_AIM.rift);
    assert.equal(g.save.magicSkills.cooldowns['rift-step'] || 0, 0, 'nothing spent to open it');
    for (let i = 0; i < 14; i++) { look(g, -(k * 9) / 14, (k % 4) * -4); frame(r, [LT()]); }
    const P = { ...g.riftAim.preview }; if (!P.ok) continue; n++;
    look(g, 12, -8); frame(r, []); // let go with the other thumb still turning the camera
    assert.equal(g.riftAim ?? null, null, 'stepped: the mode closes'); assert.equal(g.padAim ?? null, null);
    if (Math.hypot(feet(g).x - P.x, feet(g).y - P.y) < .05) match++;
    assert.ok((g.save.magicSkills.cooldowns['rift-step'] || 0) > 0, 'the cooldown only now'); }
  assert.ok(n >= 12, `most looks have a step (${n})`); assert.equal(match, n, `every let-go landed on the reticle shown (${match}/${n})`);
}));

test('RT while LT is held is the confirm (never the Tool); a red reticle stays open and spends nothing; the next hold takes it over', () => withGPU(() => {
  const r = scene(), g = r.g; frame(r, [LT()]); for (let i = 0; i < 14; i++) frame(r, [LT()]);
  const P = { ...g.riftAim.preview }, x0 = g.player.x; assert.ok(P.ok);
  frame(r, [LT(), RT()]); assert.equal(g.riftAim ?? null, null, 'RT stepped'); assert.ok(Math.hypot(feet(g).x - P.x, feet(g).y - P.y) < .05, 'to the reticle');
  assert.ok(Math.abs(g.player.x - x0) < 99); assert.equal(g.projectiles.length, 0, 'the Tool was not used'); assert.ok(!g.player.attackVisual, 'nor any swing or shot');
  const c = scene(); frame(c, [RT()]); assert.ok(c.g.projectiles.length > 0 || c.g.player.attackVisual, 'RT alone is the Tool, as ever'); const at = { ...feet(g) };
  for (let i = 0; i < 6; i++) frame(r, [LT()]); frame(r, []); assert.ok(Math.hypot(feet(g).x - at.x, feet(g).y - at.y) < 1e-9, 'letting go afterwards does nothing more');
  // red: nowhere to stand
  const q = scene(), h = q.g; frame(q, [LT()]); for (let i = 0; i < 14; i++) frame(q, [LT()]); h.riftAim.preview.ok = false; h.riftAim.due = 1e9; // the reticle shown is red (nowhere the step can land)
  const f0 = { ...feet(h) }; frame(q, []);
  assert.equal(h.riftAim?.latched, true, 'red: the mode stays open'); assert.equal(h.message, AIM_LATCH.riftNowhere); assert.equal(h.save.magicSkills.cooldowns['rift-step'] || 0, 0, 'nothing spent');
  assert.ok(Math.hypot(feet(h).x - f0.x, feet(h).y - f0.y) < 1e-9, 'no step'); assert.equal(h.padAim ?? null, null);
  h.riftAim.due = 0; frame(q, [LT()]); assert.ok(h.padAim, 'the next hold takes it over'); for (let i = 0; i < 4; i++) frame(q, [LT()]); const P2 = { ...h.riftAim.preview }; frame(q, []);
  assert.equal(h.riftAim ?? null, null, 'then the let-go steps'); assert.ok(Math.hypot(feet(h).x - P2.x, feet(h).y - P2.y) < .05);
}));

test('Attack cancels and swings; Dodge does not cancel; a tap of LT is the plain step; the standard view keeps its stick-direction step', () => withGPU(() => {
  const a = scene(); frame(a, [LT()]); for (let i = 0; i < 14; i++) frame(a, [LT()]);
  frame(a, [LT(), B('X')]); assert.equal(a.g.riftAim ?? null, null, 'Attack closes it'); assert.ok(a.g.player.attackVisual, 'and swings in the same press'); assert.equal(a.g.message, AIM_LATCH.cancelled);
  const f0 = { ...feet(a.g) }; frame(a, [LT()]); frame(a, []); assert.equal(a.g.save.magicSkills.cooldowns['rift-step'] || 0, 0, 'still held then let go: nothing (the hold ended with the cancel)');
  assert.ok(Math.hypot(feet(a.g).x - f0.x, feet(a.g).y - f0.y) < 1.5, 'no step');
  const d = scene(); frame(d, [LT()]); for (let i = 0; i < 14; i++) frame(d, [LT()]); frame(d, [LT(), B('B')]); for (let i = 0; i < 20; i++) frame(d, [LT()]);
  assert.equal(d.g.riftAim?.latched, true, 'Dodge keeps the mode'); assert.ok(d.g.padAim); const P = { ...d.g.riftAim.preview }; frame(d, []); assert.ok(Math.hypot(feet(d.g).x - P.x, feet(d.g).y - P.y) < .05, 'and the let-go still steps');
  // a tap: the plain step along the way she moves (the touch tap's rule)
  const t = scene(), y0 = t.g.player.y; frame(t, [LT()]); frame(t, []); assert.equal(t.g.riftAim ?? null, null); assert.ok((t.g.save.magicSkills.cooldowns['rift-step'] || 0) > 0, 'a tap steps');
  assert.ok(Math.abs(t.g.player.y - y0) > 1, `along the way she faces (${(t.g.player.y - y0).toFixed(2)})`);
  // the standard view: the press is the slot's own tap, never an aim mode
  const s = scene(flat, { close: false }), sy = s.g.player.y; frame(s, [LT()]); assert.equal(s.g.riftAim ?? null, null, 'no aim mode'); assert.equal(s.g.padAim ?? null, null);
  assert.ok((s.g.save.magicSkills.cooldowns['rift-step'] || 0) > 0 && Math.abs(s.g.player.y - sy) > 1, 'the plain step');
  // nothing to aim: a refusal naming the button
  const n = scene(), ns = ensureSlots(n.g.save); ns.a = ''; ns.b = ''; ns.c = ''; frame(n, [LT()]); assert.equal(n.g.message, PAD_AIM.none); assert.match(n.input.glyphs(n.g.message), /^\[LT\] aims/);
}));

test('Shadow Clone on the aim button: held, its aim mode; let go, the shadow at the point shown; a pause or a reload drops the hold', () => withGPU(() => {
  const r = scene(flat, { clone: true }), g = r.g; frame(r, [LT()]); assert.ok(g.cloneLook, 'its aim mode'); assert.equal(g.shadowClone ?? null, null, 'no shadow yet'); assert.equal(g.message, PAD_AIM.clone);
  for (let i = 0; i < 14; i++) { look(g, 3, 0); frame(r, [LT()]); }
  const P = g.cloneLook.preview, want = { x: P.x, y: P.y }; frame(r, []); assert.equal(g.cloneLook ?? null, null); assert.ok(g.shadowClone, 'cast');
  const f = feet(g); assert.ok(Math.abs(f.x + g.shadowClone.ox - want.x) < .05 && Math.abs(f.y + g.shadowClone.oy - want.y) < .05 && Math.hypot(g.shadowClone.ox, g.shadowClone.oy) <= SHADOW_CLONE.distance + 1e-6, 'at the point shown');
  // a pause mid-hold closes it, nothing spent; after it the held LT does nothing until pressed again
  const p = scene(), h = p.g; frame(p, [LT()]); h.setPaused(true, h.now); assert.equal(h.padAim ?? null, null); assert.equal(h.aimLatched(), false);
  for (let i = 0; i < 5; i++) frame(p, [LT()]); frame(p, []); h.setPaused(false, h.now); for (let i = 0; i < 5; i++) frame(p, []); assert.equal(h.aimLatched(), false, 'let go while paused: nothing on the resume');
  assert.equal(h.save.magicSkills.cooldowns['rift-step'] || 0, 0, 'nothing spent');
  // a reload mid-aim: the save has nothing of it, and the Wayfarer stands where she stood
  const q = scene(), k = q.g; frame(q, [LT()]); for (let i = 0; i < 6; i++) frame(q, [LT()]); const raw = JSON.stringify(k.exportSnapshot(k.now));
  assert.ok(!/padAim|padRumble/.test(raw), 'not saved'); const back: any = new Game(migrateSave(JSON.parse(raw)), k.now);
  assert.equal(back.padAim ?? null, null); assert.equal(back.aimLatched(), false, 'a reload drops the aim mode'); assert.ok(Math.abs(back.player.x - k.player.x) < 1e-9 && Math.abs(back.player.y - k.player.y) < 1e-9, 'exactly where she stood');
}));

// ------------------------------------------------------------------------------------------------ rumble
const DT = 1000 / 60, FROW = 27;
function inp(x = 0, y = 0, press: string[] = [], held: string[] = []) { const once = new Set(press); return { state: { x, y }, consume: (k: string) => once.has(k) ? (once.delete(k), true) : false, held: (k: string) => held.includes(k) }; }
const openF = (g: any, x: number, y: number, elev: number) => Object.assign(g.map.tiles[y * W + x], { kind: 'ash', blocked: false, elev, slope: false, environment: undefined, structure: undefined, buildingId: undefined, chasm: undefined, skyPlatform: undefined, roofLift: undefined, greatBuilding: undefined, canopy: undefined });
function strip(levels: (x: number) => number, at: number, mech = false) {
  const s: any = freshSave(); s.seed = 'ROOF'; s.maxHp = 100; s.farArray = { listeners: 10, gate: 5 }; Object.assign(s.session, { area: 'overworld', rx: -2, ry: 0, x: 16, y: 16 });
  if (mech) { s.mech = { built: true, active: true, mode: 'drone', fuel: (GATES as any).DRONE.carry }; (GATES as any).ensureMech(s); }
  const g: any = new Game(s, 0); g.enemies = []; g.map.enemySpawns = []; g.update(1 / 60, inp(), 4000); g.enemies = []; g.player.hp = g.player.maxHp = g.save.maxHp; g.player.stamina = 999;
  for (let y = FROW - 2; y <= FROW + 2; y++) for (let x = 1; x <= 28; x++) openF(g, x, y, levels(x)); g.player.x = at; g.player.y = FROW - .25; g.fall = null; g.padRumble = 0; return g;
}
// Runs `n` frames of `each(i)`'s input; returns every rumble bit raised (main.ts would drain them each frame).
function bits(g: any, n: number, each: (i: number) => any, t0 = 5000) { let t = t0, all = 0; for (let i = 0; i < n; i++) { t += DT; g.lastUpdateNow = t; g.update(DT / 1000, each(i), t); g.enemies = []; g.player.stamina = 999; all |= g.padRumble || 0; g.padRumble = 0; } return all; }
const has = (mask: number, k: string) => (mask & I.PAD_RUMBLE_BIT[k]) !== 0;
function fallRun(levels: number, rollAt = NaN) {
  const g = strip((x) => x <= 4 ? levels : 0, 3.6); let rolled = false;
  const m = bits(g, 300, (i) => { const f = g.fall; let press: string[] = [];
    if (f && !rolled && Number.isFinite(rollAt) && fallAirtime(f.z - g.elevationHere(g.player.x, g.player.y), f.vz) <= rollAt) { press = ['dodge']; rolled = true; }
    return inp(i < 40 ? 1 : 0, 0, press); });
  return { m, g };
}

test('the game raises each rumble moment: a landing from 2+ levels, a mantle, a wall hold, the drone\'s catch, the red mark, a landing roll', () => {
  assert.deepEqual([...I.PAD_RUMBLE.order], ['danger', 'roll', 'land', 'catch', 'mantle', 'hold']); assert.ok(Object.isFrozen(I.PAD_RUMBLE));
  for (const k of I.PAD_RUMBLE.order) { const row = I.PAD_RUMBLE[k]; assert.ok(row.ms > 0 && row.ms <= 200 && row.weak >= 0 && row.weak <= 1 && row.strong >= 0 && row.strong <= 1 && row.gap > 0, `${k}: a short pulse`); }
  // landings
  assert.ok(has(fallRun(2).m, 'land'), 'two levels'); assert.ok(has(fallRun(3).m, 'land'), 'three'); assert.ok(!has(fallRun(1).m, 'land'), 'one level: no pulse');
  assert.ok(!has(fallRun(2).m, 'danger'), 'a survivable drop: no red mark pulse');
  // the red mark: a drop that kills
  assert.ok(has(fallRun(6).m, 'danger'), 'six levels: the red mark appears');
  // the landing roll
  const roll = fallRun(4, .3); assert.ok(has(roll.m, 'roll'), 'rolled'); assert.ok(!has(fallRun(4).m, 'roll'), 'no roll, no roll pulse');
  // a mantle (move-feel's run: a jump short of a one-level face)
  { const g = strip((x) => x >= 10 ? 1 : 0, 10 - .76 - 1.3); const m = bits(g, 90, (i) => inp(1, 0, i === 0 ? ['jump'] : [])); assert.equal(g.playerLevel(), 1, 'mantled up'); assert.ok(has(m, 'mantle'), 'the mantle pulse'); }
  { const g = strip((x) => x >= 10 ? 1 : 0, 10 - .76 - .1); const m = bits(g, 90, (i) => inp(1, 0, i === 0 ? ['jump'] : [])); assert.ok(!has(m, 'mantle'), 'reached in the jump: no mantle, no pulse'); }
  // a wall hold (the Grip)
  { const s: any = freshSave(); s.seed = 'CHAIN'; s.maxHp = 100; s.perception.aperture = Math.max(3255, APERTURE_BANDS[ALT_UNLOCK_TIER].threshold); s.echoes.owned.wildStego = true; s.echoes.equipped = ['wildStego'];
    Object.assign(s.session, { area: 'overworld', rx: 5, ry: 5, x: 16, y: 16 }); const g: any = new Game(s, 0); g.enemies = []; g.map.objects = []; g.map.enemySpawns = []; g.map.landscape = { version: 1, biome: 'plains', name: null };
    for (const t of g.map.tiles) { for (const k of ['structure', 'buildingId', 'environment', 'perch', 'pentagon', 'canopy', 'skyPlatform', 'towerAir', 'greatBuilding', 'wallSides', 'encSides', 'chasm', 'roofLift']) delete t[k]; Object.assign(t, { kind: 'grass', blocked: false, elev: t.x >= 13 ? 6 : 0, slope: false, landscape: 'plains' }); }
    g.player.hp = g.player.maxHp = 100; g.player.stamina = 999; g.player.x = 11.5; g.player.y = 15; let held = false;
    const m = bits(g, 40, (i) => { held ||= !!g.wallCling; return inp(1, 0, i === 0 ? ['jump'] : []); }); assert.ok(held, 'a hold'); assert.ok(has(m, 'hold'), 'the wall hold pulse'); }
  // the drone's catch (Jump in a fall with the drone out)
  { const g = strip((x) => x <= 4 ? 3 : 0, 3.6, true); let caught = false; const m = bits(g, 200, (i) => { caught ||= !!g.droneLift; return { state: { x: i < 40 ? 1 : 0, y: 0 }, consume: () => false, held: (k: string) => k === 'jump' && !!(g.fall || g.droneLift) }; });
    assert.ok(caught, 'the drone caught the fall'); assert.ok(has(m, 'catch'), 'the catch pulse'); }
  { const g = strip((x) => x <= 4 ? 3 : 0, 3.6, true); const m = bits(g, 200, (i) => inp(i < 40 ? 1 : 0)); assert.ok(!has(m, 'catch'), 'no Jump: no catch, no pulse'); }
  // paused: the game raises nothing
  { const g = strip((x) => x <= 4 ? 6 : 0, 3.6); bits(g, 30, () => inp(1)); g.setPaused(true, 6000); g.padRumble = 0; for (let i = 0; i < 20; i++) g.update(DT / 1000, inp(), 6000 + i * DT); assert.equal(g.padRumble || 0, 0, 'nothing while paused'); }
});

test('rumble plays one short dual-rumble for the strongest moment, scaled by the strength; silent when off, paused, hidden, without an actuator or within its gap', () => {
  const settings: any = {}, { H, input } = controller(settings), M = I.PAD_RUMBLE_BIT;
  assert.equal(input.rumble(M.land, 1000), 'land'); assert.equal(H.plays.length, 1); const p = H.plays[0];
  assert.equal(p.type, 'dual-rumble'); assert.equal(p.duration, I.PAD_RUMBLE.land.ms); assert.ok(Math.abs(p.strongMagnitude - I.PAD_RUMBLE.land.strong) < 1e-9 && Math.abs(p.weakMagnitude - I.PAD_RUMBLE.land.weak) < 1e-9, 'full strength by default');
  assert.equal(input.rumble(M.land, 1000 + I.PAD_RUMBLE.land.gap - 1), '', 'within its gap'); assert.equal(input.rumble(M.land, 1000 + I.PAD_RUMBLE.land.gap), 'land', 'after it');
  assert.equal(input.rumble(M.hold | M.danger | M.land, 5000), 'danger', 'several in a frame: the strongest, once'); assert.equal(H.plays.length, 3);
  for (const k of I.PAD_RUMBLE.order) assert.equal(input.rumble(M[k], 20000 + 5000 * I.PAD_RUMBLE.order.indexOf(k)), k, `${k} plays`);
  settings.padRumbleStrength = .5; input.rumble(M.mantle, 90000); const half = H.plays.at(-1); assert.ok(Math.abs(half.weakMagnitude - I.PAD_RUMBLE.mantle.weak * .5) < 1e-9, 'half strength');
  settings.padRumbleStrength = 9; input.rumble(M.mantle, 99000); assert.ok(Math.abs(H.plays.at(-1).weakMagnitude - I.PAD_RUMBLE.mantle.weak) < 1e-9, 'a stored strength out of range is the default');
  const n0 = H.plays.length;
  settings.padRumble = false; assert.equal(input.rumble(M.roll, 200000), '', 'off'); settings.padRumble = true;
  input.update(1 / 60, true); assert.equal(input.rumble(M.roll, 210000), '', 'paused'); input.update(1 / 60, false);
  H.doc.hidden = true; assert.equal(input.rumble(M.roll, 220000), '', 'the page hidden'); H.doc.hidden = false;
  assert.equal(H.plays.length, n0, 'nothing played'); assert.equal(input.rumble(M.roll, 230000), 'roll', 'and back on');
  // no actuator (feature-detected), a refusing one, and no controller: never a throw
  const bare = controller({}, false); assert.equal(bare.input.rumble(M.land, 1000), '');
  const bad = controller({}); bad.gp.vibrationActuator = { playEffect: () => { throw new Error('no'); } }; assert.equal(bad.input.rumble(M.land, 1000), 'land');
  const rej = controller({}); rej.gp.vibrationActuator = { playEffect: () => Promise.reject(new Error('no')) }; assert.equal(rej.input.rumble(M.land, 1000), 'land');
  const none = IN.createInput(fakeHost().doc, fakeHost().win, {}) as any; assert.equal(none.rumble(M.land, 1000), '');
  // the settings: on by default, a device setting (never the save)
  assert.equal(DEFAULT_SETTINGS.padRumble, true); assert.equal(DEFAULT_SETTINGS.padRumbleStrength, 1); assert.equal(normalizeSettings({}).padRumble, true);
  assert.equal(normalizeSettings({ padRumble: false }).padRumble, false); assert.equal(normalizeSettings({ padRumble: 'no' }).padRumble, true);
  assert.equal(normalizeSettings({ padRumbleStrength: 0 }).padRumbleStrength, I.PAD_RUMBLE.strength.min); assert.equal(normalizeSettings({ padRumbleStrength: 'x' }).padRumbleStrength, 1);
  const save: any = freshSave(); assert.ok(!('padRumble' in save)); assert.ok(!('padRumble' in migrateSave(JSON.parse(JSON.stringify(save)))));
  const menu = readFileSync(new URL('../src/menu-options.ts', import.meta.url), 'utf8'); for (const t of ['settingRow("Rumble",toggleSetting("padRumble")', 'settingRow("Rumble strength"']) assert.ok(menu.includes(t), t);
  const main = mainSource(); assert.match(main, /if \(game\.padRumble\) \{ input\.rumble\(game\.padRumble\); game\.padRumble = 0; \}/, 'main.ts plays and drains it once a frame');
  const src = readFileSync(new URL('../src/input.ts', import.meta.url), 'utf8'), body = src.slice(src.indexOf('rumble(mask, now'), src.indexOf('return "";\n    },', src.indexOf('rumble(mask, now')));
  assert.doesNotMatch(body.replace('r.catch(quiet)', ''), /\{ [a-z]+:|new |\[\]/, 'no record made a pulse (one effect, reused)');
});

// ------------------------------------------------------------------------------------------------ button glyphs
test('button glyphs: after a controller the hints\' keys are its buttons; after a key or a touch they are keys again', () => {
  const T = I.TRAVERSAL_PAD_BINDINGS, g = I.glyphText;
  assert.equal(g('Attack [J]; hold to charge.', 'pad', T), 'Attack [X]; hold to charge.'); assert.equal(g('Attack [J]; hold to charge.', 'touch', T), 'Attack [J]; hold to charge.');
  assert.equal(g('tap that slot [F, G, C, B]', 'pad', T), 'tap that slot [LB, RB, D-pad up, D-pad right]'); assert.equal(g('ward [hold J]', 'pad', I.DEFAULT_PAD_BINDINGS), 'ward [hold RB]');
  assert.equal(g('let go of [aim], or press [tool]', 'pad', T), 'let go of [LT], or press [RT]'); assert.equal(g('let go of [aim], or press [tool]', 'keys', T), 'let go of [Hold to aim (Close View)], or press [Q]');
  assert.equal(g('[aim]', 'pad', I.DEFAULT_PAD_BINDINGS), '[—]', 'unbound: a dash'); assert.equal(g('the [Gate Revenants] and [1]', 'pad', T), 'the [Gate Revenants] and [1]', 'other brackets untouched');
  const plain = 'No brackets here.'; assert.equal(g(plain, 'pad', T), plain);
  // the input used last
  const settings: any = { padBindings: T }, { H, input, gp } = controller(settings);
  assert.equal(input.lastDevice(), 'touch', 'connected is not used');
  gp.buttons[0].pressed = true; input.update(1 / 60); gp.buttons[0].pressed = false; input.update(1 / 60); assert.equal(input.lastDevice(), 'pad');
  assert.equal(input.glyphs('Jump [K]'), 'Jump [A]'); assert.equal(input.glyphs(PAD_AIM.rift), 'Rift Step: aim with the camera; let go of [LT] to step to the crosshair, or press [RT] (Attack to cancel).');
  const once = input.glyphs('Act [E]'); assert.equal(input.glyphs('Act [E]'), once, 'asked again: the kept answer'); assert.equal(once, 'Act [Y]');
  settings.padBindings = I.SOULS_PAD_BINDINGS; assert.equal(input.glyphs('Act [E]'), 'Act [A]', 'a changed layout is read at once');
  H.fire('keydown', { key: 'w', target: null, repeat: false, preventDefault() {} }); assert.equal(input.lastDevice(), 'keys'); assert.equal(input.glyphs('Act [E]'), 'Act [E]');
  gp.axes = [.9, 0, 0, 0]; input.update(1 / 60); assert.equal(input.lastDevice(), 'pad', 'a stick pushed counts'); gp.axes = [0, 0, 0, 0]; input.update(1 / 60);
  H.canvas.onpointerdown({ pointerId: 3, clientX: 1, clientY: 1 }); assert.equal(input.lastDevice(), 'touch'); assert.equal(input.glyphs('Act [E]'), 'Act [E]');
  gp.buttons[0].pressed = true; input.update(1 / 60); gp.buttons[0].pressed = false; input.update(1 / 60); H.fire('gamepaddisconnected', {}); assert.equal(input.glyphs('Act [E]'), 'Act [E]', 'the controller gone: keys again');
  const rift = (PROGRESSION_ROWS as any[]).find((r) => r.id === 'skill:aerial-step'); assert.ok(rift && /\[F, G, C, B\]/.test(rift.controls), 'a How-to written with keys');
  assert.match(I.glyphText(rift.controls, 'pad', T), /\[LB, RB, D-pad up, D-pad right\]/, 'shown with the Traversal buttons');
  // where the game shows them: the message line, the hint card, the How-tos, the standard view's slot hint
  const main = mainSource(); assert.match(main, /text = input\.glyphs\(text\);/); assert.match(main, /hintCard\.t\.textContent=input\.glyphs\(h\.text\)/); assert.match(main, /glyphs: \(t\) => input\.glyphs\(t\)/);
  assert.match(main, /input\.glyphs\(", hold \[aim\]"\)/, 'the slot\'s "aim in Close View" names the aim button');
  const journal = readFileSync(new URL('../src/menu-journal.ts', import.meta.url), 'utf8'); assert.match(journal, /p\.textContent=glyphs\(text\)/);
});
