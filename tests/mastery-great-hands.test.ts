// Movement Mastery's great hands (Tim, 2026-12-28; quandrix-staff.ts QUANDRIX.giant, movement-mastery.ts Pull): with the Quandrix
// Staff in hand a dodge whose pops strike raises a great Mage Hand (at most `max`, a lone boss included), every pop feeds every
// hand and they swell as they live, the hands creep toward the target, and a hold of the staff (a plain staff's too) summons them
// to slam it as one; a hand never slammed collapses at the end of its life. Every blow builds Encumbered. With the Mage's Hand
// passive too, each hand is a pull field and Encumbered stacks twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVEMENT_MASTERY, masteryPopHit, MASTERY_TEXT } from '../src/movement-mastery.ts';
import { QUANDRIX, liveGiants, liveHands, giantPop, giantPresentation, giantScale, drawQuandrix, pressHold, giantFill, giantTell, burstPresentation, GREAT_HAND_MAPS, GREAT_HAND_TELL } from '../src/quandrix-staff.ts';
import { QUANDRIX_HAND_MODELS } from '../src/close-view-models.ts';
import { MESH_FLOATS } from '../src/close-view-mesh.ts';
import { ENCUMBERED, encumberedStacks, encumberedLeft, vulnScale, foeDealtScale, pullMeterOf, encumberThreshold, encumberTierOf, passiveMarkOf } from '../src/hit-cast-passives.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant, wayfarerDamage } from '../src/combat.ts';
import { BOSS_ECHO } from '../src/echoes.ts';
import { snapshotSave, splitSnapshot, assembleSave } from '../src/persistence.ts';

const M = MOVEMENT_MASTERY, G = QUANDRIX.giant, MH = `field:${QUANDRIX.passive}`;
const staff = () => ({ id: 'primary-qs-test', name: 'Quandrix Staff', slot: 'primary', power: 30, basePower: 30, upgradeRank: 0, property: 'steady', tier: 'rare', affixes: [] });
function arena({ passives = [M.key], primary = staff, foes = [[13, 10], [13, 11.5]], hp = 1e6, awakened = false } = {}) {
  const s: any = freshSave(); s.seed = 'GIANTS'; s.level = 30; s.stats = { ...s.stats, Might: 1, Finesse: 1, Focus: 20 };
  if (primary) s.equipment.primary = primary(); if (awakened) s.equipment.primary.awakened = { resonance: 'x', version: 1 };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.extra = { passive: 4, echo: 0 }; s.lattice.passives = [...passives];
  s.echoes.owned[BOSS_ECHO.caveIn.id] = true; s.echoes.equipped = [BOSS_ECHO.caveIn.id];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon';
  Object.assign(g.player, { x: 10, y: 10, facing: 'right', stamina: 60, hp: 80, invulnerableUntil: 1e15 }); s.maxStamina = 60; s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([x, y], i) => Object.assign(createCombatant('rootBrute', x, y), { id: `foe-${i}`, hp, maxHp: hp, damage: 0, cooldown: 1e9, speed: 0, speedMultiplier: 1e-6, aggro: true, meleePatterns: [] }));
  return { s, g, p: g.player };
}
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
function run(g, from, ms, held = (t) => false) { let t = from; for (; t < from + ms; t += 50) { g.player.invulnerableUntil = t + 1e6; g.update(.05, { state: { x: 0, y: 0 }, consume: () => false, held: (k) => k === 'attack' && held(t) }, t); } return t; }
const giants = (g) => (g.quandrix?.giants || []).filter((h) => h.on);
const taken = (e) => e.maxHp - e.hp;
const press = (g, t) => { g.attackAction = 'attack'; try { return g.primaryAttack(t, { x: 1, y: 0 }); } finally { g.attackAction = null; } };

test('the numbers live in one frozen table; the text names the hands', () => {
  assert.ok(Object.isFrozen(G) && Object.isFrozen(G.slam) && Object.isFrozen(G.field));
  assert.ok(G.max >= 3 && G.max <= 4, 'a strict cap of 3-4'); assert.ok(G.levels > 1 && G.spawnGapMs > 0 && G.feedGapMs > 0 && G.life >= 10 && G.life <= 12 && G.warn > 0 && G.warn < G.life);
  assert.ok(G.storeCap > G.spawn && G.swell > 0 && G.swell < .2 && G.feed > 0, 'a bounded store, a slow swell');
  assert.equal(M.pull.hands, true); assert.ok(/great Mage Hand/.test(MASTERY_TEXT.mastery)); assert.equal(ENCUMBERED.maxStacks, 2);
});

