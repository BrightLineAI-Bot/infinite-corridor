// Bigger, layered canopies (Tim, 2026-12-23: "the canopies can have longer, larger floors or different features... depending on how
// large they are"). From landscape 41 (trees.ts TREES_V25) a great tree's crown deck and limbs grow with its height and girth, and the
// biggest trees grow upper floors over and beside the crown deck, reached by a stair: two layer cells on one tile at levels apart, the
// ways over and under one another. roof-decks.ts keeps every deck of a tile (`stack`) and picks one by height; every footing rule reads
// the tier at her height.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, CANOPY_LAYER } from '../src/game.ts';
import { LANDSCAPE_VERSION, fallDamage } from '../src/landscape.ts';
import { TREES_V24, TREES_V25, mendCanopyLayer } from '../src/trees.ts';
import { wonderAt } from '../src/wonders.ts';
import { roofDeckIndex, roofDeckAt, roofDecksOfTile } from '../src/roof-decks.ts';
import { ASCENDANCY, saplingHere } from '../src/ascendancy.ts';
import { outdoorRelief, outdoorMesh, outdoorSky, outdoorRoofZ, outdoorTreeDressQuality, greatTreeDressBound, OUTDOOR, OUTDOOR_FLOATS } from '../src/close-view-outdoor.ts';
import { render, hudLevelOf, CANOPY_LAYER_DRAW } from '../src/renderer.ts';

const W = 32, HZ = 30, K = OUTDOOR.terrain.canopyLevel, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], T = TREES_V25.tiers;
// ground first seen at landscape 41 (the tiers' own version; 42 adds groves, swept on its own in great-tree-groves.test.ts)
const loadAt = (seed: string, x: number, y: number, pin = 41) => { const s: any = freshSave(); s.seed = seed; s.maxHp = 400; if (pin) s.atlas = { [`${x},${y}`]: { landscapeVersion: pin } }; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); g.enemies = []; g.map.enemySpawns = []; g.player.hp = g.player.maxHp = g.save.maxHp; return g; };
const fp = (m: any) => createHash('sha256').update(JSON.stringify([m.canopy, m.canopyDecks || null, m.canopyPaths || null, m.tiles.filter((t: any) => t.canopy).map((t: any) => [t.x, t.y, t.kind, t.elev, t.slope, t.leaves, t.pad, t.walk, t.bridge])])).digest('hex').slice(0, 16);
const drive = (g: any, t0 = 5000) => { let t = t0; return { go(sx: number, sy: number, n = 1, jump = false) { for (let i = 0; i < n; i++) { let j = jump && i === 0; g.enemies = []; g.update(1 / HZ, { state: { x: sx, y: sy }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: () => false }, t += 1000 / HZ); } }, now: () => t }; };
const tileNow = (g: any) => Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5);
function stepTo(g: any, d: any, j: number) { const tx = j % W, ty = Math.floor(j / W); for (let k = 0; k < HZ * 2 && tileNow(g) !== j; k++) { const ex = tx - g.player.x, ey = ty - .25 - g.player.y, l = Math.hypot(ex, ey) || 1; d.go(ex / l, ey / l); }
  for (let k = 0; k < HZ && (Math.abs(g.player.x - tx) > .12 || Math.abs(g.player.y + .25 - ty) > .12); k++) { const ex = tx - g.player.x, ey = ty - .25 - g.player.y, l = Math.hypot(ex, ey); d.go(ex / Math.max(l, .4) * Math.min(1, l * 2), ey / Math.max(l, .4) * Math.min(1, l * 2)); } }
