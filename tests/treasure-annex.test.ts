// Treasure annexes (docs/treasure-annex-design.md): a shrine behind a crossing's wall, pinned per crossing on its first generation,
// laid over solid wall only, woken once at its threshold, walked by one of three approaches and paying its treasure once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, generatePinnedDungeon } from '../src/game.ts';
import { LETHAL_KINDS } from '../src/landscape.ts';
import { weaponKey, toolKey } from '../src/items.ts';
import { ownedV0 } from '../src/progression.ts';
import {
  TREASURE_ANNEX, ANNEX_TREASURE, INSCRIPTIONS, BLOOM, ANNEX_KINDS, annexChance, annexMisses, annexEligible, planTreasureAnnex, applyTreasureAnnex,
  chooseAnnexTreasure, ensureTreasureAnnexes, annexSite, treasureAnnexTick,
} from '../src/treasure-annex.ts';
import { drawAnnexTile, drawAnnexBloom, drawAnnexLamp, drawAnnexAltar, ANNEX_PAINT } from '../src/treasure-annex-render.ts';
import { ATLAS_TILE_COLORS } from '../src/atlas-colors.ts';
import { createLabFixture, scenariosForLab, LABORATORIES } from '../src/proving-ground-labs.ts';
import { CLOSE_VIEW_HOOKS } from '../src/close-view.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset: () => {} };
const save = (seed) => { const s: any = freshSave(); s.seed = seed; return s; };
const js = (v) => JSON.stringify(v);
const standable = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind) && !t.hole;
const flood = (map, from) => { const W = map.width, H = map.tiles.length / W, seen = new Set([from.y * W + from.x]), q = [from];
  for (let n = 0; n < q.length; n++) { const p = q[n]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = p.x + dx, y = p.y + dy, i = y * W + x; if (x < 0 || y < 0 || x >= W || y >= H || seen.has(i) || !standable(map.tiles[i])) continue; seen.add(i); q.push({ x, y }); } }
  return seen; };
const near = (map, seen, p) => { const W = map.width; for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (seen.has((p.y + dy) * W + p.x + dx)) return true; return false; };
// A crossing pinned to hold an annex (as the lab does: the pin set before its first generation, so the roll is skipped).
const pinned = (seed, id) => { const s = save(seed); s.consequences.dungeons[id] = { treasureAnnex: TREASURE_ANNEX.version }; return { s, map: generatePinnedDungeon(s, id) }; };
function annexOf(type, seed = 'ANNEX') {
  for (let k = 0; k < 400; k++) { const id = `dungeon:${seed}:g1:${3 + (k % 17)}:${-2 - Math.floor(k / 17)}:dungeon-gate`, { map } = pinned(seed, id); if (map.treasureAnnex?.type === type) return { seed, id }; }
  throw new Error(`no ${type} annex for ${seed}`);
}
function enter(seed, id, edit = (s) => {}) {
  const s = save(seed); s.consequences.dungeons[id] = { treasureAnnex: TREASURE_ANNEX.version }; edit(s);
  Object.assign(s.session, { area: 'overworld', rx: 3, ry: -2, x: 16, y: 16 }); Object.assign(s.position, { area: 'overworld', rx: 3, ry: -2, x: 16, y: 16 });
  const g = new Game(s, 0); g.installSystems(); s.session.activeDungeonId = id; s.session.dungeonReturn = { rx: 3, ry: -2, x: 16, y: 16 }; g.loadArea('dungeon', false);
  return { s, g, plan: g.map.treasureAnnex };
}
const at = (g, p) => { g.player.x = p.x; g.player.y = p.y; };
const step = (g, t) => g.update(.016, idle, t);
// The solver: base movement (4-way walking, nothing lethal) from the entry, over the map as it stands.
function solve(map, plan) {
  const from = flood(map, map.entry);
  return { threshold: from.has(plan.threshold.y * map.width + plan.threshold.x), altar: near(map, from, plan.altar), lamps: plan.lamps.every((q) => from.has(q.y * map.width + q.x)), from };
}

