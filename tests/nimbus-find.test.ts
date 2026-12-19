// The Nimbus: a lead you earn (Tim, 2026-12-19; src/nimbus-find.ts v2, src/nimbus.ts). Hidden conditions read from the save grant a
// lead the normal way (a rumour with an area: the Journal's Quests → Rumours and the compass), placing the cloud-rest then, on
// unexplored ground round where she stands; the Relic Hunter tells it and hunts it. Found, it is a passive at every tier: its own
// slot before the Transit Lattice opens, a Lattice passive after (handed over once). Riding changes no traversal; mounts override it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { NIMBUS, NIMBUS_WORDS, nimbusHeld, nimbusOwned, nimbusWear, nimbusHandOver, nimbusSlot, nimbusRiding, nimbusPose, nimbusLift, ensureNimbus } from '../src/nimbus.ts';
import { NIMBUS_FIND, NIMBUS_QUEST, nimbusQuestMet, nimbusQuestCounts, nimbusFindCandidate, nimbusGrant, nimbusKeptLead, chooseNimbusFind, layNimbusFind, nimbusScent, openNimbusRest, nimbusLeadLive, nimbusArrive } from '../src/nimbus-find.ts';
import { NIMBUS_MODELS, NIMBUS_TRIANGLES, REST, drawNimbusRest } from '../src/nimbus-view.ts';
import { liveRumours, rumourZone, rumourLeads } from '../src/leads.ts';
import { CLOSE_VIEW_PROPS } from '../src/close-view.ts';
import { CLOSE_VIEW_EFFECT_MODELS } from '../src/close-view-companion-models.ts';
import { ROW_BY_ID, ownershipV0 } from '../src/progression.ts';
import { snapshotSave, splitSnapshot, assembleSave, validateJourney } from '../src/persistence.ts';
import { ensureLattice, latticeOpen, TRANSIT_LATTICE } from '../src/transit-lattice.ts';
import { toggleLatticePassive } from '../src/constellation.ts';
import { findRecord, revalidateLock, relicFoundCount } from '../src/relic-hunter.ts';
import { APERTURE_BANDS } from '../src/items.ts';

const KEY = NIMBUS.key, DT = 1 / 60;
const flat = () => ({ width: 32, height: 32, entry: { x: 4, y: 4 }, objects: [{ id: 'kept', kind: 'chest', x: 8, y: 8 }],
  tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false })) });
const fresh = (seed = 'NQ') => { const s: any = freshSave(); s.seed = seed; return s; };
// The hidden conditions met: far travel (explored sections well away from the test sites), a level, and some gliding.
function meet(s: any) { s.explored = { ...(s.explored || {}) }; for (let i = 0; i < NIMBUS_QUEST.all.explored; i++) s.explored[`${200 + i},200`] = true; s.level = NIMBUS_QUEST.all.level; s.feats = { ...(s.feats || {}), counts: { ...(s.feats?.counts || {}), fallDeaths: 0 } }; s.nimbus = { ...(s.nimbus || {}), quest: { ...(s.nimbus?.quest || {}), falls: NIMBUS_QUEST.any.falls } }; return s; }
const openLattice = (s: any) => { s.perception.aperture = APERTURE_BANDS[TRANSIT_LATTICE.openTier].threshold; s.farArray = { ...(s.farArray || {}), listeners: 1 }; ensureLattice(s); return s; };
const granted = (seed = 'NQ', at = [0, 0], spider = false) => { const s = meet(fresh(seed)); if (spider) s.relicHunt.spider.owned = true; const g = nimbusGrant(s, at[0], at[1], spider); return { s, g }; };
const laid = (s: any) => { const f = s.nimbus.find, map: any = flat(); return { map, o: layNimbusFind(map, s, f.rx, f.ry, true) as any }; };

