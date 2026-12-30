// The great tree's limb network (Tim, 2026-12-23: "the branches can have interesting paths... the canopies can have longer, larger
// floors... let's see how far we can push it"; for the feel of the paths: limbs walked down as well as up, forks, loops, ways over and
// under one another, landings and a view at the end). From landscape 40 (trees.ts TREES_V24) a tree's canopy layer keeps version 23's
// crown deck and grows, in place of its walkways, primary limbs walked down (or up to a lookout) with forks and rest landings, a vista
// at each tip, loops between neighbouring limbs, and limbs down to the tree's own climb, which passes under them. Drawn as bark boughs
// in Close View and as bark with a worn way in the standard view, where the layer over her is drawn faint while she climbs beneath it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { LANDSCAPE_VERSION } from '../src/landscape.ts';
import { TREES_V23, TREES_V24, mendCanopyLayer } from '../src/trees.ts';
import { wonderAt } from '../src/wonders.ts';
import { roofDeckIndex } from '../src/roof-decks.ts';
import { ASCENDANCY, saplingHere } from '../src/ascendancy.ts';
import { outdoorRelief, outdoorMesh, outdoorSky, outdoorRoofZ, canopyLimbSurface, outdoorTreeDressQuality, greatTreeDressBound, canopyLimbCells, canopyLayerLevels, OUTDOOR, OUTDOOR_FLOATS } from '../src/close-view-outdoor.ts';
import { render, CANOPY_LAYER_DRAW, STD_CANOPY_BANDS } from '../src/renderer.ts';

const W = 32, HZ = 30, K = OUTDOOR.terrain.canopyLevel, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const loadAt = (seed: string, x: number, y: number, pin = 40) => // ground first seen at landscape 40 (the network's own version; 41 sizes it and adds tiers: great-tree-tiers.test.ts)
  { const s: any = freshSave(); s.seed = seed; s.maxHp = 400; if (pin) s.atlas = { [`${x},${y}`]: { landscapeVersion: pin } }; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); g.enemies = []; g.map.enemySpawns = []; g.player.hp = g.player.maxHp = g.save.maxHp; return g; };
const fp = (m: any) => createHash('sha256').update(JSON.stringify([m.canopy, m.canopyDecks || null, m.canopyPaths || null, m.tiles.filter((t: any) => t.canopy).map((t: any) => [t.x, t.y, t.kind, t.elev, t.slope, t.leaves, t.pad, t.walk, t.bridge])])).digest('hex').slice(0, 16);
const levels = (m: any) => { const lv = new Map<number, number>(); for (const d of m.canopyDecks || []) for (const i of d.cells) lv.set(i, d.level); return lv; };
const wood = (t: any) => !!t && !t.blocked && (!!t.canopy || (t.elev || 0) > 0);
const drive = (g: any, t0 = 5000) => { let t = t0; return { go(sx: number, sy: number, n = 1, jump = false) { for (let i = 0; i < n; i++) { let j = jump && i === 0; g.enemies = []; g.update(1 / HZ, { state: { x: sx, y: sy }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: () => false }, t += 1000 / HZ); } }, now: () => t }; };
const tileNow = (g: any) => Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5);
// walk the Wayfarer from the middle of her cell into the next one (edge to edge), steering on the cell's middle line
function stepTo(g: any, d: any, j: number) { const tx = j % W, ty = Math.floor(j / W); for (let k = 0; k < HZ * 2 && tileNow(g) !== j; k++) { const ex = tx - g.player.x, ey = ty - .25 - g.player.y, l = Math.hypot(ex, ey) || 1; d.go(ex / l, ey / l); }
  for (let k = 0; k < HZ && (Math.abs(g.player.x - tx) > .12 || Math.abs(g.player.y + .25 - ty) > .12); k++) { const ex = tx - g.player.x, ey = ty - .25 - g.player.y, l = Math.hypot(ex, ey); d.go(ex / Math.max(l, .4) * Math.min(1, l * 2), ey / Math.max(l, .4) * Math.min(1, l * 2)); } }
