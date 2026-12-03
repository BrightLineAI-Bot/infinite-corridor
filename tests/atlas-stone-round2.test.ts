// The Atlas Stone, round 2 (Tim, 2026-12-03): the overhead throw and the one-handed push; hold to carry (a frost aura far
// below tapping); the stone's two rings and the third round her as an aura; the awakened volley of two; Titan's Hunger's
// lift, swell (an early release calls it off), blast centred on her and the rings' weave; the pulse passives on the moon,
// shard and rings, bounded; mashing uses up a return's perfect strike. Numbers: ATLAS.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ATLAS, ATLAS_VIEW, atlasItem, savedAtlas, restoreAtlas, hungerFull, perfectStacks, stoneHeight, carrying, atlasCarryLight, pulseProc, drawAtlasEffects } from '../src/atlas-stone.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const DT = .02, R = ATLAS.roll, T = ATLAS.throw, H = ATLAS.hunger;
const TILES = () => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false }));
function arena({ awake = false, echoes = 0, foes = [[2.5, 0]] as number[][], art = false, glyphs = null as any } = {}) {
  const s: any = freshSave(); s.seed = 'ATLAS-ROUND-2'; s.level = 15;
  s.equipment.primary = { ...atlasItem(s, 0), glyphs: glyphs || [...Array(echoes).fill('echo'), null, null, null].slice(0, 3), ...(awake ? { awakened: { resonance: 'wildfire', version: 1 } } : {}) };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = art ? ['field:titans-hunger'] : [];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: TILES() };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], unique: true }));
  const clock = { t: 1000 }; for (let i = 0; i < 3; i++) frame(g, clock); return { s, g, clock };
}
function frame(g: any, clock: any, held = false, mx = 0, my = 0) { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: mx, y: my }, consume: () => false, held: (k: string) => k === 'attack' && held }, clock.t); clock.t += DT * 1000; }
function idle(g: any, clock: any, n: number, held = false) { for (let i = 0; i < n; i++) frame(g, clock, held); }
const press = (g: any, clock: any) => g.atlasPress(clock.t, { x: 1, y: 0 });
const cx = (g: any) => g.player.x + .5, cy = (g: any) => g.player.y + .45;
const dist = (g: any) => Math.hypot(g.atlas.stone.x - cx(g), g.atlas.stone.y - cy(g));
function spy(g: any) { const log: any[] = []; const own = g.atlasBlow.bind(g); g.atlasBlow = (e: any, amount: number, now: number, kind: string, ...rest: any[]) => { log.push({ id: e.id, kind, amount, mode: g.atlas.stone.mode, t: now }); return own(e, amount, now, kind, ...rest); }; return log; }
function thrown(g: any, clock: any) { const d = press(g, clock); for (let i = 0; i < 40 && g.atlas.stone.mode === 'lift'; i++) frame(g, clock); return d; }
function ride(g: any, clock: any, lo: number, hi: number) { const S = g.atlas.stone; for (let i = 0; i < 400; i++) { if (S.mode === 'back' && dist(g) <= hi && dist(g) > lo) return dist(g); frame(g, clock); } throw new Error('never came home in range'); }
const art = (g: any) => g.player.attackVisual?.weaponKind === 'atlas-stone' ? g.player.attackVisual.weaponArt : null;
const hpLost = (g: any) => g.enemies.reduce((a: number, e: any) => a + (1e7 - e.hp), 0);

