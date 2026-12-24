// The Cloudfront (Tim, 2026-12-04; cloudfront.ts, cloudfront-view.ts): a magic tool. A small dark storm cloud follows the
// Wayfarer and, on its own, darts to a foe within about five tiles, drops a bolt that chains to one or two more (Shock: a
// micro-stagger and a bonus on the next hit taken) and drifts back. The tool button splits it 1 -> 3 -> 6; extras hunt for about
// twelve seconds and pop in a thunderclap; a press at six pops them all; the original never pops. Awakened: the original rains
// (Soaked: bolts chain farther and hit harder; puddles carry a bolt to every foe in them) and a TOOL press also sends a wave on
// its own cooldown. Attack never touches it (Tim, 2026-12-04, revised: a tool, not a weapon), even as the active slot. Every cloud blow goes through its own pulse gate. Most tests drive the module directly
// with a stub game (game.ts is large); two integration tests construct a full Game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CLOUDFRONT, CLOUD_VIEW, CLOUD_FIND, cloudItem, isCloudfront, ensureCloudfront, chooseCloudFinds, layCloudFinds, cloudScent, openStormBell, nextSplit, cloudPress, tickCloudfront,
  cloudsLive, liveCloudfront, cloudState, takeShock, shocked, soaked, cloudProc, savedCloudfront, restoreCloudfront, cloudLabel, cloudLight, clearCloudfront } from '../src/cloudfront.ts';
import { drawCloudfront, drawCloudGround, drawCloudStd, drawStormBell, CLOUD_MODELS, CLOUD_TRIANGLES } from '../src/cloudfront-view.ts';
import { generateItem, FOUND_LOOT, foundLoot, rangedWeapon, toolKey, toolScaling, isValidItem, RANGED_WEAPONS } from '../src/items.ts';
import { MAGIC_DAMAGE_SOURCES } from '../src/weapon-arts.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { awakenedText } from '../src/constellation.ts';
import { CLOSE_VIEW_EFFECT_MODELS } from '../src/close-view-companion-models.ts';

const DT = .02, AWAKE = { resonance: 'wildfire', version: 1 }, C = CLOUDFRONT, S = C.split;
const TILES = () => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false }));
// A stub game: the hooks cloudfront.ts calls, a log of every blow and push, foes that never act. Her centre is (10.5, 10.45).
function stub({ awake = false, foes = [[3, 0]] as number[][], power = 10, walls = null as null | ((x: number, y: number) => boolean) } = {}) {
  const save: any = { level: 15, equipment: { secondary: { ...cloudItem({ level: 15 }), ...(awake ? { awakened: { ...AWAKE } } : {}) } }, lastAim: { x: 1, y: 0 } };
  const blows: any[] = [], pushes: any[] = [];
  const g: any = { save, player: { x: 10, y: 10, hp: 100 }, presentation: {}, lock: null,
    enemies: foes.map(([x, y], i) => ({ id: `foe-${i}`, x: 10 + x, y: 10 + y, hp: 1e6, maxHp: 1e6, bodyRadius: .38 })),
    orreryWhere: () => 'dungeon:test', cloudPower: () => power, toolCooldownScale: () => 1, reachLock() { return this.lock; },
    artOpen: (x: number, y: number) => !walls || !walls(x, y),
    cloudBlow(e: any, amount: number, now: number, stun: number) { blows.push({ id: e.id, amount, now, stun }); e.hp -= amount; return amount; },
    cloudKnock(e: any, dx: number, dy: number) { if (e.anchored) return false; pushes.push({ id: e.id, dx, dy }); e.x += dx; e.y += dy; return true; } };
  return { g, blows, pushes, clock: { t: 1000 } };
}
const tick = (g: any, clock: any, n = 1) => { for (let i = 0; i < n; i++) { tickCloudfront(g, DT, clock.t); clock.t += DT * 1000; } };
const secs = (s: number) => Math.round(s / DT);
const press = (g: any, clock: any, dir = { x: 1, y: 0 }) => cloudPress(g, clock.t, dir);
const hitsOn = (blows: any[], id: string) => blows.filter((b) => b.id === id);

