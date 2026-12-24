// Traversal feel, round 3: Close View's camera and aim (Tim, 2026-12-24). The landing and danger mark (game.ts LAND_MARK, drawn by
// close-view.ts MOVE_CAMERA.mark), the steady crosshair point and the confirm that takes the reticle shown (MOVE_CAMERA.aim,
// spell-skills.ts confirmRiftLatch), the camera through big vertical moves (MOVE_CAMERA.vertical) and the look up outside the aim
// mode (MOVE_CAMERA.lookUp), each with Reduced Motion.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import * as GAME from '../src/game.ts';
import { render } from '../src/renderer.ts';
import * as CON from '../src/constellation.ts';
import * as CV from '../src/close-view.ts';
import { resetCloseViewGL, GLB, DECAL_FLOATS } from '../src/close-view-gl.ts';
import { ensureSlots } from '../src/spell-slots.ts';
import { APERTURE_SKILLS, APERTURE_BANDS } from '../src/items.ts';
import { fallDamage, FALL_LETHAL } from '../src/landscape.ts';
const { Game } = GAME as any, LAND_MARK = (GAME as any).LAND_MARK, MOVE_CAMERA = (CV as any).MOVE_CAMERA;
const DEG = Math.PI / 180;

// ------------------------------------------------------------------ the simulation alone (no view): a strip of ground, a ledge
const W = 32, ROW = 27, HZ = 60, DT = 1000 / HZ;
function inp(x: number, y = 0, o: any = {}) { const once = new Set(Object.keys(o).filter((k) => o[k] === true)); return { state: { x, y }, consume: (k: string) => once.has(k) ? (once.delete(k), true) : false, held: () => false }; }
function wayfarer() { const s: any = freshSave(); s.seed = 'ROOF'; s.maxHp = 100; Object.assign(s.session, { area: 'overworld', rx: -2, ry: 0, x: 16, y: 16 });
  const g: any = new Game(s, 0); g.enemies = []; g.map.enemySpawns = []; g.update(1 / HZ, inp(0), 4000); g.enemies = []; g.player.hp = g.player.maxHp = 100; g.player.stamina = 999; return g; }
const flatTile = (g: any, x: number, y: number, elev: number) => Object.assign(g.map.tiles[y * W + x], { kind: 'ash', blocked: false, elev, slope: false, environment: undefined, structure: undefined, buildingId: undefined, chasm: undefined, skyPlatform: undefined, roofLift: undefined, greatBuilding: undefined, canopy: undefined });
// x <= 4 is `high` levels up, the rest `low`; she starts at `at`, facing the drop (+x)
function strip(g: any, high: number, low = 0, at = 2.5) { for (let y = ROW - 3; y <= ROW + 2; y++) for (let x = 1; x <= 28; x++) flatTile(g, x, y, x <= 4 ? high : low); g.player.x = at; g.player.y = ROW - .25; g.player.hp = 100; g.fall = null; g.player.lastMoveVector = { x: 1, y: 0 }; }
// Walk +x for `walk` frames, then let go; record each frame's mark.
function walkOff(lv: number, walk = 50, frames = 120) { const g = wayfarer(); strip(g, lv); let t = 5000; const log: any[] = [];
  for (let i = 0; i < frames; i++) { t += DT; g.update(1 / HZ, inp(i < walk ? 1 : 0), t); g.enemies = []; const L = g.landMark; log.push({ i, on: !!L?.on, lip: !!L?.lip, deadly: !!L?.deadly, x: L?.x, level: L?.level, fall: !!g.fall, px: g.player.x + .5, hp: g.player.hp }); if (g.player.hp <= 0 || (log.length > 1 && log[log.length - 2].fall && !g.fall)) break; }
  return { g, log }; }

