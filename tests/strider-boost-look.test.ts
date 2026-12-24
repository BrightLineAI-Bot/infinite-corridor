// The Strider Rig's burst-dodge look and its Standard View size (Tim, 2026-11-30; strider-rig.ts STRIDER_RIG.view.boost and
// view.std). Presentation only: the burst's distance, i-frames and timing are untouched. The three legs gather toward the
// thrust and meet under the hub, easing in and out over the jet's life (a static gathered pose under reduced motion); Standard
// View's jet fires from the rig (the back of the hub, then the joined feet), never from the rider; Close View's from the back of
// the hub, as before. Standard View draws the rig smaller, so the knees come up to about the rider's chest.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STRIDER_RIG, striderBoost, striderStdRaise, striderStdJetAt, striderGait, drawStriderLegsStd, drawStriderSeatStd, drawStrider, striderJetPresentation, savedStrider, restoreStrider, striderMorph, emberScale, tickStrider, drawStriderDomeStd, striderStdSaddleY } from '../src/strider-rig.ts';
import { readFileSync } from 'node:fs';
import { modelTriangleCount, writeCloseViewModel, MODEL_FLOATS } from '../src/close-view-models.ts';
import { STD_FEMALE } from '../src/renderer.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';

const DT = 1 / 50, R = STRIDER_RIG, V = R.view, B = V.boost;
function arena() {
  const s: any = freshSave(); s.seed = 'RIG-LOOK'; s.level = 30; s.maxHp = 400; s.consumables.striderRig = 1;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: {}, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false, elev: 0 })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: 400, maxHp: 400, invulnerableUntil: 1e15, stamina: 999, maxStamina: 999 }); s.maxStamina = 999; g.enemies = [];
  assert.ok(g.useConsumable(R.item, 1000), g.message);
  return g;
}
const pressed = new Set<string>(), input = { state: { x: 0, y: 0 }, consume: (k: string) => pressed.delete(k), held: () => false, reset() {} };
const tick = (g: any, now: { t: number }) => { now.t += DT * 1000; g.update(DT, input, now.t); };
// a burst along +x: the frames' gather weights until the jet is out
function burst(g: any, now: { t: number }) {
  g.save.striderRig.dodges = R.dodge.burstEvery - 1; input.state.x = 1; pressed.add('dodge'); tick(g, now); input.state.x = 0;
  assert.equal(g.player.burstDodge, true, 'a burst'); const out: number[] = [];
  for (let i = 0; i < 40; i++) { out.push(striderBoost(g).g); tick(g, now); }
  return out;
}
// A canvas that records every point it is given (moveTo, lineTo, arc centres, ellipses) with the fill colour at the time.
function recorder() {
  const pts: { x: number, y: number, fill: string }[] = []; let fill = '';
  const ctx: any = new Proxy({}, { get: (_t, k) => k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'fillStyle' ? fill : typeof k === 'string' && /^(strokeStyle|lineWidth|globalAlpha|lineCap|lineJoin)$/.test(k) ? undefined
    : (...a: number[]) => { if (k === 'moveTo' || k === 'lineTo' || k === 'arc' || k === 'ellipse') pts.push({ x: a[0], y: a[1], fill }); }, set: (_t, k, v) => { if (k === 'fillStyle') fill = String(v); return true; } });
  return { ctx, pts };
}
const legPoints = (boost: any, gait: any = { phase: 0, pace: 0, bob: 0 }, facing = 'right') => { const r = recorder(); drawStriderLegsStd(r.ctx, 100, 100, 32, gait, facing, boost); return r.pts; };
const rigModel = (gather: number, extra: any = {}) => { const out = new Float32Array(256 * 3 * MODEL_FLOATS * 2); const n = writeCloseViewModel(out, 0, { kind: 'striderRig', x: 0, y: 0, z: 0, yaw: 0, phase: 1.1, pace: 1, pose: 'walk', amount: 0, alpha: 1, ...(gather === null ? {} : { gather }), ...extra }); return Array.from(out.subarray(0, n)); };

