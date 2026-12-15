// The Watcher's arc, step 6 (docs/narrative-bible.md section 9, "The four thresholds"; 2026-12-15): the Slash and the Tools. The
// slash site folded shut (walked into, the Wayfarer is where they began); three folds that carry over it once the Eye is passed (the
// daises, a shrine's sixth fold, a shelter's Folded Seam), each through real Game interactions; the Thread's rumour; the tools site's
// mere of thin water (laid once, on new ground, never cutting a section apart), and three ways through it (the thin ground dug, the
// skiff poled to the islet's stone, an Unseen Crossing near it); the compass to the slash site, the tools site, then the eye; save,
// resume and migration; and the sweep: every other section, crossing and journey generates byte for byte as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, isCrossingGuardian } from '../src/game.ts';
import { generateRegion } from '../src/world.ts';
import { travelerPlan } from '../src/travelers.ts';
import { shaftHere } from '../src/the-deep.ts';
import { dungeonHistory } from '../src/interactions.ts';
import { grantTidemantle } from '../src/water-traversal.ts';
import { addWood } from '../src/boats.ts';
import { LETHAL_KINDS } from '../src/landscape.ts';
import { ensureWatcher, uncutKey, watcherBeatOf, watcherKnown, WATCHER_ARC, SLASH_SCENES, TOOLS_SCENES } from '../src/watcher-arc.ts';
import { watcherQuestTarget, watcherLead, watcherFollowKey, WATCHER_GATE } from '../src/watcher-gate.ts';
import { eyeWayMessage } from '../src/watcher-eye.ts';
import { WATCHER_SLASH, slashRumours, slashSealed, slashFoldWay, passWatcherSlash, pinSlashSite, isSlashWay } from '../src/watcher-slash.ts';
import { WATCHER_TOOLS, layToolsMere, mereFits, thinWaterAt, toolsAnnexWay, isToolsWay } from '../src/watcher-tools.ts';
import { SCENE_DEFINITIONS } from '../src/scenes.ts';
import { GAME_STORY_SCENES, storyScene } from '../src/pixel-scenes.ts';
import { compassFollowTarget } from '../src/atlas-view.ts';
import { liveRumours } from '../src/leads.ts';
import { knownLore } from '../src/hunter-rules.ts';

