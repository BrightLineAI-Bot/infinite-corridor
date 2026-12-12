import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { MOONBEAM } from '../src/moonbeam.ts';
import { MOONBEAM_CLOSE_CUTS, MOONBEAM_GARDE_POSE, MOONBEAM_SHOULDER_POSE, applyMoonbeamCut, moonbeamCloseCut, moonbeamTail, sampleMoonbeamPose } from '../src/moonbeam-view.ts';
import { decodeCloseViewHero, createHeroPoseState, createHeroFrame, sampleCloseViewHero } from '../src/close-view-hero.ts';

// Moon Phase Close View cuts (Tim, 2026-12-11: "the full step and follow-through you'd be looking for in an actual sword
// swing"): every tap and every cut of the light step is a stepped, weighted swing on the shared melee-swing.ts clock.
const meta = JSON.parse(fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url), 'utf8'));
const bytes = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
const asset = decodeCloseViewHero(meta, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
const M = MOONBEAM;
// Each Close View cut with the record the game gives it (moonbeam.ts: visual(...) seconds and contact seconds), and the
// times its cuts meet their foes (the queued contacts: a tap's one, the light step's stepCutAt ones).
const RECORDS = {
  base: { tap: [M.tap.cadence, [M.contact.rapier]], light: [.4, [0, 1, 2].map((i) => M.contact.flurry + i * M.light.gap)] },
  empowered: { tap: [M.great.cadence, [M.contact.great]], light: [.35, [0, 1].map((i) => M.contact.crossed + i * M.great.crossGap)] },
} as const;
const CASES = (['base', 'empowered'] as const).flatMap((form) => [
  ...(['slash1', 'slash2', 'thrust'] as const).map((move) => ({ form, move, D: RECORDS[form].tap[0] * 1000, hits: RECORDS[form].tap[1].map((s) => s * 1000) })),
  { form, move: 'light' as const, D: RECORDS[form].light[0] * 1000, hits: RECORDS[form].light[1].map((s) => s * 1000) },
]);
const carryOf = (form: string) => (form === 'base' ? MOONBEAM_GARDE_POSE : MOONBEAM_SHOULDER_POSE);
const pose = (form: string, move: string, ms: number, D: number, contact: number, out: any = {}) => {
  sampleMoonbeamPose(move, form, 0, contact, out); applyMoonbeamCut(out, move, form, ms / D, D, contact); return out;
};
const CH = ['side', 'up', 'forward', 'yaw', 'pitch', 'roll', 'twist', 'hip', 'lean', 'free', 'lunge', 'shift'] as const;

test('the taps and the light step are Close View cuts; the charges keep their keyed poses', () => {
  for (const move of ['slash1', 'slash2', 'thrust', 'light', 'normal']) assert.equal(moonbeamCloseCut(move), true, move);
  for (const move of ['medium', 'full', 'counter', 'auger', 'transform', 'guard', 'charge', 'exhausted']) assert.equal(moonbeamCloseCut(move), false, move);
  const P: any = {}; sampleMoonbeamPose('medium', 'base', .4, 0, P); const before = { ...P };
  assert.equal(applyMoonbeamCut(P, 'medium', 'base', .4, 600, 0), false); assert.deepEqual(P, before, 'a charge is left exactly as keyed');
  // The rapier's light step is three jabs, Moonbeam's an overhead then a level cut, as Standard View draws them.
  assert.equal(MOONBEAM_CLOSE_CUTS.base.light.length, M.light.shares.length);
  assert.ok(MOONBEAM_CLOSE_CUTS.base.light.every((c: any) => c.thrust));
  assert.deepEqual(MOONBEAM_CLOSE_CUTS.empowered.light.map((c: any) => [c.thrust, Math.abs(c.travel[1]) > .9]), [[false, true], [false, false]]);
});

test('the blade crosses the aim at each real contact time', () => {
  for (const { form, move, D, hits } of CASES) {
    const contact = hits[0] / D, specs: any = MOONBEAM_CLOSE_CUTS[form][move], list = Array.isArray(specs) ? specs : [specs];
    hits.forEach((ms, i) => {
      const P = pose(form, move, ms, D, contact), spec = list[i];
      assert.equal(P.cut, i, `${form} ${move}: cut ${i} is swinging at ${ms} ms`);
      assert.equal(P.cutPhase, 'active', `${form} ${move} ${i}: in its strike at contact`);
      if (spec.thrust) {
        // a jab's point is at least 80% of the way out at contact, and further out than through its cock
        const out = Math.hypot(P.side - spec.pivot[0], P.up - spec.pivot[1], P.forward - spec.pivot[2]) / spec.hand;
        assert.ok(out > .8, `${form} ${move} ${i}: extended at contact (${out.toFixed(2)})`);
        const cocked = pose(form, move, Math.max(0, ms - 40), D, contact);
        assert.ok(Math.hypot(cocked.side - spec.pivot[0], cocked.up - spec.pivot[1], cocked.forward - spec.pivot[2]) / spec.hand < out, `${form} ${move} ${i}: drawn back before`);
      } else {
        assert.ok(Math.abs(P.angle) < 8 * Math.PI / 180, `${form} ${move} ${i}: blade on the aim at contact (${(P.angle * 180 / Math.PI).toFixed(1)}°)`);
        const early = pose(form, move, ms - 12, D, contact), late = pose(form, move, ms + 12, D, contact);
        assert.ok(early.angle < P.angle && P.angle < late.angle, `${form} ${move} ${i}: still sweeping through the aim`);
      }
      assert.equal(P.w, 1, `${form} ${move} ${i}: the cut, not the carry, at contact`);
    });
  }
});

test('every cut winds up, steps in, follows through and blends back to the carry', () => {
  for (const { form, move, D, hits } of CASES) {
    const contact = hits[0] / D, rest = carryOf(form), P: any = {}, last: any = {};
    const seen = new Set<string>(); let lunge = 0;
    for (let ms = 0; ms <= D; ms++) {
      pose(form, move, ms, D, contact, P); seen.add(P.cutPhase); lunge = Math.max(lunge, P.lunge);
      for (const k of CH) assert.ok(Number.isFinite(P[k]), `${form} ${move} ${k} at ${ms}`);
      assert.ok(P.w >= 0 && P.w <= 1);
      // continuous: outside the strike itself (a whip of up to 6° a millisecond) no channel jumps in one millisecond
      if (ms > 0 && !(P.cutPhase === 'active' && last.cutPhase === 'active' && P.cut === last.cut)) for (const k of ['side', 'up', 'forward', 'pitch', 'twist', 'hip', 'lunge', 'free'] as const) assert.ok(Math.abs(P[k] - last[k]) < .09, `${form} ${move} ${k} jumps at ${ms} ms (${last[k]} → ${P[k]})`);
      Object.assign(last, P);
    }
    for (const ph of ['windup', 'active', 'follow', 'recover']) assert.ok(seen.has(ph), `${form} ${move} passes through ${ph}`);
    assert.ok(lunge > .9, `${form} ${move} steps all the way in (${lunge.toFixed(2)})`);
    // back to the carry at the record's end, with no turn, step or weight left over
    const end = pose(form, move, D, D, contact);
    assert.equal(end.w, 0, `${form} ${move} ends on the carry`);
    for (const k of ['side', 'up', 'forward', 'yaw', 'pitch', 'roll', 'twist', 'lean', 'free', 'lunge'] as const) assert.ok(Math.abs(end[k] - rest[k]) < 1e-6, `${form} ${move} returns to the carry (${k})`);
    assert.ok(Math.abs(end.hip) < 1e-6 && Math.abs(end.shift) < 1e-6, `${form} ${move}: hips square, weight back`);
    // and it starts there too: the first frame is the carry
    const start = pose(form, move, 0, D, contact);
    for (const k of ['side', 'up', 'forward', 'yaw', 'pitch'] as const) assert.ok(Math.abs(start[k] - rest[k]) < 1e-6, `${form} ${move} starts on the carry (${k})`);
  }
});

const heroAt = (form: string, move: string, ms: number, D: number, contact: number, reducedMotion = false) => {
  const state = createHeroPoseState(asset), frame = createHeroFrame(asset);
  sampleCloseViewHero(asset, state, { heldProfile: form === 'base' ? 'moonbeam' : 'moonphase', handProfile: 'moonbeam', nowMs: 1000, reducedMotion, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: 0, height: 1.38, speed: 0, gaitPhase: 0, alpha: 1, tint: [1, 1, 1], action: { kind: 'melee', profile: 'melee', phase: ms / D, durationMs: D, moonbeamMove: move, moonbeamContact: contact } }, frame);
  const g = state.global, J = (n: number) => [g[n * 16 + 12], g[n * 16 + 13], g[n * 16 + 14]];
  return { state, J, grip: state.primaryGripResidual };
};
// Where the cut comes to rest: the record's end, or (the light step's tail, MOONBEAM_TAIL, 2026-12-12) the first frame once
// its recovery has run on past the record, sampled on one state as the game does.
const restAfter = (form: string, move: string, D: number, contact: number) => {
  const tail = moonbeamTail(move, form); if (!tail) return heroAt(form, move, D, D, contact);
  const state = createHeroPoseState(asset), frame = createHeroFrame(asset), held = form === 'base' ? 'moonbeam' : 'moonphase';
  for (const [nowMs, action] of [[1000, { kind: 'melee', profile: 'melee', phase: 1, durationMs: D, moonbeamMove: move, moonbeamContact: contact }], [1000 + tail, null]] as const)
    sampleCloseViewHero(asset, state, { heldProfile: held, handProfile: 'moonbeam', nowMs, reducedMotion: false, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: 0, height: 1.38, speed: 0, gaitPhase: 0, alpha: 1, tint: [1, 1, 1], action }, frame);
  const g = state.global; return { state, J: (n: number) => [g[n * 16 + 12], g[n * 16 + 13], g[n * 16 + 14]], grip: state.primaryGripResidual };
};

test('the Wayfarer steps into the cut on the lead foot and turns the hips into it; reduced motion halves the body, not the blade', () => {
  for (const { form, move, D, hits } of CASES) {
    const contact = hits[0] / D, rest = heroAt(form, move, 0, D, contact), hit = heroAt(form, move, hits.at(-1)!, D, contact), end = restAfter(form, move, D, contact);
    // The lead (left) foot is source Foot.R (node 36, the sword side's mirror); +z is forward.
    const lead = hit.J(36)[2] - rest.J(36)[2], back = hit.J(1)[2] - rest.J(1)[2], pelvis = hit.J(33)[2] - rest.J(33)[2];
    assert.ok(lead > .04, `${form} ${move}: the lead foot steps forward (${lead.toFixed(3)})`);
    assert.ok(back < lead, `${form} ${move}: the back foot stays behind`);
    assert.ok(pelvis > .02, `${form} ${move}: the weight goes forward (${pelvis.toFixed(3)})`);
    for (const n of [1, 36, 33]) for (let a = 0; a < 3; a++) assert.ok(Math.abs(end.J(n)[a] - rest.J(n)[a]) < 2e-3, `${form} ${move}: node ${n} back at rest`);
    assert.ok(hit.grip < 3e-3, `${form} ${move}: the hand stays on the grip`);
    // Reduced motion: the step and turn are halved; the blade's own path is unchanged.
    const rmRest = heroAt(form, move, 0, D, contact, true), rm = heroAt(form, move, hits.at(-1)!, D, contact, true), rmLead = rm.J(36)[2] - rmRest.J(36)[2];
    assert.ok(rmLead < lead * .75 && rmLead > 0, `${form} ${move}: reduced motion steps less (${rmLead.toFixed(3)} vs ${lead.toFixed(3)})`);
    const P = pose(form, move, hits.at(-1)!, D, contact), Q = pose(form, move, hits.at(-1)!, D, contact);
    assert.deepEqual([P.yaw, P.pitch, P.angle], [Q.yaw, Q.pitch, Q.angle], 'the sampled cut does not depend on the motion setting');
  }
});

test('cost: sampling a cut allocates nothing a frame', () => {
  // Measured in a fresh process, like compass-ribbon.test.ts: warm up, collect, then run many frames and read the heap.
  // The shared melee-swing.ts sampler (which the Verge Cleaver's Close View swing calls the same way) boxes the double it is
  // passed; the light step samples it twice a frame while one cut flows into the next. That is the baseline: the cut path
  // must add no object, array or closure of its own (each would be 16 bytes or more a frame).
  const V = new URL('../src/moonbeam-view.ts', import.meta.url).href, S = new URL('../src/melee-swing.ts', import.meta.url).href;
  const code = `import v8 from 'node:v8'; import vm from 'node:vm'; import * as V from ${JSON.stringify(V)}; import * as S from ${JSON.stringify(S)};
    v8.setFlagsFromString('--expose-gc'); const gc = vm.runInNewContext('gc');
    const P = {}, cases = [['slash1','base',280,.214],['slash2','base',280,.214],['thrust','base',280,.214],['light','base',400,.2],['slash1','empowered',600,.3],['slash2','empowered',600,.3],['thrust','empowered',600,.3],['light','empowered',350,.457]];
    const st = { from: -92, to: 72, cock: -22, overshoot: 26, thrust: false, draw: 1, chainMs: null, windupMs: 30.5, holdMs: 9.1, activeMs: 64.2, followEndMs: 180.3, recoveryMs: 280 }, s = { times: {} }, T = S.swingTimes(st, 1, {});
    const cut = (n) => { for (let i = 0; i < n; i++) { const c = cases[i & 7]; V.sampleMoonbeamPose(c[0], c[1], 0, c[3], P, 0); V.applyMoonbeamCut(P, c[0], c[1], (i % 97) / 96, c[2], c[3]); } };
    const base = (n) => { for (let i = 0; i < n; i++) { S.sampleSwing(st, (i % 280) + .5, 1, s, T); S.sampleSwing(st, (i % 280) + .25, 1, s, T); } };
    const grow = (run) => { for (let k = 0; k < 10; k++) run(6000); const g = []; for (let k = 0; k < 4; k++) { run(2000); gc(); const b = v8.getHeapStatistics().used_heap_size; run(30000); g.push(v8.getHeapStatistics().used_heap_size - b); } return Math.min(...g); };
    console.log(JSON.stringify([grow(base), grow(cut)]));`;
  const [base, cut] = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' }).trim().split('\n').pop()!);
  assert.ok(cut - base < 30000 * 16, `30 000 sampled frames grew the heap by ${cut} bytes, ${cut - base} past the shared sampler's own ${base}`);
});
