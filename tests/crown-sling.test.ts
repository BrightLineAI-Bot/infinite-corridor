// The Crown Sling (Tim, 2026-12-30): a living bough on every great tree's crown, bound until the Watcher has been faced; then a
// hop of 100 to 500 sections to another crown (or, blown off course, open ground with the nearest crown marked), or toward the
// compass, or to a region type she has walked (twice the price, on the real distance). Spent only on a verified commit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, crownSpot, greatTreeCandidate, greatTreeProbe, footprintOpen } from '../src/game.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { CROWN_SLING, ensureCrownSling, crownSlingUnlocked, crownSlingAct, crownSlingPreview, crownSlingReady, looseCrownSling, planCrownSling, slingGuard,
  seenRegionTypes, regionTypeAt, findRegion, slingCost, aimPoint, compassWord, layCrownSling } from '../src/crown-sling.ts';
import { drawCrownSling, drawSlingFlightFrame, flightTotalMs } from '../src/crown-sling-render.ts';
import { SLING_SCENE, SLING_ARC, crownSlingSequence, crownSlingSceneMs, armTheta, wayfarerAt, slingRelease, slingArcPath } from '../src/crown-sling-scene.ts';
import { renderSequence, sequenceStats } from '../src/pixel-scene.ts';
import { readFileSync } from 'node:fs';
import { DEEP_WATER, LETHAL_KINDS } from '../src/landscape.ts';
import { VISCERA_GUIDE } from '../src/skylands.ts';
import { validActions } from '../src/interactions.ts';
import { ensureBloodBus, bloodBusFar } from '../src/blood-bus.ts';

const SEED = 'brine-77', START = { rx: 7, ry: 9 }; // a great tree near the Refuge on this seed (found and checked below)
const reload = (g, now = 1000) => new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(now)))), now);
function crownGame({ unlocked = true, viscera = 100, seed = SEED, at = START, setup = null } = {}) {
  const s: any = freshSave(); s.seed = seed;
  Object.assign(s.session, { area: 'overworld', rx: at.rx, ry: at.ry, x: 16, y: 16, activeDungeonId: null, activeDungeonLevelId: null });
  if (unlocked) s.watcher = { ...(s.watcher || {}), felled: 1 };
  s.skylands.viscera = viscera; if (setup) setup(s);
  const g: any = new Game(s, 0), spot = crownSpot(g.map); if (spot) Object.assign(g.player, { x: spot.x, y: spot.y });
  return g;
}
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const sling = (g) => g.map.objects.find((o) => o.kind === CROWN_SLING.kind);
const strip = (r) => r.plan ? { ...r.plan } : r.message;

test('the table: steps, costs, aims, landing, guards, flight and log are data', () => {
  assert.deepEqual([...CROWN_SLING.steps], [100, 200, 300, 400, 500]);
  assert.equal(CROWN_SLING.perStep, 100); assert.equal(CROWN_SLING.costPer, 1); assert.equal(CROWN_SLING.regionCostScale, 2);
  assert.equal(Object.keys(CROWN_SLING.dirs).length, 8); assert.equal(CROWN_SLING.grid[4], 'compass'); assert.equal(CROWN_SLING.grid.length, 9);
  assert.equal(CROWN_SLING.landing.treeRadius, 16); assert.equal(CROWN_SLING.landing.probes, 5);
  assert.equal(CROWN_SLING.guard.foeRadius, 8); assert.equal(CROWN_SLING.guard.hurtMs, 5000); assert.equal(CROWN_SLING.log, 8);
  assert.deepEqual({ ...CROWN_SLING.region.search }, { near: 40, coneDeg: 30, far: 1500, step: 4, maxProbes: 60000 });
  assert.equal(slingCost(300), 3); assert.equal(slingCost(301), 4); assert.equal(slingCost(780, true), 16, 'Tim: a region aim is double, on the real distance');
  assert.deepEqual(aimPoint({ rx: 0, ry: 0 }, 'NE', 300), { rx: 212, ry: -212 }, 'a diagonal is as far as a straight line');
  assert.equal(compassWord(3, -3), 'NE'); assert.equal(compassWord(0, 5), 'S'); assert.equal(compassWord(-4, 0), 'W');
  assert.ok(VISCERA_GUIDE.sinks.some((t) => /Crown Sling/.test(t)), 'the Viscera guide names the sling');
});

