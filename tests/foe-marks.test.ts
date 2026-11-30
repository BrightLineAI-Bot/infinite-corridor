// The overhead marks (Tim, 2026-11-30: "For Tempo and the other attack that marks enemies, put different markers on top of the
// enemies' heads so I know they're marked"): hit-cast-passives.ts FOE_MARKS. One small icon a mark the Wayfarer laid, in a row
// over the foe (Standard View: over its health bar; Close View: over its head), each with its own colour and shape and a ring
// for its time left. Presentation only: read from the marks each frame, never saved, a fixed row record and a fixed seen list.
import test from 'node:test';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { TEMPO, ARCANE_EDGE, ENCUMBERED, FOE_MARKS, FOE_MARK_ROW, FOE_MARK_SEEN, foeMarksOf, foeMarksShown, drawFoeMarks, foeMarksSeenAdd, foeMarksSeenReset, pullBuild, tickHitCastPassives, vulnerableUntil } from '../src/hit-cast-passives.ts';
import { PLAGUE_GAS, layMine, explodeMine, tickPlagueMines, plagued, plagueLeft } from '../src/plague-mines.ts';
import { CRIPPLE, applyCripple, tickCripple, crippleStacks } from '../src/cripple.ts';
import { DEFAULT_SETTINGS, normalizeSettings, serializeSave } from '../src/persistence.ts';
import { createLabFixture } from '../src/proving-ground-labs.ts';
import { render } from '../src/renderer.ts';
import * as CV from '../src/close-view.ts';

const kinds = (row = FOE_MARK_ROW) => Array.from(row.kind.slice(0, row.n), (k) => FOE_MARKS.order[k]);
// A flat dungeon with the Lattice's Tempo and Arcane Edge learned; foes that stand still and never die.
function arena(foes = [[12, 10]]) {
  const s: any = freshSave(); s.seed = 'FOE-MARKS'; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s);
  s.lattice.extra.passive = 3; s.lattice.passives = ['field:tempo']; s.constellation.mods['arcane-edge'] = true;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: 100, stamina: 0, invulnerableUntil: 1e15 }); s.maxHp = 100; s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([x, y], i) => Object.assign(createCombatant('rootBrute', x, y), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, damage: 0, cooldown: 99, speedMultiplier: 1e-6, meleePatterns: [] }));
  return { s, g, e: g.enemies[0] };
}
const tempo = (g: any, e: any, t: number) => { for (let i = 0; i < TEMPO.hits; i++) g.landHit(e, 10, t + i * 100, 'melee'); return vulnerableUntil(e); };
const dusk = (g: any, e: any, t: number) => { g.save.equippedSpell = 'grave-sun'; g.passiveCast(t); g.landHit(e, 10, t + 100, 'melee'); };
const gas = (g: any, t: number) => { const m = layMine(g, t, { x: 1, y: 0 }, 1, 0); explodeMine(g, m, t); tickPlagueMines(g, .02, t + 20); };
// A canvas context that logs every call (name and numeric arguments) and the styles it fills with; no allocation of its own per call.
function logCtx() {
  const ops: string[] = [], fills: string[] = [];
  const ctx: any = new Proxy({ canvas: { width: 390, height: 844 }, globalAlpha: 1, fillStyle: '', strokeStyle: '', measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}),
    fill() { fills.push(String(ctx.fillStyle)); ops.push(`fill ${ctx.fillStyle}`); }, fillRect() { fills.push(String(ctx.fillStyle)); } },
  { get: (o: any, k: any) => k in o ? o[k] : (...a: any[]) => { ops.push(`${String(k)} ${a.map((v) => typeof v === 'number' ? v.toFixed(3) : v).join(',')}`); }, set: (o: any, k: any, v: any) => { o[k] = v; return true; } });
  return { ctx, ops, fills };
}