// the layer's cells as nodes tier × 1024 + tile, with their decks
const cellsOf = (m: any) => { const out = new Map<number, any>(); for (const d of roofDeckIndex(m).decks) if (d.canopy) for (const i of d.cells) out.set((d.tier || 0) * 1024 + i, d); return out; };
function route(m: any, from: number[], to: number) { const C = cellsOf(m), prev = new Map<number, number>(), q = [...from]; for (const k of from) prev.set(k, -1);
  for (let a = 0; a < q.length; a++) { const k = q[a]; if (k === to) { const out = []; for (let c = k; c >= 0; c = prev.get(c)!) out.unshift(c); return out; } const i = k % 1024, L = C.get(k).level, x = i % W, y = Math.floor(i / W);
    for (const [dx, dy] of N4) { if (x + dx < 0 || x + dx >= W) continue; const j = (y + dy) * W + x + dx; for (let t = 0; t < 4; t++) { const kj = t * 1024 + j; if (C.has(kj) && !prev.has(kj) && Math.abs(C.get(kj).level - L) <= 1) { prev.set(kj, k); q.push(kj); } } } }
  return null; }
const crownKeys = (m: any) => { const c = m.canopy, C = cellsOf(m), out: number[] = []; for (const [k, d] of C) { if (k >= 1024 || d.level !== c.top) continue; const x = k % W, y = Math.floor(k / W); if (N4.some(([dx, dy]) => m.tiles[(y + dy) * W + x + dx]?.kind === 'canopyTrunk' && m.tiles[(y + dy) * W + x + dx].elev === c.top)) out.push(k); } return out; };
let sample: any[] | null = null;
const trees = () => { if (sample) return sample; sample = [];
  for (const seed of ['CLIMB18', 'GROVE-3', 'SURVEY19', 'REV-X']) { let n = 0; for (let y = 14; y < 200 && n < 16; y++) for (let x = 14; x < 200 && n < 16; x++) { if (!wonderAt(seed, x, y, 'tree')) continue; const g = loadAt(seed, x, y); if (!g.map.canopyDecks?.length) continue; n++; sample.push({ seed, x, y, m: g.map }); } }
  return sample; };
const tiered = () => trees().filter((q) => q.m.canopyDecks.filter((d: any) => d.tier === 1).reduce((n: number, d: any) => n + d.cells.length, 0) >= T.min && roofDeckIndex(q.m).stack.size > 0); // a floor (one cut by a hut laid since keeps only what the crown reaches)
const stackedOf = (m: any) => { const X = roofDeckIndex(m); return [...X.stack.keys()]; };

test('the tables: landscape 41 grows tree version 25 (sized to the tree, upper tiers on the biggest); a rite raises and wakes it', () => {
  assert.equal(LANDSCAPE_VERSION, 43); assert.equal(TREES_V25.since, 41); assert.equal(TREES_V25.version, 25); assert.equal(TREES_V24.since, 40);
  assert.equal(ASCENDANCY.treeVersion, 27); assert.equal(ASCENDANCY.wake.version, 27);
  assert.ok(T.gap >= TREES_V24.clear && fallDamage(T.gap, 100) < 100 && T.per === 2 && T.from[0] < T.from[1] && TREES_V25.scale.maxScale > 1);
});

test('64 trees: decks grow with size, the biggest carry upper tiers over and beside the crown deck, stacked tiles two cells at levels apart', () => {
  const S = trees(); assert.ok(S.length >= 60, `${S.length} trees`); let small = [0, 0], big = [0, 0], stacked = 0;
  for (const { seed, x, y, m } of S) { const c = m.canopy, at = `${seed} ${x},${y}`; assert.equal(c.version, 25, at); const t0 = m.canopyDecks.filter((d: any) => !d.tier).reduce((n: number, d: any) => n + d.cells.length, 0);
    if (c.deck.size < 3) { small[0] += t0; small[1]++; } else if (c.deck.size >= T.from[0]) { big[0] += t0; big[1]++; }
    const X = roofDeckIndex(m); for (const [i, list] of X.stack) { stacked++; assert.ok(list.length <= T.per, `${at}: ${list.length} on a tile`); for (let k = 1; k < list.length; k++) assert.ok(list[k].level - list[k - 1].level >= TREES_V24.clear, `${at}: (${i % W},${Math.floor(i / W)}) ${list.map((d: any) => d.level)}`); } }
  assert.ok(big[1] >= 6 && small[1] >= 6, `${big[1]} big, ${small[1]} small`); assert.ok(big[0] / big[1] > small[0] / small[1] * 1.15, `a big tree's deck ${big[0] / big[1]}, a small one's ${small[0] / small[1]}`);
  const tt = tiered(); assert.ok(tt.length >= 6, `${tt.length} tiered`); assert.ok(stacked >= 80, `${stacked} stacked tiles`);
  for (const { seed, x, y, m } of tt) { const at = `${seed} ${x},${y}`; assert.ok(m.canopyPaths.some((p: any) => p.kind === 'stair' && p.tier), `${at}: a stair`); assert.ok(m.canopyDecks.filter((d: any) => d.tier === 1).reduce((n: number, d: any) => n + d.cells.length, 0) >= T.min, `${at}: a floor`);
    const t0 = new Map<number, number>(); for (const d of m.canopyDecks) if (!d.tier) for (const i of d.cells) t0.set(i, d.level); const crown = [...t0.values()].filter((l) => l >= m.canopy.top - 1).length;
    const over = m.canopyDecks.filter((d: any) => d.tier === 1).flatMap((d: any) => d.cells).filter((i: number) => t0.has(i)).length; assert.ok(over <= Math.floor(crown * T.share), `${at}: the floor covers ${over} of the crown deck's ${crown} cells`); }
});

