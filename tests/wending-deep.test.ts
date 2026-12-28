// The Wending Deep (deep-annex.ts WENDING; Tim, 2026-12-26): a rare crossing kind built from the Starfield Deep Annex he called "the
// perfect dungeon": three floors, each its own country, treasure annexes off most floors, Watcher's daises, relays, a Watcher's coffin
// that folds you out to another crossing, a guardian of the Deep at the bottom, and stairs both ways between the floors. Varied, not rigid.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, generatePinnedDungeon, pinDungeonLayout, isWendingMap } from '../src/game.ts';
import { dungeonId, APERTURE_THRESHOLDS } from '../src/world.ts';
import { dungeonHistory } from '../src/interactions.ts';
import { footFlood, populateDungeonEncounters } from '../src/arenas.ts';
import { WENDING, wendingRoll, wendingPlan, annexFloorId, DEEP_ANNEX } from '../src/deep-annex.ts';
import { hashSeed } from '../src/random.ts';
import { annexRelayHeld } from '../src/relay-network.ts';

const W = WENDING;
const saveAt = (seed: string, tier = 21) => { const s: any = freshSave(); s.seed = seed; s.perception = { ...s.perception, aperture: tier ? APERTURE_THRESHOLDS[tier - 1] : 0 }; s.maxHp = 400; return s; };
// Into a crossing by its mouth, as the Game's door does (the dungeon transition): pinned, previewed, visited, loaded.
function enter(g: any, id: string, rx: number, ry: number) {
  g.rx = rx; g.ry = ry; g.save.session.dungeonReturn = { rx, ry, x: 16, y: 16 }; g.save.session.activeDungeonId = id; g.save.session.activeDungeonLevelId = null;
  pinDungeonLayout(g.save, id); generatePinnedDungeon(g.save, id); const h = dungeonHistory(g.save, id); h.visits++; h.visitOpen = true; g.loadArea('dungeon'); g.player.x = g.map.entry.x; g.player.y = g.map.entry.y;
}
const clearFloor = (g: any) => { for (const e of g.enemies) if (!e.dead && !e.ambient) { e.hp = 0; g.defeatEnemy(e); e.dead = true; } };
const use = (g: any, o: any, action?: string) => { g.player.x = o.x; g.player.y = o.y; return g.interact(action ?? o.actions?.[0], o.id); };
const obj = (g: any, f: (o: any) => boolean) => g.map.objects.find(f);
const down = (g: any) => { const st = obj(g, (o) => o.kind === 'annexStair'); assert.ok(st, `${g.areaId()}: the stair down`); const r = use(g, st); assert.ok(r.ok, r.message); };
// Wending Deeps on fresh ground: ids whose roll hits, entered; only those that took it (the rest are other kinds, by their own rolls).
function* wendings(seed: string, tier = 21) {
  for (let i = 0; i < 400000; i++) { const rx = 30 + (i % 89), ry = Math.floor(i / 89) - 400, id = dungeonId(seed, 1, rx, ry, 'dungeon-gate-' + (i % 3)); if (!wendingRoll(seed, id, tier)) continue;
    const g: any = new Game(saveAt(seed, tier), 0); enter(g, id, rx, ry); if (g.save.consequences.dungeons[id].wending >= 1) yield { g, id, rx, ry }; }
}
const first = (seed: string) => wendings(seed).next().value!;
// On foot from the floor's way in (arenas.ts footFlood: no stars, lava or deep water, a step of one): the tile or a side of it.
const reach = (map: any) => { const e = map.objects.find((o: any) => o.id === 'dungeon-exit') || map.entry, f = footFlood(map, e), w = map.width;
  return (x: number, y: number) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => f[(Math.round(y) + dy) * w + Math.round(x) + dx] === 1); };

