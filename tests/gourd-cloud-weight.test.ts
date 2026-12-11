// The weight pass on the Bender's Gourd and the Cloudfront (Tim, 2026-12-11: "a triple-A pass like the Verge Cleaver's"): every
// gourd blow cocks before it drives, overshoots its strike, holds a short visual hit-stop and settles, with a planted step-in
// (close-view-hero.ts GOURD_BEND_POSE.beat, gourdBendSample) and a Standard View body gesture (benders-gourd-view.ts
// GOURD_STD_POSE, gourdStdGesture); the Cloudfront's dance winds up, snaps past its pose, breathes in the hold and lands
// (cloudfront.ts CLOUD_VIEW.dance.beat, cloudDanceAt; close-view-hero.ts CLOUD_DANCE_POSE; cloudfront-view.ts CLOUD_DANCE_STD).
// Presentation only; reduced motion drops the cock, the overshoot and the stop and keeps less of the body.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GOURD_BEND_POSE, gourdBendSample, CLOUD_DANCE_POSE, decodeCloseViewHero, createHeroPoseState, createHeroFrame, sampleCloseViewHero } from '../src/close-view-hero.ts';
import { GOURD_STD_POSE, gourdStdGesture, gourdStdBody, drawGourdArmsStd } from '../src/benders-gourd-view.ts';
import { CLOUD_VIEW, CLOUDFRONT, cloudDanceAt, cloudItem, cloudPress, tickCloudfront } from '../src/cloudfront.ts';
import { CLOUD_DANCE_STD, cloudDanceStdBody, drawCloudDanceStd } from '../src/cloudfront-view.ts';

const MOVES = ['tap', 'slam', 'punch', 'crash', 'clap'];
const sample = (move: string, p: number, reduce = false) => { const S = (GOURD_BEND_POSE.moves as any)[move]; const q: any = { aim: new Float64Array(3) }; gourdBendSample(S, p, S.contact, q, reduce); return { ...q, aim: Array.from(q.aim) as number[] }; };
const sweep = (fn: (p: number) => any, n = 400) => Array.from({ length: n + 1 }, (_, i) => ({ p: i / n, ...fn(i / n) }));

test('gourd beats: one frozen table, every number finite and every blow has a cock, an overshoot and a step-in', () => {
  const B = GOURD_BEND_POSE.beat; assert.ok(Object.isFrozen(B) && Object.isFrozen(GOURD_STD_POSE) && Object.isFrozen(GOURD_STD_POSE.moves));
  assert.ok(B.anticAt > 0 && B.anticAt < 1 && B.stop > 0 && B.stop < .2 && B.settle > 0 && B.settle < 1);
  for (const m of MOVES) { const S: any = (GOURD_BEND_POSE.moves as any)[m]; assert.ok(Object.isFrozen(S.plant) && S.antic.length === 3 && S.over > 0 && S.plant.front > 0, m);
    assert.equal((GOURD_STD_POSE.moves as any)[m].contact, S.contact, `${m}: the Standard View gesture strikes when Close View does`); }
  assert.equal(GOURD_STD_POSE.beat.stop, B.stop); assert.equal(GOURD_STD_POSE.beat.anticAt, B.anticAt);
});