let sample: any[] | null = null;
const trees = () => { if (sample) return sample; sample = [];
  for (const seed of ['CLIMB18', 'GROVE-3', 'SURVEY19', 'REV-X']) { let n = 0; for (let y = 14; y < 160 && n < 12; y++) for (let x = 14; x < 160 && n < 12; x++) { if (!wonderAt(seed, x, y, 'tree')) continue; const g = loadAt(seed, x, y); if (!g.map.canopyDecks?.length) continue; n++; sample.push({ seed, x, y, m: g.map }); } }
  return sample; };
// a crown-deck cell beside the crown at its level (where a walk from the crown comes out)
const crownCells = (m: any) => { const c = m.canopy, lv = levels(m), out: number[] = []; for (const [i, L] of lv) { if (L !== c.top) continue; const x = i % W, y = Math.floor(i / W); if (N4.some(([dx, dy]) => m.tiles[(y + dy) * W + x + dx]?.kind === 'canopyTrunk' && m.tiles[(y + dy) * W + x + dx].elev === c.top)) out.push(i); } return out; };
// the layer's cells joined a level at a time, breadth first from `from`; the path to `to` (cells in order) or null
function layerPath(m: any, from: number[], to: number, skip = new Set<number>()) { const lv = levels(m), prev = new Map<number, number>(), q = [...from]; for (const i of from) prev.set(i, -1);
  for (let k = 0; k < q.length; k++) { const i = q[k]; if (i === to) { const out = []; for (let c = i; c >= 0; c = prev.get(c)!) out.unshift(c); return out; } const x = i % W, y = Math.floor(i / W);
    for (const [dx, dy] of N4) { const X = x + dx, Y = y + dy, j = Y * W + X; if (X < 0 || X >= W || !lv.has(j) || prev.has(j) || skip.has(j) || Math.abs(lv.get(j)! - lv.get(i)!) > 1) continue; prev.set(j, i); q.push(j); } }
  return null; }

test('the tables: landscape 40 grows tree version 24 (the limb network); a rite raises and wakes it', () => {
  assert.equal(LANDSCAPE_VERSION, 47); assert.equal(TREES_V24.since, 40); assert.equal(TREES_V24.version, 24); assert.equal(TREES_V23.since, 39);
  assert.equal(ASCENDANCY.treeVersion, 29); assert.equal(ASCENDANCY.wake.version, 29);
  assert.ok(TREES_V24.clear >= 3 && TREES_V24.max >= TREES_V23.max && TREES_V24.limbs.count[0] >= 3 && TREES_V24.vista >= 2 && TREES_V24.loop.max >= 1 && TREES_V24.rejoin.max >= 1);
});

test('the network over 48 trees: limbs walked down and up, forks with rest landings, vistas, loops, rejoins to the climb, ways over the climb', () => {
  const S = trees(); assert.ok(S.length >= 44, `${S.length} trees`); const tot: any = { limbs: 0, forks: 0, vistas: 0, landings: 0, loops: 0, rejoins: 0, over: 0, down: 0, up: 0, levels: 0, cells: 0 };
  for (const { seed, x, y, m } of S) { const c = m.canopy, lv = levels(m), at = `${seed} ${x},${y}`;
    assert.equal(c.version, 24, at); assert.ok(Array.isArray(m.canopyPaths) && m.canopyPaths.length, `${at}: paths`); assert.ok(c.deck.limbs >= 1, `${at}: at least one limb`);
    for (const p of m.canopyPaths) { assert.ok(['limb', 'fork', 'loop', 'rejoin', 'vista', 'landing'].includes(p.kind)); for (const i of p.cells) assert.ok(lv.has(i), `${at}: a ${p.kind} cell in the layer`);
      for (let k = 1; k < p.cells.length; k++) if (p.kind !== 'vista' && p.kind !== 'landing') { const a = p.cells[k - 1], b = p.cells[k]; assert.equal(Math.abs(a % W - b % W) + Math.abs(Math.floor(a / W) - Math.floor(b / W)), 1, `${at}: a ${p.kind} runs edge to edge`); assert.ok(Math.abs(lv.get(a)! - lv.get(b)!) <= 1, `${at}: a level a step`); }
      if (p.kind === 'limb') { const end = lv.get(p.cells[p.cells.length - 1])!, start = lv.get(p.cells[0])!; if (end < start) tot.down++; if (end > start) tot.up++; } }
    for (const k of ['limbs', 'forks', 'vistas', 'loops', 'rejoins', 'over', 'cells']) tot[k] += c.deck[k]; tot.landings += m.canopyPaths.filter((p: any) => p.kind === 'landing').length; tot.levels += new Set(lv.values()).size;
    assert.ok(c.deck.cells <= TREES_V24.max); }
  const n = S.length; assert.ok(tot.limbs >= 2.3 * n, JSON.stringify(tot)); assert.ok(tot.down >= n, `descending limbs ${tot.down}`); assert.ok(tot.up >= n / 8, `rising limbs ${tot.up}`);
  assert.ok(tot.forks >= n / 2 && tot.landings >= n / 3, `forks ${tot.forks}, landings ${tot.landings}`); assert.ok(tot.vistas >= 2 * n, `vistas ${tot.vistas}`); assert.ok(tot.loops >= n / 4, `loops ${tot.loops}`);
  assert.ok(tot.rejoins >= 2, `rejoins ${tot.rejoins}`); assert.ok(tot.over >= 10 * n, `cells over the climb ${tot.over}`); assert.ok(tot.levels >= 4 * n, `levels ${tot.levels}`);
  assert.ok(tot.cells / n > 110, `cells a tree ${tot.cells / n}`); // version 23: about 80
});

