// Plague Mines' turret burst shot (Tim, 2026-12-04: a turret mine that bursts into its gas should "shoot like the cannon at least
// once", so Echo also does good damage on bosses and in point-blank crowds, where mines burst as they arm before their turret
// fires). A mine with Echo glyphs (1 or 2) that explodes (stepped on, the hold's burst, first in first burst) first looses its cannon
// (one heavy shot with 1 Echo, two with 2 since 2026-12-04) at its target, in the turret's order; never on the fizzle, a new area or death. Numbers:
// plague-mines.ts PLAGUE_MINES.turret.burst.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAGUE_MINES, PLAGUE_GAS, PLAGUE_SPIKES, minesItem, minesOut, layMine, explodeMine, clearPlagueMines, turretShotsLive, detonateAll, gasLive, spikesLive } from '../src/plague-mines.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';

const DT = .02, Tu = PLAGUE_MINES.turret, B = Tu.burst, H = Tu.heavy;
// As tests/plague-mines-turrets.test.ts: a flat open arena at level 15, Finesse build, `echoes` Echo glyphs in the Plague Mines;
// foes that never move or act (offsets from the Wayfarer at 10,10; a mine lands 1 tile ahead, at 11.5,10.45).
function arena({ echoes = 0, foes = [[3, 0]] as number[][], awake = false } = {}) {
  const s: any = freshSave(); s.seed = 'TURRET-BURST'; s.level = 15; s.stats = { Might: 1, Finesse: 11, Focus: 1, Vigor: 4, Resolve: 1 };
  s.equipment.secondary = { ...minesItem(s), power: 15, tier: 'rare', glyphs: [...Array(echoes).fill('echo'), null, null, null].slice(0, Math.max(3, echoes)) };
  if (awake) s.equipment.secondary.awakened = { resonance: 'wildfire', version: 1 };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], rangedPatterns: [] }));
  return { s, g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any, held = false) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => held }, clock.t); clock.t += DT * 1000; };
const run = (g: any, clock: any, secs: number) => { for (let i = 0; i < Math.round(secs / DT); i++) frame(g, clock); };
const press = (g: any, clock: any, dir = { x: 1, y: 0 }) => { g.toolReadyAt = 0; return g.fireSecondary(clock.t, dir, null); };
// Every blow the mines deal (game.ts mineBlow) and every Cripple they lay.
function spy(g: any) {
  const log: any[] = []; const own = g.mineBlow.bind(g); g.mineBlow = (e: any, amount: number, now: number, full: boolean, stun = 0, ...rest: any[]) => { log.push({ id: e.id, amount, full, stun, t: now }); return own(e, amount, now, full, stun, ...rest); };
  const cr: any[] = []; const oc = g.crippleFoe.bind(g); g.crippleFoe = (e: any, n: number, p: number) => { cr.push({ id: e.id, n }); return oc(e, n, p); };
  return Object.assign(log, { cr });
}
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const mineOf = (g: any) => g.plagueMines.mines.find((m: any) => m.on);
const cannon = (log: any[], m: any) => log.filter((q) => q.full && near(q.amount, m.power * B.share) && near(q.stun, H.stun));

test('the table: heavy cannon shots a burst by Echo level (1 Echo one, 2 Echo two), for the heavy shot\'s share, from any turret mine', () => {
  assert.ok(Object.isFrozen(B)); assert.deepEqual([...B.shots], [0, 1, 2]); assert.equal(B.min, 1, 'a 1-Echo mine fires the cannon too'); // 2026-12-04: was B.shots === 1 (Tim: two Echo, two shots)
  assert.equal(B.share, H.share, 'the 2-Echo heavy shot\'s share');
  assert.ok(B.share !== PLAGUE_MINES.nova.share && B.share !== H.share * H.splashShare && B.share !== PLAGUE_SPIKES.share, 'told apart from the nova, the splash and the spikes in these tests');
  assert.ok(PLAGUE_MINES.max * Math.max(...B.shots) <= Tu.cap, 'a burst of every mine fits the shot pool');
});

