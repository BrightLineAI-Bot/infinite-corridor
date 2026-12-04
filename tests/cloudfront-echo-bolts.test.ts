// The Cloudfront's echo bolts (Tim, 2026-12-04, revised; cloudfront.ts CLOUDFRONT.echo, strike, queueEchoes, tickEchoes; game.ts
// cloudEchoPlan; cloudfront-view.ts the echo bolt's strokes and cloudfrontEchoBolt* / cloudfrontEchoArc). With Echo glyphs in the
// tool every bolt a cloud strikes is followed a moment later by an echo bolt from the same cloud on the same foe, at the tool's
// Echo delays and shares (glyphs.ts echoPlan: one Echo .6 after 150 ms; two also .25 after 300 ms; Afterimage full strength). An
// echo bolt chains and Shocks as the bolt does, at its share; it never carries through a puddle; pops and waves never echo. If its
// foe or its cloud is gone by then it fizzles. Release 1152's split pulse is gone: a split strikes nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLOUDFRONT, CLOUD_VIEW, cloudItem, cloudPress, tickCloudfront, cloudsLive, cloudState, echoesPending, savedCloudfront, restoreCloudfront } from '../src/cloudfront.ts';
import { drawCloudfront, CLOUD_MODELS, CLOUD_TRIANGLES } from '../src/cloudfront-view.ts';
import { CLOSE_VIEW_EFFECT_MODELS } from '../src/close-view-companion-models.ts';
import { echoPlan, hostLoadout, GLYPHS } from '../src/glyphs.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';

const DT = .02, B = CLOUDFRONT.bolt, S = CLOUDFRONT.split, [DELAY, SHARE] = GLYPHS.echo.echo.tool, THIRD = GLYPHS.echo.third.tool;
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
// A stub game (the hooks cloudfront.ts calls) with `glyphs` in the tool; foes that never act. Her centre is (10.5, 10.45).
function stub(glyphs: (string | null)[] = [], foes = [[3, 0]] as number[][], { awake = false } = {}) {
  const save: any = { level: 15, equipment: { secondary: { ...cloudItem({ level: 15 }), glyphs: [...glyphs, null, null, null].slice(0, 3), ...(awake ? { awakened: { resonance: 'wildfire', version: 1 } } : {}) } }, lastAim: { x: 1, y: 0 } };
  const blows: any[] = [];
  const g: any = { save, player: { x: 10, y: 10, hp: 100 }, presentation: {}, lock: null,
    enemies: foes.map(([x, y], i) => ({ id: `foe-${i}`, x: 10 + x, y: 10 + y, hp: 1e9, maxHp: 1e9, bodyRadius: .38 })),
    orreryWhere: () => 'dungeon:test', cloudPower: () => 10, toolCooldownScale: () => 1, reachLock() { return this.lock; }, artOpen: () => true,
    cloudEchoPlan: () => echoPlan(hostLoadout(save, 'tool')), cloudKnock: () => true,
    cloudBlow(e: any, amount: number, now: number, stun: number) { blows.push({ id: e.id, amount, now, stun }); return amount; } };
  return { g, blows, clock: { t: 1000 } };
}
const tick = (g: any, clock: any, n = 1) => { for (let i = 0; i < n; i++) { tickCloudfront(g, DT, clock.t); clock.t += DT * 1000; } };
// Runs until the first bolt lands on foe-0, then on for `ms`; the blows on foe-0 from that first strike on.
function firstStrike(glyphs: (string | null)[], ms = 600, foes?: number[][]) {
  const s = stub(glyphs, foes); let i = 0; while (!s.blows.length && i++ < 500) tick(s.g, s.clock);
  const t0 = s.blows[0].now; tick(s.g, s.clock, Math.ceil(ms / 1000 / DT));
  return { ...s, t0, on0: s.blows.filter((b) => b.id === 'foe-0' && b.now - t0 < ms) };
}

