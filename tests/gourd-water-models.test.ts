// The Bender's Gourd's water as Close View models (Tim, after r1202: "real 3D water"). benders-gourd-view.ts GOURD_WATER_MODELS:
// the fist on its column, the Tide Fist and its crown, the clap's palms, the vortex and its rim (one wave swirling round, three arcs), the ward (one continuous wave round her, three arcs), the
// Tide Crash's pool, Slipstream's wake and Storm Hands' crackle. gourdWaterPlan fills a fixed pool of slots from game.gourd in
// priority order; close-view.ts writes them with writeGourdWaterSlot into the room it reserves (GOURD_WATER_TRIANGLES, the
// largest tier budget), outside the actor cap, never past a tier's budget nor the buffer. Also: the back pack is left off the
// hero's kit while the gourd is slung there (the grey square seen through the gourd).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BENDERS_GOURD as G, gourdState } from '../src/benders-gourd.ts';
import { GOURD_LOOK, GOURD_WATER_MODELS, GOURD_WATER_SLOTS, GOURD_WATER_TRIANGLES, WATER_FLOATS, WATER_LIT_ALPHA, gourdWaterPlan, gourdWaterBudget, gourdWaterTriangles, writeGourdWaterSlot } from '../src/benders-gourd-view.ts';
import { MODEL_FLOATS, LIT_ALPHA, MODEL_MAX_VERTICES, writeCloseViewHeroKit } from '../src/close-view-models.ts';
import { decodeCloseViewHero, createHeroPoseState, createHeroFrame, sampleCloseViewHero } from '../src/close-view-hero.ts';

const W = GOURD_LOOK.water, TIERS = ['full', 'balanced', 'low'] as const;
// Every effect at once, on its largest frame: every fist of hers and every echo fist risen (crashes among them), the Tide Fist
// slamming, the clap, the ward, the vortex, three pools, Slipstream at the cap while she moves, Storm Hands on.
function scene(now = 5000, storm = true, worst = false) {
  const game: any = { player: { x: 10, y: 10, facing: 'right', hp: 10 }, lastUpdateNow: now, enemies: [], save: { equipment: {
    primary: { id: G.key, name: G.name, slot: 'primary', power: 1, property: G.property }, secondary: storm ? { id: 'secondary-cloudfront-t1', name: 'Cloudfront', slot: 'secondary', power: 1, property: 'tempest' } : null } } }, K = gourdState(game);
  const all = (pool: any[], kind: string) => pool.forEach((r, i) => Object.assign(r, { on: true, kind, phase: i % 2 ? 'fade' : 'rise', seq: i, hand: i % 2 ? 1 : -1, x: 13 + i * .3, y: 10.5, dx: 1, dy: .2, t: .03, crash: worst || i === 1, scale: kind === 'own' ? 1 : G.extra.scale, ix: worst ? 0 : i % 2 }));
  all(K.ripples, 'own'); all(K.extras, 'echo');
  K.pools.forEach((q: any, i: number) => Object.assign(q, { on: true, x: 12 + i, y: 11, left: 1 }));
  Object.assign(K.tide, { life: G.tide.life * .7, x: 12, y: 10.5, ax: 1, ay: 0, r: G.tide.slam, punch: false });
  Object.assign(K.clap, { life: G.clap.life * (worst ? .6 : .75), x: 13, y: 10.5, ax: 1, ay: 0, neg: G.clap.spread, pos: G.clap.spread, kind: 'perfect', echo: false });
  game.gourdWardUntil = worst ? now - 100 : now + G.ward.ms * .8; game.gourdPerfectUntil = now + 100; game.gourdStormUntil = storm ? now + 1e6 : 0;
  Object.assign(K.vortex, { on: true, x: 13, y: 10.5, ax: 1, ay: 0, age: .4 });
  const S = K.slip; S.n = G.slipstream.cap; S.max = true; S.k = 1; S.count = G.slipstream.trail; S.head = 0;
  for (let i = 0; i < S.count; i++) { const b = S.count - 1 - i; S.trail[i * 2] = 10.5 - b * .25; S.trail[i * 2 + 1] = 10.8 + (worst && b > 1 ? (b - 1) * .2 : 0); } // worst: she has just turned
  return game;
}
// close-view.ts's loop: each slot in plan order while it fits the tier's budget (and the buffer)
function writeAll(game: any, now: number, tier: string, reduce = false, out = new Float32Array(GOURD_WATER_TRIANGLES * 3 * MODEL_FLOATS)) {
  const n = gourdWaterPlan(game, 10.5, 10.8, 0, .3, now, reduce, tier), end = Math.min(out.length, gourdWaterBudget(tier) * 3 * MODEL_FLOATS); let offset = 0;
  for (let i = 0; i < n; i++) { const S = GOURD_WATER_SLOTS[i]; if (offset + gourdWaterTriangles(S.kind) * 3 * MODEL_FLOATS > end) break; if (S.ground) S.z = S.lift; offset = writeGourdWaterSlot(out, offset, end, S); }
  return { n, offset, out };
}

