// Plague Mines' Echo turrets (Tim, 2026-12-04: "If you have Echo glyphs, the mines act as turrets. You place them down and they
// act as turrets."). The Echo glyphs in the tool when a mine is laid make it a turret as well as a mine: 1 Echo, a slow plague
// shot; 2 Echo, a charged heavy shot with a series of light shots while it charges; a third adds nothing. A turret aims at the
// tapped target, else at the foe auto aim is on, else at the nearest foe in its range. Its shots are tool hits (game.ts mineBlow)
// and are never echoed again. Numbers: plague-mines.ts PLAGUE_MINES.turret.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAGUE_MINES, minesItem, minesOut, layMine, explodeMine, clearPlagueMines, turretShotsLive, turretsOut, turretTarget, turretCharge, minesEchoes,
  drawPlagueMines, drawTurretHead, drawTurretShot, minePresentation, detonateAll, gasLive, spikesLive } from '../src/plague-mines.ts';
import { PLAGUE_GAS, PLAGUE_SPIKES } from '../src/plague-mines.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { modelSupported, modelTriangleCount } from '../src/close-view-models.ts';

const DT = .02, Tu = PLAGUE_MINES.turret;
// A flat open arena at level 15, Finesse build, `echoes` Echo glyphs in the Plague Mines; foes that never move or act.
function arena({ echoes = 0, foes = [[3, 0]] as number[][], awake = false } = {}) {
  const s: any = freshSave(); s.seed = 'TURRET-ARENA'; s.level = 15; s.stats = { Might: 1, Finesse: 11, Focus: 1, Vigor: 4, Resolve: 1 };
  s.equipment.secondary = { ...minesItem(s), power: 15, tier: 'rare', glyphs: [...Array(echoes).fill('echo'), null, null, null].slice(0, Math.max(3, echoes)) };
  if (awake) s.equipment.secondary.awakened = { resonance: 'wildfire', version: 1 };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], rangedPatterns: [] }));
  return { s, g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, clock.t); clock.t += DT * 1000; };
const run = (g: any, clock: any, secs: number) => { for (let i = 0; i < Math.round(secs / DT); i++) frame(g, clock); };
const press = (g: any, clock: any, dir = { x: 1, y: 0 }) => { g.toolReadyAt = 0; return g.fireSecondary(clock.t, dir, null); };
// Every blow the mines deal (game.ts mineBlow): who, how much, a full hit or a gas tick.
function spy(g: any) { const log: any[] = []; const own = g.mineBlow.bind(g); g.mineBlow = (e: any, amount: number, now: number, full: boolean, ...rest: any[]) => { log.push({ id: e.id, amount, full, t: now }); return own(e, amount, now, full, ...rest); }; return log; }
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const mineOf = (g: any) => g.plagueMines.mines.find((m: any) => m.on);

test('the table: frozen numbers, two Echo levels, bounded pools, heavy harder and slower than light', () => {
  assert.ok(Object.isFrozen(Tu) && Object.isFrozen(Tu.single) && Object.isFrozen(Tu.heavy) && Object.isFrozen(Tu.light));
  assert.equal(Tu.echoes, 2, 'Echo stacks to two on tools');
  assert.ok(Tu.heavy.share > Tu.single.share && Tu.single.share > Tu.light.share, 'heavy > single > light a shot');
  assert.ok(Tu.heavy.speed < Tu.light.speed && Tu.single.speed < Tu.light.speed, 'the heavy and slow shots fly slower than the light ones');
  assert.ok(Tu.heavy.charge / (Tu.light.count + 1) < Tu.single.every, 'the light shots come faster than the 1-Echo shot');
  assert.ok(Tu.cap >= PLAGUE_MINES.max * (Tu.light.count + 1) && Tu.cap <= 32 && Tu.pops <= 16, 'small fixed pools');
  assert.ok(Tu.range > PLAGUE_MINES.trigger + 1 && Tu.range <= 6);
});

test('0 Echo: a plain mine; it never shoots', () => {
  const { g, clock } = arena({ echoes: 0 }); const log = spy(g);
  press(g, clock); assert.equal(mineOf(g).tur, 0); assert.equal(minesEchoes(g), 0);
  run(g, clock, 10); assert.equal(log.length, 0, 'the foe 2 tiles off the mine is never struck'); assert.equal(turretsOut(g), 0); assert.equal(turretShotsLive(g), 0);
  assert.equal(minePresentation(mineOf(g)).kind, 'plagueMine');
});

