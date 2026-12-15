// The Watcher's arc, step 3 (docs/narrative-bible.md section 9, "The gate: the quest begins"; 2026-12-15): the blank given past a
// thousand, the gate and Kept, Out There, the target on the Lens's bearing, the four Lidwarden sites on unexplored ground, the
// Lidwardens' shrine at the lid site (the only placement, pinned by atlas lidVersion), the compass and the Leads, the spider, the
// save, and the 1292 review's fix (save-supplied ids looked up only as own keys).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { travelerPlan } from '../src/travelers.ts';
import { lensBearing } from '../src/crown-finale.ts';
import { canStep } from '../src/landscape.ts';
import { castleCorner } from '../src/castles.ts';
import { WATCHER_ARC, ensureWatcher, uncutKey, watcherKeyHeld, watcherKeyStatus, watcherBeatOf, watcherKnown, WATCHER_KEY_GIVEN } from '../src/watcher-arc.ts';
import { WATCHER_GATE, watcherGateOpen, watcherGateSpeech, chooseWatcherSites, watcherTarget, watcherQuestTarget, watcherLead, watcherSiteAt, siteSections, castleQuarters } from '../src/watcher-gate.ts';
import { SCENE_DEFINITIONS } from '../src/scenes.ts';
import { GAME_STORY_SCENES, storyScene } from '../src/pixel-scenes.ts';
import { compassFollowTarget } from '../src/atlas-view.ts';
import { normalizeCompassFollow } from '../src/types.ts';
import { knownLore } from '../src/hunter-rules.ts';

const G = WATCHER_GATE, src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const fresh = (seed) => { const s = freshSave(); s.seed = seed; return s; };
const key = (s, from = 'bells') => { s.lore.bells = '1'; s.watcher = { ...s.watcher, key: { from }, wards: [] }; ensureWatcher(s); };
// A section past `out` with a band of travellers on it (no trail needed: plain ground's own roll), on the bearing `a`.
const load = (s, rx, ry) => { const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const travellers = (g) => g.map.objects.filter((o) => o.kind === 'traveler' && !o.hushed && !o.elder && !o.wanderer && !o.reciter);
const banded = new Map();
function travelled(seed, out = 1000, a = .3, max = Infinity) {
  const k0 = `${seed}:${out}:${a}:${max}`; if (banded.has(k0)) return banded.get(k0);
  for (let k = 0; k < 600; k++) { const d = out + k, rx = Math.round(Math.cos(a) * d), ry = Math.round(Math.sin(a) * d) + (k % 3); if (Math.hypot(rx, ry) < out || Math.hypot(rx, ry) >= max || !travelerPlan(seed, rx, ry, false)) continue;
    const s = freshSave(); s.seed = seed; if (travellers(load(s, rx, ry)).length >= 3) { banded.set(k0, { rx, ry }); return { rx, ry }; } }
  return null; }
function speak(g) { const o = travellers(g)[0]; assert.ok(o, 'a traveller to speak to'); g.player.x = o.x; g.player.y = o.y; return g.interact('speak', o.id); }
// A journey at the gate: key held, three Listeners felled, standing past a thousand among travellers.
function atGate(seed, a = .3) { const s = fresh(seed); key(s); s.farArray.listeners = 3; const at = travelled(seed, 1000, a); return { s, g: load(s, at.rx, at.ry), at }; }
const seenAt = (s) => (rx, ry) => !!s.atlas?.[`${rx},${ry}`] || !!s.explored?.[`${rx},${ry}`];
// Walk a section as the Wayfarer can (great-keeps.test.ts): a step on the level or a slope, a jump up one, a drop of any height.
const reach = (map, from) => { const seen = new Set([from.y * 32 + from.x]), q = [from], me = { isPlayer: true, jumping: true };
  while (q.length) { const p = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = p.x + dx, y = p.y + dy, k = y * 32 + x, t = map.tiles[k]; if (x < 0 || y < 0 || x > 31 || y > 31 || seen.has(k) || !t || t.blocked) continue; if (!canStep(me, map, 32, p.x, p.y, x, y)) continue; seen.add(k); q.push({ x, y }); } }
  return seen; };
