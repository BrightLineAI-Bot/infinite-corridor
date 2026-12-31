// Features up top (Tim, 2026-12-23: "the canopies can have... different features and stuff up there, depending on how large they are";
// round 4 of six). From landscape 43 (trees.ts TREES_V27) a great tree's canopy carries features by its size: a cache, a great nest, a
// rain pool, a grove shrine, a lookout and a vine down to the ground, each on its deck at its height, reached only from within a level of
// it, paying once where it pays. Groves grow on about half the sites (Tim: "make groves more common too").
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, CANOPY_FEATURES, canopyFeatureKey } from '../src/game.ts';
import { LANDSCAPE_VERSION } from '../src/landscape.ts';
import { TREES_V26, TREES_V27, mendCanopyLayer } from '../src/trees.ts';
import { wonderAt } from '../src/wonders.ts';
import { roofDeckIndex, roofDeckAt } from '../src/roof-decks.ts';
import { ASCENDANCY, saplingHere } from '../src/ascendancy.ts';
import { outdoorRelief, outdoorMesh, outdoorSky, outdoorTreeDressQuality, greatTreeDressBound, outdoorPropObject, OUTDOOR, OUTDOOR_FLOATS } from '../src/close-view-outdoor.ts';
import { canopyFeatureDraw, CANOPY_FEATURE_DRAW } from '../src/renderer.ts';
// Round 5 (TREES_V28): the sweeps run with the canopy's own creatures present (their blows made harmless, so a blow never stands in for a fall); every other creature is cleared as before.
const canopyLife = (g: any) => { if (!g.lifeHarmless) { const hurt = g.packHurt.bind(g); g.packHurt = (src: any, ...rest: any[]) => src?.canopyActor ? false : hurt(src, ...rest); g.lifeHarmless = true; } return g.enemies.filter((e: any) => e.canopyActor); };

const W = 32, HZ = 30, K = OUTDOOR.terrain.canopyLevel, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], F = TREES_V27.features;
const loadAt = (seed: string, x: number, y: number, pin = 0, save: any = null) => { const s: any = save || freshSave(); s.seed = seed; s.maxHp = 400; if (pin) s.atlas = { [`${x},${y}`]: { landscapeVersion: pin } }; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); g.enemies = canopyLife(g); g.map.enemySpawns = []; g.player.hp = g.player.maxHp = g.save.maxHp; return g; };
const fp = (m: any) => createHash('sha256').update(JSON.stringify([m.canopy, m.canopyDecks || null, m.canopyPaths || null, m.tiles.map((t: any) => [t.kind, t.elev, t.slope, t.leaves, t.pad, t.walk, t.bridge, t.canopy, t.blocked]), m.objects.filter((o: any) => o.kind !== 'crownSling' /* release 1549: laid after generation, presentation only */).map((o: any) => [o.id, o.kind, o.x, o.y])])).digest('hex').slice(0, 16);
const drive = (g: any, t0 = 5000) => { let t = t0; return { go(sx: number, sy: number, n = 1) { for (let i = 0; i < n; i++) { g.enemies = canopyLife(g); g.update(1 / HZ, { state: { x: sx, y: sy }, consume: () => false, held: () => false }, t += 1000 / HZ); } }, now: () => t }; };
const feats = (m: any) => m.objects.filter((o: any) => o.canopyFeature);
let sample: any[] | null = null;
const trees = () => { if (sample) return sample; sample = [];
  for (const seed of ['CLIMB18', 'GROVE-3', 'SURVEY19', 'REV-X']) { let n = 0; for (let y = 14; y < 220 && n < 40; y++) for (let x = 14; x < 220 && n < 40; x++) { if (!wonderAt(seed, x, y, 'tree')) continue; const g = loadAt(seed, x, y); if (!g.map.canopyDecks?.length) continue; n++; sample.push({ seed, x, y, m: g.map }); } }
  return sample; };
