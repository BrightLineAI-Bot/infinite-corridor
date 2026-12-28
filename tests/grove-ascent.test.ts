// The Grove Ascent (Tim, 2026-12-24: "a crossing dungeon... like a great tree, a condensed great tree... from the base to the top, and
// sometimes from the top to the base... the only dungeon you can play in Close View so far"; on falls: "Falling should kill you... You
// can use the glider, but you shouldn't be able to jump from the top to the bottom and be done"; then "if the goal is to get from the top
// to the bottom, the glider could just be disabled"). grove-ascent.ts lays the grove with the great tree package; game.ts treeArea /
// glideArea let the tree's own rules hold in it; close-view.ts CLOSE_VIEW_PLACES version 3 allows Close View there alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, generatePinnedDungeon, FALL_RESCUE } from '../src/game.ts';
import { dungeonHistory } from '../src/interactions.ts';
import { GROVE_ASCENT, generateGroveAscent, groveAscentRoll, groveRegion, groveAscentRoute, groveRoutePath, groveSurfaces, groveReach } from '../src/grove-ascent.ts';
import * as CV from '../src/close-view.ts';
import { outdoorRelief, outdoorMesh, outdoorSky, outdoorTreeDressQuality, greatTreeDressBound, GREAT_TREE_DRESS } from '../src/close-view-outdoor.ts';
import { roofDeckIndex } from '../src/roof-decks.ts';
import { FALL_LETHAL } from '../src/landscape.ts';
import { CLEAR_MARKS, claimDungeonPayoff } from '../src/dungeon-completion.ts';

const W = 32, HZ = 30, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const sha = (v: any) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);
const gid = (seed: string, rx: number, ry: number) => `dungeon:${seed}:g1:${rx}:${ry}:dungeon-gate`;
// a Game standing in a grove of the given direction (its history pinned as a first generation would pin it)
function loadGrove(seed: string, dir: string, { glider = false, cv = false } = {}) {
  const s: any = freshSave(); s.seed = seed; s.maxHp = 400; if (glider) s.glider = true; if (cv) s.closeView = s.overworldCloseView = true; const id = gid(seed, 5, 7);
  const h: any = dungeonHistory(s, id); h.groveAscent = GROVE_ASCENT.version; h.groveDir = dir; h.generatorVersion = 5;
  const g: any = new Game(s, 0); g.rx = 5; g.ry = 7; g.loadArea('overworld', false);
  s.session.dungeonReturn = { rx: 5, ry: 7, x: 16, y: 16 }; s.session.activeDungeonId = id; g.loadArea('dungeon'); g.player.x = g.map.entry.x; g.player.y = g.map.entry.y; g.settleArrival(); g.player.hp = g.player.maxHp = 400;
  return g;
}
function driver(g: any, t0 = 5000) { let t = t0; return { go(sx: number, sy: number, jump = false) { let j = jump; g.enemies = []; g.update(1 / HZ, { state: { x: sx, y: sy }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: () => false }, t += 1000 / HZ); }, now: () => t }; }
const tileNow = (g: any) => Math.floor(g.player.y + .75) * W + Math.floor(g.player.x + .5);
const deaths = (g: any) => g.save.worldFlags.deaths || 0;
// walk the solver's route node by node (a Jump for each level up), as a player would
function walk(g: any, path: any[], upto = path.length, d = driver(g)) {
  for (let k = 1; k < upto; k++) { const q = path[k], j = q.y * W + q.x, up = q.level > g.playerLevel() + .5;
    for (let n = 0; n < HZ * 2 && tileNow(g) !== j; n++) { const ex = q.x - g.player.x, ey = q.y - .25 - g.player.y, l = Math.hypot(ex, ey) || 1; d.go(ex / l * .6, ey / l * .6, up && n === 0); }
    for (let n = 0; n < HZ && (Math.abs(g.player.x - q.x) > .12 || Math.abs(g.player.y + .25 - q.y) > .12); n++) { const ex = q.x - g.player.x, ey = q.y - .25 - g.player.y, l = Math.hypot(ex, ey); d.go(ex / Math.max(l, .4) * Math.min(1, l * 2) * .6, ey / Math.max(l, .4) * Math.min(1, l * 2) * .6); }
    for (let n = 0; n < 4; n++) d.go(0, 0);
    if (tileNow(g) !== j || Math.abs(g.playerLevel() - q.level) > .6 || g.player.hp <= 0 || g.area !== 'dungeon') return { ok: false, at: k, q, lv: g.playerLevel() }; }
  return { ok: true };
}
// a cell of wood or deck at `lo` levels or more with a neighbour over open air down to the floor (a lethal edge), and the way off it
function lethalEdge(m: any, lo = 12) { const S = groveSurfaces(m), at = new Map<number, number[]>(); for (const n of S.nodes) { if (!at.has(n.i)) at.set(n.i, []); at.get(n.i)!.push(n.level); }
  for (const n of S.nodes) { if (n.level < lo || n.deck) continue; const x = n.i % W, y = Math.floor(n.i / W);
    for (const [dx, dy] of N4) { const L = at.get((y + dy) * W + x + dx); if (L && Math.max(...L) === 0 && x + dx * 2 > 0 && x + dx * 2 < W - 1 && y + dy * 2 > 0 && y + dy * 2 < W - 1 && Math.max(...(at.get((y + 2 * dy) * W + x + 2 * dx) || [99])) === 0) return { x, y, dx, dy, level: n.level }; } }
  return null; }