test('the rules on every cell: over wood only `clear` up and never in the climb\'s air; beside wood within a level or `clear` from it; no two cells two levels apart; all reached from the crown; every loop closes a ring', () => {
  let loops = 0;
  for (const { seed, x, y, m } of trees()) { const c = m.canopy, lv = levels(m), at = `${seed} ${x},${y}`;
    for (const [i, L] of lv) { const cx = i % W, cy = Math.floor(i / W), t = m.tiles[i];
      assert.ok(!t.blocked && t.kind !== 'canopyTrunk' && !t.structure && !t.buildingId, `${at}: (${cx},${cy}) over ${t.kind}`);
      if (t.canopy || (t.elev || 0) > 0) assert.ok((t.elev || 0) <= Math.min(L - TREES_V24.clear, c.top - TREES_V23.deck.headroom), `${at}: (${cx},${cy})@${L} over wood at ${t.elev}`);
      for (const [dx, dy] of N4) { const X = cx + dx, Y = cy + dy, j = Y * W + X; if (X < 0 || X >= W || Y < 0 || Y >= W) continue;
        if (lv.has(j)) { assert.ok(Math.abs(lv.get(j)! - L) <= 1, `${at}: (${cx},${cy})@${L} beside (${X},${Y})@${lv.get(j)}`); continue; }
        const u = m.tiles[j]; if (!wood(u)) continue; const d = Math.abs((u.elev || 0) - L); assert.ok(d <= 1 || d >= TREES_V24.clear, `${at}: (${cx},${cy})@${L} beside wood (${X},${Y})@${u.elev}`); } }
    const reach = new Set<number>(), q = crownCells(m); for (const i of q) reach.add(i);
    for (let k = 0; k < q.length; k++) { const i = q[k], X = i % W, Y = Math.floor(i / W); for (const [dx, dy] of N4) { const j = (Y + dy) * W + X + dx; if (X + dx < 0 || X + dx >= W || !lv.has(j) || reach.has(j) || Math.abs(lv.get(j)! - lv.get(i)!) > 1) continue; reach.add(j); q.push(j); } }
    assert.equal(reach.size, lv.size, `${at}: every cell reached from the crown a level at a time`);
    if (lv.size !== c.deck.cells) continue; // mended at load (a hut or a wall laid since over part of it: mendCanopyLayer): its rings may be cut
    for (const p of m.canopyPaths.filter((q: any) => q.kind === 'loop')) { const inner = new Set<number>(p.cells.slice(1, -1)), a = p.cells[0], b = p.cells[p.cells.length - 1];
      if (inner.size < p.cells.length - 2 || !lv.has(a) || !lv.has(b)) continue; // trimmed by the reachability pass
      const pa = layerPath(m, crownCells(m), a, inner), pb = layerPath(m, crownCells(m), b, inner); assert.ok(pa && pb, `${at}: both ends of a loop reached without it: a ring`); loops++; } }
  assert.ok(loops >= 8, `${loops} rings checked`);
});

