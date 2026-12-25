// The standard view on a controller (Tim, 2026-12-25, on Android with a GameSir G8 Plus: "if I have the controller, the auto target
// will target the largest threat... the most powerful monster... it'll just cycle through monsters based on power"; "use the right
// analog stick in standard view as like a pointer... if you're moving the cursor and you press R3, it'll select what you have your
// cursor over"). input.ts PAD_STANDARD / padTargetNext / padStandardTarget / padCursorStep / padTap, driven through createInput's own
// Gamepad reading (a fake navigator.getGamepads) and the real Game (its enemies, staggerClass, lockTarget), as main.ts wires them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as IN from '../src/input.ts';
import { Game, TARGET_LOCK } from '../src/game.ts';
import { freshSave } from '../src/types.ts';
import { staggerClass } from '../src/monster-pack.ts';
import { screenToWorld } from '../src/renderer.ts';

const I: any = IN, PS: any = I.PAD_STANDARD, R3 = I.PAD_BUTTON_NAMES.indexOf('R3');
const MAIN = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');

// ------------------------------------------------------------------------------------------------ a page and a controller
class El {
  tagName: string; id = ''; parent: El | null = null; children: El[] = []; dataset: any = {}; disabled = false; events: any[] = []; clicks = 0; L: Record<string, any[]> = {};
  constructor(tag: string, o: any = {}) { this.tagName = tag.toUpperCase(); Object.assign(this, o); }
  append(...k: El[]) { for (const e of k) { e.parent = this; this.children.push(e); } return this; }
  contains(x: El | null) { let e = x; while (e) { if (e === this) return true; e = e.parent; } return false; }
  closest(sel: string) { let e: El | null = this; while (e) { if (e.tagName === 'BUTTON' || e.dataset.action != null) return sel.includes('button') ? e : null; e = e.parent; } return null; }
  addEventListener(t: string, f: any) { (this.L[t] ||= []).push(f); }
  removeEventListener(t: string, f: any) { this.L[t] = (this.L[t] || []).filter((g) => g !== f); }
  dispatchEvent(ev: any) { this.events.push(ev); for (const f of this.L[ev.type] || []) f(ev); return true; }
  click() { this.clicks++; }
  querySelectorAll() { return []; }
}
function page() {
  const canvas = new El('canvas', { id: 'game' }), hud = new El('section', { id: 'hud' }), button = new El('button', { id: 'compass' }), inner = new El('span');
  button.append(inner); hud.append(button);
  const L: any = {}, pads: any[] = [], hits: any = { at: canvas };
  const doc: any = { hidden: false, documentElement: new El('html'), activeElement: null, querySelector: (s: string) => (s === '#game' ? canvas : null), querySelectorAll: () => [], addEventListener() {}, elementFromPoint: (x: number, y: number) => hits.fn ? hits.fn(x, y) : hits.at };
  const win: any = { addEventListener(t: string, f: any) { (L[t] ||= []).push(f); }, removeEventListener() {}, navigator: { getGamepads: () => pads } };
  const fire = (t: string, ev: any = {}) => { for (const f of L[t] || []) f(ev); };
  const gp = { id: 'Test pad', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  pads.push(gp);
  return { doc, win, fire, gp, canvas, hud, button, inner, hits, L };
}
function controller(options: any = {}) {
  const P = page(), input: any = I.createInput(P.doc, P.win, options); P.fire('gamepadconnected', { gamepad: P.gp }); input.update(1 / 60);
  const press = (i: number) => { P.gp.buttons[i].pressed = true; input.update(1 / 60); P.gp.buttons[i].pressed = false; input.update(1 / 60); };
  return { ...P, input, press };
}

// ------------------------------------------------------------------------------------------------ a fight in the real Game
const W = 475, H = 661; // Tim's phone, CSS px
function arena() {
  const s: any = freshSave(); s.seed = 'PADTGT'; const g: any = new Game(s, 0); g.rx = 3; g.ry = 3; g.loadArea('overworld'); g.enemies = [];
  Object.assign(g.player, { x: 12, y: 12 });
  const at = (id: string, x: number, y: number, extra: any = {}, hp = 100) => { const e = g.createEnemyFromSpawn({ id, kind: 'ashling', x, y }); Object.assign(e, extra); e.hp = e.maxHp = hp; g.enemies.push(e); return e; };
  return { s, g, at };
}
const view = (g: any) => { const a = screenToWorld(g, W, H, 0, 0), b = screenToWorld(g, W, H, W, H); return { l: a.x, t: a.y, r: b.x, b: b.y }; };
const cycle = () => ({ ids: [] as string[], i: 0, at: -Infinity });
const opts = { classOf: staggerClass, shown: null, range: TARGET_LOCK.range };

test('the ranking: world-class first, then boss-class, then elites, then the rest; max health, then the blow, then the nearer', () => {
  const { g, at } = arena();
  const small = at('small', 13, 12, {}, 80), big = at('big', 15, 12, {}, 300), elite = at('elite', 14, 14, { elite: true }, 120);
  const boss = at('boss', 10, 10, { boss: true }, 900), beast = at('beast', 9, 12, { worldBeast: true }, 600), rev = at('rev', 12, 9, { gatePredator: true }, 400);
  assert.equal(I.padThreatTier(beast, staggerClass), 3); assert.equal(I.padThreatTier(rev, staggerClass), 3, 'the Gate Revenant (staggerClass "revenant")');
  assert.equal(I.padThreatTier(boss, staggerClass), 2); assert.equal(I.padThreatTier(elite, staggerClass), 1); assert.equal(I.padThreatTier(small, staggerClass), 0);
  assert.equal(I.padThreatTier({ dungeonRole: 'finalBoss' }, staggerClass), 2, 'staggerClass\'s boss roles count as bosses');
  const ids = I.padTargetRanking(g.enemies, () => true, staggerClass, g.player.x, g.player.y);
  assert.deepEqual(ids, ['beast', 'rev', 'boss', 'elite', 'big', 'small']);
  const twin = at('twin', 20, 12, {}, 300); twin.damage = big.damage; // same health and blow as `big`, farther: after it
  assert.deepEqual(I.padTargetRanking(g.enemies, () => true, staggerClass, 12, 12).slice(4), ['big', 'twin', 'small']);
  twin.damage = (Number(big.damage) || 0) + 5; assert.deepEqual(I.padTargetRanking(g.enemies, () => true, staggerClass, 12, 12).slice(4, 6), ['twin', 'big'], 'the harder blow first');
});

test('R3 (through the controller) locks the strongest foe on screen first, then cycles down and wraps', () => {
  const { g, at } = arena(), C = controller(), cyc = cycle(); let now = 1000;
  at('rat', 13, 12, {}, 50); at('brute', 14, 13, {}, 400); at('lord', 10, 11, { boss: true }, 1500); at('guard', 11, 14, { elite: true }, 200);
  const r3 = () => { C.press(R3); assert.equal(C.input.consume('lock'), true, 'R3 is the lock action'); now += 300; return I.padStandardTarget(g, cyc, view(g), opts, now)?.id; };
  assert.equal(r3(), 'lord', 'the boss first'); assert.equal(g.lockedTarget()?.id, 'lord'); assert.equal(g.targetId, 'lord', 'the tap\'s own lock (targetId)');
  assert.match(g.message, /Targeting/);
  assert.equal(r3(), 'guard', 'then the elite'); assert.equal(r3(), 'brute'); assert.equal(r3(), 'rat'); assert.equal(r3(), 'lord', 'and round again');
  assert.equal(g.lockedTarget()?.id, 'lord');
});

test('dead, far and off-screen foes drop out; a fallen lock restarts at the strongest; idle restarts too', () => {
  const { g, at } = arena(), cyc = cycle(); let now = 0;
  const a = at('a', 13, 12, {}, 900), b = at('b', 14, 12, {}, 500), c = at('c', 12, 14, {}, 300); at('far', 12 + TARGET_LOCK.range + 2, 12, { boss: true }, 5000);
  const offscreen = at('off', 12, 12 + 14, { worldBeast: true }, 9000); // in the lock's range but below the screen's bottom edge (661 px tall)
  assert.ok(Math.hypot(offscreen.x - 12, offscreen.y - 12) <= TARGET_LOCK.range && offscreen.y > view(g).b + PS.target.screenPad, 'off screen, in range');
  const next = () => { now += 250; return I.padStandardTarget(g, cyc, view(g), opts, now)?.id; };
  assert.equal(next(), 'a', 'the far boss and the off-screen beast are not offered'); assert.equal(next(), 'b');
  c.dead = true; assert.equal(next(), 'a', 'c fell: passed over, round to a');
  a.dead = true; assert.equal(g.lockedTarget(), null, 'the locked foe fell: the lock went');
  assert.equal(next(), 'b', 'restart: the strongest left'); assert.deepEqual(cyc.ids, ['b'], 'the ranking was made again without the fallen');
  const d = at('d', 11, 12, {}, 700); assert.equal(next(), 'b', 'a newcomer joins only when the cycle restarts (one foe: it stays)');
  now += PS.target.restartMs + 1; assert.equal(next(), 'd', 'after the idle the ranking is made again; the strongest (d) is chosen');
  now += PS.target.restartMs + 1; assert.equal(next(), 'b', 'idle again with the strongest already locked: the next one down');
  g.lockTarget('d'); assert.equal(next(), 'b', 'a foe tapped by hand restarts the cycle (d is locked, the strongest: the next one)');
  b.dead = true; d.dead = true; const before = g.message; assert.equal(next(), undefined, 'nothing in reach: nothing locked'); assert.equal(g.lockedTarget(), null); assert.equal(g.message, before);
  void d;
});

test('a labyrinth\'s fog (shown) and the far-below rule are the tap\'s own', () => {
  const { g, at } = arena(), cyc = cycle();
  const hid = at('hid', 13, 12, {}, 900), low = at('low', 14, 12, { farBelow: true }, 800); at('ok', 12, 13, {}, 100);
  const shown = (_g: any, e: any) => e !== hid;
  assert.equal(I.padStandardTarget(g, cyc, view(g), { ...opts, shown }, 100)?.id, 'ok', 'unseen and far-below foes are skipped');
  assert.equal(I.padTargetable(g, low, view(g), 16, null), false); g.reachesBelow = () => true; assert.equal(I.padTargetable(g, low, view(g), 16, null), true, 'with the Carbine it may');
});

test('the right stick moves the cursor (deadzone, acceleration, clamped), never Y-inverted, and it hides after an idle', () => {
  const C = controller({ padInvertY: true }), c: any = { on: false, x: 0, y: 0, held: 0, at: 0 }; let now = 0;
  C.gp.axes = [0, 0, .1, .1]; C.input.update(1 / 60); assert.deepEqual([C.input.padPoint().x, C.input.padPoint().y], [0, 0], 'inside the deadzone: nothing');
  assert.equal(I.padCursorStep(c, 0, 0, 1 / 60, W, H, now), false); assert.equal(c.on, false, 'no push, no cursor');
  C.gp.axes = [0, 0, 0, -1]; C.input.update(1 / 60); const pt = C.input.padPoint(); assert.ok(pt.y < -.9, 'up is up on the cursor'); assert.ok(C.input.padLook().y > .9, 'the camera keeps its invert');
  assert.equal(I.padCursorStep(c, pt.x, pt.y, 1 / 60, W, H, now += 16), true); assert.equal(c.on, true); assert.equal(c.x, W / 2, 'shows at the Wayfarer (the centre)');
  const y1 = c.y; assert.ok(y1 < H / 2, 'moved up');
  const firstStep = H / 2 - y1; for (let i = 0; i < 10; i++) I.padCursorStep(c, 1, 0, 1 / 60, W, H, now += 16);
  const xBefore = c.x; I.padCursorStep(c, 1, 0, 1 / 60, W, H, now += 16); assert.ok(c.x - xBefore > firstStep * 1.25 && c.x < W - PS.cursor.edge, 'held, it speeds up');
  for (let i = 0; i < 200; i++) I.padCursorStep(c, 1, -1, 1 / 60, W, H, now += 16);
  assert.equal(c.x, W - PS.cursor.edge); assert.equal(c.y, PS.cursor.edge, 'clamped inside the screen');
  assert.equal(I.padCursorStep(c, 0, 0, 1 / 60, W, H, now + PS.cursor.hideMs - 10), false); assert.equal(c.on, true, 'still showing a moment later');
  assert.equal(I.padCursorStep(c, 0, 0, 1 / 60, W, H, now + PS.cursor.hideMs + 10), true); assert.equal(c.on, false, 'hidden after the idle');
  C.gp.axes = [1, 0, 0, 0]; C.input.update(1 / 60); assert.equal(C.input.padPoint().x, 0, 'the left stick is not the cursor');
  const S = controller({ padSwapSticks: true }); S.gp.axes = [1, 0, 0, 0]; S.input.update(1 / 60); assert.ok(S.input.padPoint().x > .9, 'swapped sticks: the left is the pointer');
});

test('R3 with the cursor showing taps what is under it: a foe is locked through the world tap, a HUD control gets a tap', () => {
  const C = controller(), { g, at } = arena(); const foe = at('foe', 15, 12, {}, 100);
  // main.ts's worldtap path, with the real Game: a creature under the tap is locked (release 309)
  const taps: any[] = [];
  C.canvas.addEventListener('worldtap', (e: any) => { taps.push(e.detail); const q = screenToWorld(g, W, H, e.detail.clientX, e.detail.clientY), hit = g.enemyAt(q.x, q.y); if (hit) g.lockTarget(hit.id); });
  const ts = Math.round(Math.max(28, Math.min(44, W / 12))), sx = W / 2 + (foe.x + .5 - g.player.x) * ts, sy = H / 2 + (foe.y + .4 - g.player.y) * ts;
  assert.equal(C.input.padTap(sx, sy), 'world'); assert.equal(taps.length, 1); assert.equal(taps[0].pointerType, 'pad');
  assert.equal(g.lockedTarget()?.id, 'foe', 'the creature under the cursor is targeted, as a tap on it');
  // a HUD control: pointerdown, pointerup and a click, as a finger's tap (the inner span resolves to its button)
  C.hits.at = C.inner; const before = C.input.lastDevice();
  assert.equal(C.input.padTap(40, 40), 'control'); assert.deepEqual(C.button.events.map((e: any) => e.type), ['pointerdown', 'pointerup']); assert.equal(C.button.clicks, 1);
  assert.equal(C.button.events[0].clientX, 40); assert.equal(C.button.events[0].pointerId, PS.cursor.pointerId);
  assert.equal(C.input.lastDevice(), before, 'the made-up press does not make the input "touch"');
  C.button.disabled = true; assert.equal(C.input.padTap(40, 40), '', 'a disabled control: nothing'); assert.equal(C.button.clicks, 1);
  // an action button (pointerdown latches its action, as a finger's press)
  const P2 = page(), btn = new El('button', { dataset: { action: 'potion' } }); P2.doc.querySelectorAll = (s: string) => s === '[data-action]' ? [btn] : [];
  const in2: any = I.createInput(P2.doc, P2.win, {}); P2.hits.at = btn; (btn as any).addEventListener('pointerdown', (e: any) => (btn as any).onpointerdown?.(e));
  in2.padTap(10, 10); in2.update(1 / 60); assert.equal(in2.state.potion, true, 'Drink pressed through its own pointerdown');
});

test('main.ts: the standard view routes R3 to the cursor tap or the cycle; Close View\'s R3 and right stick are as before', () => {
  // 2026-12-25 (Tim: "Make the cursor work in menus too"): a menu driven by the controller goes first (padMenuCursorFrame), then as before
  assert.match(MAIN, /lockPress = input\.consume\("lock"\), padMenu = input\.menuRoot\(\), menuPoint = input\.consume\("menuPoint"\); if \(padMenu\) padMenuCursorFrame\(padMenu, menuPoint, dt, now\); else if \(closeViewShowing\(game\)\) \{ padCursorHide\(\); if \(lk\.x \|\| lk\.y\) closeViewPadLook\(game, lk\.x, lk\.y, dt, now\); if \(lockPress\) closePan\.lock\?\.click\(\); \} else padStandardFrame\(lockPress, dt, now\);/, 'Close View: the same camera turn and lock-button click');
  const frame = MAIN.slice(MAIN.indexOf('function padStandardFrame('), MAIN.indexOf('// Menus on a controller (Tim, 2026-12-25; input.ts PAD_MENU)'));
  assert.match(frame, /if\(padCur\.on\)\{[^}]*input\.padTap\(r\.left\+padCur\.x,r\.top\+padCur\.y\);return\}\s*padTargetCycle\(now\);/, 'cursor showing: tap under it; else the cycle');
  assert.match(frame, /game\.paused\|\|viewportSeq\|\|glimpseRun\|\|theatreRun\|\|padMenuRoot\(\)\)\{padCursorHide\(\);return\}/, 'never paused or in a menu');
  assert.match(MAIN, /padStandardTarget\(game,padCyc,\{l:a\.x,t:a\.y,r:b\.x,b:b\.y\},\{classOf:staggerClass,shown:shownInDungeon,range:TARGET_LOCK\.range\},now\)/, 'the game\'s own measure, fog and lock range');
  assert.match(MAIN, /addEventListener\("pointerdown",\(e\)=>\{if\(e\.pointerId!==PAD_STANDARD\.cursor\.pointerId\)padCursorHide\(\)\},true\)/, 'a touch hides the cursor');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(html, /<div id="padCursor" class="pad-cursor" hidden aria-hidden="true"><\/div>/);
  assert.match(css, /\.pad-cursor \{[^}]*pointer-events: none;/, 'never in a touch\'s way'); assert.doesNotMatch(css.slice(css.indexOf('.pad-cursor {')), /animation|transition/, 'never animated');
  const pg = readFileSync(new URL('../src/proving-ground.ts', import.meta.url), 'utf8') + readFileSync(new URL('../src/proving-ground-mobile.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(pg, /padStandard|padTap|padCursor/, 'the Proving Ground has none of it');
});

test('touch is unchanged: a finger\'s tap on the game is still one worldtap, and R3 is a controller-only action', () => {
  const C = controller(); const taps: any[] = []; C.canvas.addEventListener('worldtap', (e: any) => taps.push(e.detail));
  const now = performance.now(); void now;
  (C.canvas as any).onpointerdown({ pointerId: 3, clientX: 100, clientY: 120 }); (C.canvas as any).onpointerup({ pointerId: 3, clientX: 100, clientY: 120, pointerType: 'touch' });
  assert.equal(taps.length, 1); assert.equal(taps[0].pointerType, 'touch'); assert.equal(C.input.lastDevice(), 'touch');
  for (const k of Object.keys(I.KEY_ACTIONS)) assert.notEqual(I.KEY_ACTIONS[k], 'lock', 'no key presses R3\'s action');
  assert.equal(I.DEFAULT_PAD_BINDINGS.lock, R3); assert.equal(I.SOULS_PAD_BINDINGS.lock, R3); assert.equal(I.TRAVERSAL_PAD_BINDINGS.lock, R3, 'R3 in every layout, still remappable');
});