test('LAND_MARK is a data table and the red mark follows the fall table (5 levels and more kill, unrolled)', () => {
  assert.equal(LAND_MARK.version, 1); assert.ok(LAND_MARK.minDrop > 1 && LAND_MARK.lipReach > 0 && LAND_MARK.maxSec > 0);
  assert.equal(FALL_LETHAL, 5); assert.equal(fallDamage(4, 100) === Infinity, false); assert.equal(fallDamage(5, 100), Infinity);
  for (const lv of [2, 3, 4, 5, 6]) { const { log } = walkOff(lv), falling = log.filter((r) => r.fall);
    assert.ok(falling.length > 5, `${lv}: she falls`);
    assert.ok(falling.every((r) => r.on && !r.lip), `${lv}: the landing mark shows through the whole fall`);
    assert.ok(falling.every((r) => r.deadly === (lv >= FALL_LETHAL)), `${lv}: red exactly when the landing would kill (${lv >= FALL_LETHAL})`);
    assert.ok(falling.every((r) => Math.abs(r.level) < 1e-9), `${lv}: the mark is on the ground below`); }
});

test('on foot, the lip of a drop that would kill is marked red; a drop that would not kill has no lip mark', () => {
  for (const lv of [3, 4, 5, 6]) { const { log } = walkOff(lv), before = log.filter((r) => !r.fall && r.i < 45), lips = before.filter((r) => r.lip);
    if (lv >= FALL_LETHAL) { assert.ok(lips.length > 10, `${lv}: the lip is marked as she walks up to it`); assert.ok(lips.every((r) => r.deadly && Math.abs(r.x - 5) < .12 && r.level === lv), `${lv}: red, on the lip's edge at her level`);
      assert.ok(before.filter((r) => r.px < 5 - LAND_MARK.lipReach - .1).every((r) => !r.on), `${lv}: nothing further back than ${LAND_MARK.lipReach} tiles`); }
    else assert.equal(lips.length, 0, `${lv}: a survivable drop has no lip mark`); }
  // standing at a lethal lip with the stick let go, facing it: still marked; facing away: not
  const g = wayfarer(); strip(g, 6, 0, 4.2); let t = 5000; g.update(1 / HZ, inp(0), t += DT); assert.equal(g.landMark.on && g.landMark.lip && g.landMark.deadly, true, 'facing the lip');
  g.player.lastMoveVector = { x: -1, y: 0 }; g.update(1 / HZ, inp(0), t += DT); assert.equal(g.landMark.on, false, 'facing away');
});

test('the landing marker during a long jump off a ledge, neutral when safe; none for an ordinary hop on level ground', () => {
  { const g = wayfarer(); strip(g, 0, 0, 10); let t = 5000, seen = false; g.update(1 / HZ, inp(1, 0, { jump: true }), t += DT); for (let i = 0; i < 40; i++) { g.update(1 / HZ, inp(1), t += DT); seen ||= !!g.landMark.on; } assert.equal(seen, false, 'an ordinary hop: no mark'); }
  { const g = wayfarer(); strip(g, 3, 0, 4.0); let t = 5000; const marks: any[] = []; let landX = NaN, was = false;
    g.update(1 / HZ, inp(1, 0, { jump: true }), t += DT);
    for (let i = 0; i < 90; i++) { g.update(1 / HZ, inp(1), t += DT); const air = !!g.fall || t < g.jumpUntil; if (air && g.landMark.on) marks.push({ x: g.landMark.x, deadly: g.landMark.deadly, jump: t < g.jumpUntil }); if (was && !air) { landX = g.player.x + .5; break; } was = air; }
    assert.ok(marks.some((m) => m.jump), 'the mark shows during the jump itself (its landing is 3 levels down)'); assert.ok(marks.every((m) => !m.deadly), 'safe: neutral');
    assert.ok(Number.isFinite(landX), 'she lands'); const last = marks.slice(-8); assert.ok(last.every((m) => Math.abs(m.x - landX) < .35), `the mark is where she lands (${last.map((m) => m.x.toFixed(2))} vs ${landX.toFixed(2)})`); }
});