test('the marks are data: five kinds in order, a cap of four, a colour and a shape each', () => {
  assert.deepEqual([...FOE_MARKS.order], ['tempo', 'gas', 'encumbered', 'dusk', 'cripple']);
  assert.equal(FOE_MARKS.cap, 4);
  const colours = FOE_MARKS.order.map((id) => (FOE_MARKS as any)[id].color); assert.equal(new Set(colours).size, 5, 'each its own colour');
  for (const V of [FOE_MARKS.std, FOE_MARKS.close]) assert.ok(V.min >= 5 && V.max <= 10 && V.min < V.max && V.size > 0 && V.size < .25, 'small, readable on a phone');
  assert.equal(FOE_MARK_ROW.kind.length, FOE_MARKS.order.length); assert.equal(FOE_MARK_ROW.left.length, FOE_MARKS.order.length);
  // each kind draws a different shape: the op sequences (calls, not colours) differ pairwise
  const shapes = FOE_MARKS.order.map((_, k) => { const L = logCtx(); FOE_MARK_ROW.n = 1; FOE_MARK_ROW.kind[0] = k; FOE_MARK_ROW.left[0] = .5; FOE_MARK_ROW.count = 3; drawFoeMarks(L.ctx, FOE_MARK_ROW, 50, 50, 7, 0, true); return L.ops.filter((o) => !o.startsWith('fill ')).map((o) => o.split(' ')[0]).join('|'); });
  assert.equal(new Set(shapes).size, 5, 'shape, not only colour');
});

test('Tempo: its icon shows exactly while the window is open, its ring running down', () => {
  const { g, e } = arena(); assert.equal(foeMarksOf(e, 1000), 0, 'unmarked: nothing');
  const until = tempo(g, e, 1000); assert.ok(until > 1000);
  const opened = until - TEMPO.vulnMs;
  assert.equal(foeMarksOf(e, opened + 1), 1); assert.deepEqual(kinds(), ['tempo']); assert.ok(FOE_MARK_ROW.left[0] > .99);
  foeMarksOf(e, opened + TEMPO.vulnMs / 2); assert.ok(Math.abs(FOE_MARK_ROW.left[0] - .5) < 1e-3, 'half its time: half its ring');
  assert.equal(foeMarksOf(e, until - 1), 1); assert.equal(foeMarksOf(e, until), 0, 'the window closed: gone'); assert.equal(foeMarksOf(e, until + 5000), 0);
});

test('Arcane Edge\'s Dusk weaken: its icon while the foe is weakened, then gone', () => {
  const { g, e } = arena(); dusk(g, e, 1000);
  assert.deepEqual((foeMarksOf(e, 1200), kinds()), ['dusk']);
  assert.equal(foeMarksOf(e, 1100 + ARCANE_EDGE.dusk.ms - 1), 1); assert.equal(foeMarksOf(e, 1100 + ARCANE_EDGE.dusk.ms), 0);
});

test('Encumbered: its icon for its ten seconds, then gone', () => {
  const { g, e } = arena(); assert.equal(pullBuild(g, e, 1e9, 1000), true);
  assert.deepEqual((foeMarksOf(e, 1000), kinds()), ['encumbered']); assert.ok(FOE_MARK_ROW.left[0] > .99);
  let t = 1000; for (let i = 0; i < ENCUMBERED.durationMs / 50 - 2; i++) { tickHitCastPassives(g, .05, (t += 50)); }
  assert.equal(foeMarksOf(e, t), 1, 'still Encumbered'); assert.ok(FOE_MARK_ROW.left[0] < .02);
  for (let i = 0; i < 4; i++) tickHitCastPassives(g, .05, (t += 50));
  assert.equal(foeMarksOf(e, t), 0, 'its time ran out: gone');
});

test('Plague Mines\' gas: its icon while the foe stands in gas and its linger after, then gone', () => {
  const { g, e } = arena([[11, 10]]); g.plagueMines = null;
  gas(g, 1000); assert.ok(plagued(e, 1020)); assert.deepEqual((foeMarksOf(e, 1020, FOE_MARK_ROW, false), kinds()), ['gas'], 'the nova\'s Cripple aside'); assert.ok(FOE_MARK_ROW.left[0] > .95, 'in the gas: its ring full');
  e.x = 25; tickPlagueMines(g, .02, 1040); const left = plagueLeft(e, 1040); assert.ok(left > 0 && left <= PLAGUE_GAS.linger);
  assert.equal(foeMarksOf(e, 1040 + left * 1000 - 1, FOE_MARK_ROW, false), 1); assert.equal(foeMarksOf(e, 1040 + left * 1000 + 1, FOE_MARK_ROW, false), 0, 'out of the gas past its linger: gone');
});

