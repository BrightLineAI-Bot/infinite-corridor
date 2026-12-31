// Connected canopies (Tim, 2026-12-23: "we're supposed to have trees with multiple canopies... multiple trees connected"; round 3 of
// six). From landscape 42 (trees.ts TREES_V26) a share of the great-tree sections grow a grove: companion trees round the climbed one,
// each with a crown deck of its own, joined into one walkable canopy by shared decks (a crown a level from the climbed one) and bridges
// (limb boughs routed over open air: even, sagging or arched). Every rule of the canopy layer holds on them; the sweeps of the earlier
// rounds are run here again on grove sections. Also: Close View's near window up in the canopy (close-view.ts CANOPY_WINDOW) and an
// upper floor's leaf masses kept out of the air she walks in under it (close-view-outdoor.ts GREAT_TREE_DRESS.layer.underFoot).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { LANDSCAPE_VERSION, fallDamage } from '../src/landscape.ts';
import { TREES_V24, TREES_V25, TREES_V26 } from '../src/trees.ts';
import { wonderAt } from '../src/wonders.ts';
import { roofDeckIndex } from '../src/roof-decks.ts';
import { ASCENDANCY, saplingHere } from '../src/ascendancy.ts';
import { MIRE } from '../src/water-traversal.ts';
import { outdoorRelief, outdoorMesh, outdoorSky, outdoorRoofZ, outdoorTreeDressQuality, greatTreeDressBound, canopyLimbSurface, GREAT_TREE_DRESS, OUTDOOR, OUTDOOR_FLOATS } from '../src/close-view-outdoor.ts';
import { render, hudLevelOf } from '../src/renderer.ts';

const W = 32, HZ = 30, K = OUTDOOR.terrain.canopyLevel, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], G = TREES_V26.grove;
// ground first seen at landscape 42 (the groves' own version; 43 makes them more common and adds features: great-tree-features.test.ts)
const loadAt = (seed: string, x: number, y: number, pin = 42) => { const s: any = freshSave(); s.seed = seed; s.maxHp = 400; if (pin) s.atlas = { [`${x},${y}`]: { landscapeVersion: pin } }; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); g.enemies = []; g.map.enemySpawns = []; g.player.hp = g.player.maxHp = g.save.maxHp; return g; };
const fp = (m: any) => createHash('sha256').update(JSON.stringify([m.canopy, m.canopyDecks || null, m.canopyPaths || null, m.tiles.map((t: any) => [t.kind, t.elev, t.slope, t.leaves, t.pad, t.walk, t.bridge, t.canopy, t.blocked]), m.objects.filter((o: any) => o.kind !== 'crownSling' /* release 1549: laid after generation, presentation only */).map((o: any) => [o.id, o.kind, o.x, o.y])])).digest('hex').slice(0, 16);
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
const companions = (m: any) => (m.canopy?.trees || []).filter((t: any) => t.grove);
let sample: any[] | null = null;
const trees = () => { if (sample) return sample; sample = [];
  for (const seed of ['CLIMB18', 'GROVE-3', 'SURVEY19', 'REV-X']) { let n = 0; for (let y = 14; y < 200 && n < 18; y++) for (let x = 14; x < 200 && n < 18; x++) { if (!wonderAt(seed, x, y, 'tree')) continue; const g = loadAt(seed, x, y); if (!g.map.canopyDecks?.length) continue; n++; sample.push({ seed, x, y, m: g.map }); } }
  return sample; };
const groves = () => trees().filter((q) => companions(q.m).length);
const crowned = (m: any, t: any) => { let n = 0; for (const d of m.canopyDecks) if (d.level === t.top) for (const i of d.cells) { const cx = i % W, cy = Math.floor(i / W); if (cx >= t.x0 - 1 && cx <= t.x0 + t.size && cy >= t.y0 - 1 && cy <= t.y0 + t.size) n++; } return n >= 3; };
const paths = (m: any, kind: string) => (m.canopyPaths || []).filter((p: any) => p.kind === kind);

test('the tables: landscape 42 grows tree version 26 (groves); a rite raises and wakes it', () => {
  assert.equal(LANDSCAPE_VERSION, 47); assert.equal(TREES_V26.since, 42); assert.equal(TREES_V26.version, 26); assert.equal(TREES_V25.since, 41);
  assert.equal(ASCENDANCY.treeVersion, 29); assert.equal(ASCENDANCY.wake.version, 29);
  assert.ok(G.share > 0 && G.share < 1 && G.trees[0] >= 1 && G.trees[1] <= 3, 'groves of 2 to 4 trees, a share of the sites');
  assert.ok(!G.top.includes(0), 'never level with the climbed crown'); assert.ok(TREES_V26.max > TREES_V25.max);
});

