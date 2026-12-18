// Two fixes to the Watcher's arc (docs/narrative-bible.md section 9; Tim, 2026-12-16):
// 1. Wenna's suit, where her last sighting passed at sea: there is no body to fold it at, so her suit comes ashore on the nearest section
//    that is not open sea (watcher-hidden.ts WATCHER_HIDDEN.shore), and *Fold her suit and carry it* is offered there. Still never listed.
//    Nothing else is laid or moved anywhere (swept here on synthetic ground; the real-load before/after sweep is in the report).
// 2. An unchosen Watcher boon is kept: a second felling queues its offer behind the first (watcher.offers), and the Journal shows
//    them one at a time; a save from before, whose second felling overwrote the first offer, is given the lost one back on load.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { openSeaSection } from '../src/landscape.ts';
import { SECOND_WAYFARER, ensureSecondWayfarer } from '../src/second-wayfarer.ts';
import { validActions } from '../src/interactions.ts';
import { WATCHER_HIDDEN, secondShoreDue, secondShoreChoose, laySecondShoreSuit, secondSuitOffered, foldSecondSuit, suitCarried, watcherHiddenHeld } from '../src/watcher-hidden.ts';
import { WATCHER_ARC, ensureWatcher, uncutKey, watcherBoonOffer } from '../src/watcher-arc.ts';
import { watcherFelled, chooseWatcherBoon } from '../src/watcher-fight.ts';

import { mainSource, MENU_MODULES } from "./main-source.ts";
const H = WATCHER_HIDDEN, S = H.shore, LAST = SECOND_WAYFARER.sightings - 1;
const fresh = (seed) => { const s = freshSave(); s.seed = seed; return s; };
const copy = (s) => JSON.parse(JSON.stringify(s));
const land = () => ({ width: 32, height: 32, objects: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false })) });
const water = () => { const m = land(); for (const t of m.tiles) t.kind = 'water'; return m; };
const SEA = { rx: 40, ry: 6 };
const trail = (sea = SEA) => Array.from({ length: SECOND_WAYFARER.sightings }, (_, i) => (i === LAST ? sea : { rx: sea.rx - 15 + i * 3, ry: sea.ry + 1 }));
// A trail in a given state: 'mid' (three found), 'land' (done at her body), 'sea' (done, the last passed at sea), 'carried' (sea, suit taken).
function trailSave(seed, state, sea = SEA) {
  const s = fresh(seed); if (state === 'none') return s;
  s.lore.second = { begun: 'dungeon:x:g1:3:0:a', trail: trail(sea), found: state === 'mid' ? 3 : SECOND_WAYFARER.sightings, passed: state === 'sea' || state === 'carried' ? [LAST] : [], ...(state === 'carried' ? { suit: true } : {}) };
  ensureSecondWayfarer(s); return s;
}

test('her suit ashore: owed only where the last sighting passed at sea and the suit is not carried; the nearest section not barred is chosen once and kept', () => {
  for (const st of ['none', 'mid', 'land', 'carried']) assert.equal(secondShoreDue(trailSave('SH-D', st)), false, st);
  const s = trailSave('SH-D', 'sea'); assert.equal(secondShoreDue(s), true);
  // all ring-1 sections barred but one: that one, whatever the roll
  const only = { rx: SEA.rx - 1, ry: SEA.ry + 1 }, barred = (x, y) => Math.max(Math.abs(x - SEA.rx), Math.abs(y - SEA.ry)) <= 1 && !(x === only.rx && y === only.ry);
  const sh = secondShoreChoose(s, barred); assert.deepEqual([sh.rx, sh.ry], [only.rx, only.ry]); assert.equal(sh.v, S.version);
  assert.equal(secondShoreChoose(s, () => true), sh, 'kept once chosen, whatever is asked after');
  // with nothing barred: one of the four nearest (distance 1), never the sea section itself; the same for the same seed
  const a = secondShoreChoose(trailSave('SH-E', 'sea'), () => false), b = secondShoreChoose(trailSave('SH-E', 'sea'), () => false);
  assert.equal(Math.abs(a.rx - SEA.rx) + Math.abs(a.ry - SEA.ry), 1); assert.deepEqual(a, b);
  // nearest first: a ring of sea two wide round it, then land
  const c = secondShoreChoose(trailSave('SH-F', 'sea'), (x, y) => (x - SEA.rx) ** 2 + (y - SEA.ry) ** 2 <= 8); assert.equal((c.rx - SEA.rx) ** 2 + (c.ry - SEA.ry) ** 2, 9);
  // all sea in reach: none chosen, nothing laid
  const t = trailSave('SH-G', 'sea'); assert.equal(secondShoreChoose(t, () => true), null); assert.equal(laySecondShoreSuit(land(), t, SEA.rx + 1, SEA.ry, () => true), null);
});