test('the rules on every cell of every tier: within a tier a level a step; across tiers a level or `clear` apart; over wood `clear` up; all reached from the crown', () => {
  for (const { seed, x, y, m } of trees()) { const at = `${seed} ${x},${y}`, C = cellsOf(m);
    for (const [k, d] of C) { const i = k % 1024, t = Math.floor(k / 1024), cx = i % W, cy = Math.floor(i / W), L = d.level, tile = m.tiles[i];
      if (tile.canopy || (tile.elev || 0) > 0) assert.ok((tile.elev || 0) <= L - TREES_V24.clear, `${at}: over wood`);
      for (const [dx, dy] of N4) { const X = cx + dx, Y = cy + dy; if (X < 0 || X >= W || Y < 0 || Y >= W) continue; const j = Y * W + X;
        for (let u = 0; u < 4; u++) { const e = C.get(u * 1024 + j); if (!e) continue; const dl = Math.abs(e.level - L); if (u === t) assert.ok(dl <= 1, `${at}: (${cx},${cy})@${L} beside (${X},${Y})@${e.level}, tier ${t}`); else assert.ok(dl <= 1 || dl >= TREES_V24.clear, `${at}: (${cx},${cy})@${L} t${t} beside (${X},${Y})@${e.level} t${u}`); } } }
    const seen = new Set<number>(crownKeys(m)), q = [...seen]; for (let a = 0; a < q.length; a++) { const k = q[a], i = k % 1024, x0 = i % W, y0 = Math.floor(i / W), L = C.get(k).level; for (const [dx, dy] of N4) { if (x0 + dx < 0 || x0 + dx >= W) continue; const j = (y0 + dy) * W + x0 + dx; for (let u = 0; u < 4; u++) { const kj = u * 1024 + j; if (C.has(kj) && !seen.has(kj) && Math.abs(C.get(kj).level - L) <= 1) { seen.add(kj); q.push(kj); } } } }
    assert.equal(seen.size, C.size, `${at}: every cell of every tier reached from the crown`); }
});

test('the deck index picks a stacked tile\'s tier by height: at or under it, else the lowest; every deck of the tile listed', () => {
  const { m } = tiered()[0], X = roofDeckIndex(m), i = stackedOf(m)[0], [lo, hi] = roofDecksOfTile(m, i) as any[], fx = i % W + .5, fy = Math.floor(i / W) + .5;
  assert.ok(lo && hi && lo.level < hi.level); assert.equal(roofDeckAt(m, fx, fy), lo, 'no height: the lowest'); assert.equal(roofDeckAt(m, fx, fy, lo.level + 1), lo); assert.equal(roofDeckAt(m, fx, fy, hi.level), hi); assert.equal(roofDeckAt(m, fx, fy, Infinity), hi); assert.equal(roofDeckAt(m, fx, fy, lo.level - 5), lo, 'under both: the lowest');
  assert.ok(X.stack.size > 0);
});

