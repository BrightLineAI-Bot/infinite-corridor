// The Bonewild (Tim, 2026-12-25: "a new type of dungeon that just has dinosaurs in it... an open field, or a forest or jungle, or a cave,
// or a lava field... most of the dinosaurs you encounter will be in their skeleton forms... good and bad Triceratops... a couple of
// world-boss-level dinosaurs... It'll still have the guardian, entry and exit, the cache... You can use Close View in this one").
// dino-wilds.ts lays the crossing; game.ts pins it, tunes its dinosaurs (tuneDinoWild) and keeps every other pack off it; close-view.ts
// CLOSE_VIEW_PLACES version 4 allows Close View there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, generatePinnedDungeon, activeDungeonEnemies, characterStats } from '../src/game.ts';
import { dungeonHistory } from '../src/interactions.ts';
import { populateDungeonEncounters } from '../src/arenas.ts';
import { APERTURE_THRESHOLDS } from '../src/world.ts';
import { LETHAL_KINDS } from '../src/landscape.ts';
import { DINO_WILDS, dinoWildsRoll, generateDinoWilds, dinoWildsRoute, wildsReach, wildsOpen, dinoWildShare, DINO_WILD_KINDS, wildsHerders } from '../src/dino-wilds.ts';
import { GATE_REVENANT } from '../src/monster-pack.ts';
import { DUELIST_KINDS } from '../src/duelists.ts';
import { hashSeed } from '../src/random.ts';
import { behaviourProfile } from '../src/enemy-behaviour.ts';
import { tacticRole } from '../src/squad-tactics.ts';
import { HORDE } from '../src/revenant-horde.ts';
import { groveAscentRoll } from '../src/grove-ascent.ts';
import * as CV from '../src/close-view.ts';
import { PACHY } from '../src/pachy.ts';
import { triceratopsMesh } from '../src/close-view-beast-triceratops.ts';
import { ankyloMesh } from '../src/close-view-beast-ankylo.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { CLEAR_MARKS, claimDungeonPayoff } from '../src/dungeon-completion.ts';
import { drawAnkylo } from '../src/ankylo-render.ts';
import { drawTriceratopsBody, TRI_BONE_ART } from '../src/triceratops-render.ts';

const D = DINO_WILDS, BIOMES = Object.keys(D.biomes);
const sha = (v: any) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const gid = (seed: string, rx: number, ry: number) => `dungeon:${seed}:g1:${rx}:${ry}:dungeon-gate`;
// a Game standing in a Bonewild of the given biome (its history pinned as a first generation would pin it)
function loadWilds(seed: string, biome: string, { rx = 9, ry = 7, cv = false } = {}) {
  const s: any = freshSave(); s.seed = seed; s.maxHp = 400; if (cv) s.closeView = s.overworldCloseView = true; const id = gid(seed, rx, ry);
  const h: any = dungeonHistory(s, id); h.dinoWilds = D.version; h.dinoBiome = biome; h.generatorVersion = 5;
  const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
  s.session.dungeonReturn = { rx, ry, x: 16, y: 16 }; s.session.activeDungeonId = id; g.loadArea('dungeon'); g.player.x = g.map.entry.x; g.player.y = g.map.entry.y; g.settleArrival(); g.player.hp = g.player.maxHp = 400;
  return g;
}
// the kinds a Bonewild may lay: dinosaurs, the lemurs, the Loamwake (never the Augerjaw) and the Foundry Bailiffs (with the turret
// they set down); and the world beasts that come to any crossing
const ALLOWED = new Set([...DINO_WILD_KINDS, 'lemur', 'mireCroc', 'bruiserScreen', 'bruiserSkull', 'bruiserCone', 'bruiserTurret']);
// (Tim, 2026-12-25: the Gaunt may enter as in any crossing, the Gate Revenants come often as the herds' keepers; haunts stay out)
const ANY_CROSSING = new Set(['psychicCrystal', 'voidWalker', 'astralWorm', 'gateRevenant', ...DUELIST_KINDS]);

test('the roll: about 1 in 20 fresh crossings from ring 6 out, every biome, pure; never nearer, never the home crossing', () => {
  let n = 0, hit = 0, near = 0; const by: any = {};
  for (const seed of ['DWR-A', 'DWR-B', 'DWR-C']) for (let ry = -45; ry < 45; ry++) for (let rx = -45; rx < 45; rx++) { const id = gid(seed, rx, ry), b = dinoWildsRoll(seed, id);
    assert.equal(dinoWildsRoll(seed, id), b, 'the same each time');
    if (Math.abs(rx) + Math.abs(ry) < D.minRing) { if (b) near++; continue; } n++; if (b) { hit++; by[b] = (by[b] || 0) + 1; } }
  const rate = n / hit; assert.equal(near, 0, 'never inside ring 6'); assert.ok(rate >= 17 && rate <= 23, `1 in ${rate.toFixed(1)} (${hit} of ${n})`);
  for (const b of BIOMES) assert.ok(by[b] >= hit * .12, `${b}: ${by[b]} of ${hit}`);
  assert.equal(dinoWildsRoll('S', 'dungeon:S:g1'), null, 'the home crossing (no section) never'); assert.equal(dinoWildsRoll('S', 'the-deep:S:1:1'), null);
  assert.ok(Object.isFrozen(D) && Object.isFrozen(D.biomes.lava) && Object.isFrozen(D.packs[0].members), 'data tables, frozen');
});