test('her suit ashore: laid on the shore section only, on ground nearest the edge toward the sea, its spot pinned; a shore with no ground is skipped', () => {
  const s = trailSave('SH-L', 'sea'), barred = (x, y) => !(x === SEA.rx - 1 && y === SEA.ry);
  assert.equal(laySecondShoreSuit(land(), s, SEA.rx + 3, SEA.ry, barred), null, 'not on another section');
  const m = land(), r = laySecondShoreSuit(m, s, SEA.rx - 1, SEA.ry, barred); assert.ok(r?.first); const o = r.object;
  assert.equal(o.kind, S.kind); assert.deepEqual(o.actions, ['inspect']); assert.ok(o.x >= 27, `toward the sea, east: ${o.x}`); assert.equal(m.objects.length, 1);
  assert.deepEqual([s.lore.second.shore.x, s.lore.second.shore.y], [o.x, o.y]);
  assert.equal(laySecondShoreSuit(m, s, SEA.rx - 1, SEA.ry, barred), null, 'once per map');
  const again = laySecondShoreSuit(land(), s, SEA.rx - 1, SEA.ry, barred); assert.equal(again.first, false); assert.deepEqual([again.object.x, again.object.y], [o.x, o.y], 'pinned');
  // offered, and the trace's own actions unchanged
  assert.equal(secondSuitOffered(s, o), true); assert.deepEqual(validActions(o, s), ['inspect', 'fold']); assert.deepEqual(o.actions, ['inspect']);
  // a shore that is all water after all: skipped, the next nearest chosen
  const t = trailSave('SH-W', 'sea'), two = (x, y) => !((x === SEA.rx - 1 || x === SEA.rx + 1) && y === SEA.ry);
  const first = secondShoreChoose(t, two), at = { rx: first.rx, ry: first.ry }; assert.equal(laySecondShoreSuit(water(), t, at.rx, at.ry, two), null);
  assert.deepEqual(t.lore.second.shore.skip, [at]); const next = secondShoreChoose(t, two); assert.notDeepEqual([next.rx, next.ry], [at.rx, at.ry]);
  assert.ok(laySecondShoreSuit(land(), t, next.rx, next.ry, two)?.first);
  // carried: never laid again
  const c = trailSave('SH-L', 'carried'); assert.equal(laySecondShoreSuit(land(), c, SEA.rx - 1, SEA.ry, barred), null);
});

test('her suit ashore: a sweep of synthetic ground lays nothing anywhere but the one shore section of a journey owed it', () => {
  let pairs = 0, laid = 0;
  for (let i = 0; i < 400; i++) {
    const st = ['none', 'mid', 'land', 'sea', 'carried'][i % 5], s = trailSave(`SH-SWEEP-${i}`, st), barred = (x, y) => ((x * 7 + y * 13 + i) % 5) < 2; // a ragged coast
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      const rx = SEA.rx + dx, ry = SEA.ry + dy, m = land(); m.objects.push({ id: 'x', kind: 'rock', x: 5, y: 5 }); const before = JSON.stringify(m);
      const r = laySecondShoreSuit(m, s, rx, ry, barred); pairs++;
      const sh = s.lore.second?.shore, isShore = st === 'sea' && sh && sh.rx === rx && sh.ry === ry;
      if (r) { laid++; assert.ok(isShore, `${st} ${rx},${ry}`); assert.equal(m.objects.length, 2); assert.equal(JSON.stringify(m.objects[0]), JSON.stringify({ id: 'x', kind: 'rock', x: 5, y: 5 }), 'nothing there moved'); }
      else assert.equal(JSON.stringify(m), before, `${st} ${rx},${ry}: untouched`);
      if (st !== 'sea') assert.equal(s.lore.second?.shore, undefined, `${st}: no shore kept`);
    }
  }
  assert.ok(pairs >= 48000, `${pairs}`); assert.equal(laid, 80 * 1, 'once for each journey owed it (laid again on each fresh map of the same section only)');
});