test('a pop raises a great hand; a later dodge raises another whatever foe it struck; at most `max`; the level follows the store', () => {
  const { g } = arena({ foes: [[13, 10], [13, 11.5], [13, 13], [13, 14.5], [13, 16]] });
  g.update(.05, idle, 1000); const [a] = g.enemies;
  assert.equal(masteryPopHit(g, a, 40, 10.5, 10.45, 1000), 'pull'); assert.equal(liveGiants(g), 1);
  const h = giants(g)[0]; assert.equal(h.origin, a.id); assert.equal(h.level, 1); assert.ok(Math.abs(h.store - 40 * G.spawn) < 1e-9); assert.equal(h.base, 40);
  const d = Math.hypot(h.x - (a.x + .5), h.y - (a.y + .45)); assert.ok(Math.abs(d - (G.rest + Math.max(.28, Number(a.bodyRadius) || .38) * .5)) < 1e-9, `on its foe's near side, where its creep rests (${d})`);
  assert.ok(Math.hypot(h.x - 10.5, h.y - 10.45) < Math.hypot(a.x + .5 - 10.5, a.y + .45 - 10.45), 'toward the Wayfarer');
  masteryPopHit(g, a, 40, 10.5, 10.45, 1100); assert.equal(liveGiants(g), 1, 'one new hand a dodge (the spawn gap)'); assert.ok(Math.abs(h.store - 40 * G.spawn) < 1e-9, 'the feed gap holds');
  giantPop(g, a, 40, 1000 + G.spawnGapMs + 10); assert.equal(liveGiants(g), 2, 'the same foe raises a second hand on the next dodge');
  assert.ok(Math.abs(h.store - 40 * (G.spawn + G.feed)) < 1e-9, 'and feeds the first');
  const s0 = giantScale({ level: 1 }); for (let i = 0; i < 40; i++) giantPop(g, g.enemies[1 + i % 4], 40, 3000 + i * 1000);
  assert.equal(liveGiants(g), G.max, 'never past the cap'); assert.equal(h.level, G.levels, 'grown to its level cap');
  for (const q of giants(g)) { assert.ok(q.store <= q.base * G.storeCap + 1e-9, 'the store capped'); assert.ok(giantScale(q) >= s0); }
  assert.ok(giantScale(h) > s0, 'drawn larger');
});

test('a lone boss: three dodges raise three hands, a fourth only feeds them', () => {
  const { g } = arena({ foes: [[13, 10]] }); g.update(.05, idle, 1000); const boss = g.enemies[0]; Object.assign(boss, { boss: true, bodyRadius: .7 });
  let t = 1000; for (let i = 0; i < 3; i++) { assert.equal(masteryPopHit(g, boss, 50, 10.5, 10.45, t), 'pull'); assert.equal(liveGiants(g), i + 1, `dodge ${i + 1}`); t += 800; }
  const before = giants(g).map((q) => q.store); masteryPopHit(g, boss, 50, 10.5, 10.45, t);
  assert.equal(liveGiants(g), G.max, 'still three'); giants(g).forEach((q, i) => assert.ok(q.store > before[i], 'each fed'));
  assert.ok(giants(g).every((q) => q.origin === boss.id), 'all on the boss');
});

test('any pop feeds every hand: pops on other foes grow them all, each once a feed gap', () => {
  const { g } = arena({ foes: [[13, 10], [13, 12], [13, 14], [13, 16]] }); g.update(.05, idle, 1000); const [a, b, c, d] = g.enemies;
  giantPop(g, a, 40, 1000); giantPop(g, b, 40, 2000); assert.equal(liveGiants(g), 2);
  const [h1, h2] = giants(g); const s1 = h1.store, s2 = h2.store;
  giantPop(g, d, 40, 2100); assert.equal(h1.store, s1, 'fed by this dodge already (its feed gap)'); assert.equal(h2.store, s2);
  const t = 2000 + G.feedGapMs + 1; giantPop(g, d, 40, t);
  assert.ok(Math.abs(h1.store - (s1 + 40 * G.feed)) < 1e-9 && Math.abs(h2.store - (s2 + 40 * G.feed)) < 1e-9, 'a pop on a foe with no hand of its own feeds them both');
  giantPop(g, c, 40, t + 10); assert.ok(Math.abs(h1.store - (s1 + 40 * G.feed)) < 1e-9, 'each once a feed gap');
  giantPop(g, c, 400, t + G.feedGapMs + 1); assert.equal(h1.base, 400, 'a larger pop raises the base (and the cap)');
});