test('under a tier: on the floor below, walking every way into and out of stacked tiles, and a jump there, never lands her on the tier above or drops her', () => {
  let walked = 0, jumps = 0;
  for (const { seed, x, y, m } of tiered().slice(0, 6)) { const C = cellsOf(m), st = new Set(stackedOf(m));
    for (const i of [...st].slice(0, 8)) { const lo = roofDecksOfTile(m, i)[0] as any, cx = i % W, cy = Math.floor(i / W);
      for (const [dx, dy] of N4) { const j = (cy + dy) * W + cx + dx, e = [...C.entries()].find(([k, d]) => k % 1024 === j && Math.abs(d.level - lo.level) <= 1); if (!e || cx + dx < 0 || cx + dx >= W) continue;
        const g = loadAt(seed, x, y); g.player.x = cx + dx; g.player.y = cy + dy - .25; g.setRoofDeck(roofDeckIndex(g.map).byId.get(e[1].id)); const d = drive(g); d.go(0, 0, 2);
        stepTo(g, d, i); d.go(0, 0, HZ / 3); const at = `${seed} ${x},${y}: into (${cx},${cy}) under ${roofDecksOfTile(m, i).map((q: any) => q.level)}`;
        assert.ok(!g.fall && !g.glide && g.player.hp === g.save.maxHp, `no fall: ${at}`); assert.equal(g.standingDeck()?.id, lo.id, `on the lower tier: ${at}`);
        stepTo(g, d, j); d.go(0, 0, HZ / 3); assert.ok(!g.fall && g.player.hp === g.save.maxHp, `back: ${at}`); assert.equal(g.standingDeck()?.level, e[1].level, `back on its cell: ${at}`); walked++;
        if (jumps < 12) { stepTo(g, d, i); d.go(0, 0, 3); d.go(0, 0, 1, true); d.go(0, 0, HZ * 2); assert.equal(g.standingDeck()?.id, lo.id, `a jump under the tier lands back below: ${at}`); assert.equal(g.player.hp, g.save.maxHp); jumps++; }
        break; } } }
  assert.ok(walked >= 20 && jumps >= 8, `${walked} walks, ${jumps} jumps under a tier`);
});

test('on a tier: every edge between its cells walked, a third of them, and a step down a level turned back after 0 to 10 frames: no fall or harm; never down to the floor below', () => {
  let steps = 0, backs = 0;
  for (const { seed, x, y, m } of tiered().slice(0, 6)) { const C = cellsOf(m);
    for (const [k, d] of C) { if (k < 1024) continue; const i = k % 1024, cx = i % W, cy = Math.floor(i / W);
      for (const [dx, dy] of N4) { const j = (cy + dy) * W + cx + dx, e = C.get(Math.floor(k / 1024) * 1024 + j); if (!e || cx + dx < 0 || cx + dx >= W || (steps++ % 3 && e.level === d.level)) continue;
        for (const back of e.level === d.level - 1 ? [0, 4, 10] : [-1]) { const g = loadAt(seed, x, y); g.player.x = cx; g.player.y = cy - .25; g.setRoofDeck(roofDeckIndex(g.map).byId.get(d.id)); const dr = drive(g); dr.go(0, 0, 1);
          for (let q = 0; q < HZ && tileNow(g) !== j; q++) dr.go(dx, dy); if (back >= 0) { dr.go(dx, dy, back); for (let q = 0; q < HZ && tileNow(g) !== i; q++) dr.go(-dx, -dy); backs++; } else dr.go(dx, dy, 4); dr.go(0, 0, HZ / 2);
          const at = `${seed} ${x},${y}: (${cx},${cy})@${d.level} -> (${cx + dx},${cy + dy})@${e.level} back ${back}`; assert.ok(!g.fall && !g.glide && g.player.hp === g.save.maxHp, at); assert.ok((g.standingDeck()?.tier || 0) >= 1 || g.standingDeck()?.level >= d.level - 1, `still up on the tier: ${at}`); } } } }
  assert.ok(steps >= 60 && backs >= 6, `${steps} edges, ${backs} step-backs`);
});