test('the roll: only in tree country (jungle, forest, amberwood), about 1 in 15 to 25 fresh crossings there, about a third descents; pure', () => {
  const by: any = {}; let groves = 0, down = 0, other = 0;
  for (const seed of ['RATE-A', 'RATE-B', 'RATE-C']) for (let ry = -40; ry < 40; ry++) for (let rx = -40; rx < 40; rx++) { const id = gid(seed, rx, ry), r = groveRegion(seed, id), d = groveAscentRoll(seed, id);
    assert.equal(groveAscentRoll(seed, id), d, 'the same each time');
    if (!(r in GROVE_ASCENT.rate)) { if (d) other++; continue; } (by[r] ||= [0, 0])[0]++; if (d) { by[r][1]++; groves++; if (d === 'descent') down++; } }
  assert.equal(other, 0, 'never outside tree country');
  const n = Object.values(by).reduce((a: number, v: any) => a + v[0], 0) as number, rate = n / groves;
  assert.ok(rate >= 15 && rate <= 25, `1 in ${rate.toFixed(1)} (${groves} of ${n})`); assert.ok(down / groves > .15 && down / groves < .45, `descents ${down} of ${groves}`); assert.ok(groves >= 60, `${groves} groves sampled`);
  assert.equal(groveAscentRoll('S', 'dungeon:S:g1'), null, 'the home crossing (no section) never'); assert.equal(groveAscentRoll('S', 'the-deep:S:1:1'), null);
});

test('the version gate: crossings that do not roll, and crossings generated before (pinned without it), regenerate exactly as before', () => {
  // fingerprints of generatePinnedDungeon taken on main before this change (map; history; main 76f383c7a2: a later main that pins more on a crossing's history moves the second)
  const before: any = { [gid('RATE-A', -40, -35)]: ['893bc45a0f9d988a', 'ef2258eda7591fc8'], [gid('RATE-A', -39, -34)]: ['c51e1c1853cda699', 'ef2258eda7591fc8'], [gid('RATE-A', 3, 4)]: ['b84f3b11b8c85b1f', 'b62e95c80c9d7d7c'], [gid('RATE-B', 12, -7)]: ['cfbc54f87968a9e4', 'f6dfbd22b5f46ab6'],
    [gid('RATE-A', -38, -29) + '#old']: ['43f03c0dcd9e99d7', '3f3b5de463b65181'], [gid('RATE-A', 35, -27) + '#old']: ['5f2dd845a94b2285', '4cc5a56a43ca4e51'] };
  for (const [key, [mapFp, histFp]] of Object.entries(before) as any) { const old = key.endsWith('#old'), id = key.replace('#old', ''), seed = id.split(':')[1], s: any = freshSave(); s.seed = seed;
    if (old) { const h: any = dungeonHistory(s, id); h.generatorVersion = 5; h.layoutPool = 5; h.themePool = 2; assert.ok(groveAscentRoll(seed, id), `${id} would roll as a fresh crossing`); }
    else dungeonHistory(s, id).crossingVariety = 0; // crossing variety (crossing-variety.ts) pinned off: this is the grove gate alone (tests/crossing-variety.test.ts checks variety's own gate against main)
    const m: any = generatePinnedDungeon(s, id), h: any = { ...s.consequences.dungeons[id] }; assert.equal(m.groveAscent, undefined, key);
    assert.equal(sha([m.name, m.width, m.tiles, m.objects, m.enemySpawns, m.entry]), mapFp, `${key}: the map as before`);
    if (!old) assert.equal(h.groveAscent, 0, 'a fresh crossing that did not roll is pinned 0'); else assert.equal(h.groveAscent, undefined, 'a crossing generated before is never rolled');
    delete h.groveAscent; delete h.crossingVariety; delete h.hordeRate; delete h.dinoWilds; delete h.relayAnnex; delete h.wallwright; delete h.wallPlace; /* the Wallwright's place pins (wallwright-hooks.ts, 2026-12-28) */ /* the Bonewild's pin (dino-wilds.ts); the relay-annex pin (relay-network.ts RELAY_ANNEX) */ /* release 1439's horde-rate pin (revenant-horde.ts HORDE_RARITY) */ assert.equal(sha(h), histFp, `${key}: its history as before (but the new pin)`); }
  // a fresh crossing that rolls: pinned, a grove, and the same grove every load
  const id = gid('RATE-A', -38, -29), s: any = freshSave(); s.seed = 'RATE-A'; const a: any = generatePinnedDungeon(s, id), h: any = s.consequences.dungeons[id];
  assert.equal(h.groveAscent, GROVE_ASCENT.version); assert.equal(h.groveDir, groveAscentRoll('RATE-A', id)); assert.ok(a.groveAscent && a.canopy && a.canopyDecks.length);
  assert.equal(h.treasureAnnex, 0); assert.equal(h.turningAnnex, 0); assert.equal(h.relayNode, false); assert.equal(h.horde, 0);
  assert.equal(sha(generatePinnedDungeon(s, id)), sha(a), 'regenerated byte for byte'); assert.equal(sha(generatePinnedDungeon(migrateSave(JSON.parse(JSON.stringify(s))), id)), sha(a), 'and after a reload');
});

