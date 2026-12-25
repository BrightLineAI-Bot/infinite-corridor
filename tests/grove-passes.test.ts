// The Grove Ascent's passes (Tim, 2026-12-25: "six visual passes and routing passes on the grove dungeon, the one that takes you from
// the top of the tree to the bottom or vice versa"). grove-ascent.ts GROVE_PASSES: six looks and six route grammars over the same
// great-tree package, set only by the dev query (?groveLook=N&groveRoute=N) or setGrovePasses; 0 and 0 is the grove as it is, which
// every new grove still rolls. These tests hold: the default byte for byte; every route pass laid, proved on foot both ways over many
// seeds (and walked by the Game), its rest near the middle, its warden, cache and features reached, the descent still not skippable;
// every look pass within Close View's budgets, reduced motion still.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { dungeonHistory } from '../src/interactions.ts';
import { GROVE_ASCENT, GROVE_PASSES, generateGroveAscent, groveAscentRoute, groveRoutePath, groveSurfaces, groveReach, setGrovePasses, grovePassOverride, groveLookOf, groveLookSky, drawGroveLookStd } from '../src/grove-ascent.ts';
import { outdoorRelief, outdoorMesh, outdoorSky, outdoorTreeDressQuality, greatTreeDressBound, GREAT_TREE_DRESS } from '../src/close-view-outdoor.ts';
import { FALL_LETHAL, FALL_DAMAGE } from '../src/landscape.ts';

const V1 = 1; // grove pin 1 (release 1428's grove): these passes were made over it, and it is kept byte for byte (pin 2's default: tests/grove-ashwood.test.ts)
const W = 32, HZ = 30, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const sha = (v: any) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);
const gid = (seed: string, rx: number, ry: number) => `dungeon:${seed}:g1:${rx}:${ry}:dungeon-gate`;
function loadGrove(seed: string, dir: string, passes: any) {
  setGrovePasses(passes);
  try { const s: any = freshSave(); s.seed = seed; const id = gid(seed, 5, 7), h: any = dungeonHistory(s, id); h.groveAscent = V1; h.groveDir = dir; h.generatorVersion = 5;
    const g: any = new Game(s, 0); g.rx = 5; g.ry = 7; g.loadArea('overworld', false); s.session.dungeonReturn = { rx: 5, ry: 7, x: 16, y: 16 }; s.session.activeDungeonId = id; g.loadArea('dungeon');
    g.player.x = g.map.entry.x; g.player.y = g.map.entry.y; g.settleArrival(); return g; }
  finally { setGrovePasses(null); }
}
function driver(g: any, t0 = 5000) { let t = t0; return { go(sx: number, sy: number, jump = false) { let j = jump; g.enemies = []; g.update(1 / HZ, { state: { x: sx, y: sy }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: () => false }, t += 1000 / HZ); }, now: () => t }; }
const tileNow = (g: any) => Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5);
// the route, node by node, as a player would: a Jump for a level up, a Jump at the edge for the broken plank, a step off for a drop
function walk(g: any, path: any[], d = driver(g)) {
  for (let k = 1; k < path.length; k++) { const q = path[k], p0 = path[k - 1], j = q.y * W + q.x, up = q.level > g.playerLevel() + .5, hop = Math.abs(q.x - p0.x) + Math.abs(q.y - p0.y) === 2, drop = p0.level - q.level >= 2;
    if (hop) { const dx = Math.sign(q.x - p0.x), dy = Math.sign(q.y - p0.y); let air = false;
      for (let n = 0; n < HZ * 3; n++) { const fx = g.player.x, fy = g.player.y + .25, edge = dx ? (dx > 0 ? p0.x + .5 - fx : fx - (p0.x - .5)) : (dy > 0 ? p0.y + .5 - fy : fy - (p0.y - .5)), press = !air && edge < .3;
        d.go(dx * .9, dy * .9, press); if ((g.jumpUntil || 0) > d.now()) air = true; if (tileNow(g) === j && n > 4) break; } }
    else for (let n = 0; n < HZ * 2 && tileNow(g) !== j; n++) { const ex = q.x - g.player.x, ey = q.y - .25 - g.player.y, l = Math.hypot(ex, ey) || 1; d.go(ex / l * .6, ey / l * .6, up && n === 0); }
    if (drop) for (let n = 0; n < HZ * 3 && g.fall; n++) d.go(0, 0);
    for (let n = 0; n < HZ && (Math.abs(g.player.x - q.x) > .12 || Math.abs(g.player.y + .25 - q.y) > .12); n++) { const ex = q.x - g.player.x, ey = q.y - .25 - g.player.y, l = Math.hypot(ex, ey); d.go(ex / Math.max(l, .4) * Math.min(1, l * 2) * .6, ey / Math.max(l, .4) * Math.min(1, l * 2) * .6); }
    for (let n = 0; n < 6; n++) d.go(0, 0);
    // a tile with decks a level apart (an upper tier over the crown) may stand her on either: both are on the way
    if (tileNow(g) !== j || Math.abs(g.playerLevel() - q.level) > 1.01 || g.player.hp <= 0 || g.area !== 'dungeon') return { ok: false, at: k, q, lv: g.playerLevel() }; }
  return { ok: true };
}
const reachedBy = (m: any) => { const G = m.groveAscent, S = groveSurfaces(m), seen = groveReach(m, [S.at(G.start.x, G.start.y, G.start.level)], S, null, G.solve || null); return (x: number, y: number, L: number) => { const q = S.at(x, y, L); return q != null && !!seen[q]; }; };