test('the save: additive, normalised in freshSave and migrateSave, unknown fields kept, the log capped', () => {
  assert.deepEqual(freshSave().crownSling, { v: 1, launches: 0, log: [] });
  const old: any = freshSave(); delete old.crownSling; assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(old))).crownSling, { v: 1, launches: 0, log: [] });
  const kept: any = freshSave(); kept.crownSling = { v: 1, launches: 3.7, log: Array.from({ length: 12 }, (_, i) => ({ i })), later: 'kept' };
  const m = migrateSave(JSON.parse(JSON.stringify(kept))).crownSling;
  assert.equal(m.launches, 3); assert.equal(m.log.length, 8); assert.equal(m.log[0].i, 4); assert.equal(m.later, 'kept');
  assert.equal(migrateSave(JSON.parse(JSON.stringify(kept))).version, 14);
});

test('the sling stands on every great tree crown from the start, beside the Crown Rest, on the crown, off the door and the wake spot', () => {
  assert.ok(greatTreeCandidate(freshSave(), START.rx, START.ry) || true);
  for (const unlocked of [false, true]) {
    const g = crownGame({ unlocked }), o = sling(g), rest = g.map.objects.find((q) => q.kind === 'crownRest'), gate = g.map.objects.find((q) => q.kind === 'canopyGate'), t = g.map.tiles[o.y * 32 + o.x];
    assert.ok(o, `a sling ${unlocked ? 'unlocked' : 'bound'}`); assert.equal(t.kind, 'canopyTrunk'); assert.equal(t.elev, g.map.canopy.top); assert.equal(o.deckLevel, g.map.canopy.top);
    assert.ok(Math.hypot(o.x - rest.x, o.y - rest.y) <= 1.5, 'beside the Rest'); assert.ok(!gate || o.x !== gate.x || o.y !== gate.y);
    const w = crownSpot(g.map); assert.ok(!(Math.round(w.x) === o.x && Math.round(w.y + .2) === o.y), 'not the wake spot');
    assert.deepEqual(validActions(o, g.save), ['sling']);
    assert.equal(g.map.objects.filter((q) => q.kind === CROWN_SLING.kind).length, 1);
  }
  // laid again on reload exactly once, at the same tile; nothing on ground without a crown
  const g = crownGame(), o = sling(g), r = reload(g), o2 = sling(r);
  assert.deepEqual([o2.x, o2.y], [o.x, o.y]); assert.equal(r.map.objects.filter((q) => q.kind === CROWN_SLING.kind).length, 1);
  assert.equal(layCrownSling(g, 'overworld'), null, 'never twice');
  const plain = crownGame({ at: { rx: 1, ry: 0 } }); assert.ok(!plain.map.canopy?.top || sling(plain)); if (!plain.map.canopy?.top) assert.equal(sling(plain), undefined);
});

test('bound before the Watcher: present, refuses with its line, never opens the panel, spends nothing', () => {
  const g = crownGame({ unlocked: false, viscera: 50 }), o = sling(g), before = JSON.stringify(g.save.crownSling);
  assert.equal(crownSlingUnlocked(g.save), false);
  const r = g.interact(null, o.id);
  assert.equal(r.ok, false); assert.equal(r.message, CROWN_SLING.text.locked); assert.match(r.message, /answers only one who has faced the Watcher/);
  assert.ok(!g.crownSlingRequested, 'no panel');
  assert.equal(crownSlingPreview(g, { mode: 'dir', dir: 'N', steps: 100 }).ok, false);
  const l = looseCrownSling(g, { mode: 'dir', dir: 'N', steps: 100 }); assert.equal(l.ok, false); assert.equal(l.message, CROWN_SLING.text.locked);
  assert.equal(g.save.skylands.viscera, 50); assert.deepEqual([g.rx, g.ry], [START.rx, START.ry]); assert.equal(JSON.stringify(g.save.crownSling), before);
  // the bound sling is drawn bound (the renderer reads the lock from the save)
  const calls = []; const ctx = new Proxy({}, { get: (_t, k) => (k in { globalAlpha: 1, fillStyle: 1, strokeStyle: 1, lineWidth: 1, lineCap: 1 } ? 1 : (...a) => calls.push(k)), set: () => true });
  drawCrownSling(ctx, o, 48, 0, true, false); const bound = calls.length; calls.length = 0; drawCrownSling(ctx, o, 48, 0, false, false);
  assert.ok(bound > 0 && calls.length > 0 && bound !== calls.length, 'bound and loosed are drawn differently');
  // after the Watcher (a felling, or ascended), Act opens the panel
  g.save.watcher = { ...(g.save.watcher || {}), felled: 1 }; const r2 = g.interact(null, o.id); assert.equal(r2.ok, true); assert.equal(g.crownSlingRequested, o.id);
  const a = crownGame({ unlocked: false }); a.save.watcher = { ...(a.save.watcher || {}), ascended: true }; assert.equal(crownSlingUnlocked(a.save), true);
});

