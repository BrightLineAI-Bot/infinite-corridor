// Plague Mines (Tim's Cripple kit, step 4, 2026-11-29): a Finesse tool. A press lays a mine a short toss ahead (up to four out);
// holding the tool bursts them all, and a foe that steps on one bursts it: a nova, then a cloud of gas that cripples and makes
// foes in it take more damage of every kind. Awakened, each burst shoots four piercing spikes. Numbers: plague-mines.ts
// PLAGUE_MINES, PLAGUE_GAS, PLAGUE_SPIKES. One find per world (a plague-sower's cairn, laid last in its section), then the forge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLAGUE_MINES, PLAGUE_GAS, PLAGUE_SPIKES, PLAGUE_MINES_FIND, MINES_RECIPE, ensurePlagueMines, minesItem, forgePlagueMines, minesRecipeOpen, minesFindCandidate, chooseMinesFind, openMinesCairn, minesScent,
  minesOut, gasLive, spikesLive, layMine, explodeMine, detonateAll, clearPlagueMines, gasTakenScale, plagued, minesLabel, drawPlagueMines, drawMineBody, drawMinePodStd, drawMinesCairn, minePresentation, isPlagueMines } from '../src/plague-mines.ts';
import { CRIPPLE, crippleStacks, crippleStrength } from '../src/cripple.ts';
import { rangedWeapon, toolKey, toolScaling, isValidItem, scaledGearNames } from '../src/items.ts';
import { vulnScale, TEMPO } from '../src/hit-cast-passives.ts';
import { simpleToolAppearanceKind, importedEmitterAppearance } from '../src/action-motion.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, scaledBonus, actionReadiness } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { modelSupported, modelTriangleCount, heroGearParts } from '../src/close-view-models.ts';
import { CLOSE_VIEW_HELD_GEAR } from '../src/close-view-player-presentation.ts';
import { wardrobeHeld } from '../src/wardrobe.ts';

const DT = .02, AWAKE = { resonance: 'wildfire', version: 1 };
const BUILD = (lvl: number, stat: string) => { const pts = lvl - 1, main = Math.round(pts * .7); return { Might: 1, Finesse: 1, Focus: 1, Vigor: 1 + pts - main, Resolve: 1, [stat]: 1 + main }; };
const TOOLS: any = { 'Needle Caster': ['secondary-needle-caster', 'quick', 'Finesse'], 'Rift Bombard': ['secondary-rift-bombard', 'blast', 'Might'], Hammerfall: ['secondary-hammerfall', 'slam', 'Might'] };
// A flat open arena, its foes standing still; `tool` 'mines' or a tool name.
function arena({ tool = 'mines', lvl = 15, awake = false, foes = [[1.2, 0]] as number[][] } = {}) {
  const s: any = freshSave(); s.seed = 'MINE-ARENA'; s.level = lvl; s.stats = BUILD(lvl, tool === 'mines' ? 'Finesse' : TOOLS[tool][2]);
  s.equipment.secondary = tool === 'mines' ? minesItem(s) : { id: TOOLS[tool][0], name: tool, slot: 'secondary', power: lvl, basePower: lvl, upgradeRank: 0, property: TOOLS[tool][1], tier: 'rare', affixes: [] };
  s.equipment.secondary.tier = 'rare'; s.equipment.secondary.power = lvl; if (awake) s.equipment.secondary.awakened = { ...AWAKE };
  s.rounds = { v: 1, empowered: 0, loaded: 99999 };
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return { s, g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any, held = false) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: (k: string) => k === 'tool' && held }, clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const press = (g: any, clock: any, action: string | null = null, dir = { x: 1, y: 0 }) => g.fireSecondary(clock.t, dir, action);
const lost = (e: any) => 1e7 - e.hp;
function spy(g: any) { const log: any[] = []; const own = g.mineBlow.bind(g); g.mineBlow = (e: any, amount: number, now: number, full: boolean, ...rest: any[]) => { log.push({ id: e.id, amount, full }); return own(e, amount, now, full, ...rest); }; return log; }
const C = (m: any) => Math.hypot(m.x - 10.5, m.y - 10.45);

