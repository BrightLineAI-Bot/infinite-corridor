// The Ashwood grove (Tim, 2026-12-25): the default of every Grove Ascent first generated from grove pin 2 on. The look is Lantern
// Hollow recoloured to ash ("ash gray... petrified wood... not black... ash white and gray with some green, and maybe some flecks of
// red"); the way is "Braid" or "Hub", each new grove its own seeded roll, half and half. grove-ascent.ts GROVE_DEFAULT and
// GROVE_PASSES.look[7]; game.ts generatePinnedDungeon pins `groveAscent` 2 and `groveRoute` on the history. These tests hold: pin 1
// (live in release 1434) byte for byte, map and history; pin 2's default, rolled once and the same every load; the split; both
// grammars proved on foot both ways over a big sample and walked by the Game; the descent still without a glider; the look's colours.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, generatePinnedDungeon } from '../src/game.ts';
import { dungeonHistory } from '../src/interactions.ts';
import { GROVE_ASCENT, GROVE_PASSES, GROVE_DEFAULT, generateGroveAscent, groveAscentRoll, groveDefaultRoute, grovePassesFor, setGrovePasses, groveAscentRoute, groveRoutePath, groveSurfaces, groveReach, groveLookOf, groveLookSky, isGroveLamp } from '../src/grove-ascent.ts';
import { outdoorSky } from '../src/close-view-outdoor.ts';
import { ATLAS_TILE_COLORS } from '../src/atlas-colors.ts';
import { drawLandscapeTile, setTreeLook } from '../src/landscape-render.ts';