test('the mark is runtime: cleared on death and area load, not saved, and back the same after a reload mid-fall', () => {
  const g = wayfarer(); strip(g, 6); let t = 5000; for (let i = 0; i < 70 && !g.fall; i++) g.update(1 / HZ, inp(1), t += DT); for (let i = 0; i < 24; i++) g.update(1 / HZ, inp(0), t += DT);
  assert.equal(g.landMark.on && g.landMark.deadly, true, 'red mid-fall');
  g.exportSnapshot(t); const saved = migrateSave(structuredClone(g.save)); assert.equal(saved.version, 14);
  assert.equal(JSON.stringify(saved).includes('landMark'), false, 'nothing of it is saved');
  const back: any = new Game(structuredClone(saved), t); back.enemies = []; for (let y = ROW - 3; y <= ROW + 2; y++) for (let x = 1; x <= 28; x++) flatTile(back, x, y, x <= 4 ? 6 : 0);
  assert.ok(back.fall, 'the fall resumes'); back.update(1 / HZ, inp(0), t + DT); assert.equal(back.landMark.on && back.landMark.deadly, true, 'red again on the first step after the reload');
  assert.ok(Math.abs(back.landMark.x - g.landMark.x) < .3, 'at the same spot');
  g.clearMoveFeel(); assert.equal(g.landMark.on, false, 'clearMoveFeel (death, area load) drops it');
});

// ------------------------------------------------------------------ Close View: the production camera with a GPU stand-in
class MockGL {
  program: any = null;
  constructor() { let n = 1; const c = new Map(); return new Proxy(this, { get: (o: any, k: any) => { if (k in o) return o[k]; if (typeof k === 'string' && /^[A-Z][A-Z0-9_]+$/.test(k)) { if (!c.has(k)) c.set(k, n++); return c.get(k); } return () => {}; } }); }
  isContextLost() { return false; } getError() { return (this as any).NO_ERROR; } createShader() { return {}; } createProgram() { return { shaders: [] }; } shaderSource(s: any, t: any) { s.text = t; } attachShader(p: any, s: any) { p.shaders.push(s); } useProgram(p: any) { this.program = p; }
  createBuffer() { return {}; } createTexture() { return {}; } createVertexArray() { return {}; } getShaderParameter() { return true; } getProgramParameter(_p: any, k: any) { return k === (this as any).ACTIVE_UNIFORMS || k === (this as any).ACTIVE_ATTRIBUTES ? 0 : true; } getExtension() { return null; }
}
const ctx2d = () => new Proxy({ canvas: { width: 390, height: 844 } as any, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) },
  { get: (o: any, k: any) => k in o ? o[k] : () => {}, set: (o: any, k: any, v: any) => { o[k] = v; return true; } });
