// The Nunchaku's triple-A pass (2026-12-11): Close View's authored strike (close-view-player-presentation.ts
// CLOSE_VIEW_NUNCHAKU_STRIKES, close-view-hero.ts nunchakuStrikePose) and Standard View's lean, arm and sweep sized to the real
// hit capsule (tool-nunchaku.ts NUNCHAKU_VIEW.sweep, nunchakuSweep). Presentation only: the slash's numbers are unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { arena, frame } from './nunchaku-helpers.ts';
import { NUNCHAKU, NUNCHAKU_VIEW, nunchakuSweep, nunchakuStdLean, pairAngle, swingAngle, drawNunchaku, drawNunchakuStd, nunchakuState } from '../src/tool-nunchaku.ts';
import { CLOSE_VIEW_NUNCHAKU_STRIKES, sampleNunchakuStrike } from '../src/close-view-player-presentation.ts';
import { decodeCloseViewHero, closeViewHeroBodyAsset, createHeroPoseState, createHeroFrame, sampleCloseViewHero } from '../src/close-view-hero.ts';

const T = CLOSE_VIEW_NUNCHAKU_STRIKES;
const at = (side: number, ms: number, rm = false) => sampleNunchakuStrike(side, ms / T.recordMs, { hand: [0, 0, 0] }, rm);
const PHASES = ['windup', 'snap', 'overshoot', 'settle', 'guard', 'recovery'];

test('the strike is timed to the press visual and the Close View contact it already had', () => {
  assert.equal(T.recordMs, NUNCHAKU_VIEW.swing.ms, 'the record is the press visual');
  assert.equal(T.contactMs, NUNCHAKU.slash.contactMs, 'the snap lands on the contact');
  assert.ok(T.inMs < T.cockMs && T.cockMs < T.contactMs && T.contactMs < T.overMs && T.overMs < T.guardMs && T.guardMs <= T.outMs && T.outMs < T.recordMs);
  assert.deepEqual(T.steps.map((s) => [s.name, s.side]), [['forehand', 1], ['backhand', -1]]);
});

test('the pose sampler: anticipation, then a snap through contact, an overshoot, a settle into guard; neutral ends', () => {
  for (const side of [1, -1]) {
    assert.equal(at(side, 0).weight, 0, 'the carry at the start'); assert.equal(at(side, T.recordMs).weight, 0, 'the carry at the end');
    // `u`: the stick hand's sideways place along the stroke (positive: out on the side it is cocked to), as the pose blends it in
    const u = (ms: number) => { const q = at(side, ms); return side * q.hand[0] * q.weight; };
    let peak = -1, peakU = -Infinity, low = -1, lowU = Infinity, last = -1;
    for (let ms = 0; ms <= T.recordMs; ms += 2) {
      const q = at(side, ms), v = u(ms), i = PHASES.indexOf(q.phase);
      assert.ok(i >= last, `${side}: the phases run in order (${q.phase} at ${ms} ms)`); last = i;
      for (const k of ['yaw', 'pitch', 'twist', 'lean', 'dip', 'weight', 'arc']) assert.ok(Number.isFinite(q[k]), k);
      if (ms <= T.contactMs && v > peakU) { peakU = v; peak = ms; }
      if (ms >= T.contactMs && v < lowU) { lowU = v; low = ms; }
    }
    assert.ok(peak > 0 && peak <= T.cockMs + 4 && peakU > .3, `${side}: wound back first (anticipation peaks at ${peak} ms)`);
    assert.ok(u(T.contactMs) < peakU * .25, `${side}: through the contact by ${T.contactMs} ms`);
    assert.ok(Math.abs(low - T.overMs) <= 2 && lowU < u(T.contactMs) - .4, `${side}: flung past the contact (overshoot at ${low} ms)`);
    assert.ok(u(T.guardMs) > lowU + .05, `${side}: settled back from the overshoot into the guard`);
    assert.ok(side * at(side, T.cockMs).yaw > 2 && side * at(side, T.overMs).yaw < -1.4, `${side}: the stick turned back in the cock and flung round past the contact`);
    assert.equal(at(side, T.guardMs).phase, 'guard');
    // the snap whips: the hand's fastest travel, just before the contact, is far quicker than anything in the wind-up
    const h = (ms: number) => { const q = at(side, ms); return q.hand.map((x: number) => x * q.weight); };
    const rate = (a: number, b: number) => { let m = 0; for (let ms = a; ms < b; ms += 1) { const p = h(ms), q = h(ms + 1); m = Math.max(m, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])); } return m; };
    const snapRate = rate(T.cockMs, T.contactMs), windRate = rate(0, T.cockMs);
    assert.ok(snapRate > 2 * windRate, `${side}: snap ${snapRate.toFixed(3)}/ms vs wind-up ${windRate.toFixed(3)}/ms`);
    // the swing's own progress: 0 cocked, 1 at contact, past 1 at the overshoot, back to 1 in the guard
    assert.equal(at(side, T.cockMs).arc, 0); assert.ok(Math.abs(at(side, T.contactMs).arc - 1) < 1e-9);
    assert.ok(Math.abs(at(side, T.overMs).arc - (1 + T.overArc)) < 1e-9); assert.ok(Math.abs(at(side, T.guardMs).arc - 1) < 1e-9);
    assert.ok(at(side, T.contactMs).hand[2] > .9, 'the stick hand reaches out toward the foe at contact');
  }
  // forehand and backhand are different strokes: cocked on opposite sides of the body
  assert.ok(at(1, T.cockMs).hand[0] > .3 && at(-1, T.cockMs).hand[0] < -.3, 'forehand cocks out to its own side, backhand across the chest');
  assert.ok(Math.sign(at(1, T.overMs).hand[0]) !== Math.sign(at(-1, T.overMs).hand[0]), 'and they follow through to opposite sides');
});