test('1 Echo: each mine is a turret too: a slow plague shot every `single.every` s for `single.share` of its power', () => {
  const { g, clock } = arena({ echoes: 1 }); const log = spy(g);
  press(g, clock); const m = mineOf(g); assert.equal(m.tur, 1); assert.equal(turretsOut(g), 1);
  run(g, clock, 11);
  const hits = log.filter((q) => q.full); assert.ok(hits.length >= 9 && hits.length <= 11, `about one shot each ${Tu.single.every} s (${hits.length} in 11 s)`);
  for (const h of hits) assert.ok(near(h.amount, m.power * Tu.single.share), 'each the single shot\'s share');
  const gaps = hits.slice(1).map((h, i) => (h.t - hits[i].t) / 1000); for (const d of gaps) assert.ok(Math.abs(d - Tu.single.every) < .05, `steady pace (${d})`);
  assert.equal(minesOut(g), 1, 'still a mine: the foe never stepped on it'); assert.equal(minePresentation(m).kind, 'plagueTurret');
});

test('2 Echo: a charged heavy shot; while it charges, `light.count` light shots; 3 Echo is the same as 2', () => {
  for (const echoes of [2, 3]) {
    const { g, clock } = arena({ echoes }); const log = spy(g);
    press(g, clock); const m = mineOf(g); assert.equal(m.tur, 2, `${echoes} Echo: level 2`);
    run(g, clock, PLAGUE_MINES.arm + Tu.heavy.charge * 4 + .6);
    const hits = log.filter((q) => q.full), heavy = hits.filter((q) => near(q.amount, m.power * Tu.heavy.share)), light = hits.filter((q) => near(q.amount, m.power * Tu.light.share));
    assert.equal(heavy.length + light.length, hits.length, 'every hit is a light or a heavy shot');
    assert.equal(heavy.length, 4, `${echoes} Echo: one heavy shot a charge`);
    // order: the light shots land while the heavy one charges, then the heavy one (a fifth charge may have begun its light shots)
    const seq = hits.map((q) => (near(q.amount, m.power * Tu.heavy.share) ? 'H' : 'l')).join(''), cycle = 'l'.repeat(Tu.light.count) + 'H';
    assert.ok(seq.startsWith(cycle.repeat(4)) && /^l*$/.test(seq.slice(cycle.length * 4)) && seq.length - cycle.length * 4 < Tu.light.count, `${seq}`);
  }
});

test('no re-echo: turret shots are tool hits that never repeat (no copies, no Echo projectiles), unlike a fired tool shot', () => {
  const { g, clock } = arena({ echoes: 2 }); const log = spy(g);
  press(g, clock); const m = mineOf(g); run(g, clock, 8);
  const shares = [Tu.heavy.share, Tu.light.share].map((k) => m.power * k);
  assert.ok(log.length > 10); for (const q of log) assert.ok(shares.some((a) => near(a, q.amount)), `no echo-share copies (${q.amount})`);
  assert.equal(g.projectiles.length, 0, 'no Echo copy is queued'); assert.equal(g.effects.filter((f: any) => f.echo).length, 0);
  // and the blows are full tool hits (glyph damage, on-hit effects through landHit)
  let landed = 0; const own = g.landHit.bind(g); g.landHit = (e: any, a: number, now: number, src: any) => { if (src?.glyphHost === 'tool' && src.mines) landed++; return own(e, a, now, src); };
  run(g, clock, 3); assert.ok(landed >= 3, 'each lands as a tool hit');
});

test('targeting: the tapped target in range, else the foe auto aim is on, else the nearest in range; never past range or through walls', () => {
  // foe-0 nearest the mine (12.5,10.45 → mine at 11.5,10.45); foe-1 a little farther; foe-2 farther again; foe-3 out of range
  const { g, clock } = arena({ echoes: 1, foes: [[2.6, 1.4], [2.6, -2.2], [-1.5, 3], [9, 0]] });
  press(g, clock); const m = mineOf(g); run(g, clock, .4);
  const T = () => { m.rt = 0; frame(g, clock); return m.foe?.id; }; // retarget now
  g.targetId = null; g.aimMark = null;
  // with no lock and no fresh mark, auto aim's focus is the foe nearest the Wayfarer: foe-0 (also nearest the mine)
  assert.equal(T(), 'foe-0');
  g.aimMark = { id: 'foe-2', until: clock.t + 5000 }; assert.equal(T(), 'foe-2', 'auto aim\'s marked foe');
  g.lockTarget('foe-1'); assert.equal(T(), 'foe-1', 'the tapped target first');
  g.lockTarget('foe-3'); assert.equal(T(), 'foe-2', 'a tapped target out of the turret\'s range: auto aim\'s foe');
  g.aimMark = { id: 'foe-3', until: clock.t + 5000 }; assert.equal(T(), 'foe-0', 'both out of range: the nearest in range');
  g.lockTarget(null); g.aimMark = null;
  // a wall between: that foe cannot be shot
  const w = arena({ echoes: 1, foes: [[4, 0]] }); press(w.g, w.clock); const mw = mineOf(w.g); run(w.g, w.clock, .4);
  assert.equal(turretTarget(w.g, mw)?.id, 'foe-0'); for (const t of w.g.map.tiles) if (t.x === 13 && t.y >= 9 && t.y <= 11) t.blocked = true; // a wall between the mine and the foe
  assert.equal(turretTarget(w.g, mw), null, 'no clear line: no target');
  // the head swivels toward the target
  const a = arena({ echoes: 2, foes: [[1, 3]] }); press(a.g, a.clock); const ma = mineOf(a.g); run(a.g, a.clock, 1);
  const want = Math.atan2(a.g.enemies[0].y + .45 - ma.y, a.g.enemies[0].x + .5 - ma.x); assert.ok(Math.abs(ma.aim - want) < .05, `the head turned (${ma.aim} vs ${want})`);
});

