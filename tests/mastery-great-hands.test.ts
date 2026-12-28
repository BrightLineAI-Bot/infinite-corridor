// Movement Mastery's great hands (Tim, 2026-12-28; quandrix-staff.ts QUANDRIX.giant, movement-mastery.ts Pull): with the Quandrix
// Staff in hand a dodge pop that strikes a foe raises a great Mage Hand on it (at most `max`), later pops on that foe grow it, the
// hands creep toward the target, and a hold of the staff summons them to slam it as one. Every blow builds Encumbered. With the
// Mage's Hand passive too, each hand is a pull field and Encumbered stacks twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVEMENT_MASTERY, masteryPopHit, MASTERY_TEXT } from '../src/movement-mastery.ts';
import { QUANDRIX, liveGiants, giantPop, giantPresentation, giantScale, drawQuandrix } from '../src/quandrix-staff.ts';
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
  assert.ok(G.max >= 3 && G.max <= 4, 'a strict cap of 3-4'); assert.ok(G.levels > 1 && G.spawnGapMs > 0 && G.feedGapMs > 0 && G.life > 0);
  assert.equal(M.pull.hands, true); assert.ok(/great Mage Hand/.test(MASTERY_TEXT.mastery)); assert.equal(ENCUMBERED.maxStacks, 2);
});

test('a pop raises a great hand on the foe it strikes; pops on that foe grow it and store more; the cap holds', () => {
  const { g } = arena({ foes: [[13, 10], [13, 11.5], [13, 13], [13, 14.5], [13, 16]] });
  g.update(.05, idle, 1000); const [a] = g.enemies;
  assert.equal(masteryPopHit(g, a, 40, 10.5, 10.45, 1000), 'pull'); assert.equal(liveGiants(g), 1);
  const h = giants(g)[0]; assert.equal(h.origin, a.id); assert.equal(h.level, 1); assert.ok(Math.abs(h.store - 40 * G.spawn) < 1e-9);
  assert.ok(Math.hypot(h.x - (a.x + .5), h.y - (a.y + .45)) < 1e-9, 'on its foe');
  masteryPopHit(g, a, 40, 10.5, 10.45, 1100); assert.equal(h.level, 1, 'the feed gap (and the per-foe gap) holds');
  masteryPopHit(g, a, 40, 10.5, 10.45, 1000 + G.feedGapMs + 10); assert.equal(h.level, 2, 'grown'); assert.ok(Math.abs(h.store - 40 * (G.spawn + G.feed)) < 1e-9, 'stored more');
  const s0 = giantScale({ level: 1 }), s2 = giantScale(h); assert.ok(s2 > s0, 'drawn larger');
  for (let i = 0; i < 20; i++) giantPop(g, a, 40, 3000 + i * 1000); assert.equal(h.level, G.levels, 'to its cap'); assert.ok(h.store <= 40 * (G.spawn + G.feed * (G.levels - 1)) + 1e-9, 'the store capped with it');
  // one new hand a dodge; at most `max`, and a full pool does not throw out a fed hand
  giantPop(g, g.enemies[1], 40, 30000); giantPop(g, g.enemies[2], 40, 30000 + G.spawnGapMs / 2);
  assert.equal(liveGiants(g), 2, 'one new hand a spawn gap'); let t;
  t = 40000; for (const e of g.enemies.slice(1)) { giantPop(g, e, 40, t); t += G.spawnGapMs + 1; }
  assert.equal(liveGiants(g), G.max, 'capped'); const seqs = giants(g).map((q) => q.seq);
  giantPop(g, g.enemies[4], 40, t + 5000); assert.deepEqual(giants(g).map((q) => q.seq), seqs, 'freshly fed hands never give way');
  // a hand whose origin has fallen gives way to a new one (and claps as it goes)
  const old = giants(g).find((q) => q.origin === 'foe-1'); g.enemies[1].dead = true; g.enemies[1].hp = 0;
  giantPop(g, g.enemies[4], 40, t + 9000); assert.ok(!giants(g).includes(old) || old.origin !== 'foe-1', 'the fallen foe\'s hand gave way'); assert.equal(liveGiants(g), G.max);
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

test('the creep follows the lock; a hand unfed past its life claps where it is for its fade share', () => {
  const { g } = arena({ foes: [[12, 10], [12, 13]] }); g.update(.05, idle, 1000); const [a, b] = g.enemies;
  g.quandrixTarget = () => b; giantPop(g, a, 100, 1000); const h = giants(g)[0]; const y0 = h.y;
  let t = run(g, 1050, 2000); assert.ok(h.y > y0 + .8, `toward the lock (${y0} -> ${h.y})`); assert.ok(Math.abs(G.speed * 2 - (h.y - y0)) < .3, 'slowly: about its speed');
  const bt = taken(b); t = run(g, t, (G.life + 5) * 1000); assert.equal(liveGiants(g), 0, 'faded');
  assert.ok(taken(b) - bt >= wayfarerDamage(100 * G.fade) - 1, 'the fade clap on the foe it rests on');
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

test('presentation: a larger glowing hand in both views, one reused record, reduced motion still', () => {
  const { g } = arena(); g.update(.05, idle, 1000); giantPop(g, g.enemies[0], 40, 1000); const h = giants(g)[0];
  const q = giantPresentation(h); assert.equal(q.kind, 'quandrixHand'); assert.ok(q.scale >= G.view.scale && q.scale <= 4); assert.equal(giantPresentation(h), q, 'the same record');
  h.level = G.levels; assert.ok(giantPresentation(h).scale > G.view.scale); assert.ok(giantPresentation(h).scale <= 4, 'within the actor scale clamp');
  const calls = { arc: 0 }; const ctx: any = new Proxy({}, { get: (o, k) => k === 'arc' ? () => { calls.arc++; } : typeof k === 'string' && /^[a-z]/.test(k) && !['globalAlpha', 'fillStyle', 'strokeStyle', 'lineWidth', 'lineCap'].includes(k) ? () => {} : o[k], set: (o, k, v) => { o[k] = v; return true; } });
  g.presentation = { reduceMotion: true }; drawQuandrix(ctx, g, (p) => [p.x * 32, p.y * 32], 32, 1); const n1 = calls.arc; calls.arc = 0; drawQuandrix(ctx, g, (p) => [p.x * 32, p.y * 32], 32, 2);
  assert.equal(calls.arc, n1, 'reduced motion: the same drawing'); assert.ok(n1 >= 2 + G.levels, 'glow, palm and growth beads');
  let captured = null; drawQuandrix(ctx, g, (p) => [p.x * 32, p.y * 32], 32, 1, { captureActor: (c) => { captured = c; return true; } });
  assert.equal(captured.source, h); assert.equal(captured.sample(), q);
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
    for (const h of g.quandrix?.giants || []) if (h.on) assert.ok([h.x, h.y, h.store, h.level, h.fed].every(Number.isFinite), 'finite');
    for (const e of g.enemies) assert.ok(Number.isFinite(e.hp) && Number.isFinite(e.x) && Number.isFinite(e.y));
  }
  assert.ok(dodged > 50); assert.ok(max >= 1 && max <= G.max, `the pool held (${max})`);
  assert.equal(g.quandrix.giants.length, G.max, 'never grown'); assert.ok(g.quandrix.flashes.length === QUANDRIX.flash.max);
  for (const h of g.quandrix.giants) assert.ok(h.passed.length === G.slam.passMax && h.np <= G.slam.passMax);
});