test('hidden conditions grant the lead once: all of `all`, one of `any`; never told; a fresh journey places nothing', () => {
  const s = fresh(); assert.equal(nimbusQuestMet(s), false); assert.equal(nimbusGrant(s, 0, 0), null); assert.equal(s.nimbus.find, null, 'no fixed placement any more');
  meet(s); s.nimbus.quest.falls = 0; assert.equal(nimbusQuestMet(s), false, 'one of `any` is needed');
  for (const [k, set] of [['falls', (q: any) => { q.nimbus.quest.falls = NIMBUS_QUEST.any.falls; }], ['skyway', (q: any) => { q.feats.counts.summitSkyways = 1; }], ['hunts', (q: any) => { q.relicHunt.spider.finds = NIMBUS_QUEST.any.hunts; }], ['peaks', (q: any) => { q.relicHunt.region = { ...(q.relicHunt.region || {}), weights: { peaks: NIMBUS_QUEST.any.peaks } }; }]] as const) {
    const q = meet(fresh(`ANY-${k}`)); q.nimbus.quest.falls = 0; set(q); assert.ok(nimbusQuestMet(q), k); assert.ok(nimbusQuestCounts(q)[k] >= NIMBUS_QUEST.any[k]); }
  const low = meet(fresh()); low.level = NIMBUS_QUEST.all.level - 1; assert.equal(nimbusQuestMet(low), false, 'all of `all`');
  const { s: g1, g } = granted('ONCE', [3, -2]); assert.ok(g?.rumour); assert.equal(nimbusGrant(g1, 3, -2), null, 'once'); assert.equal(nimbusGrant(g1, 9, 9), null);
  assert.equal(g.rumour.kind, 'nimbus'); assert.match(g.rumour.text, /sections off/); assert.doesNotMatch(g.rumour.text + g.detail, /level|explored|fall|condition/i, 'the conditions are never told');
});

test('the site is placed only at grant time: deterministic, on unexplored unseen ground, 8 to 16 sections round where she stands', () => {
  const a = granted('PLACE', [5, 7]), b = granted('PLACE', [5, 7]); assert.deepEqual(a.s.nimbus.find, b.s.nimbus.find, 'the same seed and place, the same site');
  const f = a.s.nimbus.find, d = Math.max(Math.abs(f.rx - 5), Math.abs(f.ry - 7)); assert.ok(d >= NIMBUS_FIND.rings.min && d <= NIMBUS_FIND.rings.max, `${d}`); assert.equal(f.v, 2); assert.deepEqual([f.ox, f.oy], [5, 7]);
  assert.notDeepEqual(granted('PLACE', [-40, 3]).s.nimbus.find, f, 'from elsewhere, elsewhere');
  const s = meet(fresh('SEEN')); const c0 = nimbusFindCandidate(s.seed, 0, 0, 0); s.atlas = { [`${c0.rx},${c0.ry}`]: {} }; nimbusGrant(s, 0, 0); assert.notDeepEqual([s.nimbus.find.rx, s.nimbus.find.ry], [c0.rx, c0.ry], 'seen ground is skipped');
  assert.equal(NIMBUS_FIND.key, 'nimbus-find:v2'); for (const k of ['injector-find', 'architects-compass-find', 'greatbow-find', 'strider-rig', 'region-leads']) assert.doesNotMatch(readFileSync(`src/${k}.ts`, 'utf8'), /nimbus-find:v2/);
});

test('the lead is in Quests (Rumours) with an area for the compass; the scent stays; it is gone once found', () => {
  const { s } = granted('LEAD', [0, 0]); assert.equal(rumourLeads(s).length, 0, 'nimbusGrant is pure: the Game records it');
  const t = meet(fresh('LEAD-GAME')); const h: any = new Game(t, 0); h.rx = 1; h.ry = 1; h.loadArea('overworld', false);
  const rows = rumourLeads(t), row = rows.find((r: any) => r.id === NIMBUS_FIND.lead.id); assert.ok(row, 'a Quests entry'); assert.deepEqual(row.at, { rx: t.nimbus.find.rx, ry: t.nimbus.find.ry }); assert.ok(row.zone && row.zone.r >= 2, 'an area for the compass, not a pin');
  assert.ok(h.questNotices.some((q: any) => q.title === NIMBUS_FIND.lead.banner), 'a banner'); assert.ok(liveRumours(t).some((r: any) => r.kind === 'nimbus'));
  const f = t.nimbus.find; assert.match(nimbusScent(t, f.rx - 1, f.ry) || '', /east, one section/); assert.equal(nimbusScent(t, f.rx + 3, f.ry), null);
  const { o } = laid(t); openNimbusRest(t, o); assert.equal(nimbusLeadLive(t, row), false); assert.ok(!liveRumours(t).some((r: any) => r.kind === 'nimbus'), 'gone once found');
});

