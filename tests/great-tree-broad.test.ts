// The broad great tree and a steadier climb (Tim, 2026-12-23, in Close View on the crown of the tree his Rite of Ascendancy
// raised: "the top of the tree just looks like a pillar sticking out of the ground... there's no expansive platform"; "the
// branches are very stick-like, hard to navigate, hard to climb"; "nothing about climbing this tree is stable... jumping from
// platform to platform is wonky"). Measured headlessly on his tree (r1382): a jump from the ground up onto the first limb, which
// is one tile wide and entered from its side, carried a long jump (his Quickening ranks: about a second) across it and down the
// far side, so a drifting thumb never got onto the tree (TREE_FOOTING.groundLands); and in Close View the limbs were drawn
// twisted, a slope mostly flat at its lower level, the feet popping up to 1.8 tiles in one frame (close-view-outdoor.ts
// TREE_WALK). From landscape 38 (trees.ts TREES_V22) a section's great tree is a broad tree where one fits: a 4 × 4 crown deck,
// limbs two tiles wide, no hop. Older ground and a rite risen before keep their trees byte for byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, TREE_FOOTING, TREE_KEEL } from '../src/game.ts';
import { canStep, fallDamage, LETHAL_KINDS, LANDSCAPE_VERSION, growRiteTree } from '../src/landscape.ts';
import { TREES_V22, TREES_V21 } from '../src/trees.ts';
import { wonderAt } from '../src/wonders.ts';
import { ASCENDANCY, saplingHere, ensureAscendancy } from '../src/ascendancy.ts';
import { outdoorRelief, outdoorSurfaceZ, outdoorMesh, outdoorSky, outdoorScene, outdoorTreeDressQuality, GREAT_TREE_DRESS, TREE_WALK, OUTDOOR, OUTDOOR_FLOATS } from '../src/close-view-outdoor.ts';

const W = 32, idx = (x: number, y: number) => y * W + x, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], HZ = 30;
const at = (m: any, x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= W) ? null : m.tiles[idx(x, y)];
const footing = (t: any) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind);
const loadAt = (seed: string, x: number, y: number, pin = 38) => // ground first seen at landscape 38 (the broad tree's own version; 39 adds the canopy layer: great-tree-canopy-layer.test.ts)
   { const s: any = freshSave(); s.seed = seed; if (pin) s.atlas = { [`${x},${y}`]: { landscapeVersion: pin } }; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); g.enemies = []; g.map.enemySpawns = []; return g; };
const fp = (m: any) => createHash('sha256').update(JSON.stringify([m.canopy, m.tiles.filter((t: any) => t.canopy).map((t: any) => [t.x, t.y, t.kind, t.elev, t.slope, t.leaves, t.pad, t.walk, t.bridge])])).digest('hex').slice(0, 16);