test('the burst gathers the legs: eased in, held, eased out with the jet, and back to the walk afterwards (both views)', () => {
  const g = arena(), now = { t: 1000 }; for (let i = 0; i < 10; i++) tick(g, now);
  const w = burst(g, now);
  assert.ok(w[0] < .9, `eases in (${w[0]})`); assert.ok(Math.max(...w) === 1, 'fully gathered at the height of the burst');
  for (let i = 1; i < w.length; i++) assert.ok(Math.abs(w[i] - w[i - 1]) < .55, `no snap between frames ${i - 1} and ${i} (${w[i - 1]} -> ${w[i]})`);
  const last = w.findLastIndex((v) => v > 0); assert.ok(last > 0 && last < w.length - 1 && w[last] < .25, `eases out to nothing as the jet ends (${w[last]})`);
  assert.equal(g.strider.flame.on, false); assert.equal(striderBoost(g).g, 0); assert.equal(striderBoost(g).lift, 0);
  // an ordinary dodge keeps the scurry: no gather
  const h = arena(), t2 = { t: 1000 }; h.save.striderRig.dodges = 0; input.state.x = 1; pressed.add('dodge'); tick(h, t2); input.state.x = 0;
  assert.equal(h.player.burstDodge, false); for (let i = 0; i < 15; i++) { assert.equal(striderBoost(h).g, 0, 'an ordinary dodge does not gather'); tick(h, t2); }
  // Standard View: the feet (everything below the hub) close in to a small knot under it, and open out again
  const B0 = { g: 0, dx: 1, dy: 0, lift: 0 }, B1 = { g: 1, dx: 1, dy: 0, lift: B.lift };
  const spread = (pts: any[], hubY: number) => { const low = pts.filter((p) => p.y > hubY + 1); return Math.max(...low.map((p) => p.x)) - Math.min(...low.map((p) => p.x)); };
  const hubY = 100 - 32 * V.std * V.lift, s0 = spread(legPoints(B0), hubY), s1 = spread(legPoints(B1), hubY - 32 * B.lift);
  assert.ok(s1 < s0 * .5, `gathered: the feet's spread ${s1.toFixed(1)} px from ${s0.toFixed(1)} px`);
  assert.deepEqual(legPoints(B0), legPoints(null), 'no burst, no change: the gather is gone afterwards');
  // Close View: the three feet (the vertices near the floor) come in from the sides and back behind the hub
  const lowY = (v: number[]) => { let m = 0; for (let o = 0; o < v.length; o += MODEL_FLOATS) if (v[o + 2] < .3) m = Math.max(m, Math.abs(v[o + 1])); return m; };
  const frontX = (v: number[]) => { let m = -Infinity; for (let o = 0; o < v.length; o += MODEL_FLOATS) if (v[o + 2] < .15) m = Math.max(m, v[o]); return m; };
  const open = rigModel(0, { pace: 0, pose: 'idle' }), shut = rigModel(1, { pace: 0, pose: 'idle' });
  assert.ok(lowY(shut) < lowY(open) * .45, `the side feet meet (${lowY(shut).toFixed(2)} from ${lowY(open).toFixed(2)} tiles out)`);
  assert.ok(frontX(shut) < .05, `the front leg bends in under the hub (its foot at ${frontX(shut).toFixed(2)})`);
  let backX = Infinity; for (let o = 0; o < shut.length; o += MODEL_FLOATS) backX = Math.min(backX, shut[o]); assert.ok(backX < -.6, 'the back legs trail out behind');
  assert.deepEqual(rigModel(0), rigModel(null), 'no gather: the walking rig exactly as before');
  const half = rigModel(.5), d = (a: number[], b: number[]) => a.reduce((n, v, i) => n + Math.abs(v - b[i]), 0); assert.ok(d(half, rigModel(0)) > 1 && d(half, rigModel(1)) > 1, 'in between at half');
});