test('her suit ashore, in the game: the sea passes the last sighting, the nearest shore holds it, Act offers the fold, folded it is carried and gone; the condition holds', () => {
  const seed = 'SH-GAME'; let s = null, g = null, sea = null;
  for (let r = 20; r < 90 && !s?.lore?.second?.passed?.includes(LAST); r++) for (let k = 0; k < r && !s?.lore?.second?.passed?.includes(LAST); k++) {
    if (!openSeaSection(seed, r, k)) continue; sea = { rx: r, ry: k };
    s = fresh(seed); s.lore.second = { begun: 'dungeon:x:g1:3:0:a', trail: trail(sea), found: LAST, passed: [] }; g = new Game(s, 0); g.rx = sea.rx; g.ry = sea.ry; g.loadArea('overworld', false);
  }
  assert.ok(s.lore.second.passed.includes(LAST), 'a sea that passes it'); assert.equal(suitCarried(s), false);
  const sh = s.lore.second.shore; assert.ok(sh && Number.isInteger(sh.rx), 'chosen on arrival');
  assert.ok(!g.map.objects.some((o) => o.kind === S.kind), 'not on the sea');
  g.rx = sh.rx; g.ry = sh.ry; g.loadArea('overworld', false); const o = g.map.objects.find((q) => q.kind === S.kind); assert.ok(o, 'ashore'); assert.equal(g.message, S.seen);
  assert.equal(g.map.objects.at(-1), o, 'laid after everything else in the section');
  g.player.x = o.x; g.player.y = o.y; const r0 = g.interact(null, o.id); assert.equal(r0.ok, true); assert.equal(g.interactionRequested, o.id); assert.equal(o.actionLabels.fold, H.suit.label);
  assert.equal(g.interact('inspect', o.id).message, S.lore);
  const r = g.interact('fold', o.id); assert.equal(r.ok, true); assert.equal(r.message, S.folded); assert.equal(suitCarried(s), true); assert.ok(!g.map.objects.includes(o), 'gone from the shore');
  assert.ok(watcherHiddenHeld(s).includes('suit'));
  g.loadArea('overworld', false); assert.ok(!g.map.objects.some((q) => q.kind === S.kind), 'not laid again'); assert.equal(foldSecondSuit(s, o).message, H.suit.already);
  // a save holding it resumes it: kept through migration, unknown fields too
  const m = migrateSave(copy(s)); assert.deepEqual(m.lore.second.shore, s.lore.second.shore);
});

test('her suit ashore: normalised additively (kept only on a trail done at sea, sections whole, unknown fields kept); never listed', () => {
  const s = trailSave('SH-N', 'sea'); s.lore.second.shore = { v: 1, rx: 41, ry: 6, x: 3.5, y: 4, skip: [{ rx: 1, ry: 2 }, 'x', { rx: 1.5, ry: 0 }], mystery: 7 };
  ensureSecondWayfarer(s); assert.deepEqual(s.lore.second.shore, { v: 1, rx: 41, ry: 6, skip: [{ rx: 1, ry: 2 }], mystery: 7 }, 'a broken spot is laid again');
  const land1 = trailSave('SH-N', 'land'); land1.lore.second.shore = { v: 1, rx: 1, ry: 1 }; ensureSecondWayfarer(land1); assert.ok(!('shore' in land1.lore.second));
  const bad = trailSave('SH-N', 'sea'); bad.lore.second.shore = 'yes'; ensureSecondWayfarer(bad); assert.ok(!('shore' in bad.lore.second));
  assert.equal(migrateSave(copy(trailSave('SH-N', 'sea'))).lore.second.shore, undefined, 'nothing added by a load');
  for (const f of ['src/main.ts', ...MENU_MODULES.map((m) => `src/${m}`), 'src/hunter-lore.ts', 'src/hunter-rules.ts']) assert.ok(!readFileSync(f, 'utf8').includes('secondShoreSuit'), f);
});