const S = WATCHER_SLASH, TL = WATCHER_TOOLS, src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const fresh = (seed) => { const s = freshSave(); s.seed = seed; return s; };
const copy = (s) => JSON.parse(JSON.stringify(s));
const load = (s, rx, ry) => { const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const idle = { state: { x: 0, y: 0 }, consume: () => false };
// A journey at the gate, the quest begun there by the Game, the Lid passed by the Queen's Lens and (unless `eye` is false) the Eye
// passed as the game passes it (watcherEyeWay: its notice, the compass, the wards' rumours); the scenes that play then let go.
function begun(seed, { eye = true, wards = null } = {}) {
  const s = fresh(seed); s.lore.bells = '1'; uncutKey(s, 'bells'); s.farArray.listeners = 3;
  let g = null; for (let k = 0; k < 400 && !g; k++) { const rx = 1000 + k, ry = 200 + (k % 5); if (travelerPlan(seed, rx, ry, false)) g = load(s, rx, ry); }
  assert.equal(g.beginWatcherQuest(), true);
  if (wards) s.watcher.wards = [...wards];
  s.calcine = { ...(s.calcine || {}), mitre: { stair: true, crown: { felled: true, lens: true } } }; g.holdQueensLens(); assert.equal(s.watcher.ways.lid, 'lens');
  if (eye) { g.watcherEyeWay(eyeWayMessage(s, 'sewer', null)); assert.equal(s.watcher.ways.eye, 'sewer'); }
  s.scenes.pending = null; s.scenes.waiting = [];
  return { s, g };
}
const slashAt = (s) => ({ rx: s.watcher.sites.slash.rx, ry: s.watcher.sites.slash.ry });
const toolsAt = (s) => ({ rx: s.watcher.sites.tools.rx, ry: s.watcher.sites.tools.ry });
// Out of a pocket crossing: its guardians felled (the Mislaid Threshold's door rises), then out through the door.
function release(g) {
  for (const e of g.enemies) if (!e.dead && isCrossingGuardian(e)) { e.hp = 0; e.dead = true; g.defeatEnemy(e); }
  const door = g.map.objects.find((o) => o.id === 'threshold-door') || g.map.objects.find((o) => o.kind === 'exit');
  g.player.x = door.x; g.player.y = door.y + .2; return g.interact(undefined, door.id);
}
// The lid site's shrine (forced there by the gate), touched as its `n`th fold.
function touchShrine(s, n) {
  const L = s.watcher.sites.lid, g = load(s, L.rx, L.ry), o = g.map.objects.find((q) => q.kind === 'watcherTomb' && q.where === 'shrine');
  if (n > 1) { s.worldFlags[`displacement-trigger:${L.rx},${L.ry}:${o.id}`] = true; s.worldFlags[`watcher-folds:${o.id}`] = n - 2; }
  g.player.x = o.x; g.player.y = o.y + 1; const r = g.interact('touch', o.id); return { g, o, r };
}
// A section holding a shelter's hidden Folded Seam (world.ts), nearest the origin first.
function seamSection(seed) {
  for (let r = 1; r < 60; r++) for (let ry = -r; ry <= r; ry++) for (let rx = -r; rx <= r; rx++) {
    if (Math.max(Math.abs(rx), Math.abs(ry)) !== r) continue;
    if ((generateRegion(seed, rx, ry, 1).objects || []).some((o) => o.kind === 'displacementTrap')) return { rx, ry };
  }
  throw new Error('no seam');
}
function springSeam(s) {
  const { rx, ry } = seamSection(s.seed), g = load(s, rx, ry), trap = g.map.objects.find((o) => o.kind === 'displacementTrap'); g.enemies = [];
  for (let i = 0; i < 4 && g.area === 'overworld'; i++) { g.player.x = trap.x; g.player.y = trap.y - .2; g.update(1 / 30, idle, 5000 + i * 33); }
  assert.equal(g.area, 'dungeon', 'the seam opened'); return { g, rx, ry };
}
// Down the Deep's shaft to its first floor, where two Watcher's daises stand (underlands.ts warpAny), both attuned.
function daises(s) {
  for (let rx = 6; rx < 90; rx++) for (let ry = -30; ry < 30; ry++) if (shaftHere(s.seed, rx, ry)) {
    const g = load(s, rx, ry), o = g.map.objects.find((q) => q.kind === 'deepShaft'); if (!o) continue;
    g.player.x = o.x; g.player.y = o.y; if (!g.interact('descend:1', o.id).ok) continue;
    const d = g.map.objects.filter((q) => q.kind === 'warpDais'); if (d.length !== 2) continue;
    for (const q of d) s.worldFlags[`warp-dais:${g.areaId()}:${q.id}`] = true;
    return { g, d };
  }
  throw new Error('no shaft');
}
const touchDais = (g, d) => { g.enemies = []; g.player.x = d.x; g.player.y = d.y + .2; return g.interact('touch', d.id); };
// Flood on foot over a section (one level a step, nothing blocked or deep).
const footing = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind) && !t.hazard && !t.pit;
function walk(map, starts) {
  const seen = new Uint8Array(1024), q = []; for (const i of starts) if (!seen[i] && footing(map.tiles[i])) { seen[i] = 1; q.push(i); }
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % 32, y = (i - x) / 32; for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = ny * 32 + nx, t = map.tiles[j]; if (nx < 0 || ny < 0 || nx > 31 || ny > 31 || seen[j] || !footing(t) || Math.abs((t.elev || 0) - (map.tiles[i].elev || 0)) > 1) continue; seen[j] = 1; q.push(j); } }
  return seen;
}
const exitTiles = (map) => { const e = map.exits || {}; return [[e.north, 0], [e.south, 31], [0, e.west], [31, e.east]].filter(([x, y]) => Number.isInteger(x) && Number.isInteger(y)).map(([x, y]) => y * 32 + x); };
const queued = (s, id) => s.scenes.pending?.sceneId === id || (s.scenes.waiting || []).includes(id);
// What a section generated: its tiles, its creatures, and what stands on it (a reciter's progress through their lines is the journey's,
// not the ground's, so a reciter is compared by who and where).
const sectionHash = (g) => JSON.stringify({ t: g.map.tiles, o: g.map.objects.map((o) => (o.reciter ? { id: o.id, reciter: o.reciter, x: o.x, y: o.y } : { ...o, talk: undefined })), e: g.map.enemySpawns });