test('every join of the layer to wood within a level walks both ways: no fall, no harm', () => {
  let joins = 0;
  for (const { seed, x, y, m } of trees().filter((_, k) => k % 4 === 0)) { const lv = levels(m), X = roofDeckIndex(m), byCell = new Map<number, any>(); for (const d of X.decks) if (d.canopy) for (const i of d.cells) byCell.set(i, d);
    let here = 0;
    for (const [i, L] of lv) { if (here >= 6) break; const cx = i % W, cy = Math.floor(i / W);
      for (const [dx, dy] of N4) { const j = (cy + dy) * W + cx + dx, u = m.tiles[j]; if (cx + dx < 0 || cx + dx >= W || lv.has(j) || !u?.canopy || u.blocked || Math.abs((u.elev || 0) - L) > 1) continue;
        const at = `${seed} ${x},${y}: (${cx},${cy})@${L} <-> (${cx + dx},${cy + dy})@${u.elev}`;
        const g = loadAt(seed, x, y); g.player.x = cx; g.player.y = cy - .25; g.setRoofDeck(roofDeckIndex(g.map).byId.get(byCell.get(i).id)); const d = drive(g); d.go(0, 0, 2);
        stepTo(g, d, j); d.go(0, 0, HZ / 2); assert.equal(tileNow(g), j, `onto the wood: ${at}`); assert.ok(!g.fall && !g.glide && g.player.hp === g.save.maxHp, `no fall onto the wood: ${at}`); assert.equal(g.standingDeck(), null, `on the wood: ${at}`);
        stepTo(g, d, i); d.go(0, 0, HZ / 2); assert.equal(tileNow(g), i, `back: ${at}`); assert.ok(!g.fall && !g.glide && g.player.hp === g.save.maxHp, `no fall back: ${at}`); assert.equal(g.standingDeck()?.level, L, `on the cell again: ${at}`);
        joins++; here++; break; } } }
  assert.ok(joins >= 12, `${joins} joins walked`);
});

test('down a rejoin on foot: from the crown along the network onto the climb, and back up, without a fall', () => {
  let walked = 0;
  for (const { seed, x, y, m } of trees()) { for (const p of (m.canopyPaths || []).filter((q: any) => q.kind === 'rejoin')) { if (walked >= 4) break;
    const lv = levels(m), last = p.cells[p.cells.length - 1], T = p.to, at = `${seed} ${x},${y}: rejoin to (${T % W},${Math.floor(T / W)})`; if (!lv.has(last) || Math.abs(T % W - last % W) + Math.abs(Math.floor(T / W) - Math.floor(last / W)) !== 1) continue;
    const route = layerPath(m, crownCells(m), last); assert.ok(route, `${at}: reached from the crown`);
    const g = loadAt(seed, x, y), X = roofDeckIndex(g.map), first = route![0], dk = X.decks.find((q: any) => q.canopy && q.cells.includes(first)); g.player.x = first % W; g.player.y = Math.floor(first / W) - .25; g.setRoofDeck(dk); const d = drive(g); d.go(0, 0, 2);
    for (const j of [...route!.slice(1), T]) { stepTo(g, d, j); assert.equal(tileNow(g), j, `${at}: at (${j % W},${Math.floor(j / W)})`); assert.ok(!g.fall && !g.glide && g.player.hp === g.save.maxHp, `${at}: no fall at (${j % W},${Math.floor(j / W)})`); }
    d.go(0, 0, HZ); assert.equal(g.standingDeck(), null); assert.equal(g.playerLevel(), m.tiles[T].elev, `${at}: on the climb at its level`); assert.equal(g.player.hp, g.save.maxHp);
    for (const j of [...route!].reverse()) { stepTo(g, d, j); assert.ok(!g.fall && !g.glide && g.player.hp === g.save.maxHp, `${at}: back up, at (${j % W},${Math.floor(j / W)})`); }
    assert.equal(g.standingDeck()?.level, m.canopy.top, `${at}: back on the crown deck`); walked++; } }
  assert.ok(walked >= 2, `${walked} rejoins walked`);
});