test('the echo table is frozen data; the 1152 split pulse is gone', () => {
  assert.ok(Object.isFrozen(CLOUDFRONT.echo) && Object.isFrozen(CLOUD_VIEW.echo));
  assert.equal((CLOUDFRONT as any).echoPulse, undefined, 'no echoPulse table');
  assert.ok(Number.isInteger(CLOUDFRONT.pools.echoes) && CLOUDFRONT.pools.echoes >= CLOUDFRONT.pools.clouds * CLOUDFRONT.echo.max, 'room for every cloud\'s echoes');
  assert.equal(CLOUDFRONT.echo.chain, true); assert.equal(CLOUDFRONT.echo.conduct, false);
  assert.equal(CLOUD_MODELS.cloudfrontPulse, undefined, 'no pulse model');
  for (const k of ['width', 'alpha', 'impact', 'flash', 'light']) assert.ok(CLOUD_VIEW.echo[k] > 0 && CLOUD_VIEW.echo[k] <= 1, k);
});

test('no Echo: one bolt; one Echo: an echo bolt on the same foe 150 ms later at 60%; two: a third at 300 ms for 25%', () => {
  const none = firstStrike([]), one = firstStrike(['echo']), two = firstStrike(['echo', 'echo']), three = firstStrike(['echo', 'echo', 'echo']);
  const shape = (r: any) => r.on0.map((b: any) => [Math.round((b.now - r.t0) / 10) * 10, +(b.amount / (10 * B.share)).toFixed(4)]);
  assert.deepEqual(shape(none), [[0, 1]]);
  const d1 = Math.ceil(DELAY / 1000 / DT) * DT * 1000, d2 = Math.ceil(2 * DELAY / 1000 / DT) * DT * 1000;
  assert.deepEqual(shape(one), [[0, 1], [Math.round(d1 / 10) * 10, SHARE]]);
  assert.deepEqual(shape(two), [[0, 1], [Math.round(d1 / 10) * 10, SHARE], [Math.round(d2 / 10) * 10, THIRD]]);
  assert.deepEqual(shape(three), shape(two), 'a third Echo adds nothing');
  assert.ok(one.g.cloudfront.echoBolts >= 1 && none.g.cloudfront.echoBolts === 0);
  for (const r of [one, two]) for (const b of r.on0) assert.equal(b.stun, B.stun, 'an echo bolt staggers as the bolt does');
});

test('Afterimage (Pierce + Echo) makes the echo bolt full strength, as echoPlan does for every tool', () => {
  const r = firstStrike(['pierce', 'echo']); assert.equal(r.on0.length, 2); assert.ok(near(r.on0[1].amount, r.on0[0].amount), JSON.stringify(r.on0));
});

test('an echo bolt chains on at its share, as every tool\'s echo is the whole shot again', () => {
  const r = firstStrike(['echo'], 600, [[3.5, 0], [5, .5], [6.2, 0]]);
  const late = r.blows.filter((b) => b.now - r.t0 > 50 && b.now - r.t0 < 600);
  assert.ok(late.some((b) => b.id === 'foe-0' && near(b.amount, 10 * B.share * SHARE)), 'the echo on its foe');
  assert.ok(late.some((b) => b.id === 'foe-1' && near(b.amount, 10 * B.chainShare * SHARE)), 'the echo\'s chain hop');
  assert.ok(late.some((b) => b.id === 'foe-2' && near(b.amount, 10 * B.chainShare * SHARE)), 'and the next');
  const eb = r.g.cloudfront.bolts.filter((b: any) => b.echo); assert.ok(eb.length >= 1, 'echo bolts are marked for the drawing');
});