test('the water\'s vertex layout is the model program\'s; every model fits one actor slot; the budgets and the reservation', () => {
  assert.equal(WATER_FLOATS, MODEL_FLOATS); assert.equal(WATER_LIT_ALPHA, LIT_ALPHA);
  for (const [k, m] of Object.entries(GOURD_WATER_MODELS)) { const t = gourdWaterTriangles(k); assert.ok(t > 0 && t * 3 <= MODEL_MAX_VERTICES, `${k}: ${t} triangles (at most 256)`); assert.ok(m.every(Number.isFinite), k); }
  assert.ok(W.budget.low < W.budget.balanced && W.budget.balanced <= W.budget.full, 'smaller on the lower tiers');
  assert.equal(GOURD_WATER_TRIANGLES, W.budget.full); assert.equal(GOURD_WATER_TRIANGLES, 2048, 'eight 256-triangle actor slots');
  assert.equal(gourdWaterBudget('nonsense'), W.budget.low, 'an unknown tier takes the smallest');
  const cv = fs.readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8');
  assert.match(cv, /GOURD_CLOSE_TRIANGLES \* 3 \+ GOURD_WATER_TRIANGLES \* 3/, 'close-view.ts reserves the water\'s room in the model buffer');
  assert.match(cv, /gourdWaterBudget\(tier\) \* 3 \* MODEL_FLOATS/, 'and writes it no further than the tier\'s budget');
  assert.ok(Object.isFrozen(W) && Object.isFrozen(W.budget) && Object.isFrozen(GOURD_WATER_MODELS) && Object.isFrozen(GOURD_WATER_SLOTS));
});

test('everything at once: the plan stays within its fixed slots, each tier\'s budget and the buffer; finite; the slots are reused', () => {
  for (const tier of TIERS) {
    const game = scene(), first = GOURD_WATER_SLOTS[0], { n, offset, out } = writeAll(game, 5000, tier);
    assert.ok(n > 0 && n <= GOURD_WATER_SLOTS.length && n <= W.slots, `${tier}: ${n} slots`);
    assert.ok(offset > 0 && offset <= gourdWaterBudget(tier) * 3 * MODEL_FLOATS, `${tier}: ${offset / MODEL_FLOATS / 3} triangles of ${gourdWaterBudget(tier)}`);
    for (let i = 0; i < offset; i++) assert.ok(Number.isFinite(out[i]), `${tier}: float ${i}`);
    const kinds = new Set(GOURD_WATER_SLOTS.slice(0, n).map((s) => s.kind));
    assert.ok(kinds.has(tier === 'low' ? 'waterWardLow' : 'waterWard') && kinds.has(tier === 'low' ? 'waterVortexRimLow' : 'waterVortexRim') && kinds.has('waterFist') && kinds.has('waterColumn') && kinds.has('waterCrown') && kinds.has('waterPalm') && kinds.has('waterVortex') && kinds.has('waterPool'), `${tier}: ${[...kinds]}`);
    assert.equal(GOURD_WATER_SLOTS[0].kind, tier === 'low' ? 'waterWardLow' : 'waterWard', 'the ward first: it is never the one left out');
    assert.ok(kinds.has('waterTrail') && kinds.has('waterWake') && kinds.has('waterSlipRing'), `${tier}: Slipstream's wake on every tier (${[...kinds]})`);
    if (tier === 'low') { assert.ok(!kinds.has('waterCrackle'), `the low tier: the one-arc crackle (${[...kinds]})`); assert.ok(kinds.has('waterCrackleLow')); }
    else assert.ok(kinds.has('waterCrackle'), `${tier}: the crackle`);
    assert.equal(writeAll(scene(), 5016, tier).n, n); assert.equal(GOURD_WATER_SLOTS[0], first, 'the same slot records every frame');
    // a buffer too small: nothing past it
    const tiny = new Float32Array(300 * MODEL_FLOATS), r = writeAll(scene(), 5000, tier, false, tiny); assert.ok(r.offset <= tiny.length);
  }
  // a slot that would cross the end comes back unchanged
  const S = GOURD_WATER_SLOTS[0], out = new Float32Array(MODEL_FLOATS * 3); S.kind = 'waterFist'; assert.equal(writeGourdWaterSlot(out, 0, out.length, S), 0);
  S.kind = 'noSuchWater'; assert.equal(writeGourdWaterSlot(new Float32Array(1e5), 0, 1e5, S), 0, 'an unknown kind writes nothing');
  S.kind = 'waterPool'; S.x = NaN; assert.equal(writeGourdWaterSlot(new Float32Array(1e5), 0, 1e5, S), 0, 'a non-finite slot writes nothing');
});

