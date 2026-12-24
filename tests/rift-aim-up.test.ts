// Tim (2026-12-22), on the Close View aim mode of release 1362: "For the Rift Step, aiming into the air should take you as high as
// your Rift Step can take you." The aimed step rose at most RIFT_AIM.rise levels (2; 3 with Long Step) whatever the reach. Now in
// Close View the reach is a distance along the aim line (constellation.ts RIFT_AIM.levelTiles, riftUpReach): straight up rises
// reach / levelTiles levels, a slant shares the reach between height and distance, Long Step and reach glyphs go higher, a ledge
// that high is a footing, nothing ends in rock, and the step then falls by the ordinary FALL rule and the fall table. The view
// tilts up past the orbit's floor (close-view.ts CLOSE_VIEW_AIM.tiltMax) so the sky over her can come under the crosshair.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, FALL } from '../src/game.ts';
import { render } from '../src/renderer.ts';
import * as CON from '../src/constellation.ts';
import * as CV from '../src/close-view.ts';
import * as LATE from '../src/late-spells.ts';
import { resetCloseViewGL } from '../src/close-view-gl.ts';
import { ensureSlots } from '../src/spell-slots.ts';
import { APERTURE_SKILLS, APERTURE_BANDS } from '../src/items.ts';
import { fallDamage } from '../src/landscape.ts';
// namespace imports, so each test fails on its own on a build without the fix (not the whole file at import)
const { learnRank, learnMod, chooseCap, BRANCHES, RIFT_AIM } = CON as any, riftUpReach = (CON as any).riftUpReach;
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
function scene(field = (g: any) => { for (let y = 2; y <= 30; y++) for (let x = 2; x <= 30; x++) open(g, x, y, 0); }, long = false) {
  const s: any = freshSave(); s.seed = 'RIFT-UP'; s.maxHp = 100; s.level = 20; s.perception.aperture = Math.max(3255, APERTURE_BANDS[13].threshold); s.farArray = { listeners: 10, gate: 5 };
  s.materials.lumenDust = 50; for (let i = 0; i < APERTURE_SKILLS[BRANCHES.rift.active].maxRank; i++) learnRank(s, 'rift');
  if (long) { learnMod(s, 'rift'); assert.equal(chooseCap(s, 'rift', 'anchor').ok, true, 'Long Step'); }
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

// Look up with the held button's drag by `dy` CSS px (negative is up) after arming; the preview, and the aim's flat distance.
function aimUp(g: any, dy: number) { hold(g); look(g, 0, dy); const P = g.riftAim.preview, f = feet(g); return { P, flat: Math.hypot(P.x - f.x, P.y - f.y) }; } // AIM_LATCH (2026-12-23): the hold latches the mode, the camera looks, the button again steps
function hold(g: any) { step(g, held('spell', true, null, true)); for (let i = 0; i < 40; i++) step(g, held('spell', true)); step(g, held('spell', false)); step(g); }
function look(g: any, dx: number, dy: number, n = 30) { for (let i = 0; i < n; i++) { CV.closeViewAimLook(g, dx / n, dy / n, g.now); step(g); } for (let i = 0; i < 8; i++) step(g); }
function confirm(g: any) { step(g, held('spell', true, null, true)); step(g, held('spell', false)); }
// The look that puts the aim most nearly straight over her: the smallest flat distance over a sweep of looks (each a fresh scene).
function straightUp(long = false) { let best: any = null; for (let dy = -150; dy >= -420; dy -= 15) { const g = scene(undefined, long), r = aimUp(g, dy); if (r.P.ok && Number.isFinite(r.P.air) && (!best || r.flat < best.flat)) best = { flat: r.flat, dy }; }
  const g = scene(undefined, long), r = aimUp(g, best.dy); return { ...r, g, dy: best.dy, air: r.P.air }; } // the camera is one for all scenes: the best look is taken again last

test('straight up: the aim rises the whole reach (reach / levelTiles levels), far past the old two-level rise', () => withGPU(() => {
  assert.ok(RIFT_AIM.levelTiles > 0 && RIFT_AIM.airCap > 0, 'the conversion and the cap are data');
  const u = straightUp(), R = u.g.riftReach(), want = riftUpReach(R, u.flat);
  assert.ok(u.flat < 1, `nearly straight over her (${u.flat.toFixed(2)} tiles out)`);
  assert.ok(Math.abs(u.air - want) < .05, `the reach along the aim (${u.air.toFixed(2)} vs ${want.toFixed(2)})`);
  assert.ok(u.air > R / RIFT_AIM.levelTiles * .97 && u.air > RIFT_AIM.rise + 1, `the whole reach up (${u.air.toFixed(2)} levels, reach ${R})`);
  assert.ok(Math.abs(riftUpReach(R, 0) - R / RIFT_AIM.levelTiles) < 1e-9 && riftUpReach(1000, 0) === RIFT_AIM.airCap && riftUpReach(R, R) === 0);
  const fz = u.g.fall; confirm(u.g); assert.ok(u.g.fall && !fz, 'confirmed: up there, falling'); assert.ok(Math.abs(u.g.fall.from - u.air) < .1, `from that height (${u.g.fall.from})`);
}));

test('a slant shares the reach: its flat distance and its height (in tiles) make the reach', () => withGPU(() => {
  let seen = 0;
  for (const dy of [-110, -140, -170]) { const g = scene(), r = aimUp(g, dy), R = g.riftReach(); if (!(r.P.air > 0) || r.flat < 1) continue; seen++;
    const h = r.P.air * RIFT_AIM.levelTiles; assert.ok(Math.abs(Math.hypot(r.flat, h) - R) < .25, `${dy}: ${r.flat.toFixed(2)} out, ${h.toFixed(2)} up, reach ${R}`); assert.ok(r.P.air < R / RIFT_AIM.levelTiles - .2, 'lower than straight up'); }
  assert.ok(seen >= 2, 'slanted looks met');
}));

test('Long Step reaches higher', () => withGPU(() => {
  const a = straightUp(false), b = straightUp(true), Ra = a.g.riftReach(), Rb = b.g.riftReach();
  assert.ok(Rb > Ra, `Long Step's reach (${Ra} -> ${Rb})`); assert.ok(b.air > a.air + (Rb - Ra) / RIFT_AIM.levelTiles * .8, `higher (${a.air.toFixed(2)} -> ${b.air.toFixed(2)})`);
}));

test('a ledge that high is a footing; a cliff face stops the step in front of it; never inside rock or off the map', () => withGPU(() => {
  // a ledge three levels up (past the old rise of two), three tiles ahead: a look at it lands on it
  const L = scene((q) => { for (let y = 2; y <= 30; y++) for (let x = 2; x <= 30; x++) open(q, x, y, y >= ROW + 3 ? 3 : 0); });
  let landed = false;
  for (const dy of [-120, -150, -180, -210]) { const g = dy === -120 ? L : scene((q) => { for (let y = 2; y <= 30; y++) for (let x = 2; x <= 30; x++) open(q, x, y, y >= ROW + 3 ? 3 : 0); });
    const yaw = CV.closeViewCamera().yaw; if (Math.abs(Math.atan2(Math.sin(yaw - Math.PI / 2), Math.cos(yaw - Math.PI / 2))) > .2) continue;
    aimUp(g, dy); confirm(g); for (let i = 0; i < 400 && g.fall; i++) step(g);
    const t = g.map.tiles[Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5)]; assert.equal(t.blocked, false, 'open ground');
    if (g.elevationHere(g.player.x, g.player.y) === 3) { landed = true; break; } }
  assert.ok(landed, 'up on the three-level ledge (past the old rise of two, within the reach along the aim)');
  // a sheer face of rock (blocked) three tiles ahead: every look up stops in front of it, on this side
  for (const dy of [-150, -250, -350]) { const g = scene((q) => { for (let y = 2; y <= 30; y++) for (let x = 2; x <= 30; x++) { open(q, x, y, 0); if (y >= ROW + 3) Object.assign(q.map.tiles[y * W + x], { kind: 'wall', blocked: true }); } });
    const r = aimUp(g, dy); assert.ok(r.P.y < ROW + 3, `in front of the face (${r.P.y})`); confirm(g); for (let i = 0; i < 400 && g.fall; i++) step(g);
    assert.ok(g.player.y + .75 < ROW + 3 && g.map.tiles[Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5)].blocked === false, 'never in the rock'); }
}));

