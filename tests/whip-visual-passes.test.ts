// The Driver's Whip's visual passes (2026-11-30): presentation only. The lash's motion runs on its S record's own clock
// (drivers-whip.ts WHIP_MOTION): the hide unfurls, cracks and is drawn back to the hand while the S (its band and scar) lingers;
// Standard View's hand throws on that clock; Close View's hero throws through CLOSE_VIEW_WHIP_THROWS while the lifted lash rolls
// out (its loop frames, then the S) from the hand, the hanging lash put away meanwhile. The hit areas are untouched.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DRIVERS_WHIP, WHIP_MOTION, whipItem, lashHideSpan, lashOut, lashPresentation, drawWhipLashes, drawDriversWhipStd, drawCrippleClones, createClonePool, createLashPool, traceLash } from '../src/drivers-whip.ts';
import { CLOSE_VIEW_WHIP_THROWS, sampleWhipThrow, CLOSE_VIEW_HELD_GEAR } from '../src/close-view-player-presentation.ts';
import { modelSupported, modelTriangleCount, heroGearParts } from '../src/close-view-models.ts';
import { decodeCloseViewHero, closeViewHeroBodyAsset, createHeroPoseState, createHeroFrame, sampleCloseViewHero } from '../src/close-view-hero.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';

const DT = .02;
function arena() {
  const s: any = freshSave(); s.seed = 'WHIP-VIS'; s.level = 15; s.equipment.primary = whipItem(s);
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = [Object.assign(createCombatant('rootBrute', 12, 10), { id: 'foe', hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] })];
  return { s, g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, clock.t); clock.t += DT * 1000; };
// A canvas that throws on a non-finite coordinate or width (no NaN reaches a drawing) and counts its calls.
function strictCanvas() {
  let calls = 0;
  const check = (k: string, args: any[]) => { calls++; for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) throw new Error(`${k} got ${a}`); };
  const o: any = {};
  const ctx: any = new Proxy(o, { get: (t, k: any) => k in t ? t[k] : (...a: any[]) => check(String(k), a), set: (t, k: any, v) => { if ((k === 'lineWidth' || k === 'globalAlpha') && !Number.isFinite(v)) throw new Error(`${String(k)} = ${v}`); t[k] = v; return true; } });
  return { ctx, calls: () => calls };
}

test('the motion is one table on the S\'s clock: unfurled at the unfurl, held through the crack, drawn back after', () => {
  const S = DRIVERS_WHIP.lash, M = WHIP_MOTION;
  assert.ok(Object.isFrozen(M) && M.back[0] >= S.unfurl + DRIVERS_WHIP.look.crackLife - 1e-9 && M.back[1] > M.back[0] && M.back[1] < S.linger, 'drawn back after the crack, well inside the linger');
  assert.equal(M.std.length, 3); assert.equal(M.close.cock.length, 3); assert.ok(M.taper.every((w, i) => i === 0 || w < M.taper[i - 1]), 'the hide tapers to the tip');
  assert.deepEqual(lashHideSpan(0), { out: 0, keep: 1 }); assert.equal(lashHideSpan(S.unfurl).out, 1); assert.equal(lashHideSpan(M.back[0]).keep, 1); assert.equal(lashHideSpan(M.back[1]).keep, 0);
  assert.equal(lashHideSpan(0, true).out, 1, 'reduced motion: the whole S at once');
  // the forehand and backhand mirror in Standard View; the crack comes from overhead
  assert.equal(M.std[0].cock, -M.std[1].cock); assert.equal(M.std[0].follow, -M.std[1].follow); assert.ok(M.std[2].lift > M.std[0].lift);
});