// A map as plain data, for before/after comparison (the live objects carry no functions; the Game's own caches are left out).
// (A reciter's `leaveAfter` and `linesLeft` are drawn with Math.random on every load, with or without the quest.)
const snap = (g) => JSON.stringify({ tiles: g.map.tiles, objects: g.map.objects, spawns: g.map.enemySpawns, exits: g.map.exits }, (k, v) => (k === 'leaveAfter' || k === 'linesLeft' ? undefined : v));

test('the table, the beat and the scene: quiet, original, never saying what it opens', () => {
  assert.equal(G.reach, 1000); assert.equal(G.listeners, 3); assert.deepEqual([G.eye.min, G.eye.min + G.eye.span], [1400, 1700]);
  assert.deepEqual(Object.keys(G.sites), ['lid', 'eye', 'slash', 'tools']);
  const b = watcherBeatOf('kept'); assert.equal(b.scene, 'watcher-kept'); assert.equal(b.movement, 'The Open Eye');
  const def = SCENE_DEFINITIONS['watcher-kept']; assert.equal(def.title, 'Kept, Out There'); assert.equal(def.replay, true); assert.equal(def.skippable, true);
  for (const q of def.shots) { assert.ok(GAME_STORY_SCENES[q.scene], q.scene); assert.ok(q.caption.length <= 90, q.caption); assert.ok(q.duration >= 2000 && q.duration <= 3200); }
  for (let v = 0; v < 3; v++) { const sc = storyScene('keptFires', v), fires = sc.layers.filter((L) => /^keptFire/.test(L.id || '')); assert.equal(fires.length, 2, 'two fires'); assert.ok(fires[1].r > fires[0].r, 'the nearer is the larger'); for (const f of fires) assert.ok(f.y > sc.h * .45 && f.y < sc.h * .65, 'on the far ridges'); }
  const words = [b.line, ...def.shots.map((q) => q.caption), ...Object.values(G.text)].join(' ');
  assert.doesNotMatch(words, /unlock|it opens|will open|opens the|\bgate\b|density|is made of|remember|forget|the Corridor is|Watcher (says|speaks)|Lidwarden/i);
  assert.doesNotMatch(src('src/watcher-gate.ts'), /\b(claude|gpt|gemini|llama)\b/i);
});

test('1292 review: save-supplied ids are looked up only as own keys', () => {
  for (const bad of ['toString', 'hasOwnProperty', 'constructor', '__proto__', 'valueOf']) {
    const s = fresh('PROTO'); s.watcher = { v: 1, key: { from: bad }, wards: ['door'] }; ensureWatcher(s);
    assert.equal(s.watcher.key, null, bad); assert.deepEqual(s.watcher.wards, []); assert.equal(watcherKeyHeld(s), false); assert.equal(watcherKeyStatus(s), null);
    const t = fresh('PROTO2'); t.watcher = { v: 1, key: { from: 'bells' }, wards: [bad, 'door', 'toString', 'page'] }; ensureWatcher(t);
    assert.deepEqual(t.watcher.wards, ['door', 'page'], bad); assert.deepEqual(watcherKeyStatus(t).wards, ['door', 'page']);
    t.watcher.wards.push(bad); assert.equal(watcherKeyStatus(t).cut, 2, 'a read view ignores it too');
    const u = fresh('PROTO3'); u.watcher.key = { from: bad }; assert.equal(watcherKeyHeld(u), false); assert.equal(uncutKey(u, bad), null);
    assert.equal(watcherBeatOf(bad), null);
  }
  // A hand-edited migrated save behaves the same.
  const m = migrateSave(JSON.parse(JSON.stringify({ ...fresh('PROTO4'), watcher: { v: 1, key: { from: 'toString' }, wards: ['hasOwnProperty'] } })));
  assert.equal(m.watcher.key, null); assert.deepEqual(m.watcher.wards, []);
  // The given key is the one source that is not a witness.
  const g = fresh('GIVEN'); g.watcher.key = { from: WATCHER_KEY_GIVEN }; ensureWatcher(g); assert.equal(watcherKeyHeld(g), true);
});

