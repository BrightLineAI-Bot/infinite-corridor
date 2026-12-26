// Crossing variety (Tim, 2026-12-24; crossing-variety.ts): a crossing first generated from CROSSING_VARIETY.version on draws its
// monster roster on its own stream, takes one of its recipe's three masonry palettes when unthemed, and one of five plans. Every
// history generated before regenerates byte for byte; the rare features keep their rates; every plan is solvable on foot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { freshSave } from '../src/types.ts';
import { generatePinnedDungeon as pinnedDungeon } from '../src/game.ts';
// The Bonewild (dino-wilds.ts, added after) pinned off on a fresh history, so these crossings test variety alone (tests/dino-wilds.test.ts checks its own gate)
const generatePinnedDungeon = (s: any, id: string, o?: any) => { const d = (s.consequences.dungeons ||= {}); if (!d[id]) d[id] = { dinoWilds: 0 }; else if (d[id].generatorVersion === undefined && d[id].dinoWilds === undefined) d[id].dinoWilds = 0; return pinnedDungeon(s, id, o); };
import { APERTURE_THRESHOLDS, dungeonRecipe } from '../src/world.ts';
import { populateDungeonEncounters } from '../src/arenas.ts';
import { LETHAL_KINDS } from '../src/landscape.ts';
import { CROSSING_VARIETY, crossingRoster, rosterEcology, crossingPlan, crossingMasonry, planPoints } from '../src/crossing-variety.ts';
import { CLOSE_VIEW, CLOSE_VIEW_MASONRY, closeViewTheme } from '../src/close-view.ts';
import { MONSTER_PACK, PACK_ECOLOGY_ADDITIONS } from '../src/monster-pack.ts';

const V = CROSSING_VARIETY;
const TIERS = [1, 3, 6, 13, 21];
const crossingId = (seed: string, i: number) => { const rx = (i * 37) % 181 - 90, ry = (i * 53) % 167 - 83; return `dungeon:${seed}:g1:${rx}:${ry}:dungeon-g1-${rx}-${ry}-${1000 + i}`; };
const saveAt = (seed: string, tier: number) => { const s: any = freshSave(); s.seed = seed; s.perception = { ...s.perception, aperture: tier ? APERTURE_THRESHOLDS[tier - 1] : 0 }; return s; };
const laid = (m: any) => JSON.stringify([m.tiles, m.objects, m.enemySpawns, m.name, m.width]);

// Computed on main before this change (the same loop, crossing variety absent): 240 crossings, a quarter of them histories pinned
// by earlier layout and theme pools, laid out and peopled as at load.
const OLD_DIGEST = '78aaa5ee5c52ba0d8336ba9b168eb7ca138e476d7b8ea86969696796db0c3e8b';

test('the version gate: old histories regenerate byte for byte; new crossings pin the version and their roster', () => {
  const hash = createHash('sha256');
  for (let i = 0; i < 240; i++) {
    const seed = `CVOLD${i % 7}`, id = crossingId(seed, i), s = saveAt(seed, TIERS[i % 5]);
    if (i % 4 === 0) s.consequences.dungeons[id] = { discovered: true, visits: 1, generatorVersion: 5, layoutVersion: 1, layoutPool: [1, 3, 4, 5][(i >> 2) % 4], themePool: [1, 2, 3][(i >> 2) % 3] };
    else s.consequences.dungeons[id] = { crossingVariety: 0 }; // a crossing first generated before this version
    const m: any = generatePinnedDungeon(s, id); populateDungeonEncounters(m, { monsterPack: true });
    assert.ok(!m.crossingPlan && !m.masonry && !m.encounterRoster && !m.tiles.some((t: any) => t.masonry), id);
    assert.ok(!(s.consequences.dungeons[id].crossingVariety >= 1) && s.consequences.dungeons[id].roster === undefined, `${id}: never gains the pin`);
    hash.update(laid(m));
  }
  assert.equal(hash.digest('hex'), OLD_DIGEST, 'every old crossing as it was');
  // a fresh crossing pins the version and its roster, and keeps them
  const s = saveAt('CVNEW', 13), id = crossingId('CVNEW', 3), a: any = generatePinnedDungeon(s, id), h = s.consequences.dungeons[id];
  assert.equal(h.crossingVariety, V.version); assert.ok(V.rosters[h.roster], h.roster); assert.equal(a.encounterRoster, h.roster);
  assert.ok(V.plans[a.crossingPlan] > 0);
  const b: any = generatePinnedDungeon(s, id); assert.equal(laid(b), laid(a), 'regenerates the same'); assert.equal(s.consequences.dungeons[id].roster, h.roster);
  // a saved record round-trips through JSON (additive fields, schema 14)
  const again = JSON.parse(JSON.stringify(s)), c: any = generatePinnedDungeon(again, id); assert.equal(laid(c), laid(a));
  // the Deep's own floors, and other dungeons, are not crossings
  const deep = saveAt('CVNEW', 13); generatePinnedDungeon(deep, 'building:CVNEW:-24:-16:hive:4r:f1'); assert.equal(deep.consequences.dungeons['building:CVNEW:-24:-16:hive:4r:f1'].crossingVariety, undefined);
});