let shaders = '';
function withGPU(run: () => void) {
  const prev = (globalThis as any).WebGL2RenderingContext, gl: any = new MockGL(); (globalThis as any).WebGL2RenderingContext = MockGL;
  const shaderSource = gl.shaderSource.bind(gl); gl.shaderSource = (s: any, t: string) => { shaders += t; shaderSource(s, t); };
  CV.setCloseViewCanvasFactory(() => ({ width: 390, height: 844, addEventListener() {}, getContext: (k: string) => k === 'webgl2' ? gl : ctx2d() }));
  CV.CLOSE_VIEW_HOOKS.gl = true; resetCloseViewGL(); CV.resetCloseViewCamera();
  try { run(); } finally { CV.CLOSE_VIEW_HOOKS.gl = null; resetCloseViewGL(); CV.resetCloseViewCamera(); CV.setCloseViewCanvasFactory(null); if (prev === undefined) delete (globalThis as any).WebGL2RenderingContext; else (globalThis as any).WebGL2RenderingContext = prev; }
}
const CR = 16, screen: any = ctx2d();
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const stick = (x: number, y: number) => ({ state: { x, y }, consume: () => false, held: () => false, reset() {} });
const held = (action: string, hold: boolean, press = false) => { let p = press; return { state: { x: 0, y: 0 }, reset() {}, consume: (k: string) => k === action && p ? (p = false, true) : false, held: (k: string) => k === action && hold, aimDrag: () => null }; };
const tile = (g: any, x: number, y: number, elev: number) => Object.assign(g.map.tiles[y * W + x], { kind: 'ash', blocked: false, elev, slope: false, environment: undefined, structure: undefined, buildingId: undefined, canopy: false, skyPlatform: false, towerAir: undefined });
function step(g: any, input: any = idle) { g.now += 16; g.update(.016, input, g.now); g.enemies = []; render(screen, g, 390, 844, g.now); }
function scene(field: (g: any) => void, reduce = true) {
  const s: any = freshSave(); s.seed = 'RIFT-UP'; s.maxHp = 100; s.level = 20; s.perception.aperture = Math.max(3255, APERTURE_BANDS[13].threshold); s.farArray = { listeners: 10, gate: 5 };
  s.materials.lumenDust = 50; for (let i = 0; i < APERTURE_SKILLS[(CON as any).BRANCHES.rift.active].maxRank; i++) (CON as any).learnRank(s, 'rift');
  Object.assign(s.session, { area: 'overworld', rx: -2, ry: 0, x: 16, y: CR }); s.overworldCloseView = true; s.closeView = true; s.closeViewPreset = 'standard'; s.closeViewAutoFollow = false;
  const g: any = new Game(s, 0); g.paused = false; s.session.paused = false; g.enemies = []; g.projectiles = []; g.map.enemySpawns = []; g.map.objects = [];
  g.presentation = { effectiveQuality: 'low', safeMode: false, reduceMotion: reduce };
  field(g); CV.resetCloseViewCamera(); ensureSlots(s).a = 'skill:rift-step';
  g.player.x = 16; g.player.y = CR; g.player.hp = g.player.maxHp = 100; g.player.lastMoveVector = { x: 0, y: 1 }; s.lastAim = { x: 0, y: 1 }; g.fall = null;
  g.now = 5000; for (let i = 0; i < 2; i++) step(g);
  for (let k = 0; k < 4; k++) CV.closeViewPan(0, -CV.closeViewCamera().pitchUser / CV.CLOSE_VIEW.crescent.pitch, g.now); // the camera keeps a tilt across resets: level it
  for (let i = 0; i < 58; i++) step(g);
  assert.equal(CV.closeViewShowing(g), true, 'Close View shows the world'); return g;
}
const flat = (g: any) => { for (let y = 2; y <= 30; y++) for (let x = 2; x <= 30; x++) tile(g, x, y, 0); };
const plateau = (lv: number, at = 3) => (g: any) => { for (let y = 2; y <= 30; y++) for (let x = 2; x <= 30; x++) tile(g, x, y, y >= CR + at ? lv : 0); };
function latch(g: any) { step(g, held('spell', true, true)); for (let i = 0; i < 40; i++) step(g, held('spell', true)); step(g, held('spell', false)); step(g); assert.equal(g.riftAim?.latched, true, 'the aim mode is open'); }
const pan = (g: any, rad: number) => CV.closeViewPan(0, rad / CV.CLOSE_VIEW.crescent.pitch, g.now);

test('Close View draws the mark as its own decal (kind 15): red where the fall would kill, neutral where not; the shader has it', () => withGPU(() => {
  for (const lv of [3, 6]) { const g = scene((g2: any) => { for (let y = 2; y <= 30; y++) for (let x = 2; x <= 30; x++) tile(g2, x, y, y <= CR + 1 ? lv : 0); });
    let seen: any = null; for (let i = 0; i < 90 && !seen; i++) { step(g, stick(0, 1)); if (!g.fall) continue; const n = GLB.nDecal, D = GLB.decal; for (let v = 0; v < n; v++) if (D[v * DECAL_FLOATS + 5] === MOVE_CAMERA.mark.kind) { seen = { red: D[v * DECAL_FLOATS + 7], a: D[v * DECAL_FLOATS + 6] }; break; } }
    assert.ok(seen, `${lv}: the mark's decal is drawn while she falls`); assert.equal(seen.red, lv >= FALL_LETHAL ? 1 : 0, `${lv}: red exactly when it would kill`);
    assert.ok(seen.a > 0 && seen.a <= 1); }
  assert.ok(/k > 14\.5 && k < 15\.5/.test(shaders), 'DECAL_FS draws kind 15');
}));

