// The Cleaving Rite (Tim, 2027-01-02): at the Refuge's Shrine of Immersion, cut ground reached by the Crown Sling alone from the map,
// around one landing: a block one Atlas page wide (51 × 51), in three bands of 17 rows, 20 Divine Viscera a band with something to
// cut. Only sling-reached sections go; walked ground, protected places and the ground she stands in never; farthest reach (and so
// the farthest-reach beasts) falls; the save round-trips; the cleave is idempotent and refused without the viscera.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, reachRing, listenerRing, watcherRing } from '../src/game.ts';
import { CLEAVING_RITE, cleave, cleavingChoices, cleavingPreview, slingGround, firstEntry, cleavedSection, noteSlingLanding, ensureCleavingRite, bandRows } from '../src/cleaving-rite.ts';
import { farthest } from '../src/quests.ts';
import { ATLAS_PAGES } from '../src/atlas-view.ts';
import { validActions } from '../src/interactions.ts';
import { IMMERSION } from '../src/immersion.ts';

const K = (x, y) => `${x},${y}`;
// A journey: walked ground from the Refuge east to x = 30 (row 0), and a sling landing at (300, 0) whose island fills
// x 290..310, rows y0..y1. `viscera` held.
function journey({ y0 = -3, y1 = 3, viscera = 100, land = [300, 0], seed = 'CLEAVE-1' } = {}) {
  const s: any = freshSave(); s.seed = seed; s.skylands = { ...(s.skylands || {}), viscera };
  for (let x = 0; x <= 30; x++) s.explored[K(x, 0)] = true;
  for (let y = y0; y <= y1; y++) for (let x = 290; x <= 310; x++) s.explored[K(x, y)] = true;
  noteSlingLanding(s, land[0], land[1]);
  return s;
}
const wallet = (s) => ({ have: () => s.skylands.viscera, spend: (n) => { s.skylands.viscera -= n; } });
const HOME = { rx: 0, ry: 0 };

test('the table: one Atlas page wide, three bands of 17 rows, 20 a band', () => {
  assert.equal(2 * CLEAVING_RITE.half + 1, ATLAS_PAGES.size, 'the block is one page wide');
  assert.equal(CLEAVING_RITE.bands, 3); assert.equal(CLEAVING_RITE.bandCost, 20);
  assert.deepEqual([0, 1, 2].map((b) => bandRows(0, b)), [[-25, -9], [-8, 8], [9, 25]], 'north, middle (the landing\'s) and south');
});

test('only ground reached by sling alone is offered; walked ground and a piece reached another way are not', () => {
  const s = journey();
  s.explored[K(0, 400)] = true; s.explored[K(1, 400)] = true; // a far piece reached without the sling (a displacement): no anchor
  noteSlingLanding(s, 20, 0); // a landing on walked ground: joined to the Refuge's, so walked
  const g = slingGround(s);
  assert.equal(g.sling.size, 21 * 7, 'the island round the landing, whole');
  assert.ok(!g.sling.has(K(0, 400)) && !g.sling.has(K(20, 0)) && g.main.has(K(30, 0)));
  const list = cleavingChoices(s, HOME); assert.equal(list.length, 1); assert.equal(list[0].key, K(300, 0)); assert.equal(list[0].dir, 'E'); assert.equal(list[0].dist, 300);
  // walk the gap home: it is walked ground then, and nothing is offered
  for (let x = 31; x < 290; x++) s.explored[K(x, 0)] = true;
  assert.equal(cleavingChoices(s, HOME).length, 0, 'joined to the Refuge: never cut');
});

test('a cleave cuts only the chosen bands\' sling-reached sections; walked ground and everything outside the block stay', () => {
  const s = journey({ y0: -30, y1: 30 }), walked = Object.keys(s.explored).filter((k) => Number(k.split(',')[0]) <= 30);
  const r = cleave(s, K(300, 0), 'middle', HOME, wallet(s));
  assert.ok(r.ok, r.message); assert.equal(r.cost, 20); assert.equal(r.n, 21 * 17, 'the middle band: 17 rows of the island');
  for (let y = -30; y <= 30; y++) for (let x = 290; x <= 310; x++) assert.equal(!!s.explored[K(x, y)], y < -8 || y > 8, `(${x}, ${y})`);
  for (const k of walked) assert.equal(s.explored[k], true, `walked ${k} stays`);
  assert.equal(s.skylands.viscera, 80);
  // the pieces left north and south keep their right to be cut (remnants), each its own choice now
  const left = cleavingChoices(s, HOME); assert.equal(left.length, 2); assert.ok(left.every((c) => c.kind === 'remnant'));
  const north = left.find((c) => c.ry < 0); assert.equal(north.ry, -9, 'the remnant\'s anchor: its section nearest the cut');
});