test('under a way over the climb: on the wood beneath, a jump lands back on the wood, never up on the layer', () => {
  let tried = 0;
  for (const { seed, x, y, m } of trees()) { if (tried >= 8) break; const lv = levels(m);
    const i = [...lv.keys()].find((k) => { const t = m.tiles[k]; return t.canopy && t.kind !== 'canopyTrunk' && !t.blocked && (t.elev || 0) > 2; }); if (i == null) continue;
    const g = loadAt(seed, x, y), t = g.map.tiles[i]; g.player.x = i % W; g.player.y = Math.floor(i / W) - .25; g.setRoofDeck(null); const d = drive(g); d.go(0, 0, 3);
    assert.equal(g.playerLevel(), t.elev, `${seed} ${x},${y}: on the wood under the layer`); d.go(0, 0, 1, true); d.go(0, 0, HZ * 2);
    assert.equal(g.standingDeck(), null, `${seed} ${x},${y}: not lifted onto the layer ${lv.get(i)! - t.elev} levels up`); assert.equal(g.playerLevel(), t.elev); assert.equal(g.player.hp, g.save.maxHp); tried++; }
  assert.ok(tried >= 6, `${tried} crossings`);
});

test('off a limb\'s side: a great tree\'s fall, and Jump opens the glider; exact resume mid-limb', () => {
  const pick = (() => { for (const { seed, x, y, m } of trees()) { const lv = levels(m), L = canopyLimbCells(m, canopyLayerLevels(m));
    for (const [i] of L) { const cx = i % W, cy = Math.floor(i / W); for (const [dx, dy] of N4) { const j = (cy + dy) * W + cx + dx, j2 = (cy + 2 * dy) * W + cx + 2 * dx, t = m.tiles[j]; if (t && !lv.has(j) && !lv.has(j2) && !wood(t) && !wood(m.tiles[j2]) && Math.abs(j % W - cx) <= 1) return { seed, x, y, i, dx, dy }; } } } return null; })();
  assert.ok(pick, 'a limb with open air beside it'); const { seed, x, y, i, dx, dy } = pick!;
  const g = loadAt(seed, x, y); g.save.glider = true; const dk = roofDeckIndex(g.map).decks.find((q: any) => q.canopy && q.cells.includes(i)); g.player.x = i % W; g.player.y = Math.floor(i / W) - .25; g.setRoofDeck(dk); const d = drive(g); d.go(0, 0, 2);
  // exact resume first, standing on the limb
  const snap = JSON.parse(JSON.stringify(g.exportSnapshot(d.now()))); assert.deepEqual(snap.session.playerRuntime.roofDeck, { id: dk.id, level: dk.level });
  const r: any = new Game(migrateSave(snap), 20000); r.enemies = []; assert.deepEqual(r.standingDeck(), g.standingDeck()); assert.deepEqual([r.player.x, r.player.y], [g.player.x, g.player.y]); drive(r, 20000).go(0, 0, 4); assert.ok(r.standingDeck(), 'still on the limb'); assert.equal(r.fall, null);
  for (let k = 0; k < HZ * 2 && !g.fall && !g.glide; k++) d.go(dx, dy); assert.equal(g.fall?.tree, true, 'a great tree\'s fall'); d.go(dx, dy, 1, true); for (let k = 0; k < 4 && !g.glide; k++) d.go(dx, dy, 1, true);
  assert.equal(g.glide?.open, true, 'the glider opens');
});

test('the same network every load; ground first seen at landscape 39 and 38 keeps its trees byte for byte (fingerprints from main r1392)', () => {
  for (const { seed, x, y, m } of trees().slice(0, 6)) assert.equal(fp(loadAt(seed, x, y).map), fp(m), `${seed} ${x},${y}`);
  for (const [seed, x, y, v, form, ver, hash] of [['CLIMB18', 75, 15, 39, 'broad', 23, 'a3ad76528cf45c4e'], ['CLIMB18', 70, 14, 39, 'spire', 23, '890c662647911c2b'], ['GROVE-3', 14, 14, 39, 'compact', 23, '38275bad29e48468'], ['SURVEY19', 184, 16, 38, 'broad', 22, '2b9dc7e7880105d1'], ['CLIMB18', 80, 14, 39, 'compact', 23, '172920208433c127']] as const) {
    const m = loadAt(seed, x, y, v).map; assert.equal(m.canopy.form, form); assert.equal(m.canopy.version, ver); assert.ok(!m.canopyPaths, 'no network'); assert.equal(fp(m), hash, `${seed} ${x},${y} at ${v}`); }
  const a = loadAt('CLIMB18', 75, 15, 39).map, b = loadAt('CLIMB18', 75, 15).map; assert.deepEqual(b.tiles.filter((t: any) => t.canopy).map((t: any) => [t.x, t.y, t.elev]), a.tiles.filter((t: any) => t.canopy).map((t: any) => [t.x, t.y, t.elev]), 'the network never moves the tree');
});

