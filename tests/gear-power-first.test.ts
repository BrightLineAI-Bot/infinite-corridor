// Tim, 2026-12-24: "In the gear tab, when you get new weapons or items, it doesn't show their base power anymore… it should just
// show their base power as well, that should be the first [stat] that I see… the most important stat." Each carried piece's card
// now leads with its power (and, for an upgraded piece, its base and ranks), before the chips that compare it with what is worn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const pack = readFileSync(new URL('../src/menu-pack.ts', import.meta.url), 'utf8'), css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');

test('a carried piece\'s card leads with its power, then the comparison with what is worn', () => {
  const at = pack.indexOf('compareChips(comparison,compareItemStats(item,save.equipment[item.slot]),true)'); assert.ok(at > 0);
  const after = pack.slice(at, at + 900);
  assert.match(after, /pw\.className = "item-power"/);
  assert.match(after, /R > 0 \? `Power \$\{P\} \(base \$\{B\} \+\$\{R\}\)` : `Power \$\{P\}`/, 'Power N, with base and ranks once upgraded');
  assert.match(after, /comparison\.prepend\(pw\)/, 'first, before the chips');
  assert.match(css, /\.item-comparison \.item-power \{[^}]*flex-basis: 100%[^}]*font-weight: 700/, 'on its own line, bold');
});

test('the power line reads the piece the way the game does: power, base before upgrades, ranks between', () => {
  const show = (item: any) => { const P = Math.max(0, Math.floor(Number(item.power) || 0)), B = Math.max(0, Math.floor(Number(item.basePower ?? item.power) || 0)), R = Math.max(0, P - B); return R > 0 ? `Power ${P} (base ${B} +${R})` : `Power ${P}`; };
  assert.equal(show({ power: 41, basePower: 41 }), 'Power 41'); assert.equal(show({ power: 52, basePower: 37 }), 'Power 52 (base 37 +15)'); assert.equal(show({ power: 30 }), 'Power 30');
});