test('72 tree sections: groves are a share and single trees still grow; each companion stands on its own trunk with its own crown deck, joined', () => {
  const S = trees(), gr = groves(); assert.ok(S.length >= 60, `${S.length} trees`);
  assert.ok(gr.length >= 10 && S.length - gr.length >= 20, `${gr.length} groves, ${S.length - gr.length} single trees`);
  let comps = 0, bridges = 0, sag = 0, arch = 0, shared = 0, big = 0, cut = 0;
  for (const { seed, x, y, m } of gr) { const at = `${seed} ${x},${y}`, c = m.canopy; assert.equal(c.version, 26, at); assert.ok(c.deck.grove, at);
    const list = companions(m); comps += list.length; if (list.length >= 2) big++; assert.equal(list.length, c.deck.grove.trees, at); assert.equal(c.trees[c.trees.length - 1].top, c.top, `${at}: the climbed tree last`);
    for (const t of list) { assert.ok(G.top.includes(t.top - c.top), `${at}: crown ${t.top} by ${c.top}`); if (!crowned(m, t)) { cut++; continue; } // its crown struck since by a building laid later (mendCanopyLayer): a bare trunk, as a castle leaves a tree
      for (let j = 0; j < t.size; j++) for (let i = 0; i < t.size; i++) { const tile = m.tiles[(t.y0 + j) * W + t.x0 + i]; assert.equal(tile.kind, 'canopyTrunk', at); assert.equal(tile.elev, t.top, at); }
    }
    bridges += paths(m, 'bridge').filter((p: any) => !p.cont).length; sag += paths(m, 'bridge').filter((p: any) => p.shape === 'sag').length; arch += paths(m, 'bridge').filter((p: any) => p.shape === 'arch').length; shared += paths(m, 'shared').length; }
  assert.ok(comps >= 14 && big >= 3, `${comps} companions, ${big} groves of three or four`); assert.ok(cut * 5 <= comps, `${cut} of ${comps} crowns cut by later buildings`); assert.ok(bridges >= 12 && sag >= 3 && arch >= 1, `${bridges} bridges (${sag} sag, ${arch} arch)`); assert.ok(shared >= 4, `${shared} shared decks`);
});

test('the rules on every cell of every grove: within a tier a level a step; across tiers a level or `clear` apart; over wood `clear` up; every cell, every crown, reached from the climbed crown', () => {
  for (const { seed, x, y, m } of groves()) { const at = `${seed} ${x},${y}`, C = cellsOf(m);
    for (const [k, d] of C) { const i = k % 1024, t = Math.floor(k / 1024), cx = i % W, cy = Math.floor(i / W), L = d.level, tile = m.tiles[i];
      assert.ok(tile.kind !== 'canopyTrunk' && !tile.blocked, `${at}: no cell over a trunk`); if (tile.canopy || (tile.elev || 0) > 0) assert.ok((tile.elev || 0) <= L - TREES_V24.clear, `${at}: over wood`);
      for (const [dx, dy] of N4) { const X = cx + dx, Y = cy + dy; if (X < 0 || X >= W || Y < 0 || Y >= W) continue; const j = Y * W + X, u = m.tiles[j];
        for (let s = 0; s < 4; s++) { const e = C.get(s * 1024 + j); if (!e) continue; const dl = Math.abs(e.level - L); if (s === t) assert.ok(dl <= 1, `${at}: (${cx},${cy})@${L} beside (${X},${Y})@${e.level}`); else assert.ok(dl <= 1 || dl >= TREES_V24.clear, `${at}: tiers beside`); }
        if (u.kind === 'canopyTrunk' && !C.has(j)) { const dl = Math.abs((u.elev || 0) - L); assert.ok(dl <= 1 || dl >= TREES_V24.clear, `${at}: (${cx},${cy})@${L} beside a trunk at ${u.elev}`); } } }
    const seen = new Set<number>(crownKeys(m)), q = [...seen]; for (let a = 0; a < q.length; a++) { const k = q[a], i = k % 1024, x0 = i % W, y0 = Math.floor(i / W), L = C.get(k).level; for (const [dx, dy] of N4) { if (x0 + dx < 0 || x0 + dx >= W) continue; const j = (y0 + dy) * W + x0 + dx; for (let u = 0; u < 4; u++) { const kj = u * 1024 + j; if (C.has(kj) && !seen.has(kj) && Math.abs(C.get(kj).level - L) <= 1) { seen.add(kj); q.push(kj); } } } }
    assert.equal(seen.size, C.size, `${at}: every cell reached from the climbed crown`);
    for (const p of paths(m, 'crown')) assert.ok(p.cells.every((i: number) => seen.has(i) || seen.has(1024 + i)), `${at}: ${p.id} joined`); }
});

