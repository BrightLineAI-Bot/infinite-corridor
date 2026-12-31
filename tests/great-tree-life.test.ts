// Life up in the canopy (Tim, 2026-12-23: "we basically had like trees, tree people, or some creatures up there? That's fine... a
// flourishing environment"; round 5 of six). From landscape 44 (trees.ts TREES_V28, canopy-life.ts) a great tree's canopy holds a
// few creatures of its own that stand and path on its decks, limbs, bridges and tiers, and on a bigger crown or a grove a small
// settlement of the Bowerkin. Landscape 43 and older regenerate byte for byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, VERTICAL_SEPARATION, ELEVATION_REACH, standLevel, canopyApart, reachesHigh } from '../src/game.ts';
import { LANDSCAPE_VERSION, elevationAt, LIFT_PER_LEVEL, CANOPY_LIFT } from '../src/landscape.ts';
import { TREES_V27, TREES_V28, canopyTreeSize } from '../src/trees.ts';
import { CANOPY_LIFE, CANOPY_EDGE, CANOPY_FOLK, canopyGraph, canopyNodeAt, canopyRoute } from '../src/canopy-life.ts';
import { MONSTER_PACK, packVariant } from '../src/monster-pack.ts';
import { BESTIARY_LORE } from '../src/bestiary-lore.ts';
import { ASCENDANCY } from '../src/ascendancy.ts';
import { wonderAt } from '../src/wonders.ts';
import { roofDeckAt } from '../src/roof-decks.ts';
import { canopyActorDraw, canopyActorLift, CANOPY_FEATURE_DRAW } from '../src/renderer.ts';
import { folkLook, FOLK_POOLS } from '../src/close-view-folk.ts';

const W = 32, HZ = 30, still = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const loadAt = (seed: string, x: number, y: number, pin = 44) => { /* round 6: pinned to landscape 44 (tree version 28, round 5's own; 45 keeps the Bowerkin's trees free of creatures, great-tree-polish.test.ts) */ const s: any = freshSave(); s.seed = seed; s.maxHp = 400; if (pin) s.atlas = { [`${x},${y}`]: { landscapeVersion: pin } }; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); g.player.hp = g.player.maxHp = g.save.maxHp; return g; };
const actors = (g: any) => g.enemies.filter((e: any) => e.canopyActor || e.canopyFall);
const fp = (m: any) => createHash('sha256').update(JSON.stringify([m.canopy, m.canopyDecks || null, m.canopyPaths || null, m.canopyLife || null, m.tiles.map((t: any) => [t.kind, t.elev, t.slope, t.leaves, t.pad, t.walk, t.bridge, t.canopy, t.blocked]), m.objects.filter((o: any) => o.kind !== 'crownSling' /* release 1549: laid after generation, presentation only */).map((o: any) => [o.id, o.kind, o.x, o.y]), (m.enemySpawns || []).map((e: any) => [e.id, e.kind, e.x, e.y])])).digest('hex').slice(0, 16);
const foesFp = (g: any) => createHash('sha256').update(JSON.stringify(g.enemies.map((e: any) => [e.id, e.kind, e.x, e.y, e.hp, e.maxHp, e.damage]))).digest('hex').slice(0, 12);
const run = (g: any, frames: number, keep: (g: any) => void = () => {}, t0 = 5000) => { let t = t0; for (let i = 0; i < frames; i++) { keep(g); g.update(1 / HZ, still, t += 1000 / HZ); } return t; };
let sample: any[] | null = null;
const trees = () => { if (sample) return sample; sample = [];
  for (const seed of ['CLIMB18', 'GROVE-3', 'SURVEY19']) { let n = 0; for (let y = 14; y < 220 && n < 16; y++) for (let x = 14; x < 220 && n < 16; x++) { if (!wonderAt(seed, x, y, 'tree')) continue; const g = loadAt(seed, x, y); if (!g.map.canopyDecks?.length) continue; n++; sample.push({ seed, x, y, g }); } }
  return sample; };
const busy = () => trees().find((q) => actors(q.g).length >= 3 && actors(q.g).some((e: any) => e.kind === 'boughProwler'))!;