const withKind = (k: string) => trees().filter((q) => feats(q.m).some((o: any) => o.canopyFeature === k));
const standAt = (g: any, o: any) => { g.player.x = o.x; g.player.y = o.y - .25; g.setRoofDeck(roofDeckAt(g.map, o.x + .5, o.y + .5, o.deckLevel + .5)); drive(g).go(0, 0, 2); };

test('the tables: landscape 43 grows tree version 27 (features up top); a rite raises and wakes it', () => {
  assert.equal(LANDSCAPE_VERSION, 47); assert.equal(TREES_V27.since, 43); assert.equal(TREES_V27.version, 27); assert.equal(TREES_V26.since, 42);
  assert.equal(ASCENDANCY.treeVersion, 29); assert.equal(ASCENDANCY.wake.version, 29);
  assert.ok(F.count.every((c: number, k: number) => !k || c >= F.count[k - 1]) && F.max >= F.count[F.count.length - 1], 'more features on bigger trees');
  assert.ok(TREES_V27.grove.share > TREES_V26.grove.share, 'groves more common');
});

test('160 tree sections: about half grow a grove and single trees are still common', () => {
  const S = trees(), gr = S.filter((q) => q.m.canopy.deck.grove); assert.equal(S.length, 160);
  const share = gr.length / S.length; assert.ok(share >= .4 && share <= .62, `${gr.length} groves of ${S.length} (${share.toFixed(2)})`);
});

test('every tree has features, more on bigger trees and groves; one of a kind each, on its deck cell at its level, spaced, never on a limb or beside a trunk', () => {
  const by: any = { small: [0, 0], big: [0, 0], grove: [0, 0] }, kinds: any = {};
  for (const { seed, x, y, m } of trees()) { const at = `${seed} ${x},${y}`, f = feats(m), X = roofDeckIndex(m); assert.ok(f.length >= 1 && f.length <= F.max, `${at}: ${f.length} features`);
    assert.equal(new Set(f.map((o: any) => o.canopyFeature)).size, f.length, `${at}: one of a kind`); assert.equal(m.canopy.version, 29, at);
    const z = m.canopy.deck.size, bucket = m.canopy.deck.grove ? 'grove' : z >= F.size[2] ? 'big' : z < F.size[1] ? 'small' : null; if (bucket) { by[bucket][0] += f.length; by[bucket][1]++; }
    const limb = new Set<number>(); for (const p of m.canopyPaths || []) if (['limb', 'fork', 'loop', 'rejoin', 'stair', 'bridge'].includes(p.kind)) for (const i of p.cells.slice(1, -1)) limb.add((p.tier || 0) * 1024 + i);
    for (const o of f) { kinds[o.canopyFeature] = (kinds[o.canopyFeature] || 0) + 1; const d = X.decks.find((q: any) => q.canopy && (q.tier || 0) === o.deckTier && q.cells.includes(o.y * W + o.x)); assert.ok(d, `${at}: ${o.id} on a deck cell`); assert.equal(d.level, o.deckLevel, `${at}: ${o.id} at its level`);
      if (o.canopyFeature !== 'vine' && o.canopyFeature !== 'lookout') { assert.ok(!limb.has(o.deckTier * 1024 + o.y * W + o.x), `${at}: ${o.id} not on a limb`); assert.ok(!N4.some(([dx, dy]) => m.tiles[(o.y + dy) * W + o.x + dx]?.kind === 'canopyTrunk'), `${at}: ${o.id} not where the climb arrives`); }
      for (const q of f) if (q !== o) assert.ok(Math.hypot(q.x - o.x, q.y - o.y) >= F.spacing, `${at}: spaced`);
      if (o.canopyFeature === 'vine') { const t = m.tiles[o.to.y * W + o.to.x]; assert.ok(t && !t.canopy && !t.blocked && !(t.elev > 0), `${at}: a vine's foot on open ground`); assert.ok(Math.hypot(o.to.x - o.x, o.to.y - o.y) <= F.vine.reach); } } }
  const avg = (b: any) => b[0] / Math.max(1, b[1]); assert.ok(by.small[1] >= 5 && by.big[1] >= 5 && by.grove[1] >= 20, JSON.stringify(by));
  assert.ok(avg(by.big) > avg(by.small) && avg(by.grove) > avg(by.small), `features a tree: small ${avg(by.small).toFixed(2)}, big ${avg(by.big).toFixed(2)}, grove ${avg(by.grove).toFixed(2)}`);
  for (const k of ['cache', 'nest', 'pool', 'shrine', 'lookout', 'vine']) assert.ok(kinds[k] >= 15, `${k}: ${kinds[k]}`);
});