test('Close View: the whip hand\'s throw is zero at both ends, at its crack mark at the crack, and mirrors across the two side lashes', () => {
  const T = WHIP_MOTION.close.at, out: any = { hand: [0, 0, 0] };
  for (const step of [1, 2, 3]) {
    const S = CLOSE_VIEW_WHIP_THROWS.steps[step - 1];
    assert.equal(sampleWhipThrow(step, 0, out).weight, 0); assert.equal(sampleWhipThrow(step, 1, out).weight, 0);
    const c = sampleWhipThrow(step, T.crack, out); assert.equal(c.weight, 1); assert.deepEqual([...c.hand], [...S.crack.hand]); assert.equal(c.phase, 'follow-through');
    for (let p = 0; p <= 1.0001; p += .02) { const q = sampleWhipThrow(step, p, out); for (const v of [...q.hand, q.yaw, q.pitch, q.twist, q.lean, q.weight]) assert.ok(Number.isFinite(v), `step ${step} at ${p}`); }
  }
  const [F, B, C] = CLOSE_VIEW_WHIP_THROWS.steps;
  assert.ok(F.cock.hand[0] > 0 && F.follow.hand[0] < 0 && B.cock.hand[0] < 0 && B.follow.hand[0] > 0, 'the forehand comes from the whip side across; the backhand back out');
  assert.ok(C.cock.hand[1] > .8 && C.cock.pitch > Math.PI / 2, 'the crack from high over the shoulder');
});

test('Close View: the lifted lash rolls out in its loop frames, then the S, under reduced motion too (it stays on the swinging hand); models within budget', () => {
  const at = (k: number, step: number, still = false) => lashPresentation({ presentation: { reduceMotion: still }, player: { x: 1, y: 1, meleeUntil: 1240, meleeStrike: { shape: 'lash', dx: 1, dy: 0, range: 3.3, step } } }, 1000 + 240 * k).kind;
  assert.deepEqual([at(.05, 1), at(.3, 1), at(.6, 1)], ['whipLashFore0', 'whipLashFore1', 'whipLashFore']);
  assert.deepEqual([at(.05, 2), at(.3, 2), at(.6, 2)], ['whipLashBack0', 'whipLashBack1', 'whipLashBack']);
  assert.deepEqual([at(.05, 3), at(.3, 3), at(.6, 3)], ['whipLash0', 'whipLash1', 'whipLash']);
  assert.deepEqual([at(.05, 1, true), at(.3, 1, true), at(.6, 1, true)], ['whipLashFore0', 'whipLashFore1', 'whipLashFore'], 'reduced motion: the same roll-out (2026-11-30: the arm keeps its swing)');
  for (const k of ['whipLash', 'whipLash0', 'whipLash1', 'whipLashFore', 'whipLashFore0', 'whipLashFore1', 'whipLashBack', 'whipLashBack0', 'whipLashBack1']) { assert.ok(modelSupported(k), k); assert.ok(modelTriangleCount(k) <= 64, `${k} ${modelTriangleCount(k)}`); }
  // while it is out the hero holds the grip alone (the hanging lash would swing round as a rod), in the same hand
  assert.deepEqual(CLOSE_VIEW_HELD_GEAR['drivers-whip-out'], CLOSE_VIEW_HELD_GEAR['drivers-whip']);
  const tri = (parts: any[]) => parts.reduce((n, p) => n + p.mesh.length, 0);
  assert.ok(heroGearParts('drivers-whip-out') && tri(heroGearParts('drivers-whip-out')) < tri(heroGearParts('drivers-whip')));
});