test('across every bridge on foot, from the climbed crown onto the companion\'s crown deck and its trunk, and back: no fall or harm', () => {
  let walked = 0, steps = 0;
  for (const { seed, x, y, m } of groves().slice(0, 10)) { const C = cellsOf(m);
    for (const b of paths(m, 'bridge').filter((p: any) => !p.cont)) { const end = b.cells[b.cells.length - 1], r = route(m, crownKeys(m), end); assert.ok(r, `${seed} ${x},${y}: ${b.id} reached`);
      const g = loadAt(seed, x, y); g.player.x = r![0] % W; g.player.y = Math.floor(r![0] / W) - .25; g.setRoofDeck(roofDeckIndex(g.map).byId.get(C.get(r![0]).id)); const d = drive(g); d.go(0, 0, 2);
      for (const k of r!.slice(1)) { stepTo(g, d, k % 1024); steps++; assert.ok(!g.fall && !g.glide && g.player.hp === g.save.maxHp, `${seed} ${x},${y} ${b.id}: no fall at (${k % 1024 % W},${Math.floor(k % 1024 / W)})`); assert.equal(g.standingDeck()?.id, C.get(k).id, `${seed} ${x},${y}: on its deck`); }
      // onto the companion's trunk (its crown wood) where the deck meets it within a level, and back
      const t = companions(m).find((q: any) => { const ex = end % W, ey = Math.floor(end / W); return ex >= q.x0 - 6 && ex <= q.x0 + q.size + 5 && ey >= q.y0 - 6 && ey <= q.y0 + q.size + 5; });
      if (t) { const at = [...C.entries()].find(([k, dd]) => k < 1024 && dd.level === t.top && N4.some(([dx, dy]) => { const X = k % W + dx, Y = Math.floor(k / W) + dy; return X >= t.x0 && X < t.x0 + t.size && Y >= t.y0 && Y < t.y0 + t.size; }));
        const rr = at && route(m, [r![r!.length - 1]], at[0]); if (rr) { for (const k of rr.slice(1)) stepTo(g, d, k % 1024); const k0 = at![0], dir = N4.find(([dx, dy]) => { const X = k0 % W + dx, Y = Math.floor(k0 / W) + dy; return X >= t.x0 && X < t.x0 + t.size && Y >= t.y0 && Y < t.y0 + t.size; })!;
          for (let q = 0; q < HZ && g.standingDeck(); q++) d.go(dir[0], dir[1]); d.go(dir[0], dir[1], 6); d.go(0, 0, HZ / 2); assert.ok(!g.fall && g.player.hp === g.save.maxHp, `${seed} ${x},${y}: onto the trunk`); assert.equal(g.map.tiles[tileNow(g)].kind, 'canopyTrunk'); assert.equal(g.playerLevel(), t.top);
          for (let q = 0; q < HZ && !g.standingDeck(); q++) d.go(-dir[0], -dir[1]); d.go(0, 0, HZ / 3); assert.equal(g.standingDeck()?.level, t.top, 'back on its deck'); } }
      for (const k of [...r!].reverse().slice(1)) { stepTo(g, d, k % 1024); assert.ok(!g.fall && g.player.hp === g.save.maxHp, `${seed} ${x},${y}: back`); }
      walked++; if (walked >= 12) break; }
    if (walked >= 12) break; }
  assert.ok(walked >= 8 && steps >= 120, `${walked} bridges, ${steps} steps`);
});

test('every step down a level along a bridge or a shared deck, turned back after 0, 4 or 10 frames: no fall or harm, still up there', () => {
  let n = 0;
  for (const { seed, x, y, m } of groves().slice(0, 8)) { const C = cellsOf(m);
    for (const p of [...paths(m, 'bridge'), ...paths(m, 'shared')]) for (let q = 0; q + 1 < p.cells.length; q++) { const a = C.get(p.cells[q]), b = C.get(p.cells[q + 1]); if (!a || !b) continue; const i = p.cells[q], j = p.cells[q + 1], dx = j % W - i % W, dy = Math.floor(j / W) - Math.floor(i / W);
      if (Math.abs(dx) + Math.abs(dy) !== 1) continue; const [hi, lo, sx, sy] = a.level === b.level + 1 ? [i, j, dx, dy] : b.level === a.level + 1 ? [j, i, -dx, -dy] : [null, null, 0, 0]; if (hi == null) continue;
      for (const back of [0, 4, 10]) { const g = loadAt(seed, x, y); g.player.x = hi % W; g.player.y = Math.floor(hi / W) - .25; g.setRoofDeck(roofDeckIndex(g.map).byId.get(C.get(hi).id)); const d = drive(g); d.go(0, 0, 1);
        for (let k = 0; k < HZ && tileNow(g) !== lo; k++) d.go(sx, sy); d.go(sx, sy, back); for (let k = 0; k < HZ && tileNow(g) !== hi; k++) d.go(-sx, -sy); d.go(0, 0, HZ / 2);
        assert.ok(!g.fall && !g.glide && g.player.hp === g.save.maxHp && g.standingDeck(), `${seed} ${x},${y} ${p.id}: (${hi % W},${Math.floor(hi / W)}) down and back after ${back}`); n++; } } }
  assert.ok(n >= 60, `${n} step-backs`);
});

