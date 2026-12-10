// Turning crossings (Tim, 2026-12-09: "there can also be dungeons that slowly turn into treasure annexes as you traverse them";
// docs/treasure-annex-design.md section 8). A rarer annex crossing, pinned per crossing on its first generation (`turningAnnex`),
// never with an annex besides. It starts as an ordinary crossing; as the Wayfarer goes deeper the ground behind her turns in stages,
// and at the far end the shrine wakes behind its coffin door. Presentation and a saved progress count only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, generatePinnedDungeon } from '../src/game.ts';
import { LETHAL_KINDS } from '../src/landscape.ts';
import { TREASURE_ANNEX, TURNING, turningLevel, turningField, turningRoll, planTreasureAnnex, applyTreasureAnnex, annexSite, annexMisses, ensureTreasureAnnexes, treasureAnnexAct } from '../src/treasure-annex.ts';
import { drawTurningGround, turningLanternDraws } from '../src/treasure-annex-render.ts';
import { createLabFixture, scenariosForLab, labTurningReach } from '../src/proving-ground-labs.ts';
import { CLOSE_VIEW_PROPS } from '../src/close-view.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset: () => {} };
const save = (seed) => { const s: any = freshSave(); s.seed = seed; return s; };
const js = (v) => JSON.stringify(v);
const standable = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind) && !t.hole;
function flood(map, x0, y0) {
  const W = map.width, H = map.tiles.length / W, seen = new Uint8Array(W * H), q = [y0 * W + x0]; seen[q[0]] = 1;
  for (let n = 0; n < q.length; n++) { const i = q[n], x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[j] || !standable(map.tiles[j])) continue; seen[j] = 1; q.push(j); } }
  return seen;
}
const near = (map, seen, p) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen[(p.y + dy) * map.width + p.x + dx]);
const pinned = (seed, id, pin: any = { turningAnnex: TURNING.version }) => { const s = save(seed); s.consequences.dungeons[id] = { ...pin }; return { s, map: generatePinnedDungeon(s, id) as any }; };
function turningOf(seed = 'TURN') {
  for (let k = 0; k < 400; k++) { const id = `dungeon:${seed}:g1:${3 + (k % 17)}:${-2 - Math.floor(k / 17)}:dungeon-gate`, { map } = pinned(seed, id); if (map.treasureAnnex?.turning && map.treasureAnnex.lanterns.length) return { seed, id }; }
  throw new Error(`no turning crossing for ${seed}`);
}
function enter(seed, id, s = save(seed)) {
  s.consequences.dungeons[id] ||= { turningAnnex: TURNING.version };
  Object.assign(s.session, { area: 'overworld', rx: 3, ry: -2, x: 16, y: 16 }); Object.assign(s.position, { area: 'overworld', rx: 3, ry: -2, x: 16, y: 16 });
  const g: any = new Game(s, 0); g.installSystems(); s.session.activeDungeonId = id; s.session.dungeonReturn = { rx: 3, ry: -2, x: 16, y: 16 }; g.loadArea('dungeon', false);
  return { s, g, plan: g.map.treasureAnnex };
}
const step = (g, t) => g.update(.016, idle, t);
// the walk from the entry to the threshold, by falling steps from the threshold
function path(g, plan) {
  const F = turningField(g.map), W = F.W, out = []; let i = plan.threshold.y * W + plan.threshold.x;
  while (i >= 0) { out.unshift({ x: i % W, y: (i - i % W) / W, d: F.dist[i] }); if (F.dist[i] === 0) break; const x = i % W, y = (i - x) / W; let next = -1;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + dy) * W + x + dx; if (F.dist[j] === F.dist[i] - 1) { next = j; break; } } i = next; }
  return out;
}

test('the table: rarer than an annex, the stages and their spread are data', () => {
  assert.equal(TURNING.version, 1); assert.equal(TURNING.rate, 1 / 12); assert.ok(TURNING.depthShare > TREASURE_ANNEX.site.depthShare, 'the shrine lies deeper in than an annex\'s');
  assert.deepEqual([...TURNING.stages], [.18, .42, .66]); for (let k = 1; k < TURNING.stages.length; k++) assert.ok(TURNING.stages[k] > TURNING.stages[k - 1]);
  assert.ok(TURNING.shimmer.pool > 0 && TURNING.shimmer.pool <= 32 && TURNING.lanterns <= 8 && TURNING.sigils <= 6, 'bounded');
});