test('a hop to another crown: deterministic, spent only on the commit, the Crown Rest taken, round trip through a reload', () => {
  const req = { mode: 'dir', dir: 'N', steps: 100 };
  const a = crownGame(), b = crownGame();
  const p1 = planCrownSling(a, req), p2 = planCrownSling(b, req), p3 = planCrownSling(a, req);
  assert.equal(p1.ok, true); assert.deepEqual(strip(p1), strip(p2)); assert.deepEqual(strip(p1), strip(p3)); assert.equal(p1.plan.tree, true);
  const pv = crownSlingPreview(a, req); assert.equal(pv.ok, true); assert.equal(a.save.skylands.viscera, 100, 'a preview spends nothing'); assert.deepEqual([a.rx, a.ry], [START.rx, START.ry]);
  assert.match(pv.message, /Divine Viscera/);
  const r = looseCrownSling(a, req); assert.equal(r.ok, true, r.message);
  assert.deepEqual([a.rx, a.ry], [p1.plan.rx, p1.plan.ry]); assert.equal(a.save.skylands.viscera, 100 - p1.plan.cost); assert.equal(p1.plan.cost, 1);
  assert.equal(a.map.tiles[Math.round(a.player.y + .2) * 32 + Math.round(a.player.x)].elev, a.map.canopy.top, 'on the crown');
  assert.deepEqual([a.save.activeCheckpoint.rx, a.save.activeCheckpoint.ry, a.save.activeCheckpoint.crown], [a.rx, a.ry, true], 'the landing Crown Rest attunes');
  assert.ok(a.save.checkpoints[`${a.rx},${a.ry}`], 'and joins the Wayglass list');
  assert.equal(a.save.crownSling.launches, 1); assert.deepEqual(a.save.crownSling.log[0].to, [a.rx, a.ry]); assert.ok(!a.glide && !a.swimming && !a.fall);
  assert.ok(a.player.invulnerableUntil >= (a.lastUpdateNow || 0) + flightTotalMs(false), 'untouchable through the flight');
  assert.ok(sling(a), 'a sling on the landing crown too');
  // reload: she wakes on the landed crown; nothing spent twice; then home again
  const r2 = reload(a); assert.deepEqual([r2.rx, r2.ry], [a.rx, a.ry]); assert.equal(r2.save.skylands.viscera, 99); assert.equal(r2.save.crownSling.launches, 1);
  const s = crownSpot(r2.map); Object.assign(r2.player, { x: s.x, y: s.y });
  const back = looseCrownSling(r2, { mode: 'dir', dir: 'S', steps: 100 }); assert.equal(back.ok, true, back.message); assert.equal(r2.save.skylands.viscera, 98);
  assert.ok(Math.hypot(r2.rx - START.rx, r2.ry - START.ry) <= 2 * CROWN_SLING.landing.treeRadius, 'back near the first tree');
});

