// The Watcher's arc, step 4 (docs/narrative-bible.md section 9, "The four thresholds"; 2026-12-15): the Lid threshold. Four ways
// through it (the crypt, the tunnel under the lid site's shrine, the watch-keep's fires, the Queen's Lens), each passed through real
// Game interactions; the ward rumours; the compass turning to the eye site; generation pinned (old ground and old crossings
// unchanged); the tunnel and the keep never trap; save, resume and migration; the spider.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave, normalizeCompassFollow } from '../src/types.ts';
import { Game, generatePinnedDungeon } from '../src/game.ts';
import { travelerPlan } from '../src/travelers.ts';
import { canStep } from '../src/landscape.ts';
import { towerClimb } from '../src/tall-towers.ts';
import { ensureWatcher, uncutKey, watcherBeatOf, watcherKnown, watcherBeatsOwed, WATCHER_ARC, LID_SCENES } from '../src/watcher-arc.ts';
import { WATCHER_GATE, watcherQuestTarget, watcherLead, watcherFollowKey } from '../src/watcher-gate.ts';
import { WATCHER_LID, lidCryptWanted, generateLidTunnel, lidTunnelId, lidRumours, lidKeySpot, bearingWord, isWatchKeepId, watchKeepCandidate } from '../src/watcher-lid.ts';
import { SCENE_DEFINITIONS } from '../src/scenes.ts';
import { GAME_STORY_SCENES, storyScene } from '../src/pixel-scenes.ts';
import { compassFollowTarget } from '../src/atlas-view.ts';
import { rumourLeads, liveRumours } from '../src/leads.ts';
import { knownLore } from '../src/hunter-rules.ts';
import { outdoorMoodId, outdoorMesh } from '../src/close-view-outdoor.ts';

