// The Bender's Gourd with the Cloudfront (Tim, 2026-12-08). CONDUCTIVE (cloudfront.ts CLOUDFRONT.soaked): a cloud's bolt on a
// Soaked foe hits harder, and the water on it flashes (a "spark" burst in the clouds' fixed pool). STORM HANDS (benders-gourd.ts
// GOURD_STORM): Conductive covers the bolts, their chains and their echo bolts, never a puddle's conduction or a pop. With the gourd in hand and the Cloudfront worn, a water hit of hers on a foe the Cloudfront electrified
// (cloudfront.ts electrified) charges her water for `ms`: every gourd blow deals `share` more. Refreshed, never stacked; never
// started by an Echo copy or the clone; never without both; the gourd never electrifies, so it lapses without the clouds. Its
// clock pauses and survives an exact resume.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BENDERS_GOURD, GOURD_STORM, gourdStormOn, gourdStormShare, gourdStormHit } from '../src/benders-gourd.ts';
import { CLOUDFRONT, CLOUD_VIEW, cloudItem, electrified, soakFoe, soaked, cloudState, tickCloudfront, cloudPress } from '../src/cloudfront.ts';
import { echoPlan, hostLoadout, GLYPHS } from '../src/glyphs.ts';
import { drawCloudfront } from '../src/cloudfront-view.ts';
import { Game, GAME_CLOCKS, RESUME_GAME_CLOCKS } from '../src/game.ts';
import { snapshotSave, splitSnapshot, assembleSave, validateJourney } from '../src/persistence.ts';
import { arena, frame, run, foe } from './gourd-helpers.ts';

const withCloud = (o: any = {}) => { const A = arena(o); A.s.equipment.secondary = { ...cloudItem(A.s, 0), power: 17 }; return A; };
// Run until the Cloudfront has electrified foe 0 (at most 3 s); returns the time it did.
function untilStruck(g: any, clock: any) { for (let i = 0; i < 180 && !electrified(g.enemies[0], clock.t); i++) frame(g, clock); assert.ok(electrified(g.enemies[0], clock.t), 'the cloud struck'); return clock.t; }
// Hold the clouds back: none looks for a foe again (each cloud's search clock pushed far off, at home).
const calm = (g: any) => { for (const c of cloudState(g).clouds) { c.mode = 'home'; c.foe = null; c.t = 1e9; } };

test('the numbers live in frozen tables; the Storm Hands clock pauses and resumes', () => {
  assert.ok(Object.isFrozen(GOURD_STORM) && Object.isFrozen(GOURD_STORM.look) && Object.isFrozen(CLOUDFRONT.electrified) && Object.isFrozen(CLOUD_VIEW.spark));
  assert.ok(GOURD_STORM.ms > 0 && GOURD_STORM.share > 0 && GOURD_STORM.share < 1);
  assert.ok(CLOUDFRONT.soaked.damage > 1.35, 'Conductive raised the Soaked bonus (1.35 before)');
  assert.ok(GAME_CLOCKS.includes('gourdStormUntil') && RESUME_GAME_CLOCKS.includes('gourdStormUntil'));
});

test('Storm Hands: a fist on a foe the Cloudfront electrified starts it; another refreshes it without stacking', () => {
  const { g, clock } = withCloud(); const e = g.enemies[0];
  untilStruck(g, clock); assert.equal(gourdStormOn(g, clock.t), false, 'not before a water hit');
  frame(g, clock, 'attack'); run(g, clock, 250); // the fist runs, rises and lands
  assert.ok(gourdStormOn(g, clock.t), 'on'); const first = g.gourdStormUntil; assert.ok(first > clock.t && first <= clock.t + GOURD_STORM.ms);
  assert.equal(gourdStormShare(g, clock.t), GOURD_STORM.share);
  run(g, clock, 400); untilStruck(g, clock); assert.ok(gourdStormHit(g, e, clock.t, null), 'another hit on an electrified foe');
  assert.ok(g.gourdStormUntil > first, 'refreshed'); assert.equal(g.gourdStormUntil, clock.t + GOURD_STORM.ms, 'to the full time, not added on');
  assert.equal(gourdStormShare(g, clock.t), GOURD_STORM.share, 'never stacked');
});

test('Storm Hands adds its share to every gourd blow while on, and nothing once off', () => {
  const { g, clock } = withCloud(); frame(g, clock); calm(g); const e = g.enemies[0], now = clock.t;
  g.gourdStormUntil = 0; let hp = e.hp; g.gourdBlow(e, 1e5, now); const plain = hp - e.hp;
  g.gourdStormUntil = now + 1000; hp = e.hp; g.gourdBlow(e, 1e5, now); const storm = hp - e.hp;
  assert.ok(plain > 0 && Math.abs(storm / plain - (1 + GOURD_STORM.share)) < 1e-4, `${plain} -> ${storm}`);
  hp = e.hp; g.gourdBlow(e, 1e5, now + 1001); assert.ok(Math.abs(hp - e.hp - plain) <= 1, 'off when its clock runs out');
});

