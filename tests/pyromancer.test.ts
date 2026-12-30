// Pyromancer (Tim, 2026-12-12; src/pyromancer.ts): the Verge Cleaver's fire passive. Swings lay burning swathes; with
// Spinosaur's Echo (the leap-slam passive) a jump-attack slam on burning ground erupts and raises a cascade of fire clones.
// Integration tests on a full Game (the real update, swing, plunge and damage paths) on a flat 32 x 32 floor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { PLUNGE_PROFILES } from '../src/brawler-spells.ts';
import { PYROMANCER, PYRO_MODE, pyroSwing, pyroState, livePyro, inFire, cloneTarget, savedPyromancer } from '../src/pyromancer.ts';
import { TOOL_FORMS, TOOL_FORM_KEYS, fieldForm } from '../src/lattice-fields.ts';
import { RELIQUARY, reliquaryOrder, WORLD_WITHHELD } from '../src/world-routes.ts';
import { PROGRESSION_ROWS, ROW_BY_ID } from '../src/progression.ts';
import { lookupRules, rowFacts, findRows, pairVerdict } from '../src/hunter-rules.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const W = PYROMANCER.swathe, E = PYROMANCER.eruption, C = PYROMANCER.clones;
const WEAPONS: any = {
  cleaver: { id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 1 },
  blade: { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 1 },
};
function arena(foes: any[] = [], { weapon = 'cleaver', pyro = true, spino = true, seed = 'PYRO' } = {}) {
  const s: any = freshSave(); s.seed = seed; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = pyro ? ['field:pyromancer'] : []; s.maxHp = 100;
  s.equipment.primary = { ...WEAPONS[weapon] };
  if (spino) { s.echoes.owned.spinoRex = true; s.echoes.equipped = ['spinoRex']; }
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: 100 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([id, x, y, extra]: any) => Object.assign(createCombatant('rootBrute', x, y), { id, hp: 1e6, maxHp: 1e6, damage: 0, baseDamage: 0, cooldown: 99, speedMultiplier: 0, aggro: false }, extra || {}));
  return { s, g };
}
function driver(g: any, t0 = 1000) {
  let t = t0;
  // foes stand where they were put (the tests are of the fire and the clones, not of a foe's walk: rootBrutes close in once struck)
  const pins = g.enemies.map((e: any) => [e, e.x, e.y]);
  const step = (press: string[] = [], x = 0, y = 0) => { const left = new Set(press); t += 50; g.update(.05, { state: { x, y }, consume: (k: string) => left.delete(k), held: () => false, reset() {} }, t); for (const [e, px, py] of pins) { e.x = px; e.y = py; } };
  return { step, idle: (s: number) => { for (let i = 0; i < Math.round(s / .05); i++) step(); }, now: () => t };
}
// A swathe laid as a swing from (x, y) aiming (dx, dy) with reach `reach` would lay (its arc runs `along` × reach out).
const lay = (g: any, now: number, x: number, y: number, dx = 1, dy = 0, reach = 1.75) => pyroSwing(g, now, { x, y, dx, dy }, reach, 180);
// Fire under a foe at tile (fx, fy): a swathe whose arc passes through its centre, laid from `back` tiles off to its right.
const fireUnder = (g: any, now: number, fx: number, fy: number, back = 2.5) => lay(g, now, fx + .5 + back, fy + .45, -1, 0, back / W.along);
// Jump, Attack in the air, and step until the slam has landed.
function slam(g: any, d: any) { d.step(['jump']); d.step(); d.step(['attack'], 1, 0); assert.ok(g.plunge, 'a plunge starts'); for (let i = 0; i < 12 && g.plunge; i++) d.step(); assert.equal(g.plunge, null, 'landed'); }
const stats = (g: any) => g.pyromancer.stats;
const total = (a: number[]) => a.reduce((x, y) => x + y, 0);
function spyBlows(g: any) { const log: any[] = []; const real = g.artBlow.bind(g); g.artBlow = (e: any, amount: number, ...rest: any[]) => { log.push({ id: e.id, amount }); return real(e, amount, ...rest); }; return log; }