test('reached at the right height: from its deck (within a level), never from the ground under it or a tier over it, nor in a fall', () => {
  let n = 0;
  for (const { seed, x, y, m } of trees().slice(0, 30)) for (const o of feats(m)) { const g = loadAt(seed, x, y); standAt(g, o); assert.equal(g.nearestObject()?.id, o.id, `${seed} ${x},${y}: ${o.id} from its deck`);
    g.setRoofDeck(null); g.player.x = o.x; g.player.y = o.y - .25; assert.equal(g.reachOf(g.map.objects.find((q: any) => q.id === o.id)), Infinity, 'not from the ground under it');
    const up = roofDeckIndex(g.map).decks.find((d: any) => d.canopy && d.cells.includes(o.y * W + o.x) && d.level - o.deckLevel > CANOPY_FEATURES.reachLevels); if (up) { g.setRoofDeck(up); assert.equal(g.reachOf(g.map.objects.find((q: any) => q.id === o.id)), Infinity, 'nor from a tier over it'); }
    n++; }
  assert.ok(n >= 40, `${n} features`);
});

test('a nest and a lookout pay once: again, after a reload, and after the section is grown again; a pool and a shrine heal as often as you like', () => {
  const { seed, x, y } = withKind('nest')[0], g = loadAt(seed, x, y), o = feats(g.map).find((q: any) => q.canopyFeature === 'nest'); standAt(g, o);
  const m0 = g.save.currency || 0, d0 = g.save.consumables?.restorativeDraught || 0; assert.ok(g.interact(undefined, o.id).ok); assert.equal(g.save.currency - m0, F.nest.marks); assert.equal(g.save.consumables.restorativeDraught - d0, F.nest.draught);
  g.interact(undefined, o.id); assert.equal(g.save.currency - m0, F.nest.marks, 'not twice'); assert.equal(g.save.worldFlags[canopyFeatureKey(x, y, o)], true);
  g.snapshotArea(false); g.loadArea('overworld', false); const again = feats(g.map).find((q: any) => q.canopyFeature === 'nest'); assert.equal(again.state, 'used'); standAt(g, again); g.interact(undefined, again.id); assert.equal(g.save.currency - m0, F.nest.marks, 'not after a reload');
  const fresh = loadAt(seed, x, y, 0, migrateSave(JSON.parse(JSON.stringify(g.save)))); fresh.save.session.areas = {}; fresh.loadArea('overworld', false); const third = feats(fresh.map).find((q: any) => q.canopyFeature === 'nest'); assert.equal(third.state, 'used', 'its record forgotten, the flag still holds'); standAt(fresh, third); fresh.interact(undefined, third.id); assert.equal(fresh.save.currency - m0, F.nest.marks);
  const L = withKind('lookout')[0], h = loadAt(L.seed, L.x, L.y), lo = feats(h.map).find((q: any) => q.canopyFeature === 'lookout'); standAt(h, lo); const r = h.interact(undefined, lo.id); assert.ok(r.ok && r.charted.length >= 1, 'it charts'); const r2 = h.interact(undefined, lo.id); assert.ok(!r2.charted, 'once');
  const P = withKind('pool')[0], p = loadAt(P.seed, P.x, P.y), po = feats(p.map).find((q: any) => q.canopyFeature === 'pool'); standAt(p, po); for (let k = 0; k < 2; k++) { p.player.hp = 1; p.save.hp = 1; assert.ok(p.interact(undefined, po.id).ok); assert.equal(p.player.hp, 1 + Math.round(p.player.maxHp * F.pool.heal)); }
  const S = withKind('shrine')[0], q = loadAt(S.seed, S.x, S.y), so = feats(q.map).find((o2: any) => o2.canopyFeature === 'shrine'); standAt(q, so); for (let k = 0; k < 2; k++) { q.player.hp = 1; assert.ok(q.interact(undefined, so.id).ok); assert.equal(q.player.hp, q.player.maxHp); }
});

