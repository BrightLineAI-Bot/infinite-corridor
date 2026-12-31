// The Watcher's arc, step 9 (docs/narrative-bible.md section 9, "The two endings"; 2026-12-15): the four hidden conditions (the Torn
// Pages whole; the last line left open; Wenna's suit folded and carried, offered at her body; every line of the Far Sleep's key-holding
// dreamer heard), each leaving one odd line and never listed; with all four held the Watcher's last breath asks for Touch, not the killing
// blow; touched, Through the Gate (everything the Lid gives, and `ascended`); struck, the Lid; a save on its last breath resumes it;
// migration.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { travelerPlan } from '../src/travelers.ts';
import { READING_ORDER, hearLine } from '../src/lore.ts';
import { RECITATIONS } from '../src/recitations.ts';
import { SECOND_WAYFARER, ensureSecondWayfarer } from '../src/second-wayfarer.ts';
import { validActions } from '../src/interactions.ts';
import { stageOf, threatMax, STAGES } from '../src/stages.ts';
import { ensureWatcher, uncutKey, watcherKnown, watcherEntries, watcherBeatsOwed, WATCHER_ARC, watcherGates } from '../src/watcher-arc.ts';
import { eyeWayMessage } from '../src/watcher-eye.ts';
import { passWatcherSlash } from '../src/watcher-slash.ts';
import { passWatcherTools } from '../src/watcher-tools.ts';
import { watcherEnded } from '../src/watcher-after.ts';
import { WATCHER_FIGHT, watcherLastBreath, watcherBreathHold, watcherFelled } from '../src/watcher-fight.ts';
import { WATCHER_HIDDEN, watcherHiddenHeld, watcherGateAsked, watcherOddLines, pagesWhole, lastLineOpen, suitCarried, dreamerHeard, secondSuitOffered, foldSecondSuit } from '../src/watcher-hidden.ts';
import { SCENE_DEFINITIONS } from '../src/scenes.ts';
import { GAME_STORY_SCENES, storyScene } from '../src/pixel-scenes.ts';