test('the band costs: middle 20, middle and a side 40, the whole block 60; rows past the block stay', () => {
  for (const [id, cost, rows] of [['middle', 20, [-8, 8]], ['north', 40, [-25, 8]], ['south', 40, [-8, 25]], ['all', 60, [-25, 25]]] as const) {
    const s = journey({ y0: -30, y1: 30 }), before = s.skylands.viscera, r = cleave(s, K(300, 0), id, HOME, wallet(s));
    assert.ok(r.ok, r.message); assert.equal(r.cost, cost, id); assert.equal(before - s.skylands.viscera, cost);
    assert.equal(r.n, 21 * (rows[1] - rows[0] + 1), `${id}: the island's sections in those rows`);
    assert.equal(s.explored[K(300, rows[0] - 1)], true); assert.equal(s.explored[K(300, rows[1] + 1)], true);
    assert.ok(!s.explored[K(290, rows[0])] && !s.explored[K(310, rows[1])]);
  }
});

test('a band with nothing to cut is skipped and free', () => {
  const s = journey({ y0: -8, y1: 20 }), c = cleavingChoices(s, HOME)[0];
  assert.deepEqual(c.counts, [0, 21 * 17, 21 * 12]);
  assert.deepEqual(c.options.map((o) => [o.id, o.cost]), [['middle', 20], ['south', 40]], 'north adds nothing, so "middle and north" and "all" are the same as their cheaper twins');
  assert.equal(cleave(s, K(300, 0), 'all', HOME, wallet(s)).ok, false, 'not offered');
  const r = cleave(s, K(300, 0), 'south', HOME, wallet(s)); assert.ok(r.ok); assert.equal(r.cost, 40); assert.equal(s.skylands.viscera, 60);
  assert.equal(slingGround(s).sling.size, 0, 'the whole island cut');
});

test('farthest reach, the beasts\' ring, the Listener\'s and the Watcher\'s fall with the cut', () => {
  const s = journey();
  const far = Math.floor(farthest(s)); assert.equal(far, Math.floor(Math.hypot(310, 3)));
  assert.equal(reachRing(s, 0, 0), far); assert.equal(listenerRing(s), far); assert.equal(watcherRing(s), far);
  const p = cleavingPreview(s, K(300, 0), 'middle', HOME, 100); assert.equal(p.from, far); assert.equal(p.to, 30, 'the preview says where it falls to');
  assert.ok(cleave(s, K(300, 0), 'middle', HOME, wallet(s)).ok);
  assert.equal(Math.floor(farthest(s)), 30); assert.equal(reachRing(s, 0, 0), 30); assert.equal(listenerRing(s), 30); assert.equal(watcherRing(s), 30);
});

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
test('a hunted Questing Beast met after the cut is scaled to what is left, and one on the map rescales at once', () => {
  const meet = (s) => { s.level = 30; s.perception.aperture = 1e6; s.questingBeast = { v: 1, cycle: 0, cooldown: 0, active: { rx: 20, ry: 5, tries: 0 }, slain: 0, escaped: 0 };
    for (const id of Object.keys(s.worldBeasts || {})) { s.worldBeasts[id].active = null; s.worldBeasts[id].cooldown = 1e9; }
    const g: any = new Game(s, 0); g.paused = false; s.session.paused = false; g.rx = 20; g.ry = 5; g.loadArea('overworld', false); g.update(1 / 30, idle, 1000);
    const e = g.enemies.find((q) => q.questingBeast); assert.ok(e, 'the beast is there'); return { g, e }; };
  const a = meet(journey()), far = reachRing(a.g.save, 20, 5); assert.ok(a.e.threatRing >= 300 && a.e.threatRing === far);
  const hp = a.e.maxHp;
  assert.ok(cleave(a.g.save, K(300, 0), 'middle', { rx: 20, ry: 5 }, wallet(a.g.save)).ok);
  a.g._reachMap = null; a.g.reachBeasts(); // what Game.cleavingRite does after the cut
  assert.equal(a.e.threatRing, reachRing(a.g.save, 20, 5)); assert.ok(a.e.threatRing < 300 && a.e.maxHp < hp, 'weaker, at once');
  const b = journey(); assert.ok(cleave(b, K(300, 0), 'middle', HOME, wallet(b)).ok);
  const met = meet(b); assert.equal(met.e.threatRing, a.e.threatRing); assert.equal(met.e.maxHp, a.e.maxHp, 'met fresh after the cut: the same strength');
});