test('past a thousand, a traveller hands the blank to a Wayfarer who has none; before, no one does', () => {
  const s = fresh('GIVE1'), near = travelled('GIVE1', 400), far = travelled('GIVE1', 1000);
  const h = load(s, near.rx, near.ry), r0 = speak(h); assert.notEqual(r0.watcher, 'given'); assert.equal(watcherKeyHeld(s), false, 'not before a thousand');
  const g = load(s, far.rx, far.ry), r = speak(g);
  assert.equal(r.watcher, 'given'); assert.match(r.message, /A key nobody cut\. Take it\. It's no use to me\./);
  assert.deepEqual(s.watcher.key, { from: 'given' }); assert.ok(g.questNotices.some((n) => n.title === 'A KEY'));
  const line = s.narrative.journal.find((j) => j.recordId === 'watcher-key'); assert.match(line.text, /^Past a thousand sections a traveller pressed it into your hand/); assert.match(line.text, /its bow is an open eye\.$/);
  // Holding it, the next traveller speaks as usual (no Listeners felled: no gate either).
  const r2 = speak(g); assert.equal(r2.watcher, undefined); assert.equal(s.narrative.journal.filter((j) => j.recordId === 'watcher-key').length, 1);
  // A given key carries the wards its journeys earned.
  const t = fresh('GIVE2'); t.lore.bells = '1234567'; const tf = travelled('GIVE2', 1000), tg = load(t, tf.rx, tf.ry); speak(tg);
  assert.deepEqual(t.watcher.wards, ['door']);
  // Wardens, the Elders, the cartographer and named people never speak for the arc.
  const sv = fresh('GIVE3');
  for (const o of [{ kind: 'traveler', guard: true, name: 'W' }, { kind: 'traveler', elder: true, name: 'E' }, { kind: 'traveler', wanderer: true, name: 'Q' }, { kind: 'villager', talkKey: 'x', name: 'N' }])
    assert.equal(watcherGateSpeech(sv, o, 1200, 0, () => true), null);
});

test('the gate: past a thousand, three Listeners felled and the key held; Kept, Out There plays and the compass follows', () => {
  const { s, g, at } = atGate('GATE1');
  for (const [l, k, d] of [[2, true, 1001], [3, false, 1001], [3, true, 999]]) { const t = fresh('GATE0'); if (k) key(t); t.farArray.listeners = l; assert.equal(watcherGateOpen(t, d, 0), false, `${l} ${k} ${d}`); }
  assert.equal(watcherGateOpen(s, at.rx, at.ry), true);
  const r = speak(g); assert.equal(r.watcher, 'kept'); assert.match(r.message, /It's kept, out there\./);
  const w = s.watcher; assert.equal(w.begun, true);
  assert.equal(s.scenes.pending?.sceneId, 'watcher-kept');
  assert.ok(s.narrative.journal.some((j) => j.recordId === 'watcher-beat:kept' && j.title === 'The Watcher'));
  assert.deepEqual(s.guidance.follow, { kind: 'quest', id: 'watcher', name: 'Kept, Out There' }); assert.ok(normalizeCompassFollow(s.guidance.follow));
  assert.ok(g.questNotices.some((n) => n.title === 'KEPT, OUT THERE'));
  // The target: 1400 to 1700 out (or a little past, where it walked out over seen ground), on the Lens's bearing.
  const d = Math.hypot(w.target.rx, w.target.ry), a = Math.atan2(w.target.ry, w.target.rx), lens = lensBearing(s.seed);
  assert.ok(d >= 1399 && d <= 1700 + G.eye.step * G.eye.tries, `${d}`); assert.ok(Math.abs(Math.atan2(Math.sin(a - lens), Math.cos(a - lens))) < .01);
  // The lid lies beyond the Wayfarer, on their side; the others short of the eye, in order.
  const out = (q) => Math.hypot(q.rx, q.ry), here = out(at);
  assert.ok(out(w.sites.lid) > here + G.sites.lid.out[0] - G.search - 2 && out(w.sites.lid) < here + G.sites.lid.out[1] + G.search + 2);
  const eyeOut = Math.hypot(w.sites.eye.X, w.sites.eye.Y); assert.ok(eyeOut < out(w.sites.slash) && out(w.sites.slash) < out(w.sites.tools) && out(w.sites.tools) < d);
  assert.equal(((w.sites.eye.X % 3) + 3) % 3, 0); assert.equal(((w.sites.eye.Y % 3) + 3) % 3, 0); assert.ok(castleCorner(w.sites.eye.X, w.sites.eye.Y));
  // The compass and the Leads point at the lid site.
  const t = compassFollowTarget(s, s.guidance.follow, { area: 'overworld' }); assert.deepEqual([t.rx, t.ry], [w.sites.lid.rx, w.sites.lid.ry]);
  assert.deepEqual(watcherLead(s).at, { rx: w.sites.lid.rx, ry: w.sites.lid.ry }); assert.match(watcherLead(s).detail, /The nearer burned here\./);
  // Only once: the next traveller speaks as usual, and the sites stay.
  const before = JSON.stringify(w); assert.equal(speak(g).watcher, undefined); assert.equal(JSON.stringify(s.watcher), before);
});

test('a lead-in before a thousand, once, to a Wayfarer holding the key', () => {
  const s = fresh('LEAD'); key(s); const at = travelled('LEAD', G.leadIn, .3, G.reach); assert.ok(at); const g = load(s, at.rx, at.ry);
  const r = speak(g); assert.equal(r.watcher, 'leadIn'); assert.match(r.message, /ones who keep it/);
  assert.equal(s.narrative.journal.filter((j) => j.recordId === 'watcher-lead-in').length, 1);
  assert.equal(speak(g).watcher, undefined, 'once');
  const t = fresh('LEAD'); const tg = load(t, at.rx, at.ry); assert.notEqual(speak(tg).watcher, 'leadIn', 'not without the key');
});

test('deterministic: the same journey at the same place chooses the same target and sites', () => {
  const a = atGate('DET'), b = atGate('DET'); speak(a.g); speak(b.g);
  assert.deepEqual(a.s.watcher, b.s.watcher);
  const preds = { explored: seenAt(a.s), section: () => true, corner: () => true };
  assert.deepEqual(chooseWatcherSites(a.s, a.at, preds), chooseWatcherSites(a.s, a.at, preds));
  assert.deepEqual(watcherTarget(a.s, () => false), watcherTarget(b.s, () => false));
});

test('across many seeds the sites and the target lie only on unexplored ground, apart, and where they may stand', () => {
  let n = 0;
  for (let i = 0; i < 24; i++) {
    const seed = `SITES-${i}`, a = i * .91, probe = fresh(seed); key(probe); probe.farArray.listeners = 3;
    const at = travelled(seed, 1000 + (i % 4) * 37, a); if (!at) continue;
    // First, where they would go on a clean journey; then the same journey with that ground (and a scatter round it) explored.
    const g0 = load(probe, at.rx, at.ry); assert.equal(g0.beginWatcherQuest(), true); const first = probe.watcher;
    const s = fresh(seed); key(s); s.farArray.listeners = 3; const mark = (rx, ry) => { (s.atlas ||= {})[`${rx},${ry}`] = { terrain: 'x' }; s.explored[`${rx},${ry}`] = true; };
    mark(first.target.rx, first.target.ry);
    for (const t of ['lid', 'eye', 'slash', 'tools']) for (const q of siteSections(t, first.sites[t])) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if ((!dx && !dy) || (dx + dy + i) % 2 === 0) mark(q.rx + dx, q.ry + dy);
    const g = load(s, at.rx, at.ry); assert.equal(g.beginWatcherQuest(), true); const w = s.watcher; n++;
    const seen = seenAt(s), cells = [w.target, ...['lid', 'eye', 'slash', 'tools'].flatMap((t) => siteSections(t, w.sites[t]))];
    for (const q of cells) assert.equal(seen(q.rx, q.ry), false, `${seed}: ${q.rx},${q.ry} is unexplored`);
    assert.equal(new Set(cells.map((q) => `${q.rx},${q.ry}`)).size, cells.length, `${seed}: no two sites share a section`);
    assert.ok(g.castleHere(w.sites.eye.X, w.sites.eye.Y, true), `${seed}: a castle fits the Eye's corner`);
    assert.notDeepEqual(w.sites.lid, first.sites.lid, `${seed}: the lid moved off the seen ground`);
  }
  assert.ok(n >= 20, `${n} seeds`);
});

test('the lid site: a Watcher\'s Shrine kept by someone, pinned on first sight, reachable on foot, the same every visit', () => {
  let checked = 0;
  for (let i = 0; i < 12; i++) {
    const { s, g } = atGate(`LID-${i}`, i * 1.3); if (speak(g).watcher !== 'kept') continue;
    const L = s.watcher.sites.lid, k = `${L.rx},${L.ry}`; assert.equal(s.atlas[k], undefined, 'unexplored until now');
    assert.equal(watcherSiteAt(s, L.rx, L.ry), 'lid');
    const h = load(s, L.rx, L.ry), shrine = h.map.objects.find((o) => o.kind === 'watcherTomb' && o.where === 'shrine');
    assert.ok(shrine, `LID-${i}: the shrine stands`); assert.equal(s.atlas[k].lidVersion, G.version); assert.equal(s.atlas[k].lidSite, 'lid');
    assert.equal(h.message, G.text.lid); assert.ok(s.narrative.journal.some((j) => j.recordId === 'watcher-site:lid'));
    assert.match(watcherLead(s).detail, /keeps a fire in the shrine/);
    // On foot from an exit: the shrine's tile or one beside it.
    const ex = h.map.exits, starts = [[ex.north, 0], [ex.south, 31], [0, ex.west], [31, ex.east]].filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y) && !h.map.tiles[y * 32 + x].blocked);
    const sx = Math.round(shrine.x), sy = Math.round(shrine.y), near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => (sy + dy) * 32 + sx + dx);
    assert.ok(starts.some(([x, y]) => { const r = reach(h.map, { x, y }); return near.some((q) => r.has(q)); }), `LID-${i}: the shrine can be walked to`);
    // Again: the same shrine, no second line, no second notice.
    const again = load(s, L.rx, L.ry); assert.deepEqual(again.map.objects.find((o) => o.kind === 'watcherTomb' && o.where === 'shrine'), shrine);
    assert.notEqual(again.message, G.text.lid); assert.equal(s.narrative.journal.filter((j) => j.recordId === 'watcher-site:lid').length, 1);
    checked++;
  }
  assert.ok(checked >= 10, `${checked}`);
});

