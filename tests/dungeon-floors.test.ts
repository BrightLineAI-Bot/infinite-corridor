// Reactive dungeon floors (Tim, 2026-12-24, of a turning crossing: "a really interesting floor that lights up after you kill things
// on it... We can include more stuff like this"): kindling floors and rune wells, rare crossings pinned on their first generation and
// laid over the crossing as loaded; and turning crossings a little more often on crossings first generated from this version on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, generatePinnedDungeon } from '../src/game.ts';
import { LETHAL_KINDS, sideWalled } from '../src/landscape.ts';
import { TURNING, turningRoll, planTreasureAnnex, annexEligible } from '../src/treasure-annex.ts';
import { DUNGEON_FLOORS, KINDLING, RUNE_WELLS, FLOOR_KINDS, floorRoll, floorField, planDungeonFloor, dungeonFloorKill, ensureDungeonFloors, cofferPay } from '../src/dungeon-floors.ts';
import { drawDungeonFloor } from '../src/dungeon-floors-render.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset: () => {} };
const js = (v) => JSON.stringify(v);
const save = (seed, aperture = 0) => { const s: any = freshSave(); s.seed = seed; s.perception.aperture = aperture; return s; };
const idOf = (seed, k, tag = '') => { const x = (k % 23) * 3 - 30, y = -3 - Math.floor(k / 23); return `dungeon:${seed}:g1:${x}:${y}:dungeon-g1-${x}-${y}-${k}${tag}`; };
function enter(seed, id, kind, s = save(seed)) {
  if (kind !== undefined) s.consequences.dungeons[id] ||= { floorsVersion: DUNGEON_FLOORS.version, floorFeature: kind };
  Object.assign(s.session, { area: 'overworld', rx: 3, ry: -2, x: 16, y: 16 }); Object.assign(s.position, { area: 'overworld', rx: 3, ry: -2, x: 16, y: 16 });
  const g: any = new Game(s, 0); g.installSystems(); s.session.activeDungeonId = id; s.session.dungeonReturn = { rx: 3, ry: -2, x: 16, y: 16 }; g.loadArea('dungeon', false);
  return { s, g, R: g.map._floor };
}
function reload(s) { const m: any = migrateSave(JSON.parse(JSON.stringify(s))); const g: any = new Game(m, 0); g.installSystems(); g.loadArea('dungeon', true); return { s: m, g, R: g.map._floor }; }
// An independent solver: walk from the way in over open, safe tiles (no wall, chasm, pit, hole or deadly ground; a step of at most
// one level up and two down, never through a wall's side): base movement, nothing swum, flown or ridden.
function reachSet(map) {
  const T = map.tiles, W = map.width, H = T.length / W, e = map.objects.find((o) => o.kind === 'exit') || map.entry, seen = new Uint8Array(W * H);
  const ok = (t) => !!t && !t.blocked && !t.chasm && !t.pit && !t.hole && !LETHAL_KINDS.has(t.kind), s0 = Math.floor(e.y) * W + Math.floor(e.x); if (!ok(T[s0])) return seen;
  const q = [s0]; seen[s0] = 1;
  while (q.length) { const i = q.pop(), x = i % W, y = (i - x) / W;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[j] || !ok(T[j])) continue;
      const rise = (Number(T[j].elev) || 0) - (Number(T[i].elev) || 0); if (rise > 1 || rise < -2 || sideWalled(T[i], T[j], dx, dy)) continue; seen[j] = 1; q.push(j); } }
  return seen;
}
const reachable = (map, seen, p) => !!seen[p.y * map.width + p.x];
function kindledFirst(seed = 'KF', kind = 'kindle', pred = (R, s, id) => true) {
  for (let k = 0; k < 120; k++) { const id = idOf(seed, k, kind[0]), r = enter(seed, id, kind); if (r.R && !r.g.map.chasm && pred(r.R, r.s, id)) return { id, ...r }; }
  throw new Error('none');
}