const L = WATCHER_LID, src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const fresh = (seed) => { const s = freshSave(); s.seed = seed; return s; };
const copy = (s) => JSON.parse(JSON.stringify(s));
const load = (s, rx, ry) => { const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
// A journey at the gate, the quest begun there by the Game (watcher-gate.ts), the scene that plays then let go.
function begun(seed, { bells = '1', chain = false } = {}) {
  const s = fresh(seed); s.lore.bells = bells; if (chain) { s.lore.surveyor = { ...(s.lore.surveyor || {}), links: [1], statueSeen: true }; }
  uncutKey(s, 'bells'); s.farArray.listeners = 3;
  let g = null; for (let k = 0; k < 400 && !g; k++) { const rx = 1000 + k, ry = 200 + (k % 5); if (travelerPlan(seed, rx, ry, false)) g = load(s, rx, ry); }
  assert.equal(g.beginWatcherQuest(), true); s.scenes.pending = null; s.scenes.waiting = [];
  return { s, g, here: { rx: g.rx, ry: g.ry } };
}
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// Interior flood on foot (one level a step, as the Wayfarer walks without jumping in a flat place).
function flood(map, from) {
  const W = map.width, seen = new Set([from.y * W + from.x]), q = [from];
  while (q.length) { const p = q.pop(); for (const [dx, dy] of N4) { const x = p.x + dx, y = p.y + dy, k = y * W + x, t = map.tiles[k]; if (x < 0 || y < 0 || x >= W || y >= map.height || seen.has(k) || !t || t.blocked) continue; if (Math.abs((t.elev || 0) - (map.tiles[p.y * W + p.x].elev || 0)) > 1) continue; seen.add(k); q.push({ x, y }); } }
  return seen;
}
// The keep: load the sections round the lid site, nearest ring first, on a copy, until one holds it.
function findKeep(s) {
  const Ls = s.watcher.sites.lid;
  for (let r = 1; r <= L.keep.ring; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const g = load(s, Ls.rx + dx, Ls.ry + dy); if (g.map.watchKeep) return { g, rx: Ls.rx + dx, ry: Ls.ry + dy }; }
  return null;
}
const lidCryptWantedFor = (s, at) => lidCryptWanted(s, `dungeon:${s.seed}:g${s.worldGeneration}:${at.rx + 1}:${at.ry}:0`);
const enterKeep = (g) => { const door = g.map.objects.find((o) => o.towerDoor && o.watchKeep); g.player.x = door.x; g.player.y = door.y; const r = g.interact('enter', door.id); assert.ok(r.ok, 'the keep\'s door opens'); return r; };
const toCrown = (g) => { const f = g.map.objects.find((o) => o.kind === 'watchFires'); g.player.x = f.x; g.player.y = f.y; return f; };
function digDown(s, g) { s.materials = { ...(s.materials || {}), wood: 2, stone: 2 }; const shrine = g.map.objects.find((o) => o.kind === 'watcherTomb' && o.where === 'shrine'); g.player.x = shrine.x; g.player.y = shrine.y + 1; return { shrine, r: g.interact('dig', shrine.id) }; }
// A bone crypt among the crossings out past a thousand: enter crossings (each on its own copy of the journey) until one is a crypt.
function findCrypt(s0, from, tries = 160) {
  for (let k = 0; k < tries; k++) {
    const a = k * 2.399, d = 3 + (k % 9), rx = from.rx + Math.round(Math.cos(a) * d), ry = from.ry + Math.round(Math.sin(a) * d);
    const s = copy(s0), g = load(s, rx, ry), door = g.map.objects.find((o) => o.kind === 'dungeon' && !o.dungeonId && /^dungeon-g\d/.test(String(o.id)));
    if (!door) continue; g.player.x = door.x; g.player.y = door.y; const r = g.interact('enter', door.id); if (!r?.ok || g.area !== 'dungeon') continue;
    if (g.map.tiles.some((t) => t.kind === 'sarcophagus') && !g.map.multiLevel) return { s, g, rx, ry, tried: k + 1 };
  }
  return null;
}

test('the table, the beat, the scenes and the words: four ways, quiet and original, never the front door', () => {
  assert.deepEqual([...L.ways], ['crypt', 'tunnel', 'keep', 'lens']);
  assert.deepEqual(Object.keys(L.rumours), ['crypt', 'tunnel']); assert.equal(L.rumours.crypt.ward, 'door'); assert.equal(L.rumours.tunnel.ward, 'measure');
  const b = watcherBeatOf('lid'); assert.equal(b.movement, 'The Open Eye'); assert.equal(WATCHER_ARC.beats[WATCHER_ARC.beats.findIndex((q) => q.id === 'kept') + 1].id, 'lid'); // step 5 (watcher-eye.ts) follows it with the Eye's beat, step 6 with the Slash's and the Tools'
  for (const way of L.ways) { const def = SCENE_DEFINITIONS[LID_SCENES[way]]; assert.equal(def.title, 'The Lid'); assert.equal(def.replay, true); assert.equal(def.skippable, true);
    for (const q of def.shots) { assert.ok(GAME_STORY_SCENES[q.scene], q.scene); assert.ok(q.caption.length <= 90, q.caption); assert.ok(q.duration >= 2000 && q.duration <= 3200); } }
  for (let v = 0; v < 3; v++) { const sc = storyScene('lidLine', v), fires = sc.layers.filter((q) => /^lidFire/.test(q.id || '')); assert.equal(fires.length, 6); for (let i = 1; i < fires.length; i++) assert.ok(fires[i].r <= fires[i - 1].r && fires[i].y <= fires[i - 1].y, 'each farther, smaller'); }
  for (const k of ['lidCrypt', 'lidTunnel', 'lidKeep', 'lidLens']) assert.ok(storyScene(k, 0).layers.length > 10, k);
  const words = [b.line, ...Object.values(L.text).flatMap((v) => (typeof v === 'string' ? [v] : Object.values(v))), ...L.keeperLines, ...Object.values(L.rumours).flatMap((r) => [r.title, r.text]), ...L.ways.flatMap((w) => SCENE_DEFINITIONS[LID_SCENES[w]].shots.map((q) => q.caption)), WATCHER_GATE.text.leadEye].join(' ');
  assert.doesNotMatch(words, /unlock|it opens|will open|density|is made of|remember|forget|the Corridor is|Watcher (says|speaks)|Lidwarden|front door/i);
  assert.doesNotMatch(src('src/watcher-lid.ts'), /\b(claude|gpt|gemini|llama)\b/i);
  assert.equal(bearingWord(0), 'east'); assert.equal(bearingWord(Math.PI / 2), 'south'); assert.equal(bearingWord(-Math.PI / 2), 'north');
});

test('way 2: the shovel under the lid site\'s shrine, down a passage that never traps, to a bearing cut in the wall', () => {
  const { s } = begun('LID-TUNNEL'), Ls = s.watcher.sites.lid, g = load(s, Ls.rx, Ls.ry);
  const shrine = g.map.objects.find((o) => o.kind === 'watcherTomb' && o.where === 'shrine'); assert.ok(shrine.lidShrine); assert.deepEqual(shrine.actions, ['touch', 'dig']); assert.equal(shrine.actionLabels.dig, L.text.dig);
  // No wood or stone: no shovel, nothing dug.
  s.materials = { ...(s.materials || {}), wood: 0, stone: 0 }; s.digging = { ...(s.digging || {}), shovel: 0 }; g.player.x = shrine.x; g.player.y = shrine.y + 1;
  const no = g.interact('dig', shrine.id); assert.equal(no.ok, false); assert.equal(g.area, 'overworld'); assert.notEqual(s.watcher.dug, true);
  const { r } = digDown(s, g); assert.ok(r.ok); assert.equal(g.area, 'dungeon'); assert.equal(s.watcher.dug, true); assert.match(r.message, /passage someone cut long ago/);
  assert.equal(g.map.name, L.text.tunnelName); assert.equal(g.enemies.length, 0, 'no creatures'); assert.deepEqual(g.map.objects.map((o) => o.kind).sort(), ['exit', 'lidBearing'], 'nothing else laid in it');
  const bearing = g.map.objects.find((o) => o.kind === 'lidBearing'), out = g.map.objects.find((o) => o.lidTunnelOut);
  const reach = flood(g.map, g.map.entry); for (const o of [bearing, out]) assert.ok(reach.has(o.y * g.map.width + o.x), `${o.kind} reached`);
  g.player.x = bearing.x; g.player.y = bearing.y; const rd = g.interact('read', bearing.id); assert.equal(rd.lid, true);
  assert.equal(s.watcher.ways.lid, 'tunnel'); assert.ok(s.narrative.journal.some((j) => j.recordId === 'watcher-way:lid' && /bearing out to the (north|south|east|west)/.test(j.text)));
  assert.equal(s.scenes.pending?.sceneId, 'watcher-lid-tunnel'); assert.ok(g.questNotices.some((n) => n.title === 'THE LID'));
  assert.equal(g.interact('read', bearing.id).lid, false, 'once'); assert.match(g.message, /as it did/);
  g.player.x = out.x; g.player.y = out.y; const ex = g.interact('exit', out.id); assert.ok(ex.ok); assert.equal(g.area, 'overworld'); assert.deepEqual([g.rx, g.ry], [Ls.rx, Ls.ry]);
  // Down again without a shovel: it is dug.
  s.digging.shovel = 0; s.materials.wood = 0; s.materials.stone = 0; const again = g.map.objects.find((o) => o.lidShrine); assert.equal(again.actionLabels.dig, L.text.goDown);
  g.player.x = again.x; g.player.y = again.y + 1; assert.ok(g.interact('dig', again.id).ok); assert.equal(g.area, 'dungeon'); assert.match(g.message, /climb down/);
});

test('the passage never traps: across many sites every floor tile walks back to the way up, and it is the same every time', () => {
  for (let i = 0; i < 300; i++) {
    const id = lidTunnelId(`T${i % 13}`, 1000 + i, -400 + i * 3), m = generateLidTunnel('x', id), out = m.objects.find((o) => o.lidTunnelOut), back = flood(m, { x: out.x + 1, y: out.y });
    let floor = 0; for (const t of m.tiles) if (!t.blocked) { floor++; assert.ok(back.has(t.y * m.width + t.x), `${id}: ${t.x},${t.y}`); assert.equal(t.elev, 0); }
    assert.ok(floor >= 30, `${id}: ${floor}`); for (const t of m.tiles) if (t.x === 0 || t.y === 0 || t.x === m.width - 1 || t.y === m.height - 1) assert.equal(t.blocked, true, 'walled all round');
    assert.equal(JSON.stringify(generateLidTunnel('x', id)), JSON.stringify(m));
  }
});

test('way 3: a watch-keep near the lid site, always under night, quiet inside; its crown\'s fires show the way', () => {
  let n = 0;
  for (let i = 0; i < 6; i++) {
    const { s } = begun(`LID-KEEP-${i}`), found = findKeep(copy(s)); if (!found) continue; n++;
    // On the journey itself: walk into that section (it is unexplored, and the first near the lid that fits).
    const g = load(s, found.rx, found.ry); assert.ok(g.map.watchKeep); assert.deepEqual(s.watcher.sites.keep, { rx: found.rx, ry: found.ry });
    const k = `${found.rx},${found.ry}`; assert.equal(s.atlas[k].lidSite, 'keep'); assert.equal(s.atlas[k].lidVersion, L.keep.version);
    assert.equal(outdoorMoodId(g.map), 'night', 'night over the keep'); assert.ok(g.questNotices.some((q) => q.title === 'A WATCH-KEEP'));
    const rec = g.map.objects.find((o) => o.kind === 'tallTower'); assert.ok(rec.watchKeep && rec.fire); assert.equal(rec.levels, L.keep.levels);
    const mesh = outdoorMesh(g.map, null, null); assert.ok(mesh.verts > 0);
    const keeper = g.map.objects.find((o) => o.fireKeeper); assert.ok(keeper, 'a fire-keeper at the door'); g.player.x = keeper.x; g.player.y = keeper.y;
    const lines = new Set(); for (let t = 0; t < L.keeperLines.length; t++) { const r = g.interact('speak', keeper.id); assert.ok(r.hushed); lines.add(r.message); }
    assert.equal(lines.size, L.keeperLines.length, 'each line in turn');
    // the same keep on every visit
    const again = load(s, found.rx, found.ry); assert.deepEqual(again.map.objects.find((o) => o.kind === 'tallTower'), rec);
    assert.equal(JSON.stringify(again.map.tiles), JSON.stringify(g.map.tiles));
    // inside: the Upwell's checked climb, quiet; the crown's fire
    enterKeep(g); assert.ok(isWatchKeepId(g.areaId())); assert.equal(g.enemies.length, 0); assert.ok(!g.map.objects.some((o) => o.towerCache || o.kind === 'towerLookout'));
    const c = towerClimb(g.map); assert.ok(c.top && c.back, 'the crown is reached and every ledge gets back down'); assert.ok(g.map.objects.some((o) => o.kind === 'towerRope'));
    const f = toCrown(g); assert.equal(g.playerLevel(), f.atLevel); const r = g.interact('read', f.id); assert.equal(r.lid, true);
    assert.equal(s.watcher.ways.lid, 'keep'); assert.equal(s.scenes.pending?.sceneId, 'watcher-lid-keep'); assert.match(r.message, /fires run out across the dark/);
    // the rope down
    const rope = g.map.objects.find((o) => o.kind === 'towerRope'); g.player.x = rope.x; g.player.y = rope.y; assert.ok(g.interact('descend', rope.id).ok); assert.equal(g.area, 'overworld');
    // after the Lid, no keep stands up anywhere else
    const t = copy(s); delete t.watcher.sites.keep; for (let dx = -3; dx <= 3; dx++) assert.equal(watchKeepCandidate(t, t.watcher.sites.lid.rx + dx, t.watcher.sites.lid.ry + 3), false);
  }
  assert.ok(n >= 5, `${n} of 6 journeys found their keep within ${L.keep.ring} sections of the lid`);
});

test('way 1: the remains in a bone crypt, beside a tomb, reached on foot; searched, the bearing', () => {
  const { s, here } = begun('LID-CRYPT'), found = findCrypt(s, here); assert.ok(found, 'a bone crypt among the crossings out there');
  const { s: t, g } = found, o = g.map.objects.find((q) => q.kind === 'lidRemains'); assert.ok(o, 'the remains lie in it');
  const h = t.consequences.dungeons[g.areaId()]; assert.equal(h.lidKey, 1); assert.deepEqual(h.lidKeyAt, { x: o.x, y: o.y });
  const W = g.map.width; assert.ok(N4.some(([dx, dy]) => g.map.tiles[(o.y + dy) * W + o.x + dx]?.kind === 'sarcophagus'), 'beside a tomb');
  assert.ok(flood(g.map, { x: Math.round(g.map.entry.x), y: Math.round(g.map.entry.y) }).has(o.y * W + o.x), 'reached from the entry');
  g.player.x = o.x; g.player.y = o.y; const r = g.interact('search', o.id); assert.equal(r.lid, true); assert.match(r.message, /slip of bone/);
  assert.equal(t.watcher.ways.lid, 'crypt'); assert.equal(h.lidKey, 2); assert.equal(t.scenes.pending?.sceneId, 'watcher-lid-crypt');
  assert.match(t.narrative.journal.find((j) => j.recordId === 'watcher-way:lid').text, /keep it shut/);
  // Back again: the remains, searched, where they were.
  const id = g.areaId(); g.leaveDungeon('out'); const m2 = generatePinnedDungeon(t, id); assert.ok(!m2.objects.some((q) => q.kind === 'lidRemains'), 'laid by loadArea, never into the generated crossing');
  // The same crossing entered with no quest holds no remains, and is otherwise the same as generated.
  const u = copy(s); delete u.watcher.begun; const ug = load(u, found.rx, found.ry), door = ug.map.objects.find((q) => q.kind === 'dungeon' && !q.dungeonId && /^dungeon-g\d/.test(String(q.id)));
  ug.player.x = door.x; ug.player.y = door.y; ug.interact('enter', door.id); assert.ok(!ug.map.objects.some((q) => q.kind === 'lidRemains'));
  assert.equal(u.consequences.dungeons[id].lidKey, undefined);
  const strip = (m) => JSON.stringify({ tiles: m.tiles, objects: m.objects.filter((q) => q.kind !== 'lidRemains'), spawns: m.enemySpawns }, (k, v) => (k === 'leaveAfter' || k === 'linesLeft' ? undefined : v));
  const v = copy(t); v.consequences.dungeons[id].lidKey = 1; assert.equal(strip(generatePinnedDungeon(v, id)), strip(generatePinnedDungeon(u, id)), 'the crossing as generated is unchanged');
});

test('the Door points somewhere findable: the first crossing entered near the lid site is a bone crypt holding the remains', () => {
  let n = 0;
  for (let i = 0; i < 5; i++) {
    const { s } = begun(`LID-NEAR-${i}`), Ls = s.watcher.sites.lid, found = findCrypt(s, Ls, 60); if (!found) continue;
    const { s: t, g } = found; assert.equal(found.tried <= 60, true); assert.ok(Math.max(Math.abs(found.rx - Ls.rx), Math.abs(found.ry - Ls.ry)) <= L.crypt.near + 9);
    if (t.watcher.crypt !== g.areaId()) continue; n++;
    assert.equal(t.consequences.dungeons[g.areaId()].lidCrypt, L.crypt.version); assert.ok(g.map.objects.some((o) => o.kind === 'lidRemains'), 'the remains lie in it');
    // only the one: the next crossing near the lid is laid as it would be
    assert.equal(lidCryptWantedFor(t, Ls), false);
  }
  assert.ok(n >= 4, `${n} of 5 journeys found the crypt near the lid site`);
});

test('way 4: the Queen\'s Lens held up under open sky passes the Lid; under a roof, or before the quest, it does not', () => {
  const { s, g } = begun('LID-LENS'); s.calcine = { ...(s.calcine || {}), mitre: { stair: true, crown: { felled: true, lens: true } } };
  const pre = copy(s); delete pre.watcher.begun; const pg = load(pre, g.rx, g.ry); pg.holdQueensLens(); assert.equal(pre.watcher.ways, undefined, 'no quest, no pass');
  g.area = 'dungeon'; g.holdQueensLens(); assert.equal(s.watcher.ways, undefined, 'under a roof the Lens is only crystal'); g.area = 'overworld';
  const t = g.holdQueensLens(); assert.match(t, /You hold the Lens up to the open sky/); assert.match(t, /line of fires burns/);
  assert.equal(s.watcher.ways.lid, 'lens'); assert.equal(s.scenes.pending?.sceneId, 'watcher-lid-lens');
  assert.match(s.narrative.journal.find((j) => j.recordId === 'watcher-way:lid').text, new RegExp(`toward the ${bearingWord(Math.atan2(s.watcher.target.ry, s.watcher.target.rx))}`));
  assert.ok(!g.holdQueensLens().includes('line of fires'), 'once');
});

test('the Door and the Measure tell their ways as rumours while the Lid stands; then the compass turns to the eye site', () => {
  const { s, g } = begun('LID-RUMOUR', { bells: '1234567', chain: true });
  assert.ok(s.watcher.wards.includes('door') && s.watcher.wards.includes('measure'));
  const ids = rumourLeads(s).map((r) => r.id); assert.ok(ids.includes('watcher-way:crypt') && ids.includes('watcher-way:tunnel'), ids.join());
  assert.ok(rumourLeads(s).every((r) => !r.at), 'no pin: a hint, not a place');
  // A journey whose quest began before step 4 hears them on its next section.
  const old = copy(s); old.leads.rumours = []; load(old, g.rx + 1, g.ry); assert.equal(liveRumours(old).filter((r) => r.kind === 'watcherWay').length, 2);
  // Only once each; none before the quest; none for wards not held.
  load(s, g.rx + 1, g.ry); assert.equal(s.leads.rumours.filter((r) => r.kind === 'watcherWay').length, 2);
  const pre = copy(s); delete pre.watcher.begun; assert.deepEqual(lidRumours(pre), []);
  const one = copy(s); one.watcher.wards = ['door']; assert.deepEqual(lidRumours(one).map((r) => r.way), ['crypt']);
  // Before: the lid site. After the Lid (any way): the eye site, and the rumours are spent.
  const Ls = s.watcher.sites.lid, E = s.watcher.sites.eye; assert.deepEqual(watcherQuestTarget(s), { rx: Ls.rx, ry: Ls.ry }); const k0 = watcherFollowKey(s);
  const h = load(s, Ls.rx, Ls.ry); digDown(s, h); const b = h.map.objects.find((o) => o.kind === 'lidBearing'); h.player.x = b.x; h.player.y = b.y; h.interact('read', b.id);
  assert.deepEqual(watcherQuestTarget(s), { rx: E.X, ry: E.Y }); assert.notEqual(watcherFollowKey(s), k0);
  const c = compassFollowTarget(s, s.guidance.follow, { area: 'overworld' }); assert.deepEqual([c.rx, c.ry], [E.X, E.Y]); assert.ok(normalizeCompassFollow(s.guidance.follow));
  assert.equal(watcherLead(s).detail, WATCHER_GATE.text.leadEye); assert.equal(liveRumours(s).filter((r) => r.kind === 'watcherWay').length, 0);
});

test('every way passes the Lid, each only while it stands; a second way only shows the bearing again', () => {
  const { s } = begun('LID-ALL', { bells: '1' }); s.calcine = { ...(s.calcine || {}), mitre: { stair: true, crown: { felled: true, lens: true } } };
  const Ls = s.watcher.sites.lid;
  // tunnel first
  const a = copy(s), ga = load(a, Ls.rx, Ls.ry); digDown(a, ga); const b = ga.map.objects.find((o) => o.kind === 'lidBearing'); ga.player.x = b.x; ga.player.y = b.y; ga.interact('read', b.id); assert.equal(a.watcher.ways.lid, 'tunnel');
  // then the Lens: the bearing again, nothing new
  ga.leaveDungeon('up'); const watcherLines = () => a.narrative.journal.filter((j) => j.title === 'The Watcher').length, before = watcherLines(); ga.holdQueensLens(); assert.equal(a.watcher.ways.lid, 'tunnel'); assert.equal(watcherLines(), before);
  // then the keep: the fires again
  const kk = findKeep(copy(s)); if (kk) { const t = copy(a); const g = load(t, kk.rx, kk.ry); assert.equal(g.map.watchKeep, undefined, 'no keep stands up once the Lid is passed'); }
  const t2 = copy(s), kept = findKeep(t2); assert.ok(kept); enterKeep(kept.g); toCrown(kept.g); t2.watcher.ways = { lid: 'lens' }; const f = kept.g.map.objects.find((o) => o.kind === 'watchFires');
  const r = kept.g.interact('read', f.id); assert.equal(r.lid, false); assert.match(r.message, /fires burn on/); assert.equal(t2.watcher.ways.lid, 'lens');
  // The scene waits behind another; Watch from the tab offers it if it was never seen.
  const w = copy(s); w.scenes.pending = { sceneId: 'watcher-ring', variant: 0, shot: 0, elapsed: 0, encounter: 'x' }; const gw = load(w, Ls.rx, Ls.ry); digDown(w, gw);
  const bw = gw.map.objects.find((o) => o.kind === 'lidBearing'); gw.player.x = bw.x; gw.player.y = bw.y; gw.interact('read', bw.id); assert.ok(w.scenes.waiting.includes('watcher-lid-tunnel'));
  const lost = copy(a); lost.scenes.pending = null; lost.scenes.waiting = []; assert.ok(watcherBeatsOwed(lost).some((q) => q.id === 'lid'));
});

test('old ground and other journeys unchanged: only the keep\'s section and a crypt\'s remains differ; old lid sites keep their tiles', () => {
  const { s, here } = begun('LID-SWEEP'); const base = copy(s); delete base.watcher.begun; delete base.watcher.target; delete base.watcher.sites;
  const Ls = s.watcher.sites.lid, cells = [];
  for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) cells.push([here.rx + dx, here.ry + dy], [Ls.rx + dx, Ls.ry + dy]);
  const snap = (g) => JSON.stringify({ tiles: g.map.tiles, objects: g.map.objects, spawns: g.map.enemySpawns, exits: g.map.exits }, (k, v) => (k === 'leaveAfter' || k === 'linesLeft' ? undefined : v));
  let same = 0, keeps = 0;
  for (const [rx, ry] of cells) {
    if (rx === Ls.rx && ry === Ls.ry) continue;
    const without = copy(base), withQ = copy(s), a = load(without, rx, ry), b = load(withQ, rx, ry);
    if (withQ.watcher.sites.keep) { keeps++; assert.ok(Math.max(Math.abs(rx - Ls.rx), Math.abs(ry - Ls.ry)) <= L.keep.ring); continue; }
    assert.equal(snap(a), snap(b), `${rx},${ry}`); same++;
  }
  assert.ok(same >= 120, `${same}`); assert.ok(keeps >= 1);
  // A lid site seen under step 3 (atlas lidVersion 1) keeps every tile and object it had; its shrine gains only its Dig.
  const t = copy(s), g1 = load(t, Ls.rx, Ls.ry), g2 = load(t, Ls.rx, Ls.ry);
  const plain = (g) => JSON.stringify({ tiles: g.map.tiles, objects: g.map.objects.map((o) => (o.lidShrine ? { ...o, lidShrine: undefined, actionLabels: undefined, actions: o.actions.filter((x) => x !== 'dig') } : o)) }, (k, v) => (k === 'leaveAfter' || k === 'linesLeft' ? undefined : v));
  assert.equal(plain(g1), plain(g2)); const sh = g1.map.objects.find((o) => o.lidShrine); assert.deepEqual(sh.actions, ['touch', 'dig']);
  // Ordinary (not crypt) crossings first entered while the Lid stands are generated as they would be without the quest.
  let crossings = 0;
  for (let k = 0; k < 40 && crossings < 8; k++) { const rx = here.rx + (k % 7) - 3, ry = here.ry + Math.floor(k / 7) - 3, id = `dungeon:${s.seed}:g${s.worldGeneration}:${rx}:${ry}:0`;
    const A = copy(base), B = copy(s), ma = generatePinnedDungeon(A, id), mb = generatePinnedDungeon(B, id); assert.equal(JSON.stringify(ma.tiles), JSON.stringify(mb.tiles)); assert.equal(JSON.stringify(ma.objects), JSON.stringify(mb.objects)); crossings++; }
  assert.ok(crossings >= 8);
});

