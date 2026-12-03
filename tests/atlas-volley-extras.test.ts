// The Atlas Stone's awakened volley, follow-up (Tim, 2026-12-03): "it'll still maintain the original ring structure... they'll
// just be two extra rings that fly off in two different directions... they'll get larger as they get farther away from the
// Wayfarer, and then they'll eventually dissipate." The stone keeps its own pair (widening out, narrowing home) and her aura
// ring; each launch throws two EXTRA rings that grow with their distance from her, strike as rings (Might, ice, the pulse gate)
// and dissipate at the end of their flight, never coming back. Close View draws them as solid bands. Numbers: ATLAS.volley.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS, ATLAS_VIEW, atlasItem, volleyRadius, savedAtlas, restoreAtlas, drawAtlasEffects, liveAtlas } from '../src/atlas-stone.ts';
import { ATLAS_MODELS, ATLAS_TRIANGLES, ATLAS_COLOURS, CLOSE_VIEW_EFFECT_MODELS } from '../src/close-view-companion-models.ts';
import { MESH_FLOATS } from '../src/close-view-mesh.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';

const DT = .02, V = ATLAS.volley;
function arena({ echoes = 2, awake = true, foes = [[2.5, 0]] as number[][] } = {}) {
  const s: any = freshSave(); s.seed = 'ATLAS-EXTRAS'; s.level = 15;
  s.equipment.primary = { ...atlasItem(s, 0), glyphs: [...Array(echoes).fill('echo'), null, null, null].slice(0, 3), ...(awake ? { awakened: { resonance: 'wildfire', version: 1 } } : {}) };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = [];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], unique: true }));
  const clock = { t: 1000 }; idle(g, clock, 3); return { s, g, clock };
}
function frame(g: any, clock: any, held = false) { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: (k: string) => k === 'attack' && held }, clock.t); clock.t += DT * 1000; }
function idle(g: any, clock: any, n: number) { for (let i = 0; i < n; i++) frame(g, clock); }
const send = (g: any, clock: any) => { const d = g.atlasPress(clock.t, { x: 1, y: 0 }); if (d === 'launch') for (let i = 0; i < 40 && g.atlas.stone.mode === 'lift'; i++) frame(g, clock); return d; };
const cx = (g: any) => g.player.x + .5, cy = (g: any) => g.player.y + .45;
const flying = (g: any) => g.atlas.flying.filter((q: any) => q.on);
function spy(g: any) { const log: any[] = []; const own = g.atlasBlow.bind(g); g.atlasBlow = (e: any, amount: number, now: number, kind: string, ...rest: any[]) => { log.push({ id: e.id, kind, amount, extra: flying(g).length }); return own(e, amount, now, kind, ...rest); }; return log; }

test('the extras: two more rings each launch; the stone keeps its pair (still widening and striking) while they fly', () => {
  assert.ok(Object.isFrozen(V) && Object.isFrozen(V.grow), 'one frozen table'); assert.equal(V.count, 2); assert.ok(!('reform' in V), 'nothing re-forms: the stone never gave its rings up');
  const { g, clock } = arena({ foes: [[2, 0]] }); const log = spy(g);
  assert.equal(send(g, clock), 'launch'); assert.equal(flying(g).length, 2, 'two extra rings'); assert.equal(g.atlas.rings.cool, 0, 'the stone keeps its rings');
  let widest = 0; for (let i = 0; i < 12; i++) { frame(g, clock); widest = Math.max(widest, g.atlas.rings.r); }
  assert.ok(widest > ATLAS.rings.rest + .2, `the stone's pair widens with distance as ever (${widest.toFixed(2)})`);
  const pairHits = log.filter((q) => q.kind === 'ring' && q.extra > 0); assert.ok(pairHits.length >= 2, 'ring blows land while the extras fly (the pair and the extras both)');
});

test('each extra ring grows with its distance from her, never shrinks, flies its range, then dissipates and is gone', () => {
  assert.equal(volleyRadius(0), V.grow.rest); assert.ok(Math.abs(volleyRadius(V.range) - V.grow.max) < 1e-9); assert.equal(volleyRadius(99), V.grow.max); assert.equal(volleyRadius(NaN), V.grow.rest);
  const { g, clock } = arena({ foes: [] }); send(g, clock); const rings = flying(g); const last = rings.map((q: any) => q.r); let faded = false, maxR = 0;
  for (let i = 0; i < 80 && flying(g).length; i++) {
    frame(g, clock);
    rings.forEach((q: any, k: number) => { if (!q.on) return; assert.ok(q.r >= last[k] - 1e-9, 'never shrinking'); last[k] = q.r; maxR = Math.max(maxR, q.r);
      if (q.fade > 0) faded = true; else assert.ok(q.r <= volleyRadius(Math.hypot(q.x - cx(g), q.y - cy(g))) + 1e-6, 'its radius follows its distance from her'); });
  }
  assert.ok(faded, 'it dissipated (faded) before it went'); assert.equal(flying(g).length, 0, 'gone; it never comes back');
  assert.ok(maxR > V.grow.max * .9 && maxR <= V.grow.max * 1.15 + 1e-9, `grown to about ${V.grow.max} tiles (${maxR.toFixed(2)})`);
});