const riteSpot = (() => { let spot: any = null; return () => { for (let x = 4; x < 80 && !spot; x++) for (let y = -30; y < 30 && !spot; y++) if (saplingHere('RITE1', x, y)) { const g = loadAt('RITE1', x, y, 0); if (g.map.objects.some((q: any) => q.kind === 'saplingDais')) spot = [x, y]; } return spot; }; })();
test('a rite\'s tree: one at 23 keeps its layer until woken again, at its roots, to the network; one at 24 has it and no roots', () => {
  const [x, y] = riteSpot(), make = (rec: any) => { const s: any = freshSave(); s.seed = 'RITE1'; s.ascendancy = { [`${x},${y}`]: rec }; const g: any = new Game(migrateSave(s), 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); g.enemies = []; return g; };
  const old = make({ tries: 1, done: true, risen: true, bloom: false, tree: 23, woken: true }); assert.equal(old.map.canopy.version, 23); assert.ok(old.map.canopyDecks?.length, 'its version 23 layer'); assert.ok(!old.map.canopyPaths);
  const roots = old.map.objects.find((o: any) => o.kind === 'crownRoots'); assert.ok(roots, 'offered once more at its roots');
  old.player.x = roots.x; old.player.y = roots.y; const r = old.interact('wake', roots.id); assert.ok(r.ok, r.message); const rec = old.save.ascendancy[`${x},${y}`];
  assert.equal(rec.tree, 29); assert.equal(old.map.canopy.version, 29); assert.ok(old.map.canopyPaths?.length, 'the network'); assert.ok(!old.map.objects.some((o: any) => o.kind === 'crownRoots'));
  const now = make({ tries: 1, done: true, risen: true, bloom: false, tree: 29 }); assert.equal(now.map.canopy.version, 29); assert.ok(!now.map.objects.some((o: any) => o.kind === 'crownRoots')); assert.equal(fp(now.map), fp(make({ ...rec }).map), 'the same tree');
});

test('a layer struck off with its tree takes its network with it', () => {
  const { seed, x, y } = trees()[0], m = loadAt(seed, x, y).map; assert.ok(m.canopyPaths?.length); delete m.canopy; assert.equal(mendCanopyLayer(m), true); assert.ok(!m.canopyDecks && !m.canopyPaths);
});

// the upward faces of a mesh binned by tile, and the height of the walked top at (X, Y): the face over it, or NaN
function walkedTops(a: any) { const bins = new Map<number, number[]>();
  for (let t = 0; t + 2 < a.verts; t += 3) { const o = t * OUTDOOR_FLOATS; if (a.data[o + 5] < .3) continue; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let k = 0; k < 3; k++) { const q = (t + k) * OUTDOOR_FLOATS; x0 = Math.min(x0, a.data[q]); x1 = Math.max(x1, a.data[q]); y0 = Math.min(y0, a.data[q + 1]); y1 = Math.max(y1, a.data[q + 1]); }
    for (let y = Math.floor(y0); y <= Math.floor(y1 - 1e-6); y++) for (let x = Math.floor(x0); x <= Math.floor(x1 - 1e-6); x++) { if (x < 0 || y < 0 || x >= W || y >= W) continue; const k = y * W + x; if (!bins.has(k)) bins.set(k, []); bins.get(k)!.push(t); } }
  return (X: number, Y: number) => { const out: number[] = []; for (const t of bins.get(Math.floor(Y) * W + Math.floor(X)) || []) { const P = [0, 1, 2].map((k) => { const q = (t + k) * OUTDOOR_FLOATS; return [a.data[q], a.data[q + 1], a.data[q + 2]]; });
      const d = (P[1][1] - P[2][1]) * (P[0][0] - P[2][0]) + (P[2][0] - P[1][0]) * (P[0][1] - P[2][1]); if (Math.abs(d) < 1e-9) continue; const l0 = ((P[1][1] - P[2][1]) * (X - P[2][0]) + (P[2][0] - P[1][0]) * (Y - P[2][1])) / d, l1 = ((P[2][1] - P[0][1]) * (X - P[2][0]) + (P[0][0] - P[2][0]) * (Y - P[2][1])) / d, l2 = 1 - l0 - l1;
      if (l0 < -1e-6 || l1 < -1e-6 || l2 < -1e-6) continue; out.push(l0 * P[0][2] + l1 * P[1][2] + l2 * P[2][2]); } return out; }; }