test('reduced motion and Safe Mode: still water (the same vertices at any time); the plan never throws on an empty or odd game', () => {
  const at = (now: number, reduce: boolean, presentation = {}) => { const g = scene(now); g.presentation = presentation; return Array.from(writeAll(g, now, 'full', reduce).out); };
  assert.deepEqual(at(5000, true), at(5000 + 37, true), 'reduced motion: nothing moves'); assert.deepEqual(at(5000, false, { safeMode: true }), at(5037, false, { safeMode: true }), 'Safe Mode too');
  assert.notDeepEqual(at(5000, false), at(5037, false), 'and it moves otherwise');
  for (const g of [null, {}, { gourd: null }, { gourd: gourdState({} as any), save: {} }]) assert.doesNotThrow(() => gourdWaterPlan(g as any, 0, 0, 0, 0, 1000, false, 'full'));
  assert.equal(gourdWaterPlan(scene(), NaN, 0, 0, 0, 1000), 0, 'nowhere to put her: nothing');
  assert.equal(gourdWaterPlan({ gourd: gourdState({} as any) } as any, 0, 0, 0, 0, 1000), 0, 'a quiet gourd: nothing');
});

test('casting everything every frame for 60 s: the slots stay fixed, every frame within budget and finite', () => {
  const game = scene(), K = game.gourd, out = new Float32Array(GOURD_WATER_TRIANGLES * 3 * MODEL_FLOATS), slots = GOURD_WATER_SLOTS.length;
  for (let f = 0; f < 3600; f++) { const now = 5000 + f * 16.7; game.lastUpdateNow = now;
    // re-cast: every pool refilled at a new phase each frame (cooldowns wiped), Storm Hands on and off
    for (const pool of [K.ripples, K.extras]) pool.forEach((r: any, i: number) => Object.assign(r, { on: true, phase: ['run', 'rise', 'fade'][(f + i) % 3], t: (f % 7) * .01, x: 12 + Math.sin(f + i), y: 10 + Math.cos(f * .3 + i), dx: Math.cos(f * .1), dy: Math.sin(f * .1), crash: (f + i) % 5 === 0, seq: f + i }));
    K.tide.life = G.tide.life * ((f % 24) / 24); K.tide.punch = f % 48 > 24; K.clap.life = G.clap.life * ((f % 21) / 21); K.vortex.on = f % 90 < 60; K.vortex.age = (f % 60) / 60;
    game.gourdWardUntil = f % 40 < 30 ? now + G.ward.ms * ((f % 30) / 30) : 0; game.gourdStormUntil = f % 200 < 100 ? now + 1000 : 0;
    K.press.on = f % 33 < 20; K.press.released = false; K.press.tier = f % 3; K.press.held = (f % 33) / 20; K.times.medium = .33; K.times.full = 1;
    const S = K.slip; S.head = (S.head + 1) % G.slipstream.trail; S.trail[S.head * 2] = 10 + f * .05; S.trail[S.head * 2 + 1] = 10.8;
    const tier = TIERS[f % 3], r = writeAll(game, now, tier, f % 600 < 30, out);
    assert.ok(r.n <= slots && r.offset <= gourdWaterBudget(tier) * 3 * MODEL_FLOATS);
    if (f % 97 === 0) for (let i = 0; i < r.offset; i++) assert.ok(Number.isFinite(out[i]), `frame ${f}: float ${i}`);
  }
  assert.equal(GOURD_WATER_SLOTS.length, slots, 'no slot was ever added');
});