test('save, exact resume and migration: the ways, the dug shrine, the keep and the crypt\'s pins survive', () => {
  const { s } = begun('LID-SAVE'); const kept = findKeep(s); assert.ok(kept); const Ls = s.watcher.sites.lid, g = load(s, Ls.rx, Ls.ry); digDown(s, g);
  const b = g.map.objects.find((o) => o.kind === 'lidBearing'); g.player.x = b.x; g.player.y = b.y; g.interact('read', b.id);
  const back = migrateSave(copy(s)); assert.deepEqual(back.watcher, s.watcher); assert.equal(back.watcher.dug, true); assert.deepEqual(back.watcher.ways, { lid: 'tunnel' }); assert.deepEqual(back.watcher.sites.keep, s.watcher.sites.keep);
  assert.deepEqual(watcherQuestTarget(back), watcherQuestTarget(s));
  // A resumed journey stands up the same keep in the same place.
  const K = s.watcher.sites.keep, a = load(copy(s), K.rx, K.ry), r = load(back, K.rx, K.ry); assert.equal(JSON.stringify(a.map.tiles), JSON.stringify(r.map.tiles)); assert.deepEqual(a.map.objects.find((o) => o.watchKeep && o.kind === 'tallTower'), r.map.objects.find((o) => o.watchKeep && o.kind === 'tallTower'));
  // The passage resumes as it was (an exact resume inside it).
  const inside = load(copy(back), Ls.rx, Ls.ry); inside.player.x = Ls.x; const sh = inside.map.objects.find((o) => o.lidShrine); inside.player.x = sh.x; inside.player.y = sh.y + 1; inside.interact('dig', sh.id);
  const mid = copy(inside.save), resumed = new Game(migrateSave(mid), 0); assert.equal(resumed.area, 'dungeon'); assert.equal(resumed.map.name, L.text.tunnelName);
  // A hand-edited way is read as no way; unknown fields kept; a fresh save has none of it.
  const d = copy(s); d.watcher.ways = { lid: 'toString' }; d.watcher.later = 1; const m = migrateSave(d); assert.equal(m.watcher.later, 1); assert.deepEqual(watcherQuestTarget(m), { rx: Ls.rx, ry: Ls.ry });
  assert.deepEqual(fresh('NEW').watcher, { v: 1, key: null, wards: [] });
});