test('determinism: the same grove from the same seed and id, its layout pinned', () => {
  const a = generateGroveAscent('PIN', gid('PIN', 1, 2), 'ascent'), b = generateGroveAscent('PIN', gid('PIN', 1, 2), 'ascent'), c = generateGroveAscent('PIN', gid('PIN', 2, 2), 'ascent');
  assert.equal(sha(a), sha(b)); assert.notEqual(sha(a), sha(c), 'another crossing, another grove');
  const d = generateGroveAscent('PIN', gid('PIN', 1, 2), 'descent'); assert.equal(sha(d.tiles), sha(a.tiles), 'a descent is the same grove'); assert.equal(sha(d.canopyDecks), sha(a.canopyDecks));
  assert.deepEqual(d.groveAscent.goal, a.groveAscent.start, 'a descent ends where the ascent starts'); assert.equal(d.groveAscent.start.level, a.groveAscent.goal.level, 'and starts on its crown');
  assert.ok(Math.abs(d.groveAscent.start.x - a.groveAscent.goal.x) + Math.abs(d.groveAscent.start.y - a.groveAscent.goal.y) <= 2);
  assert.equal(sha([a.tiles, a.canopyDecks, a.canopyPaths, a.objects, a.enemySpawns, a.groveAscent]), sha([b.tiles, b.canopyDecks, b.canopyPaths, b.objects, b.enemySpawns, b.groveAscent]));
});

test('the solver: every grove over many seeds is walked on foot, start to goal, both ways; every reward, the warden and its cache are reached; three trunks or more', () => {
  let n = 0, three = 0; const steps: number[] = [];
  for (let k = 0; k < 240; k++) { const seed = `SWEEP-${k % 6}`, id = gid(seed, k, -k * 3 + 7), dir = k % 3 === 0 ? 'descent' : 'ascent', m: any = generateGroveAscent(seed, id, dir);
    assert.ok(m, `${id}: laid`); n++; const G = m.groveAscent; assert.ok(groveAscentRoute(m), `${id} ${dir}: start to goal on foot`);
    if (dir === 'descent') { assert.equal(G.goal.level, 0, 'a descent ends at the roots'); assert.ok(G.start.level >= 16, 'and starts high in the crowns'); } else { assert.equal(G.start.level, 0); assert.ok(G.goal.level >= 16); }
    if (G.companions >= GROVE_ASCENT.minCompanions) three++; steps.push(G.steps);
    const S = groveSurfaces(m), seen = groveReach(m, [S.at(G.start.x, G.start.y, G.start.level)], S), reached = (x: number, y: number, level: number) => { const q = S.at(x, y, level); return q != null && !!seen[q]; };
    const warden = m.enemySpawns.find((e: any) => e.groveWarden); assert.ok(warden?.boss && warden.dungeonRole === 'gateWarden', 'the warden is the crossing\'s guardian');
    assert.ok(reached(warden.x, warden.y, Number(m.tiles[warden.y * W + warden.x].elev) || 0), `${id}: the warden is reached`);
    for (const o of m.objects) { if (o.kind === 'exit' || o.kind === 'chest' && o.groveCache) assert.ok(reached(o.x, o.y, Number(m.tiles[o.y * W + o.x].elev) || 0), `${id}: ${o.id}`); if (o.deckLevel != null) assert.ok(N4.concat([[0, 0]]).some(([dx, dy]) => [o.deckLevel - 1, o.deckLevel, o.deckLevel + 1].some((L) => reached(o.x + dx, o.y + dy, L))), `${id}: the feature ${o.id} is reached`); }
    assert.ok(!m.objects.some((o: any) => o.kind === 'canopyGate' || o.kind === 'villager' || o.canopyFeature === 'lookout'), 'no door out of the crown, no settlement, no lookout');
    if (dir === 'descent') assert.ok(!m.objects.some((o: any) => o.canopyFeature === 'vine'), 'no vine down in a descent'); }
  assert.ok(three / n > .9, `${three} of ${n} with three trunks or more`); steps.sort((a, b) => a - b); assert.ok(steps[Math.floor(steps.length / 2)] >= 40, `the median way is ${steps[Math.floor(steps.length / 2)]} steps`);
});