import { MENU_MODULES } from "./main-source.ts";
const X = WATCHER_FIGHT, H = WATCHER_HIDDEN, src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const fresh = (seed) => { const s = freshSave(); s.seed = seed; return s; };
const copy = (s) => JSON.parse(JSON.stringify(s));
const load = (s, rx, ry) => { const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const trail = () => Array.from({ length: SECOND_WAYFARER.sightings }, (_, i) => ({ rx: 20 + i * 4, ry: 3 + i }));
// Each condition, set as the game would leave it.
const hold = {
  pages: (s) => { s.lore.pages = Object.fromEntries(READING_ORDER.map((id) => [id, `dungeon:${s.seed}:g1:9:9:${id}`])); },
  open: (s) => { s.farArray.ending = 'open'; },
  suit: (s) => { s.lore.second = { begun: 'dungeon:x:g1:30:0:a', trail: trail(), found: SECOND_WAYFARER.sightings, passed: [], suit: true }; },
  dreamer: (s) => { const n = RECITATIONS[H.dreamer].length; for (let i = 0; i < n; i++) hearLine(s, H.dreamer, i); },
};
const all = (s, except = null) => { for (const k of H.conditions) if (k !== except) hold[k](s); return s; };
// A journey at the eye (tests/watcher-fight.test.ts's way): the quest begun, the four thresholds passed.
function atEye(seed) {
  const s = fresh(seed); s.lore.bells = '1'; uncutKey(s, 'bells'); s.farArray.listeners = 3;
  let g = null; for (let k = 0; k < 400 && !g; k++) { const rx = 1000 + k, ry = 200 + (k % 5); if (travelerPlan(seed, rx, ry, false)) g = load(s, rx, ry); }
  assert.equal(g.beginWatcherQuest(), true);
  s.calcine = { ...(s.calcine || {}), mitre: { stair: true, crown: { felled: true, lens: true } } }; g.holdQueensLens();
  g.watcherEyeWay(eyeWayMessage(s, 'sewer', null)); assert.equal(passWatcherSlash(s, 'seam'), true); assert.equal(passWatcherTools(s, 'dig'), true);
  s.scenes.pending = null; s.scenes.waiting = [];
  return s;
}
function walkIn(s) { const T = s.watcher.target, k = load(s, T.rx - 1, T.ry); k.enemies = []; k.player.x = 31; k.player.y = 16; k.transitionSection(1, 0); return k; }
const boss = (g) => g.enemies.find((q) => q.watcherBoss);
function run(g, seconds, now = { t: 5000 }, at = { x: 16, y: 25 }) {
  for (let i = 0; i < Math.round(seconds * 30); i++) { now.t += 1000 / 30; g.player.x = at.x; g.player.y = at.y; g.player.invulnerableUntil = now.t + 1e6; /* the Watcher at the Questing Beast's strength (Tim, 2026-12-30) fells a fresh Wayfarer this far out with one blow */ g.update(1 / 30, idle, now.t); g.player.hp = 1e7; g.player.invulnerableUntil = 0; }
  return now;
}
const strike = (g, e) => { e.hp = 0; e.dead = true; g.defeatEnemy(e); };
// Its three lives (Tim, 2026-12-30): a blow that would end life I or II is a turn (watcher-fight.ts watcherLifeHold); only the last
// life falls, or breathes. Two blows bring it to its last.
const toLast = (g, e) => { strike(g, e); strike(g, e); assert.equal(e.watcherFight.life, 3); assert.ok(!e.watcherFight.breath && !e.dead); };

test('the four conditions: each read from what the game already keeps; none alone, nor three, asks for Touch', () => {
  assert.deepEqual([...H.conditions], ['pages', 'open', 'suit', 'dreamer']);
  const s = fresh('W9-COND'); assert.deepEqual(watcherHiddenHeld(s), []); assert.equal(watcherLastBreath(s), 'lid');
  const checks = { pages: pagesWhole, open: lastLineOpen, suit: suitCarried, dreamer: dreamerHeard };
  for (const k of H.conditions) { const t = fresh('W9-COND'); hold[k](t); assert.equal(checks[k](t), true, k); assert.deepEqual(watcherHiddenHeld(t), [k]); assert.equal(watcherGateAsked(t), false); }
  for (const k of H.conditions) { const t = all(fresh('W9-COND'), k); assert.equal(watcherGateAsked(t), false, `without ${k}`); assert.equal(watcherLastBreath(t), 'lid'); }
  const t = all(fresh('W9-COND')); assert.equal(watcherGateAsked(t), true); assert.equal(watcherLastBreath(t), 'gate');
  // partial: nine pages, the line closed, one line of the dreamer unheard, the suit not carried
  const p = fresh('W9-COND'); p.lore.pages = Object.fromEntries(READING_ORDER.slice(1).map((id) => [id, 'x'])); assert.equal(pagesWhole(p), false);
  const c = fresh('W9-COND'); c.farArray.ending = 'close'; assert.equal(lastLineOpen(c), false);
  const d = fresh('W9-COND'); const n = RECITATIONS[H.dreamer].length; assert.ok(n > 100, `${n}`); for (let i = 0; i < n - 1; i++) hearLine(d, H.dreamer, i); assert.equal(dreamerHeard(d), false); hearLine(d, H.dreamer, n - 1); assert.equal(dreamerHeard(d), true);
  assert.equal(RECITATIONS[H.dreamer] && true, true); assert.match(src('src/recitations.ts'), /"id": "silverkey", "name": "A dreamer holding a tarnished key"/);
});

test('each leaves one odd line, under its own heading, once; none is listed under The Watcher, in its tab or to the spider', () => {
  const s = fresh('W9-ODD'); assert.deepEqual(watcherOddLines(s), []);
  for (const k of H.conditions) { hold[k](s); assert.deepEqual(watcherOddLines(s), [k]); assert.deepEqual(watcherOddLines(s), [], 'once'); }
  const odd = s.narrative.journal.filter((j) => String(j.recordId).startsWith(H.prefix));
  assert.equal(odd.length, 4); assert.deepEqual(odd.map((j) => j.title), ['The Torn Pages', 'The Far Gate', 'The Second Wayfarer', 'The Far Sleep']);
  for (const j of odd) { assert.notEqual(j.title, WATCHER_ARC.heading); assert.ok(!/\b(eye|lid|gate|watcher|sigil)\b/i.test(j.text), j.text); }
  assert.equal(watcherEntries(s).length, 0, 'not under The Watcher'); assert.equal(watcherKnown(s).length, 0, 'the spider is told nothing');
  // the game looks every `every` seconds of play, not per frame
  const t = fresh('W9-ODD2'), g = load(t, 3, 3); hold.open(t); g.update(1 / 30, idle, 1000); assert.ok(t.narrative.journal.some((j) => j.recordId === `${H.prefix}open`), 'looked on the first frame');
  hold.pages(t); g.update(1 / 30, idle, 1033); assert.ok(!t.narrative.journal.some((j) => j.recordId === `${H.prefix}pages`), 'not the next frame');
  for (let i = 0; i < H.every * 30 + 2; i++) g.update(1 / 30, idle, 1066 + i * 33); assert.ok(t.narrative.journal.some((j) => j.recordId === `${H.prefix}pages`), `within ${H.every} s`);
  // nothing in the Journal's tabs or the spider names them
  for (const f of ['src/main.ts', ...MENU_MODULES.map((m) => `src/${m}`), 'src/hunter-lore.ts', 'src/hunter-rules.ts']) assert.ok(!src(f).includes('watcher-hidden'), f);
});

test('the suit, at her body: offered only on the read last trace (not at sea), folded once; the trace\'s own actions unchanged', () => {
  const s = fresh('W9-SUIT'); s.lore.second = { begun: 'dungeon:x:g1:30:0:a', trail: trail(), found: SECOND_WAYFARER.sightings, passed: [] }; ensureSecondWayfarer(s);
  const body = { id: 'second-trace-5', kind: 'secondTrace', index: 5, name: 'Wenna Callow', state: 'read', actions: ['read'] };
  assert.equal(secondSuitOffered(s, body), true); assert.deepEqual(validActions(body, s), ['read', 'fold']); assert.deepEqual(body.actions, ['read']);
  for (const o of [{ ...body, index: 4 }, { ...body, state: 'waiting' }, { ...body, kind: 'secondFootprints' }]) assert.equal(secondSuitOffered(s, o), false);
  const sea = copy(s); sea.lore.second.passed = [5]; assert.equal(secondSuitOffered(sea, body), false, 'passed at sea: her body is not there');
  const early = copy(s); early.lore.second.found = 5; assert.equal(secondSuitOffered(early, body), false);
  // in the Game: Act opens the choice, Fold takes it
  const g = load(s, 3, 3), o = { ...body, x: g.player.x, y: g.player.y }; g.map.objects.push(o);
  const r0 = g.interact(null, o.id); assert.equal(r0.ok, true); assert.equal(g.interactionRequested, o.id); assert.equal(o.actionLabels.fold, H.suit.label);
  const r = g.interact('fold', o.id); assert.equal(r.ok, true); assert.equal(r.message, H.suit.folded); assert.equal(s.lore.second.suit, true); assert.equal(suitCarried(s), true);
  assert.deepEqual(validActions(o, s), ['read']); assert.equal(foldSecondSuit(s, o).message, H.suit.already); assert.equal(g.interact(null, o.id).message.length > 0, true, 'Act reads her again');
  // normalised: true only, and only on a trail done; unknown fields kept
  const m = copy(s); m.lore.second.suit = 'yes'; m.lore.second.mystery = 1; ensureSecondWayfarer(m); assert.ok(!('suit' in m.lore.second)); assert.equal(m.lore.second.mystery, 1);
  const n = copy(s); n.lore.second.found = 4; ensureSecondWayfarer(n); assert.ok(!('suit' in n.lore.second), 'not before her body is found');
  assert.equal(migrateSave(copy(s)).lore.second.suit, true);
});

test('struck: with three of four held the Watcher falls at once (the Lid); with all four a blow on its last breath, after the grace, is the Lid too', () => {
  const s = atEye('W9-STRIKE'); all(s, 'dreamer'); const g = walkIn(s), e = boss(g); s.scenes.pending = null;
  toLast(g, e); strike(g, e); assert.equal(s.watcher.felled, 1); assert.equal(s.watcher.ending, 'lid'); assert.ok(!s.watcher.ascended);
  const t = all(atEye('W9-STRIKE2')), k = walkIn(t), b = boss(k); t.scenes.pending = null;
  toLast(k, b); strike(k, b); assert.equal(b.dead, false); assert.equal(b.hp, X.breath.hp); assert.ok(b.watcherFight.breath); assert.ok(!t.watcher.felled, 'not felled');
  const now = run(k, X.breath.grace + .3); strike(k, b); assert.equal(b.dead, true); assert.equal(t.watcher.felled, 1); assert.equal(t.watcher.ending, 'lid'); assert.ok(!t.watcher.ascended);
  assert.equal(watcherGates(t), 0); assert.ok(t.narrative.journal.some((j) => j.recordId === 'watcher-beat:felled'), 'The Lid Comes Down');
  assert.ok(!t.narrative.journal.some((j) => j.recordId === 'watcher-beat:gate')); assert.ok(!k.map.objects.some((o) => o.kind === 'watcherTouch'), 'the Touch goes with it');
  void now;
});

test('its last breath: everything it laid cleared, nothing more done, a blow in the grace held; the Touch at the pupil; touched, Through the Gate', () => {
  const s = all(atEye('W9-GATE')); s.perception.aperture = 39652; const g = walkIn(s), e = boss(g); s.scenes.pending = null;
  let now = run(g, 1.5); e.hp = Math.round(e.maxHp * .6); now = run(g, X.turn + 2.5, now); assert.equal(e.watcherFight.phase, 'eye');
  toLast(g, e); g.projectiles.push({ id: 'tear', x: 3, y: 3, dx: 1, dy: 0, speed: 1, life: 9, damage: 5, hostile: true, path: 'straight', age: 0, hits: {}, watcherShot: true });
  const stage0 = stageOf(s); strike(g, e);
  assert.equal(e.dead, false); assert.equal(e.hp, X.breath.hp); assert.ok(e.watcherFight.breath); assert.equal(g.message, X.text.breath);
  const F = e.watcherFight; assert.deepEqual([F.fields, F.fall, F.gaze, F.cut, F.fold, F.blink, F.frozen], [[], null, null, null, null, null, []]);
  assert.ok(!g.projectiles.some((q) => q.watcherShot), 'its shots gone'); const touch = g.map.objects.find((o) => o.kind === 'watcherTouch');
  assert.ok(touch && touch.x === X.arena.centre.x + X.breath.touch.dx && touch.y === X.arena.centre.y + X.breath.touch.dy); assert.deepEqual(validActions(touch, s), ['touch']);
  // a blow within the grace is held again
  strike(g, e); assert.equal(e.dead, false); assert.equal(watcherBreathHold(e, s), 'held');
  // it does nothing while it breathes: no fields, no gaze, no blink, however long one stands at its lid
  const hp0 = 1e7; now = run(g, 3, now, { x: 16, y: 16.4 }); assert.equal(e.dead, false); assert.deepEqual(e.watcherFight.fields, []); assert.equal(e.watcherFight.gaze, null); assert.equal(e.watcherFight.blink, null); assert.equal(g.player.hp, hp0);
  // touched
  g.player.x = touch.x; g.player.y = touch.y; const r = g.interact(null, touch.id);
  assert.equal(r.ok, true); assert.equal(r.gate, true); assert.equal(e.dead, true);
  const w = s.watcher; assert.equal(w.felled, 1); assert.equal(w.ascended, true); assert.equal(w.gates, 1); assert.equal(w.ending, 'gate'); assert.equal(w.offer.length, 3, 'its boon, as the Lid gives');
  assert.equal(stageOf(s), stage0 + STAGES.watched, 'the Watched stage'); assert.equal(threatMax(s), 15); assert.equal(watcherEnded(s), true);
  assert.ok(s.narrative.journal.some((j) => j.recordId === 'watcher-beat:gate')); assert.ok(!s.narrative.journal.some((j) => j.recordId === 'watcher-beat:felled'), 'not The Lid Comes Down');
  assert.equal(s.scenes.pending?.sceneId, 'watcher-gate'); assert.ok(g.questNotices.some((n) => n.title === X.text.gate));
  assert.ok(!g.map.objects.some((o) => o.kind === 'watcherTouch')); assert.equal(watcherFelled(s, 1600, 0, 'gate'), false, 'once per eye');
  // the next frame: awake at the Refuge, Through Your Own Eyes behind it
  run(g, 2 / 30, now); assert.equal(g.area, 'overworld'); assert.equal(s.watcher.woke, true); assert.deepEqual(s.scenes.waiting, ['watcher-own-eyes']);
  assert.ok(!watcherBeatsOwed(s).some((b) => b.id === 'felled' || b.id === 'gate'), 'the Lid\'s beat never passed, the gate\'s playing');
  const lore = watcherKnown(s).map((q) => q.title); assert.ok(!lore.includes('The Lid Comes Down'));
  s.scenes.witnessed = { ...s.scenes.witnessed, 'watcher-gate': true }; assert.ok(watcherKnown(s).some((q) => q.title === 'Through the Gate'), 'the spider, once seen');
});

test('a save made on its last breath resumes it exactly, the Touch still at the pupil', () => {
  const s = all(atEye('W9-RESUME')), g = walkIn(s), e = boss(g); s.scenes.pending = null;
  run(g, 1); toLast(g, e); strike(g, e); run(g, .5);
  const F = copy(e.watcherFight); g.snapshotArea(false); const s2 = migrateSave(copy(s)), g2 = new Game(s2, 0); g2.rx = g.rx; g2.ry = g.ry; g2.loadArea('dungeon', false);
  const e2 = boss(g2); assert.deepEqual(e2.watcherFight, F); assert.equal(e2.hp, X.breath.hp); assert.ok(g2.map.objects.some((o) => o.kind === 'watcherTouch'));
  // the grace is counted on, not afresh: past it a blow is the Lid
  run(g2, X.breath.grace); strike(g2, e2); assert.equal(e2.dead, true); assert.equal(s2.watcher.ending, 'lid');
});

test('migration: ascended, gates and ending normalised only when present; unknown fields kept', () => {
  const s = fresh('W9-MIG'); const base = migrateSave(copy(s)).watcher; assert.ok(!('ascended' in base) && !('gates' in base) && !('ending' in base));
  s.watcher = { ...s.watcher, felled: 2, ascended: 'yes', gates: 5, ending: 'nonsense', mystery: { kept: 1 } };
  const m = migrateSave(copy(s)).watcher; assert.ok(!('ascended' in m)); assert.equal(m.gates, 2); assert.ok(!('ending' in m)); assert.deepEqual(m.mystery, { kept: 1 });
  const n = migrateSave(copy({ ...s, watcher: { ...s.watcher, felled: 1, ascended: true, gates: 0, ending: 'gate' } })).watcher; assert.equal(n.ascended, true); assert.equal(n.gates, 1, 'ascended: at least one gate'); assert.equal(n.ending, 'gate');
  assert.equal(watcherGates({ watcher: { felled: 1, gates: 4 } }), 1);
  const w = ensureWatcher(fresh('W9-MIG2')); assert.ok(!('ascended' in w));
});

test('the scene and its painting: Through the Gate, three shots, no words spoken; the beat in the Coda', () => {
  const d = SCENE_DEFINITIONS['watcher-gate']; assert.ok(d && d.title === 'Through the Gate' && d.shots.length === 3 && d.replay && d.skippable);
  assert.ok(d.shots.some((q) => q.scene === 'gateMosaic')); assert.ok(GAME_STORY_SCENES.gateMosaic); for (let v = 0; v < 3; v++) assert.ok(storyScene('gateMosaic', v)?.layers?.length);
  assert.ok(d.shots.every((q) => !/[“"]/.test(q.caption)));
  const b = WATCHER_ARC.beats.find((q) => q.id === 'gate'); assert.equal(b.movement, 'Coda'); assert.equal(b.scene, 'watcher-gate');
  assert.ok(WATCHER_ARC.beats.findIndex((q) => q.id === 'gate') < WATCHER_ARC.beats.findIndex((q) => q.id === 'woke'));
});
