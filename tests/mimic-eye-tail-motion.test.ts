// The Mimic Eye's tail in motion (Tim, 2026-12-07): its spin is a whip (a weighted pull back, the sweep, the tip lagging, overshooting
// and settling) that never changes the tail's length; its grab with the tail is the tail itself (no rod): it reaches out to her, its
// tip wraps round her and reels her in, in both views; a grab with the tongue is a pink lash with a sticky bulb that ends on her.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { MIMIC, MIMIC_KIND, MIMIC_MOVES, MIMIC_FORMS, mimicPools, mimicGrabReach } from '../src/mimic-eye.ts';
import { MIMIC_ART, MIMIC_BODY, MIMIC_LAID as L, layMimicBody, mimicWhipClock, mimicGrabTarget } from '../src/mimic-eye-body.ts';
import { drawMimicEye } from '../src/mimic-eye-render.ts';
import { createMimicTrack, sampleMimic, MIMIC_SKELETON } from '../src/close-view-beast-mimic.ts';
import { boneLocalToWorld } from '../src/close-view-beast-rig.ts';

const W = MIMIC_BODY.tail.whip, T = MIMIC_BODY.tail;
const tailLength = () => { let s = 0; for (let i = 1; i <= L.TN; i++) s += Math.hypot(L.TLX[i] - L.TLX[i - 1], L.TLY[i] - L.TLY[i - 1], L.TLZ[i] - L.TLZ[i - 1]); return s; };
// One spin, as both views see it: the pull back for `wind` ms, the sweep for `spin` ms, then back to its stance; `each(t)` after each laying.
function spin(each, { quiet = false, wind = 420, sweep = 600, after = 900, step = 10, st = 1 } = {}) {
  const mem = {};
  for (let t = 0; t <= wind + sweep + after; t += step) { const pose = t < wind ? 'spinWind' : t < wind + sweep ? 'spin' : null;
    mimicWhipClock(mem, pose, 5000 + t, quiet); layMimicBody(st, pose, 1, 0, false, false, 0, pose === 'spin' ? 0 : pose === 'spinWind' ? .6 : 1); each(t, pose); }
}

test('the whip keeps the tail its length: every step along it keeps its length, whatever the pull, the sweep or the snap', () => {
  for (const st of [0, 1]) { let most = 0;
    spin((t) => { const len = tailLength(); assert.ok(Math.abs(len - T.len) < 1e-3, `length ${len.toFixed(4)} at ${t} ms`); for (let i = 1; i <= L.TN; i++) { const d = Math.hypot(L.TLX[i] - L.TLX[i - 1], L.TLY[i] - L.TLY[i - 1], L.TLZ[i] - L.TLZ[i - 1]); assert.ok(Math.abs(d - T.len / L.TN) < 1e-4, `step ${i} at ${t} ms`); }
      for (let i = 0; i <= L.TN; i++) most = Math.max(most, Math.abs(L.TLZ[i])); }, { st });
    assert.ok(most > 1, `it swings out of the side view's plane (${most.toFixed(2)})`); }
});

test('the whip: a pull back first, then the sweep led by the root with the tip lagging, the tip overshooting and ringing, then settling back to rest', () => {
  let pulled = false, lagged = 0, over = 0, wrongWay = false, end = null;
  spin((t, pose) => { const a0 = L.TLA[0], a1 = L.TLA[L.TN];
    if (pose === 'spinWind') { if (a0 > 1e-6) wrongWay = true; if (a0 < -W.pull * .9) pulled = true; }
    if (pose === 'spin') { if (a0 - a1 > lagged) lagged = a0 - a1; over = Math.max(over, a1 - W.sweep); }
    end = [a0, a1]; });
  assert.ok(pulled && !wrongWay, 'it draws the tail back away from the swing first');
  assert.ok(lagged > .5, `the tip trails the root through the sweep (${lagged.toFixed(2)} rad)`);
  assert.ok(over > .1 && over <= W.snap + 1e-9, `the tip snaps past the sweep's end (${over.toFixed(2)} rad)`);
  assert.ok(Math.abs(end[0]) < 1e-6 && Math.abs(end[1]) < 1e-6, 'settled back to rest');
  // a frame rate never changes it: the whip is a function of time
  const at = (step) => { const out = []; spin((t) => { if (t % 30 === 0) out.push([t, L.TLA[L.TN]]); }, { step }); return out; };
  const a = at(10), b = at(30); for (const [t, v] of b) { const q = a.find((r) => r[0] === t); assert.ok(q && Math.abs(q[1] - v) < 1e-9, `the same at ${t} ms`); }
});