test('Standard View: the jet fires from the rig (the hub\'s back, then the joined feet), never from the rider; Close View\'s is unchanged', () => {
  const raise = (g: number) => V.lift * V.std - V.sink + B.lift * g, waist = .2; // her waist: the sprite's torso foot, about .2 tile up (renderer.ts STD_FEMALE)
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const g of [0, .5, 1]) {
    const J = { ...striderStdJetAt({ g, dx, dy, lift: B.lift * g }) }, up = -J.y;
    assert.ok(up < raise(g) + waist, `below her waist (${up.toFixed(2)} vs ${(raise(g) + waist).toFixed(2)}) at ${g} toward ${dx},${dy}`);
    assert.ok(up <= V.std * V.lift + B.lift * g + 1e-9 && up > 0, `on the rig: at or under the hub, above the floor (${up.toFixed(2)})`);
  }
  // gathered, the jet is the meeting point of the feet the legs draw
  const at = { ...striderStdJetAt({ g: 1, dx: 1, dy: 0, lift: B.lift }) }, hubY = 100 - 32 * (V.std * V.lift + B.lift) - 32 * .02;
  assert.ok(Math.abs((100 + at.y * 32) - (hubY + 32 * V.std * B.join + 32 * .02)) < 2, 'at the joined feet');
  // drawn: the flame's base is that point (on a burst under way, Standard View, not captured)
  const g = arena(), now = { t: 1000 }; for (let i = 0; i < 5; i++) tick(g, now); g.save.striderRig.dodges = R.dodge.burstEvery - 1; input.state.x = 1; pressed.add('dodge'); tick(g, now); input.state.x = 0; for (let i = 0; i < 6; i++) tick(g, now);
  const r = recorder(); drawStrider(r.ctx, g, (p: any) => [p.x * 32, p.y * 32], 32, now.t / 1000, null);
  const flame = r.pts.filter((p) => p.fill === R.colors.flame); assert.ok(flame.length >= 3, 'the flame is drawn');
  const bx = (flame[0].x + flame[2].x) / 2, by = (flame[0].y + flame[2].y) / 2, J = striderStdJetAt(striderBoost(g)), p = g.player;
  assert.ok(Math.abs(bx - (p.x + .5 + J.x) * 32) < 1e-6 && Math.abs(by - (p.y + .82 + J.y) * 32) < 1e-6, 'from the rig');
  assert.ok(by > (p.y + .82 - raise(striderBoost(g).g) - waist) * 32, 'below her waist, not out of her middle');
  // Close View: the lifted jet from the back of the hub, as it was
  const j = striderJetPresentation(g); assert.ok(Math.abs(j.x - (p.x + .5 - g.strider.flame.dx * .3)) < 1e-9 && j.lift === V.seat * .85, 'Close View: the back of the hub');
});

test('Standard View: the legs come up to about the rider\'s chest, not above it, walking or still; she still sits on the saddle', () => {
  const chest = -STD_FEMALE.torso[1] - .12; // the upper torso, a little under the shoulders (her sprite's own rect)
  for (const facing of ['right', 'left', 'down', 'up']) for (let ph = 0; ph < 6.3; ph += .35) {
    const gait = { ...striderGait(ph, 1, 0, false, false) }, raise = V.lift * V.std - V.sink + gait.bob, top = Math.min(...legPoints(null, gait, facing).map((p) => p.y));
    assert.ok(top > 100 - 32 * (raise + chest), `${facing} at ${ph.toFixed(2)}: the leg top ${((100 - top) / 32).toFixed(2)} tiles up, her chest at ${(raise + chest).toFixed(2)}`);
  }
  // her waist (the foot of her sprite's torso, about .2 tile up) on the saddle, the hub's top at the rig's Standard View size
  const saddle = V.lift * V.std, waist = V.lift * V.std - V.sink - (STD_FEMALE.torso[1] + STD_FEMALE.torso[3]) + .13; assert.ok(Math.abs(waist - saddle) < .1, `she sits on the saddle (${waist.toFixed(2)} / ${saddle.toFixed(2)})`);
  assert.ok(Math.abs(striderStdRaise({ save: { striderRig: { riding: true } }, player: {}, presentation: {} }, 0) - (V.lift * V.std - V.sink)) < 1e-9, 'the renderer raises her by exactly that');
});

test('reduced motion: the gathered pose is held still while the jet burns (no sweeping); exact resume keeps the gather; the model within budget', () => {
  const g = arena(), now = { t: 1000 }; g.presentation = { ...(g.presentation || {}), reduceMotion: true };
  const w = burst(g, now), on = w.filter((v) => v > 0);
  assert.ok(on.length >= 15 && on.every((v) => v === 1), 'one static gathered pose while the jet is out'); assert.equal(w[w.length - 1], 0);
  const B1 = { g: 1, dx: 1, dy: 0, lift: B.lift }, still = { ...striderGait(2.4, 1, 900, true, true) };
  assert.deepEqual(legPoints(B1, still), legPoints(B1, { ...striderGait(.3, 1, 50, true, true) }), 'Standard View: the same drawing frame to frame');
  assert.deepEqual(rigModel(1, { phase: .2, pace: 0, reduceMotion: true }), rigModel(1, { phase: 2.9, pace: 0, reduceMotion: true }), 'Close View: the same model frame to frame');
  // exact resume: the jet's clock (and so the gather) comes back as it was saved, mid-burst
  const h = arena(), t = { t: 1000 }; for (let i = 0; i < 5; i++) tick(h, t); h.save.striderRig.dodges = R.dodge.burstEvery - 1; input.state.x = 1; pressed.add('dodge'); tick(h, t); input.state.x = 0; for (let i = 0; i < 3; i++) tick(h, t);
  const before = { ...striderBoost(h) }, saved = JSON.parse(JSON.stringify(savedStrider(h))); restoreStrider(h, saved); assert.deepEqual({ ...striderBoost(h) }, before, 'the same gather after a reload');
  assert.ok(modelTriangleCount('striderRig') <= 256, `striderRig: ${modelTriangleCount('striderRig')} triangles`);
  assert.ok(modelTriangleCount('striderJet') <= 256);
});