test('Close View: the walked top over every cell sits on the footing (the limbs\' ramps too) on every tier; limbs swept as bark boughs; within the budgets, the same each build', () => {
  const counts: any = {};
  try { for (const { seed, x, y, m } of trees().filter((_, k) => k % 8 === 0)) { const R = outdoorRelief(m), lv = levels(m), limbs = canopyLimbCells(m, canopyLayerLevels(m)), X = roofDeckIndex(m), byCell = new Map<number, any>(); for (const d of X.decks) if (d.canopy) for (const i of d.cells) byCell.set(i, d);
    assert.ok(limbs.size >= 8, `${seed} ${x},${y}: ${limbs.size} limb cells`);
    for (const q of ['low', 'balanced', 'full']) { outdoorTreeDressQuality(q); const a = outdoorMesh(m, outdoorSky(m), R), b = outdoorMesh(m, outdoorSky(m), R); assert.equal(a.dressing, b.dressing, 'the same each build');
      assert.ok(a.dressing <= greatTreeDressBound(m), `${q}: ${a.dressing} <= ${greatTreeDressBound(m)}`); counts[q] = Math.max(counts[q] || 0, a.dressing);
      const tops = walkedTops(a); let bad = 0, checked = 0;
      for (const [i] of lv) { const cx = i % W, cy = Math.floor(i / W); for (const [fx, fy] of [[.5, .5], [.3, .3], [.7, .3], [.3, .7], [.7, .7]]) { const px = cx + fx, py = cy + fy, want = outdoorRoofZ(byCell.get(i), px, py, R); checked++;
        if (!tops(px, py).some((z) => Math.abs(z - want) < .1)) { bad++; assert.ok(bad < 0, `${seed} ${x},${y} ${q}: no walked top at (${px.toFixed(1)},${py.toFixed(1)}) at ${want.toFixed(2)} (${limbs.has(i) ? 'limb' : 'deck'}): ${tops(px, py).map((z) => z.toFixed(2))}`); } } }
      const under = new Set<number>(); for (let v = 0; v < a.verts; v++) { const o = v * OUTDOOR_FLOATS, i = Math.floor(a.data[o + 1] - 1e-4) * W + Math.floor(a.data[o] - 1e-4); if (limbs.has(i) && a.data[o + 9] === 5 && a.data[o + 2] < outdoorRoofZ(byCell.get(i), a.data[o], a.data[o + 1], R) - .3) under.add(i); }
      assert.ok(under.size >= limbs.size * .8, `${seed} ${x},${y} ${q}: a bough under the limbs (${under.size} of ${limbs.size})`); assert.ok(checked >= lv.size * 5); } } }
  finally { outdoorTreeDressQuality('balanced'); }
  assert.ok(counts.low < counts.balanced && counts.balanced < counts.full, JSON.stringify(counts));
});