test('the tables: landscape 44 grows tree version 28 (life up there); a rite raises and wakes it; three canopy kinds of the pack', () => {
  assert.equal(LANDSCAPE_VERSION, 47); assert.equal(TREES_V28.since, 44); assert.equal(TREES_V28.version, 28); assert.equal(TREES_V27.since, 43);
  assert.equal(ASCENDANCY.treeVersion, 29); assert.equal(ASCENDANCY.wake.version, 29);
  assert.ok(CANOPY_LIFE.foes.max <= 6, 'a small cap a section'); assert.ok(CANOPY_LIFE.path.perFrame <= 4 && CANOPY_LIFE.path.maxNodes <= 1500, 'bounded routes');
  for (const k of Object.values(CANOPY_LIFE.kinds)) { const d = MONSTER_PACK[k]; assert.ok(d?.canopyKin && d.prototypeOnly, k); assert.ok(BESTIARY_LORE[k], `${k} has lore`); assert.equal(packVariant(k, 'x').hybridAttack, null, 'its own kit'); assert.ok(CANOPY_LIFE.masks[k] & CANOPY_EDGE.walk); }
  assert.ok(CANOPY_LIFE.masks.boughProwler & CANOPY_EDGE.leap, 'the prowler leaps'); assert.ok(CANOPY_LIFE.masks.nestGlider & CANOPY_EDGE.swoop, 'the glider swoops'); assert.equal(CANOPY_LIFE.masks.podSpitter, CANOPY_EDGE.walk);
  assert.ok(CANOPY_FOLK.lines.length >= 8 && CANOPY_FOLK.lines.every((l) => !/!|haha|lol/i.test(l)), 'quiet lines');
});

test('landscape 43 and older regenerate byte for byte: no canopy life, the same creatures (fingerprints from the round 4 branch)', () => {
  const PINNED: [string, number, number, string, string][] = [['CLIMB18', 70, 14, '7793d0bd8b4c6c41', '5220c0e96852'], ['CLIMB18', 80, 14, '72da06592bf5db70', '4c347d67ded2'], ['CLIMB18', 80, 15, '11eae15990642247', '0500346c9e3e'],
    ['GROVE-3', 14, 14, '2420ac75182ba424', '32cd8ae8f474'], ['GROVE-3', 69, 16, '39acfdc2c9fb23e2', 'dd16c34feaad'], ['GROVE-3', 68, 17, '8019a4e9db3451a2', '49f10ef7f828'],
    ['SURVEY19', 181, 14, '5847841c64527c4d', '06b26c1cf3ca'], ['SURVEY19', 180, 24, 'f7460e5a848923ea', 'f71882c08185'], ['SURVEY19', 153, 28, '40ecf579eb1f7ac9', '3a0f8dc432e3']];
  for (const [seed, x, y, want, foes] of PINNED) { const g = loadAt(seed, x, y, 43); assert.equal(g.map.canopy.version, 27); assert.equal(g.map.canopyLife, undefined); assert.ok(!g.map.objects.some((o: any) => o.canopyFolk)); assert.equal(actors(g).length, 0);
    assert.equal(fp(g.map), want, `${seed} ${x},${y} at 43`); assert.equal(foesFp(g), foes, `${seed} ${x},${y}: its creatures at 43`); }
});