test('off a bridge\'s side: a great tree\'s fall, and Jump opens the glider; exact resume mid-bridge and on a companion\'s crown', () => {
  const pick = (() => { for (const { seed, x, y, m } of groves()) { const C = cellsOf(m); for (const b of paths(m, 'bridge')) for (const i of b.cells.slice(1, -1)) { const d = C.get(i); if (!d) continue; const cx = i % W, cy = Math.floor(i / W);
    for (const [dx, dy] of N4) { const j = (cy + dy) * W + cx + dx, j2 = (cy + 2 * dy) * W + cx + 2 * dx; if (cx + 2 * dx < 0 || cx + 2 * dx >= W || cy + 2 * dy < 0 || cy + 2 * dy >= W) continue; if ([0, 1, 2].some((t) => C.has(t * 1024 + j) || C.has(t * 1024 + j2)) || m.tiles[j].canopy || m.tiles[j2].canopy) continue; return { seed, x, y, d, cx, cy, dx, dy }; } } } return null; })();
  assert.ok(pick, 'a bridge cell over open air'); const { seed, x, y, d, cx, cy, dx, dy } = pick!;
  const g = loadAt(seed, x, y); g.save.glider = true; g.player.x = cx; g.player.y = cy - .25; g.setRoofDeck(roofDeckIndex(g.map).byId.get(d.id)); const dr = drive(g); dr.go(0, 0, 2);
  const snap = JSON.parse(JSON.stringify(g.exportSnapshot(dr.now()))); const r: any = new Game(migrateSave(snap), 20000); r.enemies = []; assert.equal(r.standingDeck()?.id, d.id, 'resumed mid-bridge'); drive(r, 20000).go(0, 0, 4); assert.equal(r.standingDeck()?.id, d.id);
  for (let q = 0; q < HZ * 2 && !g.fall; q++) dr.go(dx, dy); assert.ok(g.fall, 'a fall off the bough'); dr.go(dx, dy, 3, true); dr.go(0, 0, 4); assert.ok(g.glide, 'Jump opens the glider');
  const { seed: s2, x: x2, y: y2, m } = groves()[0], t = companions(m)[0], C = cellsOf(m), cell = [...C.entries()].find(([k, dd]) => k < 1024 && dd.level === t.top && Math.abs(k % W - t.x0) <= t.size && Math.abs(Math.floor(k / W) - t.y0) <= t.size)!;
  const h = loadAt(s2, x2, y2); h.player.x = cell[0] % W; h.player.y = Math.floor(cell[0] / W) - .25; h.setRoofDeck(roofDeckIndex(h.map).byId.get(cell[1].id)); const hd = drive(h); hd.go(0, 0, 2);
  const r2: any = new Game(migrateSave(JSON.parse(JSON.stringify(h.exportSnapshot(hd.now())))), 20000); r2.enemies = []; assert.equal(r2.standingDeck()?.id, cell[1].id, 'resumed on the companion\'s crown deck'); drive(r2, 20000).go(0, 0, 4); assert.equal(r2.standingDeck()?.level, t.top);
  assert.equal(hudLevelOf(r2, W), t.top, 'the HUD names its level'); void fallDamage;
});