// Computed on main 8ac63edd95 (release 1439; first on b03616cb9c, 1434) by the same loop: 155 crossings (40 generated before; 115 fresh that do not roll a Bonewild),
// laid and peopled as at load, with their histories (but the new pin).
// Recaptured on claude/hitchcrown (crossing variety version 3, 2026-12-27): checked crossing by crossing against main 67fee5388, all 155 the
// same but the two fresh ones that draw the Hitchcrown (their encounter pass keeps off it); the fresh histories pin version 3.
const MAIN_DIGEST = '154297d0eab22c0acd2074dd2ac4edc319d65d7b60814e6ca332f8296ad1d8f9'; // was 'e5e556e3de63d1c841835e78a6ff689ffcdd58ac08ce37d20ddc905cdb968baf' (main 8a881246b8, release 1445, with the fresh fixtures' Wending Deep pin)
test('the version gate: crossings generated before, and fresh ones that do not roll, regenerate byte for byte (history but the new pin)', () => {
  const hash = createHash('sha256'); let n = 0, rolled = 0;
  for (let i = 0; i < 160; i++) { const seed = `DWG${i % 6}`, rx = (i * 37) % 121 - 60, ry = (i * 53) % 113 - 56, id = `dungeon:${seed}:g1:${rx}:${ry}:dungeon-g1-${rx}-${ry}-${2000 + i}`, old = i % 4 === 0;
    if (!old && dinoWildsRoll(seed, id)) { rolled++; continue; }
    const s: any = freshSave(); s.seed = seed; s.perception = { ...s.perception, aperture: APERTURE_THRESHOLDS[[1, 3, 6, 13, 21][i % 5] - 1] };
    if (old) s.consequences.dungeons[id] = { discovered: true, visits: 1, generatorVersion: 5, layoutVersion: 1, layoutPool: 5, themePool: 3 };
    else s.consequences.dungeons[id] = { wending: 0 }; // the Wending Deep's roll held (deep-annex.ts WENDING, added after): these test the Bonewild's gate alone
    const m: any = generatePinnedDungeon(s, id); populateDungeonEncounters(m, { monsterPack: true }); const h = { ...s.consequences.dungeons[id] }; delete h.wending;
    assert.equal(m.dinoWilds, undefined, id); if (old) assert.equal(h.dinoWilds, undefined, 'a crossing generated before is never rolled'); else if (!(h.groveAscent >= 1)) assert.equal(h.dinoWilds, 0, 'a fresh crossing that did not roll is pinned 0');
    delete h.dinoWilds; delete h.relayAnnex; /* the relay-annex pin (relay-network.ts RELAY_ANNEX), added after */ delete h.hinge; delete h.hingePlace; delete h.wallwright; delete h.wallPlace; /* the Wallwright's pin (wallwright-hooks.ts), added after */ /* the Hinge Pair's pin (hinge-pair.ts), added after */ hash.update(JSON.stringify([m.tiles, m.objects, m.enemySpawns, m.name, m.width, m.entry, h])); n++; }
  assert.equal(n, 155); assert.ok(rolled > 0);
  assert.equal(hash.digest('hex'), MAIN_DIGEST, 'every crossing that is not a Bonewild as it was on main');
  // a fresh crossing that rolls: pinned, a Bonewild, the same each load and after a reload
  let id = '', seed = 'DWP'; for (let k = 0; !id; k++) { const c = gid(seed, 10 + k, 3); if (dinoWildsRoll(seed, c) && !groveAscentRoll(seed, c)) id = c; }
  const s: any = freshSave(); s.seed = seed; const a: any = generatePinnedDungeon(s, id), h: any = s.consequences.dungeons[id];
  assert.equal(h.dinoWilds, D.version); assert.equal(h.dinoBiome, dinoWildsRoll(seed, id)); assert.ok(a.dinoWilds && a.dinoWilds.biome === h.dinoBiome);
  assert.equal(h.treasureAnnex, 0); assert.equal(h.turningAnnex, 0); assert.equal(h.relayNode, false); assert.equal(h.horde, 0); assert.equal(h.gatePredatorSpawnThreshold, D.herders.perThousand, 'the Revenant pinned at the herders\' rate'); assert.equal(h.crossingVariety, undefined, 'no crossing variety laid over it');
  assert.equal(sha(generatePinnedDungeon(s, id)), sha(a), 'regenerated byte for byte'); assert.equal(sha(generatePinnedDungeon(migrateSave(JSON.parse(JSON.stringify(s))), id)), sha(a), 'and after a reload');
});