test('rosters: six data-tabled rosters of creatures already in crossings; today\'s three are word for word', () => {
  assert.equal(Object.keys(V.rosters).length, 6); assert.ok(Object.isFrozen(V.rosters));
  for (const r of ['hollow', 'cistern', 'kiln']) assert.deepEqual(rosterEcology(r, true)!.slice(4), PACK_ECOLOGY_ADDITIONS[r], `${r}: the pack's additions`);
  const base = new Set(['ashling', 'veilMoth', 'coilStalker', 'rootBrute', 'glassMite', 'sparkWarden', 'cinderWisp', 'ashenHound', 'voidSentinel']);
  for (const [k, r] of Object.entries(V.rosters) as any) {
    assert.ok(r.base.length === 4 && r.pack.length >= 4 && r.pack.length <= 5, k);
    for (const [kind, role] of [...r.base, ...r.pack]) { assert.ok(base.has(kind) || (MONSTER_PACK[kind] && !MONSTER_PACK[kind].unique && !MONSTER_PACK[kind].prototypeOnly && !MONSTER_PACK[kind].canyon), `${k}: ${kind}`); assert.ok(['hunter', 'ambusher', 'skirmisher', 'blocker', 'keeper', 'ranged'].includes(role)); }
    assert.equal(rosterEcology(k, false)!.length, 4);
  }
  assert.equal(rosterEcology('nonesuch', true), null, 'an unknown pin falls back to the recipe (arenas.ts)');
});

test('the roster stream is independent of the recipe; depth gates it, theme and region weight it', () => {
  const n = 6000, by: any = {}, all: any = {};
  for (let i = 0; i < n; i++) { const id = crossingId(`CVR${i % 11}`, i), r = crossingRoster(`CVR${i % 11}`, id, { tier: 13 }), rec = dungeonRecipe(id); (by[rec] ||= {})[r] = (by[rec][r] || 0) + 1; all[r] = (all[r] || 0) + 1; }
  for (const k of Object.keys(V.rosters)) { const p = all[k] / n; assert.ok(Math.abs(p - 1 / 6) < .025, `${k}: about a sixth (${p.toFixed(3)})`);
    for (const rec of ['hollow', 'cistern', 'kiln']) { const m = Object.values(by[rec]).reduce((a: number, b: any) => a + b, 0) as number, q = (by[rec][k] || 0) / m; assert.ok(Math.abs(q - p) < .035, `${rec} crossings draw ${k} as often as any (${q.toFixed(3)} vs ${p.toFixed(3)})`); } }
  // depth: the first tiers keep today's three; the warband only from tier 6
  const seen = (tier: number) => { const s = new Set(); for (let i = 0; i < 1500; i++) s.add(crossingRoster('CVD', crossingId('CVD', i), { tier })); return s; };
  assert.deepEqual([...seen(0)].sort(), ['cistern', 'hollow', 'kiln']); assert.ok(seen(2).has('ossuary') && !seen(2).has('delve'));
  assert.ok(seen(3).has('delve') && !seen(5).has('warband') && seen(6).has('warband'));
  // a theme leans the draw without fixing it; so does a region, more gently
  const share = (opts: any, k: string) => { let c = 0; for (let i = 0; i < 3000; i++) if (crossingRoster('CVT', crossingId('CVT', i), { tier: 13, ...opts }) === k) c++; return c / 3000; };
  const crypt = share({ theme: 'boneCrypt' }, 'ossuary'), plain = share({}, 'ossuary'), frost = share({ region: 'frost' }, 'ossuary');
  assert.ok(crypt > .3 && crypt < .5, `a Bone Crypt leans to the ossuary (${crypt})`); assert.ok(share({ theme: 'boneCrypt' }, 'kiln') > .05, 'but never fixes it');
  assert.ok(frost > plain * 1.4 && frost < crypt, `a frost region leans less (${frost} vs ${plain})`);
  assert.ok(share({ theme: 'lavaBog' }, 'kiln') > share({}, 'kiln') * 1.5, 'a Lava Bog leans to the kiln');
});

