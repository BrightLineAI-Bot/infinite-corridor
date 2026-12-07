// The Mimic Eye's art (Tim, 2026-12-06; mimic-eye-render.ts): every pose, form and hazard draws on a stub canvas without throwing, and
// drawing never changes the beast or its pools. Headless: the look itself is checked on render sheets, not here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MIMIC, MIMIC_KIND, MIMIC_FORMS, mimicPools, mimicLearn } from '../src/mimic-eye.ts';
import { drawMimicEye, drawMimicGround, layMimicBody, MIMIC_LAID } from '../src/mimic-eye-render.ts';

function stubCtx() {
  const calls = { n: 0 }, grad = { addColorStop() {} };
  const target = { canvas: { width: 800, height: 600 }, globalAlpha: 1, globalCompositeOperation: 'source-over', fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', font: '', textAlign: 'left', filter: 'none', shadowBlur: 0, shadowColor: '', imageSmoothingEnabled: true,
    createLinearGradient: () => grad, createRadialGradient: () => grad, createPattern: () => null, measureText: () => ({ width: 10 }), getImageData: () => ({ data: new Uint8ClampedArray(4) }), isPointInPath: () => false, getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) };
  return new Proxy(target, { get(t, k) { if (k in t) return t[k]; return () => { calls.n++; }; }, set(t, k, v) { t[k] = v; return true; } });
}
const POSES = [null, 'cloakWind', 'cloak', 'reveal', 'strike', 'shiftWind', 'copyWind', 'copy', 'tongueWind', 'tongue', 'laserWind', 'laser', 'comboWind', 'chop', 'punch', 'kick', 'spinWind', 'spin', 'grabWind', 'grab', 'hold', 'upheavalWind', 'upheaval', 'recover'];
function mimic(extra = {}) {
  const e = { id: 'art', kind: MIMIC_KIND, x: 10, y: 10, hp: 100, maxHp: 100, scale: 1.3, facingX: 1, mimicHeading: { x: 1, y: 0 }, mimicStand: 1, mimicBlow: 1, ...extra }; const F = mimicPools(e);
  for (const k of ['melee', 'shot', 'spell']) mimicLearn(e, k);
  F.beams.forEach((b, i) => { b.on = true; b.a0 = i ? 1 : -1; b.a = i ? .5 : -.5; b.len = 6; b.sweep = 3; b.dir = i ? -1 : 1; b.x = 10; b.y = 10; });
  for (const k of ['debris', 'scars', 'bolts', 'blasts', 'marks', 'bursts']) F[k].forEach((q, i) => { q.on = true; q.x = 10 + i; q.y = 11; q.x0 = 12; q.y0 = 12; q.r = 1; q.t = .2; q.total = 1; q.life = 5; q.arm = 1; q.mark = 0; q.kind = i % 5; q.lift = .5; });
  return e;
}
test('the art: every pose, the cloak, the shimmer, every form and death draw without throwing; drawing changes nothing it reads', () => {
  const ctx = stubCtx();
  for (const pose of POSES) for (const reduceMotion of [false, true]) {
    const e = mimic({ mimicPose: pose, mimicTongue: pose && /tongue|grab|hold/.test(pose) ? 1 : 0, mimicTongueAim: { x: 1, y: 0 }, mimicTail: pose === 'grab' ? 'tail' : 'tongue' });
    const before = JSON.stringify(e), pools = JSON.stringify(e.mimicFx);
    for (let i = 0; i < 4; i++) { drawMimicGround(ctx, e, 32, 1000 + i * 33, { quiet: reduceMotion }); drawMimicEye(ctx, e, 32, 1000 + i * 33, 0, 0, { reduceMotion }); drawMimicGround(ctx, e, 32, 1000, { capture: true }); }
    assert.equal(JSON.stringify(e), before, `${pose}: the beast untouched`); assert.equal(JSON.stringify(e.mimicFx), pools, `${pose}: its pools untouched`); }
  for (const extra of [{ mimicCloak: 1 }, { mimicShimmer: .7 }, { dead: true }, { mimicStand: 0 }, { facingX: -1 }, { hitFlash: .2 }]) drawMimicEye(ctx, mimic(extra), 32, 2000, 0, 0, null);
  for (const id of Object.keys(MIMIC_FORMS)) for (const shim of [0, .8]) { const e = mimic({ mimicForm: id, mimicShimmer: shim, ...(MIMIC_FORMS[id].extra || {}) }); for (let i = 0; i < 3; i++) drawMimicEye(ctx, e, 32, 3000 + i * 33, 0, 0, null); }
});
test('the layout: both views read one body; every point is finite in every pose and stance', () => {
  for (const pose of POSES) for (const st of [0, .5, 1]) for (const dead of [false, true]) { layMimicBody(st, pose, .5, 1.2, true, dead, 3.3);
    const L = MIMIC_LAID; for (const k of ['MIDX', 'MIDY', 'TOPX', 'TOPY', 'BOTX', 'BOTY', 'TLX', 'TLY', 'TLW']) assert.ok(L[k].every(Number.isFinite), `${pose} ${st} ${k}`);
    for (const q of [L.NEAR_F, L.NEAR_H, L.FAR_F, L.FAR_H]) assert.ok(Object.values(q).every(Number.isFinite)); assert.ok(Object.values(L.J).every(Number.isFinite)); }
  assert.equal(MIMIC.laser.beams, 2);
});
