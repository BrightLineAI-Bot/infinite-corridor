// The great tree's canopy layer (Tim, 2026-12-23: "so they feel like actual habitats, things we can walk on and walk around. The top
// can be bigger than the base... They're essentially separate levels: a platform and ground that we draw up there. We should change the
// rules to enable this"). From landscape 39 (trees.ts TREES_V23) a great tree carries walkable cells at their own heights over the
// ground (map.canopyDecks): a crown deck far wider than the trunk and winding walkways. The game stands on them as on a roof deck
// (roof-decks.ts roofDeckIndex), walked onto from wood at their height (game.ts CANOPY_LAYER). A rite's tree risen before can be woken
// at its roots, once (ascendancy.ts ASCENDANCY.wake).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, CANOPY_LAYER, FALL } from '../src/game.ts';
import { LANDSCAPE_VERSION, fallDamage } from '../src/landscape.ts';
import { TREES_V23, TREES_V24, TREES_V25, TREES_V26 } from '../src/trees.ts';
const LAYER_MAX = TREES_V26.max + TREES_V25.tiers.max.reduce((a: number, b: number) => a + b, 0); // the network's tier and the upper tiers (landscape 42: a grove's network tier)
import { wonderAt } from '../src/wonders.ts';
import { roofDeckIndex, roofDeckAt } from '../src/roof-decks.ts';
import { ASCENDANCY, saplingHere } from '../src/ascendancy.ts';
import { outdoorRelief, outdoorRoofZ, outdoorMesh, outdoorSky, outdoorTreeDressQuality, greatTreeDressBound, GREAT_TREE_DRESS, OUTDOOR, OUTDOOR_FLOATS } from '../src/close-view-outdoor.ts';

const W = 32, HZ = 30, K = OUTDOOR.terrain.canopyLevel;
// Round 5 (TREES_V28): the sweeps run with the canopy's own creatures present (their blows made harmless, so a blow never stands in for a fall); every other creature is cleared as before.
const canopyLife = (g: any) => { if (!g.lifeHarmless) { const hurt = g.packHurt.bind(g); g.packHurt = (src: any, ...rest: any[]) => src?.canopyActor ? false : hurt(src, ...rest); g.lifeHarmless = true; } return g.enemies.filter((e: any) => e.canopyActor); };
const loadAt = (seed: string, x: number, y: number, pin = 0) => { const s: any = freshSave(); s.seed = seed; s.maxHp = 400; if (pin) s.atlas = { [`${x},${y}`]: { landscapeVersion: pin } }; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); g.enemies = canopyLife(g); g.map.enemySpawns = []; g.player.hp = g.player.maxHp = g.save.maxHp; return g; };
const fp = (m: any) => createHash('sha256').update(JSON.stringify([m.canopy, m.canopyDecks || null, m.tiles.filter((t: any) => t.canopy).map((t: any) => [t.x, t.y, t.kind, t.elev, t.slope, t.leaves, t.pad])])).digest('hex').slice(0, 16);
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const drive = (g: any, t0 = 5000) => { let t = t0; return { go(sx: number, sy: number, n = 1, jump = false) { for (let i = 0; i < n; i++) { let j = jump && i === 0; g.enemies = canopyLife(g); g.update(1 / HZ, { state: { x: sx, y: sy }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: () => false }, t += 1000 / HZ); } }, now: () => t }; };
let sample: any[] | null = null;
const trees = () => { if (sample) return sample; sample = [];
  for (const seed of ['CLIMB18', 'SURVEY19', 'GROVE-3']) { let n = 0; for (let y = 14; y < 120 && n < 3; y++) for (let x = 14; x < 120 && n < 3; x++) { if (!wonderAt(seed, x, y, 'tree')) continue; const g = loadAt(seed, x, y); if (!g.map.canopyDecks?.length) continue; n++; sample.push({ seed, x, y }); } }
  return sample; };
// a deck cell beside the crown at the crown's level, and the direction from the crown onto it
function crownEdge(g: any) {
  const m = g.map, c = m.canopy, X = roofDeckIndex(m);
  for (const d of X.decks) if (d.canopy && d.level === c.top) for (const i of d.cells) { const x = i % W, y = Math.floor(i / W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = m.tiles[(y - dy) * W + x - dx]; if (t?.kind === 'canopyTrunk' && t.elev === c.top) return { x, y, dx, dy, deck: d }; } }
  return null;
}

