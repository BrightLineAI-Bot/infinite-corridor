// Plague Mines' landing hit and the two-Echo double burst (Tim, 2026-12-04). A pressed mine strikes the foes about its spot as it
// lands (it is laid at once, so as it is laid): one plain tool hit for PLAGUE_MINES.landing.share of its power, no Cripple, no
// gas, no stun; it never sets the mine off and never strikes again (exact resume, a new area). A turret mine's burst cannon
// fires PLAGUE_MINES.turret.burst.shots[Echo level] shots: one with 1 Echo, two with 2, both at the same foe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAGUE_MINES, PLAGUE_GAS, PLAGUE_SPIKES, minesItem, minesOut, gasLive, spikesLive, turretShotsLive, explodeMine, detonateAll, clearPlagueMines, savedPlagueMines, restorePlagueMines, landMine, burstShots } from '../src/plague-mines.ts';
import { crippleStacks } from '../src/cripple.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';

const DT = .02, L = PLAGUE_MINES.landing, Tu = PLAGUE_MINES.turret, B = Tu.burst, H = Tu.heavy;
// A flat open arena at level 15 (as tests/plague-mines-burst-shot.test.ts); a pressed mine lands 1 tile ahead, at 11.5,10.45.
function arena({ echoes = 0, foes = [[2, 0]] as number[][], glyphs = [] as string[] } = {}) {
  const s: any = freshSave(); s.seed = 'MINE-LANDING'; s.level = 15; s.stats = { Might: 1, Finesse: 11, Focus: 1, Vigor: 4, Resolve: 1 };
  s.equipment.secondary = { ...minesItem(s), power: 15, tier: 'rare', glyphs: [...Array(echoes).fill('echo'), ...glyphs, null, null, null].slice(0, Math.max(3, echoes + glyphs.length)) };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], rangedPatterns: [] }));
  return { s, g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any, held = false) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => held }, clock.t); clock.t += DT * 1000; };
const run = (g: any, clock: any, secs: number) => { for (let i = 0; i < Math.round(secs / DT); i++) frame(g, clock); };
const press = (g: any, clock: any, dir: any = { x: 1, y: 0 }, action: any = null) => { g.toolReadyAt = 0; return g.fireSecondary(clock.t, dir, action); };
function spy(g: any) {
  const log: any[] = []; const own = g.mineBlow.bind(g); g.mineBlow = (e: any, amount: number, now: number, full: boolean, stun = 0, ...rest: any[]) => { const r = own(e, amount, now, full, stun, ...rest); log.push({ id: e.id, amount, full, stun, t: now, dealt: r }); return r; };
  const cr: any[] = []; const oc = g.crippleFoe.bind(g); g.crippleFoe = (e: any, n: number, p: number) => { cr.push({ id: e.id, n }); return oc(e, n, p); };
  return Object.assign(log, { cr });
}
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const lost = (e: any) => 1e7 - e.hp;
const landings = (log: any[], power: number) => log.filter((q) => q.full && near(q.amount, power * L.share));
const cannon = (log: any[], power: number) => log.filter((q) => q.full && near(q.amount, power * B.share) && near(q.stun, H.stun));
const mineOf = (g: any) => g.plagueMines.mines.find((m: any) => m.on);

test('the table: the landing hit is a modest share of the nova, told apart from every other blow; the burst shots by Echo level', () => {
  assert.ok(Object.isFrozen(L)); assert.ok(L.share >= .35 && L.share <= .5, `about 35-50% of the nova (${L.share})`); assert.ok(L.radius > 0 && L.radius < PLAGUE_MINES.nova.radius, 'smaller than the nova');
  for (const k of [PLAGUE_MINES.nova.share, PLAGUE_GAS.share, PLAGUE_SPIKES.share, B.share, H.splashShare * B.share, Tu.single.share, Tu.light.share, H.share]) assert.notEqual(L.share, k, 'told apart');
  assert.deepEqual([0, 1, 2, 3].map(burstShots), [0, 1, 2, 2], 'none, one, two; a third Echo adds nothing');
  assert.ok(PLAGUE_MINES.max * Math.max(...B.shots) <= Tu.cap, 'four mines of two shots fit the 16-shot pool'); assert.ok(B.stagger > 0 && B.stagger < 1);
});

test('landing: a press strikes the foes about the spot once, a full tool hit of raw damage (no Cripple, no stun), and the mine stays to arm', () => {
  const { g, clock } = arena({ foes: [[2, 0], [1.6, .6], [4, 0]] }), log = spy(g), [a, b, far] = g.enemies;
  press(g, clock); const m = { ...mineOf(g) };
  const hits = landings(log, m.power); assert.deepEqual(hits.map((q) => q.id).sort(), ['foe-0', 'foe-1'], 'the two about the spot, not the far one');
  assert.ok(hits.every((q) => q.full && q.stun === 0 && q.dealt > 0), 'a full hit, no stun');
  assert.equal(lost(a), hits.find((q) => q.id === 'foe-0').dealt); assert.equal(lost(far), 0);
  assert.equal(log.cr.length, 0, 'no Cripple laid'); assert.equal(crippleStacks(a), 0); assert.equal(crippleStacks(b), 0);
  assert.equal(minesOut(g), 1, 'the landing never sets it off'); assert.equal(gasLive(g), 0, 'no gas');
  run(g, clock, PLAGUE_MINES.arm + 1); assert.equal(landings(log, m.power).length, 2, 'it strikes once, never again');
  // tool glyphs apply: a Heavy glyph scales the hit as it scales every tool hit
  const h = arena({ glyphs: ['heavy'] }), lh = spy(h.g); press(h.g, h.clock); const p0 = arena(), l0 = spy(p0.g); press(p0.g, p0.clock);
  assert.ok(lh[0].dealt > l0[0].dealt, `a glyphed tool hit (${lh[0].dealt} > ${l0[0].dealt})`);
});