test('the tables, the beats, the scenes and the words: three folds and three thin ways, quiet and original', () => {
  assert.deepEqual([...S.ways], ['dais', 'refold', 'seam']); assert.deepEqual([...TL.ways], ['dig', 'skiff', 'annex']);
  assert.deepEqual(Object.fromEntries(Object.entries(S.rumours).map(([k, v]) => [k, v.ward])), { refold: 'thread' }, 'the Thread tells the refold; nothing else is ✦');
  assert.equal(S.refold.times, 6); assert.ok(TL.annex.near >= 1 && TL.annex.near <= 6);
  const ids = WATCHER_ARC.beats.map((b) => b.id); assert.deepEqual(ids.slice(-7, -4), ['castle', 'slash', 'tools']); /* step 7 added three after them; step 9 the gate's */
  for (const [beat, scenes, title, T] of [['slash', SLASH_SCENES, 'The Slash', S.text], ['tools', TOOLS_SCENES, 'The Tools', TL.text]]) {
    const b = watcherBeatOf(beat); assert.equal(b.movement, 'The Open Eye'); assert.equal(b.line, T.beat);
    for (const id of Object.values(scenes)) { const def = SCENE_DEFINITIONS[id]; assert.equal(def.title, title); assert.equal(def.replay, true); assert.equal(def.skippable, true);
      for (const q of def.shots) { assert.ok(GAME_STORY_SCENES[q.scene], q.scene); assert.ok(q.caption.length <= 90, q.caption); assert.ok(q.duration >= 2000 && q.duration <= 3200); } }
  }
  for (const k of ['slashDais', 'slashRefold', 'slashSeam', 'slashCrease', 'toolsDig', 'toolsSkiff', 'toolsAnnex', 'toolsNear']) for (let v = 0; v < 3; v++) { const sc = storyScene(k, v); assert.ok(sc.layers.length > 12, k); if (k !== 'slashRefold') assert.ok(sc.layers.findIndex((q) => /^(slash|tools)/.test(q.id || '')) < sc.layers.findIndex((q) => q.kind === 'actor') || !sc.layers.some((q) => q.kind === 'actor'), `${k}: under the Wayfarer`); }
  assert.equal(JSON.stringify(storyScene('toolsNear', 2)), JSON.stringify(storyScene('toolsNear', 2)));
  const flat = (T) => Object.values(T).flatMap((v) => (typeof v === 'string' ? [v] : Object.values(v)));
  const words = [...flat(S.text), ...flat(TL.text), ...Object.values(S.rumours).flatMap((r) => [r.title, r.text]), WATCHER_GATE.text.leadSlash, WATCHER_GATE.text.leadTools, WATCHER_GATE.text.leadTarget,
    ...[...Object.values(SLASH_SCENES), ...Object.values(TOOLS_SCENES)].flatMap((id) => SCENE_DEFINITIONS[id].shots.map((q) => q.caption))].join(' ');
  assert.doesNotMatch(words, /unlock|density|dense|is made of|remember|forget|the Corridor is|matter\b|Watcher (says|speaks)|spider/i, 'section 1 shown, never said');
  for (const f of ['src/watcher-slash.ts', 'src/watcher-tools.ts']) assert.doesNotMatch(src(f), /\b(claude|gpt|gemini|llama)\b/i);
});

test('the slash and tools sites are settled once on unexplored ground, moved once if seen, never again; the tools site where its mere lies', () => {
  for (let i = 0; i < 6; i++) {
    const { s } = begun(`SLT-SITE-${i}`, { eye: false }), W = s.watcher;
    for (const t of ['slash', 'tools']) { const q = W.sites[t]; assert.equal(q.v, 1, `${t} settled when the quest begins`); assert.ok(!s.atlas[`${q.rx},${q.ry}`] && !s.explored?.[`${q.rx},${q.ry}`], t); }
    // A journey whose quest began before this step (no `v`) and that has since walked onto both sites: moved once, onto new ground.
    const old = copy(s); for (const t of ['slash', 'tools']) { delete old.watcher.sites[t].v; delete old.watcher.sites[t].from; old.atlas[`${W.sites[t].rx},${W.sites[t].ry}`] = { terrain: 'seen' }; }
    load(old, W.target.rx, W.target.ry);
    for (const t of ['slash', 'tools']) { const M = old.watcher.sites[t]; assert.equal(M.v, 1); assert.deepEqual(M.from, { rx: W.sites[t].rx, ry: W.sites[t].ry }); assert.ok(!old.atlas[`${M.rx},${M.ry}`] || old.atlas[`${M.rx},${M.ry}`].lidSite === 'tools', `${t}: on new ground`); assert.ok(Math.max(Math.abs(M.rx - W.sites[t].rx), Math.abs(M.ry - W.sites[t].ry)) <= (t === 'slash' ? S.site.relocate : TL.site.relocate)); }
    assert.notDeepEqual([old.watcher.sites.slash.rx, old.watcher.sites.slash.ry], [old.watcher.sites.tools.rx, old.watcher.sites.tools.ry]);
    // Pinned: never moves again, whatever is seen.
    const m2 = copy(old), was = copy(m2.watcher.sites.slash); assert.deepEqual(pinSlashSite(m2, () => true, () => false), was);
    // Kept where it lies when unseen.
    const kept = copy(s); delete kept.watcher.sites.slash.v; load(kept, W.target.rx, W.target.ry); assert.deepEqual([kept.watcher.sites.slash.rx, kept.watcher.sites.slash.ry], [W.sites.slash.rx, W.sites.slash.ry]); assert.equal(kept.watcher.sites.slash.from, undefined);
  }
});