test('the Relic Hunter tells the lead, hunts the rest when it hunts nothing else, and senses it as a relic', () => {
  const t = meet(fresh('SPIDER')); t.relicHunt.spider.owned = true; const h: any = new Game(t, 0); h.rx = 0; h.ry = 0; h.loadArea('overworld', false);
  const r = liveRumours(t).find((q: any) => q.kind === 'nimbus'); assert.ok(r); assert.match(r.text, /Relic Hunter/);
  const lock = t.relicHunt.spider.lock; assert.ok(lock && lock.field === 'nimbus' && lock.rx === t.nimbus.find.rx && lock.ry === t.nimbus.find.ry, 'it walks her there');
  assert.equal(findRecord(t, 'nimbus'), t.nimbus.find, 'a relic source it reads'); assert.equal(revalidateLock(t, 'overworld', 'x'), false, 'the lock holds while the rest waits');
  const m = migrateSave(JSON.parse(JSON.stringify(t))); assert.equal(m.relicHunt.spider.lock?.field, 'nimbus', 'the hunt survives a reload');
  const busy = meet(fresh('SPIDER-BUSY')); busy.relicHunt.spider.owned = true; const b: any = new Game(busy, 0); b.rx = 0; b.ry = 0; b.map = flat(); busy.relicHunt.spider.lock = { id: 'x', src: 'object', area: 'a', object: 'b', name: 'n', cls: 'relic' }; nimbusArrive(b, true, true);
  assert.equal(busy.relicHunt.spider.lock?.id, 'x', 'never takes over a hunt under way'); assert.ok(liveRumours(busy).some((q: any) => q.kind === 'nimbus'));
  const { o } = laid(t); const before = relicFoundCount(t); openNimbusRest(t, o); assert.equal(relicFoundCount(t), before + 1, 'a relic-class find, counted');
});

test('laid only on first sight as its section\'s last object; a section that cannot host passes it on and the lead follows', () => {
  const { s } = granted('LAY', [0, 0]), f = s.nimbus.find, i0 = f.i;
  const map: any = flat(), tiles = JSON.stringify(map.tiles), objs = JSON.stringify(map.objects), o: any = layNimbusFind(map, s, f.rx, f.ry, true);
  assert.equal(o.kind, 'nimbusRest'); assert.equal(JSON.stringify(map.tiles), tiles, 'no tile edited'); assert.equal(JSON.stringify(map.objects.slice(0, -1)), objs);
  assert.equal(layNimbusFind(map, s, f.rx, f.ry, true), null, 'one only'); assert.deepEqual(layNimbusFind(flat(), s, f.rx, f.ry, false), o, 'laid again where it was');
  const t = meet(fresh('PASS')); const h: any = new Game(t, 0); h.rx = 0; h.ry = 0; h.loadArea('overworld', false); const q = t.nimbus.find, first = [q.rx, q.ry];
  h.rx = q.rx; h.ry = q.ry; h.map = { ...flat(), settlement: true }; nimbusArrive(h, false, true); // cannot host (never first sight here)
  const q2 = t.nimbus.find; assert.ok(q2 && q2.i > i0 - 1 && !(q2.rx === first[0] && q2.ry === first[1]), 'passed on'); const r = liveRumours(t).find((x: any) => x.kind === 'nimbus'); assert.deepEqual([r.rx, r.ry], [q2.rx, q2.ry], 'the lead follows');
});

test('existing ground is unchanged: sections load byte-identically before any grant, and a 1328 site is kept or converted', () => {
  const run = (on: boolean) => { const s = fresh('WORLD-SAME'); if (!on) s.nimbus = { v: 2, owned: true, find: null }; const g: any = new Game(s, 0); const out: any = {};
    for (const [rx, ry] of [[0, 0], [1, 0], [0, 1], [-2, 3], [5, -4]]) { g.rx = rx; g.ry = ry; g.loadArea('overworld', false); out[`${rx},${ry}`] = JSON.stringify({ tiles: g.map.tiles, objects: g.map.objects }); }
    return out; };
  assert.deepEqual(run(true), run(false), 'the Nimbus touches no section before its lead');
  // 1328 (v 1): a site chosen but never laid (never seen) is dropped; a laid one is kept where it is, its lead told once
  const unlaid: any = JSON.parse(JSON.stringify(fresh('V1-UNLAID'))); unlaid.nimbus = { v: 1, owned: false, ride: true, find: { v: 1, i: 0, rx: 20, ry: 9, state: 'waiting' } };
  const mu = migrateSave(unlaid); assert.equal(mu.nimbus.find, null); assert.equal(mu.nimbus.quest.granted, false);
  const kept: any = JSON.parse(JSON.stringify(fresh('V1-LAID'))); kept.nimbus = { v: 1, owned: false, ride: true, find: { v: 1, i: 0, rx: 20, ry: 9, state: 'waiting', x: 12, y: 14, place: 2 } };
  const mk = migrateSave(kept); assert.deepEqual(mk.nimbus.find, { v: 1, i: 0, rx: 20, ry: 9, state: 'waiting', x: 12, y: 14, place: 2 }, 'kept where it is'); assert.equal(nimbusGrant(meet(mk), 0, 0), null, 'no second site');
  const lead = nimbusKeptLead(mk, 18, 9); assert.ok(lead?.rumour); assert.match(lead.rumour.text, /east/); assert.equal(nimbusKeptLead(mk, 18, 9), null, 'told once');
  const map: any = flat(); assert.equal(layNimbusFind(map, mk, 20, 9, false).x, 12, 'laid again at its 1328 tile');
});