test('Close View hero: each lash wears its own throw (not the dagger clip), finite, in both bodies and under reduced motion; the state keeps its shape', () => {
  const meta = JSON.parse(fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url), 'utf8')), file = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
  const male = decodeCloseViewHero(meta, file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)), female = closeViewHeroBodyAsset(male, 'female');
  for (const asset of [male, female]) for (const reducedMotion of [false, true]) {
    const s: any = createHeroPoseState(asset), f: any = createHeroFrame(asset), keys = Object.keys(s);
    for (const step of [1, 2, 3]) { const seen: number[][] = [];
      for (const phase of [0, .03, .2, .42, .6, .9]) {
        const input = { nowMs: 1e5, reducedMotion, x: 3, y: 4, groundZ: .3, liftZ: 0, yaw: 0, height: 1.3776, speed: 0, gaitPhase: 0, heldProfile: 'drivers-whip', handProfile: 'drivers-whip', action: { kind: 'melee', profile: 'melee', phase, durationMs: 240, primaryStep: step }, alpha: 1, tint: [1, 1, 1], hitFlash: 0 };
        assert.equal(sampleCloseViewHero(asset, s, input, f), true);
        assert.equal(s.clip, ['derived-whip-forehand', 'derived-whip-backhand', 'derived-whip-crack'][step - 1]);
        for (const v of s.pose) assert.ok(Number.isFinite(v));
        seen.push([...s.pose]);
      }
      // the arm swings through the throw under reduced motion as well (2026-11-30): the cock (.2 of the record, before the crack)
      // and the follow-through (.6) are different poses, not one held crack frame faded in and out
      const diff = seen[2].reduce((m, v, i) => Math.max(m, Math.abs(v - seen[4][i])), 0);
      assert.ok(diff > .05, `step ${step} reduced ${reducedMotion}: the arm moves between the throw and the follow-through (${diff})`);
    }
    assert.deepEqual(Object.keys(s), keys, 'posing adds no field');
  }
});

test('Standard View under reduced motion: the whip hand throws on the S\'s clock as with full motion (Tim, 2026-12-02)', () => {
  const P = createLashPool(), L = P.lashes[0]; traceLash(L, 0, 0, 1, 0, 3.3, 1); L.on = true;
  const hand = (age: number, still: boolean) => { L.age = age; const pts: number[][] = []; const ctx: any = new Proxy({}, { get: (_t, k) => k === 'lineTo' || k === 'moveTo' ? (x: number, y: number) => pts.push([x, y]) : () => {}, set: () => true }); drawDriversWhipStd(ctx, 320, 320, 32, 'right', true, { x: 1, y: 0 }, L, still, 0, 0, 0); return pts; };
  const early = hand(.02, true), late = hand(.25, true);
  assert.notDeepEqual(early, late, 'the hand moves through the throw under reduced motion');
  assert.deepEqual(hand(.1, true), hand(.1, false), 'the same throw as with full motion');
});

test('60 s of lashes, clones and Breach drawn every frame in both views: no NaN, the pools stay bounded', () => {
  const { g, clock } = arena(); g.presentation = { reduceMotion: false };
  const sx = (x: number) => x * 32, sy = (y: number) => y * 32, toScreen = (q: any) => [q.x * 32, q.y * 32];
  let drew = 0;
  for (let i = 0; i < 3000; i++) {
    if (i % 4 === 0) { g.player.attackReadyAt = 0; g.primaryAttack(clock.t, { x: Math.cos(i), y: Math.sin(i) }); }
    frame(g, clock);
    if (i % 600 === 300) g.presentation = { reduceMotion: !g.presentation.reduceMotion };
    const c = strictCanvas();
    drawWhipLashes(c.ctx, g, sx, sy, 32, i % 2 === 0);
    drawDriversWhipStd(c.ctx, 320, 320, 32, i % 3 ? 'left' : 'right', true, g.player.meleeStrike || { x: 1, y: 0 }, lashOut(g), !!g.presentation.reduceMotion, i * .1, i % 50 < 10 ? (i % 10) / 10 : 0, clock.t / 1000);
    drawDriversWhipStd(c.ctx, 320, 320, 32, 'down', false, null, null, false, i * .1);
    drawCrippleClones(c.ctx, g, toScreen, 32, clock.t / 1000);
    drew += c.calls();
  }
  assert.ok(drew > 0);
  assert.equal(g.whipLashes.lashes.length, DRIVERS_WHIP.lash.pool, 'the lash pool never grows');
  // a clone pool's blasts carry where she stood (the drawn thread) without growing
  const K = createClonePool(); assert.ok(K.blasts.every((b: any) => 'ox' in b && 'oy' in b));
  const P = createLashPool(); traceLash(P.lashes[0], 0, 0, 1, 0, 3.3, 1); P.lashes[0].on = true; P.lashes[0].age = .1;
  assert.equal(lashOut({ whipLashes: P }), P.lashes[0]); P.lashes[0].age = WHIP_MOTION.back[1]; assert.equal(lashOut({ whipLashes: P }), null);
});