test('the default is the grove as it is, byte for byte: no pass is read at 0 and 0, and nothing new is written on its map', () => {
  // fingerprints of generateGroveAscent at the default (taken on claude/grove-mend 55350d33d4, the grove after its mend fix)
  const before = ['86a0a9d40e290d4c', '503570454f680a66', '2482240cbd4b5a7c', '8c806dc0772c08b1', 'c8a8f263e377e2e3', 'bae393a5d4e86b4d', '43bfa07d15868a4c', '97b0dd7cc8cfd3ba', 'd416bcaab980ef56', '7a0b0fa2bae01497', 'b6398a06037e3df8', 'e000b394c617af64'];
  assert.deepEqual(grovePassOverride(), { look: 0, route: 0 }, 'no query, no override: today\'s');
  for (let k = 0; k < 12; k++) { const s = `FP-${k % 3}`, d = k % 2 ? 'descent' : 'ascent', id = gid(s, k * 5 - 20, k * 3 - 9), m: any = generateGroveAscent(s, id, d, V1);
    assert.equal(sha(m), before[k], `${s} ${d}: as before`); assert.equal(sha(generateGroveAscent(s, id, d, V1, { look: 0, route: 0 })), before[k], 'passes 0 and 0 named');
    for (const key of ['look', 'route', 'solve', 'shape', 'routeMissed']) assert.equal(key in m.groveAscent, false, `no ${key} on today's map`); }
  setGrovePasses({ look: 9, route: -2 }); assert.deepEqual(grovePassOverride(), { look: 0, route: 0 }, 'out of range: today\'s'); setGrovePasses({ look: 3, route: 5 }); assert.deepEqual(grovePassOverride(), { look: 3, route: 5 }); setGrovePasses(null);
  assert.equal(GROVE_PASSES.look.length, 8); assert.equal(GROVE_PASSES.route.length, 7); assert.equal(GROVE_PASSES.look[0], null); assert.equal(GROVE_PASSES.route[0], null);
  assert.equal(new Set(GROVE_PASSES.look.slice(1).map((L: any) => L.name)).size, 7); assert.equal(new Set(GROVE_PASSES.route.slice(1).map((R: any) => R.grammar)).size, 6, 'six grammars');
});