test('the hands swell while they live: held longer, they store more', () => {
  const { g } = arena({ foes: [[20, 10]] }); g.update(.05, idle, 1000); const e = g.enemies[0];
  g.quandrixTarget = () => e; giantPop(g, e, 100, 1000); const h = giants(g)[0]; h.power = 0; const s0 = h.store;
  run(g, 1050, 4000); assert.ok(Math.abs(h.store - (s0 + 100 * G.swell * 4)) < 100 * G.swell * .2, `about ${G.swell} of its base a second (${s0} -> ${h.store})`);
  run(g, 5050, 60000); assert.equal(liveGiants(g), 0, 'and still it collapses at the end of its life');
});

test('the creep follows the lock; at the end of its life a hand collapses where it is for its fade share', () => {
  const { g } = arena({ foes: [[12, 10], [12, 13]] }); g.update(.05, idle, 1000); const [a, b] = g.enemies;
  g.quandrixTarget = () => b; giantPop(g, a, 100, 1000); const h = giants(g)[0]; const y0 = h.y; h.power = 0;
  let t = run(g, 1050, 2000); assert.ok(h.y > y0 + .8, `toward the lock (${y0} -> ${h.y})`); assert.ok(Math.abs(G.speed * 2 - (h.y - y0)) < .3, 'slowly: about its speed');
  for (let i = 0; i < 6; i++) { g.quandrix.giantAt = t; giantPop(g, b, 100, t); t = run(g, t, 1000); } assert.equal(liveGiants(g), 1, 'fed (pops of the same dodge: no new hand): still alive'); // feeding never extends its life
  t = run(g, t, (G.life - 8.5) * 1000); assert.equal(liveGiants(g), 1, 'alive just before its end'); const store = h.store, bt = taken(b);
  for (let k = 0; k < 20 && liveGiants(g); k++) t = run(g, t, 50); assert.equal(liveGiants(g), 0, 'collapsed at the end of its life'); assert.ok(h.age <= G.life + .06);
  assert.ok(taken(b) - bt >= wayfarerDamage(store * G.fade) - 1, `the collapse claps the foe it rests on (${taken(b) - bt})`);
  assert.equal(g.quandrix.flashes.filter((f) => f.life > 0 && f.kind === 'collapse').length, 1, 'its collapse burst');
});

test('the plain staff (no Mage\'s Hand, not awakened): a hold summons and slams the great hands, its tap still thrown at once', () => {
  const { g } = arena({ foes: [[14, 10], [13, 13]] }); g.update(.05, idle, 1000); const [target, b] = g.enemies; g.quandrixTarget = () => target;
  giantPop(g, b, 200, 1000); giantPop(g, b, 200, 2000); for (const q of giants(g)) q.power = 0; assert.equal(liveGiants(g), 2); assert.equal(pressHold(g), 'giants');
  const stores = giants(g).reduce((n, q) => n + q.store, 0), pre = taken(target);
  press(g, 2100); assert.equal(liveHands(g), 1, 'the tap\'s own hand is out at once');
  const t = run(g, 2100, 1600, (tt) => tt < 2700); assert.equal(liveGiants(g), 0, 'slammed'); assert.equal(g.quandrix.hold.on, false, 'no hold of its own');
  assert.ok(taken(target) - pre >= wayfarerDamage(stores * (1 + G.slam.combo)) - 1, `the slam lands (${taken(target) - pre})`);
  assert.equal(pressHold(g), null, 'no hands: no hold');
});