test('the slash site is folded shut: walking in, you are where you began; the compass leads there once the Eye is passed', () => {
  const { s, g } = begun('SLT-SEAL'), A = slashAt(s);
  assert.deepEqual(watcherQuestTarget(s), A); assert.equal(watcherLead(s).detail, WATCHER_GATE.text.leadSlash);
  const c = compassFollowTarget(s, s.guidance.follow, { area: 'overworld' }); assert.deepEqual([c.rx, c.ry], [A.rx, A.ry]);
  assert.equal(slashSealed(s, A.rx, A.ry), true); assert.equal(slashSealed(s, A.rx + 1, A.ry), false);
  for (const [dx, dy] of N4) {
    const h = load(s, A.rx - dx, A.ry - dy); h.enemies = []; h.player.x = 16; h.player.y = 16; const before = { x: h.player.x, y: h.player.y };
    assert.equal(h.transitionSection(dx, dy), false); assert.deepEqual([h.rx, h.ry], [A.rx - dx, A.ry - dy]); assert.deepEqual({ x: h.player.x, y: h.player.y }, before); assert.equal(h.message, S.text.sealed);
    assert.ok(!s.atlas[`${A.rx},${A.ry}`], 'never loaded, never seen');
  }
  // Once the Slash is passed it is ground like any other.
  passWatcherSlash(s, 'seam'); assert.equal(slashSealed(s, A.rx, A.ry), false); const k = load(s, A.rx - 1, A.ry); k.enemies = []; k.player.y = 16; k.transitionSection(1, 0); assert.deepEqual([k.rx, k.ry], [A.rx, A.ry]);
});

test('way 2 (✦ Thread): the lid site\'s shrine, folding the Wayfarer for the sixth time, lets out on the slash site', () => {
  const { s } = begun('SLT-REFOLD', { wards: ['door', 'thread'] }), A = slashAt(s);
  // The rumour: the Thread tells it, told by the key once the Eye is passed (begun() passed it through the game).
  assert.ok(s.leads.rumours.some((r) => r.id === 'watcher-way:refold' && r.kind === 'watcherWay')); assert.ok(liveRumours(s).some((r) => r.id === 'watcher-way:refold'));
  assert.equal(slashRumours(begun('SLT-REFOLD-NO', { wards: ['door'] }).s).length, 0, 'no Thread, no rumour');
  // The fifth fold goes where folds go; nothing passes.
  const five = copy(s); { const { g, r } = touchShrine(five, 5); assert.ok(r.ok); assert.equal(five.session.activeDisplacement.slash, undefined); release(g); assert.equal(g.area, 'overworld'); assert.notDeepEqual([g.rx, g.ry], [A.rx, A.ry]); assert.equal(five.watcher.ways.slash, undefined); }
  // The sixth: out on the slash site.
  const { g, r } = touchShrine(s, 6); assert.ok(r.ok); assert.equal(r.fold, 5); assert.equal(s.session.activeDisplacement.slash, 'refold'); assert.deepEqual(s.session.activeDisplacement.destination, A);
  const out = release(g); assert.ok(out.ok, g.message); assert.equal(g.area, 'overworld'); assert.deepEqual([g.rx, g.ry], [A.rx, A.ry]);
  assert.equal(s.watcher.ways.slash, 'refold'); assert.ok(queued(s, SLASH_SCENES.refold)); assert.ok(g.questNotices.some((n) => n.title === 'THE SLASH'));
  assert.ok(s.narrative.journal.some((j) => j.recordId === 'watcher-way:slash' && /sixth time/.test(j.text))); assert.match(g.message, /creased/);
  const t = g.map.tiles[Math.round(g.player.y + .5) * 32 + Math.round(g.player.x + .5)]; assert.ok(t, 'standing in the section');
  assert.equal(liveRumours(s).some((q) => q.id === 'watcher-way:refold'), false, 'spent with the Slash'); assert.deepEqual(watcherQuestTarget(s), toolsAt(s));
  // The seventh fold, after: an ordinary refold again.
  const { g: g7 } = touchShrine(s, 7); assert.equal(s.session.activeDisplacement.slash, undefined); release(g7); assert.notDeepEqual([g7.rx, g7.ry], [A.rx, A.ry]);
  // Before the Eye is passed the sixth fold is only a fold.
  const early = begun('SLT-REFOLD-EARLY', { eye: false }).s, e6 = touchShrine(early, 6); assert.equal(early.session.activeDisplacement.slash, undefined); release(e6.g); assert.equal(early.watcher.ways.slash, undefined);
});