test('the tables, and the layer: a crown deck far wider than the trunk, over open ground, every cell reached from the crown a level at a time', () => {
  assert.equal(LANDSCAPE_VERSION, 46); assert.equal(TREES_V23.since, 39); assert.equal(TREES_V23.version, 23); assert.equal(CANOPY_LAYER.step, 1); assert.equal(ASCENDANCY.treeVersion, 29); assert.equal(ASCENDANCY.wake.version, 29);
  const S = trees(); assert.ok(S.length >= 6, `${S.length} trees`);
  for (const { seed, x, y } of S) {
    const g = loadAt(seed, x, y), m = g.map, c = m.canopy, cells = m.canopyDecks.flatMap((d: any) => d.cells);
    assert.equal(c.version, 29); assert.ok(cells.length >= 40 && cells.length <= LAYER_MAX, `${seed} ${x},${y}: ${cells.length} cells`);
    const xs = cells.map((i: number) => i % W), ys = cells.map((i: number) => Math.floor(i / W)); assert.ok(Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 1 >= 9, 'at least 9 tiles across');
    for (const i of cells) { const t = m.tiles[i]; assert.ok(!t.blocked && t.kind !== 'canopyTrunk', 'over open ground or low wood'); assert.ok(!(t.elev > c.top - TREES_V23.deck.headroom), 'the climb keeps its air'); }
    assert.ok(cells.filter((i: number) => !m.tiles[i].canopy && !(m.tiles[i].elev > 0)).length >= 20, 'most of it overhangs the ground, which is left as it was');
    const X = roofDeckIndex(m); assert.equal(X.decks.filter((d: any) => d.canopy).length, m.canopyDecks.length, 'the game reads every deck');
    assert.equal(fp(m), fp(loadAt(seed, x, y).map), 'the same layer each load');
  }
});

test('standable at its height in both views: walking off the crown onto an overhang, up and along, with no fall', () => {
  for (const { seed, x, y } of trees().slice(0, 5)) {
    const g = loadAt(seed, x, y), c = g.map.canopy, e = crownEdge(g); assert.ok(e, `${seed} ${x},${y}: a deck cell beside the crown`);
    g.player.x = e.x - e.dx; g.player.y = e.y - e.dy - .25; const d = drive(g); d.go(0, 0, 3);
    assert.equal(g.map.tiles[Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5)].kind, 'canopyTrunk', 'on the crown');
    for (let i = 0; i < HZ && !g.standingDeck(); i++) d.go(e.dx, e.dy);
    const on = g.standingDeck(); assert.ok(on, `${seed} ${x},${y}: on the canopy`); assert.equal(on.level, c.top); assert.equal(g.fall, null); assert.equal(g.player.hp, g.save.maxHp);
    assert.equal(g.playerLevel(), c.top, 'its level is the Wayfarer\'s (reach, falls, the crown\'s separation)');
    const under = g.map.tiles[Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5)]; assert.ok(!under.canopy || under.elev < c.top - 3, 'over the ground, or wood far below');
    const deck = roofDeckAt(g.map, g.player.x + .5, g.player.y + .75); assert.ok(deck?.canopy);
    assert.equal(outdoorRoofZ(deck, g.player.x + .5, g.player.y + .75, outdoorRelief(g.map)), c.top * K, 'Close View stands the feet at its level, at the tree\'s scale');
    d.go(e.dx, e.dy, 6); assert.ok(g.standingDeck() || g.fall || g.map.tiles[Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5)].canopy, 'on along it, or off its edge');
  }
});

test('off the edge: a fall from its height by the fall rules; Jump in it opens the glider over a great tree', () => {
  const { seed, x, y } = trees()[0], g = loadAt(seed, x, y), c = g.map.canopy, X = roofDeckIndex(g.map), lv = new Map<number, number>(); for (const dk of X.decks) if (dk.canopy) for (const i of dk.cells) lv.set(i, dk.level);
  // a cell at the crown's level with open ground (no cell, no wood) on one side
  let edge: any = null; for (const [i, L] of lv) { if (L !== c.top) continue; const cx = i % W, cy = Math.floor(i / W); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (cy + dy) * W + cx + dx, t = g.map.tiles[j]; if (t && !lv.has(j) && !t.canopy && !t.blocked && !(t.elev > 0) && !lv.has((cy + 2 * dy) * W + cx + 2 * dx)) { edge = { cx, cy, dx, dy }; break; } } if (edge) break; }
  assert.ok(edge, 'an open edge'); const dk = X.decks.find((q: any) => q.cells.includes(edge.cy * W + edge.cx));
  g.player.x = edge.cx; g.player.y = edge.cy - .25; g.setRoofDeck(dk); const d = drive(g), d0 = g.save.worldFlags.deaths || 0; d.go(0, 0, 2); assert.ok(g.standingDeck(), 'stood on it');
  let fell = false; for (let i = 0; i < HZ * 2 && !g.fall && !g.glide; i++) d.go(edge.dx, edge.dy); fell = !!(g.fall || g.glide); assert.ok(fell, 'a fall begins');
  const from = g.fall ? g.fall.from : g.glide?.z; assert.ok(from >= c.top - .01, `from the deck's height (${from})`);
  for (let i = 0; i < HZ * 12 && (g.fall || (g.glide && !g.glide.open)) && (g.save.worldFlags.deaths || 0) === d0; i++) d.go(0, 0);
  assert.equal((g.save.worldFlags.deaths || 0) - d0, fallDamage(c.top, 100) >= 100 ? 1 : 0, 'the fall table: from that high it kills');
  // the same step with the glider found: the fall is the great tree's, and Jump opens it
  const h = loadAt(seed, x, y); h.save.glider = true; h.player.x = edge.cx; h.player.y = edge.cy - .25; h.setRoofDeck(dk); const e2 = drive(h); e2.go(0, 0, 2);
  for (let i = 0; i < HZ * 2 && !h.fall && !h.glide; i++) e2.go(edge.dx, edge.dy); assert.equal(h.fall?.tree, true, 'a tree fall'); e2.go(edge.dx, edge.dy, 1, true); for (let i = 0; i < 4 && !h.glide; i++) e2.go(edge.dx, edge.dy, 1, true);
  assert.equal(h.glide?.open, true, 'the glider opens');
});

