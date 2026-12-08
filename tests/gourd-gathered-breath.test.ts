// The Bender's Gourd with Gathered Breath (Tim, 2026-12-08, as the spec): the ward always lasts .5 s and the .12 s grace before it
// is never shortened; the perfect parry window and the clap's perfect band widen; the Tide Fist and vortex tiers come sooner
// through chargeScale, as every charged weapon's do, with the Tide Fist band never narrower than tiers.minWidth.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BENDERS_GOURD, gourdTierTimes, wardPerfectMs, clapWindow } from '../src/benders-gourd.ts';
import { chargeScale, chargeWindowScale } from '../src/glyphs.ts';
import { arena, frame, run } from './gourd-helpers.ts';

const G = BENDERS_GOURD;
// The hold's ward and tiers in frame time from the press.
function hold(glyphs: string[]) {
  const { g, s, clock } = arena({ glyphs, tier: 'relic' }); const t0 = clock.t; let ward = NaN, t1 = NaN, t2 = NaN;
  frame(g, clock, 'attack', 'attack');
  for (let i = 0; i < 120 && Number.isNaN(t2); i++) { frame(g, clock, null, 'attack'); const now = g.lastUpdateNow;
    if (Number.isNaN(ward) && g.gourdWardUntil > 0) ward = now - t0; const k = g.gourd.press.tier; if (k >= 1 && Number.isNaN(t1)) t1 = now - t0; if (k === 2) t2 = now - t0; }
  return { g, s, ward, t1, t2, wardMs: g.gourdWardUntil - (t0 + ward), perfectMs: g.gourdPerfectUntil - (t0 + ward) };
}

test('three Gathered Breath glyphs: the ward stays .5 s after the same grace; the parry window widens; the tiers come sooner; the band keeps its floor', () => {
  const plain = hold([]), breath = hold(['gathered-breath', 'gathered-breath', 'gathered-breath']), F = 1000 / 60;
  assert.ok(chargeScale(breath.s, G.tiers.span) < 1 && chargeWindowScale(breath.s) > 1, 'three glyphs set');
  assert.ok(Math.abs(breath.ward - plain.ward) < 1e-6 && Math.abs(breath.ward - G.hold.grace * 1000) <= F, `the same grace (${plain.ward}, ${breath.ward})`);
  assert.ok(Math.abs(plain.wardMs - G.ward.ms) < 1e-6 && Math.abs(breath.wardMs - G.ward.ms) < 1e-6, 'the ward always lasts .5 s');
  assert.ok(Math.abs(plain.perfectMs - G.ward.perfectMs) < 1e-6, 'the plain window');
  assert.ok(breath.perfectMs > plain.perfectMs && breath.perfectMs <= G.ward.ms, `wider, never past the ward (${breath.perfectMs})`);
  assert.equal(breath.perfectMs, wardPerfectMs(chargeWindowScale(breath.s)));
  assert.ok(breath.t1 < plain.t1 && breath.t2 < plain.t2, `sooner: medium ${plain.t1} -> ${breath.t1}, full ${plain.t2} -> ${breath.t2}`);
  const T = gourdTierTimes(chargeScale(breath.s, G.tiers.span)); assert.ok(T.full - T.medium >= G.tiers.minWidth - 1e-9, 'the band keeps its floor');
  assert.ok(breath.t2 - breath.t1 >= G.tiers.minWidth * 1000 - F - 1e-6, `in play too (${breath.t2 - breath.t1} ms)`);
  const w = chargeWindowScale(breath.s), edge = G.clap.perfect[0] - .03; assert.equal(clapWindow(edge, 1), 'early'); assert.equal(clapWindow(edge, w), 'perfect', 'the clap\'s band widens');
});
