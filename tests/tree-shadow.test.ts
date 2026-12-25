// TREE_SHADOW (Tim, 2026-12-25, r1434: "have the shadow show where you are... If you're on top of a platform, that's where your
// shadow should land... similar to how we do on the platforms for the skyways"). The standard view draws the Wayfarer's shadow on
// the surface under her feet on a great tree's map: a canopy deck at or under her drawn height, the climb's wood, else the ground.
// Found on the way: a jump from a canopy deck was drawn (and the camera centred) at the ground's height under the deck for the whole
// jump, and a fall off a deck was drawn at the ground's scale (half her height), so both views of the jump popped. Fixtures are seeds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { CANOPY_LIFT, LIFT_PER_LEVEL, liftAt } from '../src/landscape.ts';
import { wonderAt } from '../src/wonders.ts';
import { roofDeckIndex } from '../src/roof-decks.ts';
import { dungeonHistory } from '../src/interactions.ts';
import { GROVE_ASCENT } from '../src/grove-ascent.ts';
import { render, hudLevelOf, treeShadowSurface, treeShadowMap, canopyDeckLift, TREE_SHADOW, TREE_SHADOW_LAST } from '../src/renderer.ts';

const W = 32, HZ = 60, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ctx2d = () => new Proxy({ canvas: { width: 390, height: 844 }, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) } as any,
  { get: (t: any, k: any) => k in t ? t[k] : () => {}, set: (t: any, k: any, v: any) => { t[k] = v; return true; } });
const loadAt = (seed: string, x: number, y: number) => { const s: any = freshSave(); s.seed = seed; s.maxHp = 400; s.hp = 400; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); g.enemies = []; return g; };
let found: any = null;
const tree = () => { if (found) return found;
  for (let y = 14; y < 120 && !found; y++) for (let x = 14; x < 120 && !found; x++) { if (!wonderAt('CLIMB18', x, y, 'tree')) continue; const g = loadAt('CLIMB18', x, y); if (g.map.canopyDecks?.length) found = { seed: 'CLIMB18', x, y }; }
  assert.ok(found, 'a tree with a canopy layer'); return found; };
// A deck cell with open ground (no deck, no wood, not blocked) two steps beyond it on one side, and a deck cell beside it inward.
function openEdge(g: any) { const X = roofDeckIndex(g.map), lv = new Map<number, any>(); for (const d of X.decks) if (d.canopy && !d.land) for (const i of d.cells) if (!lv.has(i)) lv.set(i, d);
  for (const [i, d] of lv) for (const [dx, dy] of N4) { const x = i % W, y = Math.floor(i / W); let ok = true;
    for (let k = 1; k <= 3 && ok; k++) { const tx = x + dx * k, ty = y + dy * k, t = g.map.tiles[ty * W + tx]; ok = tx >= 0 && ty >= 0 && tx < W && ty < W && !!t && !t.blocked && !t.canopy && !(t.elev > 0) && !lv.has(ty * W + tx); }
    const back = lv.get((y - dy) * W + x - dx); if (ok && back === d) return { i, d, dx, dy, x, y }; }
  return null; }
const frame = (g: any, c: any, t: number) => { TREE_SHADOW_LAST.frame = -1; render(c, g, 390, 844, t); return TREE_SHADOW_LAST.frame >= 0 ? { ...TREE_SHADOW_LAST } : null; };
const step = (g: any, t: number, sx: number, sy: number, jump = false) => { let j = jump; g.enemies = []; g.update(1 / HZ, { state: { x: sx, y: sy }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: () => false }, t); };