test('the spider: the Lid\'s words only once met, never the way not taken, never a site\'s coordinates', () => {
  const { s } = begun('LID-SPIDER', { bells: '1234567' });
  const before = JSON.stringify(watcherKnown(s)); assert.doesNotMatch(before, /The Lid|line of fires|slip of bone/);
  const Ls = s.watcher.sites.lid, g = load(s, Ls.rx, Ls.ry); digDown(s, g); const b = g.map.objects.find((o) => o.kind === 'lidBearing'); g.player.x = b.x; g.player.y = b.y; g.interact('read', b.id);
  const known = watcherKnown(s), lid = known.find((q) => q.title === 'The Lid'); assert.ok(lid?.journal); assert.equal(lid.scene, undefined, 'the scene only once seen');
  s.scenes.witnessed['watcher-lid-tunnel'] = true; assert.match(watcherKnown(s).find((q) => q.title === 'The Lid').scene, /measured true/);
  const all = JSON.stringify([knownLore(s, {}), knownLore(s, { topic: 'watcher' }), watcherKnown(s)]);
  assert.doesNotMatch(all, /slip of bone|fires run out across|Lens turned/, 'never a way not taken');
  for (const q of [s.watcher.target, s.watcher.sites.lid, s.watcher.sites.slash, s.watcher.sites.tools, s.watcher.sites.keep].filter(Boolean)) assert.ok(!all.includes(`${q.rx},${q.ry}`) && !all.includes(`${q.rx}, ${q.ry}`));
  const snapS = JSON.stringify(s); knownLore(s, { topic: 'lid' }); watcherKnown(s); assert.equal(JSON.stringify(s), snapS, 'reading never writes');
});