test('up the stair on foot from the crown to the upper floor and back, without a fall', () => {
  let walked = 0;
  for (const { seed, x, y, m } of tiered()) { if (walked >= 4) break; const C = cellsOf(m), target = [...C.entries()].find(([k, d]) => k >= 1024 && d.level === m.canopy.top + T.gap)?.[0]; if (target == null) continue;
    const r = route(m, crownKeys(m), target); assert.ok(r, `${seed} ${x},${y}: the floor reached from the crown`);
    const g = loadAt(seed, x, y); g.player.x = r![0] % 1024 % W; g.player.y = Math.floor(r![0] % 1024 / W) - .25; g.setRoofDeck(roofDeckIndex(g.map).byId.get(C.get(r![0]).id)); const d = drive(g); d.go(0, 0, 2);
    for (const k of r!.slice(1)) { stepTo(g, d, k % 1024); assert.ok(!g.fall && !g.glide && g.player.hp === g.save.maxHp, `${seed} ${x},${y}: no fall at (${k % 1024 % W},${Math.floor(k % 1024 / W)})`); assert.equal(g.standingDeck()?.id, C.get(k).id, `${seed} ${x},${y}: on its tier`); }
    assert.equal(roofDeckIndex(g.map).byId.get(g.standingDeck()?.id)?.tier, 1, 'up on the floor'); assert.equal(hudLevelOf(g, W), m.canopy.top + T.gap, 'the HUD names its level');
    for (const k of [...r!].reverse().slice(1)) { stepTo(g, d, k % 1024); assert.ok(!g.fall && g.player.hp === g.save.maxHp, `${seed} ${x},${y}: back down`); }
    assert.equal(g.standingDeck()?.level, m.canopy.top); walked++; }
  assert.ok(walked >= 3, `${walked} stairs walked`);
});

test('off a tier\'s edge over the floor below: a fall onto it, by the fall table; exact resume on either tier of a stacked tile', () => {
  const pick = (() => { for (const { seed, x, y, m } of tiered()) { const C = cellsOf(m); for (const [k, d] of C) { if (k < 1024) continue; const i = k % 1024, cx = i % W, cy = Math.floor(i / W);
    for (const [dx, dy] of N4) { const j = (cy + dy) * W + cx + dx, j2 = j + dy * W + dx; if (cx + 2 * dx < 0 || cx + 2 * dx >= W) continue; const below = C.get(j), b2 = C.get(j2); if (C.has(1024 + j) || C.has(2048 + j) || !below || !b2 || below.id !== b2.id || d.level - below.level < T.gap) continue; return { seed, x, y, d, cx, cy, dx, dy, below }; } } } return null; })();
  assert.ok(pick, 'a tier edge over the floor below'); const { seed, x, y, d, cx, cy, dx, dy, below } = pick!;
  const g = loadAt(seed, x, y); g.player.x = cx; g.player.y = cy - .25; g.setRoofDeck(roofDeckIndex(g.map).byId.get(d.id)); const dr = drive(g); dr.go(0, 0, 2);
  const snap = JSON.parse(JSON.stringify(g.exportSnapshot(dr.now()))); const r: any = new Game(migrateSave(snap), 20000); r.enemies = []; assert.equal(r.standingDeck()?.id, d.id, 'resumed on the upper tier'); drive(r, 20000).go(0, 0, 4); assert.equal(r.standingDeck()?.id, d.id);
  const hp0 = g.player.hp; for (let q = 0; q < HZ * 2 && !g.fall; q++) dr.go(dx, dy); assert.ok(g.fall, 'a fall'); for (let q = 0; q < HZ * 3 && g.fall; q++) dr.go(0, 0);
  assert.equal(g.standingDeck()?.id, below.id, 'caught by the floor below'); assert.equal(hp0 - g.player.hp, fallDamage(d.level - below.level, g.save.maxHp), 'the fall table'); assert.ok(g.player.hp > 0);
  // a stacked tile's lower tier, saved and resumed
  const { m } = tiered()[0], i = stackedOf(m)[0], lo = roofDecksOfTile(m, i)[0] as any, s0 = tiered()[0], h = loadAt(s0.seed, s0.x, s0.y); h.player.x = i % W; h.player.y = Math.floor(i / W) - .25; h.setRoofDeck(roofDeckIndex(h.map).byId.get(lo.id)); const hd = drive(h); hd.go(0, 0, 2);
  const r2: any = new Game(migrateSave(JSON.parse(JSON.stringify(h.exportSnapshot(hd.now())))), 20000); r2.enemies = []; assert.equal(r2.standingDeck()?.id, lo.id, 'resumed under the tier, on the lower one'); drive(r2, 20000).go(0, 0, 4); assert.equal(r2.standingDeck()?.id, lo.id);
  assert.equal(g.deckWallAt(i % W - .5, Math.floor(i / W) - .75 + .01, lo.level - 5), false, 'a glide passes under every tier');
});