test('reduced motion: the whip still sweeps, but with no lag and no snap (the tail turns as one)', () => {
  let swept = false; spin((t, pose) => { for (let i = 1; i <= L.TN; i++) assert.ok(Math.abs(L.TLA[i] - L.TLA[0]) < 1e-9, `one turn at ${t} ms`); if (pose === 'spin' && L.TLA[0] > W.sweep * .9) swept = true; assert.ok(L.TLA[0] <= W.sweep + 1e-6); }, { quiet: true });
  assert.ok(swept);
});

test('the tail grab: the tail itself reaches her and, holding, its tip wraps round her; no grab, no reach', () => {
  const G = T.grab, x = 3.4, z = .8;
  layMimicBody(1, 'grab', 1, 0, false, false, 0, .2); assert.equal(L.SIL.reach, 0, 'no grab target: no reach');
  mimicGrabTarget(1, 0, x, z); layMimicBody(1, 'grab', 1, 0, false, false, 0, .2); assert.equal(L.SIL.reach, 1);
  const tip = [L.TLX[L.TN], L.TLY[L.TN], L.TLZ[L.TN]]; assert.ok(Math.hypot(tip[0] - x, tip[1] - G.coilLow, tip[2] - z) < 1e-3, `its tip is on her (${tip.map((v) => v.toFixed(2))})`);
  for (let i = 1; i <= L.TN; i++) assert.ok(L.TLW[i] <= L.TLW[i - 1] + 1e-9, 'the same tapering tail');
  // holding: its last share circles her, at about coilR, rising
  mimicGrabTarget(1, 1, x, z); layMimicBody(1, 'hold', 1, 0, false, false, 0, .2);
  const from = Math.ceil(L.TN * (1 - G.coil)) + 1; let turn = 0, prev = null;
  for (let i = from; i <= L.TN; i++) { const r = Math.hypot(L.TLX[i] - x, L.TLZ[i] - z); assert.ok(r > G.coilR * .6 && r < G.coilR * 1.05, `point ${i} round her (${r.toFixed(2)})`);
    const a = Math.atan2(L.TLZ[i] - z, L.TLX[i] - x); if (prev !== null) turn += Math.abs(Math.atan2(Math.sin(a - prev), Math.cos(a - prev))); prev = a; }
  assert.ok(turn > Math.PI * 1.6, `it wraps her (${(turn / Math.PI / 2).toFixed(2)} turns)`);
  // its reach is cleared once laid
  layMimicBody(1, 'hold', 1, 0, false, false, 0, .2); assert.equal(L.SIL.reach, 0);
});

test('caught, she is reeled in from where the grab caught her (no jump), and the views follow her: out with the lash, in as it draws back', () => {
  const w = arena({ player: { x: 23, y: 18 } }); w.carry = (x, y) => { w.player.x = x; w.player.y = y; };
  const e = beast(w, MIMIC_KIND, { id: 'me', hp: 6000, damage: 1 }); mimicPools(e); run(w, .05);
  const s = e.pack; s.cd = {}; s.gap = 0; s.attack = null; s.seq = 2; for (const k of [...MIMIC_MOVES, ...Object.values(MIMIC_FORMS).flatMap((R) => R.moves)]) if (k !== 'mimicGrab') s.cd[k] = 999;
  const mem = {}, R = {}; let caughtAt = null, last = null, jump = 0, minD = Infinity, viewOff = 0;
  run(w, 4, () => { if (s.attack === 'mimicGrab') s.cd.mimicGrab = 999; w.player.hp = 1e9;
    const d = Math.hypot(w.player.x - e.x, w.player.y - e.y); mimicGrabReach(e, mem, w.dt, false, R);
    if (e.mimicHolding) { if (caughtAt === null) caughtAt = d; if (last !== null) jump = Math.max(jump, Math.abs(d - last)); last = d; minD = Math.min(minD, d); viewOff = Math.max(viewOff, Math.abs(R.dist - d)); } });
  assert.ok(caughtAt !== null, 'caught');
  assert.ok(caughtAt > 2, `she was caught out there (${caughtAt.toFixed(2)})`); assert.ok(jump < .6, `reeled, never snapped in (${jump.toFixed(2)} a step)`);
  assert.ok(minD < MIMIC.grab.close + 1.2, `reeled right in (${minD.toFixed(2)})`);
  assert.ok(viewOff < .45, `the views hold her where she is (${viewOff.toFixed(2)})`);
});