test('old ground and other journeys unchanged: only the lid site\'s first sight differs', () => {
  const { s, g, at } = atGate('SWEEP'); const base = JSON.parse(JSON.stringify(s));
  speak(g); const L = s.watcher.sites.lid;
  // A band of sections round the Wayfarer, the lid site and the eye's sites: each generated on a journey without the quest and on
  // the same journey with it; every one but the lid site is identical, and so is its Atlas entry.
  const cells = [];
  for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) cells.push([at.rx + dx, at.ry + dy], [L.rx + dx, L.ry + dy]);
  for (const t of ['slash', 'tools']) cells.push([s.watcher.sites[t].rx, s.watcher.sites[t].ry]);
  for (const q of castleQuarters(s.watcher.sites.eye.X, s.watcher.sites.eye.Y)) cells.push([q.rx, q.ry]);
  let same = 0;
  for (const [rx, ry] of cells) {
    if (rx === L.rx && ry === L.ry) continue;
    const without = JSON.parse(JSON.stringify(base)), withQ = JSON.parse(JSON.stringify(s)); withQ.scenes.pending = null;
    delete without.atlas[`${rx},${ry}`]; delete withQ.atlas[`${rx},${ry}`];
    const a = load(without, rx, ry), b = load(withQ, rx, ry);
    if (withQ.watcher.sites.keep) continue; // step 4 (watcher-lid.ts): the first section near the lid site, first seen while the Lid stands, that fits a watch-keep holds it
    if (castleQuarters(withQ.watcher.sites.eye.X, withQ.watcher.sites.eye.Y).some((q) => q.rx === rx && q.ry === ry)) continue; // step 5 (watcher-eye.ts): the Lidwardens' castle stands on the eye site's four sections
    if (withQ.watcher.sites.tools.rx === rx && withQ.watcher.sites.tools.ry === ry) continue; // step 6 (watcher-tools.ts): the mere of thin water lies at the tools site
    assert.equal(snap(a), snap(b), `${rx},${ry}`);
    const ea = { ...without.atlas[`${rx},${ry}`] }, eb = { ...withQ.atlas[`${rx},${ry}`] }; delete ea.color; delete eb.color; assert.deepEqual(eb, ea);
    same++;
  }
  assert.ok(same >= 84, `${same}`); // step 6: the tools site is no longer compared (its mere)
  // Ground seen before the quest began keeps exactly what it had, even if a site's section is named (a hand-edited save).
  const t = JSON.parse(JSON.stringify(s)); t.scenes.pending = null; const k = `${at.rx},${at.ry}`; t.watcher.sites.lid = { rx: at.rx, ry: at.ry };
  const seenBefore = load(JSON.parse(JSON.stringify(base)), at.rx, at.ry), seenAfter = load(t, at.rx, at.ry);
  assert.ok(t.atlas[k], 'explored'); assert.equal(t.atlas[k].lidSite, undefined); assert.equal(snap(seenAfter), snap(seenBefore));
});