test('only with both: no Storm Hands without the Cloudfront or without the gourd; Echo copies and the clone never start it', () => {
  const { g, clock } = withCloud(); const e = g.enemies[0]; untilStruck(g, clock);
  assert.equal(gourdStormHit(g, e, clock.t, { echo: true }), false, 'an Echo copy'); assert.equal(gourdStormHit(g, e, clock.t, { clone: true }), false, 'the clone');
  const cloud = g.save.equipment.secondary; g.save.equipment.secondary = null;
  assert.equal(gourdStormHit(g, e, clock.t, null), false, 'the Cloudfront put away'); g.gourdStormUntil = clock.t + 3000;
  assert.equal(gourdStormShare(g, clock.t), 0, 'its clock alone gives nothing without the Cloudfront');
  g.save.equipment.secondary = cloud; assert.equal(gourdStormShare(g, clock.t), GOURD_STORM.share);
  const gourd = g.save.equipment.primary; g.save.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 1, property: 'steady' };
  assert.equal(gourdStormShare(g, clock.t), 0, 'nor without the gourd in hand'); assert.equal(gourdStormHit(g, e, clock.t, null), false);
  g.save.equipment.primary = gourd;
});

test('the gourd never electrifies: without the clouds striking, Storm Hands lapses however she keeps hitting', () => {
  { const { g, clock } = arena(); for (let i = 0; i < 12; i++) { frame(g, clock, 'attack'); run(g, clock, BENDERS_GOURD.fist.cadenceMs); }
    assert.ok(g.enemies[0].hp < g.enemies[0].maxHp, 'her fists land'); assert.equal(electrified(g.enemies[0], clock.t), false, 'never electrified by water');
    assert.ok(!(g.gourdStormUntil > 0), 'no Storm Hands'); }
  const { g, clock } = withCloud(); untilStruck(g, clock); frame(g, clock, 'attack'); run(g, clock, 250); assert.ok(gourdStormOn(g, clock.t));
  calm(g); const end = clock.t + GOURD_STORM.ms + CLOUDFRONT.electrified.life * 1000 + 200;
  while (clock.t < end) { frame(g, clock, 'attack'); run(g, clock, BENDERS_GOURD.fist.cadenceMs); }
  assert.equal(electrified(g.enemies[0], clock.t), false); assert.equal(gourdStormOn(g, clock.t), false, 'it ran out with the clouds held back');
});

test('Conductive: a bolt on a Soaked foe hits Soaked-hard and its water flashes; a dry foe takes neither', () => {
  for (const wet of [true, false]) {
    const { g, clock } = withCloud(); const e = g.enemies[0]; frame(g, clock); if (wet) soakFoe(e, clock.t, 10);
    let hp = e.hp, struck = 0; for (let i = 0; i < 180 && !struck; i++) { frame(g, clock); if (e.hp < hp) struck = hp - e.hp; hp = e.hp; }
    assert.ok(struck > 0, 'the bolt landed');
    const sparks = cloudState(g).bursts.filter((b: any) => b.kind === 'spark' && b.life > 0).length;
    assert.equal(sparks > 0, wet, wet ? 'a spark flash on the Soaked foe' : 'no spark on a dry foe');
    (wet ? (globalThis as any).wetBolt = struck : (globalThis as any).dryBolt = struck);
  }
  const r = (globalThis as any).wetBolt / (globalThis as any).dryBolt;
  assert.ok(Math.abs(r - CLOUDFRONT.soaked.damage) < .05, `the Soaked bolt (whole points of damage) is ${r.toFixed(3)}x a dry one`);
});

