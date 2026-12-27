// The Hollow Grove inside the fallen Wandering Belfry (Tim, 2026-12-27: "when it dies, you can enter it ... like the turtle ...
// a tree dungeon with three layers ... higher incidence of those ghosts ... a chance that there's another boss ... the boss will
// open a treasure annex, so you can walk through and go and get the Divine Viscera"). The hulk is a save record laid over its
// section (as the turtle's shell); its three tiers are Grove Ascents laid from their ids alone; the keeper's fall opens the Heartwood
// Shrine, whose altar pays Divine Viscera once per kill.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, generatePinnedDungeon } from '../src/game.ts';
import { exitsOpen } from '../src/keeps.ts';
import { coherenceCore, joinsCore } from '../src/landscape.ts';
import { groveSurfaces, groveReach, groveAscentRoute } from '../src/grove-ascent.ts';
import { deepSpecialRow } from '../src/the-deep.ts';
import { BELFRY_GROVE, groveBase, groveFloorId, groveShrineId, grovePlan, generateBelfryGroveFloor, generateBelfryShrine, generateBelfryGroveAnnex, hulkCells, isBelfryGroveId, parseBelfryGroveId, ensureBelfryGroves } from '../src/belfry-grove.ts';

const SEED = 'TIM1';
const js = (v) => JSON.stringify(v);
const visit = (rx, ry, save = null) => { const s = save || freshSave(); if (!save) s.seed = SEED; const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const slay = (g, x = 8, y = 9) => { const c = g.save.worldBeasts.belfry.cycle; g.save.worldBeasts.belfry.active = { rx: g.rx, ry: g.ry, tries: 0 };
  const b = g.createEnemyFromSpawn({ id: `world-beast:belfry:${c}`, kind: 'belfry', x, y, boss: true, worldBeast: 'belfry', traits: [] }); g.enemies.push(b); b.hp = 0; b.dead = true; g.defeatEnemy(b); return b; };
const reload = (g) => { const s = migrateSave(JSON.parse(JSON.stringify(g.save))); const g2 = new Game(s, 0); return g2; };
const hulkOf = (g) => g.map.objects.find((o) => o.kind === 'belfryHulk');
const gateOf = (g) => g.map.objects.find((o) => o.groveGate);
const way = (g, kind) => g.map.objects.find((o) => o.groveWay === kind || (kind === 'next' && (o.groveWay === 'on' || o.groveWay === 'shrine')));
const fellBosses = (g) => { for (const e of [...g.enemies]) if (e.boss && !e.dead) { e.hp = 0; e.dead = true; g.defeatEnemy(e); } };
const go = (g, o) => { g.player.x = o.x; g.player.y = o.y; return g.interact('enter', o.id); };
// the solver: on the grove's own surfaces (a step to an edge neighbour within one level, its route pass's own steps), from where she arrives
function reachOf(m) { const S = groveSurfaces(m), A = m.groveAscent, seen = groveReach(m, [S.at(A.start.x, A.start.y, A.start.level)], S, null, A.solve || null); return (x, y, l) => { const k = S.at(x, y, l); return k != null && !!seen[k]; }; }
const lv = (m, x, y) => Number(m.tiles[y * 32 + x]?.elev) || 0;

test('the Belfry slain on the overworld: its hulk rests where it fell, recorded in the save; the door enters tier 1; the section holds together', () => {
  const g = visit(3, 4), before = exitsOpen(g.map); slay(g);
  const S = g.save.belfryGroves; assert.equal(S.list.length, 1); const r = S.list[0];
  assert.deepEqual({ id: r.id, v: r.v, cycle: r.cycle, rx: r.rx, ry: r.ry, base: r.base, paid: r.paid }, { id: 'belfry-hulk-0', v: BELFRY_GROVE.version, cycle: 0, rx: 3, ry: 4, base: groveBase(SEED, 0, 3, 4), paid: 0 });
  const hulk = hulkOf(g), gate = gateOf(g); assert.ok(hulk && gate); assert.equal(gate.x, r.x); assert.equal(gate.y, r.y + 1); assert.equal(gate.dungeonId, groveFloorId(r.base, 1));
  for (const c of hulkCells(r.x, r.y)) assert.ok(g.map.tiles[c.y * 32 + c.x].blocked, 'walked around');
  const after = exitsOpen(g.map); before.forEach((o, i) => assert.ok(!o || after[i], `exit ${i} still open`));
  assert.ok(joinsCore(g.map, gate, coherenceCore(g.map)), 'the door joins the plaza');
  assert.equal(g.save.worldBeasts.belfry.slain, 1, 'the fall paid as before');
  g.player.x = gate.x; g.player.y = gate.y; assert.equal(g.nearestObject()?.id, gate.id); assert.ok(g.interact('enter', gate.id).ok);
  assert.equal(g.areaId(), groveFloorId(r.base, 1)); assert.ok(isBelfryGroveId(g.areaId())); assert.equal(g.map.belfryGrove.floor, 1); assert.ok(g.map.groveAscent, 'a grove of great trunks');
  const out = g.map.objects.find((o) => o.groveExit); g.player.x = out.x; g.player.y = out.y; assert.ok(g.interact('exit', out.id).ok);
  assert.deepEqual([g.area, g.rx, g.ry, g.player.x, g.player.y], ['overworld', 3, 4, gate.x, gate.y], 'back at the door');
  const g2 = reload(g); assert.equal(g2.map.objects.filter((o) => o.kind === 'belfryHulk').length, 1, 'the hulk after a reload, laid once');
  assert.equal(js(g2.map.tiles.map((t) => [t.kind, !!t.blocked])), js(g.map.tiles.map((t) => [t.kind, !!t.blocked])));
});

test('no hulk for kills before this release; a section with no hulk is byte-identical; a kill elsewhere changes nothing here', () => {
  const old = freshSave(); old.seed = SEED; delete old.belfryGroves; old.worldBeasts.belfry.slain = 2; old.worldBeasts.belfry.cycle = 2;
  const m = migrateSave(JSON.parse(JSON.stringify(old))); assert.deepEqual(m.belfryGroves.list, [], 'past kills leave no hulk'); assert.equal(m.belfryGroves.version, BELFRY_GROVE.version);
  const kept = ensureBelfryGroves({ belfryGroves: { list: [{ cycle: 1, rx: 1, ry: 2, x: 9, y: 9, base: 'b', extra: 7 }, { bad: 1 }], faded: [], mine: 'x' } });
  assert.equal(kept.mine, 'x', 'unknown fields kept'); assert.equal(kept.list.length, 1); assert.equal(kept.list[0].extra, 7); assert.equal(kept.list[0].id, 'belfry-hulk-1');
  for (const [rx, ry] of [[3, 4], [-7, 2], [10, 0]]) {
    const a = visit(rx, ry, (() => { const s = freshSave(); s.seed = SEED; delete s.belfryGroves; return s; })()), b = visit(rx, ry);
    const c = visit(rx, ry, (() => { const s = freshSave(); s.seed = SEED; s.belfryGroves.list.push({ id: 'belfry-hulk-9', v: 1, cycle: 9, rx: rx + 1, ry, x: 8, y: 9, base: groveBase(SEED, 9, rx + 1, ry), paid: 0 }); return s; })());
    const shape = (g) => js({ tiles: g.map.tiles, objects: g.map.objects, enemies: g.enemies.map((e) => [e.id, e.kind, e.x, e.y]) });
    assert.equal(shape(b), shape(a), `${rx},${ry}: as before`); assert.equal(shape(c), shape(a), `${rx},${ry}: a hulk elsewhere changes nothing`);
  }
});

test('the boss-chance table: half the groves hold a guest world boss, on tier 1 or 2, one of the four, drawn evenly; the last tier always goes down', () => {
  const G = BELFRY_GROVE, rows = new Map(), floors = new Map(); let guests = 0, n = 0;
  assert.deepEqual(G.guest.rows.map((r) => r.row), ['ashenMoth', 'voidWalker', 'astralWorm', 'psychicCrystal']);
  for (const r of G.guest.rows) assert.ok(deepSpecialRow(r.row), `${r.row}: a lair beast of the Deep`); assert.ok(deepSpecialRow(G.keeper.row));
  for (const seed of ['TIM1', 'A7', 'ZQ3', 'KX9']) for (let cycle = 0; cycle < 500; cycle++) { const base = groveBase(seed, cycle, cycle % 13 - 6, cycle % 7 - 3), p = grovePlan(seed, base); n++;
    assert.equal(js(grovePlan(seed, base)), js(p), 'the same every time'); assert.equal(p.dirs.length, G.floors); assert.equal(p.dirs[G.floors - 1], 'descent');
    if (p.guest) { guests++; rows.set(p.guest.row, (rows.get(p.guest.row) || 0) + 1); floors.set(p.guest.floor, (floors.get(p.guest.floor) || 0) + 1); assert.ok(G.guest.floors.includes(p.guest.floor)); } }
  assert.ok(Math.abs(guests / n - G.guest.chance) < .04, `guest share ${guests / n}`);
  for (const r of G.guest.rows) assert.ok(Math.abs(rows.get(r.row) / guests - .25) < .05, `${r.row}: ${rows.get(r.row)} of ${guests}`);
  for (const f of G.guest.floors) assert.ok(floors.get(f) / guests > .4, `tier ${f}: ${floors.get(f)}`);
});

test('every tier is deterministic and solvable on foot: the warden, the way on, the guest, the keeper and the shrine door are all reached from where she arrives', () => {
  const G = BELFRY_GROVE; let maps = 0, guests = 0;
  for (const seed of ['TIM1', 'A7', 'ZQ3', 'KX9', 'Q2', 'M8']) for (let cycle = 0; cycle < 4; cycle++) {
    const base = groveBase(seed, cycle, cycle * 3 - 4, 5 - cycle), plan = grovePlan(seed, base);
    for (let f = 1; f <= G.floors; f++) { const id = groveFloorId(base, f), m = generateBelfryGroveFloor(seed, id); assert.ok(m, `${id}: laid`); maps++;
      if (cycle < 2) assert.equal(js(generateBelfryGroveFloor(seed, id)), js(m), `${id}: the same every visit`);
      const B = m.belfryGrove, A = m.groveAscent, reach = reachOf(m); assert.equal(B.floor, f); assert.equal(B.dir, plan.dirs[f - 1]); assert.equal(A.dir, plan.dirs[f - 1]); assert.equal(m.id, id);
      assert.ok(groveAscentRoute(m), `${id}: the climb is proved`);
      assert.equal(A.look, G.grove.looks[f - 1], 'its tier\'s look'); assert.ok(G.grove.routes[f - 1].includes(A.routeFrom ?? A.route) || A.routeMissed, 'its tier\'s route');
      const warden = m.enemySpawns.find((q) => q.groveWarden); assert.ok(reach(warden.x, warden.y, lv(m, warden.x, warden.y)) || reach(warden.x, warden.y, A.goal.level), `${id}: the warden is reached`);
      if (f < G.floors) { assert.ok(B.stair && reach(B.stair.x, B.stair.y, B.stair.level), `${id}: the way on is reached`); assert.equal(B.shrineDoor, null); }
      else { assert.equal(B.dir, 'descent'); assert.equal(warden.kind, deepSpecialRow(G.keeper.row).beast, 'the keeper'); assert.equal(warden.deepLair, G.keeper.row); assert.ok(B.shrineDoor && reach(B.shrineDoor.x, B.shrineDoor.y, 0), `${id}: the shrine door is reached`); }
      const back = m.objects.find((o) => o.groveWay === 'back'), exit = m.objects.find((o) => o.groveExit);
      if (f === 1) { assert.ok(exit && !back, 'tier 1 lets out to the world'); } else { assert.ok(back && !exit); assert.equal(back.toId, groveFloorId(base, f - 1)); }
      const guest = m.enemySpawns.find((q) => q.groveGuest);
      if (plan.guest?.floor === f) { guests++; assert.ok(guest, `${id}: its guest`); assert.equal(guest.deepLair, plan.guest.row); assert.ok(guest.boss); assert.ok(reach(guest.x, guest.y, 0), `${id}: the guest is reached`); } else assert.ok(!guest);
      const wisps = m.enemySpawns.filter((q) => q.kind === 'gloomwisp'), C = G.wisps.count[f - 1]; assert.ok(wisps.length >= C[0] && wisps.length <= C[1], `${id}: ${wisps.length} wisps`);
      for (const w of wisps) assert.ok(!m.tiles[w.y * 32 + w.x].blocked && !(lv(m, w.x, w.y) > 0), 'on the glade floor');
      assert.ok(m.enemySpawns.length <= 20, `${id}: bounded (${m.enemySpawns.length})`); } }
  assert.equal(maps, 72); assert.ok(guests >= 4, `guests seen: ${guests}`);
  const a = generateBelfryGroveFloor(SEED, groveFloorId(groveBase(SEED, 0, 3, 4), 1)), b = generateBelfryGroveFloor(SEED, groveFloorId(groveBase(SEED, 1, 3, 4), 1));
  assert.notEqual(js(a.tiles), js(b.tiles), 'another kill, another grove');
  const sh = generateBelfryShrine(SEED, groveShrineId(groveBase(SEED, 0, 3, 4))); assert.equal(js(generateBelfryShrine(SEED, groveShrineId(groveBase(SEED, 0, 3, 4)))), js(sh));
  assert.deepEqual(parseBelfryGroveId(sh.id), { base: groveBase(SEED, 0, 3, 4), seed: SEED, cycle: 0, rx: 3, ry: 4, floor: 0, shrine: true, annex: false });
});

test('three tiers in turn: each warden opens the way on; the keeper opens the treasure annex; its Divine Viscera pays once and survives a reload', () => {
  const g = visit(3, 4); slay(g); const r = g.save.belfryGroves.list[0], plan = grovePlan(SEED, r.base); go(g, gateOf(g));
  for (let f = 1; f <= BELFRY_GROVE.floors; f++) {
    assert.equal(g.areaId(), groveFloorId(r.base, f)); assert.equal(g.map.belfryGrove.floor, f);
    assert.ok(!way(g, 'next'), `tier ${f}: shut while its guardians stand`);
    if (f > 1) assert.ok(g.enemies.filter((e) => !e.dead && !e.deepLair && e.groveScaled).length > 0, 'foes harder by tier');
    const wisps = g.enemies.filter((e) => e.kind === 'gloomwisp' && !e.dead); assert.ok(wisps.length >= BELFRY_GROVE.wisps.count[f - 1][0], `tier ${f}: the ghosts are here`);
    if (f === BELFRY_GROVE.floors) { const k = g.enemies.find((e) => e.deepLair === BELFRY_GROVE.keeper.row); assert.ok(k && k.boss, 'the keeper'); }
    fellBosses(g); const w = way(g, 'next'); assert.ok(w, `tier ${f}: the way opens`);
    if (f < BELFRY_GROVE.floors) { assert.equal(w.groveWay, 'on'); assert.equal(w.up, plan.dirs[f - 1] === 'ascent'); assert.match(g.defeatNotice.title, new RegExp(`TIER ${f + 1}`)); }
    else { assert.equal(w.groveWay, 'shrine'); assert.match(g.defeatNotice.title, /HEARTWOOD SHRINE/); assert.ok(g.save.narrative.journal.some((j) => j.text === BELFRY_GROVE.text.open), 'journalled'); }
    // exact resume: the cleared tier reloads with its way open, and only one
    const g2 = reload(g); assert.equal(g2.areaId(), g.areaId()); assert.equal(g2.map.objects.filter((o) => o.groveWay === w.groveWay).length, 1, 'the way after a reload');
    assert.ok(go(g, w).ok);
  }
  assert.equal(g.areaId(), groveShrineId(r.base)); assert.ok(g.map.arena && g.map.belfryGrove.shrine);
  assert.ok(g.map.tiles.some((t) => t.annex === BELFRY_GROVE.shrine.style) && g.map.tiles.some((t) => t.kind === 'stranglerFig'), 'annex stone and roots');
  const altar = way(g, 'altar'), v0 = Number(g.save.skylands?.viscera) || 0; g.player.x = altar.x; g.player.y = altar.y + 1;
  const pay = g.interact('open', altar.id); assert.ok(pay.ok && pay.viscera === BELFRY_GROVE.shrine.viscera); assert.equal(g.save.skylands.viscera - v0, BELFRY_GROVE.shrine.viscera);
  assert.equal(g.save.belfryGroves.list[0].paid, BELFRY_GROVE.shrine.viscera); assert.equal(altar.state, 'claimed');
  g.interact('open', altar.id); assert.equal(g.save.skylands.viscera - v0, BELFRY_GROVE.shrine.viscera, 'never twice');
  const g2 = reload(g); assert.equal(g2.areaId(), groveShrineId(r.base)); const a2 = way(g2, 'altar'); assert.equal(a2.state, 'claimed', 'bare after a reload');
  g2.player.x = a2.x; g2.player.y = a2.y + 1; g2.interact('open', a2.id); assert.equal(g2.save.skylands.viscera - v0, BELFRY_GROVE.shrine.viscera, 'nor after a reload');
  // the way back: to the root hollow, beside the shrine door; then back up through the tiers, each beside its way on
  assert.ok(go(g2, way(g2, 'back')).ok); assert.equal(g2.areaId(), groveFloorId(r.base, 3)); const d = way(g2, 'shrine'); assert.ok(Math.hypot(g2.player.x - d.x, g2.player.y - d.y) < 1.6, 'beside the shrine door');
  assert.ok(go(g2, way(g2, 'back')).ok); assert.equal(g2.areaId(), groveFloorId(r.base, 2)); const on = way(g2, 'on'); assert.ok(Math.hypot(g2.player.x - on.x, g2.player.y - on.y) < 1.6, 'beside the way on');
  assert.equal(lv(g2.map, Math.round(g2.player.x), Math.round(g2.player.y)), lv(g2.map, on.x, on.y), 'at its height');
});

test("one hulk at a time: the next Belfry's fall fades the old grove and drops its tiers; the next visit there says so once", () => {
  const s = freshSave(); s.seed = SEED; const g = new Game(s, 0);
  g.rx = 3; g.ry = 4; g.loadArea('overworld', false); slay(g); const first = g.save.belfryGroves.list[0]; go(g, gateOf(g)); const out = g.map.objects.find((o) => o.groveExit); g.player.x = out.x; g.player.y = out.y; g.interact('exit', out.id);
  assert.ok(g.save.consequences.dungeons[groveFloorId(first.base, 1)], 'tier 1 has a history');
  g.rx = 4; g.ry = 4; g.loadArea('overworld', false); slay(g);
  assert.equal(g.save.belfryGroves.list.length, 1); assert.equal(g.save.belfryGroves.list[0].rx, 4); assert.ok(hulkOf(g));
  assert.ok(!Object.keys(g.save.consequences.dungeons).some((k) => k.startsWith(`${first.base}:`)), 'its histories gone'); assert.ok(!Object.keys(g.save.session.areas).some((k) => k.startsWith(`${first.base}:`)), 'and its snapshots');
  g.rx = 3; g.ry = 4; g.loadArea('overworld'); assert.equal(g.message, BELFRY_GROVE.text.fade); assert.ok(!hulkOf(g));
  g.message = ''; g.loadArea('overworld'); assert.notEqual(g.message, BELFRY_GROVE.text.fade, 'told once');
});

test('an Unseen Crossing opened inside a tier leads to more growth: a grove of its own, haunted, and its way out goes back to the tier', () => {
  const g = visit(3, 4); slay(g); const r = g.save.belfryGroves.list[0]; go(g, gateOf(g)); const tier = g.areaId();
  const id = `${tier}:aperture-annex`; assert.ok(isBelfryGroveId(id)); assert.equal(parseBelfryGroveId(id).annex, true);
  const m = generateBelfryGroveAnnex(SEED, id); assert.ok(m && m.groveAscent && groveAscentRoute(m), 'a proved grove'); assert.equal(js(generateBelfryGroveAnnex(SEED, id)), js(m), 'the same every visit');
  assert.equal(m.groveAscent.look, BELFRY_GROVE.annex.look); assert.ok(m.enemySpawns.filter((q) => q.kind === 'gloomwisp').length >= BELFRY_GROVE.wisps.count[0][0], 'haunted');
  // through the game's own annex rules: in, and the way out back to the tier where she stood
  g.snapshotArea(); g.save.session.veilReturn = { id: tier, x: g.player.x, y: g.player.y }; g.save.session.activeDungeonId = id; g.loadArea('dungeon', false);
  assert.equal(g.areaId(), id); assert.ok(g.map.groveAscent && g.map.belfryGrove.annex); assert.equal(g.map.name, BELFRY_GROVE.annex.name);
  assert.equal(js(generatePinnedDungeon(g.save, id).tiles), js(m.tiles), 'the game lays the same grove');
  const out = g.map.objects.find((o) => o.kind === 'exit'); g.player.x = out.x; g.player.y = out.y; assert.ok(g.interact('exit', out.id).ok); assert.equal(g.areaId(), tier);
  assert.ok(r.base && !generateBelfryShrine(SEED, `${groveShrineId(r.base)}:aperture-annex`), 'the shrine opens no crossing of its own');
});