test('every route pass, over many seeds, both ways: laid, proved on foot from start to goal, its rest near the middle on wood, its warden, cache and features reached', () => {
  const tally: any = {};
  for (let r = 1; r <= 6; r++) { const R = GROVE_PASSES.route[r]; let laid = 0, fit = 0;
    for (let k = 0; k < 24; k++) for (const dir of ['ascent', 'descent']) { const seed = `RP-${k % 6}`, m: any = generateGroveAscent(seed, gid(seed, k * 3 - 31, 11 - k), dir, V1, { look: 0, route: r });
      assert.ok(m, `${R.name} ${seed} ${k} ${dir}: laid`); laid++; const G = m.groveAscent; assert.equal(G.route, r); if (!G.routeMissed) fit++;
      assert.ok(groveAscentRoute(m), `${R.name} ${k} ${dir}: start to goal on foot`); const path = groveRoutePath(m), reached = reachedBy(m);
      if (dir === 'descent') { assert.equal(G.goal.level, 0); assert.ok(G.start.level >= 16); } else { assert.equal(G.start.level, 0); assert.ok(G.goal.level >= 16); }
      const rest = m.objects.find((o: any) => o.kind === 'groveRest'); assert.ok(rest, `${R.name} ${k} ${dir}: a lantern rest`); const i = path.findIndex((q: any) => q.x === rest.x && q.y === rest.y && q.level === rest.atLevel && !q.deck);
      assert.ok(i > path.length * .3 && i < path.length * .75, `${R.name} ${k} ${dir}: the rest near the middle (${i} of ${path.length})`); assert.ok(m.tiles[rest.y * W + rest.x].canopy, 'on wood');
      const warden = m.enemySpawns.find((e: any) => e.groveWarden), cache = m.objects.find((o: any) => o.groveCache); assert.ok(warden?.boss && warden.dungeonRole === 'gateWarden');
      assert.ok(reached(warden.x, warden.y, Number(m.tiles[warden.y * W + warden.x].elev) || 0), `${R.name} ${k}: the warden`); assert.ok(cache && reached(cache.x, cache.y, Number(m.tiles[cache.y * W + cache.x].elev) || 0), `${R.name} ${k}: the cache`);
      for (const o of m.objects) if (o.deckLevel != null) assert.ok(N4.concat([[0, 0]]).some(([dx, dy]) => [o.deckLevel - 1, o.deckLevel, o.deckLevel + 1].some((L) => reached(o.x + dx, o.y + dy, L))), `${R.name} ${k}: the feature ${o.id}`);
      for (const d of m.canopyDecks) for (const c of d.cells) assert.ok(!m.tiles[c].blocked, `${R.name} ${k}: nothing blocked under a deck`);
      // each grammar's own promise, where it fitted
      if (!G.routeMissed) { const S = G.shape;
        if (R.grammar === 'braid') { assert.equal(S.strands.length, 2); assert.ok(!S.strands[0].some((id: string) => S.strands[1].includes(id)), 'two strands, no bridge in common'); }
        if (R.grammar === 'hub') assert.ok(S.spokes >= 1);
        if (R.grammar === 'relay') assert.ok(S.chain >= 3, 'three trunks or more in turn');
        if (R.grammar === 'broken') { assert.deepEqual(G.solve.gaps, [S.gap.y * W + S.gap.x]); assert.equal(groveAscentRoute(m, null), false, 'no way across without the Jump'); assert.ok(path.some((q: any, n: number) => n && Math.abs(q.x - path[n - 1].x) + Math.abs(q.y - path[n - 1].y) === 2), 'the way takes it'); }
        if (R.grammar === 'plunge') { let hurt = 0; for (let n = 1; n < path.length; n++) { const drop = path[n - 1].level - path[n].level; if (drop >= 2) { assert.ok(drop <= R.ledge && drop < FALL_LETHAL, `a ledge, never lethal (${drop})`); hurt += FALL_DAMAGE[drop]; } }
          assert.ok(hurt <= R.hurt + 1e-9, `at most ${R.hurt} of her health in falls (${hurt})`); if (dir === 'descent') assert.ok(S.down < S.walked, 'the plunge is the quicker way down'); } } }
    tally[R.name] = `${fit}/${laid}`; assert.ok(fit / laid >= (R.grammar === 'relay' ? .7 : .8), `${R.name}: fits ${fit} of ${laid}`); }
  console.log('route passes fitted', JSON.stringify(tally));
});

test('the Game walks every route pass both ways as solved: the broken plank Jumped, the plunge dropped, each map as loadArea keeps it', () => {
  for (let r = 1; r <= 6; r++) for (const seed of r >= 5 ? ['WALK-1', 'WALK-2', 'WALK-4'] : ['WALK-3']) for (const dir of ['ascent', 'descent']) {
    const g = loadGrove(seed, dir, { look: 0, route: r }), m = g.map; assert.equal(m.groveAscent.route, r, 'the pass laid through generatePinnedDungeon'); assert.ok(groveAscentRoute(m), `${r} ${seed} ${dir}: proved after loadArea`);
    const path = groveRoutePath(m), res = walk(g, path); assert.ok(res.ok, `${GROVE_PASSES.route[r].name} ${seed} ${dir}: ${JSON.stringify(res)}`); assert.ok(Math.abs(g.playerLevel() - m.groveAscent.goal.level) < 1.01); }
});

test('a descent under a route pass is still not skippable: the glider stays shut, a fall past FALL_LETHAL kills, and the plunge\'s ledges are short', () => {
  for (const r of [5, 6]) { const g = loadGrove('FALL-1', 'descent', { look: 0, route: r }); g.save.glider = true; assert.equal(g.glideArea(), false); assert.equal(g.groveNoGlide(), true, 'a Jump in the fall says so'); assert.ok(GROVE_PASSES.route[6].ledge < FALL_LETHAL - 1); }
  const g = loadGrove('FALL-1', 'descent', { look: 0, route: 6 }); g.save.glider = true; const m = g.map, S = groveSurfaces(m); let edge: any = null;
  for (const n of S.nodes) { if (edge || n.level < 12 || n.deck) continue; const x = n.i % W, y = Math.floor(n.i / W); for (const [dx, dy] of N4) { const L = S.nodes.filter((q: any) => q.i === (y + dy) * W + x + dx).map((q: any) => q.level), L2 = S.nodes.filter((q: any) => q.i === (y + 2 * dy) * W + x + 2 * dx).map((q: any) => q.level);
    if (L.length && Math.max(...L) === 0 && L2.length && Math.max(...L2) === 0) { edge = { x, y, dx, dy }; break; } } }
  assert.ok(edge, 'a high bough over the floor'); g.player.x = edge.x; g.player.y = edge.y - .25; g.setRoofDeck(null); const d = driver(g), d0 = g.save.worldFlags.deaths || 0;
  for (let n = 0; n < HZ * 8 && (g.save.worldFlags.deaths || 0) === d0; n++) d.go(n < HZ ? edge.dx : 0, n < HZ ? edge.dy : 0, !!g.fall && n % 6 === 0); assert.equal(g.save.worldFlags.deaths, d0 + 1, 'the fall kills'); assert.equal(g.glide, null);
});