// Ember Form while riding (Tim, 2026-11-30): the rig grows with her by Ember Form's own factor and turns into a burly mech lower
// body that takes her legs; back to the rig when it ends; eased both ways; at once under reduced motion.
const ember = (g: any, on: boolean, rank = 2) => { g.save.magicSkills.active = on ? { id: 'ember-form', rank, remaining: 60, duration: 60 } : null; };
function morphRun(g: any, now: { t: number }, frames: number) { const out: number[] = []; for (let i = 0; i < frames; i++) { tick(g, now); out.push(striderMorph(g).m); } return out; }
test('Ember Form: riding, the rig becomes the mech at Ember Form\'s scale; it ends back as the rig; eased both ways', () => {
  const E = V.ember, g = arena(), now = { t: 1000 }; for (let i = 0; i < 5; i++) tick(g, now);
  assert.equal(striderMorph(g).m, 0); assert.equal(striderMorph(g).scale, 1);
  ember(g, true, 2); const up = morphRun(g, now, Math.ceil(E.s / DT) + 3);
  assert.equal(up[up.length - 1], 1, 'the mech'); assert.ok(Math.abs(striderMorph(g).scale - emberScale(g.save)) < 1e-9 && Math.abs(emberScale(g.save) - (1.25 + .05 * 2)) < 1e-9, `grown by Ember Form's own factor (${striderMorph(g).scale})`);
  const steps = up.map((v, i) => v - (up[i - 1] ?? 0)); assert.ok(up[0] > 0 && up[0] < .1, `eases in (${up[0]})`); assert.ok(Math.max(...steps) < .2, 'no snap'); assert.ok(steps[Math.floor(up.length / 2)] > steps[0], 'faster through the middle');
  const n = up.findIndex((v) => v >= 1); assert.ok(n * DT >= E.s - DT - 1e-9 && n * DT <= E.s + DT, `over ${E.s} s`);
  // Standard View: bigger and heavier legs, the shell over her lap; the rider raised for her Ember size
  const M1 = { ...striderMorph(g) }, M0 = { m: 0, scale: 1 }, gait = { phase: 0, pace: 0, bob: 0 };
  const width = (pts: any[]) => Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x));
  const r0 = recorder(), r1 = recorder(); drawStriderLegsStd(r0.ctx, 100, 100, 32, gait, 'right', null, M0); drawStriderLegsStd(r1.ctx, 100, 100, 32, gait, 'right', null, M1);
  { const k = width(r1.pts) / width(r0.pts); assert.ok(k > M1.scale - .1 && k < M1.scale + .25, `the legs at Ember Form's scale (${k.toFixed(3)} for ${M1.scale})`); } assert.ok(r1.pts.some((p) => p.fill === R.colors.mech.joint), 'the mech\'s heavy knees');
  const sh = recorder(); drawStriderSeatStd(sh.ctx, 100, 100, 32, 'right', false, 'wayfarer', gait, null, M1, emberScale(g.save)); assert.ok(sh.pts.some((p) => p.fill === R.colors.mech.dark && p.y > 100 - 32 * .2), 'the hip shell down over her legs');
  const sd = recorder(); drawStriderSeatStd(sd.ctx, 100, 100, 32, 'right', false, 'wayfarer', gait, null, M0, 1); assert.ok(!sd.pts.some((p) => p.fill === R.colors.mech.dark), 'no shell on the plain rig');
  const her = emberScale(g.save); assert.ok(Math.abs(striderStdRaise(g, now.t) - (V.lift * V.std * her - V.sink * her)) < .02, 'she sits at her Ember size on the grown saddle');
  // Close View: the mech model within budget, wired over the rig
  assert.ok(modelTriangleCount('striderMech') <= 256, `striderMech: ${modelTriangleCount('striderMech')} triangles`);
  const cv = readFileSync('src/close-view.ts', 'utf8'); assert.match(cv, /kind: 'striderMech'/); assert.match(cv, /STRIDER_RIG\.view\.closeScale \* Mo\.scale/);
  // the end: back to the rig, eased
  ember(g, false); const down = morphRun(g, now, Math.ceil(E.s / DT) + 3); assert.equal(down[down.length - 1], 0); assert.equal(striderMorph(g).scale, 1, 'the rig again');
  assert.ok(down[0] > .9 && down[0] < 1, `eases out (${down[0]})`); for (let i = 1; i < down.length; i++) assert.ok(down[i] <= down[i - 1] && down[i - 1] - down[i] < .2);
  // the robot and the power suit keep the plain rig (Ember Form does not change their look in either view)
  for (const empowered of [false, true]) { const q = arena(), t = { t: 1000 }; q.save.mech = { ...(q.save.mech || {}), built: true, active: true, mode: 'robot', plate: 100, fuel: 1, cooldown: 0, empowered }; assert.ok(q.mechUp(), 'the robot is up'); ember(q, true); for (let i = 0; i < 40; i++) tickStrider(q, DT, t.t += DT * 1000); /* the rig's own clock (the arena's dungeon has no robot of its own) */ assert.equal(striderMorph(q).m, 0, empowered ? 'the suit' : 'the robot'); }
  // exact resume mid-change
  const h = arena(), th = { t: 1000 }; ember(h, true); morphRun(h, th, 8); const mid = { ...striderMorph(h) }; assert.ok(mid.m > 0 && mid.m < 1);
  restoreStrider(h, JSON.parse(JSON.stringify(savedStrider(h)))); assert.deepEqual({ ...striderMorph(h) }, mid, 'the same change after a reload');
});