test('exact resume while standing on an overhang', () => {
  const { seed, x, y } = trees()[1], g = loadAt(seed, x, y), e = crownEdge(g); g.player.x = e.x - e.dx; g.player.y = e.y - e.dy - .25; const d = drive(g); d.go(0, 0, 2);
  for (let i = 0; i < HZ && !g.standingDeck(); i++) d.go(e.dx, e.dy); d.go(e.dx, e.dy, 4); const on = g.standingDeck(); assert.ok(on);
  const snap = JSON.parse(JSON.stringify(g.exportSnapshot(d.now()))); assert.deepEqual(snap.session.playerRuntime.roofDeck, { id: on.id, level: on.level });
  const r: any = new Game(migrateSave(snap), 20000); r.enemies = [];
  assert.deepEqual(r.standingDeck(), g.standingDeck()); assert.deepEqual([r.player.x, r.player.y], [g.player.x, g.player.y]);
  let t = 20000; for (let i = 0; i < 4; i++) { r.enemies = []; r.update(1 / HZ, idle, t += 1000 / HZ); } assert.ok(r.standingDeck(), 'still up there'); assert.equal(r.fall, null); assert.equal(r.player.hp, g.player.hp);
});

test('the whole climb from the ground onto the deck, on foot, without Rift Step', () => {
  // the climb harness of great-tree-broad.test.ts, inline: up the limbs to the crown (no hop on a broad tree), then out onto the deck
  for (const { seed, x, y } of trees().slice(0, 4)) {
    const g = loadAt(seed, x, y), c = g.map.canopy, m = g.map, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    if (c.form !== 'broad') continue; // a broad tree is walked all the way (a spire's hops: great-tree-keel.test.ts)
    // distances to the crown over the wood, a level a step (and the one jump from the ground onto the first limb)
    const dist = new Map<any, number>(), q: any[] = []; for (const t of m.tiles) if (t.kind === 'canopyTrunk' && t.elev === c.top) { dist.set(t, 0); q.push(t); }
    for (let i = 0; i < q.length; i++) { const a = q[i]; for (const [dx, dy] of N4) { const b = m.tiles[(a.y + dy) * W + a.x + dx]; if (!b || dist.has(b) || b.blocked || Math.abs((b.elev || 0) - (a.elev || 0)) > 1 || (!b.canopy && !(a.canopy && a.elev === 1))) continue; dist.set(b, dist.get(a) + 1); q.push(b); } }
    const tileNow = () => m.tiles[Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5)];
    const ground = m.tiles.filter((t: any) => !t.canopy && dist.has(t)).sort((a: any, b: any) => dist.get(a) - dist.get(b))[0]; assert.ok(ground, 'ground beside the first limb');
    g.player.x = ground.x; g.player.y = ground.y - .25; const d = drive(g); d.go(0, 0, 2);
    let guard = 0, jumped = 0;
    while (guard++ < 200) { const u = tileNow(); if (u.kind === 'canopyTrunk' && u.elev === c.top) break;
      const next = N4.map(([dx, dy]) => m.tiles[(u.y + dy) * W + u.x + dx]).filter((t: any) => t && dist.has(t) && Math.abs((t.elev || 0) - (u.elev || 0)) <= 1 && dist.get(t) < (dist.get(u) ?? Infinity)).sort((a: any, b: any) => dist.get(a) - dist.get(b))[0];
      assert.ok(next, `${seed} ${x},${y}: a way on from ${u.x},${u.y}`); const sx = Math.sign(next.x - u.x), sy = Math.sign(next.y - u.y), jump = !u.canopy;
      if (jump) jumped++; d.go(sx, sy, 1, jump); for (let i = 0; i < 40 && tileNow() === u; i++) d.go(sx, sy);
      assert.ok(!g.fall && g.player.hp === g.save.maxHp, `${seed} ${x},${y}: no fall on the way (at ${u.x},${u.y}@${u.elev})`); }
    assert.equal(tileNow().kind, 'canopyTrunk', `${seed} ${x},${y}: on the crown`); assert.ok(jumped <= 1, 'one jump, onto the first limb');
    const e = crownEdge(g), cx = e.x - e.dx, cy = e.y - e.dy; // across the crown to the tile beside the deck cell (the crown is a square: straight lines), then out
    for (let i = 0; i < HZ * 4 && (Math.abs(g.player.x - cx) > .1 || Math.abs(g.player.y + .25 - cy) > .1); i++) { const ex = cx - g.player.x, ey = cy - .25 - g.player.y, l = Math.hypot(ex, ey); d.go(ex / Math.max(l, .4) * Math.min(1, l * 2), ey / Math.max(l, .4) * Math.min(1, l * 2)); }
    for (let i = 0; i < HZ * 2 && !g.standingDeck(); i++) d.go(e.dx, e.dy);
    assert.ok(roofDeckIndex(g.map).byId.get(g.standingDeck()?.id)?.canopy, `${seed} ${x},${y}: out on the canopy`); assert.equal(g.player.hp, g.save.maxHp);
  }
});