test('the table: rates, approaches, styles and the treasure are data; inscriptions are short', () => {
  assert.equal(TREASURE_ANNEX.version, 1);
  assert.deepEqual(Object.keys(TREASURE_ANNEX.types), ['lamps', 'walkway', 'maze']);
  assert.deepEqual({ ...TREASURE_ANNEX.rate }, { base: .05, step: .025, cap: .4 });
  assert.equal(annexChance(0), .05); assert.ok(Math.abs(annexChance(4) - .15) < 1e-9); assert.equal(annexChance(1000), .4);
  assert.deepEqual([...TREASURE_ANNEX.styles], ['ember', 'verdigris', 'moonstone']);
  for (const w of INSCRIPTIONS) assert.ok(w.length <= 80 && w.split('\n').length <= 2, w); // one or two lines
  assert.equal(INSCRIPTIONS.length, new Set(INSCRIPTIONS).size);
  for (const k of ANNEX_KINDS) assert.match(ATLAS_TILE_COLORS[k] || '', /^#[0-9a-f]{6}$/, `${k} has its own Atlas colour`);
  for (const f of ANNEX_TREASURE.forms) assert.ok(!['drivers-whip', 'benders-gourd', 'moonbeam', 'plague-mines', 'nunchaku', 'sky-hammer'].includes(f.key), 'the one-time world finds keep their own finds');
  // the mean gap measured from the rule (rolls only; a crossing with no room is a miss as well, so play sees a little longer)
  let mean = 0; for (let fit of [1]) { let surv = 1, e = 0; for (let n = 0; n < 200; n++) { const p = annexChance(n) * fit; e += surv * p * (n + 1); surv *= 1 - p; } mean = e; }
  assert.ok(mean > 5 && mean < 9, `about one in ${mean.toFixed(1)} eligible crossings`);
});

test('selection is pinned once per crossing on its first generation, deterministic per seed, and never on a crossing generated before', () => {
  for (const seed of ['TA1', 'TA2', 'TA3']) {
    const a = save(seed), b = save(seed), pins = [];
    for (let k = 0; k < 40; k++) { const id = `dungeon:${seed}:g1:${k}:${k % 5}:dungeon-gate`; const ma = generatePinnedDungeon(a, id), mb = generatePinnedDungeon(b, id);
      const ha = a.consequences.dungeons[id], hb = b.consequences.dungeons[id]; assert.ok(ha.treasureAnnex === 0 || ha.treasureAnnex === 1); assert.equal(ha.treasureAnnex, hb.treasureAnnex);
      assert.equal(js(ma.treasureAnnex || null), js(mb.treasureAnnex || null), 'the same plan'); if (ha.treasureAnnex) assert.ok(ma.treasureAnnex, 'a pinned annex always has its plan');
      pins.push(ha.treasureAnnex);
      const again = generatePinnedDungeon(a, id); assert.equal(js(again.treasureAnnex || null), js(ma.treasureAnnex || null), 'the same plan every load'); assert.equal(a.consequences.dungeons[id].treasureAnnex, ha.treasureAnnex); }
    assert.equal(annexMisses(a), pins.length - 1 - pins.lastIndexOf(1));
  }
  // a crossing generated before (its history has its generator and no pin) never gains one, and lays out exactly as before
  const old = save('TA-OLD'), id = 'dungeon:TA-OLD:g1:4:4:dungeon-gate'; old.consequences.dungeons[id] = { discovered: true, visits: 1, generatorVersion: 5, layoutVersion: 1, layoutPool: 5, themePool: 3 };
  const m = generatePinnedDungeon(old, id); assert.equal(old.consequences.dungeons[id].treasureAnnex, undefined); assert.equal(m.treasureAnnex, undefined);
  // deep crossings, the canopy and Starfield floors are never eligible
  assert.equal(annexEligible('dungeon:S:g1:1:1:deep-v2:loop', {}), false); assert.equal(annexEligible('dungeon:S:g1:1:1:canopy', {}), false);
  assert.equal(annexEligible('dungeon:S:g1:1:1:dungeon-gate', { mire: { version: 1 } }), false); assert.equal(annexEligible('dungeon:S:g1:1:1:dungeon-gate', {}), true);
});

test('before it wakes, a crossing holding an annex is byte for byte the crossing without one (old versions regenerate identically)', () => {
  let held = 0;
  for (let k = 0; k < 60; k++) {
    const seed = `TB${k % 6}`, id = `dungeon:${seed}:g1:${k}:${-k}:dungeon-gate`;
    const a = save(seed); a.consequences.dungeons[id] = { treasureAnnex: 1 }; const ma = generatePinnedDungeon(a, id);
    const b = save(seed); b.consequences.dungeons[id] = { treasureAnnex: 0 }; const mb = generatePinnedDungeon(b, id);
    const c = save(seed); const mc = generatePinnedDungeon(c, id); // a fresh crossing, whatever it rolls
    assert.equal(js(ma), js(mb), 'the plan is kept off the map\'s own data'); assert.equal(js(mc), js(mb));
    const { treasureAnnex: x, ...ha } = a.consequences.dungeons[id], { treasureAnnex: y, ...hb } = b.consequences.dungeons[id]; assert.deepEqual(ha, hb, 'no other pin moves');
    if (ma.treasureAnnex) { held++;
      for (const cell of ma.treasureAnnex.cells) assert.ok(mb.tiles[cell.i].blocked && !mb.tiles[cell.i].environment, 'laid over solid wall only'); }
  }
  assert.ok(held >= 25, `${held} of 60 had room`);
});

test('solvable over generated crossings across seeds and depths: every approach reachable on foot, nothing cut off, always a way out', () => {
  const types = { lamps: 0, walkway: 0, maze: 0 }; let maps = 0, plans = 0;
  const tiers = [0, 30, 90, 200, 400, 800];
  for (let k = 0; k < 360; k++) {
    const seed = `TS${k % 9}`, id = `dungeon:${seed}:g1:${(k * 7) % 61 - 30}:${(k * 11) % 53 - 26}:dungeon-gate`, s = save(seed);
    s.perception.aperture = tiers[k % tiers.length]; s.consequences.dungeons[id] = { treasureAnnex: 1 };
    const map = generatePinnedDungeon(s, id); maps++; const plan = map.treasureAnnex; if (!plan) continue; plans++; types[plan.type]++;
    const before = flood(map, map.entry), wasExit = (map.objects || []).filter((o) => o.kind === 'exit').map((o) => near(map, before, { x: Math.round(o.x), y: Math.round(o.y) }));
    assert.ok(plan.depth >= Math.ceil(plan.far * TREASURE_ANNEX.site.depthShare), 'the threshold lies partway in');
    const site = { stage: plan.type === 'lamps' ? 'woken' : 'open', lit: [] }; applyTreasureAnnex(map, plan, site);
    const woken = solve(map, plan);
    assert.ok(woken.threshold, `${id}: threshold`);
    for (const i of before) assert.ok(woken.from.has(i), `${id}: nothing reachable before is cut off`);
    assert.deepEqual((map.objects || []).filter((o) => o.kind === 'exit').map((o) => near(map, woken.from, { x: Math.round(o.x), y: Math.round(o.y) })), wasExit, 'the exits as before');
    if (plan.type === 'lamps') { assert.ok(woken.lamps, `${id}: every lamp reachable while the gate holds`); assert.equal(woken.altar, false, 'the gate holds until the lamps are lit'); site.stage = 'open'; applyTreasureAnnex(map, plan, site); }
    const open = solve(map, plan); assert.ok(open.altar, `${id}: the altar reachable on foot`);
    // every open annex tile is reachable (no pocket), and from the altar the way leads back to the entry (a way out)
    for (const c of plan.cells) if (standable(map.tiles[c.i])) assert.ok(open.from.has(c.i), `${id}: annex tile ${c.x},${c.y} reachable`);
    const back = flood(map, { x: plan.threshold.x, y: plan.threshold.y }); assert.ok(back.has(Math.round(map.entry.y) * map.width + Math.round(map.entry.x)), 'a way back out');
  }
  assert.ok(plans >= 150, `${plans} plans over ${maps} crossings`);
  for (const t of Object.keys(types)) assert.ok(types[t] >= 20, `${t}: ${types[t]}`);
});

test('the threshold wakes the annex once: tiles, a bounded bloom and one line; it does not wake from farther away', () => {
  const { seed, id } = annexOf('walkway'), { s, g, plan } = enter(seed, id);
  const R = TREASURE_ANNEX.trigger.reach, far = g.map.tiles.find((t) => standable(t) && Math.max(Math.abs(t.x - plan.threshold.x), Math.abs(t.y - plan.threshold.y)) === R + 2);
  at(g, far); step(g, 1000); assert.equal(annexSite(s, id).stage, 'sealed'); assert.equal(g.map.tiles[plan.door.y * g.map.width + plan.door.x].kind !== 'annexArch', true);
  at(g, plan.threshold); step(g, 1016);
  assert.equal(annexSite(s, id).stage, 'open'); assert.equal(g.message, TREASURE_ANNEX.messages.wake); assert.ok(g.annexBloom);
  assert.equal(g.map.tiles[plan.door.y * g.map.width + plan.door.x].kind, 'annexArch');
  g.message = 'other'; at(g, far); step(g, 1100); at(g, plan.threshold); step(g, 1200); assert.equal(g.message, 'other', 'it wakes once');
  step(g, 1016 + BLOOM.ms + 50); at(g, far); step(g, 1016 + BLOOM.ms + 60); assert.equal(g.annexBloom, null, 'the bloom ends');
});

test('lamp order: out of order puts them out (never a softlock); in order opens the gate for good', () => {
  const { seed, id } = annexOf('lamps'), { s, g, plan } = enter(seed, id); at(g, plan.threshold); step(g, 1000);
  assert.equal(annexSite(s, id).stage, 'woken');
  const lamps = [...plan.lamps].sort((a, b) => a.order - b.order), act = (q) => { at(g, q); return g.interact(undefined, q.id); };
  assert.match(act(lamps[1]).message, /gutter/); assert.deepEqual(annexSite(s, id).lit, []);
  assert.match(act(lamps[0]).message, /1 of 3/); assert.match(act(lamps[2]).message, /gutter/); assert.deepEqual(annexSite(s, id).lit, [], 'a wrong lamp starts it again');
  act(lamps[0]); act(lamps[1]); assert.equal(annexSite(s, id).lit.length, 2);
  // exact resume mid-approach: a save now keeps the two lamps lit
  const s2 = migrateSave(JSON.parse(js(s))), g2 = new Game(s2, 0); assert.equal(g2.area, 'dungeon');
  assert.deepEqual(annexSite(s2, id).lit, annexSite(s, id).lit); assert.equal(g2.map.objects.filter((o) => o.kind === 'annexLamp' && o.state === 'lit').length, 2);
  at(g2, lamps[2]); assert.match(g2.interact(undefined, lamps[2].id).message, /gate lets go/); assert.equal(annexSite(s2, id).stage, 'open');
  assert.equal(g2.map.tiles[plan.gate.i].blocked, false);
  assert.ok(solve(g2.map, plan).altar);
});

test('the treasure is given once: a form never held, then a Reliquary passive, then a relic; a reload never pays again', () => {
  const { seed, id } = annexOf('maze'), { s, g, plan } = enter(seed, id); at(g, plan.threshold); step(g, 1000);
  const altar = g.map.objects.find((o) => o.kind === 'annexAltar'), pack = s.inventory.length;
  at(g, plan.altar); assert.match(g.interact('inspect', altar.id).message, new RegExp(INSCRIPTIONS[plan.inscription].slice(0, 20)));
  const r = g.interact('open', altar.id); assert.equal(r.ok, true); assert.equal(s.inventory.length, pack + 1);
  const item = s.inventory[s.inventory.length - 1]; assert.equal(item.tier, 'relic'); assert.equal(item.treasured, 'annex'); assert.equal(annexSite(s, id).stage, 'claimed');
  const form = ANNEX_TREASURE.forms.find((f) => f.name === item.name); assert.ok(form); assert.equal(item.slot === 'primary' ? weaponKey(item) : toolKey(item), form.key, 'the form it says it is');
  assert.equal(item.power, s.level + ANNEX_TREASURE.power);
  assert.equal(g.interact('open', altar.id).message, TREASURE_ANNEX.messages.claimed); assert.equal(s.inventory.length, pack + 1, 'never twice');
  assert.equal(s.narrative.journal.filter((j) => j.recordId === `treasure-annex:${id}`).length, 1, 'one Journal record, written after the find');
  const s2 = migrateSave(JSON.parse(js(s))), g2 = new Game(s2, 0); const a2 = g2.map.objects.find((o) => o.kind === 'annexAltar'); assert.equal(a2.state, 'claimed');
  at(g2, plan.altar); g2.interact('open', a2.id); assert.equal(s2.inventory.length, pack + 1, 'a reload never pays again');
  // the order of what it keeps
  const owner = save('OWN'); assert.equal(chooseAnnexTreasure(owner, 'x').kind, 'form');
  for (const f of ANNEX_TREASURE.forms) owner.inventory.push({ id: `own-${f.key}`, name: f.name, property: f.property, slot: f.slot, power: 1, tier: 'common', affixes: [] });
  assert.ok(ANNEX_TREASURE.forms.every((f) => ownedV0(owner, `gear:${f.key}`)));
  assert.equal(chooseAnnexTreasure(owner, 'x').kind, 'passive');
});

test('a passive from the altar goes through the Reliquary grant once; with everything held it is a relic piece', async () => {
  const { RELIQUARY } = await import('../src/world-routes.ts');
  const s = save('PASS'); for (const f of ANNEX_TREASURE.forms) s.inventory.push({ id: `own-${f.key}`, name: f.name, property: f.property, slot: f.slot, power: 1, tier: 'common', affixes: [] });
  const pick = chooseAnnexTreasure(s, 'site'); assert.equal(pick.kind, 'passive'); assert.ok(RELIQUARY.pool.includes(pick.id));
  assert.equal(RELIQUARY.places.treasureAnnex, "a shrine behind a crossing's wall");
  s.feats = { ...(s.feats || {}), earned: Object.fromEntries(RELIQUARY.pool.map((id) => [id, { route: 'R' }])) };
  const relic = chooseAnnexTreasure(s, 'site'); assert.equal(relic.kind, 'relic'); assert.ok(ANNEX_TREASURE.forms.includes(relic.form));
});

test('save: additive at schema 14, normalised, unknown fields kept; exact resume mid-bloom', () => {
  const f = freshSave(); assert.deepEqual(f.treasureAnnexes, { v: 1, sites: {} });
  const m = migrateSave({ ...JSON.parse(js(f)), treasureAnnexes: { v: 1, extra: 7, sites: { a: { stage: 'nonsense', lit: [3, 'x'], keep: true }, b: 'junk' } } });
  assert.equal(m.version, 14); assert.equal(m.treasureAnnexes.extra, 7); assert.deepEqual(m.treasureAnnexes.sites, { a: { stage: 'sealed', lit: ['x'], keep: true } });
  const old = migrateSave({ ...JSON.parse(js(f)), treasureAnnexes: undefined }); assert.deepEqual(old.treasureAnnexes, { v: 1, sites: {} });
  // a save taken half a second into the bloom resumes it there
  const { seed, id } = annexOf('walkway'), { s, g, plan } = enter(seed, id); s.playSeconds = 100; at(g, plan.threshold); step(g, 5000);
  assert.equal(annexSite(s, id).wokeAt, s.playSeconds); g.sync();
  const snap = JSON.parse(js(s)); snap.playSeconds = annexSite(s, id).wokeAt + .5; const g2 = new Game(migrateSave(snap), 9000);
  assert.ok(g2.annexBloom, 'the bloom resumes'); assert.equal(g2.map.tiles[plan.door.y * g2.map.width + plan.door.x].kind, 'annexArch', 'woken tiles laid again');
  const later = JSON.parse(js(s)); later.playSeconds = annexSite(s, id).wokeAt + 30; assert.equal(new Game(migrateSave(later), 9000).annexBloom, null);
});

test('bounded: fixed plan and object counts, a fixed bloom pool, and the tick does nothing while the tile is unchanged', () => {
  const { seed, id } = annexOf('maze'), { g, plan } = enter(seed, id), H = TREASURE_ANNEX.half;
  const maxDepth = Math.max(...Object.values(TREASURE_ANNEX.types).map((t: any) => t.approach)) + TREASURE_ANNEX.shrine + 3;
  assert.ok(plan.cells.length <= (2 * H + 3) * maxDepth); assert.ok(plan.sill.length <= (2 * TREASURE_ANNEX.sill.reach + 1) ** 2);
  assert.ok(plan.lamps.length <= TREASURE_ANNEX.lamps); assert.equal(BLOOM.motes, 18);
  at(g, plan.threshold); step(g, 1000); const objects = g.map.objects.length, tiles = g.map.tiles;
  for (let k = 0; k < 50; k++) assert.equal(treasureAnnexTick(g, 1000 + k), false); assert.equal(g.map.objects.length, objects); assert.equal(g.map.tiles, tiles);
  // the renderer: every annex kind is drawn; the bloom draws inside its span only, calmer under reduced motion
  const calls = { arc: 0, fillRect: 0 }, ctx: any = new Proxy({}, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && k in calls ? () => { calls[k]++; } : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  for (const kind of ANNEX_KINDS) for (const style of Object.keys(ANNEX_PAINT)) assert.equal(drawAnnexTile(ctx, { kind, annex: style, x: 1, y: 1, detail: 3 }, 1, 1, 32, [], 4), true, kind);
  assert.equal(drawAnnexTile(ctx, { kind: 'hollowFloor', annex: 'ember' }, 1, 1, 32, [], 4), false);
  drawAnnexLamp(ctx, { x: 1, y: 1, order: 2, state: 'lit', annex: 'moonstone' }, 32, 0); drawAnnexAltar(ctx, { x: 1, y: 1, state: 'kept', annex: 'verdigris' }, 32, 0);
  const gb: any = { annexBloom: { x: 3, y: 3, t0: 0 }, map: { treasureAnnex: { style: 'ember' } }, presentation: {} };
  calls.fillRect = 0; assert.equal(drawAnnexBloom(ctx, gb, 32, 400), true); assert.equal(calls.fillRect, BLOOM.motes, 'one mark a mote');
  assert.equal(drawAnnexBloom(ctx, gb, 32, BLOOM.ms + 1), false);
  gb.presentation.reduceMotion = true; calls.fillRect = 0; assert.equal(drawAnnexBloom(ctx, gb, 32, 400), true); assert.equal(calls.fillRect, 0, 'reduced motion: no motes');
  assert.equal(drawAnnexBloom(ctx, gb, 32, BLOOM.quietMs + 1), false, 'and shorter');
});

test('Proving Ground: the Treasure Annex Lab is scratch only, and each scenario is the production annex it names', () => {
  assert.ok(LABORATORIES.some((q) => q.id === 'treasure-annex' && q.status === 'implemented'));
  const list = scenariosForLab('treasure-annex'); assert.equal(list.length, 20); // 12 annex scenarios, 5 turning crossing ones and 3 eye wall ones
  for (const id of ['lamps-threshold', 'walkway-woken', 'maze-shrine', 'lamps-close-view']) {
    const f = createLabFixture({ lab: 'treasure-annex', scenario: id }); const type = id.split('-')[0];
    assert.equal(f.save.name, 'Proving Ground Wayfarer'); assert.equal(f.diagnostics.annex.type, type); assert.ok(f.game.map.treasureAnnex);
    assert.equal(f.game.areaId(), f.diagnostics.annex.id); assert.ok(f.game.areaId().startsWith(`dungeon:${f.seed}:`));
    if (id.endsWith('threshold')) { assert.equal(f.diagnostics.annex.stage, 'sealed'); step(f.game, 1000); at(f.game, f.game.map.treasureAnnex.threshold); step(f.game, 1016); assert.notEqual(annexSite(f.save, f.diagnostics.annex.id).stage, 'sealed', 'walking in wakes it'); }
    if (id.endsWith('close-view')) { assert.equal(f.save.closeView, true); assert.equal(CLOSE_VIEW_HOOKS.places.crossing, true); }
  }
  createLabFixture({ lab: 'treasure-annex', scenario: 'maze-woken' }); assert.equal(CLOSE_VIEW_HOOKS.places, null, 'the Close View allowance is the lab scenario\'s alone');
});