test('the echo fizzles if its foe is dead or gone, or its cloud has popped', () => {
  { const s = stub(['echo', 'echo']); let i = 0; while (!s.blows.length && i++ < 500) tick(s.g, s.clock); s.g.enemies[0].dead = true; const n = s.blows.length;
    tick(s.g, s.clock, 30); assert.equal(s.blows.length, n, 'a dead foe takes no echo'); assert.equal(echoesPending(s.g), 0, 'the pending echoes are spent'); }
  { const s = stub(['echo']); let i = 0; while (!s.blows.length && i++ < 500) tick(s.g, s.clock); s.g.enemies.length = 0; const n = s.blows.length;
    tick(s.g, s.clock, 30); assert.equal(s.blows.length, n, 'a foe gone takes no echo'); }
  { // an extra strikes, then pops before its echo is due: the echo fizzles with it
    const s = stub(['echo'], [[5.5, 0]]); tick(s.g, s.clock, 3); s.g.cloudfront.readyAt = 0; cloudPress(s.g, s.clock.t, { x: 1, y: 0 });
    const K = s.g.cloudfront; let i = 0; while (!K.echoes.some((q: any) => q.on && q.cloud.i > 0) && i++ < 500) tick(s.g, s.clock);
    const q = K.echoes.find((o: any) => o.on && o.cloud.i > 0); assert.ok(q, 'an extra queued an echo'); const c = q.cloud; c.life = 1e-6; tick(s.g, s.clock); // it pops
    assert.equal(c.on, false); assert.ok(!K.echoes.some((o: any) => o.on && o.cloud === c), 'its echoes went with it');
  }
});

test('pops, puddles and waves are never echoed; a split strikes nothing', () => {
  // a split with two Echo glyphs and foes right under her: no blow from the press itself (the 1152 pulse is gone)
  { const s = stub(['echo', 'echo'], [[0, 0], [.4, .3]]); tick(s.g, s.clock, 1); s.g.cloudfront.clouds[0].t = 99; const n = s.blows.length;
    assert.equal(cloudPress(s.g, s.clock.t, { x: 1, y: 0 }), 'split'); assert.equal(s.blows.length, n, 'the split struck nothing');
    assert.ok(!s.g.cloudfront.bursts.some((b: any) => b.life > 0 && b.kind === 'pulse')); }
  // the pop at six: the same blows with and without Echo, and nothing queued by it
  const pops = [[], ['echo', 'echo']].map((gl) => { const s = stub(gl as any, [[9, 9]]); tick(s.g, s.clock, 3);
    for (let k = 0; k < 2; k++) { s.g.cloudfront.readyAt = 0; cloudPress(s.g, s.clock.t, { x: 1, y: 0 }); tick(s.g, s.clock, 40); }
    assert.equal(cloudsLive(s.g), 6); for (const c of s.g.cloudfront.clouds) if (c.on) { c.x = 13; c.y = 10.45; }
    s.g.enemies[0].x = 12.5; s.g.enemies[0].y = 10; s.g.cloudfront.readyAt = 0; s.g.cloudfront.popAt = 0; const n = s.blows.length;
    assert.equal(cloudPress(s.g, s.clock.t, { x: 1, y: 0 }), 'pop'); const popBlows = s.blows.slice(n).map((b) => b.amount);
    return { popBlows, queued: echoesPending(s.g) }; });
  assert.equal(pops[0].popBlows.length, 5); assert.deepEqual(pops[1].popBlows, pops[0].popBlows); assert.equal(pops[1].queued, 0, 'a pop queues no echo');
  // awakened: a bolt on a foe in a puddle carries to the others in it; its echo strikes only the bolt's own foes
  const s = stub(['echo'], [[3, 0], [3.3, .2], [2.8, -.3], [3.2, -.4]], { awake: true }); tick(s.g, s.clock, 2); // four in the puddle: the bolt and its two hops strike three, the puddle carries to the fourth
  const d = s.g.cloudfront.puddles[0]; Object.assign(d, { on: true, x: 13.5, y: 10.45, r: 1.2, life: 99, max: 99, used: -1 });
  for (const q of s.g.cloudfront.puddles.slice(1)) q.on = false; s.g.cloudfront.rainT = 1e9; s.g.cloudfront.puddleT = 1e9;
  let i = 0; while (!s.blows.length && i++ < 500) tick(s.g, s.clock); const t0 = s.blows[0].now; tick(s.g, s.clock, 20);
  const conductShare = 10 * CLOUDFRONT.rain.conduct;
  assert.equal(s.blows.filter((b) => b.now === t0 && near(b.amount, conductShare)).length, 1, 'the bolt carried through the puddle');
  assert.ok(s.blows.some((b) => b.now - t0 > 50 && near(b.amount, 10 * B.share * SHARE)), 'the echo struck');
  assert.equal(s.blows.filter((b) => b.now - t0 > 50 && (near(b.amount, conductShare) || near(b.amount, conductShare * SHARE))).length, 0, 'the echo carries through no puddle');
  // the wave: a press with the wave ready queues no echo
  const w = stub(['echo', 'echo'], [[2, 0]], { awake: true }); tick(w.g, w.clock, 1); w.g.cloudfront.clouds[0].t = 99;
  assert.match(cloudPress(w.g, w.clock.t, { x: 1, y: 0 }), /wave/); tick(w.g, w.clock, 1); assert.equal(echoesPending(w.g), 0, 'the wave queues no echo');
});