test('found: a passive at every tier. Before the Lattice opens its own free slot (equip, unequip); the hand-over as it opens (free slot, full slots); a Lattice pick after', () => {
  // before the Lattice opens: found at the rest, equipped in its own slot
  const s = granted('TIER', [0, 0]).s; assert.equal(latticeOpen(s), false); const { o } = laid(s); const h: any = new Game(s, 0); h.map = { ...flat(), objects: [o] }; h.area = 'overworld'; Object.assign(h.player, { x: o.x, y: o.y + .6 });
  const r = h.interact('open', o.id); assert.equal(r.first, true); assert.ok(nimbusOwned(s)); assert.equal(s.nimbus.worn, true); assert.ok(nimbusHeld(s), 'riding at once, before the Lattice'); assert.equal(nimbusSlot(s), 'own');
  assert.equal(ownershipV0(s)[KEY], 'owned'); assert.ok(nimbusWear(s, false).ok); assert.equal(nimbusHeld(s), false); assert.ok(nimbusWear(s, true).ok); assert.ok(nimbusHeld(s));
  assert.equal(toggleLatticePassive(s, KEY).ok, false, 'no Lattice yet');
  // the hand-over, a free slot: carried in; said once
  const a: any = JSON.parse(JSON.stringify(s)); openLattice(a); const ha = nimbusHandOver(a); assert.equal(ha.moved, true); assert.equal(ha.message, NIMBUS_WORDS.handed); assert.ok(a.lattice.passives.includes(KEY)); assert.ok(nimbusHeld(a)); assert.equal(nimbusSlot(a), 'lattice'); assert.equal(nimbusHandOver(a), null, 'once');
  assert.equal(nimbusWear(a, false).ok, false, 'its own slot is gone: the Lattice holds it');
  // full slots: left unequipped, said once
  const b: any = JSON.parse(JSON.stringify(s)); openLattice(b); b.lattice.passives = ['field:sanctum', 'field:tempo']; const hb = nimbusHandOver(b); assert.equal(hb.moved, false); assert.equal(hb.message, NIMBUS_WORDS.full); assert.equal(nimbusHeld(b), false); assert.equal(nimbusHandOver(b), null);
  b.lattice.passives = ['field:sanctum']; assert.ok(toggleLatticePassive(b, KEY).ok, 'set in the Lattice afterwards'); assert.ok(nimbusHeld(b));
  // unequipped before: handed over unequipped, silently
  const c: any = JSON.parse(JSON.stringify(s)); c.nimbus.worn = false; openLattice(c); const hc = nimbusHandOver(c); assert.equal(hc.message, null); assert.equal(nimbusHeld(c), false);
  // through the Game: the hand-over is said as an area loads
  const d: any = JSON.parse(JSON.stringify(s)); openLattice(d); const gd: any = new Game(d, 0); gd.rx = 0; gd.ry = 0; gd.loadArea('overworld', false); assert.ok(d.lattice.passives.includes(KEY)); assert.ok(gd.questNotices.some((q: any) => q.detail === NIMBUS_WORDS.handed));
  // found after the Lattice opened: a free Lattice slot at once
  const e = openLattice(granted('LATE', [0, 0]).s); const le = laid(e); const ge: any = new Game(e, 0); ge.map = { ...flat(), objects: [le.o] }; ge.area = 'overworld'; Object.assign(ge.player, { x: le.o.x, y: le.o.y + .6 }); ge.interact('open', le.o.id); assert.ok(e.lattice.passives.includes(KEY)); assert.ok(nimbusHeld(e));
});