test('point-blank: a foe standing on the mine bursts it as it arms; with 1 Echo the burst fires one cannon shot at it, with 2 Echo two (heavy share, Cripple, stun)', () => {
  for (const echoes of [0, 1, 2, 3]) {
    const { g, clock } = arena({ echoes, foes: [[1.1, 0]] }); const log = spy(g);
    press(g, clock); const m = { ...mineOf(g) };
    run(g, clock, PLAGUE_MINES.arm + .1); assert.equal(minesOut(g), 0, `${echoes} Echo: burst on arming`);
    const before = log.length; run(g, clock, .5);
    const shots = cannon(log, m);
    const want = echoes >= 2 ? 2 : echoes; // 2026-12-04: two Echo (and a third, which adds nothing) fire two; was 1 for any Echo
    assert.equal(shots.length, want, `${echoes} Echo: ${want} cannon shot(s)`);
    if (echoes) {
      assert.equal(shots[0].id, 'foe-0'); assert.ok(log.length > before || shots[0].t <= clock.t, 'it lands');
      assert.ok(log.some((q) => near(q.amount, m.power * PLAGUE_MINES.nova.share)), 'the nova still bursts');
      assert.ok(log.cr.filter((c) => c.id === 'foe-0' && c.n === H.stacks).length >= want, 'each cannon shot Cripples');
      assert.equal(gasLive(g), 1, 'and the gas lingers');
    }
    run(g, clock, 5); assert.equal(cannon(log, m).length, want, 'its shots a burst, never more');
    assert.equal(turretShotsLive(g), 0);
  }
});

test('the cannon splashes, is a tool hit and is never echoed', () => {
  const { g, clock } = arena({ echoes: 1, foes: [[1.1, 0], [1.1, .6]] }); const log = spy(g);
  let landed = 0; const own = g.landHit.bind(g); g.landHit = (e: any, a: number, now: number, src: any) => { if (src?.glyphHost === 'tool' && src.mines) landed++; return own(e, a, now, src); };
  press(g, clock); const m = { ...mineOf(g) }; run(g, clock, PLAGUE_MINES.arm + .6);
  const shot = cannon(log, m); assert.equal(shot.length, 1);
  const other = shot[0].id === 'foe-0' ? 'foe-1' : 'foe-0';
  assert.ok(log.some((q) => q.id === other && near(q.amount, m.power * B.share * H.splashShare)), 'the other foe takes the splash');
  assert.ok(landed >= 1); assert.equal(g.projectiles.length, 0, 'no Echo copy is queued'); assert.equal(g.effects.filter((f: any) => f.echo).length, 0);
  const shares = [PLAGUE_MINES.nova.share, B.share, B.share * H.splashShare, PLAGUE_GAS.share, PLAGUE_MINES.landing.share].map((k) => m.power * k); // 2026-12-04: + the landing hit
  for (const q of log) assert.ok(shares.some((a) => near(a, q.amount)), `no echo-share copies (${q.amount})`);
});