test('Close View\'s footing on a limb ramps a one-level step over its cells, continuous, and lands flat on decks, platforms and wood', () => {
  let steps = 0;
  for (const { m } of trees().slice(0, 16)) { const R = outdoorRelief(m), lv = levels(m), limbs = canopyLimbCells(m, canopyLayerLevels(m)), X = roofDeckIndex(m), dk = (i: number) => X.decks.find((d: any) => d.canopy && d.cells.includes(i));
    const SF = canopyLimbSurface(m);
    for (const [i, c] of limbs) for (const d of [c.a, c.b]) { if (!d) continue; const j = (Math.floor(i / W) + d[1]) * W + i % W + d[0]; if (!lv.has(j) || (SF.platformCells.has(i) && SF.platformCells.has(j))) continue; // two platforms (a tip's vista beside a fork's landing) step as decks do
      const bx = i % W + .5 + d[0] * .5, by = Math.floor(i / W) + .5 + d[1] * .5, e = 1e-3, za = outdoorRoofZ(dk(i), bx - d[0] * e, by - d[1] * e, R), zb = outdoorRoofZ(dk(j), bx + d[0] * e, by + d[1] * e, R);
      assert.ok(Math.abs(za - zb) < .02, `the walk meets itself across (${bx},${by}): ${za.toFixed(3)} / ${zb.toFixed(3)}`);
      if (lv.get(j) !== lv.get(i)) { steps++; assert.ok(za <= Math.max(lv.get(i)!, lv.get(j)!) * K + 1e-6 && za >= Math.min(lv.get(i)!, lv.get(j)!) * K - 1e-6, 'a ramp between the two levels, no box step'); } } }
  assert.ok(steps >= 20, `${steps} one-level steps ramped`);
});

// the standard view: limbs drawn as bark; the layer over her drawn faint while she stands on the climb beneath it, never on the layer
function ctx2d(log: any) { return new Proxy({ canvas: null as any, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) },
  { get: (o: any, k: any) => k in o ? o[k] : () => {}, set: (o: any, k: any, v: any) => { o[k] = v; if (k === 'fillStyle' || k === 'strokeStyle') log.fill.push(v); if (k === 'globalAlpha') log.alpha.push(v); return true; } }); }
test('the standard view: limbs as bark with a worn way; the layer over her faint while she climbs beneath it', () => {
  // TREE_STANDARD (STD_CANOPY_BANDS): the layer is drawn over her only within her climbing band, so the wood she stands on is one the
  // layer passes over within `climb.full` levels (it was any wood over two levels up, the layer far over it included)
  const under = (q: any, k: number, lv: Map<number, number>) => q.tiles[k].canopy && q.tiles[k].kind !== 'canopyTrunk' && q.tiles[k].elev > 2 && lv.get(k)! - q.tiles[k].elev >= CANOPY_LAYER_DRAW.gap && lv.get(k)! - q.tiles[k].elev <= STD_CANOPY_BANDS.climb.full;
  const { seed, x, y, m } = trees().find((q: any) => { const lv = levels(q.m); return [...lv.keys()].some((k) => under(q.m, k, lv)); })!;
  const lv = levels(m), i = [...lv.keys()].find((k) => under(m, k, lv))!;
  const frame = (setup: (g: any) => void) => { const g = loadAt(seed, x, y), log: any = { fill: [], alpha: [] }, screen = ctx2d(log); screen.canvas = { width: 390, height: 844 }; g.save.overworldCloseView = false; g.save.closeView = false; setup(g); drive(g).go(0, 0, 2); let T = 90000; for (let k = 0; k < 2; k++) { render(screen, g, 390, 844, T); T += 33; } return log; };
  const below = frame((g) => { g.player.x = i % W; g.player.y = Math.floor(i / W) - .25; g.setRoofDeck(null); });
  assert.ok(below.fill.some((f: string) => CANOPY_LAYER_DRAW.limb.includes(f)), 'limbs drawn as bands of bark'); assert.ok(below.fill.includes(CANOPY_LAYER_DRAW.worn) && below.fill.includes(CANOPY_LAYER_DRAW.limbEdge), 'with an edge and a worn way along them'); assert.ok(below.alpha.includes(CANOPY_LAYER_DRAW.above), 'the layer over her drawn faint');
  const c = crownCells(m)[0], dk = roofDeckIndex(m).decks.find((q: any) => q.cells.includes(c));
  const on = frame((g) => { g.player.x = c % W; g.player.y = Math.floor(c / W) - .25; g.setRoofDeck(roofDeckIndex(g.map).byId.get(dk.id)); }); assert.ok(!on.alpha.includes(CANOPY_LAYER_DRAW.above), 'never faint while she is up on it');
});