test('the roll: about 1 in 25 eligible crossings from tier 3, pure, none below; the tables frozen', () => {
  let n = 0, hit = 0, low = 0;
  for (const seed of ['WR-A', 'WR-B', 'WR-C']) for (let i = 0; i < 20000; i++) { const id = dungeonId(seed, 1, i % 151 - 75, Math.floor(i / 151) - 66, 'dungeon-gate-0');
    n++; if (wendingRoll(seed, id, 9)) hit++; if (wendingRoll(seed, id, 2)) low++; assert.equal(wendingRoll(seed, id, 9), wendingRoll(seed, id, 9)); }
  const rate = n / hit; assert.ok(rate > 22 && rate < 28, `1 in ${rate.toFixed(1)}`); assert.equal(low, 0, 'never below tier 3');
  assert.ok(Object.isFrozen(W) && Object.isFrozen(W.coffin) && Object.isFrozen(W.annex) && Object.isFrozen(W.boss.rows));
  const p = wendingPlan('P', 'dungeon:P:g1:1:1:x', 'kiln'); assert.deepEqual(wendingPlan('P', 'dungeon:P:g1:1:1:x', 'kiln'), p, 'the same plan every time');
  assert.equal(new Set(p.recipes).size, 3, 'three recipes'); assert.equal(p.recipes[0], 'kiln');
});

test('the plan: varied, not rigid (Starfield share, annex wants, coffin rate and floors, boss rows, sizes, themes)', () => {
  const N = 4000, t: any = { star: 0, coffin: 0, cf: [0, 0, 0, 0], wants: [0, 0, 0, 0], boss: new Set(), big: [0, 0, 0], themes: new Set() };
  for (let i = 0; i < N; i++) { const p = wendingPlan('PV', `dungeon:PV:g1:${i}:2:x`, ['hollow', 'cistern', 'kiln'][i % 3]);
    if (p.starfield) t.star++; if (p.coffin) { t.coffin++; t.cf[p.coffin]++; } t.wants[p.annex.filter(Boolean).length]++; t.boss.add(p.boss); for (const f of [1, 2]) if (p.sizes[f] === 'extended') t.big[f]++; t.themes.add(p.themes[2]);
    assert.notEqual(p.themes[1] && p.themes[1], p.themes[2], 'floors 2 and 3 never share a theme'); assert.equal(new Set(p.recipes).size, 3); }
  assert.ok(Math.abs(t.star / N - W.starfield) < .03, `Starfield ${t.star}`); assert.ok(Math.abs(t.coffin / N - W.coffin.chance) < .015, `coffin ${t.coffin}`);
  for (const f of [1, 2, 3]) assert.ok(t.cf[f] > t.coffin * .28, `coffin on floor ${f}: ${t.cf[f]}`);
  assert.ok(t.wants[3] < N * .8 && t.wants[3] > N * .6, `every floor wants an annex ${t.wants[3]} of ${N}: most, not all`);
  assert.equal(t.boss.size, W.boss.rows.length, 'every boss row'); assert.ok(t.big[1] > N * .3 && t.big[1] < N * .5 && t.big[2] > N * .55, `large floors ${t.big}`); assert.ok(t.themes.size >= 6);
});

