// Menus on a controller (Tim, 2026-12-25: "move through the menus and select things with A and then go back with B... if I just hit B
// a bunch of times I should just be able to exit the menu"). input.ts PAD_MENU / padMenuPick / setMenuHooks, driven through the real
// createInput poll with a fake controller and a small fake page (rects, classes, clicks), as main.ts wires it (padMenuRoot,
// padMenuBack: backPressed's one level at a time).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createInput, PAD_MENU, PAD_DIR, padMenuPick, padMenuDismiss } from '../src/input.ts';

const CONTROL_TAGS = new Set(['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'SUMMARY']);
let DOC: any = null;
class El {
  tagName: string; id = ''; cls = new Set<string>(); children: El[] = []; parent: El | null = null; attrs: Record<string, string> = {};
  rect = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; disabled = false; hidden = false; textContent = ''; clicks = 0;
  onclick: any = null; events: string[] = []; focused = 0; value = ''; type = ''; min = ''; max = ''; step = ''; selectedIndex = 0; options: any[] = [];
  open = false; dataset: any = {};
  constructor(tag: string, o: any = {}) { this.tagName = tag.toUpperCase(); Object.assign(this, o); if (o.cls) this.cls = new Set(o.cls.split(' ')); }
  get classList() { const c = this.cls; return { add: (k: string) => c.add(k), remove: (k: string) => c.delete(k), toggle: (k: string, on?: boolean) => { const v = on ?? !c.has(k); if (v) c.add(k); else c.delete(k); return v; }, contains: (k: string) => c.has(k) }; }
  append(...k: El[]) { for (const e of k) { e.parent = this; this.children.push(e); } return this; }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); this.parent = null; }
  get isConnected() { let e: El | null = this; while (e) { if (e === DOC) return true; e = e.parent; } return false; }
  *walk(): Generator<El> { for (const c of this.children) { yield c; yield* c.walk(); } }
  matches(sel: string) { return sel.split(',').map((s) => s.trim()).some((s) => s.startsWith('.') ? this.cls.has(s.slice(1)) : s === 'button' ? this.tagName === 'BUTTON' : s.startsWith('[role=') ? this.attrs.role === 'tablist' : false); }
  querySelectorAll(sel: string) { const out: El[] = []; for (const e of this.walk()) if (sel === PAD_MENU.controls ? CONTROL_TAGS.has(e.tagName) : e.matches(sel)) out.push(e); return out; }
  closest(sel: string) { let e: El | null = this; while (e) { if (e.matches(sel)) return e; e = e.parent; } return null; }
  contains(x: El) { let e: El | null = x; while (e) { if (e === this) return true; e = e.parent; } return false; }
  getBoundingClientRect() { return this.hidden ? { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 } : this.rect; }
  getAttribute(k: string) { return this.attrs[k] ?? null; }
  setAttribute(k: string, v: string) { this.attrs[k] = v; }
  focus() { this.focused++; }
  scrollIntoView() { /* the page scrolls */ }
  click() { this.clicks++; this.onclick?.(); }
  dispatchEvent(e: any) { this.events.push(e.type); return true; }
  addEventListener() { /* none */ }
  close() { this.open = false; }
}
const at = (l: number, t: number, w: number, h: number) => ({ left: l, top: t, right: l + w, bottom: t + h, width: w, height: h });
const button = (text: string, rect: any, o: any = {}) => new El('button', { textContent: text, rect, ...o });