test('the tables: data, bounded, rarer than an ordinary crossing', () => {
  assert.equal(DUNGEON_FLOORS.version, 1); assert.deepEqual([...FLOOR_KINDS], ['kindle', 'wells']);
  assert.ok(DUNGEON_FLOORS.rate.kindle + DUNGEON_FLOORS.rate.wells <= .25, 'a floor is a rare crossing');
  assert.ok(DUNGEON_FLOORS.turningRate > TURNING.rate && DUNGEON_FLOORS.turningRate <= 1 / 6, 'a modest rise for turning crossings');
  assert.ok(KINDLING.need.min >= 1 && KINDLING.need.max <= 12 && KINDLING.maxMarks >= KINDLING.need.max && KINDLING.maxMarks <= 32);
  assert.ok(RUNE_WELLS.count[1] <= 3 && RUNE_WELLS.pulse.pool <= 8 && RUNE_WELLS.pulse.share < 1 && RUNE_WELLS.pulse.bossShare <= .1);
  assert.deepEqual(cofferPay(0).items, KINDLING.pay.items); assert.ok(cofferPay(40).items > cofferPay(0).items && cofferPay(999).items === KINDLING.pay.items + KINDLING.pay.tierItems, 'deeper pays more, bounded');
});

test('pinned on first generation only: about one in ten each, never with a turning crossing; turning rolls a little more often', () => {
  const n = { kindle: 0, wells: 0, none: 0, turning: 0, all: 0 };
  for (let w = 0; w < 4; w++) { const seed = `FR${w}`, a = save(seed), b = save(seed);
    for (let k = 0; k < 150; k++) { const id = idOf(seed, k), ma: any = generatePinnedDungeon(a, id), mb: any = generatePinnedDungeon(b, id), ha = a.consequences.dungeons[id], hb = b.consequences.dungeons[id];
      n.all++; assert.equal(ha.floorsVersion, 1); assert.equal(ha.floorFeature, hb.floorFeature, 'deterministic'); assert.equal(js(ma), js(mb));
      if (ha.turningAnnex >= 1) { n.turning++; assert.equal(ha.floorFeature, 0, 'never with a turning crossing'); }
      if (ha.floorFeature) n[ha.floorFeature]++; else n.none++;
      if (turningRoll(seed, id) && annexEligible(id, ha) && !ha.annexRelic) assert.ok(ha.turningAnnex >= 1 || !planTreasureAnnex(ma, seed, id, true), 'a crossing that would have turned at the old rate still turns'); } }
  console.log(`# floors in ${n.all}: kindle ${n.kindle}, wells ${n.wells}, turning ${n.turning}`);
  for (const k of ['kindle', 'wells']) assert.ok(n[k] / n.all > .05 && n[k] / n.all < .16, `${k}: ${n[k]} in ${n.all}`);
  assert.ok(n.all / n.turning > 8 && n.all / n.turning < 24, `turning: one per ${(n.all / n.turning).toFixed(1)}`);
});

test('old histories never change: a crossing from before gains no pin, keeps the old turning rate, and every map is byte for byte as generated', () => {
  const id = 'dungeon:OLDF:g1:4:-3:dungeon-gate', old = save('OLDF'); old.consequences.dungeons[id] = { generatorVersion: 5, treasureAnnex: 0, turningAnnex: 0 };
  const m1 = js(generatePinnedDungeon(old, id)); const h = old.consequences.dungeons[id]; assert.equal(h.floorsVersion, undefined); assert.equal(h.floorFeature, undefined);
  assert.equal(js(generatePinnedDungeon(old, id)), m1, 'the same every load');
  // a pinned floor changes nothing in the map as generated (the plan is laid at load, off the map's data)
  for (let k = 0; k < 40; k++) { const fid = idOf('BYTE', k); for (const kind of FLOOR_KINDS) { const a = save('BYTE'), b = save('BYTE');
    a.consequences.dungeons[fid] = { floorsVersion: 1, floorFeature: kind, turningAnnex: 0, treasureAnnex: 0 }; b.consequences.dungeons[fid] = { floorsVersion: 1, floorFeature: 0, turningAnnex: 0, treasureAnnex: 0 };
    assert.equal(js(generatePinnedDungeon(a, fid)), js(generatePinnedDungeon(b, fid)), `${fid} ${kind}`); } }
  // a history with no floorsVersion rolls turning at TURNING.rate (the pinned value is what old journeys keep)
  assert.equal(turningRoll('X', 'y', TURNING.rate), turningRoll('X', 'y'));
  // a crossing loaded before (no floorFeature) lays nothing
  const { R } = enter('OLDF', id); assert.equal(R, undefined);
});

