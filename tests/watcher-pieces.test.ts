// The Watcher's arc, step 3b (docs/narrative-bible.md section 9, the witness table's middle column; 2026-12-15): the beats inside
// the pieces. The fourth bell's Glimpse ends at a shrine; link six carries a second slip (a new line, Corwin's note unchanged); from
// the fourth torn page an eyelid is drawn in the margin; the third sighting stands at a Watcher's Shrine (a placement: new sections
// only, pinned atlas `secondShrine`); from the third thread ended the Tome's book carries a watermark. Through real Game
// interactions; deterministic; old journeys and every crossing unchanged; save and migration; the spider.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, generatePinnedDungeon } from '../src/game.ts';
import { WATCHER_PIECES, WATCHER_PIECE_RULES, watcherPieces, watcherWatermarked, watcherKnown, watcherEntries } from '../src/watcher-arc.ts';
import { BELL_SHRINE, bellsRung, BELL_GLIMPSES } from '../src/bells.ts';
import { PAGE_EYELID, pagesFound } from '../src/torn-pages.ts';
import { SURVEYOR_SIXTH, SURVEYOR_NOTES } from '../src/surveyor.ts';
import { SECOND_WAYFARER, SECOND_SIGHTINGS, SECOND_SHRINE_SIGHTING, secondSightingAfter, secondShrineDue, ensureSecondWayfarer } from '../src/second-wayfarer.ts';
import { THREADS, THREAD_ORDER, threadsDone } from '../src/threads.ts';
import { READING_ORDER } from '../src/lore.ts';
import { knownLore } from '../src/hunter-rules.ts';

const fresh = (seed) => { const s = freshSave(); s.seed = seed; return s; };
const copy = (s) => JSON.parse(JSON.stringify(s));
const here = (g) => ({ x: g.player.x, y: g.player.y });
const bell = (g, n, dungeonId) => { const o = { id: `bell-${n}`, kind: 'crackedBell', bell: n, ...here(g), state: 'waiting', actions: ['ring'], dungeonId }; g.map.objects.push(o); return o; };
const page = (g, reading, dungeonId) => { const o = { id: `torn-page-${reading}`, kind: 'tornPage', reading, ...here(g), state: 'waiting', actions: ['read'], dungeonId }; g.map.objects.push(o); return o; };
const link = (g, dungeonId) => { const o = { id: `surveyor-link-${dungeonId}`, kind: 'surveyorLink', ...here(g), state: 'lying', actions: ['take'], dungeonId }; g.map.objects.push(o); return o; };
const relic = (g, id, dungeonId) => { const o = { id: `thread-${id}-${dungeonId}`, kind: 'threadRelic', thread: id, ...here(g), dungeonId, state: 'waiting', actions: ['read'] }; g.map.objects.push(o); return o; };
const line = (s, id) => s.narrative.journal.find((j) => j.recordId === `${WATCHER_PIECE_RULES.prefix}${id}`);
const load = (s, rx, ry) => { const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };

test('the table: five beats, one for each witness that has one inside its pieces, quiet and original', () => {
  assert.deepEqual(WATCHER_PIECES.map((p) => [p.id, p.witness]), [['bell', 'bells'], ['link', 'chain'], ['page', 'pages'], ['sighting', 'second'], ['watermark', 'threads']]);
  const words = [...WATCHER_PIECES.map((p) => p.line), BELL_SHRINE.line, PAGE_EYELID.line, SURVEYOR_SIXTH.slip, SECOND_SHRINE_SIGHTING].join(' ');
  assert.doesNotMatch(words, /unlock|density|is made of|remember|forget|the Corridor is|Lidwarden/i);
  for (const p of WATCHER_PIECES) assert.ok(p.line.length > 40 && p.line.length < 240, p.id);
  assert.equal(BELL_SHRINE.at, 4); assert.equal(PAGE_EYELID.from, 4); assert.equal(SURVEYOR_SIXTH.at, 6); assert.equal(SECOND_WAYFARER.shrine.at, 2); assert.equal(WATCHER_PIECE_RULES.watermarkFrom, 3);
});

test('the fourth bell rung, whichever it is, ends its Glimpse passing a shrine; the others do not', () => {
  const s = fresh('PIECE-BELL'), g = new Game(s, 0); g.enemies = [];
  for (const [k, n] of [[1, 6], [2, 2], [3, 7], [4, 3], [5, 1]].map(([k, n]) => [k, n])) {
    const r = g.interact('ring', bell(g, n, `dungeon:PIECE-BELL:g1:${k}:${k}:a`).id); assert.ok(r.ok);
    assert.equal(r.message.includes(BELL_SHRINE.line), k === 4, `ring ${k}`); assert.ok(r.message.includes(BELL_GLIMPSES[n].lines[0]), 'the Glimpse itself as it was');
    assert.equal(!!line(s, 'bell'), k >= 4);
  }
  assert.equal(bellsRung(s).length, 5); assert.equal(s.narrative.journal.filter((j) => j.recordId === 'watcher-piece:bell').length, 1);
});