test('pinned on first generation only: deterministic, never with an annex besides, about one in thirty fresh crossings', () => {
  let crossings = 0, turning = 0; const gaps = []; let gap = 0;
  for (let w = 0; w < 8; w++) { const seed = `TR${w}`, a = save(seed), b = save(seed);
    for (let k = 0; k < 90; k++) { const id = `dungeon:${seed}:g1:${k}:${(k * 7) % 31 - 15}:dungeon-gate`, ma: any = generatePinnedDungeon(a, id), mb: any = generatePinnedDungeon(b, id); crossings++; gap++;
      const ha = a.consequences.dungeons[id], hb = b.consequences.dungeons[id]; assert.ok(ha.turningAnnex === 0 || ha.turningAnnex === 1); assert.equal(ha.turningAnnex, hb.turningAnnex);
      assert.equal(js(ma.treasureAnnex || null), js(mb.treasureAnnex || null), 'the same plan');
      assert.ok(!(ha.turningAnnex >= 1 && ha.treasureAnnex >= 1), 'never both');
      if (ha.turningAnnex) { turning++; gaps.push(gap); gap = 0; assert.ok(ma.treasureAnnex?.turning, 'a pinned turning crossing has its plan'); assert.equal(ha.treasureAnnex, 0);
        assert.ok(ma.treasureAnnex.depth >= Math.ceil(ma.treasureAnnex.far * TURNING.depthShare), 'its shrine deep in'); }
      assert.equal(js(generatePinnedDungeon(a, id).treasureAnnex || null), js(ma.treasureAnnex || null), 'the same plan every load'); } }
  const per = crossings / Math.max(1, turning); assert.ok(per > 18 && per < 70, `one turning crossing per ${per.toFixed(1)}`);
  console.log(`# turning crossings: ${turning} in ${crossings} (one per ${per.toFixed(1)})`);
  // a turning crossing holds no annex: the annex's rising chance counts it as one more crossing without
  const s: any = { consequences: { dungeons: { a: { treasureAnnex: 0 }, b: { turningAnnex: 1, treasureAnnex: 0 }, c: { treasureAnnex: 0 } } } }; assert.equal(annexMisses(s), 3);
  assert.equal(turningRoll('X', 'y'), turningRoll('X', 'y'));
});

test('old histories never change: an annex pinned before is never rolled, a crossing from before gains nothing, an annex plan is as it was', () => {
  const id = 'dungeon:OLD:g1:4:-3:dungeon-gate';
  const before = pinned('OLD', id, { treasureAnnex: 0 }); assert.equal(before.s.consequences.dungeons[id].turningAnnex, undefined, 'an r1218 history is never rolled'); assert.equal(before.map.treasureAnnex, undefined);
  const old = save('OLD'); old.consequences.dungeons[id] = { generatorVersion: 2 }; const m: any = generatePinnedDungeon(old, id); assert.equal(old.consequences.dungeons[id].turningAnnex, undefined); assert.equal(m.treasureAnnex, undefined);
  // an annex plan carries no turning fields, and is the one the annex rules always made
  for (let k = 0; k < 60; k++) { const aid = `dungeon:ANX:g1:${k}:-2:dungeon-gate`, { map } = pinned('ANX', aid, { treasureAnnex: 1 }); if (!map.treasureAnnex) continue;
    assert.equal(map.treasureAnnex.turning, undefined); assert.equal(map.treasureAnnex.lanterns, undefined); assert.equal(js(planTreasureAnnex(map, 'ANX', aid)), js(map.treasureAnnex)); }
  // before it turns, a turning crossing is byte for byte the crossing without it
  const { seed, id: tid } = turningOf(), a = pinned(seed, tid), b = pinned(seed, tid, { turningAnnex: 0, treasureAnnex: 0 });
  assert.ok(a.map.treasureAnnex?.turning); assert.equal(js(a.map), js(b.map), 'tiles, objects and creatures as generated');
});

