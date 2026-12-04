// The Cloudfront's Echo pulse (Tim, 2026-12-04; cloudfront.ts CLOUDFRONT.echoPulse, splitTo, echoPulse; game.ts cloudEchoes;
// cloudfront-view.ts the "pulse" burst and cloudfrontPulse). With Echo glyphs in the tool the clouds pulse when they split: one
// Echo, the cloud that splits on the first split (1 -> 3); two, also every cloud there already on the second (3 -> 6). A pulse is
// a ring of lightning round the cloud that strikes foes within a small radius through cloudBlow. No Echo, no pulse; the pop at six
// is the same in every case.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLOUDFRONT, cloudItem, cloudPress, tickCloudfront, cloudsLive, cloudState, liveCloudfront } from '../src/cloudfront.ts';
import { drawCloudfront, CLOUD_MODELS, CLOUD_TRIANGLES } from '../src/cloudfront-view.ts';
import { CLOSE_VIEW_EFFECT_MODELS } from '../src/close-view-companion-models.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';

const DT = .02, E = CLOUDFRONT.echoPulse, S = CLOUDFRONT.split;
// A stub game (the hooks cloudfront.ts calls) with `echoes` Echo glyphs; foes that never act. Her centre is (10.5, 10.45).
function stub(echoes: number, foes = [[0, 0], [.4, .3], [3, 0]] as number[][]) {
  const save: any = { level: 15, equipment: { secondary: { ...cloudItem({ level: 15 }), glyphs: [...Array(echoes).fill('echo'), null, null, null].slice(0, 3) } }, lastAim: { x: 1, y: 0 } };
  const blows: any[] = [];
  const g: any = { save, player: { x: 10, y: 10, hp: 100 }, presentation: {}, lock: null,
    enemies: foes.map(([x, y], i) => ({ id: `foe-${i}`, x: 10 + x, y: 10 + y, hp: 1e9, maxHp: 1e9, bodyRadius: .38 })),
    orreryWhere: () => 'dungeon:test', cloudPower: () => 10, toolCooldownScale: () => 1, reachLock() { return this.lock; }, artOpen: () => true,
    cloudEchoes: () => echoes,
    cloudBlow(e: any, amount: number, now: number, stun: number) { blows.push({ id: e.id, amount, now, stun }); return amount; } };
  return { g, blows, clock: { t: 1000 } };
}
const tick = (g: any, clock: any, n = 1) => { for (let i = 0; i < n; i++) { tickCloudfront(g, DT, clock.t); clock.t += DT * 1000; } };
const pulsesNow = (g: any) => g.cloudfront.bursts.filter((b: any) => b.life > 0 && b.kind === 'pulse').length;
// Press through a full cycle (split, split, pop), the cooldown waited out between; the pulses each press made.
function cycle(echoes: number) {
  const { g, blows, clock } = stub(echoes); tick(g, clock, 5); const out: any = { counts: [], live: [], pulseBlows: [] };
  for (const want of ['split', 'split', 'pop']) {
    const before = g.cloudfront.pulses, b0 = blows.length; const did = cloudPress(g, clock.t, { x: 1, y: 0 });
    assert.equal(did, want); out.counts.push(g.cloudfront.pulses - before); out.live.push(pulsesNow(g));
    out.pulseBlows.push(blows.slice(b0).filter((b) => Math.abs(b.amount - 10 * E.share) < 1e-9).length);
    tick(g, clock, Math.ceil((S.cooldown + .05) / DT));
  }
  return { ...out, g, blows };
}

test('the Echo pulse table is frozen data and modest', () => {
  assert.ok(Object.isFrozen(E));
  for (const k of ['first', 'second', 'radius', 'share', 'stun', 'life', 'ring']) assert.ok(Number.isFinite(E[k]) && E[k] > 0, k);
  assert.equal(E.first, 1); assert.equal(E.second, 2);
  assert.ok(E.radius <= CLOUDFRONT.pop.radius, 'a pulse reaches no farther than a pop');
  assert.ok(E.share < CLOUDFRONT.pop.share * CLOUDFRONT.split.steps[1], 'four pulses a cycle (two Echo) stay well under a full pop of five clouds');
});