test('save, exact resume and migration', () => {
  const { s, g } = atGate('SAVE'); speak(g);
  const back = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back.watcher, s.watcher); assert.equal(back.scenes.pending?.sceneId, 'watcher-kept'); assert.deepEqual(back.guidance.follow, s.guidance.follow);
  assert.deepEqual(watcherQuestTarget(back), watcherQuestTarget(s));
  // A resumed journey reaches the same shrine.
  const L = s.watcher.sites.lid, a = load(JSON.parse(JSON.stringify(s)), L.rx, L.ry), b = load(back, L.rx, L.ry); assert.equal(snap(a), snap(b));
  // Unknown fields kept; a begun with damaged sites drops begun alone, so the gate can begin again.
  const d = JSON.parse(JSON.stringify(s)); d.watcher.felled = 'later'; d.watcher.someday = 'later'; d.watcher.ways = { lid: false }; const m = migrateSave(d); assert.equal(m.watcher.felled, 0); /* step 7: `felled` is a count now (watcher-fight.ts) */ assert.equal(m.watcher.someday, 'later'); assert.deepEqual(m.watcher.ways, { lid: false });
  for (const bad of [{ sites: { ...s.watcher.sites, eye: { rx: 1, ry: 2 } } }, { target: { rx: 1.5, ry: 2 } }, { sites: null }, { key: null }]) {
    const x = migrateSave({ ...JSON.parse(JSON.stringify(s)), watcher: { ...JSON.parse(JSON.stringify(s.watcher)), ...bad } });
    assert.equal(x.watcher.begun, undefined, JSON.stringify(bad)); assert.equal(watcherQuestTarget(x), null);
  }
  // A fresh save has no quest fields at all.
  assert.deepEqual(fresh('NEW').watcher, { v: 1, key: null, wards: [] });
});