test('the turret goes with its mine: a burst, a stepped-on mine, the fizzle, a new area', () => {
  const { g, clock } = arena({ echoes: 2, foes: [[3, 0]] }); const log = spy(g);
  press(g, clock); press(g, clock, { x: 0, y: 1 }); run(g, clock, .5); assert.equal(turretsOut(g), 2);
  detonateAll(g, clock.t); assert.equal(turretsOut(g), 0); for (const m of g.plagueMines.mines) assert.equal(m.foe, null);
  run(g, clock, 1); const n = log.length; run(g, clock, 3); const after = log.slice(n).filter((q) => q.full); assert.equal(after.length, 0, 'no more shots (the gas still ticks)');
  // stepped on
  const b = arena({ echoes: 1, foes: [[3, 0]] }); press(b.g, b.clock); run(b.g, b.clock, .5); const mb = mineOf(b.g); b.g.enemies[0].x = mb.x - .5; b.g.enemies[0].y = mb.y - .45; frame(b.g, b.clock); assert.equal(turretsOut(b.g), 0);
  // the fizzle
  const c = arena({ echoes: 1 }); press(c.g, c.clock); mineOf(c.g).left = .05; run(c.g, c.clock, .2); assert.equal(turretsOut(c.g), 0); assert.equal(minesOut(c.g), 0);
  // a new area clears turrets and shots
  const d = arena({ echoes: 2 }); press(d.g, d.clock); run(d.g, d.clock, 1.2); assert.ok(turretShotsLive(d.g) + d.g.plagueMines.pops.filter((f: any) => f.life > 0).length > 0);
  clearPlagueMines(d.g); assert.equal(turretShotsLive(d.g), 0); assert.equal(turretsOut(d.g), 0);
});

test('bounded: 60 s of laying and bursting every frame with 2 Echo (cooldowns wiped), drawn both views, keeps every pool fixed and every number finite', () => {
  const ctx: any = new Proxy({}, { get: (o: any, k) => k in o ? o[k] : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}, set: (o: any, k, v) => { o[k] = v; return true; } }), toScreen = (q: any) => [q.x * 32, q.y * 32];
  const { g, clock } = arena({ echoes: 2, awake: true, foes: Array.from({ length: 12 }, (_, i) => [2.5 + (i % 4), (i >> 2) * 2 - 2]) }); g.presentation = { reduceMotion: false, effectiveQuality: 'full' };
  press(g, clock); const K = g.plagueMines, sizes = () => [K.mines.length, K.gas.length, K.novas.length, K.spikes.length, K.shots.length, K.pops.length]; const at0 = sizes();
  let captures = 0, maxShots = 0; const views = new Set(); const capture = { captureActor: (spec: any) => { captures++; if (K.shots.includes(spec.source) || spec.source?.glowView === spec) views.add(spec); return true; } };
  for (let i = 0; i < 60 / DT; i++) {
    g.toolReadyAt = 0; if (i % 9 === 0) press(g, clock, { x: Math.cos(i), y: Math.sin(i) });
    for (const m of K.mines) if (m.on) { m.cd = 0; if (i % 2) m.ch = Tu.heavy.charge; } // every turret shoots as fast as it can
    if (i % 97 === 0) detonateAll(g, clock.t);
    frame(g, clock); maxShots = Math.max(maxShots, turretShotsLive(g));
    drawPlagueMines(ctx, g, toScreen, 32, clock.t / 1000, i % 2 ? capture : null);
    if (i % 7 === 0) { g.presentation.effectiveQuality = ['low', 'balanced', 'full'][i % 3]; g.presentation.reduceMotion = i % 2 === 0; }
    assert.ok(turretShotsLive(g) <= Tu.cap && minesOut(g) <= PLAGUE_MINES.max && gasLive(g) <= PLAGUE_GAS.cap && spikesLive(g) <= PLAGUE_SPIKES.cap);
    for (const e of g.enemies) { e.hp = 1e7; e.dead = false; }
    Object.assign(g.player, { x: 10, y: 10, hp: Math.max(1, g.player.hp) });
  }
  assert.deepEqual(sizes(), at0, 'the pools never grow'); assert.ok(maxShots >= 4, `turrets fired (${maxShots} at once)`); assert.ok(captures > 0);
  assert.ok(views.size <= PLAGUE_MINES.max * 2 + Tu.cap, `Close View's capture specs are pooled (${views.size})`);
  assert.ok([...K.mines.flatMap((m: any) => [m.x, m.y, m.aim, m.cd, m.ch, m.li]), ...K.shots.flatMap((q: any) => [q.x, q.y, q.dx, q.dy, q.left, q.power]), ...K.pops.map((f: any) => f.life), ...g.enemies.map((e: any) => e.hp)].every(Number.isFinite), 'finite');
  assert.ok(g.projectiles.length < 100 && g.effects.length < 200, 'the game\'s own lists stay bounded (the turrets add none)');
});