test('no Echo glyph: no pulse on either split; one: the splitting cloud pulses on the first; two: also all three on the second', () => {
  const none = cycle(0), one = cycle(1), two = cycle(2), three = cycle(3);
  assert.deepEqual(none.counts, [0, 0, 0]); assert.deepEqual(none.live, [0, 0, 0]);
  assert.deepEqual(one.counts, [1, 0, 0]); assert.deepEqual(one.live, [1, 0, 0]);
  assert.deepEqual(two.counts, [1, 3, 0]); assert.deepEqual(two.live, [1, 3, 0]);
  assert.deepEqual(three.counts, [1, 3, 0], 'a third Echo adds nothing');
  // the foes at her side are within the pulse of the clouds over her: struck through cloudBlow at E.share, with E.stun
  assert.ok(one.pulseBlows[0] >= 1 && two.pulseBlows[1] >= 1, JSON.stringify(two.pulseBlows));
  assert.ok(two.blows.some((b: any) => b.stun === E.stun));
  assert.equal(none.pulseBlows[0] + none.pulseBlows[1], 0);
});

test('the pop at six is the same with 0, 1 or 2 Echo glyphs', () => {
  const pops = [0, 1, 2].map((n) => {
    const { g, blows, clock } = stub(n); tick(g, clock, 5);
    cloudPress(g, clock.t, { x: 1, y: 0 }); tick(g, clock, Math.ceil((S.cooldown + .05) / DT));
    cloudPress(g, clock.t, { x: 1, y: 0 }); tick(g, clock, Math.ceil((S.cooldown + .05) / DT));
    const n0 = blows.length, p0 = g.cloudfront.pulses; assert.equal(cloudsLive(g), 6);
    assert.equal(cloudPress(g, clock.t, { x: 1, y: 0 }), 'pop');
    const popBlows = blows.slice(n0).map((b) => [b.id, +b.amount.toFixed(6), b.stun]).sort((a: any, b: any) => (a[0] + a[1]).localeCompare(b[0] + b[1]));
    return { pulses: g.cloudfront.pulses - p0, popBlows, bursts: g.cloudfront.bursts.filter((b: any) => b.life > 0 && b.kind === 'pop').length, left: cloudsLive(g) };
  });
  assert.equal(pops[0].left, 1);
  for (const p of pops) { assert.equal(p.pulses, 0); assert.equal(p.bursts, 5); assert.equal(p.left, 1); }
  // the clouds hunt the same foes in every case (the pulse is only a blow), so the pop's blows are the same
  assert.deepEqual(pops[1].popBlows.map((b: any) => b[1]), pops[0].popBlows.map((b: any) => b[1]));
  assert.deepEqual(pops[2].popBlows.map((b: any) => b[1]), pops[0].popBlows.map((b: any) => b[1]));
});

test('a refused press pulses nothing; a pulse reaches only foes within its radius', () => {
  const { g, clock } = stub(2); tick(g, clock, 5);
  cloudPress(g, clock.t, { x: 1, y: 0 }); const p = g.cloudfront.pulses; tick(g, clock, 2);
  assert.equal(cloudPress(g, clock.t, { x: 1, y: 0 }), '', 'on cooldown'); assert.equal(g.cloudfront.pulses, p);
  const far = stub(1, [[4.5, 0]]); tick(far.g, far.clock, 1); far.g.cloudfront.clouds[0].mode = 'home';
  const o = far.g.cloudfront.clouds[0]; o.x = 10.5; o.y = 10.45; const n0 = far.blows.length;
  cloudPress(far.g, far.clock.t, { x: 1, y: 0 });
  assert.equal(far.blows.slice(n0).filter((b) => Math.abs(b.amount - 10 * E.share) < 1e-9).length, 0, 'a foe 4.5 tiles off is out of reach');
});