// the upward faces of a mesh binned by tile, and the heights of the walked tops over (X, Y)
function walkedTops(a: any) { const bins = new Map<number, number[]>();
  for (let t = 0; t + 2 < a.verts; t += 3) { const o = t * OUTDOOR_FLOATS; if (a.data[o + 5] < .3) continue; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let k = 0; k < 3; k++) { const q = (t + k) * OUTDOOR_FLOATS; x0 = Math.min(x0, a.data[q]); x1 = Math.max(x1, a.data[q]); y0 = Math.min(y0, a.data[q + 1]); y1 = Math.max(y1, a.data[q + 1]); }
    for (let y = Math.floor(y0); y <= Math.floor(y1 - 1e-6); y++) for (let x = Math.floor(x0); x <= Math.floor(x1 - 1e-6); x++) { if (x < 0 || y < 0 || x >= W || y >= W) continue; const k = y * W + x; if (!bins.has(k)) bins.set(k, []); bins.get(k)!.push(t); } }
  return (X: number, Y: number) => { const out: number[] = []; for (const t of bins.get(Math.floor(Y) * W + Math.floor(X)) || []) { const P = [0, 1, 2].map((k) => { const q = (t + k) * OUTDOOR_FLOATS; return [a.data[q], a.data[q + 1], a.data[q + 2]]; });
      const d = (P[1][1] - P[2][1]) * (P[0][0] - P[2][0]) + (P[2][0] - P[1][0]) * (P[0][1] - P[2][1]); if (Math.abs(d) < 1e-9) continue; const l0 = ((P[1][1] - P[2][1]) * (X - P[2][0]) + (P[2][0] - P[1][0]) * (Y - P[2][1])) / d, l1 = ((P[2][1] - P[0][1]) * (X - P[2][0]) + (P[0][0] - P[2][0]) * (Y - P[2][1])) / d, l2 = 1 - l0 - l1;
      if (l0 < -1e-6 || l1 < -1e-6 || l2 < -1e-6) continue; out.push(l0 * P[0][2] + l1 * P[1][2] + l2 * P[2][2]); } return out; }; }
test('Close View: every cell of every tier has its walked top at its footing; a stacked tile both; within the budgets (worst full under 60k)', () => {
  const worst: any = {};
  try { for (const { seed, x, y, m } of tiered().slice(0, 5)) { const R = outdoorRelief(m), C = cellsOf(m);
    for (const q of ['low', 'balanced', 'full']) { outdoorTreeDressQuality(q); const a = outdoorMesh(m, outdoorSky(m), R); assert.ok(a.dressing <= greatTreeDressBound(m), `${q}: ${a.dressing}`); worst[q] = Math.max(worst[q] || 0, a.dressing);
      const tops = walkedTops(a);
      for (const [k, d] of C) { const i = k % 1024, px = i % W + .5, py = Math.floor(i / W) + .5, want = outdoorRoofZ(d, px, py, R); assert.ok(tops(px, py).some((z) => Math.abs(z - want) < .1), `${seed} ${x},${y} ${q}: a top on (${i % W},${Math.floor(i / W)}) tier ${d.tier || 0} at ${want.toFixed(2)}: ${tops(px, py).map((z) => z.toFixed(2))}`); } } } }
  finally { outdoorTreeDressQuality('balanced'); }
  assert.ok(worst.full < 60000, JSON.stringify(worst));
});

