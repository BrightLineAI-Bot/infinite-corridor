// Great trees, round 6: the polish (Close View bodies for the canopy creatures, their tells and shadows on the deck, spent features,
// no stacking, the decks' tops, sway, dapple and haze) and landscape 45 (TREES_V29: the Bowerkin's trees are safe).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { wonderAt } from '../src/wonders.ts';
import { LANDSCAPE_VERSION } from '../src/landscape.ts';
import { TREES_V28, TREES_V29 } from '../src/trees.ts';
import { ASCENDANCY } from '../src/ascendancy.ts';
import { CANOPY_LIFE } from '../src/canopy-life.ts';
import { roofDeckAt } from '../src/roof-decks.ts';
import { ACTOR_PRESENTATION, nativeCreatureCoverage } from '../src/actor-presentation.ts';
import { modelSupported, modelTriangleCount, creaturePoseFamily } from '../src/close-view-models.ts';
import { CLOSE_VIEW_CANOPY_KINDS } from '../src/close-view-canopy-models.ts';
import { CLOSE_VIEW_DECK_TELL } from '../src/close-view.ts';
import { outdoorRelief, outdoorMesh, outdoorSky, outdoorProps, outdoorPropSignature, outdoorTreeDressQuality, greatTreeDressBound, greatTreeAir, CANOPY_OVERLAY, GREAT_TREE_DRESS, OUTDOOR, OUTDOOR_FLOATS } from '../src/close-view-outdoor.ts';

const K = OUTDOOR.terrain.canopyLevel;
const loadAt = (seed: string, x: number, y: number, pin = 0) => { const s: any = freshSave(); s.seed = seed; s.maxHp = 400; if (pin) s.atlas = { [`${x},${y}`]: { landscapeVersion: pin } }; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); g.player.hp = g.player.maxHp = g.save.maxHp; return g; };
const actors = (g: any) => g.enemies.filter((e: any) => e.canopyActor || e.canopyFall);
const folk = (m: any) => m.objects.filter((o: any) => o.canopyFolk);
const fp = (m: any) => createHash('sha256').update(JSON.stringify([m.canopy, m.canopyDecks || null, m.canopyPaths || null, m.canopyLife || null, m.tiles.map((t: any) => [t.kind, t.elev, t.slope, t.leaves, t.pad, t.walk, t.bridge, t.canopy, t.blocked]), m.objects.filter((o: any) => o.kind !== 'crownSling' /* release 1549: laid after generation, presentation only */).map((o: any) => [o.id, o.kind, o.x, o.y]), (m.enemySpawns || []).map((e: any) => [e.id, e.kind, e.x, e.y])])).digest('hex').slice(0, 16);
const foesFp = (g: any) => createHash('sha256').update(JSON.stringify(g.enemies.map((e: any) => [e.id, e.kind, e.x, e.y, e.hp, e.maxHp, e.damage]))).digest('hex').slice(0, 12);
let sample: any[] | null = null;
const trees = () => { if (sample) return sample; sample = [];
  for (const seed of ['CLIMB18', 'GROVE-3', 'SURVEY19']) { let n = 0; for (let y = 14; y < 220 && n < 10; y++) for (let x = 14; x < 220 && n < 10; x++) { if (!wonderAt(seed, x, y, 'tree')) continue; const g = loadAt(seed, x, y); if (!g.map.canopyDecks?.length) continue; n++; sample.push({ seed, x, y, g }); } }
  return sample; };

test('the tables: landscape 45 grows tree version 29; a rite raises and wakes it', () => {
  assert.equal(LANDSCAPE_VERSION, 47); assert.equal(TREES_V29.version, 29); assert.equal(TREES_V29.since, 45); assert.equal(TREES_V28.since, 44);
  assert.equal(ASCENDANCY.treeVersion, 29); assert.equal(ASCENDANCY.wake.version, 29);
  assert.equal(loadAt('CLIMB18', 82, 18).map.canopy.version, 29); assert.equal(loadAt('CLIMB18', 82, 18, 44).map.canopy.version, 28);
});