test('link six: a second slip, its own new line under The Watcher; Corwin\'s note itself is unchanged', () => {
  const s = fresh('PIECE-LINK'), g = new Game(s, 0);
  for (let k = 1; k <= 7; k++) { const r = g.interact('take', link(g, `dungeon:PIECE-LINK:g1:${k}:-${k}:d`).id); assert.ok(r.ok);
    assert.equal(g.message.includes(SURVEYOR_SIXTH.slip), k === 6, `link ${k}`); assert.equal(!!line(s, 'link'), k >= 6); }
  const six = s.narrative.journal.find((j) => j.recordId === 'surveyor:5'); assert.equal(six.text, `Link 6 of 12. "${SURVEYOR_NOTES[5]}"`, 'the note as it always was');
  assert.match(line(s, 'link').text, /It measured back/);
});

test('from the fourth torn page on, the eyelid in the margin', () => {
  const s = fresh('PIECE-PAGE'), g = new Game(s, 0);
  READING_ORDER.slice(0, 5).forEach((reading, i) => { const r = g.interact('read', page(g, reading, `dungeon:PIECE-PAGE:g1:${i}:2:p`).id); assert.ok(r.first);
    assert.equal(r.message.includes(PAGE_EYELID.line), i + 1 >= 4, `page ${i + 1}`); });
  assert.equal(pagesFound(s).length, 5); assert.ok(line(s, 'page'));
  const again = g.interact('read', g.map.objects.find((o) => o.kind === 'tornPage').id); assert.equal(again.first, false); assert.ok(!again.message.includes(PAGE_EYELID.line), 'a page read again is only the page');
});

test('from the third thread ended, the watermark: its line once, and the books ended third and later carry it', () => {
  const s = fresh('PIECE-THREAD'), g = new Game(s, 0), ids = THREAD_ORDER.slice(0, 4); s.lore.threads ||= {};
  ids.forEach((id, n) => { s.lore.threads[id] = THREADS[id].pieces.slice(1).map((_, i) => `dungeon:PIECE-THREAD:g1:${i}:${n}:${id}`);
    const r = g.interact('read', relic(g, id, `dungeon:PIECE-THREAD:g1:9:${n}:last`).id); assert.ok(r.done, g.message);
    assert.equal(!!line(s, 'watermark'), n + 1 >= 3, `thread ${n + 1}`); });
  assert.equal(threadsDone(s).length, 4); assert.deepEqual([...watcherWatermarked(s)], ids.slice(2));
  assert.deepEqual([...watcherWatermarked(fresh('X'))], []);
});

// The trail with its third sighting waiting, its section `at` (worked out from the seed as the trail does).
function trailAtThird(seed) {
  const s = fresh(seed), a = { rx: 30, ry: 12 }, b = secondSightingAfter(seed, a, 1), c = secondSightingAfter(seed, b, 2);
  s.lore.second = { begun: `dungeon:${seed}:g1:20:9:x`, trail: [a, b, c], found: 2, passed: [] }; ensureSecondWayfarer(s);
  return { s, at: c };
}
test('the third sighting stands at a Watcher\'s Shrine: on new ground only, pinned, what she left at its foot, the same every visit', () => {
  let n = 0;
  for (let i = 0; i < 16; i++) {
    const { s, at } = trailAtThird(`PIECE-SIGHT-${i}`); assert.equal(secondShrineDue(s, at.rx, at.ry), true);
    const g = load(s, at.rx, at.ry), shrine = g.map.objects.find((o) => o.kind === 'watcherTomb' && o.where === 'shrine'), tr = g.map.objects.find((o) => o.kind === 'secondTrace' && o.index === 2);
    assert.ok(shrine, `${i}: the shrine stands`); assert.equal(s.atlas[`${at.rx},${at.ry}`].secondShrine, SECOND_WAYFARER.shrine.version);
    if (!tr) continue;
    if (Math.hypot(tr.x - shrine.x, tr.y - shrine.y) > 3.2) { assert.equal(s.lore.second.shrine, undefined, `${i}: no dry ground at the shrine: seen where she always was`); assert.equal(g.message, SECOND_SIGHTINGS[2]); continue; }
    n++; assert.equal(s.lore.second.shrine, true);
    assert.equal(g.message, `${SECOND_SIGHTINGS[2]} ${SECOND_SHRINE_SIGHTING}`);
    g.player.x = tr.x; g.player.y = tr.y; const r = g.interact('read', tr.id); assert.ok(r.first); assert.equal(s.lore.second.found, 3); assert.ok(line(s, 'sighting'), 'its line under The Watcher');
    const again = load(s, at.rx, at.ry); assert.deepEqual(again.map.objects.find((o) => o.kind === 'watcherTomb' && o.where === 'shrine'), shrine); assert.deepEqual(again.map.objects.find((o) => o.kind === 'secondTrace' && o.index === 2) && [tr.x, tr.y], [tr.x, tr.y]);
  }
  assert.ok(n >= 10, `${n}`);
});

