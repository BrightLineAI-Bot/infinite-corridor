// The King Cobra's hood and head (Tim, 2026-12-05: "a tall, narrow spade, the neck itself spread by its ribs, not a disc round the
// head"): its outline, how fast it opens, its Close View sheets and the sway; presentation only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COBRA } from '../src/king-cobra.ts';
import { COBRA_HOOD, cobraHoodShape } from '../src/king-cobra-render.ts';
import { cobraMesh, COBRA_SKELETON, COBRA_RIG, createCobraTrack, sampleCobra, cobraBone } from '../src/close-view-beast-cobra.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK } from '../src/monster-pack.ts';
import { cobraPools } from '../src/king-cobra.ts';

test('the hood\'s outline: widest a little below the head, closing into the neck, never round', () => {
  let peak = 0, at = 0; for (let k = 0; k <= 100; k++) { const w = cobraHoodShape(k / 100); if (w > peak) { peak = w; at = k / 100; } }
  assert.ok(at > .1 && at < .45, `widest at ${at}`); assert.ok(cobraHoodShape(0) >= .5 && cobraHoodShape(0) < 1, 'a broad upper edge under the head');
  assert.ok(cobraHoodShape(1) <= .05, 'it closes into the neck');
  assert.ok(COBRA_HOOD.to - COBRA_HOOD.from >= 4, 'it runs well down the neck'); assert.ok(COBRA.body.hood > 1.5 && COBRA.body.hood < 3, 'narrow: a few times the neck');
});

test('the hood opens in about 0.3–0.4 s and folds as fast', () => {
  const dt = 1 / 60; let h = 0, t = 0; while (h < .95) { h += (1 - h) * Math.min(1, dt * COBRA.body.hoodEase); t += dt; }
  assert.ok(t >= .28 && t <= .45, `${t.toFixed(2)} s to open`);
  let f = 1, u = 0; while (f > .05) { f += (0 - f) * Math.min(1, dt * COBRA.body.hoodEase); u += dt; } assert.ok(u <= .45, `${u.toFixed(2)} s to fold`);
});

test('Close View: the hood is two cupped sheets down the neck, taller than wide, below the head, inside every budget', () => {
  assert.ok(COBRA_SKELETON.count <= BEAST_SLOT.maxBones);
  for (const tier of ['full', 'balanced', 'low']) {
    const m = cobraMesh(tier), I = COBRA_SKELETON.index, hood = new Set(['hoodL0', 'hoodL1', 'hoodR0', 'hoodR1'].map((n) => I[n]));
    assert.ok(m.triangles <= BEAST_SLOT.triangles[tier], `${tier}: ${m.triangles}`);
    let x0 = Infinity, x1 = -Infinity, y = 0;
    for (let v = 0; v < m.vertexCount; v++) { if (!hood.has(m.skin[v * 4])) continue; const px = m.positions[v * 3], py = Math.abs(m.positions[v * 3 + 1]); x0 = Math.min(x0, px); x1 = Math.max(x1, px); y = Math.max(y, py); }
    assert.ok(x1 - x0 > 1.2 * (2 * y), `${tier}: ${(x1 - x0).toFixed(2)} tall, ${(2 * y).toFixed(2)} wide`);
    assert.ok(x1 < COBRA_RIG.head.len * .5, `${tier}: its top stays under the head`); }
  // the leaves ride the neck's own points (they open by turning and growing there, never drifting off it)
  const span = (hood) => { const e = { id: 9, kind: 'kingCobra', x: 0, y: 0, hp: 1, maxHp: 1, scale: MONSTER_PACK.kingCobra.form.scale, cobraHeading: { x: 1, y: 0 }, cobraPose: 'rear', cobraRear: 1, cobraHood: hood };
    cobraPools(e); const tr = createCobraTrack(); for (let i = 0; i < 20; i++) sampleCobra(tr, e, { x: 0, y: 0, z: 0, scale: e.scale, now: 1000 + i * 33, tier: 'full', dead: false, reduce: true });
    const a = cobraBone(tr, 'hoodL0'), b = cobraBone(tr, 'hoodR0'), s = cobraBone(tr, 's1'); return [Math.hypot(a[0] - s[0], a[1] - s[1], a[2] - s[2]), Math.hypot(b[0] - s[0], b[1] - s[1], b[2] - s[2])]; };
  for (const h of [0, .5, 1]) { const [l, r] = span(h); assert.ok(l < 1e-6 && r < 1e-6, `the leaves ride the neck at ${h}`); }
});

test('reared, the column sways and a strike bobs the head (not under reduced motion); the numbers are data', () => {
  for (const k of ['sway', 'swayRate', 'hypno', 'hypnoRate', 'bob', 'bobRate']) assert.ok(COBRA_HOOD[k] > 0, k);
  const head = (now, reduce, pose = 'rear') => { const e = { id: 9, kind: 'kingCobra', x: 0, y: 0, hp: 1, maxHp: 1, scale: 1.2, cobraHeading: { x: 1, y: 0 }, cobraPose: pose, cobraRear: 1, cobraHood: 1 };
    cobraPools(e); const tr = createCobraTrack(); sampleCobra(tr, e, { x: 0, y: 0, z: 0, scale: 1.2, now, tier: 'low', dead: false, reduce }); return cobraBone(tr, 'head'); };
  const a = head(1000, false), b = head(2300, false); assert.ok(Math.abs(a[1] - b[1]) > 1e-3, 'it sways side to side');
  const c = head(1000, true), d = head(2300, true); assert.ok(Math.abs(c[1] - d[1]) < 1e-9, 'still under reduced motion');
  const g = head(1000, false, 'hypno'), g2 = head(2000, false, 'hypno'); assert.ok(Math.abs(g[1] - g2[1]) > Math.abs(a[1] - b[1]) * .5, 'the gaze sways it wider');
});