test('Reduced Motion: the red mark holds still (no pulse); with full motion it breathes', () => {
  const g: any = { map: { width: 32, height: 32, tiles: [] }, landMark: { on: true, x: 10, y: 10, level: 0, deadly: true, lip: false }, presentation: { reduceMotion: true } };
  const still = new Set<number>(); for (let t = 0; t < 2000; t += 50) still.add(+CV.closeViewLandMark(g, t).alpha.toFixed(4)); assert.equal(still.size, 1, 'one alpha with Reduced Motion');
  assert.equal([...still][0], MOVE_CAMERA.mark.redAlpha);
  g.presentation = { reduceMotion: false }; const live = new Set<number>(); for (let t = 0; t < 2000; t += 50) live.add(+CV.closeViewLandMark(g, t).alpha.toFixed(4)); assert.ok(live.size > 5, 'it breathes with full motion');
  assert.ok(Math.min(...live) >= MOVE_CAMERA.mark.redAlpha * (1 - MOVE_CAMERA.mark.pulse) - 1e-6, 'gently');
  g.landMark.deadly = false; assert.equal(CV.closeViewLandMark(g, 300).alpha, MOVE_CAMERA.mark.alpha, 'neutral: no pulse at all'); assert.equal(CV.closeViewLandMark(g, 300).red, false);
  g.landMark.on = false; assert.equal(CV.closeViewLandMark(g, 300), null);
});

// The pitch sweep: the aim mode open, the view tilted in 0.5 degree steps down to up and back; the reticle (the preview the
// game draws) between each step. Before round 3 a plateau a level or two up made it leap 2.3 to 2.7 tiles (the face and lip
// heuristics) at one step and leap back at the same step on the way down.
function sweep(field: (g: any) => void) {
  const g = scene(field); latch(g); const pts: any[] = [];
  const at = () => { const P = g.riftAim.preview, kind = !P.ok ? 'bad' : Number.isFinite(P.air) ? 'air' : 'ground'; pts.push({ x: P.x, y: P.y, air: Number.isFinite(P.air) ? P.air : null, kind, pitch: CV.closeViewCamera().pitch / DEG }); };
  for (let k = 0; k < 40; k++) { pan(g, 1 * DEG); step(g); } for (let i = 0; i < 8; i++) step(g); at();
  for (let k = 0; k < 150; k++) { pan(g, -.5 * DEG); for (let i = 0; i < 7; i++) step(g); at(); }
  for (let k = 0; k < 150; k++) { pan(g, .5 * DEG); for (let i = 0; i < 7; i++) step(g); at(); }
  let maxJump = 0, flips = 0, maxStep = 0;
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; maxStep = Math.max(maxStep, Math.abs(b.pitch - a.pitch)); if (a.kind !== b.kind) flips++;
    if (a.kind === 'bad' || b.kind === 'bad') continue; const j = Math.hypot(b.x - a.x, b.y - a.y, a.air != null && b.air != null ? (b.air - a.air) * 1.2 : 0); maxJump = Math.max(maxJump, j); }
  return { maxJump, flips, maxStep, pts };
}
test('MOVE_CAMERA.aim: the pitch sweep moves the reticle at most a short way between 0.5 degree steps, over flat ground and up to a plateau', () => withGPU(() => {
  assert.ok(MOVE_CAMERA.aim.graze > 0 && MOVE_CAMERA.aim.faceIn > MOVE_CAMERA.aim.faceOut && MOVE_CAMERA.aim.reachHold > 0, 'the hysteresis is data');
  for (const [name, field, most] of [['flat', flat, .2], ['plateau 1', plateau(1), .6], ['plateau 2', plateau(2), .6]] as const) {
    const r = sweep(field as any);
    assert.ok(r.pts.filter((p) => p.kind !== 'bad').length > 200, `${name}: the sweep has points`);
    assert.ok(r.maxJump <= most, `${name}: the largest reticle jump between steps is ${r.maxJump.toFixed(2)} tiles (at most ${most}; 2.3-2.7 before round 3)`);
    assert.ok(r.flips <= 2, `${name}: it changes between ground and air at most once each way (${r.flips})`); }
}));