// Computed on claude/dungeon-relays b917b5aee0 (main 8a881246b8, release 1445, with RELAY_ANNEX) by the same loop (scratch probe; the skip is the roll's own hash): 120 crossing histories
// from before (generated, or held by a crossing variety pin), 90 fresh ones whose roll misses, and the three floors of 6 Starfield Deep
// Annexes, laid and peopled, with their histories.
// Recaptured on claude/hitchcrown (crossing variety version 3, 2026-12-27): checked crossing by crossing against main 67fee5388, all 210 lay
// out and people the same but the three fresh ones that draw the Hitchcrown (their encounter pass keeps off it); the histories pin version 3.
const MAIN = '952eea8cff69d49a290489eee644654523bef0e6d0ed41ed67494f3ccbc23f57'; // was '1054b4c5c4ddf472fdddc6e8203a224e64ca1d2ccc2740e7238ca4f6a474c827' (release 1445..1460)
const missed = (seed: string, id: string) => hashSeed(`${seed}:wending-deep:v1:roll:${id}`) % 1000 >= 40; // WENDING.rate, its stream
test('the version gate: crossings from before, fresh ones that miss and Deep Annexes regenerate byte for byte (main)', () => {
  const hash = createHash('sha256'); let old = 0, fresh = 0, deep = 0;
  const lay = (s: any, id: string) => { const m: any = generatePinnedDungeon(s, id); populateDungeonEncounters(m, { monsterPack: true }); assert.equal(s.consequences.dungeons[id].wending, undefined, id); const { hinge, hingePlace, wallwright, wallPlace, ...h } = s.consequences.dungeons[id]; void hinge; void hingePlace; void wallwright; void wallPlace; /* the Hinge Pair's pin (hinge-pair.ts) and the Wallwright's (wallwright-hooks.ts), added after */ hash.update(JSON.stringify([m.tiles, m.objects, m.enemySpawns, m.name, m.width, m.entry, h])); return m; };
  for (let i = 0; i < 240 && (old < 120 || fresh < 90); i++) { const seed = `WG${i % 6}`, rx = (i * 37) % 121 - 60, ry = (i * 53) % 113 - 56, id = `dungeon:${seed}:g1:${rx}:${ry}:dungeon-g1-${rx}-${ry}-${4000 + i}`, s = saveAt(seed, [1, 3, 6, 13, 21][i % 5]);
    if (i % 2 === 0 && old < 120) { s.consequences.dungeons[id] = i % 4 === 0 ? { discovered: true, visits: 1, generatorVersion: 5, layoutVersion: 1, layoutPool: 5, themePool: 3 } : { crossingVariety: 1, groveAscent: 0, dinoWilds: 0 }; lay(s, id); old++; }
    else if (fresh < 90 && missed(seed, id)) { lay(s, id); fresh++; } }
  for (let i = 0; deep < 6 && i < 60000; i++) { const seed = 'WGD', id = dungeonId(seed, 1, i % 97, Math.floor(i / 97), 'dungeon-gate-1'); if (!missed(seed, id)) continue;
    const s = saveAt(seed, 13), m: any = generatePinnedDungeon(s, id); if (s.consequences.dungeons[id].deepAnnex?.floor !== 1) continue; deep++;
    hash.update(JSON.stringify([m.tiles, m.objects, m.enemySpawns, m.name, s.consequences.dungeons[id]])); lay(s, annexFloorId(id, 2)); lay(s, annexFloorId(id, 3)); }
  assert.deepEqual([old, fresh, deep], [120, 90, 6]);
  assert.equal(hash.digest('hex'), MAIN, 'as on main');
});

test('a Wending Deep: pinned once, the same every load and after a reload; named; never a horde or a Deep Annex of the old kind', () => {
  const { g, id } = first('WP'); const h = g.save.consequences.dungeons[id];
  assert.equal(h.wending, W.version); assert.equal(h.deepAnnex.kind, 'wending'); assert.equal(h.deepAnnex.floor, 1); assert.equal(h.horde, 0); assert.ok(isWendingMap(g.map)); assert.match(g.map.annexName, /Wending Deep · Floor 1/);
  const a = JSON.stringify(generatePinnedDungeon(g.save, id)), r = migrateSave(JSON.parse(JSON.stringify(g.save)));
  assert.equal(JSON.stringify(generatePinnedDungeon(g.save, id)), a); assert.equal(JSON.stringify(generatePinnedDungeon(r, id)), a, 'and after a reload');
});