test('where the blow lands at the press (no Close View delay), the wind-up is cut short and the snap still overshoots', () => {
  const Q = T.quick, q = (side: number, ms: number) => sampleNunchakuStrike(side, ms / T.recordMs, { hand: [0, 0, 0] }, false, T.recordMs, 0);
  assert.ok(Q.inMs < Q.cockMs && Q.cockMs < Q.contactMs && Q.contactMs < T.overMs && Q.contactMs < T.contactMs);
  for (const side of [1, -1]) {
    assert.equal(q(side, 0).weight, 0); assert.equal(q(side, T.recordMs).weight, 0);
    assert.equal(q(side, Q.cockMs).arc, 0); assert.ok(Math.abs(q(side, Q.contactMs).arc - 1) < 1e-9); assert.ok(Math.abs(q(side, T.overMs).arc - (1 + T.overArc)) < 1e-9);
    assert.deepEqual(q(side, T.guardMs).hand, at(side, T.guardMs).hand, 'the same guard');
  }
});

test('reduced motion keeps the arm\'s arc and takes a share of the body\'s turn', () => {
  for (const side of [1, -1]) for (const ms of [20, 58, 90, 126, 176, 220]) {
    const a = at(side, ms, false), b = at(side, ms, true);
    assert.deepEqual(b.hand, a.hand); assert.equal(b.yaw, a.yaw); assert.equal(b.weight, a.weight);
    assert.equal(a.body, 1); assert.equal(b.body, T.reducedBody); assert.ok(T.reducedBody > 0 && T.reducedBody < 1);
  }
});

test('Close View hero: each press wears its own forehand or backhand, finite, both bodies, reduced motion; the state keeps its shape', () => {
  const meta = JSON.parse(fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url), 'utf8')), file = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
  const male = decodeCloseViewHero(meta, file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)), female = closeViewHeroBodyAsset(male, 'female');
  for (const asset of [male, female]) for (const reducedMotion of [false, true]) {
    const s: any = createHeroPoseState(asset), f: any = createHeroFrame(asset), keys = Object.keys(s);
    const pose = (nunchaku: number, phase: number) => {
      const input = { nowMs: 1e5, reducedMotion, x: 3, y: 4, groundZ: .3, liftZ: 0, yaw: 0, height: 1.3776, speed: 0, gaitPhase: 0, heldProfile: 'emitter', handProfile: 'emitter', action: { kind: 'ranged', profile: 'emitter', phase, durationMs: 240, nunchaku }, alpha: 1, tint: [1, 1, 1], hitFlash: 0 };
      assert.equal(sampleCloseViewHero(asset, s, input, f), true);
      for (const v of s.pose) assert.ok(Number.isFinite(v)); return [...s.pose];
    };
    const gap = (a: number[], b: number[]) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);
    const braced = pose(0, T.contactMs / 240); assert.equal(s.clip, 'derived-ranged'); // any other emitter keeps the braced tool
    const ends = [pose(1, 0), pose(-1, 0), pose(1, 1), pose(-1, 1)]; for (const e of ends.slice(1)) assert.ok(gap(ends[0], e) < 1e-9, 'both strokes start and end in the same carry');
    const cocks: number[][] = [];
    for (const side of [1, -1]) {
      const cock = pose(side, T.cockMs / 240), hit = pose(side, T.contactMs / 240), over = pose(side, T.overMs / 240); cocks.push(cock);
      assert.ok(gap(hit, braced) > .05, `side ${side}: not the braced tool raise`);
      assert.ok(gap(cock, over) > .05, `side ${side}, reduced ${reducedMotion}: the arm swings from the cock to the overshoot (${gap(cock, over)})`);
    }
    assert.ok(gap(cocks[0], cocks[1]) > .05, 'forehand and backhand cock differently');
    assert.deepEqual(Object.keys(s), keys, 'posing adds no field');
  }
});

