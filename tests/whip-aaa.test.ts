// The Driver's Whip's AAA pass (Tim, 2026-12-02: "the whip doesn't look attached to the hand"): the hide is a short fixed-size
// verlet chain per view (drivers-whip.ts WHIP_ROPE), pinned to the grip's end on the hand each view draws: Standard View's drawn
// fist (drawDriversWhipStd with its chain) and Close View's hero hand socket (close-view-models.ts closeViewWhipGrip,
// writeCloseViewWhipRope). Presentation only: the S's samples, widths and hits are main's.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DRIVERS_WHIP, WHIP_MOTION, WHIP_ROPE, whipItem, whipRopes, ropeLash, lashOut, drawDriversWhipStd, drawWhipLashes, createWhipRope, whipRopeTargets, stepWhipRope, STD_HAND, traceLash, lashTouches, createLashPool, closeViewWhipFrame, closeViewRopeShown } from '../src/drivers-whip.ts';
import { closeViewWhipGrip, closeViewWhipCarry, writeCloseViewWhipRope, WHIP_ROPE_CLOSE, MODEL_FLOATS, MODEL_MAX_VERTICES, DRIVERS_WHIP_FORM } from '../src/close-view-models.ts';
import { closeViewHandRoles } from '../src/close-view-player-presentation.ts';
import { decodeCloseViewHero, closeViewHeroBodyAsset, createHeroPoseState, createHeroFrame, sampleCloseViewHero } from '../src/close-view-hero.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';

const DT = 1 / 60;
function arena() {
  const s: any = freshSave(); s.seed = 'WHIP-AAA'; s.level = 15; s.equipment.primary = whipItem(s);
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 }; g.enemies = [];
  return { s, g, clock: { t: 1000 } };
}
const NO_INPUT = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const frame = (g: any, clock: any, input: any = NO_INPUT) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, input, clock.t); clock.t += DT * 1000; };
const press = (g: any, clock: any, aim = { x: 1, y: 0 }) => { g.player.attackReadyAt = 0; g.primaryAttack(clock.t, aim); };
// a canvas that records each path's first point and throws on a non-finite number
function canvas() {
  const paths: any[] = []; let cur: number[][] = [];
  const o: any = {};
  const ctx: any = new Proxy(o, { get: (t, k: any) => k in t ? t[k] : k === 'beginPath' ? () => { cur = []; } : k === 'moveTo' || k === 'lineTo' ? (x: number, y: number) => { if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${String(k)} ${x} ${y}`); cur.push([x, y]); } : k === 'stroke' ? () => { paths.push({ pts: cur, style: o.strokeStyle, width: o.lineWidth }); } : (...a: any[]) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`${String(k)} got ${v}`); },
    set: (t, k: any, v) => { if ((k === 'lineWidth' || k === 'globalAlpha') && !Number.isFinite(v)) throw new Error(`${String(k)} = ${v}`); t[k] = v; return true; } });
  return { ctx, paths };
}
const asset = (() => { const meta = JSON.parse(fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url), 'utf8')), file = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url)); return decodeCloseViewHero(meta, file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)); })();

test('Standard View: across every lash of the combo the hide starts at the grip\'s end in the drawn fist (and under reduced motion and Breach)', () => {
  for (const still of [false, true]) {
    const { g, clock } = arena(), R = whipRopes(g).std, S = 32, x = 10.5 * S, y = 10.45 * S;
    for (let i = 0; i < 200; i++) {
      if (i % 40 === 5) press(g, clock, { x: Math.cos(i), y: Math.sin(i) });
      frame(g, clock);
      const c = canvas(), charge = i >= 160 ? (i - 160) / 40 : 0;
      drawDriversWhipStd(c.ctx, x, y, S, i % 80 < 40 ? 'right' : 'left', false, g.save.lastAim, lashOut(g), still, i * .1, charge, clock.t / 1000, R, ropeLash(g));
      assert.ok(Math.abs(R.x[0] * S - STD_HAND.ex) < 1e-6 && Math.abs((R.y[0] - R.z[0]) * S - STD_HAND.ey) < 1e-6, `frame ${i}: the chain's root is the grip's end`);
      assert.ok(Math.hypot(STD_HAND.ex - STD_HAND.x, STD_HAND.ey - STD_HAND.y) < S * .2, 'the grip\'s end is in hand');
      const hide = c.paths.filter((p) => p.style === '#33222b');
      assert.equal(hide.length, R.n - 1, 'the hide drawn link by link');
      assert.ok(Math.hypot(hide[0].pts[0][0] - STD_HAND.ex, hide[0].pts[0][1] - STD_HAND.ey) < 1e-6, `frame ${i}: the hide is drawn from the grip's end`);
      for (let k = 1; k < hide.length; k++) assert.ok(hide[k].width <= hide[k - 1].width + 1e-9, 'tapering to the cracker');
      const sleeve = c.paths.find((p) => p.style === '#2e322d'); assert.ok(sleeve && Math.hypot(sleeve.pts.at(-1)[0] - STD_HAND.x, sleeve.pts.at(-1)[1] - STD_HAND.y) < 1e-6, 'the sleeve ends at the fist');
    }
  }
});