test('gourd (Close View): the cock precedes the strike, the drive overshoots it, holds the hit-stop, settles; both ends neutral', () => {
  const B = GOURD_BEND_POSE.beat;
  for (const m of MOVES) {
    const S: any = (GOURD_BEND_POSE.moves as any)[m], c = S.contact, ca = c * B.anticAt, rows = sweep((p) => sample(m, p));
    for (const r of rows) assert.ok(r.aim.every(Number.isFinite) && [r.weight, r.load, r.drive, r.over, r.plant].every(Number.isFinite), `${m} ${r.p}: finite`);
    const cock = sample(m, ca); // the end of the anticipation: drawn back past the chamber, nothing driven yet
    assert.ok(cock.aim[2] < S.chamber[2] - .05 && cock.drive === 0 && cock.antic > .99, `${m}: cocked back (${cock.aim[2].toFixed(2)} < ${S.chamber[2]})`);
    const firstDrive = rows.find((r) => r.drive > .99)!; assert.ok(firstDrive.p >= c - 1e-9, `${m}: the full drive comes at contact, after the cock`);
    const early = rows.filter((r) => r.p < ca); assert.ok(early.every((r) => r.drive === 0), `${m}: no drive during the anticipation`);
    const at = sample(m, c + 1e-6), mid = sample(m, c + B.stop * .5), end = sample(m, c + B.stop - 1e-6);
    const dir = [0, 1, 2].map((i) => S.strike[i] - S.chamber[i]), len2 = dir.reduce((a, d) => a + d * d, 0), along = [0, 1, 2].reduce((a, i) => a + (at.aim[i] - S.chamber[i]) * dir[i], 0) / len2;
    assert.ok(along > 1.05, `${m}: past the strike along its path (${along.toFixed(2)} of the way)`);
    assert.deepEqual(mid.aim, at.aim); assert.deepEqual(end.aim, at.aim); assert.equal(mid.stop, 1, `${m}: the hit-stop holds the overshoot`);
    const ce = c + B.stop, f1 = ce + (GOURD_BEND_POSE.guardAt - ce) * B.settle, settled = sample(m, f1 + 1e-6);
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(settled.aim[i] - S.follow[i]) < .02, `${m}: settled onto the follow-through`);
    assert.ok(settled.aim[2] < at.aim[2], `${m}: back from the overshoot`);
    const accel = [.25, .5, .75].map((u) => sample(m, ca + (c - ca) * u).drive); assert.ok(accel[1] - accel[0] < accel[2] - accel[1], `${m}: the drive accelerates into the blow`);
    const last = sample(m, 1); assert.equal(last.weight, 0, `${m}: ends on the carry`); assert.ok(last.plant < 1e-9, `${m}: the step-in let go`);
    const first = sample(m, 0);
    if (S.held) { assert.equal(first.weight, 1, `${m}: starts from the hold`); for (let i = 0; i < 3; i++) assert.ok(Math.abs(first.aim[i] - GOURD_BEND_POSE.hold.gather[i]) < 1e-9, `${m}: from the gathered fist`); }
    else { assert.equal(first.weight, 0, `${m}: starts on the carry`); assert.equal(first.plant, 0); }
    assert.ok(Math.max(...rows.map((r) => r.plant)) > .99, `${m}: the planted step-in reaches its full share`);
  }
});

test('gourd (Close View): reduced motion has no cock, no overshoot and no hit-stop', () => {
  for (const m of MOVES) {
    const S: any = (GOURD_BEND_POSE.moves as any)[m], c = S.contact, ca = c * GOURD_BEND_POSE.beat.anticAt, rows = sweep((p) => sample(m, p, true));
    const cock = sample(m, ca, true); for (let i = 0; i < 3; i++) assert.ok(Math.abs(cock.aim[i] - S.chamber[i]) < 1e-9, `${m}: the chamber, not past it`);
    assert.ok(rows.every((r) => r.aim[2] <= Math.max(S.strike[2], S.chamber[2], GOURD_BEND_POSE.guard[2], GOURD_BEND_POSE.hold.gather[2]) + 1e-9), `${m}: never past the strike`);
    assert.ok(rows.every((r) => r.stop === 0 && r.over === 0 && r.antic === 0), `${m}: no stop, overshoot or cock share`);
    assert.ok(sample(m, c + .02, true).aim[2] < sample(m, c, true).aim[2] + 1e-9, `${m}: straight on into the follow-through`);
  }
});