test('determinism: the same country from the same seed, id and biome; another crossing, another country', () => {
  for (const b of BIOMES) { const a = generateDinoWilds('PIN', gid('PIN', 8, 2), b), c = generateDinoWilds('PIN', gid('PIN', 8, 2), b), d = generateDinoWilds('PIN', gid('PIN', 9, 2), b);
    assert.ok(a && d); assert.equal(sha(a), sha(c)); assert.notEqual(sha(a.tiles), sha(d.tiles)); }
});

test('route proofs: over 1,200 countries (4 biomes, 25 seeds, 12 rings), the exit, guardian, cache and every creature are reached on foot', () => {
  let n = 0, fail = 0, worst = 0, ms = 0; const lethalRuns: any = {};
  for (const b of BIOMES) for (let k = 0; k < 25; k++) for (let r = 0; r < 12; r++) { const seed = `RT${k}`, id = gid(seed, 6 + r * 9, (k % 5) - 2), t0 = performance.now(), m: any = generateDinoWilds(seed, id, b), dt = performance.now() - t0; ms += dt; worst = Math.max(worst, dt); n++;
    if (!m) { fail++; continue; }
    assert.ok(dinoWildsRoute(m), `${b} ${id}`);
    const W = m.width, seen = wildsReach(m, [m.entry.y * W + m.entry.x]), at = (q: any) => seen[q.y * W + q.x] === 1;
    const exit = m.objects.find((o: any) => o.kind === 'exit'), cache = m.objects.find((o: any) => o.kind === 'chest'), guard = m.enemySpawns.filter((e: any) => e.dungeonRole === 'gateWarden');
    assert.ok(exit && at(exit) && Math.hypot(exit.x - m.entry.x, exit.y - m.entry.y) < 3, 'the way out by the entry'); assert.ok(cache && at(cache), 'the cache reached');
    assert.equal(guard.length, 1, 'one guardian'); assert.ok(at(guard[0]) && guard[0].boss, 'the guardian reached');
    for (const a of m.dinoWilds.areas) assert.ok(at(a), `${b}: every area reached`);
    // nothing laid on lethal ground, every wall tile blocked, the border closed
    for (const q of [...m.objects.filter((o: any) => o.kind !== 'tree'), ...m.enemySpawns]) assert.ok(wildsOpen(m.tiles[q.y * W + q.x]) && !LETHAL_KINDS.has(m.tiles[q.y * W + q.x].kind));
    for (let i = 0; i < W; i++) for (const t of [m.tiles[i], m.tiles[(W - 1) * W + i], m.tiles[i * W], m.tiles[i * W + W - 1]]) assert.ok(t.blocked, 'the border is closed');
    if (D.biomes[b].lethal) lethalRuns[b] = (lethalRuns[b] || 0) + m.tiles.filter((t: any) => t.kind === D.biomes[b].lethal.kind).length;
    // the areas are open regions: each clearing is at least the plan's clear radius of open ground
    for (const a of m.dinoWilds.areas) { let open = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (wildsOpen(m.tiles[(a.y + dy) * W + a.x + dx])) open++; assert.ok(open >= 20, `${b}: an open clearing (${open}/25)`); } }
  assert.equal(fail, 0, `${fail} of ${n} unlaid`); assert.ok(lethalRuns.lava > 0 && lethalRuns.cave > 0 && lethalRuns.jungle > 0, 'lava and deep water are laid (off the route)');
  assert.ok(worst < 400, `bounded generation (worst ${worst.toFixed(0)} ms, mean ${(ms / n).toFixed(1)} ms)`);
});