test('the extras strike as rings: Might, ice, once a foe, at most `pierce`; no blows while dissipating; through the pulse gate', () => {
  const foes = [[1.5, 1.2], [2.5, 1.8], [3.5, 2.2], [1.5, -1.2], [2.5, -1.8], [3.5, -2.2], [4.5, 2.6], [4.5, -2.6]];
  const { g, clock } = arena({ echoes: 0, foes }); const log = spy(g); let freezes = 0; const ownF = g.sweepFreezeHit.bind(g); g.sweepFreezeHit = (e: any, k: number) => { freezes++; return ownF(e, k); };
  let lands = 0; const ownLand = g.landHit.bind(g); g.landHit = (q: any, a: number, now: number, s: any) => { if (s?.atlasRing) lands++; return ownLand(q, a, now, s); };
  g.atlas.budget = 0; send(g, clock); const q0 = flying(g)[0], power = q0.power; assert.ok(Math.abs(power - g.atlas.stone.power * V.share) < 1e-6, 'share of the launch (Might), no Echo 2 bonus');
  let fadeBlows = 0; const seenN = new Map<any, number>(), maxN = new Map<any, number>(); for (let i = 0; i < 80 && flying(g).length; i++) { g.atlas.budget = 0; frame(g, clock); for (const q of flying(g)) { if (q.fade > 0 && seenN.has(q)) fadeBlows += q.n - seenN.get(q)!; if (q.fade > 0) seenN.set(q, q.n); maxN.set(q, Math.max(maxN.get(q) || 0, q.n)); } }
  const ring = log.filter((q) => q.kind === 'ring'); const extraHits = [...maxN.values()].reduce((a, n) => a + n, 0); assert.ok(extraHits >= 4 && ring.length >= extraHits, `the extras strike foes off the aim line (${extraHits})`);
  for (const n of maxN.values()) assert.ok(n <= V.pierce, 'at most `pierce` a ring');
  assert.equal(fadeBlows, 0, 'a dissipating ring strikes nothing'); assert.ok(freezes >= ring.length, 'ice: every ring blow touches the freeze meter');
  assert.equal(lands, 0, 'no budget: the damage lands without procs (the pulse gate)');
  const B = arena({ echoes: 0, foes }); let procs = 0; const own2 = B.g.landHit.bind(B.g); B.g.landHit = (q: any, a: number, now: number, s: any) => { if (s?.atlasRing) procs++; return own2(q, a, now, s); }; send(B.g, B.clock); idle(B.g, B.clock, 60);
  assert.ok(procs > 0 && procs <= ATLAS.pulse.burst + ATLAS.pulse.perSecond * 2, `with a budget they proc, bounded (${procs})`);
});