test('landscape 44 regenerates byte for byte (twelve sections fingerprinted at 44 on the round 5 branch, with their creatures)', () => {
  const PINNED: [string, number, number, string, string][] = [['CLIMB18', 70, 14, '04c5e33e74b68d70', '98ecab7defcf'], ['CLIMB18', 77, 14, '0bd1582d047bdd61', '3075017b1259'], ['CLIMB18', 80, 14, 'ccccd0e5f863d85d', '4090cdc40307'],
    ['CLIMB18', 71, 15, '27603b1b305037a1', 'e3bf8c02456c'], ['GROVE-3', 14, 14, '0d0587eb11e6b56d', '684658c85f0f'], ['GROVE-3', 71, 15, 'b9de2e2214a764c4', 'c50b70bf77b4'],
    ['GROVE-3', 69, 16, '5122598b4f69ebd0', 'd9b391e89707'], ['GROVE-3', 70, 16, 'e64060a1cd911dba', 'e7bf8dded150'], ['SURVEY19', 181, 14, '82440b0c967241fa', 'd911758671b8'],
    ['SURVEY19', 184, 18, '767b3d8325b70488', '9851fa7d2fc2'], ['SURVEY19', 185, 19, '4ac90523f3e2fdfd', '093c5d5cffef'], ['SURVEY19', 180, 24, '178e4d8ddb8b7272', '749253f6e5a1']];
  for (const [seed, x, y, want, foes] of PINNED) { const g = loadAt(seed, x, y, 44); assert.equal(g.map.canopy.version, 28);
    assert.equal(fp(g.map), want, `${seed} ${x},${y} at 44`); assert.equal(foesFp(g), foes, `${seed} ${x},${y}: its creatures at 44`); }
});

test('landscape 45: a tree or grove with the Bowerkin has no hostile canopy creature; one without keeps exactly the creatures 44 laid', () => {
  let safe = 0, wild = 0;
  for (const { seed, x, y } of trees()) { const at = `${seed} ${x},${y}`, old = loadAt(seed, x, y, 44), g = loadAt(seed, x, y, 45); // both pinned alike (an atlas pin holds the other generators back the same way)
    assert.deepEqual(folk(g.map).map((o: any) => [o.id, o.x, o.y, o.kind]), folk(old.map).map((o: any) => [o.id, o.x, o.y, o.kind]), `${at}: the same folk`);
    if (folk(g.map).length) { safe++; assert.deepEqual(g.map.canopyLife || [], [], `${at}: no creatures by the Bowerkin`); assert.equal(actors(g).length, 0, `${at}: none spawned`); assert.deepEqual(g.map.canopy.deck.life.foes, []); }
    else { wild++; assert.deepEqual(g.map.canopyLife, old.map.canopyLife, `${at}: its creatures as at 44`); assert.ok(actors(g).length >= 1, `${at}: life up there`); }
    assert.deepEqual(g.map.canopyDecks, old.map.canopyDecks, `${at}: the same decks`); }
  assert.ok(safe >= 5 && wild >= 5, `${safe} settled, ${wild} wild`);
});

test('Close View: the three canopy kinds have authored bodies within budget, on the shared pose families, admitted as solid pack bodies', () => {
  assert.deepEqual([...CLOSE_VIEW_CANOPY_KINDS].sort(), ['boughProwler', 'nestGlider', 'podSpitter']);
  for (const k of CLOSE_VIEW_CANOPY_KINDS) { assert.ok(modelSupported(k), k); const t = modelTriangleCount(k); assert.ok(t > 100 && t <= 232, `${k}: ${t} triangles`);
    assert.ok(creaturePoseFamily(k), k); assert.equal(ACTOR_PRESENTATION[k].action, 'pack'); assert.ok(!ACTOR_PRESENTATION[k].spectral); }
  assert.equal(creaturePoseFamily('nestGlider'), 'floating'); assert.equal(creaturePoseFamily('podSpitter'), 'plant');
  const g = trees().find((q) => actors(q.g).length)!.g; for (const e of actors(g)) assert.equal(nativeCreatureCoverage(e, { enemy: e, nativePackEffects: () => {}, nativeDecorations: () => {}, nativeFloor: () => {} }, { mesh: modelSupported(e.kind) }), null, `${e.kind} takes its body`);
  assert.ok(CLOSE_VIEW_DECK_TELL.grid >= 2 && CLOSE_VIEW_DECK_TELL.reach > 0 && CLOSE_VIEW_DECK_TELL.lift > 0);
});