// A journey at the eye's felling, as the arc leaves it (no Game needed).
function felledReady(seed) {
  const s = fresh(seed); s.lore.bells = '1'; uncutKey(s, 'bells');
  Object.assign(s.watcher, { begun: true, target: { rx: 1500, ry: 0 }, sites: { lid: { rx: 1, ry: 1 }, eye: { X: 2, Y: 2 }, slash: { rx: 3, ry: 3 }, tools: { rx: 4, ry: 4 } } });
  ensureWatcher(s); assert.equal(s.watcher.begun, true); return s;
}

test('an unchosen Watcher boon is kept: a second felling queues behind it, each is chosen in turn, the Journal shows one at a time', () => {
  const s = felledReady('WB-Q');
  assert.equal(watcherFelled(s, 1500, 0), true); const first = [...s.watcher.offer]; assert.deepEqual(first, watcherBoonOffer(s.seed, 1)); assert.equal(s.watcher.offers, undefined);
  assert.equal(watcherFelled(s, 2600, 1), true); assert.deepEqual(s.watcher.offer, first, 'the first still shown'); assert.deepEqual(s.watcher.offers, [watcherBoonOffer(s.seed, 2)]);
  assert.deepEqual(migrateSave(copy(s)).watcher.offers, s.watcher.offers, 'kept through a load');
  assert.equal(chooseWatcherBoon(s, watcherBoonOffer(s.seed, 2).find((id) => !first.includes(id)) ?? 'nonsense'), false, 'only from the one shown');
  assert.equal(chooseWatcherBoon(s, first[0]), true); assert.deepEqual(s.watcher.offer, watcherBoonOffer(s.seed, 2), 'the next comes up'); assert.ok(!('offers' in s.watcher));
  assert.equal(chooseWatcherBoon(s, s.watcher.offer[1]), true); assert.deepEqual(s.watcher.offer, []); assert.equal(s.watcher.boons.length, 2);
  assert.equal(migrateSave(copy(s)).watcher.offer.length, 0, 'nothing owed, nothing offered');
  // chosen at once: no queue ever (as before)
  const t = felledReady('WB-Q2'); watcherFelled(t, 1500, 0); chooseWatcherBoon(t, t.watcher.offer[0]); watcherFelled(t, 2600, 1); assert.deepEqual(t.watcher.offer, watcherBoonOffer(t.seed, 2)); assert.ok(!('offers' in t.watcher));
  // the Journal: the shown offer, with how many wait behind it
  const main = mainSource(); assert.match(main, /offer=Array\.isArray\(w\.offer\)/); assert.match(main, /more after this/);
  assert.equal(WATCHER_ARC.boonOffer, 3);
});

test('an unchosen Watcher boon: a save from before the queue, whose second felling overwrote the first offer, is given the lost one back; unknown fields kept', () => {
  const s = felledReady('WB-M'); Object.assign(s.watcher, { felled: 2, at: [1500, 2600], boons: [], offer: watcherBoonOffer(s.seed, 2), mystery: { kept: 1 } });
  const m = migrateSave(copy(s)).watcher; assert.deepEqual(m.offer, watcherBoonOffer(s.seed, 2), 'the one it held still shown'); assert.deepEqual(m.offers, [watcherBoonOffer(s.seed, 1)], 'the lost one behind it');
  assert.deepEqual(m.mystery, { kept: 1 });
  const one = felledReady('WB-M1'); Object.assign(one.watcher, { felled: 2, at: [1500, 2600], boons: ['unread'], offer: watcherBoonOffer(one.seed, 2) });
  const n = migrateSave(copy(one)).watcher; assert.deepEqual(n.offer, watcherBoonOffer(one.seed, 2)); assert.ok(!('offers' in n), 'owed one, holds one');
  const junk = felledReady('WB-J'); Object.assign(junk.watcher, { felled: 1, at: [1500], boons: [], offer: ['open-eye'], offers: [['nope'], 'x', ['unread', 'unread']] });
  const j = migrateSave(copy(junk)).watcher; assert.deepEqual(j.offer, ['open-eye']); assert.ok(!('offers' in j), 'cut to what is owed');
  const never = migrateSave(copy(felledReady('WB-N'))).watcher; assert.ok(!('offer' in never) && !('offers' in never), 'a journey that never reached the eye keeps exactly what it had');
});