test('Ember Form under reduced motion: the mech at once and still, the rig at once again', () => {
  const g = arena(), now = { t: 1000 }; g.presentation = { ...(g.presentation || {}), reduceMotion: true };
  ember(g, true, 3); tick(g, now); assert.equal(striderMorph(g).m, 1, 'swapped at once'); assert.ok(Math.abs(striderMorph(g).scale - 1.4) < 1e-9);
  const a = morphRun(g, now, 20); assert.ok(a.every((v) => v === 1), 'held');
  ember(g, false); tick(g, now); assert.equal(striderMorph(g).m, 0, 'back at once'); assert.equal(striderMorph(g).scale, 1);
});

test('Standard View: the robot and the power suit sit on the rig (Tim, 2026-12-02): their base line at or below the saddle, not on the rig\'s feet', () => {
  const foot = 100, s0 = 32, saddle = striderStdSaddleY({ save: { striderRig: { riding: true } }, player: {}, presentation: {} }, foot, s0, 0);
  assert.ok(saddle < foot - s0 * .1, 'the saddle is up off the ground');
  // the power suit: raised so its waist is on the saddle; its feet line (where it is drawn from) at or below the saddle, and the
  // renderer draws it only down to the saddle line (its shins hang behind the hub)
  const suitGame = { mechUp: () => true, save: { mech: { empowered: true }, striderRig: { riding: true } }, player: {}, presentation: {} };
  const raise = striderStdRaise(suitGame, 0), feet = foot - s0 * raise; assert.ok(feet >= saddle, `the suit's base ${feet.toFixed(1)} at or below the saddle ${saddle.toFixed(1)}`);
  assert.ok(Math.abs((feet - s0 * V.seated.suit) - (foot - s0 * V.lift * V.std)) < s0 * .12, 'its waist on the saddle');
  const r = readFileSync('src/renderer.ts', 'utf8'); assert.match(r, /if \(suited(?: && !gauntSuit)?\) \{ if \(rigOn\) \{ ctx\.save\(\); ctx\.beginPath\(\); ctx\.rect\([^;]*striderStdSaddleY\(/, 'the suit is drawn down to the saddle, no lower');
  // the robot's capsule: its base sat into the hub (its lowest edge at or below the saddle line), never up on the legs
  const rec = recorder(); drawStriderDomeStd(rec.ctx, 100, foot, s0, 'right', 0, true, { phase: 0, pace: 0, bob: 0 }, null);
  const low = Math.max(...rec.pts.map((p) => p.y)), hub = foot - s0 * V.lift * V.std; assert.ok(low >= saddle && low >= hub, `the dome's base ${low.toFixed(1)} at or below the saddle ${saddle.toFixed(1)}, down into the hub (${hub.toFixed(1)})`);
  // their knees forward over the saddle and shins behind the hub, in their own colours
  for (const rider of ['suit', 'dome']) { const q = recorder(); drawStriderSeatStd(q.ctx, 100, foot, s0, 'right', false, rider, { phase: 0, pace: 0, bob: 0 }); assert.ok(q.pts.some((p) => p.x > 100 + s0 * .12 && p.y < saddle + s0 * .05), `${rider}: a knee forward over the saddle`); }
});