test('the fall afterwards is the ordinary fall: its airtime from that height and the fall table\'s damage (lethal at six levels since MOVE_FEEL, was four)', () => withGPU(() => {
  // a slant about three levels up: the table's damage, after the FALL model's airtime
  let g: any = null, air = 0; for (const dy of [-100, -110, -120, -130, -140, -150, -160]) { const q = scene(), r = aimUp(q, dy); if (r.P.air > 2.2 && r.P.air < 3.3) { g = q; air = r.P.air; break; } }
  assert.ok(g, 'a look about three levels up'); const hp0 = g.player.hp; confirm(g); assert.ok(g.fall, 'falling'); air = g.fall.from; // the confirm's own height (the press reads the crosshair afresh)
  let z = g.fall.z, vz = g.fall.vz, t = 0; while (z > 0) { vz = Math.max(-FALL.terminal, vz - FALL.gravity * .016); z += vz * .016; t += .016; }
  let frames = 0; while (g.fall && frames < 600) { step(g); frames++; }
  assert.equal(g.fall, null, 'landed'); assert.ok(Math.abs(frames * .016 - t) < .1, `the airtime of a ${air.toFixed(2)}-level fall (${(frames * .016).toFixed(2)} s vs ${t.toFixed(2)} s)`);
  assert.equal(g.player.hp, hp0 - fallDamage(air, g.save.maxHp), 'the fall table\'s damage');
  // straight up past four levels: the table's damage on landing, lethal if it says so (MOVE_FEEL's softer falls: from six levels)
  const u = straightUp(); assert.ok(u.air >= 4 && fallDamage(u.air, 100) >= fallDamage(4, 100)); const uh0 = u.g.player.hp, lethalUp = fallDamage(u.air, u.g.save.maxHp) === Infinity; confirm(u.g); for (let i = 0; i < 600 && u.g.fall; i++) step(u.g);
  if (lethalUp) assert.ok(u.g.player.hp <= 0 || u.g.save.deaths > 0 || /felled|fall|land/i.test(String(u.g.message)), `a lethal landing (${u.g.player.hp}, ${u.g.message})`); else assert.ok(u.g.player.hp > 0 && u.g.player.hp < uh0, `a hard landing (${u.g.player.hp})`);
  // and mid-air it resumes exactly
  const m = straightUp(); confirm(m.g); for (let i = 0; i < 5; i++) step(m.g);
  const back: any = new Game(migrateSave(JSON.parse(JSON.stringify(m.g.exportSnapshot(m.g.now)))), m.g.now); assert.ok(back.fall && back.fall.z === m.g.fall.z && back.fall.vz === m.g.fall.vz && back.fall.from === m.g.fall.from, 'resumed in the air');
}));