// A canvas that records each fill colour and each stroke's width.
function recorder() {
  const ops = []; let st = { fillStyle: '', strokeStyle: '', lineWidth: 1 };
  const target = { canvas: { width: 800, height: 600 }, globalAlpha: 1, globalCompositeOperation: 'source-over', lineCap: 'butt', lineJoin: 'miter', font: '', filter: 'none',
    get fillStyle() { return st.fillStyle; }, set fillStyle(v) { st.fillStyle = v; }, get strokeStyle() { return st.strokeStyle; }, set strokeStyle(v) { st.strokeStyle = v; }, get lineWidth() { return st.lineWidth; }, set lineWidth(v) { st.lineWidth = v; },
    fill() { ops.push({ op: 'fill', style: st.fillStyle }); }, stroke() { ops.push({ op: 'stroke', style: st.strokeStyle, w: st.lineWidth }); },
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }) };
  return { ctx: new Proxy(target, { get(t, k) { if (k in t) return t[k]; return () => {}; }, set(t, k, v) { t[k] = v; return true; } }), ops };
}
const grabber = (tail, face = 1) => { const e = { id: 'g' + tail + face, kind: MIMIC_KIND, x: 10, y: 10, hp: 100, maxHp: 100, scale: 1.3, facingX: face, mimicHeading: { x: face, y: 0 }, mimicStand: 1, mimicPose: 'grab', mimicTongue: .9, mimicTail: tail ? 'tail' : 'tongue', mimicTongueAim: { x: .92 * face, y: .38 } }; mimicPools(e); return e; };

test('standard view: a tail grab draws no rod and no tongue (the tail is the reach); a tongue grab draws the pink lash and its sticky bulb', () => {
  for (const face of [1, -1]) {
    { const e = grabber(true, face), { ctx, ops } = recorder(); for (let t = 0; t < 5; t++) drawMimicEye(ctx, e, 40, 1000 + t * 33, 0, 0, null);
      assert.ok(!ops.some((o) => o.style === MIMIC_ART.tongue || o.style === MIMIC_ART.tongueTip), 'no tongue');
      const rest = grabber(true, face); rest.mimicTongue = 0; const R0 = recorder(); for (let t = 0; t < 5; t++) drawMimicEye(R0.ctx, rest, 40, 1000 + t * 33, 0, 0, null);
      const strokes = (list) => list.filter((o) => o.op === 'stroke').length; assert.equal(strokes(ops), strokes(R0.ops), 'no rod: the reaching tail draws as many strokes as the tail at rest'); }
    { const e = grabber(false, face), { ctx, ops } = recorder(); drawMimicEye(ctx, e, 40, 1000, 0, 0, null);
      assert.ok(ops.some((o) => o.op === 'fill' && o.style === MIMIC_ART.tongue), 'the lash'); assert.ok(ops.some((o) => o.op === 'fill' && o.style === MIMIC_ART.tongueTip), 'its sticky pad'); assert.ok(ops.some((o) => o.op === 'fill' && o.style === MIMIC_ART.tongueGloss), 'its gloss'); }
  }
});

test('Close View: a tail grab sends the tail to her and keeps the tongue in; a tongue grab ends its bulb on her; both facings', () => {
  const bone = (tr, name) => { const out = [0, 0, 0]; boneLocalToWorld(tr.pose, name, 0, 0, 0, out); return out; }, tip = 't' + (Object.keys(MIMIC_SKELETON.index).filter((k) => /^t\d+$/.test(k)).length - 1);
  for (const face of [1, -1]) for (const tail of [true, false]) {
    const e = grabber(tail, face), tr = createMimicTrack(); e.x = 0; e.y = 0; let F;
    for (let i = 0; i < 12; i++) F = sampleMimic(tr, e, { x: 0, y: 0, z: 0, scale: 1.3, now: 1000 + i * 33, reduce: false, tier: 'full', target: null, dead: false });
    assert.ok(F && F.skin.every(Number.isFinite));
    const a = e.mimicTongueAim, l = Math.hypot(a.x, a.y), d = MIMIC.grab.reach * .9, her = [a.x / l * d, a.y / l * d];
    if (tail) { const t = bone(tr, tip); assert.ok(Math.hypot(t[0] - her[0], t[1] - her[1]) < .4, `the tail's tip on her (${t.map((v) => v.toFixed(2))} vs ${her.map((v) => v.toFixed(2))})`);
      assert.ok(tr.pose.scl[MIMIC_SKELETON.index.tongue1] < .5, 'the tongue stays in'); }
    else { const b = bone(tr, 'tongue1'); assert.ok(Math.hypot(b[0] - her[0], b[1] - her[1]) < .6, `the bulb on her (${b.map((v) => v.toFixed(2))})`); assert.ok(b[2] < 1.2, 'at her middle, not over her head'); }
  }
});
