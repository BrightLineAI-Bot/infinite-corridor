// Close View: game feel (Tim, 2026-12-18: "smooth fluid controls through all the different mobility options", "not janky";
// "the standard view was absolutely perfect"). CLOSE_VIEW_FEEL (close-view-polish.ts) is the one table: a softer camera follow
// that leads the travel and dips on a landing (presentation only), an eased stick, a jump buffer and coyote time (the simulation,
// Close View only: close-view.ts closeViewFeel, game.ts coyoteJump), and a controller through the Gamepad API (input.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave } from '../src/types.ts';
import { Game, FALL, MOVE_FEEL } from '../src/game.ts';
import { render } from '../src/renderer.ts';
import { createInput, padStick, PAD_BUTTONS } from '../src/input.ts';
import * as CV from '../src/close-view.ts';
import { CLOSE_VIEW_FEEL as F, feelRamp, landDip } from '../src/close-view-polish.ts';
import { createLabFixture } from '../src/proving-ground-labs.ts';

const len = (x: number, y: number) => Math.sqrt(x * x + y * y);

// ------------------------------------------------------------------------------------------------ the pure curves
test('the feel numbers are one frozen table, and the camera reads its follow from it', () => {
  assert.ok(Object.isFrozen(F) && Object.isFrozen(F.camera) && Object.isFrozen(F.move) && Object.isFrozen(F.pad));
  assert.equal(CV.CLOSE_VIEW.camera.follow, F.camera.follow); assert.equal(CV.CLOSE_VIEW.camera.followMax, F.camera.followMax);
  assert.ok(F.camera.reducedFollow > F.camera.follow, 'Reduced Motion: less lag'); assert.ok(F.camera.lead.reducedScale < 1 && F.camera.lead.max < F.camera.followMax);
  const J = MOVE_FEEL.jump; assert.equal((F as any).jump, undefined, 'the buffer and coyote time are the simulation\'s now (game.ts MOVE_FEEL.jump, both views)'); assert.ok(J.bufferMs > 0 && J.bufferMs <= 150 && J.coyoteMs > 0 && J.coyoteMs <= 150, 'small, in ms');
  assert.ok(F.move.start > .15, 'a push from rest is past the game\'s movement threshold at once');
  const src = readFileSync(new URL('../src/close-view-polish.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(src.slice(src.indexOf('export function feelRamp')), /Math\.hypot|new |\[\]|\{\s*\}/, 'no allocation, no Math.hypot in the frame helpers');
});

test('feelRamp is pure and bounded: it never overshoots, reaches the stick in accelSec, slows in decelSec, reverses harder', () => {
  let seed = 7; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 20000; i++) {
    const o = { vx: R() * 2 - 1, vy: R() * 2 - 1 }, tx = R() * 2 - 1, ty = R() * 2 - 1, dt = R() * .05, before = len(o.vx, o.vy);
    const a = feelRamp({ ...o }, tx, ty, dt), b = feelRamp({ ...o }, tx, ty, dt);
    assert.deepEqual(a, b, 'deterministic');
    assert.ok(len(a.vx, a.vy) <= Math.max(before, F.move.start, len(tx, ty)) + 1e-9, 'bounded');
    assert.ok(len(a.vx - tx, a.vy - ty) <= len(o.vx - tx, o.vy - ty) + 1e-9, 'never moves away from the stick');
  }
  const o: any = { vx: 0, vy: 0 }; feelRamp(o, 0, -1, 0); assert.deepEqual([o.vx, o.vy], [0, 0], 'no time, no change');
  feelRamp(o, 0, -1, 1 / 60); assert.ok(o.vy < -F.move.start && o.vy > -1, `the first step: past the start (${o.vy})`);
  let n = 1; while (o.vy > -1 && n < 100) { feelRamp(o, 0, -1, 1 / 60); n++; } assert.ok(Math.abs(n / 60 - F.move.accelSec * (1 - F.move.start)) <= 1 / 60 + 1e-9, `full speed in about accelSec (${n} steps)`);
  let m = 0; while (o.vy < 0 && m < 100) { feelRamp(o, 0, 0, 1 / 60); m++; } assert.ok(Math.abs(m / 60 - F.move.decelSec) <= 1 / 60 + 1e-9, `rest in about decelSec (${m} steps)`);
  const fwd = feelRamp({ vx: 0, vy: -.5 }, 0, -1, 1 / 60), rev = feelRamp({ vx: 0, vy: .5 }, 0, -1, 1 / 60);
  assert.ok(Math.abs(rev.vy - .5) > Math.abs(fwd.vy + .5) * 1.5, 'a reversal brakes harder than a speed-up');
  const turn = { vx: 1, vy: 0 }; const yaws: number[] = []; for (let i = 0; i < 20; i++) { feelRamp(turn, 0, -1, 1 / 60); yaws.push(Math.atan2(turn.vy, turn.vx)); }
  assert.ok(yaws[0] > -Math.PI / 2 + .1 && Math.abs(yaws[19] + Math.PI / 2) < 1e-9, 'a quarter turn curves over several steps, then holds the stick');
  for (let i = 1; i < yaws.length; i++) assert.ok(yaws[i] <= yaws[i - 1] + 1e-12, 'turning one way only');
});

test('landDip: zero before the touchdown, the full amount at the peak and never more, gone after eight peaks', () => {
  const A = .1, P = F.camera.land.peakMs; let max = 0;
  for (let t = -50; t < P * 10; t += 1) { const d = landDip(t, A, P); assert.ok(d >= 0 && d <= A + 1e-12); max = Math.max(max, d); }
  assert.ok(Math.abs(max - A) < 1e-6 && Math.abs(landDip(P, A, P) - A) < 1e-12, 'peaks at peakMs');
  assert.equal(landDip(-1, A, P), 0); assert.equal(landDip(P * 8, A, P), 0); assert.equal(landDip(NaN, A, P), 0); assert.equal(landDip(10, 0, P), 0);
  assert.ok(landDip(P * 7.9, A, P) < A * .02, 'settled');
});

test('padStick: a radial deadzone (no axis bending), full at outer, the curve near the centre, never longer than 1', () => {
  const P = F.pad, o = { x: 0, y: 0 };
  for (let a = 0; a < Math.PI * 2; a += .1) {
    padStick(Math.cos(a) * P.dead * .99, Math.sin(a) * P.dead * .99, P.dead, P.outer, P.curve, o); assert.deepEqual([o.x, o.y], [0, 0], 'inside the deadzone');
    padStick(Math.cos(a) * P.outer, Math.sin(a) * P.outer, P.dead, P.outer, P.curve, o); assert.ok(Math.abs(len(o.x, o.y) - 1) < 1e-9, 'full at outer');
    assert.ok(Math.abs(Math.atan2(o.y, o.x) - Math.atan2(Math.sin(a), Math.cos(a))) < 1e-9, 'the stick\'s own direction');
    padStick(Math.cos(a) * 1.3, Math.sin(a) * 1.3, P.dead, P.outer, P.curve, o); assert.ok(len(o.x, o.y) <= 1 + 1e-12, 'a square gate\'s corner is still 1');
  }
  let prev = 0; for (let m = P.dead; m <= 1; m += .01) { padStick(m, 0, P.dead, P.outer, P.curve, o); assert.ok(o.x >= prev - 1e-12, 'monotonic'); prev = o.x; }
  padStick((P.dead + P.outer) / 2, 0, P.dead, P.outer, P.curve, o); assert.ok(o.x < .5, `the curve keeps the middle fine (${o.x.toFixed(3)})`);
  padStick(NaN, undefined as any, P.dead, P.outer, P.curve, o); assert.deepEqual([o.x, o.y], [0, 0], 'no reading, no move');
});

// ------------------------------------------------------------------------------------------------ the controller
function fakeHost() {
  const L: any = {}, pads: any[] = [], calls = { n: 0 };
  const el = () => ({ addEventListener() {}, querySelectorAll: () => [], dataset: {} });
  const canvas: any = el(), doc: any = { ...el(), querySelector: (s: string) => (s === '#game' ? canvas : null), querySelectorAll: () => [] };
  const win: any = { addEventListener(t: string, f: any) { (L[t] ||= []).push(f); }, removeEventListener() {}, navigator: { getGamepads: () => { calls.n++; return pads; } } };
  const fire = (t: string, ev: any) => { for (const f of L[t] || []) f(ev); };
  const pad = () => ({ id: 'Test pad', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
  return { doc, win, pads, calls, fire, pad };
}

test('the controller: nothing read until one connects; buttons mirror the keys; sticks move and look; paused, only Start, throttled', () => {
  const H = fakeHost(), input: any = createInput(H.doc, H.win);
  for (let i = 0; i < 30; i++) input.update(1 / 60); assert.equal(H.calls.n, 0, 'no controller: the Gamepad API is never asked');
  assert.deepEqual(input.pad(), { connected: false, name: '' });
  const gp = H.pad(); H.pads.push(gp); gp.buttons[1].pressed = true; H.fire('gamepadconnected', { gamepad: gp });
  assert.deepEqual(input.pad(), { connected: true, name: 'Test pad' });
  input.update(1 / 60); assert.equal(H.calls.n, 1, 'one read a frame'); assert.equal(input.state.dodge, false, 'a button already down when it connects presses nothing');
  gp.buttons[1].pressed = false; input.update(1 / 60); gp.buttons[1].pressed = true; input.update(1 / 60); assert.equal(input.consume('dodge'), true, 'B dodges');
  const want: any = { 0: 'jump', 1: 'dodge', 2: 'interact', 3: 'potion', 4: 'utility', 5: 'attack', 6: 'spell', 7: 'tool', 9: 'pause', 12: 'spell2', 15: 'spell3' };
  for (const [i, a] of Object.entries(want)) assert.equal(PAD_BUTTONS[i], a, `button ${i} is ${a}`);
  // the keyboard's own actions, mirrored (input.ts: j attack, space dodge, k jump, f/g/c/b the slots A-D)
  const keys = readFileSync(new URL('../src/input.ts', import.meta.url), 'utf8'); for (const a of ['attack', 'dodge', 'jump', 'utility', 'spell', 'spell2', 'spell3', 'tool', 'interact', 'potion', 'pause', 'map', 'menu', 'preset', 'oculus']) assert.ok(Object.values(PAD_BUTTONS).includes(a) && keys.includes(`"${a}"`), a);
  gp.buttons[1].pressed = false; gp.buttons[7] = { pressed: false, value: .6 }; input.update(1 / 60); assert.equal(input.consume('tool'), true, 'a trigger past its threshold'); assert.equal(input.held('tool'), true, 'held while down');
  gp.buttons[7] = { pressed: false, value: 0 }; input.update(1 / 60); assert.equal(input.held('tool'), false);
  gp.axes = [0, -1, .9, 0]; for (let i = 0; i < 40; i++) input.update(1 / 60);
  assert.ok(input.state.y < -.95 && Math.abs(input.state.x) < 1e-6, 'the left stick walks'); assert.ok(input.padLook().x > .8 && input.padLook().y === 0, 'the right stick looks');
  gp.axes = [.05, .05, 0, 0]; for (let i = 0; i < 40; i++) input.update(1 / 60); assert.ok(len(input.state.x, input.state.y) < 1e-3, 'drift inside the deadzone is nothing');
  // paused: Start only, every pausedPollMs
  const before = H.calls.n; gp.buttons[0].pressed = true; for (let i = 0; i < 60; i++) input.update(1 / 60, true);
  const reads = H.calls.n - before; assert.ok(reads >= 3 && reads <= 1000 / F.pad.pausedPollMs + 1, `paused: ${reads} reads a second`); assert.equal(input.state.jump, false, 'paused: A does nothing');
  gp.buttons[9].pressed = true; for (let i = 0; i < 20; i++) input.update(1 / 60, true); assert.equal(input.consume('pause'), true, 'Start resumes');
  H.fire('gamepaddisconnected', { gamepad: gp }); const at = H.calls.n; for (let i = 0; i < 10; i++) input.update(1 / 60); assert.equal(H.calls.n, at, 'disconnected: no reads'); assert.equal(input.held('tool'), false);
});

// ------------------------------------------------------------------------------------------------ the simulation
const W = 390, Hh = 844;
function recorder() { return new Proxy({ canvas: null, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) } as any, { get: (o, k) => k in o ? o[k] : () => {}, set: (o, k, v) => { o[k] = v; return true; } }); }
CV.setCloseViewCanvasFactory(() => ({ width: 1, height: 1, getContext: () => recorder() }));
// An open Close View room (the Proving Ground's close-view lab, its widest clear spot), no foes, the camera fresh.
function room(now = 200000) {
  const f = createLabFixture({ lab: 'close-view', scenario: 'heart', now: 1000 }), g: any = f.game, w = g.map.width, h = g.map.height, open = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && !g.map.tiles[y * w + x].blocked;
  let best: any = null; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0; while (r < 5) { let ok = true; for (let dy = -r - 1; dy <= r + 1 && ok; dy++) for (let dx = -r - 1; dx <= r + 1 && ok; dx++) ok = open(x + dx, y + dy); if (!ok) break; r++; } if (!best || r > best.r) best = { x, y, r }; }
  for (const e of g.enemies) e.dead = true; g.enemies = [];
  g.player.x = best.x; g.player.y = best.y; g.player.facing = 'up'; CV.resetCloseViewCamera(); render(recorder(), g, W, Hh, now); return g;
}
const press = (st: any) => ({ state: st, consume: (k: string) => { const v = !!st[k]; st[k] = false; return v; }, held: () => false });
// One fixed step as main.ts runs it: steer, feel, update, unsteer.
function step(g: any, st: any, now: number, feel = true) { const s = CV.closeViewSteer(g, st, now); if (s && feel) CV.closeViewFeel(g, st, now); try { g.update(1 / 60, press(st), now); } finally { CV.closeViewUnsteer(st); } }

test('Close View eases the stick: a push from rest gathers speed over accelSec, then walks exactly as before; the Standard View is untouched', () => {
  const run = (feel: boolean) => { const g = room(); step(g, { x: 0, y: 0 }, 200000, feel); const x0 = g.player.x, y0 = g.player.y, d: number[] = []; let t = 200016, px = x0, py = y0;
    for (let i = 0; i < 30; i++) { step(g, { x: 0, y: -1 }, t, feel); d.push(len(g.player.x - px, g.player.y - py)); px = g.player.x; py = g.player.y; t += 1000 / 60; } return d; };
  const raw = run(false), eased = run(true);
  assert.ok(eased[0] > 0 && eased[0] < raw[0] * .5, `the first step is a start, not full speed (${eased[0].toFixed(4)} < ${raw[0].toFixed(4)})`);
  assert.ok(eased.slice(0, 5).reduce((a, b) => a + b) < raw.slice(0, 5).reduce((a, b) => a + b), 'it gathers speed');
  for (let i = 12; i < 30; i++) assert.ok(Math.abs(eased[i] - raw[i]) < 1e-9, `step ${i}: the same speed once gathered`);
  // the Standard View: Close View off, the same script with steer and feel called (as main.ts does) moves exactly as Game.update alone
  const plain = (calls: boolean) => { const s: any = freshSave(); s.seed = 'FEEL'; s.closeView = s.overworldCloseView = false; Object.assign(s.session, { area: 'overworld', rx: 0, ry: 3, x: 16, y: 16 });
    const g: any = new Game(s, 0); g.enemies = []; g.map.enemySpawns = []; const out: number[] = []; let t = 5000;
    for (let i = 0; i < 90; i++) { const st: any = { x: Math.sin(i / 7), y: i < 45 ? -1 : .6, jump: i === 20, dodge: i === 50 }; t += 1000 / 60; if (calls) step(g, st, t); else g.update(1 / 60, press(st), t); g.enemies = []; out.push(g.player.x, g.player.y); }
    assert.ok(!g.closeViewCoyoteMs, 'no coyote time outside Close View'); return out; };
  assert.deepEqual(plain(true), plain(false), 'the Standard View: identical positions');
});

test('exact resume: a pause mid-run and a JSON reload mid-run carry on exactly as the uninterrupted run', () => {
  const stick = (i: number) => ({ x: i > 25 && i < 40 ? .7 : 0, y: -1 });
  const go = (g: any, from: number, to: number, t0: number, out: number[]) => { let t = t0; for (let i = from; i < to; i++) { step(g, stick(i), t); out.push(g.player.x, g.player.y); t += 1000 / 60; } return t; };
  const A: number[] = []; { const g = room(); go(g, 0, 60, 200016, A); }
  // paused for three seconds after step 30, mid-turn (the stick's ease is under way)
  const B: number[] = []; { const g = room(); let t = go(g, 0, 31, 200016, B); g.setPaused(true, t); for (let k = 0; k < 10; k++) { const st = stick(31); CV.closeViewSteer(g, st, t + k * 300); CV.closeViewUnsteer(st); } g.setPaused(false, t + 3000); go(g, 31, 60, t + 3000, B); }
  assert.deepEqual(B, A, 'paused: the same positions');
  // a save at step 20 (walking straight on, at speed), reloaded from JSON into a new Game, continues as the original did
  const C: number[] = []; { const g = room(); const t = go(g, 0, 20, 200016, C); const snap = JSON.parse(JSON.stringify(g.exportSnapshot(t)));
    const yaw = CV.closeViewCamera().yaw; const g2: any = new Game(snap, t); g2.enemies = []; CV.resetCloseViewCamera(); render(recorder(), g2, W, Hh, t);
    { const w = CV.closeViewCamera().yaw, d = Math.atan2(Math.sin(yaw - w), Math.cos(yaw - w)); CV.closeViewPan(d / CV.CLOSE_VIEW.crescent.yaw, 0, t); } assert.ok(Math.abs(Math.sin(CV.closeViewCamera().yaw - yaw)) < 1e-9 && Math.cos(CV.closeViewCamera().yaw - yaw) > 0, 'the view turned as it was (the camera is not saved)');
    assert.deepEqual([g2.player.x, g2.player.y], [g.player.x, g.player.y], 'reloaded in place'); go(g2, 20, 25, t, C); }
  assert.deepEqual(C, A.slice(0, 50), 'reloaded: the same positions');
});

test('the jump buffer: Jump pressed in the last bufferMs of a jump is made on the landing, in Close View and (MOVE_FEEL, both views) the Standard View alike', () => {
  const trial = (feel: boolean) => { const g = room(); let t = 200016; step(g, { x: 0, y: 0, jump: true }, t, feel); const first = g.jumpStart; assert.ok(g.jumpUntil > t, 'jumping');
    const pressAt = g.jumpUntil - MOVE_FEEL.jump.bufferMs * .6; let pressed = false, second = NaN, msg = '';
    for (let i = 0; i < 90; i++) { t += 1000 / 60; const st: any = { x: 0, y: 0, jump: !pressed && t >= pressAt }; if (st.jump) pressed = true; step(g, st, t, feel); if (st.jump === false && pressed && !msg) msg = String(g.message || ''); if (g.jumpStart !== first && !Number.isFinite(second)) second = t; }
    return { first, second, landed: first + (g.jumpDur || 0), msg: String(g.message || '') }; };
  const cv = trial(true), sv = trial(false);
  assert.ok(Number.isFinite(cv.second), 'a second jump'); assert.ok(cv.second >= pressAtLeast(cv) && cv.second - (cv.first + 520) <= 2 * 1000 / 60 + 1 /* MOVE_FEEL: the simulation makes it the step after the feet are down (was the landing step in Close View's own buffer) */, `on the landing (${(cv.second - cv.first).toFixed(0)} ms after the first)`);
  assert.ok(Number.isFinite(sv.second) && Math.abs(sv.second - cv.second) <= 1000 / 60 + 1, 'the Standard View: the same second jump (MOVE_FEEL: the simulation keeps the press, once)'); assert.doesNotMatch(sv.msg, /Already airborne/);
  function pressAtLeast(r: any) { return r.first + 520 - 1; }
});

// The fall-physics fixture (tests/fall-physics.test.ts): a cliff of `high` levels at x 1..4, low ground beyond, a far ledge at x >= far.
const inp = (x: number, jump = false) => { let j = jump; return { state: { x, y: 0 }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: () => false }; };
function cliff(high: number, far: number) {
  const s: any = freshSave(); s.seed = 'ROOF'; s.maxHp = 100; Object.assign(s.session, { area: 'overworld', rx: -2, ry: 0, x: 16, y: 16 });
  const g: any = new Game(s, 0); g.enemies = []; g.map.enemySpawns = []; g.update(1 / 60, inp(0), 4000); g.enemies = []; g.player.hp = g.player.maxHp = 100;
  for (let y = 29; y <= 31; y++) for (let x = 1; x <= 24; x++) Object.assign(g.map.tiles[y * 32 + x], { kind: 'ash', blocked: false, elev: x <= 4 || x >= far ? high : 0, slope: false, environment: undefined, structure: undefined, buildingId: undefined });
  g.player.x = 3.6; g.player.y = 29.75; return g;
}
function coyoteRun(ms: number, lateMs = 0) {
  const g = cliff(2, 6); let hp0 = NaN, t = 5000, fellAt = NaN, jumped = false, from = NaN;
  for (let i = 0; i < 240; i++) { t += 1000 / 60; const late = Number.isFinite(fellAt) && t - fellAt >= lateMs, want = !jumped && late;
    g.closeViewCoyoteMs = ms; g.update(1 / 60, inp(i < 150 ? 1 : 0, want), t); g.closeViewCoyoteMs = 0; g.enemies = [];
    if (want) { jumped = true; from = g.jumpUntil > t ? g.jumpFrom : NaN; }
    if (g.fall && !Number.isFinite(fellAt)) { fellAt = t; hp0 = g.player.hp; } }
  return { g, from, hp0, hp: g.player.hp, level: g.playerLevel(), x: g.player.x };
}
test('coyote time: Jump just after walking off a ledge is a jump from it (MOVE_FEEL: both views, whatever Close View sets); later it is the fall\'s Jump', () => {
  const sv = coyoteRun(0), cv = coyoteRun(MOVE_FEEL.jump.coyoteMs), late = coyoteRun(MOVE_FEEL.jump.coyoteMs, MOVE_FEEL.jump.coyoteMs + 60);
  for (const r of [sv, cv]) { assert.equal(r.from, 2, 'a jump from the ledge\'s height'); assert.equal(r.level, 2, `and it reaches the far ledge (x ${r.x.toFixed(2)})`); assert.equal(r.hp, r.hp0, 'unhurt'); }
  assert.ok(!Number.isFinite(late.from), 'past coyoteMs it is the fall\'s Jump again'); assert.equal(late.level, 0);
  const src = readFileSync(new URL('../src/game.ts', import.meta.url), 'utf8');
  assert.match(src, /coyoteJump\(fall, now\) \{\s*const ms = MOVE_FEEL\.jump\.coyoteMs;/, 'one number, every view');
  assert.ok(FALL.jumpExit > 0);
});

test('the camera: it lags a little and leads the travel, dips on a landing, and Reduced Motion has less of both and no dip', () => {
  const drive = (reduce: boolean) => { const g = room(); g.presentation = { reduceMotion: reduce }; let t = 200016, lead = 0, lag = 0;
    for (let i = 0; i < 50; i++) { step(g, { x: 1, y: 0 }, t); render(recorder(), g, W, Hh, t); const s = CV.closeViewFeelState(); lead = Math.max(lead, len(s.leadX, s.leadY)); t += 1000 / 60; }
    for (let i = 0; i < 40; i++) { t += 1000 / 60; step(g, { x: 0, y: 0 }, t); render(recorder(), g, W, Hh, t); } // settle
    step(g, { x: 0, y: 0, jump: true }, t); let dip = 0;
    for (let i = 0; i < 70; i++) { t += 1000 / 60; step(g, { x: 0, y: 0 }, t); render(recorder(), g, W, Hh, t); dip = Math.max(dip, CV.closeViewFeelState().dip); }
    return { lead, dip }; };
  const n = drive(false), r = drive(true);
  assert.ok(n.lead > .2 && n.lead <= F.camera.lead.max + 1e-9, `it leads the travel (${n.lead.toFixed(3)} tiles)`);
  assert.ok(r.lead < n.lead * .5, `less with Reduced Motion (${r.lead.toFixed(3)})`);
  assert.ok(n.dip > F.camera.land.jump * .9 && n.dip <= F.camera.land.jump + 1e-9, `a landing dips the view (${n.dip.toFixed(3)} tiles)`); assert.equal(r.dip, 0, 'no dip with Reduced Motion');
});