test('variety, routes and the boss over many Wending Deeps: every floor walked on foot to all it holds; annexes, daises and relays vary', () => {
  const N = 48, t: any = { n: 0, annex: [0, 0, 0, 0], dais: [0, 0, 0, 0], relays: [0, 0, 0, 0], spans: [], coffin: 0, star: 0, annexRelays: 0, sizes: new Set(), ms: [] as number[], foes: 0 };
  for (const seed of ['WV-A', 'WV-B', 'WV-C']) { let k = 0; for (const { g, id } of wendings(seed)) { if (k++ >= N / 3) break; t.n++;
    let annex = 0, dais = 0, relays = 0, recipes = new Set();
    for (let f = 1; f <= 3; f++) { if (f > 1) { const t0 = performance.now(); down(g); t.ms.push(performance.now() - t0); }
      const m = g.map, h = g.save.consequences.dungeons[g.areaId()], ok = reach(m); recipes.add(m.recipe); t.sizes.add(`${f}:${m.width}`);
      assert.equal(m.annexFloor.floor, f); assert.equal(m.annexFloor.kind, 'wending');
      t.foes = Math.max(t.foes, g.enemies.filter((e: any) => !e.dead).length);
      const gd = m.enemySpawns.find((e: any) => e.dungeonRole === 'gateWarden'); assert.ok(gd && ok(gd.x, gd.y), `${g.areaId()}: the guardian on foot`);
      for (const o of m.objects) if (['warpDais', 'chest', 'relayNode', 'apertureDoor', 'exit'].includes(o.kind) || o.wendingFold) assert.ok(ok(o.x, o.y), `${g.areaId()}: ${o.kind} ${o.id} on foot`);
      if (h.treasureAnnex >= 1) { annex++; assert.ok(m.treasureAnnex && ok(m.treasureAnnex.threshold.x, m.treasureAnnex.threshold.y), `${g.areaId()}: the annex's threshold`); }
      const ds = m.objects.filter((o: any) => o.kind === 'warpDais'); if (ds.length) { dais++; t.spans.push(Math.hypot(ds[0].x - ds[1].x, ds[0].y - ds[1].y)); }
      if (m.objects.some((o: any) => o.wendingFold)) t.coffin++; if (m.objects.some((o: any) => o.kind === 'relayNode')) relays++; if (annexRelayHeld(g.save, g.areaId())) t.annexRelays++;
      assert.equal(!!h.relayNode, m.objects.some((o: any) => o.kind === 'relayNode'), 'a relay decided is a relay laid');
      if (f === 3) { const b = g.enemies.find((e: any) => e.deepLair && !e.dead); assert.ok(b && b.boss && b.deepScaled, `${g.areaId()}: a lair beast of the Deep keeps the last floor`); assert.equal(b.deepLair, h.wendingBoss.row); assert.ok(b.maxHp > 1000, `boss-strength (${b.maxHp})`); }
      clearFloor(g); if (f < 3) assert.ok(obj(g, (o) => o.kind === 'annexStair'), 'the stair down opens'); else assert.ok(!obj(g, (o) => o.kind === 'annexStair'));
    }
    assert.equal(recipes.size, 3, `${id}: three recipes`); if (g.save.consequences.dungeons[id].chasm) t.star++;
    t.annex[annex]++; t.dais[dais]++; t.relays[relays]++;
  } }
  assert.equal(t.n, N);
  assert.ok(t.annex[2] + t.annex[3] >= N * .7, `two or three annexes in most: ${t.annex}`); assert.ok(t.annex[1] >= 1 && t.annex[3] < N, `a few with one, not all with three: ${t.annex}`);
  assert.ok(t.dais[0] >= 1 && t.dais[1] >= 1 && t.dais[2] >= 1, `dais pairs per dungeon vary: ${t.dais}`); const sp = t.spans.sort((a: number, b: number) => a - b); assert.ok(sp[0] < 26 && sp[sp.length - 1] > 34, `short and long hops ${sp[0]}..${sp[sp.length - 1]}`);
  assert.ok(t.coffin >= N * .8, `a coffin in ${t.coffin} of ${N}`); assert.ok(t.star > N * .3 && t.star < N * .8, `Starfield versions ${t.star}`);
  assert.ok(t.relays[2] + t.relays[3] >= N * .5 && t.relays[0] + t.relays[1] >= 1, `relays on two or three floors in most, not all: ${t.relays}`); assert.ok(t.annexRelays >= N * .3, `relays in the Unseen Crossings too: ${t.annexRelays}`);
  t.ms.sort((a: number, b: number) => a - b); assert.ok(t.ms[t.ms.length >> 1] < 150, `floor loads median ${t.ms[t.ms.length >> 1].toFixed(0)} ms`); assert.ok(t.foes <= 40, `creatures on a floor at most ${t.foes}`);
});