test('every burst path fires it: the hold\'s burst, first in first burst, explodeMine; a boss in range takes each mine\'s cannon', () => {
  // the hold: two turret mines, the boss 2.5 tiles from both
  const { g, clock } = arena({ echoes: 2, foes: [[3.5, 1.5]] }); const log = spy(g);
  press(g, clock); press(g, clock, { x: 0, y: 1 }); run(g, clock, .4); const ms = g.plagueMines.mines.filter((m: any) => m.on).map((m: any) => ({ ...m }));
  assert.equal(ms.length, 2); g.toolReadyAt = 0; g.fireSecondary(clock.t, { x: 1, y: 0 }, 'tool');
  const n0 = log.length; for (let i = 0; i < Math.ceil(PLAGUE_MINES.hold / DT) + 2; i++) frame(g, clock, true);
  assert.equal(minesOut(g), 0, 'the hold burst both'); run(g, clock, 1.2);
  assert.equal(log.slice(n0).filter((q) => q.full && near(q.amount, ms[0].power * B.share) && near(q.stun, H.stun)).length, 4, 'two 2-Echo mines, two cannon shots each'); // 2026-12-04: was 2 (one a mine)
  // first in, first burst: lay a fifth with four turret mines out (the boss out of every trigger, in range of the first)
  const f = arena({ echoes: 1, foes: [[2.5, -2]] }); const lf = spy(f.g);
  for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) { press(f.g, f.clock, d); run(f.g, f.clock, .1); }
  assert.equal(minesOut(f.g), 4); const first = { ...f.g.plagueMines.mines.find((m: any) => m.on && near(m.x, 11.5)) };
  const k0 = lf.length; press(f.g, f.clock, { x: -1, y: 0 }); assert.equal(turretShotsLive(f.g) >= 1, true, 'the burst looses its cannon at once');
  run(f.g, f.clock, 1); assert.ok(lf.slice(k0).some((q) => q.full && near(q.amount, first.power * B.share) && near(q.stun, H.stun)), 'the oldest mine fired its cannon as it burst');
  // explodeMine directly (as any trigger)
  const d = arena({ echoes: 1, foes: [[3, 0]] }); const ld = spy(d.g); press(d.g, d.clock); run(d.g, d.clock, .4); const md = mineOf(d.g), pd = md.power;
  explodeMine(d.g, md, d.clock.t); assert.equal(turretShotsLive(d.g), 1); run(d.g, d.clock, 1); assert.equal(cannon(ld, { power: pd }).length, 1);
});

test('targeting: the tapped target in range first, then auto aim\'s foe, then the nearest; no target (out of range, behind a wall), no shot', () => {
  const { g, clock } = arena({ echoes: 1, foes: [[2.6, 1.4], [2.6, -2.2], [9, 0]] }); const log = spy(g);
  press(g, clock); run(g, clock, .4); const m = mineOf(g), p = m.power;
  g.lockTarget('foe-1'); explodeMine(g, m, clock.t); run(g, clock, 1);
  assert.deepEqual(cannon(log, { power: p }).map((q) => q.id), ['foe-1'], 'the tapped target, though farther than foe-0');
  g.lockTarget(null);
  const a = arena({ echoes: 1, foes: [[2.6, 1.4], [2.6, -2.2]] }); const la = spy(a.g); press(a.g, a.clock); run(a.g, a.clock, .4); const pa = mineOf(a.g).power;
  a.g.aimMark = { id: 'foe-1', until: a.clock.t + 5000 }; detonateAll(a.g, a.clock.t); run(a.g, a.clock, 1);
  assert.deepEqual(cannon(la, { power: pa }).map((q) => q.id), ['foe-1'], 'auto aim\'s marked foe, though farther than foe-0');
  const n = arena({ echoes: 1, foes: [[2.6, 1.4], [2.6, -2.2]] }); const ln = spy(n.g); press(n.g, n.clock); run(n.g, n.clock, .4); const pn = mineOf(n.g).power;
  n.g.targetId = null; n.g.aimMark = null; n.g.player.x = 13; n.g.player.y = 7; // the Wayfarer nearer foe-1, the mine nearer foe-0; auto aim's focus (foe-1) is in range
  detonateAll(n.g, n.clock.t); run(n.g, n.clock, 1); assert.deepEqual(cannon(ln, { power: pn }).map((q) => q.id), ['foe-1'], 'auto aim\'s focus: the foe nearest the Wayfarer, not the mine');
  // nobody in range
  const o = arena({ echoes: 2, foes: [[12, 0]] }); const lo = spy(o.g); press(o.g, o.clock); run(o.g, o.clock, .4);
  detonateAll(o.g, o.clock.t); assert.equal(turretShotsLive(o.g), 0, 'no target, no shot'); run(o.g, o.clock, 2); assert.equal(lo.filter((q) => q.full).length, 0);
  // a wall between
  const w = arena({ echoes: 1, foes: [[4, 0]] }); press(w.g, w.clock); run(w.g, w.clock, .4);
  for (const t of w.g.map.tiles) if (t.x === 13 && t.y >= 9 && t.y <= 11) t.blocked = true;
  detonateAll(w.g, w.clock.t); assert.equal(turretShotsLive(w.g), 0, 'no clear line, no shot');
});