test('Close View: across every lash, in both bodies and under reduced motion, the hide starts at the grip\'s end on the hero\'s hand socket', () => {
  for (const body of [asset, closeViewHeroBodyAsset(asset, 'female')]) for (const reducedMotion of [false, true]) {
    const { g, clock } = arena(), R = whipRopes(g).close, s: any = createHeroPoseState(body), f: any = createHeroFrame(body), out = new Float32Array((MODEL_MAX_VERTICES + 64 * 3) * MODEL_FLOATS);
    for (let i = 0; i < 150; i++) {
      if (i % 50 === 2) press(g, clock, { x: Math.cos(i), y: Math.sin(i) });
      frame(g, clock);
      const p = g.player, step = p.meleeStrike?.step || 1, phase = Math.max(0, Math.min(1, 1 - ((p.meleeUntil || 0) - clock.t) / 240)), acting = clock.t < (p.meleeUntil || 0);
      const input = { nowMs: clock.t, reducedMotion, x: p.x, y: p.y, groundZ: 0, liftZ: 0, yaw: Math.atan2(g.save.lastAim.y, g.save.lastAim.x), height: 1.3776, speed: 0, gaitPhase: 0, heldProfile: 'drivers-whip', handProfile: 'drivers-whip', action: acting ? { kind: 'melee', profile: 'melee', phase, durationMs: 240, primaryStep: step } : null, alpha: 1, tint: [1, 1, 1], hitFlash: 0 };
      assert.equal(sampleCloseViewHero(body, s, input, f), true);
      const m = f[closeViewHandRoles('drivers-whip').grip];
      assert.ok(closeViewWhipGrip(R, m), 'a usable hand socket');
      R.floor = 0; closeViewWhipCarry(R, m, 0, clock.t / 1000, reducedMotion); whipRopeTargets(R, ropeLash(g), reducedMotion); stepWhipRope(R, clock.t, reducedMotion);
      // the grip's end: the held gear's recipe point (.17, -.25, grip end) on that socket, a hand's breadth from the hand
      const ax = Math.hypot(m[0], m[1], m[2]), k = .82 * (DRIVERS_WHIP_FORM.grip[1] - .79), ex = m[12] + m[0] / ax * k, ey = m[13] + m[1] / ax * k, ez = m[14] + m[2] / ax * k;
      assert.ok(Math.hypot(R.x[0] - ex, R.y[0] - ey, R.z[0] - ez) < 1e-9, `frame ${i}: the chain's root is the grip's end`);
      assert.ok(Math.hypot(ex - m[12], ey - m[13], ez - m[14]) < .15, 'in the fist');
      const end = writeCloseViewWhipRope(out, 0, out.length, R, { alpha: 1 }, reducedMotion); assert.ok(end > 0, 'drawn');
      let near = Infinity; for (let v = 0; v < 8; v++) near = Math.min(near, Math.hypot(out[v * MODEL_FLOATS] - ex, out[v * MODEL_FLOATS + 1] - ey, out[v * MODEL_FLOATS + 2] - ez));
      assert.ok(near <= WHIP_ROPE_CLOSE.radius[0] * 1.02, `frame ${i}: the tube's first ring is round the grip's end (${near})`);
      for (let v = 0; v < end; v++) assert.ok(Number.isFinite(out[v]));
      // the link from the root leaves the grip along the handle
      const lx = R.x[1] - R.x[0], ly = R.y[1] - R.y[0], lz = R.z[1] - R.z[0], ll = Math.hypot(lx, ly, lz);
      if (ll > 1e-6 && !reducedMotion) assert.ok((lx * m[0] + ly * m[1] + lz * m[2]) / ax / ll > .3, `frame ${i}: out of the grip, not back into the fist`);
    }
  }
});