test('landing: the hold lays nothing and strikes nothing; a short press with mines out strikes as it lays on release; landMine on a gone mine is nothing', () => {
  const { g, clock } = arena(), log = spy(g);
  press(g, clock); const p = mineOf(g).power; assert.equal(landings(log, p).length, 1);
  run(g, clock, 1); press(g, clock, { x: 1, y: 0 }, 'tool'); assert.equal(landings(log, p).length, 1, 'a hold begins: nothing yet');
  for (let i = 0; i < Math.ceil(PLAGUE_MINES.hold / DT) + 2; i++) frame(g, clock, true);
  assert.equal(minesOut(g), 0); assert.equal(landings(log, p).length, 1, 'the held burst lays nothing, so no landing');
  run(g, clock, 1); press(g, clock); run(g, clock, 1); press(g, clock, { x: 1, y: 0 }, 'tool'); frame(g, clock, true); frame(g, clock, false);
  assert.equal(minesOut(g), 2); assert.equal(landings(log, p).length, 3, 'the short press lays one on release, and it lands');
  const gone = { ...mineOf(g), on: false }; assert.equal(landMine(g, gone, clock.t), 0);
});

test('exact resume: a restored mine has landed already and never strikes again; a new area clears the mines with no hit', () => {
  const { g, clock } = arena(), log = spy(g); press(g, clock); const p = mineOf(g).power; assert.equal(landings(log, p).length, 1);
  const saved = JSON.parse(JSON.stringify(savedPlagueMines(g)));
  const r = arena(), lr = spy(r.g); assert.equal(restorePlagueMines(r.g, saved), 1); assert.equal(minesOut(r.g), 1);
  run(r.g, r.clock, 3); assert.equal(landings(lr, p).length, 0, 'the restored mine does not land again'); assert.equal(lost(r.g.enemies[0]), 0, 'out of its trigger: untouched');
  restorePlagueMines(g, saved); run(g, clock, 2); assert.equal(landings(log, p).length, 1, 'restored over itself: still the one landing');
  // a new area: the mines go quietly
  const a = arena(), la = spy(a.g); press(a.g, a.clock); const n = la.length; clearPlagueMines(a.g); run(a.g, a.clock, 2); assert.equal(la.length, n, 'cleared: no hit');
  const w = arena(), lw = spy(w.g); press(w.g, w.clock); const k = lw.length; w.g.orreryWhere = () => 'elsewhere'; run(w.g, w.clock, 2);
  assert.equal(minesOut(w.g), 0); assert.equal(lw.length, k, 'another area: cleared, no hit');
});

test('the burst cannon: 1 Echo fires one shot, 2 Echo two, both at the same foe and both strike', () => {
  for (const echoes of [0, 1, 2]) {
    const { g, clock } = arena({ echoes, foes: [[4, 0]] }), log = spy(g); // the foe within the turret's range, out of the landing and the trigger
    press(g, clock); run(g, clock, .4); const m = mineOf(g), p = m.power; m.ch = 0; m.cd = 99; m.li = 0; // the turret's own shots held off
    const n0 = log.length; explodeMine(g, m, clock.t); assert.equal(turretShotsLive(g), burstShots(echoes), `${echoes} Echo: ${burstShots(echoes)} in flight`);
    run(g, clock, 1.5); const shots = cannon(log.slice(n0), p);
    assert.equal(shots.length, echoes === 2 ? 2 : echoes, `${echoes} Echo: cannon shots landed`); assert.ok(shots.every((q) => q.id === 'foe-0'));
    if (echoes === 2) assert.ok(shots[1].t >= shots[0].t, 'the second a beat behind (or with) the first');
    assert.equal(log.cr.filter((c) => c.n === H.stacks).length, shots.length, 'each shot Cripples');
  }
});

test('bounded: 60 s pressing every frame (cooldowns wiped) with landings and double bursts on a crowd keep every pool fixed and every number finite', () => {
  const { g, clock } = arena({ echoes: 2, foes: Array.from({ length: 10 }, (_, i) => [1 + (i % 5) * .5, (i >> 1) % 3 - 1]) });
  press(g, clock); const K = g.plagueMines, sizes = () => [K.mines.length, K.gas.length, K.novas.length, K.spikes.length, K.shots.length, K.pops.length], at0 = sizes();
  let landed = 0; const own = g.mineBlow.bind(g); g.mineBlow = (e: any, a: number, ...r: any[]) => { if (near(a, g.minesPower() * L.share)) landed++; return own(e, a, ...r); };
  for (let i = 0; i < 60 / DT; i++) {
    press(g, clock, { x: Math.cos(i * .7), y: Math.sin(i * .7) }); if (i % 5 === 0) detonateAll(g, clock.t);
    frame(g, clock);
    assert.ok(turretShotsLive(g) <= Tu.cap && minesOut(g) <= PLAGUE_MINES.max && gasLive(g) <= PLAGUE_GAS.cap && spikesLive(g) <= PLAGUE_SPIKES.cap);
    for (const e of g.enemies) { assert.ok(Number.isFinite(e.hp)); e.hp = 1e7; e.dead = false; }
    Object.assign(g.player, { x: 10, y: 10, hp: Math.max(1, g.player.hp) });
  }
  assert.deepEqual(sizes(), at0, 'the pools never grow'); assert.ok(landed > 100, `landings (${landed})`);
  assert.ok(K.shots.every((q: any) => [q.x, q.y, q.dx, q.dy, q.left, q.power].every(Number.isFinite)), 'finite');
  assert.ok(g.projectiles.length < 100 && g.effects.length < 200);
});