test('it turns only with progress, behind her, never ahead; tiles keep their kinds and walkability; the reach resumes exactly', () => {
  const { seed, id } = turningOf(), { s, g, plan } = enter(seed, id), F = turningField(g.map), walk = path(g, plan), kinds = js(g.map.tiles.map((t) => [t.kind, !!t.blocked]));
  assert.equal(F.dist[Math.round(g.map.entry.y) * F.W + Math.round(g.map.entry.x)], 0); assert.equal(walk[walk.length - 1].d, plan.depth);
  const levels = (reach) => { let max = 0, ahead = 0; for (let i = 0; i < F.dist.length; i++) { const L = turningLevel(F.dist[i], i, reach, plan.depth, plan.salt); max = Math.max(max, L); if (L && F.dist[i] >= reach) ahead++; } return { max, ahead }; };
  let t = 1000, was = 0, seen = new Set();
  for (const p of walk) { if (Math.max(Math.abs(p.x - plan.threshold.x), Math.abs(p.y - plan.threshold.y)) <= TREASURE_ANNEX.trigger.reach) break;
    g.player.x = p.x; g.player.y = p.y; step(g, (t += 16)); const reach = annexSite(s, id).reach ?? 0;
    assert.ok(reach >= was, 'never falls back'); assert.equal(reach, p.d, 'her deepest step'); was = reach;
    const { max, ahead } = levels(reach); assert.equal(ahead, 0, 'nothing ahead of her turns'); seen.add(max);
    assert.equal(annexSite(s, id).stage, 'sealed', 'the shrine sleeps until its threshold'); }
  assert.ok(seen.has(0) && seen.has(1) && seen.has(2) && seen.has(3), `every stage in turn (${[...seen]})`);
  assert.equal(js(g.map.tiles.map((t) => [t.kind, !!t.blocked])), kinds, 'no tile changes kind or walkability while it turns');
  // walking back undoes nothing
  const deepest = annexSite(s, id).reach; g.player.x = walk[1].x; g.player.y = walk[1].y; step(g, (t += 16)); assert.equal(annexSite(s, id).reach, deepest);
  // the save keeps it (additive, schema 14), and a reload shows the same turned ground
  g.sync(); const back = migrateSave(JSON.parse(js(s))); assert.equal(back.version, 14); assert.equal(back.treasureAnnexes.sites[id].reach, deepest);
  const g2: any = new Game(back, 9000); assert.ok(g2.map.treasureAnnex?.turning); const F2 = turningField(g2.map);
  for (let i = 0; i < F.dist.length; i++) assert.equal(turningLevel(F2.dist[i], i, deepest, plan.depth, plan.salt), turningLevel(F.dist[i], i, deepest, plan.depth, plan.salt));
  const bad = migrateSave({ ...JSON.parse(js(s)), treasureAnnexes: { v: 1, sites: { [id]: { stage: 'sealed', lit: [], reach: 'x' }, b: { stage: 'open', lit: [], reach: 7.6, keep: 1 } } } });
  assert.equal(bad.treasureAnnexes.sites[id].reach, undefined); assert.equal(bad.treasureAnnexes.sites.b.reach, 7); assert.equal(bad.treasureAnnexes.sites.b.keep, 1);
  const f = freshSave(); assert.deepEqual(f.treasureAnnexes, { v: 1, sites: {} });
});