test('the chain fits the hero\'s reservation: four sides with room, three under the suit, nothing past the limit', () => {
  const R = createWhipRope(); for (let i = 0; i < R.n; i++) { R.x[i] = R.tx[i] = i * .25; R.y[i] = 0; R.z[i] = .5; R.v[i] = 20; R.lx[i] = i * .25; R.ly[i] = .1; R.lz[i] = .5; } R.live = true;
  for (const tris of [200, 120, 79, 30, 4]) {
    const out = new Float32Array(tris * 3 * MODEL_FLOATS + 7), end = writeCloseViewWhipRope(out, 0, tris * 3 * MODEL_FLOATS, R, null, false);
    assert.ok(end <= tris * 3 * MODEL_FLOATS, `${tris}: within the limit`); assert.equal(end % (3 * MODEL_FLOATS), 0, 'whole triangles');
    if (tris >= 79) assert.ok(end / (3 * MODEL_FLOATS) >= 60, `${tris}: a whole hide`);
  }
});

test('60 s of lashes, walking, Breach and reduced motion in both views: the chains stay bounded, finite and the same arrays (no allocation growth)', () => {
  const { g, clock } = arena(), ropes = whipRopes(g), arrays = Object.values(ropes).flatMap((R: any) => Object.values(R).filter((v) => v instanceof Float64Array)), keys = Object.values(ropes).map((R: any) => Object.keys(R).join());
  const body: any = createHeroPoseState(asset), fr: any = createHeroFrame(asset), out = new Float32Array((MODEL_MAX_VERTICES + 64 * 3) * MODEL_FLOATS);
  let still = false, maxReach = 0;
  for (let i = 0; i < 60 / DT; i++) {
    if (i % 23 === 0) press(g, clock, { x: Math.cos(i * .37), y: Math.sin(i * .37) });
    if (i % 900 === 450) still = !still;
    const walk = { state: { x: Math.cos(i / 90), y: Math.sin(i / 70) }, consume: () => false, held: () => false };
    frame(g, clock, walk); Object.assign(g.player, { x: Math.max(4, Math.min(27, g.player.x)), y: Math.max(4, Math.min(27, g.player.y)), hp: Math.max(1, g.player.hp) });
    const charge = i % 600 > 540 ? (i % 60) / 60 : 0;
    drawDriversWhipStd(canvas().ctx, (g.player.x + .5) * 32, (g.player.y + .45) * 32, 32, i % 2 ? 'left' : 'right', false, g.save.lastAim, lashOut(g), still, g.player.walkPhase || 0, charge, clock.t / 1000, ropes.std, ropeLash(g));
    if (i % 3 === 0) { // Close View every third frame (its own clock: it catches up in fixed steps)
      const input = { nowMs: clock.t, reducedMotion: still, x: g.player.x, y: g.player.y, groundZ: 0, liftZ: 0, yaw: i * .01, height: 1.3776, speed: .5, gaitPhase: i * .1, heldProfile: 'drivers-whip', handProfile: 'drivers-whip', action: null, alpha: 1, tint: [1, 1, 1], hitFlash: 0 };
      sampleCloseViewHero(asset, body, input, fr); const m = fr[closeViewHandRoles('drivers-whip').grip], R = ropes.close;
      assert.ok(closeViewWhipGrip(R, m)); R.floor = 0; closeViewWhipCarry(R, m, charge, clock.t / 1000, still); whipRopeTargets(R, charge > 0 ? null : ropeLash(g), still); stepWhipRope(R, clock.t, still);
      writeCloseViewWhipRope(out, 0, out.length, R, null, still); R.shown = true;
    }
    closeViewWhipFrame(g); drawWhipLashes(canvas().ctx, g, (x: number) => x * 32, (y: number) => y * 32, 32, i % 2 === 0);
    for (const R of Object.values(ropes) as any[]) for (let k = 0; k < R.n; k++) {
      assert.ok(Number.isFinite(R.x[k] + R.y[k] + R.z[k] + R.v[k]), `finite at ${i}`);
      maxReach = Math.max(maxReach, Math.hypot(R.x[k] - R.x[0], R.y[k] - R.y[0]));
    }
  }
  assert.ok(maxReach < DRIVERS_WHIP.profile.range + 2, `bounded: never farther from the hand than the whip's reach (${maxReach.toFixed(2)})`);
  assert.equal(whipRopes(g), ropes, 'made once');
  assert.deepEqual(Object.values(ropes).flatMap((R: any) => Object.values(R).filter((v) => v instanceof Float64Array)), arrays, 'the same typed arrays, reused');
  assert.deepEqual(Object.values(ropes).map((R: any) => Object.keys(R).join()), keys, 'no field added');
  for (const R of Object.values(ropes) as any[]) assert.equal(R.x.length, WHIP_ROPE.n);
  assert.equal(g.whipLashes.lashes.length, DRIVERS_WHIP.lash.pool, 'the lash pool never grows');
  assert.ok(!JSON.stringify(g.exportSnapshot?.(clock.t) ?? {}).includes('whipRopes'), 'never saved');
});