test('never on the fizzle, a new area, or death', () => {
  const c = arena({ echoes: 2 }); const lc = spy(c.g); press(c.g, c.clock); run(c.g, c.clock, .5); mineOf(c.g).left = .05;
  const n0 = lc.length; run(c.g, c.clock, .1); assert.equal(minesOut(c.g), 0); assert.equal(turretShotsLive(c.g), 0, 'the fizzle: no shot');
  run(c.g, c.clock, 2); assert.equal(lc.length, n0, 'nothing struck: no burst, no cannon');
  const a = arena({ echoes: 2 }); press(a.g, a.clock); run(a.g, a.clock, .5); clearPlagueMines(a.g); assert.equal(turretShotsLive(a.g), 0, 'a new area: no shot');
  const d = arena({ echoes: 1 }); press(d.g, d.clock); run(d.g, d.clock, .4);
  d.g.player.hp = 0; d.g.player.invulnerableUntil = 0; d.g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, d.clock.t);
  assert.equal(minesOut(d.g), 0); assert.equal(turretShotsLive(d.g), 0, 'death: no shot');
});

test('bounded: 60 s of turret mines laid and burst point-blank every frame (cooldowns wiped) keep every pool fixed and every number finite', () => {
  const { g, clock } = arena({ echoes: 2, awake: true, foes: Array.from({ length: 10 }, (_, i) => [1 + (i % 5) * .5, (i >> 1) % 3 - 1]) });
  press(g, clock); const K = g.plagueMines, sizes = () => [K.mines.length, K.gas.length, K.novas.length, K.spikes.length, K.shots.length, K.pops.length]; const at0 = sizes();
  let fired = 0; const own = g.mineBlow.bind(g); g.mineBlow = (e: any, a: number, ...r: any[]) => { if (r[2] === H.stun) fired++; return own(e, a, ...r); };
  for (let i = 0; i < 60 / DT; i++) {
    g.toolReadyAt = 0; press(g, clock, { x: Math.cos(i * .7), y: Math.sin(i * .7) });
    if (i % 5 === 0) detonateAll(g, clock.t);
    frame(g, clock);
    assert.ok(turretShotsLive(g) <= Tu.cap && minesOut(g) <= PLAGUE_MINES.max && gasLive(g) <= PLAGUE_GAS.cap && spikesLive(g) <= PLAGUE_SPIKES.cap);
    for (const e of g.enemies) { e.hp = 1e7; e.dead = false; }
    Object.assign(g.player, { x: 10, y: 10, hp: Math.max(1, g.player.hp) });
  }
  assert.deepEqual(sizes(), at0, 'the pools never grow'); assert.ok(fired > 100, `cannon shots landed (${fired})`);
  assert.ok([...K.mines.flatMap((m: any) => [m.x, m.y, m.aim]), ...K.shots.flatMap((q: any) => [q.x, q.y, q.dx, q.dy, q.left, q.power]), ...g.enemies.map((e: any) => e.hp)].every(Number.isFinite), 'finite');
  assert.ok(g.projectiles.length < 100 && g.effects.length < 200, 'the game\'s own lists stay bounded');
});

test('layMine/explodeMine alone (no Game): a turret mine with nobody about bursts quietly', () => {
  const g: any = { player: { x: 10, y: 10, hp: 10, facing: 'right' }, enemies: [], mineBlow() { throw new Error('no blow'); } };
  const m = layMine(g, 0, { x: 1, y: 0 }, 10, 1, false, 2); m.arm = 0; assert.equal(explodeMine(g, m, 0), true); assert.equal(turretShotsLive(g), 0);
});