// The Rite's tree: a record risen before the layer is woken at its roots, once, never mid-fight, the Wayfarer set on open ground.
const riteSpot = (() => { let spot: any = null; return () => { for (let x = 4; x < 80 && !spot; x++) for (let y = -30; y < 30 && !spot; y++) if (saplingHere('RITE1', x, y)) { const g = loadAt('RITE1', x, y); if (g.map.objects.some((q: any) => q.kind === 'saplingDais')) spot = [x, y]; } return spot; }; })();
test('waking a rite\'s crown: offered at the roots of a tree risen before, asked first, once, never mid-fight; older trees untouched until then', () => {
  const [x, y] = riteSpot(), make = (rec: any) => { const s: any = freshSave(); s.seed = 'RITE1'; s.ascendancy = { [`${x},${y}`]: rec }; const g: any = new Game(migrateSave(s), 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); g.enemies = []; return g; };
  const old = make({ tries: 1, done: true, risen: true, bloom: false }); assert.equal(fp({ ...old.map, canopyDecks: undefined }).length, 16); assert.equal(old.map.canopy.version, 14); assert.ok(!old.map.canopyDecks, 'no layer until woken');
  const roots = old.map.objects.find((o: any) => o.kind === 'crownRoots'); assert.ok(roots, 'the roots by the trunk'); assert.deepEqual(roots.actions, ['wake']); assert.equal(roots.actionLabels.wake, ASCENDANCY.wake.label);
  const before = fp(old.map);
  // Act first asks; a creature on the hunt nearby refuses it
  old.player.x = roots.x; old.player.y = roots.y; const ask = old.interact(undefined, roots.id); assert.equal(ask.message, ASCENDANCY.wake.ask); assert.equal(old.interactionRequested, roots.id); assert.equal(fp(old.map), before, 'asking changes nothing');
  old.enemies = [{ id: 'hunter', kind: 'ashling', x: roots.x + 2, y: roots.y, hp: 10, maxHp: 10, aggro: true }];
  assert.equal(old.interact('wake', roots.id).ok, false); assert.equal(old.message, ASCENDANCY.wake.busy); assert.equal(old.save.ascendancy[`${x},${y}`].tree, undefined);
  old.enemies = [];
  const r = old.interact('wake', roots.id); assert.ok(r.ok, r.message); const rec = old.save.ascendancy[`${x},${y}`];
  assert.equal(rec.tree, ASCENDANCY.wake.version); assert.equal(rec.woken, true); assert.equal(old.map.canopy.version, 29); assert.ok(old.map.canopyDecks?.length, 'the canopy layer');
  const w = 32, u = old.map.tiles[Math.floor(old.player.y + .75) * w + Math.floor(old.player.x + .5)]; assert.ok(!u.canopy && !u.blocked && !(u.elev > 0), 'set on open ground'); assert.ok(old.player.hp > 0);
  assert.ok(!old.map.objects.some((o: any) => o.kind === 'crownRoots'), 'once: the roots are quiet now');
  const again = make({ ...rec }); assert.equal(fp(again.map), fp(old.map), 'the woken tree on every load'); assert.ok(!again.map.objects.some((o: any) => o.kind === 'crownRoots'));
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(old.save))).ascendancy[`${x},${y}`], rec, 'additive at schema 14');
});

test('older ground keeps its trees byte for byte (fingerprints from main r1382 and landscape 38)', () => {
  for (const [seed, x, y, v, form, hash] of [['CLIMB18', 70, 14, 37, 'spire', '3d863ebcf9a3cd04'], ['CLIMB18', 77, 14, 37, 'spire', 'a9bea66a19988b46'], ['SURVEY19', 184, 16, 18, 'spire', 'e274d7ec33e901aa']] as const) {
    const m = loadAt(seed, x, y, v).map; assert.equal(m.canopy?.form || null, form); assert.ok(!m.canopyDecks, 'no layer'); assert.equal(createHash('sha256').update(JSON.stringify([m.canopy, m.tiles.filter((t: any) => t.canopy).map((t: any) => [t.x, t.y, t.kind, t.elev, t.slope, t.leaves, t.pad, t.walk, t.bridge])])).digest('hex').slice(0, 16), hash); }
  const v38 = loadAt('SURVEY19', 184, 16, 38).map, v39 = loadAt('SURVEY19', 184, 16).map; assert.equal(v38.canopy.version, 22); assert.ok(!v38.canopyDecks);
  assert.deepEqual(v39.tiles.filter((t: any) => t.canopy).map((t: any) => [t.x, t.y, t.elev]), v38.tiles.filter((t: any) => t.canopy).map((t: any) => [t.x, t.y, t.elev]), 'the layer adds cells, and never moves the tree');
});