test('the remains\' spot: beside a tomb, reachable, never on a door or another thing; none where the entry reaches no tomb', () => {
  const flat = () => { const tiles = []; for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) tiles.push({ x, y, kind: x === 0 || y === 0 || x === 23 || y === 23 ? 'cryptWall' : 'ossuary', blocked: x === 0 || y === 0 || x === 23 || y === 23 }); return { width: 24, tiles, objects: [], entry: { x: 3, y: 3 } }; };
  const m = flat(); for (let x = 6; x < 20; x += 3) Object.assign(m.tiles[12 * 24 + x], { kind: 'sarcophagus', blocked: true }); m.objects.push({ x: 7, y: 12 });
  for (let k = 0; k < 40; k++) { const p = lidKeySpot(m, `dungeon:${k}`); assert.ok(p); assert.ok(!(p.x === 7 && p.y === 12)); assert.ok(N4.some(([dx, dy]) => m.tiles[(p.y + dy) * 24 + p.x + dx].kind === 'sarcophagus')); assert.ok(Math.hypot(p.x - 3, p.y - 3) >= L.crypt.from); }
  const shut = flat(); for (let x = 1; x < 23; x++) Object.assign(shut.tiles[8 * 24 + x], { kind: 'cryptWall', blocked: true }); Object.assign(shut.tiles[16 * 24 + 10], { kind: 'sarcophagus', blocked: true });
  assert.equal(lidKeySpot(shut, 'dungeon:x'), null, 'a tomb the entry cannot reach holds none');
});
