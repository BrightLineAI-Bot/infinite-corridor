// Tesseract refinement (Tim, 2026-11-30: "Not levelling the Tesseracts. I mean refining them by rerolling specific attributes, so
// they get stronger, paid in Divine Viscera"; tesseract-refine.ts). One chosen line of a glyph cut again by its own rules, at Sela's
// forge, any smith and the Transit dais (after its free reroll), for 3 Divine Viscera plus 1 for each earlier refinement of that
// glyph, at most 10. Deterministic per seed, glyph, refinement count and line: a reload never fishes for a better roll.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { TESSERACTS, grantTesseract, ensureTesseracts, rerollTesseractLine } from '../src/tesseracts.ts';
import { TESSERACT_REFINE, refinePrice, refinesOf, refineSource, refineTesseract, refineView, refineRange, refineRoll, atBest } from '../src/tesseract-refine.ts';
import { tesseractLine } from '../src/tesseracts.ts';
import { PENTAGON } from '../src/pentagon.ts';

const withGlyphs = (seed = 'REFINE', viscera = 100) => { const s = freshSave(); s.seed = seed; s.skylands = { ...(s.skylands || {}), viscera };
  grantTesseract(s, 'test:refine:a', 'regent', 0, 'a test'); grantTesseract(s, 'test:refine:b', 'deep', 3, 'a test'); return s; };
const clone = (q) => JSON.parse(JSON.stringify(q));

test('the price is a table: 3, then 1 more for each earlier refinement of that glyph, at most 10', () => {
  assert.deepEqual({ ...TESSERACT_REFINE }, { base: 3, step: 1, cap: 10, stream: 'tesseract-refine:v1' });
  assert.deepEqual([0, 1, 2, 6, 7, 8, 50].map((n) => refinePrice({ refines: n })), [3, 4, 5, 9, 10, 10, 10]);
  assert.equal(refinePrice({}), 3); assert.equal(refinesOf({ refines: -2 }), 0); assert.equal(refinesOf({ refines: 2.7 }), 2);
  assert.equal(PENTAGON.finale.reroll.free, 1, 'the dais keeps its free reroll'); assert.equal(PENTAGON.finale.reroll.paid, undefined, 'its one paid reroll is now refinement');
});