test('Cripple: a stack count pip (Close View\'s row); Standard View leaves it to its badge beside the foe', () => {
  const { e } = arena(); applyCripple(e, 3, 1);
  assert.deepEqual((foeMarksOf(e, 1000, FOE_MARK_ROW, true), kinds()), ['cripple']); assert.equal(FOE_MARK_ROW.count, 3);
  assert.equal(foeMarksOf(e, 1000, FOE_MARK_ROW, false), 0, 'Standard View: not in the row');
  applyCripple(e, 20, 1); foeMarksOf(e, 1000); assert.equal(FOE_MARK_ROW.count, crippleStacks(e)); assert.ok(FOE_MARK_ROW.count <= CRIPPLE.stacks.ordinary);
  { const L = logCtx(); drawFoeMarks(L.ctx, FOE_MARK_ROW, 40, 40, 7, 0, false); assert.ok(L.ops.some((o) => o.startsWith(`fillText ${FOE_MARK_ROW.count},`)), 'its count drawn'); }
  for (let i = 0; i < 400 && crippleStacks(e) > 0; i++) tickCripple(e, .05);
  assert.equal(foeMarksOf(e, 1000), 0, 'its stacks fell: gone');
});

test('order and cap: every mark at once shows the first four in order; the last gives way', () => {
  const { g, e } = arena([[11, 10]]); g.plagueMines = null;
  const until = tempo(g, e, 1000); dusk(g, e, 1500); pullBuild(g, e, 1e9, 1600); applyCripple(e, 2, 1); gas(g, 1650);
  const now = 1700; assert.ok(until > now);
  assert.equal(foeMarksOf(e, now), FOE_MARKS.cap); assert.deepEqual(kinds(), ['tempo', 'gas', 'encumbered', 'dusk'], 'Cripple gives way');
  assert.equal(foeMarksOf(e, now, FOE_MARK_ROW, false), 4);
  // Tempo closes: Cripple takes the fourth place
  assert.ok(until + 1 < 1600 + ARCANE_EDGE.dusk.ms, 'Dusk still holds when Tempo closes');
  assert.deepEqual((foeMarksOf(e, until + 1), kinds()), ['encumbered', 'dusk', 'cripple'], 'Tempo and the gas gone: Cripple has its place');
  // the row's icons are laid side by side, centred, never more than the cap
  FOE_MARK_ROW.n = 4; for (let i = 0; i < 4; i++) { FOE_MARK_ROW.kind[i] = i; FOE_MARK_ROW.left[i] = 1; }
  const L = logCtx(); drawFoeMarks(L.ctx, FOE_MARK_ROW, 100, 60, 6, 0, true);
  const discs = L.ops.filter((o) => o.startsWith('arc ') && o.endsWith(',6.000,0.000,6.283')).map((o) => Number(o.split(' ')[1].split(',')[0]));
  assert.equal(discs.length, 4); assert.ok(Math.abs((discs[0] + discs[3]) / 2 - 100) < 1e-6, 'centred'); assert.ok(discs.every((x, i) => !i || x > discs[i - 1] + 12), 'side by side, never overlapping');
});

test('reduced motion: the icons are still (the same drawing at any moment); otherwise the metronome ticks', () => {
  FOE_MARK_ROW.n = 4; for (let i = 0; i < 4; i++) { FOE_MARK_ROW.kind[i] = i; FOE_MARK_ROW.left[i] = .6; }
  const draw = (t: number, still: boolean) => { const L = logCtx(); drawFoeMarks(L.ctx, FOE_MARK_ROW, 80, 80, 7, t, still); return L.ops.join('\n'); };
  assert.equal(draw(0, true), draw(.37, true), 'still'); assert.equal(draw(1.13, true), draw(9.9, true));
  assert.notEqual(draw(0, false), draw(.12, false), 'the needle ticks');
  const { g } = arena(); g.presentation = { reduceMotion: true }; assert.equal(foeMarksShown(g), true);
});