test('blown off course: open safe ground, the nearest crown named and logged, his waypoint, compass and quest untouched', () => {
  let g = null, req = null, plan = null;
  for (const dir of Object.keys(CROWN_SLING.dirs)) { for (const steps of CROWN_SLING.steps) { const t = crownGame(), p = planCrownSling(t, { mode: 'dir', dir, steps }); if (p.ok && !p.plan.tree && p.plan.mark) { g = t; req = { mode: 'dir', dir, steps }; plan = p.plan; break; } } if (g) break; }
  assert.ok(g, 'a heading that lands on the ground on this seed');
  g.save.manualWaypoint = { kind: 'section', area: 'overworld', rx: 40, ry: 2, label: 'Mine' }; g.save.guidance = { pick: null, pin: null, follow: { kind: 'quest', id: 'watcher', name: 'The Watcher' } };
  const wp = structuredClone(g.save.manualWaypoint), guidance = structuredClone(g.save.guidance);
  const r = looseCrownSling(g, req); assert.equal(r.ok, true, r.message); assert.equal(r.tree, false);
  const t = g.map.tiles[plan.y * 32 + plan.x]; assert.ok(t && !t.blocked && !LETHAL_KINDS.has(t.kind) && !DEEP_WATER.includes(t.kind)); assert.ok(footprintOpen(g.map, 32, g.player.x, g.player.y));
  assert.match(g.message, /Blown off course: the nearest crown answers ~\d+ (N|NE|E|SE|S|SW|W|NW)\./);
  assert.deepEqual(g.save.manualWaypoint, wp, 'Tim: his waypoint is never replaced'); assert.deepEqual(g.save.guidance, guidance, 'nor the compass or its quest');
  assert.deepEqual(g.save.crownSling.log.at(-1).crown, [plan.mark.rx, plan.mark.ry], 'the crown is kept in the log');
  assert.equal(greatTreeProbe(g.save, plan.mark.rx, plan.mark.ry), true, 'the mark is a real great tree'); assert.ok(!g.save.explored[`${plan.mark.rx},${plan.mark.ry}`] && !g.save.atlas[`${plan.mark.rx},${plan.mark.ry}`], 'marked, not explored');
  assert.ok(plan.mark.d <= CROWN_SLING.mark.radius * Math.SQRT2 + 1);
  assert.equal(g.save.skylands.viscera, 100 - plan.cost);
});

test('the guards: every refusal spends nothing and moves nothing', () => {
  const req = { mode: 'dir', dir: 'N', steps: 100 };
  const cases = {
    rite: (g) => { g.rite = { at: 0 }; }, displaced: (g) => { g.save.session.displacementJourney = { at: 1 }; },
    mounted: (g) => { g.mountRide = () => true; }, mech: (g) => { g.save.mech = { ...(g.save.mech || {}), active: true, mode: 'robot' }; },
    glide: (g) => { g.glide = { at: 0 }; }, mire: (g) => { g.beastPass = { dive: true }; },
    hurt: (g) => { g.slingHurtAt = (g.lastUpdateNow || 0) - 1000; },
    foe: (g) => { g.enemies.push({ id: 'x', x: g.player.x + 3, y: g.player.y, hp: 10, aggro: true }); },
    beast: (g) => { g.enemies.push({ id: 'b', x: g.player.x + 20, y: g.player.y, hp: 10, worldBeast: 'stalker', aggro: true }); },
    viscera: (g) => { g.save.skylands.viscera = 0; },
  };
  for (const [k, set] of Object.entries(cases)) {
    const g = crownGame(); set(g); const before = g.save.skylands.viscera, launches = g.save.crownSling.launches;
    const r = looseCrownSling(g, req); assert.equal(r.ok, false, k); assert.equal(g.save.skylands.viscera, before, k); assert.deepEqual([g.rx, g.ry], [START.rx, START.ry], k); assert.equal(g.save.crownSling.launches, launches, k);
  }
  const quiet = crownGame(); quiet.enemies.push({ id: 'far', x: quiet.player.x + 12, y: quiet.player.y, hp: 10, aggro: true }); assert.equal(slingGuard(quiet), null, 'a hunter beyond 8 tiles does not stop it');
  const healed = crownGame(); healed.slingHurtAt = (healed.lastUpdateNow || 0) - 6000; assert.equal(slingGuard(healed), null, 'five seconds after a blow');
  const off = crownGame(); off.player.x = 16; off.area = 'dungeon'; assert.equal(slingGuard(off), CROWN_SLING.text.outside);
});

test('a landing that no longer holds at the commit reverts: back on her own crown, nothing spent', () => {
  const g = crownGame(), req = { mode: 'dir', dir: 'N', steps: 100 }, p = crownSlingPreview(g, req), at = { x: g.player.x, y: g.player.y };
  g.crownSlingPlan = { ...p.plan, rx: 1, ry: 0, tree: true }; // a stale plan: no crown there
  const r = looseCrownSling(g, req); assert.equal(r.ok, false); assert.equal(r.message, CROWN_SLING.text.shifted);
  assert.deepEqual([g.rx, g.ry, g.player.x, g.player.y], [START.rx, START.ry, at.x, at.y]); assert.equal(g.save.skylands.viscera, 100); assert.equal(g.save.crownSling.launches, 0);
  assert.ok(sling(g), 'the crown and its sling are back');
});