test('nothing on the ground reaches her up in a grove: a Strata Eel under a bridge loses interest, and no murk, water or lava under a cell hurts', () => {
  let held = 0;
  for (const { seed, x, y, m } of groves()) { if (held >= 4) break; const C = cellsOf(m), b = paths(m, 'bridge')[0]; if (!b) continue; const i = b.cells[Math.floor(b.cells.length / 2)], d = C.get(i); if (!d) continue;
    const g = loadAt(seed, x, y), spot = { x: i % W, y: Math.floor(i / W) - .25 }, eel = g.createEnemyFromSpawn({ id: 't-eel', kind: 'strataEel', x: spot.x + 1, y: spot.y + .2 }); eel.aggro = true; g.enemies.push(eel);
    let t = 1000, lost = 0; for (let k = 0; k < HZ * 20; k++) { Object.assign(g.player, spot); g.setRoofDeck(roofDeckIndex(g.map).byId.get(d.id)); g.player.hp = g.player.maxHp; g.player.invulnerableUntil = 0; const hp = g.player.hp; g.update(1 / HZ, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, t += 1000 / HZ); lost += Math.max(0, hp - g.player.hp); }
    assert.equal(lost, 0, `${seed} ${x},${y}: the eel far below never lands a blow`); assert.equal(eel.farBelow, true); held++; }
  assert.ok(held >= 3, `${held} bridges held`);
  let checked = 0;
  for (const { seed, x, y, m } of groves()) { const X = roofDeckIndex(m);
    for (const d of X.decks) if (d.canopy) for (const i of d.cells) { const t = m.tiles[i]; if (!(MIRE.rotKinds.includes(t.kind) || /water|lava|mire|bog|pool|tide|abyss|canyon/i.test(String(t.kind)))) continue; if (checked >= 12) break;
      const g = loadAt(seed, x, y); g.player.x = i % W; g.player.y = Math.floor(i / W) - .25; g.setRoofDeck(roofDeckIndex(g.map).byId.get(d.id)); drive(g).go(0, 0, HZ * 2); checked++;
      assert.equal(g.player.hp, g.save.maxHp, `${seed} ${x},${y} over ${t.kind}`); assert.ok(g.standingDeck() && g.onCanopyLayer()); } }
  void checked; // groves over hurtful ground are rare in the sample; each one found is held
});

test('the climb from the ground stays walkable in a grove (one jump at most, no Rift Step), and the companions\' crowns are walked to from the crown', () => {
  let climbed = 0;
  for (const { seed, x, y, m } of groves()) { if (m.canopy.form !== 'broad' || climbed >= 3) continue; const g = loadAt(seed, x, y), c = g.map.canopy, mm = g.map;
    const dist = new Map<any, number>(), q: any[] = []; for (const t of mm.tiles) if (t.kind === 'canopyTrunk' && t.elev === c.top && t.x >= c.x0 && t.x < c.x0 + c.size && t.y >= c.y0 && t.y < c.y0 + c.size) { dist.set(t, 0); q.push(t); }
    for (let i = 0; i < q.length; i++) { const a = q[i]; for (const [dx, dy] of N4) { const b = mm.tiles[(a.y + dy) * W + a.x + dx]; if (!b || dist.has(b) || b.blocked || Math.abs((b.elev || 0) - (a.elev || 0)) > 1 || (!b.canopy && !(a.canopy && a.elev === 1))) continue; dist.set(b, dist.get(a) + 1); q.push(b); } }
    const tile = () => mm.tiles[tileNow(g)], ground = mm.tiles.filter((t: any) => !t.canopy && dist.has(t)).sort((a: any, b: any) => dist.get(a) - dist.get(b))[0]; assert.ok(ground, `${seed} ${x},${y}: ground beside the first limb`);
    g.player.x = ground.x; g.player.y = ground.y - .25; const d = drive(g); d.go(0, 0, 2); let guard = 0, jumped = 0;
    while (guard++ < 200) { const u = tile(); if (u.kind === 'canopyTrunk' && u.elev === c.top) break;
      const next = N4.map(([dx, dy]) => mm.tiles[(u.y + dy) * W + u.x + dx]).filter((t: any) => t && dist.has(t) && Math.abs((t.elev || 0) - (u.elev || 0)) <= 1 && dist.get(t) < (dist.get(u) ?? Infinity)).sort((a: any, b: any) => dist.get(a) - dist.get(b))[0];
      assert.ok(next, `${seed} ${x},${y}: a way on from ${u.x},${u.y}`); const sx = Math.sign(next.x - u.x), sy = Math.sign(next.y - u.y), jump = !u.canopy; if (jump) jumped++; d.go(sx, sy, 1, jump); for (let i = 0; i < 40 && tile() === u; i++) d.go(sx, sy);
      assert.ok(!g.fall && g.player.hp === g.save.maxHp, `${seed} ${x},${y}: no fall on the way`); }
    assert.equal(tile().kind, 'canopyTrunk'); assert.equal(g.playerLevel(), c.top, 'on the climbed crown'); assert.ok(jumped <= 1, `${jumped} jumps`); climbed++;
    for (const t of companions(mm)) { const C = cellsOf(mm), target = [...C.entries()].find(([k, dd]) => k < 1024 && dd.level === t.top && Math.abs(k % W + .5 - (t.x0 + t.size / 2)) <= t.size / 2 + 1 && Math.abs(Math.floor(k / W) + .5 - (t.y0 + t.size / 2)) <= t.size / 2 + 1);
      assert.ok(target && route(mm, crownKeys(mm), target[0]), `${seed} ${x},${y}: the companion at ${t.x0},${t.y0} walked to`); } }
  assert.ok(climbed >= 2, `${climbed} grove climbs`);
});

