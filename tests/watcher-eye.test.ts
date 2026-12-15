// The Watcher's arc, step 5 (docs/narrative-bible.md section 9, "The four thresholds"; 2026-12-15): the Eye threshold. The
// Lidwardens' castle forced on the eye site (laid once, moved once if seen), its barred keep, its wardens and hamlet; three ways into
// the keep (the drain under the gate's wing, the shutter on the crown, the deserter's key), each passed through real Game
// interactions; the ward rumours; generation pinned (old ground and crossings unchanged); nothing traps; save, resume and
// migration; the spider.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, generatePinnedDungeon } from '../src/game.ts';
import { travelerPlan } from '../src/travelers.ts';
import { castleLayout, quarterSection, castleTopology, castleSeal, CASTLES } from '../src/castles.ts';
import { ensureWatcher, uncutKey, watcherBeatOf, watcherKnown, watcherBeatsOwed, WATCHER_ARC, EYE_SCENES } from '../src/watcher-arc.ts';
import { watcherQuestTarget, watcherLead, watcherFollowKey, castleQuarters, watcherSiteAt } from '../src/watcher-gate.ts';
import { WATCHER_EYE, eyeRumours, generateEyeSewer, sewerId, pinEyeSite, eyeDeserterSpot, eyeKeyFresh, eyeHamletCandidate, isEyeWay } from '../src/watcher-eye.ts';
import { SCENE_DEFINITIONS } from '../src/scenes.ts';
import { GAME_STORY_SCENES, storyScene } from '../src/pixel-scenes.ts';
import { compassFollowTarget } from '../src/atlas-view.ts';
import { rumourLeads, liveRumours } from '../src/leads.ts';
import { knownLore } from '../src/hunter-rules.ts';
import { outdoorMesh } from '../src/close-view-outdoor.ts';

