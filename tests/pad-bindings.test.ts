// Remappable controller buttons (Tim, 2026-12-18): Options -> Controls -> Controller buttons. input.ts holds the tables and the
// pure helpers; persistence.ts keeps them with the device settings (never the save); menu-options.ts shows the list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createInput, PAD_BUTTONS, PAD_ACTIONS, PAD_COUNT, PAD_BUTTON_NAMES, DEFAULT_PAD_BINDINGS, SOULS_PAD_BINDINGS, PAD_PRESETS,
  normalizePadBindings, bindPadButton, clearPadBinding, padActionTable, padButtonName, PAD_STICK_SETTINGS, padMapOnHold,
} from '../src/input.ts';
import { normalizeSettings, DEFAULT_SETTINGS } from '../src/persistence.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { CLOSE_VIEW_FEEL } from '../src/close-view-polish.ts';

const R1317 = { 0: 'jump', 1: 'dodge', 2: 'interact', 3: 'potion', 4: 'utility', 5: 'attack', 6: 'spell', 7: 'tool', 8: 'map', 9: 'pause', 10: 'menu', 11: 'lock', 12: 'spell2', 13: 'oculus', 14: 'preset', 15: 'spell3' };
const ids = PAD_ACTIONS.map(([a]) => a);
const owners = (t: any) => { const by: Record<number, string[]> = {}; for (const a of ids) if (t[a] >= 0) (by[t[a]] ||= []).push(a); return by; };
const unique = (t: any) => Object.values(owners(t)).every((l) => l.length === 1);