test('60 s of presses with cooldowns wiped and two Echo glyphs: the echo pool stays fixed, every number finite', () => {
  const { g, blows, clock } = stub(['echo', 'echo'], [[0, 0], [1, 1], [-1, .5], [2, -1], [3, 2], [4, 0], [-3, -2]]);
  const sizes = () => { const K = cloudState(g); return [K.clouds.length, K.bolts.length, K.bursts.length, K.echoes.length, K.puddles.length, K.waves.length, K.picks.length]; }; tick(g, clock); const s0 = sizes();
  let peak = 0;
  for (let i = 0; i < 3000; i++) { const K = cloudState(g); K.readyAt = 0; K.popAt = 0; for (const c of K.clouds) if (c.on && c.mode === 'home') c.t = 0; cloudPress(g, clock.t, { x: 1, y: 0 }); tick(g, clock); peak = Math.max(peak, echoesPending(g)); }
  assert.deepEqual(sizes(), s0, 'no pool grew'); assert.ok(peak <= CLOUDFRONT.pools.echoes && peak > 0, String(peak));
  assert.ok(g.cloudfront.echoBolts > 100, String(g.cloudfront.echoBolts));
  for (const b of blows) assert.ok(Number.isFinite(b.amount) && b.amount >= 0);
  for (const b of g.cloudfront.bolts) assert.ok([b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, b.life].every(Number.isFinite));
  for (const q of g.cloudfront.echoes) assert.ok(Number.isFinite(q.wait) && Number.isFinite(q.share));
});

test('pending echoes are dropped on save, a new area and putting the tool away (as every tool\'s pending Echo copies)', () => {
  const s = stub(['echo', 'echo']); let i = 0; while (!s.blows.length && i++ < 500) tick(s.g, s.clock); assert.ok(echoesPending(s.g) > 0);
  const r: any = savedCloudfront(s.g, s.clock.t); assert.ok(!('echoes' in r)); assert.ok(!JSON.stringify(r).includes('echo'), 'nothing of the echoes saved');
  restoreCloudfront(s.g, JSON.parse(JSON.stringify(r)), s.clock.t); assert.equal(echoesPending(s.g), 0, 'a resume starts with none pending');
  const n = s.blows.length; tick(s.g, s.clock, 5); assert.ok(s.blows.slice(n).every((b) => b.amount >= 10 * B.share - 1e-9 || b.amount <= 10 * B.chainShare + 1e-9));
  const a = stub(['echo']); i = 0; while (!a.blows.length && i++ < 500) tick(a.g, a.clock); a.g.orreryWhere = () => 'elsewhere'; tick(a.g, a.clock); assert.equal(echoesPending(a.g), 0, 'a new area');
  const b = stub(['echo']); i = 0; while (!b.blows.length && i++ < 500) tick(b.g, b.clock); b.g.save.equipment.secondary = null; tick(b.g, b.clock); assert.equal(echoesPending(b.g), 0, 'put away');
});

