// Two more Echo notches (Tim, 2026-12-24): the Wayfarer's own notches go from three to five once the Far Array's Gate reaches
// its fifth tier (the fourth Gate unlocked). Data: echoes.ts NOTCH_UNLOCKS; the count: notchesFor(save). Lattice Echo slots add on top.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NOTCHES, NOTCH_UNLOCKS, notchesFor, nextNotchUnlock, notchNotice, notchesUsed, toggleEcho, ensureEchoState, activeEchoes, toggleLatticeEcho, ECHOES } from '../src/echoes.ts';
import { lockGatePiece, piecesToUnlock, ensureFarArray } from '../src/far-array.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { ALT_UNLOCK_TIER } from '../src/constellation.ts';
import { APERTURE_BANDS } from '../src/items.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';

// Echoes of each cost (1, 2 and 3 notches) to fill the notches with.
const byCost = (c: number) => Object.keys(ECHOES).filter((id) => ECHOES[id].cost === c && !ECHOES[id].pending);
const ONE = byCost(1), TWO = byCost(2), THREE = byCost(3);
const own = (s: any, ids: string[]) => { for (const id of ids) s.echoes.owned[id] = true; };
const atGate = (gate: number) => { const s: any = freshSave(); s.seed = 'NOTCH'; s.farArray.gate = gate; return s; };
const roundTrip = (s: any) => migrateSave(JSON.parse(JSON.stringify(s)));

test('the table: one unlock of two notches at the fifth Gate; three before it, five from it on', () => {
  assert.equal(NOTCHES, 3);
  assert.deepEqual(NOTCH_UNLOCKS.map((u) => [u.gate, u.notches]), [[5, 2]]);
  assert.equal(notchesFor(freshSave()), 3, 'a new journey');
  for (const g of [1, 2, 3, 4]) assert.equal(notchesFor(atGate(g)), 3, `Gate tier ${g}`);
  for (const g of [5, 6, 9]) assert.equal(notchesFor(atGate(g)), 5, `Gate tier ${g}`);
  for (const bad of [undefined, null, 'x', -3, NaN, Infinity]) { const s: any = freshSave(); s.farArray.gate = bad; assert.ok(notchesFor(s) === 3 || (bad === Infinity && notchesFor(s) === 5), String(bad)); }
  assert.equal(notchesFor({}), 3); assert.equal(notchesFor(null), 3);
  assert.deepEqual(nextNotchUnlock(atGate(3)), { gate: 5, notches: 2, opened: 2, need: 4, name: 'the fifth Gate' });
  assert.equal(nextNotchUnlock(atGate(5)), null);
});

test('the fourth Gate unlocked by play (lockGatePiece) opens the notches', () => {
  const s: any = atGate(4); ensureFarArray(s); assert.equal(notchesFor(s), 3);
  for (let i = 0; i < piecesToUnlock(4); i++) lockGatePiece(s, 'listener');
  assert.equal(s.farArray.gate, 5); assert.equal(notchesFor(s), 5);
});

test('equip limits and cost maths: 3 notches before, 5 after; never a negative free count', () => {
  const before: any = atGate(4), after: any = atGate(5);
  for (const s of [before, after]) own(s, [THREE[0], TWO[0], ONE[0], ONE[1]]);
  assert.equal(toggleEcho(before, THREE[0]).ok, true); assert.equal(notchesUsed(before.echoes.equipped), 3);
  const no = toggleEcho(before, ONE[0]); assert.equal(no.ok, false); assert.match(no.message, /0 free/);
  assert.equal(toggleEcho(after, THREE[0]).ok, true); assert.equal(toggleEcho(after, TWO[0]).ok, true); assert.equal(notchesUsed(after.echoes.equipped), 5);
  const full = toggleEcho(after, ONE[0]); assert.equal(full.ok, false); assert.match(full.message, /needs 1, 0 free/);
  toggleEcho(after, TWO[0]); assert.equal(toggleEcho(after, ONE[0]).ok, true); assert.equal(toggleEcho(after, ONE[1]).ok, true); assert.equal(notchesUsed(after.echoes.equipped), 5);
  // a save holding more than its notches (hand-edited) reports 0 free, not a negative
  const over: any = atGate(1); own(over, [THREE[0], TWO[0], ONE[0]]); over.echoes.equipped = [THREE[0], TWO[0]];
  assert.match(toggleEcho(over, ONE[0]).message, /0 free/);
});