// the 41 fingerprints: taken on the round 2 branch (release 1396, 5478d2ca91) before this change, the same sections that are groves at 42
test('older ground keeps its trees byte for byte: landscape 41 and 40 sections that grow groves at 42; the same grove every load', () => {
  for (const [seed, x, y, h41, h40] of [['CLIMB18', 82, 18, 'ec4e3d31cc16a4ca', 'c85735781e144d6d'], ['CLIMB18', 72, 17, '2c7444d7a25737d3', '6b14b1490afb593b'], ['GROVE-3', 69, 18, '234c94de7d9ab2a7', '64bc4e6a7ef8d355'], ['SURVEY19', 183, 18, '5da69487e1fc5ce7', '86705d26cbec7b95'], ['REV-X', 63, 14, '07539a9d6ee7bd88', 'd71ed6945619f8b7']] as const) {
    const make = (pin: number) => { const s: any = freshSave(); s.seed = seed; s.atlas = { [`${x},${y}`]: { landscapeVersion: pin } }; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); return g.map; };
    const a = make(41), b = make(40); assert.equal(a.canopy.version, 25); assert.ok(!companions(a).length); assert.equal(fp(a), h41, `${seed} ${x},${y} at 41`); assert.equal(fp(b), h40, `${seed} ${x},${y} at 40`);
    const n = loadAt(seed, x, y).map; assert.ok(companions(n).length, `${seed} ${x},${y}: a grove at 42`); assert.equal(fp(loadAt(seed, x, y).map), fp(n), 'two fresh loads match'); }
});

const riteSpot = (() => { let spot: any = null; return () => { for (let x = 4; x < 80 && !spot; x++) for (let y = -30; y < 30 && !spot; y++) if (saplingHere('RITE1', x, y)) { const g = loadAt('RITE1', x, y, 0); if (g.map.objects.some((q: any) => q.kind === 'saplingDais')) spot = [x, y]; } return spot; }; })();
test('a rite\'s tree at 25 is offered the wake once more, to the newest (27: features up top); at 27 no roots, the same tree every load', () => {
  const [x, y] = riteSpot(), make = (rec: any) => { const s: any = freshSave(); s.seed = 'RITE1'; s.ascendancy = { [`${x},${y}`]: rec }; const g: any = new Game(migrateSave(s), 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); g.enemies = []; return g; };
  const old = make({ tries: 1, done: true, risen: true, bloom: false, tree: 25 }); assert.equal(old.map.canopy.version, 25); const roots = old.map.objects.find((o: any) => o.kind === 'crownRoots'); assert.ok(roots);
  old.player.x = roots.x; old.player.y = roots.y; assert.ok(old.interact('wake', roots.id).ok); const rec = old.save.ascendancy[`${x},${y}`]; assert.equal(rec.tree, 29); assert.equal(old.map.canopy.version, 29);
  const now = make({ tries: 1, done: true, risen: true, bloom: false, tree: 29 }); assert.ok(!now.map.objects.some((o: any) => o.kind === 'crownRoots')); assert.equal(fp(now.map), fp(make({ ...rec }).map));
});

// the upward faces of a mesh binned by tile, and the heights of the walked tops over (X, Y)
function walkedTops(a: any) { const bins = new Map<number, number[]>();
  for (let t = 0; t + 2 < a.verts; t += 3) { const o = t * OUTDOOR_FLOATS; if (a.data[o + 5] < .3) continue; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let k = 0; k < 3; k++) { const q = (t + k) * OUTDOOR_FLOATS; x0 = Math.min(x0, a.data[q]); x1 = Math.max(x1, a.data[q]); y0 = Math.min(y0, a.data[q + 1]); y1 = Math.max(y1, a.data[q + 1]); }
    for (let y = Math.floor(y0); y <= Math.floor(y1 - 1e-6); y++) for (let x = Math.floor(x0); x <= Math.floor(x1 - 1e-6); x++) { if (x < 0 || y < 0 || x >= W || y >= W) continue; const k = y * W + x; if (!bins.has(k)) bins.set(k, []); bins.get(k)!.push(t); } }
  return (X: number, Y: number) => { const out: number[] = []; for (const t of bins.get(Math.floor(Y) * W + Math.floor(X)) || []) { const P = [0, 1, 2].map((k) => { const q = (t + k) * OUTDOOR_FLOATS; return [a.data[q], a.data[q + 1], a.data[q + 2]]; });
      const d = (P[1][1] - P[2][1]) * (P[0][0] - P[2][0]) + (P[2][0] - P[1][0]) * (P[0][1] - P[2][1]); if (Math.abs(d) < 1e-9) continue; const l0 = ((P[1][1] - P[2][1]) * (X - P[2][0]) + (P[2][0] - P[1][0]) * (Y - P[2][1])) / d, l1 = ((P[2][1] - P[0][1]) * (X - P[2][0]) + (P[0][0] - P[2][0]) * (Y - P[2][1])) / d, l2 = 1 - l0 - l1;
      if (l0 < -1e-6 || l1 < -1e-6 || l2 < -1e-6) continue; out.push(l0 * P[0][2] + l1 * P[1][2] + l2 * P[2][2]); } return out; }; }
