// The cursor in menus (Tim, 2026-12-25: "Make the cursor work in menus too"). While a controller drives a menu (input.ts PAD_MENU)
// the right stick fills padPoint for main.ts's cursor (the standard view's PAD_STANDARD.cursor), R3 (PAD_MENU.buttons.point) latches
// "menuPoint" and padTap taps the control under the cursor as a finger would; the control tapped takes the focus ring. The Atlas map
// edge-scrolls under the cursor (padCursorEdge) instead of the right stick panning it. Also: a desktop mouse's press no longer makes
// the input used last "touch" (the pre-publish review's note). Driven through the real createInput with a fake controller and page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createInput, PAD_MENU, PAD_STANDARD, padCursorEdge, padCursorStep } from '../src/input.ts';

const CONTROL_TAGS = new Set(['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'SUMMARY']);
let DOC: any = null;
class El {
  tagName: string; id = ''; cls = new Set<string>(); children: El[] = []; parent: El | null = null; attrs: Record<string, string> = {};
  rect = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; disabled = false; hidden = false; textContent = ''; clicks = 0;
  onclick: any = null; events: any[] = []; focused = 0; value = ''; type = ''; min = ''; max = ''; step = ''; selectedIndex = 0; options: any[] = [];
  open = false; dataset: any = {}; L: Record<string, any[]> = {};
  constructor(tag: string, o: any = {}) { this.tagName = tag.toUpperCase(); Object.assign(this, o); if (o.cls) this.cls = new Set(o.cls.split(' ')); }
  get classList() { const c = this.cls; return { add: (k: string) => c.add(k), remove: (k: string) => c.delete(k), toggle: (k: string, on?: boolean) => { const v = on ?? !c.has(k); if (v) c.add(k); else c.delete(k); return v; }, contains: (k: string) => c.has(k) }; }
  append(...k: El[]) { for (const e of k) { e.parent = this; this.children.push(e); } return this; }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); this.parent = null; }
  get isConnected() { let e: El | null = this; while (e) { if (e === DOC) return true; e = e.parent; } return false; }
  *walk(): Generator<El> { for (const c of this.children) { yield c; yield* c.walk(); } }
  matches(sel: string) { if (sel === PAD_MENU.controls || sel === PAD_STANDARD.cursor.controls) return CONTROL_TAGS.has(this.tagName); return sel.split(',').map((s) => s.trim()).some((s) => s.startsWith('.') ? this.cls.has(s.slice(1)) : s === 'button' ? this.tagName === 'BUTTON' : false); }
  querySelectorAll(sel: string) { const out: El[] = []; for (const e of this.walk()) if (e.matches(sel)) out.push(e); return out; }
  closest(sel: string) { let e: El | null = this; while (e) { if (e.matches(sel)) return e; e = e.parent; } return null; }
  contains(x: El) { let e: El | null = x; while (e) { if (e === this) return true; e = e.parent; } return false; }
  getBoundingClientRect() { return this.hidden ? { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 } : this.rect; }
  getAttribute(k: string) { return this.attrs[k] ?? null; }
  setAttribute(k: string, v: string) { this.attrs[k] = v; }
  focus() { this.focused++; }
  scrollIntoView() { /* the page scrolls */ }
  click() { this.clicks++; this.onclick?.({ clientX: this.events.at(-1)?.clientX, clientY: this.events.at(-1)?.clientY }); }
  addEventListener(t: string, f: any) { (this.L[t] ||= []).push(f); }
  removeEventListener(t: string, f: any) { this.L[t] = (this.L[t] || []).filter((g) => g !== f); }
  dispatchEvent(e: any) { this.events.push(e); for (const f of this.L[e.type] || []) f(e); return true; }
  close() { this.open = false; }
}
const at = (l: number, t: number, w: number, h: number) => ({ left: l, top: t, right: l + w, bottom: t + h, width: w, height: h });
const button = (text: string, rect: any, o: any = {}) => new El('button', { textContent: text, rect, ...o });
const inRect = (e: El, x: number, y: number) => { const r = e.getBoundingClientRect(); return r.width > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };

function page() {
  const doc: any = new El('#document'); DOC = doc; doc.documentElement = new El('html'); doc.activeElement = null;
  const canvas = new El('canvas', { id: 'game', rect: at(0, 0, 475, 661) }); doc.append(canvas);
  doc.querySelector = (s: string) => (s === '#game' ? canvas : null);
  // the topmost element under a point: the deepest last-drawn one
  doc.elementFromPoint = (x: number, y: number) => { let hit: El | null = null; for (const e of doc.walk()) if (e !== doc && inRect(e, x, y)) hit = e; return hit; };
  const L: any = {}, pads: any[] = [];
  const win: any = { addEventListener(t: string, f: any) { (L[t] ||= []).push(f); }, removeEventListener() {}, navigator: { getGamepads: () => pads } };
  const fire = (t: string, ev: any = {}) => { for (const f of L[t] || []) f(ev); };
  const gp = { id: 'Test pad', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  pads.push(gp);
  return { doc, win, fire, gp, canvas };
}
function rig(stack: any[] = [], options: any = {}) {
  const P = page(), input: any = createInput(P.doc, P.win, options);
  const hooks = { backs: 0, aux: [] as any[] };
  for (const m of stack) P.doc.append(m);
  input.setMenuHooks({ root: () => stack[stack.length - 1] || null, back: () => { hooks.backs++; const m = stack.pop(); if (m) { m.open = false; m.remove(); } }, aux: (_r: any, k: string, x: number, y: number) => hooks.aux.push([k, x, y]) });
  P.fire('gamepadconnected', { gamepad: P.gp });
  const frame = (paused = true, dt = 1 / 60) => input.update(dt, paused);
  frame(stack.length > 0);
  const press = (i: number) => { P.gp.buttons[i] = { pressed: true, value: 1 }; frame(); };
  const release = (i: number) => { P.gp.buttons[i] = { pressed: false, value: 0 }; frame(); };
  const tap = (i: number) => { press(i); release(i); };
  return { ...P, input, stack, hooks, frame, press, release, tap, focus: () => input.menuFocus() };
}
const B = PAD_MENU.buttons, W = 475, H = 661;
// a menu: three rows of buttons and a slider
function menu() {
  const d = new El('dialog', { id: 'panel', open: true, rect: at(0, 0, W, H) });
  const rows = ['Gear', 'Wardrobe', 'Forge'].map((t, i) => button(t, at(40, 100 + i * 70, 395, 56)));
  d.append(...rows);
  return { d, rows };
}
const MAIN = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');

test('in a menu the right stick points (padPoint, shaped as in play, never inverted, sticks swapped honoured); the ring keeps the D-pad', () => {
  const m = menu(), R = rig([m.d], { padInvertY: true });
  R.gp.axes = [0, 0, .1, .1]; R.frame(); assert.deepEqual({ ...R.input.padPoint() }, { x: 0, y: 0 }, 'inside the deadzone: nothing');
  R.gp.axes = [0, 0, .9, -.9]; R.frame(); const p = R.input.padPoint(); assert.ok(p.x > .5 && p.y < -.5, 'right and up, never Y-inverted');
  assert.equal(R.input.lastDevice(), 'pad'); assert.deepEqual({ ...R.input.padLook() }, { x: 0, y: 0 }, 'the camera gets nothing in a menu');
  assert.equal(R.focus(), null, 'pointing does not move the ring'); assert.deepEqual(R.hooks.aux, [], 'nor pans anything');
  R.gp.axes = [0, 0, 0, 0]; R.frame(); assert.deepEqual({ ...R.input.padPoint() }, { x: 0, y: 0 });
  R.tap(B.down); assert.equal(R.focus(), m.rows[0], 'the D-pad shows the ring'); R.tap(B.down); assert.equal(R.focus(), m.rows[1]);
  const S = rig([menu().d], { padSwapSticks: true }); S.gp.axes = [1, 0, 0, 0]; S.frame(); assert.ok(S.input.padPoint().x > .9, 'swapped: the left stick points');
});

test('R3 in a menu latches "menuPoint" once (never play\'s "lock"); the cursor shows, moves and taps the control under it, once', () => {
  const m = menu(), R = rig([m.d]);
  R.tap(B.point); assert.equal(R.input.consume('menuPoint'), true, 'R3 in a menu'); assert.equal(R.input.consume('menuPoint'), false, 'once');
  assert.equal(R.input.state.lock, false, 'not the lock action');
  // main.ts's step: the cursor shows (here at the screen's centre) and moves with padPoint, the standard view's own step
  const c: any = { on: false, x: 0, y: 0, held: 0, at: 0 }; let now = 0;
  R.gp.axes = [0, 0, 0, 1]; for (let i = 0; i < 8; i++) { R.frame(); padCursorStep(c, R.input.padPoint().x, R.input.padPoint().y, 1 / 60, W, H, now += 16); }
  assert.ok(c.on && c.x === W / 2 && c.y > H / 2, 'shown, moved down');
  R.gp.axes = [0, 0, 0, 0]; R.frame();
  // R3 taps under it: Wardrobe (100 + 70 .. 226) lies under y; pointerdown, pointerup and one click, as a finger's tap
  const target = m.rows.find((b) => inRect(b, c.x, c.y)) || m.rows[1]; c.y = (target.rect.top + target.rect.bottom) / 2;
  assert.equal(R.input.padTap(c.x, c.y), 'control');
  assert.deepEqual(target.events.map((e: any) => e.type), ['pointerdown', 'pointerup']); assert.equal(target.clicks, 1, 'clicked once');
  assert.equal(target.events[0].pointerId, PAD_STANDARD.cursor.pointerId); assert.equal(target.events[0].clientY, c.y);
  for (const b of m.rows) if (b !== target) assert.equal(b.clicks, 0);
  assert.equal(R.input.lastDevice(), 'pad', 'the made-up press is the controller\'s');
});

test('the control the cursor taps takes the ring: A presses it again, the D-pad goes on from it, B still backs out', () => {
  const m = menu(), R = rig([m.d]);
  R.tap(B.down); assert.equal(R.focus(), m.rows[0]);
  R.input.padTap(200, (m.rows[2].rect.top + m.rows[2].rect.bottom) / 2); assert.equal(m.rows[2].clicks, 1);
  assert.equal(R.focus(), m.rows[2], 'the ring followed the tap'); assert.ok(m.rows[2].cls.has(PAD_MENU.focusClass)); assert.ok(!m.rows[0].cls.has(PAD_MENU.focusClass));
  R.tap(B.accept); assert.equal(m.rows[2].clicks, 2, 'A: the same control');
  R.tap(B.up); assert.equal(R.focus(), m.rows[1], 'the D-pad goes on from it');
  R.tap(B.back); assert.equal(R.hooks.backs, 1, 'B backs out'); assert.equal(R.stack.length, 0);
  // with the ring hidden (a touch), a cursor tap leaves it hidden but remembered: the next D-pad press shows it there
  const n = menu(), Q = rig([n.d]); Q.tap(B.down); Q.fire('pointerdown', { pointerType: 'touch' }); assert.equal(Q.focus(), null);
  Q.input.padTap(200, (n.rows[1].rect.top + n.rows[1].rect.bottom) / 2); assert.equal(Q.focus(), null, 'still hidden');
  Q.tap(B.left); assert.equal(Q.focus(), n.rows[1], 'shown where the cursor tapped');
  // a tap that rebuilds the page (the control is gone): the ring is not left on a removed control
  const o = menu(), T = rig([o.d]); T.tap(B.down); o.rows[1].onclick = () => o.rows[1].remove();
  T.input.padTap(200, (o.rows[1].rect.top + o.rows[1].rect.bottom) / 2); assert.notEqual(T.focus(), o.rows[1]);
});

test('sliders, pickers and text boxes under the cursor: a tap sets the slider there, steps the picker, focuses the box', () => {
  const d = new El('dialog', { open: true, rect: at(0, 0, W, H) });
  const range = new El('input', { type: 'range', min: '0', max: '1', step: '.05', value: '.8', rect: at(20, 20, 300, 40) });
  const sel = new El('select', { rect: at(20, 80, 300, 40), options: [{}, { disabled: true }, {}], selectedIndex: 0 });
  const box = new El('input', { type: 'search', rect: at(20, 140, 300, 40) });
  d.append(range, sel, box);
  const R = rig([d]);
  R.input.padTap(20 + 300 * .25, 40); assert.equal(range.value, '0.25', 'a quarter of the way along'); assert.deepEqual(range.events.map((e: any) => e.type), ['pointerdown', 'pointerup', 'input', 'change']);
  R.input.padTap(5000, 40); assert.equal(range.value, '0.25', 'off the slider: not the slider');
  R.input.padTap(319, 40); assert.equal(range.value, '1', 'its far end');
  R.input.padTap(100, 100); assert.equal(sel.selectedIndex, 2, 'the next choice, past a disabled one'); R.input.padTap(100, 100); assert.equal(sel.selectedIndex, 0, 'round');
  R.input.padTap(100, 160); assert.equal(box.focused, 1, 'the box takes focus (to type)');
});

test('padCursorEdge: pushed against the map\'s edge the cursor holds and the map pans that way; a held push breaks out where there is room', () => {
  const E = PAD_MENU.edge, map = { left: 8, top: 160, right: 467, bottom: 460 }, out = { x: 0, y: 0 }, dt = 1 / 60;
  assert.ok(Object.isFrozen(E) && E.inset > 0 && E.speed > 0 && E.breakMs > 0 && E.room > 0 && E.rectMs > 0);
  const c: any = { on: true, x: 200, y: 300, held: 0, at: 0 };
  assert.equal(padCursorEdge(c, 200, 300, 1, 0, dt, map, W, H, out), false, 'in the middle: no pan'); assert.deepEqual(out, { x: 0, y: 0 });
  // down, toward the bottom edge (room below it: the Travel buttons): held at the inset, panning south
  let ms = 0, broke = false, south = 0;
  for (let i = 0; i < 120 && !broke; i++) { const px = c.x, py = c.y; padCursorStep(c, 0, 1, dt, W, H, i * 16); const pans = padCursorEdge(c, px, py, 0, 1, dt, map, W, H, out);
    if (c.y > map.bottom - E.inset) broke = true; else if (pans) { south += out.y; ms += dt * 1000; assert.equal(c.y, map.bottom - E.inset, 'held at the edge'); assert.equal(out.x, 0); } }
  assert.ok(south > 0, 'the map panned south'); assert.ok(broke, 'a held push breaks out'); assert.ok(ms >= E.breakMs - 20 && ms <= E.breakMs + 40, `after breakMs (${ms})`);
  for (let i = 0; i < 10; i++) { const px = c.x, py = c.y; padCursorStep(c, 0, 1, dt, W, H, 2000 + i * 16); padCursorEdge(c, px, py, 0, 1, dt, map, W, H, out); }
  assert.ok(c.y > map.bottom, 'through, to the controls beyond'); assert.deepEqual(out, { x: 0, y: 0 }, 'off the map: no pan'); assert.equal(c.edgeMs, 0);
  // left: the map reaches the screen's edge (8 px, under `room`): it holds and pans for as long as pushed
  const l: any = { on: true, x: 100, y: 300, held: 0, at: 0 }; let west = 0;
  for (let i = 0; i < 200; i++) { const px = l.x, py = l.y; padCursorStep(l, -1, 0, dt, W, H, i * 16); if (padCursorEdge(l, px, py, -1, 0, dt, map, W, H, out)) west += out.x; }
  assert.equal(l.x, map.left + E.inset, 'still held after three seconds'); assert.ok(west < -E.speed * 2, 'panned west all the while');
  // half a tilt pans at half the speed; letting go resets the hold
  const h: any = { on: true, x: map.left + E.inset - 2, y: 300 }; padCursorEdge(h, h.x + 2, h.y, -.5, 0, .02, map, W, H, out); assert.ok(Math.abs(out.x + E.speed * .02 * .5) < 1e-9, 'half tilt, half speed');
  padCursorEdge(h, h.x, h.y, 0, 0, .02, map, W, H, out); assert.equal(h.edgeMs, 0, 'let go: the hold starts again');
  // pushed inward from an edge: no pan; a cursor not on the map, a hidden one or a map not laid out: nothing
  const g: any = { on: true, x: map.left + E.inset, y: 300 }; assert.equal(padCursorEdge(g, g.x, g.y, 1, 0, dt, map, W, H, out), false);
  assert.equal(padCursorEdge({ on: true, x: 200, y: 100 }, 200, 100, 0, -1, dt, map, W, H, out), false, 'above the map');
  assert.equal(padCursorEdge({ on: false, x: 200, y: 300 }, 200, 300, -1, 0, dt, map, W, H, out), false);
  assert.equal(padCursorEdge({ on: true, x: 200, y: 300 }, 200, 300, -1, 0, dt, { left: 0, top: 0, right: 0, bottom: 0 }, W, H, out), false, 'the map hidden (another tab)');
});

test('a mouse press no longer makes the input "touch"; a finger or a pen does, and still hides the ring', () => {
  const m = menu(), R = rig([m.d]);
  R.fire('keydown', { key: 'j', preventDefault() {} }); assert.equal(R.input.lastDevice(), 'keys');
  R.fire('pointerdown', { pointerType: 'mouse', pointerId: 1 }); assert.equal(R.input.lastDevice(), 'keys', 'a mouse click: keys still');
  (R.canvas as any).onpointerdown({ pointerType: 'mouse', pointerId: 1, clientX: 5, clientY: 5 }); assert.equal(R.input.lastDevice(), 'keys', 'on the game too');
  R.fire('pointerdown', { pointerType: 'pen', pointerId: 2 }); assert.equal(R.input.lastDevice(), 'touch', 'a pen');
  R.fire('keydown', { key: 'j', preventDefault() {} }); R.fire('pointerdown', { pointerType: 'touch', pointerId: 3 }); assert.equal(R.input.lastDevice(), 'touch', 'a finger');
  R.tap(B.down); assert.ok(R.focus()); R.fire('pointerdown', { pointerType: 'touch', pointerId: 4 }); assert.equal(R.focus(), null, 'a touch hides the ring');
  R.tap(B.down); assert.ok(R.focus()); R.fire('pointerdown', { pointerType: 'mouse', pointerId: 5 }); assert.equal(R.focus(), null, 'a mouse click hides it too (not the controller)');
  assert.equal(R.input.lastDevice(), 'pad', 'and leaves the input used last as it was');
});

test('main.ts: the cursor in menus, the Atlas edge-scroll and R3 select, the triggers, above the menus, and a touch hides it', () => {
  const f = MAIN.slice(MAIN.indexOf('function padMenuCursorFrame('), MAIN.indexOf('for(const d of [panel,atlas,journal,optionsPanel,pausePanel'));
  assert.ok(f.length > 400, 'padMenuCursorFrame is found');
  assert.match(f, /padCursorStep\(padCur,pt\.x,pt\.y,dt,w,h,now,hx,hy\)/, 'the standard view\'s step (speed, accel, clamp, hide)');
  assert.match(f, /root===atlas&&mapMode!=="dungeon"[^]*?padCursorEdge\(padCur,px,py,pt\.x,pt\.y,dt,padMapRect,w,h,padEdgeOut\)\)\{panned=true;padAtlasPan\(padEdgeOut\.x,padEdgeOut\.y\)\}/, 'the Atlas pans under it');
  assert.match(f, /now-padMapRect\.at>=PAD_MENU\.edge\.rectMs/, 'the map\'s rectangle is read at most every rectMs');
  assert.match(f, /padCur\.at=now;input\.padTap\(padCur\.x,padCur\.y\);/, 'R3 taps under it (a section of the map gets the map\'s own events)');
  assert.match(f, /if\(!panned\)padAtlasSettle\(\);/, 'the last part of a section snaps when the push ends, as a drag');
  assert.match(MAIN, /function padMenuAux\(root,kind,x\)\{[^}]*if\(kind==="zoom"\)\$\(x>0\?"#mapPlus":"#mapMinus"\)\?\.click\(\);\s*\}/, 'the triggers zoom; no pan');
  assert.doesNotMatch(MAIN, /"#mapE":x<0\?"#mapW"/, 'the right stick no longer clicks the Pan arrows');
  assert.match(MAIN, /try \{ mapCanvas\.setPointerCapture\(e\.pointerId\); \} catch/, 'the map\'s press takes the made-up pointer without a throw');
  assert.match(MAIN, /padCursorEl\.popover="manual"/, 'a popover: above the menus (the top layer)');
  assert.match(MAIN, /if\(padCur\.on&&padCursorLayer!==root\)padCursorDraw\(root\)/, 'raised again over a menu that opens over it');
  assert.match(MAIN, /addEventListener\("pointerdown",\(e\)=>\{if\(e\.pointerId!==PAD_STANDARD\.cursor\.pointerId\)padCursorHide\(\)\},true\)/, 'a touch hides it');
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.pad-cursor \{[^}]*right: auto; bottom: auto; padding: 0; background: transparent;/, 'the popover\'s own box undone');
  assert.match(css, /\.pad-cursor::backdrop \{ display: none; pointer-events: none; \}/);
  const pg = readFileSync(new URL('../src/proving-ground.ts', import.meta.url), 'utf8') + readFileSync(new URL('../src/proving-ground-mobile.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(pg, /padMenuCursorFrame|padCursorEdge|menuPoint/, 'the Proving Ground has none of it');
});