test('a crossing\'s encounters come from its roster, and two same-recipe crossings no longer share their fight', () => {
  const kinds = (m: any) => [...new Set(m.enemySpawns.filter((e: any) => e.encounterSpawn).map((e: any) => e.kind))].sort();
  let sameRecipe = 0, overlap = 0; const per: any = {};
  for (let i = 0; i < 160; i++) {
    const seed = `CVE${i % 5}`, id = crossingId(seed, i), s = saveAt(seed, 13), m: any = generatePinnedDungeon(s, id); populateDungeonEncounters(m, { monsterPack: true });
    if (!s.consequences.dungeons[id].crossingVariety) { const hh = s.consequences.dungeons[id]; assert.ok(hh.deepAnnex || hh.mire || hh.groveAscent >= 1, id); continue; } // a Deep Annex, a Poison Crypt or a grove keeps its own
    const k = kinds(m), allowed = new Set(rosterEcology(m.encounterRoster, true)!.map(([q]) => q));
    for (const q of k) assert.ok(allowed.has(q), `${id}: ${q} is of the ${m.encounterRoster} roster`);
    (per[dungeonRecipe(id)] ||= []).push(k);
  }
  const jac = (a: string[], b: string[]) => { const B = new Set(b); const i = a.filter((x) => B.has(x)).length; return i / (a.length + b.length - i); };
  for (const list of Object.values(per) as string[][][]) for (let i = 0; i + 1 < list.length; i++) { overlap += jac(list[i], list[i + 1]); sameRecipe++; }
  assert.ok(overlap / sameRecipe < .5, `same-recipe crossings share ${(overlap / sameRecipe * 100).toFixed(0)}% of their kinds (73% before)`);
});

test('masonry: three palettes per unthemed recipe, today\'s first; built once for the standard view and Close View', () => {
  const src = readFileSync(new URL('../src/renderer.ts', import.meta.url), 'utf8');
  for (const recipe of ['hollow', 'cistern', 'kiln']) {
    const list = V.masonry[recipe]; assert.equal(list.length, 3, recipe);
    for (const kind of ['Floor', 'Wall']) { const m = src.match(new RegExp(`\\n  ${recipe}${kind}: \\["(#[0-9a-f]{6})", "(#[0-9a-f]{6})"\\]`)); assert.ok(m, `${recipe}${kind} in PAL`); assert.deepEqual(list[0][kind.toLowerCase()], [m![1], m![2]], `${recipe}${kind}: palette 0 is today's`); }
    const keys = Object.keys(list[0].accent).sort(); for (const p of list) { assert.deepEqual(Object.keys(p.accent).sort(), keys, `${recipe}: every palette has the same accents`); assert.ok(p.cv.wall.length === 3 && p.cv.floor.length === 3); }
    assert.notDeepEqual(list[1].floor, list[0].floor); assert.notDeepEqual(list[2].wall, list[1].wall);
  }
  assert.ok(/^const MASONRY_PAL = \[\], MASONRY_ACCENT = \[\];$/m.test(src), 'the tables are built once, at module load');
  // Close View: one theme per recipe and palette; a crossing with masonry takes it, a crossing without it what it took before
  assert.equal(Object.keys(CLOSE_VIEW_MASONRY.themes).length, 9);
  for (const id of Object.keys(CLOSE_VIEW_MASONRY.themes)) assert.ok((CLOSE_VIEW.themes as any)[id] && Object.isFrozen((CLOSE_VIEW.themes as any)[id].wall), id);
  assert.equal(closeViewTheme({ masonry: { recipe: 'cistern', palette: 1 }, tiles: [] }).id, 'masonry_cistern_1');
  assert.equal(closeViewTheme({ tiles: [] }).id, 'keep'); assert.equal(closeViewTheme({ masonry: { recipe: 'kiln', palette: 2 }, theme: 'frozen', tiles: [] }).id, 'deepFrozen');
  // generated: unthemed crossings carry their palette on the recipe's tiles (0 is left off); themed ones carry none
  const count = [0, 0, 0]; let themed = 0;
  for (let i = 0; i < 600; i++) {
    const seed = `CVM${i % 9}`, id = crossingId(seed, i), sv = saveAt(seed, 13), m: any = generatePinnedDungeon(sv, id);
    if (!sv.consequences.dungeons[id].crossingVariety) { assert.ok(!m.masonry); continue; }
    if (!m.masonry) { themed++; assert.ok(m.theme && !m.tiles.some((t: any) => t.masonry), `${id}: themed, no masonry`); continue; }
    const p = m.masonry.palette; count[p]++; assert.equal(p, crossingMasonry(seed, id)); assert.equal(m.masonry.recipe, m.recipe);
    for (const t of m.tiles) if (t.masonry !== undefined) assert.ok(t.masonry === p && p > 0, id); // (a Starfield's chasm may later re-lay a tile: the renderer reads the palette by kind)
    const own = m.tiles.filter((t: any) => t.kind === `${m.recipe}Floor` || t.kind === `${m.recipe}Wall`);
    assert.ok(own.every((t: any) => (t.masonry || 0) === p), `${id}: every tile of the recipe carries palette ${p}`);
  }
  for (const c of count) assert.ok(c > (600 - themed) / 3 * .75, `each palette about a third (${count})`);
});