test('the table: one data table, Tim\'s numbers, the Lattice text, the build lists', () => {
  assert.equal(W.life, 2.5); assert.equal(W.pool, 12); assert.equal(C.pool, C.cap); assert.equal(C.cap, 10); assert.equal(C.depth, 3);
  assert.deepEqual([...C.branching], [2, 2, 1]); assert.deepEqual([...C.genShare], [1, .8, .6]); assert.ok(C.stagger >= .25 && C.stagger <= .35);
  assert.ok(C.range >= 6 && C.range <= 8); assert.ok(E.consumeRadius >= 1 && E.consumeRadius <= 1.5); assert.equal(PYROMANCER.consume, 'slam');
  assert.ok(E.share > PLUNGE_PROFILES['primary-verge-cleaver'].share, 'the eruption out-hits the slam alone');
  const text = TOOL_FORMS.pyromancer.text; assert.match(text, /^With the Verge Cleaver: /); assert.match(text, /Nothing with any other weapon\./); assert.match(text, /Spinosaur's Echo/);
  assert.ok(TOOL_FORM_KEYS.includes('field:pyromancer')); assert.equal(fieldForm('field:pyromancer').name, 'Fire Lord'); // renamed 2026-12-12 (Tim): the player-facing name
  const build = readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), pg = readFileSync(new URL('../proving-ground/sw.js', import.meta.url), 'utf8');
  assert.ok(build.includes("'pyromancer'")); assert.ok(sw.includes('./src/pyromancer.js?v=')); assert.ok(pg.includes('../src/pyromancer.js?v='));
});

test('obtained: a reliquary\'s, from the seeded pool (the spider senses reliquaries); the other eight keep their order for every seed', () => {
  assert.ok(RELIQUARY.pool.includes('field:pyromancer')); assert.ok(WORLD_WITHHELD.includes('field:pyromancer'));
  const row = ROW_BY_ID['field:pyromancer']; assert.equal(row.v1.route, 'R'); assert.equal(row.group, 'arts'); assert.equal(row.name, 'Fire Lord');
  for (const seed of ['A', 'B', 'POOL-A', 'SEED-7', 'x1']) { const order = reliquaryOrder(seed).filter((id) => id !== 'field:pyromancer' && id !== 'field:mage-master' && id !== 'field:aura-shards' && id !== 'field:double-major' && id !== 'field:extinction' && id !== 'field:night-hawk' && id !== 'field:earth-mother' && id !== 'field:trick-shot' /* 2026-12-30: joined beside Sunburst */), was = [...order].sort((a, b) => order.indexOf(a) - order.indexOf(b)); assert.equal(order.length, 8); /* 2026-12-12: Mage Master, then Aura Shards, joined after (filtered too) */ assert.deepEqual(order, was); }
});

test('swathes: each Verge Cleaver swing lays one along its arc, for 2.5 s; the pool holds at most 12', () => {
  const { g } = arena(), d = driver(g); let presses = 0;
  for (let i = 0; i < 24; i++) { d.step(i % 4 === 0 ? ['attack'] : []); if (i % 4 === 0) presses++; }
  const n = livePyro(g).swathes; assert.ok(n >= 2 && n <= presses, `${n} of ${presses}`);
  const sw = g.pyromancer.swathes.find((q: any) => q.on); assert.ok(sw.left <= W.life && sw.left > 0); assert.ok(Math.abs(sw.r - 1.75 * W.along) < .5);
  // one swing, then its life: gone at 2.5 s
  const { g: g2 } = arena(), d2 = driver(g2); lay(g2, d2.now(), 10.5, 10.45); d2.idle(W.life - .2); assert.equal(livePyro(g2).swathes, 1); d2.idle(.3); assert.equal(livePyro(g2).swathes, 0);
  // the cap
  for (let i = 0; i < 30; i++) lay(g2, d2.now(), 10.5, 10.45, Math.cos(i), Math.sin(i)); assert.equal(livePyro(g2).swathes, W.pool);
});

test('the burn: a foe in a swathe takes a tick every half second and is set burning (the game\'s Burn); one tick however many overlap', () => {
  const { g } = arena([['f', 13, 10]]), d = driver(g), e = g.enemies[0]; g.player.x = 2; g.player.y = 2;
  for (let i = 0; i < 4; i++) fireUnder(g, d.now(), 13, 10); assert.ok(inFire(g, 13.5, 10.45));
  const log = spyBlows(g); d.idle(1.1);
  const ticks = log.filter((q) => q.id === 'f'); assert.equal(ticks.length, 2, 'two ticks in a second, not eight'); assert.ok(e.hp < 1e6);
  assert.ok(e.glyphBurn && e.glyphBurn.until > d.now() && e.glyphBurn.dps >= 1, 'burning');
});

test('nothing with another weapon, and nothing without the passive', () => {
  for (const opt of [{ weapon: 'blade' }, { pyro: false }]) {
    const { g } = arena([['f', 13, 10]], opt as any), d = driver(g);
    for (let i = 0; i < 20; i++) d.step(i % 4 === 0 ? ['attack'] : []); assert.equal(livePyro(g).swathes, 0, JSON.stringify(opt));
    assert.equal(lay(g, d.now(), 10.5, 10.45), null); slam(g, d); assert.ok(!g.pyromancer || g.pyromancer.eruptions === 0);
  }
});