test('the tool: a Finesse tool, its numbers in three tables; found and forged, never rolled', () => {
  const s: any = freshSave(), w = minesItem(s);
  assert.equal(toolKey(w), 'plague-mines'); assert.equal(toolScaling(w), 'stamina', 'Finesse, as the Needle Caster');
  assert.ok(scaledGearNames('stamina').includes(PLAGUE_MINES.name)); assert.ok(isValidItem(w)); assert.ok(isPlagueMines(w));
  assert.equal(rangedWeapon({ id: 'x', name: PLAGUE_MINES.name, slot: 'secondary' }), rangedWeapon(w), 'known by name too (a forged one)');
  assert.equal(rangedWeapon(w).damage, PLAGUE_MINES.damage); assert.equal(rangedWeapon(w).cooldown, PLAGUE_MINES.cooldown);
  assert.ok([PLAGUE_MINES, PLAGUE_GAS, PLAGUE_SPIKES, PLAGUE_MINES_FIND, MINES_RECIPE].every(Object.isFrozen));
  assert.ok(PLAGUE_MINES.max === 4 && PLAGUE_GAS.taken > 0 && PLAGUE_GAS.taken <= .25 && PLAGUE_SPIKES.count === 4);
  assert.ok(PROGRESSION_ROWS.some((r: any) => r.id === 'gear:plague-mines') && PROGRESSION_ROWS.some((r: any) => r.id === 'awakened:plague-spikes'));
  assert.equal(readFileSync('src/items.ts', 'utf8').includes('plague-mines-loot'), false, 'no loot stream: one find a world, then the forge');
  const src = readFileSync('src/plague-mines.ts', 'utf8'); for (const t of ['PLAGUE_MINES', 'PLAGUE_GAS', 'PLAGUE_SPIKES']) assert.match(src, new RegExp(`export const ${t} = Object\\.freeze`));
});

test('laying: a press tosses a mine ahead on the tool\'s cooldown; at most four out, a fifth bursts the oldest; at the feet against a wall', () => {
  const { g, clock } = arena({ foes: [[12, 12]] });
  assert.equal(press(g, clock), true); assert.equal(minesOut(g), 1); const m0 = g.plagueMines.mines.find((m: any) => m.on);
  assert.ok(Math.abs(C(m0) - PLAGUE_MINES.toss) < 1e-9 && m0.x > 10.5, 'a short toss ahead along the aim');
  assert.equal(press(g, clock), false, 'on cooldown'); assert.equal(minesOut(g), 1);
  assert.ok(Math.abs(m0.power - g.minesPower()) < 1e-9 && g.minesPower() > PLAGUE_MINES.damage, 'its power: the base and the Finesse bonus');
  assert.equal(g.toolBonus('melee'), scaledBonus(g.save, 'stamina', 'melee'), 'the tool bonus is Finesse');
  assert.ok(Math.abs(m0.crip - crippleStrength(g.toolBonus('melee')) * PLAGUE_GAS.cripple) < 1e-9);
  const seqs: number[] = [];
  for (let i = 0; i < 6; i++) { idle(g, clock, Math.ceil(PLAGUE_MINES.cooldown / DT) + 1); assert.equal(press(g, clock, null, { x: Math.cos(i), y: Math.sin(i) }), true); seqs.push(g.plagueMines.seq); }
  assert.equal(minesOut(g), PLAGUE_MINES.max, 'never past four'); assert.equal(g.plagueMines.mines.length, PLAGUE_MINES.max);
  assert.ok(!g.plagueMines.mines.some((m: any) => m === m0 && m.seq === 1), 'the oldest gave way'); assert.equal(gasLive(g), 3, 'a mine that gives way bursts (first in, first burst): the fifth, sixth and seventh lays burst three');
  assert.equal(minesLabel(g), `${PLAGUE_MINES.max}/${PLAGUE_MINES.max}`); assert.equal(actionReadiness(g, clock.t).tool.rounds, '4/4', 'the HUD shows the mines out');
  // a wall ahead: laid at the feet
  const w = arena({ foes: [[12, 12]] }); w.g.map.tiles[10 * 32 + 11].blocked = true; press(w.g, w.clock); const mw = w.g.plagueMines.mines.find((m: any) => m.on); assert.ok(C(mw) < 1e-9, 'at the feet');
  // the life runs out
  const l = arena({ foes: [[12, 12]] }); press(l.g, l.clock); idle(l.g, l.clock, Math.ceil((PLAGUE_MINES.life + .2) / DT)); assert.equal(minesOut(l.g), 0, 'it fizzles after its life'); assert.equal(gasLive(l.g), 0);
});