test('a canopy cache opens once (the game\'s own chest), and stays opened after a reload with the area forgotten', () => {
  const { seed, x, y } = withKind('cache')[0], g = loadAt(seed, x, y), o = feats(g.map).find((q: any) => q.canopyFeature === 'cache'); assert.equal(o.kind, 'chest'); standAt(g, o);
  assert.ok(g.interact(undefined, o.id).ok); assert.equal(o.state, 'used'); assert.equal(g.save.worldFlags[canopyFeatureKey(x, y, o)], true); assert.ok(!g.interact(undefined, o.id).ok, 'not twice');
  const s2 = migrateSave(JSON.parse(JSON.stringify(g.save))); s2.session.areas = {}; const h = loadAt(seed, x, y, 0, s2), o2 = feats(h.map).find((q: any) => q.canopyFeature === 'cache'); assert.equal(o2.state, 'used'); standAt(h, o2); assert.ok(!h.interact(undefined, o2.id).ok);
  assert.equal(outdoorPropObject(o), false, 'drawn as the tree\'s dressing on its deck, not a prop on the ground');
});

test('down a vine: on open ground at its foot, no fall, no harm, then exact resume there; refused with a creature on the hunt', () => {
  let n = 0;
  for (const { seed, x, y } of withKind('vine').slice(0, 6)) { const g = loadAt(seed, x, y), o = feats(g.map).find((q: any) => q.canopyFeature === 'vine'); standAt(g, o); g.enemies = []; /* round 5: nothing on the hunt (the refusal is tested below) */ const hp = g.player.hp;
    const r = g.interact(undefined, o.id); assert.ok(r.ok && r.descended, `${seed} ${x},${y}`); const d = drive(g); d.go(0, 0, HZ * 2);
    assert.equal(g.standingDeck(), null); assert.ok(!g.fall && !g.glide, 'no fall'); assert.equal(g.player.hp, hp, 'no harm'); assert.ok(Math.hypot(g.player.x - o.to.x, g.player.y + .25 - o.to.y) < .6, 'at its foot'); assert.ok(g.playerLevel() < 1, 'on the ground');
    const back: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(d.now())))), 20000); back.enemies = []; drive(back, 20000).go(0, 0, 4); assert.ok(Math.hypot(back.player.x - g.player.x, back.player.y - g.player.y) < .1 && !back.fall, 'resumed where she stood'); n++; }
  assert.ok(n >= 4, `${n} vines`);
  const { seed, x, y } = withKind('vine')[0], g = loadAt(seed, x, y), o = feats(g.map).find((q: any) => q.canopyFeature === 'vine'); standAt(g, o);
  const foe = g.createEnemyFromSpawn({ id: 't-foe', kind: 'ashling', x: o.x + 1, y: o.y }); foe.aggro = true; g.enemies.push(foe); assert.ok(!g.useCanopyFeature(o).ok, 'not mid-fight'); assert.ok(g.standingDeck(), 'still up');
});