test('old journeys unchanged: a third sighting\'s section seen before keeps what it had; no other section or crossing changes', () => {
  const { s, at } = trailAtThird('PIECE-OLD'), snap = (g) => JSON.stringify({ tiles: g.map.tiles, objects: g.map.objects.filter((o) => o.kind !== 'secondTrace'), spawns: g.map.enemySpawns }, (k, v) => (k === 'leaveAfter' || k === 'linesLeft' ? undefined : v));
  // Seen before (under story version 1): no shrine, no pin; the section as it was without the trail.
  const t = copy(s), none = copy(s); delete none.lore.second; const first = load(none, at.rx, at.ry), was = copy(none.atlas[`${at.rx},${at.ry}`]);
  t.atlas = { ...(t.atlas || {}), [`${at.rx},${at.ry}`]: was }; const seen = load(t, at.rx, at.ry);
  assert.equal(t.atlas[`${at.rx},${at.ry}`].secondShrine, undefined); assert.equal(t.lore.second.shrine, undefined); assert.equal(snap(seen), snap(first));
  // Sections round it, and the other sightings' sections, are the same with the trail as without it.
  let same = 0; for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) { if (!dx && !dy) continue; const a = load(copy(none), at.rx + dx, at.ry + dy), b = load(copy(s), at.rx + dx, at.ry + dy); assert.equal(snap(a), snap(b)); same++; }
  assert.equal(same, 24);
  // Crossings: the pieces' beats place nothing; every bell, page, link, footprint and relic lies where it did, with every beat passed.
  const full = fresh('PIECE-CROSS'); full.lore.bells = '1234'; full.lore.surveyor = { links: [0, 1, 2, 3, 4, 5], where: {} };
  const plain = fresh('PIECE-CROSS'); watcherPieces(full);
  for (let k = 0; k < 400; k++) { const id = `dungeon:PIECE-CROSS:g1:${10 + (k % 40)}:${-20 + Math.floor(k / 40)}:${k % 3}`; const a = generatePinnedDungeon(copy(plain), id), b = generatePinnedDungeon(copy(full), id); assert.equal(JSON.stringify(a.objects), JSON.stringify(b.objects)); }
});

test('journeys from before take the lines with their next witness piece, never on load; save and migration keep everything', () => {
  const s = fresh('PIECE-SAVE'); s.lore.bells = '12345'; s.lore.surveyor = { links: [0, 1, 2, 3, 4, 5, 6], where: {} };
  const m = migrateSave(copy(s)); assert.equal(watcherEntries(m).length, 0, 'loading writes nothing'); const g = new Game(m, 0); assert.equal(watcherEntries(m).length, 0);
  g.interact('ring', bell(g, 6, 'dungeon:PIECE-SAVE:g1:3:3:z').id); assert.ok(line(m, 'bell') && line(m, 'link'), 'with the next piece');
  const order = m.narrative.journal.map((j) => j.recordId); assert.ok(order.indexOf('watcher-piece:bell') < order.indexOf('watcher-piece:link'), 'in the table\'s order');
  const { s: t, at } = trailAtThird('PIECE-SAVE2'); load(t, at.rx, at.ry); const back = migrateSave(copy(t)); assert.equal(back.lore.second.shrine, true); assert.equal(back.atlas[`${at.rx},${at.ry}`].secondShrine, 1);
  assert.deepEqual(watcherPieces(copy(back)), [], 'the sighting\'s beat waits for the trace to be read');
});

test('the spider: a piece\'s line only once written', () => {
  const s = fresh('PIECE-SPIDER'); s.lore.bells = '1234';
  assert.doesNotMatch(JSON.stringify([watcherKnown(s), knownLore(s, { topic: 'watcher' })]), /eye cut in its lid|measured back|eye with its lid shut|watermark/i);
  watcherPieces(s); const known = JSON.stringify(watcherKnown(s)); assert.match(known, /eye cut in its lid/); assert.doesNotMatch(known, /measured back|watermark/i);
  const snapS = JSON.stringify(s); watcherKnown(s); knownLore(s, { topic: 'watcher' }); assert.equal(JSON.stringify(s), snapS);
});