test('rosters: only dinosaurs, lemurs, the Loamwake and the Foundry Bailiffs are laid; never the Augerjaw; packs per area, mostly bones, good and bad Triceratops', () => {
  let bonesCan = 0, bones = 0, good = 0, bad = 0, roamers = 0, maps = 0, hunts = 0; const extras: any = {}, kinds = new Set();
  for (const b of BIOMES) for (let k = 0; k < 60; k++) { const id = gid(`RO${k}`, 7 + k, -3), m: any = generateDinoWilds(`RO${k}`, id, b); if (!m) continue; maps++;
    assert.ok(m.enemySpawns.length <= D.maxSpawns, 'at most maxSpawns laid'); extras[m.dinoWilds.extra] = (extras[m.dinoWilds.extra] || 0) + 1;
    const guardians = m.enemySpawns.filter((e: any) => e.dinoWild === 'guardian'), roam = m.enemySpawns.filter((e: any) => e.dinoWild === 'roamer');
    assert.equal(guardians.length, 1); assert.ok(roam.length <= 1, 'one or two world-boss-strength dinosaurs'); roamers += roam.length;
    for (const a of m.dinoWilds.areas.filter((q: any) => q.role === 'pack')) assert.ok(m.enemySpawns.some((e: any) => e.dinoPack && Math.hypot(e.x - a.x, e.y - a.y) < 4), `${b}: a pack in every area`);
    if (m.enemySpawns.some((e: any) => e.dinoHunt && e.kind === 'spinoRex') && m.enemySpawns.some((e: any) => e.dinoHunt && e.kind === 'pachy')) hunts++;
    for (const e of m.enemySpawns) { kinds.add(e.kind); assert.ok(ALLOWED.has(e.kind), `${b}: ${e.kind}`); assert.notEqual(e.kind, 'ironCroc');
      if (e.dinoWild && D.bones[e.kind]) { bonesCan++; if (e.dinoBones) bones++; }
      if (e.dinoBones) assert.ok(D.bones[e.kind], `${e.kind}: only a kind with a bone form`);
      if (e.kind === 'triceratops') { if (e.triceratopsDisposition === 'good') good++; else if (e.triceratopsDisposition === 'bad') bad++; } } }
  assert.equal(maps, BIOMES.length * 60); assert.ok(bones / bonesCan > .55, `mostly bones: ${bones} of ${bonesCan}`); assert.ok(good > 20 && bad > 20, `good ${good}, bad ${bad}`);
  assert.ok(roamers > maps * .25 && roamers < maps * .6, `roamers ${roamers} of ${maps}`); assert.ok(hunts > 20, `hunts ${hunts}`);
  for (const k of ['spinoRex', 'pachy', 'ankylo', 'triceratops', 'wildStego', 'earthApato', 'lemur', 'mireCroc', 'bruiserScreen']) assert.ok(kinds.has(k), `${k} appears`);
  for (const e of ['none', 'lemurs', 'croc', 'bailiffs']) assert.ok(extras[e] > 0, `extra ${e}`);
});

test('in play: the loaded crossing holds only its own creatures, tuned weaker than the guardian; no robot form; at most six awake', () => {
  for (const [i, b] of BIOMES.entries()) for (const k of [0, 1, 2]) { const g = loadWilds(`IP${k}`, b, { rx: 8 + i, ry: 7 + k });
    assert.ok(g.map.dinoWilds, 'a Bonewild'); assert.equal(g.map.activeEnemyCap, D.activeCap);
    for (const e of g.enemies) { assert.ok(ALLOWED.has(e.kind) || ANY_CROSSING.has(e.kind), `${b}: ${e.kind} (no encounter pack, haunt or extra foe)`); assert.ok(!e.haunt && e.kind !== 'gloomwisp', 'no haunts'); }
    const guard = g.enemies.filter((e: any) => e.dinoWild === 'guardian'), pack = g.enemies.filter((e: any) => e.dinoWild === 'pack');
    assert.equal(guard.length, 1); assert.ok(guard[0].boss && guard[0].dungeonRole === 'gateWarden'); assert.ok(pack.length >= 3);
    for (const e of pack) { assert.equal(e.boss, false); assert.ok(e.beastTuningVersion, 'beast-tuned'); }
    const same = pack.find((e: any) => e.kind === guard[0].kind && !!e.dinoBones === !!guard[0].dinoBones); if (same) assert.ok(guard[0].maxHp > same.maxHp * 3, 'the guardian far stronger than its kin in a pack');
    for (const e of g.enemies) { if (e.kind === 'pachy') { assert.equal(e.pachyArmorUsed, PACHY.forms.armor.at.length, 'never plates itself'); if (e.dinoBones) assert.equal(e.pachyForm, 'fossil'); }
      if (e.kind === 'spinoRex' && e.dinoBones) assert.equal(e.spinoFossil, true); }
    // everything awake at once (the Wayfarer in the middle of a pack): the active set is capped
    const a = g.map.dinoWilds.areas[1]; g.player.x = a.x; g.player.y = a.y; for (const e of g.enemies) e.aggro = true;
    assert.ok(activeDungeonEnemies(g.enemies, g.player, g.map).length <= D.activeCap); }
  assert.deepEqual([D.roles.pack.hp, D.roles.pack.damage, D.roles.roamer.hp, D.roles.roamer.damage, D.roles.guardian.hp, D.roles.guardian.damage], [.3, .3, .75, .85, 1, 1], 'Tim: a pack 30% of the full dinosaur; the roamer .75 / .85; the guardian whole'); assert.equal(dinoWildShare('pack').hp, .3);
});

test('the hunt: a Spinosaurus among Pachydomi duels them once they are roused (dino-duel.ts), no errors over a minute of play in every biome', () => {
  let duelled = 0;
  for (const [i, b] of BIOMES.entries()) { let g: any = null; for (let k = 0; k < 30 && !g; k++) { const c = loadWilds(`HU${k}`, b, { rx: 9, ry: 7 + i }); if (c.enemies.some((e: any) => e.dinoHunt && e.kind === 'spinoRex')) g = c; }
    assert.ok(g, `${b}: a hunt laid`); const sp = g.enemies.find((e: any) => e.dinoHunt && e.kind === 'spinoRex'); g.player.x = sp.x; g.player.y = sp.y + 4;
    let t = 5000; const pad = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
    for (let n = 0; n < 30 * 60; n++) { g.player.hp = g.player.maxHp; g.update(1 / 30, pad, t += 1000 / 30); if (g.enemies.some((e: any) => e.dinoDuel && e.dinoHunt)) { duelled++; break; } } }
  assert.ok(duelled >= 3, `the hunt became a duel in ${duelled} of ${BIOMES.length} biomes`);
});