test('detonation: holding the tool bursts every mine out; a short press lays one; a foe that steps on an armed mine bursts it', () => {
  const { g, clock } = arena({ foes: [[12, 12]] });
  for (let i = 0; i < 3; i++) { press(g, clock, null, { x: Math.cos(i * 2), y: Math.sin(i * 2) }); idle(g, clock, Math.ceil(PLAGUE_MINES.cooldown / DT) + 1); }
  assert.equal(minesOut(g), 3);
  assert.equal(press(g, clock, 'tool'), true, 'a press with mines out begins a hold');
  for (let i = 0; i < Math.ceil(PLAGUE_MINES.hold / DT) - 2; i++) frame(g, clock, true); assert.equal(minesOut(g), 3, 'not yet');
  for (let i = 0; i < 4; i++) frame(g, clock, true);
  assert.equal(minesOut(g), 0, 'held: all burst at once'); assert.equal(gasLive(g), 3, 'each leaves its gas'); assert.match(g.message, /3 mines burst/);
  frame(g, clock, false); assert.equal(minesOut(g), 0, 'the held press lays nothing');
  idle(g, clock, 40); assert.equal(press(g, clock, 'tool'), true); assert.equal(minesOut(g), 1, 'with none out a press lays at once');
  idle(g, clock, 50); press(g, clock, 'tool', { x: 0, y: 1 }); frame(g, clock, true); frame(g, clock, false); assert.equal(minesOut(g), 2, 'a short press with mines out lays one on release');
  // stepping on: a foe on the spot bursts it once armed, not before
  const st = arena({ foes: [[1.2, 0]] }), e = st.g.enemies[0], log = spy(st.g);
  press(st.g, st.clock); const landed = lost(e); assert.ok(landed > 0, 'the landing hit'); idle(st.g, st.clock, Math.floor(PLAGUE_MINES.arm / DT) - 2); assert.equal(minesOut(st.g), 1, 'arming'); assert.equal(lost(e), landed, 'nothing more while it arms'); // 2026-12-04: was lost(e) === 0 (before the landing hit)
  idle(st.g, st.clock, 4); assert.equal(minesOut(st.g), 0, 'armed, stepped on: burst'); assert.ok(log.some((q) => q.full && Math.abs(q.amount - st.g.minesPower() * PLAGUE_MINES.nova.share) < 1e-6), 'the nova');
  // a foe walking onto a waiting mine
  const wk = arena({ foes: [[6, 0]] }); press(wk.g, wk.clock); idle(wk.g, wk.clock, 30); assert.equal(minesOut(wk.g), 1, 'no foe near: it waits');
  wk.g.enemies[0].x = 11; idle(wk.g, wk.clock, 1); assert.equal(minesOut(wk.g), 0, 'a foe walks onto it');
});

test('the burst: a nova on every foe near, then gas that cripples and makes foes in it take 15% more of every kind, bounded', () => {
  const { g, clock } = arena({ foes: [[1, 0], [1, 1.2], [1, 3.5]] }), [a, b, far] = g.enemies, log = spy(g);
  const m = layMine(g, clock.t, { x: 1, y: 0 }, 100, 2); m.arm = 0; explodeMine(g, m, clock.t);
  assert.deepEqual(log.filter((q) => q.full).map((q) => q.id).sort(), ['foe-0', 'foe-1'], 'the nova: the foes within its radius');
  assert.ok(log.every((q) => q.amount === 100 * PLAGUE_MINES.nova.share)); assert.equal(crippleStacks(a), PLAGUE_MINES.nova.stacks); assert.equal(crippleStacks(far), 0);
  assert.equal(gasLive(g), 1); log.length = 0;
  idle(g, clock, Math.round(PLAGUE_GAS.life / DT) + 2);
  const ticks = log.filter((q) => q.id === 'foe-0' && !q.full); assert.ok(Math.abs(ticks.length - PLAGUE_GAS.life / PLAGUE_GAS.tick) <= 1, `a tick every ${PLAGUE_GAS.tick} s (${ticks.length})`);
  assert.ok(ticks.every((q) => Math.abs(q.amount - 100 * PLAGUE_GAS.share) < 1e-9)); assert.ok(crippleStacks(a) >= PLAGUE_MINES.nova.stacks + ticks.length - 1 || crippleStacks(a) === CRIPPLE.stacks.ordinary, 'each tick lays a stack');
  assert.equal(log.filter((q) => q.id === 'foe-2').length, 0, 'outside the gas: nothing'); assert.equal(gasLive(g), 0, 'the cloud lingers its life, then goes');
  // the damage-taken mark: one mark, however many clouds; Tempo still multiplies with it
  const v = arena({ foes: [[1, 0]] }), e = v.g.enemies[0];
  assert.equal(vulnScale(e, v.clock.t), 1);
  for (let i = 0; i < 4; i++) { const q = layMine(v.g, v.clock.t, { x: 1, y: 0 }, 50, 1); explodeMine(v.g, q, v.clock.t); }
  assert.equal(gasLive(v.g), 4); frame(v.g, v.clock); assert.ok(plagued(e, v.clock.t));
  assert.equal(gasTakenScale(e, v.clock.t), 1 + PLAGUE_GAS.taken); assert.ok(Math.abs(vulnScale(e, v.clock.t) - (1 + PLAGUE_GAS.taken)) < 1e-12, 'four clouds: still one mark');
  for (let i = 0; i < 6; i++) { const q = layMine(v.g, v.clock.t, { x: 1, y: 0 }, 50, 1); explodeMine(v.g, q, v.clock.t); } assert.equal(gasLive(v.g), PLAGUE_GAS.cap, 'clouds capped');
  e.x = 25; idle(v.g, v.clock, Math.ceil(PLAGUE_GAS.linger / DT) + 2); assert.equal(gasTakenScale(e, v.clock.t), 1, 'it fades after the foe leaves');
  // in play: a hit on a foe in gas lands 15% more than the same hit outside it
  const hit = (inGas: boolean) => { const h = arena({ foes: [[1, 0]] }), f = h.g.enemies[0]; if (inGas) { const q = layMine(h.g, h.clock.t, { x: 1, y: 0 }, 1, 0); explodeMine(h.g, q, h.clock.t); frame(h.g, h.clock); } const before = f.hp; h.g.mineBlow(f, 200, h.clock.t, true); return before - f.hp; };
  const plain = hit(false), gassed = hit(true); assert.ok(Math.abs(gassed / plain - (1 + PLAGUE_GAS.taken)) < .02, `hits: ${plain} -> ${gassed}`);
  // overlapping clouds do not stack their ticks
  const o = arena({ foes: [[1, 0]] }), ol = spy(o.g); for (let i = 0; i < 3; i++) { const q = layMine(o.g, o.clock.t, { x: 1, y: 0 }, 100, 1); explodeMine(o.g, q, o.clock.t); } ol.length = 0;
  idle(o.g, o.clock, Math.round(2 / DT)); const n = ol.filter((q) => !q.full).length; assert.ok(n >= 3 && n <= 5, `one cloud's tick a tick in three clouds (${n} in 2 s)`);
  assert.ok(TEMPO.vuln > 0);
});