test('at the far end the shrine wakes behind its coffin door; what it keeps is given once, through a death and a reload', () => {
  const { seed, id } = turningOf(), { s, g, plan } = enter(seed, id), walk = path(g, plan);
  let t = 1000; for (const p of walk) { g.player.x = p.x; g.player.y = p.y; step(g, (t += 16)); }
  assert.notEqual(annexSite(s, id).stage, 'sealed'); assert.equal(g.message, TURNING.wake); // its own line (Tim, 2026-12-10; was TREASURE_ANNEX.messages.wake)
  assert.equal(g.map.tiles[plan.door.y * g.map.width + plan.door.x].kind, 'annexArch');
  if (plan.type === 'lamps') { for (const q of plan.lamps.slice().sort((a, b) => a.order - b.order)) { const o = g.map.objects.find((p) => p.id === q.id); g.player.x = q.x; g.player.y = q.y; treasureAnnexAct(g, o, 'light', () => true); } }
  const altar = g.map.objects.find((o) => o.kind === 'annexAltar'), pack = s.inventory.length, passives = js(s.reliquary || null);
  g.player.x = plan.altar.x; g.player.y = plan.altar.y; const first = g.interact('open', altar.id); assert.ok(first?.ok, first?.message);
  assert.equal(annexSite(s, id).stage, 'claimed'); const gotItem = s.inventory.length === pack + 1; assert.ok(gotItem || js(s.reliquary || null) !== passives, 'something given');
  const again = g.interact('open', altar.id); assert.equal(s.inventory.length, gotItem ? pack + 1 : pack, 'not twice'); assert.match(String(again?.message), /bare/);
  const s2 = migrateSave(JSON.parse(js(s))), g2: any = new Game(s2, 0), a2 = g2.map.objects.find((o) => o.kind === 'annexAltar'); assert.equal(a2.state, 'claimed');
  g2.interact('open', a2.id); assert.equal(s2.inventory.length, s.inventory.length, 'a reload never pays again');
  assert.equal(s.narrative.journal.filter((j) => j.recordId === `treasure-annex:${id}`).length, 1);
});

test('solver: every turning crossing is walkable on base movement, its lanterns and sigils on walked ground, nothing cut off', () => {
  const tiers = [0, 30, 90, 200, 400, 800]; let plans = 0;
  for (let k = 0; k < 480; k++) {
    const seed = `TS${k % 19}`, id = `dungeon:${seed}:g1:${(k * 13) % 97 - 48}:${(k * 29) % 89 - 44}:dungeon-gate`, s = save(seed);
    s.perception.aperture = tiers[k % tiers.length]; s.consequences.dungeons[id] = { turningAnnex: TURNING.version };
    const map: any = generatePinnedDungeon(s, id), plan = map?.treasureAnnex; if (!plan) continue; plans++; assert.ok(plan.turning);
    const ex = Math.round(map.entry.x), ey = Math.round(map.entry.y), before = flood(map, ex, ey), W = map.width;
    assert.ok(before[plan.threshold.y * W + plan.threshold.x], `${id}: threshold reachable as generated`);
    const taken = new Set((map.objects || []).map((o) => Math.round(o.y) * W + Math.round(o.x)));
    for (const q of [...plan.lanterns, ...plan.sigils]) { assert.ok(before[q.y * W + q.x], `${id}: dressing on walked ground`); assert.ok(!taken.has(q.y * W + q.x), `${id}: nothing stands there`); }
    const site = { stage: plan.type === 'lamps' ? 'woken' : 'open', lit: [] }; applyTreasureAnnex(map, plan, site);
    if (plan.type === 'lamps') { let from = flood(map, ex, ey); for (const q of plan.lamps) assert.ok(from[q.y * W + q.x], `${id}: lamp`); site.stage = 'open'; applyTreasureAnnex(map, plan, site); }
    const from = flood(map, ex, ey); for (let i = 0; i < before.length; i++) if (before[i]) assert.equal(from[i], 1, `${id}: tile ${i} cut off`);
    assert.ok(near(map, from, plan.altar), `${id}: altar`); assert.ok(flood(map, plan.altar.x, plan.altar.y)[ey * W + ex] || near(map, flood(map, plan.threshold.x, plan.threshold.y), map.entry), `${id}: the way back`);
  }
  assert.ok(plans >= 150, `${plans} turning crossings`);
});

