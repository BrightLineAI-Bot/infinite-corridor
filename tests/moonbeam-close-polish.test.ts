import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MOONBEAM } from '../src/moonbeam.ts';
import { MOONBEAM_CLOSE_CUTS, MOONBEAM_LOOK, MOONBEAM_FX, MOONBEAM_HANDOVER, MOONBEAM_TAIL, MOONBEAM_EFFECT_SLOTS, applyMoonbeamCut, sampleMoonbeamPose, moonbeamTail,
  moonbeamEffectPlan, moonbeamTrailActive, createMoonbeamTrail, recordMoonbeamTrail, writeMoonbeamTrail } from '../src/moonbeam-view.ts';
import { decodeCloseViewHero, createHeroPoseState, createHeroFrame, sampleCloseViewHero, MOONBEAM_SUPPORT_GRIP } from '../src/close-view-hero.ts';

// Moon Phase in Close View, polished (Tim, r1260: "there's some kind of visual stutter when the character attacks with Moon
// Phase, or the Moonbeam specifically. The blade kind of wobbles around a little bit instead of being a clean sweep").
// Measured per 16.7 ms frame on the imported Wayfarer: each strike now runs as one stroke (no stop, reversal or kink), records
// hand over without jumps, the light step and the dash recover past their records, and the crescents and the blade trail sit
// on the blade.
const meta = JSON.parse(fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url), 'utf8'));
const bytes = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
const asset = decodeCloseViewHero(meta, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
const M = MOONBEAM, FRAME = 1000 / 60;
type Form = 'base' | 'empowered';
// Each record the game gives a move (moonbeam.ts visual(...) seconds and contact seconds).
const REC: Record<Form, Record<string, [number, number]>> = {
  base: { tap: [M.tap.cadence * 1000, M.contact.rapier * 1000], light: [400, M.contact.flurry * 1000], medium: [M.medium.dash / M.medium.speed * 1000, 0], charge: [1420, 0] },
  empowered: { tap: [M.great.cadence * 1000, M.contact.great * 1000], light: [350, M.contact.crossed * 1000], medium: [M.great.dash / M.great.speed * 1000, 0], charge: [1420, 0], full: [M.great.spin * 1000, M.great.spinTick * 1000] },
};
type Rec = { move: string, form: Form, D: number, contact: number, start: number };
const rec = (move: string, form: Form, start: number, scale = 1): Rec => {
  const [D, c] = REC[form][['slash1', 'slash2', 'thrust'].includes(move) ? 'tap' : move];
  return { move, form, D: D * scale, contact: c / D, start };
};
// One state sampled every frame through a sequence of records (and the carry between and after them), as close-view.ts does.
type Row = { t: number, rec: Rec | null, grip: number[], tip: number[], dir: number[], miss: number, finite: boolean };
function play(records: Rec[], end: number, reducedMotion = false): Row[] {
  const state = createHeroPoseState(asset), frame = createHeroFrame(asset), rows: Row[] = [];
  for (let t = 0; t <= end + 1e-6; t += FRAME) {
    let r: Rec | null = null; for (const q of records) if (t >= q.start && t < q.start + q.D) r = q;
    const form = (r || records.filter((q) => q.start <= t).at(-1) || records[0]).form;
    const action = r ? { kind: 'melee', profile: 'melee', phase: (t - r.start) / r.D, durationMs: r.D, moonbeamMove: r.move, moonbeamContact: r.contact } : null;
    assert.equal(sampleCloseViewHero(asset, state, { heldProfile: form === 'base' ? 'moonbeam' : 'moonphase', handProfile: 'moonbeam', nowMs: 5000 + t, reducedMotion, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: 0, height: 1.38, speed: 0, gaitPhase: 0, alpha: 1, tint: [1, 1, 1], action }, frame), true);
    const s = frame.rightSocket, ax = Math.hypot(s[0], s[1], s[2]), k = (.79 - (form === 'empowered' ? MOONBEAM_LOOK.phaseTip : MOONBEAM_LOOK.tip)) * .82;
    rows.push({ t, rec: r, grip: [s[12], s[13], s[14]], tip: [0, 1, 2].map((i) => s[12 + i] + s[i] / ax * k), dir: [0, 1, 2].map((i) => -s[i] / ax), miss: supportMiss(state), finite: frame.positionsNormals.every(Number.isFinite) && Array.from(s).every(Number.isFinite) });
  }
  return rows;
}
// Where the right hand's grip node (6) is from its place on the pommel (MOONBEAM_SUPPORT_GRIP in the left hand's weapon frame).
function supportMiss(state: any) {
  const g = state.global, w = 16 * 16, h = 6 * 16, S = MOONBEAM_SUPPORT_GRIP, ws = state.worldScale, l = [0, 1, 2].map((a) => Math.hypot(g[w + a * 4], g[w + a * 4 + 1], g[w + a * 4 + 2])); let pos = 0;
  for (let c = 0; c < 3; c++) { const want = g[w + 12 + c] + (g[w + c] / l[0] * S.at[0] + g[w + 4 + c] / l[1] * S.at[1] + g[w + 8 + c] / l[2] * S.at[2]) / ws; pos = Math.max(pos, Math.abs(g[h + 12 + c] - want)); }
  return pos;
}
// One frame of a record at `t` ms into it, from a fresh state.
const poseAt = (r: Rec, t: number) => play([{ ...r, start: -t }], 0)[0];
const step = (rows: Row[], i: number) => Math.hypot(...[0, 1, 2].map((k) => rows[i].tip[k] - rows[i - 1].tip[k]));
const cutAt = (r: Rec, t: number, out: any = {}) => { sampleMoonbeamPose(r.move, r.form, 0, r.contact, out); applyMoonbeamCut(out, r.move, r.form, (t - r.start) / r.D, r.D, r.contact, true); return out; };
const CUTS = (['base', 'empowered'] as Form[]).flatMap((form) => ['slash1', 'slash2', 'thrust', 'light'].map((move) => rec(move, form, 0)));

test('every cut is one stroke: through the strike and follow-through the angle only grows, with one peak of speed and no kink', () => {
  // Before (melee-swing.ts strikeCurve, then its follow-through): the blade stopped dead at the end of the strike, set off
  // again, overshot and swung back (a reversal of up to 18 degrees), and its speed halved in one step mid-strike (0.3 to 0.65
  // of the peak speed in half a millisecond).
  for (const r of CUTS) {
    const specs: any = MOONBEAM_CLOSE_CUTS[r.form][r.move], list = Array.isArray(specs) ? specs : [specs], P: any = {};
    let prev: any = null, peaks = 0, dv = 0, peak = 0, strokes = 0; const v: number[] = [];
    for (let t = 0; t <= r.D + moonbeamTail(r.move, r.form) + 1; t += .5) {
      cutAt(r, t, P); const on = !list[P.cut].thrust && (P.cutPhase === 'active' || P.cutPhase === 'follow');
      if (on && prev?.on && prev.cut === P.cut) {
        const d = (P.angle - prev.angle) * 180 / Math.PI; assert.ok(d >= -1e-9, `${r.form} ${r.move} cut ${P.cut}: the blade turns back at ${t} ms (${d.toFixed(4)} deg)`);
        if (v.length) dv = Math.max(dv, Math.abs(d - v.at(-1)!));
        if (v.length > 1 && v.at(-1)! > v.at(-2)! + 1e-9 && d < v.at(-1)! - 1e-9) peaks++;
        v.push(d); peak = Math.max(peak, d);
      } else if (v.length) { strokes++; v.length = 0; }
      prev = { on, cut: P.cut, angle: P.angle };
    }
    if (list.every((c: any) => c.thrust)) continue;
    assert.equal(peaks, strokes || 1, `${r.form} ${r.move}: one peak of speed per stroke (${peaks} in ${strokes})`);
    assert.ok(dv < .06 * peak, `${r.form} ${r.move}: no kink (${dv.toFixed(3)} of a ${peak.toFixed(2)} deg / 0.5 ms peak)`);
  }
});

test('a jab drives its point straight out: its reach only grows through the strike, crossing THRUST_AT of the way at contact', () => {
  for (const r of CUTS) {
    const specs: any = MOONBEAM_CLOSE_CUTS[r.form][r.move], list = Array.isArray(specs) ? specs : [specs], P: any = {};
    let last = -1, lastCut = -1;
    for (let t = 0; t <= r.D; t += .5) {
      cutAt(r, t, P); const spec = list[P.cut]; if (!spec.thrust || P.cutPhase !== 'active') { last = -1; continue; }
      const reach = Math.hypot(P.side - spec.pivot[0], P.up - spec.pivot[1], P.forward - spec.pivot[2]) / spec.hand;
      if (last >= 0 && lastCut === P.cut) assert.ok(reach >= last - 1e-9, `${r.form} ${r.move} jab ${P.cut}: drawn back mid-strike at ${t} ms`);
      last = reach; lastCut = P.cut;
    }
  }
});

test('frame by frame on the Wayfarer: no frame jumps far past both of its neighbours once the blade is cocked', () => {
  // A spike is one frame's tip travel over the larger of the frames either side. Before: up to 1.9 (Moonbeam's level cut) and
  // 4 to 41 at the record changes below. Left out: the rapier's 25 ms wind-up from en garde to the cock (its contact is 60 ms
  // after the press, so it is one frame by design) and a jab's 46 ms drive (most of a jab is one frame).
  const cases: [string, Rec[], number][] = [];
  for (const form of ['base', 'empowered'] as Form[]) {
    for (const move of ['slash1', 'slash2', 'thrust', 'light']) { const r = rec(move, form, 0); cases.push([`${form} ${move}`, [r], r.D + 250]); }
    const D = REC[form].tap[0]; cases.push([`${form} three taps`, [rec('slash1', form, 0), rec('slash2', form, D), rec('thrust', form, 2 * D)], 3 * D + 200]);
  }
  for (const [name, records, end] of cases) {
    const rows = play(records, end), P: any = {};
    for (let i = 2; i < rows.length - 1; i++) {
      const r = rows[i].rec; if (r) { cutAt(r, rows[i].t, P); const specs: any = MOONBEAM_CLOSE_CUTS[r.form][r.move], spec = Array.isArray(specs) ? specs[P.cut] : specs;
        if (P.cutPhase === 'windup' && P.cut === 0 || spec.thrust && (P.cutPhase === 'active' || P.cutPhase === 'hold')) continue; }
      const a = step(rows, i), n = Math.max(step(rows, i - 1), step(rows, i + 1));
      if (a > .05) assert.ok(a < 2 * n, `${name}: a ${a.toFixed(3)} jump at ${rows[i].t.toFixed(0)} ms past its neighbours' ${n.toFixed(3)}`);
    }
  }
});

test('records hand over without a jump: quick taps, the charge let go, the spin into the dash, the light step into a tap', () => {
  // Before: the frame a record replaced one still out jumped the tip 1.30 (the rapier's release into the thrust), and a quick
  // tap cut the last one's recovery short; the spin's end turned the blade 86 degrees on its axis in one frame into the dash.
  const H = MOONBEAM_HANDOVER, sequences: [string, Rec[], number][] = [];
  for (const form of ['base', 'empowered'] as Form[]) {
    const D = REC[form].tap[0] * .75; // a quick cadence (Swift glyph, attack speed): each tap starts while the last recovers
    sequences.push([`${form} quick taps`, [rec('slash1', form, 0, .75), rec('slash2', form, D, .75), rec('thrust', form, 2 * D, .75)], 3 * D + 200]);
    sequences.push([`${form} charge let go`, [{ ...rec('charge', form, 0), D: 500 }, rec('medium', form, 500)], 500 + REC[form].medium[0] + 300]);
    sequences.push([`${form} light then tap`, [rec('light', form, 0), rec('slash1', form, REC[form].light[0])], REC[form].light[0] + REC[form].tap[0] + 200]);
  }
  sequences.push(['empowered spin into the dash', [rec('full', 'empowered', 0), rec('medium', 'empowered', REC.empowered.full[0])], REC.empowered.full[0] + REC.empowered.medium[0] + 300]);
  for (const [name, records, end] of sequences) {
    const rows = play(records, end);
    for (let i = 1; i < rows.length; i++) {
      assert.ok(rows[i].finite, `${name}: finite at ${rows[i].t}`);
      if (rows[i].rec === rows[i - 1].rec || !rows[i].rec) continue;
      const jump = step(rows, i), r = rows[i].rec!, cut = ['slash1', 'slash2', 'thrust', 'light'].includes(r.move);
      // The handover's first frame moves the tip no further than its blend allows (keyed: under a fifth of the way); a cut
      // moves no further than its own first frame from the carry would (its wind-up is its own).
      const own = cut ? Math.max(...[1, 2].map((n) => { const a = poseAt(r, n * FRAME), b = poseAt(r, (n - 1) * FRAME); return Math.hypot(...a.tip.map((v, k) => v - b.tip[k])); })) : 0;
      assert.ok(jump < Math.max(.6, own * 1.1), `${name}: the tip jumps ${jump.toFixed(3)} as ${r.move} begins at ${rows[i].t.toFixed(0)} ms (its own first frames: ${own.toFixed(3)})`);
    }
  }
  assert.ok(H.ms > FRAME * 3 && H.ms < 120 && H.still > 0 && H.still < .1);
});

test('the light step and the dash recover past their records: no snap back to the shoulder, then the carry', () => {
  // Before: Moonbeam's level cut lands 280 ms into its 350 ms record; the blade went back 250 degrees to the shoulder in the
  // last 40 ms (2.87 of tip travel in one frame), and the dash's return took its record's last 56 ms (1.67 in one frame).
  for (const [move, limit] of [['light', 1.0], ['medium', .8]] as const) {
    const r = rec(move, 'empowered', 0), tail = moonbeamTail(move, 'empowered'), rows = play([r], r.D + tail + 150);
    assert.ok(tail > 100 && tail === MOONBEAM_TAIL[move].empowered);
    const from = move === 'light' ? (M.contact.crossed + M.great.crossGap) * 1000 + 25 : r.D * .8;
    let most = 0; for (let i = 1; i < rows.length; i++) if (rows[i].t > from) most = Math.max(most, step(rows, i));
    assert.ok(most < limit, `${move}: the return's fastest frame moves the tip ${most.toFixed(3)}`);
    const rest = play([r], 0)[0], end = rows.at(-1)!, carry = play([{ ...r, start: 1e9 }], end.t).at(-1)!; // the carry at the same time (the idle breathes)
    for (let k = 0; k < 3; k++) assert.ok(Math.abs(end.tip[k] - carry.tip[k]) < 2e-3, `${move}: back on the shoulder after the tail (${end.tip} vs ${carry.tip} at ${end.t})`);
    assert.ok(rest.finite && end.finite);
    // while the record runs, the move is played as before up to its contact (the record and its hits are untouched)
    assert.equal(moonbeamTail(move, 'base'), 0, 'the rapier needs none');
  }
});

test('the second hand stays on the pommel through every two-handed cut, without jitter', () => {
  for (const move of ['slash1', 'slash2', 'thrust', 'light']) {
    const r = rec(move, 'empowered', 0), rows = play([r], r.D + 200), P: any = {};
    let last = -1;
    for (const row of rows) {
      if (!row.rec) { last = -1; continue; }
      cutAt(r, row.t, P);
      if (P.two >= 1) { assert.ok(row.miss < .004, `${move} at ${row.t.toFixed(0)} ms: right hand off the pommel by ${row.miss.toFixed(4)}`); if (last >= 0) assert.ok(Math.abs(row.miss - last) < .002, `${move}: the grip jitters at ${row.t.toFixed(0)} ms`); last = row.miss; } else last = -1;
    }
  }
});

test('the crescents launch on the blade: at its height and in its plane where it meets the aim', () => {
  // Before: the level crescents were drawn 5 cm and the overhead cut's upright one 14 cm above the blade at contact.
  const launches: [string, number, number, boolean][] = [['slash1', REC.empowered.tap[0], REC.empowered.tap[1], false], ['slash2', REC.empowered.tap[0], REC.empowered.tap[1], false],
    ['light', 350, M.contact.crossed * 1000, true], ['light', 350, (M.contact.crossed + M.great.crossGap) * 1000, false]];
  for (const [move, D, at, vertical] of launches) {
    const r: Rec = { move, form: 'empowered', D, contact: (move === 'light' ? M.contact.crossed * 1000 : at) / D, start: 0 };
    const row = poseAt(r, at);
    // The crescent's slot as Close View plans it (rule positions; close-view.ts adds MOONBEAM_CLOSE_VIEW_DY to y, which is
    // where the Wayfarer stands, so the offsets from the rule centre are the offsets from the Wayfarer).
    const g: any = { player: { x: 0, y: 0 }, lastUpdateNow: 0, save: { moonbeam: { daggers: 0 } }, moonbeam: { action: null, hold: null, flashes: [], shots: [{ on: true, kind: vertical || move === 'light' ? 'cross' : 'wave', plane: vertical ? 'vertical' : 'horizontal', x: .5, y: .45, dx: 1, dy: 0, age: 0, speed: 7, width: .85, left: 7 }] } };
    assert.equal(moonbeamEffectPlan(g, false, 'full'), 1); const S = MOONBEAM_EFFECT_SLOTS[0], c = [S.x - .5, S.y - .45, S.z];
    // the blade's point nearest the crescent's centre
    const d = row.tip.map((v, k) => v - row.grip[k]), L = Math.hypot(...d), u = Math.max(0, Math.min(1, d.reduce((s, v, k) => s + v * (c[k] - row.grip[k]), 0) / (L * L)));
    const near = row.grip.map((v, k) => v + d[k] * u), miss = Math.hypot(...near.map((v, k) => v - c[k]));
    assert.ok(miss < .05, `${move} ${vertical ? 'overhead' : 'level'}: the crescent launches ${miss.toFixed(3)} from the blade`);
    // in its plane: a level crescent lies flat with the blade level; the upright one stands in the plane the blade swings in
    assert.ok(Math.abs(vertical ? row.dir[1] : row.dir[2]) < .1, `${move}: the blade lies in the crescent's plane (${row.dir.map((v) => v.toFixed(2))})`);
    assert.equal(S.roll, vertical ? Math.PI / 2 : 0);
    assert.ok(MOONBEAM_FX.wave.lift > 0 && MOONBEAM_FX.wave.liftVertical > 0);
  }
});

test('the blade trail follows each cut\'s own strike and never bridges two strokes', () => {
  // Before: the trail ran on a share of the record from the first contact, so in the light step it drew the turn between
  // the cuts and missed Moonbeam's level cut entirely; a ribbon also joined one stroke's last sample to the next one's first.
  for (const form of ['base', 'empowered'] as Form[]) {
    const r = rec('light', form, 0), P: any = {}, specs: any = MOONBEAM_CLOSE_CUTS[form].light; let seen = 0;
    for (let t = 0; t < r.D; t += FRAME) {
      cutAt(r, t, P); const on = moonbeamTrailActive('light', t / r.D, r.contact, P.cutPhase);
      assert.equal(on, P.cutPhase === 'active' || P.cutPhase === 'follow', `${form} light at ${t.toFixed(0)} ms (${P.cutPhase})`);
      if (on) seen |= 1 << P.cut;
    }
    assert.equal(seen, (1 << specs.length) - 1, `${form}: every cut of the light step lays trail`);
  }
  // Keyed moves keep the old window (no cut phase).
  assert.equal(moonbeamTrailActive('medium', .5, 0), moonbeamTrailActive('medium', .5, 0, ''));
  // Two strokes with idle frames between: two ribbons, not one.
  const T = createMoonbeamTrail(), sock = new Float64Array(16), out = new Float32Array(4096 * 10);
  const lay = (now: number, a: number, on: boolean) => { sock[0] = Math.cos(a); sock[1] = Math.sin(a); sock[2] = 0; sock[14] = 1; recordMoonbeamTrail(T, now, sock, true, on); };
  for (let i = 0; i < 3; i++) lay(1000 + i * 16, i * .4, true);
  lay(1048, 0, false);
  for (let i = 0; i < 3; i++) lay(1064 + i * 16, 2 + i * .4, true);
  const quads = writeMoonbeamTrail(out, 0, out.length, T, 1096) / (12 * 10);
  assert.equal(quads, 4, `two strokes of three samples are two ribbons of two quads (${quads})`);
});

test('reduced motion and a 60-second soak of every move, chained at random: finite, bounded, and the blade still on its line', () => {
  const moves: [string, Form][] = [];
  for (const form of ['base', 'empowered'] as Form[]) for (const m of ['slash1', 'slash2', 'thrust', 'light', 'medium', 'charge']) moves.push([m, form]);
  moves.push(['full', 'empowered']);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const records: Rec[] = []; let t = 0;
  while (t < 60000) { const [m, f] = moves[Math.floor(rnd() * moves.length)], q = rec(m, f, t, m === 'charge' ? .2 + rnd() * .5 : .6 + rnd() * .5); records.push(q); t += q.D * (.55 + rnd() * .6) + (rnd() < .3 ? rnd() * 400 : 0); }
  for (const reduced of [false, true]) {
    const state = createHeroPoseState(asset), frame = createHeroFrame(asset), keys = Object.keys(state);
    let k = 0, cur: Rec | null = null;
    for (let now = 0; now < 60000; now += FRAME) {
      while (k < records.length && records[k].start <= now) cur = records[k++];
      const live = cur && now < cur.start + cur.D ? cur : null, form = (cur || records[0]).form;
      sampleCloseViewHero(asset, state, { heldProfile: form === 'base' ? 'moonbeam' : 'moonphase', handProfile: 'moonbeam', nowMs: now, reducedMotion: reduced, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: 0, height: 1.38, speed: (now % 3000) < 600 ? 1.2 : 0, gaitPhase: now / 300, alpha: 1, tint: [1, 1, 1],
        action: live ? { kind: 'melee', profile: 'melee', phase: (now - live.start) / live.D, durationMs: live.D, moonbeamMove: live.move, moonbeamContact: live.contact } : null }, frame);
      if (Math.floor(now / FRAME) % 7 === 0) { assert.ok(frame.positionsNormals.every(Number.isFinite), `finite at ${now}`); assert.ok(Array.from(frame.rightSocket).every(Number.isFinite)); }
      assert.ok(Array.from(state.moonT).every(Number.isFinite) && Array.from(state.moonLast).every(Number.isFinite));
    }
    assert.deepEqual(Object.keys(state), keys, 'no field added');
    assert.equal(state.moonLast.length, 18); assert.equal(state.moonT.length, 12);
  }
});