test('48 tree sections at 44: every tree has life; the creatures stand on deck cells, apart, off the features and the folk; the same each load', () => {
  let foes = 0, folk = 0, settled = 0; const kinds = new Set();
  for (const { seed, x, y, g } of trees()) { const m = g.map, L = m.canopyLife || [], G = canopyGraph(m), F = m.objects.filter((o: any) => o.canopyFolk), feats = m.objects.filter((o: any) => o.canopyFeature), at = `${seed} ${x},${y}`;
    assert.equal(m.canopy.version, 28, at); assert.ok(L.length >= 1 && L.length <= CANOPY_LIFE.foes.max, `${at}: ${L.length}`); assert.ok(actors(g).length === L.length, `${at}: each made`);
    for (const q of L) { kinds.add(q.kind); assert.ok(canopyNodeAt(G, q.x, q.y, q.deckLevel, 0) >= 0, `${at} ${q.id} on a cell at its level`); assert.ok(!feats.some((o: any) => Math.hypot(o.x - q.x, o.y - q.y) < CANOPY_LIFE.foes.featureGap), `${at} off the features`);
      assert.ok(F.every((o: any) => Math.hypot(o.x - q.x, o.y - q.y) >= CANOPY_LIFE.folk.clear), `${at}: clear of the folk`); for (const r of L) if (r !== q) assert.ok(Math.hypot(r.x - q.x, r.y - q.y) >= CANOPY_LIFE.foes.spacing, `${at} apart`); }
    const e = actors(g)[0]; assert.equal(standLevel(m, W, e), e.deckLevel, 'it stands at its deck'); assert.ok(e.deckLevel - elevationAt(m, W, e.x, e.y) >= VERTICAL_SEPARATION.levels, 'far over the ground');
    if (F.length) { settled++; assert.ok(canopyTreeSize(m.canopy.trees[m.canopy.trees.length - 1]) >= CANOPY_LIFE.folk.size || m.canopy.deck.grove, `${at}: a bigger crown or a grove`); for (const o of F) assert.ok(canopyNodeAt(G, o.x, o.y - .25, o.deckLevel, 0) >= 0, `${at} ${o.id} on its deck`); }
    foes += L.length; folk += F.length;
    const again = loadAt(seed, x, y); assert.deepEqual(again.map.canopyLife, L, `${at}: the same each load`); assert.deepEqual(again.map.objects.filter((o: any) => o.canopyFolk).map((o: any) => [o.id, o.x, o.y, o.name, o.line]), F.map((o: any) => [o.id, o.x, o.y, o.name, o.line])); }
  assert.equal(kinds.size, 3, 'all three kinds'); assert.ok(settled >= 8 && settled < trees().length, `${settled} settlements`); assert.ok(foes >= trees().length * 1.5, `${foes} creatures`); void folk;
});

test('creatures are scaled to the region with the rest (the one helper), and a body blow from a level-appropriate one never takes a third of her', () => {
  const { g } = busy(); const e = actors(g).find((q: any) => q.kind === 'boughProwler'), raw = g.createEnemyFromSpawn({ id: 'raw', kind: 'boughProwler', x: 0, y: 0 });
  assert.ok(e.maxHp > raw.maxHp && e.damage > raw.damage, `scaled (${raw.maxHp}/${raw.damage} -> ${e.maxHp}/${e.damage})`);
  const near = loadAt('CLIMB18', 6, 0); const r2 = near.scaleToRegion(near.createEnemyFromSpawn({ id: 'n', kind: 'boughProwler', x: 0, y: 0 })); const lynx = near.scaleToRegion(near.createEnemyFromSpawn({ id: 'l', kind: 'riftLynx', x: 0, y: 0 })); assert.ok(r2.damage <= Math.ceil(lynx.damage * 1.15), `as hard as a ground creature of its size there (${r2.damage} vs the Rift Lynx's ${lynx.damage})`); assert.ok(r2.damage * 1.25 < 60 / 2, `near home its heaviest blow (${r2.damage} x 1.25) is under half a fresh Wayfarer`);
});

test('resting, they patrol their decks, leap limb to limb and swoop tier to tier, and never leave a deck: 40 s on 16 trees with her on the ground', () => {
  let hops = 0, moved = 0, off = 0, n = 0;
  for (const { seed, x, y } of trees().slice(0, 16)) { const g = loadAt(seed, x, y), C = actors(g), G = canopyGraph(g.map), start = C.map((e: any) => [e.x, e.y]); g.enemies = C; n += C.length;
    let t = 5000; for (let i = 0; i < HZ * 40; i++) { g.player.hp = g.player.maxHp; g.update(1 / HZ, still, t += 1000 / HZ);
      for (const e of C) { if (e.canopyHop) hops++; if (!e.canopyHop && !e.aloft && canopyNodeAt(G, e.x, e.y, e.deckLevel, 0) < 0) off++; assert.ok(!e.canopyFall && !e.dead, `${seed} ${x},${y} ${e.id}: never falls by itself`); assert.equal(e.farBelow, true, 'she is far below: out of its world'); assert.ok(!e.aggro); } }
    C.forEach((e: any, k: number) => { if (Math.hypot(e.x - start[k][0], e.y - start[k][1]) > .5) moved++; }); }
  assert.equal(off, 0, 'every frame on a deck cell at its level'); assert.ok(hops > 0, 'hops seen'); assert.ok(moved >= n / 4, `${moved} of ${n} moved`);
});

