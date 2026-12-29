// The Sun Titan's Standard View look (Tim, 2026-12-29: "threatening and beautiful", not cartoonish): presentation only. Its look tables
// are frozen data; every pose, facing, quality, the void-touched, the dead and the lioness draw with finite coordinates and real colours;
// reduced motion holds it still; low quality draws less; drawing never writes to the creature; and the pose contract and the colours Close
// View reads are unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SUN_ART, SUN_POSES, SUN_LOOK, SUN_MANE, SUN_FACE, SUN_DETAIL, SUN_FRAME, drawSunTitan } from '../src/sun-titan-render.ts';
import { sunPools } from '../src/sun-titan.ts';

// A recording 2D context: counts canvas calls and gradients, flags non-finite numbers and any colour stop that is not a string.
function recorder() {
  const r = { calls: 0, grads: 0, bad: 0, badStop: 0, log: [] };
  const grad = () => ({ addColorStop(o, c) { if (typeof c !== 'string' || !(o >= 0 && o <= 1)) r.badStop++; } });
  r.ctx = new Proxy({}, { get: (_, k) => k === 'createLinearGradient' || k === 'createRadialGradient' ? (...a) => { r.grads++; for (const v of a) if (!Number.isFinite(v)) r.bad++; return grad(); }
    : (...a) => { r.calls++; r.log.push(String(k), ...a.map((v) => typeof v === 'number' ? v.toFixed(3) : String(v))); for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) r.bad++; }, set: () => true });
  return r;
}
const titan = (extra = {}) => { const e = { id: 7, kind: 'sunTitan', x: 10, y: 10, scale: 1.89, facingX: 1, hp: 100, maxHp: 100, sunHeading: { x: 1, y: 0 }, sunGlow: .5, ...extra }; sunPools(e); return e; };
const deepFrozen = (o) => { if (o && typeof o === 'object') { assert.ok(Object.isFrozen(o)); for (const v of Object.values(o)) deepFrozen(v); } };

test('the look is data: frozen tables, finite numbers, a ramp for the glare and every mane layer', () => {
  for (const t of [SUN_LOOK, SUN_MANE, SUN_FACE, SUN_DETAIL]) deepFrozen(t);
  assert.equal(SUN_LOOK.hide.length, 5); assert.equal(SUN_LOOK.glare.length, SUN_LOOK.glareAt.length); assert.equal(SUN_LOOK.dead.length, SUN_LOOK.glare.length);
  for (const k of ['maneBack', 'maneMid', 'maneFront', 'deadMane']) assert.equal(SUN_LOOK[k].length, 3, k);
  for (const v of [...SUN_FACE.skull, ...SUN_FACE.jaw, ...SUN_MANE.mass, ...SUN_MANE.len]) assert.ok(Number.isFinite(v));
  assert.equal(SUN_FACE.skull.length % 2, 0); assert.equal(SUN_FACE.jaw.length % 2, 0); assert.equal(SUN_MANE.mass.length % 2, 0);
  for (const F of [SUN_FRAME.lion, SUN_FRAME.lioness]) { assert.equal(F.foreB.length, 6); assert.equal(F.hindB.length, 6); assert.equal(F.foreW.length, 4); assert.ok(F.mass.haunch && F.mass.arm); }
});

test('every pose, both facings, full and low quality, reduced motion, the void-touched, the dead and the lioness: finite and real colours', () => {
  const r = recorder();
  for (const pose of [...Object.keys(SUN_POSES), null]) for (const facingX of [1, -1]) for (const q of ['full', 'balanced', 'low']) {
    const e = titan({ sunPose: pose, facingX, sunGlow: 1.1, sunMove: pose ? .35 : 1, sunAir: pose === 'pounce' || pose === 'hop' ? 1.2 : 0, sunTail: pose === 'lash' ? .7 : 0, sunTwist: pose === 'hop' ? .6 : 0, poiseBreak: pose === 'recover' ? .8 : 0 });
    assert.equal(drawSunTitan(r.ctx, e, 32, 1234, 0, 0, { effectiveQuality: q }), true);
    drawSunTitan(r.ctx, e, 32, 1234, 0, 0, { effectiveQuality: q, reduceMotion: true });
  }
  for (const extra of [{ sunVoid: 12, sunVoidMax: 16 }, { dead: true }, { dead: true, facingX: -1 }, { sunComet: .5, sunPose: 'comet' }, { hitFlash: .2 }, { fleeFade: .4 }]) drawSunTitan(r.ctx, titan(extra), 32, 999, 0, 0, null);
  for (const pack of [null, { attack: 'bite', phase: 'windup' }, { attack: 'bite', phase: 'strike' }, { attack: 'leapSlam', phase: 'strike' }]) drawSunTitan(r.ctx, { id: 9, kind: 'sunLioness', x: 3, y: 3, hp: 5, maxHp: 5, facingX: -1, pack }, 32, 999);
  assert.equal(r.bad, 0, 'no non-finite coordinates'); assert.equal(r.badStop, 0, 'every colour stop a real colour'); assert.ok(r.calls > 5000);
});

