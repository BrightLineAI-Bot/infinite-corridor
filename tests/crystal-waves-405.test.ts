// Release 405 (Tim: "the pull move and the grab move should have a wave... where you're gonna get... in the grab range or
// in the push range"): the Crystal's push, pull and grab windups fill their reach in pink with waves moving the force's way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the Crystal push and grab draw their reach and waves in the warning colour; the pull its waves, pale (2026-11-30: only its bite is pink)', () => {
  const src = readFileSync(new URL('../src/monster-render.ts', import.meta.url), 'utf8');
  const at = src.indexOf('else if (crystal && (tele.type === "ring" && !tele.inhale || tele.type === "tether" && tele.reaching))'); assert.ok(at > 0);
  const block = src.slice(at, src.indexOf('else if (tele.type === "shadow")', at));
  assert.match(block, /CRYSTAL\.grabRange/); assert.match(block, /DANGER\.fill/); assert.match(block, /inward = grab \|\| !!tele\.inhale/);
  // the pull (beast tells stage 2, 2027-01-01): an inhale ring is read as a force tell (tells-minor.ts) and drawn by the one path in the pale force cue
  const minor = readFileSync(new URL('../src/tells-minor.ts', import.meta.url), 'utf8'); assert.match(minor, /tele\.inhale \? "force"/);
  const tells = readFileSync(new URL('../src/beast-tells.ts', import.meta.url), 'utf8'); assert.match(tells, /force: Object\.freeze\(\{ fill: "rgba\(226,230,242,\.05\)"/);
});