test('way 3: a shelter\'s hidden Folded Seam, sprung past the Eye, lets out on the slash site', () => {
  const { s } = begun('SLT-SEAM'), A = slashAt(s), { g } = springSeam(s);
  assert.equal(s.session.activeDisplacement.slash, 'seam'); assert.equal(s.session.activeDisplacement.hidden, true);
  release(g); assert.deepEqual([g.rx, g.ry], [A.rx, A.ry]); assert.equal(s.watcher.ways.slash, 'seam'); assert.ok(queued(s, SLASH_SCENES.seam));
  // Before the Eye, the same seam on a twin journey goes where it always went.
  const { s: e } = begun('SLT-SEAM', { eye: false }), { g: h } = springSeam(e); assert.equal(e.session.activeDisplacement.slash, undefined);
  assert.notDeepEqual(e.session.activeDisplacement.destination, slashAt(e)); release(h); assert.equal(e.watcher.ways.slash, undefined);
});

test('way 1: a pair of Watcher\'s daises, past the Eye, step the Wayfarer off onto the slash site', () => {
  const { s } = begun('SLT-DAIS'), A = slashAt(s), { g, d } = daises(s);
  const r = touchDais(g, d[0]); assert.ok(r.ok, g.message); assert.equal(r.slash, true); assert.equal(g.area, 'overworld'); assert.deepEqual([g.rx, g.ry], [A.rx, A.ry]);
  assert.equal(s.watcher.ways.slash, 'dais'); assert.ok(queued(s, SLASH_SCENES.dais)); assert.match(g.message, /daises answered/);
  const t = g.map.tiles[Math.floor(g.player.y + .75) * 32 + Math.floor(g.player.x + .5)]; assert.ok(t && !t.blocked, 'on open ground');
  // Before the Eye, and after the Slash, the daises cross between themselves as they always did.
  for (const e of [begun('SLT-DAIS', { eye: false }).s, s]) { const { g: h, d: q } = daises(e), id = h.areaId(); const w = touchDais(h, q[0]); assert.ok(w.ok); assert.equal(h.area, 'dungeon'); assert.equal(h.areaId(), id); assert.ok(Math.hypot(h.player.x - q[1].x, h.player.y - q[1].y) < 2); }
});

test('the mere at the tools site: laid on its first sight, whole land exits kept, its shore reached, its islet only over water; pinned', () => {
  let laid = 0;
  for (let i = 0; i < 16; i++) {
    const { s } = begun(`SLT-MERE-${i}`, { eye: false }), T = toolsAt(s), g = load(s, T.rx, T.ry), M = g.map.toolsMere;
    assert.equal(s.atlas[`${T.rx},${T.ry}`].lidSite, 'tools'); assert.equal(s.atlas[`${T.rx},${T.ry}`].lidVersion, TL.mere.version);
    const thin = g.map.objects.find((o) => o.kind === 'toolsThin'); assert.ok(thin, 'the thin ground, always');
    const reached = walk(g.map, exitTiles(g.map)); assert.ok(reached[thin.y * 32 + thin.x], 'the thin ground is walked to');
    if (M.failed) continue; laid++;
    const stone = g.map.objects.find((o) => o.kind === 'toolsStone'), wet = g.map.tiles.filter((t) => t.thinWater);
    assert.ok(wet.length >= 30, `${wet.length}`); for (const t of wet) { assert.equal(t.kind, 'lakeWater'); assert.equal(t.blocked, true); }
    assert.ok(g.map.tiles[stone.y * 32 + stone.x].toolsIslet && !g.map.tiles[stone.y * 32 + stone.x].blocked);
    assert.ok(!reached[stone.y * 32 + stone.x], 'the islet is not walked to');
    assert.ok(N4.some(([dx, dy]) => g.map.tiles[(thin.y + dy) * 32 + thin.x + dx]?.thinWater), 'the thin ground on the water\'s edge');
    // Every land exit walks to every other, as the section allows (the mere never cuts it apart): checked against the same ground with no mere.
    const bare = copy(s); bare.watcher.sites.tools = { rx: T.rx + 400, ry: T.ry, v: 1 }; delete bare.atlas[`${T.rx},${T.ry}`]; const b = load(bare, T.rx, T.ry); assert.ok(!b.map.toolsMere);
    const ex = exitTiles(b.map).filter((k) => footing(b.map.tiles[k])); for (const e of ex) { const ba = walk(b.map, [e]), ga = walk(g.map, [e]); for (const k of ex) assert.equal(!!ga[k], !!ba[k], `exit ${e} to ${k}`); }
    // Outside the mere and its edge, the section is exactly as it would have been.
    for (let k = 0; k < 1024; k++) { const x = k % 32, y = (k - x) / 32; if (((x - M.cx) / (M.a + 1)) ** 2 + ((y - M.cy) / (M.b + 1)) ** 2 <= 1) continue; assert.deepEqual(g.map.tiles[k], b.map.tiles[k], `${x},${y}`); }
    // Pinned: the same on every visit.
    assert.equal(sectionHash(load(s, T.rx, T.ry)), sectionHash(load(s, T.rx, T.ry)));
    assert.equal(mereFits({ tiles: b.map.tiles }), true);
  }
  assert.ok(laid >= 14, `${laid} of 16 tools sites hold the mere`);
});