test('exact resume mid-fight: a wounded, roused dinosaur comes back with its wounds, its form and its place', () => {
  const g = loadWilds('RES-1', 'cave'), e = g.enemies.find((q: any) => q.dinoWild === 'pack' && q.dinoBones) || g.enemies.find((q: any) => q.dinoWild === 'pack');
  g.player.x = e.x; g.player.y = e.y + 3; e.aggro = true; let t = 5000; const pad = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
  for (let n = 0; n < 45; n++) { g.player.hp = g.player.maxHp; g.update(1 / 30, pad, t += 1000 / 30); }
  e.hp = Math.round(e.maxHp * .6); const snap = JSON.parse(JSON.stringify(g.exportSnapshot())), r: any = new Game(migrateSave(snap), t + 100), q = r.enemies.find((o: any) => o.id === e.id);
  assert.ok(r.map.dinoWilds && r.area === 'dungeon', 'back in the Bonewild'); assert.ok(q, 'the same dinosaur');
  assert.equal(q.hp, e.hp); assert.equal(q.maxHp, e.maxHp); assert.equal(q.damage, e.damage); assert.equal(q.dinoBones, e.dinoBones); assert.equal(q.dinoWild, e.dinoWild);
  assert.ok(Math.abs(q.x - e.x) < 1e-6 && Math.abs(q.y - e.y) < 1e-6, 'where it stood'); if (e.kind === 'pachy') assert.equal(q.pachyForm, e.pachyForm); if (e.kind === 'spinoRex') assert.equal(q.spinoFossil, e.spinoFossil);
  assert.equal(r.enemies.length, g.enemies.length, 'nothing laid twice');
});

test('the guardian clears the crossing and pays once; a reload never pays again', () => {
  const g = loadWilds('PAY-1', 'plain'), id = g.areaId(), e = g.enemies.find((q: any) => q.dinoWild === 'guardian');
  const c0 = g.save.currency; e.hp = 0; g.defeatEnemy(e); const h: any = dungeonHistory(g.save, id);
  assert.ok(h.combatClear?.completed && h.combatClear.rewardClaimed, 'cleared and paid'); assert.ok(g.save.currency - c0 >= CLEAR_MARKS.plain);
  const paid = g.save.currency; assert.equal(claimDungeonPayoff(g.save, h), false, 'claimed once'); g.defeatEnemy(e); assert.equal(g.save.currency, paid, 'a second fall pays nothing');
  const r: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot()))), 9000); assert.equal(dungeonHistory(r.save, id).combatClear.rewardClaimed, true); assert.equal(r.save.currency, paid);
});

test('Close View: CLOSE_VIEW_PLACES version 4 allows the Bonewild; an ordinary crossing still refuses it', () => {
  const P = CV.CLOSE_VIEW_PLACES; assert.equal(P.version, 6); /* version 5 (LISTENER_FIGHT v2, edited deliberately): the Listener's Hall too; version 6 (2026-12-30, edited deliberately): the Watcher's arena */ assert.equal(P.allowed.wilds, true); assert.equal(P.allowed.crossing, false);
  const g = loadWilds('CV-1', 'jungle', { cv: true }); assert.equal(CV.closeViewPlace(g), 'wilds'); assert.equal(CV.closeViewPlaceAllowed(g), true); assert.equal(CV.closeViewApplies(g), true); assert.equal(CV.closeViewOccludedOnEntry(g), null);
  const s: any = freshSave(); s.seed = 'CV-1'; s.closeView = s.overworldCloseView = true; const id = gid('CV-1', 3, 4); assert.equal(dinoWildsRoll('CV-1', id), null);
  const o: any = new Game(s, 0); o.rx = 3; o.ry = 4; o.loadArea('overworld', false); s.session.activeDungeonId = id; o.loadArea('dungeon');
  assert.equal(CV.closeViewPlace(o), 'crossing'); assert.equal(CV.closeViewApplies(o), false);
});