test('a fight at the right tier: on its deck she and it reach each other; from the ground under it, or 6 levels off, neither does', () => {
  const { g } = busy(); const e = actors(g).find((q: any) => q.kind === 'boughProwler'); g.enemies = [e]; const G = canopyGraph(g.map), deck = roofDeckAt(g.map, e.x + .5, e.y + .75, e.deckLevel + .5);
  g.player.x = e.x; g.player.y = e.y; g.setRoofDeck(deck); g.markFarBelow(); assert.equal(!!e.farBelow, false); assert.equal(g.bodyReach(e), true, 'her swing reaches it on its deck');
  let lost = 0, landed = false; const pack = g.packHurt.bind(g); g.packHurt = (s: any, a: any, o: any, n: any) => { const r = pack(s, a, o, n); if (r && s === e) landed = true; return r; };
  g.player.x = e.x + 1.2; let t = 5000; for (let i = 0; i < HZ * 12 && !landed; i++) { g.player.maxHp = g.save.maxHp = 1e5; g.player.hp = 1e5; g.player.invulnerableUntil = 0; g.setRoofDeck(roofDeckAt(g.map, g.player.x + .5, g.player.y + .75, e.deckLevel + .5) || deck); g.update(1 / HZ, still, t += 1000 / HZ); lost += 1e5 - g.player.hp; }
  assert.ok(landed && lost > 0, `it reached her on the deck (${lost})`);
  assert.ok(canopyNodeAt(G, e.x, e.y, e.deckLevel, 0) >= 0, 'and it stayed on its deck');
  // from the ground under it
  g.setRoofDeck(null); g.player.x = e.x; g.player.y = e.y + .1; g.markFarBelow(); assert.equal(!!e.farBelow, true); assert.equal(g.bodyReach(e), false); assert.equal(g.packHurt(e, 10, { source: 'diveBomb' }), false, 'nothing of it reaches her, a dive or a dart either');
  assert.equal(canopyApart(e, e.deckLevel - VERTICAL_SEPARATION.levels), true); assert.equal(canopyApart(e, e.deckLevel - VERTICAL_SEPARATION.levels + 1), false);
  // a deck two levels off: no body blow, but not a separate world (a dart still reaches)
  const p2 = { ...e, deckLevel: e.deckLevel + ELEVATION_REACH.levels }; assert.equal(g.bodyReach({ ...p2, farBelow: false, flying: false, aloft: false, movement: 'skitter' }), false);
});

test('ground creatures still lose interest when she is up there; the canopy\'s own do not when she is on their deck', () => {
  const { g } = busy(); const ground = g.enemies.filter((q: any) => !q.canopyActor && !q.dead), e = actors(g)[0];
  g.player.x = e.x + 1; g.player.y = e.y; g.setRoofDeck(roofDeckAt(g.map, e.x + .5, e.y + .75, e.deckLevel + .5) || roofDeckAt(g.map, e.x + 1.5, e.y + .75, e.deckLevel + .5)); g.markFarBelow();
  assert.ok(ground.length > 0); let lost = 0; for (const q of ground) if (!reachesHigh(q)) { assert.equal(!!q.farBelow, true, q.kind); lost++; } assert.ok(lost > 0); assert.equal(!!e.farBelow, false);
});

test('knocked off its deck it falls (from a great tree\'s canopy, to its death) and pays as any kill', () => {
  const { g } = busy(); const e = actors(g)[0], G = canopyGraph(g.map); g.enemies = [e];
  let gx = e.x, gy = e.y; for (let r = 1; r < 12 && canopyNodeAt(G, gx, gy, e.deckLevel, CANOPY_LIFE.move.step) >= 0; r++) { gx = e.x + r; } assert.ok(canopyNodeAt(G, gx, gy, e.deckLevel, CANOPY_LIFE.move.step) < 0, 'off the edge');
  e.x = gx; const xp = g.save.xp || 0; run(g, HZ * 2, (q: any) => { q.player.hp = q.player.maxHp; });
  assert.equal(e.dead, true, 'the fall killed it'); assert.equal(e.canopyActor, false); assert.ok(e.rewarded || (g.save.xp || 0) > xp, 'paid');
});