test('riding changes no traversal: lethal ground fells her the same, a wall stops her the same, no height is read from the cloud', () => {
  const run = (on: boolean, kind: string, extra: any = {}) => { const s: any = openLattice(fresh('TRAV')); s.nimbus = { v: 2, owned: on, handed: true }; s.lattice.passives = on ? [KEY] : []; const g: any = new Game(s, 0);
    g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => { const x = i % 32, y = Math.floor(i / 32), hit = x >= 10 && x <= 12; return { x, y, kind: hit ? kind : 'ash', blocked: false, ...(hit ? extra : {}) }; }) };
    g.area = 'dungeon'; Object.assign(g.player, { x: 6, y: 10, facing: 'right', hp: 100 }); g.enemies = []; let t = 1000; const w = { state: { x: 1, y: 0 }, consume: () => false, held: () => false, reset() {} };
    for (let i = 0; i < 150; i++) { t += 1000 / 60; g.update(1 / 60, w, t); } return { felled: /Felled/.test(String(g.message)), x: g.player.x, riding: nimbusRiding(g) }; };
  for (const kind of ['abyss', 'lava', 'dungeonWater', 'canyon']) { const a = run(false, kind), b = run(true, kind); assert.equal(a.felled, true, kind); assert.equal(b.felled, true, `${kind}: the cloud saves no one`); }
  const c0 = run(false, 'wall', { blocked: true }), c1 = run(true, 'wall', { blocked: true }); assert.ok(c0.x < 10 && c1.x < 10, `a wall stops both (${c0.x.toFixed(2)}, ${c1.x.toFixed(2)})`); assert.ok(Math.abs(c0.x - c1.x) < .05, 'at the same place: collision is her own');
  const game = readFileSync('src/game.ts', 'utf8'); assert.doesNotMatch(game, /nimbusLift/, 'its hover is drawn only'); assert.equal((game.match(/nimbusRiding\(/g) || []).length, 1, 'only the dodge asks whether she rides (and nimbusSpeed, the pace)');
  for (const f of ['src/nimbus.ts', 'src/nimbus-view.ts']) assert.doesNotMatch(readFileSync(f, 'utf8'), /\.elev\s*=|skyAir\s*=|\.fall\s*=|swimming\s*=|blocked\s*=/, `${f} writes no traversal state`);
});

test('the riding pose: no walk cycle, a lean into her travel and a sway; actions keep their own; reduced motion still', () => {
  const s: any = openLattice(meet(fresh('POSE'))); s.nimbus = { v: 2, owned: true, handed: true }; s.lattice.passives = [KEY]; const g: any = new Game(s, 0); g.area = 'dungeon';
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) }; Object.assign(g.player, { x: 6, y: 10, hp: 100 }); g.enemies = [];
  let t = 1000; const w = { state: { x: 1, y: 0 }, consume: () => false, held: () => false, reset() {} }; for (let i = 0; i < 40; i++) { t += 1000 / 60; g.update(1 / 60, w, t); }
  const p = nimbusPose(g, t); assert.ok(p && p.std > 0 && p.cv > 0, `leans into a rightward run (${p?.std}, ${p?.cv})`); assert.ok(p.cv <= 1 && Number.isFinite(p.std));
  g.player.attackUntil = t + 200; assert.equal(nimbusPose(g, t), null, 'an attack plays its own pose'); g.player.attackUntil = 0; g.player.dodgeUntil = t + 100; assert.equal(nimbusPose(g, t), null, 'and a dodge'); g.player.dodgeUntil = 0;
  g.presentation = { ...(g.presentation || {}), reduceMotion: true }; const q = nimbusPose(g, t); assert.equal(q.std, 0); assert.equal(q.cv, 0); assert.equal(nimbusLift(g, t), nimbusLift(g, t + 777));
  const r = readFileSync('src/renderer.ts', 'utf8'), cv = readFileSync('src/close-view.ts', 'utf8'); assert.match(r, /STD_RIDE \? 0 : Math\.floor\(p\.walkPhase/); assert.match(cv, /if \(rp\) \{ input\.speed = 0; input\.accel = rp\.cv; \}/);
});