test('features never block the way: walking onto a feature\'s cell and off it every way, on its deck, with no fall; exact resume beside one', () => {
  let walks = 0;
  for (const { seed, x, y, m } of trees().slice(0, 12)) for (const o of feats(m)) { if (o.canopyFeature === 'vine' || o.canopyFeature === 'lookout') continue; const C = new Map<number, any>(); for (const d of roofDeckIndex(m).decks) if (d.canopy && (d.tier || 0) === o.deckTier) for (const i of d.cells) C.set(i, d);
    for (const [dx, dy] of N4) { const j = (o.y + dy) * W + o.x + dx; if (C.get(j)?.level !== o.deckLevel) continue; const g = loadAt(seed, x, y); g.player.x = o.x + dx; g.player.y = o.y + dy - .25; g.setRoofDeck(C.get(j)); const d = drive(g); d.go(0, 0, 2);
      for (let k = 0; k < HZ && (Math.floor(g.player.x + .5) !== o.x || Math.floor(g.player.y + .75) !== o.y); k++) d.go(-dx, -dy); d.go(-dx, -dy, 3); d.go(0, 0, 4);
      assert.ok(!g.fall && g.standingDeck(), `${seed} ${x},${y}: over ${o.id}`); assert.equal(Math.floor(g.player.x + .5) === o.x || Math.floor(g.player.y + .75) === o.y, true, 'walked onto it and on'); walks++; break; } }
  assert.ok(walks >= 20, `${walks} walks`);
  const { seed, x, y, m } = trees()[0], o = feats(m)[0], g = loadAt(seed, x, y); standAt(g, o); const d = drive(g); d.go(0, 0, 2);
  const r: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(d.now())))), 20000); r.enemies = []; drive(r, 20000).go(0, 0, 4); assert.equal(r.standingDeck()?.level, o.deckLevel); assert.equal(r.nearestObject()?.id, o.id, 'and reaches it again');
});

test('a feature goes with its cell when the layer is mended; older ground keeps its trees byte for byte (landscape 42 and 41)', () => {
  const { seed, x, y } = trees()[0], g = loadAt(seed, x, y), o = feats(g.map)[0]; g.map.canopyDecks = g.map.canopyDecks.map((d: any) => ({ ...d, cells: d.cells.filter((i: number) => i !== o.y * W + o.x) })); mendCanopyLayer(g.map); assert.ok(!g.map.objects.some((q: any) => q.id === o.id), 'gone with its cell');
  // fingerprints taken on the round 3 branch (b0820446bb) before this change
  for (const [s, rx, ry, h42] of [['CLIMB18', 82, 18, '3d1d20960c5bc0ef'], ['CLIMB18', 72, 17, '2a7feb4551a3d5b6'], ['GROVE-3', 69, 18, 'ea3da7c44e580d65'], ['SURVEY19', 183, 18, 'fe218191ae39b840'], ['REV-X', 63, 14, 'ade304c6c6521fb1']] as const) {
    const make = (pin: number) => { const sv: any = freshSave(); sv.seed = s; sv.atlas = { [`${rx},${ry}`]: { landscapeVersion: pin } }; const q: any = new Game(sv, 0); q.rx = rx; q.ry = ry; q.loadArea('overworld', false); return q.map; };
    const a = make(42); assert.equal(a.canopy.version, 26); assert.ok(!feats(a).length, 'no features at 42'); assert.equal(fp(a), h42, `${s} ${rx},${ry} at 42`); assert.equal(fp(loadAt(s, rx, ry).map), fp(loadAt(s, rx, ry).map), 'two fresh loads match'); }
});

const riteSpot = (() => { let spot: any = null; return () => { for (let x = 4; x < 80 && !spot; x++) for (let y = -30; y < 30 && !spot; y++) if (saplingHere('RITE1', x, y)) { const g = loadAt('RITE1', x, y); if (g.map.objects.some((q: any) => q.kind === 'saplingDais')) spot = [x, y]; } return spot; }; })();
test('a rite\'s tree at 26 is offered the wake once more, to 27 with its features; at 27 no roots', () => {
  const [x, y] = riteSpot(), make = (rec: any) => { const s: any = freshSave(); s.seed = 'RITE1'; s.ascendancy = { [`${x},${y}`]: rec }; const g: any = new Game(migrateSave(s), 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); g.enemies = []; return g; };
  const old = make({ tries: 1, done: true, risen: true, bloom: false, tree: 26 }); assert.equal(old.map.canopy.version, 26); assert.ok(!feats(old.map).length); const roots = old.map.objects.find((o: any) => o.kind === 'crownRoots'); assert.ok(roots);
  old.player.x = roots.x; old.player.y = roots.y; assert.ok(old.interact('wake', roots.id).ok); assert.equal(old.save.ascendancy[`${x},${y}`].tree, 29); assert.equal(old.map.canopy.version, 29); assert.ok(feats(old.map).length >= 1, 'its features');
  assert.ok(!make({ tries: 1, done: true, risen: true, bloom: false, tree: 29 }).map.objects.some((o: any) => o.kind === 'crownRoots'));
});