test('the confirm steps to the reticle that was shown: 100% over 24 looks, the camera moving in the very frame of the press', () => withGPU(() => {
  let n = 0, match = 0;
  for (let k = 0; k < 24; k++) { const g = scene(k % 2 ? plateau(1) : flat); latch(g);
    for (let i = 0; i < 10; i++) { pan(g, -(k * .9) * DEG / 10); step(g); }
    const P = { ...g.riftAim.preview }; if (!P.ok) continue; n++;
    CV.closeViewPan(.7 * DEG / CV.CLOSE_VIEW.crescent.yaw, -.7 * DEG / CV.CLOSE_VIEW.crescent.pitch, g.now); // the thumb still on the look as the button goes down
    step(g, held('spell', true, true)); step(g, held('spell', false));
    if (Math.hypot(g.player.x + .5 - P.x, g.player.y + .75 - P.y) < .05) match++; }
  assert.ok(n >= 20, `most looks have a step to take (${n})`); assert.equal(match, n, `every step landed on the reticle shown (${match}/${n}; 14/24 before round 3)`);
}));

// A scripted big vertical move, the camera's eye height each frame: the largest change in one frame.
function eyeTrace(field: (g: any) => void, move: (g: any) => void, frames: number, reduce: boolean, input: (i: number) => any = () => idle, until = (_g: any) => false) {
  const g = scene(field, reduce); let prev = CV.closeViewCamera().height, most = 0, lead = 0; move(g);
  const deaths = () => g.save.worldFlags?.deaths || 0, d0 = deaths();
  for (let i = 0; i < frames; i++) { step(g, input(i)); if (g.player.hp <= 0 || deaths() > d0 || until(g)) break; const c: any = CV.closeViewCamera(), d = Math.abs(c.height - prev); prev = c.height; most = Math.max(most, d); lead = Math.max(lead, Math.abs(c.leadPitch || 0)); }
  return { g, most, lead };
}
const pillar = (lv: number) => (g: any) => { for (let y = 2; y <= 30; y++) for (let x = 2; x <= 30; x++) tile(g, x, y, y >= CR + 1 && y <= CR + 2 && x >= 15 && x <= 17 ? lv : 0); };
const stepUp = (g: any) => { g.player.y = CR + 1.2; g.riftFlashAt = g.now; g.chainLast = { verb: 'rift', at: g.now }; }; // as a Rift Step onto the pillar puts her (riftCommit, activateApertureSkillEffect)
const ledgeOf = (lv: number) => (g: any) => { for (let y = 2; y <= 30; y++) for (let x = 2; x <= 30; x++) tile(g, x, y, y <= CR + 1 ? lv : 0); };