function ctx2d(log: any) { return new Proxy({ canvas: null as any, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) },
  { get: (o: any, k: any) => k in o ? o[k] : () => {}, set: (o: any, k: any, v: any) => { o[k] = v; if (k === 'globalAlpha') log.alpha.push(v); return true; } }); }
test('the standard view: on the floor below, the tier over her drawn faint; the HUD names the tier she stands on', () => {
  const s0 = tiered()[0], i = stackedOf(s0.m)[0], lo = roofDecksOfTile(s0.m, i)[0] as any, g = loadAt(s0.seed, s0.x, s0.y), log: any = { alpha: [] }, screen = ctx2d(log); screen.canvas = { width: 390, height: 844 };
  g.save.overworldCloseView = false; g.save.closeView = false; g.player.x = i % W; g.player.y = Math.floor(i / W) - .25; g.setRoofDeck(roofDeckIndex(g.map).byId.get(lo.id)); drive(g).go(0, 0, 2); let t = 90000; for (let k = 0; k < 2; k++) { render(screen, g, 390, 844, t); t += 33; }
  assert.ok(log.alpha.includes(CANOPY_LAYER_DRAW.above), 'the tier over her, faint'); assert.equal(hudLevelOf(g, W), lo.level);
});

test('older ground keeps its trees byte for byte: landscape 40 (fingerprints from main r1393), and the tiers go with the tree', () => {
  for (const [seed, x, y, hash] of [['CLIMB18', 75, 15, 'e1ef241397946b67'], ['CLIMB18', 80, 15, 'cda30ceecbdaeb95'], ['CLIMB18', 82, 18, '682903987255ea11'], ['GROVE-3', 142, 18, '8853e1fe2ebd5e69'], ['SURVEY19', 183, 18, 'a2599c0c99d766aa']] as const) {
    const m = loadAt(seed, x, y, 40).map; assert.equal(m.canopy.version, 24); assert.ok(!m.canopyDecks.some((d: any) => d.tier)); assert.equal(fp(m), hash, `${seed} ${x},${y} at 40`); }
  for (const { seed, x, y, m } of tiered().slice(0, 4)) assert.equal(fp(loadAt(seed, x, y).map), fp(m), `${seed} ${x},${y}: the same every load`);
  const { seed, x, y } = tiered()[0], m = loadAt(seed, x, y).map; delete m.canopy; assert.equal(mendCanopyLayer(m), true); assert.ok(!m.canopyDecks && !m.canopyPaths);
});

const riteSpot = (() => { let spot: any = null; return () => { for (let x = 4; x < 80 && !spot; x++) for (let y = -30; y < 30 && !spot; y++) if (saplingHere('RITE1', x, y)) { const g = loadAt('RITE1', x, y, 0); if (g.map.objects.some((q: any) => q.kind === 'saplingDais')) spot = [x, y]; } return spot; }; })();
test('a rite\'s tree at 24 is offered the wake once more, to the newest (27: features up top); at 27 no roots', () => {
  const [x, y] = riteSpot(), make = (rec: any) => { const s: any = freshSave(); s.seed = 'RITE1'; s.ascendancy = { [`${x},${y}`]: rec }; const g: any = new Game(migrateSave(s), 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); g.enemies = []; return g; };
  const old = make({ tries: 1, done: true, risen: true, bloom: false, tree: 24 }); assert.equal(old.map.canopy.version, 24); const roots = old.map.objects.find((o: any) => o.kind === 'crownRoots'); assert.ok(roots);
  old.player.x = roots.x; old.player.y = roots.y; assert.ok(old.interact('wake', roots.id).ok); assert.equal(old.save.ascendancy[`${x},${y}`].tree, 27); assert.equal(old.map.canopy.version, 27);
  assert.ok(!make({ tries: 1, done: true, risen: true, bloom: false, tree: 27 }).map.objects.some((o: any) => o.kind === 'crownRoots'));
  void CANOPY_LAYER;
});