test('the Game walks an ascent from the roots to the far crown and a descent from it to the roots, on foot, the route as solved', () => {
  for (const dir of ['ascent', 'descent']) { const g = loadGrove('WALK-1', dir), path = groveRoutePath(g.map), d0 = deaths(g);
    assert.equal(g.treeArea(), true); assert.equal(g.glideArea(), dir === 'ascent'); assert.equal(g.decksApply(), true, 'the tree\'s decks hold in the grove');
    assert.equal(Math.round(g.playerLevel()), g.map.groveAscent.start.level, 'she arrives where the grove starts (the warden far off in levels does not move her)');
    const r = walk(g, path); assert.ok(r.ok, `${dir}: ${JSON.stringify(r)}`); assert.equal(deaths(g), d0); assert.equal(Math.round(g.playerLevel()), g.map.groveAscent.goal.level); }
});

test('falls are the great tree\'s: off a high bough past FALL_LETHAL kills; a short drop onto a deck below is a landing; in an ascent the glider saves her', () => {
  // lethal: step off a high bough over the floor
  { const g = loadGrove('FALL-1', 'ascent'), e = lethalEdge(g.map)!; assert.ok(e && e.level >= FALL_LETHAL); g.player.x = e.x; g.player.y = e.y - .25; g.setRoofDeck(null); const d = driver(g), d0 = deaths(g);
    for (let n = 0; n < HZ * 8 && deaths(g) === d0; n++) d.go(e.dx, e.dy); assert.equal(deaths(g), d0 + 1, 'the fall kills'); }
  // a short drop onto a deck below: a deck cell with a neighbour surface 2 to 4 levels down and nothing between
  { let done = false; for (const seed of ['FALL-1', 'FALL-2', 'FALL-3', 'FALL-4']) { const g = loadGrove(seed, 'ascent'), m = g.map, S = groveSurfaces(m), at = new Map<number, number[]>(); for (const q of S.nodes) { if (!at.has(q.i)) at.set(q.i, []); at.get(q.i)!.push(q.level); }
      const X = roofDeckIndex(m); let pick: any = null;
      for (const dk of X.decks) { if (!dk.canopy || pick) continue; for (const i of dk.cells) { const x = i % W, y = Math.floor(i / W); for (const [dx, dy] of N4) { const j = (y + dy) * W + x + dx, L = at.get(j) || [], under = L.filter((v) => v <= dk.level).sort((a, b) => b - a)[0];
        const lower = X.decks.find((o: any) => o.canopy && o.level === under && o.cells.includes(j)); if (lower && dk.level - under >= 2 && dk.level - under <= 3 && !L.some((v) => v > under && v < dk.level + 3)) { pick = { x, y, dx, dy, deck: dk, to: lower }; break; } } if (pick) break; } }
      if (!pick) continue; g.player.x = pick.x; g.player.y = pick.y - .25; g.setRoofDeck(pick.deck); const d = driver(g), d0 = deaths(g);
      const target = (pick.y + pick.dy) * W + pick.x + pick.dx; for (let n = 0; n < HZ * 2 && tileNow(g) !== target; n++) d.go(pick.dx * .5, pick.dy * .5); for (let n = 0; n < 6 && !g.fall; n++) d.go(pick.dx * .5, pick.dy * .5); /* past the deck's drawn rim (game.ts CANOPY_STAND.lip) */ for (let n = 0; n < HZ * 3 && (n < HZ || g.fall); n++) d.go(0, 0);
      assert.equal(deaths(g), d0, 'a short drop does not kill'); assert.ok(g.player.hp > 0 && g.area === 'dungeon'); assert.equal(g.fall, null, 'landed'); assert.ok(g.playerLevel() >= pick.to.level - .01 && g.playerLevel() < pick.deck.level, `she lands on the deck below (${g.playerLevel()}, ${pick.deck.level} -> ${pick.to.level})`); done = true; break; }
    assert.ok(done, 'a short drop onto a deck was found'); }
  // the glider in an ascent: Jump in the fall opens it, and it carries her down alive
  { const g = loadGrove('FALL-1', 'ascent', { glider: true }), e = lethalEdge(g.map)!; g.player.x = e.x; g.player.y = e.y - .25; const d = driver(g), d0 = deaths(g); let opened = false;
    for (let n = 0; n < HZ * 12 && deaths(g) === d0; n++) { d.go(n < HZ ? e.dx : 0, n < HZ ? e.dy : 0, (g.fall && !g.glide && n % 6 === 0)); if (g.glide?.open) opened = true; if (opened && !g.glide && !g.fall) break; }
    assert.ok(opened, 'the glider opened'); assert.equal(deaths(g), d0, 'and she came down alive'); assert.equal(g.area, 'dungeon'); }
});