// The moves the game allows out of a tile (a walk, a jump-step, a one-gap sky hop), never one that hurts.
const step = (m: any, a: any, b: any, jumping: boolean, airElev?: number) => footing(b) && canStep({ isPlayer: true, jumping, airElev }, m, W, a.x, a.y, b.x, b.y);
function movesFrom(m: any, a: any) {
  const out: any[] = [];
  for (const [dx, dy] of N4) {
    const b = at(m, a.x + dx, a.y + dy); if (!b) continue;
    if (step(m, a, b, false)) { if (fallDamage(Math.max(0, (a.elev || 0) - (b.elev || 0)), 100) === 0) out.push({ to: b, kind: 'walk', dx, dy }); }
    else if (step(m, a, b, true)) out.push({ to: b, kind: 'jump', dx, dy });
    if (!a.skyPlatform) continue;
    const L = a.elev || 0, g1 = at(m, a.x + dx, a.y + dy), g2 = at(m, a.x + 2 * dx, a.y + 2 * dy);
    if (!g1 || !g2 || g1.blocked || LETHAL_KINDS.has(g1.kind) || g1.canopy || !canStep({ isPlayer: true, jumping: true, airElev: L }, m, W, a.x, a.y, g1.x, g1.y)) continue;
    if (g2.canopy && footing(g2) && (g2.elev || 0) >= L - 1 && (g2.elev || 0) <= L + 1 && canStep({ isPlayer: true, jumping: true, airElev: L }, m, W, g1.x, g1.y, g2.x, g2.y) && fallDamage(Math.max(0, L - (g2.elev || 0)), 100) === 0) out.push({ to: g2, kind: 'hop', dx, dy });
  }
  return out;
}
// Distance (in moves, a jump or hop dearer) to the door tree's crown from every tile.
function toCrown(m: any) {
  const c = m.canopy, n = W * W, edges: any[] = Array.from({ length: n }, () => []), back: any[] = Array.from({ length: n }, () => []);
  for (const t of m.tiles) if (footing(t)) for (const mv of movesFrom(m, t)) { edges[idx(t.x, t.y)].push(mv); back[idx(mv.to.x, mv.to.y)].push({ from: idx(t.x, t.y), cost: mv.kind === 'walk' ? 1 : 3 }); }
  const dist = new Float64Array(n).fill(Infinity), done = new Uint8Array(n);
  for (const t of m.tiles) if (t.kind === 'canopyTrunk' && t.elev === c.top && t.x >= c.x0 && t.x < c.x0 + c.size && t.y >= c.y0 && t.y < c.y0 + c.size) dist[idx(t.x, t.y)] = 0;
  for (;;) { let i = -1; for (let k = 0; k < n; k++) if (!done[k] && dist[k] < Infinity && (i < 0 || dist[k] < dist[i])) i = k; if (i < 0) break; done[i] = 1; for (const e of back[i]) if (dist[i] + e.cost < dist[e.from]) dist[e.from] = dist[i] + e.cost; }
  return { dist, edges };
}
const under = (g: any) => at(g.map, Math.floor(g.player.x + .5), Math.floor(g.player.y + .75));
// The real Game up the tree with a drifting thumb (great-tree-keel.test.ts): the stick a seeded few degrees off each move, Jump
// the moment one is due; no centring, no Rift Step. Records the drawn height of the feet on every grounded frame.
function climb(g: any, lean: number, seed: number) {
  const m = g.map, { dist, edges } = toCrown(m), R = outdoorRelief(m); let rnd = (seed >>> 0) || 1, t = 10000, last = NaN, pop = 0, jumps = 0, hops = 0; const dt = 1 / HZ;
  const r = () => ((rnd = (Math.imul(rnd, 1103515245) + 12345) >>> 0) / 4294967296);
  const tick = (sx: number, sy: number, jump = false) => { let pressed = false; g.enemies = []; g.update(dt, { state: { x: sx, y: sy }, consume: (k: string) => k === 'jump' && jump && !pressed ? (pressed = true) : false, held: () => false }, t += dt * 1000);
    const air = g.player.jumping || g.fall || g.glide, z = outdoorSurfaceZ(R, g.player.x + .5, g.player.y + .75); if (!air && Number.isFinite(last)) pop = Math.max(pop, Math.abs(z - last)); last = air ? NaN : z; };
  const start = m.tiles.filter((q: any) => footing(q) && !q.canopy && dist[idx(q.x, q.y)] < Infinity).sort((a: any, b: any) => dist[idx(a.x, a.y)] - dist[idx(b.x, b.y)])[0];
  if (!start) return { ok: false, why: 'no climb' };
  g.player.x = start.x; g.player.y = start.y - .25; g.player.hp = g.player.maxHp = g.save.maxHp; const hp0 = g.player.hp;
  for (let n = 0; n < 300; n++) {
    if (g.player.hp < hp0 || g.glide || g.player.hp <= 0) return { ok: false, why: `fell by ${under(g)?.x},${under(g)?.y}` };
    const u = under(g), d = dist[idx(u.x, u.y)];
    if (d === 0) return { ok: true, top: u.elev, pop, jumps, hops };
    if (d === Infinity) return { ok: false, why: `stranded on ${u.x},${u.y}@${u.elev}` };
    const mv = edges[idx(u.x, u.y)].filter((q: any) => dist[idx(q.to.x, q.to.y)] < Infinity).sort((a: any, b: any) => (dist[idx(a.to.x, a.to.y)] + (a.kind === 'walk' ? 1 : 3)) - (dist[idx(b.to.x, b.to.y)] + (b.kind === 'walk' ? 1 : 3)))[0];
    const k = (r() * 2 - 1) * lean, sx = mv.dx + (mv.dy ? k : 0), sy = mv.dy + (mv.dx ? k : 0);
    if (mv.kind === 'walk') { for (let i = 0; i < 60 && under(g) === u; i++) tick(sx, sy); }
    else { if (mv.kind === 'hop') hops++; else jumps++; tick(sx, sy, true); for (let i = 0; i < 60 && (t < g.jumpUntil || under(g) === u); i++) tick(sx, sy); }
  }
  return { ok: false, why: 'too long' };
}