test('Close View: bridges swept as boughs; every grove cell\'s walked top at its footing; a grove budgeted as a whole (worst full under 60k), the same each build', () => {
  const worst: any = {};
  try { for (const { seed, x, y, m } of groves().slice(0, 8)) { const R = outdoorRelief(m), C = cellsOf(m), SF = canopyLimbSurface(m), br = paths(m, 'bridge').flatMap((p: any) => p.cells.slice(1, -1));
    assert.ok(br.every((i: number) => !C.has(i) || SF.limbs.has(i) || SF.platformCells.has(i)), `${seed} ${x},${y}: every bridge cell is a bough's`); assert.ok(SF.runs.length > 0);
    for (const q of ['low', 'balanced', 'full']) { outdoorTreeDressQuality(q); const a = outdoorMesh(m, outdoorSky(m), R); assert.ok(a.dressing <= greatTreeDressBound(m) && greatTreeDressBound(m) <= GREAT_TREE_DRESS.grove.maxVerts[q], `${q}: ${a.dressing}`); worst[q] = Math.max(worst[q] || 0, a.dressing);
      if (q === 'balanced') assert.equal(outdoorMesh(m, outdoorSky(m), R).dressing, a.dressing, 'the same each build');
      const tops = walkedTops(a); for (const [k, d] of C) { const i = k % 1024, px = i % W + .5, py = Math.floor(i / W) + .5, want = outdoorRoofZ(d, px, py, R); assert.ok(tops(px, py).some((z) => Math.abs(z - want) < .1), `${seed} ${x},${y} ${q}: a top on (${i % W},${Math.floor(i / W)}) at ${want.toFixed(2)}`); } } } }
  finally { outdoorTreeDressQuality('balanced'); }
  assert.ok(worst.full < 60000, JSON.stringify(worst));
});

test('Close View: no leaf mass hangs into the head room she walks in (over a step\'s height), on any cell of any tier (an upper floor\'s fringe kept off the walk beneath it)', () => {
  const H = GREAT_TREE_DRESS.headroom; let cells = 0;
  const tiered = trees().filter((q) => q.m.canopyDecks.some((d: any) => d.tier)).slice(0, 4).map((q) => ({ ...q, m: loadAt(q.seed, q.x, q.y).map })); const old = (() => { const out: any[] = []; for (let y = 14; y < 40 && out.length < 3; y++) for (let x = 70; x < 90 && out.length < 3; x++) { if (!wonderAt('CLIMB18', x, y, 'tree')) continue; const m = loadAt('CLIMB18', x, y, 41).map; if (m.canopyDecks?.some((d: any) => d.tier)) out.push({ m }); } return out; })();
  for (const { m } of [...tiered, ...old]) { const a = outdoorMesh(m, outdoorSky(m), outdoorRelief(m)), C = cellsOf(m), air = new Map<number, number[]>(); for (const [, d] of C) for (const i of d.cells) { if (!air.has(i)) air.set(i, []); air.get(i)!.push(d.level * K); }
    for (let v = a.verts - a.dressing; v < a.verts; v++) { const o = v * OUTDOOR_FLOATS; if ((a.data[o + 9] !== 4 && a.data[o + 9] !== GREAT_TREE_DRESS.polish.sway.mat) || a.data[o + 5] > .95) continue; /* round 6: the swaying leaves (material 10) too */ const X = Math.floor(a.data[o]), Y = Math.floor(a.data[o + 1]), z = a.data[o + 2]; for (const zl of air.get(Y * W + X) || []) assert.ok(!(z > zl + K + .25 && z < zl + H - .2), `a leaf at (${a.data[o].toFixed(2)},${a.data[o + 1].toFixed(2)}) ${z.toFixed(2)} in the air over a deck at ${zl.toFixed(2)}`); }
    cells += C.size; }
  assert.ok(cells > 500, `${cells} cells`);
});

// Close View's near window (CANOPY_WINDOW): up on the canopy the occluder is wide at the eye, so leaf masses and boughs round the
// camera are cut away; on the ground it is not.
import { CLOSE_VIEW_HOOKS, closeViewShowing, closeViewOccluder, closeViewOccluderAlpha, resetCloseViewCamera, setCloseViewCanvasFactory, CANOPY_WINDOW } from '../src/close-view.ts';
import { resetCloseViewGL } from '../src/close-view-gl.ts';
function ctx2d() { return new Proxy({ canvas: null as any, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) },
  { get: (o: any, k: any) => k in o ? o[k] : () => {}, set: (o: any, k: any, v: any) => { o[k] = v; return true; } }); }