test('solvable: every hearth and every rune well can be walked to from the way in, over thousands of planned maps across seeds and depths', () => {
  let plans = 0, hearths = 0, wells = 0;
  for (const ap of [0, 30, 300, 3000]) for (let w = 0; w < 3; w++) { const seed = `SOL${w}`;
    for (let k = 0; k < 110; k++) { const s = save(seed, ap), id = idOf(seed, k, `a${ap}`); s.consequences.dungeons[id] = { floorsVersion: 1, floorFeature: 'kindle' }; const map: any = generatePinnedDungeon(s, id); if (!map?.tiles || map.multiLevel) continue;
      const F = floorField(map, LETHAL_KINDS, sideWalled), seen = reachSet(map);
      for (const kind of FLOOR_KINDS) { const p = planDungeonFloor(map, seed, id, kind, F); if (!p) continue; plans++;
        if (p.hearth) { hearths++; assert.ok(reachable(map, seen, p.hearth), `hearth ${id}`); }
        for (const q of p.wells || []) { wells++; assert.ok(reachable(map, seen, q), `well ${id}`); }
        assert.equal(js(planDungeonFloor(map, seed, id, kind, F)), js(p), 'the same plan every time'); } } }
  console.log(`# planned maps: ${plans} (${hearths} hearths, ${wells} wells)`); assert.ok(plans >= 2000, `${plans}`);
});

test('solvable as loaded: the crossing as she enters it (its hazard passes run), with the coffer laid on the hearth', () => {
  let n = 0;
  for (let k = 0; k < 90; k++) for (const kind of FLOOR_KINDS) { const seed = `LD${k % 5}`, id = idOf(seed, k, `l${kind[0]}`), { g, R } = enter(seed, id, kind); if (!R) continue; n++;
    const seen = reachSet(g.map);
    if (kind === 'kindle') { assert.ok(reachable(g.map, seen, R.plan.hearth)); const c = g.map.objects.filter((o) => o.floorCache); assert.equal(c.length, 1); assert.equal(c[0].x, R.plan.hearth.x); }
    else for (const q of R.plan.wells) assert.ok(reachable(g.map, seen, q)); }
  assert.ok(n >= 150, `${n} loaded`);
});

test('a kindling floor: each foe lights the floor where it fell, once; the hearth kindles at its need; the coffer pays once, through a reload', () => {
  const { id, s, g, R } = kindledFirst('KIN', 'kindle', (R, s, id) => s.dungeonFloors.sites[id].need >= 4);
  const site = s.dungeonFloors.sites[id], need = site.need, coffer = g.map.objects.find((o) => o.floorCache);
  assert.ok(need >= KINDLING.need.min && need <= KINDLING.need.max); assert.equal(coffer.state, 'sealed');
  const lit = () => { let n = 0; for (let i = 0; i < R.litAt.length; i++) if (R.litAt[i] < Infinity) n++; return n; };
  assert.equal(lit(), 0, 'dark before any kill');
  const foes = g.enemies.filter((e) => !e.dead);
  g.player.x = coffer.x; g.player.y = coffer.y + 1; const cold = g.interact(null, coffer.id); assert.equal(cold.ok, false); assert.match(cold.message, /cold/);
  const e0 = foes[0]; e0.hp = 0; e0.dead = true; g.defeatEnemy(e0); assert.equal(site.n, 1); const one = lit(); assert.ok(one > 0, 'the floor round it lit');
  assert.equal(dungeonFloorKill(g, e0, 0), null); assert.equal(site.n, 1, 'a foe counts once');
  for (let k = 1; k < need - 1; k++) { const e = foes[k]; e.hp = 0; e.dead = true; g.defeatEnemy(e); }
  assert.equal(site.kindled, undefined); assert.ok(lit() >= one);
  // a reload mid-way: the light and the count come back as they were, nothing more
  const mid = reload(s); assert.equal(mid.s.dungeonFloors.sites[id].n, need - 1); assert.ok(mid.R.litAt.some((v) => v < Infinity));
  const last = foes[need - 1]; last.hp = 0; last.dead = true; g.defeatEnemy(last, 0);
  assert.equal(site.kindled, 1); assert.equal(coffer.state, 'closed'); assert.ok(lit() >= R.F.dist.filter((d) => d >= 0).length, 'every vein lit');
  const before = s.inventory.length, iron = s.materials.cinderIron || 0, r = g.interact(null, coffer.id);
  assert.equal(r.ok, true); assert.equal(site.paid, 1); assert.equal(coffer.state, 'used'); assert.ok((s.materials.cinderIron || 0) >= iron + KINDLING.pay.cinderIron);
  assert.ok(s.inventory.length >= before, 'its finds stored');
  assert.equal(g.interact(null, coffer.id).ok, false, 'never twice');
  const back = reload(s), c2 = back.g.map.objects.find((o) => o.floorCache); assert.equal(c2.state, 'used'); assert.equal(back.s.dungeonFloors.sites[id].paid, 1);
  back.g.player.x = c2.x; back.g.player.y = c2.y + 1; const ironAfter = back.s.materials.cinderIron; assert.equal(back.g.interact(null, c2.id).ok, false); assert.equal(back.s.materials.cinderIron, ironAfter, 'a reload never pays again');
});