test('the eruption: a slam on burning ground erupts for a big hit, consumes the fire near the landing, keeps the fire farther off; not without Spinosaur\'s Echo', () => {
  const { g } = arena([['near', 11, 10], ['far', 13, 10]]), d = driver(g);
  lay(g, d.now(), 10.5, 10.45); const farFire = fireUnder(g, d.now(), 13, 10); const log = spyBlows(g);
  slam(g, d);
  assert.equal(g.pyromancer.eruptions, 1); assert.ok(farFire.on, 'fire outside the consume radius survives'); assert.equal(livePyro(g).swathes, 1);
  const hit = log.find((q) => q.id === 'near'); assert.ok(hit); const base = g.artPower(d.now());
  assert.ok(hit.amount > base * PLUNGE_PROFILES['primary-verge-cleaver'].share, `the eruption (${hit.amount}) out-hits the slam (${base * PLUNGE_PROFILES['primary-verge-cleaver'].share})`);
  assert.equal(stats(g).spawned[0], C.branching[0], 'two clones rise');
  // without the leap-slam passive: the slam is a slam
  const { g: g2 } = arena([['near', 11, 10]], { spino: false }), d2 = driver(g2); lay(g2, d2.now(), 10.5, 10.45); slam(g2, d2);
  assert.equal(g2.pyromancer.eruptions, 0); assert.equal(total(stats(g2).spawned), 0); assert.equal(livePyro(g2).swathes, 1, 'the fire stays');
  // no fire near the landing: no eruption
  const { g: g3 } = arena([['near', 11, 10]]), d3 = driver(g3); lay(g3, d3.now(), 20.5, 20.45); slam(g3, d3); assert.equal(g3.pyromancer.eruptions, 0);
});

test('the Fissure\'s lava crack counts as burning ground', () => {
  const { g } = arena([['f', 13, 10]]), d = driver(g); pyroState(g);
  g.awakenedArts = { where: g.orreryWhere(), fissures: [{ on: true, lava: true, up: true, x0: 10.5, y0: 10.9, x1: 14.5, y1: 10.9, wait: 0, left: 3, tick: .5, power: 10, age: 0 }], blades: [], lances: [], runes: [], flashes: [], pulse: { queued: false } };
  assert.ok(inFire(g, 13.5, 10.45)); slam(g, d); assert.equal(g.pyromancer.eruptions, 1);
});

// A lone boss. Under "slam" only the Wayfarer's slam consumes fire; under "every" a branching clone hit consumes it too.
function loneBoss(mode: string, { fireLeft = true, relight = false } = {}) {
  PYRO_MODE.consume = mode;
  try {
    const { g } = arena([['boss', 13, 10, { boss: true }]]), d = driver(g);
    lay(g, d.now(), 10.5, 10.45); // fire at the landing
    if (fireLeft) fireUnder(g, d.now(), 13, 10); // fire under the boss, 3 tiles off: outside the consume radius
    slam(g, d);
    let relit = false;
    for (let i = 0; i < 80; i++) { d.step(); if (relight && !relit && stats(g).spawned[1] > 0 && !inFire(g, 13.5, 10.45, .2)) { fireUnder(g, d.now(), 13, 10); relit = true; } }
    return { hits: [...stats(g).hits], spawned: [...stats(g).spawned], g };
  } finally { PYRO_MODE.consume = PYROMANCER.consume; }
}
test('a lone boss, "slam" (the default): the slam consumes the fire at the landing; the boss in fire beyond it takes 2 + 2 + 1 = 5 clone hits; its fire gone, 2', () => {
  const r = loneBoss('slam'); assert.deepEqual(r.hits, [2, 2, 1]); assert.equal(total(r.hits), 5);
  const out = loneBoss('slam', { fireLeft: false }); assert.deepEqual(out.hits, [2, 0, 0], 'fire burnt out (or consumed under it): only gen 1');
});
test('a lone boss, "every": each branching hit consumes the boss\'s fire: 4 clone hits; re-lit between generations, 5', () => {
  const r = loneBoss('every'); assert.deepEqual(r.hits, [2, 2, 0]); assert.equal(total(r.hits), 4);
  const lit = loneBoss('every', { relight: true }); assert.deepEqual(lit.hits, [2, 2, 1]); assert.equal(total(lit.hits), 5);
  const out = loneBoss('every', { fireLeft: false }); assert.deepEqual(out.hits, [2, 0, 0]);
});