test('every look pass: within the grove\'s Close View budgets at every tier, the same each build, the same grove (its trees and decks) as today\'s', () => {
  const tot: any = {};
  try { for (let L = 0; L <= 7; L++) for (let k = 0; k < 4; k++) { const seed = `BUD${k}`, id = gid(seed, k, 2), dir = k % 2 ? 'descent' : 'ascent', m: any = generateGroveAscent(seed, id, dir, V1, { look: L, route: 0 }), R = outdoorRelief(m);
    assert.ok(groveAscentRoute(m), `look ${L} ${seed}: its way`);
    if (L) { const base: any = generateGroveAscent(seed, id, dir, V1); assert.equal(sha(m.canopy.trees), sha(base.canopy.trees), `look ${L}: the same trees`); assert.equal(m.groveAscent.look, L); assert.ok(groveLookOf(m)); assert.ok(Object.values(groveLookSky(m)).every((v: any) => typeof v === 'string' || (Array.isArray(v) ? v.every(Number.isFinite) : Number.isFinite(v))), 'a complete, finite sky'); }
    for (const q of ['low', 'balanced', 'full'] as const) { outdoorTreeDressQuality(q); const a = outdoorMesh(m, outdoorSky(m), R);
      assert.ok(a.dressing <= greatTreeDressBound(m) && greatTreeDressBound(m) <= GREAT_TREE_DRESS.grove.maxVerts[q], `look ${L} ${q}: ${a.dressing}`); (tot[L] ||= {})[q] = Math.max(tot[L][q] || 0, a.verts);
      if (q === 'balanced') assert.equal(outdoorMesh(m, outdoorSky(m), R).verts, a.verts, 'the same each build'); } } }
  finally { outdoorTreeDressQuality('balanced'); }
  for (const L in tot) assert.ok(tot[L].low < 48000 && tot[L].balanced < 62000 && tot[L].full < 76000, `look ${L}: ${JSON.stringify(tot[L])}`); // whole scene, vertices (as the grove's own budget test)
  console.log('look pass scene vertices', JSON.stringify(tot));
});

test('the Standard View look: bounded draws, still with reduced motion (the motes stand), nothing for today\'s grove', () => {
  const calls = { n: 0, nan: 0 }, grad = { addColorStop() {} }, rec: any = new Proxy({}, { get(t: any, k) { if (k in t) return t[k]; if (k === 'createRadialGradient') return () => grad; return (...a: any[]) => { calls.n++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) calls.nan++; }; }, set(t: any, k, v) { t[k] = v; return true; } });
  const m0: any = generateGroveAscent('STD', gid('STD', 1, 1), 'ascent', V1); assert.equal(drawGroveLookStd(rec, { map: m0, player: { x: 10, y: 10 } }, 32, 0, 0, 0, 14, 24), 0, 'today\'s grove: nothing drawn');
  for (let L = 1; L <= 7; L++) { const m: any = generateGroveAscent('STD', gid('STD', 1, 1), 'ascent', V1, { look: L, route: 0 }), g = { map: m, player: { x: 10, y: 10 } }, S = GROVE_PASSES.look[L].std;
    const pos = (now: number) => { const out: number[] = []; const r2: any = new Proxy({}, { get(t: any, k) { if (k in t) return t[k]; if (k === 'createRadialGradient') return () => grad; if (k === 'fillRect') return (x: number, y: number, w: number) => { if (w === 3) out.push(x, y); }; return () => {}; }, set(t: any, k, v) { t[k] = v; return true; } }); drawGroveLookStd(r2, g, 32, now, 0, 0, 14, 24, true); return out; };
    assert.deepEqual(pos(1000), pos(90000), `look ${L}: reduced motion, the motes stand still`); assert.equal(pos(1000).length / 2, S.motes);
    const n = drawGroveLookStd(rec, g, 32, 5000, 0, 0, 14, 24, false); assert.ok(n > 0 && n <= 1 + 15 * 25 + 2 + S.shafts + S.motes, `look ${L}: bounded (${n})`); }
  assert.equal(calls.nan, 0);
});