test('MOVE_CAMERA.vertical: no snap on a scripted 4- or 6-level Rift Step up or a 4- or 6-level fall; the view leads the fall', () => withGPU(() => {
  const V = CV.CLOSE_VIEW.camera.vertical, B = MOVE_CAMERA.vertical, unit = 1.2;
  assert.ok(B.snap > 6 * unit + 1 && B.maxLag > 6 * unit, 'the big move\'s room covers six levels');
  for (const lv of [4, 6]) { const r = eyeTrace(pillar(lv), stepUp, 120, false);
    assert.ok(r.most < .45, `${lv} levels up: the eye moves ${r.most.toFixed(2)} tiles a frame at most (it cut ${(lv * unit).toFixed(1)} tiles before round 3)`);
    assert.ok(Math.abs(CV.closeViewCamera().anchorZ - lv * unit) < .05, `${lv}: it arrives`); }
  for (const lv of [4, 6]) { let landed = false; const r = eyeTrace(ledgeOf(lv), () => {}, 160, false, (i) => stick(0, i < 40 ? 1 : 0), (g) => { if (g.fall) landed = true; return landed && !g.fall; });
    assert.ok(landed, `${lv}: she falls`); assert.ok(r.most < .45, `${lv}-level fall: ${r.most.toFixed(2)} tiles a frame at most`);
    assert.ok(r.lead > 1 * DEG && r.lead <= B.leadDeg * DEG + 1e-9, `${lv}: the view leans toward the landing (${(r.lead / DEG).toFixed(1)} degrees)`); }
  { const r = eyeTrace(ledgeOf(4), () => {}, 160, false, (i) => stick(0, i < 40 ? 1 : 0)); assert.ok(r.most < .45, 'the 4-level fall\'s landing and the catch-up after it ease too'); }
  assert.ok(V.maxLag < B.maxLag && V.snap < B.snap, 'the ordinary moves keep their own numbers');
}));

test('MOVE_CAMERA.vertical with Reduced Motion: the ordinary rule (a cut for six levels up) and no lead', () => withGPU(() => {
  const r = eyeTrace(pillar(6), stepUp, 60, true); assert.ok(r.most > 6, `cut at once (${r.most.toFixed(2)})`); assert.equal(r.lead, 0, 'no lead');
  const f = eyeTrace(ledgeOf(6), () => {}, 160, true, (i) => stick(0, i < 40 ? 1 : 0)); assert.equal(f.lead, 0, 'no lead in a fall either');
}));

test('MOVE_CAMERA.lookUp: outside the aim mode in the open world the orbit stops over the ground and the view tilts up, within its clamps', () => withGPU(() => {
  const U = MOVE_CAMERA.lookUp, g = scene(flat);
  for (let i = 0; i < 60; i++) { pan(g, -3 * DEG); step(g); }
  const c: any = CV.closeViewCamera(), tilt = (CV as any).closeViewLookUpTilt();
  assert.ok(c.elevation >= U.floor * DEG - 1e-6, `the orbit stays at ${U.floor} degrees or over (${(c.elevation / DEG).toFixed(1)}; -80 under the ground before)`);
  assert.ok(Math.abs(tilt - U.tiltMax * DEG) < 1e-6, `the tilt stops at its most (${(tilt / DEG).toFixed(1)} of ${U.tiltMax})`);
  assert.ok(c.pitch < -40 * DEG, `the view looks well up (${(c.pitch / DEG).toFixed(1)} degrees)`);
  assert.ok(c.height > 0.5, 'the eye is over the ground'); assert.equal(CV.closeViewCutout().below, false, 'not under the floor');
  // looking down again untilts it first
  pan(g, 10 * DEG); step(g); assert.ok(Math.abs((CV as any).closeViewLookUpTilt() - (U.tiltMax - 10) * DEG) < 1e-6, 'looking down takes the tilt back first');
  for (let i = 0; i < 30; i++) { pan(g, 3 * DEG); step(g); } assert.equal((CV as any).closeViewLookUpTilt(), 0, 'and all of it');
  // the aim mode takes a look-up tilt over (one tilt, never two)
  for (let i = 0; i < 20; i++) { pan(g, -3 * DEG); step(g); } const before = (CV as any).closeViewLookUpTilt(); assert.ok(before > 0);
  latch(g); assert.equal((CV as any).closeViewLookUpTilt(), 0, 'handed to the aim'); assert.ok(Math.abs(CV.closeViewAimLift() - before) < 1e-6, 'the aim mode holds it');
}));