test('the spider: the gate\'s words only once met, and never where the eye or the sites lie', () => {
  const { s, g } = atGate('SPIDER');
  const before = JSON.stringify(knownLore(s, { topic: 'kept' })); assert.doesNotMatch(before, /kept, out there|far ridge/i);
  speak(g);
  const known = watcherKnown(s), kept = known.find((q) => q.title === 'Kept, Out There');
  assert.ok(kept?.journal, 'the beat\'s line once written'); assert.equal(kept.scene, undefined, 'the scene\'s words only once seen');
  s.scenes.witnessed['watcher-kept'] = true; assert.match(watcherKnown(s).find((q) => q.title === 'Kept, Out There').scene, /far ridge/);
  const all = JSON.stringify([knownLore(s, {}), knownLore(s, { topic: 'watcher' }), watcherKnown(s)]), w = s.watcher;
  for (const q of [w.target, w.sites.lid, w.sites.slash, w.sites.tools]) assert.ok(!all.includes(`${q.rx}, ${q.ry}`) && !all.includes(`${q.rx},${q.ry}`), 'no site coordinates');
  assert.ok(!all.includes(String(w.sites.eye.X)) || !all.includes(String(w.sites.eye.Y)));
  // Reading the save never writes it.
  const snapS = JSON.stringify(s); knownLore(s, { topic: 'watcher' }); watcherKnown(s); assert.equal(JSON.stringify(s), snapS);
});