test('the surface under her: a deck at or under her height, else the climb\'s wood or the ground', () => {
  const { seed, x, y } = tree(), g = loadAt(seed, x, y), m = g.map, X = roofDeckIndex(m);
  const d = X.decks.find((q: any) => q.canopy && !q.land), i = d.cells[0], cx = i % W, cy = Math.floor(i / W), L = canopyDeckLift(d), ground = liftAt(m, W, cx, cy - .25);
  assert.equal(L, d.level * LIFT_PER_LEVEL * CANOPY_LIFT, 'a great tree\'s deck at the tree\'s drawn scale');
  assert.ok(L > ground + 1, 'the deck far over the ground');
  assert.equal(treeShadowSurface(m, W, cx, cy - .25, L), L, 'standing on it');
  assert.equal(treeShadowSurface(m, W, cx, cy - .25, L + 3), L, 'over it, falling or gliding');
  assert.equal(treeShadowSurface(m, W, cx, cy - .25, L - TREE_SHADOW.hold * .5), L, 'a step\'s ease under it');
  assert.equal(treeShadowSurface(m, W, cx, cy - .25, ground + .3), ground, 'on the ground under it: the ground');
  assert.equal(treeShadowSurface(m, W, cx, cy - .25, 0, d), L, 'the deck stood on, whatever the drawn height');
  const wood = m.tiles.find((t: any) => t.canopy && t.kind !== 'canopyTrunk' && t.elev > 3 && !X.cells[t.y * W + t.x]);
  assert.ok(wood, 'climb wood'); const wl = liftAt(m, W, wood.x, wood.y - .25);
  assert.ok(wl > 1); assert.equal(treeShadowSurface(m, W, wood.x, wood.y - .25, wl + .4), wl, 'the climb\'s wood');
  const open = m.tiles.find((t: any) => !t.canopy && !t.blocked && !X.cells[t.y * W + t.x]);
  assert.equal(treeShadowSurface(m, W, open.x, open.y - .25, 50), liftAt(m, W, open.x, open.y - .25), 'open ground: the ground, however high she is');
});

test('which maps take the tree shadow: a tree\'s section and a grove; not a skyway or a plain section', () => {
  const { seed, x, y } = tree(), g = loadAt(seed, x, y); assert.equal(treeShadowMap(g), true);
  assert.equal(treeShadowMap({ area: 'dungeon', map: { groveAscent: 1, canopy: { x0: 1 }, tiles: [] } }), true, 'a Grove Ascent');
  assert.equal(treeShadowMap({ area: 'dungeon', map: { canopy: { x0: 1 }, tiles: [] } }), false, 'another crossing');
  assert.equal(treeShadowMap({ area: 'overworld', map: { canopy: { x0: 1 }, skyDiscs: [{ x: 1, y: 1, r: 1, level: 2 }], tiles: [] } }), false, 'the skyway keeps its own (discLandingLevel)');
  assert.equal(treeShadowMap({ area: 'overworld', map: { tiles: [] } }), false, 'no tree, no deck');
});