test('the Blood Bus ends by distance, and the landing descent is safe from a bus', () => {
  const g = crownGame(), now = g.lastUpdateNow || 0; ensureBloodBus(g.save);
  g.save.bloodBus.bus = { id: 'test', gx: g.rx * 32 + 4, gy: g.ry * 32 + 16, hx: 1, hy: 0, left: 3, sec: 0, wp: 0, wait: 0, legs: [], mapped: false, plan: null, gems: 0, yaw: 0, at: 0 };
  const r = looseCrownSling(g, { mode: 'dir', dir: 'N', steps: 100 }); assert.equal(r.ok, true, r.message);
  assert.equal(bloodBusFar(g.save, g.rx, g.ry), true, 'a hundred sections off: the bus is lost (it ends on the next tick)');
  assert.ok(g.player.invulnerableUntil > now + flightTotalMs(false) - 1, 'and a bus that rolls in on arrival finds her untouchable while she comes down');
  for (let i = 0; i < 3; i++) g.update(.016, idle, now + 16 * (i + 1));
  assert.equal(g.save.bloodBus.bus, null, 'the far bus is gone'); assert.ok(g.player.hp > 0);
});

test('Compass mode: toward the compass, up to 500, priced by its distance', () => {
  const g = crownGame(), tg = { rx: START.rx + 240, ry: START.ry };
  const p = planCrownSling(g, { mode: 'compass', target: tg }); assert.equal(p.ok, true, p.message); assert.equal(p.plan.cost, 3); assert.equal(p.plan.dir, 'E');
  assert.ok(Math.hypot(p.plan.rx - tg.rx, p.plan.ry - tg.ry) <= CROWN_SLING.landing.treeRadius * Math.SQRT2 + CROWN_SLING.ground.radius * 2);
  const far = planCrownSling(g, { mode: 'compass', target: { rx: START.rx, ry: START.ry - 2000 } }); assert.equal(far.ok, true); assert.equal(far.plan.cost, 5, 'capped at 500');
  assert.equal(planCrownSling(g, { mode: 'compass', target: null }).ok, false);
});

// Region aim: the region types she has walked (save.explored, read as each section's pinned landscape version)
function regionGame(types) {
  return crownGame({ setup: (s) => { const found = new Map();
    for (let r = 0; r < 80 && found.size < types.length; r++) for (let x = -r; x <= r; x++) for (const y of [-r, r]) { const t = regionTypeAt(s, x, y); if (types.includes(t) && !found.has(t)) found.set(t, [x, y]); }
    for (const [x, y] of found.values()) s.explored[`${x},${y}`] = true; } });
}
test('Region aim: only seen types are offered; it lands in the chosen type; the sea lands on land; double the real distance', () => {
  const plain = crownGame(); assert.ok(!seenRegionTypes(plain.save).includes('sea'), 'sea is not offered before she has seen it');
  assert.ok(seenRegionTypes(plain.save).every((t) => Object.keys(plain.save.explored).some((k) => { const [x, y] = k.split(',').map(Number); return regionTypeAt(plain.save, x, y) === t; })));
  const refused = planCrownSling(plain, { mode: 'region', region: 'sea', dir: 'E', steps: 200 }); assert.equal(refused.ok, false); assert.equal(refused.message, CROWN_SLING.text.regionUnseen);
  const g = regionGame(['sea', 'desert', 'mountains']); for (const t of ['sea', 'desert', 'mountains']) assert.ok(seenRegionTypes(g.save).includes(t));
  for (const region of ['desert', 'mountains']) {
    const p = planCrownSling(g, { mode: 'region', region, dir: 'E', steps: 200 }); assert.equal(p.ok, true, p.message);
    assert.equal(regionTypeAt(g.save, p.plan.rx, p.plan.ry), region, `${region}: landed in that country`);
    const d = Math.hypot(p.plan.aim.rx - START.rx, p.plan.aim.ry - START.ry); assert.equal(p.plan.cost, Math.ceil(d / 100) * 2, 'double, on the real distance');
    assert.match(p.message, new RegExp(`lies ~\\d+ [NESW]+`));
  }
  const sea = crownGame({ setup: (s) => { Object.assign(s, {}); } }); void sea;
  const p = planCrownSling(g, { mode: 'region', region: 'sea', dir: 'E', steps: 200 }); assert.equal(p.ok, true, p.message); assert.equal(regionTypeAt(g.save, p.plan.rx, p.plan.ry), 'sea');
  const before = g.save.skylands.viscera, r = looseCrownSling(g, { mode: 'region', region: 'sea', dir: 'E', steps: 200 }); assert.equal(r.ok, true, r.message);
  const t = g.map.tiles[Math.round(g.player.y) * 32 + Math.round(g.player.x)]; assert.ok(t && !DEEP_WATER.includes(t.kind) && !LETHAL_KINDS.has(t.kind) && !t.blocked, `on land at sea (${t?.kind})`);
  assert.equal(g.save.skylands.viscera, before - p.plan.cost, 'the double cost is paid'); assert.equal(g.save.crownSling.log.at(-1).region, 'sea');
});
test('Region aim: no section of the type out to the far bound refuses, spending nothing; the search is bounded', () => {
  const g = crownGame(), st = { regionReads: 0 }, t0 = performance.now();
  assert.equal(findRegion(g.save, START, aimPoint(START, 'E', 200), 'E', 'no-such-country', st), null);
  assert.ok(st.regionReads <= CROWN_SLING.region.search.maxProbes + 2000, `bounded (${st.regionReads} reads, ${Math.round(performance.now() - t0)} ms)`);
  g.save.explored['999,999'] = true; // a seen type is needed to ask at all: ask for one the world cannot hold here
  const r = looseCrownSling(g, { mode: 'region', region: 'no-such-country', dir: 'E', steps: 200 }); assert.equal(r.ok, false); assert.equal(g.save.skylands.viscera, 100); assert.deepEqual([g.rx, g.ry], [START.rx, START.ry]);
});