test('the plain staff with no great hands: a tap and a held press are exactly the plain tap', () => {
  const trace = (passives) => { const { g } = arena({ passives }); g.update(.05, idle, 1000); const out = [];
    for (const [at, hold] of [[1100, 0], [1700, 900], [3000, 0]]) { press(g, at); assert.ok(liveHands(g) >= 1, 'never eaten'); out.push(liveHands(g), g.quandrix.press.on, g.player.attackReadyAt); run(g, at, 500, (tt) => tt < at + hold); }
    out.push(...g.quandrix.hands.filter((h) => h.on).map((h) => [h.x.toFixed(6), h.y.toFixed(6)].join())); return { out, hold: g.quandrix.hold.on, summon: g.quandrix.summon.on }; };
  const mm = trace([M.key]), none = trace([]);
  assert.deepEqual(mm, none, 'Movement Mastery with no hands out changes nothing'); assert.equal(mm.out[1], false, 'no press kept waiting'); assert.equal(mm.hold, false);
});

test('without Movement Mastery, or without the staff, no hand is made; the staff alone is unchanged', () => {
  const off = arena({ passives: [] }); off.g.update(.05, idle, 1000); masteryPopHit(off.g, off.g.enemies[0], 40, 10.5, 10.45, 1000); assert.equal(liveGiants(off.g), 0);
  off.g.update(.05, { state: { x: 0, y: 0 }, held: () => false, consume: (k) => k === 'dodge' }, 1050); run(off.g, 1100, 1500); assert.equal(liveGiants(off.g), 0, 'a real dodge: no hand');
  const focus = arena({ primary: null }); focus.g.update(.05, idle, 1000);
  assert.equal(masteryPopHit(focus.g, focus.g.enemies[0], 40, 10.5, 10.45, 1000), 'pull', 'Focus highest is still Pull'); assert.equal(focus.g.quandrix?.giants ? liveGiants(focus.g) : 0, 0, 'no staff: no hand');
  assert.equal(focus.g.encumberStacks(1000), 1);
});

test('a real dodge with a pop Echo raises a hand; it creeps toward the target and strikes, building Encumbered', () => {
  const { g } = arena({ foes: [[11.2, 10], [14, 10]] });
  g.update(.05, idle, 1000); g.update(.05, { state: { x: 0, y: 0 }, held: () => false, consume: (k) => k === 'dodge' }, 1050);
  let t = run(g, 1100, 400); assert.ok(liveGiants(g) >= 1, 'a pop raised a hand');
  const h = giants(g)[0], target = g.quandrixTarget(); assert.ok(target, 'a target');
  const d0 = Math.hypot(h.x - (target.x + .5), h.y - (target.y + .45)); const before = target === g.enemies.find((e) => e.id === h.origin) ? null : d0;
  const hit0 = g.enemies.map(taken); t = run(g, t, 2000);
  if (before !== null) assert.ok(Math.hypot(h.x - (target.x + .5), h.y - (target.y + .45)) < d0, 'crept toward the target');
  assert.ok(Math.hypot(h.x - (target.x + .5), h.y - (target.y + .45)) <= G.rest + 1 + 1e-6, 'resting on its target');
  assert.ok(g.enemies.some((e, i) => taken(e) > hit0[i]), 'its touch strikes'); assert.ok(g.enemies.some((e) => encumberedLeft(e) > 0 || pullMeterOf(e) > 0), 'Encumbered building');
});

test('the hold summons them: one slam of every store on the target, pass-through hits on the way, Encumbered built', () => {
  const { g } = arena({ passives: [M.key, MH], foes: [[13, 10], [13, 13], [16, 10], [14.5, 10]] }); g.update(.05, idle, 1000);
  const [a, b, target, between] = g.enemies; g.quandrixTarget = () => target;
  giantPop(g, a, 200, 1000); giantPop(g, b, 200, 1000 + G.spawnGapMs + 1); assert.equal(liveGiants(g), 2);
  for (const q of giants(g)) { q.x = q.origin === a.id ? 12 : 13.5; q.y = 10.45; q.power = 0; } // the first in line with `between`, the second off it; no creep ticks
  const stores = giants(g).reduce((n, q) => n + q.store, 0), pre = g.enemies.map(taken);
  g.quandrixTarget = () => target; g.quandrix && (g.quandrix.summon.on = false);
  // a real held press with Mage's Hand: the fist hold begins, and the great hands fly in
  press(g, 1500); let t = run(g, 1500, 1000, (tt) => tt < 2400);
  assert.equal(liveGiants(g), 0, 'all slammed');
  const slam = stores * (1 + G.slam.combo * 1);
  assert.ok(taken(target) - pre[2] >= wayfarerDamage(slam) - 1, `the target takes the whole slam (${taken(target) - pre[2]} >= ${slam})`);
  assert.ok(taken(between) - pre[3] >= wayfarerDamage(200 * G.slam.pass) - 1, 'a foe on the way is struck as it passes');
  assert.ok(pullMeterOf(target) > 0 || encumberedStacks(target) > 0, 'the slam builds Encumbered'); assert.ok(pullMeterOf(between) > 0, 'so does the pass');
});

