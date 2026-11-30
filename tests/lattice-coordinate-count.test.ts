// 2026-11-30 (Tim, on live r1120): "I just killed the [Listener] again and I didn't get any new coordinates for the Transit
// Lattice, and it's not showing me how many coordinates I have right now." Coordinates come once per Gate (Tim, 2026-11-05):
// a Listener kill that does not unlock its Gate pays none. The fix keeps that rule and shows the count and what pays next on
// the kill message, the Lattice screen and the Journal's Far Gate.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TRANSIT_LATTICE, ensureLattice, grantCoordinates, latticeStanding, latticeCountLine, coordinatesForGate } from '../src/transit-lattice.ts';
import { listenerFelled, ensureFarArray } from '../src/far-array.ts';
import { APERTURE_BANDS } from '../src/items.ts';
import { freshSave, migrateSave } from '../src/types.ts';

const reload = (s) => migrateSave(JSON.parse(JSON.stringify(s)));
// The shape of Tim's journey: three kills paid one by one before the v2 cut-over (4 + 5 + 6 = 15), Gate 4 reached through
// them, three slots bought (4 + 4 + 5 = 13), and three v2 kills since, each one piece of Gate 4 (3/5).
function timsJourney() {
  const s = freshSave(); s.seed = 'COORDS-TEST'; s.perception.aperture = APERTURE_BANDS[TRANSIT_LATTICE.openTier].threshold;
  Object.assign(s.farArray, { gate: 4, listeners: 6, toNext: 3, atMouth: 3, quiet: true, moves: true, cycle: 3, v2At: { listeners: 3, gate: 4 } });
  s.lattice = { coordinates: 2, paidFor: 6, extra: { passive: 2, echo: 1 }, passives: [], echoes: [], gatesPaid: 3 };
  ensureFarArray(s); ensureLattice(s); return s;
}
const kill = (s) => { listenerFelled(s); return grantCoordinates(s); };

test('his count of 2 is right: nothing is owed on load, and reload pays nothing twice', () => {
  const s = timsJourney(); assert.equal(s.lattice.coordinates, 2);
  const m = reload(s); assert.equal(m.lattice.coordinates, 2); assert.equal(m.lattice.gatesPaid, 3); assert.equal(m.lattice.paidFor, 6);
  assert.deepEqual(reload(m).lattice, m.lattice, 'exact resume');
});

test('a kill that does not unlock the Gate pays nothing; the one that unlocks it pays its pieces + 1', () => {
  let s = timsJourney();
  assert.equal(kill(s), 0, '4/5: no coordinates'); assert.equal(s.lattice.coordinates, 2);
  s = reload(s); assert.equal(s.lattice.coordinates, 2, 'saved and reloaded between kills');
  assert.equal(kill(s), coordinatesForGate(4)); assert.equal(s.lattice.coordinates, 8); assert.equal(s.farArray.gate, 5); assert.equal(s.lattice.gatesPaid, 4);
  s = reload(s); assert.equal(s.lattice.coordinates, 8, 'never paid twice'); assert.equal(kill(s), 0, 'Gate 5 at 1/5');
});

test('the count line says what is held, what pays next and what it buys', () => {
  const s = timsJourney(), st = latticeStanding(s);
  assert.deepEqual({ held: st.held, gate: st.gate, piecesLeft: st.piecesLeft, next: st.next, cost: st.cost, slotsLeft: st.slotsLeft }, { held: 2, gate: 4, piecesLeft: 2, next: 6, cost: 5, slotsLeft: 3 });
  assert.equal(latticeCountLine(s), '2 Transit Coordinates held. Coordinates come once per Gate: Gate 4 pays 6 when it unlocks (2 more pieces: a Listener felled, or a Gate Revenant horde broken). The next slot costs 5.');
  assert.equal(latticeCountLine(s, { short: true }), '2 Transit Coordinates held; Gate 4 pays 6 when it unlocks (2 more pieces); the next slot costs 5.');
  kill(s); assert.match(latticeCountLine(s, { short: true }), /^2 Transit Coordinates held; Gate 4 pays 6 when it unlocks \(1 more piece\)/);
  kill(s); assert.match(latticeCountLine(s), /^8 Transit Coordinates held\. .*Gate 5 pays 6 .* Enough for the next slot \(5\)\.$/);
  const one = timsJourney(); one.lattice.coordinates = 1; assert.match(latticeCountLine(one), /^1 Transit Coordinate held\./);
});

test('with every slot unlocked it says so instead of a cost', () => {
  const s = timsJourney(); s.lattice.extra = { passive: TRANSIT_LATTICE.extra.passive, echo: TRANSIT_LATTICE.extra.echo };
  assert.equal(latticeStanding(s).slotsLeft, 0); assert.match(latticeCountLine(s), /Every Lattice slot is already unlocked\.$/);
  assert.match(latticeCountLine(s, { short: true }), /; every Lattice slot is already unlocked\.$/);
});

test('the count shows on the kill message, the Lattice screen and the Far Gate', () => {
  const game = readFileSync(new URL('../src/game.ts', import.meta.url), 'utf8'), main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const note = game.match(/function latticeNote\(save\) \{[^\n]*/)?.[0] || ''; assert.match(note, /: ` \$\{latticeCountLine\(save, \{ short: true \}\)\}`/, 'a kill that pays nothing still says the count');
  assert.match(main, /arcanumShell\('lattice','Transit Lattice',latticeCountLine\(save\)\)/);
  const far = main.slice(main.indexOf('function renderFarGate('), main.indexOf('function renderFarGate(') + 8000); assert.match(far, /latticeCountLine\(save\)/);
  assert.doesNotMatch(main, /one coordinate for each piece it needed/, 'the release 363 per-kill rule text is gone');
});