test('never while she stands within the chosen ground', () => {
  const s = journey({ y0: -30, y1: 30 }), before = JSON.stringify(s);
  const r = cleave(s, K(300, 0), 'middle', { rx: 305, ry: 2 }, wallet(s)); assert.equal(r.ok, false); assert.equal(r.message, CLEAVING_RITE.text.here);
  assert.equal(JSON.stringify(s), before, 'nothing changed');
  assert.ok(cleave(s, K(300, 0), 'middle', { rx: 305, ry: -20 }, wallet(s)).ok, 'standing in the north band, the middle alone may go');
  const t = journey({ y0: -30, y1: 30 }); assert.equal(cleave(t, K(300, 0), 'north', { rx: 305, ry: -20 }, wallet(t)).ok, false, 'but not the north with it');
});

test('not enough Divine Viscera: refused, nothing changed', () => {
  const s = journey({ viscera: 19 }), before = JSON.stringify(s);
  const r = cleave(s, K(300, 0), 'middle', HOME, wallet(s)); assert.equal(r.ok, false); assert.equal(r.message, CLEAVING_RITE.text.poor(20, 19));
  assert.equal(JSON.stringify(s), before);
  const t = journey({ y0: -30, y1: 30, viscera: 59 }); assert.equal(cleave(t, K(300, 0), 'all', HOME, wallet(t)).ok, false, '59 for the whole block');
  assert.ok(cleave(t, K(300, 0), 'north', HOME, wallet(t)).ok); assert.equal(t.skylands.viscera, 19);
});

test('idempotent: the same cleave again finds nothing and spends nothing', () => {
  const s = journey(); assert.ok(cleave(s, K(300, 0), 'middle', HOME, wallet(s)).ok);
  const after = JSON.stringify(s), r = cleave(s, K(300, 0), 'middle', HOME, wallet(s));
  assert.equal(r.ok, false); assert.equal(r.message, CLEAVING_RITE.text.gone); assert.equal(JSON.stringify(s), after);
  assert.equal(s.cleavingRite.cleaves, 1);
});

test('what goes with the cut: lit Wayglasses, the respawn, the waypoint, marks, the sling log; protected towns and the atlas pins stay', () => {
  const s = journey();
  s.atlas ||= {}; s.atlas[K(300, 0)] = { terrain: 'ash', landscapeVersion: 30 }; s.atlas[K(20, 0)] = { terrain: 'ash' };
  s.checkpoints[K(300, 1)] = { rx: 300, ry: 1, x: 10, y: 10, name: 'Crown Rest', crown: true }; s.checkpoints[K(20, 0)] = { rx: 20, ry: 0, x: 10, y: 10, name: 'Wayglass' };
  s.activeCheckpoint = s.checkpoints[K(300, 1)]; s.manualWaypoint = { kind: 'section', area: 'overworld', rx: 301, ry: 0 };
  s.mapMarks = [{ rx: 302, ry: 0, color: 0 }, { rx: 10, ry: 0, color: 1 }]; s.waystoneWarp = { lastWayglass: { ...s.checkpoints[K(300, 1)] } };
  s.crownSling.log = [{ from: [0, 0], to: [300, 0], aim: 'E', steps: 300, cost: 3, tree: true }];
  s.hometowns = { ...(s.hometowns || {}), towns: [{ rx: 305, ry: 0, name: 'Stillwater' }] };
  s.session.areas = { ...(s.session.areas || {}), 'overworld:300,0': { opened: ['chest-1'] } };
  assert.ok(cleave(s, K(300, 0), 'middle', HOME, wallet(s)).ok);
  assert.equal(s.checkpoints[K(300, 1)], undefined, 'its Crown Rest dark'); assert.ok(s.checkpoints[K(20, 0)] && s.checkpoints['0,0']);
  assert.equal(s.activeCheckpoint.rx, 0); assert.equal(s.activeCheckpoint.ry, 0, 'the respawn: the Refuge');
  assert.equal(s.manualWaypoint, null); assert.deepEqual(s.mapMarks.map((m) => m.rx), [10]); assert.equal(s.waystoneWarp.lastWayglass, null);
  assert.equal(s.crownSling.log.length, 0);
  assert.equal(s.explored[K(305, 0)], true, 'a Listener town is never cut');
  assert.deepEqual(s.atlas[K(300, 0)], { terrain: 'ash', landscapeVersion: 30 }, 'the generator pins stay: it regenerates as it was');
  assert.deepEqual(s.session.areas['overworld:300,0'], { opened: ['chest-1'] }, 'what was opened stays opened');
});