test('refining charges the glyph\'s price, rolls only the chosen line\'s value in its own range (same effect, same side), keeps the better, and raises the next price', () => {
  let s = null, uid = null; for (let k = 0; k < 50 && !s; k++) { const q = withGlyphs(`REFINE${k}`); if (!q.tesseracts.owned[0].lines.some(atBest)) { s = q; uid = q.tesseracts.owned[0].uid; } }
  assert.ok(s, 'a glyph with no line at its best');
  for (const i of [0, 1, 2, 3]) {
    let g = s.tesseracts.owned.find((q) => q.uid === uid); const before = clone(g.lines), held = s.skylands.viscera, price = refinePrice(g), n = refinesOf(g);
    assert.equal(refineSource(g, i), `tesseract-refine:v1:${uid}:${n}:${i}`); const v = refineRoll(s.seed, refineSource(g, i), before[i]), R = refineRange(before[i]);
    assert.ok(v >= R.lo - 1e-9 && v <= R.hi + 1e-9, 'inside the range');
    const r = refineTesseract(s, uid, i); assert.ok(r.ok, r.message); g = s.tesseracts.owned.find((q) => q.uid === uid);
    assert.equal(r.cost, price); assert.equal(s.skylands.viscera, held - price, 'charged'); assert.equal(r.held, s.skylands.viscera);
    assert.equal(g.lines[i].k, before[i].k, 'the same effect'); assert.equal(g.lines[i].bad, before[i].bad, 'the same side');
    const better = before[i].bad ? v < before[i].v : v > before[i].v; assert.equal(r.improved, better);
    assert.equal(g.lines[i].v, better ? v : before[i].v, 'the better value kept');
    assert.deepEqual(g.lines.filter((_, j) => j !== i), before.filter((_, j) => j !== i), 'the other lines untouched');
    assert.equal(g.refines, n + 1); assert.equal(refinePrice(g), Math.min(10, 3 + n + 1));
    assert.match(r.message, better ? /improved to/ : /held \(rolled /); assert.ok(r.before && r.after);
  }
  assert.equal(s.skylands.viscera, 100 - (3 + 4 + 5 + 6)); assert.equal(refinesOf(s.tesseracts.owned[1]), 0, 'another glyph keeps its own count');
});
test('a line at its best is refused, nothing paid, and the screens say "at its best"', () => {
  const s = withGlyphs('BEST'), g = s.tesseracts.owned[0], uid = g.uid, R = refineRange(g.lines[0]); g.lines[0] = { ...g.lines[0], v: R.best };
  assert.ok(atBest(g.lines[0])); const v0 = s.skylands.viscera, n0 = refinesOf(g);
  const r = refineTesseract(s, uid, 0); assert.equal(r.ok, false); assert.equal(r.atBest, true); assert.match(r.message, /at its best/);
  assert.equal(s.skylands.viscera, v0); assert.equal(refinesOf(s.tesseracts.owned.find((q) => q.uid === uid)), n0, 'no free no-op: nothing moves');
  assert.equal(refineView(s).glyphs.find((q) => q.uid === uid).lines[0].best, true);
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'); assert.match(main, /uiButton\(l\.best\?'At its best'/); assert.match(main, /if\(l\.best\)\{b\.disabled=true/);
  assert.ok(atBest({ k: 'move', v: .03, bad: true }), 'a cost at the bottom of its range'); assert.ok(!atBest({ k: 'move', v: .05, bad: true }));
});
test('without enough Divine Viscera nothing changes; a bad glyph or line is refused', () => {
  const s = withGlyphs('POOR', 2), g = s.tesseracts.owned[0], before = clone(s.tesseracts);
  const r = refineTesseract(s, g.uid, 1); assert.equal(r.ok, false); assert.match(r.message, /takes 3 Divine Viscera \(you hold 2\)/);
  assert.deepEqual(s.tesseracts, before); assert.equal(s.skylands.viscera, 2);
  assert.equal(refineTesseract(s, 't999', 0).ok, false); assert.equal(refineTesseract(s, g.uid, 9).ok, false); assert.equal(s.skylands.viscera, 2);
});

test('deterministic: the same seed, glyph, count and line give the same cut; a reload cannot fish; the count moves the roll', () => {
  const a = withGlyphs('DET'), b = withGlyphs('DET'), uid = a.tesseracts.owned[0].uid;
  assert.ok(refineTesseract(a, uid, 2).ok); assert.ok(refineTesseract(b, uid, 2).ok); assert.deepEqual(a.tesseracts.owned, b.tesseracts.owned, 'same choice, same result');
  // a reload from before: the same result again
  const saved = clone(withGlyphs('DET')), again = migrateSave(clone(saved)); refineTesseract(again, uid, 2); assert.deepEqual(again.tesseracts.owned[0].lines, a.tesseracts.owned[0].lines);
  // a different seed cuts differently somewhere
  let differs = false; for (let i = 0; i < 8 && !differs; i++) { const c = withGlyphs(`DET${i}`), d = withGlyphs(`DIF${i}`); refineTesseract(c, uid, 3); refineTesseract(d, uid, 3); differs = JSON.stringify(c.tesseracts.owned[0].lines[3]) !== JSON.stringify(d.tesseracts.owned[0].lines[3]); }
  assert.ok(differs, 'the seed decides');
  // successive refinements of the same line draw new rolls (the count is in the source)
  const e = withGlyphs('COUNT'), seen = new Set(); for (let i = 0; i < 6; i++) seen.add(refineTesseract(e, uid, 3).rolled);
  assert.ok(seen.size > 1, 'the count moves the roll');
});

test('resume: the refinement count and lines survive save and load; the next price and roll follow from them', () => {
  const g = new Game(withGlyphs('RESUME'), 0), uid = g.save.tesseracts.owned[0].uid;
  const r = g.refineTesseractLine(uid, 1, 'smith'); assert.ok(r.ok, r.message); assert.match(g.message, r.improved ? /improved to/ : /held \(rolled /);
  assert.equal(g.defeatNotice.title, r.improved ? 'TESSERACT REFINED' : 'THE LINE HOLDS'); assert.ok(g.save.narrative.journal.some((j) => j.recordId === `tesseract-refine:${uid}:1`), 'a Journal line');
  const snap = clone(g.exportSnapshot(5000)), back = new Game(migrateSave(snap), 6000), q = back.save.tesseracts.owned.find((x) => x.uid === uid);
  assert.equal(q.refines, 1); assert.deepEqual(q.lines, g.save.tesseracts.owned[0].lines); assert.equal(refinePrice(q), 4); assert.equal(back.save.skylands.viscera, 97);
  const n1 = refineTesseract(clone(back.save), uid, 0), n2 = refineTesseract(g.save, uid, 0); assert.deepEqual([n1.rolled, n1.after], [n2.rolled, n2.after], 'the next roll is the same either side of the reload');
  // a stray count is cleaned on load, never lost or invented
  const odd = clone(snap); odd.tesseracts.owned[0].refines = '2.9'; odd.tesseracts.owned[1].refines = -4; ensureTesseracts(odd);
  assert.equal(odd.tesseracts.owned[0].refines, 2); assert.equal(odd.tesseracts.owned[1].refines, 0); assert.equal(migrateSave(clone(withGlyphs('NONE'))).tesseracts.owned[0].refines, undefined, 'never added to an unrefined glyph');
});

test('the refine view and screens show each line as it reads now, the price and the Divine Viscera held, at the forge and every smith', () => {
  const s = withGlyphs('VIEW', 4), v = refineView(s); assert.equal(v.held, 4); assert.equal(v.glyphs.length, 2);
  for (const g of v.glyphs) { assert.equal(g.price, 3); assert.equal(g.afford, true); assert.equal(g.lines.length, 4); assert.ok(g.lines.every((l) => typeof l.text === 'string' && l.text.length)); }
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  assert.match(main, /tesseractRefineShelf\(body,'smith',/); assert.match(main, /tesseractRefineShelf\(body,'forge',/);
  assert.match(main, /You hold \$\{v\.held\} Divine Viscera/); assert.match(main, /Line \$\{l\.i\+1\}: \$\{l\.text\}/); assert.match(main, /Refine · \$\{g\.price\} Divine Viscera/);
});

test('a refine never makes a line weaker: higher for a bonus, smaller for a cost; it improves or holds and says which; the price and count move either way', () => {
  let held = 0, improved = 0;
  for (let k = 0; k < 40; k++) { const s = withGlyphs(`KEEP${k}`, 1000), uid = s.tesseracts.owned[0].uid;
    for (let j = 0; j < 8; j++) { const i = j % 4, g0 = s.tesseracts.owned.find((q) => q.uid === uid), was = clone(g0.lines[i]), n = refinesOf(g0), v = s.skylands.viscera, r = refineTesseract(s, uid, i);
      const g = s.tesseracts.owned.find((q) => q.uid === uid); if (!r.ok) { assert.ok(r.atBest); assert.equal(s.skylands.viscera, v); continue; }
      assert.equal(g.refines, n + 1); assert.equal(s.skylands.viscera, v - r.cost); assert.equal(g.lines[i].k, was.k); assert.equal(g.lines[i].bad, was.bad);
      assert.ok(was.bad ? g.lines[i].v <= was.v : g.lines[i].v >= was.v, 'never weaker');
      if (r.improved) improved++; else { held++; assert.deepEqual(g.lines[i], was); assert.equal(r.message, `${g.name}: ${tesseractLine(was)} held (rolled ${r.rolled}) (${r.cost} Divine Viscera; ${s.skylands.viscera} left).`); } } }
  assert.ok(held > 0 && improved > 0, `${held} held, ${improved} improved`);
});