test('a descent cannot be skipped: no glider (said once a press), Rift Step out of a fall falls on, and the Strider Rig with the Grip or the robot\'s booster never brings her down a tree alive', () => {
  { const g = loadGrove('FALL-1', 'descent', { glider: true }), e = lethalEdge(g.map)!; g.player.x = e.x; g.player.y = e.y - .25; const d = driver(g), d0 = deaths(g); let said = false;
    for (let n = 0; n < HZ * 8 && deaths(g) === d0; n++) { d.go(n < HZ ? e.dx : 0, n < HZ ? e.dy : 0, !!g.fall && n % 6 === 0); assert.equal(g.glide, null, 'never a glide'); if (g.message === GROVE_ASCENT.text.noGlide) said = true; }
    assert.ok(said, GROVE_ASCENT.text.noGlide); assert.equal(deaths(g), d0 + 1, 'the fall is the fall'); }
  // a Jump off a crown in a descent with the glider: nothing opens there either
  { const g = loadGrove('FALL-1', 'descent', { glider: true }); assert.equal(g.glideArea(), false); assert.equal(g.groveNoGlide(), true); }
  // Rift Step taken in a fall: in an ascent it steps out of it (FALL_RESCUE.rift); in a descent the fall goes on from where it began
  for (const dir of ['ascent', 'descent']) { const g = loadGrove('FALL-1', dir), e = lethalEdge(g.map)!; g.player.x = e.x; g.player.y = e.y - .25; const d = driver(g);
    for (let n = 0; n < HZ * 2 && !(g.fall && e.level - g.fall.z > 3); n++) d.go(e.dx, e.dy); assert.ok(g.fall, 'falling'); const from = g.fall.from;
    g.landBlink({ level: 0, deck: null }, g.fall.z, d.now()); if (dir === 'ascent') { assert.equal(g.fall, null); assert.equal(g.message, FALL_RESCUE.rift); } else { assert.ok(g.fall && g.fall.from >= from - 1e-6, 'the fall goes on, counted from its start'); } }
  // the Strider Rig and the Grip (jumped into a trunk from a bough), and the robot's booster pressed in the fall: sampled bough cells
  for (const mode of ['rig', 'robot']) { const base = loadGrove('RIG-1', 'descent'), snap = base.exportSnapshot(), m = base.map, cells: any[] = []; let alive = 0, tries = 0;
    for (let i = 0; i < 1024 && cells.length < 10; i += 7) { const t = m.tiles[i]; if (t.canopy && !t.blocked && t.elev >= 14) cells.push({ x: i % W, y: Math.floor(i / W), lv: t.elev }); }
    for (const c of cells) for (const [dx, dy] of N4) { const s: any = migrateSave(JSON.parse(JSON.stringify(snap))); s.maxHp = 400;
      if (mode === 'rig') { s.echoes.owned.wildStego = true; s.echoes.equipped = ['wildStego']; s.consumables.striderRig = 1; s.striderRig = { v: 1, unlocked: true, riding: true, dodges: 0, plate: 1, find: null }; } else s.mech = { built: true, active: true, mode: 'robot', plate: 100, fuel: 3, cooldown: 0 };
      const g: any = new Game(s, 0); g.player.x = c.x; g.player.y = c.y - .25; g.player.hp = g.player.maxHp = 400; g.setRoofDeck(null); const d = driver(g), d0 = deaths(g); tries++;
      for (let n = 0; n < HZ * 5 && deaths(g) === d0 && g.area === 'dungeon'; n++) d.go(n < HZ * 1.5 ? dx : 0, n < HZ * 1.5 ? dy : 1, n === 0 || (mode === 'robot' && n % 20 === 5));
      for (let n = 0; n < HZ * 10 && deaths(g) === d0 && g.area === 'dungeon' && (g.fall || g.wallCling || n < HZ); n++) d.go(0, 0);
      if (deaths(g) === d0 && g.area === 'dungeon' && c.lv - g.playerLevel() >= FALL_LETHAL + 4) alive++; }
    assert.ok(tries >= 24, `${mode}: ${tries} tries`); assert.equal(alive, 0, `${mode}: never down a tree alive (${alive} of ${tries})`); }
});