function page() {
  const doc: any = new El('#document'); DOC = doc; doc.documentElement = new El('html'); doc.activeElement = null;
  const canvas = new El('canvas'); doc.append(canvas);
  doc.querySelector = (s: string) => (s === '#game' ? canvas : null);
  const L: any = {}, pads: any[] = [];
  const win: any = { addEventListener(t: string, f: any) { (L[t] ||= []).push(f); }, removeEventListener() {}, navigator: { getGamepads: () => pads } };
  const fire = (t: string, ev: any = {}) => { for (const f of L[t] || []) f(ev); };
  const gp = { id: 'Test pad', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  pads.push(gp);
  return { doc, win, fire, gp };
}
// The pause hub (Resume, then tiles two to a row, Options across the bottom) and a section with a header, a tab row and a list.
function hub() {
  const d = new El('dialog', { id: 'pausePanel', open: true, rect: at(20, 100, 440, 460) });
  const resume = button('Resume', at(40, 200, 400, 50), { id: 'resume' });
  const pack = button('Pack', at(40, 270, 195, 70), { id: 'pausedPack' }), quests = button('Quests', at(245, 270, 195, 70), { id: 'pausedJournal' });
  const world = button('World', at(40, 350, 195, 80), { id: 'pausedMap' }), arcanum = button('Arcanum', at(245, 350, 195, 80), { id: 'pausedArcanum' });
  const options = button('Options', at(40, 440, 400, 70), { id: 'pausedOptions' });
  d.append(resume, pack, quests, world, arcanum, options);
  return { d, resume, pack, quests, world, arcanum, options };
}
function section(n = 6) {
  const d = new El('dialog', { id: 'panel', open: true, rect: at(20, 20, 440, 620) });
  const head = new El('header', { cls: 'section-head', rect: at(20, 20, 440, 56) });
  const back = button('‹ Menu', at(26, 26, 90, 44), { cls: 'section-back' }), x = button('×', at(410, 26, 44, 44), { cls: 'close' });
  head.append(back, x);
  const tabs = new El('nav', { cls: 'codex-tabs section-tabs', rect: at(20, 76, 440, 48) });
  const tabEls = ['Gear', 'Wardrobe', 'Forge', 'Supplies'].map((t, i) => button(t, at(30 + i * 105, 80, 100, 40)));
  tabEls[0].setAttribute('aria-current', 'page');
  tabs.append(...tabEls);
  const rows = Array.from({ length: n }, (_, i) => button(`Item ${i}`, at(30, 140 + i * 60, 420, 50)));
  d.append(head, tabs, ...rows);
  return { d, head, back, x, tabs, tabEls, rows };
}
// The input with main.ts's hooks: a stack of open menus, B pops one (backPressed), the top is the root.
function rig(stack: any[] = []) {
  const P = page(), settings: any = {}, input: any = createInput(P.doc, P.win, settings);
  const hooks = { backs: 0, aux: [] as any[] };
  for (const m of stack) P.doc.append(m);
  input.setMenuHooks({ root: () => stack[stack.length - 1] || null, back: () => { hooks.backs++; const m = stack.pop(); if (m) { m.open = false; m.remove(); } }, aux: (_r: any, k: string, x: number, y: number) => hooks.aux.push([k, x, y]) });
  P.fire('gamepadconnected', { gamepad: P.gp });
  const frame = (paused = true, dt = 1 / 60) => input.update(dt, paused);
  frame(stack.length > 0);
  const press = (i: number, paused = true) => { P.gp.buttons[i] = { pressed: true, value: 1 }; frame(paused); };
  const release = (i: number, paused = true) => { P.gp.buttons[i] = { pressed: false, value: 0 }; frame(paused); };
  const tap = (i: number, paused = true) => { press(i, paused); release(i, paused); };
  const ringOn = () => P.doc.documentElement.cls.has(PAD_MENU.navClass);
  return { ...P, input, settings, stack, hooks, frame, press, release, tap, ringOn, focus: () => input.menuFocus() };
}
const B = PAD_MENU.buttons;

test('the mapping is a frozen data table on the standard layout', () => {
  assert.ok(Object.isFrozen(PAD_MENU) && Object.isFrozen(PAD_MENU.buttons));
  // 2026-12-25 (Tim: "Make the cursor work in menus too"): R3 (`point`, 10) joins the fixed menu buttons: the cursor's tap
  assert.deepEqual({ ...PAD_MENU.buttons }, { accept: 0, back: 1, prevTab: 4, nextTab: 5, zoomOut: 6, zoomIn: 7, point: 10, up: 12, down: 13, left: 14, right: 15 });
  assert.ok(PAD_MENU.stickDead > 0 && PAD_MENU.stickDead < 1 && PAD_MENU.delayMs > PAD_MENU.rateMs && PAD_MENU.rateMs > 0 && PAD_MENU.graceMs > 0);
  // the logic reads the table, never the numbers
  const src = readFileSync(new URL('../src/input.ts', import.meta.url), 'utf8'), body = src.slice(src.indexOf('menus on a controller (PAD_MENU)'), src.indexOf('function pollPad'));
  assert.ok(body.length > 1000, 'the menu poll is found');
  assert.doesNotMatch(body, /b\[(0|1|4|5|12|13|14|15)\]/, 'no button index written into the menu logic');
});

test('padMenuPick: grids, lists and rows; nothing that way is -1', () => {
  const h = hub(), rects = [h.resume, h.pack, h.quests, h.world, h.arcanum, h.options].map((e) => e.rect);
  const pick = (from: number, dir: number) => padMenuPick(rects[from], rects, dir);
  assert.equal(pick(0, PAD_DIR.down), 1, 'Resume down: the first tile (Pack), the nearer of two equal by order');
  assert.equal(pick(1, PAD_DIR.right), 2, 'Pack right: Quests');
  assert.equal(pick(2, PAD_DIR.down), 4, 'Quests down: Arcanum, straight below');
  assert.equal(pick(4, PAD_DIR.down), 5, 'Arcanum down: Options across the bottom');
  assert.equal(pick(5, PAD_DIR.up), 3, 'Options up: World (the first above, left)');
  assert.equal(pick(3, PAD_DIR.up), 1, 'World up: Pack');
  assert.equal(pick(1, PAD_DIR.up), 0, 'Pack up: Resume');
  assert.equal(pick(0, PAD_DIR.up), -1, 'nothing above Resume');
  assert.equal(pick(2, PAD_DIR.right), -1, 'nothing right of Quests');
  assert.equal(padMenuPick(rects[0], rects, 0), -1); assert.equal(padMenuPick(null, rects, 2), -1);
  // a taller sibling in the same row is not "down"
  const row = [at(0, 0, 100, 40), at(110, 0, 100, 60), at(0, 80, 100, 40)];
  assert.equal(padMenuPick(row[0], row, PAD_DIR.down), 2);
});

test('the D-pad moves the ring through the hub; A chooses as a tap; the ring starts on Resume, not a header', () => {
  const h = hub(), R = rig([h.d]);
  let resumed = 0, packed = 0; h.resume.onclick = () => resumed++; h.pack.onclick = () => packed++;
  assert.equal(R.focus(), null, 'a touch opened it: no ring yet');
  R.tap(B.down); assert.equal(R.focus(), h.resume, 'the first press only shows the ring, on Resume'); assert.ok(R.ringOn());
  assert.ok(h.resume.cls.has(PAD_MENU.focusClass));
  R.tap(B.down); assert.equal(R.focus(), h.pack);
  R.tap(B.right); assert.equal(R.focus(), h.quests); assert.ok(!h.pack.cls.has(PAD_MENU.focusClass) && h.quests.cls.has(PAD_MENU.focusClass), 'one ring');
  R.tap(B.down); assert.equal(R.focus(), h.arcanum);
  R.tap(B.left); R.tap(B.up); assert.equal(R.focus(), h.pack);
  R.tap(B.accept); assert.equal(packed, 1, 'A on Pack: its click'); assert.equal(resumed, 0);
  // a section opened from the hub: its first ring skips the header's ‹ Menu and X
  const s = section(); R.doc.append(s.d); R.stack.push(s.d); R.frame();
  assert.equal(R.focus(), s.tabEls[0], 'a controller was in use: the ring is shown at once, on the first tab');
  R.tap(B.down); assert.equal(R.focus(), s.rows[0]); R.tap(B.down); R.tap(B.down); assert.equal(R.focus(), s.rows[2]);
});

test('B goes back one level; mashing B closes everything and never dodges or jumps', () => {
  const h = hub(), s = section(), R = rig([h.d, s.d]);
  R.tap(B.down); R.tap(B.down); const inSection = R.focus(); assert.equal(inSection, s.rows[0]);
  R.tap(B.back); assert.equal(R.hooks.backs, 1); assert.equal(R.stack.length, 1, 'the section closed: the hub');
  assert.equal(R.focus(), h.resume, 'the hub at once, its ring where the menu starts (Resume)');
  R.tap(B.down); R.tap(B.right); assert.equal(R.focus(), h.quests);
  // back into a section and out again: the hub remembers Quests
  R.stack.push(s.d); R.doc.append(s.d); R.frame(); R.tap(B.back); assert.equal(R.focus(), h.quests, 'returning to the hub: the tile it was on');
  // mash B: the hub closes (play resumes), then the extra presses do nothing in play
  R.tap(B.back); assert.equal(R.stack.length, 0); assert.equal(R.focus(), null, 'no ring in play');
  for (let i = 0; i < 4; i++) { R.tap(B.back, false); R.tap(B.accept, false); }
  assert.equal(R.input.state.dodge, false, 'B mashed on out of the menus: no dodge'); assert.equal(R.input.state.jump, false, 'nor A a jump');
  assert.equal(R.hooks.backs, 3, 'back was asked only while a menu was open (section, section, hub)');
  // after the grace, B is Dodge again
  for (let t = 0; t < PAD_MENU.graceMs + 50; t += 16) R.frame(false, .016);
  R.tap(B.back, false); assert.equal(R.input.consume('dodge'), true, 'B dodges in play again');
});

test('nothing leaks into play: a menu takes the sticks and every button; a held button stays swallowed until let go', () => {
  const h = hub(), R = rig([h.d]);
  R.gp.axes[0] = 1; R.gp.axes[1] = .2; for (let i = 0; i < 10; i++) R.frame();
  assert.equal(R.input.state.x, 0); assert.equal(R.input.state.y, 0); assert.deepEqual({ ...R.input.padLook() }, { x: 0, y: 0 });
  assert.equal(R.focus(), h.resume, 'the stick only showed the ring');
  R.gp.axes[0] = 0; R.gp.axes[1] = 0; R.frame();
  for (const i of [2, 3, 4, 5, 6, 7, 10, 11]) R.tap(i);
  for (const a of ['attack', 'tool', 'spell', 'dodge', 'jump', 'interact', 'potion', 'menu', 'map', 'utility', 'lock']) assert.equal(R.input.state[a], false, `${a} stays out of play`);
  // A on Resume closes the menu; A is still held as play resumes: no jump, then or later until it is let go and pressed again
  h.resume.onclick = () => { R.stack.pop(); }; assert.equal(R.focus(), h.resume);
  R.press(B.accept); assert.equal(R.stack.length, 0, 'Resume chosen');
  for (let i = 0; i < 40; i++) R.frame(false, .016);
  assert.equal(R.input.state.jump, false, 'A held through the close: no jump'); R.release(B.accept, false);
  R.tap(B.accept, false); assert.equal(R.input.consume('jump'), true, 'a fresh A after the grace jumps');
  // Start still resumes from a menu (its own button, the player's table)
  const R2 = rig([hub().d]); R2.tap(9); assert.equal(R2.input.consume('pause'), true, 'Start in a menu: pause (resume)');
});

test('a held stick repeats: once at once, then after delayMs, then every rateMs; the deadzone holds', () => {
  const s = section(40), R = rig([s.d]);
  R.tap(B.down); R.tap(B.down); assert.equal(R.focus(), s.rows[0]);
  R.gp.axes[1] = PAD_MENU.stickDead * .9; for (let i = 0; i < 30; i++) R.frame(true, .016); assert.equal(R.focus(), s.rows[0], 'inside the deadzone: nothing');
  const idx = () => s.rows.indexOf(R.focus());
  R.gp.axes[1] = .95; R.frame(true, .01); assert.equal(idx(), 1, 'pushed: one step at once');
  let t = 0; const step = 10; const seen: number[] = [];
  while (t < 1000) { R.frame(true, step / 1000); t += step; if (idx() !== (seen.length ? seen[seen.length - 1] : 1)) seen.push(idx()); }
  const expected = 1 + Math.floor((1000 - PAD_MENU.delayMs) / PAD_MENU.rateMs) + 1;
  assert.equal(idx(), expected, `after a second held: ${expected} (one, one at ${PAD_MENU.delayMs} ms, then every ${PAD_MENU.rateMs} ms)`);
  R.gp.axes[1] = 0; R.frame(true, .016); const stopped = idx(); for (let i = 0; i < 40; i++) R.frame(true, .016); assert.equal(idx(), stopped, 'let go: no more');
  R.gp.axes[1] = -.95; R.frame(true, .016); assert.equal(idx(), stopped - 1, 'the other way: one step at once');
  R.gp.axes[1] = 0; R.frame();
  // the D-pad held repeats the same way, and the stick sideways in a list goes nowhere
  R.press(B.down); for (let t2 = 0; t2 < PAD_MENU.delayMs + PAD_MENU.rateMs + 5; t2 += 10) R.frame(true, .01); assert.equal(idx(), stopped - 1 + 3, 'D-pad held: three steps');
  R.release(B.down);
});

test('a direction held as the menu opens waits to be let go', () => {
  const h = hub(), R = rig([]);
  R.tap(B.accept, false); // the controller is in use
  for (let t = 0; t < PAD_MENU.graceMs + 50; t += 16) R.frame(false, .016);
  R.gp.axes[1] = 1; R.frame(false); // walking
  R.doc.append(h.d); R.stack.push(h.d); for (let i = 0; i < 60; i++) R.frame(true, .016);
  assert.equal(R.focus(), h.resume, 'ring on Resume, not walked down the menu');
  R.gp.axes[1] = 0; R.frame(); R.gp.axes[1] = 1; R.frame(); assert.equal(R.focus(), h.pack, 'pushed again: it moves');
});

test('a touch hides the ring; the next controller press shows it again where it was', () => {
  const h = hub(), R = rig([h.d]);
  R.tap(B.down); R.tap(B.down); R.tap(B.right); assert.equal(R.focus(), h.quests); assert.ok(R.ringOn());
  R.fire('pointerdown', { pointerId: 1 }); assert.equal(R.focus(), null); assert.ok(!R.ringOn(), 'touched: no ring'); assert.ok(!h.quests.cls.has(PAD_MENU.focusClass));
  assert.equal(R.input.menuRoot(), h.d, 'the menu is still the controller\'s');
  R.tap(B.left); assert.equal(R.focus(), h.quests, 'the first press shows it where it was, without moving'); assert.ok(R.ringOn());
  R.tap(B.left); assert.equal(R.focus(), h.pack);
  // a menu opened by touch shows no ring until the controller is used
  R.fire('pointerdown', {}); R.stack.pop(); R.frame(false); const s = section(); R.doc.append(s.d); R.stack.push(s.d); R.frame();
  assert.equal(R.focus(), null);
});

test('LB and RB step the tab row; the ring follows to the new tab', () => {
  const s = section(), R = rig([s.d]);
  const pick = (i: number) => { s.tabEls.forEach((b, j) => b.setAttribute('aria-current', j === i ? 'page' : 'false')); };
  s.tabEls.forEach((b, i) => { b.onclick = () => pick(i); });
  R.tap(B.down); R.tap(B.down); assert.equal(R.focus(), s.rows[0]);
  R.tap(B.nextTab); assert.equal(s.tabEls[1].clicks, 1, 'RB: the next tab'); assert.equal(R.focus(), s.tabEls[1]);
  R.tap(B.nextTab); R.tap(B.nextTab); assert.equal(s.tabEls[3].clicks, 1);
  R.tap(B.nextTab); assert.equal(s.tabEls[0].clicks, 1, 'past the last: the first');
  R.tap(B.prevTab); assert.equal(s.tabEls[3].clicks, 2, 'LB from the first: the last');
});

test('sliders and pickers: left and right set them; A cycles a picker; a text box takes focus only on A', () => {
  const d = new El('dialog', { open: true, rect: at(0, 0, 400, 600) });
  const range = new El('input', { type: 'range', min: '0', max: '1', step: '.05', value: '.8', rect: at(20, 20, 300, 40) });
  const sel = new El('select', { rect: at(20, 80, 300, 40), options: [{}, { disabled: true }, {}], selectedIndex: 0 });
  const box = new El('input', { type: 'search', rect: at(20, 140, 300, 40) });
  d.append(range, sel, box);
  const R = rig([d]);
  R.tap(B.down); assert.equal(R.focus(), range);
  R.tap(B.right); assert.equal(range.value, '0.85'); assert.deepEqual(range.events, ['input', 'change']);
  R.tap(B.left); R.tap(B.left); assert.equal(range.value, '0.75');
  for (let i = 0; i < 10; i++) R.tap(B.right); assert.equal(range.value, '1', 'held to the end: the slider\'s max');
  R.tap(B.down); assert.equal(R.focus(), sel);
  R.tap(B.right); assert.equal(sel.selectedIndex, 2, 'right: the next option, past a disabled one'); assert.ok(sel.events.includes('change'));
  R.tap(B.right); assert.equal(sel.selectedIndex, 2, 'no further');
  R.tap(B.accept); assert.equal(sel.selectedIndex, 0, 'A cycles round');
  R.tap(B.down); assert.equal(R.focus(), box); assert.equal(box.focused, 0, 'a text box under the ring is not focused (no phone keyboard)');
  R.tap(B.accept); assert.equal(box.focused, 1, 'A: focus it to type');
});

test('a page rebuilt under the ring finds the same control again; an empty overlay is tapped by A', () => {
  const s = section(), R = rig([s.d]);
  R.tap(B.down); R.tap(B.down); R.tap(B.down); R.tap(B.down); assert.equal(R.focus(), s.rows[2]);
  // the list is rebuilt (a choice re-renders the Pack): new elements, same words
  for (const r of s.rows) r.remove();
  const again = Array.from({ length: 6 }, (_, i) => button(`Item ${i}`, at(30, 140 + i * 60, 420, 50))); s.d.append(...again);
  R.frame(); assert.equal(R.focus(), again[2], 'the same row, rebuilt');
  // a Glimpse (no controls): A and B are its tap
  const glimpse = new El('section', { rect: at(0, 0, 475, 661) }); let taps = 0; glimpse.onclick = () => taps++;
  const R2 = rig([glimpse]); R2.tap(B.accept); assert.equal(taps, 1, 'A taps a full-screen scene');
  assert.equal(R2.hooks.backs, 0);
});

// Changed deliberately 2026-12-25 (Tim: "Make the cursor work in menus too"): the second stick no longer pans the Atlas through the
// aux hook (1438 sent ['pan', dx, dy] here); it moves the cursor (padPoint), and the map edge-scrolls under it (padCursorEdge,
// tests/pad-menu-cursor.test.ts). The triggers still zoom.
test('the Atlas: the triggers zoom (main.ts padMenuAux); the second stick is the cursor\'s, not a pan', () => {
  const d = new El('dialog', { open: true, rect: at(0, 0, 400, 600) }); d.append(button('+', at(10, 500, 40, 40)));
  const R = rig([d]);
  R.gp.axes[2] = 1; R.frame(); assert.ok(R.input.padPoint().x > .9, 'the second stick points'); R.gp.axes[2] = 0; R.frame(); R.gp.axes[3] = -1; R.frame(); R.gp.axes[3] = 0; R.frame();
  R.tap(B.zoomIn); R.tap(B.zoomOut);
  assert.deepEqual(R.hooks.aux, [['zoom', 1, 0], ['zoom', -1, 0]]);
});

test('no controller, no hooks, or the Proving Ground: nothing changes; the poll allocates nothing a frame', () => {
  // without hooks (the Proving Ground's input) a paused game polls Start alone, as before
  const P = page(), input: any = createInput(P.doc, P.win, {}); P.fire('gamepadconnected', { gamepad: P.gp });
  P.gp.buttons[1] = { pressed: true, value: 1 }; input.update(1, true); assert.equal(input.state.dodge, false); assert.equal(input.menuRoot(), null);
  // padMenuDismiss: a dialog's cancel, then close
  const d: any = new El('dialog', { open: true }); padMenuDismiss(d); assert.equal(d.open, false); assert.deepEqual(d.events, ['cancel']);
  const kept: any = new El('dialog', { open: true }); kept.dispatchEvent = (e: any) => { e.preventDefault(); return false; }; padMenuDismiss(kept); assert.equal(kept.open, true, 'a listener kept it open');
  // main.ts wires the hooks to backPressed, and the CSS draws the ring only under html.pad-nav
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(main, /input\.setMenuHooks\(\{root:padMenuRoot,back:padMenuBack,aux:padMenuAux\}\)/);
  assert.match(main, /function padMenuBack\(root\)\{[^]*?backPressed\(\);/);
  assert.match(css, /html\.pad-nav \.pad-focus \{/);
  const pg = readFileSync(new URL('../src/proving-ground.ts', import.meta.url), 'utf8'); assert.doesNotMatch(pg, /setMenuHooks/, 'the Proving Ground keeps its own (no pause menu)');
  // steady frames in a menu with nothing moving build no lists (navControls runs only on a move or a rebuild)
  const s = section(), R = rig([s.d]); R.tap(B.down);
  let listed = 0; const qsa = s.d.querySelectorAll.bind(s.d); s.d.querySelectorAll = (q: string) => { listed++; return qsa(q); };
  for (let i = 0; i < 120; i++) R.frame(); assert.equal(listed, 0, 'two seconds idle in a menu: no lookups');
});