test('the throw from rest: it appears over her head, held `liftMs` with both arms up, then thrown ahead; it falls, lands with dust, bounces once and rolls', () => {
  const { g, clock } = arena({ foes: [] }); const S = g.atlas.stone, K = g.atlas;
  assert.equal(press(g, clock), 'launch'); assert.equal(S.mode, 'lift'); frame(g, clock);
  assert.ok(Math.abs(S.x - cx(g)) < 1e-9 && S.z > (T.height - ATLAS.stone.radius) * .8, `over her head (${S.z.toFixed(2)} tiles up)`); assert.equal(art(g), 'atlas-carry', 'both arms up under it');
  let n = 1; while (S.mode === 'lift' && n < 50) { frame(g, clock); n++; } assert.ok(Math.abs(n * DT - T.liftMs / 1000) <= DT + 1e-9, `held ${(n * DT).toFixed(2)} s`);
  assert.equal(S.mode, 'out'); assert.equal(art(g), 'atlas-throw', 'the throw'); assert.ok(Math.abs(Math.hypot(S.x - cx(g), S.y - cy(g)) - T.release - R.out * DT) < .3, 'from just ahead of her');
  assert.ok(K.flashes.some((f: any) => f.kind === 'throw' && f.life > 0), 'the rush of the throw');
  const heights: number[] = []; for (let i = 0; i < Math.ceil((T.air + T.bounce) / DT) + 2; i++) { heights.push(S.z); frame(g, clock); }
  assert.ok(heights[0] > heights[3] && heights[3] > 0, 'falling'); assert.equal(S.z, 0, 'on the floor'); assert.ok(heights.some((h, i) => i > 0 && h > heights[i - 1] + 1e-6), 'the one bounce');
  assert.ok(Math.max(...heights.slice(Math.ceil(T.air / DT) + 1)) <= T.bounceH + 1e-9);
  assert.ok(K.flashes.filter((f: any) => f.kind === 'dust').length >= 2, 'dust at the landing and the bounce');
  assert.equal(stoneHeight({ mode: 'out', air: 9 }), 0); assert.ok(Object.isFrozen(ATLAS.throw) && Object.isFrozen(ATLAS.push));
});

test('every launch as it comes home is a one-handed push; mashing: a press while it is still out of reach uses up that return\'s perfect strike', () => {
  const { g, clock } = arena({ foes: [] }); const S = g.atlas.stone, reach = g.atlasStrikeReach(clock.t);
  thrown(g, clock); frame(g, clock); press(g, clock); ride(g, clock, R.catch + .3, reach); const p0 = S.power;
  assert.equal(press(g, clock), 'perfect'); assert.equal(art(g), 'atlas-push', 'the palm strike'); assert.equal(perfectStacks(g), 1);
  assert.ok(g.atlas.flashes.some((f: any) => f.kind === 'perfect' && f.life > 0 && Math.hypot(f.dx, f.dy) > .9), 'the impulse, along the push');
  press(g, clock); ride(g, clock, reach + .05, reach + .6); assert.equal(press(g, clock), 'spent', 'out of reach: the return\'s strike used up'); assert.equal(press(g, clock), 'none', 'pressing on does nothing more');
  ride(g, clock, R.catch + .3, reach); assert.equal(press(g, clock), 'relaunch', 'in reach: an ordinary relaunch'); assert.equal(perfectStacks(g), 0, 'no stack, the stacks lost'); assert.ok(Math.abs(S.power - p0) < 1e-6, 'no buff');
  assert.equal(art(g), 'atlas-push', 'still the push'); assert.ok(g.atlas.flashes.some((f: any) => f.kind === 'push' && f.life > 0));
  press(g, clock); ride(g, clock, R.catch + .3, reach); assert.equal(press(g, clock), 'perfect', 'the next return: a strike again');
});

test('Echo 2: two rings ride the stone; the third rings her as an aura that strikes (Might, a normal hit\'s share) and ices every tick, feeding no hunger', () => {
  assert.equal(ATLAS.rings.count, 2);
  const { g, clock } = arena({ echoes: 2, art: true, foes: [[1, 0], [-1, .5], [0, 1.2], [3.5, 3]] }); const log = spy(g); let freeze = 0; const own = g.sweepFreezeHit.bind(g); g.sweepFreezeHit = (e: any, a: number) => { freeze++; return own(e, a); };
  const ticks = 6; idle(g, clock, Math.round(ticks * ATLAS.aura.tick / DT));
  const aura = log.filter((q) => q.kind === 'ring'); const by = (id: string) => aura.filter((q) => q.id === id).length;
  for (const id of ['foe-0', 'foe-1', 'foe-2']) assert.ok(Math.abs(by(id) - ticks) <= 1, `${id}: ${by(id)} aura blows in ${ticks} ticks`); assert.equal(by('foe-3'), 0, 'outside her aura');
  const want = g.atlasAuraPower(clock.t) * ATLAS.aura.share; assert.ok(aura.every((q) => Math.abs(q.amount - want) < 1e-6), 'a normal hit\'s share');
  assert.equal(freeze, aura.length, 'every aura blow touches the freeze'); assert.equal(g.atlas.hunger, 0, 'the aura feeds no hunger');
  const none = arena({ echoes: 1, foes: [[1, 0]] }); const L2 = spy(none.g); idle(none.g, none.clock, 60); assert.equal(L2.length, 0, 'one Echo: no aura');
});