test('the Tools, way 1: the thin ground dug with the shovel, only once the Slash is passed', () => {
  const { s } = begun('SLT-DIG'), T = toolsAt(s); s.digging = { ...(s.digging || {}), shovel: 2 };
  const g = load(s, T.rx, T.ry), thin = g.map.objects.find((o) => o.kind === 'toolsThin'); g.enemies = []; g.player.x = thin.x; g.player.y = thin.y;
  const no = g.interact('dig', thin.id); assert.equal(no.ok, false); assert.equal(no.message, TL.text.notYet); assert.equal(s.digging.shovel, 2, 'no shovel spent before the Slash');
  passWatcherSlash(s, 'seam'); s.scenes.pending = null; s.scenes.waiting = [];
  const r = g.interact('dig', thin.id); assert.ok(r.ok); assert.equal(r.tools, true); assert.equal(s.digging.shovel, 1); assert.equal(s.watcher.ways.tools, 'dig');
  assert.ok(queued(s, TOOLS_SCENES.dig)); assert.ok(g.questNotices.some((n) => n.title === 'THE TOOLS')); assert.match(g.message, /shut book/);
  assert.deepEqual(watcherQuestTarget(s), { rx: s.watcher.target.rx, ry: s.watcher.target.ry }, 'the compass leads to the eye itself'); assert.equal(watcherLead(s).detail, WATCHER_GATE.text.leadTarget);
  const again = g.interact('dig', thin.id); assert.equal(again.message, TL.text.again); assert.equal(s.digging.shovel, 1);
});