const E = WATCHER_EYE, src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const fresh = (seed) => { const s = freshSave(); s.seed = seed; return s; };
const copy = (s) => JSON.parse(JSON.stringify(s));
const load = (s, rx, ry) => { const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// A journey at the gate, the quest begun there by the Game, and (unless `lid` is false) the Lid passed by the Queen's Lens held up
// under open sky; the scenes that play then let go.
function begun(seed, { bells = '1', lid = true, wards = null } = {}) {
  const s = fresh(seed); s.lore.bells = bells; uncutKey(s, 'bells'); s.farArray.listeners = 3;
  let g = null; for (let k = 0; k < 400 && !g; k++) { const rx = 1000 + k, ry = 200 + (k % 5); if (travelerPlan(seed, rx, ry, false)) g = load(s, rx, ry); }
  assert.equal(g.beginWatcherQuest(), true);
  if (wards) s.watcher.wards = [...wards];
  if (lid) { s.calcine = { ...(s.calcine || {}), mitre: { stair: true, crown: { felled: true, lens: true } } }; g.holdQueensLens(); assert.equal(s.watcher.ways.lid, 'lens'); }
  s.scenes.pending = null; s.scenes.waiting = [];
  return { s, g, here: { rx: g.rx, ry: g.ry } };
}
const sites = (s) => { const C = s.watcher.sites.eye, L = castleLayout(s.seed, C.X, C.Y); return { C, L, gate: quarterSection(C.X, C.Y, L.T.a), keep: quarterSection(C.X, C.Y, L.T.k) }; };
// Interior flood on foot (one level a step).
function flood(map, from) {
  const W = map.width, seen = new Set([from.y * W + from.x]), q = [from];
  while (q.length) { const p = q.pop(); for (const [dx, dy] of N4) { const x = p.x + dx, y = p.y + dy, k = y * W + x, t = map.tiles[k]; if (x < 0 || y < 0 || x >= W || y >= map.height || seen.has(k) || !t || t.blocked) continue; if (Math.abs((t.elev || 0) - (map.tiles[p.y * W + p.x].elev || 0)) > 1) continue; seen.add(k); q.push({ x, y }); } }
  return seen;
}
const sectionFlood = (map, from) => flood({ ...map, width: 32, height: 32 }, from);
const keepDoor = (g) => g.map.objects.find((o) => o.lidKeep && o.kind === 'dungeon');
function downSewer(s) { const { gate } = sites(s), g = load(s, gate.rx, gate.ry), gr = g.map.objects.find((o) => o.kind === 'eyeGrate'); g.player.x = gr.x; g.player.y = gr.y; const r = g.interact('descend', gr.id); return { g, gr, r }; }
function upIntoKeep(g) { const up = g.map.objects.find((o) => o.kind === 'eyeSewerUp'); g.player.x = up.x; g.player.y = up.y; return g.interact('climb', up.id); }
function pullLever(s) { const { keep } = sites(s), g = load(s, keep.rx, keep.ry), lv = g.map.objects.find((o) => o.kind === 'towerLever'); g.player.x = lv.x; g.player.y = lv.y; return { g, lv, r: g.interact('pull', lv.id) }; }
// The crossings round the castle, nearest ring first, entered one by one on this journey until one holds the deserter.
function findDeserter(s) {
  const { C } = sites(s);
  for (let r = 0; r <= E.deserter.near; r++) for (let dy = -r - 1; dy <= r; dy++) for (let dx = -r - 1; dx <= r; dx++) {
    if (Math.max(Math.max(-1 - dx, dx, 0), Math.max(-1 - dy, dy, 0)) !== r) continue;
    const rx = C.X + dx, ry = C.Y + dy, g = load(s, rx, ry), door = g.map.objects.find((o) => o.kind === 'dungeon' && !o.dungeonId && /^dungeon-g\d/.test(String(o.id)));
    if (!door) continue; g.player.x = door.x; g.player.y = door.y; const e = g.interact('enter', door.id); if (!e?.ok || g.area !== 'dungeon') continue;
    const d = g.map.objects.find((o) => o.kind === 'eyeDeserter'); if (d) return { g, d, rx, ry };
    g.leaveDungeon('out');
  }
  return null;
}

test('the table, the beat, the scenes and the words: three ways, quiet and original, none the keep\'s door', () => {
  assert.deepEqual([...E.ways], ['sewer', 'window', 'key']);
  assert.deepEqual(Object.fromEntries(Object.entries(E.rumours).map(([k, v]) => [k, v.ward])), { sewer: 'page', window: 'fold', key: 'suit' });
  const b = watcherBeatOf('castle'); assert.equal(b.movement, 'The Open Eye'); assert.equal(WATCHER_ARC.beats.findIndex((q) => q.id === 'castle'), WATCHER_ARC.beats.findIndex((q) => q.id === 'lid') + 1); assert.equal(b.line, E.text.beat);
  for (const way of E.ways) { const def = SCENE_DEFINITIONS[EYE_SCENES[way]]; assert.equal(def.title, 'The Eye'); assert.equal(def.replay, true); assert.equal(def.skippable, true);
    for (const q of def.shots) { assert.ok(GAME_STORY_SCENES[q.scene], q.scene); assert.ok(q.caption.length <= 90, q.caption); assert.ok(q.duration >= 2000 && q.duration <= 3200); } }
  for (const k of ['eyeSewer', 'eyeWindow', 'eyeKey', 'eyeKept']) for (let v = 0; v < 3; v++) { const sc = storyScene(k, v); assert.ok(sc.layers.length > 12, k); assert.ok(sc.layers.some((q) => /^eye/.test(q.id || '')), k); assert.ok(sc.layers.findIndex((q) => /^eye/.test(q.id || '')) < sc.layers.findIndex((q) => q.kind === 'actor'), `${k}: under the Wayfarer`); }
  assert.equal(JSON.stringify(storyScene('eyeKept', 1)), JSON.stringify(storyScene('eyeKept', 1)));
  const words = [b.line, ...Object.values(E.text).flatMap((v) => (typeof v === 'string' ? [v] : Object.values(v))), ...E.folkLines, ...E.wardenLines, ...E.afterLines, ...Object.values(E.rumours).flatMap((r) => [r.title, r.text]), ...E.ways.flatMap((w) => SCENE_DEFINITIONS[EYE_SCENES[w]].shots.map((q) => q.caption))].join(' ');
  assert.doesNotMatch(words, /unlock|density|is made of|remember|forget|the Corridor is|Watcher (says|speaks)|front door|spider/i);
  assert.doesNotMatch(src('src/watcher-eye.ts'), /\b(claude|gpt|gemini|llama)\b/i);
  for (const t of Object.values(E.castle.wardens)) assert.ok(t !== undefined); assert.ok(E.castle.wardens.court >= 1 && E.castle.wardens.court <= 4, 'bounded');
});

test('the eye site is laid once on unexplored ground, moved once if seen, never again; the castle stands on all four of its sections', () => {
  for (let i = 0; i < 8; i++) {
    const { s } = begun(`EYE-SITE-${i}`, { lid: false }), C = s.watcher.sites.eye; assert.equal(C.v, E.castle.version, 'laid when the quest begins');
    for (const q of castleQuarters(C.X, C.Y)) assert.ok(!s.atlas[`${q.rx},${q.ry}`] && !s.explored?.[`${q.rx},${q.ry}`]);
    assert.equal(((C.X % CASTLES.every) + CASTLES.every) % CASTLES.every, 0);
    // A journey whose quest began before this step (no `v`) and that has since seen one of the four: moved once, to new ground.
    const old = copy(s); delete old.watcher.sites.eye.v; delete old.watcher.sites.eye.from; const q0 = castleQuarters(C.X, C.Y)[i % 4]; old.atlas[`${q0.rx},${q0.ry}`] = { terrain: 'seen' };
    const g = load(old, s.watcher.target.rx, s.watcher.target.ry), M = old.watcher.sites.eye; assert.equal(M.v, E.castle.version); assert.deepEqual(M.from, { X: C.X, Y: C.Y }); assert.notDeepEqual([M.X, M.Y], [C.X, C.Y]);
    for (const q of castleQuarters(M.X, M.Y)) assert.ok(!old.atlas[`${q.rx},${q.ry}`] || old.atlas[`${q.rx},${q.ry}`].lidSite === 'eye', `${q.rx},${q.ry}`);
    assert.ok(Math.hypot(M.X - C.X, M.Y - C.Y) <= E.castle.relocate * CASTLES.every * 1.5);
    // Pinned: later sight of its ground never moves it.
    const m2 = copy(old); for (const q of castleQuarters(M.X, M.Y)) m2.atlas[`${q.rx},${q.ry}`] ||= { terrain: 'seen' }; assert.deepEqual(pinEyeSite(m2, () => true, () => true), m2.watcher.sites.eye); assert.equal(m2.watcher.sites.eye.X, M.X);
    // Unseen and fitting: kept where it is.
    const kept = copy(s); delete kept.watcher.sites.eye.v; load(kept, s.watcher.target.rx, s.watcher.target.ry); assert.deepEqual([kept.watcher.sites.eye.X, kept.watcher.sites.eye.Y], [C.X, C.Y]); assert.equal(kept.watcher.sites.eye.from, undefined); void g;
  }
  // Each of the four sections holds its quarter, pinned lidSite "eye", the keep with its climb and lever, the gate with its grate.
  const { s } = begun('EYE-QUARTERS'), { C, L } = sites(s); let grates = 0;
  for (const q of castleQuarters(C.X, C.Y)) { const g = load(s, q.rx, q.ry), k = `${q.rx},${q.ry}`; assert.ok(g.map.greatBuilding?.castle && g.map.greatBuilding.lid, k); assert.equal(s.atlas[k].lidSite, 'eye'); assert.equal(s.atlas[k].lidVersion, E.castle.version); assert.equal(watcherSiteAt(s, q.rx, q.ry), 'eye');
    grates += g.map.objects.filter((o) => o.kind === 'eyeGrate').length; if (g.map.greatBuilding.q === L.T.k) { assert.ok(g.map.greatBuilding.seal?.climb, 'the climb, forced'); assert.ok(g.map.objects.some((o) => o.kind === 'towerLever' && o.lidKey !== undefined || o.lidKeep)); assert.ok(!g.map.tiles.some((t) => t.towerAir), 'the air over the keep left open'); } }
  assert.equal(grates, 1);
  // never unenterable: the castle's gates open (to fighting, through the wings); only the keep's door is barred
  const { gate } = sites(s), gg = load(copy(s), gate.rx, gate.ry), outer = gg.map.objects.find((o) => o.castleDoor && o.enterAt === 'outer'); gg.player.x = outer.x; gg.player.y = outer.y;
  assert.ok(gg.interact('enter', outer.id).ok); assert.equal(gg.area, 'dungeon'); assert.ok(gg.enemies.some((e) => e.lidwarden), 'wardens in the halls');
});

test('way 1: down the grate by the causeway, a drain that never traps, up through the keep\'s floor', () => {
  const { s } = begun('EYE-SEWER'), { g, r } = downSewer(s); assert.ok(r.ok); assert.equal(g.area, 'dungeon'); assert.equal(g.map.name, E.text.sewerName); assert.equal(g.enemies.length, 0);
  assert.deepEqual(g.map.objects.map((o) => o.kind).sort(), ['exit', 'eyeSewerUp']);
  const reach = flood(g.map, g.map.entry); for (const o of g.map.objects) assert.ok(reach.has(o.y * g.map.width + o.x), o.kind);
  const up = upIntoKeep(g); assert.equal(up.eye, true); assert.equal(s.watcher.ways.eye, 'sewer'); assert.equal(s.scenes.pending?.sceneId, 'watcher-eye-sewer');
  assert.match(g.areaId(), /^castle:.*:k:\d+:f1$/); assert.ok(g.questNotices.some((n) => n.title === 'THE EYE')); assert.ok(s.narrative.journal.some((j) => j.recordId === 'watcher-way:eye' && /drain/.test(j.text)));
  // Inside: the grate back down, and the keep's own doors out (nothing traps).
  const kg = g.map.objects.find((o) => o.kind === 'eyeGrate' && o.inside); assert.ok(kg); assert.ok(flood(g.map, { x: Math.round(g.player.x), y: Math.round(g.player.y) }).has(kg.y * g.map.width + kg.x));
  g.player.x = kg.x; g.player.y = kg.y; assert.ok(g.interact('descend', kg.id).ok); assert.equal(g.area, 'dungeon'); assert.ok(g.map.eyeSewer); const out = g.map.objects.find((o) => o.eyeSewerOut);
  g.player.x = out.x; g.player.y = out.y; assert.ok(g.interact('exit', out.id).ok); assert.equal(g.area, 'overworld'); const { gate } = sites(s); assert.deepEqual([g.rx, g.ry], [gate.rx, gate.ry]);
  const t = g.map.tiles[Math.round(g.player.y) * 32 + Math.round(g.player.x)]; assert.ok(t && !t.blocked, 'out on open ground before the gate');
  // up again: the keep's exit to the court lets you out in the keep's section
  const h = downSewer(s).g; upIntoKeep(h); assert.match(h.message, /climb through into the keep/); const ex = h.map.objects.find((o) => o.kind === 'exit'); h.player.x = ex.x; h.player.y = ex.y; assert.ok(h.interact('exit', ex.id).ok);
  const { keep } = sites(s); assert.deepEqual([h.rx, h.ry], [keep.rx, keep.ry]);
  // once passed, the keep's door stands unbarred
  const d = keepDoor(h); h.player.x = d.x; h.player.y = d.y; assert.ok(h.interact('enter', d.id).ok); assert.equal(h.area, 'dungeon');
});

test('the drain never traps: across many castles every tile walks to both ends, one level, the same every time', () => {
  for (let i = 0; i < 300; i++) {
    const id = sewerId(`S${i % 11}`, 3 * (300 + i), -3 * i), m = generateEyeSewer('x', id), out = m.objects.find((o) => o.eyeSewerOut), up = m.objects.find((o) => o.kind === 'eyeSewerUp');
    const a = flood(m, { x: out.x + 1, y: out.y }); let floor = 0; for (const t of m.tiles) if (!t.blocked) { floor++; assert.ok(a.has(t.y * m.width + t.x), `${id}: ${t.x},${t.y}`); assert.equal(t.elev, 0); }
    assert.ok(a.has(up.y * m.width + up.x)); assert.ok(floor >= 80, `${floor}`); assert.ok(m.tiles.some((t) => t.kind === E.sewer.water && !t.blocked), 'flooded');
    for (const t of m.tiles) if (t.x === 0 || t.y === 0 || t.x === m.width - 1 || t.y === m.height - 1) assert.equal(t.blocked, true);
    assert.equal(JSON.stringify(generateEyeSewer('x', id)), JSON.stringify(m));
  }
});

test('way 2: the climb up the keep\'s face to the shutter on its crown; the keep\'s door is barred until then', () => {
  let n = 0;
  for (let i = 0; i < 5; i++) {
    const { s } = begun(`EYE-WINDOW-${i}`), { L, keep } = sites(s), g = load(s, keep.rx, keep.ry), rec = g.map.objects.find((o) => o.kind === 'greatBuilding' && o.lever);
    const door = keepDoor(g); g.player.x = door.x; g.player.y = door.y; const no = g.interact('enter', door.id); assert.equal(no.ok, false); assert.equal(no.message, E.text.barred); assert.equal(g.area, 'overworld');
    // The climb: its foot on the keep's court, reached from the court before the keep's door, each ledge one level up, the lever beside the top.
    const R = L.quarters[L.T.k], court = sectionFlood(g.map, R.keep.inner), ledges = rec.climb; assert.equal(ledges.length, 4);
    assert.ok(N4.some(([dx, dy]) => court.has((ledges[0].y + dy) * 32 + ledges[0].x + dx)), 'the foot on the court');
    for (let k = 1; k < ledges.length; k++) { assert.equal(Math.abs(ledges[k].x - ledges[k - 1].x) + Math.abs(ledges[k].y - ledges[k - 1].y), 1); assert.equal(ledges[k].elev - ledges[k - 1].elev, 1); }
    const top = ledges.at(-1), lv = rec.lever; assert.equal(Math.abs(lv.x - top.x) + Math.abs(lv.y - top.y), 1); assert.equal(g.map.tiles[lv.y * 32 + lv.x].elev, CASTLES.roof.elev);
    // and the court before the keep's door is reached from the gate's wing, through the wing between (castles.ts topology)
    assert.ok(castleTopology(s.seed, sites(s).C.X, sites(s).C.Y).wings[L.T.b].sides.some((q) => q.to === L.T.k));
    const { r } = pullLever(s); assert.equal(r.eye, true); assert.equal(s.watcher.ways.eye, 'window'); assert.equal(s.scenes.pending?.sceneId, 'watcher-eye-window'); assert.match(r.message, /never latched/);
    const g2 = load(s, keep.rx, keep.ry), d2 = keepDoor(g2); g2.player.x = d2.x; g2.player.y = d2.y; assert.ok(g2.interact('enter', d2.id).ok, 'the door opens from then on'); assert.equal(g2.area, 'dungeon');
    n++;
  }
  assert.equal(n, 5);
});

test('way 3: the deserter in a crossing near the walls, reached on foot; her key opens the keep\'s door', () => {
  const { s } = begun('EYE-KEY'), found = findDeserter(s); assert.ok(found, 'a crossing near the castle holds her');
  const { g, d } = found, crossing = g.areaId(), h = s.consequences.dungeons[crossing]; assert.equal(h.eyeKey, 1); assert.deepEqual(h.eyeKeyAt, { x: d.x, y: d.y }); assert.equal(s.watcher.deserter, g.areaId());
  assert.ok(flood(g.map, { x: Math.round(g.map.entry.x), y: Math.round(g.map.entry.y) }).has(d.y * g.map.width + d.x), 'reached from the entry');
  assert.ok(N4.some(([dx, dy]) => g.map.tiles[(d.y + dy) * g.map.width + d.x + dx]?.blocked), 'face to the wall');
  g.player.x = d.x; g.player.y = d.y; const r = g.interact('search', d.id); assert.ok(r.ok); assert.match(r.message, /I looked/); assert.equal(s.watcher.deserterKey, true); assert.equal(h.eyeKey, 2);
  assert.equal(g.interact('look', d.id).message !== undefined, true);
  const { keep } = sites(s), k = load(s, keep.rx, keep.ry), door = keepDoor(k); k.player.x = door.x; k.player.y = door.y; const e = k.interact('enter', door.id);
  assert.ok(e.ok); assert.equal(k.area, 'dungeon'); assert.equal(s.watcher.ways.eye, 'key'); assert.equal(s.scenes.pending?.sceneId, 'watcher-eye-key'); assert.match(k.message, /deserter's key turned/);
  // Only one deserter; the crossing generated is the same with or without her (she is laid over it).
  const id = crossing, u = copy(s); delete u.watcher.begun; const strip = (m) => JSON.stringify({ tiles: m.tiles, objects: m.objects, spawns: m.enemySpawns }, (key, v) => (key === 'leaveAfter' || key === 'linesLeft' ? undefined : v));
  assert.equal(strip(generatePinnedDungeon(copy(s), id)), strip(generatePinnedDungeon(u, id)));
  assert.equal(eyeKeyFresh(s, `dungeon:${s.seed}:g${s.worldGeneration}:${sites(s).C.X}:${sites(s).C.Y}:x`, {}), false);
  // the Key Warden in the wing between holds no key in this castle
  const { C, L } = sites(s), wb = L.T.wings[L.T.b], base = `castle:${s.seed}:${C.X}:${C.Y}:w${L.T.b}:${wb.floors}`, top = generatePinnedDungeon(copy(s), `${base}:f${wb.floors}`);
  assert.ok(!top.objects.some((o) => o.kind === 'labKey' && o.towerSeal)); assert.ok(top.enemySpawns.some((e) => e.lidwarden), 'its halls kept by wardens');
});

test('every way passes the Eye, each only while it stands; a second way only finds it open; the keep\'s crown holds the bricked window', () => {
  const { s } = begun('EYE-ALL');
  const a = copy(s); upIntoKeep(downSewer(a).g); assert.equal(a.watcher.ways.eye, 'sewer');
  const lines = () => a.narrative.journal.filter((j) => j.title === 'The Watcher').length, before = lines(); const { r } = pullLever(a); assert.equal(r.eye, undefined); assert.equal(a.watcher.ways.eye, 'sewer'); assert.equal(lines(), before);
  // before the Lid nothing passes the Eye, and the compass still points at the lid site
  const pre = begun('EYE-PRE', { lid: false }).s; pullLever(pre); assert.equal(pre.watcher.ways?.eye, undefined, 'the thresholds come in order'); assert.deepEqual(watcherQuestTarget(pre), { rx: pre.watcher.sites.lid.rx, ry: pre.watcher.sites.lid.ry });
  pre.watcher.ways = { lid: 'lens' }; const { r: r1 } = pullLever(pre); assert.equal(r1.eye, true, 'the lever met again once the Lid is passed'); assert.equal(pre.watcher.ways.eye, 'window');
  // the scene waits behind another and is owed if lost
  const w = copy(s); w.scenes.pending = { sceneId: 'watcher-ring', variant: 0, shot: 0, elapsed: 0, encounter: 'x' }; upIntoKeep(downSewer(w).g); assert.ok(w.scenes.waiting.includes('watcher-eye-sewer'));
  const lost = copy(a); lost.scenes.pending = null; lost.scenes.waiting = []; assert.ok(watcherBeatsOwed(lost).some((q) => q.id === 'castle'));
  // the crown: the bricked window and the chair, read once into the Journal
  const { C, L } = sites(a), base = `castle:${a.seed}:${C.X}:${C.Y}:k:${L.T.keep.floors}`, crown = generatePinnedDungeon(copy(a), `${base}:f${L.T.keep.floors}`), sh = crown.objects.find((o) => o.kind === 'eyeShutter');
  assert.ok(sh); assert.ok(flood(crown, { x: Math.round(crown.entry.x), y: Math.round(crown.entry.y) }).has(sh.y * crown.width + sh.x), 'the window reached on the crown floor');
});

test('the Page, the Fold and the Suit tell their ways once the Lid is passed; spent with the Eye; the compass then rests', () => {
  const { s, g } = begun('EYE-RUMOUR', { wards: ['door', 'page', 'fold', 'suit'] });
  const ids = rumourLeads(s).map((r) => r.id); for (const w of ['sewer', 'window', 'key']) assert.ok(ids.includes(`watcher-way:${w}`), ids.join());
  assert.ok(rumourLeads(s).filter((r) => /sewer|window|key/.test(r.id)).every((r) => !r.at), 'no pin');
  const one = copy(s); one.watcher.wards = ['fold']; assert.deepEqual(eyeRumours(one).map((r) => r.way), ['window']);
  const pre = begun('EYE-RUMOUR-PRE', { lid: false, wards: ['page'] }).s; assert.deepEqual(eyeRumours(pre), [], 'not before the Lid');
  // a journey that passed the Lid before this step hears them on its next section, once each
  const old = copy(s); old.leads.rumours = []; load(old, g.rx + 1, g.ry); assert.equal(liveRumours(old).filter((r) => ['sewer', 'window', 'key'].includes(r.way)).length, 3);
  load(old, g.rx + 2, g.ry); assert.equal(old.leads.rumours.filter((r) => ['sewer', 'window', 'key'].includes(r.way)).length, 3);
  // the compass: the eye site until it is passed, then (step 6) the slash site
  const { C } = sites(s); assert.deepEqual(watcherQuestTarget(s), { rx: C.X, ry: C.Y }); const k0 = watcherFollowKey(s);
  const c = compassFollowTarget(s, s.guidance.follow, { area: 'overworld' }); assert.deepEqual([c.rx, c.ry], [C.X, C.Y]);
  upIntoKeep(downSewer(s).g); assert.deepEqual(watcherQuestTarget(s), { rx: s.watcher.sites.slash.rx, ry: s.watcher.sites.slash.ry }); assert.ok(watcherLead(s)); assert.notEqual(watcherFollowKey(s), k0);
  assert.equal(liveRumours(s).filter((r) => ['sewer', 'window', 'key'].includes(r.way)).length, 0);
});

test('wardens keep the courts while the Eye stands and leave when it is passed; the hamlet under the walls hushes', () => {
  const { s } = begun('EYE-WARDENS'), { C } = sites(s);
  for (const q of castleQuarters(C.X, C.Y)) { const g = load(copy(s), q.rx, q.ry), w = g.map.enemySpawns.filter((e) => e.lidwarden); assert.equal(w.length, E.castle.wardens.court); assert.ok(g.enemies.filter((e) => e.lidwarden).every((e) => e.name === 'Lidwarden' && e.kind === E.castle.wardens.kind));
    for (const e of w) assert.ok(g.map.tiles[e.y * 32 + e.x].courtyard); }
  // the hamlet: the first section round the castle first seen while the Eye stands where a hamlet fits
  let found = null; for (let r = 1; r <= E.hamlet.ring && !found; r++) for (let dy = -r - 1; dy <= r && !found; dy++) for (let dx = -r - 1; dx <= r && !found; dx++) { if (Math.max(Math.max(-1 - dx, dx, 0), Math.max(-1 - dy, dy, 0)) !== r) continue; const g = load(s, C.X + dx, C.Y + dy); if (g.map.lidHamlet) found = { g, rx: C.X + dx, ry: C.Y + dy }; }
  assert.ok(found, 'a hamlet under the walls'); const { g, rx, ry } = found, k = `${rx},${ry}`;
  assert.deepEqual(s.watcher.sites.hamlet, { rx, ry }); assert.equal(s.atlas[k].lidSite, 'hamlet'); assert.equal(g.map.settlement.label, E.text.hamlet); assert.ok(g.map.objects.some((o) => o.kind === 'checkpoint'), 'a Wayglass near the castle');
  const folk = g.map.objects.find((o) => o.lidFolk), warden = g.map.objects.find((o) => o.lidWarden); assert.ok(folk && warden);
  const heard = new Set(); g.player.x = folk.x; g.player.y = folk.y; for (let t = 0; t < E.folkLines.length; t++) { const r = g.interact('speak', folk.id); assert.ok(r.hushed); heard.add(r.message); } assert.equal(heard.size, E.folkLines.length);
  g.player.x = warden.x; g.player.y = warden.y; assert.match(g.interact('speak', warden.id).message, new RegExp(E.wardenLines.map((l) => l.slice(0, 12).replace(/[.?]/g, '\\$&')).join('|')));
  // the same hamlet on every visit; no second one
  const again = load(s, rx, ry); assert.equal(JSON.stringify(again.map.tiles), JSON.stringify(g.map.tiles)); assert.equal(eyeHamletCandidate(s, rx + 1, ry), false);
  // after the Eye: the courts empty, the hamlet's words change
  upIntoKeep(downSewer(s).g); for (const q of castleQuarters(C.X, C.Y)) assert.equal(load(copy(s), q.rx, q.ry).map.enemySpawns.filter((e) => e.lidwarden).length, 0);
  const after = load(s, rx, ry), f2 = after.map.objects.find((o) => o.lidFolk); after.player.x = f2.x; after.player.y = f2.y; assert.match(after.interact('speak', f2.id).message, new RegExp(E.afterLines.map((l) => l.slice(0, 10)).join('|')));
});

test('old ground and other journeys unchanged: only the castle\'s four sections and the hamlet\'s differ; crossings are generated as before', () => {
  const { s } = begun('EYE-SWEEP'), { C } = sites(s), base = copy(s); delete base.watcher.begun; delete base.watcher.target; delete base.watcher.sites;
  const snap = (g) => JSON.stringify({ tiles: g.map.tiles, objects: g.map.objects, spawns: g.map.enemySpawns, exits: g.map.exits }, (k, v) => (k === 'leaveAfter' || k === 'linesLeft' ? undefined : v));
  const quarter = (rx, ry) => castleQuarters(C.X, C.Y).some((q) => q.rx === rx && q.ry === ry);
  let same = 0, castle = 0, hamlets = 0;
  for (let dx = -4; dx <= 3; dx++) for (let dy = -4; dy <= 3; dy++) {
    const rx = C.X + dx, ry = C.Y + dy, without = copy(base), withQ = copy(s), a = load(without, rx, ry), b = load(withQ, rx, ry);
    if (quarter(rx, ry)) { castle++; assert.ok(b.map.greatBuilding?.lid); continue; }
    if (b.map.lidHamlet) { hamlets++; assert.ok(eyeHamletCandidate(copy(s), rx, ry), 'a hamlet only where one may stand up'); continue; } // each copy of the journey stands its own up in the first such section it sees
    assert.equal(snap(a), snap(b), `${rx},${ry}`); same++;
  }
  assert.equal(castle, 4); assert.ok(same + hamlets === 60, `${same} + ${hamlets}`); assert.ok(same >= 40, `${same}`);
  // Crossings round the castle generate the same with and without the quest (the deserter is laid over one, never into it).
  let n = 0; for (let k = 0; k < 30; k++) { const id = `dungeon:${s.seed}:g${s.worldGeneration}:${C.X + (k % 6) - 3}:${C.Y + Math.floor(k / 6) - 3}:0`;
    const ma = generatePinnedDungeon(copy(base), id), mb = generatePinnedDungeon(copy(s), id); assert.equal(JSON.stringify(ma.tiles), JSON.stringify(mb.tiles)); assert.equal(JSON.stringify(ma.objects), JSON.stringify(mb.objects)); n++; }
  assert.equal(n, 30);
  // A natural castle (not the eye's) is placed exactly as it would be with no quest at all.
  const natural = [], g0 = new Game(copy(base), 0);
  for (let X = C.X - 30; X <= C.X + 30 && natural.length < 2; X += 3) for (let Y = C.Y - 30; Y <= C.Y + 30 && natural.length < 2; Y += 3) if ((X !== C.X || Y !== C.Y) && g0.castleHere(X, Y)) natural.push({ X, Y });
  for (const c of natural) for (const q of castleQuarters(c.X, c.Y)) { const a = load(copy(base), q.rx, q.ry), b = load(copy(s), q.rx, q.ry); if (b.map.lidHamlet) continue; assert.equal(snap(a), snap(b)); assert.ok(!b.map.greatBuilding?.lid); }
});

test('save, exact resume and migration: the way, the site, the deserter and the hamlet survive', () => {
  const { s } = begun('EYE-SAVE'), found = findDeserter(s); assert.ok(found); found.g.player.x = found.d.x; found.g.player.y = found.d.y; found.g.interact('search', found.d.id);
  const { g } = downSewer(s); const mid = copy(g.save), resumed = new Game(migrateSave(mid), 0); assert.equal(resumed.area, 'dungeon'); assert.equal(resumed.map.name, E.text.sewerName);
  upIntoKeep(resumed); assert.equal(resumed.save.watcher.ways.eye, 'sewer');
  const back = migrateSave(copy(resumed.save)); assert.deepEqual(back.watcher, resumed.save.watcher); assert.equal(back.watcher.deserterKey, true); assert.equal(back.watcher.sites.eye.v, E.castle.version);
  // a resumed journey builds the same castle
  const { keep } = sites(back), a = load(copy(back), keep.rx, keep.ry), b = load(copy(resumed.save), keep.rx, keep.ry); assert.equal(JSON.stringify(a.map.tiles), JSON.stringify(b.map.tiles));
  // a hand-edited way reads as none; unknown fields kept; a fresh save has none of it
  const d = copy(s); d.watcher.ways = { ...d.watcher.ways, eye: 'toString' }; d.watcher.someday = 2; const m = migrateSave(d); assert.equal(m.watcher.someday, 2); assert.equal(isEyeWay(m.watcher.ways.eye), false); assert.deepEqual(watcherQuestTarget(m), { rx: s.watcher.sites.eye.X, ry: s.watcher.sites.eye.Y });
  assert.deepEqual(fresh('NEW').watcher, { v: 1, key: null, wards: [] }); assert.deepEqual(ensureWatcher(fresh('NEW2')), { v: 1, key: null, wards: [] });
});

test('the spider: the Eye\'s words only once met, never a way not taken, never a site\'s place', () => {
  const { s } = begun('EYE-SPIDER', { wards: ['page', 'fold', 'suit'] });
  assert.doesNotMatch(JSON.stringify(watcherKnown(s)), /The Eye"|bricked|worn smooth/);
  upIntoKeep(downSewer(s).g);
  const eye = watcherKnown(s).find((q) => q.title === 'The Eye'); assert.ok(eye?.journal); assert.equal(eye.scene, undefined, 'the scene only once seen');
  s.scenes.witnessed['watcher-eye-sewer'] = true; assert.match(watcherKnown(s).find((q) => q.title === 'The Eye').scene, /drain flooded/);
  const all = JSON.stringify([knownLore(s, {}), knownLore(s, { topic: 'watcher' }), knownLore(s, { topic: 'eye' }), watcherKnown(s)]);
  assert.doesNotMatch(all, /shutter nobody|deserter|I looked/, 'never a way not taken');
  const C = s.watcher.sites.eye; for (const q of [...castleQuarters(C.X, C.Y), s.watcher.target, s.watcher.sites.hamlet].filter(Boolean)) assert.ok(!all.includes(`${q.rx},${q.ry}`) && !all.includes(`${q.rx}, ${q.ry}`));
  const snapS = JSON.stringify(s); knownLore(s, { topic: 'eye' }); watcherKnown(s); assert.equal(JSON.stringify(s), snapS, 'reading never writes');
});

test('both views: the keep\'s fire on its crown in Close View; the deserter\'s spot is bounded and never on a door', () => {
  const { s } = begun('EYE-VIEW'), { keep } = sites(s), g = load(s, keep.rx, keep.ry), rec = g.map.objects.find((o) => o.kind === 'greatBuilding' && o.lidFire);
  assert.ok(rec); const lit = outdoorMesh(g.map, null, null).verts; const dark = { ...g.map, objects: g.map.objects.map((o) => (o === rec ? { ...o, lidFire: undefined } : o)) };
  assert.ok(lit > outdoorMesh(dark, null, null).verts, 'a brazier and its fire on the crown');
  assert.match(src('src/renderer.ts'), /o\.kind==="greatBuilding"&&o\.lidFire\)lidKeepFire/); for (const k of ['eyeGrate', 'eyeSewerUp', 'eyeDeserter', 'eyeShutter']) assert.match(src('src/renderer.ts'), new RegExp(`o\\.kind === "${k}"`));
  const flat = () => { const tiles = []; for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) tiles.push({ x, y, kind: 'floor', blocked: x === 0 || y === 0 || x === 19 || y === 19 }); return { width: 20, tiles, objects: [], entry: { x: 3, y: 3 } }; };
  const m = flat(); m.tiles[10 * 20 + 10].door = true; for (let k = 0; k < 40; k++) { const p = eyeDeserterSpot(m, `dungeon:${k}`); assert.ok(p); assert.ok(!m.tiles[p.y * 20 + p.x].door); assert.ok(N4.some(([dx, dy]) => m.tiles[(p.y + dy) * 20 + p.x + dx].blocked)); assert.ok(Math.hypot(p.x - 3, p.y - 3) >= E.deserter.from); }
  const shut = flat(); shut.tiles[3 * 20 + 3].blocked = true; assert.equal(eyeDeserterSpot(shut, 'dungeon:x'), null);
  void castleSeal;
});

test('castles.ts before and after: every castle that is not the Lidwardens\' is placed byte for byte as before step 5', async () => {
  // 4,500 quarters across 50 seeds, 1,500 corners and versions 1 to 3, on a fixed made-up section; the fingerprint was taken from
  // castles.ts as it stood before this step (release 1295's), so placeCastleQuarter without `lid` has not changed by one byte.
  const { placeCastleQuarter } = await import('../src/castles.ts'), { hashSeed } = await import('../src/random.ts');
  const flat = (land) => { const tiles = []; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) tiles.push({ x, y, kind: (x * 7 + y * 3) % 11 ? 'grass' : 'rock', blocked: (x * 7 + y * 3) % 11 === 0 && (x < 5 || y < 5), elev: (x + y) % 9 === 0 ? 1 : 0 }); return { tiles, objects: [{ id: 'o', kind: 'ruinMarker', x: 20, y: 21 }], enemySpawns: [{ id: 'e', kind: 'ashling', x: 25, y: 24 }], ...(land ? { landscape: { version: 37 } } : {}) }; };
  let acc = 0, n = 0;
  for (let i = 0; i < 1500; i++) for (const V of [1, 2, 3]) { const seed = `FP-${i % 50}`, X = 3 * (i - 750), Y = 3 * ((i * 7) % 300 - 150), q = i % 4, m = flat(V > 1 || i % 2);
    placeCastleQuarter(m, seed, X, Y, q, V); acc = hashSeed(`${acc}:${JSON.stringify(m)}`); n++; }
  assert.equal(n, 4500); assert.equal(acc, 3070678595);
});