test('drawn bounded: the tiles in view only, a fixed shimmer pool (none under reduced motion), the lanterns a reused list', () => {
  const { seed, id } = turningOf(), { s, g, plan } = enter(seed, id), walk = path(g, plan);
  let t = 1000; for (const p of walk.slice(0, Math.floor(walk.length * .8))) { g.player.x = p.x; g.player.y = p.y; step(g, (t += 16)); }
  assert.ok(g.annexShimmer && g.annexShimmer.at.length === TURNING.shimmer.pool * 3, 'a fixed shimmer pool');
  const calls = { fillRect: 0, strokeRect: 0 }, ctx: any = new Proxy({}, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && k in calls ? () => { calls[k]++; } : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  const p = g.player, l = p.x - 6, r = p.x + 6, top = p.y - 9, b = p.y + 9, inView = 12 * 18;
  g.map._dungeonRevealMode = 'full';
  const drawn = drawTurningGround(ctx, g, 32, t + 100, l, top, r, b, false); assert.ok(drawn > 0 && drawn <= inView, `${drawn} tiles drawn`);
  assert.ok(calls.fillRect <= inView * 12 + TURNING.shimmer.pool * 4, `bounded marks (${calls.fillRect})`);
  calls.fillRect = 0; drawTurningGround(ctx, g, 32, t + 100, l, top, r, b, true); const quiet = calls.fillRect; calls.fillRect = 0; drawTurningGround(ctx, g, 32, t + 100, l, top, r, b, false);
  assert.ok(calls.fillRect >= quiet, 'reduced motion draws no shimmer'); calls.fillRect = 0; drawTurningGround(ctx, g, 32, t + 100 + TURNING.shimmer.ms * 2, l, top, r, b, true); assert.equal(calls.fillRect, quiet, 'and the same turned ground');
  const lamps = turningLanternDraws(ctx, g, 32, t), again = turningLanternDraws(ctx, g, 32, t + 16); assert.strictEqual(lamps, again, 'the same list'); assert.ok(lamps.length <= TURNING.lanterns);
  for (const d of lamps) { assert.equal(d.object.kind, 'annexTurnLamp'); assert.equal(g.map.objects.includes(d.object), false, 'never a map object'); }
  assert.equal(CLOSE_VIEW_PROPS.objects.annexTurnLamp, 'annexLamp', 'Close View stands them up as the lamp model');
  // nothing to draw before she has gone in, or outside its crossing
  const fresh = enter(seed, id); assert.equal(drawTurningGround(ctx, fresh.g, 32, 0, 0, 0, 99, 99, false), 0); assert.equal(turningLanternDraws(ctx, fresh.g, 32, 0).length, 0);
  assert.equal(s.treasureAnnexes.sites[id].reach > 0, true);
});

test('Proving Ground: the Treasure Annex Lab holds a turning crossing at each stage (scratch saves, the production crossing)', () => {
  const ids = scenariosForLab('treasure-annex').map((q) => q.id); for (const sid of ['turning-start', 'turning-flecks', 'turning-seams', 'turning-gold', 'turning-close-view']) assert.ok(ids.includes(sid), sid);
  let last = -1;
  for (const [k, sid] of ['turning-start', 'turning-flecks', 'turning-seams', 'turning-gold'].entries()) {
    const f = createLabFixture({ lab: 'treasure-annex', scenario: sid }), plan = f.game.map.treasureAnnex, F = turningField(f.game.map);
    assert.equal(f.save.name, 'Proving Ground Wayfarer'); assert.ok(plan?.turning); assert.equal(f.game.areaId(), f.diagnostics.annex.id);
    const reach = f.save.treasureAnnexes.sites[f.diagnostics.annex.id]?.reach ?? 0; assert.equal(reach, labTurningReach(plan, k)); assert.ok(reach > last || k === 0); last = reach;
    const i = Math.round(f.game.player.y) * F.W + Math.round(f.game.player.x); assert.equal(F.dist[i], reach, 'she stands at her reach');
    let max = 0; for (let j = 0; j < F.dist.length; j++) max = Math.max(max, turningLevel(F.dist[j], j, reach, plan.depth, plan.salt)); assert.equal(max, k, `stage ${k} shown`);
    assert.equal(f.save.treasureAnnexes.sites[f.diagnostics.annex.id]?.stage ?? 'sealed', 'sealed');
  }
  const cv = createLabFixture({ lab: 'treasure-annex', scenario: 'turning-close-view' }); assert.equal(cv.save.closeView, true);
  createLabFixture({ lab: 'treasure-annex', scenario: 'turning-start' });
  assert.ok(ensureTreasureAnnexes(save('Q')));
});