test('Close View: CLOSE_VIEW_PLACES version 3 allows it in a Grove Ascent alone; every other crossing still refuses it', () => {
  const P = CV.CLOSE_VIEW_PLACES; assert.ok(P.version >= 3); assert.equal(P.allowed.grove, true); /* version 4 (dino-wilds.ts) allows the Bonewild too: tests/dino-wilds.test.ts */ assert.equal(P.allowed.crossing, false);
  const g = loadGrove('CV-1', 'ascent', { cv: true }); assert.equal(CV.closeViewPlace(g), 'grove'); assert.equal(CV.closeViewPlaceAllowed(g), true); assert.equal(CV.closeViewApplies(g), true, 'it applies on the grove floor');
  assert.equal(CV.closeViewOccludedOnEntry(g), null, 'no "occluded" at its door');
  const s: any = freshSave(); s.seed = 'CV-1'; s.closeView = s.overworldCloseView = true; const id = gid('CV-1', 3, 4); assert.equal(groveAscentRoll('CV-1', id), null);
  const o: any = new Game(s, 0); o.rx = 3; o.ry = 4; o.loadArea('overworld', false); s.session.activeDungeonId = id; o.loadArea('dungeon');
  assert.equal(CV.closeViewPlace(o), 'crossing'); assert.equal(CV.closeViewApplies(o), false); assert.equal(CV.closeViewOccludedOnEntry(o), P.occluded, 'an ordinary crossing still refuses it');
  assert.equal(CV.closeViewPlace({ area: 'dungeon', map: { groveAscent: { dir: 'ascent' }, canopy: { top: 30 } } }), 'grove', 'a grove before a great tree\'s canopy');
});

test('budgets: a grove\'s Close View dressing is within the great tree grove\'s caps at every quality tier, the same each build', () => {
  const tot: any = {};
  try { for (let k = 0; k < 6; k++) { const m: any = generateGroveAscent(`BUD${k}`, gid(`BUD${k}`, k, 2), k % 2 ? 'descent' : 'ascent'), R = outdoorRelief(m);
    for (const q of ['low', 'balanced', 'full'] as const) { outdoorTreeDressQuality(q); const a = outdoorMesh(m, outdoorSky(m), R);
      assert.ok(a.dressing <= greatTreeDressBound(m) && greatTreeDressBound(m) <= GREAT_TREE_DRESS.grove.maxVerts[q], `${q}: ${a.dressing}`); tot[q] = Math.max(tot[q] || 0, a.verts);
      if (q === 'balanced') assert.equal(outdoorMesh(m, outdoorSky(m), R).verts, a.verts, 'the same each build'); } } }
  finally { outdoorTreeDressQuality('balanced'); }
  assert.ok(tot.low < 48000 && tot.balanced < 62000 && tot.full < 76000, JSON.stringify(tot)); // whole scene, vertices (a 32 by 32 grove; a section's own groves run larger)
});

test('exact resume mid-climb: on a deck, and in the air mid-fall, a save comes back where it was', () => {
  const g = loadGrove('RESUME-1', 'ascent'), path = groveRoutePath(g.map), k = path.findIndex((q: any) => q.deck); assert.ok(k > 0, 'the route crosses a deck');
  assert.ok(walk(g, path, k + 1).ok); assert.ok(g.standingDeck(), 'standing on a deck'); const snap = JSON.parse(JSON.stringify(g.exportSnapshot()));
  const r: any = new Game(migrateSave(snap), 9000); assert.equal(r.area, 'dungeon'); assert.equal(r.areaId(), g.areaId()); assert.ok(r.map.groveAscent);
  assert.ok(Math.abs(r.player.x - g.player.x) < 1e-6 && Math.abs(r.player.y - g.player.y) < 1e-6); assert.equal(r.standingDeck()?.id, g.standingDeck().id); assert.equal(r.playerLevel(), g.playerLevel());
  const d = driver(r, 9000); for (let n = 0; n < HZ; n++) d.go(0, 0); assert.equal(r.playerLevel(), g.playerLevel(), 'and stays on it');
  // mid-fall
  const f = loadGrove('RESUME-1', 'ascent'), e = lethalEdge(f.map)!; f.player.x = e.x; f.player.y = e.y - .25; const df = driver(f); for (let n = 0; n < HZ && !(f.fall && e.level - f.fall.z > 2); n++) df.go(e.dx, e.dy);
  assert.ok(f.fall); const s2 = JSON.parse(JSON.stringify(f.exportSnapshot())), r2: any = new Game(migrateSave(s2), 9000); assert.ok(r2.fall, 'the fall resumes'); assert.ok(Math.abs(r2.fall.z - f.fall.z) < 1e-6 && r2.fall.from === f.fall.from);
});