const W = 32, HZ = 30, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], ASH = GROVE_DEFAULT.look, BRAID = 2, HUB = 3;
const sha = (v: any) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);
const gid = (seed: string, rx: number, ry: number) => `dungeon:${seed}:g1:${rx}:${ry}:dungeon-gate`;
function loadGrove(seed: string, dir: string, route: number) {
  const s: any = freshSave(); s.seed = seed; s.maxHp = 400; const id = gid(seed, 5, 7), h: any = dungeonHistory(s, id); h.groveAscent = 2; h.groveDir = dir; h.groveRoute = route; h.generatorVersion = 5;
  const g: any = new Game(s, 0); g.rx = 5; g.ry = 7; g.loadArea('overworld', false); s.session.dungeonReturn = { rx: 5, ry: 7, x: 16, y: 16 }; s.session.activeDungeonId = id; g.loadArea('dungeon');
  g.player.x = g.map.entry.x; g.player.y = g.map.entry.y; g.settleArrival(); g.player.hp = g.player.maxHp = 400; return g;
}
function driver(g: any, t0 = 5000) { let t = t0; return { go(sx: number, sy: number, jump = false) { let j = jump; g.enemies = []; g.update(1 / HZ, { state: { x: sx, y: sy }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: () => false }, t += 1000 / HZ); }, now: () => t }; }
const tileNow = (g: any) => Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5);
function walk(g: any, path: any[], d = driver(g)) {
  for (let k = 1; k < path.length; k++) { const q = path[k], j = q.y * W + q.x, up = q.level > g.playerLevel() + .5;
    for (let n = 0; n < HZ * 2 && tileNow(g) !== j; n++) { const ex = q.x - g.player.x, ey = q.y - .25 - g.player.y, l = Math.hypot(ex, ey) || 1; d.go(ex / l * .6, ey / l * .6, up && n === 0); }
    for (let n = 0; n < HZ && (Math.abs(g.player.x - q.x) > .12 || Math.abs(g.player.y + .25 - q.y) > .12); n++) { const ex = q.x - g.player.x, ey = q.y - .25 - g.player.y, l = Math.hypot(ex, ey); d.go(ex / Math.max(l, .4) * Math.min(1, l * 2) * .6, ey / Math.max(l, .4) * Math.min(1, l * 2) * .6); }
    for (let n = 0; n < 6; n++) d.go(0, 0);
    if (tileNow(g) !== j || Math.abs(g.playerLevel() - q.level) > 1.01 || g.player.hp <= 0 || g.area !== 'dungeon') return { ok: false, at: k, q, lv: g.playerLevel() }; }
  return { ok: true };
}
const lum = (hex: string) => { const n = parseInt(hex.slice(1, 7), 16); return (.2126 * (n >> 16 & 255) + .7152 * (n >> 8 & 255) + .0722 * (n & 255)) / 255; };
const rgb = (hex: string) => { const n = parseInt(hex.slice(1, 7), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };

test('pin 1 (live in release 1434) is the grove it was, byte for byte: its maps, and a pinned history through generatePinnedDungeon and a reload', () => {
  // fingerprints taken on origin/main b03616cb9c (release 1434) and on this branch's base, before this change: the same
  const maps: string[] = [];
  for (let k = 0; k < 24; k++) { const s = `ASH-V1-${k % 4}`, d = k % 3 === 0 ? 'descent' : 'ascent', m: any = generateGroveAscent(s, gid(s, k * 7 - 40, 13 - k * 2), d, 1); maps.push(sha(m));
    for (const key of ['look', 'route', 'solve', 'shape', 'routeMissed']) assert.equal(key in m.groveAscent, false, `pin 1: no ${key} on its map`); assert.equal(m.groveAscent.version, 1); }
  assert.equal(sha(maps), 'd61389b8c18d193c', 'pin 1 maps as before');
  const hist: string[] = [];
  for (let k = 0; k < 8; k++) { const seed = `ASH-H-${k}`, id = gid(seed, k * 3 - 5, 4 - k), s: any = freshSave(); s.seed = seed; const h: any = dungeonHistory(s, id); h.groveAscent = 1; h.groveDir = k % 2 ? 'descent' : 'ascent'; h.generatorVersion = 5;
    const m: any = generatePinnedDungeon(s, id); assert.equal(sha(generatePinnedDungeon(migrateSave(JSON.parse(JSON.stringify(s))), id)), sha(m), 'and after a reload');
    assert.equal(s.consequences.dungeons[id].groveRoute, undefined, 'pin 1 never takes a route'); hist.push(sha([m, s.consequences.dungeons[id]])); }
  assert.equal(sha(hist), 'cc2fb849d4bf6a7b', 'pin 1 histories and maps as before');
  assert.deepEqual(grovePassesFor('S', 'x', 1), { look: 0, route: 0 }, 'pin 1 reads no default');
});

test('pin 2: a fresh crossing that rolls a grove pins 2 and its route; the Ashwood look and that way, the same every load and after a reload; the roll itself unmoved', () => {
  assert.equal(GROVE_ASCENT.version, 2); assert.equal(GROVE_DEFAULT.version, 2); assert.equal(GROVE_ASCENT.rollVersion, 1, 'the roll keeps its namespace: the same crossings become groves');
  let n = 0; const seen = new Set<number>();
  for (const seed of ['RATE-A', 'RATE-B']) for (let ry = -30; ry < 30 && n < 10; ry++) for (let rx = -30; rx < 30 && n < 10; rx++) { const id = gid(seed, rx, ry); if (!groveAscentRoll(seed, id)) continue;
    const s: any = freshSave(); s.seed = seed; const m: any = generatePinnedDungeon(s, id), h: any = s.consequences.dungeons[id]; if (!m.groveAscent) continue; n++;
    assert.equal(h.groveAscent, 2); assert.ok([BRAID, HUB].includes(h.groveRoute), `${id}: a Braid or Hub route pinned (${h.groveRoute})`); assert.equal(h.groveRoute, groveDefaultRoute(seed, id)); seen.add(h.groveRoute);
    assert.equal(m.groveAscent.version, 2); assert.equal(m.groveAscent.look, ASH); assert.equal(m.groveAscent.routeFrom ?? m.groveAscent.route, h.groveRoute, 'the map carries the route too (or the other default, where the rolled one fits no layout)');
    assert.ok(groveAscentRoute(m), `${id}: proved`); assert.equal(sha(generatePinnedDungeon(s, id)), sha(m), 'the same every load');
    assert.equal(sha(generatePinnedDungeon(migrateSave(JSON.parse(JSON.stringify(s))), id)), sha(m), 'and after a reload');
    // the route is read from the history (a history whose route says Hub lays Hub, whatever the roll would say now)
    const s2: any = JSON.parse(JSON.stringify(s)), other = h.groveRoute === BRAID ? HUB : BRAID; s2.consequences.dungeons[id].groveRoute = other; const m2: any = generatePinnedDungeon(s2, id).groveAscent; assert.equal(m2.routeFrom ?? m2.route, other); }
  assert.ok(n >= 6, `${n} fresh groves`); assert.equal(seen.size, 2, 'both routes among them');
});

test('the split: Braid and Hub about half each over thousands of crossings, pure per crossing', () => {
  let braid = 0, hub = 0;
  for (let k = 0; k < 4000; k++) { const seed = `SPLIT-${k % 7}`, id = gid(seed, (k * 37) % 211 - 105, Math.floor(k / 7) - 280), r = groveDefaultRoute(seed, id); assert.equal(groveDefaultRoute(seed, id), r);
    if (r === BRAID) braid++; else if (r === HUB) hub++; else assert.fail(`route ${r}`); }
  assert.ok(Math.abs(braid / 4000 - .5) < .03, `Braid ${braid}, Hub ${hub}`);
  assert.deepEqual([...GROVE_DEFAULT.routes].map((r) => GROVE_PASSES.route[r].grammar), ['braid', 'hub']);
});

test('both grammars at pin 2, over a big sample both ways: laid, proved on foot, rest near the middle on wood, warden, cache and every feature reached, the grammar kept where it fits', () => {
  const tally: any = {};
  for (const r of [BRAID, HUB]) { let laid = 0, fit = 0, other = 0;
    for (let k = 0; k < 48; k++) for (const dir of ['ascent', 'descent']) { const seed = `ASHR-${k % 8}`, m: any = generateGroveAscent(seed, gid(seed, k * 5 - 60, 17 - k), dir, 2, { look: ASH, route: r });
      assert.ok(m, `${r} ${k} ${dir}: laid`); laid++; const G = m.groveAscent; assert.equal(G.look, ASH); assert.ok(!G.routeMissed, `${r} ${k} ${dir}: Braid or Hub laid`); fit++;
      if (G.routeFrom != null) { assert.equal(G.routeFrom, r); assert.ok(GROVE_DEFAULT.routes.includes(G.route) && G.route !== r, 'the other default way'); other++; } else assert.equal(G.route, r);
      assert.ok(groveAscentRoute(m), `${r} ${k} ${dir}: start to goal on foot`); const path = groveRoutePath(m), S = groveSurfaces(m), seenN = groveReach(m, [S.at(G.start.x, G.start.y, G.start.level)], S), reached = (x: number, y: number, L: number) => { const q = S.at(x, y, L); return q != null && !!seenN[q]; };
      if (dir === 'descent') { assert.equal(G.goal.level, 0); assert.ok(G.start.level >= 16); } else { assert.equal(G.start.level, 0); assert.ok(G.goal.level >= 16); }
      const rest = m.objects.find((o: any) => o.kind === 'groveRest'); assert.ok(rest); const i = path.findIndex((q: any) => q.x === rest.x && q.y === rest.y && q.level === rest.atLevel && !q.deck);
      assert.ok(i > path.length * .3 && i < path.length * .75, `${r} ${k} ${dir}: the rest near the middle (${i} of ${path.length})`); assert.ok(m.tiles[rest.y * W + rest.x].canopy);
      const warden = m.enemySpawns.find((e: any) => e.groveWarden), cache = m.objects.find((o: any) => o.groveCache); assert.ok(warden?.boss && warden.dungeonRole === 'gateWarden');
      assert.ok(reached(warden.x, warden.y, Number(m.tiles[warden.y * W + warden.x].elev) || 0), `${r} ${k}: the warden`); assert.ok(cache && reached(cache.x, cache.y, Number(m.tiles[cache.y * W + cache.x].elev) || 0), `${r} ${k}: the cache`);
      for (const o of m.objects) if (o.deckLevel != null) assert.ok(N4.concat([[0, 0]]).some(([dx, dy]) => [o.deckLevel - 1, o.deckLevel, o.deckLevel + 1].some((L) => reached(o.x + dx, o.y + dy, L))), `${r} ${k}: the feature ${o.id}`);
      for (const d of m.canopyDecks) for (const c of d.cells) assert.ok(!m.tiles[c].blocked, 'nothing blocked under a deck');
      if (dir === 'descent') assert.ok(!m.objects.some((o: any) => o.canopyFeature === 'vine'), 'no vine down in a descent');
      { if (G.route === BRAID) { assert.equal(G.shape.strands.length, 2); assert.ok(!G.shape.strands[0].some((id: string) => G.shape.strands[1].includes(id)), 'two strands, no bridge in common'); } else assert.ok(G.shape.spokes >= 1); } }
    tally[GROVE_PASSES.route[r].name] = `${fit - other}/${laid} (the other way ${other})`; assert.ok((fit - other) / laid >= .85, `${GROVE_PASSES.route[r].name}: fits ${fit - other} of ${laid}`); }
  console.log('pin 2 grammars fitted', JSON.stringify(tally));
});

test('the Game walks a pin 2 grove both ways under each grammar, as loadArea keeps it; a descent has no glider and a Jump in the fall says so', () => {
  for (const r of [BRAID, HUB]) for (const dir of ['ascent', 'descent']) { const g = loadGrove('ASHWALK-1', dir, r), m = g.map;
    assert.equal(m.groveAscent.version, 2); assert.equal(m.groveAscent.route, r); assert.equal(m.groveAscent.look, ASH); assert.ok(groveAscentRoute(m), `${r} ${dir}: proved after loadArea`);
    g.save.glider = true; assert.equal(g.glideArea(), dir === 'ascent', 'the glider only in an ascent'); if (dir === 'descent') assert.equal(g.groveNoGlide(), true);
    const res = walk(g, groveRoutePath(m)); assert.ok(res.ok, `${r} ${dir}: ${JSON.stringify(res)}`); assert.ok(Math.abs(g.playerLevel() - m.groveAscent.goal.level) < 1.01); }
});

test('the preview query still wins at pin 2 (a pass other than 0 on either axis), and pin 1 still reads it as before', () => {
  try { setGrovePasses({ look: 3, route: 1 }); assert.deepEqual(grovePassesFor('S', gid('S', 1, 1), 2, HUB), { look: 3, route: 1 }); assert.deepEqual(grovePassesFor('S', gid('S', 1, 1), 1), { look: 3, route: 1 });
    setGrovePasses({ look: 0, route: 6 }); assert.deepEqual(grovePassesFor('S', gid('S', 1, 1), 2, HUB), { look: ASH, route: 6 }, 'look 0 at pin 2: the Ashwood');
    setGrovePasses({ look: 5, route: 0 }); assert.deepEqual(grovePassesFor('S', gid('S', 1, 1), 2, HUB), { look: 5, route: HUB }, 'route 0 at pin 2: the history\'s'); }
  finally { setGrovePasses(null); }
  assert.deepEqual(grovePassesFor('S', gid('S', 1, 1), 2, BRAID), { look: ASH, route: BRAID });
});

test('the Ashwood\'s colours: ash-white and grey petrified bark with cream, green leaves with a bare grey limb, red accents, never black; lanterns kept; clear air', () => {
  const L: any = GROVE_PASSES.look[ASH]; assert.equal(L.name, 'Ashwood');
  for (const c of L.tree.bark) assert.ok(lum(c) > .45, `bark ${c}: ash, not charcoal`); assert.ok(lum(L.tree.bark[0]) > .7, 'the light bark near ash-white');
  { const [r, g, b] = rgb(L.tree.bark[0]); assert.ok(r >= g && g >= b && r - b < 40, 'cream: a warm, pale grey'); }
  const green = (c: string) => { const [r, g, b] = rgb(c); return g > r + 20 && g > b + 30; }, grey = (c: string) => { const [r, g, b] = rgb(c); return Math.max(r, g, b) - Math.min(r, g, b) < 20; };
  assert.ok(L.tree.leaf.filter(green).length >= 3, 'mostly living green'); assert.ok(grey(L.tree.leaf[2]), 'a bare grey limb among them');
  { const [r, g, b] = rgb(L.tree.accent); assert.ok(r > 150 && g < 80 && b < 80, 'a red accent'); } assert.ok(L.tree.accentEvery >= 6, 'accents, not a red crown');
  for (const c of Object.values(L.floor) as string[]) assert.ok(ATLAS_TILE_COLORS[c] ? lum(ATLAS_TILE_COLORS[c]) > .45 : isGroveLamp(c), `${c}: pale ash on the map and in Close View`);
  assert.ok(L.dress.lanterns >= 12 && L.glow.lantern[0] === 1 && L.glow.lantern[2] < .5, 'Lantern Hollow\'s many warm lanterns'); assert.ok(isGroveLamp('ashLantern') && isGroveLamp('groveLantern'));
  assert.ok(L.fog.near >= 1 && L.fog.far >= 1, 'clear air: the fog no nearer than the grove\'s own'); assert.ok(L.std.washA <= .15, 'a light wash: not fogged or dusty');
  assert.ok(lum('#' + L.sky.horizon.map((v: number) => v.toString(16).padStart(2, '0')).join('')) > .5, 'a pale ash horizon');
  const lh: any = GROVE_PASSES.look[1]; assert.equal(L.dress.lanternGap, lh.dress.lanternGap); assert.deepEqual(L.light.torch.map((v: number) => v > 90), lh.light.torch.map((v: number) => v > 90), 'the same warm carried light as Lantern Hollow');
  // both views read it from the map
  const m: any = generateGroveAscent('ASHLOOK', gid('ASHLOOK', 2, 3), 'ascent'); assert.equal(groveLookOf(m), L); assert.equal(outdoorSky(m), groveLookSky(m), 'Close View\'s sky is the Ashwood\'s');
  assert.ok(m.tiles.some((t: any) => t.kind === 'ashMoss') && m.tiles.some((t: any) => t.kind === 'ashRoot') && m.tiles.some((t: any) => t.kind === 'ashLantern'), 'its own floor');
  assert.ok(!m.tiles.some((t: any) => ['fungusFloor', 'rootFloor', 'groveLantern', 'stranglerFig', 'glowcap', 'rootKnot'].includes(t.kind)), 'none of the umber grove\'s kinds');
  const calls = { n: 0 }, ctx: any = new Proxy({}, { get(t: any, k) { if (k in t) return t[k]; if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} }); return () => { calls.n++; }; }, set(t: any, k, v) { t[k] = v; return true; } });
  for (const kind of ['ashMoss', 'ashRoot', 'petrifiedCage', 'ashLantern']) assert.equal(drawLandscapeTile(ctx, { kind, landscape: 'grove', x: 3, y: 3, elev: 0, detail: 1 }, 3, 3, 32, null, 32), true, `${kind}: painted in the Standard View`);
  assert.ok(calls.n > 0);
  // the Standard View's wood and canopy in ash: the Ashwood's alone (every other look and map draws its canopy as before)
  const SW = L.stdWood; assert.ok(SW && SW.paint.canopyBranch === 'ashBranch' && SW.layer.top.length && SW.fleckEvery >= 6);
  for (let k = 0; k < GROVE_PASSES.look.length; k++) if (k !== ASH) assert.equal(GROVE_PASSES.look[k]?.stdWood, undefined, `look ${k}: no Standard View wood of its own`);
  for (const c of [...SW.wood.plank, ...SW.layer.limb, SW.layer.worn]) assert.ok(lum(c) > .55, `${c}: pale grey and cream wood`);
  const muted = SW.layer.top.filter((c: string) => { const [r, g, b] = rgb(c); return Math.max(r, g, b) - Math.min(r, g, b) < 40; }), greenish = muted.filter((c: string) => { const [r, g, b] = rgb(c); return g > r && g > b; });
  assert.equal(muted.length, SW.layer.top.length, 'the crown decks muted, never saturated'); assert.ok(greenish.length >= 2 && greenish.length < muted.length, 'grey-green with grey patches');
  try { setTreeLook(L.tree, SW); for (const kind of ['canopyBranch', 'canopyCrown', 'canopyTrunk', 'canopyLeaf']) assert.equal(drawLandscapeTile(ctx, { kind, landscape: 'grove', canopy: true, x: 3, y: 3, elev: 0, detail: 2 }, 3, 3, 32, null, 32), true, `${kind}: painted as the Ashwood's`); }
  finally { setTreeLook(null); }
});
