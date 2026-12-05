// The King Cobra's rise and head (2026-12-05 passes): a smooth J-curve rise with no elbow, and folding fangs that swing out
// as the jaw opens, shared by both views; presentation only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COBRA_JAW, COBRA_SHAPE, cobraRisePull, cobraRiseLift, cobraFangOut } from '../src/king-cobra-render.ts';
import { COBRA_SKELETON, cobraMesh } from '../src/close-view-beast-cobra.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';

test('the rise is a smooth curve: lift and pull change gently from segment to segment, no elbow', () => {
  const n = COBRA_SHAPE.rearN; let lastSlope = null, maxTurn = 0;
  for (let i = 0; i < n; i++) {
    const a = cobraRiseLift(i / n), b = cobraRiseLift((i + 1) / n), slope = a - b;
    assert.ok(slope >= 0, 'the neck only climbs toward the head');
    if (lastSlope !== null) maxTurn = Math.max(maxTurn, Math.abs(slope - lastSlope));
    lastSlope = slope;
    assert.ok(Math.abs(cobraRisePull(i / n) - cobraRisePull((i + 1) / n)) <= .3, `pull steps gently at ${i}`);
  }
  assert.ok(maxTurn < .06, `the climb bends a little at every segment, never all at one (${maxTurn.toFixed(3)})`);
  assert.equal(cobraRiseLift(0), 1); assert.equal(cobraRiseLift(1), 0); assert.equal(cobraRisePull(0), 1);
});

test('the fangs lie folded while the jaw is shut and stand erect at a wide gape', () => {
  assert.equal(cobraFangOut(0), 0); assert.equal(cobraFangOut(COBRA_JAW.from), 0);
  assert.equal(cobraFangOut(COBRA_JAW.full), 1); assert.equal(cobraFangOut(1), 1);
  let last = 0; for (let k = 0; k <= 20; k++) { const f = cobraFangOut(k / 20); assert.ok(f >= last); last = f; }
  assert.ok(COBRA_JAW.erect > COBRA_JAW.fold && COBRA_JAW.erect < Math.PI);
  assert.ok(COBRA_JAW.jawMax * COBRA_JAW.open.lunge >= 120 * Math.PI / 180 * .9, 'a viper-wide gape at the strike');
  for (const v of Object.values(COBRA_JAW.open)) assert.ok(v >= 0 && v <= 1);
});

test('the Close View head (fangs and teeth included) stays inside the bone and triangle budgets', () => {
  assert.ok(COBRA_SKELETON.count <= BEAST_SLOT.maxBones);
  const budget = { full: 5000, balanced: 3000, low: 1200 };
  for (const [tier, max] of Object.entries(budget)) { const m = cobraMesh(tier), tris = (m.indices?.length ?? m.index?.length ?? 0) / 3; assert.ok(tris > 0 && tris <= max, `${tier}: ${tris}`); }
});

test('the back of the hood carries nested pale chevrons pointing down the neck, and the outline is one weight', async () => {
  const { COBRA_CHEVRONS, COBRA_INK, COBRA_HOOD } = await import('../src/king-cobra-render.ts');
  const B = COBRA_CHEVRONS.bands; assert.ok(B.length >= 2 && B.length <= 3, 'two or three Vs, as in the drawing');
  for (let j = 0; j < B.length; j++) { assert.ok(B[j].apex > 0 && B[j].apex + B[j].w < 1, 'inside the hood'); if (j) assert.ok(B[j].apex >= B[j - 1].apex + B[j - 1].w, 'nested, not overlapping'); }
  assert.ok(COBRA_CHEVRONS.rise > 0, 'the arms rise toward the head: the V points down the neck');
  assert.ok(COBRA_INK.line > 0 && COBRA_INK.line < .1);
  assert.ok(COBRA_HOOD.len / COBRA_HOOD.wide >= 2.5, 'the head is clearly longer than wide');
});

test('Standard View draws the whole cobra without throwing in every pose, hood up and down (a recording canvas)', async () => {
  const { drawKingCobra } = await import('../src/king-cobra-render.ts');
  const { cobraPools } = await import('../src/king-cobra.ts');
  const calls = { stroke: 0, fill: 0 }, noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => k === 'stroke' ? () => { calls.stroke++; } : k === 'fill' ? () => { calls.fill++; } : k in t ? t[k] : noop, set: (t, k, v) => { t[k] = v; return true; } });
  for (const pose of ['rear', 'hypno', 'bite', 'spit', 'lunge', 'coil', 'swallow', undefined]) for (const hy of [-.95, 0, .9]) for (const hood of [0, 1]) {
    const e = { kind: 'kingCobra', x: 5, y: 5, facingX: 1, cobraPose: pose, cobraRear: pose === 'bite' ? .15 : pose ? 1 : 0, cobraHood: hood, cobraHeading: { x: Math.sqrt(1 - hy * hy), y: hy }, cobraCoilAt: pose === 'coil' ? { x: 6, y: 5 } : null };
    cobraPools(e); assert.equal(drawKingCobra(ctx, e, 40, 1234), true); }
  assert.ok(calls.stroke > 0 && calls.fill > 0);
});