test('Encumbered: one stack without the Mage\'s Hand passive; two with it, doubling its effect, tiers raised and the calm-down respected', () => {
  const one = arena(); one.g.update(.05, idle, 1000); const e1 = one.g.enemies[0], th = encumberThreshold(e1, null, 0);
  assert.equal(one.g.encumberStacks(1000), 1); one.g.pullBuild(e1, th, 1000); assert.equal(encumberedStacks(e1), 1); one.g.pullBuild(e1, th * 10, 1000); assert.equal(encumberedStacks(e1), 1, 'single stack');
  assert.ok(Math.abs(vulnScale(e1, 1000) - ENCUMBERED.takenMul) < 1e-9); assert.ok(Math.abs(foeDealtScale(e1) - ENCUMBERED.dealtMul) < 1e-9);
  const two = arena({ passives: [M.key, MH] }); two.g.update(.05, idle, 1000); const e = two.g.enemies[0];
  assert.equal(two.g.encumberStacks(1000), 2);
  two.g.pullBuild(e, th, 1000); assert.equal(encumberedStacks(e), 1);
  two.g.pullBuild(e, th, 1000); assert.equal(encumberedStacks(e), 1, 'the second stack needs the next tier\'s threshold');
  two.g.pullBuild(e, encumberThreshold(e, null, 1) - th + 1, 1000); assert.equal(encumberedStacks(e), 2, 'two stacks');
  two.g.pullBuild(e, th * 100, 1000); assert.equal(encumberedStacks(e), 2, 'never three');
  assert.ok(Math.abs(vulnScale(e, 1000) - (1 + 2 * (ENCUMBERED.takenMul - 1))) < 1e-9, '+10% taken'); assert.ok(Math.abs(foeDealtScale(e) - (1 - 2 * (1 - ENCUMBERED.dealtMul))) < 1e-9, '-10% dealt');
  // the clocks run down and the tier calms only once no stack is left
  let t = run(two.g, 1050, 4000); assert.equal(encumberedStacks(e), 2);
  t = run(two.g, t, ENCUMBERED.durationMs); assert.equal(encumberedStacks(e), 0, 'both ran out'); assert.ok(encumberedLeft(e) === 0);
  const r = passiveMarkOf(e); r.enc = .1; r.enc2 = 9; const tier = encumberTierOf(e); assert.ok(tier >= 2, 'each proc raised the tier');
  t = run(two.g, t, 7000); assert.equal(encumberedStacks(e), 1, 'one stack left'); assert.equal(encumberTierOf(e), tier, 'no calm-down while a stack is left');
  t = run(two.g, t, 2500 + 7000); assert.equal(encumberedStacks(e), 0); assert.ok(encumberTierOf(e) < tier, 'calmed once none is left');
  // the other passives: Mage's Hand without Movement Mastery stays at one
  const mh = arena({ passives: [MH] }); mh.g.update(.05, idle, 1000); assert.equal(mh.g.encumberStacks(1000), 1);
});

test('with Mage\'s Hand each great hand is a pull field (never an anchored foe); without it, none', () => {
  const pullOf = (passives) => { const { g } = arena({ passives, foes: [[12, 10], [12, 11.8], [12, 8.2]] }); g.update(.05, idle, 1000); const [a, b, c] = g.enemies; c.boss = true;
    g.quandrixTarget = () => a; giantPop(g, a, 40, 1000); const h = giants(g)[0]; h.power = 0; const bd = Math.hypot(b.x + .5 - h.x, b.y + .45 - h.y), cy = c.y; run(g, 1050, 1500);
    return { moved: bd - Math.hypot(b.x + .5 - h.x, b.y + .45 - h.y), boss: c.y - cy }; };
  const off = pullOf([M.key]), on = pullOf([M.key, MH]);
  assert.ok(Math.abs(off.moved) < 1e-6, 'no field without the passive'); assert.ok(on.moved > .5, `drawn in (${on.moved})`); assert.ok(Math.abs(on.boss) < 1e-3, 'a boss holds its ground');
});