test('awakened: each burst shoots four spikes that pierce, strike each foe once and lay Cripple', () => {
  const line = [[1, 0], [3, 0], [4, 0], [5.2, 0], [1, -3], [1, 2.5]];
  const { g, clock } = arena({ awake: true, foes: line }), log = spy(g);
  press(g, clock); idle(g, clock, Math.ceil(PLAGUE_MINES.arm / DT) + 2); assert.equal(minesOut(g), 0, 'burst');
  assert.equal(spikesLive(g), PLAGUE_SPIKES.count, 'four spikes'); const dirs = g.plagueMines.spikes.filter((q: any) => q.on).map((q: any) => [Math.round(q.dx), Math.round(q.dy)].join()).sort();
  assert.deepEqual(dirs, ['-1,0', '0,-1', '0,1', '1,0'], 'ahead, behind and to both sides');
  idle(g, clock, Math.ceil(PLAGUE_SPIKES.range / PLAGUE_SPIKES.speed / DT) + 3); assert.equal(spikesLive(g), 0, 'they fly their range');
  const spikeHits = (id: string) => log.filter((q) => q.full && q.id === id && Math.abs(q.amount - g.minesPower() * PLAGUE_SPIKES.share) < 1e-6).length;
  assert.equal(spikeHits('foe-1'), 1); assert.equal(spikeHits('foe-2'), 1, 'it pierces'); assert.equal(spikeHits('foe-3'), 1, 'far along the line');
  assert.equal(spikeHits('foe-4'), 1, 'the side spike'); assert.equal(spikeHits('foe-5'), 1, 'the other side');
  for (const id of ['foe-1', 'foe-2', 'foe-3']) assert.ok(crippleStacks(g.enemies.find((e: any) => e.id === id)) >= PLAGUE_SPIKES.stacks, `${id} crippled by its spike`);
  // unawakened: none
  const u = arena({ foes: line }); press(u.g, u.clock); idle(u.g, u.clock, 30); assert.equal(spikesLive(u.g), 0); assert.equal(crippleStacks(u.g.enemies[2]), 0);
  // the pierce bound: a long crowd on the line
  const crowd = arena({ awake: true, foes: [[1, 0], ...Array.from({ length: 12 }, (_, i) => [2 + i * .3, 0])] }), cl = spy(crowd.g);
  const m = layMine(crowd.g, crowd.clock.t, { x: 1, y: 0 }, 100, 1, true); explodeMine(crowd.g, m, crowd.clock.t); idle(crowd.g, crowd.clock, 40);
  const ahead = cl.filter((q) => q.full && q.amount === 100 * PLAGUE_SPIKES.share && q.id !== 'foe-0').length; assert.ok(ahead <= PLAGUE_SPIKES.pierce, `pierces at most ${PLAGUE_SPIKES.pierce} (${ahead})`);
  const wall = arena({ awake: true, foes: [[3.5, 0]] }); wall.g.map.tiles[10 * 32 + 13].blocked = true; const wm = layMine(wall.g, wall.clock.t, { x: 1, y: 0 }, 100, 1, true); wm.x = 11.5; explodeMine(wall.g, wm, wall.clock.t); idle(wall.g, wall.clock, 40);
  assert.equal(wall.g.enemies[0].hp, 1e7, 'a wall stops it');
});