test('rune wells: a foe slain near one charges it; full, it releases a pulse (foes struck, the Wayfarer steadied, a find once), then rests', () => {
  const { id, s, g, R } = kindledFirst('RW', 'wells', (R) => R.plan.wells.length >= 2);
  const site = s.dungeonFloors.sites[id], w = R.plan.wells[0]; assert.deepEqual(site.c, R.plan.wells.map(() => 0));
  const base = g.enemies.find((e) => !e.dead && !e.boss && !String(e.id).endsWith(':guardian')), foes = Array.from({ length: 6 }, (_, k) => { const e = { ...base, id: `${id}:test-foe:${k}`, dead: false, rewarded: false, hp: base.maxHp || 10 }; g.enemies.push(e); return e; });
  const far = foes[0]; far.x = w.x + RUNE_WELLS.catch + 4; far.y = w.y; far.hp = 0; far.dead = true; g.defeatEnemy(far); assert.equal(site.c[0], 0, 'too far: nothing');
  for (let k = 1; k <= 2; k++) { const e = foes[k]; e.x = w.x + .5; e.y = w.y; e.hp = 0; e.dead = true; g.defeatEnemy(e); }
  assert.equal(site.c[0], 2);
  const near = foes[4]; near.x = w.x + 1; near.y = w.y + 1; near.dead = false; near.hp = near.maxHp = 1000;
  g.player.x = w.x; g.player.y = w.y + 1; g.player.hp = 1;
  const iron = s.materials.cinderIron || 0, dust = s.materials.lumenDust || 0;
  const e3 = foes[3]; e3.x = w.x; e3.y = w.y; e3.hp = 0; e3.dead = true; g.defeatEnemy(e3, 0);
  assert.equal(site.c[0], 3); g.update(.016, idle, 5000);
  assert.equal(site.c[0], 0, 'released'); assert.ok(near.hp <= 1000 - Math.round(1000 * RUNE_WELLS.pulse.share) + 1, `struck: ${near.hp}`); assert.ok(g.player.hp > 1, 'steadied');
  assert.equal(site.paid[0], 1); assert.equal(s.materials.cinderIron, iron + RUNE_WELLS.bounty.cinderIron); assert.equal(s.materials.lumenDust, dust + RUNE_WELLS.bounty.lumenDust);
  // resting: a kill near it now does not charge it
  const e5 = foes[5]; e5.x = w.x; e5.y = w.y; e5.hp = 0; e5.dead = true; g.defeatEnemy(e5, 5100); assert.equal(site.c[0], 0, 'resting');
  // a second release later pays nothing more
  site.c[0] = RUNE_WELLS.charges; g.update(.016, idle, 5000 + RUNE_WELLS.pulse.restMs + 100); assert.equal(site.c[0], 0); assert.equal(s.materials.cinderIron, iron + RUNE_WELLS.bounty.cinderIron, 'its find once');
  // a save taken with a well charged resumes with that charge
  site.c[1] = 2; const back = reload(s); assert.deepEqual(back.s.dungeonFloors.sites[id].c.slice(0, 2), [0, 2]); assert.equal(back.s.dungeonFloors.sites[id].paid[0], 1);
});