test('Close View: a gathered nest loses its eggs and an opened cache throws back its lid, in the props alone (the tree is not rebuilt)', () => {
  const g = loadAt('CLIMB18', 82, 18), m = g.map, R = outdoorRelief(m), nest = m.objects.find((o: any) => o.canopyFeature === 'nest'), cache = m.objects.find((o: any) => o.canopyFeature === 'cache');
  assert.ok(nest && cache); const zAt = () => 0;
  const sig0 = outdoorPropSignature(m), p0 = outdoorProps(m, zAt), d0 = outdoorMesh(m, outdoorSky(m), R);
  const near = (p: any, o: any) => { let k = 0; for (let v = 0; v < p.verts; v++) { const b = v * OUTDOOR_FLOATS; if (Math.abs(p.data[b] - o.x - .5) < .8 && Math.abs(p.data[b + 1] - o.y - .5) < .8 && p.data[b + 2] > o.deckLevel * K - .05) k++; } return k; };
  assert.ok(near(p0, nest) >= 24, 'the eggs'); assert.ok(near(p0, cache) >= 36, 'the shut lid and clasp');
  nest.state = 'used'; const sig1 = outdoorPropSignature(m), p1 = outdoorProps(m, zAt); assert.notEqual(sig1, sig0); assert.equal(near(p1, nest), 0, 'no eggs once gathered');
  cache.state = 'used'; const sig2 = outdoorPropSignature(m), p2 = outdoorProps(m, zAt); assert.notEqual(sig2, sig1);
  let up = 0; for (let v = 0; v < p2.verts; v++) { const b = v * OUTDOOR_FLOATS; if (Math.abs(p2.data[b] - cache.x - .5) < .8 && Math.abs(p2.data[b + 1] - cache.y - .5) < .8 && p2.data[b + 2] > cache.deckLevel * K + GREAT_TREE_DRESS.feature.cache * .62) up++; }
  assert.ok(up >= 6, `the lid stands open over the hollow (${up})`); assert.ok(near(p2, cache) <= CANOPY_OVERLAY.maxVerts);
  const d1 = outdoorMesh(m, outdoorSky(m), R); assert.deepEqual(Array.from(d1.data), Array.from(d0.data), 'the tree\'s dressing is the same');
});

test('Close View: the decks\' tops are gentle pillows on the footing (corners on it, middles within a few hundredths), flat on the low tier; leaves sway; within budget', () => {
  const worst: any = {}, P = GREAT_TREE_DRESS.polish;
  try { for (const { g } of trees().filter((q) => q.g.map.canopy.deck.grove).slice(0, 6)) { const m = g.map, R = outdoorRelief(m);
    for (const q of ['low', 'balanced', 'full']) { outdoorTreeDressQuality(q); const a = outdoorMesh(m, outdoorSky(m), R); assert.ok(a.dressing <= greatTreeDressBound(m), `${q}: ${a.dressing}`); worst[q] = Math.max(worst[q] || 0, a.dressing);
      let ups = 0, raised = 0, sway = 0; const net = new Set<number>(); for (const p of m.canopyPaths || []) if (!['crown', 'shared', 'floor'].includes(p.kind)) for (const c of p.cells || []) net.add(c); // the network's cells (limbs, vistas, landings: their own surfaces)
      for (let v = a.verts - a.dressing; v < a.verts; v++) { const o = v * OUTDOOR_FLOATS; if (a.data[o + 9] === P.sway.mat) sway++; if (a.data[o + 9] !== 4 || a.data[o + 5] < .97) continue; const x = a.data[o], y = a.data[o + 1], z = a.data[o + 2];
        if (Math.abs(x % 1 - .5) < 1e-4 && Math.abs(y % 1 - .5) < 1e-4) { const i = Math.floor(y) * 32 + Math.floor(x); if (net.has(i)) continue; for (const d of m.canopyDecks) if (d.cells.includes(i) && Math.abs(z - d.level * K) < .1) { ups++; const dz = z - d.level * K; if (Math.abs(dz) > .006) raised++; /* (a turn's pad lies .003 over its footing) */ assert.ok(dz <= P.rise[1] + 1e-4, `${dz}`); /* (a limb's ramp may lie under its level) */ } } }
      if (q === 'low') assert.equal(raised, 0, 'flat on the low tier'); else assert.ok(raised > 20, `${q}: ${raised} pillowed middles of ${ups}`);
      assert.ok(sway > 100, `${q}: the leaves sway (${sway} vertices)`); } } }
  finally { outdoorTreeDressQuality('balanced'); }
  assert.ok(worst.full < 60000 && worst.balanced <= GREAT_TREE_DRESS.grove.maxVerts.balanced && worst.low <= GREAT_TREE_DRESS.grove.maxVerts.low, JSON.stringify(worst));
});