test('bounded: one row record and a fixed seen list, no growth over a long run', () => {
  const { g } = arena(Array.from({ length: 40 }, (_, i) => [2 + (i % 20), 2 + Math.floor(i / 20)]));
  for (const e of g.enemies) { pullBuild(g, e, 1e9, 1000); applyCripple(e, 1 + (e.x % 9), 1); }
  const row = FOE_MARK_ROW, kind = row.kind, left = row.left, seen = FOE_MARK_SEEN.foes, cap = seen.length;
  const ctx = { save() {}, restore() {}, beginPath() {}, arc() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {}, closePath() {}, quadraticCurveTo() {}, fillText() {}, set fillStyle(_: any) {}, set strokeStyle(_: any) {}, set lineWidth(_: any) {}, set lineCap(_: any) {}, set lineJoin(_: any) {}, set font(_: any) {}, set textAlign(_: any) {}, set textBaseline(_: any) {} };
  const run = (frames: number) => { for (let f = 0; f < frames; f++) { foeMarksSeenReset(); for (const e of g.enemies) if (foeMarksOf(e, 1000 + f, row, true)) { foeMarksSeenAdd(e); drawFoeMarks(ctx, row, e.x * 40, e.y * 40, 6 + (f % 3), f / 60, false); } } };
  // a real collection before each reading, so the figure is what is kept, not garbage waiting (CI read 28.8 MB of uncollected garbage)
  setFlagsFromString('--expose-gc'); const gc = runInNewContext('gc') as () => void;
  run(500); gc(); gc(); const h0 = process.memoryUsage().heapUsed; run(5000); gc(); gc(); const h1 = process.memoryUsage().heapUsed;
  assert.equal(row.kind, kind); assert.equal(row.left, left); assert.equal(FOE_MARK_SEEN.foes, seen); assert.equal(seen.length, cap, 'the seen list never grows');
  assert.equal(FOE_MARK_SEEN.n, cap, `40 marked foes: at most ${cap} noted`); assert.ok(row.n <= FOE_MARKS.cap);
  assert.ok(h1 - h0 < 16 * 1024 * 1024, `no growth to speak of (${((h1 - h0) / 1048576).toFixed(1)} MB over 5000 frames of 40 foes)`);
  foeMarksSeenReset(); assert.equal(FOE_MARK_SEEN.n, 0); assert.ok(seen.every((q) => q === null), 'emptied: no foe kept');
});

test('never saved: the marks add nothing to a foe\'s or the journey\'s saved data; the setting is on unless turned off', () => {
  const { s, g, e } = arena([[11, 10]]); g.plagueMines = null;
  tempo(g, e, 1000); dusk(g, e, 1500); pullBuild(g, e, 1e9, 1600); gas(g, 1650);
  const json = JSON.stringify(e); assert.ok(foeMarksOf(e, 1700) >= 3);
  const L = logCtx(); drawFoeMarks(L.ctx, FOE_MARK_ROW, 0, 0, 6, 0, false); foeMarksSeenAdd(e);
  assert.equal(JSON.stringify(e), json, 'reading and drawing them changes nothing on the foe');
  assert.ok(!/foeMark|FOE_MARK|vuln|"weak"|"enc"/.test(json), 'the marks themselves are hidden runtime records, never in a foe\'s data');
  assert.ok(!/foeMark|FOE_MARK/.test(serializeSave(s)), 'nothing in the save'); foeMarksSeenReset();
  assert.equal(DEFAULT_SETTINGS.foeMarks, true); assert.equal(normalizeSettings({}).foeMarks, true); assert.equal(normalizeSettings({ foeMarks: false }).foeMarks, false);
  assert.equal(foeMarksShown({ presentation: { foeMarks: false } }), false); assert.equal(foeMarksShown({}), true);
});