test('the save: additive at schema 14, normalised, unknown fields kept', () => {
  const s: any = freshSave(); assert.deepEqual(s.dungeonFloors, { v: 1, sites: {} }); assert.equal(s.version, 14);
  const raw: any = JSON.parse(JSON.stringify(s)); delete raw.dungeonFloors; assert.deepEqual(migrateSave(raw).dungeonFloors, { v: 1, sites: {} }, 'a save from before gains the empty record');
  const junk: any = { dungeonFloors: { v: 1, extra: 7, sites: { a: { k: 'kindle', need: 99, n: -3, ids: ['x', 4, 'y'], m: [1, 2, 3], kindled: true, note: 'kept' }, b: { k: 'wells', c: [9, 1, 'x'], paid: [1, 0, 5] }, c: { k: 'nope' }, d: 5 } } };
  const D = ensureDungeonFloors(junk); assert.equal(D.extra, 7); assert.deepEqual(Object.keys(D.sites), ['a', 'b']);
  assert.equal(D.sites.a.need, KINDLING.need.max); assert.equal(D.sites.a.n, 0); assert.deepEqual(D.sites.a.ids, ['x', 'y']); assert.deepEqual(D.sites.a.m, [1, 2]); assert.equal(D.sites.a.kindled, 1); assert.equal(D.sites.a.note, 'kept');
  assert.deepEqual(D.sites.b.c, [RUNE_WELLS.charges, 1, 0]); assert.deepEqual(D.sites.b.paid, [1, 0, 1]);
  assert.equal(floorRoll('X', 'y'), floorRoll('X', 'y'));
});

test('drawn bounded: only tiles in view, a fixed pulse pool; reduced motion draws the same marks without the flare', () => {
  const calls = { fill: 0, stroke: 0, arc: 0 }, ctx: any = new Proxy({}, { get: (t, k) => k === 'fillRect' ? () => calls.fill++ : k === 'stroke' ? () => calls.stroke++ : k === 'arc' ? () => calls.arc++ : typeof k === 'string' && /^[a-z]/.test(k) && !['globalAlpha', 'fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin'].includes(k) ? () => {} : t[k], set: (t, k, v) => { t[k] = v; return true; } });
  const k = kindledFirst('DRW', 'kindle'); k.g.map._dungeonRevealMode = 'full';
  for (let i = 0; i < k.R.litAt.length; i++) k.R.litAt[i] = -1e15;
  const small = drawDungeonFloor(ctx, k.g, 32, 1000, 0, 0, 6, 6), big = drawDungeonFloor(ctx, k.g, 32, 1000, 0, 0, k.R.F.W, k.R.F.H);
  assert.ok(small <= 36 + 1, `${small}`); assert.ok(big >= small);
  const q = drawDungeonFloor(ctx, k.g, 32, 1000, 0, 0, k.R.F.W, k.R.F.H, true); assert.equal(q, big, 'the same marks under reduced motion');
  const w = kindledFirst('DRW', 'wells'); w.g.map._dungeonRevealMode = 'full';
  for (let j = 0; j < 20; j++) { w.R.pulses[(j % RUNE_WELLS.pulse.pool) * 3 + 2] = 1000; }
  const n = drawDungeonFloor(ctx, w.g, 32, 1100, 0, 0, w.R.F.W, w.R.F.H); assert.ok(n <= w.R.plan.wells.length + RUNE_WELLS.pulse.pool);
  assert.equal(w.R.pulses.length, RUNE_WELLS.pulse.pool * 3, 'the pool never grows');
});