// A stub game for the clouds alone (the hooks cloudfront.ts calls), with `glyphs` in the tool; every blow recorded.
function cloudStub(glyphs: string[], foes: number[][]) {
  const save: any = { level: 15, equipment: { secondary: { ...cloudItem({ level: 15 }), glyphs: [...glyphs, null, null, null].slice(0, 3), awakened: { resonance: 'wildfire', version: 1 } } }, lastAim: { x: 1, y: 0 } };
  const blows: any[] = [];
  const g: any = { save, player: { x: 10, y: 10, hp: 100 }, presentation: {}, orreryWhere: () => 'dungeon:storm', cloudPower: () => 10, toolCooldownScale: () => 1, reachLock: () => null, artOpen: () => true,
    cloudEchoPlan: () => echoPlan(hostLoadout(save, 'tool')), cloudTempo: () => 1, cloudKnock: () => true,
    enemies: foes.map(([x, y], i) => ({ id: `foe-${i}`, x: 10 + x, y: 10 + y, hp: 1e9, maxHp: 1e9, bodyRadius: .38 })),
    cloudBlow(e: any, amount: number, now: number, stun: number, _x: number, _y: number, echo: boolean) { blows.push({ id: e.id, amount, now, stun, echo }); return amount; } };
  return { g, blows, clock: { t: 1000 } };
}
test('Conductive covers the bolt, its chain and its echo bolts on a Soaked foe; a puddle\'s conduction and a pop never', () => {
  const { g, blows, clock } = cloudStub(['echo'], [[0, 0], [.4, .3], [.2, -.4], [-.4, .2], [-.3, -.3], [.5, -.1]]); const Sk = CLOUDFRONT.soaked.damage, B = CLOUDFRONT.bolt, [, share] = GLYPHS.echo.echo.tool;
  for (let i = 0; i < 400; i++) { tickCloudfront(g, .02, clock.t); clock.t += 20; }
  for (const e of g.enemies) assert.ok(soaked(e, clock.t), 'all under the rain');
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-9, soakedNow = blows.filter((b) => b.now > 1600);
  const bolt = soakedNow.filter((b) => b.stun === B.stun && !b.echo), echo = soakedNow.filter((b) => b.echo), wire = soakedNow.filter((b) => b.stun === CLOUDFRONT.shock.stun);
  assert.ok(bolt.some((b) => near(b.amount, 10 * B.share * Sk)) && bolt.some((b) => near(b.amount, 10 * B.chainShare * Sk)), 'the bolt and its chain');
  assert.ok(echo.some((b) => near(b.amount, 10 * B.share * share * Sk)) && echo.some((b) => near(b.amount, 10 * B.chainShare * share * Sk)), 'the echo bolt and its chain');
  assert.ok(wire.length > 0, 'a puddle carried a bolt'); assert.ok(wire.every((b) => near(b.amount, 10 * CLOUDFRONT.rain.conduct)), 'a puddle\'s conduction takes no Soaked bonus');
  const pop = cloudStub([], [[0, 0]]); for (let i = 0; i < 150; i++) { tickCloudfront(pop.g, .02, pop.clock.t); pop.clock.t += 20; }
  for (let k = 0; k < 2; k++) { pop.g.cloudfront.readyAt = 0; pop.g.cloudfront.waveAt = 1e15; cloudPress(pop.g, pop.clock.t, { x: 1, y: 0 }); for (let i = 0; i < 40; i++) { tickCloudfront(pop.g, .02, pop.clock.t); pop.clock.t += 20; } }
  for (const c of pop.g.cloudfront.clouds) if (c.on) { c.x = 10.5; c.y = 10.45; }
  pop.g.cloudfront.readyAt = 0; pop.g.cloudfront.popAt = 0; pop.g.cloudfront.waveAt = 1e15; const n = pop.blows.length; assert.ok(soaked(pop.g.enemies[0], pop.clock.t));
  assert.match(cloudPress(pop.g, pop.clock.t, { x: 1, y: 0 }), /pop/);
  const pops = pop.blows.slice(n).filter((b) => b.stun === CLOUDFRONT.pop.stun); assert.ok(pops.length > 0);
  assert.ok(pops.every((b) => near(b.amount, 10 * CLOUDFRONT.pop.share)), 'a pop takes no Soaked bonus');
});

test('the crackle and the spark draw from the fixed pools without throwing (Standard View, reduced motion, low tier)', () => {
  const { g, clock } = withCloud(); const e = g.enemies[0]; soakFoe(e, 1000, 1e9); untilStruck(g, clock); frame(g, clock, 'attack'); run(g, clock, 250); assert.ok(gourdStormOn(g, clock.t));
  frame(g, clock, 'attack'); frame(g, clock); // a fist in flight while Storm Hands is on
  let strokes = 0; const ctx: any = new Proxy({}, { get: (_t, k) => (k === 'stroke' ? () => { strokes++; } : typeof k === 'string' && /^[a-z]/.test(k) && !['globalAlpha', 'fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin'].includes(k) ? () => {} : undefined), set: () => true });
  const toScreen = (p: any) => [p.x * 32, p.y * 32];
  for (const presentation of [{}, { reduceMotion: true }, { effectiveQuality: 'low' }]) { g.presentation = presentation; assert.doesNotThrow(() => drawCloudfront(ctx, g, toScreen, 32, clock.t / 1000)); }
  assert.ok(strokes > 0);
  const pool = cloudState(g).bursts.length; assert.equal(pool, CLOUDFRONT.pools.bursts, 'the bursts stay a fixed pool');
});

test('a pause holds the Storm Hands clock; an exact resume brings it back', () => {
  const { g, clock } = withCloud(); untilStruck(g, clock); frame(g, clock, 'attack'); run(g, clock, 250);
  const left = g.gourdStormUntil - clock.t; assert.ok(left > 0);
  g.setPaused(true, clock.t); clock.t += 60000; g.setPaused(false, clock.t); assert.ok(Math.abs(g.gourdStormUntil - clock.t - left) < 1, 'the pause did not run the clock');
  const { main, puts } = splitSnapshot(snapshotSave(g.exportSnapshot(clock.t)));
  const v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts)))); assert.equal(v.health, 'healthy', v.error);
  const later = 900000, h: any = new Game(v.save, later); h.map = g.map; h.area = g.area;
  assert.ok(Math.abs(h.gourdStormUntil - (later + left)) < 1, 'the clock'); assert.ok(gourdStormOn(h, later), 'on again with the gourd and the Cloudfront');
  void foe;
});