test('budgets: cells, and the drawing by tier, built once', () => {
  const { seed, x, y } = trees()[0], m = loadAt(seed, x, y).map, R = outdoorRelief(m), counts: any = {};
  try { for (const q of ['low', 'balanced', 'full']) { outdoorTreeDressQuality(q); const a = outdoorMesh(m, outdoorSky(m), R); counts[q] = a.dressing;
      assert.ok(a.dressing <= greatTreeDressBound(m), `${q}: ${a.dressing} ≤ ${greatTreeDressBound(m)}`); for (let i = 0; i < a.verts * OUTDOOR_FLOATS; i++) assert.ok(Number.isFinite(a.data[i]));
      // the deck's walked top: an upward quad at its level over every cell
      const lv = new Map<number, number>(); for (const d of m.canopyDecks) for (const i of d.cells) lv.set(i, d.level); let tops = 0;
      for (let v = 0; v < a.verts; v++) { const o = v * OUTDOOR_FLOATS; if (a.data[o + 5] < .99) continue; const X = a.data[o], Y = a.data[o + 1], Z = a.data[o + 2], i = Math.floor(Y - 1e-4) * W + Math.floor(X - 1e-4); if (lv.has(i) && Math.abs(Z - lv.get(i) * K) < 1e-4) tops++; }
      assert.ok(tops >= lv.size * 3, `${q}: the deck's tops at its level (${tops})`); } }
  finally { outdoorTreeDressQuality('balanced'); }
  assert.ok(counts.low < counts.full, JSON.stringify(counts)); assert.ok(GREAT_TREE_DRESS.layer.maxVerts.low < GREAT_TREE_DRESS.layer.maxVerts.full);
  assert.ok(m.canopyDecks.flatMap((d: any) => d.cells).length <= LAYER_MAX);
});

// Pre-publish review of 1387: a walkway that wound back beside the deck or a lower walkway left two layer cells side by side two
// levels apart; walking into the higher one was refused by the canopy rule and dropped the Wayfarer from the deck's height (GROVE-3
// 14,14: (7,20) at 27 beside (6,20) at 29). trees.ts smoothCanopyLevels strikes such pairs off; game.ts settleRoofDeck stops her at
// the edge of a deck too high beside hers, as a wall. And waking a rite's crown reloads the section: what was taken there stays taken.
const layered = (() => { let list: any[] | null = null; return () => { if (list) return list; list = [];
  for (const seed of ['GROVE-3', 'CLIMB18', 'SURVEY19', 'REV-X', 'REV-Y', 'REV-Z']) { let n = 0; for (let y = 14; y < 200 && n < 20; y++) for (let x = 14; x < 200 && n < 20; x++) { if (!wonderAt(seed, x, y, 'tree')) continue; const g = loadAt(seed, x, y); if (!g.map.canopyDecks?.length) continue; n++; list.push({ seed, x, y, g }); } }
  return list; }; })();
const N4b = [[1, 0], [-1, 0], [0, 1], [0, -1]];
test('no two layer cells side by side two levels apart, over 120 layered trees (the review\'s repros among them)', () => {
  const L = layered(); assert.ok(L.length >= 110, `${L.length} layered trees`);
  for (const [seed, x, y] of [['GROVE-3', 14, 14], ['GROVE-3', 66, 21], ['REV-X', 127, 14], ['REV-Y', 139, 15], ['REV-Z', 111, 15], ['REV-Z', 115, 17]] as const) if (!L.some((q) => q.seed === seed && q.x === x && q.y === y)) { const g = loadAt(seed, x, y); if (g.map.canopyDecks?.length) L.push({ seed, x, y, g }); }
  for (const { seed, x, y, g } of L) { const lv = new Map<number, number>(); for (const d of g.map.canopyDecks) for (const i of d.cells) lv.set((d.tier || 0) * 1024 + i, d.level); // landscape 41: cells keyed by tier (TREES_V25's upper floors)
    for (const [k, l] of lv) { const i = k % 1024, t = Math.floor(k / 1024); for (const [dx, dy] of N4b) { const cx = i % W + dx, cy = Math.floor(i / W) + dy; if (cx < 0 || cx >= W) continue; const j = cy * W + cx;
      for (let u = 0; u < 4; u++) { const e = lv.get(u * 1024 + j); if (e === undefined) continue; const d = Math.abs(e - l); assert.ok(u === t ? d <= 1 : d <= 1 || d >= TREES_V24.clear, `${seed} ${x},${y}: (${i % W},${Math.floor(i / W)})@${l} t${t} beside (${cx},${cy})@${e} t${u}`); } } } }
  const g = loadAt('GROVE-3', 14, 14), lv = new Map<number, number>(); for (const d of g.map.canopyDecks) for (const i of d.cells) lv.set(i, d.level); assert.ok(!(lv.has(20 * W + 7) && lv.has(20 * W + 6) && Math.abs(lv.get(20 * W + 7) - lv.get(20 * W + 6)) >= 2), 'the reported pair is gone');
});