test('saves: additive at schema 14, unknown fields kept, junk normalised; 1326 and 1328 migrate; exact resume through the save path', () => {
  const a = fresh(); assert.deepEqual(a.nimbus, { v: 2, owned: false, worn: false, handed: false, find: null, quest: { granted: false, told: false, tryAt: -1 } }); assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(a))).nimbus, a.nimbus);
  const s1326: any = JSON.parse(JSON.stringify(openLattice(fresh('OLD-1326')))); delete s1326.nimbus; s1326.lattice.passives = [KEY]; const m6 = migrateSave(s1326); assert.equal(m6.nimbus.owned, true); assert.ok(m6.lattice.passives.includes(KEY)); assert.ok(nimbusHeld(m6), 'found and equipped'); assert.equal(m6.nimbus.handed, true);
  const s1328: any = JSON.parse(JSON.stringify(fresh('OLD-1328'))); s1328.nimbus = { v: 1, owned: true, ride: true, find: null }; const m8 = migrateSave(s1328); assert.equal(m8.nimbus.owned, true); assert.equal(m8.nimbus.worn, true); assert.ok(nimbusHeld(m8), 'riding on: equipped'); assert.equal('ride' in m8.nimbus, false);
  const off: any = JSON.parse(JSON.stringify(s1328)); off.nimbus.ride = false; assert.equal(migrateSave(off).nimbus.worn, false);
  for (const junk of [null, 7, 'x', [], { owned: 'yes', find: { rx: 'a' }, quest: 3 }, { find: { i: 1, rx: 2, ry: 3, state: 'odd' } }]) { const j: any = JSON.parse(JSON.stringify(fresh('JUNK'))); j.nimbus = junk; const n = migrateSave(j).nimbus; assert.equal(n.v, 2); assert.equal(typeof n.owned, 'boolean'); assert.equal(n.find, null); assert.equal(n.quest.granted, false); }
  const k: any = JSON.parse(JSON.stringify(fresh('KEEP'))); k.nimbus.future = { a: 1 }; assert.deepEqual(migrateSave(k).nimbus.future, { a: 1 });
  const { s } = granted('RESUME', [0, 0]); laid(s); const g: any = new Game(s, 0); const { main, puts } = splitSnapshot(snapshotSave(g.exportSnapshot(1000)));
  const v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts)))); assert.equal(v.health, 'healthy', v.error); assert.deepEqual(v.save.nimbus, s.nimbus, 'the site, its place and the quest');
  assert.ok(ensureNimbus(v.save));
});

test('the rest: an original look in both views, bounded, a Close View prop; the progression row says how it is found', () => {
  for (const k of ['nimbusRest', 'nimbusRestEmpty']) { assert.ok(NIMBUS_TRIANGLES[k] > 0 && NIMBUS_TRIANGLES[k] <= 256, `${k}: ${NIMBUS_TRIANGLES[k]}`); assert.equal(CLOSE_VIEW_EFFECT_MODELS[k], NIMBUS_MODELS[k]); assert.equal(CLOSE_VIEW_PROPS.objects[k], k); }
  assert.deepEqual([...CLOSE_VIEW_PROPS.glow.nimbusRest], [...REST.glow]);
  let calls = 0; const rec: any = new Proxy({}, { get: (o: any, k) => k in o ? o[k] : (...a: any[]) => { calls++; for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), String(k)); }, set: (o: any, k, v) => { o[k] = v; return true; } });
  drawNimbusRest(rec, { x: 5, y: 5, state: 'closed' }, 40, 1234, false); drawNimbusRest(rec, { x: 5, y: 5, state: 'opened' }, 40, 1234, true); assert.ok(calls > 10);
  const row = ROW_BY_ID[KEY]; assert.match(row.v0.how, /lead/); assert.equal(row.group, 'lattice');
  const src = readFileSync('src/nimbus-find.ts', 'utf8'); assert.doesNotMatch(src, /localStorage|indexedDB|persistence\.ts|proving-ground/);
  assert.equal(chooseNimbusFind(fresh()), null);
});

test('a death by falling (a pit, a chasm or a lethal drop) counts toward the lead; lava does not (Tim, 2026-12-19)', () => {
  const g: any = new Game(fresh('FALLS'), 0); g.loadArea('overworld');
  const n = () => Number(g.save.nimbus?.quest?.falls) || 0, inp = { reset() {}, consume() {} };
  g.player.hp = 0; g.resolveDeath(1000, inp, true, 'abyss'); assert.equal(n(), 1, 'a pit');
  g.player.hp = 0; g.resolveDeath(2000, inp, true, 'lava'); assert.equal(n(), 1, 'lava is no fall');
  g._fatalFall = true; g.player.hp = 0; g.resolveDeath(3000, inp, false, null); assert.equal(n(), 2, 'a lethal drop');
  assert.equal(NIMBUS_QUEST.any.falls, 150);
});