// Broad trees on new ground across three journeys (the sample is the same every run).
const SEEDS = ['CLIMB18', 'SURVEY19', 'GROVE-3'];
let sample: any[] | null = null;
const broad = () => { if (sample) return sample; sample = [];
  for (const seed of SEEDS) { let n = 0; for (let y = 14; y < 120 && n < 3; y++) for (let x = 14; x < 120 && n < 3; x++) { if (!wonderAt(seed, x, y, 'tree')) continue; const g = loadAt(seed, x, y); if (g.map.canopy?.form !== 'broad') continue; n++; sample.push({ seed, x, y }); } }
  return sample; };

test('the tables: landscape 38 grows the broad tree; the footing and walkway rules', () => {
  assert.ok(LANDSCAPE_VERSION >= 38); assert.equal(TREES_V22.since, 38); assert.equal(TREES_V22.version, 22); assert.ok(TREES_V22.since > TREES_V21.since);
  assert.ok(TREES_V22.broad.trunk >= 4 && TREES_V22.broad.width >= 2, 'a deck of at least 4 × 4, limbs at least two tiles wide');
  assert.ok(TREES_V22.minTop >= 28, 'still tall trees');
  assert.equal(TREE_FOOTING.groundLands, true); assert.equal(TREE_FOOTING.stepLands, true);
  assert.ok(ASCENDANCY.treeVersion >= TREES_V22.version);
  assert.deepEqual({ ...TREE_WALK }, { reach: 1 });
});

test('the crown is a broad deck: 16 tiles or more, flat at the crown height, every tile walked to from the climb\'s last step', () => {
  const S = broad(); assert.ok(S.length >= 6, `${S.length} broad trees`);
  for (const { seed, x, y } of S) {
    const m = loadAt(seed, x, y).map, c = m.canopy; assert.equal(c.version, 22); assert.equal(c.size, TREES_V22.broad.trunk);
    const deck = m.tiles.filter((t: any) => t.kind === 'canopyTrunk' && t.x >= c.x0 && t.x < c.x0 + c.size && t.y >= c.y0 && t.y < c.y0 + c.size);
    assert.ok(deck.length >= 16, `${seed} ${x},${y}: a deck of ${deck.length} tiles (a spire's crown is 9)`);
    assert.ok(deck.every((t: any) => t.elev === c.top && !t.slope && !t.blocked), 'flat at the crown');
    // walked tile to tile across the whole deck
    const seen = new Set([idx(deck[0].x, deck[0].y)]), q = [deck[0]];
    for (let i = 0; i < q.length; i++) for (const [dx, dy] of N4) { const n = at(m, q[i].x + dx, q[i].y + dy); if (n && deck.includes(n) && !seen.has(idx(n.x, n.y)) && step(m, q[i], n, false)) { seen.add(idx(n.x, n.y)); q.push(n); } }
    assert.equal(seen.size, deck.length, 'every deck tile walked to');
    const entries = deck.filter((t: any) => N4.some(([dx, dy]) => { const n = at(m, t.x + dx, t.y + dy); return n && n.canopy && n.kind !== 'canopyTrunk' && n.elev === c.top - 1 && step(m, n, t, false); }));
    assert.ok(entries.length >= 2, 'the last limb steps onto the deck along its whole width');
    assert.ok(c.top >= TREES_V22.minTop, `tall: ${c.top}`);
  }
});