test('standing on a deck, a jump off its edge and the fall: her height never drops to the ground mid-jump, the shadow is on the deck, then on the ground', () => {
  const { seed, x, y } = tree(), g = loadAt(seed, x, y), e = openEdge(g); assert.ok(e, 'an open deck edge');
  const L = canopyDeckLift(e.d), c = ctx2d(); let t = 5000;
  g.player.x = e.x - e.dx * .3; g.player.y = e.y - e.dy * .3 - .25; g.setRoofDeck(e.d); // on the edge cell, the deck behind her
  for (let k = 0; k < 3; k++) { step(g, t += 1000 / HZ, 0, 0); frame(g, c, t); }
  assert.ok(g.standingDeck(), 'on the deck');
  let s0 = frame(g, c, t)!; assert.ok(s0, 'a shadow standing on the deck'); assert.ok(Math.abs(s0.surface - L) < 1e-9 && Math.abs(s0.height - L) < 1e-9, `on the deck (${s0.surface}, ${s0.height} vs ${L})`);
  assert.equal(hudLevelOf(g, W), e.d.level);
  step(g, t += 1000 / HZ, e.dx, e.dy, true); let hopped = 0, onDeck = 0, onGround = 0, prev = frame(g, c, t)!.height, worst = 0, fell = false;
  for (let k = 0; k < HZ * 3 && g.player.hp > 0 && !(k > 2 && g.standingDeck()); k++) {
    step(g, t += 1000 / HZ, e.dx, e.dy); const f = frame(g, c, t); if (!f) continue;
    worst = Math.max(worst, Math.abs(f.height - prev)); prev = f.height;
    if (g.deckHop && g.canopyLaunch) { hopped++; assert.ok(f.height >= L - 1e-6, `drawn at the deck's height in the jump (${f.height.toFixed(2)} vs ${L.toFixed(2)})`); assert.equal(hudLevelOf(g, W), e.d.level, 'the HUD keeps the deck\'s level'); }
    const over = roofDeckIndex(g.map).cells[Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5)];
    if (over) { onDeck++; assert.ok(Math.abs(f.surface - L) < 1e-6 || f.surface > L, 'over the deck: on the deck'); }
    else { onGround++; assert.ok(f.surface < L - 1 && Math.abs(f.surface - f.ground) < 1e-6, `over open ground: on the ground (${f.surface.toFixed(2)})`); }
    if (g.fall) { fell = true; assert.ok(f.height <= L + 1 && f.height > f.surface - 1e-6, 'falling, over the ground'); if (g.fall.z < e.d.level - 4) break; }
  }
  assert.ok(hopped > 2, `a jump from the deck (${hopped} frames)`); assert.ok(onDeck > 0 && onGround > 0, `over the deck ${onDeck}, over the ground ${onGround}`); assert.ok(fell, 'off the edge into a fall');
  assert.equal(g.fall.scale, CANOPY_LIFT, 'the fall at the tree\'s scale');
  assert.ok(worst < .6, `no pop between frames from the deck to the fall (largest ${worst.toFixed(2)} tiles; the jump drew at the ground's height and the fall at half)`);
});

test('walking off a deck: the fall is drawn at the tree\'s scale from the deck\'s height', () => {
  const { seed, x, y } = tree(), g = loadAt(seed, x, y), e = openEdge(g), L = canopyDeckLift(e.d), c = ctx2d(); let t = 5000;
  g.player.x = e.x; g.player.y = e.y - .25; g.setRoofDeck(e.d); step(g, t += 1000 / HZ, 0, 0); let prev = frame(g, c, t)!.height, worst = 0;
  for (let k = 0; k < HZ * 2 && !g.fall; k++) { step(g, t += 1000 / HZ, e.dx, e.dy); const f = frame(g, c, t); if (f) { worst = Math.max(worst, Math.abs(f.height - prev)); prev = f.height; } }
  assert.ok(g.fall, 'off the edge'); assert.equal(g.fall.scale, CANOPY_LIFT);
  const f = frame(g, c, t)!; assert.ok(Math.abs(f.height - L) < .6, `begins at the deck's drawn height (${f.height.toFixed(2)} vs ${L.toFixed(2)})`); assert.ok(worst < .6, `no pop (${worst.toFixed(2)})`);
  assert.ok(f.surface < L - 1, 'its shadow on the ground below');
});

test('a jump from a deck saved mid-air resumes drawn at the deck\'s height, its shadow on the deck', () => {
  const { seed, x, y } = tree(), g = loadAt(seed, x, y), e = openEdge(g), L = canopyDeckLift(e.d), c = ctx2d(); let t = 5000;
  g.player.x = e.x - e.dx; g.player.y = e.y - e.dy - .25; g.setRoofDeck(e.d); step(g, t += 1000 / HZ, 0, 0);
  step(g, t += 1000 / HZ, -e.dx * .05, -e.dy * .05, true); step(g, t += 1000 / HZ, 0, 0); assert.ok(g.deckHop && g.canopyLaunch, 'in a jump from the deck');
  const before = frame(g, c, t)!, snap = JSON.parse(JSON.stringify(g.exportSnapshot(t)));
  const r: any = new Game(migrateSave(snap), t); r.enemies = []; assert.ok(r.deckHop && r.canopyLaunch, 'the jump restored');
  const after = frame(r, ctx2d(), t)!; assert.ok(after.height >= L - 1e-6, `resumed at the deck's height (${after.height.toFixed(2)})`);
  assert.ok(Math.abs(after.surface - before.surface) < 1e-6 && Math.abs(after.surface - L) < 1e-6, 'the shadow on the deck, before and after');
});