test('the Tools, way 2: thin water drowns a swimmer, but the skiff crosses it to the stone on the islet', () => {
  const { s } = begun('SLT-SKIFF'); passWatcherSlash(s, 'seam'); s.scenes.pending = null; s.scenes.waiting = [];
  const T = toolsAt(s), g = load(s, T.rx, T.ry); assert.ok(g.map.toolsMere && !g.map.toolsMere.failed); g.enemies = []; grantTidemantle(s, 't');
  const stone = g.map.objects.find((o) => o.kind === 'toolsStone');
  // a shore tile, nearest the stone, from which a skiff can be put on the thin water
  let at = null; for (const t of g.map.tiles) { if (t.blocked || t.thinWater || t.toolsIslet) continue; g.player.x = t.x; g.player.y = t.y - .2; const w = g.shoreWater(); if (w && g.map.tiles[w.y * 32 + w.x].thinWater) { const d = Math.hypot(t.x - stone.x, t.y - stone.y); if (!at || d < at.d) at = { x: t.x, y: t.y, d, w }; } }
  assert.ok(at, 'a shore to launch from');
  // Swimming: the Tidemantle holds the Wayfarer up in a lake, not here.
  const sw = copy(s), h = load(sw, T.rx, T.ry); h.enemies = []; h.player.x = at.x; h.player.y = at.y - .2; let now = 9000;
  let drowned = false; for (let i = 0; i < 90 && !drowned && h.rx === T.rx && h.ry === T.ry; i++) { const dx = at.w.x - h.player.x, dy = at.w.y - .2 - h.player.y, m = Math.hypot(dx, dy) || 1; h.update(1 / 30, { state: { x: dx / m, y: dy / m }, consume: () => false }, now += 33); h.enemies = []; drowned = h.message === TL.text.drown || /^Taken by the thin water/.test(h.message); assert.notEqual(h.swimming, true, 'never swimming'); }
  assert.ok(drowned, h.message);
  assert.equal(thinWaterAt(g.map, at.w.x, at.w.y - .2), true); assert.equal(thinWaterAt(g.map, at.x, at.y - .2), false);
  // The skiff: built at the shore, poled across, ashore on the islet; the stone touched.
  addWood(s, 3); g.player.x = at.x; g.player.y = at.y - .2; const b = g.buildSkiffHere(); assert.ok(b.ok, b.message); assert.equal(s.boat.aboard, true);
  for (let i = 0; i < 600 && s.boat.aboard; i++) { const dx = stone.x - g.player.x, dy = stone.y - .2 - g.player.y, m = Math.hypot(dx, dy) || 1; g.update(1 / 30, { state: { x: dx / m, y: dy / m }, consume: () => false }, now += 33); g.enemies = []; }
  assert.equal(s.boat.aboard, false, 'ashore'); assert.ok(g.map.tiles[Math.floor(g.player.y + .75) * 32 + Math.floor(g.player.x + .5)].toolsIslet, 'on the islet');
  const r = g.interact('touch', stone.id); assert.ok(r.ok); assert.equal(r.tools, true); assert.equal(s.watcher.ways.tools, 'skiff'); assert.ok(queued(s, TOOLS_SCENES.skiff));
  // Before the Slash the stone says only what is cut in it.
  const { s: e } = begun('SLT-SKIFF'), k = load(e, T.rx, T.ry), st = k.map.objects.find((o) => o.kind === 'toolsStone'); k.player.x = st.x; k.player.y = st.y; assert.equal(k.interact('touch', st.id).message, TL.text.stoneQuiet); assert.equal(e.watcher.ways.tools, undefined);
});

test('the Tools, way 3: the Unseen Crossing of a crossing near the tools site; one far off does nothing', () => {
  const { s } = begun('SLT-ANNEX'); passWatcherSlash(s, 'seam'); s.scenes.pending = null; s.scenes.waiting = []; s.perception.aperture = 18;
  const T = toolsAt(s); let done = null;
  for (let r = 0; r <= TL.annex.near && !done; r++) for (let dy = -r; dy <= r && !done; dy++) for (let dx = -r; dx <= r && !done; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const g = load(s, T.rx + dx, T.ry + dy), door = g.map.objects.find((o) => o.kind === 'dungeon' && !o.dungeonId && /^dungeon-g\d/.test(String(o.id))); if (!door) continue;
    g.enemies = []; g.player.x = door.x; g.player.y = door.y; if (!g.interact('enter', door.id)?.ok || g.area !== 'dungeon') continue;
    const id = g.areaId(); (s.consequences.dungeons[id] ||= dungeonHistory(s, id)).resolved = true;
    const a = g.map.objects.find((o) => o.kind === 'apertureDoor'); if (!a) { g.leaveDungeon('out'); continue; }
    g.enemies = []; g.player.x = a.x; g.player.y = a.y; const r2 = g.interact('enter', a.id); assert.ok(r2.ok, g.message); done = { g, id };
  }
  assert.ok(done, 'a crossing near the tools site'); assert.ok(done.g.areaId().endsWith(':aperture-annex'));
  assert.equal(s.watcher.ways.tools, 'annex'); assert.ok(queued(s, TOOLS_SCENES.annex)); assert.match(done.g.message, /impossible clarity\. The unseen crossing opened/);
  // A crossing far from the tools site (the parent id's section) passes nothing.
  const { s: f } = begun('SLT-ANNEX'); passWatcherSlash(f, 'seam');
  assert.equal(toolsAnnexWay(f, `dungeon:${f.seed}:g1:${T.rx + TL.annex.near + 1}:${T.ry}:x`), null); assert.equal(toolsAnnexWay(f, `displacement:${T.rx}:${T.ry}:x`), null);
  assert.ok(toolsAnnexWay(f, `dungeon:${f.seed}:g1:${T.rx}:${T.ry - TL.annex.near}:x`)?.first); assert.equal(f.watcher.ways.tools, 'annex');
});