test('no allocation a frame: idle and pointing frames in a menu list no controls; padCursorEdge writes its own record', () => {
  const m = menu(), R = rig([m.d]); R.tap(B.down);
  let listed = 0; const qsa = m.d.querySelectorAll.bind(m.d); m.d.querySelectorAll = (q: string) => { listed++; return qsa(q); };
  const p0 = R.input.padPoint(); R.gp.axes = [0, 0, .8, .3]; for (let i = 0; i < 120; i++) R.frame();
  assert.equal(listed, 0, 'two seconds pointing: no lookups'); assert.equal(R.input.padPoint(), p0, 'one record');
});

test('the Atlas map under the cursor gets a finger\'s pointerdown, pointerup and click at the cursor\'s place: R3 chooses the section there', () => {
  const d = new El('dialog', { id: 'atlas', open: true, rect: at(0, 0, W, H) });
  const map = new El('canvas', { id: 'mapCanvas', rect: at(34, 125, 406, 370) }), plus = button('+', at(34, 500, 50, 44));
  d.append(map, plus);
  const P = page();
  // a browser's event constructors (what the made-up click is built from where there is one)
  class PE { type: string; [k: string]: any; constructor(type: string, init: any) { this.type = type; Object.assign(this, init); } }
  P.win.PointerEvent = PE;
  const input: any = createInput(P.doc, P.win, {}); P.doc.append(d);
  const aux: any[] = []; input.setMenuHooks({ root: () => d, back: () => {}, aux: (_r: any, k: string, x: number) => aux.push([k, x]) });
  P.fire('gamepadconnected', { gamepad: P.gp }); input.update(1 / 60, true);
  // main.ts's section pick (mapCanvas.onclick): the section is the click's place from the map's centre, in cells
  const cell = 52, picks: string[] = [];
  map.addEventListener('click', (e: any) => { const r = map.rect, rx = Math.floor((e.clientX - r.left - r.width / 2 + cell / 2) / cell), ry = Math.floor((e.clientY - r.top - r.height / 2 + cell / 2) / cell); picks.push(`${rx},${ry}`); });
  const cx = 34 + 203, cy = 125 + 185;
  assert.equal(input.padTap(cx - cell, cy), 'control');
  assert.deepEqual(map.events.map((e: any) => e.type), ['pointerdown', 'pointerup', 'click'], 'a finger\'s events, the click made at the place');
  assert.equal(map.events[2].clientX, cx - cell); assert.equal(map.clicks, 0, 'not el.click() (it has no place)');
  assert.deepEqual(picks, ['-1,0'], 'the section west of the centre');
  input.padTap(cx + 2 * cell, cy + cell); assert.deepEqual(picks, ['-1,0', '2,1']);
  // the triggers still zoom
  const tapB = (i: number) => { P.gp.buttons[i] = { pressed: true, value: 1 }; input.update(1 / 60, true); P.gp.buttons[i] = { pressed: false, value: 0 }; input.update(1 / 60, true); };
  tapB(B.zoomIn); tapB(B.zoomOut); assert.deepEqual(aux, [['zoom', 1], ['zoom', -1]]);
});