test('Standard View: the sweep is sized to the real hit capsule (NUNCHAKU.slash near to far, half each side)', () => {
  const S = NUNCHAKU.slash, v = { on: true, life: S.life, x: 10.5, y: 10.45, dx: 1, dy: 0, side: 1, el: -1, far: S.far, echo: false };
  const q: any = nunchakuSweep(v, true);
  assert.equal(q.far, S.far); assert.equal(q.near, S.near); assert.equal(q.half, S.half);
  // the crescent's outer edge passes through both ends of the capsule and bows out exactly `half` at its middle
  const d = (f: number, l: number) => Math.hypot(f - q.mid, l - q.off);
  assert.ok(Math.abs(d(S.near, 0) - q.R) < 1e-9 && Math.abs(d(S.far, 0) - q.R) < 1e-9, 'through near and far');
  assert.ok(Math.abs(q.R - Math.abs(q.off) - S.half) < 1e-9, 'bowed half the capsule\'s width');
  assert.equal(Math.sign(q.off), -q.bow); assert.equal(nunchakuSweep({ ...v, side: -1 }, true).bow, -q.bow, 'the bow alternates with the press');
  // and a real press: the record's reach is the slash's far, and the drawn footprint runs out to it
  const { g, clock } = arena({ foes: 1, foeAt: 1.4 }); frame(g, clock, 'tool'); frame(g, clock);
  const rec = nunchakuState(g).slashes.find((x: any) => x.on && !x.echo); assert.ok(rec, 'a slash was laid');
  assert.ok(Math.abs(rec.far - S.far) < 1e-9, `the struck reach is slash.far (${rec.far})`);
  g.presentation = { reduceMotion: true };
  const pts: number[][] = []; const ctx: any = new Proxy({}, { get: (_t, k) => k === 'lineTo' || k === 'moveTo' ? (x: number, y: number) => pts.push([x, y]) : () => {}, set: () => true });
  const s = 36, ox = 430, oy = 466; drawNunchaku(ctx, g, (p: any) => [ox + (p.x - rec.x) * s, oy + (p.y - rec.y) * s], s, 1);
  const far = Math.max(...pts.map(([x, y]) => (x - ox) * rec.dx + (y - oy) * rec.dy)) / s;
  assert.ok(far > S.far - .05 && far < S.far + .2, `the sweep reaches ${far.toFixed(2)} tiles (slash.far ${S.far}), not the old 1-tile trail`);
});

test('Standard View: the sweep grows out, holds and fades over the slash\'s life; still under reduced motion', () => {
  const S = NUNCHAKU.slash, SW = NUNCHAKU_VIEW.sweep, v: any = { life: S.life, far: S.far, side: 1 };
  const g0 = nunchakuSweep({ ...v, life: S.life }).grow, g1 = nunchakuSweep({ ...v, life: S.life - SW.growMs / 2000 }).grow, g2 = nunchakuSweep({ ...v, life: S.life - SW.growMs / 1000 }).grow;
  assert.ok(g0 === 0 && g1 > .5 && g1 < 1 && g2 === 1, 'the head races out, eased');
  assert.equal(nunchakuSweep({ ...v, life: S.life - (SW.growMs + SW.holdMs) / 1000 }).alpha, 1);
  assert.ok(nunchakuSweep({ ...v, life: .001 }).alpha < .05, 'faded by the end of the slash');
  for (const life of [S.life, .1, .001]) { const q: any = nunchakuSweep({ ...v, life }, true); assert.equal(q.grow, 1); assert.equal(q.alpha, 1); }
});

test('Standard View: her lean and the pair\'s overshoot; reduced motion draws the end, without a lean', () => {
  const W = NUNCHAKU_VIEW.swing, B = NUNCHAKU_VIEW.body, P = NUNCHAKU_VIEW.pair, D = Math.PI / 180;
  assert.equal(nunchakuStdLean(1, 0), 0); assert.equal(nunchakuStdLean(1, W.ms), 0, 'upright at both ends');
  assert.ok(Math.abs(nunchakuStdLean(1, B.holdMs) - B.lean) < 1e-9 && Math.abs(nunchakuStdLean(-1, B.holdMs) + B.lean) < 1e-9, 'into the aim\'s side');
  for (let e = 0; e <= W.ms; e += 5) assert.ok(Math.abs(nunchakuStdLean(.7, e)) <= B.lean + 1e-9);
  assert.equal(nunchakuStdLean(1, B.holdMs, true), 0, 'no lean under reduced motion');
  assert.ok(Math.abs(pairAngle(0, 1, W.whip) - (W.to + P.over) * D) < 1e-9, 'flung past the swing\'s end');
  assert.ok(Math.abs(pairAngle(0, 1, W.whip + P.settleMs) - W.to * D) < 1e-9, 'and settled back onto it');
  assert.equal(pairAngle(0, -1, 30, true), swingAngle(0, -1, W.whip), 'reduced motion: the end');
  const draw = (left: number, still: boolean) => { const log: string[] = []; const ctx: any = new Proxy({}, { get: (_t, k: string) => (...a: any[]) => { for (const n of a) if (typeof n === 'number') assert.ok(Number.isFinite(n)); log.push(k + a.map((n) => typeof n === 'number' ? n.toFixed(3) : '').join(',')); }, set: () => true }); drawNunchakuStd(ctx, 430, 466, 36, 'right', true, { x: .8, y: .6 }, 1, left, still); return log; };
  assert.deepEqual(draw(200, true), draw(40, true), 'reduced motion: the same frame whatever the clock');
  assert.notDeepEqual(draw(200, false), draw(40, false), 'full motion: the pair and arm move');
});