test('the Mage Hand without Movement Mastery is unchanged: no great hands from a tap, a hold or a dodge', () => {
  const { g } = arena({ passives: [MH] }); g.update(.05, idle, 1000);
  press(g, 1100); let t = run(g, 1100, 1500, (tt) => tt < 1900);
  g.update(.05, { state: { x: 0, y: 0 }, held: () => false, consume: (k) => k === 'dodge' }, t); t = run(g, t + 50, 1500);
  assert.equal(liveGiants(g), 0); assert.equal(masteryPopHit(g, g.enemies[0], 40, 10.5, 10.45, t), '');
});

test('runtime only: a save carries no hands and loads clean; nothing moves while the game is not updated; an area change drops them', () => {
  const { g, s } = arena(); g.update(.05, idle, 1000); giantPop(g, g.enemies[0], 40, 1000); const h = giants(g)[0]; const x = h.x, y = h.y;
  const { main, puts } = splitSnapshot(snapshotSave(g.exportSnapshot(1000))); assert.ok(!JSON.stringify(main).includes('giant'), 'never saved');
  const g2: any = new Game(assembleSave(structuredClone(main), new Map(structuredClone(puts))), 0); assert.equal(g2.quandrix ? liveGiants(g2) : 0, 0, 'a reload starts with none');
  assert.equal(h.x, x); assert.equal(h.y, y); // paused: no update, no change
  g.quandrix.where = 'elsewhere'; g.update(.05, idle, 1100); assert.equal(liveGiants(g), 0, 'leaving the place drops them');
});