test('Close View: the extras are solid lit bands (never alpha), thinning through two finer bands as they dissipate; Standard View draws them with no NaN', () => {
  const colourOf = (m: Float32Array, v: number) => { const o = v * MESH_FLOATS + 6; return (Math.round(m[o] * 255) << 16) | (Math.round(m[o + 1] * 255) << 8) | Math.round(m[o + 2] * 255); };
  const width = (k: string) => { const m = (ATLAS_MODELS as any)[k][0].mesh, r: number[] = []; for (let v = 0; v < m.length / MESH_FLOATS; v++) r.push(Math.hypot(m[v * MESH_FLOATS], m[v * MESH_FLOATS + 1], m[v * MESH_FLOATS + 2])); return Math.max(...r) - Math.min(...r); };
  for (const k of ATLAS_VIEW.fly.thin) { const n = (ATLAS_TRIANGLES as any)[k]; assert.ok(CLOSE_VIEW_EFFECT_MODELS[k] && n >= 200 && n <= 256, `${k}: ${n}`); const p = (ATLAS_MODELS as any)[k][0]; assert.equal(p.lit, true);
    const cs = new Set<number>(); for (let v = 0; v < p.mesh.length / MESH_FLOATS; v++) cs.add(colourOf(p.mesh, v)); for (const c of [ATLAS_COLOURS.ringDeep, ATLAS_COLOURS.ice, ATLAS_COLOURS.ringCore, ATLAS_COLOURS.ring]) assert.ok(cs.has(c), `${k} banded`); }
  const [a, b, c] = ATLAS_VIEW.fly.thin.map(width); assert.ok(a > b && b > c && c > 0, 'each dissipating band finer than the last');
  assert.ok(width('atlasRing') < width('atlasRings'), 'finer than the stone\'s pair in proportion (it grows to about two tiles)');
  const { g, clock } = arena({ foes: [] }); send(g, clock); idle(g, clock, 8);
  const took: any[] = []; const floor = { captureActor: (v: any) => { took.push({ ...v.pres, solid: v.solid }); return true; } }; const noop = () => {}; let nan = 0;
  const ctx: any = new Proxy({}, { get: (o: any, k) => (k in o ? o[k] : (...args: any[]) => { for (const x of args) if (typeof x === 'number' && !Number.isFinite(x)) nan++; }), set: (o: any, k, v) => { o[k] = v; return true; } });
  drawAtlasEffects(ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 1, floor);
  const ex = took.filter((q) => ATLAS_VIEW.fly.thin.includes(q.kind)); assert.equal(ex.length, 2, 'both extras lifted'); assert.ok(ex.every((q) => q.solid === true && q.alpha === 1), 'solid, full opacity');
  const fl = flying(g); assert.deepEqual(ex.map((q) => q.scale).sort(), fl.map((q: any) => q.r).sort(), 'drawn at the ring\'s own radius');
  assert.ok(took.some((q) => q.kind === 'atlasRings') && took.some((q) => q.kind === 'atlasRingsB'), 'the stone\'s pair still drawn');
  for (let i = 0; i < 80 && !flying(g).some((q: any) => q.fade > 0 && q.fade < V.fade * .5); i++) frame(g, clock);
  took.length = 0; drawAtlasEffects(ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 1, floor);
  assert.ok(took.some((q) => q.kind === 'atlasRingThin' || q.kind === 'atlasRingFaint'), `dissipating: a finer band (${took.map((q) => q.kind)})`); assert.ok(took.every((q) => q.alpha === 1));
  drawAtlasEffects(ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 1); g.presentation = { reduceMotion: true }; drawAtlasEffects(ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 1); noop(); assert.equal(nan, 0, 'Standard View: no NaN');
});

test('exact resume mid-flight and mid-fade: the extras come back with their radius and fade, and play on identically', () => {
  const run = (cut: number) => { const { g, clock } = arena({ foes: [[2, 1.5], [3, -1.8]] }); send(g, clock); idle(g, clock, cut);
    const rec = JSON.parse(JSON.stringify(savedAtlas(g, clock.t))); assert.ok(rec.flying.every((q: any) => Number.isFinite(q.r) && Number.isFinite(q.fade)));
    const twin = arena({ foes: [[2, 1.5], [3, -1.8]] }); Object.assign(twin.g.player, { x: g.player.x, y: g.player.y }); twin.clock.t = clock.t; for (const [i, e] of g.enemies.entries()) twin.g.enemies[i].hp = e.hp;
    restoreAtlas(twin.g, rec, twin.clock.t); const a = flying(g).map((q: any) => [q.x, q.y, q.r, q.fade].map((v) => v.toFixed(5)).join()); const b = flying(twin.g).map((q: any) => [q.x, q.y, q.r, q.fade].map((v) => v.toFixed(5)).join());
    assert.deepEqual(b, a, `restored at ${cut}`); idle(g, clock, 30); idle(twin.g, twin.clock, 30); assert.deepEqual(twin.g.enemies.map((e: any) => Math.round(e.hp)), g.enemies.map((e: any) => Math.round(e.hp)), 'the same blows after'); };
  run(6); run(27);
  const { g } = arena(); restoreAtlas(g, { v: 1, where: g.atlas.where, flying: [{ x: 1, y: 1, dx: 1, dy: 0, left: 2, life: 1, power: 5, spin: 0, hits: [] }] }); assert.equal(flying(g)[0].r, V.grow.rest, 'an older record without a radius starts small'); assert.equal(flying(g)[0].fade, 0);
});

test('bounded: awakened with Echo 2, pressed every frame for 60 s; fixed pools, no NaN, no runaway rings', () => {
  const { g, clock } = arena({ foes: [[1, 0], [2.5, 1], [-2, -1], [0, 2], [3, -2]] }); const size = g.atlas.flying.length; let peak = 0;
  assert.equal(size, ATLAS.pools.rings);
  for (let i = 0; i < 60 / DT; i++) { g.atlasPress(clock.t, { x: Math.cos(i * .07), y: Math.sin(i * .07) }); frame(g, clock, i % 90 < 30);
    peak = Math.max(peak, liveAtlas(g).rings); for (const q of g.atlas.flying) if (q.on) assert.ok([q.x, q.y, q.r, q.fade, q.power].every(Number.isFinite), `finite at ${i}`); }
  assert.equal(g.atlas.flying.length, size, 'the pool never grows'); assert.ok(peak <= ATLAS.pools.rings && peak >= 2);
  assert.ok(g.enemies.every((e: any) => Number.isFinite(e.hp)));
});