test('save and resume: a turret resumes on its mine with its level, head and charge; shots in flight are dropped; a mine saved before turrets is none', () => {
  const { g, clock } = arena({ echoes: 2 }); press(g, clock); press(g, clock, { x: 0, y: 1 }); run(g, clock, 1.3);
  const keep = (m: any) => [m.x, m.y, m.tur, m.aim, m.cd, m.ch, m.li, m.power];
  const before = g.plagueMines.mines.filter((m: any) => m.on).map(keep); assert.equal(before.length, 2); assert.ok(before.every((r: any) => r[2] === 2 && r[5] > 0));
  const now = clock.t; g.setPaused(true, now); const snap: any = g.exportSnapshot(now + 10);
  const back: any = new Game(deserializeSave(serializeSave(snap)), now + 1000);
  assert.deepEqual(back.plagueMines.mines.filter((m: any) => m.on).map(keep), before, 'exactly as they were');
  assert.equal(turretShotsLive(back), 0, 'in-flight shots are dropped, as the spikes are');
  // older records (no turret fields) restore as plain mines; junk is clamped
  const old: any = JSON.parse(JSON.stringify(snap)); for (const r of old.session.playerRuntime.plagueMines.mines) { delete r.tur; delete r.aim; delete r.cd; delete r.ch; delete r.li; }
  const o: any = new Game(deserializeSave(serializeSave(old)), now + 1000); assert.ok(o.plagueMines.mines.filter((m: any) => m.on).every((m: any) => m.tur === 0));
  const bad: any = JSON.parse(JSON.stringify(snap)); Object.assign(bad.session.playerRuntime.plagueMines.mines[0], { tur: 9, aim: 'x', ch: 1e9, li: -4, cd: NaN });
  const b: any = new Game(deserializeSave(serializeSave(bad)), now + 1000); const mb = b.plagueMines.mines.find((m: any) => m.on);
  assert.deepEqual([mb.tur, mb.aim, mb.ch, mb.li, mb.cd], [2, 0, Tu.heavy.charge, 0, 0]);
  // and it keeps shooting after the resume
  const c2 = { t: now + 1000 }; back.setPaused(false, c2.t); back.map = g.map; back.enemies = g.enemies; Object.assign(back.player, { x: 10, y: 10 }); const log = spy(back); run(back, c2, 3); assert.ok(log.some((q) => q.full), 'the resumed turret fires');
});

test('presentation: the Close View turret model in budget and turned to its aim; the head, shots and charge read the pools', () => {
  assert.ok(modelSupported('plagueTurret')); const n = modelTriangleCount('plagueTurret'); assert.ok(n > modelTriangleCount('plagueMine') && n <= 256, `the turret model (${n})`);
  const m: any = { on: true, x: 3, y: 4, dx: 1, dy: 0, left: 10, seq: 2, tur: 2, aim: 1.2, ch: Tu.heavy.charge / 2, cd: 0 };
  const a: any = minePresentation(m); assert.equal(a.kind, 'plagueTurret'); assert.equal(a.yaw, 1.2); assert.equal(turretCharge(m), .5);
  assert.equal(turretCharge({ ...m, tur: 1, cd: Tu.single.every }), 0); assert.equal(turretCharge({ ...m, tur: 0 }), 0);
  const ctx: any = new Proxy({}, { get: (o: any, k) => k in o ? o[k] : () => {}, set: (o: any, k, v) => { o[k] = v; return true; } });
  drawTurretHead(ctx, 10, 10, 32, .3, 2, 1, Tu.flash, 1, false, false, 1); drawTurretHead(ctx, 10, 10, 32, .3, 1, .4, 0, 1, true, true, 1);
  drawTurretShot(ctx, 5, 5, 1, 0, 32, true, false); drawTurretShot(ctx, 5, 5, 0, 1, 32, false, true, true, true);
});