test('floor travel: the stair up from floors 2 and 3, each floor waiting as she left it; floor 1 lets her out', () => {
  const { g, id, rx, ry } = first('WT'); const alive = () => g.enemies.filter((e: any) => !e.dead && !e.ambient).length;
  clearFloor(g); down(g); assert.equal(g.areaId(), annexFloorId(id, 2));
  const one = g.enemies.find((e: any) => !e.dead && !e.ambient && !e.boss); one.hp = 0; g.defeatEnemy(one); one.dead = true; const left = alive();
  let up = obj(g, (o) => o.id === 'dungeon-exit'), r = use(g, up); assert.ok(r.ok, r.message); assert.equal(g.areaId(), id, 'up to floor 1');
  const st = obj(g, (o) => o.kind === 'annexStair'); assert.ok(Math.hypot(g.player.x - st.x, g.player.y - st.y) < 2, 'beside the stair down'); assert.equal(alive(), 0, 'floor 1 as cleared');
  down(g); assert.equal(alive(), left, 'floor 2 as she left it'); assert.ok(!g.enemies.some((e: any) => e.id === one.id && !e.dead), 'the felled foe stays felled');
  clearFloor(g); down(g); assert.equal(g.areaId(), annexFloorId(id, 3));
  r = use(g, obj(g, (o) => o.id === 'dungeon-exit')); assert.ok(r.ok, r.message); assert.equal(g.areaId(), annexFloorId(id, 2));
  r = use(g, obj(g, (o) => o.id === 'dungeon-exit')); assert.ok(r.ok, r.message); assert.equal(g.areaId(), id);
  r = use(g, obj(g, (o) => o.id === 'dungeon-exit')); assert.ok(r.ok, r.message); assert.equal(g.area, 'overworld'); assert.deepEqual([g.rx, g.ry], [rx, ry]);
  // back in by the mouth, the stairs down are open on the cleared floors: a way back to where she was
  enter(g, id, rx, ry); down(g); down(g); assert.equal(g.areaId(), annexFloorId(id, 3)); assert.ok(g.enemies.some((e: any) => e.deepLair && !e.dead), 'the boss waits');
});

test('exact resume: a reload on any floor lays the same floor, creatures, objects and records', () => {
  const { g, id } = first('WR'); clearFloor(g); down(g); const k = g.enemies.find((e: any) => !e.dead && !e.ambient && !e.boss); k.hp = 0; g.defeatEnemy(k); k.dead = true; g.snapshotArea?.();
  const snap = (q: any) => JSON.stringify([q.areaId(), q.map.tiles.length, q.map.objects.map((o: any) => [o.id, o.kind, o.x, o.y, o.state]).sort(), q.enemies.filter((e: any) => !e.dead).map((e: any) => e.id).sort(), q.save.consequences.dungeons[q.areaId()]]);
  const a = snap(g), r: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.save))), 0); assert.equal(snap(r), a);
  const up = obj(r, (o) => o.id === 'dungeon-exit'); assert.ok(use(r, up).ok); const b = snap(r), r2: any = new Game(migrateSave(JSON.parse(JSON.stringify(r.save))), 0); assert.equal(snap(r2), b, 'after climbing too');
});