// A base-movement solver: four-way steps over open, safe tiles, up at most one level, down at most two (no Tidemantle, robot or glider).
const ok = (t: any) => !!t && !t.blocked && !t.chasm && !t.pit && !LETHAL_KINDS.has(t.kind);
function reach(map: any) {
  const W = map.width, T = map.tiles, H = T.length / W, e = map.entry, seen = new Uint8Array(W * H), q = [e.y * W + e.x]; seen[q[0]] = 1;
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % W, y = (i - x) / W; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (seen[j] || !ok(T[j])) continue; const rise = (T[j].elev || 0) - (T[i].elev || 0); if (rise > 1 || rise < -2) continue; seen[j] = 1; q.push(j); } }
  return (o: any) => { const x = Math.round(o.x), y = Math.round(o.y); return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen[(y + dy) * W + x + dx] === 1); };
}

test('every plan is completable: ~1,000 crossings and their annexes over seeds and tiers, exit, guardian, chest and daises on foot', () => {
  const plans: any = {}, per: any = {};
  for (let i = 0; i < 1000; i++) {
    const seed = `CVS${i % 13}`, tier = [1, 3, 6, 9, 13, 17, 21, 25][i % 8], s = saveAt(seed, tier), base = crossingId(seed, i);
    for (const id of i % 4 === 0 ? [base, `${base}:aperture-annex`] : [base]) {
      const m: any = generatePinnedDungeon(s, id); populateDungeonEncounters(m, { monsterPack: true });
      if (!s.consequences.dungeons[id].crossingVariety) { const hh = s.consequences.dungeons[id]; assert.ok(hh.deepAnnex || hh.mire || hh.groveAscent >= 1 || /:annex[23]/.test(id), `${id}: only the rare places (and the groves, solved in tests/grove-ascent.test.ts) keep today's`); assert.ok(!m.crossingPlan); continue; }
      const plan = m.crossingPlan; assert.ok(V.plans[plan] > 0, id); plans[plan] = (plans[plan] || 0) + 1;
      const at = reach(m), guard = m.enemySpawns.find((e: any) => e.dungeonRole === 'gateWarden'), chest = m.objects.find((o: any) => o.id === 'dungeon-chest'), exit = m.objects.find((o: any) => o.kind === 'exit');
      assert.ok(exit && at(exit), `${id} (${plan}): the way out`); assert.ok(guard && at(guard), `${id} (${plan}): the guardian`); assert.ok(chest && at(chest), `${id} (${plan}): the chest`);
      for (const o of m.objects.filter((q: any) => q.kind === 'warpDais')) assert.ok(at(o), `${id}: ${o.id}`);
      for (const e of m.enemySpawns) assert.ok(at(e), `${id} (${plan}): ${e.id} can be reached (the hazard pass walks on foot)`);
      const plan2 = m.treasureAnnex; if (plan2?.threshold) assert.ok(at(plan2.threshold), `${id}: the annex's threshold`);
      // the plan's own shape
      const W = m.width, H = m.tiles.length / W, P = planPoints(plan, W, H, m.diagnostic.orientation, 0);
      if (plan === 'middle') assert.ok(Math.abs(guard.x - (W >> 1)) <= 0 && Math.abs(guard.y - (H >> 1)) <= 0, `${id}: the guardian at the heart`);
      if (plan === 'edge' || plan === 'wings') assert.deepEqual([m.entry.x, m.entry.y], [P.start.x, P.start.y], `${id}: the entry at an edge's middle`);
      if (plan === 'wings' || plan === 'sideVault') { assert.ok(Math.hypot(chest.x - guard.x, chest.y - guard.y) > 6, `${id}: the chest in its own room, away from the guardian`); }
      if (plan === 'corner') assert.ok(Math.hypot(chest.x - guard.x, chest.y - guard.y) <= 4.5, `${id}: today's chest beside the guardian`);
      (per[plan] ||= { n: 0, open: 0 }).n++;
    }
  }
  for (const k of Object.keys(V.plans)) assert.ok(plans[k] > 60, `${k} comes up (${plans[k]})`);
  const total = Object.values(plans).reduce((a: number, b: any) => a + b, 0) as number;
  assert.ok(Math.abs(plans.corner / total - V.plans.corner / 12) < .05, 'today\'s plan keeps its weight');
});