test('an echo bolt is drawn as a bolt, thinner and unforked; Close View has its own slim models', () => {
  for (const k of ['cloudfrontEchoBolt0', 'cloudfrontEchoBolt1', 'cloudfrontEchoArc']) { assert.ok(CLOUD_MODELS[k] && CLOSE_VIEW_EFFECT_MODELS[k], `${k} registered`); assert.ok(CLOUD_TRIANGLES[k] > 0 && CLOUD_TRIANGLES[k] < CLOUD_TRIANGLES.cloudfrontBolt0, `${k} slimmer than a bolt (${CLOUD_TRIANGLES[k]})`); }
  const { g, clock } = stub([]); tick(g, clock, 1); const K = g.cloudfront; for (const b of K.bolts) b.life = 0; for (const f of K.bursts) f.life = 0;
  const widths: number[] = []; let strokes = 0; const ctx: any = new Proxy({}, { get: (_t, k) => k === 'stroke' ? () => { strokes++; } : typeof k === 'string' && /^[a-z]/.test(k) && !['globalAlpha', 'fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin'].includes(k) ? () => {} : undefined, set: (_t, k, v) => { if (k === 'lineWidth') widths.push(v); return true; } });
  const toScreen = (p: any) => [p.x * 32, p.y * 32]; const b = K.bolts[0]; Object.assign(b, { on: true, life: .2, max: .24, x0: 10.5, y0: 10.4, z0: 1.5, x1: 13.5, y1: 10.45, z1: 0, seed: 7, chain: false, echo: false });
  const draw = () => { strokes = 0; widths.length = 0; drawCloudfront(ctx, g, toScreen, 32, 1); return { strokes, max: Math.max(...widths) }; };
  const bolt = draw(); b.echo = true; const echo = draw();
  assert.ok(echo.strokes < bolt.strokes, `no fork: ${echo.strokes} < ${bolt.strokes}`); assert.ok(echo.max < bolt.max, `thinner: ${echo.max} < ${bolt.max}`);
  // Close View: the echo bolt is lifted as its own model
  const kinds: string[] = []; const floor = { captureActor: (v: any) => { kinds.push(v.pres.kind); return true; } };
  drawCloudfront(ctx, g, toScreen, 32, 1, floor as any); assert.ok(kinds.some((k) => /^cloudfrontEchoBolt\d$/.test(k)), kinds.join());
  b.echo = false; kinds.length = 0; drawCloudfront(ctx, g, toScreen, 32, 1, floor as any); assert.ok(kinds.some((k) => /^cloudfrontBolt\d$/.test(k)) && !kinds.some((k) => k.startsWith('cloudfrontEcho')));
});

test('the game reads the tool\'s Echo plan (game.ts cloudEchoPlan) and echo bolts land through cloudBlow', () => {
  const dealt: number[] = [];
  for (const n of [0, 1, 2]) {
    const s: any = freshSave(); s.seed = 'ECHOBOLT'; s.level = 15;
    s.equipment.secondary = { ...cloudItem(s, 0), power: 17, basePower: 17, glyphs: [...Array(n).fill('echo'), null, null, null].slice(0, 3) };
    const g: any = new Game(s, 0); g.area = 'dungeon';
    g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
    Object.assign(g.player, { x: 10, y: 10, invulnerableUntil: 1e15 });
    g.enemies = [Object.assign(createCombatant('rootBrute', 12, 10), { id: 'foe-0', hp: 1e9, maxHp: 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], rangedPatterns: [], unique: true })];
    const plan = g.cloudEchoPlan(); assert.deepEqual(plan?.copies?.map((c: any) => [c.delay, c.share]) ?? [], n === 0 ? [] : n === 1 ? [[DELAY, SHARE]] : [[DELAY, SHARE], [DELAY * 2, THIRD]]);
    const c = { t: 1000 }, frame = () => { g.player.invulnerableUntil = c.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, c.t); c.t += DT * 1000; };
    for (let i = 0; i < 500; i++) frame(); dealt.push(1e9 - g.enemies[0].hp);
    assert.equal(g.cloudfront.echoBolts > 0, n > 0, `${n} Echo`);
  }
  assert.ok(dealt[1] > dealt[0] * 1.3 && dealt[2] > dealt[1], dealt.join(' < '));
});