test('the back pack is left off the hero\'s kit while the gourd is slung on her back (only the pack)', () => {
  const read = (p: string) => fs.readFileSync(new URL(p, import.meta.url));
  const meta = JSON.parse(read('../assets/wayfarer/rogue-v2.json').toString('utf8')), file = read('../assets/wayfarer/rogue-v2.bin');
  const a = decodeCloseViewHero(meta, file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)), f = createHeroFrame(a);
  assert.ok(sampleCloseViewHero(a, createHeroPoseState(a), { nowMs: 1e5, reducedMotion: false, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: .4, height: 1.3776, speed: 0, gaitPhase: 0, action: null, alpha: 1, tint: [1, 1, 1], hitFlash: 0, wayfarerKit: true }, f));
  const out = new Float32Array(600 * 3 * MODEL_FLOATS), all = writeCloseViewHeroKit(out, 0, {}, f), off = writeCloseViewHeroKit(out, 0, { packOff: true }, f);
  assert.ok(all > 0 && off > 0 && off < all, `${all / MODEL_FLOATS} -> ${off / MODEL_FLOATS} vertices`);
  assert.ok((all - off) / MODEL_FLOATS < all / MODEL_FLOATS / 2, 'the pack, not the whole kit');
  assert.equal(writeCloseViewHeroKit(out, 0, { packOff: false }, f), all, 'worn without the gourd: the whole kit');
  const cv = fs.readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8');
  assert.match(cv, /gear\.packOff = !form && isBendersGourd\(/, 'close-view.ts sets it from the gourd in hand');
});

test('the slots hold the most the plan can ask for at once', () => {
  // the worst frame: every fist a crash pair, the ward sinking (its three arcs), the clap meeting, a turn's spray
  const g = scene(5000, true, true); const n = gourdWaterPlan(g, 10.5, 10.8, 0, .3, 5000, false, 'full'); assert.equal(n, W.slots, `${n} of ${W.slots}`);
});

test('Storm Hands in Close View: each risen fist\'s crackle is written on that fist (its place and height); none without Storm Hands', () => {
  const n = gourdWaterPlan(scene(), 10.5, 10.8, 0, .3, 5000, false, 'full'); let crackles = 0;
  for (let i = 1; i < n; i++) { const k = GOURD_WATER_SLOTS[i]; if (k.kind !== 'waterCrackle') continue; crackles++; const f = GOURD_WATER_SLOTS[i - 1];
    assert.equal(f.kind, 'waterFist'); assert.equal(k.x, f.x); assert.equal(k.y, f.y); assert.equal(k.lift, f.lift); assert.ok(k.lift > .2, 'up on the fist, not on the floor (the second Echo\'s hand lands knuckles down, its centre ~.23 up)'); }
  assert.equal(crackles, G.pools.ripples + G.pools.extras, 'one on every risen fist');
  const m = gourdWaterPlan(scene(5000, false), 10.5, 10.8, 0, .3, 5000, false, 'full');
  assert.ok(!GOURD_WATER_SLOTS.slice(0, m).some((s) => s.kind.startsWith('waterCrackle')), 'no crackle without Storm Hands');
  const cf = fs.readFileSync(new URL('../src/cloudfront-view.ts', import.meta.url), 'utf8');
  assert.match(cf, /r\.on && !\(floor && r\.phase !== "run"\)/, 'Close View\'s floor keeps the crackle only on the running ripples');
});