test('rare features keep their rates: the same crossings with and without crossing variety', () => {
  const keys = ['turningAnnex', 'treasureAnnex', 'deepAnnex', 'chasm', 'mire', 'dream', 'lidCrypt'], on: any = {}, off: any = {}; let n = 0, plain = [0, 0];
  for (let i = 0; i < 1400; i++) {
    const seed = `CVQ${i % 17}`, id = crossingId(seed, i), tier = [3, 9, 13, 21][i % 4];
    const a = saveAt(seed, tier), b = saveAt(seed, tier); a.consequences.dungeons[id] = { wending: 0 }; b.consequences.dungeons[id] = { crossingVariety: 0, wending: 0 }; // the Wending Deep's roll held (deep-annex.ts WENDING, added after)
    const ma: any = generatePinnedDungeon(a, id), mb: any = generatePinnedDungeon(b, id), ha = a.consequences.dungeons[id], hb = b.consequences.dungeons[id]; n++;
    for (const k of keys) { if (ha[k]) on[k] = (on[k] || 0) + 1; if (hb[k]) off[k] = (off[k] || 0) + 1; }
    plain[0] += ma.plain ? 1 : 0; plain[1] += mb.plain ? 1 : 0;
    for (const k of ['deepAnnex', 'chasm', 'mire', 'dream', 'lidCrypt']) assert.deepEqual(ha[k], hb[k], `${id}: ${k} rolls on its own stream`);
  }
  assert.equal(plain[0], plain[1], 'plain boxes as often');
  for (const k of ['turningAnnex', 'treasureAnnex']) { const d = Math.abs((on[k] || 0) - (off[k] || 0)) / n; assert.ok(d <= .006, `${k}: ${on[k] || 0} with, ${off[k] || 0} without (of ${n})`); }
});

test('determinism: the same seed and id give the same plan, palette, roster and map in any save, any order', () => {
  for (let i = 0; i < 40; i++) {
    const seed = `CVX${i % 3}`, id = crossingId(seed, i), a = saveAt(seed, 21), b = saveAt(seed, 21);
    generatePinnedDungeon(b, crossingId(seed, i + 500)); // another crossing first
    a.consequences.dungeons[id] = { wending: 0 }; b.consequences.dungeons[id] = { wending: 0 }; // the Wending Deep's roll held (added after): a crossing that rolls it has no plan
    const ma: any = generatePinnedDungeon(a, id), mb: any = generatePinnedDungeon(b, id); populateDungeonEncounters(ma, { monsterPack: true }); populateDungeonEncounters(mb, { monsterPack: true });
    assert.equal(laid(ma), laid(mb), id); assert.equal(a.consequences.dungeons[id].roster, b.consequences.dungeons[id].roster);
    assert.equal(ma.crossingPlan, crossingPlan(seed, id));
  }
});