test('no hop anywhere: every step of the climb is a walk of one level, but the one jump up onto the first limb', () => {
  for (const { seed, x, y } of broad()) {
    const m = loadAt(seed, x, y).map, { dist, edges } = toCrown(m);
    for (const t of m.tiles) if (t.canopy && t.kind !== 'canopyTrunk' && !t.pad) assert.ok(dist[idx(t.x, t.y)] < Infinity, `${seed} ${x},${y}: limb tile ${t.x},${t.y} leads to the crown`);
    // follow the cheapest route from the ground: its moves
    let u = m.tiles.filter((q: any) => footing(q) && !q.canopy && dist[idx(q.x, q.y)] < Infinity).sort((a: any, b: any) => dist[idx(a.x, a.y)] - dist[idx(b.x, b.y)])[0], jumps = 0, hops = 0, guard = 0;
    while (dist[idx(u.x, u.y)] > 0 && guard++ < 400) { const mv = edges[idx(u.x, u.y)].filter((q: any) => dist[idx(q.to.x, q.to.y)] < dist[idx(u.x, u.y)]).sort((a: any, b: any) => dist[idx(a.to.x, a.to.y)] - dist[idx(b.to.x, b.to.y)])[0];
      if (mv.kind === 'hop') hops++; if (mv.kind === 'jump') { jumps++; assert.ok(!u.canopy, 'the only jump is from the ground'); assert.equal((mv.to.elev || 0) - (u.elev || 0), 1, 'one level up'); }
      if (mv.kind === 'walk') assert.ok(Math.abs((mv.to.elev || 0) - (u.elev || 0)) <= 1, 'a walk of one level at most'); u = mv.to; }
    assert.equal(hops, 0, `${seed} ${x},${y}: no hop`); assert.ok(jumps <= 1, `${jumps} jumps`);
  }
});

test('the whole climb on foot under a drifting thumb, no Rift Step: every broad tree, three leans, no fall, the drawn feet never pop', () => {
  for (const lean of [0, .3, .5]) for (const { seed, x, y } of broad()) {
    const g = loadAt(seed, x, y), r: any = climb(g, lean, x * 977 + y * 31 + Math.round(lean * 100));
    assert.ok(r.ok, `${seed} ${x},${y} at lean ${lean}: ${r.why}`); assert.equal(r.top, g.map.canopy.top);
    assert.equal(r.hops, 0); assert.ok(r.jumps <= 1);
    assert.ok(r.pop <= OUTDOOR.terrain.canopyLevel * .55, `${seed} ${x},${y}: the drawn feet rose ${r.pop.toFixed(2)} in one frame`);
  }
});