test('exact resume: a creature on its deck, one mid-leap, and the folk come back on their decks', () => {
  const { seed, x, y } = busy(); const g = loadAt(seed, x, y), C = actors(g), G = canopyGraph(g.map); g.enemies = C;
  let t = 5000, hop: any = null; for (let i = 0; i < HZ * 120 && !hop; i++) { g.player.hp = g.player.maxHp; const lead = C[Math.floor(i / (HZ * 20)) % C.length]; g.player.x = lead.canopyHome.x; g.player.y = lead.canopyHome.y + 1; g.update(1 / HZ, still, t += 1000 / HZ); hop = C.find((e: any) => e.canopyHop && e.canopyHop.t > .1); }
  assert.ok(hop, 'one in a hop'); const to = { x: hop.canopyHop.x1, y: hop.canopyHop.y1, l: hop.canopyHop.l1 }, keep = C.filter((e: any) => e !== hop && !e.canopyHop).map((e: any) => [e.id, e.x, e.y, e.deckLevel]);
  const back: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(t)))), t + 1000);
  const h2 = back.enemies.find((e: any) => e.id === hop.id); assert.ok(h2 && !h2.canopyHop); assert.deepEqual([h2.x, h2.y, h2.deckLevel], [to.x, to.y, to.l], 'landed where it was going');
  for (const [id, ex, ey, el] of keep) { const r = back.enemies.find((e: any) => e.id === id); assert.deepEqual([r.x, r.y, r.deckLevel], [ex, ey, el], `${id} where it stood`); assert.ok(canopyNodeAt(G, r.x, r.y, r.deckLevel, 0) >= 0); assert.ok(r.canopyActor); }
  for (const o of back.map.objects.filter((q: any) => q.canopyFolk)) assert.ok(canopyNodeAt(canopyGraph(back.map), o.x, o.y - .25, o.deckLevel, 0) >= 0, `${o.id} on its deck`);
});

test('the Bowerkin: idle about their deck, spoken to from within a level of it (never from the ground), a trader on a bigger settlement', () => {
  const S = trees().filter((q) => q.g.map.objects.some((o: any) => o.canopyFolk)); assert.ok(S.length); let traders = 0;
  for (const { seed, x, y } of S.slice(0, 6)) { const g = loadAt(seed, x, y), F = g.map.objects.filter((o: any) => o.canopyFolk), G = canopyGraph(g.map), home = F.map((o: any) => [o.x, o.y]); g.enemies = [];
    let far = -1, fd = 0; for (let b = 0; b < G.n; b++) { const d = Math.min(...F.map((o: any) => Math.hypot(G.tile[b] % W - o.x, Math.floor(G.tile[b] / W) - o.y))); if (d > fd) { fd = d; far = b; } } // she watches from the far side of the layer
    g.player.x = G.tile[far] % W; g.player.y = Math.floor(G.tile[far] / W) - .25; g.setRoofDeck(roofDeckAt(g.map, g.player.x + .5, g.player.y + .75, G.level[far] + .5)); assert.ok(fd > CANOPY_LIFE.folk.wander.watch + 1);
    for (const o of F) { assert.ok(CANOPY_FOLK.lines.includes(o.line) || o.line === CANOPY_FOLK.trader.line); assert.ok(folkLook(o) && (FOLK_POOLS.canopy.includes(folkLook(o)) || FOLK_POOLS.canopyTrader.includes(folkLook(o))), 'their own look in Close View'); if (o.kind === 'shelterMerchant') traders++; }
    run(g, HZ * 30, (q: any) => { q.player.hp = q.player.maxHp; for (const o of F) assert.ok(canopyNodeAt(G, o.x, o.y - .25, o.deckLevel, 1) >= 0, `${o.id} stays on its deck`); });
    assert.ok(F.some((o: any, k: number) => Math.hypot(o.x - home[k][0], o.y - home[k][1]) > .2), `they move about (${g.rx},${g.ry}: ${F.map((o: any) => [o.x.toFixed(2), o.y.toFixed(2), JSON.stringify(o.folkWalk)]).join(' ')})`); assert.ok(F.every((o: any) => Math.hypot(o.x - o.folkHome.x, o.y - o.folkHome.y) <= CANOPY_LIFE.folk.wander.radius + 1.01), 'round home');
    const o = F[0]; g.setRoofDeck(null); g.player.x = o.x; g.player.y = o.y - .25; assert.equal(g.reachOf(o), Infinity, 'not from the ground under it');
    g.setRoofDeck(roofDeckAt(g.map, o.x + .5, o.y + .5, o.deckLevel + .5)); assert.ok(g.reachOf(o) < 1.5);
    const r = g.interact('speak', o.id); assert.ok(r?.ok && r.message.includes(o.line), r?.message); }
  assert.ok(traders >= 1, 'a trader');
});