test('the warden clears the crossing and pays once; a reload never pays again', () => {
  const g = loadGrove('PAY-1', 'ascent'), id = g.areaId(), w = g.map.enemySpawns.find((e: any) => e.groveWarden), e = g.createEnemyFromSpawn(w, 'dungeon'); g.enemies = [e];
  const c0 = g.save.currency; e.hp = 0; g.defeatEnemy(e); const h: any = dungeonHistory(g.save, id);
  assert.ok(h.combatClear?.completed && h.combatClear.rewardClaimed, 'cleared and paid'); assert.equal(g.save.currency - c0 >= CLEAR_MARKS.plain, true);
  const paid = g.save.currency, spheres = (g.save.materials.weaponSphere || 0) + (g.save.materials.armorSphere || 0); assert.equal(claimDungeonPayoff(g.save, h), false, 'the payoff is claimed once');
  g.defeatEnemy(e); assert.equal(g.save.currency, paid, 'a second fall of the same warden pays nothing'); assert.equal((g.save.materials.weaponSphere || 0) + (g.save.materials.armorSphere || 0), spheres);
  const r: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot()))), 9000); assert.equal(dungeonHistory(r.save, id).combatClear.rewardClaimed, true); assert.equal(r.save.currency, paid);
  assert.ok(r.map.objects.some((o: any) => o.id === 'expedition-fast-exit') || g.map.objects.some((o: any) => o.id === 'expedition-fast-exit'), 'the cleared return opens');
});

test('the lantern rest (Tim, 2026-12-25): one along the way, about halfway, on every grove; reached and lit, a death wakes her beside it, the crossing kept; never before', () => {
  // laid on every grove, on the route, past a third of it and before the end; an ascent's on a crown where there is one
  for (let k = 0; k < 60; k++) { const seed = `REST-${k % 4}`, dir = k % 3 === 0 ? 'descent' : 'ascent', m: any = generateGroveAscent(seed, gid(seed, k, 3 - k), dir), o = m.objects.find((q: any) => q.kind === 'groveRest');
    assert.ok(o, `${seed} ${k}: a lantern rest`); const path = groveRoutePath(m), i = path.findIndex((q: any) => q.x === o.x && q.y === o.y && q.level === o.atLevel && !q.deck);
    assert.ok(i > path.length * .3 && i < path.length - 1, `${seed} ${k}: on the way, near its middle (${i} of ${path.length})`); assert.equal(o.state, 'dark'); }
  // before it is lit, a death is any crossing's death: not woken at the lantern
  { const g = loadGrove('FALL-1', 'ascent'), o = g.map.objects.find((q: any) => q.kind === 'groveRest'), d = driver(g), d0 = deaths(g); g.player.hp = 0;
    for (let n = 0; n < 300 && deaths(g) === d0; n++) d.go(0, 0); for (let n = 0; n < 30; n++) d.go(0, 0);
    assert.equal(deaths(g), d0 + 1); assert.equal(dungeonHistory(g.save, g.areaId()).groveRest, undefined); assert.ok(g.area !== 'dungeon' || Math.hypot(g.player.x - o.x, g.player.y - o.y) > 2, 'not at the lantern'); }
  // walked to it, it is lit; a reload keeps it lit; a fall to death afterwards wakes her by it at its height, the crossing open
  const g = loadGrove('FALL-1', 'ascent'), o = g.map.objects.find((q: any) => q.kind === 'groveRest'), path = groveRoutePath(g.map), i = path.findIndex((q: any) => q.x === o.x && q.y === o.y && !q.deck);
  assert.ok(walk(g, path, i + 1).ok); assert.equal(o.state, 'lit'); const H: any = dungeonHistory(g.save, g.areaId()); assert.deepEqual(H.groveRest, { v: 1, x: o.x, y: o.y, level: o.atLevel });
  assert.ok((g.questNotices || []).some((q: any) => q.detail === GROVE_ASCENT.text.restLit), GROVE_ASCENT.text.restLit);
  const r: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot()))), 9000); assert.equal(r.map.objects.find((q: any) => q.kind === 'groveRest').state, 'lit', 'still lit after a reload');
  assert.ok(Math.abs(r.player.x - g.player.x) < 1e-6 && Math.abs(r.player.y - g.player.y) < 1e-6 && r.playerLevel() === g.playerLevel(), 'exact resume by the lantern');
  const e = lethalEdge(r.map)!; assert.ok(e); r.player.x = e.x; r.player.y = e.y - .25; r.setRoofDeck(null); r.jumpUntil = 0; /* set down there: not still in the Jump of her last step up, timed on the first game's clock */ const dr = driver(r, 9000), d0 = deaths(r);
  for (let n = 0; n < HZ * 10 && deaths(r) === d0; n++) dr.go(n < HZ ? e.dx : 0, n < HZ ? e.dy : 0); for (let n = 0; n < HZ; n++) dr.go(0, 0);
  assert.equal(deaths(r), d0 + 1, 'the fall killed her'); assert.equal(r.area, 'dungeon'); assert.equal(r.areaId(), g.areaId()); assert.equal(dungeonHistory(r.save, r.areaId()).visitOpen, true, 'the crossing kept');
  assert.ok(Math.hypot(r.player.x - o.x, r.player.y + .25 - o.y) < .6 && Math.abs(r.playerLevel() - o.atLevel) < .6, `woken by the lantern (${r.player.x},${r.player.y} at ${r.playerLevel()})`);
  assert.ok(r.player.hp > 0);
});