class StubGL { constructor() { let next = 1; const c = new Map(); return new Proxy(this, { get: (o: any, k: any) => { if (k in o) return o[k]; if (typeof k === 'string' && /^[A-Z][A-Z0-9_]+$/.test(k)) { if (!c.has(k)) c.set(k, next++); return c.get(k); } return () => {}; } }); }
  isContextLost() { return false; } getError() { return (this as any).NO_ERROR; } getExtension() { return null; } createShader() { return {}; } getShaderParameter() { return true; }
  createProgram() { return {}; } getProgramParameter(_p: any, k: any) { return k === (this as any).ACTIVE_UNIFORMS || k === (this as any).ACTIVE_ATTRIBUTES ? 0 : true; } createBuffer() { return {}; } createVertexArray() { return {}; } createTexture() { return {}; } }
function withGPU(run: () => void) {
  const prev = (globalThis as any).WebGL2RenderingContext, gl: any = new StubGL(); let made = 0; (globalThis as any).WebGL2RenderingContext = StubGL;
  setCloseViewCanvasFactory(() => { if (++made === 1) return { width: 390, height: 844, getContext: () => ctx2d() }; return { width: 390, height: 844, addEventListener() {}, getContext: (k: string) => k === 'webgl2' ? gl : ctx2d() }; });
  CLOSE_VIEW_HOOKS.gl = true; resetCloseViewGL(); resetCloseViewCamera();
  try { run(); } finally { CLOSE_VIEW_HOOKS.gl = null; resetCloseViewGL(); resetCloseViewCamera(); setCloseViewCanvasFactory(null); if (prev === undefined) delete (globalThis as any).WebGL2RenderingContext; else (globalThis as any).WebGL2RenderingContext = prev; }
}
test('Close View\'s near window: on the canopy (a bridge, a companion\'s crown) leaves round the eye are cut away and her deck under her is not; on the ground no near window', () => withGPU(() => {
  const { seed, x, y, m } = groves()[0], C = cellsOf(m), spots = [paths(m, 'bridge')[0]?.cells[2], paths(m, 'crown')[0]?.cells[0]].filter((i) => i != null && C.has(i)); assert.ok(spots.length >= 1);
  for (const i of spots) { const g = loadAt(seed, x, y), screen = ctx2d(); screen.canvas = { width: 390, height: 844 }; g.save.overworldCloseView = true; g.presentation = { effectiveQuality: 'low', reduceMotion: true };
    g.player.x = i % W; g.player.y = Math.floor(i / W) - .25; g.setRoofDeck(roofDeckIndex(g.map).byId.get(C.get(i).id)); drive(g).go(0, 0, 2); resetCloseViewCamera(); let t = 90000; for (let k = 0; k < 6; k++) { render(screen, g, 390, 844, t); t += 33; }
    assert.equal(closeViewShowing(g), true); const O = closeViewOccluder(); assert.ok(O.on); assert.equal(O.near, CANOPY_WINDOW.radius);
    const [ex, ey, ez] = O.eye, [bx, by, bz] = O.body, L = Math.hypot(bx - ex, by - ey, bz - ez), ux = (bx - ex) / L, uy = (by - ey) / L, uz = (bz - ez) / L, s = Math.min(.8, L / 3);
    const sideX = -uy / Math.hypot(ux, uy), sideY = ux / Math.hypot(ux, uy), leaf = [ex + ux * s + sideX * 1.1, ey + uy * s + sideY * 1.1, ez + uz * s]; // a mass a tile beside the line, just past the eye
    assert.ok(closeViewOccluderAlpha(leaf[0], leaf[1], leaf[2]) < 1, 'a leaf mass beside the eye is cut away');
    const feet = C.get(i).level * K; assert.equal(closeViewOccluderAlpha(i % W + .5, Math.floor(i / W) + .5, feet), 1, 'her own deck under her stays whole'); }
  const g = loadAt(seed, x, y), screen = ctx2d(); screen.canvas = { width: 390, height: 844 }; g.save.overworldCloseView = true; g.presentation = { effectiveQuality: 'low', reduceMotion: true };
  const open = g.map.tiles.find((t: any) => !t.canopy && !t.blocked && !(t.elev > 0) && Math.hypot(t.x - 16, t.y - 16) < 6); g.setRoofDeck(null); g.player.x = open.x; g.player.y = open.y - .25; drive(g).go(0, 0, 2); resetCloseViewCamera(); let t = 90000; for (let k = 0; k < 6; k++) { render(screen, g, 390, 844, t); t += 33; }
  assert.equal(closeViewOccluder().near, 0, 'on the ground, no near window');
}));
