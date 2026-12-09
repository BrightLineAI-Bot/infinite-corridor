import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MOONBEAM_KEYS, MOONBEAM_POSE_CHANNELS, MOONBEAM_GARDE_POSE, MOONBEAM_SHOULDER_POSE, sampleMoonbeamPose } from '../src/moonbeam-view.ts';
import { decodeCloseViewHero, createHeroPoseState, createHeroFrame, sampleCloseViewHero } from '../src/close-view-hero.ts';

// Moon Phase refinements (2026-12-09): keyframed poses for both forms, sampled around each move's real contact time.
const meta = JSON.parse(fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url), 'utf8'));
const bytes = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
const asset = decodeCloseViewHero(meta, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
// Each move with the contact share the game gives it (moonbeam.ts durations and contact times).
const MOVES = {
  base: [['slash1', .214], ['slash2', .214], ['thrust', .214], ['light', .2], ['medium', 0], ['counter', .167], ['auger', .36], ['guard', 0], ['charge', 0], ['exhausted', 0]],
  empowered: [['slash1', .3], ['slash2', .3], ['thrust', .3], ['light', .457], ['full', .246], ['medium', 0], ['charge', 0], ['transform', 0], ['guard', 0]],
} as const;

test('every keyframe table is ordered, inside 0..2 and names only pose channels', () => {
  for (const form of ['base', 'empowered'] as const) for (const [move, spec] of Object.entries(MOONBEAM_KEYS[form]) as [string, any][]) {
    let last = 0;
    for (const key of spec.keys) {
      assert.ok(key.k > last - 1e-12 && key.k <= 2, `${form} ${move} keys ascend inside 0..2`); last = key.k;
      for (const name of Object.keys(key)) if (name !== 'k') assert.ok(MOONBEAM_POSE_CHANNELS.includes(name), `${form} ${move}: ${name}`);
    }
    assert.equal(spec.keys.at(-1).k, 2, `${form} ${move} ends at k=2`);
  }
});

test('poses are finite, keyed contacts land on their contact time and every move returns to its rest', () => {
  for (const form of ['base', 'empowered'] as const) for (const [move, c] of MOVES[form]) {
    for (let i = 0; i <= 40; i++) { const P = sampleMoonbeamPose(move, form, i / 40, c); for (const k of MOONBEAM_POSE_CHANNELS) assert.ok(Number.isFinite(P[k]), `${form} ${move} ${k}`); assert.ok(P.weight >= 0 && P.weight <= 1); }
    const end = sampleMoonbeamPose(move, form, 1, c), rest = form === 'base' ? MOONBEAM_GARDE_POSE : MOONBEAM_SHOULDER_POSE;
    // The charge holds its last pose: the hold always resolves into another visual (a release, the stance, the transformation or exhaustion).
    if (move !== 'full' && move !== 'charge') for (const k of ['side', 'up', 'forward', 'yaw', 'pitch']) assert.ok(Math.abs(end[k] - rest[k]) < 1e-9, `${form} ${move} returns to rest (${k})`);
  }
  // A keyed contact is hit exactly: the thrust is fully extended and level at its contact time.
  const thrust = sampleMoonbeamPose('thrust', 'base', .214, .214); assert.equal(thrust.pitch, 0); assert.equal(thrust.lunge, 1);
  // The crossed cuts: overhead at the first contact, level at the second (.16 s and .28 s of .35 s).
  assert.ok(sampleMoonbeamPose('light', 'empowered', .16 / .35, .16 / .35).roll < -1.4);
  assert.ok(Math.abs(sampleMoonbeamPose('light', 'empowered', .28 / .35, .16 / .35).roll) < 1e-9);
  // The full charge turns the whole body once and ends facing forward.
  assert.ok(Math.abs(sampleMoonbeamPose('full', 'empowered', 1, .246).spin + Math.PI * 2) < 1e-9);
  // A press starts the hold visual: its first frames stay at rest, so a tap never flashes another pose.
  for (const form of ['base', 'empowered'] as const) { const P = sampleMoonbeamPose('hold', form, .04, 0), R = sampleMoonbeamPose('slash1', form, 0, .3); for (const k of ['side', 'up', 'forward', 'yaw', 'pitch']) assert.ok(Math.abs(P[k] - R[k]) < .03, `${form} hold starts at rest`); }
});

const segDist = (p: number[], a: number[], b: number[]) => { const ab = b.map((v, i) => v - a[i]), ap = p.map((v, i) => v - a[i]), t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2))); return Math.hypot(...ap.map((v, i) => v - ab[i] * t)); };
const segSeg = (a: number[], b: number[], c: number[], d: number[]) => { let best = Infinity; for (let i = 0; i <= 16; i++) { const t = i / 16; best = Math.min(best, segDist(a.map((v, k) => v + (b[k] - v) * t), c, d)); } return best; };

test('the imported hand reaches every pose and the blade clears the head, torso and legs', () => {
  for (const form of ['base', 'empowered'] as const) for (const [move, c] of MOVES[form]) for (let i = 0; i <= 20; i++) for (const reducedMotion of [false, true]) {
    const phase = i / 20, state = createHeroPoseState(asset), frame = createHeroFrame(asset);
    assert.equal(sampleCloseViewHero(asset, state, { heldProfile: form === 'base' ? 'moonbeam' : 'moonphase', handProfile: 'moonbeam', nowMs: 1000, reducedMotion, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: 0, height: 1.38, speed: 0, gaitPhase: 0, alpha: 1, tint: [1, 1, 1], action: { kind: 'melee', profile: 'melee', phase, moonbeamMove: move, moonbeamContact: c } }, frame), true);
    assert.ok(frame.rightSocket.every(Number.isFinite) && frame.positionsNormals.every(Number.isFinite));
    assert.ok(state.primaryGripResidual < 3e-3, `${form} ${move} ${phase}: grip lands (${state.primaryGripResidual})`);
    // Source space: the blade runs up socket -X from the grip, from just past the guard to the tip.
    const g = state.global, J = (n: number) => [g[n * 16 + 12], g[n * 16 + 13], g[n * 16 + 14]], so = 16 * 16, l = Math.hypot(g[so], g[so + 1], g[so + 2]), d = [-g[so] / l, -g[so + 1] / l, -g[so + 2] / l];
    const ws = state.worldScale, o = J(16), a = o.map((v, k) => v + d[k] * .12 / ws), b = o.map((v, k) => v + d[k] * (form === 'base' ? 1.03 : 1.45) / ws);
    assert.ok(segDist(J(3), a, b) > .2, `${form} ${move} ${phase}: blade clears the head`);
    assert.ok(segSeg(a, b, J(28), J(4)) > .14, `${form} ${move} ${phase}: blade clears the torso`);
    assert.ok(Math.min(segSeg(a, b, J(30), J(29)), segSeg(a, b, J(32), J(31))) > .08, `${form} ${move} ${phase}: blade clears the legs`);
  }
});