test('the grove\'s looks: its way out is a root hollow, its lanterns its own tile on moss, its wall a cage of roots', () => {
  // pin 1 (release 1428's grove); pin 2's Ashwood lays its own kinds of the same things (tests/grove-ashwood.test.ts)
  for (const [v, lamp, wall] of [[1, 'groveLantern', GROVE_ASCENT.floor.wall], [2, 'ashLantern', 'petrifiedCage']] as const) { const m: any = generateGroveAscent('LOOK', gid('LOOK', 1, 1), 'ascent', v); assert.ok(m.objects.find((o: any) => o.kind === 'exit').groveExit);
    assert.ok(m.tiles.some((t: any) => t.kind === lamp && t.blocked)); assert.ok(!m.tiles.some((t: any) => t.kind === 'cityLamp'));
    assert.ok(m.tiles.filter((t: any) => t.x === 0 || t.y === 0 || t.x === W - 1 || t.y === W - 1).every((t: any) => t.kind === wall && t.blocked)); }
});

test('the way is proved on the layer as the game keeps it: 120 groves loaded through loadArea (its canopy mend) all keep their way, lantern rest, warden and cache on foot', () => {
  // (found 2026-12-25: the floor's dress stood glowcaps, knots and lanterns under deck cells, loadArea's mend took those cells off, and
  // about one grove in twelve lost its way; UB-3 and UB-8 among them. The dress now keeps off every deck's footprint, and the generator
  // proves the way after the same mend.)
  const seeds = ['UB-3', 'UB-8', ...Array.from({ length: 58 }, (_, k) => `MEND-${k}`)]; let n = 0;
  for (const seed of seeds) for (const dir of ['ascent', 'descent']) { const g = loadGrove(seed, dir), m = g.map; assert.ok(m.groveAscent, `${seed} ${dir}: a grove`); n++;
    assert.ok(groveAscentRoute(m), `${seed} ${dir}: start to goal on foot after loadArea`);
    for (const d of m.canopyDecks) for (const i of d.cells) assert.ok(!m.tiles[i].blocked, `${seed}: nothing blocked under the deck cell ${i}`);
    const G = m.groveAscent, S = groveSurfaces(m), seen = groveReach(m, [S.at(G.start.x, G.start.y, G.start.level)], S), reached = (x: number, y: number, level: number) => { const q = S.at(x, y, level); return q != null && !!seen[q]; };
    const rest = m.objects.find((o: any) => o.kind === 'groveRest'), warden = m.enemySpawns.find((e: any) => e.groveWarden), cache = m.objects.find((o: any) => o.groveCache);
    assert.ok(rest && reached(rest.x, rest.y, rest.atLevel), `${seed} ${dir}: the lantern rest`);
    assert.ok(reached(warden.x, warden.y, Number(m.tiles[warden.y * W + warden.x].elev) || 0), `${seed} ${dir}: the warden`);
    assert.ok(cache && reached(cache.x, cache.y, Number(m.tiles[cache.y * W + cache.x].elev) || 0), `${seed} ${dir}: the cache`); }
  assert.ok(n >= 100, `${n} groves loaded`);
});