test('several foes in fire: 2, then 2 from each, then 1 from each, never past 3 generations or 10 clones; unstruck foes preferred', () => {
  const at = [[13, 8], [13, 12], [15, 10], [16, 7], [16, 13], [12, 15]];
  const { g } = arena(at.map(([x, y], i) => [`f${i}`, x, y])), d = driver(g); g.player.x = 10; g.player.y = 10;
  lay(g, d.now(), 10.5, 10.45); for (const [x, y] of at) fireUnder(g, d.now(), x, y, 1.6);
  const log = spyBlows(g); slam(g, d); d.idle(4);
  const sp = stats(g).spawned; assert.equal(sp[0], 2); assert.ok(sp[1] <= 4 && sp[2] <= 4, `${sp}`); assert.ok(total(sp) <= C.cap); assert.equal(sp.length, C.depth);
  assert.ok(sp[1] >= 2, `the wave spreads: ${sp}`);
  // the first generation struck two different foes (spread), not one twice
  const K = g.pyromancer; void K; const firstTwo = log.filter((q) => Math.abs(q.amount - g.artPower(d.now()) * C.share * C.genShare[0]) < 1e-6).map((q) => q.id);
  assert.ok(new Set(firstTwo).size >= 2, `gen 1 spread: ${firstTwo}`);
  assert.equal(livePyro(g).clones, 0, 'all gone');
});

test('targeting: the lock first, then unstruck foes, then the nearest within range; none in range: it slams where it stands', () => {
  const { g } = arena([['a', 12, 10], ['b', 14, 10], ['far', 25, 25]]), K = pyroState(g);
  g.lockedTarget = () => g.enemies[1];
  assert.equal(cloneTarget(g, K, 10.5, 10.45, g.reachLock()).id, 'b', 'the Wayfarer\'s target');
  K.claimed[0] = g.enemies[0]; K.nClaimed = 1;
  assert.equal(cloneTarget(g, K, 10.5, 10.45, null).id, 'b', 'not yet struck preferred');
  K.claimed[1] = g.enemies[1]; K.nClaimed = 2;
  assert.equal(cloneTarget(g, K, 10.5, 10.45, null).id, 'a', 'all struck: the nearest again');
  assert.equal(cloneTarget(g, K, 2.5, 2.45, null), null, 'out of range: none');
  // a fizzle: no foe near, the clones hop and slam the empty ground, nobody hurt
  const { g: g2 } = arena([['far', 25, 25]]), d = driver(g2); lay(g2, d.now(), 10.5, 10.45); slam(g2, d);
  assert.equal(stats(g2).spawned[0], 2); const c = g2.pyromancer.clones.find((q: any) => q.on); assert.equal(c.foe, null); d.idle(1.5);
  assert.equal(total(stats(g2).hits), 0); assert.equal(g2.enemies[0].hp, 1e6); assert.equal(livePyro(g2).clones, 0);
});

test('the cooldown: one wave a slam, at most one every 5 s; the eruption itself needs only fire', () => {
  const { g } = arena([['f', 12, 10]]), d = driver(g);
  lay(g, d.now(), 10.5, 10.45); slam(g, d); assert.equal(stats(g).spawned[0], 2); d.idle(1);
  lay(g, d.now(), g.player.x + .5, g.player.y + .45); slam(g, d); assert.equal(g.pyromancer.eruptions, 2); assert.equal(stats(g).spawned[0], 2, 'cooling down: no new wave');
  d.idle(C.cooldown); lay(g, d.now(), g.player.x + .5, g.player.y + .45); slam(g, d); assert.equal(stats(g).spawned[0], 4, 'ready again');
});