test('first entry: a cut section has been entered; ground never entered is new; walking back in explores it again', () => {
  const s = journey(); assert.ok(cleave(s, K(300, 0), 'middle', HOME, wallet(s)).ok);
  assert.equal(cleavedSection(s, 300, 0), true); assert.equal(firstEntry(s, 300, 0), false);
  assert.equal(firstEntry(s, 300, 40), true, 'never entered'); assert.equal(firstEntry(s, 20, 0), false, 'walked');
  s.explored[K(300, 0)] = true; assert.equal(cleavedSection(s, 300, 0), false);
});

test('save round trip and exact resume: the same state, the same choices, the same cleave after a reload', () => {
  const s = journey({ y0: -30, y1: 30 }), raw = JSON.parse(JSON.stringify(s)), m: any = migrateSave(raw);
  assert.deepEqual(m.cleavingRite, s.cleavingRite); assert.deepEqual(cleavingChoices(m, HOME), cleavingChoices(s, HOME));
  const a = cleave(s, K(300, 0), 'north', HOME, wallet(s)), b = cleave(m, K(300, 0), 'north', HOME, wallet(m));
  assert.deepEqual(a, b); assert.deepEqual(m.cleavingRite, s.cleavingRite); assert.deepEqual(m.explored, s.explored);
  const again: any = migrateSave(JSON.parse(JSON.stringify(m))); assert.deepEqual(again.cleavingRite, m.cleavingRite); assert.deepEqual(again.explored, m.explored);
  assert.equal(cleave(again, K(300, 0), 'north', HOME, wallet(again)).ok, false, 'reloaded after the cut: nothing to cut twice');
  // through the game at the Refuge: spent and stored, the Wayfarer where she stood, and a reload resumes the same
  const j = journey({ y0: -30, y1: 30 }), g: any = new Game(j, 0); g.loadArea('overworld', false);
  const at = { x: g.player.x, y: g.player.y }, r = g.cleavingRite(K(300, 0), 'all'); assert.ok(r.ok, r.message); assert.equal(j.skylands.viscera, 40);
  assert.deepEqual({ x: g.player.x, y: g.player.y }, at); g.sync?.();
  const back: any = migrateSave(JSON.parse(JSON.stringify(g.save))); assert.deepEqual(back.cleavingRite, g.save.cleavingRite); assert.equal(back.explored[K(300, 0)], undefined);
  const h: any = new Game(back, 0); assert.equal(h.rx, 0); assert.equal(h.ry, 0); assert.equal(h.cleavingRite(K(300, 0), 'all').ok, false);
});

test('saves: a fresh or unslung journey has no record; an older one backfills its landings from the Crown Sling log', () => {
  assert.equal('cleavingRite' in freshSave(), false);
  assert.equal('cleavingRite' in migrateSave(JSON.parse(JSON.stringify(freshSave()))), false);
  const raw: any = JSON.parse(JSON.stringify(freshSave())); raw.crownSling = { v: 1, launches: 2, log: [{ from: [0, 0], to: [200, -100] }, { from: [200, -100], to: [400, -100] }] };
  const m: any = migrateSave(raw); assert.deepEqual(m.cleavingRite.anchors.map((a) => [a.rx, a.ry, a.kind]), [[200, -100, 'landing'], [400, -100, 'landing']]);
  m.cleavingRite.extra = 'kept'; const n: any = migrateSave(JSON.parse(JSON.stringify(m))); assert.equal(n.cleavingRite.extra, 'kept'); assert.equal(n.cleavingRite.anchors.length, 2, 'idempotent');
  const s: any = freshSave(); for (let i = 0; i < CLEAVING_RITE.anchors + 5; i++) noteSlingLanding(s, 1000 + i, 0);
  assert.equal(s.cleavingRite.anchors.length, CLEAVING_RITE.anchors); assert.equal(s.cleavingRite.anchors.at(-1).rx, 1000 + CLEAVING_RITE.anchors + 4);
  assert.equal(ensureCleavingRite({ explored: {} }), null);
});