test('footing: crossing the deck in every direction with the stick leaning, and along a two-wide limb leaning off it, never slips off', () => {
  for (const { seed, x, y } of broad().slice(0, 4)) {
    const g = loadAt(seed, x, y), m = g.map, c = m.canopy; let t = 5000; const go = (sx: number, sy: number, n: number) => { for (let i = 0; i < n; i++) { g.enemies = []; g.update(1 / HZ, { state: { x: sx, y: sy }, consume: () => false, held: () => false }, t += 1000 / HZ); } };
    // the deck: from its middle, round the rim (each leg along an edge, the stick a third of the way off it, outward)
    g.player.x = c.x0 + c.size / 2 - .5; g.player.y = c.y0 + c.size / 2 - .75; g.player.hp = g.save.maxHp; g.holdCrown?.(); go(0, 0, 3);
    const deaths0 = g.save.worldFlags.deaths || 0;
    for (const [sx, sy] of [[1, -.35], [.35, 1], [-1, .35], [-1, -.35], [.35, -1], [1, .35]]) { go(sx, sy, Math.round(HZ * .6)); const u = under(g); assert.ok(u?.canopy && (u.elev || 0) >= c.top - 1, `${seed} ${x},${y}: still on the wood (the deck, or a step down onto the last limb)`); assert.equal(g.player.hp, g.save.maxHp); }
    assert.equal(g.save.worldFlags.deaths || 0, deaths0); assert.equal(g.fall, null);
    // a limb: walk its length with the stick leaning off it (within the keel's lean): it stays on the wood
    const g2 = loadAt(seed, x, y), m2 = g2.map; let t2 = 9000;
    const run = m2.tiles.filter((q: any) => q.canopy && q.kind !== 'canopyTrunk' && q.elev >= 6).find((q: any) => N4.some(([dx, dy]) => { const a = at(m2, q.x + dx, q.y + dy), b = at(m2, q.x + 2 * dx, q.y + 2 * dy); return a?.elev === q.elev + 1 && b?.elev === q.elev + 2 && a.canopy && b.canopy; }));
    assert.ok(run, 'a straight run of limb');
    const [dx, dy] = N4.find(([dx, dy]) => at(m2, run.x + dx, run.y + dy)?.elev === run.elev + 1 && at(m2, run.x + 2 * dx, run.y + 2 * dy)?.elev === run.elev + 2);
    g2.player.x = run.x; g2.player.y = run.y - .25; g2.player.hp = g2.save.maxHp; const hp = g2.player.hp, lean = TREE_KEEL.lean * .8;
    for (let i = 0; i < HZ; i++) { g2.enemies = []; g2.update(1 / HZ, { state: { x: dx + (dy ? lean : 0), y: dy + (dx ? lean : 0) }, consume: () => false, held: () => false }, t2 += 1000 / HZ); }
    const u = under(g2); assert.ok(u?.canopy && u.elev >= run.elev, `${seed} ${x},${y}: still on the limb (${u?.x},${u?.y}@${u?.elev})`); assert.equal(g2.player.hp, hp);
  }
});

test('a jump from the ground onto the first limb lands on it (TREE_FOOTING.groundLands), even a long one', () => {
  for (const { seed, x, y } of broad().slice(0, 3)) {
    const g = loadAt(seed, x, y), m = g.map, { dist, edges } = toCrown(m);
    const from = m.tiles.find((q: any) => footing(q) && !q.canopy && edges[idx(q.x, q.y)].some((e: any) => e.kind === 'jump' && e.to.canopy)), mv = edges[idx(from.x, from.y)].find((e: any) => e.kind === 'jump' && e.to.canopy);
    g.player.x = from.x; g.player.y = from.y - .25; g.save.magicSkills = g.save.magicSkills || {}; let t = 3000, pressed = false;
    for (let i = 0; i < HZ * 2; i++) { g.enemies = []; g.jumpDur = Math.max(g.jumpDur || 0, 1200); g.update(1 / HZ, { state: { x: mv.dx, y: mv.dy }, consume: (k: string) => k === 'jump' && !pressed ? (pressed = true) : false, held: () => false }, t += 1000 / HZ); if (i === 0) g.jumpUntil = t + 1200; if (!g.player.jumping && i > 2) break; }
    const u = under(g); assert.ok(u?.canopy, `${seed} ${x},${y}: on the limb, not carried across it (${u?.x},${u?.y})`); assert.ok(dist[idx(u.x, u.y)] < Infinity);
  }
});