test('pulses: the moon, the shard and every ring hit take the glyphs as Echo strikes and the on-hit Echoes, at most once a foe each `icd` and `perSecond` in all', () => {
  const { g, clock } = arena({ echoes: 0, foes: [[1, 0]] }); const e = g.enemies[0], P = ATLAS.pulse;
  g.atlas.budget = P.burst; assert.equal(pulseProc(g, e, clock.t), true); assert.equal(pulseProc(g, e, clock.t + 100), false, 'inside its icd'); assert.equal(pulseProc(g, e, clock.t + P.icd * 1000 + 1), true);
  const many = Array.from({ length: 30 }, (_, i) => ({ id: `x${i}` })); g.atlas.budget = P.burst; let n = 0; for (const q of many) if (pulseProc(g, q, clock.t)) n++; assert.equal(n, P.burst, 'the budget caps a burst');
  // the hit route: glyphHit with ctx.echo and landHit with a source that is not melee, only when the proc is let through
  const A = arena({ echoes: 2, foes: [[1, 0]] }); let lands = 0; const ownLand = A.g.landHit.bind(A.g); A.g.landHit = (q: any, a: number, now: number, s: any) => { if (s?.atlasRing) lands++; return ownLand(q, a, now, s); };
  const log = spy(A.g); idle(A.g, A.clock, Math.round(10 / DT)); const rings = log.filter((q) => q.kind === 'ring').length;
  assert.ok(rings > 0 && lands <= rings && lands > 0, `${lands} procs of ${rings} ring blows`);
  const src = readFileSync('src/game.ts', 'utf8'); assert.match(src, /if \(pulseProc\(this, e, now\)\) \{ glyphHit\(this\.glyphWorld\(now\), glyphs, e, dealt, \{ echo: true/, 'glyphs as Echo strikes, gated by pulseProc');
  // Volatile in the stone: the moon's burst throws a Volatile burst (glyphs.ts glyphWorld blast), widened by burst radius
  const V = arena({ echoes: 1, foes: [[2.2, 0]] }); let blasts: number[] = []; const world = V.g.glyphWorld.bind(V.g); V.g.glyphWorld = (now: number) => { const w = world(now); return { ...w, blast: (x: number, y: number, r: number, a: number, o: any) => { blasts.push(r); return w.blast(x, y, r, a, o); } }; };
  V.g.atlasVolatile = () => ({ on: true, comet: false }); thrown(V.g, V.clock); for (let i = 0; i < 60 && !blasts.length; i++) frame(V.g, V.clock);
  assert.ok(blasts.length >= 1 && Math.abs(blasts[0] - P.volatile.radius) < 1e-9, `a Volatile burst (${blasts})`);
  const W = arena({ echoes: 1, foes: [[2.2, 0]] }); W.g.atlasBurstScale = () => 1.5; thrown(W.g, W.clock); let f: any = null; for (let i = 0; i < 60 && !f; i++) { frame(W.g, W.clock); f = W.g.atlas.flashes.find((q: any) => q.kind === 'moon' && q.life > 0); }
  assert.ok(f && Math.abs(f.r - ATLAS.moon.blast.radius * 1.5) < 1e-9, 'Charged Air and armour burst radius widen the moon\'s burst');
});

test('hold to carry: held past the lift she carries it overhead, slower, a frost aura round her; let go, it is thrown where she aims; a tap throws at once', () => {
  const { g, clock } = arena({ foes: [] }); const S = g.atlas.stone;
  press(g, clock); idle(g, clock, Math.ceil(T.liftMs / 1000 / DT) + 2, true); assert.equal(S.mode, 'carry'); assert.ok(carrying(g)); assert.equal(art(g), 'atlas-carry', 'both arms up');
  assert.equal(press(g, clock), 'none', 'a press while carrying does nothing'); assert.equal(atlasCarryLight(g), ATLAS.carry.light, 'Close View: a lantern');
  idle(g, clock, 300, true); assert.equal(S.mode, 'carry', 'as long as it is held'); assert.ok(S.z > 0 && Number.isFinite(S.x)); assert.ok(art(g) === 'atlas-carry-held' || art(g) === 'atlas-carry', 'the pose held');
  const walk = (A: any, held: boolean) => { const x0 = A.g.player.x; for (let i = 0; i < 40; i++) frame(A.g, A.clock, held, 1, 0); return A.g.player.x - x0; };
  const free = arena({ foes: [] }); const d0 = walk(free, false), d1 = walk({ g, clock }, true); assert.ok(Math.abs(d1 / d0 - ATLAS.carry.move) < .05, `carrying, she walks at ${(d1 / d0).toFixed(2)} of her pace`);
  g.save.lastAim = { x: 0, y: 1 }; g.atlasAim = () => ({ x: 0, y: 1 }); frame(g, clock, false); assert.equal(S.mode, 'out', 'let go: thrown'); assert.ok(Math.abs(S.dy - 1) < 1e-9, 'where she aims as she lets go'); assert.equal(art(g), 'atlas-throw');
  assert.equal(atlasCarryLight(g), 1);
  const tap = arena({ foes: [] }); press(tap.g, tap.clock); frame(tap.g, tap.clock, true); idle(tap.g, tap.clock, Math.ceil(T.liftMs / 1000 / DT)); assert.equal(tap.g.atlas.stone.mode, 'out', 'a tap: thrown when the lift ends, never carried');
});

test('the carry\'s frost aura ices (the Great Sweep\'s freeze) and stays far below plain tapping: at most a quarter of its single-target damage', () => {
  const secs = 60, near = [[1, 0]];
  const C = arena({ foes: near }); let freeze = 0; const own = C.g.sweepFreezeHit.bind(C.g); C.g.sweepFreezeHit = (e: any, a: number) => { freeze++; assert.equal(a, ATLAS.carry.freeze); return own(e, a); };
  press(C.g, C.clock); for (let i = 0; i < secs / DT; i++) frame(C.g, C.clock, true); assert.equal(C.g.atlas.stone.mode, 'carry'); const carry = hpLost(C.g);
  assert.ok(Math.abs(freeze - secs / ATLAS.carry.tick) <= 2, `a freeze touch each tick (${freeze})`);
  const P = arena({ foes: near }); for (let i = 0; i < secs / DT; i++) { if (i % 5 === 0) press(P.g, P.clock); frame(P.g, P.clock); } const tap = hpLost(P.g);
  const k = carry / tap; assert.ok(carry > 0 && k <= .25, `carry ${(carry / secs).toFixed(1)}/s vs tapping ${(tap / secs).toFixed(1)}/s: ${(k * 100).toFixed(1)}%`);
});

test('the carry and the rest: a dodge or a knockdown sets it down at her side; putting the stone away sets it down; a full hunger\'s hold consumes, never carries', () => {
  const A = arena({ foes: [] }); press(A.g, A.clock); idle(A.g, A.clock, 14, true); assert.equal(A.g.atlas.stone.mode, 'carry');
  A.g.player.dodgeUntil = A.clock.t + 200; frame(A.g, A.clock, true); assert.equal(A.g.atlas.stone.mode, 'follow', 'a dodge sets it down'); assert.ok(A.g.atlas.flashes.some((f: any) => f.kind === 'lift' && f.life > 0), 'with dust');
  assert.ok(Math.hypot(A.g.atlas.stone.x - cx(A.g), A.g.atlas.stone.y - cy(A.g)) < ATLAS.stone.gap + .1, 'beside her'); assert.equal(press(A.g, A.clock), 'none', 'a moment before it can be thrown again');
  idle(A.g, A.clock, Math.ceil(ATLAS.carry.dropMs / 1000 / DT) + 12); assert.equal(press(A.g, A.clock), 'launch');
  const B = arena({ foes: [] }); press(B.g, B.clock); idle(B.g, B.clock, 14, true); B.g.player.stunnedUntil = B.clock.t + 400; frame(B.g, B.clock, true); assert.equal(B.g.atlas.stone.mode, 'follow', 'a knockdown sets it down');
  const D = arena({ foes: [] }); press(D.g, D.clock); idle(D.g, D.clock, 14, true); D.s.equipment.primary = null; frame(D.g, D.clock, true); assert.ok(!carrying(D.g), 'put away: set down');
  const E = arena({ art: true, foes: [[3, 0]] }); E.g.atlas.hunger = H.need; idle(E.g, E.clock, 2); press(E.g, E.clock); let carried = false; for (let i = 0; i < 20 && !E.g.atlas.consume.on; i++) { frame(E.g, E.clock, true); carried ||= carrying(E.g); }
  assert.equal(carried, false, 'never carried'); assert.equal(E.g.atlas.consume.on, true, 'the hold consumes it');
});

test('Titan\'s Hunger: held full, the stone is lifted and swells for `windup`; let go early and it is called off (the hunger kept); held on, the blast bursts centred on her', () => {
  assert.ok(H.windup >= .4 && H.windup <= .6);
  const A = arena({ art: true, foes: [[1.6, 0], [-1.4, .6], [0, -1.8], [6, 0]] }); A.g.atlas.hunger = H.need; idle(A.g, A.clock, 2); const log = spy(A.g);
  press(A.g, A.clock); for (let i = 0; i < 20 && !A.g.atlas.consume.on; i++) frame(A.g, A.clock, true); assert.ok(A.g.atlas.consume.on); assert.equal(art(A.g), 'atlas-hoist');
  assert.ok(atlasCarryLight(A.g) > 1, 'the swell lights the way');
  idle(A.g, A.clock, 5, true); assert.ok(!A.g.atlas.consume.nuked); frame(A.g, A.clock, false); assert.equal(A.g.atlas.consume.on, false, 'let go: called off');
  assert.ok(hungerFull(A.g), 'the hunger stays full'); assert.equal(A.g.atlas.stone.mode, 'follow', 'set down at her side'); assert.equal(log.filter((q) => q.kind === 'nuke').length, 0, 'no blast');
  idle(A.g, A.clock, 30); assert.ok(A.g.weaponArts.armed, 're-armed');
  // held through: the blast after `windup`, round her where she stands (she walked on during the swell)
  press(A.g, A.clock); let n = 0; for (let i = 0; i < 30 && !A.g.atlas.consume.on; i++) frame(A.g, A.clock, true); const t0 = A.g.atlas.consume.t;
  while (!A.g.atlas.consume.nuked && n++ < 60) frame(A.g, A.clock, true, 0, 0);
  assert.ok(Math.abs(A.g.atlas.consume.t - H.windup) < DT + 1e-9, `the blast at ${A.g.atlas.consume.t.toFixed(2)} s (from ${t0.toFixed(2)})`);
  const nuke = A.g.atlas.flashes.find((f: any) => f.kind === 'nuke' && f.life > 0); assert.ok(nuke && Math.abs(nuke.x - cx(A.g)) < 1e-9 && Math.abs(nuke.y - cy(A.g)) < 1e-9, 'centred on her');
  const hit = new Set(log.filter((q) => q.kind === 'nuke').map((q) => q.id)); assert.deepEqual([...hit].sort(), ['foe-0', 'foe-1', 'foe-2'], 'every foe within its radius round her, none beyond'); assert.equal(art(A.g), 'atlas-blast');
});

test('the weave: from the blast three rings turn round her as an interlocking armillary, striking (ice) every tick for `seconds`; then everything re-forms', () => {
  const W = H.weave; assert.equal(W.rings, 3); assert.ok(W.seconds > W.tick * 3);
  const { g, clock } = arena({ art: true, echoes: 2, foes: [[1.5, 0], [0, 2], [W.radius + 1.5, 0]] }); g.atlas.hunger = H.need; idle(g, clock, 2); const log = spy(g);
  press(g, clock); while (!g.atlas.consume.nuked) frame(g, clock, true); const t0 = clock.t; while (g.atlas.consume.on) frame(g, clock);
  const weave = log.filter((q) => q.kind === 'ring' && q.mode === 'gone'); const by = (id: string) => weave.filter((q) => q.id === id);
  const ticks = Math.round(W.seconds / W.tick); for (const id of ['foe-0', 'foe-1']) assert.ok(Math.abs(by(id).length - ticks) <= 1, `${id}: ${by(id).length} weave blows`); assert.equal(by('foe-2').length, 0, 'beyond its reach');
  assert.ok(by('foe-0').every((q) => q.t - t0 <= W.seconds * 1000 + DT * 1000), 'only for its seconds');
  assert.equal(g.atlas.stone.mode, 'follow', 're-formed'); assert.equal(g.atlas.rings.cool, 0); assert.equal(g.atlas.moon.on, true);
  // Close View: three tipped rings, a third of a turn apart
  const B = arena({ art: true, echoes: 2, foes: [[1.5, 0]] }); B.g.atlas.hunger = H.need; idle(B.g, B.clock, 2); press(B.g, B.clock); while (!B.g.atlas.consume.nuked) frame(B.g, B.clock, true); idle(B.g, B.clock, 10);
  const took: any[] = []; const floor = { captureActor: (v: any) => { took.push({ ...v.pres }); return true; } }; const noop = () => {}; const ctx: any = new Proxy({}, { get: (t: any, k) => (k in t ? t[k] : noop), set: (t: any, k, v) => { t[k] = v; return true; } });
  drawAtlasEffects(ctx, B.g, (p: any) => [p.x * 40, p.y * 40], 40, 1, floor); const rings = took.filter((q) => q.kind === 'atlasWeave'); assert.equal(rings.length, 3);
  for (let i = 1; i < 3; i++) assert.ok(Math.abs(((rings[i].yaw - rings[0].yaw) % (Math.PI * 2)) - i * Math.PI * 2 / 3) < 1e-9, 'yawed a third of a turn apart');
  assert.ok(ATLAS_VIEW.close.weaveLift > 0);
});

test('exact resume mid-carry and mid-swell: the carry, its aura tick and the swell come back and play on identically', () => {
  const resume = (A: any, held: boolean) => {
    const raw = serializeSave(A.g.exportSnapshot(A.clock.t)), s2: any = deserializeSave(raw);
    const B: any = new Game(s2, A.clock.t); B.map = A.g.map; B.area = A.g.area; B.enemies = A.g.enemies.map((e: any) => ({ ...e })); Object.assign(B.player, { x: A.g.player.x, y: A.g.player.y, hp: A.g.player.hp, invulnerableUntil: 1e15 });
    restoreAtlas(B, s2.session.playerRuntime.atlasStone, A.clock.t); B.atlas.lx = A.g.atlas.lx; B.atlas.ly = A.g.atlas.ly; assert.deepEqual(savedAtlas(B, A.clock.t), savedAtlas(A.g, A.clock.t));
    const cb = { t: A.clock.t }; for (let i = 0; i < 80; i++) { frame(A.g, A.clock, held); frame(B, cb, held); }
    assert.deepEqual(B.enemies.map((e: any) => Math.round(e.hp)), A.g.enemies.map((e: any) => Math.round(e.hp))); assert.deepEqual(savedAtlas(B, cb.t), savedAtlas(A.g, A.clock.t)); return B;
  };
  { const A = arena({ foes: [[1, 0], [-.8, .4]] }); press(A.g, A.clock); idle(A.g, A.clock, 23, true); assert.equal(A.g.atlas.stone.mode, 'carry'); const B = resume(A, true); assert.equal(B.atlas.stone.mode, 'carry', 'still carried'); assert.ok(carrying(B)); }
  { const A = arena({ art: true, foes: [[1.5, 0]] }); A.g.atlas.hunger = H.need; idle(A.g, A.clock, 2); press(A.g, A.clock); for (let i = 0; i < 20 && !A.g.atlas.consume.on; i++) frame(A.g, A.clock, true); frame(A.g, A.clock, true); assert.ok(A.g.atlas.consume.on && !A.g.atlas.consume.nuked, 'mid-swell'); const B = resume(A, true); assert.ok(B.atlas.consume.on || B.atlas.stone.mode === 'follow'); }
});

test('bounded with every round-2 part on: carried, swelled, woven and mashed every frame for 60 s; fixed pools, no NaN', () => {
  const { g, clock } = arena({ art: true, echoes: 2, awake: true, foes: [[1, 0], [2.5, 1], [-2, -1], [0, 2], [3, -2]] });
  g.atlasVolatile = () => ({ on: true, comet: true }); g.atlasBurstScale = () => 2;
  const pools = () => [g.atlas.shards.length, g.atlas.flying.length, g.atlas.meteors.length, g.atlas.flashes.length, g.atlas.weave.length]; const size = pools();
  for (let i = 0; i < 60 / DT; i++) { press(g, clock); if (i % 400 === 0) g.atlas.hunger = H.need; frame(g, clock, (i % 200) < 120, Math.sin(i / 30), Math.cos(i / 40)); for (const e of g.enemies) e.hp = 1e7;
    const S = g.atlas.stone; assert.ok([S.x, S.y, S.z, g.atlas.budget, g.atlas.aura.t, g.atlas.carryT].every(Number.isFinite), `finite at ${i}`); assert.ok(g.atlas.budget <= ATLAS.pulse.burst + 1e-9); }
  assert.deepEqual(pools(), size);
});