test('the find: one plague-sower\'s cairn per world, chosen by the seed on unexplored ground, laid last (after the Driver\'s post), taken once', () => {
  for (let i = 0; i < 40; i++) { const c = minesFindCandidate('SEED-A', i), d = Math.abs(c.rx) + Math.abs(c.ry); assert.ok(d >= PLAGUE_MINES_FIND.ring.min && d <= PLAGUE_MINES_FIND.ring.max, `ring ${d}`); }
  assert.deepEqual(minesFindCandidate('SEED-A', 3), minesFindCandidate('SEED-A', 3)); assert.notDeepEqual([0, 1, 2, 3].map((i) => minesFindCandidate('SEED-A', i)), [0, 1, 2, 3].map((i) => minesFindCandidate('SEED-B', i)));
  const s: any = freshSave(); s.seed = 'CAIRN-2'; const f = chooseMinesFind(s); assert.deepEqual([f.rx, f.ry, f.i], [minesFindCandidate('CAIRN-2', 0).rx, minesFindCandidate('CAIRN-2', 0).ry, 0]); assert.equal(chooseMinesFind(s), f, 'recorded once');
  const old: any = freshSave(); old.seed = 'CAIRN-2'; const c0 = minesFindCandidate('CAIRN-2', 0); old.explored[`${c0.rx},${c0.ry}`] = true; const f2 = chooseMinesFind(old); assert.ok(f2.i > 0 && !old.explored[`${f2.rx},${f2.ry}`], 'never on ground already seen');
  const g: any = new Game(s, 0); g.loadArea('overworld'); const F = g.save.plagueMines.find;
  let laid = 0; for (const [rx, ry] of [[0, 1], [1, 0], [F.rx, F.ry], [F.rx + 1, F.ry]]) { g.rx = rx; g.ry = ry; g.loadArea('overworld'); laid += g.map.objects.filter((o: any) => o.kind === 'plagueCairn').length; }
  assert.equal(laid, 1, 'one cairn, in its section');
  const at = g.save.plagueMines.find; g.rx = at.rx; g.ry = at.ry; g.loadArea('overworld'); const o = g.map.objects.find((q: any) => q.kind === 'plagueCairn');
  assert.ok(o); assert.equal(g.map.objects.at(-1), o, 'the last object of its section'); assert.deepEqual([o.x, o.y], [at.x, at.y]);
  g.player.x = o.x; g.player.y = o.y + .6; const r = g.interact('open', o.id); assert.ok(r.ok && r.first, r.message);
  assert.ok(g.save.inventory.some((q: any) => q.name === PLAGUE_MINES.name && q.property === PLAGUE_MINES.property), 'the satchel is in the pack'); assert.equal(minesRecipeOpen(g.save), true);
  const again = openMinesCairn(g.save, o, () => true); assert.equal(again.first, false); assert.equal(g.save.inventory.filter((q: any) => q.name === PLAGUE_MINES.name).length, 1, 'taken once');
  assert.match(JSON.stringify(g.save.narrative || {}), /plague-sower/, 'a journal entry');
  const z: any = freshSave(); z.seed = 'CAIRN-2'; const zf = chooseMinesFind(z); assert.match(minesScent(z, zf.rx + 1, zf.ry) || '', /west/); assert.equal(minesScent(z, zf.rx + 5, zf.ry), null);
  assert.match(readFileSync('src/game.ts', 'utf8'), /layWhipFind[^\n]*\n\s*if \(area === "overworld"\) \{ layMinesFind/, 'laid after the Driver\'s post, the last pass');
});

test('the cairn\'s section loads the same with the cairn waiting, taken and absent, apart from the cairn (no generator change)', () => {
  const reseed = () => { let a = 0x9e3779b9; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const J = (v: unknown) => JSON.stringify(v, (_k, x) => typeof x === 'function' ? undefined : x);
  const pack = (g: any) => ({ cairn: g.map.objects.filter((o: any) => o.kind === 'plagueCairn').length, objs: J(g.map.objects.filter((o: any) => o.kind !== 'plagueCairn')), tiles: J(g.map.tiles), spawns: J(g.map.enemySpawns), en: J(g.enemies.map((e: any) => [e.id, e.kind, e.x, e.y])) });
  const load = (seed: string, mode: string) => { const R = Math.random; reseed();
    try { const s: any = freshSave(); s.seed = seed; const { rx, ry } = chooseMinesFind(s);
      if (mode === 'none') s.plagueMines.find = { v: 1, i: 999, rx: 999, ry: 999, state: 'waiting' };
      const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
      if (mode === 'taken') { const o = g.map.objects.find((q: any) => q.kind === 'plagueCairn'); if (o) openMinesCairn(g.save, o, () => true); const s2: any = freshSave(); s2.seed = seed; s2.plagueMines = g.save.plagueMines; s2.explored = {}; s2.atlas = {}; const h: any = new Game(s2, 0); h.rx = rx; h.ry = ry; h.loadArea('overworld', false); return pack(h); }
      return pack(g);
    } finally { Math.random = R; } };
  let compared = 0;
  for (const seed of ['CAIRN-1', 'CAIRN-2', 'CAIRN-3', 'CAIRN-4']) {
    const none = load(seed, 'none'), waiting = load(seed, 'waiting'), taken = load(seed, 'taken');
    if (!waiting.cairn) continue; compared++; assert.equal(taken.cairn, 1, 'an emptied cairn stays'); assert.equal(none.cairn, 0);
    for (const k of ['objs', 'tiles', 'spawns', 'en'] as const) { assert.equal(waiting[k], none[k], `${seed}: ${k} with the cairn waiting`); assert.equal(taken[k], none[k], `${seed}: ${k} with it taken`); }
  }
  assert.ok(compared >= 2, 'cairn sections to compare');
});

test('the forge recipe: locked until the cairn; then cinder iron and lumen dust make a rare satchel at the Wayfarer\'s level', () => {
  const s: any = freshSave(); s.level = 22; s.materials.cinderIron = 30; s.materials.lumenDust = 20; const pack: any[] = [], store = (q: any) => { pack.push(q); return true; };
  assert.equal(forgePlagueMines(s, store).ok, false, 'locked'); assert.equal(s.materials.cinderIron, 30);
  s.plagueMines.unlocked = true; const r = forgePlagueMines(s, store); assert.ok(r.ok, r.message);
  assert.deepEqual([s.materials.cinderIron, s.materials.lumenDust], [30 - MINES_RECIPE.cinderIron, 20 - MINES_RECIPE.lumenDust]);
  assert.equal(pack.length, 1); assert.equal(pack[0].name, PLAGUE_MINES.name); assert.equal(pack[0].slot, 'secondary'); assert.equal(pack[0].tier, PLAGUE_MINES.forged.tier); assert.equal(pack[0].power, 22 + PLAGUE_MINES.forged.above); assert.equal(toolKey(pack[0]), 'plague-mines');
  const r2 = forgePlagueMines(s, store); assert.ok(r2.ok); assert.notEqual(pack[1].id, pack[0].id, 'each forged one its own id');
  s.materials.lumenDust = 0; assert.equal(forgePlagueMines(s, store).ok, false, 'not enough dust'); assert.equal(pack.length, 2);
  s.materials.lumenDust = 99; const full = forgePlagueMines(s, () => false); assert.equal(full.ok, false); assert.equal(s.materials.lumenDust, 99, 'a full pack spends nothing');
  const g: any = new Game(freshSave(), 0); g.save.plagueMines.unlocked = true; g.save.materials.cinderIron = 99; g.save.materials.lumenDust = 99; const n = g.save.inventory.length;
  assert.ok(g.forgeMines().ok); assert.equal(g.save.inventory.length, n + 1);
  assert.match(readFileSync('src/main.ts', 'utf8'), /game\.forgeMines\(\)/, 'Sela\'s forge offers it');
});

// The parity harness: the same bot (press the tool as soon as it takes it) for 15 s at matched builds (70% of the points in the
// tool's stat), on one standing foe and on a crowd of five. Whole damage per second, Cripple included.
function dps(tool: string, o: any = {}) {
  const { g, clock } = arena({ tool, lvl: o.lvl || 15, awake: !!o.awake, foes: o.foes });
  for (let i = 0; i < 15 / DT; i++) { press(g, clock); frame(g, clock); }
  return g.enemies.reduce((n: number, e: any) => n + lost(e), 0) / 15;
}
test('parity: the mines stay in the band with the Needle Caster, Rift Bombard and Hammerfall (alone and awakened, single and crowd) at the 0.9 s cooldown', () => {
  const crowd = [[1.2, 0], [1.6, .6], [1.6, -.6], [2.2, 0], [.8, .9]];
  for (const lvl of [15, 30]) {
    const needle = dps('Needle Caster', { lvl }), bombard = dps('Rift Bombard', { lvl }), hammer = dps('Hammerfall', { lvl }), mines = dps('mines', { lvl });
    const needleAll = dps('Needle Caster', { lvl, awake: true }), minesAll = dps('mines', { lvl, awake: true });
    const needleCrowd = dps('Needle Caster', { lvl, foes: crowd }), bombardCrowd = dps('Rift Bombard', { lvl, foes: crowd }), minesCrowd = dps('mines', { lvl, foes: crowd });
    const band = (x: number, lo: number, hi: number, what: string) => assert.ok(x >= lo && x <= hi, `L${lvl} ${what}: ${x.toFixed(2)} (${lo}-${hi})`);
    band(mines / needle, .85, 1.15, 'mines / Needle Caster'); band(mines / bombard, .75, 1.05, 'mines / Rift Bombard'); band(mines / hammer, .6, 1.1, 'mines / Hammerfall'); /* rebased 2026-12-04 (Hammerfall x1.4, BRAWLER.hammerfall.share 2.52: the band divided by 1.4; was .9-1.5) */ /* rebased 2026-12-04 (the landing hit, PLAGUE_MINES.landing: about 1.29x on one foe) */  /* rebased 2026-11-29 (the Might rework: Might Mastery on the Might tools; Tim to judge) */
    band(minesAll / needleAll, .6, .85, 'awakened: mines / Needle Caster'); band(minesAll / mines, 1.5, 2.1, 'the spikes');
    band(minesCrowd / bombardCrowd, .75, 1.05, 'a crowd: mines / Rift Bombard'); /* rebased 2026-12-04 (the landing hit, PLAGUE_MINES.landing: about 1.29x on one foe) */ /* rebased 2026-12-04 (tool balance pass: PLAGUE_MINES.power 1.4) */ /* rebased 2026-11-29 (the Might rework: Might Mastery on the Might tools; Tim to judge) */ band(minesCrowd / needleCrowd, 3, 6.5, 'a crowd: mines / Needle Caster');
  }
});

test('bounded: 60 s of mines laid and burst every frame (cooldowns wiped), awakened, keep every pool fixed and every number finite', () => {
  const ctx: any = new Proxy({}, { get: (o: any, k) => k in o ? o[k] : () => {}, set: (o: any, k, v) => { o[k] = v; return true; } }), toScreen = (q: any) => [q.x * 32, q.y * 32];
  const { g, clock } = arena({ awake: true, foes: Array.from({ length: 12 }, (_, i) => [1 + (i % 4), (i >> 2) - 1]) }); g.presentation = { reduceMotion: false, effectiveQuality: 'full' };
  press(g, clock); const K = g.plagueMines, sizes = [K.mines.length, K.gas.length, K.novas.length, K.spikes.length, ...K.spikes.map((q: any) => q.hits.length)];
  for (let i = 0; i < 60 / DT; i++) {
    g.toolReadyAt = 0; g.player.attackReadyAt = 0; press(g, clock, i % 5 === 0 ? 'tool' : null, { x: Math.cos(i), y: Math.sin(i) });
    if (i % 3 === 0) detonateAll(g, clock.t); if (i % 11 === 0) { const m = layMine(g, clock.t, { x: 1, y: 0 }, 40, 2, true); explodeMine(g, m, clock.t); }
    frame(g, clock, i % 25 > 12); drawPlagueMines(ctx, g, toScreen, 32, clock.t / 1000);
    if (i % 7 === 0) { g.presentation.effectiveQuality = ['low', 'balanced', 'full'][i % 3]; g.presentation.reduceMotion = i % 2 === 0; drawMinePodStd(ctx, 320, 320, 32, 'left', i); }
    assert.ok(minesOut(g) <= PLAGUE_MINES.max && gasLive(g) <= PLAGUE_GAS.cap && spikesLive(g) <= PLAGUE_SPIKES.cap);
    for (const e of g.enemies) { e.hp = 1e7; e.dead = false; e.x = Math.min(Math.max(e.x, 3), 28); e.y = Math.min(Math.max(e.y, 3), 28); }
    Object.assign(g.player, { x: 10, y: 10, hp: Math.max(1, g.player.hp) });
  }
  assert.deepEqual([K.mines.length, K.gas.length, K.novas.length, K.spikes.length, ...K.spikes.map((q: any) => q.hits.length)], sizes, 'the pools never grow');
  for (const e of g.enemies) { assert.ok(crippleStacks(e) <= CRIPPLE.stacks.ordinary); assert.ok(vulnScale(e, clock.t) <= 1 + PLAGUE_GAS.taken + 1e-12, 'the mark never stacks'); }
  assert.ok([g.player.x, g.player.y, ...g.enemies.flatMap((e: any) => [e.x, e.y, e.hp]), ...K.mines.flatMap((m: any) => [m.x, m.y, m.left, m.arm, m.power]), ...K.gas.flatMap((q: any) => [q.x, q.y, q.left, q.tick]), ...K.spikes.flatMap((q: any) => [q.x, q.y, q.left])].every(Number.isFinite), 'finite');
  assert.ok(g.effects.length < 200 && g.projectiles.length < 100, 'the game\'s own lists stay bounded (the mines add none)');
  clearPlagueMines(g); assert.deepEqual([minesOut(g), gasLive(g), spikesLive(g)], [0, 0, 0]);
});

test('save and resume: additive at schema 14, normalised, unknown fields kept; the mines and gas resume exactly in their area; spikes are cleared', () => {
  const f: any = freshSave(); assert.deepEqual([f.plagueMines.v, f.plagueMines.unlocked, f.plagueMines.forged, f.plagueMines.find], [1, false, 0, null]);
  const raw: any = freshSave(); delete raw.plagueMines; const m: any = migrateSave(JSON.parse(JSON.stringify(raw))); assert.deepEqual(m.plagueMines, { v: 1, unlocked: false, forged: 0, find: null }); assert.equal(m.version, 14);
  const odd: any = freshSave(); odd.plagueMines = { v: 1, unlocked: true, forged: 'x', extra: 7, find: { v: 1, i: 2, rx: 20, ry: -3, state: 'opened', x: 4, y: 9, later: true } };
  const n: any = migrateSave(JSON.parse(JSON.stringify(odd))); assert.equal(n.plagueMines.extra, 7, 'unknown fields kept'); assert.equal(n.plagueMines.find.later, true); assert.equal(n.plagueMines.forged, 0); assert.equal(n.plagueMines.unlocked, true);
  assert.equal(ensurePlagueMines({ plagueMines: { find: { rx: 1.5, ry: 0, state: 'waiting' } } } as any).find, null, 'a broken find is dropped');
  // in play, on the journey's own ground: two mines out and a cloud, then a reload
  const s: any = freshSave(); s.seed = 'MINE-RESUME'; s.equipment.secondary = minesItem(s); s.equipment.secondary.awakened = { ...AWAKE };
  const g: any = new Game(s, 0), now = 5000; g.enemies = [];
  const a = layMine(g, now, { x: 1, y: 0 }, 33, 1.5, true), b = layMine(g, now, { x: 0, y: 1 }, 44, 2.5, false), c = layMine(g, now, { x: -1, y: 0 }, 55, 3);
  explodeMine(g, c, now); a.left = 17.25; a.arm = .1; g.plagueMines.gas.find((q: any) => q.on).left = 2.5;
  const keep = (q: any) => [q.x, q.y, q.left, q.power, q.crip];
  const before = { mines: g.plagueMines.mines.filter((q: any) => q.on).map((q: any) => [...keep(q), q.arm, q.awake]), gas: g.plagueMines.gas.filter((q: any) => q.on).map(keep) };
  assert.equal(spikesLive(g), 0); assert.equal(before.mines.length, 2); assert.equal(before.gas.length, 1);
  g.setPaused(true, now); const back: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(now + 10))), now + 1000);
  assert.ok(back.plagueMines, 'restored'); assert.deepEqual({ mines: back.plagueMines.mines.filter((q: any) => q.on).map((q: any) => [...keep(q), q.arm, q.awake]), gas: back.plagueMines.gas.filter((q: any) => q.on).map(keep) }, before, 'exactly as they were');
  assert.equal(back.save.equipment.secondary.name, PLAGUE_MINES.name); assert.equal(back.plagueMines.hold.on, false);
  // another area: nothing comes back; a death clears them
  const snap: any = g.exportSnapshot(now + 10); snap.session.playerRuntime.plagueMines.where = 'dungeon:elsewhere';
  const other: any = new Game(deserializeSave(serializeSave(snap)), now + 1000); assert.equal(minesOut(other) + gasLive(other), 0, 'laid elsewhere: cleared');
  back.loadArea('overworld'); assert.equal(minesOut(back) + gasLive(back), 0, 'a new area clears them');
  void b;
});