test('determinism: two fresh loads grow the same broad tree; older ground and a rite risen before keep their trees byte for byte', () => {
  for (const { seed, x, y } of broad().slice(0, 4)) assert.equal(fp(loadAt(seed, x, y).map), fp(loadAt(seed, x, y).map));
  // fingerprinted on main at release 1382 (b9fede20), before this change: ground first seen at landscape 37, 21 and 18
  for (const [seed, x, y, v, form, hash] of [['CLIMB18', 70, 14, 37, 'spire', '3d863ebcf9a3cd04'], ['CLIMB18', 73, 14, 37, 'canopy', '59e1b6314b3a0c9a'], ['CLIMB18', 77, 14, 37, 'spire', 'a9bea66a19988b46'], ['SURVEY19', 184, 16, 37, 'spire', '351bbc4383c895da'], ['GROVE-3', 40, 20, 37, null, '97294f05c3603881'], ['CLIMB18', 70, 14, 21, 'spire', '2b148e88faef28a8'], ['SURVEY19', 184, 16, 18, 'spire', 'e274d7ec33e901aa']] as const) {
    const m = loadAt(seed, x, y, v).map; assert.equal(m.canopy?.form || null, form, `${seed} ${x},${y} v${v}`); assert.equal(fp(m), hash, `${seed} ${x},${y} v${v}`); }
  // the same ground first seen now: a broad tree where one fits
  assert.equal(loadAt('SURVEY19', 184, 16).map.canopy.form, 'broad');
});

// The Rite of Ascendancy's tree: a record risen before (no `tree`) regrows its version 14 tree; a rite risen now raises the broad one.
const riteSpot = (() => { let spot: any = null; return () => { for (let x = 4; x < 80 && !spot; x++) for (let y = -30; y < 30 && !spot; y++) if (saplingHere('RITE1', x, y)) { const g = loadAt('RITE1', x, y, 0); if (g.map.objects.some((q: any) => q.kind === 'saplingDais')) spot = [x, y]; } return spot; }; })();
test('the rite: a tree risen before regrows exactly; a rite risen now raises a broad tree, the same on every load, and its record says so', () => {
  const [x, y] = riteSpot(), risen = (rec: any) => { const s: any = freshSave(); s.seed = 'RITE1'; s.ascendancy = { [`${x},${y}`]: rec }; const g: any = new Game(migrateSave(s), 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); return g; };
  const old = risen({ tries: 1, done: true, risen: true, bloom: false }); assert.equal(old.map.canopy.version, 14); assert.equal(fp(old.map), '81944151e6978db6', 'the tree risen before, as on main (release 1382)');
  // touch the ashes now
  const s: any = freshSave(); s.seed = 'RITE1'; s.ascendancy = { [`${x},${y}`]: { tries: 1, done: true, risen: false, bloom: false } }; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false);
  const ash = g.map.objects.find((q: any) => q.kind === 'riteAshes'); g.player.x = ash.x; g.player.y = ash.y; g.lastUpdateNow = 50000;
  g.map.objects.push({ id: 'dropped', kind: 'weaponCache', x: g.map.canopy?.x0 ?? 20, y: 20, state: 'closed' }); // something dropped mid-visit never moves the tree
  assert.ok(g.interact('touch', ash.id).ok); g.tickTreeRise(50000 + ASCENDANCY.rise * 1000 + 1);
  assert.equal(s.ascendancy[`${x},${y}`].tree, ASCENDANCY.treeVersion); assert.equal(g.map.canopy.version, ASCENDANCY.treeVersion); // 23: the broad tree with its canopy layer assert.equal(g.map.canopy.form, 'broad');
  const first = fp(g.map); g.rx = x + 1; g.loadArea('overworld', false); g.rx = x; g.loadArea('overworld', false); assert.equal(fp(g.map), first, 'the same tree on the next load');
  const again = risen({ ...s.ascendancy[`${x},${y}`] }); assert.equal(fp(again.map), first, 'and from the saved record');
  // the record keeps `tree` through a migration; a junk value is dropped
  assert.equal(ensureAscendancy({ ascendancy: { '1,2': { tries: 1, done: true, risen: true, tree: 22 } } }).ascendancy['1,2'].tree, 22);
  assert.equal(ensureAscendancy({ ascendancy: { '1,2': { tries: 1, done: true, risen: true, tree: 'x' } } }).ascendancy['1,2'].tree, undefined);
  assert.equal(growRiteTree.length >= 4, true);
});