test('the rite is offered at the Refuge\'s shrine once the sling has landed her, and only at the Refuge', () => {
  const s = journey(), o = (rx, ry) => ({ id: `${IMMERSION.shrine.id}-${rx}-${ry}`, kind: IMMERSION.shrine.kind });
  assert.ok(validActions(o(0, 0), s).includes('cleave')); assert.ok(!validActions(o(400, 0), s).includes('cleave'));
  assert.ok(!validActions(o(0, 0), freshSave()).includes('cleave'), 'never slung: not offered');
  const g: any = new Game(s, 0); g.loadArea('overworld', false); const shrine = g.map.objects.find((q) => q.kind === IMMERSION.shrine.kind);
  assert.ok(shrine, 'the Refuge shrine'); g.player.x = shrine.x; g.player.y = shrine.y + .6; const r = g.interact('cleave', shrine.id); assert.ok(r.cleave, r.message);
  g.rx = 20; g.ry = 0; assert.equal(g.cleavingRite(K(300, 0), 'middle').ok, false, 'away from the Refuge: refused');
});

test('the cleaving map: tiles at each scale from the explored sections, sling ground flagged, and a draw visits only the tiles in view', async () => {
  const calls = { rect: 0 }; (globalThis as any).Path2D ||= class { rect() { calls.rect++; } moveTo() {} lineTo() {} };
  const { cleaveMapData, drawCleaveMap, CLEAVE_MAP } = await import('../src/menu-cleaving-rite.ts');
  const s = journey({ y0: -30, y1: 30 }), d = cleaveMapData(s);
  assert.deepEqual(CLEAVE_MAP.scales, [1, 51, 153, 459], 'a section, a page, a quire, a volume');
  assert.equal(d.tiles(1).get('300,0'), 3, 'explored and sling'); assert.equal(d.tiles(1).get('10,0'), 1, 'walked: plain');
  assert.equal(d.tiles(51).get('6,0'), 3, 'the page holding the landing'); assert.equal(d.tiles(51).get('0,0'), 1, 'the Refuge\'s page');
  assert.equal(d.tiles(51), d.tiles(51), 'cached per scale'); assert.deepEqual(d.landings.map((q) => q.key), ['300,0']);
  const ctx: any = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  drawCleaveMap(ctx, 340, 320, d, { cx: 300, cy: 0, scale: 0 }, { here: { rx: 0, ry: 0 }, chosen: '300,0' });
  assert.ok(calls.rect > 0 && calls.rect <= 2 * (340 / 6 + 4) * (320 / 6 + 4), `bounded by the view (${calls.rect} tile rects)`);
});

test('no cuts to the Bestiary: lore reached stays reached after a cut, while the beasts\' ring falls', async () => {
  const { bestiaryReach, bestiaryDeep } = await import('../src/bestiary-lore.ts');
  const s = journey({ land: [1100, 0] }); for (let y = -3; y <= 3; y++) for (let x = 1090; x <= 1110; x++) s.explored[K(x, y)] = true;
  for (const k of Object.keys(s.explored)) { const x = Number(k.split(',')[0]); if (x >= 290 && x <= 310) delete s.explored[k]; }
  const before = bestiaryReach(s); assert.ok(before > 1000 && bestiaryDeep(s), 'past the thousandth crossing');
  s.skylands.viscera = 100; assert.ok(cleave(s, K(1100, 0), 'middle', HOME, wallet(s)).ok);
  assert.equal(reachRing(s, 0, 0), 30, 'the beasts: back to the walked ground');
  assert.equal(bestiaryReach(s), before); assert.equal(bestiaryDeep(s), true, 'the deepest lore stays open');
  const m: any = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(bestiaryReach(m), before, 'and after a reload');
  assert.equal(m.cleavingRite.bestiaryReach, s.cleavingRite.bestiaryReach);
  const fresh = journey(); assert.equal('bestiaryReach' in fresh.cleavingRite, false, 'no mark before a cut');
});