// ---------------------------------------------------------------- the hero
const meta = JSON.parse(fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url), 'utf8'));
const raw = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
const asset = decodeCloseViewHero(meta, raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
// Facing yaw 0: world +X forward, +Y the displayed right. leftSocket is her right hand, rightSocket her left.
function hero(extra: any = {}) {
  const state = createHeroPoseState(asset), frame = createHeroFrame(asset);
  assert.ok(sampleCloseViewHero(asset, state, { nowMs: 1000, reducedMotion: false, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: 0, height: 1.3776, speed: 0, gaitPhase: 0, heldProfile: 'melee', handProfile: 'melee', ...extra }, frame));
  assert.ok(frame.positionsNormals.every(Number.isFinite), 'finite');
  const R = frame.leftSocket, L = frame.rightSocket; let lo = Infinity; const v = frame.positionsNormals; for (let i = 2; i < v.length; i += 6) lo = Math.min(lo, v[i]);
  return { state, right: [R[12], R[13], R[14]], left: [L[12], L[13], L[14]], lo };
}
const blow = (move: string, p: number, lead = 1, reducedMotion = false) => hero({ reducedMotion, action: { kind: 'melee', profile: 'gourd', phase: p, poseMs: 900, durationMs: 240, gourdMove: move, gourdLead: lead } });

test('gourd (Close View hero): the fist is drawn back on the cock, furthest out in the hit-stop, settles; reduced motion keeps less', () => {
  const B = GOURD_BEND_POSE.beat;
  for (const m of ['tap', 'punch']) {
    const S: any = (GOURD_BEND_POSE.moves as any)[m], c = S.contact, hand = (h: any) => (S.lead || 1) > 0 ? h.right : h.left;
    const cock = hand(blow(m, c * B.anticAt)), stop = hand(blow(m, c + B.stop * .5)), settle = hand(blow(m, c + B.stop + (GOURD_BEND_POSE.guardAt - c - B.stop) * B.settle));
    assert.ok(stop[0] > cock[0] + .25, `${m}: driven out from the cock (${cock[0].toFixed(2)} -> ${stop[0].toFixed(2)})`);
    assert.ok(stop[0] > settle[0] + .02, `${m}: the hit-stop is past where it settles (${stop[0].toFixed(2)} > ${settle[0].toFixed(2)})`);
    const still = hand(blow(m, c + B.stop * .5, 1, true)); assert.ok(still[0] < stop[0], `${m}: reduced motion reaches less far`);
  }
  for (const m of MOVES) for (const p of [0, .1, .2, .3, .35, .42, .6, .8, 1]) { const h = blow(m, p); assert.equal(h.state.clip, `derived-gourd-${m}`); assert.ok(h.lo > -.06, `${m} ${p}: the feet stay on the ground (${h.lo.toFixed(3)})`); }
});

// ---------------------------------------------------------------- Standard View: the gourd's gesture
test('gourd (Standard View): leans away on the cock, past the strike in the hit-stop, settles, home; reduced motion keeps less', () => {
  const P = GOURD_STD_POSE, B = P.beat;
  for (const m of MOVES) {
    const M: any = (P.moves as any)[m], c = M.contact, ca = c * B.anticAt, g = (p: number, still = false) => gourdStdGesture(m, p, still, {} as any);
    const rows = sweep((p) => ({ ...g(p) })); for (const r of rows) assert.ok([r.lean, r.step, r.reach, r.lift, r.spread, r.squash, r.weight].every(Number.isFinite), `${m} ${r.p}`);
    const cock = g(ca); assert.ok(cock.lean < 0 && cock.step < 0 && cock.squash <= 0, `${m}: leans and shifts away, stretching, before the blow`);
    const stop = g(c + B.stop * .5); assert.ok(stop.lean > M.lean && stop.step > M.step && stop.reach > M.reach && stop.stop === 1 && stop.squash > 0, `${m}: past the strike, giving, in the hit-stop`);
    const ce = c + B.stop, f1 = ce + (B.guardAt - ce) * B.settle, settled = g(f1 + 1e-6); assert.ok(Math.abs(settled.lean - M.lean) < 1e-6 && Math.abs(settled.reach - M.reach) < 1e-6, `${m}: settled onto the strike`);
    for (const p of [B.guardAt, 1]) { const r = g(p); assert.equal(r.lean, 0); assert.equal(r.step, 0); assert.equal(r.squash, 0); }
    assert.equal(g(1).weight, 0, `${m}: the arm gone at the end`); if (!M.held) assert.equal(g(0).weight, 0, `${m}: and at the start`);
    const still = sweep((p) => ({ ...g(p, true) })); assert.ok(still.every((r) => r.lean >= 0 && r.step >= 0 && r.squash === 0 && r.stop === 0), `${m}: reduced motion: no cock, no give, no stop`);
    assert.ok(Math.max(...still.map((r) => r.lean)) <= M.lean * P.reduced + 1e-9, `${m}: reduced motion: less of the body, no overshoot`);
  }
});

test('gourd (Standard View): read from her record (and the clap), applied toward the aim, drawn without throwing', () => {
  const now = 10000, p: any = { x: 5, y: 5, attackUntil: now + 120, actionVisualUntil: now + 120, attackVisual: { weaponKind: 'benders-gourd', gourdMove: 'punch', gourdLead: -1, durationMs: 240, aim: { x: 0, y: 1 } } };
  const game: any = { player: p, gourd: { clap: { life: 0 }, press: { on: false } }, save: { lastAim: { x: 1, y: 0 } } };
  const G = gourdStdBody(game, now, false, 40)!; assert.ok(G && G.move === 'punch' && G.lead === -1);
  assert.ok(Math.abs(G.tilt) < 1e-9 && G.dy > 0 && G.dx === 0, 'toward the aim (straight down the screen: no tilt, a step down)');
  p.attackVisual.aim = { x: -1, y: 0 }; const L = gourdStdBody(game, now, false, 40)!; assert.ok(L.tilt < 0 && L.dx < 0, 'aimed left: leans and steps left');
  p.attackVisual.weaponKind = 'salvage-blade'; assert.equal(gourdStdBody(game, now, false, 40), null, 'another weapon: nothing');
  p.attackVisual.weaponKind = 'benders-gourd'; assert.equal(gourdStdBody(game, now + 200, false, 40), null, 'over: nothing');
  const calls: number[] = [], ctx: any = new Proxy({}, { get: (_t, k) => (k === 'canvas' ? {} : (...a: any[]) => { for (const v of a) if (typeof v === 'number') calls.push(v); }), set: () => true });
  for (const f of ['down', 'up', 'left', 'right']) { drawGourdArmsStd(ctx, 200, 100, 40, f, gourdStdBody(game, now, false, 40)); }
  assert.ok(calls.length > 0 && calls.every(Number.isFinite), 'drawn, every number finite');
});

// ---------------------------------------------------------------- the Cloudfront's dance
const D = CLOUD_VIEW.dance, BT = D.beat, END = D.rise + D.hold + D.fall;
const at = (a: number, key = 'nw', still = false) => cloudDanceAt(a, key, {} as any, still);

test('cloud dance beats: the wind-up precedes the pose, the snap overshoots and settles, the hold breathes, the return lands; both ends neutral', () => {
  assert.ok(Object.isFrozen(BT) && BT.antic > 0 && BT.antic < D.rise && BT.settle > 0 && BT.settle < D.hold);
  const rows = Array.from({ length: 401 }, (_, i) => ({ a: i / 400 * (END + .1), ...at(i / 400 * (END + .1)) }));
  for (const r of rows) assert.ok([r.weight, r.antic, r.over, r.breath, r.land].every(Number.isFinite) && r.weight >= 0 && r.weight <= 1 && Math.abs(r.breath) <= 1);
  const a0 = at(0); assert.ok(a0.weight === 0 && a0.antic === 0 && a0.over === 0, 'neutral at the press');
  const wind = at(BT.antic * .9); assert.ok(wind.antic > .9 && wind.weight === 0, 'wound up before any of the pose');
  const firstW = rows.find((r) => r.weight > 0)!; assert.ok(firstW.a >= BT.antic, 'the pose starts after the wind-up');
  const peak = at(D.rise - 1e-6); assert.ok(peak.over > .95 && peak.antic === 0, 'the overshoot peaks as the pose is struck');
  assert.equal(at(D.rise + BT.settle + .01).over, 0, 'settled onto the pose');
  const hold = rows.filter((r) => r.a > D.rise + BT.settle && r.a < D.rise + D.hold - .1); assert.ok(Math.max(...hold.map((r) => r.breath)) > .3 && Math.min(...hold.map((r) => r.breath)) < 0, 'the hold breathes');
  assert.ok(Math.max(...rows.filter((r) => r.a > D.rise + D.hold).map((r) => r.land)) > .9, 'it lands');
  const e = at(END); assert.ok(e.weight === 0 && e.land === 0 && e.key === '', 'back to the carry');
  for (let a = 0; a < END; a += .01) { const s = at(a, 'up', true); assert.ok(s.antic === 0 && s.over === 0 && s.breath === 0 && s.land === 0, 'reduced motion: no beats'); assert.ok(s.weight === 0 || s.weight === 1); }
});

test('cloud dance (Close View hero): the hands wind the other way, swing past the mark, settle; reduced motion ignores the beats', () => {
  const pose = (a: number, key: string, reducedMotion = false) => hero({ heldTool: 'cloudfront', reducedMotion, cloudDance: at(a, key) });
  const rest = hero({ heldTool: 'cloudfront' });
  const wind = pose(BT.antic, 'nw'), over = pose(D.rise - .005, 'nw'), held = pose(D.rise + BT.settle + .02, 'nw');
  assert.ok(wind.left[1] > rest.left[1] + .1, `nw: her left hand winds across to her right first (${rest.left[1].toFixed(2)} -> ${wind.left[1].toFixed(2)})`);
  assert.ok(wind.left[2] < held.left[2] - .3, 'and low');
  assert.ok(over.left[1] < held.left[1] - .04, `nw: swung past the mark to her left (${over.left[1].toFixed(2)} < ${held.left[1].toFixed(2)})`);
  const ne = pose(D.rise - .005, 'ne'), neHeld = pose(D.rise + BT.settle + .02, 'ne'); assert.ok(ne.right[1] > neHeld.right[1] + .04, 'ne: the mirror');
  const upWind = pose(BT.antic, 'up'), upHeld = pose(D.rise + BT.settle + .02, 'up'); assert.ok(upWind.lo < rest.lo + .01 && upWind.left[2] < rest.left[2] + .1 && upHeld.left[2] > rest.left[2] + .5, 'up: low and crouched, then straight up');
  for (const key of ['nw', 'ne', 'up']) for (let a = 0; a < END; a += .05) { const h = pose(a, key); assert.ok(h.lo > -.06, `${key} ${a}: feet on the ground`); }
  const still = hero({ heldTool: 'cloudfront', reducedMotion: true, cloudDance: { key: 'nw', weight: 1, antic: 1, over: 1, breath: 1, land: 1 } }), plain = hero({ heldTool: 'cloudfront', reducedMotion: true, cloudDance: { key: 'nw', weight: 1, antic: 0, over: 0, breath: 0, land: 0 } });
  assert.ok(Math.hypot(still.left[0] - plain.left[0], still.left[1] - plain.left[1], still.left[2] - plain.left[2]) < 1e-9, 'reduced motion: the pose alone');
  assert.ok(Object.isFrozen(CLOUD_DANCE_POSE.body) && Object.isFrozen(CLOUD_DANCE_POSE.nw.antic));
});

test('cloud dance (Standard View): her arms and the remote, the body giving into the wind-up and stretching at the snap; bounded over 60 s of presses', () => {
  const save: any = { level: 15, equipment: { secondary: cloudItem({ level: 15 }) }, lastAim: { x: 1, y: 0 } };
  const g: any = { save, player: { x: 10, y: 10, hp: 100 }, presentation: {}, lock: null, enemies: [{ id: 'f', x: 13, y: 10, hp: 1e9, maxHp: 1e9, bodyRadius: .38 }],
    orreryWhere: () => 'dungeon:t', cloudPower: () => 10, toolCooldownScale: () => 1, reachLock() { return this.lock; }, artOpen: () => true, cloudBlow(e: any, n: number) { e.hp -= n; return n; }, cloudKnock() { return true; } };
  let t = 1000; const tick = (s: number) => { for (let i = 0, n = Math.round(s / .02); i < n; i++) { tickCloudfront(g, .02, t); t += 20; } };
  tick(.1); assert.equal(cloudDanceStdBody(g, false, 'down'), null, 'nothing before a press');
  cloudPress(g, t, { x: 1, y: 0 }); tick(BT.antic * .8); const wind = cloudDanceStdBody(g, false, 'down')!; assert.ok(wind && wind.squash > 0, 'the knees give into the wind-up');
  tick(D.rise - BT.antic * .8 - .02); const snap = cloudDanceStdBody(g, false, 'down')!; assert.ok(snap.squash < 0 && snap.tilt > 0, 'stretched and tipped toward her left (the screen\'s right, facing us)');
  assert.ok(cloudDanceStdBody(g, false, 'up')!.tilt < 0, 'from behind, the other way');
  assert.equal(cloudDanceStdBody(g, true, 'down')!.squash, 0, 'reduced motion: no give');
  const calls: number[] = [], ctx: any = new Proxy({}, { get: () => (...a: any[]) => { for (const v of a) if (typeof v === 'number') calls.push(v); }, set: () => true });
  for (const f of ['down', 'up', 'left', 'right']) drawCloudDanceStd(ctx, 200, 100, 40, f, cloudDanceStdBody(g, false, f));
  assert.ok(calls.length > 0 && calls.every(Number.isFinite));
  for (let i = 0; i < 3000; i++) { g.cloudfront.readyAt = 0; g.cloudfront.popAt = 0; if (i % 7 === 0) cloudPress(g, t, { x: 1, y: 0 }); tick(.02);
    const b = cloudDanceStdBody(g, i % 2 === 0, 'down'); if (b) assert.ok([b.squash, b.tilt, b.weight, b.antic, b.over, b.breath, b.land].every(Number.isFinite)); }
  assert.deepEqual(Object.keys(g.cloudfront.dance).sort(), ['age', 'key'], 'nothing new kept on the runtime');
  assert.ok(CLOUD_DANCE_STD.nw.cross === 1 && CLOUD_DANCE_STD.ne.cross === -1, 'the crossing hand: her right for up-left, her left for up-right');
  void CLOUDFRONT;
});