test('reduced motion holds it still; low quality draws fewer gradients and calls; the cost stays bounded', () => {
  const still = (now) => { const r = recorder(); drawSunTitan(r.ctx, titan({ sunMove: 1, sunPose: 'breath', sunGlow: 1 }), 32, now, 0, 0, { reduceMotion: true, effectiveQuality: 'full' }); return r.log.join(','); };
  assert.equal(still(1000), still(4321), 'no flicker, sway or stride with reduced motion');
  const cost = (q) => { const r = recorder(); drawSunTitan(r.ctx, titan({ sunMove: 1 }), 32, 1234, 0, 0, { effectiveQuality: q }); return r; };
  const full = cost('full'), low = cost('low');
  assert.ok(low.grads < full.grads && low.calls < full.calls, `low ${low.grads}/${low.calls} < full ${full.grads}/${full.calls}`);
  assert.ok(full.grads <= 30 && low.grads <= 18, `gradients per draw: full ${full.grads}, low ${low.grads}`);
  assert.ok(full.calls <= 1100, `canvas calls per draw: ${full.calls}`);
});

test('drawing is presentation only: it never writes to the creature, and the pose contract and Close View colours are unchanged', () => {
  const r = recorder();
  for (const pose of [...Object.keys(SUN_POSES), null]) { const e = titan({ sunPose: pose, sunMove: .5, sunGlow: .9, sunAir: .4 }), before = JSON.stringify(e);
    drawSunTitan(r.ctx, e, 32, 1234, 0, 0, { effectiveQuality: 'full' }); assert.equal(JSON.stringify(e), before, String(pose)); }
  // the pose table the game's moves and Close View read (sun-titan.ts, close-view-beast-sun.ts): as it was
  assert.deepEqual(SUN_POSES.bite, { hx: .45, hy: .45, drop: .1, front: .45, back: -.35, tail: -.2, head: 1.05 });
  assert.deepEqual(SUN_POSES.pounce, { hx: .45, hy: -.1, drop: -.05, front: .75, back: -.7, tail: -.5, head: 1.1 });
  assert.deepEqual(SUN_POSES.orbsWind, { hx: -.05, hy: -.55, drop: -.05, front: -.1, back: .05, tail: .3, head: 1.25 });
  assert.equal(Object.keys(SUN_POSES).length, 24);
  assert.deepEqual([SUN_ART.gold, SUN_ART.goldLight, SUN_ART.goldDeep, SUN_ART.belly, SUN_ART.red, SUN_ART.redDeep, SUN_ART.core, SUN_ART.orb, SUN_ART.coronaGold, SUN_ART.coronaRed, SUN_ART.flame, SUN_ART.ember, SUN_ART.outline],
    ['#eab53a', '#f8d36e', '#c9861f', '#fbe3a2', '#c4261c', '#8e1410', '#fffdf0', '#ffe680', '#ffcf3a', '#e8401c', '#ffb02e', '#ff7a1c', '#3b1606']);
});

test('its face is too bright to see (Tim, 2026-12-29): a lion-head shape of light, no features, no mouth even as it strikes; the breath pours from in front of its head', () => {
  for (const k of ['eye', 'socket', 'nose', 'lip', 'snarl', 'fangUp', 'fangLow', 'hinge', 'open', 'brow']) assert.equal(k in SUN_FACE, false, k);
  // the head draws the same whatever the pose asks of its jaw: only its pose's place and the glow change it, never a mouth
  const head = (pose) => { const r = recorder(); drawSunTitan(r.ctx, titan({ sunPose: pose, sunGlow: .5 }), 32, 0, 0, 0, { reduceMotion: true }); return r.calls; };
  assert.equal(head('orbsWind'), head('orbs'), 'no jaw or teeth drawn as it roars'); assert.equal(head('eruptWind'), head('rest'), 'nor as it calls the eruptions');
  // the flame stream's first billows sit ahead of the head on the side it faces
  for (const facingX of [1, -1]) { const arcs = []; const ctx = new Proxy({}, { get: (_, k) => k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'arc' ? (x, y, rr) => arcs.push(x) : () => {}, set: () => true });
    const e = titan({ sunPose: 'breath', facingX, sunHeading: { x: facingX, y: 0 } }), s = 32, u = s * .8, gx = (e.x + .5) * s, headX = gx + facingX * SUN_FRAME.lion.head[0] * u;
    drawSunTitan(ctx, e, s, 0, 0, 0, { reduceMotion: true }); assert.ok(arcs.length > 0);
    assert.ok(arcs.some((x) => (x - headX) * facingX > .3 * u), 'billows ahead of the head'); }
});

test('Close View matches (Tim, 2026-12-29): a heavier body within the beast budget at every tier, a head of light, a flame mane, the tail rooted in the haunch', async () => {
  const { sunMesh, SUN_CV_LOOK } = await import('../src/close-view-beast-sun.ts'); const { BEAST_SLOT } = await import('../src/close-view-beast-rig.ts');
  deepFrozen(SUN_CV_LOOK.muscle); deepFrozen(SUN_CV_LOOK.tail);
  for (const tier of ['full', 'balanced', 'low']) { const m = sunMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier], `${tier} ${m.triangles}`);
    let orb = 0, flare = 0; for (let i = 1; i < m.skin.length; i += 4) { if (m.skin[i] === 1) orb++; else if (m.skin[i] === 2) flare++; } assert.ok(orb > 20 && flare > orb, `${tier}: head ${orb}, mane ${flare}`); }
  assert.equal(SUN_CV_LOOK.tail[0][3], 'pelvis', 'the tail grows out of the haunch'); assert.ok(SUN_CV_LOOK.tail[0][2] > SUN_CV_LOOK.tail[3][2] * 2, 'a thick root tapering away');
});