test('on the ground under a deck, a jump\'s shadow stays on the ground', () => {
  const { seed, x, y } = tree(), g = loadAt(seed, x, y), X = roofDeckIndex(g.map), c = ctx2d(); let t = 5000;
  const i = X.decks.filter((d: any) => d.canopy && !d.land).flatMap((d: any) => d.cells).find((j: number) => { const q = g.map.tiles[j]; return !q.blocked && !q.canopy && !(q.elev > 0) && N4.every(([dx, dy]) => { const n = g.map.tiles[j + dy * W + dx]; return n && !n.blocked && !n.canopy; }); });
  assert.ok(i != null, 'open ground under a deck'); g.player.x = i % W; g.player.y = Math.floor(i / W) - .25; step(g, t += 1000 / HZ, 0, 0);
  step(g, t += 1000 / HZ, 0, 0, true); let n = 0;
  for (let k = 0; k < 20; k++) { step(g, t += 1000 / HZ, 0, 0); const f = frame(g, c, t); if (!f) continue; n++; assert.ok(Math.abs(f.surface - f.ground) < 1e-6, 'the ground, not the deck overhead'); assert.ok(f.height < 2, 'low'); }
  assert.ok(n > 3, `the jump's shadow drawn (${n})`);
});

test('in a Grove Ascent: the shadow on the deck stood on, and a jump from it drawn at the deck\'s height', () => {
  const s: any = freshSave(); s.seed = 'SHADOW-GROVE'; s.maxHp = 400; const id = 'dungeon:SHADOW-GROVE:g1:5:7:dungeon-gate';
  const h: any = dungeonHistory(s, id); h.groveAscent = GROVE_ASCENT.version; h.groveDir = 'ascent'; h.generatorVersion = 5;
  const g: any = new Game(s, 0); g.rx = 5; g.ry = 7; g.loadArea('overworld', false);
  s.session.dungeonReturn = { rx: 5, ry: 7, x: 16, y: 16 }; s.session.activeDungeonId = id; g.loadArea('dungeon'); g.enemies = [];
  assert.ok(g.map.groveAscent, 'a grove'); assert.equal(treeShadowMap(g), true);
  const X = roofDeckIndex(g.map), c = ctx2d(); let tried = 0, hops = 0;
  for (const d of X.decks.filter((q: any) => q.canopy && !q.land)) for (const i of d.cells) for (const [dx, dy] of N4) { if (hops >= 3 || tried > 60) break; tried++;
    const L = canopyDeckLift(d); let t = 5000; g.fall = null; g.glide = null; g.jumpUntil = 0; g.deckHop = false; g.skyAir = null; g.player.hp = 400;
    g.player.x = i % W; g.player.y = Math.floor(i / W) - .25; g.setRoofDeck(d); step(g, t += 1000 / HZ, 0, 0); if (!g.standingDeck()) continue;
    const f0 = frame(g, c, t)!; assert.ok(Math.abs(f0.surface - L) < 1e-9, 'on the deck: its shadow on it');
    step(g, t += 1000 / HZ, dx, dy, true); if (!(g.deckHop && g.canopyLaunch)) continue; hops++;
    for (let k = 0; k < 8 && g.deckHop; k++) { const f = frame(g, c, t)!; assert.ok(f.height >= L - 1e-6, `drawn at the deck's height (${f.height.toFixed(2)} vs ${L.toFixed(2)})`); step(g, t += 1000 / HZ, dx, dy); }
  }
  assert.ok(hops >= 1, `a jump from a grove's deck (${hops})`);
});