test('older landings: a piece cut off from home with a lit Crown Rest in it, or within 8 sections, is sling ground; a keep\'s rest or none is not', () => {
  const s: any = freshSave(); s.seed = 'REST-1'; s.skylands = { viscera: 100 };
  for (let x = 0; x <= 30; x++) s.explored[K(x, 0)] = true;
  const isl = (cx, cy) => { for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) s.explored[K(x, y)] = true; };
  isl(400, 0); s.checkpoints[K(400, 1)] = { rx: 400, ry: 1, x: 12, y: 12, name: 'Crown Rest', crown: true };     // a landing long gone from the log: its rest inside
  isl(-300, 200); s.explored[K(-300, 207)] = true; s.checkpoints[K(-300, 207)] = { rx: -300, ry: 207, x: 12, y: 12, name: 'Crown Rest', crown: true }; // its rest 5 away, on a lone section
  isl(0, -500); s.checkpoints[K(0, -500)] = { rx: 0, ry: -500, x: 12, y: 12, name: 'Keep Rest', crown: true };    // a keep's rest: climbed, never slung to
  isl(600, 600);                                                                                                   // a displacement: nothing
  isl(700, -700); s.explored[K(700, -690)] = true; s.checkpoints[K(700, -690)] = { rx: 700, ry: -690, x: 12, y: 12, name: 'Crown Rest', crown: true }; // 8 rows off: within reach
  isl(-700, -700); s.explored[K(-700, -689)] = true; s.checkpoints[K(-700, -689)] = { rx: -700, ry: -689, x: 12, y: 12, name: 'Crown Rest', crown: true }; // 9 off: the lone rest's own section only
  const g = slingGround(s), has = (x, y) => g.sling.has(K(x, y));
  assert.equal(CLEAVING_RITE.restReach, 8);
  assert.ok(has(400, 0) && has(402, 2), 'the rest\'s own island'); assert.ok(has(-300, 200) && has(-300, 207), 'an island 5 from its rest');
  assert.ok(!has(0, -500), 'a keep\'s rest'); assert.ok(!has(600, 600), 'no rest, no landing');
  assert.ok(has(700, -700) && has(700, -690), '8 away'); assert.ok(!has(-700, -700) && has(-700, -689), '9 away: not the island');
  assert.ok(!has(20, 0), 'walked ground never');
  const list = cleavingChoices(s, HOME); assert.ok(list.some((c) => c.kind === 'rest' && c.key === K(400, 1)), 'offered at the rest');
  assert.equal(T_word(list.find((c) => c.key === K(400, 1))), 'Crown Rest');
  const r = cleave(s, K(400, 1), 'middle', HOME, wallet(s)); assert.ok(r.ok, r.message); assert.equal(r.n, 25);
  assert.equal(s.checkpoints[K(400, 1)], undefined, 'its rest goes dark'); assert.equal(cleavingChoices(s, HOME).some((c) => c.rx === 400), false, 'nothing left there');
  assert.deepEqual(s.cleavingRite.anchors.filter((a) => a.kind === 'rest'), [], 'rest anchors are read, never stored');
});
const T_word = (c) => CLEAVING_RITE.text.landing(c).split(' ').slice(0, 2).join(' ');

test('the sling finder: the nearest known Crown Sling (a lit Crown Rest, or a crown marked after a landing), never a keep\'s rest', async () => {
  const { nearestSling } = await import('../src/cleaving-rite.ts');
  const s: any = freshSave(); s.seed = 'NEAR';
  assert.equal(nearestSling(s, { rx: 0, ry: 0 }), null, 'none known');
  s.checkpoints[K(0, 40)] = { rx: 0, ry: 40, x: 12, y: 12, name: 'Keep Rest', crown: true };
  s.checkpoints[K(120, 0)] = { rx: 120, ry: 0, x: 12, y: 12, name: 'Crown Rest', crown: true };
  s.checkpoints[K(10, 10)] = { rx: 10, ry: 10, x: 12, y: 12, name: 'Wayglass' };
  let q = nearestSling(s, { rx: 0, ry: 0 }); assert.deepEqual([q.rx, q.ry, q.kind, q.d, q.dir], [120, 0, 'rest', 120, 'E']);
  s.crownSling = { v: 1, launches: 1, log: [{ from: [0, 0], to: [300, 0], crown: [-60, -60], tree: false }] };
  q = nearestSling(s, { rx: 0, ry: 0 }); assert.deepEqual([q.rx, q.ry, q.kind, q.dir], [-60, -60, 'crown', 'NW'], 'a marked crown, nearer');
  assert.match(CLEAVING_RITE.text.nearestAt(q), /not yet reached/); assert.match(CLEAVING_RITE.text.nearestAt(nearestSling(s, { rx: 110, ry: 0 })), /Wayglass travel/);
  assert.match(CLEAVING_RITE.text.nearestAt({ ...q, bound: true }), /still bound/);
  const { drawManualTattoo } = await import('../src/menu-cleaving-rite.ts');
  assert.equal(drawManualTattoo({} as any, 10, 10, null, { cx: 0, cy: 0, scale: 1 }, null, null, {}), false, 'no mural: the caller draws the ink tiles');
});