test('Close View: the crown dressing is bounded by tier, built once a section, every vertex finite; the limbs are one continuous walkway', () => {
  const { seed, x, y } = broad()[0], g = loadAt(seed, x, y), m = g.map, R = outdoorRelief(m), sky = outdoorSky(m), counts: any = {};
  try {
    for (const q of ['low', 'balanced', 'full']) { outdoorTreeDressQuality(q); const a = outdoorMesh(m, sky, R), b = outdoorMesh(m, sky, R); counts[q] = a.dressing;
      assert.equal(a.dressing, b.dressing, 'deterministic'); assert.ok(a.dressing > 0 && a.dressing <= GREAT_TREE_DRESS.maxVerts[q] * (m.canopy.trees?.length || 1) + GREAT_TREE_DRESS.limbs.maxVerts[q], `${q}: ${a.dressing} vertices`);
      for (let i = 0; i < a.verts * OUTDOOR_FLOATS; i++) assert.ok(Number.isFinite(a.data[i])); }
    assert.ok(counts.low < counts.balanced && counts.balanced <= counts.full, `fewer leaves on low: ${JSON.stringify(counts)}`);
    outdoorTreeDressQuality('balanced'); const s1 = outdoorScene(m, true); assert.equal(outdoorScene(m, true), s1, 'built once: the scene is reused');
    outdoorTreeDressQuality('low'); assert.notEqual(outdoorScene(m, true), s1, 'a tier change rebuilds it'); outdoorTreeDressQuality('balanced');
    // the map is untouched by the drawing
    assert.equal(fp(m), fp(loadAt(seed, x, y).map));
    // the walkway: along every step between limb tiles one level apart, the drawn surface meets itself
    let worst = 0;
    for (const a of m.tiles) if (a.canopy && a.kind !== 'canopyTrunk') for (const [dx, dy] of N4) { const b = at(m, a.x + dx, a.y + dy); if (!b?.canopy || b.kind === 'canopyTrunk' || b.elev !== a.elev + 1) continue;
      const ex = a.x + .5 + dx * .5, ey = a.y + .5 + dy * .5; worst = Math.max(worst, Math.abs(outdoorSurfaceZ(R, ex + dx * .01, ey + dy * .01) - outdoorSurfaceZ(R, ex - dx * .01, ey - dy * .01))); }
    assert.ok(worst < .05, `limb seams ${worst.toFixed(3)}`);
  } finally { outdoorTreeDressQuality('balanced'); }
});

test('Close View on version 21 ground: the same walkway rule, and the steps onto the crown and knots are half a level at most', () => {
  const g = loadAt('CLIMB18', 70, 14, 37), m = g.map, R = outdoorRelief(m), k = OUTDOOR.terrain.canopyLevel; assert.equal(m.canopy.version, 21);
  let worst = 0;
  for (const a of m.tiles) if (a.canopy && a.kind !== 'canopyTrunk') for (const [dx, dy] of N4) { const b = at(m, a.x + dx, a.y + dy); if (!b?.canopy || b.elev !== a.elev + 1) continue;
    const ex = a.x + .5 + dx * .5, ey = a.y + .5 + dy * .5; worst = Math.max(worst, Math.abs(outdoorSurfaceZ(R, ex + dx * .01, ey + dy * .01) - outdoorSurfaceZ(R, ex - dx * .01, ey - dy * .01))); }
  assert.ok(worst <= k * .5 + 1e-6, `the largest drawn step between neighbouring levels: ${worst.toFixed(2)} (was up to two levels)`);
  // a limb tile's drawn middle is its level's height (the game stands it there)
  for (const t of m.tiles) if (t.canopy && t.kind !== 'canopyTrunk' && !t.pad) assert.ok(Math.abs(outdoorSurfaceZ(R, t.x + .5, t.y + .5) - t.elev * k) <= k * .5 + 1e-6, `${t.x},${t.y}`);
});