test('presentation: a larger glowing hand in both views, its glow and size with its store, the collapse tell, one reused record, reduced motion still', () => {
  const { g } = arena(); g.update(.05, idle, 1000); giantPop(g, g.enemies[0], 40, 1000); const h = giants(g)[0];
  const q = giantPresentation(h); assert.equal(q.kind, 'quandrixGreatHand'); assert.ok(q.scale >= G.view.scale && q.scale <= 4); assert.equal(giantPresentation(h), q, 'the same record'); assert.ok(q.lift > .25, `a great hand floats above the ground in Close View (lift ${q.lift})`);
  assert.equal(h.cap.solid, true, 'Close View never dithers it'); assert.equal(q.alpha, 1);
  assert.ok(QUANDRIX_HAND_MODELS.quandrixGreatHand && QUANDRIX_HAND_MODELS.quandrixGreatFist && QUANDRIX_HAND_MODELS.quandrixGreatSlam, 'its own models');
  for (const k of ['quandrixGreatHand', 'quandrixGreatFist', 'quandrixGreatSlam']) { const tri = QUANDRIX_HAND_MODELS[k].reduce((n, p) => n + p.mesh.length / MESH_FLOATS / 3, 0); assert.ok(tri > 0 && tri <= 232, `${k}: ${tri} triangles`); assert.ok(QUANDRIX_HAND_MODELS[k].every((p) => p.lit === true), `${k} lit from within`); }
  const dim = giantPresentation(h).paletteMap; h.store = h.base * G.storeCap; h.level = G.levels; const bright = giantPresentation(h).paletteMap;
  assert.equal(giantFill(h), 1); assert.notEqual(dim, bright, 'brighter as its store fills'); assert.equal(bright, GREAT_HAND_MAPS[G.levels]);
  assert.ok(giantPresentation(h).scale > G.view.scale * G.view.cv * .99); assert.ok(giantPresentation(h).scale <= 4, 'within the actor scale clamp');
  assert.equal(giantTell(h), 0); h.age = G.life - G.warn / 2; assert.ok(Math.abs(giantTell(h) - .5) < 1e-9, 'the collapse tell in its last `warn` s');
  h.still = true; assert.equal(giantPresentation(h).paletteMap, GREAT_HAND_TELL, 'reduced motion: the tell held, not flickered');
  const calls = { arc: 0, ellipse: 0 }; const ctx: any = new Proxy({}, { get: (o, k) => k === 'arc' || k === 'ellipse' ? () => { calls[k]++; } : typeof k === 'string' && /^[a-z]/.test(k) && !['globalAlpha', 'fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin', 'globalCompositeOperation'].includes(k) ? () => {} : o[k], set: (o, k, v) => { o[k] = v; return true; } });
  g.presentation = { reduceMotion: true }; drawQuandrix(ctx, g, (p) => [p.x * 32, p.y * 32], 32, 1); const n1 = calls.arc + calls.ellipse; calls.arc = calls.ellipse = 0; drawQuandrix(ctx, g, (p) => [p.x * 32, p.y * 32], 32, 2);
  assert.equal(calls.arc + calls.ellipse, n1, 'reduced motion: the same drawing'); assert.ok(calls.arc >= 2 * h.level, 'its level\'s motes');
  let captured = null; drawQuandrix(ctx, g, (p) => [p.x * 32, p.y * 32], 32, 1, { captureActor: (c) => { captured = c; return true; } });
  assert.equal(captured.source, h); assert.equal(captured.sample(), h.view);
  // the slam and the collapse: a burst on the floor, lifted as a model in Close View, from the fixed flash pool
  h.age = G.life + 1; g.update(.05, idle, 1050); const f = g.quandrix.flashes.find((x) => x.life > 0 && x.kind === 'collapse'); assert.ok(f, 'the collapse burst');
  const b = burstPresentation(f); assert.equal(b.kind, 'quandrixGreatHand'); assert.equal(b.paletteMap, GREAT_HAND_TELL); assert.equal(burstPresentation(f), b, 'its one record');
  const kinds = []; drawQuandrix(ctx, g, (p) => [p.x * 32, p.y * 32], 32, 1, { captureActor: (c) => { kinds.push(c.sample()?.kind); return true; } }); assert.ok(kinds.includes('quandrixGreatHand'));
  f.kind = 'giant'; assert.equal(burstPresentation(f).kind, 'quandrixGreatSlam'); f.kind = 'clap'; assert.equal(burstPresentation(f), null, 'only the great hands\' bursts');
});

test('a 60 s soak: dodging every 0.8 s, holding every 3 s, cooldowns wiped: bounded pools, no NaN', () => {
  const { g } = arena({ passives: [M.key, MH], awakened: true, foes: [[12, 10], [13, 11], [12, 12], [14, 9], [15, 10], [13, 8]], hp: 1e9 }); g.update(.05, idle, 1000);
  let t = 1000, dodged = 0, max = 0;
  for (; t < 61000; t += 50) {
    const p = g.player; p.stamina = 60; p.invulnerableUntil = t + 1e6; p.attackReadyAt = 0; p.echoCaveReadyAt = 0; p.masteryBurstAt = 0; p.dodgeReadyAt = 0;
    const dodge = t % 800 === 0, hold = t % 3000 < 600;
    if (t % 3000 === 0) press(g, t);
    g.update(.05, { state: { x: 0, y: 0 }, held: (k) => k === 'attack' && hold, consume: (k) => k === 'dodge' && dodge && (dodged++, true) }, t);
    max = Math.max(max, liveGiants(g));
    for (const h of g.quandrix?.giants || []) if (h.on) { assert.ok([h.x, h.y, h.store, h.level, h.fed, h.age].every(Number.isFinite), 'finite'); assert.ok(h.store <= h.base * G.storeCap + 1e-9 && h.age <= G.life + .1, 'bounded'); }
    for (const e of g.enemies) assert.ok(Number.isFinite(e.hp) && Number.isFinite(e.x) && Number.isFinite(e.y));
  }
  assert.ok(dodged > 50); assert.ok(max >= 1 && max <= G.max, `the pool held (${max})`);
  assert.equal(g.quandrix.giants.length, G.max, 'never grown'); assert.ok(g.quandrix.flashes.length === QUANDRIX.flash.max);
  for (const h of g.quandrix.giants) assert.ok(h.passed.length === G.slam.passMax && h.np <= G.slam.passMax);
});