test('Close View: sway, dapple and the deep haze come from uniforms set once a frame; still with reduced motion, nothing off a great tree, no dapple on the low tier', () => {
  const F: any = { sway: new Float32Array(4), canopyFx: new Float32Array(4), tower: new Float32Array([.5, 0, 0, 0]), towerC: new Float32Array([.8, .8, .8]) }, m = loadAt('CLIMB18', 82, 18).map;
  assert.equal(greatTreeAir(F, m, 5000, false, 'balanced'), true); assert.equal(F.sway[3], 1); assert.ok(F.sway[0] > 0 && F.canopyFx[0] > 0 && F.canopyFx[2] > 0); assert.ok(F.towerC[0] < .8, 'the haze below drawn toward the deep blue-green');
  const t1 = F.sway[1]; greatTreeAir(F, m, 6000, false, 'balanced'); assert.ok(F.sway[1] > t1, 'time moves the sway');
  greatTreeAir(F, m, 7000, true, 'balanced'); assert.equal(F.sway[3], 0); assert.equal(F.canopyFx[3], 0, 'the dapple held still');
  greatTreeAir(F, m, 7000, false, 'low'); assert.equal(F.canopyFx[0], 0); assert.equal(F.sway[3], 1);
  F.tower[0] = 0; assert.equal(greatTreeAir(F, loadAt('CINDER-VERGE-47', 0, 0).map, 7000, false, 'full'), false); assert.ok(F.sway.every((v: number) => v === 0) && F.canopyFx.every((v: number) => v === 0));
});

test('no stacking: a canopy creature set on her spot, or on another\'s, is moved out to CANOPY_LIFE.move.space on its deck', () => {
  const S = CANOPY_LIFE.move.space; let checked = 0;
  for (const { seed, x, y } of trees().filter((q) => actors(q.g).length >= 2).slice(0, 4)) { const g = loadAt(seed, x, y), C = actors(g); g.enemies = C; const [a, b] = C;
    g.player.x = a.x; g.player.y = a.y; g.setRoofDeck(roofDeckAt(g.map, a.x + .5, a.y + .75, a.deckLevel + .5)); if (g.playerLevel() !== a.deckLevel) continue;
    g.canopyKeep(a, a.x, a.y, a.deckLevel); const d = Math.hypot(a.x - g.player.x, a.y - g.player.y); assert.ok(d >= S - 1e-6, `${seed} ${x},${y}: ${d.toFixed(3)} from her`);
    g.player.x += 40; b.x = a.x; b.y = a.y; b.deckLevel = a.deckLevel; g.canopyKeep(b, b.x, b.y, b.deckLevel); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= S - 1e-6, `${seed} ${x},${y}: apart from the other`); checked++; }
  assert.ok(checked >= 1, `${checked} checked`);
});