test('bone forms: the Ankylosaurus and the Triceratops in bones in both views, each within the skinned-body budget; the mount and hatchling never', () => {
  for (const t of ['full', 'balanced', 'low'] as const) { const cap = BEAST_SLOT.triangles[t];
    const tb: any = triceratopsMesh(t, { dinoBones: true }), tf: any = triceratopsMesh(t, {}), ab: any = ankyloMesh(t, { dinoBones: true }), af: any = ankyloMesh(t, {});
    assert.notEqual(tb, tf); assert.notEqual(ab, af); for (const m of [tb, ab]) assert.ok(m.triangles <= cap, `${t}: ${m.triangles} <= ${cap}`);
    assert.equal(triceratopsMesh(t, { dinoBones: true, mountView: true, triceratopsDisposition: 'good' }), triceratopsMesh(t, { mountView: true, triceratopsDisposition: 'good' }), 'the ridden mount keeps its hide'); }
  // the standard view draws both forms on a recording canvas (no throw; the bone colours used)
  const used = new Set<string>(), grad = { addColorStop() {} }, ctx: any = new Proxy({}, { get: (o: any, k) => k in o ? o[k] : (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => grad : () => {}), set: (o: any, k, v) => { if (k === 'fillStyle' || k === 'strokeStyle') used.add(String(v)); o[k] = v; return true; } });
  for (const bones of [false, true]) { drawAnkylo(ctx, { kind: 'ankylo', x: 4, y: 4, scale: 1.9, facingX: 1, dinoBones: bones, hp: 1, maxHp: 1 }, 32, 1000); drawTriceratopsBody(ctx, { k: 100, b: 100, u: 50, t: 1, flip: 1, e: { kind: 'triceratops', x: 3, y: 3, dinoBones: bones, hp: 1, maxHp: 1 } }, 1000); }
  assert.ok(used.has(TRI_BONE_ART.ribGap) && used.has(TRI_BONE_ART.frillSpot) && used.has(TRI_BONE_ART.eye), 'the Triceratops in bone'); assert.ok(used.has('#e6dcc4'), 'the Ankylosaurus in bone');
});