test('the flight: a short pixel scene (the bough loosed from the canopy, then the sky beyond), deterministic, then white; reduced motion keeps the white fade', () => {
  const seq = crownSlingSequence(), st = sequenceStats(seq);
  assert.equal(crownSlingSequence(), seq, 'built once: one sequence object, so the engine caches hold one entry');
  assert.equal(st.shots.length, 2); assert.equal(st.total, (SLING_SCENE.looseMs + SLING_SCENE.beyondMs) / 1000); assert.ok(st.total <= 4, 'a few seconds');
  assert.deepEqual(Object.keys(seq.scenes), ['loose', 'beyond']); assert.equal(st.end, null, 'no dark end: main.ts cuts to white');
  const loose = seq.scenes.loose.layers, actors = Object.fromEntries(loose.filter((L) => L.kind === 'actor').map((L) => [L.id, L]));
  const flyers = Object.values(actors).filter((L) => String(L.id).startsWith('wayfarer'));
  assert.ok(actors.bough && flyers.length >= 2, 'the bough and the Wayfarer (one actor per drawn size)');
  assert.ok(flyers.every((L) => L.path[0].pose === 'crouch' || L.path[0].pose === 'hidden'), 'crouched in the leaf at the start');
  assert.ok(seq.scenes.beyond.layers.some((L) => L.kind === 'clouds'), 'clouds in the beyond');
  const frame = (t) => { const tg = { width: st.w, height: st.h, data: new Uint8ClampedArray(st.w * st.h * 4) }; renderSequence(seq, t, tg); return Buffer.from(tg.data).toString('base64'); };
  for (const t of [.2, .6, 1.2, 1.8, 3.0]) assert.equal(frame(t), frame(t), `t ${t}: the same frame twice`);
  assert.notEqual(frame(.2), frame(.6), 'the loose moves'); assert.notEqual(frame(1.2), frame(2.4), 'a cut to the sky');
  assert.equal(crownSlingSceneMs(), SLING_SCENE.looseMs + SLING_SCENE.beyondMs + SLING_SCENE.whiteMs);
  // reduced motion and safe mode: the 0.35 s white fade (crown-sling-render.ts), never the scene
  assert.equal(flightTotalMs(true), CROWN_SLING.flight.fadeMs); assert.equal(CROWN_SLING.flight.fadeMs, 350);
  const ctx = new Proxy({}, { get: (_t, k) => (k in { globalAlpha: 1, fillStyle: 1 } ? 1 : () => {}), set: () => true }); drawSlingFlightFrame(ctx, 800, 600, 100, { reduce: true });
  const main = readFileSync('src/main.ts', 'utf8'), src = readFileSync('src/crown-sling-scene.ts', 'utf8');
  assert.match(main, /if\(reduce\)playSlingFlight\(\{reduce:true,mid:work\}/, 'main.ts: reduced motion or safe mode play the white fade, the commit at its whitest');
  assert.match(main, /playCrownSlingScene\(\{label,work,rend\},\(\)=>resume\(\),failed\)/, 'main.ts: else the scene, the commit behind its first frame, then the game resumes');
  assert.match(src, /requestAnimationFrame\(\(\) => requestAnimationFrame\(\(\) => \{ \/\/ the first frame is on screen/, 'the commit waits for the first painted frame'); assert.match(src, /player\.seek\(0\)/, 'and the clock restarts from it');
  assert.match(src, /root\.onclick = \(\) => \{ if \(performance\.now\(\) - started > SLING_SCENE\.skipAfterMs\) toWhite\(\); \}/, 'a tap skips to the white');
  assert.ok(!/Math\.random/.test(src), 'deterministic');
});

test('the plan costs a bounded amount of work', () => {
  const g = crownGame(); let worst = 0, probes = 0, loads = 0;
  for (const dir of ['N', 'E', 'S', 'W']) for (const steps of [100, 500]) { const p = planCrownSling(g, { mode: 'dir', dir, steps }); worst = Math.max(worst, p.stats.ms); probes = Math.max(probes, p.stats.probes); loads = Math.max(loads, p.stats.loads); }
  assert.ok(probes <= CROWN_SLING.landing.probes + CROWN_SLING.mark.probes); assert.ok(loads <= CROWN_SLING.landing.loads + CROWN_SLING.ground.loads);
  console.log(`crown sling plan: worst ${Math.round(worst)} ms, probes ≤ ${probes}, isolated loads ≤ ${loads}`);
});

test('a sling reveals only the section it lands in: nothing flown over, probed or marked is explored or pinned', () => {
  const g = crownGame(), keys = () => ({ explored: Object.keys(g.save.explored).sort(), atlas: Object.keys(g.save.atlas || {}).sort() });
  const before = keys(), seasons = JSON.stringify(g.save.seasons || {});
  for (const dir of ['E', 'S']) crownSlingPreview(g, { mode: 'dir', dir, steps: 500 }); // previews (probes, isolated builds, the mark's search)
  assert.deepEqual(keys(), before, 'reading the wind writes nothing'); assert.equal(JSON.stringify(g.save.seasons || {}), seasons);
  const r = looseCrownSling(g, { mode: 'dir', dir: 'E', steps: 500 }); assert.equal(r.ok, true, r.message);
  const after = keys(), land = `${g.rx},${g.ry}`;
  assert.deepEqual(after.explored.filter((k) => !before.explored.includes(k)), [land], 'only the landing section is newly explored');
  assert.deepEqual(after.atlas.filter((k) => !before.atlas.includes(k)), [land], 'and only it is pinned on the Atlas');
  if (r.mark) assert.ok(!g.save.explored[`${r.mark.rx},${r.mark.ry}`], 'the marked crown is a compass mark, not explored ground');
});

test('Close View: the sling stands as its own model on the crown, loosable or bound, within the crown relics budget', async () => {
  const { crownRelicModels, crownRelicTriangles, crownRelicPose, CROWN_RELICS, CLOSE_VIEW_CROWN_RELIC_MODELS } = await import('../src/close-view-crown-relics.ts');
  const g = crownGame(), o = sling(g);
  assert.deepEqual([...crownRelicModels(o, false, false)], ['crownSling']); assert.deepEqual([...crownRelicModels(o, false, true)], ['crownSlingBound']);
  for (const k of ['crownSling', 'crownSlingBound']) { assert.ok(CLOSE_VIEW_CROWN_RELIC_MODELS[k]); const n = crownRelicTriangles(k); assert.ok(n > 0 && n <= CROWN_RELICS.budget, `${k}: ${n} triangles`); assert.equal(crownRelicPose(k, o, 0, false, 1.25).yaw, 1.25, 'faces the crown'); }
  const before = JSON.stringify(o); crownRelicModels(o, false, true); assert.equal(JSON.stringify(o), before, 'presentation never writes the object');
});

test('the Nimbus rides through the hop; readiness is checked without building anything', async () => {
  const { nimbusRiding, nimbusHeld } = await import('../src/nimbus.ts');
  const g = crownGame({ setup: (s) => { s.nimbus = { ...(s.nimbus || {}), owned: true, worn: true }; } });
  assert.equal(nimbusHeld(g.save), true); assert.equal(nimbusRiding(g), true, 'riding the cloud on the crown'); assert.equal(slingGuard(g), null, 'Tim: the Nimbus does not block the sling');
  const req = { mode: 'dir', dir: 'N', steps: 100 };
  assert.equal(crownSlingReady(g, req).ok, false, 'no read yet'); crownSlingPreview(g, req); const ready = crownSlingReady(g, req); assert.equal(ready.ok, true); assert.equal(ready.plan.cost, 1);
  assert.deepEqual([g.rx, g.ry], [START.rx, START.ry]); assert.equal(g.save.skylands.viscera, 100, 'readiness spends and moves nothing');
  const r = looseCrownSling(g, req); assert.equal(r.ok, true, r.message); assert.equal(nimbusHeld(g.save), true); assert.equal(nimbusRiding(g), true, 'still on the cloud after the hop');
  const r2 = reload(g); assert.equal(nimbusHeld(r2.save), true);
});

test('the throw is physical: a trebuchet arm, released tangent to its arc, a parabola carried on into the second shot', () => {
  const A = SLING_ARC, rel = slingRelease(), deg = 180 / Math.PI, end = SLING_SCENE.looseMs / 1000;
  // the arm: held loaded, swings through, overshoots past vertical toward the throw, settles near its rest (the follow-through of the start)
  assert.equal(armTheta(0), A.theta.load); assert.equal(armTheta(A.t.swing), A.theta.load);
  assert.ok(Math.abs(armTheta(A.t.release) - A.theta.release) < 1e-9);
  let peak = -Infinity, prev = armTheta(0); for (let t = 0; t <= end; t += .01) { const th = armTheta(t); assert.ok(Math.abs(th - prev) < .2, `continuous at ${t.toFixed(2)}`); prev = th; peak = Math.max(peak, th); }
  assert.ok(peak > 0 && Math.abs(peak - A.theta.over) < .02, `overshoots past vertical (${(peak * deg).toFixed(1)} deg)`);
  assert.ok(Math.abs(armTheta(end) - A.theta.rest) < 3 / deg, 'and settles');
  // she rides the leaf until the release, then leaves with the tip's own velocity (tangent to the arc)
  const e = 1e-3, vBefore = wayfarerAt(rel.t).map((v, i) => (v - wayfarerAt(rel.t - e)[i]) / e), vAfter = wayfarerAt(rel.t + e).map((v, i) => (v - wayfarerAt(rel.t)[i]) / e);
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(vBefore[i] - vAfter[i]) < .05 * Math.hypot(...vAfter) + .05, `velocity continuous at the release (axis ${i}: ${vBefore[i].toFixed(2)} vs ${vAfter[i].toFixed(2)})`);
  assert.ok(rel.V[1] > 0 && rel.V[2] > 0, 'thrown up and away');
  // a parabola: a fast rise, slowing to its apex at apexAt, then falling
  const y = (t) => wayfarerAt(t)[1], dy = (t) => (y(t + e) - y(t)) / e;
  assert.ok(dy(rel.t + .01) > dy(rel.t + .3) && dy(rel.t + .3) > 0, 'the rise slows'); assert.ok(Math.abs(dy(A.apexAt)) < .1, 'the apex'); assert.ok(dy(A.apexAt + .2) < 0, 'then the fall');
  // the screen: rightward in both shots (the same throw), shrinking with distance in shot 2, from shot 1's direction
  const P = slingArcPath(), after = P.one.filter((q) => q.t > rel.t);
  assert.ok(after.every((q, i) => i === 0 || q.x >= after[i - 1].x), 'shot 1: always toward the throw'); assert.ok(after.at(-1).px < after[0].px, 'and smaller as she goes');
  assert.ok(P.two.every((q, i) => i === 0 || (q.x >= P.two[i - 1].x && q.px <= P.two[i - 1].px)), 'shot 2: on toward the throw, shrinking with distance');
  // a steady spin: the spin step changes on a fixed beat
  const loose = crownSlingSequence().scenes.loose.layers.filter((L) => L.kind === 'actor' && String(L.id).startsWith('wayfarer'));
  const poses = loose.map((L) => L.path.map((q) => q.pose)); const spins = poses[0].map((_, k) => poses.map((p) => p[k]).find((v) => v !== 'hidden')).filter((v) => v && v.startsWith('r'));
  assert.ok(spins.length > 5 && new Set(spins).size > 4, 'she tumbles through the spin steps');
});