test('rewards pay once: each floor its clear, never again by climbing, re-entering or reloading', () => {
  const { g, id, rx, ry } = first('WY'); const paid = () => Number(g.save.worldFlags.sphereClears) || 0; // claimDungeonPayoff's own count (a felled creature's drop is not a clear)
  clearFloor(g); const c1 = paid(); assert.ok(g.save.consequences.dungeons[id].combatClear.rewardClaimed); clearFloor(g); assert.equal(paid(), c1);
  down(g); clearFloor(g); const c2 = paid(); assert.equal(c2, c1 + 1, 'floor 2 pays its own');
  use(g, obj(g, (o) => o.id === 'dungeon-exit')); clearFloor(g); down(g); clearFloor(g); assert.equal(paid(), c2, 'no second pay for floors 1 and 2');
  const r: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.save))), 0), rp = () => Number(r.save.worldFlags.sphereClears) || 0; clearFloor(r); assert.equal(rp(), c2, 'nor after a reload');
  down(r); const b = r.enemies.find((e: any) => e.deepLair); clearFloor(r); const c3 = rp(); assert.equal(c3, c2 + 1); assert.ok(b.dead && r.save.consequences.dungeons[r.areaId()].combatClear.rewardClaimed);
  enter(r, id, rx, ry); down(r); down(r); assert.ok(!r.enemies.some((e: any) => e.deepLair && !e.dead), 'the boss stays felled'); clearFloor(r); assert.equal(rp(), c3);
});

test('the way out at the bottom: a Starfield version lets her out far off, the others at the mouth', () => {
  const out: any = { star: 0, plain: 0 };
  let tries = 0; for (const { g, id, rx, ry } of wendings('WX')) { if (++tries > 40 || (out.star && out.plain)) break; const star = g.save.consequences.dungeons[id].chasm >= 1; if (out[star ? 'star' : 'plain']) continue;
    clearFloor(g); down(g); clearFloor(g); down(g); clearFloor(g); const ex = obj(g, (o) => o.completionExit); assert.ok(ex); const r = use(g, ex, 'exit'); assert.ok(r.ok, r.message); assert.equal(g.area, 'overworld');
    const d = Math.hypot(g.rx - rx, g.ry - ry); if (star) assert.ok(d >= DEEP_ANNEX.exit.near - 1, `${d} sections`); else assert.equal(d, 0, 'back at the mouth');
    out[star ? 'star' : 'plain']++; }
  assert.deepEqual(out, { star: 1, plain: 1 });
});

test('the Watcher\'s coffin: on ground walked to, folds her out to a crossing elsewhere once, the floor kept as she left it', () => {
  let g: any, id = '', mouth: any; for (const w of wendings('WC')) { if (obj(w.g, (o) => o.wendingFold)) { ({ g, id } = w); break; } }
  assert.ok(g, 'a floor-1 coffin'); mouth = { ...g.save.session.dungeonReturn }; const c = obj(g, (o) => o.wendingFold); assert.ok(reach(g.map)(c.x, c.y));
  assert.equal(c.kind, 'watcherTomb'); const r = use(g, c); assert.ok(r.ok && r.fold, r.message); assert.match(g.areaId(), /^displacement:/); const d = g.save.session.activeDisplacement;
  assert.deepEqual(d.source, mouth); assert.ok(Math.hypot(d.destination.rx - mouth.rx, d.destination.ry - mouth.ry) >= 8, 'far off');
  const re: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.save))), 0); assert.equal(re.areaId(), g.areaId(), 'a reload resumes the fold');
  clearFloor(g); const ex = obj(g, (o) => o.kind === 'exit'); use(g, ex, 'exit'); assert.equal(g.area, 'overworld'); assert.deepEqual([g.rx, g.ry], [d.destination.rx, d.destination.ry]);
  enter(g, id, mouth.rx, mouth.ry); const c2 = obj(g, (o) => o.wendingFold); assert.equal(c2.state, 'opened'); assert.equal(use(g, c2).ok, false, 'one fold');
  // across many: at most one coffin, on any floor
  let n = 0, floors = new Set(); for (const w of wendings('WC2')) { let k = 0; for (let f = 1; f <= 3; f++) { if (f > 1) { clearFloor(w.g); down(w.g); } const q = w.g.map.objects.filter((o: any) => o.wendingFold); k += q.length; if (q.length) floors.add(f); } assert.ok(k <= 1); if (++n >= 12) break; }
  assert.ok(floors.size >= 2, `coffins on floors ${[...floors]}`);
});