test('the standard view draws a feature at its deck\'s height, after its row of the layer; Close View models it on the deck, within the budget (worst full under 60k)', () => {
  const o = { x: 7, y: 9, deckLevel: 30, canopyFeature: 'nest' }, D = canopyFeatureDraw(o, () => .5); assert.ok(D.inSky); assert.ok(D.y > o.y + .98 - 1e-9 && D.y < o.y + 1, 'after its row (y + .98), before the next'); assert.ok(Math.abs(CANOPY_FEATURE_DRAW.row - (D.y - o.y)) < 1e-9);
  assert.ok(Math.abs(D.lift + .5 - canopyFeatureDraw(o, () => 0).lift) < 1e-9, 'the deck\'s lift, less the ground\'s the loop adds');
  const worst: any = {};
  try { for (const { m } of trees().filter((q) => q.m.canopy.deck.grove).slice(0, 8)) { const R = outdoorRelief(m);
    for (const q of ['low', 'balanced', 'full']) { outdoorTreeDressQuality(q); const a = outdoorMesh(m, outdoorSky(m), R); assert.ok(a.dressing <= greatTreeDressBound(m), `${q}: ${a.dressing}`); worst[q] = Math.max(worst[q] || 0, a.dressing);
      if (q === 'balanced') for (const f of feats(m)) { const z = f.deckLevel * K; let near = 0; for (let v = a.verts - a.dressing; v < a.verts; v++) { const b = v * OUTDOOR_FLOATS; if (Math.abs(a.data[b] - f.x - .5) < .7 && Math.abs(a.data[b + 1] - f.y - .5) < .7 && a.data[b + 2] > z - .05 && a.data[b + 2] < z + 2) near++; } assert.ok(near >= 6, `${f.id} modelled on its deck (${near})`); } } } }
  finally { outdoorTreeDressQuality('balanced'); }
  assert.ok(worst.full < 60000, JSON.stringify(worst));
});

test('a caldera\'s eruption lands its burning circles on the ground, never on her up on the canopy (SURVEY19 58,27; on the ground it still erupts)', () => {
  const g = loadAt('SURVEY19', 58, 27), v = g.map.volcano; assert.ok(v, 'a caldera in the section'); const d = roofDeckAt(g.map, 13.5, 14.5, 28.5); assert.ok(d?.canopy && Math.hypot(13 - v.x, 14 - v.y) < 12, 'a canopy deck near it');
  g.player.x = 13; g.player.y = 13.75; g.setRoofDeck(d); g.player.hp = g.player.maxHp; let t = 5000; const frames = Math.ceil(v.period * 3 * HZ);
  for (let k = 0; k < frames; k++) { g.enemies = []; g.update(1 / HZ, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, t += 1000 / HZ); }
  assert.equal(g.player.hp, g.player.maxHp); assert.ok(!(g.packEffects || []).some((e: any) => e.owner === 'volcano'), 'no bombs at her'); assert.equal(g.standingDeck()?.id, d.id);
  const h = loadAt('SURVEY19', 58, 27), open = h.map.tiles.find((q: any) => !q.canopy && !q.blocked && !(q.elev > 0) && Math.hypot(q.x - v.x, q.y - v.y) < 8 && Math.hypot(q.x - v.x, q.y - v.y) > 3); h.player.x = open.x; h.player.y = open.y - .25; let u = 5000, bombs = 0;
  for (let k = 0; k < Math.ceil(v.period * HZ) + 2; k++) { h.enemies = []; h.update(1 / HZ, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, u += 1000 / HZ); bombs = Math.max(bombs, (h.packEffects || []).filter((e: any) => e.owner === 'volcano').length); }
  assert.ok(bombs > 0, 'on the ground the caldera still erupts at her');
});