test('the tool: frozen tables, a magic tool on Focus, its find, loot, Arcanum rows, awakening text and build lists are wired', () => {
  assert.ok([C, C.cloud, C.bolt, C.shock, C.split, C.pop, C.rain, C.soaked, C.wave, C.pulse, C.pools, CLOUD_VIEW, CLOUD_FIND].every(Object.isFrozen));
  const w = cloudItem(freshSave(), 2); assert.ok(isCloudfront(w) && isValidItem(w)); assert.equal(toolKey(w), 'cloudfront'); assert.equal(toolScaling(w), 'magic');
  const R = rangedWeapon(w); assert.equal(R, RANGED_WEAPONS['secondary-cloudfront']); assert.equal(R.damageType, 'magic'); assert.equal(MAGIC_DAMAGE_SOURCES['secondary-cloudfront'], 'spell-damage', 'Transpose and Spell Damage reach it once');
  assert.ok(FOUND_LOOT.cloudfront && FOUND_LOOT.cloudfront.field === 'cloudfront');
  assert.ok(PROGRESSION_ROWS.some((r: any) => r.id === 'gear:cloudfront') && PROGRESSION_ROWS.some((r: any) => r.id === 'awakened:cloudfront-rain'));
  assert.match(awakenedText({ ...w, awakened: AWAKE }), /Rain cloud/);
  for (const f of ['scripts/build.mjs', 'sw.js', 'proving-ground/sw.js']) { const src = readFileSync(f, 'utf8'); assert.match(src, /cloudfront['".]/, f); assert.match(src, /cloudfront-view/, f); }
  assert.deepEqual(C.split.steps, [3, 6]); assert.equal(C.pools.clouds, 6); assert.ok(C.cloud.sense >= 4.5 && C.cloud.sense <= 5.5, 'about five tiles');
});

test('the base cloud: follows her overhead, darts to a foe within about five tiles about once a second, chains to up to two more, and drifts back', () => {
  { const { g, blows, clock } = stub({ foes: [[7, 0]] }); tick(g, clock, secs(3)); assert.equal(blows.length, 0, 'seven tiles off: nothing'); const c = g.cloudfront.clouds[0]; assert.ok(c.on && Math.hypot(c.x - 10.5, c.y - 10.4) < .2, 'hovering over her'); assert.equal(c.z, C.cloud.lift); }
  const { g, blows, clock } = stub({ foes: [[3.5, 0], [5, .5], [6.2, 0], [12, 0]] }); tick(g, clock, secs(10));
  const strikes = hitsOn(blows, 'foe-0').filter((b) => b.amount === 10 * C.bolt.share).length; assert.ok(strikes >= 7 && strikes <= 11, `about once a second (${strikes} in 10 s)`);
  assert.ok(hitsOn(blows, 'foe-1').length > 0 && hitsOn(blows, 'foe-2').length > 0, 'the chain reaches the next two'); assert.equal(hitsOn(blows, 'foe-3').length, 0, 'never further than the chain');
  assert.ok(hitsOn(blows, 'foe-1').every((b) => Math.abs(b.amount - 10 * C.bolt.chainShare) < 1e-9), 'a chain hop is chainShare');
  g.enemies.length = 0; tick(g, clock, secs(2)); const c = g.cloudfront.clouds[0]; assert.equal(c.mode, 'home'); assert.ok(Math.hypot(c.x - 10.5, c.y - 10.4) < .2, 'back over her');
  g.player.x += 3; tick(g, clock, secs(1)); assert.ok(Math.hypot(c.x - 13.5, c.y - 10.4) < .3, 'it follows her');
});

test('Shock: every struck foe takes a micro-stagger and a bonus on its next hit, taken once (never by a cloud\'s own blow)', () => {
  const { g, blows, clock } = stub({ foes: [[2, 0]] }); tick(g, clock, secs(1)); const e = g.enemies[0];
  assert.ok(blows.length > 0 && blows[0].stun === C.bolt.stun); assert.ok(shocked(e, clock.t));
  assert.equal(takeShock(e, clock.t), C.shock.bonus); assert.equal(takeShock(e, clock.t), 0, 'once'); assert.equal(shocked(e, clock.t), false);
  tick(g, clock, secs(1.2)); assert.ok(shocked(e, clock.t)); assert.equal(takeShock(e, clock.t + C.shock.life * 1000 + 1), 0, 'it fades untaken');
  const src = readFileSync('src/hit-cast-passives.ts', 'utf8'); assert.match(src, /src\.cloudfront === true \? 0 : takeShock\(e, now\)/, 'passiveHit takes it, except from a cloud');
});

test('the split: 1 -> 3 -> 6 (the cap); a press waits out the cooldown; at six a press pops all five extras; the original never pops', () => {
  const { g, blows, clock } = stub({ foes: [] }); tick(g, clock);
  assert.deepEqual([nextSplit(1), nextSplit(2), nextSplit(3), nextSplit(5), nextSplit(6)], [3, 3, 6, 6, 0]);
  assert.equal(press(g, clock), 'split'); assert.equal(cloudsLive(g), 3);
  tick(g, clock, secs(S.cooldown - .2)); assert.equal(press(g, clock), '', 'still cooling down'); assert.equal(cloudsLive(g), 3);
  tick(g, clock, secs(.3)); assert.equal(press(g, clock), 'split'); assert.equal(cloudsLive(g), 6, 'the cap');
  tick(g, clock, secs(S.cooldown + .1)); assert.equal(press(g, clock), 'pop'); assert.equal(cloudsLive(g), 1, 'all five extras popped at once');
  assert.ok(g.cloudfront.clouds[0].on, 'the original stays'); assert.equal(g.cloudfront.bursts.filter((b: any) => b.life > 0 && b.kind === 'pop').length, 5);
  assert.equal(blows.length, 0, 'no foe near: the claps strike nothing');
  tick(g, clock, secs(S.cooldown + .1)); assert.equal(press(g, clock), 'split'); assert.equal(cloudsLive(g), 3, 'and splits again');
  // a pop strikes the foes under each extra; the cooldown follows the tool's cooldown modifiers
  const b = stub({ foes: [[0, 1.6], [0, -1.3]] }); b.g.toolCooldownScale = () => .5; tick(b.g, b.clock); press(b.g, b.clock); tick(b.g, b.clock, secs(S.cooldown * .5 + .05)); assert.equal(press(b.g, b.clock), 'split', 'half the wait'); tick(b.g, b.clock, secs(S.cooldown * .5 + .05)); b.blows.length = 0;
  assert.equal(press(b.g, b.clock), 'pop'); assert.ok(b.blows.some((q: any) => Math.abs(q.amount - 10 * C.pop.share) < 1e-9), 'the thunderclap strikes');
});

test('the extras: each hunts on its own (other foes first) for about twelve seconds, then pops; pressing never pops the original', () => {
  const { g, blows, clock } = stub({ foes: [[3, 0], [-3, 1], [0, 3.5], [2, -3], [-2, -2.5], [4.5, 2]] }); tick(g, clock); press(g, clock); tick(g, clock, secs(S.cooldown + .05)); press(g, clock); assert.equal(cloudsLive(g), 6);
  tick(g, clock, secs(3)); const primaries = new Set(blows.filter((b) => Math.abs(b.amount - 10 * C.bolt.share) < 1e-9).map((b) => b.id)); assert.ok(primaries.size >= 5, `the clouds spread over the foes (${[...primaries]})`);
  const born = clock.t; while (cloudsLive(g) > 3 && clock.t - born < 20000) tick(g, clock); const first = (clock.t - born) / 1000; assert.ok(Math.abs(first - (S.life - S.cooldown - .05 - DT)) < .1, `the first two pop at their twelve seconds (${first})`);
  while (cloudsLive(g) > 1 && clock.t - born < 20000) tick(g, clock); assert.equal(cloudsLive(g), 1); assert.ok(g.cloudfront.clouds[0].on, 'the original never pops');
  tick(g, clock, secs(60)); assert.ok(g.cloudfront.clouds[0].on, 'not even after a minute');
});

test('the pulse gate: cloud blows take procs on their own icd and budget, so passives cannot run away', () => {
  const { g, clock } = stub({ foes: [[2, 0], [3, 0], [2.5, 1]] }); tick(g, clock);
  const K = cloudState(g); let procs = 0, per = new Map<string, number>(); const P = C.pulse;
  g.cloudBlow = (e: any, amount: number, now: number) => { if (cloudProc(g, e, now)) { procs++; const last = per.get(e.id); if (last !== undefined) assert.ok(now - last >= P.icd * 1000 - 1e-6, 'one a foe each icd'); per.set(e.id, now); } return amount; };
  for (let i = 0; i < secs(60); i++) { K.readyAt = 0; K.popAt = 0; if (i % 10 === 0) press(g, clock); tick(g, clock); }
  assert.ok(procs <= P.burst + P.perSecond * 60 + 1, `bounded (${procs})`); assert.ok(procs > 60, `but it does proc (${procs})`);
  assert.ok(readFileSync('src/game.ts', 'utf8').includes('cloudProc(this, e, now)'), 'game.ts cloudBlow asks the gate');
});

test('awakened: the rain Soaks foes under the original cloud; lightning on a Soaked foe hits harder and chains farther; the extras never rain', () => {
  const far = [[2, 0], [2 + C.bolt.chainRange + .8, 0]];
  { const { g, blows, clock } = stub({ foes: far }); tick(g, clock, secs(1.5)); assert.equal(hitsOn(blows, 'foe-1').length, 0, 'dry: out of the chain\'s reach'); assert.equal(soaked(g.enemies[0], clock.t), false); }
  const { g, blows, clock } = stub({ awake: true, foes: far }); tick(g, clock, secs(3));
  assert.ok(g.cloudfront.rain.on); assert.ok(soaked(g.enemies[0], clock.t), 'soaked under the rain');
  assert.ok(hitsOn(blows, 'foe-0').some((b) => Math.abs(b.amount - 10 * C.bolt.share * C.soaked.damage) < 1e-9), 'harder on a Soaked foe');
  assert.ok(hitsOn(blows, 'foe-1').length > 0, 'and the chain reaches farther from it');
  press(g, clock); tick(g, clock, secs(.5)); for (const c of g.cloudfront.clouds) if (c.on && c.i > 0) { assert.ok(c.z < C.cloud.lift); }
  const src = readFileSync('src/cloudfront.ts', 'utf8'); assert.match(src, /const R = CLOUDFRONT\.rain, c = K\.clouds\[0\]/, 'the rain is the original cloud\'s alone');
});

test('puddles: the rain leaves bounded, short-lived puddles; a bolt on a foe in one shocks every foe standing in it', () => {
  const { g, blows, clock } = stub({ awake: true, foes: [] }); tick(g, clock, secs(20)); const L = liveCloudfront(g);
  assert.ok(L.puddles > 0 && L.puddles <= C.pools.puddles, `bounded (${L.puddles})`); assert.equal(g.cloudfront.puddles.length, C.pools.puddles);
  for (const d of g.cloudfront.puddles) if (d.on) assert.ok(d.life <= C.rain.life && d.life > 0);
  // a puddle under three foes, off the rain; the bolt on the nearest carries to the other two
  const K = g.cloudfront; for (const d of K.puddles) d.on = false; Object.assign(K.puddles[0], { on: true, x: 14.5, y: 10.45, r: .9, life: 4, max: 4, used: -1 });
  g.enemies.push({ id: 'p0', x: 14, y: 10, hp: 1e6, bodyRadius: .38 }, { id: 'p1', x: 14.6, y: 10.3, hp: 1e6, bodyRadius: .38 }, { id: 'p2', x: 13.5, y: 9.8, hp: 1e6, bodyRadius: .38 }, { id: 'p3', x: 14.4, y: 10.9, hp: 1e6, bodyRadius: .38 }, { id: 'far', x: 14, y: 14, hp: 1e6, bodyRadius: .38 });
  g.save.equipment.secondary.awakened = null; blows.length = 0; tick(g, clock, secs(1.2));
  const conducted = blows.filter((b) => Math.abs(b.amount - 10 * C.rain.conduct) < 1e-9).map((b) => b.id); assert.ok(conducted.length >= 1, `the puddle carries it (${JSON.stringify(blows)})`);
  assert.ok(['p0', 'p1', 'p2', 'p3'].every((id) => hitsOn(blows, id).length > 0), 'every foe in the puddle is struck'); assert.equal(hitsOn(blows, 'far').length, 0);
  assert.ok(K.puddles[0].zap > 0 || K.puddles[0].used >= 0, 'the puddle flashes');
});

test('the wave: awakened, a TOOL press also sends it at the target on its own cooldown; it pushes foes back and soaks them; a press on cooldown still splits', () => {
  { const { g, clock } = stub({ foes: [[3, 0]] }); tick(g, clock); assert.equal(press(g, clock), 'split', 'not awakened: no wave'); assert.equal(liveCloudfront(g).waves, 0); }
  const { g, blows, pushes, clock } = stub({ awake: true, foes: [[0, 6.6], [.4, 6.6], [6.6, 0]] }); tick(g, clock);
  assert.equal(press(g, clock, { x: 1, y: 0 }), 'split+wave'); const q = g.cloudfront.waves.find((w: any) => w.on); assert.ok(q);
  assert.ok(q.dy > .99, 'toward the nearest foe, not her aim');
  const y0 = g.enemies[0].y; tick(g, clock, secs(1)); assert.ok(g.enemies[0].y > y0 + C.wave.knock * .9, 'pushed back along its way'); assert.ok(soaked(g.enemies[0], clock.t) && soaked(g.enemies[1], clock.t), 'soaked');
  assert.equal(hitsOn(blows, 'foe-0').filter((b) => Math.abs(b.amount - 10 * C.wave.share) < 1e-9).length, 1, 'once a wave'); assert.equal(hitsOn(blows, 'foe-2').length, 0, 'only along its way');
  assert.ok(pushes.every((p) => Math.abs(Math.hypot(p.dx, p.dy) - C.wave.knock) < 1e-9));
  tick(g, clock, secs(S.cooldown - 1 + .05)); assert.equal(press(g, clock), 'split', 'the wave still cooling: the press splits alone'); assert.equal(liveCloudfront(g).waves, 0);
  tick(g, clock, secs(C.wave.cooldown - S.cooldown + .05)); assert.equal(press(g, clock), 'wave', 'its own cooldown ready, the split\'s not: the wave alone');
  tick(g, clock, secs(S.cooldown)); assert.equal(press(g, clock), 'pop', 'at six the press pops; the wave, sent 3 s ago, waits'); tick(g, clock, secs(C.wave.cooldown - S.cooldown + .05)); assert.equal(press(g, clock), 'wave');
  // with no foe it goes along her aim; a lock wins; walls end it; a foe that holds its ground is never moved
  const b = stub({ awake: true, foes: [] }); tick(b.g, b.clock); press(b.g, b.clock, { x: 0, y: -1 }); assert.ok(b.g.cloudfront.waves.find((w: any) => w.on).dy < -.99, 'along the aim');
  const c = stub({ awake: true, foes: [[2, 0], [-4, 0]] }); c.g.lock = c.g.enemies[1]; tick(c.g, c.clock); press(c.g, c.clock); assert.ok(c.g.cloudfront.waves.find((w: any) => w.on).dx < -.99, 'the lock first');
  const d = stub({ awake: true, foes: [[3, 0]], walls: (x) => x > 12 }); tick(d.g, d.clock); press(d.g, d.clock); tick(d.g, d.clock, secs(.5)); assert.equal(liveCloudfront(d.g).waves, 0, 'a wall ends it');
  const e = stub({ awake: true, foes: [[2.5, 0]] }); e.g.enemies[0].anchored = true; tick(e.g, e.clock); press(e.g, e.clock); tick(e.g, e.clock, secs(.6)); assert.equal(e.pushes.length, 0);
});

test('finds: one at every Infinite tier on its own versioned key; laid only on new ground, last of the tier finds; taken, it joins the drops', () => {
  const s: any = freshSave(); s.seed = 'CLOUD-FINDS'; s.explored = { '0,0': true }; assert.equal(CLOUD_FIND.key, 'cloudfront-find:v1'); assert.equal(CLOUD_FIND.kind, 'stormBell');
  const rec = chooseCloudFinds(s, 39); assert.equal(rec.finds.length, 40); assert.ok(rec.finds.every((f: any) => f.state === 'waiting' && Math.abs(f.rx) + Math.abs(f.ry) >= CLOUD_FIND.ring.min));
  const again: any = freshSave(); again.seed = 'CLOUD-FINDS'; again.explored = { '0,0': true }; assert.deepEqual(chooseCloudFinds(again, 39).finds, rec.finds, 'from the seed');
  const f = rec.finds[39], map: any /* (2026-12-24) the newest tier: older copies still waiting are retired on a load (sky-hammer.ts TIER_KEEP); was rec.finds[2] */ = { width: 32, tiles: TILES(), objects: [], entry: { x: 16, y: 16 } };
  assert.equal(layCloudFinds(map, s, 39, f.rx, f.ry, false), 0, 'ground seen before: never laid'); assert.equal(layCloudFinds(map, s, 39, f.rx, f.ry, true), 1); const o = map.objects[0];
  assert.equal(o.kind, 'stormBell'); assert.ok(cloudScent(s, f.rx + 1, f.ry)); assert.equal(cloudScent(s, f.rx + 9, f.ry), null);
  let stored: any = null; const r = openStormBell(s, o, (item: any) => { stored = item; return true; }); assert.ok(r.ok && r.first, r.message); assert.ok(isCloudfront(stored)); assert.equal(s.cloudfront.unlocked, true);
  assert.equal(openStormBell(s, o, () => true).first, false, 'once');
  let n = 0, sec = 0, same = true;
  for (let i = 0; i < 4000; i++) { const seed = `CLOUD-LOOT:${i}`, a = generateItem(seed, 20, null), b = generateItem(seed, 20, { found: {} }), c = generateItem(seed, 20, { found: { cloudfront: true } });
    if (JSON.stringify(a) !== JSON.stringify(b)) same = false; if (isCloudfront(a)) n = -1e9; if (a.slot === 'secondary' && a.name !== c.name) { assert.ok(isCloudfront(c)); n++; } if (a.slot === 'secondary') sec++; }
  assert.ok(same, 'no find: the same drops'); assert.ok(n / sec > .05 && n / sec < .14, `about a tenth of tool drops (${(n / sec).toFixed(3)})`); assert.deepEqual(foundLoot(s), { cloudfront: true });
  const src = readFileSync('src/game.ts', 'utf8'); assert.match(src, /layAtlasFinds\([^\n]*layCloudFinds\(/, 'laid last, after the Atlas Stone\'s'); assert.match(src, /atlasScent\([^\n]*cloudScent\(/);
  assert.equal(/cloudfront/i.test(readFileSync('src/world-routes.ts', 'utf8') + readFileSync('src/journey-start.ts', 'utf8')), false, 'never a milestone');
});

test('save: additive at schema 14, normalised in freshSave and migrateSave with unknown fields kept; no cloud in the save itself', () => {
  assert.deepEqual(freshSave().cloudfront, { v: 1, unlocked: false, finds: [] });
  const old: any = freshSave(); delete old.cloudfront; old.mystery = 7; const m = migrateSave(JSON.parse(JSON.stringify(old))); assert.equal(m.version, 14); assert.deepEqual(m.cloudfront, { v: 1, unlocked: false, finds: [] }); assert.equal(m.mystery, 7);
  const odd = migrateSave({ ...JSON.parse(JSON.stringify(old)), cloudfront: { keep: 'me', finds: [{ t: 0, i: 0, rx: 2, ry: 9, state: 'opened' }, 'junk'] } });
  assert.equal(odd.cloudfront.keep, 'me'); assert.equal(odd.cloudfront.finds.length, 1); assert.equal(odd.cloudfront.unlocked, true, 'an opened find counts as found');
  assert.equal(ensureCloudfront({ cloudfront: 5 } as any).finds.length, 0);
});

test('exact resume (module): mid-split, mid-rain and mid-wave the record round-trips and plays on; another area keeps only the waits', () => {
  const A = stub({ awake: true, foes: [[0, 6.6], [.5, 6.6]] }); tick(A.g, A.clock); press(A.g, A.clock); tick(A.g, A.clock, secs(S.cooldown + .1)); A.g.cloudfront.waveAt = 0; assert.equal(press(A.g, A.clock), 'split+wave'); tick(A.g, A.clock, secs(.25));
  const K = A.g.cloudfront; assert.equal(cloudsLive(A.g), 6); assert.ok(liveCloudfront(A.g).waves === 1 && liveCloudfront(A.g).puddles > 0, 'mid-split, mid-rain and mid-wave');
  const rec = JSON.parse(JSON.stringify(savedCloudfront(A.g, A.clock.t)));
  const B = stub({ awake: true, foes: [[0, 6.6], [.5, 6.6]] }); B.g.enemies = A.g.enemies.map((e: any) => ({ ...e })); B.clock.t = A.clock.t; restoreCloudfront(B.g, rec, B.clock.t);
  assert.deepEqual(savedCloudfront(B.g, B.clock.t), savedCloudfront(A.g, A.clock.t), 'every saved number back');
  for (let i = 0; i < secs(1); i++) { tick(A.g, A.clock); tick(B.g, B.clock); }
  assert.deepEqual(B.g.enemies.map((e: any) => [e.x, e.y, e.hp]), A.g.enemies.map((e: any) => [e.x, e.y, e.hp]), 'the wave plays on identically (the foes beyond the clouds\' reach)');
  const clk = (q: any) => q.clouds.map((c: any) => [c.on, +c.life.toFixed(6)]); assert.deepEqual(clk(B.g.cloudfront), clk(K), 'the extras\' clocks run on (the save keeps milliseconds)');
  const Cg = stub({ awake: true }); const Kc = restoreCloudfront(Cg.g, { ...rec, where: 'elsewhere' }, 5000); assert.equal(cloudsLive(Cg.g), 1, 'another area: the clouds re-form over her'); assert.ok(Kc.readyAt > 5000, 'the wait runs on');
  assert.equal(liveCloudfront(Cg.g).puddles, 0); const Dg = stub({ awake: true }); assert.equal(restoreCloudfront(Dg.g, { v: 9, ready: 3 }, 0).readyAt, 0, 'an unknown record is dropped'); assert.equal(cloudsLive(Dg.g), 1);
  clearCloudfront(A.g); assert.deepEqual(liveCloudfront(A.g), { clouds: 0, bolts: 0, puddles: 0, waves: 0, bursts: 0 });
});

test('bounded: every press with every cooldown wiped each frame for 60 s, awakened, a crowd: fixed pools, no NaN, nothing grows', () => {
  const foes: number[][] = []; for (let i = 0; i < 14; i++) foes.push([Math.cos(i) * (1.5 + i * .3), Math.sin(i * 1.3) * (1 + i * .25)]);
  const { g, clock } = stub({ awake: true, foes }); tick(g, clock); const K = g.cloudfront;
  const sizes = () => [K.clouds.length, K.bolts.length, K.puddles.length, K.waves.length, K.bursts.length, K.picks.length, ...K.waves.map((w: any) => w.hits.length)]; const size = sizes(); let peak = 0;
  for (let i = 0; i < secs(60); i++) { K.readyAt = 0; K.popAt = 0; K.waveAt = 0; press(g, clock, { x: Math.cos(i), y: Math.sin(i) }); tick(g, clock); g.player.x = 10 + Math.sin(i / 50) * 3;
    for (const c of K.clouds) if (c.on) assert.ok([c.x, c.y, c.z, c.t].every(Number.isFinite), `finite cloud at ${i}`);
    for (const w of K.waves) if (w.on) assert.ok([w.x, w.y, w.dx, w.power].every(Number.isFinite)); for (const d of K.puddles) if (d.on) assert.ok([d.x, d.y, d.r].every(Number.isFinite));
    const L = liveCloudfront(g); peak = Math.max(peak, L.clouds); assert.ok(L.clouds <= 6 && L.bolts <= C.pools.bolts && L.puddles <= C.pools.puddles && L.waves <= C.pools.waves && L.bursts <= C.pools.bursts);
    for (const e of g.enemies) { assert.ok(Number.isFinite(e.hp) && Number.isFinite(e.x)); e.hp = 1e6; if (Math.hypot(e.x - 10, e.y - 10) > 12) { e.x = 12; e.y = 10; } } }
  assert.deepEqual(sizes(), size, 'the pools never grow'); assert.equal(peak, 6); assert.ok(Number.isFinite(K.budget) && K.budget <= C.pulse.burst);
  const rec = savedCloudfront(g, clock.t); assert.ok(JSON.stringify(rec).length < 8000, 'a small record'); assert.ok(rec.soaked.length <= 24);
});

test('both views draw it with no NaN; Close View lifts solid models within budget; reduced motion tones the flashes down; the HUD shows its cost', () => {
  const { g, clock } = stub({ awake: true, foes: [[2, 0], [3, 1], [0, 3]] }); tick(g, clock); press(g, clock); tick(g, clock, secs(1.1));
  const calls = { nan: 0, n: 0, alpha: [] as number[] }, noop = () => {};
  const ctx: any = new Proxy({ canvas: { width: 800, height: 600 } }, { get(t: any, k) { if (k in t) return t[k]; return (...a: any[]) => { calls.n++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) calls.nan++; }; }, set(t: any, k, v) { if (k === 'globalAlpha') calls.alpha.push(v); t[k] = v; if (typeof v === 'number' && !Number.isFinite(v)) calls.nan++; return true; } });
  const toScreen = (p: any) => [p.x * 40, p.y * 40];
  for (let i = 0; i < 30; i++) { tick(g, clock); g.lastUpdateNow = clock.t; for (const still of [false, true]) { g.presentation = { reduceMotion: still }; drawCloudGround(ctx, g, toScreen, 40, clock.t / 1000); drawCloudfront(ctx, g, toScreen, 40, clock.t / 1000); } }
  assert.equal(calls.nan, 0); assert.ok(calls.n > 500);
  const kinds: string[] = []; const floor = { captureActor: (v: any) => { kinds.push(v.pres.kind); assert.ok([v.x, v.y, v.lift, v.pres.yaw, v.pres.scale].every(Number.isFinite)); return true; } };
  for (let i = 0; i < 40; i++) { tick(g, clock); drawCloudfront(ctx, g, toScreen, 40, clock.t / 1000, floor); }
  for (const k of ['cloudfrontRainCloud', 'cloudfrontCloud']) assert.ok(kinds.includes(k), `lifted ${k}`); assert.ok(kinds.some((k) => /^cloudfrontRain\d$/.test(k)), 'the rain curtain'); assert.ok(kinds.some((k) => /^cloudfrontBolt\d$/.test(k)), 'a bolt');
  assert.ok(g.cloudfront.clouds.every((c: any) => c.view.solid === true), 'the clouds stand solid (never faded or dithered)');
  for (const [k, n] of Object.entries(CLOUD_TRIANGLES)) assert.ok(n > 0 && n <= 256, `${k}: ${n} triangles`);
  for (const k of Object.keys(CLOUD_MODELS)) assert.ok(CLOSE_VIEW_EFFECT_MODELS[k], `${k} registered`);
  g.cloudfront.light = 1; g.presentation = {}; const bright = cloudLight(g); g.presentation = { reduceMotion: true }; const calm = cloudLight(g); assert.ok(bright > calm && calm > 1, 'a bolt brightens the scene, less under reduced motion');
  assert.match(readFileSync('src/close-view.ts', 'utf8'), /cloudLight\(g\)/);
  drawCloudStd(ctx, 50, 50, 20, 0, 1, true, true); drawStormBell(ctx, { x: 2, y: 2, state: 'closed' }, 32, 500); drawStormBell(ctx, { x: 2, y: 2, state: 'opened' }, 32, 0); assert.equal(calls.nan, 0);
  g.presentation = {}; assert.match(cloudLabel(g, clock.t) || '', /⟲|☁/); g.cloudfront.readyAt = 0; g.cloudfront.waveAt = 0; assert.match(cloudLabel(g, clock.t) || '', /☁\d\/6/);
  assert.equal(cloudLabel({ save: { equipment: {} } }, 0), null);
});

// ---------------------------------------------------------------- integration (a full Game; at most two)
test('in the game: Focus scales it; Attack never touches the Cloudfront (even as the active slot) and swings the weapon as ever; Shock lands on the next weapon hit; a save resumes mid-split', async () => {
  const { Game } = await import('../src/game.ts'); const { createCombatant } = await import('../src/combat.ts'); const { serializeSave, deserializeSave } = await import('../src/persistence.ts');
  const arena = (focus = 1, awake = true) => {
    const s: any = freshSave(); s.seed = 'CLOUD-GAME'; s.level = 15; s.stats.Focus = focus; s.equipment.secondary = { ...cloudItem(s, 0), ...(awake ? { awakened: { ...AWAKE } } : {}) };
    const g: any = new Game(s, 0); g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: TILES() }; g.area = 'dungeon';
    Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
    g.enemies = [[1, 0], [2.5, .5]].map(([x, y], i) => Object.assign(createCombatant('rootBrute', 10 + x, 10 + y), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], unique: true }));
    return { g, s, clock: { t: 1000 } };
  };
  const frame = (g: any, c: any) => { g.player.invulnerableUntil = c.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, c.t); c.t += DT * 1000; };
  { const a = arena(1), b = arena(20); assert.ok(b.g.cloudPower(0) > a.g.cloudPower(0) * 1.5, 'Focus scales it (a magic tool)'); }
  const { g, s, clock } = arena(10); frame(g, clock);
  // Attack with the primary weapon: the weapon swings as ever; no wave, no split
  const ready0 = g.player.attackReadyAt || 0; g.attackAction = 'attack'; try { g.primaryAttack(clock.t, { x: 1, y: 0 }); } finally { g.attackAction = null; }
  assert.ok((g.player.attackReadyAt || 0) > ready0, 'the weapon\'s own attack happened'); assert.equal(liveCloudfront(g).waves, 0, 'no wave from Attack'); assert.equal(cloudsLive(g), 1, 'no split from Attack');
  // the tool as the active slot (Tim, 2026-12-04, revised): Attack, pressed or held, does nothing to the Cloudfront: no split, no pop, no wave, no pose
  s.activeWeaponSlot = 'secondary'; for (let i = 0; i < 5; i++) { g.primaryAttack(clock.t, null); frame(g, clock); }
  assert.equal(cloudsLive(g), 1, 'no split from Attack'); assert.equal(liveCloudfront(g).waves, 0, 'never the wave from Attack'); assert.equal(g.cloudfront.dance.key, '', 'no pose from Attack'); assert.equal(g.cloudfront.readyAt, 0, 'no cooldown spent');
  s.activeWeaponSlot = 'primary';
  // the Tool button: the split, and the wave rides along
  assert.ok(g.fireSecondary(clock.t, { x: 1, y: 0 }, 'tool')); assert.equal(cloudsLive(g), 3); assert.equal(liveCloudfront(g).waves, 1, 'the Tool button sends it'); assert.equal(g.cloudfront.dance.key, 'nw', 'the first split strikes the up-left pose');
  assert.equal(g.player.attackVisual?.toolAppearance?.kind === 'cloudfront', false, 'no generic tool raise');
  g.cloudfront.readyAt = 0; assert.ok(g.fireSecondary(clock.t, { x: 1, y: 0 }, 'tool')); assert.equal(cloudsLive(g), 6);
  // Shock: the next weapon hit on a shocked foe lands harder (hit-cast-passives.ts passiveHit), once
  const e = g.enemies[1]; for (let i = 0; i < 80 && !shocked(e, clock.t); i++) frame(g, clock); assert.ok(shocked(e, clock.t), 'the bolts shock it');
  const hp0 = e.hp; g.landHit(e, 100, clock.t, 'melee'); assert.ok(hp0 - e.hp > 0, 'the bonus lands'); assert.equal(shocked(e, clock.t), false, 'taken');
  const hp1 = e.hp; g.landHit(e, 100, clock.t, 'melee'); assert.ok(hp1 - e.hp < hp0 - e.hp + 1e-9 || hp1 === e.hp, 'once');
  // a save mid-split and mid-wave resumes: the extras, their clocks, the wave and the waits
  for (let i = 0; i < 5; i++) frame(g, clock);
  const raw = serializeSave(g.exportSnapshot(clock.t)), s2: any = deserializeSave(raw); assert.ok(s2.session.playerRuntime.cloudfront, 'saved');
  assert.deepEqual(Object.keys(s2.cloudfront).sort(), ['finds', 'unlocked', 'v'], 'no cloud in the durable record');
  const B: any = new Game(s2, clock.t); B.map = g.map; B.area = g.area; B.enemies = g.enemies.map((q: any) => ({ ...q })); Object.assign(B.player, { x: g.player.x, y: g.player.y, hp: g.player.hp, invulnerableUntil: 1e15 });
  restoreCloudfront(B, s2.session.playerRuntime.cloudfront, clock.t); assert.equal(cloudsLive(B), 6); assert.equal(liveCloudfront(B).waves, liveCloudfront(g).waves);
  assert.deepEqual(savedCloudfront(B, clock.t).clouds.map((c: any) => c.life), savedCloudfront(g, clock.t).clouds.map((c: any) => c.life));
  const cb = { t: clock.t }; for (let i = 0; i < 20; i++) frame(B, cb); assert.ok(B.enemies.every((q: any) => Number.isFinite(q.hp)));
});