test('presentation: the Close View models within their budgets, the held pod in Gear, the Wardrobe and Close View; the drawings read the pools only', () => {
  assert.ok(modelSupported('plagueMine')); assert.ok(modelTriangleCount('plagueMine') > 20 && modelTriangleCount('plagueMine') <= 160, `the mine model (${modelTriangleCount('plagueMine')})`);
  const parts = heroGearParts('plague-mines'); let tris = 0; for (const p of parts) tris += p.mesh.length / 27; assert.ok(tris > 20 && tris <= 96, `the held pod within the largest held gear (${tris})`);
  assert.equal(CLOSE_VIEW_HELD_GEAR['plague-mines'].hand, 'right');
  const s: any = freshSave(); s.equipment.secondary = minesItem(s); const w = rangedWeapon(s.equipment.secondary);
  assert.equal(simpleToolAppearanceKind(w), 'plague-mines'); assert.equal(importedEmitterAppearance(null, w, false), 'plague-mines', 'carried: the pod');
  assert.equal(importedEmitterAppearance({ profile: 'emitter', toolAppearance: { v: 1, kind: 'plague-mines' } }, null, true), 'plague-mines', 'tossing: the pod');
  assert.equal(wardrobeHeld(s, false, true).profile, 'plague-mines', 'the Wardrobe shows it in hand');
  assert.match(readFileSync('src/main.ts', 'utf8'), /name\.includes\("Plague"\)\?"mines"/, 'its own Gear icon');
  const m = { on: true, x: 3, y: 4, dx: 1, dy: 0, left: 10, seq: 2 }; const a: any = minePresentation(m); assert.equal(a.kind, 'plagueMine'); assert.ok(a.alpha > 0 && a.alpha <= 1); assert.equal(minePresentation({ on: false }), null);
  const ctx: any = new Proxy({}, { get: (o: any, k) => k in o ? o[k] : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}, set: (o: any, k, v) => { o[k] = v; return true; } });
  drawMinesCairn(ctx, { x: 2, y: 2, state: 'closed' }, 32, 100); drawMinesCairn(ctx, { x: 2, y: 2, state: 'opened' }, 32, 100); drawMineBody(ctx, 10, 10, 32, 0, false);
  drawPlagueMines(ctx, { plagueMines: null, presentation: {} }, () => [0, 0], 32, 0);
  // Close View capture: each mine is one captured actor
  const { g, clock } = arena({ foes: [[9, 9]] }); for (let i = 0; i < 3; i++) { g.toolReadyAt = 0; press(g, clock, null, { x: Math.cos(i * 2), y: Math.sin(i * 2) }); }
  const seen: any[] = []; drawPlagueMines(ctx, g, (q: any) => [q.x * 32, q.y * 32], 32, 0, { captureActor: (spec: any) => { seen.push(spec.sample()); return true; } });
  assert.equal(seen.length, 3); assert.ok(seen.every((q) => q.kind === 'plagueMine'));
});