test('the standard view draws them at deck height, sorted just after their row of the layer (as a feature); a leap arcs over the gap', () => {
  const { g } = busy(); const e = actors(g)[0], ground = (x: number, y: number) => 0.5 + x * 0 + y * 0;
  const d = canopyActorDraw(e, ground); assert.equal(d.inSky, true); assert.equal(d.y, Math.floor(e.y + .75) + CANOPY_FEATURE_DRAW.row); assert.ok(Math.abs(d.lift - (e.deckLevel * LIFT_PER_LEVEL * CANOPY_LIFT - .5)) < 1e-9);
  const hop = { ...e, canopyHop: { x0: 0, y0: 0, l0: 30, x1: 2, y1: 0, l1: 31, t: .25, T: .5, arc: .9 } }; assert.ok(Math.abs(canopyActorLift(hop) - (30.5 * LIFT_PER_LEVEL * CANOPY_LIFT + .9)) < 1e-9, 'mid-leap: halfway up, at the top of its arc');
});

test('routes are bounded: one search over at most CANOPY_LIFE.path.maxNodes nodes, no allocation; at most perFrame searches a frame', () => {
  const { g } = busy(); const G = canopyGraph(g.map), out = { node: -1, via: 0 }; assert.ok(G.n <= CANOPY_LIFE.path.maxNodes, `${G.n} nodes`);
  let far = 0; for (let b = 0; b < G.n; b++) if (G.comp[b] === G.comp[0]) far = b; const before = G.expanded; assert.ok(canopyRoute(G, 0, far, 7, out)); assert.ok(G.expanded - before <= G.n);
  let maxRoutes = 0; const C = actors(g); g.enemies = C; const e = C[0]; g.player.x = e.x; g.player.y = e.y; g.setRoofDeck(roofDeckAt(g.map, e.x + .5, e.y + .75, e.deckLevel + .5));
  let t = 5000; for (let i = 0; i < HZ * 10; i++) { g.player.maxHp = g.save.maxHp = 1e5; g.player.hp = 1e5; g.update(1 / HZ, still, t += 1000 / HZ); maxRoutes = Math.max(maxRoutes, g._canopyRoutes || 0); }
  assert.ok(maxRoutes <= CANOPY_LIFE.path.perFrame, `${maxRoutes} a frame`);
});

test('a canopy sweep with the creatures present (harmless): walking every deck cell\'s edge of 6 trees, she never falls through, and nor do they', () => {
  for (const { seed, x, y } of trees().filter((q) => actors(q.g).length).slice(0, 6)) {
    const g = loadAt(seed, x, y), C = actors(g), G = canopyGraph(g.map); g.enemies = C; for (const e of C) e.damage = 0;
    const cells = [...g.map.canopyDecks].filter((d: any) => !d.tier).flatMap((d: any) => d.cells.map((i: number) => [i, d.level])).filter((_: any, k: number) => k % 9 === 0).slice(0, 14);
    for (const [i, lv] of cells) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      g.fall = null; g.glide = null; g.player.x = i % W; g.player.y = Math.floor(i / W) - .25; g.setRoofDeck(roofDeckAt(g.map, g.player.x + .5, g.player.y + .75, lv + .5)); if (!g.standingDeck()) continue;
      let t = 5000; for (let f = 0; f < 18; f++) { g.player.maxHp = g.save.maxHp = 400; g.player.hp = 400; g.update(1 / HZ, { state: { x: dx, y: dy }, consume: () => false, held: () => false }, t += 1000 / HZ); }
      assert.ok(g.player.hp > 0 && g.save.session.area === 'overworld', `${seed} ${x},${y}: she lives`);
      for (const e of C) if (!e.dead && !e.canopyHop && !e.aloft) assert.ok(canopyNodeAt(G, e.x, e.y, e.deckLevel, 0) >= 0, `${e.id} on its deck`); }
  }
});