test('walking every layer edge into the next cell, in all four directions, never hurts or drops her off the tree (a step down a level settles as any ledge); only open air is a fall', () => {
  for (const { seed, x, y } of layered().filter((_, k) => k % 10 === 0)) {
    const g0 = loadAt(seed, x, y), X = roofDeckIndex(g0.map), byCell = new Map<number, any>(); for (const d of X.decks) if (d.canopy) for (const i of d.cells) byCell.set((d.tier || 0) * 1024 + i, d); // keyed by tier (landscape 41)
    let walked = 0;
    for (const [k, d] of byCell) for (const [dx, dy] of N4b) { const i = k % 1024, cx = i % W, cy = Math.floor(i / W), j = (cy + dy) * W + cx + dx, kj = k - i + j; if (cx + dx < 0 || cx + dx >= W || !byCell.has(kj)) continue; if (walked++ % 3) continue; // a third of the edges of each tier
      const g = loadAt(seed, x, y); g.player.x = cx; g.player.y = cy - .25; g.setRoofDeck(roofDeckIndex(g.map).byId.get(d.id)); const dr = drive(g); dr.go(0, 0, 1); dr.go(dx, dy, 14);
      for (let k = 0; k < HZ && g.fall; k++) dr.go(0, 0); // a step down a level settles (one level is free, as any ledge)
      const at = `${seed} ${x},${y}: (${cx},${cy})@${d.level} toward (${cx + dx},${cy + dy})@${byCell.get(kj).level}`;
      assert.ok(!g.fall && !g.glide && g.player.hp === g.save.maxHp, at); assert.ok(g.standingDeck() || g.map.tiles[Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5)].canopy, `still up: ${at}`); }
    assert.ok(walked > 20, `${walked} edges`);
  }
});

test('a deck too high beside the one stood on is a wall, never a drop (the movement\'s own safety net)', () => {
  const { seed, x, y } = layered()[0], g = loadAt(seed, x, y), c = g.map.canopy, e = crownEdge(g); assert.ok(e);
  // the cell beyond the crown-edge cell raised two levels, as the review's repro had it (a test-only change to the loaded map)
  const far = (e.y + e.dy) * W + e.x + e.dx, decks = g.map.canopyDecks; let moved = false; for (const d of decks) { const k = d.cells.indexOf(far); if (k >= 0) { d.cells.splice(k, 1); moved = true; } }
  if (!moved) return; g.map.canopyDecks = [...decks, { id: 'test-high', level: c.top + 2, cells: [far] }];
  g.player.x = e.x; g.player.y = e.y - .25; g.setRoofDeck(roofDeckIndex(g.map).byId.get(e.deck.id)); const d = drive(g); d.go(0, 0, 2); d.go(e.dx, e.dy, HZ);
  assert.equal(g.fall, null, 'no fall'); assert.equal(g.player.hp, g.save.maxHp); assert.equal(g.standingDeck()?.id, e.deck.id, 'held on her own deck, at its edge');
});

test('waking the crown keeps what was taken in the section: a cache and a chest pay once', () => {
  const s: any = freshSave(); s.seed = 'RITE1'; s.ascendancy = { '-33,-3': { tries: 1, done: true, risen: true, bloom: false } };
  const g: any = new Game(migrateSave(s), 0); g.rx = -33; g.ry = -3; g.loadArea('overworld', false); g.enemies = [];
  const ids = ['supply--33--3', 'lunar-cache--33--3'];
  for (const id of ids) { const o = g.map.objects.find((q: any) => q.id === id); assert.ok(o, id); g.player.x = o.x; g.player.y = o.y; assert.ok(g.interact(undefined, id).ok); assert.equal(o.state, 'used'); }
  const roots = g.map.objects.find((o: any) => o.kind === 'crownRoots'); g.player.x = roots.x; g.player.y = roots.y; assert.ok(g.interact('wake', roots.id).ok); assert.equal(g.map.canopy.version, 29);
  for (const id of ids) { const o = g.map.objects.find((q: any) => q.id === id); assert.equal(o?.state, 'used', `${id} stays taken`); const before = JSON.stringify([g.save.currency, g.save.materials, g.save.consumables]); g.player.x = o.x; g.player.y = o.y; g.interact(undefined, id); assert.equal(JSON.stringify([g.save.currency, g.save.materials, g.save.consumables]), before, `${id} pays once`); }
});

test('a glide passes under the canopy layer (it floats over open air)', () => {
  const { g } = layered()[0]; const X = roofDeckIndex(g.map), d = X.decks.find((q: any) => q.canopy), i = d.cells[0];
  assert.equal(g.deckWallAt(i % W - .5, Math.floor(i / W) - .75 + .01, d.level - 5), false);
});