test('stress: swinging, slamming and the cooldown wiped every frame for 60 s: bounded pools, no NaN', () => {
  const at = [[13, 8], [13, 12], [15, 10], [8, 13], [7, 8], [12, 15], [16, 6], [5, 10]];
  const { g } = arena(at.map(([x, y], i) => [`f${i}`, x, y])), d = driver(g); let most = { swathes: 0, clones: 0 };
  for (let i = 0; i < 1200; i++) {
    const K = g.pyromancer; if (K) K.cool = 0;
    const k = i % 24; d.step(k === 0 ? ['jump'] : k === 2 ? ['attack'] : k % 3 === 0 ? ['attack'] : [], Math.cos(i / 40), Math.sin(i / 40));
    if (i % 5 === 0) for (const [x, y] of at.slice(0, 3)) fireUnder(g, d.now(), x, y, 1.6);
    const n = livePyro(g); most = { swathes: Math.max(most.swathes, n.swathes), clones: Math.max(most.clones, n.clones) };
    for (const e of g.enemies) assert.ok(Number.isFinite(e.hp), 'no NaN');
    for (const c of g.pyromancer?.clones || []) if (c.on) assert.ok(Number.isFinite(c.x + c.y + c.lift + c.power), 'a finite clone');
    for (const e of g.enemies) if (e.hp < 1e5) e.hp = 1e6; // keep them standing
  }
  const K = g.pyromancer; assert.ok(K.eruptions > 3, `${K.eruptions} eruptions`); assert.ok(total(K.stats.spawned) > 10);
  assert.ok(most.swathes <= W.pool && most.clones <= C.pool, JSON.stringify(most));
  assert.equal(K.swathes.length, W.pool); assert.equal(K.clones.length, C.pool); assert.equal(K.flashes.length, PYROMANCER.view.flashes); assert.equal(K.claimed.length, C.cap);
  assert.ok(g.effects.length < 200 && g.projectiles.length < 200);
});

test('save: nothing new at rest; exact resume keeps the swathes (in their area) and the cooldown; clones in flight end; a pause stops the fire', () => {
  const s: any = freshSave(); assert.ok(!('pyromancer' in s)); s.futureField = { keep: 1 }; const m: any = migrateSave(JSON.parse(JSON.stringify(s))); assert.deepEqual(m.futureField, { keep: 1 }); assert.equal(m.version, 14);
  const { g } = arena([['f', 12, 10]]), d = driver(g); lay(g, d.now(), 10.5, 10.45); lay(g, d.now(), 14.5, 10.45); slam(g, d); d.step();
  const live = livePyro(g).swathes, cool = g.pyromancer.cool; assert.ok(live >= 1 && cool > 0 && livePyro(g).clones > 0);
  const snap = g.exportSnapshot(d.now()); assert.equal(snap.session.playerRuntime.pyromancer.swathes.length, live);
  const r: any = new Game(deserializeSave(serializeSave(snap)), d.now() + 10);
  assert.equal(livePyro(r).swathes, live); assert.equal(livePyro(r).clones, 0, 'clones in flight end on reload');
  assert.ok(Math.abs(r.pyromancer.cool - cool) < .01); const a = g.pyromancer.swathes.find((q: any) => q.on), b = r.pyromancer.swathes.find((q: any) => q.on);
  assert.ok(Math.abs(a.left - b.left) < .01 && Math.abs(a.x - b.x) < .01);
  // a pause: time passes, the fire does not
  const left = b.left; r.setPaused(true, d.now() + 20); r.setPaused(false, d.now() + 60000); assert.equal(r.pyromancer.swathes.find((q: any) => q.on).left, left);
  // nothing held: nothing saved
  const { g: g0 } = arena([], { pyro: false }); assert.equal(savedPyromancer(g0), null); assert.equal(g0.exportSnapshot(1000).session.playerRuntime.pyromancer ?? null, null);
});

test('the spider: lookup_rules knows Pyromancer through the tables (and its pair with Spinosaur\'s Echo)', () => {
  const row = PROGRESSION_ROWS.find((q) => q.id === 'field:pyromancer'); assert.ok(row); assert.equal(findRows('Fire Lord')[0].row.id, 'field:pyromancer');
  const F: any = rowFacts(row); assert.equal(F.swathes.seconds, W.life); assert.equal(F.clones.first, C.branching[0]); assert.equal(F.clones.cap, C.cap); assert.match(F.eruption.needs, /Spinosaur's Echo/); assert.match(F.weapon, /Verge Cleaver only/);
  const echo = PROGRESSION_ROWS.find((q) => q.id === 'echo:spinoRex'), pike = PROGRESSION_ROWS.find((q) => q.id === 'gear:cinder-pike');
  assert.equal(pairVerdict(row, echo).verdict, 'yes'); assert.equal(pairVerdict(row, pike).verdict, 'no');
  const s: any = freshSave(); s.seed = 'SPIDER'; s.progression = { ...(s.progression || {}), kept: [...(s.progression?.kept || []), 'field:pyromancer'] }; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = ['field:pyromancer'];
  const out: any = lookupRules(s, { name: 'Fire Lord', against: "Spinosaur's Echo" }); const text = JSON.stringify(out);
  assert.ok(text.includes('Fire Lord')); assert.ok(!text.includes('Pyromancer'));
  if (out.matches[0].known) { assert.ok(out.matches[0].facts?.clones); assert.match(out.matches[0].text, /With the Verge Cleaver/); }
});