test('the herders: Gate Revenants come to most Bonewilds, often several, stand with packs, rouse early, keep the dinosaurs as a squad, and are never fought by them', () => {
  // the rate, measured on the Revenant's own roll over 4,000 ids: a crossing first generated today (24 per thousand, before the ladder)
  // against a Bonewild (DINO_WILDS.herders), counted on a plan with four pack areas
  let normal = 0, any = 0, bodies = 0, several = 0; const N = 4000;
  for (let i = 0; i < N; i++) { const id = gid(`HR${i % 8}`, 6 + (i % 90), (i >> 3) % 50), seed = `HR${i % 8}`;
    if (hashSeed(`${seed}:gate-predator:v1:${id}`) % 1000 < GATE_REVENANT.spawnPerThousand) normal++;
    const m: any = { dinoWilds: { areas: [{ x: 5, y: 5, role: 'entry' }, { x: 20, y: 20, role: 'pack' }, { x: 30, y: 10, role: 'pack' }, { x: 10, y: 30, role: 'pack' }, { x: 30, y: 30, role: 'pack' }] }, entry: { x: 5, y: 5 }, width: 40, tiles: Array.from({ length: 1600 }, (_, j) => ({ x: j % 40, y: Math.floor(j / 40), kind: 'savannaGrass', blocked: false })), enemySpawns: [], objects: [] };
    const h = wildsHerders(m, seed, id, D.herders.perThousand); if (h.length) any++; if (h.length > 1) several++; bodies += h.length;
    assert.ok(h.length <= D.herders.max && D.herders.max <= HORDE.active, 'never more than the horde holds at once'); assert.equal(new Set(h.map((q: any) => q.dinoHerder)).size, h.length, 'one a pack'); }
  assert.ok(any / N > .7 && any / N < .8, `Bonewild ${any}/${N}`); assert.ok(several / N > .4, `several ${several}/${N}`); assert.ok(normal / N > .015 && normal / N < .035, `crossing ${normal}/${N}`);
  assert.ok(bodies / N / (normal / N) > 40, `${(bodies / N).toFixed(2)} Revenants a Bonewild against ${(normal / N).toFixed(3)} a crossing`);
  // in play
  let checked = 0, multi = 0; const pad = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
  for (let k = 0; k < 30 && checked < 4; k++) { const b = BIOMES[k % 4], g = loadWilds(`HD${k}`, b), herders = g.enemies.filter((e: any) => e.dinoHerder != null); if (!herders.length) continue; checked++; if (herders.length > 1) multi++;
    assert.ok(herders.every((e: any) => e.gatePredator && e.kind === 'gateRevenant'));
    for (const h of herders) { const a = g.map.dinoWilds.areas[h.dinoHerder]; assert.equal(a.role, 'pack'); assert.ok(Math.hypot(h.x - a.x, h.y - a.y) <= D.herders.gap[1] + .8, 'beside its pack');
      const herd = g.enemies.filter((e: any) => e.dinoArea === h.dinoHerder); assert.ok(herd.length, 'its herd');
      for (const e of herd) { assert.equal(e.dinoHerded, true); if (e.kind !== 'triceratops' || e.triceratopsDisposition === 'bad') { assert.equal(behaviourProfile(e)?.family, 'herd', `${e.kind}: a squad while its herder lives`); assert.equal(tacticRole(e), 'flank', 'the pincer'); } } }
    assert.ok(activeDungeonEnemies(g.enemies.map((e: any) => Object.assign(e, { aggro: true })), g.player, g.map).length <= D.activeCap, 'at most six awake, herders and all'); for (const e of g.enemies) e.aggro = false;
    const h = herders[0], x0 = h.x, y0 = h.y, hp0 = herders.map((e: any) => e.hp), W = g.map.width; let t = 5000;
    // away from every herder: it keeps by its herd and never stalks
    let far: any = null; for (const tt of g.map.tiles) if (!tt.blocked && !['lava', 'dungeonWater'].includes(tt.kind) && herders.every((q: any) => Math.hypot(q.x - tt.x, q.y - tt.y) > D.herders.sight + 3) && (!far || tt.y * W + tt.x < far.y * W + far.x)) far = tt;
    if (far) { g.player.x = far.x; g.player.y = far.y; for (let n = 0; n < 30 * 4; n++) { g.player.hp = g.player.maxHp; g.update(1 / 30, pad, t += 1000 / 30); } assert.ok(!h.aggro && Math.hypot(h.x - x0, h.y - y0) < .5, 'a herder keeps by its herd while she is far'); }
    // aggressive: it rouses at `sight` tiles, far beyond a Revenant's own, and sends its herd at her
    g.player.x = h.x; g.player.y = h.y; let moved = false; for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) for (let r = Math.floor(D.herders.sight) - 1; r > GATE_REVENANT.stalkAggro + 1 && !moved; r--) { const x = Math.round(h.x + dx * r), y = Math.round(h.y + dy * r), tt = g.map.tiles[y * W + x]; if (tt && !tt.blocked && !['lava', 'dungeonWater'].includes(tt.kind)) { g.player.x = x; g.player.y = y; moved = true; } }
    for (let n = 0; n < 20; n++) { g.player.hp = g.player.maxHp; g.update(1 / 30, pad, t += 1000 / 30); }
    if (moved) { assert.ok(h.aggro, `a herder rouses at ${Math.hypot(h.x - g.player.x, h.y - g.player.y).toFixed(1)} tiles`); for (const e of g.enemies.filter((q: any) => q.dinoArea === h.dinoHerder && q.triceratopsDisposition !== 'good')) assert.ok(e.aggro, 'and sends its herd'); }
    for (let n = 0; n < 30 * 25; n++) { g.player.hp = g.player.maxHp; g.update(1 / 30, pad, t += 1000 / 30); }
    herders.forEach((e: any, i: number) => assert.ok(e.dead || e.hp === hp0[i], 'no dinosaur hurts a herder'));
    // exact resume mid-fight: the herders, their herd's squad and the wounds come back
    const live = herders.find((q: any) => !q.dead); if (live) { live.hp = Math.round(live.maxHp * .7); const snap = JSON.parse(JSON.stringify(g.exportSnapshot())), r: any = new Game(migrateSave(snap), t + 50), q = r.enemies.find((o: any) => o.id === live.id);
      assert.ok(q && q.dinoHerder === live.dinoHerder && q.hp === live.hp && q.aggro === live.aggro, 'the herder resumes'); assert.equal(r.enemies.filter((o: any) => o.dinoHerder != null).length, herders.length, 'no herder laid twice');
      for (const o of r.enemies.filter((o: any) => o.dinoArea === live.dinoHerder && !o.dead)) assert.equal(o.dinoHerded, true, 'its herd still a squad'); }
    // its fall: the herd loses its squad and breaks loose, and stays so after a reload
    const g2 = loadWilds(`HD${k}`, b), h2 = g2.enemies.find((e: any) => e.dinoHerder != null); for (const e of g2.enemies) e.aggro = false; h2.hp = 0; g2.defeatEnemy(h2);
    for (const e of g2.enemies.filter((q: any) => q.dinoArea === h2.dinoHerder)) { assert.equal(e.dinoHerded, false); assert.equal(behaviourProfile(e), null, 'coordination off'); if (e.triceratopsDisposition !== 'good') assert.equal(e.aggro, true, 'the herd breaks loose'); }
    const r2: any = new Game(migrateSave(JSON.parse(JSON.stringify(g2.exportSnapshot()))), 9000); for (const e of r2.enemies.filter((q: any) => q.dinoArea === h2.dinoHerder && !q.dead)) assert.equal(e.dinoHerded, false, 'still loose after a reload'); }
  assert.ok(checked >= 3 && multi >= 1, `${checked} Bonewilds with herders played, ${multi} with several`);
});