// Re-review of 1389: a step down a level onto the next canopy deck opened a fall from the upper level that took about a third of a
// second to settle; turned back within it, the deck just left (now above her) did not catch her, and she fell through to the ground
// (53 of 103 down-steps over 18 trees fatal at 30 Hz). game.ts: the step settles at once (finishFall instant for a canopy step of a
// level), and a fall begun on the layer is caught by a canopy deck no higher than where it began and within a level over it.
function stepBackSweep(hz: number) {
  const out = { steps: 0, diag: 0, bad: [] as string[] };
  for (const seed of ['GROVE-3', 'REV-X', 'REV-Y', 'REV-Z', 'CLIMB18', 'SURVEY19']) { let n = 0;
    for (let y = 14; y < 140 && n < 3; y++) for (let x = 14; x < 140 && n < 3; x++) { if (!wonderAt(seed, x, y, 'tree')) continue; let g = loadAt(seed, x, y); if (!g.map.canopyDecks?.length) continue; n++;
      const lv = new Map<number, any>(); for (const d of roofDeckIndex(g.map).decks) if (d.canopy) for (const i of d.cells) lv.set(i, d);
      let T = 5000; const tick = (sx: number, sy: number) => { g.enemies = []; g.update(1 / hz, { state: { x: sx, y: sy }, consume: () => false, held: () => false }, T += 1000 / hz); };
      const at = () => Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5);
      const trial = (i: number, d: any, j: number, sx: number, sy: number, k: number, label: string) => {
        g.fall = null; g.glide = null; g.player.jumping = false; g.jumpUntil = 0; g.skyAir = null; g.player.x = i % W; g.player.y = Math.floor(i / W) - .25; g.setRoofDeck(roofDeckIndex(g.map).byId.get(d.id)); g.player.hp = g.player.maxHp = g.save.maxHp; const d0 = g.save.worldFlags.deaths || 0;
        let q = 0; for (; q < 2 * hz && at() !== j; q++) tick(sx, sy); if (at() !== j) return false; for (q = 0; q < k; q++) tick(sx, sy);
        for (q = 0; q < hz && at() !== i; q++) tick(-sx, -sy); for (q = 0; q < hz / 2; q++) tick(0, 0);
        const dead = g.player.hp <= 0 || (g.save.worldFlags.deaths || 0) > d0 || g.rx !== x || g.ry !== y;
        if (dead || g.fall || g.glide || g.player.hp < g.save.maxHp) { out.bad.push(`${label} ${seed} ${x},${y} (${i % W},${Math.floor(i / W)})@${d.level} -> (${j % W},${Math.floor(j / W)}) back after ${k} frames at ${hz} Hz: dead=${dead} fall=${!!g.fall} hp=${g.player.hp}`); if (dead) { g = loadAt(seed, x, y); } }
        return true; };
      for (const [i, d] of lv) {
        for (const [dx, dy] of N4b) { const j = i + dy * W + dx, e = lv.get(j); if (!e || Math.abs(i % W - j % W) > 1 || e.level !== d.level - 1) continue; let any = false; for (let k = 0; k <= 10; k += hz > 30 ? 1 : 2) any = trial(i, d, j, dx, dy, k, 'step') || any; if (any) out.steps++; }
        for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const j = i + dy * W + dx, a = lv.get(i + dx), b = lv.get(i + dy * W), e = lv.get(j); if (!e || !a || !b || Math.abs(i % W - j % W) > 1 || ![a.level, b.level].includes(d.level - 1) || [a, b, e].some((q) => Math.abs(q.level - d.level) > 1)) continue;
          let any = false; for (const k of [0, 3, 6, 10]) any = trial(i, d, j, dx * .7071, dy * .7071, k, 'corner') || any; if (any) out.diag++; } }
    } }
  return out;
}
test('a step down a level on the canopy, and a corner clipped across a lower cell, then turned back after 0 to 10 frames: no fall, harm or death (30 and 60 Hz)', () => {
  for (const hz of [30, 60]) { const r = stepBackSweep(hz); assert.ok(r.steps >= 60, `${r.steps} down-steps at ${hz} Hz`); assert.ok(r.diag >= 4, `${r.diag} corner clips at ${hz} Hz`); assert.deepEqual(r.bad.slice(0, 6), [], `${r.bad.length} bad at ${hz} Hz`); }
});