test('both views call the drawer: the source', () => {
  const R = readFileSync(new URL('../src/renderer.ts', import.meta.url), 'utf8'), V = readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8'), M = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  assert.match(R, /drawFoeMarks\(ctx, FOE_MARK_ROW, \(e\.x \+ \.5\) \* s, foeMarkY\(e, s, crystalLift\)/, 'Standard View: over the health bar');
  assert.match(R, /function foeMarkY\(e, s, crystalLift\) \{ const M = FOE_MARKS\.std, bar = foeBarY\(e, crystalLift\) \* s - M\.lift; return foeLabelled\(e\)/, 'over a named foe\'s label');
  assert.match(R, /if \(markCapture\) foeMarksSeenAdd\(e\)/, 'Close View\'s capture notes the marked foes in sight');
  assert.match(V, /lockBrackets\(ctx, g, now\);\n  foeMarksOverlay\(ctx, g, now\);/, 'Close View: over its scene, beside the lock brackets');
  assert.match(V, /function foeMarksOverlay[\s\S]{0,1400}drawFoeMarks\(ctx, FOE_MARK_ROW, x, y, R, clock \/ 1000, still\)/);
  assert.match(M, /settingRow\("Status markers[^"]*",toggleSetting\("foeMarks"\)\)/, 'Options → Accessibility');
});

// The real renderer, both views, on the Proving Ground's Close View lab (the 2D Close View path)
const W = 390, H = 844; let T = 900000;
const plain = () => ({ width: W, height: H, getContext: () => logCtx().ctx });
function room() {
  const g: any = createLabFixture({ lab: 'close-view', scenario: 'heart', now: 1000 }).game, w = g.map.width, h = g.map.height, open = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && !g.map.tiles[y * w + x].blocked;
  let best: any = null; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0; while (r < 5) { let ok = true; for (let dy = -r - 1; dy <= r + 1 && ok; dy++) for (let dx = -r - 1; dx <= r + 1 && ok; dx++) ok = open(x + dx, y + dy); if (!ok) break; r++; } if (!best || r > best.r) best = { x, y, r }; }
  const proto = g.enemies.find((e: any) => !e.dead) || g.enemies[0]; for (const e of g.enemies) e.dead = true;
  const e = { ...proto, id: 'marked', x: best.x + 2, y: best.y, dead: false, hidden: false, ambient: false, aggro: false, hp: 40, maxHp: 50, worldBeast: undefined, passingBeast: undefined, retreating: false };
  g.enemies.push(e); g.player.x = best.x; g.player.y = best.y; g.player.hp = g.player.maxHp = 1e6; g.save.closeViewAutoFollow = false; g.save.closeViewPreset = 'standard';
  return { g, e };
}
const C = CV.CLOSE_VIEW, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const face = (yaw: number) => CV.closeViewPan(wrap(yaw - CV.closeViewCamera().yaw) / C.crescent.yaw, -CV.closeViewCamera().pitchUser / C.crescent.pitch, T - 10000);
const frame = (g: any, n = 1) => { let c: any; for (let i = 0; i < n; i++) { const L = logCtx(); render(L.ctx, g, W, H, (T += 16)); c = L; } return c; };

test('both views draw them: Standard View over the bar, Close View over the head; none when unmarked or turned off', () => {
  CV.setCloseViewCanvasFactory(plain);
  try {
    const { g, e } = room(), BLUE = FOE_MARKS.encumbered.color;
    g.save.closeView = false; assert.ok(!frame(g, 2).fills.includes(BLUE), 'Standard View, unmarked: no icon');
    pullBuild(g, e, 1e9, T); assert.ok(frame(g, 2).fills.includes(BLUE), 'Standard View: the Encumbered weight over the bar');
    g.presentation = { ...(g.presentation || {}), foeMarks: false }; assert.ok(!frame(g, 2).fills.includes(BLUE), 'turned off: none'); g.presentation.foeMarks = true;
    CV.resetCloseViewCamera(); g.save.closeView = true; frame(g, 2); face(0); frame(g, 4); face(0);
    const L = frame(g, 2); assert.equal(CV.closeViewShowing(g), true, 'Close View draws');
    assert.ok(FOE_MARK_SEEN.n >= 1 && FOE_MARK_SEEN.foes.includes(e), 'the capture noted it'); assert.ok(L.fills.includes(BLUE), 'Close View: the weight over its head');
    e.dead = true; const D = frame(g, 2); assert.ok(!FOE_MARK_SEEN.foes.includes(e), 'dead: not noted'); assert.ok(!D.fills.includes(BLUE));
  } finally { CV.setCloseViewCanvasFactory(() => ({ width: 1, height: 1, getContext: () => logCtx().ctx })); }
});