test('the chain lays the S at the crack: its tip on the S\'s own tip, and coils home after the draw-back', () => {
  const { g, clock } = arena(), R = whipRopes(g).std; press(g, clock);
  const L = ropeLash(g), tipAt: number[] = [];
  for (let i = 0; i < 60; i++) { frame(g, clock); drawDriversWhipStd(canvas().ctx, 10.5 * 32, 10.45 * 32, 32, 'right', false, g.save.lastAim, lashOut(g), false, 0, 0, clock.t / 1000, R, ropeLash(g));
    if (L.age > DRIVERS_WHIP.lash.unfurl + .05 && L.age < WHIP_MOTION.back[0]) tipAt.push(Math.hypot(R.x[R.n - 1] - L.xs[L.n - 1], R.y[R.n - 1] - R.z[R.n - 1] - L.ys[L.n - 1])); }
  assert.ok(tipAt.length > 3 && Math.min(...tipAt) < .15, `the cracker on the S's tip after the crack (${Math.min(...tipAt).toFixed(3)})`);
  assert.equal(ropeLash(g), null, 'coiled again: no lash followed');
  for (let k = 0; k < R.n; k++) assert.ok(Math.hypot(R.x[k] - R.tx[k], R.y[k] - R.ty[k]) < .1, 'back on the coil');
});

test('Close View: the floor\'s lifted lash stands in only when the hero did not draw the chain last frame', () => {
  const { g } = arena(), R = whipRopes(g).close; R.live = true;
  R.shown = true; closeViewWhipFrame(g); assert.equal(closeViewRopeShown(g), true);
  closeViewWhipFrame(g); assert.equal(closeViewRopeShown(g), false, 'not drawn: the stand-in returns');
});

test('the hit is main\'s: the S\'s samples, widths and lashTouches over a grid are unchanged', () => {
  // computed from origin/main (release 1135) with the same loops
  const P = createLashPool(), L = P.lashes[0], hits: number[] = []; let h = 0; const mix = (v: number) => { h = (Math.imul(h ^ Math.round(v * 1e6), 2654435761) >>> 0); };
  for (const step of [1, 2, 3]) for (const a of [0, .7, 2.1, -1.3, 3.0]) {
    traceLash(L, 10.5, 10.45, Math.cos(a), Math.sin(a), DRIVERS_WHIP.profile.range, step);
    for (let i = 0; i < L.n; i++) { mix(L.xs[i]); mix(L.ys[i]); mix(L.ws[i]); }
    let n = 0; for (let gx = -4; gx <= 4; gx += .25) for (let gy = -4; gy <= 4; gy += .25) if (lashTouches(L, 10.5 + gx, 10.45 + gy, .38)) { n++; mix(gx * 7 + gy); }
    hits.push(n);
  }
  assert.deepEqual(hits, [89, 87, 86, 84, 88, 89, 87, 87, 88, 89, 81, 80, 85, 83, 84]);
  assert.equal(h, 1093975845);
  assert.deepEqual(DRIVERS_WHIP.lash, { widthNear: .3, linger: 1, samples: 13, pool: 6, maxHits: 24, unfurl: .1, band: .24 });
  assert.deepEqual(DRIVERS_WHIP.steps.map((q: any) => [q.share, q.stacks, q.curl, q.tip]), [[.6, 1, .45, .8], [.6, 1, -.45, .8], [.8, 2, .12, 1]]);
});