test('trimming: an old save past the Gate keeps all five notches of Echoes; one below it trims to three, last first', () => {
  const s: any = atGate(5); own(s, [THREE[0], TWO[0]]); s.echoes.equipped = [THREE[0], TWO[0]];
  delete s.echoes.notchesShown;
  const back = roundTrip(s); assert.deepEqual(back.echoes.equipped, [THREE[0], TWO[0]], 'nothing set is lost on load');
  assert.deepEqual(ensureEchoState(back).echoes.equipped, [THREE[0], TWO[0]], 'and again');
  // an older save from before the Gate: three notches as it always had, so nothing it could hold is trimmed
  const old: any = atGate(3); own(old, [TWO[0], ONE[0]]); old.echoes.equipped = [TWO[0], ONE[0]];
  assert.deepEqual(roundTrip(old).echoes.equipped, [TWO[0], ONE[0]]);
  // over the cap (only by hand) trims from the end, as before
  const hand: any = atGate(2); own(hand, [THREE[0], TWO[0]]); hand.echoes.equipped = [THREE[0], TWO[0]];
  assert.deepEqual(ensureEchoState(hand).echoes.equipped, [THREE[0]]);
  // a Gate far past the fifth (a journey from 757-759 that climbs on load) never trims either
  const far: any = atGate(4); far.farArray.toNext = 7; far.farArray.cycle = 2; own(far, [THREE[0]]); far.echoes.equipped = [THREE[0]];
  const m = roundTrip(far); assert.ok(m.farArray.gate >= 5); assert.deepEqual(m.echoes.equipped, [THREE[0]]); assert.equal(notchesFor(m), 5);
});

test('the Transit Lattice Echo slots still add on top of the five notches', () => {
  const s: any = atGate(5); s.perception.aperture = APERTURE_BANDS[ALT_UNLOCK_TIER].threshold; s.farArray.listeners = 1; ensureLattice(s);
  own(s, [THREE[0], TWO[0], ONE[0]]); toggleEcho(s, THREE[0]); toggleEcho(s, TWO[0]);
  assert.equal(notchesUsed(s.echoes.equipped), 5);
  const r = toggleLatticeEcho(s, ONE[0]); assert.equal(r.ok, true, r.message);
  assert.deepEqual(activeEchoes(s).sort(), [THREE[0], TWO[0], ONE[0]].sort(), 'five notches and a Lattice slot: three Echoes working');
});

test('the banner: once, on reaching the Gate or on loading a journey already past it; never before', () => {
  assert.equal(notchNotice(freshSave()), null);
  assert.equal(notchNotice(atGate(4)), null);
  const s: any = atGate(5); const n = notchNotice(s);
  assert.equal(n?.title, 'TWO MORE ECHO NOTCHES'); assert.match(n!.detail, /two more Echo notches/i); assert.match(n!.detail, /5 notches in all/); assert.equal(n!.kind, 'discovery');
  assert.equal(s.echoes.notchesShown, 5); assert.equal(notchNotice(s), null, 'only once');
  assert.equal(notchNotice(roundTrip(s)), null, 'still only once after a reload');
  // malformed records are dropped, so the base three applies (and a null never reads as "none shown")
  const bad: any = atGate(1); bad.echoes.notchesShown = null; ensureEchoState(bad); assert.equal('notchesShown' in bad.echoes, false); assert.equal(notchNotice(bad), null);
  const str: any = atGate(5); str.echoes.notchesShown = '5'; ensureEchoState(str); assert.ok(notchNotice(str), 'a string is not a count shown');
});

test('in play: the Game raises the banner and a Journal line once, and the count survives exact resume', () => {
  const s: any = atGate(5); s.seed = 'NOTCHPLAY';
  own(s, [THREE[0], TWO[0]]); s.echoes.equipped = [THREE[0], TWO[0]];
  const g: any = new Game(migrateSave(JSON.parse(JSON.stringify(s))), 0); g.enemies = [];
  const input = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
  for (let i = 0; i < 6; i++) g.update(1 / 60, input, 1000 + i * 16);
  const hits = (g.questNotices || []).filter((q: any) => q.title === 'TWO MORE ECHO NOTCHES');
  assert.equal(hits.length, 1);
  assert.equal(g.save.echoes.notchesShown, 5);
  assert.equal((g.save.narrative?.journal || []).filter((j: any) => j?.recordId === 'echo-notches:5').length, 1, 'a Journal line');
  for (let i = 0; i < 300; i++) g.update(1 / 60, input, 2000 + i * 16);
  assert.equal((g.questNotices || []).filter((q: any) => q.title === 'TWO MORE ECHO NOTCHES').length, 1, 'not again in play');
  const back: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(8000)))), 8000);
  assert.deepEqual(back.save.echoes.equipped, [THREE[0], TWO[0]]); assert.equal(back.save.echoes.notchesShown, 5); assert.equal(notchesFor(back.save), 5);
  for (let i = 0; i < 200; i++) back.update(1 / 60, input, 9000 + i * 16);
  assert.equal((back.questNotices || []).filter((q: any) => q.title === 'TWO MORE ECHO NOTCHES').length, 0, 'not after the resume');
});

test('the help text names the five notches; no fixed NOTCHES left in the menu, training yard or help', async () => {
  const { readFileSync } = await import('node:fs');
  const prog = readFileSync(new URL('../src/progression.ts', import.meta.url), 'utf8');
  assert.match(prog, /five once you reach the fifth Gate/);
  for (const f of ['menu-arcanum.ts', 'training-yard.ts']) assert.doesNotMatch(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), /\bNOTCHES\b/, f);
});