// Close View under an upper tier (Tim's sheet review, 2026-12-23: from under the floor "nothing of the tree" showed): the orbit's eye
// stays under the tier over her, never above it, and over her head.
import { CLOSE_VIEW_HOOKS, closeViewCamera, closeViewShowing, resetCloseViewCamera, setCloseViewCanvasFactory, CANOPY_CEILING } from '../src/close-view.ts';
import { resetCloseViewGL } from '../src/close-view-gl.ts';
class StubGL { constructor() { let next = 1; const c = new Map(); return new Proxy(this, { get: (o: any, k: any) => { if (k in o) return o[k]; if (typeof k === 'string' && /^[A-Z][A-Z0-9_]+$/.test(k)) { if (!c.has(k)) c.set(k, next++); return c.get(k); } return () => {}; } }); }
  isContextLost() { return false; } getError() { return (this as any).NO_ERROR; } getExtension() { return null; } createShader() { return {}; } getShaderParameter() { return true; }
  createProgram() { return {}; } getProgramParameter(_p: any, k: any) { return k === (this as any).ACTIVE_UNIFORMS || k === (this as any).ACTIVE_ATTRIBUTES ? 0 : true; } createBuffer() { return {}; } createVertexArray() { return {}; } createTexture() { return {}; } }
function withGPU(run: () => void) {
  const prev = (globalThis as any).WebGL2RenderingContext, gl: any = new StubGL(); let made = 0; (globalThis as any).WebGL2RenderingContext = StubGL; const c2 = () => ctx2d({ alpha: [] });
  setCloseViewCanvasFactory(() => { if (++made === 1) return { width: 390, height: 844, getContext: () => c2() }; return { width: 390, height: 844, addEventListener() {}, getContext: (k: string) => k === 'webgl2' ? gl : c2() }; });
  CLOSE_VIEW_HOOKS.gl = true; resetCloseViewGL(); resetCloseViewCamera();
  try { run(); } finally { CLOSE_VIEW_HOOKS.gl = null; resetCloseViewGL(); resetCloseViewCamera(); setCloseViewCanvasFactory(null); if (prev === undefined) delete (globalThis as any).WebGL2RenderingContext; else (globalThis as any).WebGL2RenderingContext = prev; }
}
test('Close View under an upper tier: the orbit\'s eye stays under the tier over her and over her head; on the tier it is free again', () => withGPU(() => {
  let checked = 0;
  for (const s0 of tiered().slice(0, 4)) { const i = stackedOf(s0.m)[0], [lo, hi] = roofDecksOfTile(s0.m, i) as any[];
    for (const [deck, under] of [[lo, true], [hi, false]] as const) { const g = loadAt(s0.seed, s0.x, s0.y), screen = ctx2d({ alpha: [] }); screen.canvas = { width: 390, height: 844 };
      g.save.overworldCloseView = true; g.presentation = { effectiveQuality: 'low', reduceMotion: true }; g.player.x = i % W; g.player.y = Math.floor(i / W) - .25; g.setRoofDeck(roofDeckIndex(g.map).byId.get(deck.id)); drive(g).go(0, 0, 2);
      resetCloseViewCamera(); let t = 90000; for (let k = 0; k < 6; k++) { render(screen, g, 390, 844, t); t += 33; } assert.equal(closeViewShowing(g), true);
      const cam = closeViewCamera(), feet = deck.level * OUTDOOR.terrain.canopyLevel, ceil = hi.level * OUTDOOR.terrain.canopyLevel - CANOPY_CEILING.slab;
      if (under) { assert.ok(cam.height <= ceil - CANOPY_CEILING.margin + 1e-6, `${s0.seed} ${s0.x},${s0.y}: the eye ${cam.height.toFixed(2)} under the tier's underside ${ceil.toFixed(2)}`); assert.ok(cam.height >= feet + CANOPY_CEILING.minAbove - 1e-6, 'over her head'); }
      else assert.ok(cam.height > feet + 1, `on the tier: the eye over her (${cam.height.toFixed(2)})`);
      checked++; } }
  assert.ok(checked >= 6, `${checked} frames`);
}));