test('no softlock: travellers are common past a thousand, the scene waits behind another, and seen ground never holds a site', () => {
  let bands = 0, n = 0;
  for (let i = 0; i < 1500; i++) { const a = i * .37, d = 1000 + (i % 200), rx = Math.round(Math.cos(a) * d), ry = Math.round(Math.sin(a) * d); n++; if (travelerPlan(`SOFT-${i % 7}`, rx, ry, false)) bands++; }
  assert.ok(bands / n > .12, `${bands} of ${n} sections past a thousand have travellers`);
  // A scene already pending: Kept, Out There waits and follows it.
  const { s, g } = atGate('WAIT'); s.scenes.pending = { sceneId: 'watcher-ring', variant: 0, shot: 0, elapsed: 0, encounter: 'x' };
  assert.equal(speak(g).watcher, 'kept'); assert.ok(s.scenes.waiting.includes('watcher-kept'));
  // With much of the ground explored and nothing allowed by the world's rules, every site still lands on unexplored ground.
  const t = fresh('FULL'); key(t); t.farArray.listeners = 3; const seen = (rx, ry) => ((rx * 7 + ry * 3) % 4 + 4) % 4 === 0;
  const r = chooseWatcherSites(t, { rx: 1000, ry: 0 }, { explored: seen, section: () => false, corner: () => false });
  for (const q of [r.target, r.sites.lid, r.sites.slash, r.sites.tools, ...castleQuarters(r.sites.eye.X, r.sites.eye.Y)]) assert.equal(seen(q.rx, q.ry), false, `${q.rx},${q.ry}`);
  // In a crossing nothing happens: the gate is spoken of only on the overworld.
  const u = atGate('DUNGEON'); u.g.area = 'dungeon'; const o = travellers(u.g)[0]; u.g.player.x = o.x; u.g.player.y = o.y; assert.equal(u.g.interact('speak', o.id).watcher, undefined);
});
