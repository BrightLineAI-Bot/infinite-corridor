import { CLOSE_VIEW_FEEL } from "./close-view-polish.js?v=r1449-8c1257bab049"; // the game-feel pass: the controller's deadzones and curves (its `pad` row)
export function normalizeVector(x, y) {
  const m = Math.hypot(x, y);
  return m > 1 ? { x: x / m, y: y / m } : { x, y };
}
export function shapeStick(x, y, dead = 0.16, curve = 2) {
  const raw = Math.hypot(x, y);
  if (raw <= dead) return { x: 0, y: 0 };
  const magnitude = Math.min(1, (raw - dead) / (1 - dead)) ** curve,
    scale = magnitude / raw;
  return { x: x * scale, y: y * scale };
}
export function smoothAxis(current, target, dt, response = 30) {
  return (
    current + (target - current) * (1 - Math.exp(-response * Math.max(0, dt)))
  );
}
export function dragVector(dx, dy, radius = 52, deadzone = .08) {
  return shapeStick(dx / radius, dy / radius, deadzone, 1.2);
}
// A controller stick with a radial deadzone (CLOSE_VIEW_FEEL.pad): nothing within `dead` of the centre, full at `outer` and past it,
// and between them the tilt's share of that span raised to `curve` (fine control near the centre), along the stick's own direction
// (a radial deadzone never bends a diagonal toward an axis). Writes into `out` (reused), never longer than 1. Pure, no allocation.
export function padStick(x, y, dead, outer, curve, out = { x: 0, y: 0 }) {
  x = Number.isFinite(x) ? x : 0; y = Number.isFinite(y) ? y : 0; const m = Math.sqrt(x * x + y * y);
  if (!(m > dead)) { out.x = out.y = 0; return out; }
  const t = Math.min(1, (m - dead) / Math.max(1e-6, outer - dead)), k = Math.pow(t, Math.max(.1, curve)) / m;
  out.x = x * k; out.y = y * k; return out;
}
// The browser Gamepad API's standard mapping, mirroring the keys and the touch buttons (Options -> Controls says so). A/Cross Jump,
// B/Circle Dodge, X/Square Act, Y/Triangle Drink; RB Attack, RT Tool, LB slot A, LT slot B; D-pad up slot C, right slot D, left the
// preset swap, down the Oculus; Start Pause, Back/Select the Map, the left stick's click the Pack, the right stick's click the
// Close View lock-on (`lock`, main.ts). Indices are the standard layout's buttons.
export const PAD_BUTTONS = Object.freeze({ 0: "jump", 1: "dodge", 2: "interact", 3: "potion", 4: "utility", 5: "attack", 6: "spell", 7: "tool", 8: "map", 9: "pause", 10: "menu", 11: "lock", 12: "spell2", 13: "oculus", 14: "preset", 15: "spell3" });
// Remappable buttons (Tim, 2026-12-18: "I just map all the buttons to whatever I want"). PAD_BUTTONS above is the default (the r1317
// layout); the player's own table is a device setting (persistence.ts DEFAULT_SETTINGS.padBindings, Options -> Controls ->
// Controller buttons): action -> standard-mapping button index, or -1 for none. Any button may take any action (triggers too);
// each button does at most one action, and Pause always keeps a button (bindPadButton swaps, clearPadBinding refuses Pause).
// 17 buttons: the standard layout's 16 and the Home / Guide button (16), which some systems keep for themselves.
export const PAD_COUNT = 17;
export const PAD_BUTTON_NAMES = Object.freeze(["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "Back", "Start", "L3", "R3", "D-pad up", "D-pad down", "D-pad left", "D-pad right", "Home"]);
// Every bindable action, in the list's order, with its name in Options. Journal (Quests) has a key but no default button.
export const PAD_ACTIONS = Object.freeze([
  ["attack", "Attack"], ["dodge", "Dodge"], ["jump", "Jump"], ["interact", "Act"], ["potion", "Drink"], ["tool", "Tool"],
  ["utility", "Slot A"], ["spell", "Slot B"], ["spell2", "Slot C"], ["spell3", "Slot D"], ["preset", "Preset swap"],
  ["lock", "Lock-on / target"], ["oculus", "Oculus"], ["menu", "Pack (hold: talk)"], ["map", "Map"], ["journal", "Quests"], ["pause", "Pause"],
  ["aim", "Hold to aim (Close View)"], // traversal round 4: held, Rift Step's or Shadow Clone's aim mode; let go to go (spell-skills.ts PAD_AIM). No default button
].map((r) => Object.freeze(r)));
const PAD_ACTION_IDS = Object.freeze(PAD_ACTIONS.map(([a]) => a));
const presetOf = (byButton) => { const t = {}; for (const a of PAD_ACTION_IDS) t[a] = -1; for (const i in byButton) t[byButton[i]] = Number(i); return Object.freeze(t); };
export const DEFAULT_PAD_BINDINGS = presetOf(PAD_BUTTONS);
// "Souls": the layout a soulslike player's hands expect, onto this game's actions. RB attack, RT the Tool (the heavy hand), B dodge,
// A act, X drink (the item), Y the preset swap (the two-hand / weapon change), LB and LT slots A and B (the off hand), L3 jump (by
// the stick, as a sprint-jump), R3 lock-on, D-pad up slot C, left slot D, down the Pack (the item belt), right the Oculus; Start
// pauses, Back the Map.
export const SOULS_PAD_BINDINGS = presetOf({ 0: "interact", 1: "dodge", 2: "potion", 3: "preset", 4: "utility", 5: "attack", 6: "spell", 7: "tool", 8: "map", 9: "pause", 10: "jump", 11: "lock", 12: "spell2", 13: "menu", 14: "spell3", 15: "oculus" });
// "Traversal" (traversal round 4, Tim, 2026-12-24: one preset is his traversal bar): a button layout chosen in Options and kept until
// another is chosen (not a mode in play). The bumpers on slots A and B (where Rift Step, Aerial Step and the like sit), LT held to aim
// (Close View; let go, or RT, to go), RT the Tool, the D-pad on slots C (up) and D (right), the preset swap (left) and Drink (down);
// A Jump, B Dodge (held: the preset swap too), X Attack, Y Act; Back the Oculus, and held the Map (padMapOnHold: main.ts makes the
// Oculus's button a hold-or-tap, input.ts holdOrTap, as Pack's hold talks); L3 the Pack, R3 lock-on, Start Pause. Quests has no
// button, as in the default (the menus' Quests tab, from the Pack or the Map).
export const TRAVERSAL_PAD_BINDINGS = presetOf({ 0: "jump", 1: "dodge", 2: "attack", 3: "interact", 4: "utility", 5: "spell", 6: "aim", 7: "tool", 8: "oculus", 9: "pause", 10: "menu", 11: "lock", 12: "spell2", 13: "potion", 14: "preset", 15: "spell3" });
// A layout with no button for the Map but one for the Oculus (Traversal): holding the Oculus's button opens the Map (main.ts).
export function padMapOnHold(bindings) { const t = normalizePadBindings(bindings); return t.map < 0 && t.oculus >= 0; }
export const PAD_PRESETS = Object.freeze({ default: DEFAULT_PAD_BINDINGS, souls: SOULS_PAD_BINDINGS, traversal: TRAVERSAL_PAD_BINDINGS });
const padIndex = (v) => Number.isInteger(v) && v >= -1 && v < PAD_COUNT ? v : null;
// A stored table, made whole: each known action takes its stored button when that is a whole button number (or -1), else the
// default's; unknown actions are dropped; a button claimed twice stays with the first action in PAD_ACTIONS order with Pause first
// (the others lose it, "—"); and Pause without a button gets its default back (whoever held that loses it). Never throws.
export function normalizePadBindings(raw) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}, out = {}, used = new Set();
  const pick = (a) => { const v = padIndex(src[a]); return v === null ? DEFAULT_PAD_BINDINGS[a] : v; };
  let p = pick("pause"); if (p < 0) p = DEFAULT_PAD_BINDINGS.pause; out.pause = p; used.add(p);
  for (const a of PAD_ACTION_IDS) { if (a === "pause") continue; const v = pick(a); out[a] = v >= 0 && used.has(v) ? -1 : v; if (out[a] >= 0) used.add(out[a]); }
  const ordered = {}; for (const a of PAD_ACTION_IDS) ordered[a] = out[a]; return ordered;
}
// Binds `button` to `action`. Whatever action held that button takes `action`'s old button instead (a swap: nothing is left
// unreachable unless you choose it). Returns { bindings (a new table), swapped (the other action, or null) }.
export function bindPadButton(bindings, action, button) {
  const t = normalizePadBindings(bindings), b = padIndex(button);
  if (!PAD_ACTION_IDS.includes(action) || b === null || b < 0) return { bindings: t, swapped: null };
  let swapped = null; for (const a of PAD_ACTION_IDS) if (a !== action && t[a] === b) { swapped = a; t[a] = t[action]; }
  t[action] = b; return { bindings: t, swapped };
}
// Leaves `action` with no button. Pause always keeps one (it is the way back out of every menu on a controller).
export function clearPadBinding(bindings, action) {
  const t = normalizePadBindings(bindings);
  if (action === "pause") return { bindings: t, ok: false, message: "Pause always keeps a button: it is how a controller opens and leaves the menus. Bind another button to it instead." };
  if (PAD_ACTION_IDS.includes(action)) t[action] = -1; return { bindings: t, ok: true, message: "" };
}
export const padButtonName = (i) => (i >= 0 && i < PAD_COUNT ? PAD_BUTTON_NAMES[i] : "—");
// The table read by the controller each frame: button index -> action ("" for none), written into `out` (reused).
export function padActionTable(bindings, out = new Array(PAD_COUNT)) {
  const t = normalizePadBindings(bindings); out.fill(""); for (const a of PAD_ACTION_IDS) if (t[a] >= 0) out[t[a]] = a; return out;
}
// The stick settings (persistence.ts DEFAULT_SETTINGS): invert the camera's Y, swap the sticks, the camera's speed, and the
// sticks' deadzone (CLOSE_VIEW_FEEL.pad.dead by default; the right stick keeps its own share of it).
export const PAD_STICK_SETTINGS = Object.freeze({ lookSpeed: Object.freeze({ min: .4, max: 2.5, step: .05, default: 1 }), deadzone: Object.freeze({ min: .05, max: .4, step: .01, default: CLOSE_VIEW_FEEL.pad.dead }) });
// Rumble (traversal round 4): short pulses through the controller's `vibrationActuator.playEffect("dual-rumble")`, where the browser
// has it. One row a moment: `ms` long, `weak`/`strong` the two motors (0..1, times the strength setting), `gap` ms before the same
// moment buzzes again. `order` is the priority when several fall in one frame (one pulse a frame) and each moment's bit in the mask
// the game raises (game.ts rumbleCue -> game.padRumble, drained by main.ts). `land.minDrop`: a landing from this many levels or more.
// Never while paused, with the page hidden, with Rumble off (Options -> Controls) or with no controller.
export const PAD_RUMBLE = Object.freeze({
  order: Object.freeze(["danger", "roll", "land", "catch", "mantle", "hold"]),
  danger: Object.freeze({ ms: 140, weak: .2, strong: .7, gap: 1500 }), // the red landing (or lip) mark appearing (game.ts LAND_MARK)
  roll: Object.freeze({ ms: 70, weak: .6, strong: .25, gap: 200 }), // a landing roll made in its window (FALL.roll)
  land: Object.freeze({ ms: 90, weak: .35, strong: .55, gap: 150, minDrop: 2 }),
  catch: Object.freeze({ ms: 110, weak: .3, strong: .6, gap: 300 }), // the drone catching a fall
  mantle: Object.freeze({ ms: 60, weak: .45, strong: .15, gap: 150 }),
  hold: Object.freeze({ ms: 50, weak: .5, strong: .1, gap: 150 }), // a wall hold taken
  strength: Object.freeze({ min: .2, max: 1, step: .1, default: 1 }),
});
export const PAD_RUMBLE_BIT = Object.freeze(Object.fromEntries(PAD_RUMBLE.order.map((k, i) => [k, 1 << i])));
// Menus on a controller (Tim, 2026-12-25: "move through the menus and select things with A and then go back with B... if I just hit
// B a bunch of times I should just be able to exit the menu"). While a menu is open (main.ts tells createInput which: setMenuHooks)
// the controller drives it and nothing else: the D-pad or the movement stick moves a focus ring between the menu's controls (the
// nearest one that way: padMenuPick), A chooses it as a tap would, B goes back one level (main.ts backPressed: a sub-page, a section,
// the hub, then the game), LB/RB step the menu's tab row and Start still resumes. These are the standard mapping's buttons, fixed
// in menus whatever the play buttons are (the player's table is for play). The ring shows only once the controller has been used;
// a touch hides it. `stickDead`: the tilt that counts as a direction (the larger axis wins). Held, a direction repeats after
// `delayMs`, then every `rateMs`. `graceMs`: once the menus have closed, a fresh A or B this soon is swallowed, so mashing B out of
// the menus never dodges (or A never jumps). `orthoWeight`: in padMenuPick, how much more a sideways gap counts than the distance
// ahead. `zoomOut`/`zoomIn` the triggers (the Atlas zooms). `controls`: what the ring stops on; `tabRows`: tab rows, the first
// found in this order; `skipStart`: where a menu's first ring never lands (the section header's ‹ Menu and the X), unless nothing
// else is there.
// The cursor in menus (Tim, 2026-12-25: "Make the cursor work in menus too"): the second stick moves the standard view's cursor
// (PAD_STANDARD.cursor: its speed, clamp and idle hide, drawn above the menus) and `point` (R3, fixed in menus like the rest) taps
// what is under it as a finger would (padTap). The ring stays where it is while the cursor moves; a control the cursor taps takes
// the ring (A then presses it again, the D-pad goes on from it). The second stick no longer pans the Atlas (1438 did): `edge` is
// the Atlas map's edge-scroll instead (padCursorEdge). Pushed against the map's edge (`inset` px inside it) the cursor stops there
// and the map pans that way, `speed` CSS px a second at full tilt; a push held `breakMs` lets the cursor through to the controls
// beyond, unless fewer than `room` px of screen lie past that edge (the screen's own edge: it holds and pans for as long as pushed).
// `rectMs`: how often (moving) main.ts reads the map's rectangle again.
export const PAD_MENU = Object.freeze({
  buttons: Object.freeze({ accept: 0, back: 1, prevTab: 4, nextTab: 5, zoomOut: 6, zoomIn: 7, point: 10, up: 12, down: 13, left: 14, right: 15 }),
  edge: Object.freeze({ inset: 10, speed: 360, breakMs: 650, room: 48, rectMs: 250 }),
  stickDead: .5, delayMs: 380, rateMs: 110, graceMs: 400, orthoWeight: 2.5, retryMs: 200,
  controls: "button, a[href], input, select, textarea, summary, [tabindex]:not([tabindex=\"-1\"])",
  tabRows: Object.freeze([".section-tabs", ".options-tabs", ".codex-tabs", "[role=\"tablist\"]"]),
  skipStart: ".section-head, .compass-menu-head, .close",
  focusClass: "pad-focus", navClass: "pad-nav",
});
// Directions: 1 up, 2 down, 3 left, 4 right (0 none).
export const PAD_DIR = Object.freeze({ none: 0, up: 1, down: 2, left: 3, right: 4 });
// The control to move to from `from` toward `dir`, among `rects` ({left, top, right, bottom}, CSS px; null entries skipped): the
// index of the best, or -1 when nothing lies that way. A candidate must begin past the middle of `from` in that direction; the best
// has the smallest gap ahead plus `weight` times its sideways gap (0 while the two overlap across), and then the nearest centre
// across. Grids, lists and tab rows alike. Pure; no allocation.
export function padMenuPick(from, rects, dir, weight = PAD_MENU.orthoWeight) {
  if (!from || !rects || !(dir >= 1 && dir <= 4)) return -1;
  const fx = (from.left + from.right) / 2, fy = (from.top + from.bottom) / 2, vert = dir <= 2;
  let best = -1, bestScore = Infinity;
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i]; if (!r || r === from) continue;
    let ahead;
    if (dir === 1) { if (!(r.bottom < from.bottom - (from.bottom - from.top) / 2)) continue; ahead = from.top - r.bottom; }
    else if (dir === 2) { if (!(r.top > from.top + (from.bottom - from.top) / 2)) continue; ahead = r.top - from.bottom; }
    else if (dir === 3) { if (!(r.right < from.right - (from.right - from.left) / 2)) continue; ahead = from.left - r.right; }
    else { if (!(r.left > from.left + (from.right - from.left) / 2)) continue; ahead = r.left - from.right; }
    const side = vert ? Math.max(0, r.left - from.right, from.left - r.right) : Math.max(0, r.top - from.bottom, from.top - r.bottom);
    const across = vert ? Math.abs((r.left + r.right) / 2 - fx) : Math.abs((r.top + r.bottom) / 2 - fy);
    const score = Math.max(0, ahead) + weight * side + across * .01;
    if (score < bestScore) { bestScore = score; best = i; }
  }
  return best;
}
// A menu's way back when main.ts gives none (a dialog it does not know): the dialog's own close request (cancel), then close
// unless a listener kept it open; anything that is not a dialog is tapped (a full-screen scene: a tap moves it on).
export function padMenuDismiss(root) {
  if (!root) return;
  if (typeof root.close === "function" && root.open) {
    let kept = false; try { const E = globalThis.Event, ev = E ? new E("cancel", { cancelable: true }) : null; if (ev) { root.dispatchEvent?.(ev); kept = ev.defaultPrevented; } } catch { /* no events */ }
    if (!kept && root.open) root.close();
  } else root.click?.();
}
// The standard (top-down) view on a controller (Tim, 2026-12-25: "it's kind of a little bit hard to tap on a monster... the auto target
// will target the largest threat... it'll just cycle through monsters based on power"; "use the right analog stick in standard view
// as like a pointer... if you're moving the cursor and you press R3, it'll select what you have your cursor over"). Close View keeps
// its own lock-on (main.ts clicks its lock button); the standard view had nothing on the right stick or its click. Both work through
// the "lock" action (R3 by default, remappable in Options) and the right stick (padSwapSticks honoured, padLookSpeed scales it).
// `target`: R3 with no cursor showing locks the strongest foe in reach and on screen, each further press the next one down the
//   ranking, wrapping. Ranking (padThreatTier, then the rest): world-class foes first (any of `worldFlags`, or staggerClass
//   "revenant", the Gate Revenant), then boss-class (staggerClass "boss": bosses, world-beast rooms, guardians, the dungeon roles),
//   then elites (staggerClass "elite"), then the rest; within a tier the greater max health, then the greater blow (`damage`), then
//   the nearer, then the id. The ranking is kept while the presses continue and rebuilt when the cycle restarts: `restartMs` after
//   the last press, when the lock has gone (the foe fell, was left behind, or another was tapped) or when nothing in it is left.
//   At most `maxList` foes. `range` is the lock's own (game.ts TARGET_LOCK.range, passed in); `screenPad` tiles past the screen's
//   edge still count as on screen.
// `cursor`: the right stick moves a pointer (`speed` CSS px a second at full tilt, rising by `accel` of that over `rampSec` held),
//   clamped `edge` px inside the screen; it shows on the first push (at the Wayfarer: the screen's centre) and hides `hideMs` after
//   the stick was last moved, on a touch, a pause, a menu or Close View. While it shows, R3 taps what is under it (padTap: the game
//   world as a tap there, a HUD control as a tap on it); `controls` are what count as the thing tapped (else the element itself).
//   `pointerId`: the id the made-up pointer events carry; `foeCheckMs`: how often (moving) main.ts asks whether a foe is under it.
export const PAD_STANDARD = Object.freeze({
  target: Object.freeze({ restartMs: 4000, maxList: 24, screenPad: .5, worldFlags: Object.freeze(["worldBeast", "questingBeast", "worldBoss", "gatePredator"]), tiers: Object.freeze({ world: 3, revenant: 3, boss: 2, elite: 1 }) }),
  cursor: Object.freeze({ speed: 520, accel: 1.1, rampSec: .6, hideMs: 2600, edge: 6, pointerId: 7311, foeCheckMs: 100,
    controls: "button, [data-action], a[href], input, select, textarea, summary, label, [role=\"button\"], [tabindex]:not([tabindex=\"-1\"])" }),
});
// A foe's tier for the ranking: 3 world-class, 2 boss-class, 1 elite, 0 the rest. `classOf` is monster-pack.ts staggerClass (main.ts
// passes it, so the ranking reads the game's own measure); without one, the boss and elite flags alone.
export function padThreatTier(e, classOf = null) {
  if (!e) return 0; const T = PAD_STANDARD.target;
  for (let i = 0; i < T.worldFlags.length; i++) if (e[T.worldFlags[i]]) return T.tiers.world;
  const k = typeof classOf === "function" ? classOf(e) : e.boss ? "boss" : e.elite || e.eliteId ? "elite" : null;
  return T.tiers[k] || 0;
}
const rankOrder = (a, b) => b.t - a.t || b.hp - a.hp || b.dmg - a.dmg || a.d - b.d || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
// The foes `ok(e)` lets in, strongest first (the order above), as ids written into `out` (reused), at most maxList. Made on a press,
// never a frame.
export function padTargetRanking(enemies, ok, classOf, px, py, out = []) {
  out.length = 0; const rows = [];
  for (const e of enemies || []) { if (!e || e.id == null || !ok(e)) continue; rows.push({ id: String(e.id), t: padThreatTier(e, classOf), hp: Number(e.maxHp) || Number(e.hp) || 0, dmg: Number(e.damage) || 0, d: Math.hypot((Number(e.x) || 0) - px, (Number(e.y) || 0) - py) }); }
  rows.sort(rankOrder);
  for (let i = 0; i < rows.length && i < PAD_STANDARD.target.maxList; i++) out.push(rows[i].id);
  return out;
}
// One R3 press of the cycle: the id to lock (or null for none in reach). `cyc` is the caller's record ({ ids: [], i: 0, at }),
// `current` the id locked now (or null), `now` ms. A press within restartMs of the last, with the lock still on the foe the cycle
// last chose, moves to the next foe of the kept ranking that `ok` still lets in (wrapping; a fallen or far one is passed over);
// otherwise the ranking is made again and the strongest is chosen (the next one when the strongest is the lock already).
export function padTargetNext(cyc, enemies, ok, classOf, px, py, current, now) {
  const T = PAD_STANDARD.target, live = cyc.ids.length > 0 && current != null && now - cyc.at <= T.restartMs && cyc.ids[cyc.i] === String(current);
  cyc.at = now;
  if (live) {
    for (let s = 1; s <= cyc.ids.length; s++) { const j = (cyc.i + s) % cyc.ids.length, id = cyc.ids[j]; for (const e of enemies || []) if (e && String(e.id) === id && ok(e)) { cyc.i = j; return id; } }
  }
  padTargetRanking(enemies, ok, classOf, px, py, cyc.ids);
  if (!cyc.ids.length) { cyc.i = 0; return null; }
  cyc.i = current != null && cyc.ids[0] === String(current) && cyc.ids.length > 1 ? 1 : 0;
  return cyc.ids[cyc.i];
}
// A foe R3's cycle may take (the tap's own rules, game.ts enemyAt and lockTarget, plus Close View's lockable): alive, shown, not
// ambient, an ally, untargetable or veiled, not a merged spent body, not far below unless the Carbine reaches it, within `range` of
// the Wayfarer, on the screen (`view`: the world's {l, t, r, b} in tiles; PAD_STANDARD.target.screenPad past it) and shown there
// (`shown(g, e)`: renderer.ts shownInDungeon, a labyrinth's fog).
export function padTargetable(g, e, view, range, shown = null) {
  const p = g?.player, pad = PAD_STANDARD.target.screenPad; if (!e || !p) return false;
  if (e.dead || e.hidden || e.ambient || e.astralAllyOf || e.untargetable || e.gloomVeil || (e.noRewards && e.merged) || (e.farBelow && !g.reachesBelow?.())) return false;
  if (!(Math.hypot(e.x - p.x, e.y - p.y) <= range)) return false;
  if (view && !(e.x + .5 >= view.l - pad && e.x + .5 <= view.r + pad && e.y + .5 >= view.t - pad && e.y + .5 <= view.b + pad)) return false;
  return typeof shown === "function" ? !!shown(g, e) : true;
}
// R3 in the standard view with no cursor (main.ts): the cycle's next foe (padTargetNext over padTargetable), locked as a tap locks
// one (g.lockTarget), so swings, shots, spells and the HUD treat it as a tapped target. `o`: { classOf (staggerClass), shown, range }.
// Returns the foe locked, or null (none in reach: the lock is left as it was).
export function padStandardTarget(g, cyc, view, o, now) {
  const p = g?.player; if (!p) return null; const range = Number(o?.range) || 16;
  const id = padTargetNext(cyc, g.enemies, (e) => padTargetable(g, e, view, range, o?.shown), o?.classOf, p.x, p.y, g.lockedTarget?.()?.id ?? null, now);
  return id == null ? null : g.lockTarget(id) || null;
}
// The cursor's step (PAD_STANDARD.cursor): `c` is the caller's record ({ on, x, y, held, at }, CSS px), (sx, sy) the shaped right
// stick, the screen `w` x `h`, (hx, hy) where it shows first (the Wayfarer). Returns true when the cursor moved, showed or hid (the
// page needs drawing). Pure; no allocation.
export function padCursorStep(c, sx, sy, dt, w, h, now, hx = w / 2, hy = h / 2) {
  const C = PAD_STANDARD.cursor; sx = Number(sx) || 0; sy = Number(sy) || 0;
  if (!(w > 0 && h > 0)) return false;
  if (sx || sy) {
    if (!c.on) { c.on = true; c.x = hx; c.y = hy; c.held = 0; }
    const t = Math.min(.05, Math.max(0, dt)); c.held = Math.min(C.rampSec, (Number(c.held) || 0) + t);
    const k = C.speed * (1 + C.accel * c.held / C.rampSec) * t, lo = C.edge;
    c.x = Math.min(w - lo, Math.max(lo, c.x + sx * k)); c.y = Math.min(h - lo, Math.max(lo, c.y + sy * k)); c.at = now; return true;
  }
  c.held = 0;
  if (c.on && now - c.at > C.hideMs) { c.on = false; return true; }
  return false;
}
// The Atlas's edge-scroll (PAD_MENU.edge), after padCursorStep: `c` the cursor (it gains `edgeMs`, how long it has been held at an
// edge), (px, py) where it was before the step, (sx, sy) the shaped stick, `rect` the map's {left, top, right, bottom} (CSS px), (w,
// h) the screen. A cursor that was on the map and is pushed past an edge's inset is held there (until breakMs, where there is room
// beyond) and `out` gets the pan: CSS px the view moves this frame, x east, y south (0, 0 for none). Returns whether it pans. Pure;
// no allocation.
export function padCursorEdge(c, px, py, sx, sy, dt, rect, w, h, out) {
  out.x = 0; out.y = 0; sx = Number(sx) || 0; sy = Number(sy) || 0;
  if (!c?.on || !rect || !(rect.right - rect.left > 0 && rect.bottom - rect.top > 0) || !(px >= rect.left && px <= rect.right && py >= rect.top && py <= rect.bottom)) { if (c) c.edgeMs = 0; return false; }
  const E = PAD_MENU.edge, lo = PAD_STANDARD.cursor.edge, t = Math.min(.05, Math.max(0, dt)), k = E.speed * t, free = (Number(c.edgeMs) || 0) >= E.breakMs;
  const l = rect.left + E.inset, r = rect.right - E.inset, u = rect.top + E.inset, d = rect.bottom - E.inset;
  let caught = false;
  if (sx < 0 && c.x < l) { caught = true; out.x = -k * Math.min(1, -sx); if (!free || rect.left - lo < E.room) c.x = l; }
  else if (sx > 0 && c.x > r) { caught = true; out.x = k * Math.min(1, sx); if (!free || w - lo - rect.right < E.room) c.x = r; }
  if (sy < 0 && c.y < u) { caught = true; out.y = -k * Math.min(1, -sy); if (!free || rect.top - lo < E.room) c.y = u; }
  else if (sy > 0 && c.y > d) { caught = true; out.y = k * Math.min(1, sy); if (!free || h - lo - rect.bottom < E.room) c.y = d; }
  c.edgeMs = caught ? (Number(c.edgeMs) || 0) + t * 1000 : 0;
  return caught;
}
// Keyboard keys -> actions (also the hint machinery's glyphs: "[J]" in a hint is the Attack key; glyphText below).
export const KEY_ACTIONS = Object.freeze({
  j: "attack", q: "tool", r: "tool",
  // 2026-11-15: the slot keys follow the on-screen letters (spell-slots.ts SLOT_LABELS) as F, G and C followed A, B and C
  // before: F presses slot A (the utility place), G slot B, C slot C, and B (the utility's old key) slot D.
  f: "utility", g: "spell", " ": "dodge", k: "jump", e: "interact", h: "potion", p: "pause", escape: "pause", m: "map", i: "menu", l: "journal", t: "preset", c: "spell2", b: "spell3",
  o: "oculus", // 2026-11-15: the Oculus button (it had no key of its own; B reached it while it was on the utility button)
});
const KEY_OF = (() => { const o = {}; for (const k in KEY_ACTIONS) if (!(KEY_ACTIONS[k] in o) && k.length === 1 && k !== " ") o[KEY_ACTIONS[k]] = k.toUpperCase(); return Object.freeze(o); })();
const ACTION_LABEL = Object.freeze(Object.fromEntries(PAD_ACTIONS));
const GLYPH_WORD = /^(hold|tap|press|double-tap)\s+/i;
// Button glyphs (traversal round 4): the hints write a key in brackets ("Attack [J]", "tap that slot [F, G, C, B]", "[hold J]"), or
// an action's id ("[aim]", "[tool]"). With `device` "pad" each such key or id is written as the controller button bound to it
// ("[RB]", "[LB, RB, D-pad up, D-pad right]"; "—" for none); otherwise the keys stay and an id becomes its key, or its name when
// it has no key. A bracket holding anything else is left as it is. Pure; returns `text` itself when it holds no bracket.
export function glyphText(text, device, bindings) {
  if (typeof text !== "string" || text.indexOf("[") < 0) return text;
  const pad = device === "pad", t = pad ? normalizePadBindings(bindings) : null;
  return text.replace(/\[([^\[\]]{1,48})\]/g, (all, body) => {
    const w = GLYPH_WORD.exec(body), lead = w ? w[0] : "", parts = body.slice(lead.length).split(/\s*,\s*/), out = [];
    for (const part of parts) {
      const k = part.toLowerCase(), id = PAD_ACTION_IDS.includes(k) ? k : null, a = id || KEY_ACTIONS[k === "space" ? " " : k];
      if (!a) return all;
      out.push(pad ? padButtonName(t[a]) : id ? KEY_OF[a] || ACTION_LABEL[a] || a : part);
    }
    return `[${lead}${out.join(", ")}]`;
  });
}
const PAD_KEY = Object.freeze(Array.from({ length: PAD_COUNT }, (_, i) => `pad:${i}`)); // a button's held "key" (never a keyboard key's name); made once, read every frame
export function createInput(root, host = globalThis, options = {}) {
  const state = {
      x: 0,
      y: 0,
      attack: false,
      tool: false,
      spell: false,
      dodge: false,
      jump: false,
      interact: false,
      potion: false,
      menu: false,
      pause: false,
      map: false,
      journal: false,
      preset: false,
      build: false,
      spell3: false, // release 874: slot C
      utility: false, // release 874: the fixed utility button; 2026-11-15: save slot d, shown as slot A
      oculus: false, // 2026-11-15: the Oculus's own button under the compass
      lock: false, // the game-feel pass: a controller's right stick click (Close View's lock-on; main.ts)
      aim: false, // traversal round 4: a controller's hold-to-aim button (spell-skills.ts PAD_AIM); no key or touch button
      menuPoint: false, // PAD_MENU.buttons.point (R3) in a menu: main.js?v=r1449-8c1257bab049's cursor taps under it; no key, touch button or play action
    },
    target = { x: 0, y: 0 },
    keys = new Set(),
    latch = new Set(),
    heldButtons = new Set(),
    drags = {}, dragOut = { x: 0, y: 0 }, // RIFT_AIM_PLAY: a held button's pointer (aimDrag)
    canvas = root.querySelector("#game");
  let movementPointer = null;
  // The input used last (traversal round 4: the hints show the controller's buttons after a controller was used): "touch", "keys"
  // or "pad". Set by a key going down, a finger on the game or a button, and a controller's button or a stick pushed past its deadzone.
  let lastDevice = "touch";
  // A press that makes the input "touch": a finger or a pen (or a browser that does not say). A desktop mouse's click does not
  // (2026-12-25 review: keyboard players saw touch hints until their next key).
  const touchPress = (e) => { const t = e?.pointerType; return t !== "mouse"; };
  const pointers = new Map();
  // Hold-or-tap buttons (Tim, 2026-12-12: hold Pack to talk to the spider; holdOrTap below). While a hold's `active()` says yes,
  // its button no longer latches on the press: a release under `ms` latches the button's own action (the tap, made on the
  // release), a press held `ms` latches `hold` instead (made in update() the frame it falls due, or on a late release). One record
  // per action, reused; the press's closures are made once a press, never a frame. While `active()` says no, nothing changes.
  const holds = {};
  const holdEnd = (H) => { H.id = null; H.key = null; H.el?.classList?.remove("holding"); };
  const holdFire = (H) => { H.fired = true; H.el?.classList?.remove("holding"); latch.add(H.hold); try { H.buzz?.(); } catch { /* no buzz */ } };
  const holdFor = (a) => { const H = a && holds[a]; return H && H.active() ? H : null; };
  const actions = KEY_ACTIONS;

  function clearPointer() {
    movementPointer = null;
    pointers.clear();
    target.x = target.y = 0;
  }
  function reset() {
    keys.clear();
    latch.clear();
    heldButtons.clear();
    for (const k in drags) drags[k].on = false;
    for (const k in holds) { holds[k].seq++; holdEnd(holds[k]); } // a press under way makes nothing (its later release is ignored)
    clearPointer();
    pad.skip = true; pad.move.x = pad.move.y = pad.look.x = pad.look.y = pad.point.x = pad.point.y = 0; // a button still down after this presses nothing until let go
    state.x = state.y = 0;
    for (const k in state) if (k !== "x" && k !== "y") state[k] = false;
  }
  function keydown(e) {
    // A key typed into a text field (the spider's Talk box, a name) is the field's, never a game action or a step (2026-12-12:
    // typing "i" into the Talk panel opened the Pack over it, and Escape there resumed the game under it).
    if (typing(e.target)) return;
    lastDevice = "keys";
    const k = e.key.toLowerCase();
    pressKey(k, actions[k], e.repeat);
    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k))
      e.preventDefault();
  }
  // A key (or a controller button, as "pad:<index>") going down: held, and its action latched, or begun as a hold-or-tap.
  function pressKey(k, action, repeat = false) {
    keys.add(k);
    if (action && !repeat) {
      const H = holdFor(action);
      if (!H) latch.add(action);
      else if (H.id === null && H.key === null) { H.seq++; H.key = k; H.at = performance.now(); H.fired = false; H.el = H.button; H.el?.classList?.add("holding"); }
    }
  }
  // ...and coming up: a hold-or-tap it began is made (the hold, if held long enough, else the tap).
  function releaseKey(k) {
    keys.delete(k);
    for (const a in holds) { const H = holds[a]; if (H.key !== k) continue; const fired = H.fired; holdEnd(H); if (fired) continue; if (performance.now() - H.at >= H.ms) holdFire(H); else latch.add(a); }
  }
  function move(e) {
    const record = pointers.get(e.pointerId);
    if (!record) return;
    const dx = e.clientX - record.x,
      dy = e.clientY - record.y;
    if (Math.hypot(dx, dy) > 10) record.moved = true;
    if (movementPointer !== e.pointerId) return;
    const sensitivity = Math.max(.7, Math.min(1.8, Number(options.controlSensitivity) || 1)),
      v = dragVector(dx * sensitivity, dy * sensitivity, 52, Math.max(0, Math.min(.3, Number(options.controlDeadzone) || .08)));
    target.x = v.x;
    target.y = v.y;
  }
  canvas.onpointerdown = (e) => {
    if (touchPress(e)) lastDevice = "touch";
    pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      moved: false,
      started: performance.now(),
    });
    if (movementPointer === null) movementPointer = e.pointerId;
    canvas.setPointerCapture?.(e.pointerId);
  };
  canvas.onpointermove = move;
  const release = (e) => {
    const record = pointers.get(e.pointerId);
    if (!record) return;
    const tap = !record.moved && performance.now() - record.started < 450,
      detail = {
        clientX: e.clientX,
        clientY: e.clientY,
        pointerType: e.pointerType,
      };
    pointers.delete(e.pointerId);
    if (movementPointer === e.pointerId) {
      movementPointer = null;
      target.x = target.y = 0;
    }
    if (tap) canvas.dispatchEvent(new CustomEvent("worldtap", { detail }));
  };
  canvas.onpointerup = release;
  canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId);
    if (movementPointer === e.pointerId) {
      movementPointer = null;
      target.x = target.y = 0;
    }
  };
  canvas.onlostpointercapture = (e) => {
    if (pointers.has(e.pointerId)) canvas.onpointercancel(e);
  };
  // Android Chrome's long press (Tim, 2026-11-25: "Android keeps recognising long presses as Chrome prompts"): a held action
  // button or a finger resting on the game opens no context menu, callout, selection or drag; text fields keep theirs. With
  // styles.css (touch-action, user-select, -webkit-touch-callout, -webkit-user-drag none) the charge keeps its pointer.
  const textField = (t) => !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable === true);
  const NOT_TYPED = new Set(["checkbox", "radio", "range", "button", "submit", "reset", "color", "file", "image"]);
  const typing = (t) => textField(t) && !(t.tagName === "INPUT" && NOT_TYPED.has(String(t.type || "").toLowerCase())); // a box that takes typed text
  const noMenu = (e) => { if (!textField(e.target)) e.preventDefault(); };
  root.addEventListener?.("contextmenu", noMenu);
  root.addEventListener?.("dragstart", noMenu);
  canvas.oncontextmenu = (e) => e.preventDefault();
  host.addEventListener?.("keydown", keydown);
  host.addEventListener?.("keyup", (e) => releaseKey(e.key.toLowerCase()));
  // A controller (the Gamepad API). Nothing is read until the browser says one is connected; then update() reads the first connected
  // pad once a frame while the game runs, and only its Start button every CLOSE_VIEW_FEEL.pad.pausedPollMs while paused. Buttons
  // count from their press (an edge), held while down; the left stick walks (radial deadzone and curve, padStick), the right stick
  // is kept for the Close View camera (padLook). One record, reused; no allocation a frame.
  const pad = { n: 0, name: "", down: new Uint8Array(PAD_COUNT), skip: false, wait: 0, held: false, move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, point: { x: 0, y: 0 } /* the right stick without the camera's Y invert (PAD_STANDARD.cursor) */,
    act: new Array(PAD_COUNT).fill(""), from: PAD_KEY /* never a table: the first read builds it */, capture: null, captureUntil: 0,
    paused: false, buzzAt: new Float64Array(PAD_RUMBLE.order.length).fill(-Infinity), effect: { startDelay: 0, duration: 0, weakMagnitude: 0, strongMagnitude: 0 } };
  // The player's buttons (options.padBindings, the settings object main.ts keeps): the button -> action table is rebuilt only when
  // the stored table is replaced (a change in Options), never a frame.
  const glyph = { text: null, dev: "", table: null, out: "" }; // glyphs()' last answer
  const quiet = () => {}; // a refused pulse (the promise playEffect returns) is nothing
  const padTable = () => { const t = options.padBindings; if (t !== pad.from) { pad.from = t; padActionTable(t, pad.act); } return pad.act; };
  const padLetGo = () => { for (let i = 0; i < PAD_COUNT; i++) if (pad.down[i]) { pad.down[i] = 0; releaseKey(PAD_KEY[i]); } pad.move.x = pad.move.y = pad.look.x = pad.look.y = pad.point.x = pad.point.y = 0; };
  const firstPad = () => { const list = host.navigator?.getGamepads?.(); if (!list) return null; for (let i = 0; i < list.length; i++) { const q = list[i]; if (q && q.connected !== false) return q; } return null; };
  const padPressed = (b) => !!b && (b.pressed === true || Number(b.value) > CLOSE_VIEW_FEEL.pad.trigger);
  const endCapture = (button) => { const f = pad.capture; pad.capture = null; pad.skip = true; if (f) try { f(button); } catch { /* the menu went away */ } };
  // ---------------------------------------------------------------- menus on a controller (PAD_MENU)
  // main.ts says which menu is open (hooks.root(): the open dialog or overlay, or null), how to go back from it (hooks.back) and
  // what the Atlas does with the triggers (hooks.aux; the second stick shapes pad.point for main.js?v=r1449-8c1257bab049's cursor, R3 latches "menuPoint"). While root() names one, pollPad reads the controller
  // every frame for the menu alone (pollMenu): no step, no look, no action but Start's. One record; the controls are listed only
  // when the ring moves or the page under it is rebuilt, never a frame.
  const hooks = { root: null, back: null, aux: null };
  const nav = { root: null, el: null, on: false, dir: 0, wait: 0, grace: 0, retry: 0, edges: 0, mem: new WeakMap() };
  const M = PAD_MENU, MB = PAD_MENU.buttons, NAV_BUTTONS = [MB.accept, MB.back, MB.prevTab, MB.nextTab, MB.zoomOut, MB.zoomIn, MB.point, MB.up, MB.down, MB.left, MB.right];
  const navStill = () => !!(options.reduceMotion || options.safeMode || host.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  const navClass = (on) => { try { root.documentElement?.classList?.toggle(M.navClass, on); } catch { /* no page */ } };
  const usable = (el) => { if (!el || el.disabled || el.hidden) return false; const r = el.getBoundingClientRect?.(); return !!r && r.width > 0 && r.height > 0; };
  const navControls = (r) => { const out = []; for (const el of r?.querySelectorAll?.(M.controls) || []) if (usable(el)) out.push(el); return out; };
  const inside = (r, el) => !!el && el.isConnected !== false && (r === el || !!r?.contains?.(el));
  const textBox = typing; // a box that takes typed text: the ring stops on it, and A focuses it (the phone's keyboard)
  const kind = (el) => el?.tagName === "SELECT" ? "select" : el?.tagName === "INPUT" && String(el.type).toLowerCase() === "range" ? "range" : textBox(el) ? "text" : "tap";
  const hookFail = (error) => { try { host.reportError?.(error); } catch { /* nowhere to say */ } };
  const hookCall = (f, r, k, x, y) => { try { f(r, k, x, y); } catch (error) { hookFail(error); } };
  const menuNow = () => { if (!hooks.root) return null; try { return hooks.root() || null; } catch (error) { hookFail(error); return null; } };
  function navUnmark() { nav.el?.classList?.remove(M.focusClass); nav.el = null; }
  function navShow(el, list) {
    if (!el) return;
    if (nav.el !== el) { nav.el?.classList?.remove(M.focusClass); nav.el = el; }
    nav.on = true; navClass(true); el.classList?.add(M.focusClass);
    if (!textBox(el)) try { el.focus?.({ preventScroll: true }); } catch { /* not focusable */ } // a text box is focused only on A (the phone's keyboard)
    try { el.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: navStill() ? "auto" : "smooth" }); } catch { /* no layout */ }
    const at = list ? list.indexOf(el) : -1;
    nav.mem.set(nav.root, { el, id: el.id || "", text: String(el.textContent || "").trim().slice(0, 80), tag: el.tagName, idx: at >= 0 ? at : nav.mem.get(nav.root)?.idx || 0 });
  }
  // Where the ring goes in `r`: the control it was on there last (or the same control rebuilt: its id, else its words, else its
  // place in the list), else the control the menu itself focused as it opened, else the first not in a header, else the first.
  function navStart(r, list) {
    if (!list.length) return null;
    const m = nav.mem.get(r);
    if (m) {
      if (list.includes(m.el)) return m.el;
      if (m.id) for (const el of list) if (el.id === m.id) return el;
      if (m.text) for (const el of list) if (el.tagName === m.tag && String(el.textContent || "").trim().slice(0, 80) === m.text) return el;
      return list[Math.min(m.idx, list.length - 1)];
    }
    const now = root.activeElement;
    if (now && list.includes(now) && !now.closest?.(M.skipStart)) return now;
    for (const el of list) if (!el.closest?.(M.skipStart)) return el;
    return list[0];
  }
  function navPlace() { const list = navControls(nav.root), el = navStart(nav.root, list); if (el) navShow(el, list); return !!el; }
  function navEnter(r) {
    navUnmark(); nav.root = r; nav.dir = -1; nav.retry = 0; // a direction already held when the menu opens waits to be let go
    for (let i = 0; i < PAD_COUNT; i++) if (pad.down[i]) releaseKey(PAD_KEY[i]); // a play button held: let go of its action, still down (no press until released)
    pad.move.x = pad.move.y = pad.look.x = pad.look.y = pad.point.x = pad.point.y = 0;
    if (lastDevice === "pad") nav.on = true; else { nav.on = false; navClass(false); }
  }
  function navLeave() { navUnmark(); nav.root = null; nav.grace = M.graceMs; }
  function navHide() { nav.on = false; navUnmark(); navClass(false); }
  function navMove(dir) {
    const r = nav.root;
    if (!nav.on || !inside(r, nav.el)) { navPlace(); return; } // the first press shows the ring where it is
    const el = nav.el, k = kind(el), step = dir === 4 ? 1 : dir === 3 ? -1 : 0;
    if (step && k === "range") { // a slider: left and right set it, as a drag would
      const lo = Number(el.min) || 0, hi = el.max === "" || el.max == null ? 100 : Number(el.max), by = Number(el.step) > 0 ? Number(el.step) : 1;
      const dec = Math.min(6, (String(by).split(".")[1] || "").length), v = Number(Math.min(hi, Math.max(lo, Math.round(((Number(el.value) || 0) + step * by) / by) * by)).toFixed(dec)); // in the step's own decimals (.05 + .8 is .85, not .8500000000000001)
      if (String(v) !== String(el.value)) { el.value = String(v); navFire(el, "input"); navFire(el, "change"); }
      return;
    }
    if (step && k === "select") { navCycle(el, step, false); return; }
    const list = navControls(r), rects = list.map((c) => c.getBoundingClientRect()), from = el.getBoundingClientRect?.();
    const i = padMenuPick(from, rects, dir); if (i >= 0) navShow(list[i], list);
  }
  function navFire(el, type) { try { const E = globalThis.Event; if (E) el.dispatchEvent?.(new E(type, { bubbles: true })); } catch { /* no events */ } }
  function navCycle(el, step, wrap) {
    const n = el.options?.length || 0; if (!n) return; let i = el.selectedIndex;
    for (let t = 0; t < n; t++) { i += step; if (wrap) i = (i + n) % n; if (i < 0 || i >= n) return; if (!el.options[i]?.disabled) break; }
    if (i === el.selectedIndex) return; el.selectedIndex = i; navFire(el, "input"); navFire(el, "change");
  }
  function navAccept() {
    const r = nav.root;
    if (!nav.on || !inside(r, nav.el)) { if (!navPlace()) r?.click?.(); return; } // no controls at all (a full-screen scene): A taps it
    const el = nav.el, k = kind(el);
    if (k === "text") { try { el.focus?.(); } catch { /* not focusable */ } return; }
    if (k === "select") { navCycle(el, 1, true); return; }
    if (k === "range") return;
    el.click?.();
  }
  function navBack() { const r = nav.root; if (hooks.back) hookCall(hooks.back, r); else padMenuDismiss(r); }
  function navTab(step) {
    const r = nav.root; let tabs = null;
    for (const q of M.tabRows) { for (const row of r?.querySelectorAll?.(q) || []) { const t = []; for (const b of row.querySelectorAll?.("button") || []) if (usable(b)) t.push(b); if (t.length > 1) { tabs = t; break; } } if (tabs) break; }
    if (!tabs) return;
    let cur = tabs.findIndex((b) => { const c = b.getAttribute?.("aria-current"); return (c && c !== "false") || b.getAttribute?.("aria-selected") === "true"; });
    if (cur < 0) cur = 0;
    const next = tabs[(cur + step + tabs.length) % tabs.length]; next.click?.();
    if (!nav.on || nav.root !== r) return; // the ring follows to the new tab (rebuilt or not)
    const list = navControls(r), want = String(next.textContent || "").trim();
    const again = list.find((b) => b === next) || list.find((b) => { const c = b.getAttribute?.("aria-current"); return ((c && c !== "false") || b.getAttribute?.("aria-selected") === "true") && String(b.textContent || "").trim() === want; });
    if (again) navShow(again, list); else nav.el = null;
  }
  const navDirOf = (b, x, y) => padPressed(b[MB.up]) ? 1 : padPressed(b[MB.down]) ? 2 : padPressed(b[MB.left]) ? 3 : padPressed(b[MB.right]) ? 4 : stickDir(x, y);
  const stickDir = (x, y) => { x = Number(x) || 0; y = Number(y) || 0; const d = M.stickDead; return Math.abs(x) >= Math.abs(y) ? (x > d ? 4 : x < -d ? 3 : 0) : (y > d ? 2 : y < -d ? 1 : 0); };
  // A held direction: once at once, again after delayMs, then every rateMs (one step a frame at most). Returns whether to step.
  function navRepeat(dir, ms) {
    const prev = nav.dir;
    if (prev === -1) { if (!dir) nav.dir = 0; return false; } // held since the menu opened: wait for the let-go
    if (dir !== prev) { nav.dir = dir; nav.wait = M.delayMs; return dir !== 0; }
    if (!dir) return false;
    nav.wait -= ms; if (nav.wait > 0) return false; nav.wait = Math.max(1, nav.wait + M.rateMs); return true;
  }
  // The second stick shaped as the cursor's (padLook's deadzone, curve and speed, never Y-inverted) into pad.point.
  function padPointRead(x, y) {
    const P = CLOSE_VIEW_FEEL.pad, dz = Number(options.padDeadzone), dead = dz >= PAD_STICK_SETTINGS.deadzone.min && dz <= PAD_STICK_SETTINGS.deadzone.max ? dz : P.dead;
    padStick(Number(x), Number(y), dead * P.lookDead / P.dead, P.outer, P.lookCurve, pad.point);
    const sp = Number(options.padLookSpeed), speed = sp >= PAD_STICK_SETTINGS.lookSpeed.min && sp <= PAD_STICK_SETTINGS.lookSpeed.max ? sp : 1;
    pad.point.x *= speed; pad.point.y *= speed;
  }
  function pollMenu(dt, r, act) {
    const gp = firstPad(); if (!gp) return;
    pad.held = true; // the paused poll's own let-go is not wanted: buttons stay down until let go
    if (nav.root !== r) navEnter(r);
    const b = gp.buttons || [], a = gp.axes || [], skip = pad.skip, ms = Math.max(0, dt) * 1000; pad.skip = false;
    let edges = 0, pause = false;
    for (let i = 0; i < PAD_COUNT; i++) { const on = padPressed(b[i]);
      if (on && !pad.down[i]) { pad.down[i] = 1; if (!skip) { edges |= 1 << i; lastDevice = "pad"; if (act[i] === "pause" && !NAV_BUTTONS.includes(i)) pause = true; } }
      else if (!on && pad.down[i]) pad.down[i] = 0; }
    const swap = options.padSwapSticks === true, m = swap ? 2 : 0, l = swap ? 0 : 2;
    const dir = navDirOf(b, a[m], a[m + 1]); padPointRead(a[l], a[l + 1]);
    if (dir || pad.point.x || pad.point.y) lastDevice = "pad";
    if (pause) latch.add("pause"); // Start resumes, as it always has
    if (edges & (1 << MB.point)) latch.add("menuPoint"); // R3: main.js?v=r1449-8c1257bab049's cursor taps what is under it (padTap); never play's "lock"
    if (edges & (1 << MB.back)) { navBack(); return; } // back first: whatever else was pressed this frame, the menu it was meant for is going
    if (edges & (1 << MB.accept)) navAccept();
    else if (edges & (1 << MB.prevTab)) navTab(-1);
    else if (edges & (1 << MB.nextTab)) navTab(1);
    if (nav.root !== r) return; // A or a tab opened somewhere else: the next frame finds it
    if (navRepeat(dir, ms)) navMove(dir);
    if (hooks.aux) { // the second stick is the cursor's now (main.ts: the Atlas edge-scrolls under it)
      if (edges & (1 << MB.zoomIn)) hookCall(hooks.aux, r, "zoom", 1, 0);
      if (edges & (1 << MB.zoomOut)) hookCall(hooks.aux, r, "zoom", -1, 0);
    }
    // the page under the ring was rebuilt (a choice, a tab): the ring finds its control again; a menu that opened empty is looked at again shortly
    if (nav.on && nav.el && !inside(r, nav.el)) { nav.el = null; nav.retry = 0; }
    if (nav.on && !nav.el && (nav.retry -= ms) <= 0) { nav.retry = M.retryMs; navPlace(); }
  }
  // A touch anywhere hides the ring (the next controller press shows it again where it was). A mouse's click hides it too, but
  // leaves the input used last as it was (touchPress).
  host.addEventListener?.("pointerdown", (e) => { if (padTapping) return; if (touchPress(e)) lastDevice = "touch"; if (nav.on) navHide(); }, true); // padTap's own made-up press is the controller's
  function pollPad(dt, paused) {
    if (pad.capture && performance.now() > pad.captureUntil) endCapture(-1);
    if (pad.n <= 0) { if (nav.root) { navUnmark(); nav.root = null; } return; }
    const P = CLOSE_VIEW_FEEL.pad, act = padTable();
    // Binding a button (Options): every button, every frame, until one goes down; it does nothing else (no action, no pause).
    if (pad.capture) { const gp = firstPad(); if (!gp) return; const b = gp.buttons || [], skip = pad.skip; pad.skip = false;
      for (let i = 0; i < PAD_COUNT; i++) { const on = padPressed(b[i]); if (on && !pad.down[i] && !skip) { pad.down[i] = 1; endCapture(i); return; } if (!on && pad.down[i]) releaseKey(PAD_KEY[i]); pad.down[i] = on ? 1 : 0; }
      return; }
    const menu = menuNow();
    if (menu) { pollMenu(dt, menu, act); return; }
    if (nav.root) navLeave();
    if (nav.grace > 0) nav.grace -= Math.max(0, dt) * 1000;
    if (paused) { if (!pad.held) { padLetGo(); pad.held = true; } if ((pad.wait -= Math.max(0, dt) * 1000) > 0) return; pad.wait = P.pausedPollMs; } else { pad.wait = 0; pad.held = false; }
    const gp = firstPad(); if (!gp) { padLetGo(); return; }
    const b = gp.buttons || [], a = gp.axes || [], skip = pad.skip; pad.skip = false;
    if (paused) { for (let i = 0; i < PAD_COUNT; i++) if (act[i] === "pause") { const on = padPressed(b[i]); if (on && !pad.down[i] && !skip) latch.add("pause"); pad.down[i] = on ? 1 : 0; } return; } // only Pause's button, to resume
    const swap = options.padSwapSticks === true, m = swap ? 2 : 0, l = swap ? 0 : 2;
    const dz = Number(options.padDeadzone), dead = dz >= PAD_STICK_SETTINGS.deadzone.min && dz <= PAD_STICK_SETTINGS.deadzone.max ? dz : P.dead, lookDead = dead * P.lookDead / P.dead;
    padStick(Number(a[m]), Number(a[m + 1]), dead, P.outer, P.curve, pad.move); padStick(Number(a[l]), Number(a[l + 1]), lookDead, P.outer, P.lookCurve, pad.look);
    if (pad.move.x || pad.move.y || pad.look.x || pad.look.y) lastDevice = "pad";
    const sp = Number(options.padLookSpeed), speed = sp >= PAD_STICK_SETTINGS.lookSpeed.min && sp <= PAD_STICK_SETTINGS.lookSpeed.max ? sp : 1;
    pad.look.x *= speed; pad.look.y *= speed; pad.point.x = pad.look.x; pad.point.y = pad.look.y; if (options.padInvertY === true) pad.look.y = -pad.look.y; // the cursor never inverts (a pointer goes where the stick points)
    for (let i = 0; i < PAD_COUNT; i++) { const on = padPressed(b[i]), k = PAD_KEY[i];
      if (on && !pad.down[i]) { pad.down[i] = 1; lastDevice = "pad"; if (nav.grace > 0 && (i === MB.accept || i === MB.back)) continue; if (skip) keys.add(k); else pressKey(k, act[i] || null); } // PAD_MENU.graceMs: just out of the menus, A and B press nothing
      else if (!on && pad.down[i]) { pad.down[i] = 0; releaseKey(k); } }
  }
  host.addEventListener?.("gamepadconnected", (e) => { pad.n++; pad.name = String(e?.gamepad?.id || "Controller"); pad.skip = true; });
  host.addEventListener?.("gamepaddisconnected", () => { pad.n = Math.max(0, pad.n - 1); if (!pad.n) { padLetGo(); pad.name = ""; } });
  host.addEventListener?.("blur", reset);
  root.addEventListener?.("visibilitychange", () => {
    if (root.hidden) reset();
  });
  // Release 126: action buttons fire on pointerdown, so an overlay (Pack, Map, Journal) can open under the finger
  // before the tap ends. The browser then delivers that same tap's click to whatever button now lies beneath it
  // (the Arcanum, Increase, Equip, Salvage...). Swallow the click that belongs to the action button's own gesture.
  let actionTap = null;
  const HOLD_ENDS = ["pointerup", "pointercancel"];
  const press = (b, e) => {
    if (!padTapping && touchPress(e)) lastDevice = "touch";
    const H = holdFor(b.dataset.action);
    if (H) return pressHold(H, b, e);
    e.preventDefault();
    actionTap = { button: b, pointerId: e.pointerId, until: performance.now() + 1500 };
    latch.add(b.dataset.action);
    heldButtons.add(b.dataset.action);
    // Release 281 (Tim: "We just want the button to be more responsive"): the button lights the instant it is touched.
    b.classList?.add("pressed"); clearTimeout(b.pressedTimer); b.pressedTimer = setTimeout(() => b.classList?.remove("pressed"), 160);
    // The release arrives where the press landed: the button itself, or the cluster for a press in a gap (release 181).
    // Reliable holds (Tim, 2026-11-25: "it's weirdly like a charge function that doesn't work reliably"): the press keeps its
    // pointer (an explicit capture, as touch already has), and the hold ends only on that pointer's own pointerup or
    // pointercancel, heard on the button and on the window alike, so a capture the browser drops (lostpointercapture) or a
    // thumb that drifts off the button mid-charge (pointerleave) no longer lets the charge go. A pointercancel (the browser
    // took the finger) ends the hold as a release, so the charge still fires rather than vanishing or sticking held.
    const source = e.currentTarget || b, id = e.pointerId;
    if (id != null) try { source.setPointerCapture?.(id); } catch { /* a pointer the browser no longer tracks */ }
    // RIFT_AIM_PLAY / CLONE_AIM (2026-12-02): the held button's pointer is followed while it is down, so a drag from the button can
    // aim (aimDrag below). One record per action, reused; only the press's own pointer moves it.
    const act = b.dataset.action, D = drags[act] || (drags[act] = { id: null, x0: 0, y0: 0, x: 0, y: 0, on: false });
    D.id = id; D.x0 = D.x = Number(e.clientX) || 0; D.y0 = D.y = Number(e.clientY) || 0; D.on = true;
    const drag = (q) => { if (!D.on || (q?.pointerId != null && id != null && q.pointerId !== id)) return; D.x = Number(q.clientX) || D.x; D.y = Number(q.clientY) || D.y; };
    const up = (q) => { if (q?.pointerId != null && id != null && q.pointerId !== id) return; heldButtons.delete(b.dataset.action); if (D.id === id) D.on = false; for (const t of HOLD_ENDS) { source.removeEventListener(t, up); host.removeEventListener?.(t, up); } source.removeEventListener("pointermove", drag); host.removeEventListener?.("pointermove", drag); };
    for (const t of HOLD_ENDS) { source.addEventListener(t, up); host.addEventListener?.(t, up); }
    source.addEventListener("pointermove", drag); host.addEventListener?.("pointermove", drag);
  };
  // A hold-or-tap press: one pointer at a time (a second finger on the same button does nothing: no double open); the press keeps
  // its pointer, and a finger that slides off the button (past `slop` px of its edge) cancels it, tap and hold alike, as does a
  // pointercancel. Other fingers (the stick, other buttons) are never looked at.
  const pressHold = (H, b, e) => {
    e.preventDefault?.();
    if (H.id !== null || H.key !== null) return;
    const source = e.currentTarget || b, id = e.pointerId ?? "pointer", seq = ++H.seq, r = b.getBoundingClientRect?.();
    if (e.pointerId != null) try { source.setPointerCapture?.(e.pointerId); } catch { /* a pointer the browser no longer tracks */ }
    H.id = id; H.at = performance.now(); H.fired = false; H.el = b;
    const box = r && r.width > 0 ? { l: r.left - H.slop, r: r.right + H.slop, t: r.top - H.slop, b: r.bottom + H.slop } : null;
    b.classList?.add("pressed"); clearTimeout(b.pressedTimer); b.pressedTimer = setTimeout(() => b.classList?.remove("pressed"), 160);
    b.classList?.add("holding");
    const mine = (q) => H.seq === seq && H.id === id && (q?.pointerId == null || q.pointerId === e.pointerId);
    const off = () => { for (const t of HOLD_ENDS) { source.removeEventListener(t, end); host.removeEventListener?.(t, end); } source.removeEventListener("pointermove", slide); host.removeEventListener?.("pointermove", slide); };
    const slide = (q) => { if (!mine(q) || !box) return; const x = Number(q.clientX), y = Number(q.clientY); if (x < box.l || x > box.r || y < box.t || y > box.b) { off(); holdEnd(H); } };
    const end = (q) => {
      if (H.seq !== seq || H.id !== id) { off(); return; } // reset, or slid off: nothing
      if (!mine(q)) return; // another finger's release
      off(); const fired = H.fired; holdEnd(H);
      if (fired || q.type === "pointercancel") return; // the hold already made its own; the browser took the finger: nothing
      if (performance.now() - H.at >= H.ms) holdFire(H); // a busy frame let the release beat update(): still the hold
      else latch.add(b.dataset.action); // the tap, on the release
    };
    for (const t of HOLD_ENDS) { source.addEventListener(t, end); host.addEventListener?.(t, end); }
    source.addEventListener("pointermove", slide); host.addEventListener?.("pointermove", slide);
  };
  root.querySelectorAll("[data-action]").forEach((b) => (b.onpointerdown = (e) => press(b, e)));
  // Release 179 (Tim's probe, 2026-10-18): a thumb that lands in the gap between action buttons pressed nothing; his
  // Dodge presses landed just off Dodge's lower-left curve. A press on the cluster itself goes to the button whose edge
  // is nearest, within GAP_REACH pixels, and Dodge (the action that has to land at once) wins ties by GAP_PRIORITY.
  const GAP_REACH = 24, GAP_PRIORITY = { dodge: 16, jump: -18 }; // release 281: wider, and Dodge wins any near tie (Tim: "Dodge needs to be incredibly sensitive"); release 501: Jump yields a gap press to the buttons round it
  root.querySelectorAll?.(".action-diamond").forEach((d) => (d.onpointerdown = (e) => {
    if (e.target !== d) return;
    let best = null, bestGap = GAP_REACH;
    for (const b of d.querySelectorAll("[data-action]")) {
      const r = b.getBoundingClientRect?.();
      if (!r || !r.width || b.hidden) continue;
      const gap = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) - Math.min(r.width, r.height) / 2 - (GAP_PRIORITY[b.dataset.action] || 0);
      if (gap < bestGap) { bestGap = gap; best = b; }
    }
    if (best) press(best, e);
  }));
  // PAD_STANDARD.cursor: a tap made by the controller's cursor at (x, y) (CSS px, the viewport's): what lies there gets what a finger
  // would give it. The game's canvas (or nothing over it): its "worldtap", as a tap on the game. Anything else (a HUD control): the
  // control under it (PAD_STANDARD.cursor.controls, else the element) gets pointerdown, pointerup and a click, as a finger's tap
  // does; a slider is set where it is tapped, a picker steps to its next choice (as A does) and a text box takes focus (made-up
  // events do neither). In a menu (PAD_MENU) the control tapped takes the ring, when the ring may stop on it and it is still
  // there. While it runs the made-up press leaves the input used last on the controller. Returns "world", "control" or "".
  const padEvent = (type, x, y) => {
    const C = PAD_STANDARD.cursor, init = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: C.pointerId, pointerType: "mouse", isPrimary: true, button: 0, buttons: type === "pointerdown" ? 1 : 0 };
    const PE = host.PointerEvent || globalThis.PointerEvent; if (PE) try { return new PE(type, init); } catch { /* an older browser */ }
    const E = host.Event || globalThis.Event; if (!E) return null; const ev = new E(type, init);
    for (const k of ["clientX", "clientY", "pointerId", "pointerType", "isPrimary", "button"]) try { Object.defineProperty(ev, k, { value: init[k] }); } catch { /* read-only */ }
    return ev;
  };
  let padTapping = false;
  function padTap(x, y) {
    x = Number(x); y = Number(y); if (!Number.isFinite(x) || !Number.isFinite(y)) return "";
    const el = root.elementFromPoint?.(x, y) || null;
    if (!el || el === canvas || (canvas?.contains?.(el) ?? false)) { try { const CE = host.CustomEvent || globalThis.CustomEvent; canvas?.dispatchEvent?.(new CE("worldtap", { detail: { clientX: x, clientY: y, pointerType: "pad" } })); } catch (error) { try { host.reportError?.(error); } catch { /* nowhere */ } } return "world"; }
    const t = el.closest?.(PAD_STANDARD.cursor.controls) || el;
    if (t.disabled) return "";
    padTapping = true;
    try {
      for (const type of ["pointerdown", "pointerup"]) { const ev = padEvent(type, x, y); if (ev) t.dispatchEvent?.(ev); }
      const k = kind(t);
      if (k === "range") padSlide(t, x); else if (k === "select") navCycle(t, 1, true); else if (k === "text") t.focus?.(); else padClick(t, x, y);
      const r = nav.root; if (r && inside(r, t) && usable(t) && t.matches?.(M.controls)) { if (nav.on) navShow(t, null); else nav.mem.set(r, { el: t, id: t.id || "", text: String(t.textContent || "").trim().slice(0, 80), tag: t.tagName, idx: nav.mem.get(r)?.idx || 0 }); }
    }
    catch (error) { try { host.reportError?.(error); } catch { /* nowhere */ } }
    finally { padTapping = false; }
    return "control";
  }
  // The tap's click, where the cursor is (a canvas reads clientX/Y: the Atlas's section); el.click() where the browser has no
  // pointer or mouse events to make (its click carries no place).
  function padClick(t, x, y) {
    const PE = host.PointerEvent || globalThis.PointerEvent, ME = host.MouseEvent || globalThis.MouseEvent;
    let ev = null; try { ev = PE ? padEvent("click", x, y) : ME ? new ME("click", { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, detail: 1 }) : null; } catch { ev = null; }
    if (ev) t.dispatchEvent?.(ev); else t.click?.();
  }
  // A slider tapped at x (CSS px): its value there, in its own steps (navMove's rounding), as a finger's tap on the track sets it.
  function padSlide(el, x) {
    const b = el.getBoundingClientRect?.(); if (!b || !(b.width > 0)) return;
    const lo = Number(el.min) || 0, hi = el.max === "" || el.max == null ? 100 : Number(el.max), by = Number(el.step) > 0 ? Number(el.step) : 1, f = Math.min(1, Math.max(0, (x - b.left) / b.width));
    const dec = Math.min(6, (String(by).split(".")[1] || "").length), v = Number(Math.min(hi, Math.max(lo, lo + Math.round((f * (hi - lo)) / by) * by)).toFixed(dec));
    if (String(v) !== String(el.value)) { el.value = String(v); navFire(el, "input"); navFire(el, "change"); }
  }
  root.addEventListener?.("click", (e) => {
    const tap = actionTap;
    actionTap = null;
    if (!tap || performance.now() > tap.until || tap.button.contains(e.target)) return;
    if (e.pointerId != null && e.pointerId >= 0 && e.pointerId !== tap.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  return {
    state,
    reset,
    update(dt = 1 / 60, paused = false) {
      pad.paused = !!paused; // rumble() is silent while paused
      pollPad(dt, paused);
      if (movementPointer === null) {
        const v = normalizeVector(
          (keys.has("d") || keys.has("arrowright") ? 1 : 0) -
            (keys.has("a") || keys.has("arrowleft") ? 1 : 0),
          (keys.has("s") || keys.has("arrowdown") ? 1 : 0) -
            (keys.has("w") || keys.has("arrowup") ? 1 : 0),
        );
        target.x = v.x;
        target.y = v.y;
        if (pad.move.x * pad.move.x + pad.move.y * pad.move.y > target.x * target.x + target.y * target.y) { target.x = pad.move.x; target.y = pad.move.y; } // the left stick, when it is pushed further than the keys
      }
      const response = Math.max(10, Math.min(60, Number(options.controlSmoothing) || 30));
      state.x = smoothAxis(state.x, target.x, dt, response);
      state.y = smoothAxis(state.y, target.y, dt, response);
      for (const a in holds) { const H = holds[a]; if ((H.id !== null || H.key !== null) && !H.fired && performance.now() - H.at >= H.ms) holdFire(H); }
      for (const a of latch) state[a] = true;
      latch.clear();
    },
    // Makes `action`'s button (and its key) a hold-or-tap while `spec.active()` is true: { hold: the action a hold latches,
    // ms, slop (CSS px past the button's edge before a slide cancels), active(), buzz() (called once when a hold is made) }.
    // The button wears the class "holding" while a press that could become the hold is under way.
    holdOrTap(action, spec) {
      if (!(spec?.hold in state)) state[spec.hold] = false;
      holds[action] = { hold: spec.hold, ms: Math.max(1, Number(spec.ms) || 450), slop: Math.max(0, Number(spec.slop) || 0), active: spec.active || (() => false), buzz: spec.buzz || null,
        button: root.querySelector?.(`[data-action="${action}"]`) || null, el: null, id: null, key: null, at: 0, fired: false, seq: 0 };
    },
    // True while a hold-or-tap press of `action` is under way (pointer or key), not yet made.
    holding(action) { const H = holds[action]; return !!H && (H.id !== null || H.key !== null) && !H.fired; },
    // Look mode's pinch (close-view.ts mountCloseViewControls): a finger that began on the joystick and is then joined by a
    // second for a pinch stops moving the Wayfarer; its later moves and its release are ignored (no step, no world tap).
    releasePointer(id) {
      if (!pointers.has(id)) return false;
      pointers.delete(id);
      if (movementPointer === id) { movementPointer = null; target.x = target.y = 0; }
      return true;
    },
    // True while an action's key or on-screen button is held down (release 158: hold Act to leave the skiff).
    held(a) {
      if (heldButtons.has(a)) return true;
      for (const k in actions) if (actions[k] === a && keys.has(k)) return true;
      const act = padTable(); for (let i = 0; i < PAD_COUNT; i++) if (act[i] === a && keys.has(PAD_KEY[i])) return true; // a controller button (the player's own table)
      return false;
    },
    // The controller: whether one is connected and its name (Options -> Controls), and the right stick, shaped (the Close View camera).
    pad() { return { connected: pad.n > 0, name: pad.name }; },
    // Menus on a controller (PAD_MENU): main.js?v=r1449-8c1257bab049's three answers. root() the menu open now (a dialog or an overlay; null in play),
    // back(root) one level back from it, aux(root, "zoom", +1/-1, 0) the triggers (the second stick is the cursor's: padPoint and
    // R3's "menuPoint", main.ts padMenuCursorFrame). Read a frame.
    setMenuHooks(h = {}) { hooks.root = typeof h.root === "function" ? h.root : null; hooks.back = typeof h.back === "function" ? h.back : null; hooks.aux = typeof h.aux === "function" ? h.aux : null; },
    // The control the focus ring is on (null with none showing), and the menu it is in.
    menuFocus() { return nav.on ? nav.el : null; },
    menuRoot() { return nav.root; },
    padLook() { return pad.look; },
    // The right stick for the standard view's cursor (PAD_STANDARD.cursor): shaped and sped as padLook, never Y-inverted. One record.
    padPoint() { return pad.point; },
    padTap,
    // The input used last: "pad", "keys" or "touch" (the hints' button glyphs follow it).
    lastDevice() { return lastDevice === "pad" && pad.n <= 0 ? "touch" : lastDevice; }, // a controller unplugged: not a pad any more
    // A hint's text with the glyphs of the input used last (glyphText, the player's own buttons). The last answer is kept, so the
    // message line asks every frame for nothing new.
    glyphs(text) {
      const dev = lastDevice === "pad" && pad.n <= 0 ? "touch" : lastDevice, t = options.padBindings;
      if (text === glyph.text && dev === glyph.dev && t === glyph.table) return glyph.out;
      glyph.text = text; glyph.dev = dev; glyph.table = t; glyph.out = glyphText(text, dev, t); return glyph.out;
    },
    // PAD_RUMBLE: one pulse for the strongest moment in `mask` (game.padRumble's bits) whose own gap has passed. Only with a
    // controller that has a vibrationActuator (feature-detected), Rumble on (options.padRumble), not paused, the page shown.
    // Returns the moment played, or "" for none. No allocation (one effect record, reused).
    rumble(mask, now = performance.now()) {
      if (!mask || pad.n <= 0 || options.padRumble === false || pad.paused || root.hidden === true || root.visibilityState === "hidden") return "";
      const gp = firstPad(), v = gp && gp.vibrationActuator; if (!v || typeof v.playEffect !== "function") return "";
      const R = PAD_RUMBLE, S = R.strength, raw = Number(options.padRumbleStrength), k = raw >= S.min && raw <= S.max ? raw : S.default;
      for (let i = 0; i < R.order.length; i++) { if (!(mask & (1 << i)) || now - pad.buzzAt[i] < R[R.order[i]].gap) continue;
        const row = R[R.order[i]], e = pad.effect; pad.buzzAt[i] = now; e.duration = row.ms; e.weakMagnitude = Math.min(1, row.weak * k); e.strongMagnitude = Math.min(1, row.strong * k);
        try { const r = v.playEffect("dual-rumble", e); if (r && typeof r.catch === "function") r.catch(quiet); } catch { /* the pad refused */ }
        return R.order[i]; }
      return "";
    },
    // Options -> Controller buttons: the next button pressed on the controller goes to `onButton(index)` and does nothing else
    // (onButton(-1) after `ms` with none, or on cancel). Returns the cancel. Read every frame while it waits; a new one ends the old.
    capturePad(onButton, ms = 5000) {
      if (pad.capture) endCapture(-1);
      pad.capture = typeof onButton === "function" ? onButton : null; pad.captureUntil = performance.now() + Math.max(0, Number(ms) || 0); pad.skip = true; // a button already down when it starts is not the answer
      const mine = pad.capture; return () => { if (pad.capture === mine) endCapture(-1); };
    },
    // RIFT_AIM_PLAY / CLONE_AIM: how far (CSS px, y down) the pointer holding action `a`'s button has moved since the press, or
    // null when no pointer holds it (a key has no drag). One object, reused.
    aimDrag(a) {
      const D = drags[a]; if (!D || !D.on || !heldButtons.has(a)) return null;
      dragOut.x = D.x - D.x0; dragOut.y = D.y - D.y0; return dragOut;
    },
    consume(k) {
      const v = state[k];
      state[k] = false;
      return v;
    },
  };
}