// The Bailiffs and the Loamwake here are dungeon creatures (crossing variety version 2's `dungeonKin` path), never overworld strength
// (the 1437 measurements: overworld-tuned, they stood past 400 s in a crossing and hit for 69-280% of her health). A duel with the
// country's ridges opened, par gear (as tests/crossing-kin.test.ts), the Wayfarer swinging at the nearest and never dying.
const PAR: any = { 460: [60, 69, 69, 39652] };
function parSave(points: number, seed: string) { const [level, power, arm, aperture] = PAR[points], s: any = freshSave(); s.seed = seed; s.level = level; s.perception.aperture = aperture;
  const Dp = Math.round(points * .5), V = Math.round(points * .25), Rr = points - Dp - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + Dp, Vigor: 1 + V, Resolve: 1 + Rr };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function wildsDuel(seed: string, biome: string, ring: number, who: (e: any) => boolean) {
  const s: any = parSave(460, seed), id = gid(seed, ring, 0), h: any = dungeonHistory(s, id); h.dinoWilds = D.version; h.dinoBiome = biome; h.generatorVersion = 5;
  const g: any = new Game(s, 0); g.rx = ring; g.ry = 0; g.loadArea('overworld', false); s.session.dungeonReturn = { rx: ring, ry: 0, x: 16, y: 16 }; s.session.activeDungeonId = id; g.loadArea('dungeon');
  const p = g.player, foes = g.enemies.filter(who), guard = g.enemies.find((e: any) => e.dinoWild === 'guardian')?.maxHp || 0; if (!foes.length) return null;
  for (const t of g.map.tiles) { t.blocked = false; if (t.kind === 'lava' || t.kind === 'dungeonWater') t.kind = 'ashSlope'; }
  g.map.objects = g.map.objects.filter((o: any) => o.kind === 'exit'); g.projectiles = []; g.paused = false; s.session.paused = false;
  const cx = 20, cy = 20; p.x = cx - 5; p.y = cy; foes.forEach((e: any, i: number) => { e.x = cx + (i - 1) * 2.4; e.y = cy + (i % 2) * 2; e.aggro = true; }); g.enemies = foes;
  let now = 1000, t = 0, big = 0; const max = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g);
  g.packHurt = (src: any, a: any, o: any, n: any) => { const b = p.hp, r = ph(src, a, o, n), lost = Math.max(0, b - p.hp); if (lost > 0 && o?.source !== 'bruSwat') big = Math.max(big, lost); return r; };
  const alive = () => g.enemies.filter((e: any) => !e.dead && e.hp > 0 && e.kind !== 'bruiserTurret');
  for (; t < 240 && alive().length; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0;
    const tgt = alive().sort((a: any, c: any) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y))[0], dx = tgt.x - p.x, dy = tgt.y - p.y, d = Math.hypot(dx, dy) || 1;
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k: string) => k === 'attack', held: () => false, reset() {} }, now); p.x = Math.max(3, Math.min(36, p.x)); p.y = Math.max(3, Math.min(36, p.y)); }
  return { t, dead: !alive().length, big: big / max, kin: foes.every((e: any) => e.dungeonKin || e.kind === 'bruiserTurret' /* the sentry a Bailiff sets down */), hp: foes.map((e: any) => e.maxHp), guard, kinds: foes.map((e: any) => e.kind + ':' + e.dungeonKin).join(',') };
}
test('the Bailiffs and the Loamwake are dungeon creatures here: they fall, far below the guardian, and never one-shot a par Wayfarer', { timeout: 600000 }, () => {
  const RING = Number(process.env.DW_RING || 400), find = (pred: (q: any) => boolean) => { for (let k = 0; k < 80; k++) { const b = BIOMES[k % 3], m: any = generateDinoWilds(`KN${k}`, gid(`KN${k}`, RING, 0), b); if (m && m.enemySpawns.some(pred)) return { seed: `KN${k}`, b }; } return null; };
  const tri = find((q) => q.bruiser), croc = find((q) => q.kind === 'mireCroc'); assert.ok(tri && croc, 'a Bonewild of each');
  for (const q of generateDinoWilds(tri!.seed, gid(tri!.seed, RING, 0), tri!.b)!.enemySpawns.filter((q: any) => q.bruiser)) assert.equal(q.dungeonKin, 'bailiffs');
  assert.equal(generateDinoWilds(croc!.seed, gid(croc!.seed, RING, 0), croc!.b)!.enemySpawns.find((q: any) => q.kind === 'mireCroc').dungeonKin, 'loamwake');
  // at the ring a par 460-point Wayfarer meets (as crossing-kin duels them)
  const T = wildsDuel(tri!.seed, tri!.b, RING, (e) => e.bruiser)!, L = wildsDuel(croc!.seed, croc!.b, RING, (e) => e.kind === 'mireCroc')!;
  console.log(`  ring ${RING}: Bailiffs ${T.t.toFixed(1)} s, biggest ${(T.big * 100).toFixed(0)}% | Loamwake ${L.t.toFixed(1)} s, biggest ${(L.big * 100).toFixed(0)}%`);
  assert.ok(T.kin && L.kin, `tuned as dungeon kin (${T.kinds}; ${L.kinds})`); assert.ok(T.dead && L.dead, 'they fall');
  for (const [n, X] of [['the Bailiffs', T], ['the Loamwake', L]] as any) assert.ok(X.t >= 3, `${n}: a real fight (${X.t.toFixed(1)} s)`);
  assert.ok(T.big < .35 && L.big < .35, `no blow takes a third of a par Wayfarer (${(T.big * 100).toFixed(0)}%, ${(L.big * 100).toFixed(0)}%)`);
  // and far below the guardian (a world beast's whole strength)
  for (const X of [T, L]) assert.ok(Math.max(...X.hp) < X.guard / 10, `${X.hp} against the guardian's ${X.guard}`);
});