function fakeHost() {
  const L: any = {}, pads: any[] = [], calls = { n: 0 };
  const el = () => ({ addEventListener() {}, querySelectorAll: () => [], dataset: {} });
  const canvas: any = el(), doc: any = { ...el(), querySelector: (s: string) => (s === '#game' ? canvas : null), querySelectorAll: () => [] };
  const win: any = { addEventListener(t: string, f: any) { (L[t] ||= []).push(f); }, removeEventListener() {}, navigator: { getGamepads: () => { calls.n++; return pads; } } };
  const fire = (t: string, ev: any) => { for (const f of L[t] || []) f(ev); };
  const pad = () => ({ id: 'Test pad', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
  return { doc, win, pads, calls, fire, pad };
}
function connected(options: any = {}) {
  const H = fakeHost(), input: any = createInput(H.doc, H.win, options), gp = H.pad(); H.pads.push(gp); H.fire('gamepadconnected', { gamepad: gp }); input.update(1 / 60);
  const tap = (i: number, paused = false) => { gp.buttons[i].pressed = true; input.update(1 / 60, paused); gp.buttons[i].pressed = false; input.update(1 / 60, paused); };
  return { H, input, gp, tap };
}

test('the default table is the r1317 layout, every button named, Journal with none', () => {
  assert.deepEqual({ ...PAD_BUTTONS }, R1317, 'PAD_BUTTONS is unchanged');
  for (const [i, a] of Object.entries(R1317)) assert.equal(DEFAULT_PAD_BINDINGS[a], Number(i), `${a} on ${PAD_BUTTON_NAMES[+i]}`);
  assert.equal(DEFAULT_PAD_BINDINGS.journal, -1); assert.equal(padButtonName(-1), '—');
  assert.deepEqual(Object.keys(DEFAULT_PAD_BINDINGS), ids, 'one entry an action, in the list order');
  assert.equal(PAD_BUTTON_NAMES.length, PAD_COUNT); assert.deepEqual(PAD_BUTTON_NAMES.slice(0, 12), ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'L3', 'R3']);
  assert.ok(Object.isFrozen(DEFAULT_PAD_BINDINGS) && Object.isFrozen(SOULS_PAD_BINDINGS) && Object.isFrozen(PAD_ACTIONS));
  assert.deepEqual(DEFAULT_SETTINGS.padBindings, DEFAULT_PAD_BINDINGS); assert.deepEqual(normalizeSettings({}).padBindings, DEFAULT_PAD_BINDINGS);
  const table = padActionTable(undefined); for (const [i, a] of Object.entries(R1317)) assert.equal(table[+i], a); assert.equal(table[16], '');
});

test('the controller plays the default with no setting at all (the Proving Ground, an old device)', () => {
  const { input, tap } = connected({ controlSmoothing: 38 });
  for (const [i, a] of Object.entries(R1317)) { if (a === 'pause') continue; tap(+i); assert.equal(input.consume(a), true, `${PAD_BUTTON_NAMES[+i]} -> ${a}`); }
});

test('rebinding: any button to any action, triggers too; a used button swaps', () => {
  let r = bindPadButton(DEFAULT_PAD_BINDINGS, 'attack', 7); // RT, the Tool's
  assert.equal(r.bindings.attack, 7); assert.equal(r.swapped, 'tool'); assert.equal(r.bindings.tool, 5, 'the Tool takes RB'); assert.ok(unique(r.bindings));
  r = bindPadButton(r.bindings, 'journal', 16); assert.equal(r.bindings.journal, 16); assert.equal(r.swapped, null, 'Home was free');
  r = bindPadButton(r.bindings, 'dodge', 1); assert.equal(r.swapped, null, 'its own button: nothing moves'); assert.equal(r.bindings.dodge, 1);
  r = bindPadButton(r.bindings, 'jump', 9); assert.equal(r.bindings.jump, 9); assert.equal(r.bindings.pause, 0, 'Pause swaps onto A: it still has a button');
  const c = clearPadBinding(DEFAULT_PAD_BINDINGS, 'map'); r = bindPadButton(c.bindings, 'map', 0); assert.equal(r.bindings.jump, -1, 'swapped with an action that had none: it has none');
  assert.equal(bindPadButton(DEFAULT_PAD_BINDINGS, 'nonsense', 3).bindings.potion, 3, 'an unknown action changes nothing');
  assert.equal(bindPadButton(DEFAULT_PAD_BINDINGS, 'attack', 40).bindings.attack, 5, 'no such button: nothing');
  assert.equal(Object.isFrozen(DEFAULT_PAD_BINDINGS) && DEFAULT_PAD_BINDINGS.attack, 5, 'the default is never written');
  // the rebound table is what the controller does
  const settings: any = { padBindings: bindPadButton(DEFAULT_PAD_BINDINGS, 'attack', 7).bindings }, { input, tap } = connected(settings);
  tap(7); assert.equal(input.consume('attack'), true, 'RT attacks'); assert.equal(input.consume('tool'), false);
  tap(5); assert.equal(input.consume('tool'), true, 'RB uses the Tool');
  settings.padBindings = clearPadBinding(settings.padBindings, 'tool').bindings; tap(5); assert.equal(input.consume('tool'), false, 'a changed table is read at once');
});

test('held buttons, triggers held and hold-or-tap follow the rebound button', () => {
  const settings: any = { padBindings: bindPadButton(DEFAULT_PAD_BINDINGS, 'attack', 6).bindings }, { input, gp } = connected(settings);
  gp.buttons[6] = { pressed: false, value: .7 }; input.update(1 / 60); assert.equal(input.consume('attack'), true); assert.equal(input.held('attack'), true, 'LT held: the charge holds');
  for (let i = 0; i < 30; i++) input.update(1 / 60); assert.equal(input.held('attack'), true); assert.equal(input.state.attack, false, 'held: pressed once');
  gp.buttons[6] = { pressed: false, value: 0 }; input.update(1 / 60); assert.equal(input.held('attack'), false);
  assert.equal(input.held('spell'), false, 'slot B (LT before) is not held by LT any more');
  // Pack's hold-or-tap, moved to Y
  settings.padBindings = bindPadButton(settings.padBindings, 'menu', 3).bindings;
  input.holdOrTap('menu', { hold: 'talk', ms: 60, active: () => true });
  gp.buttons[3].pressed = true; input.update(1 / 60); gp.buttons[3].pressed = false; input.update(1 / 60);
  assert.equal(input.consume('menu'), true, 'a tap on Y is the Pack'); assert.equal(input.consume('talk'), false);
  gp.buttons[3].pressed = true; input.update(1 / 60); const t = performance.now(); while (performance.now() - t < 80) { /* the hold */ } input.update(1 / 60);
  assert.equal(input.consume('talk'), true, 'held on Y: talk'); gp.buttons[3].pressed = false; input.update(1 / 60); assert.equal(input.consume('menu'), false);
});

test('Pause always keeps a button', () => {
  const r = clearPadBinding(DEFAULT_PAD_BINDINGS, 'pause'); assert.equal(r.ok, false); assert.match(r.message, /Pause always keeps a button/); assert.equal(r.bindings.pause, 9);
  const m = clearPadBinding(DEFAULT_PAD_BINDINGS, 'map'); assert.equal(m.ok, true); assert.equal(m.bindings.map, -1);
  assert.equal(normalizePadBindings({ pause: -1 }).pause, 9, 'stored without one: the default comes back');
  const n = normalizePadBindings({ pause: -1, jump: 9, dodge: 0 }); assert.equal(n.pause, 9); assert.equal(n.jump, -1, 'whoever held Start loses it'); assert.equal(n.dodge, 0); assert.ok(unique(n));
  // paused, the bound Pause button resumes, and only it
  const settings: any = { padBindings: bindPadButton(DEFAULT_PAD_BINDINGS, 'pause', 8).bindings }, { input, tap } = connected(settings);
  tap(9); assert.equal(input.consume('pause'), false); assert.equal(input.consume('map'), true, 'Start opens the Map now (a swap)');
  tap(8); assert.equal(input.consume('pause'), true, 'Back pauses');
  for (let i = 0; i < 30; i++) input.update(1 / 60, true);
});

test('paused: only the bound Pause button is read, throttled; holding it does not toggle again', () => {
  const settings: any = { padBindings: bindPadButton(DEFAULT_PAD_BINDINGS, 'pause', 3).bindings }, { H, input, gp } = connected(settings);
  for (let i = 0; i < 20; i++) input.update(1 / 60, true);
  gp.buttons[9].pressed = true; for (let i = 0; i < 30; i++) input.update(1 / 60, true); assert.equal(input.consume('pause'), false, 'Start is not Pause now');
  gp.buttons[3].pressed = true; let n = 0; for (let i = 0; i < 120; i++) { input.update(1 / 60, true); if (input.consume('pause')) n++; }
  assert.equal(n, 1, 'Y held for two seconds resumes once');
  const before = H.calls.n; for (let i = 0; i < 60; i++) input.update(1 / 60, true); assert.ok(H.calls.n - before <= 1000 / CLOSE_VIEW_FEEL.pad.pausedPollMs + 1);
});

test('normalising bad stored tables', () => {
  for (const bad of [null, undefined, 7, 'x', [], [1, 2]]) assert.deepEqual(normalizePadBindings(bad), { ...DEFAULT_PAD_BINDINGS }, String(bad));
  const n = normalizePadBindings({ attack: 'RB', dodge: 2.5, jump: 99, potion: -7, interact: null, map: -1, frobnicate: 3, __proto__x: 1 });
  for (const a of ['attack', 'dodge', 'jump', 'potion', 'interact']) assert.equal(n[a], DEFAULT_PAD_BINDINGS[a], `${a}: a bad entry takes its default`);
  assert.equal(n.map, -1, 'a stored "none" stays'); assert.ok(!('frobnicate' in n), 'unknown actions are dropped');
  const dup = normalizePadBindings({ attack: 0, jump: 0 }); assert.equal(dup.attack, 0); assert.equal(dup.jump, -1, 'a button claimed twice: the first in the list keeps it'); assert.ok(unique(dup));
  for (let k = 0; k < 200; k++) { const raw: any = {}; for (const a of ids) raw[a] = [((k * 7 + a.length * 13) % 20) - 2, 'x', null, 3.3][(k + a.length) % 4]; const t = normalizePadBindings(raw); assert.ok(unique(t)); assert.ok(t.pause >= 0); }
  // through the settings, and a stored round trip
  const s = normalizeSettings({ padBindings: { attack: 7, tool: 7 }, padInvertY: 'yes', padSwapSticks: 1, padLookSpeed: 99, padDeadzone: -1, quality: 'low' });
  assert.equal(s.padBindings.attack, 7); assert.equal(s.padBindings.tool, -1); assert.equal(s.padInvertY, false, 'only true turns it on'); assert.equal(s.padSwapSticks, false);
  assert.equal(s.padLookSpeed, PAD_STICK_SETTINGS.lookSpeed.max); assert.equal(s.padDeadzone, PAD_STICK_SETTINGS.deadzone.min);
  assert.deepEqual(normalizeSettings(JSON.parse(JSON.stringify(s))), s, 'a stored round trip');
  assert.equal(normalizeSettings({ padLookSpeed: 'fast' }).padLookSpeed, 1); assert.equal(normalizeSettings({}).padDeadzone, CLOSE_VIEW_FEEL.pad.dead);
});

test('presets: Default, Souls; both whole, one button an action', () => {
  assert.deepEqual(Object.keys(PAD_PRESETS), ['default', 'souls', 'traversal']); // traversal round 4 added Traversal (tests/move-pad.test.ts)
  for (const [name, t] of Object.entries(PAD_PRESETS)) { assert.deepEqual(normalizePadBindings(t), { ...t }, `${name} is already normal`); assert.ok(unique(t)); assert.ok(t.pause >= 0); }
  const S = SOULS_PAD_BINDINGS, b = (n: string) => PAD_BUTTON_NAMES.indexOf(n);
  assert.equal(S.attack, b('RB')); assert.equal(S.tool, b('RT')); assert.equal(S.dodge, b('B')); assert.equal(S.interact, b('A')); assert.equal(S.potion, b('X')); assert.equal(S.preset, b('Y'));
  assert.equal(S.utility, b('LB')); assert.equal(S.spell, b('LT')); assert.equal(S.lock, b('R3')); assert.equal(S.jump, b('L3')); assert.equal(S.pause, b('Start')); assert.equal(S.map, b('Back'));
  for (const a of ids) if (a !== 'journal' && a !== 'aim') assert.ok(S[a] >= 0, `Souls reaches ${a}`); // aim (traversal round 4) has no button in the unchanged Souls layout
  // Traversal (round 4): every action but Quests (none in the default either) has a button, except the Map, which is the Oculus button's hold (padMapOnHold)
  const T = PAD_PRESETS.traversal; for (const a of ids) if (a !== 'journal' && a !== 'map') assert.ok(T[a] >= 0, `Traversal reaches ${a}`);
  assert.equal(T.map, -1); assert.ok(T.oculus >= 0 && padMapOnHold(T), 'Traversal: the Map on the Oculus button\'s hold'); assert.ok(!padMapOnHold(DEFAULT_PAD_BINDINGS) && !padMapOnHold(SOULS_PAD_BINDINGS), 'never in Default or Souls');
  const { input, tap } = connected({ padBindings: SOULS_PAD_BINDINGS }); tap(0); assert.equal(input.consume('interact'), true, 'Souls: A acts'); tap(10); assert.equal(input.consume('jump'), true, 'Souls: L3 jumps');
});

test('sticks: invert camera Y, swap sticks, camera speed, deadzone', () => {
  const settings: any = {}, { input, gp } = connected(settings);
  gp.axes = [0, 0, 0, -1]; input.update(1 / 60); const up = input.padLook().y; assert.ok(up < -.9, 'right stick up');
  settings.padInvertY = true; input.update(1 / 60); assert.ok(Math.abs(input.padLook().y + up) < 1e-9, 'inverted');
  settings.padInvertY = false; settings.padLookSpeed = 2; gp.axes = [0, 0, 1, 0]; input.update(1 / 60); assert.ok(Math.abs(input.padLook().x - 2) < 1e-9, 'twice as fast');
  settings.padLookSpeed = 50; input.update(1 / 60); assert.ok(Math.abs(input.padLook().x - 1) < 1e-9, 'a speed out of range is the default');
  settings.padLookSpeed = 1; settings.padSwapSticks = true; gp.axes = [1, 0, 0, -1]; for (let i = 0; i < 40; i++) input.update(1 / 60);
  assert.ok(input.state.y < -.95 && Math.abs(input.state.x) < 1e-6, 'swapped: the right stick walks'); assert.ok(input.padLook().x > .99 && input.padLook().y === 0, 'and the left looks');
  settings.padSwapSticks = false; gp.axes = [.25, 0, 0, 0]; for (let i = 0; i < 40; i++) input.update(1 / 60); assert.ok(input.state.x > .02, 'past the .18 deadzone');
  settings.padDeadzone = .3; for (let i = 0; i < 60; i++) input.update(1 / 60); assert.ok(Math.abs(input.state.x) < 1e-3, 'inside a .3 deadzone');
});

test('binding a button: the next press goes to the menu and does nothing else; a timeout gives -1; no pad, no reads', () => {
  const { input, gp } = connected({}); const got: number[] = [];
  gp.buttons[0].pressed = true; input.update(1 / 60, true); // A already down when Change is tapped
  input.capturePad((b: number) => got.push(b), 5000); for (let i = 0; i < 5; i++) input.update(1 / 60, true);
  assert.deepEqual(got, [], 'a button already down is not the answer'); gp.buttons[0].pressed = false; input.update(1 / 60, true);
  gp.buttons[9].pressed = true; input.update(1 / 60, true); assert.deepEqual(got, [9], 'Start, read at once (no paused throttle)');
  for (let i = 0; i < 30; i++) input.update(1 / 60, true); assert.equal(input.consume('pause'), false, 'the press that bound it never resumed the game');
  gp.buttons[9].pressed = false; for (let i = 0; i < 30; i++) input.update(1 / 60, true);
  const late: number[] = []; input.capturePad((b: number) => late.push(b), 0); const t = performance.now(); while (performance.now() - t < 2) { /* past the timeout */ } input.update(1 / 60, true); assert.deepEqual(late, [-1], 'timed out');
  const one: number[] = []; const cancel = input.capturePad((b: number) => one.push(b), 5000); cancel(); cancel(); assert.deepEqual(one, [-1], 'cancelled once');
  // no controller: the Gamepad API is never asked, waiting or not, and the wait still ends
  const H = fakeHost(), idle: any = createInput(H.doc, H.win, {}), out: number[] = []; idle.capturePad((b: number) => out.push(b), 0);
  for (let i = 0; i < 30; i++) { idle.update(1 / 60); idle.update(1 / 60, true); } assert.equal(H.calls.n, 0, 'no pad: no polling'); assert.deepEqual(out, [-1]);
});

test('no per-frame allocation in the poll: the button table is rebuilt only when the stored table changes', () => {
  const src = readFileSync(new URL('../src/input.ts', import.meta.url), 'utf8'), poll = src.slice(src.indexOf('function pollPad('), src.indexOf('host.addEventListener?.("gamepadconnected"'));
  assert.doesNotMatch(poll, /new Array|new Uint|=>|normalizePadBindings|padActionTable|\.map\(|\.filter\(/, 'nothing made per frame inside pollPad');
  assert.match(src, /if \(t !== pad\.from\) \{ pad\.from = t; padActionTable\(t, pad\.act\); \}/);
});

test('stored with the device settings, never in the save (schema 14 untouched); Options lists every action', () => {
  const persist = readFileSync(new URL('../src/persistence.ts', import.meta.url), 'utf8'); assert.match(persist, /padBindings:normalizePadBindings\(raw\.padBindings\)/);
  const save: any = freshSave(); assert.ok(!('padBindings' in save)); const m: any = migrateSave(JSON.parse(JSON.stringify(save))); assert.ok(!('padBindings' in m)); assert.equal(m.version ?? save.version, save.version);
  const menu = readFileSync(new URL('../src/menu-options.ts', import.meta.url), 'utf8');
  for (const s of ['Controller buttons', 'Press a button…', '"Default"', '"Souls"', '"Reset"', 'Invert camera Y', 'Swap sticks', 'Camera speed']) assert.ok(menu.includes(s), s);
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'); assert.match(main, /padBindingSection\(\)/); assert.match(main, /renderSettings, input \}\);/);
  const pg = readFileSync(new URL('../src/proving-ground.ts', import.meta.url), 'utf8'); assert.match(pg, /createInput\(document,globalThis,\{controlSmoothing:38\}\)/, 'the Proving Ground reads no production setting: it plays the default');
});