test('pulses ride the pooled bursts: 60 s of presses with cooldowns wiped stays bounded and finite', () => {
  const { g, blows, clock } = stub(2, [[0, 0], [1, 1], [-1, .5], [2, -1], [3, 2]]);
  for (let i = 0; i < 3000; i++) { const K = cloudState(g); K.readyAt = 0; K.popAt = 0; cloudPress(g, clock.t, { x: 1, y: 0 }); tick(g, clock); }
  const L = liveCloudfront(g); assert.ok(L.bursts <= CLOUDFRONT.pools.bursts && L.clouds <= CLOUDFRONT.pools.clouds);
  assert.equal(g.cloudfront.bursts.length, CLOUDFRONT.pools.bursts);
  assert.ok(g.cloudfront.pulses > 1000, String(g.cloudfront.pulses));
  for (const b of blows) assert.ok(Number.isFinite(b.amount) && b.amount >= 0);
  for (const b of g.cloudfront.bursts) assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.z) && Number.isFinite(b.life));
});

test('the pulse is drawn: Standard View a ring of lightning round the cloud; Close View has its own lit model', () => {
  assert.ok(CLOUD_MODELS.cloudfrontPulse && CLOSE_VIEW_EFFECT_MODELS.cloudfrontPulse, 'registered as a Close View effect');
  assert.ok(CLOUD_TRIANGLES.cloudfrontPulse > 0 && CLOUD_TRIANGLES.cloudfrontPulse <= 256, String(CLOUD_TRIANGLES.cloudfrontPulse));
  const { g, clock } = stub(1); tick(g, clock, 5); cloudPress(g, clock.t, { x: 1, y: 0 }); assert.equal(pulsesNow(g), 1);
  let strokes = 0, ellipses = 0; const ctx: any = new Proxy({}, { get: (_t, k) => k === 'stroke' ? () => { strokes++; } : k === 'ellipse' ? () => { ellipses++; } : typeof k === 'string' && /^[a-z]/.test(k) && !['globalAlpha', 'fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin'].includes(k) ? () => {} : undefined, set: () => true });
  const toScreen = (p: any) => [p.x * 32, p.y * 32];
  drawCloudfront(ctx, g, toScreen, 32, 1); const withPulse = strokes;
  for (const b of g.cloudfront.bursts) if (b.kind === 'pulse') b.life = 0;
  strokes = 0; drawCloudfront(ctx, g, toScreen, 32, 1);
  assert.ok(withPulse >= strokes + 6, `${withPulse} vs ${strokes}: the ring's strokes`);
});

test('the game reads the Echo glyphs socketed in the tool (game.ts cloudEchoes) and a real split pulses through cloudBlow', () => {
  for (const n of [0, 1, 2]) {
    const s: any = freshSave(); s.seed = 'ECHOPULSE'; s.level = 15;
    s.equipment.secondary = { ...cloudItem(s, 0), power: 17, basePower: 17, glyphs: [...Array(n).fill('echo'), null, null, null].slice(0, 3) };
    const g: any = new Game(s, 0); g.area = 'dungeon';
    g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
    Object.assign(g.player, { x: 10, y: 10, invulnerableUntil: 1e15 });
    g.enemies = [Object.assign(createCombatant('rootBrute', 10, 10), { id: 'foe-0', hp: 1e9, maxHp: 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], rangedPatterns: [], unique: true })];
    assert.equal(g.cloudEchoes(), n);
    const c = { t: 1000 }, frame = () => { g.player.invulnerableUntil = c.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, c.t); c.t += DT * 1000; };
    for (let i = 0; i < 5; i++) frame(); const t = c.t;
    const hp0 = g.enemies[0].hp; const p0 = g.cloudfront.pulses;
    assert.ok(g.fireSecondary(t, { x: 1, y: 0 }, 'tool'));
    assert.equal(g.cloudfront.pulses - p0, n >= 1 ? 1 : 0, `${n} Echo`);
    if (n >= 1) assert.ok(g.enemies[0].hp < hp0, 'the pulse struck the foe under her');
  }
});