test('save, resume and migration: a fold mid-crossing resumes and lets out on the slash site; the fields are kept; a bad way reads as none', () => {
  const { s } = begun('SLT-SAVE'), A = slashAt(s); touchShrine(s, 6); assert.equal(s.session.activeDisplacement.slash, 'refold');
  const m = migrateSave(copy(s)); assert.equal(m.session.activeDisplacement.slash, 'refold'); assert.deepEqual(m.watcher.sites.slash, s.watcher.sites.slash); assert.deepEqual(m.watcher.sites.tools, s.watcher.sites.tools);
  const g = new Game(m, 0); g.loadArea('dungeon', false); assert.equal(g.area, 'dungeon'); release(g); assert.deepEqual([g.rx, g.ry], [A.rx, A.ry]); assert.equal(m.watcher.ways.slash, 'refold');
  const n = migrateSave(copy(m)); assert.equal(n.watcher.ways.slash, 'refold'); assert.equal(n.watcher.begun, true);
  // unknown fields kept; nothing added to a fresh save; a way not in the tables reads as none
  const u = copy(n); u.watcher.ways.tools = 'toString'; u.watcher.sites.tools.someday = 1; u.watcher.later = { x: 1 }; const v = migrateSave(u);
  assert.equal(v.watcher.sites.tools.someday, 1); assert.deepEqual(v.watcher.later, { x: 1 }); assert.equal(isToolsWay('toString'), false); assert.deepEqual(watcherQuestTarget(v), toolsAt(v), 'a bad tools way: the Tools still stand');
  assert.equal(isSlashWay('hasOwnProperty'), false);
  const f = freshSave(); assert.equal(f.watcher?.ways, undefined); assert.equal(ensureWatcher(copy(f)).ways, undefined);
  // the compass's cache key moves with each threshold
  passWatcherSlash(n, 'seam'); assert.equal(n.watcher.ways.slash, 'refold', 'passed once'); assert.notEqual(watcherFollowKey(s), watcherFollowKey(n));
  // The spider is told the Slash's lines once written, never a way not taken.
  const lore = JSON.stringify(knownLore(n)); assert.match(lore, /folded you, it did not let go/); assert.doesNotMatch(lore, /daises answered|shelter's floor opened|shut book|poled across/);
  void slashFoldWay;
});

test('the sweep: every other section generates byte for byte with the quest or without it; a journey not begun is untouched', () => {
  const { s } = begun('SLT-SWEEP', { eye: false }), T = toolsAt(s), A = slashAt(s), skip = new Set([`${T.rx},${T.ry}`]);
  // Twin journeys: one never began the quest; the other began it (sites settled). Every section round both step-6 sites and round
  // the journey's own ground, loaded on each, is identical outside the tools site.
  const none = fresh('SLT-SWEEP'); let n = 0;
  const around = []; for (const c of [T, A]) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) around.push({ rx: c.rx + dx, ry: c.ry + dy });
  for (let i = 0; i < 60; i++) around.push({ rx: 1000 + i * 3, ry: -200 + i * 7 });
  const lid = s.watcher.sites.lid, eye = s.watcher.sites.eye, theirs = (q) => (q.rx === lid.rx && q.ry === lid.ry) || (q.rx >= eye.X - 1 && q.rx <= eye.X && q.ry >= eye.Y - 1 && q.ry <= eye.Y) || Math.max(Math.abs(q.rx - lid.rx), Math.abs(q.ry - lid.ry)) <= 6 || Math.max(Math.abs(q.rx - eye.X), Math.abs(q.ry - eye.Y)) <= 6;
  for (const q of around) { if (theirs(q)) continue; const k = `${q.rx},${q.ry}`; const a = load(copy(s), q.rx, q.ry), b = load(copy(none), q.rx, q.ry); if (skip.has(k)) { assert.ok(a.map.toolsMere); assert.ok(!b.map.toolsMere); continue; } assert.equal(sectionHash(a), sectionHash(b), k); n++; }
  assert.ok(n >= 100, `${n}`);
  // The slash site holds nothing of its own: once passed, its section is the section it always was.
  passWatcherSlash(s, 'seam'); assert.equal(sectionHash(load(copy(s), A.rx, A.ry)), sectionHash(load(copy(none), A.rx, A.ry)));
  // layToolsMere is laid only where asked, and a map laid twice is laid once.
  const g = load(copy(none), T.rx, T.ry), h0 = sectionHash(g); assert.equal(layToolsMere(g.map, s.seed, T.rx, T.ry)?.version, 1); const h1 = sectionHash(g); layToolsMere(g.map, s.seed, T.rx, T.ry); assert.equal(sectionHash(g), h1); assert.notEqual(h0, h1);
});