// Final review of 1390: (1) the ground under a deck reached her up there (REV-Z 112,14: a cell over mireWater rotted her); (2) a
// fall begun on the layer lost its `canopy` mark across a save; (3) a castle's quarter laid over a tree left its layer behind
// (B2 104,2: cells over castleWall); (4) the standard view's HUD named the ground's level up on the canopy.
import { MIRE } from '../src/water-traversal.ts';
import { hudLevelOf } from '../src/renderer.ts';
test('no ground under the layer reaches her: murk, water, lava and hazards, on every such cell of 120 trees', () => {
  let checked = 0;
  for (const { seed, x, y } of layered()) { const g0 = loadAt(seed, x, y), X = roofDeckIndex(g0.map);
    for (const d of X.decks) if (d.canopy) for (const i of d.cells) { const t = g0.map.tiles[i]; if (!(MIRE.rotKinds.includes(t.kind) || /water|lava|mire|bog|pool|tide|abyss|canyon/i.test(String(t.kind)))) continue;
      const g = loadAt(seed, x, y); g.player.x = i % W; g.player.y = Math.floor(i / W) - .25; g.setRoofDeck(roofDeckIndex(g.map).byId.get(d.id)); const rot0 = Number(g.save.rot || 0), dr = drive(g);
      dr.go(0, 0, HZ * 3); checked++;
      assert.equal(g.player.hp, g.save.maxHp, `${seed} ${x},${y} (${i % W},${Math.floor(i / W)}) over ${t.kind}`); assert.equal(Number(g.save.rot || 0), rot0, 'no rot'); assert.equal(!!g.swimming, false); assert.ok(g.standingDeck(), 'still up'); assert.equal(g.onCanopyLayer(), true); }
  }
  assert.ok(checked >= 5, `${checked} cells over ground that hurts`);
  const g = loadAt('REV-Z', 112, 14), i = 2 * W + 17, d = roofDeckIndex(g.map).decks.find((q: any) => q.canopy && q.cells.includes(i)); if (d) { g.player.x = 17; g.player.y = 1.75; g.setRoofDeck(d); drive(g).go(0, 0, HZ * 45); assert.ok(g.player.hp > 0 && (g.save.worldFlags.deaths || 0) === 0, 'standing still over the bog for 45 s'); }
});

test('no layer cell over a blocked tile, a structure or a building on 120 trees and on B2 104,2 (a castle quarter over the tree)', () => {
  const all = [...layered(), { seed: 'B2', x: 104, y: 2 }];
  for (const { seed, x, y } of all) { const m = loadAt(seed, x, y).map; if (m.canopyDecks) assert.ok(m.canopy, `${seed} ${x},${y}: no layer without its tree`);
    for (const d of m.canopyDecks || []) for (const i of d.cells) { const t = m.tiles[i]; assert.ok(!t.blocked && !t.structure && !t.buildingId && t.kind !== 'canopyTrunk', `${seed} ${x},${y}: (${i % W},${Math.floor(i / W)}) over ${t.kind}`); } }
});

test('a fall off the deck saved 3 frames in keeps its canopy mark, and turning back after the reload lands on the deck', () => {
  const { seed, x, y } = trees()[0], g = loadAt(seed, x, y), c = g.map.canopy, X = roofDeckIndex(g.map), lv = new Map<number, any>(); for (const d of X.decks) if (d.canopy) for (const i of d.cells) lv.set(i, d);
  // a step down a level whose lower cell has open air beyond it: off its far edge, then back
  let found: any = null; for (const [i, d] of lv) for (const [dx, dy] of N4b) { const j = i + dy * W + dx, e = lv.get(j); if (!e || Math.abs(i % W - j % W) > 1 || e.level !== d.level) continue; const k = j + dy * W + dx, t = g.map.tiles[k]; if (!lv.has(k) && t && !t.canopy && !t.blocked && !(t.elev > 0) && !lv.has(k + dy * W + dx) && Math.abs(j % W - k % W) <= 1) { found = { j, e, dx, dy }; break; } if (found) break; }
  assert.ok(found, 'an open edge');
  g.player.x = found.j % W; g.player.y = Math.floor(found.j / W) - .25; g.setRoofDeck(found.e); const d = drive(g); d.go(0, 0, 2);
  for (let q = 0; q < HZ * 2 && !g.fall; q++) d.go(found.dx, found.dy); assert.ok(g.fall, 'off the edge'); assert.equal(g.fall.canopy, true); d.go(found.dx * .1, found.dy * .1, 3);
  const snap = JSON.parse(JSON.stringify(g.exportSnapshot(d.now()))); assert.equal(snap.session.playerRuntime.fall.canopy, true, 'saved');
  const r: any = new Game(migrateSave(snap), 20000); r.enemies = []; assert.equal(r.fall?.canopy, true, 'restored');
  let t = 20000; for (let q = 0; q < HZ; q++) { r.enemies = []; r.update(1 / HZ, { state: { x: -found.dx, y: -found.dy }, consume: () => false, held: () => false }, t += 1000 / HZ); }
  for (let q = 0; q < HZ; q++) { r.enemies = []; r.update(1 / HZ, idle, t += 1000 / HZ); }
  assert.ok(r.player.hp > 0 && (r.save.worldFlags.deaths || 0) === 0, 'alive'); assert.ok(r.standingDeck(), 'back on the deck');
  void c;
});

test('the standard view\'s HUD names the level stood at up on the canopy', () => {
  const { seed, x, y } = trees()[0], g = loadAt(seed, x, y), e = crownEdge(g); g.player.x = e.x; g.player.y = e.y - .25; g.setRoofDeck(e.deck); drive(g).go(0, 0, 2);
  assert.equal(hudLevelOf(g, W), e.deck.level); assert.ok(hudLevelOf(g, W) > 0);
  g.setRoofDeck(null); const ground = g.map.tiles.find((t: any) => !t.canopy && !t.blocked && !(t.elev > 0)); g.player.x = ground.x; g.player.y = ground.y - .25; assert.equal(hudLevelOf(g, W), 0);
});
