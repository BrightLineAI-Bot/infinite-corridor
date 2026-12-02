// The Sentinel Rig, Technomancer's Broil and Technomancer's Edge (Tim, 2026-11-30; sentinel-rig.ts). A primary of mechanical arms on
// the Wayfarer's back: one arm, plus one per Echo glyph socketed (at most three, the third a cannon). The cycle is left chop, right
// chop, cannon for as many arms as she has. Broil (a Transit Lattice art) is held: she stands still while eruptions burst under up to
// three foes; 4 s at most, longer with Essence Walk while it burns 40 stamina a second; a final burst. Awakened, every chop leaves a
// crystalline slash (at most five). Found once a world at any tier, never forged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SENTINEL_RIG, BROIL, EDGE, SENTINEL_FIND, ensureSentinelRig, sentinelItem, isSentinelRig, rigArmsFor, nextRigStep, rigChop, rigChopHits, sentinelFindCandidate, chooseSentinelFind, laySentinelFind, openSentinelHarness, sentinelScent,
  pulsesLive, slashesLive, broilOn, savedBroil, restoreBroil, sentinelPose, closeArmKind, CLOSE_ARM_FRAMES, drawSentinelRigStd, drawSentinel, drawSentinelHarness, slashPresentation, pulsePresentation, spawnEdgeSlash, slashTouches } from '../src/sentinel-rig.ts';
import { WEAPON_ARTS, AWAKENED_ARTS, artFor, awakenedFor } from '../src/weapon-arts.ts';
import { TOOL_FORMS } from '../src/lattice-fields.ts';
import { primaryProfile, weaponKey, weaponScaling, isValidItem, primaryCarryKind, SCALING_BLENDS, APERTURE_BANDS, FOUND_LOOT, generateItem } from '../src/items.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, scaledBonus, scalingMight } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { mightMastery } from '../src/brawler-spells.ts';
import { modelSupported, modelTriangleCount, writeCloseViewModel, heroGearParts } from '../src/close-view-models.ts';

const DT = .02, AWAKE = { resonance: 'wildfire', version: 1 }, R = SENTINEL_RIG;
const tiles = () => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false }));
// A flat open arena at (10, 10), its foes standing still. `echoes` Echo glyphs in the rig (relic: three sockets).
function arena({ echoes = 0, awake = false, art = false, foes = [[1.2, 0]] as number[][], lvl = 30 } = {}) {
  const s: any = freshSave(); s.seed = 'RIG-ARENA'; s.level = lvl; s.stats = { Might: 15, Finesse: 15, Focus: 1, Vigor: 1, Resolve: 1 };
  s.equipment.primary = { ...sentinelItem(s), tier: 'relic', glyphs: Array.from({ length: 3 }, (_, i) => i < echoes ? 'echo' : null) }; if (awake) s.equipment.primary.awakened = { ...AWAKE };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = art ? ['field:broil'] : [];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: tiles() };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15, stamina: 300 }); s.maxStamina = 300; s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return { s, g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any, held = false, stick = { x: 0, y: 0 }) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: stick, consume: () => false, held: (k: string) => k === 'attack' && held }, clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const press = (g: any, clock: any, action: string | null = null, dir = { x: 1, y: 0 }) => { g.attackAction = action; try { return g.primaryAttack(clock.t, dir); } finally { g.attackAction = null; } };
const lost = (e: any) => 1e7 - e.hp;
function spy(g: any) { const log: any[] = []; const own = g.artBlow.bind(g); g.artBlow = (e: any, amount: number, ...rest: any[]) => { log.push({ id: e.id, amount }); return own(e, amount, ...rest); }; return log; }

test('the rig: a primary of Might and Finesse together; its numbers in tables; found, never forged or rolled; wired in', () => {
  const s: any = freshSave(), w = sentinelItem(s);
  assert.equal(weaponKey(w), 'sentinel-rig'); assert.equal(weaponScaling(w), 'might+stamina'); assert.ok(isSentinelRig(w) && isValidItem(w)); assert.equal(primaryCarryKind(w), 'sentinel-rig');
  assert.equal(primaryProfile(w).shape, 'rig'); assert.equal(primaryProfile({ id: 'x', name: R.name }).shape, 'rig', 'known by name too');
  assert.ok(Object.isFrozen(R) && Object.isFrozen(BROIL) && Object.isFrozen(EDGE) && Object.isFrozen(SENTINEL_FIND));
  assert.deepEqual({ ...SCALING_BLENDS['might+stamina'] }, { might: 1, stamina: 1 });
  // both stats lift the bonus; a split build reads what a single-stat build of the same total reads; Might Mastery at half strength
  const at = (Might: number, Finesse: number) => { const q: any = freshSave(); q.level = 30; q.stats = { Might, Finesse, Focus: 1, Vigor: 1, Resolve: 1 }; return q; };
  const b = (q: any) => scaledBonus(q, 'might+stamina', 'melee');
  assert.equal(b(at(21, 1)) - b(at(1, 1)), 20 * 2, 'a Might rank as a Might weapon reads it');
  assert.equal(b(at(1, 21)) - b(at(1, 1)), 20 * 2, 'a Finesse rank as a Finesse weapon reads it');
  assert.equal(b(at(11, 11)), b(at(21, 1)), 'a split build matches a Might build of the same total');
  assert.ok(Math.abs(scalingMight(at(41, 1), 'might+stamina') - (1 + (mightMastery(at(41, 1)) - 1) * .5)) < 1e-12); assert.equal(scalingMight(at(41, 1), 'stamina'), 1);
  assert.ok(PROGRESSION_ROWS.some((r: any) => r.id === 'gear:sentinel-rig') && PROGRESSION_ROWS.some((r: any) => r.id === 'field:broil') && PROGRESSION_ROWS.some((r: any) => r.id === 'awakened:technomancers-edge'));
  assert.equal(TOOL_FORMS.broil.name, BROIL.name); assert.equal(WEAPON_ARTS.arts.broil.weapon, 'sentinel-rig'); assert.equal(AWAKENED_ARTS.moves['technomancers-edge'].weapon, 'sentinel-rig');
  const items = readFileSync('src/items.ts', 'utf8'), main = readFileSync('src/main.ts', 'utf8');
  assert.equal(/forgeSentinel|SENTINEL_RECIPE/.test(main + readFileSync('src/sentinel-rig.ts', 'utf8')), false, 'never forged');
  for (const f of ['scripts/build.mjs', 'sw.js', 'proving-ground/sw.js']) assert.match(readFileSync(f, 'utf8'), /sentinel-rig/, f);
});

test('arms: one, plus one per Echo glyph socketed, at most three (the fists\' way of counting Echo glyphs)', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 9].map(rigArmsFor), [1, 2, 3, 3, 3, 3]);
  for (const n of [0, 1, 2, 3]) { const { g } = arena({ echoes: n }); assert.equal(g.rigArms(), Math.min(3, 1 + n), `${n} Echo glyphs`); }
  // the Echo glyphs are arms, never a delayed copy of each blow
  const { g, clock } = arena({ echoes: 2 }); press(g, clock); assert.equal((g.glyphTimers || []).filter((q: any) => q.kind === 'strike').length, 0, 'no Echo copy queued');
});

test('the cycle: 1 arm left, left, left; 2 arms left, right; 3 arms left, right, cannon; a pause starts it again', () => {
  for (const [arms, want] of [[1, ['left', 'left', 'left', 'left']], [2, ['left', 'right', 'left', 'right']], [3, ['left', 'right', 'cannon', 'left', 'right', 'cannon']]] as any) {
    let prev: any = null; const got = []; for (let i = 0; i < want.length; i++) { prev = nextRigStep(prev, 1000 + i * 450, arms); got.push(prev.kind); }
    assert.deepEqual(got, want, `${arms} arms`);
  }
  let p: any = nextRigStep(null, 0, 3); p = nextRigStep(p, 400, 3); assert.equal(p.kind, 'right'); assert.equal(nextRigStep(p, 400 + R.window * 1000 + 1, 3).kind, 'left', 'a pause starts it again');
  assert.equal(nextRigStep({ ...p, arms: 2 }, 800, 3).kind, 'left', 'a new arm count starts it again');
  // in play: three presses with three arms are two chops and a pulse
  const { g, clock } = arena({ echoes: 2, foes: [[1.2, 0]] }); const kinds = [];
  for (let i = 0; i < 6; i++) { press(g, clock); kinds.push(g.rigCycle.kind); idle(g, clock, 23); }
  assert.deepEqual(kinds, ['left', 'right', 'cannon', 'left', 'right', 'cannon']);
});

test('the chops: the left starts outside the forward cone on her left and ends a little past centre; the right mirrors it; together wider and longer than the Verge Cleaver', () => {
  const L = rigChop('left'), Rt = rigChop('right'), cleaver = primaryProfile({ name: 'Verge Cleaver' });
  assert.ok(L.from < -45 && L.to > 0 && L.to <= 30, 'from outside the 90° cone on her left (negative: her left) to a little past centre'); assert.deepEqual([Rt.from, Rt.to], [-L.from, -L.to]);
  assert.ok(Rt.from - L.from > cleaver.arc, 'the pair spans more than the Cleaver\'s 180°'); assert.ok(R.profile.range > cleaver.range && R.profile.range < cleaver.range + .5, 'a bit farther, not super far');
  // foes round her at 1.5 tiles facing east (+x, y down: her left is -y)
  const at = (deg: number, r = 1.5) => ({ id: `${deg}`, x: 10 + Math.cos(deg * Math.PI / 180) * r - .5, y: 10 + Math.sin(deg * Math.PI / 180) * r - .45, hp: 1 });
  const hit = (chop: any, deg: number, r = 1.5) => rigChopHits([at(deg, r)], 10, 10, 1, 0, R.profile.range, chop).length === 1;
  assert.ok(hit(L, -100) && hit(L, -60) && hit(L, 0) && hit(L, 12), 'the left chop: her left, the forward-left and the front');
  assert.ok(!hit(L, 60) && !hit(L, 120) && !hit(L, 180), 'not her right or behind');
  assert.ok(hit(Rt, 100) && hit(Rt, 0) && !hit(Rt, -60), 'the right chop mirrors it');
  assert.ok(!hit(L, 0, 2.6) && hit(L, 0, 2.0), 'reach about 2 tiles');
  // a wall between shields; in play a chop strikes through the weapon's pipeline once per foe
  const wall = (x: number, y: number) => !(x > 10.7 && x < 11);
  assert.equal(rigChopHits([at(0, 1.5)], 10, 10, 1, 0, R.profile.range, L, null, wall).length, 0, 'a wall shields');
  const { g, clock } = arena({ foes: [[1.2, 0], [0, -1.2], [0, 1.4]] }); press(g, clock);
  assert.ok(lost(g.enemies[0]) > 0 && lost(g.enemies[1]) > 0, 'front and left'); assert.equal(lost(g.enemies[2]), 0, 'not the right');
});

test('the cannon: the third arm\'s pulse flies, bursts on the first foe and splashes; through artBlow; anchored foes never knocked', () => {
  const { g, clock } = arena({ echoes: 2, foes: [[5, 0], [5.6, .5], [0, 3]] }); const log = spy(g);
  press(g, clock); idle(g, clock, 23); press(g, clock); idle(g, clock, 23); log.length = 0;
  const before = g.enemies.map((e: any) => ({ x: e.x, y: e.y })); g.enemies[0].boss = true;
  press(g, clock); assert.equal(g.rigCycle.kind, 'cannon'); assert.equal(pulsesLive(g), 1);
  idle(g, clock, 40); assert.equal(pulsesLive(g), 0, 'it burst');
  const first = log.find((q) => q.id === 'foe-0'); assert.ok(first, JSON.stringify(log));
  assert.ok(log.some((q) => q.id === 'foe-1' && Math.abs(q.amount / first.amount - R.cannon.splash) < 1e-9), `the struck foe whole, the next by its splash ${JSON.stringify(log)}`);
  assert.ok(!log.some((q) => q.id === 'foe-2'), 'nothing off its line');
  assert.ok(Math.abs(g.enemies[0].x - before[0].x) < 1e-3, 'a boss is never knocked'); assert.ok(Math.abs(g.enemies[1].x - before[1].x) > .05, 'others are');
});

test('Broil: three presses arm it; the charge is stored; holding Attack spends it, she stands still and eruptions burst under up to three foes', () => {
  const { g, clock } = arena({ art: true, foes: [[1.2, 0], [0, 2], [-2, 0], [0, -2.5], [2.5, 1]] });
  assert.equal(artFor(g.save), 'broil');
  for (let i = 0; i < 3; i++) { press(g, clock); idle(g, clock, 23); }
  assert.equal(g.weaponArts.armed, true, 'armed'); idle(g, clock, 200); assert.equal(g.weaponArts.armed, true, 'stored');
  const log = spy(g);
  press(g, clock, 'attack'); for (let i = 0; i < 20 && !broilOn(g); i++) frame(g, clock, true);
  assert.ok(broilOn(g), 'held'); const x0 = g.player.x; assert.equal(g.weaponArts.armed, false, 'the charge is spent');
  for (let i = 0; i < 40; i++) frame(g, clock, true, { x: 1, y: 0 });
  assert.ok(Math.abs(g.player.x - x0) < .15, `stationary while held (moved ${(g.player.x - x0).toFixed(3)})`);
  const ids = new Set(log.map((q) => q.id)); assert.ok(ids.size <= 3, `at most three foes erupt (${[...ids]})`); assert.ok(ids.size === 3);
  assert.ok(!ids.has('foe-3') && !ids.has('foe-4') || ids.size === 3);
  frame(g, clock, false); assert.ok(!broilOn(g), 'let go: it ends'); assert.ok(g.sentinel.flashes.some((f: any) => f.kind === 'final' && f.life > 0), 'in a final burst');
});

test('Broil on one foe: all three eruptions stack under it each tick; the hold caps at 4 s', () => {
  const { g, clock } = arena({ art: true, foes: [[1.4, 0]] });
  for (let i = 0; i < 3; i++) { press(g, clock); idle(g, clock, 23); }
  const log = spy(g); press(g, clock, 'attack'); let t = 0; while (!broilOn(g) && t++ < 30) frame(g, clock, true);
  assert.ok(broilOn(g)); const start = clock.t; log.length = 0;
  frame(g, clock, true); for (let i = 0; i < Math.round(BROIL.tick / DT) + 1; i++) frame(g, clock, true);
  const tick = log.filter((q) => q.id === 'foe-0'); assert.ok(tick.length >= BROIL.eruptions, `three under one foe (${tick.length})`); assert.equal(tick.length % BROIL.eruptions, 0);
  while (broilOn(g) && clock.t - start < 8000) frame(g, clock, true);
  const held = (clock.t - start) / 1000; assert.ok(held >= BROIL.maxHold - .1 && held <= BROIL.maxHold + .1, `capped at 4 s (${held.toFixed(2)})`);
});

test('Broil with Essence Walk: past 4 s it holds on, burning 40 stamina a second, and ends when stamina runs out', () => {
  assert.equal(BROIL.essence.staminaPerSec, 40); assert.equal(BROIL.essence.maxHold, 10);
  const { g, clock } = arena({ art: true, foes: [[1.4, 0]] });
  for (let i = 0; i < 3; i++) { press(g, clock); idle(g, clock, 23); }
  press(g, clock, 'attack'); let t = 0; while (!broilOn(g) && t++ < 30) frame(g, clock, true);
  const start = clock.t; g.essenceUntil = clock.t + 60000; g.player.stamina = 120; g.save.maxStamina = 120;
  let at4 = NaN; while (broilOn(g) && clock.t - start < 12000) { frame(g, clock, true); if (Number.isNaN(at4) && clock.t - start >= 4200) at4 = g.player.stamina; }
  const held = (clock.t - start) / 1000; assert.ok(held > BROIL.maxHold + .5, `held past 4 s (${held.toFixed(2)})`);
  assert.ok(held < BROIL.maxHold + 120 / (40 - 9) + .5, 'until stamina ran out'); assert.ok(g.player.stamina < 5, 'stamina spent');
  // without Essence Walk the same hold ends at 4 s with stamina untouched by it
  const b = arena({ art: true, foes: [[1.4, 0]] }); for (let i = 0; i < 3; i++) { press(b.g, b.clock); idle(b.g, b.clock, 23); }
  press(b.g, b.clock, 'attack'); t = 0; while (!broilOn(b.g) && t++ < 30) frame(b.g, b.clock, true); b.g.player.stamina = 120; const s0 = b.clock.t;
  while (broilOn(b.g) && b.clock.t - s0 < 9000) frame(b.g, b.clock, true); assert.ok((b.clock.t - s0) / 1000 <= BROIL.maxHold + .1); assert.ok(b.g.player.stamina >= 119);
  assert.match(readFileSync('src/sentinel-rig.ts', 'utf8'), /over && essence \? |if \(over && essence\) p\.stamina = /, 'mirrors the Cyclone Heel\'s Essence Walk burn');
});

test('Edge: awakened, every chop leaves a slash that cuts each foe at most once a tick; at most five live, a new one replacing the oldest', () => {
  const { g, clock } = arena({ awake: true, echoes: 1, foes: [[1.3, 0]] });
  assert.equal(awakenedFor(g.save), 'technomancers-edge');
  press(g, clock); assert.equal(slashesLive(g), 1, 'one per chop');
  const log = spy(g); for (let i = 0; i < 40; i++) frame(g, clock);
  const cuts = log.filter((q) => q.id === 'foe-0').length; assert.ok(cuts >= 1 && cuts <= Math.ceil(EDGE.life / EDGE.tick), `a per-foe tick, not every frame (${cuts})`);
  for (let i = 0; i < 12; i++) { g.player.attackReadyAt = 0; press(g, clock); frame(g, clock); assert.ok(slashesLive(g) <= EDGE.pool, 'never more than five'); }
  assert.equal(slashesLive(g), EDGE.pool); assert.equal(g.sentinel.slashes.length, EDGE.pool, 'a fixed pool');
  // the slash hangs along the chop's arc
  const q = spawnEdgeSlash({ player: { x: 0, y: 0 } } as any, 10, 10, 1, 0, rigChop('left'), 10); assert.ok(slashTouches(q, 10 + EDGE.radius, 10)); assert.ok(!slashTouches(q, 10, 10 + EDGE.radius), 'not on her right');
});

test('the find: one harness per world on unexplored ground, laid last, taken once; its section otherwise unchanged', () => {
  assert.equal(SENTINEL_FIND.key, 'sentinel-rig-find:v1');
  for (let i = 0; i < 40; i++) { const c = sentinelFindCandidate('SEED-A', i), d = Math.abs(c.rx) + Math.abs(c.ry); assert.ok(d >= SENTINEL_FIND.ring.min && d <= SENTINEL_FIND.ring.max); }
  const old: any = freshSave(); old.seed = 'SR-1'; const c0 = sentinelFindCandidate('SR-1', 0); old.explored[`${c0.rx},${c0.ry}`] = true; const f2 = chooseSentinelFind(old); assert.ok(f2.i > 0 && !old.explored[`${f2.rx},${f2.ry}`], 'never on seen ground');
  const s: any = freshSave(); s.seed = 'SR-1'; const g: any = new Game(s, 0); g.loadArea('overworld'); const F = g.save.sentinelRig.find; assert.equal(F.state, 'waiting');
  let laid = 0; for (const [rx, ry] of [[0, 1], [F.rx, F.ry], [F.rx + 1, F.ry]]) { g.rx = rx; g.ry = ry; g.loadArea('overworld'); laid += g.map.objects.filter((o: any) => o.kind === 'sentinelHarness').length; }
  assert.equal(laid, 1);
  g.rx = F.rx; g.ry = F.ry; g.loadArea('overworld'); const o = g.map.objects.find((q: any) => q.kind === 'sentinelHarness'); assert.ok(o);
  const after = g.map.objects.slice(g.map.objects.indexOf(o) + 1).map((q: any) => q.kind); assert.ok(after.every((k: string) => k === 'zipCache'), 'laid after every other pass but the Zipcaster\'s cache');
  const n = g.save.inventory.length; g.player.x = o.x; g.player.y = o.y + .6; const r = g.interact('open', o.id); assert.ok(r.ok && r.first, r.message);
  assert.equal(g.save.inventory.length, n + 1); assert.ok(isSentinelRig(g.save.inventory.at(-1))); assert.ok(!openSentinelHarness(g.save, o, () => true).first, 'once');
  const z: any = freshSave(); z.seed = 'SR-1'; const zf = chooseSentinelFind(z); assert.match(sentinelScent(z, zf.rx + 1, zf.ry), /west/); assert.equal(sentinelScent(z, zf.rx + 9, zf.ry), null);
  assert.match(readFileSync('src/game.ts', 'utf8'), /layStriderFind\([^\n]*\n\s*if \(area === "overworld"\) \{ laySentinelFind\([^\n]*\n\s*if \(area === "overworld"\) \{ layZipFind/, 'laid after the Strider Rig\'s wreck');
  const reseed = () => { let a = 0x9e3779b9; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const J = (v: unknown) => JSON.stringify(v, (_k, x) => typeof x === 'function' ? undefined : x);
  const load = (seed: string, mode: string) => { const Rn = Math.random; reseed(); try { const s: any = freshSave(); s.seed = seed; const { rx, ry } = chooseSentinelFind(s);
    if (mode === 'none') s.sentinelRig.find = { v: 1, i: 999, rx: 999, ry: 999, state: 'waiting' };
    const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
    return { n: g.map.objects.filter((o: any) => o.kind === 'sentinelHarness').length, objs: J(g.map.objects.filter((o: any) => o.kind !== 'sentinelHarness')), tiles: J(g.map.tiles), spawns: J(g.map.enemySpawns) }; } finally { Math.random = Rn; } };
  let compared = 0; for (const seed of ['SR-1', 'SR-2', 'SR-3']) { const none = load(seed, 'none'), wait = load(seed, 'waiting'); if (!wait.n) continue; compared++; for (const k of ['objs', 'tiles', 'spawns'] as const) assert.equal(wait[k], none[k], `${seed} ${k}`); }
  assert.ok(compared >= 2, 'sections to compare');
});

test('every Infinite tier: the harness waits somewhere in every journey whatever the Aperture band, never given or consumed by a tier', () => {
  const bands = [0, 3, 10, 12, 13, 14, 20, 30, 39].filter((i) => i < APERTURE_BANDS.length);
  for (const seed of ['TIER-A', 'TIER-B']) for (const b of bands) {
    const s: any = freshSave(); s.seed = seed; s.perception.aperture = APERTURE_BANDS[b].threshold; s.progression = { ...s.progression, mode: b % 2, start: b % 2 };
    const m: any = migrateSave(JSON.parse(JSON.stringify(s))); const f = chooseSentinelFind(m); assert.ok(f && f.state === 'waiting', `${seed} band ${b}: a find waits`);
    const g: any = new Game(m, 0); g.rx = f.rx; g.ry = f.ry; g.loadArea('overworld'); assert.equal(g.map.objects.filter((o: any) => o.kind === 'sentinelHarness').length, 1, `${seed} band ${b}: laid`);
    assert.ok(!g.save.inventory.some(isSentinelRig) && !isSentinelRig(g.save.equipment.primary), 'no tier gives it');
  }
  assert.equal(/sentinel/i.test(readFileSync('src/journey-start.ts', 'utf8')), false, 'no tier gate in the journey start');
  const row = PROGRESSION_ROWS.find((r: any) => r.id === 'gear:sentinel-rig'); assert.equal(row.v0.gate, null, 'no gate'); assert.equal(row.tier, null, 'no tier');
});

test('save and resume: additive at schema 14, unknown fields kept; a Broil held resumes on its ticks and ends in its burst; the rest is runtime only', () => {
  const f: any = freshSave(); assert.deepEqual(f.sentinelRig, { v: 1, unlocked: false, find: null });
  const raw: any = freshSave(); delete raw.sentinelRig; const m: any = migrateSave(JSON.parse(JSON.stringify(raw))); assert.deepEqual(m.sentinelRig, { v: 1, unlocked: false, find: null }); assert.equal(m.version, 14);
  const odd: any = migrateSave({ ...JSON.parse(JSON.stringify(freshSave())), sentinelRig: { keep: 7, find: { rx: 3, ry: 12, state: 'opened', i: 2, later: true } } });
  assert.deepEqual([odd.sentinelRig.keep, odd.sentinelRig.find.later, odd.sentinelRig.find.state], [7, true, 'opened']);
  assert.equal(ensureSentinelRig({ sentinelRig: { find: { rx: 1.5, ry: 0, state: 'waiting' } } }).find, null, 'a broken find is dropped');
  const { g, clock } = arena({ art: true, foes: [[1.4, 0]] }); for (let i = 0; i < 3; i++) { press(g, clock); idle(g, clock, 23); }
  press(g, clock, 'attack'); let t = 0; while (!broilOn(g) && t++ < 30) frame(g, clock, true); for (let i = 0; i < 30; i++) frame(g, clock, true);
  const saved = savedBroil(g); assert.ok(saved && saved.ticks >= 1); g.save.session.playerRuntime.sentinelBroil = saved;
  const s2: any = deserializeSave(serializeSave(g.save)); assert.deepEqual(s2.session.playerRuntime.sentinelBroil, saved, 'saved exactly');
  const h: any = g; h.sentinel = null; assert.ok(!broilOn(h)); assert.ok(restoreBroil(h, s2.session.playerRuntime.sentinelBroil)); assert.ok(broilOn(h)); // the runtime pool made afresh, as a reload makes it
  assert.deepEqual(savedBroil(h), saved, 'resumed on the same clock and ticks');
  const before = lost(h.enemies[0]); frame(h, clock, false); assert.ok(!broilOn(h)); assert.ok(lost(h.enemies[0]) > before, 'Attack is not held after a reload: it ends in its final burst');
  assert.equal(restoreBroil(h, { v: 1, heldMs: -1, nextMs: 0, ticks: 0, power: 1 }), false, 'a broken record is refused');
  assert.match(readFileSync('src/game.ts', 'utf8'), /sentinelBroil:savedBroil\(this\)/);
});

test('bounded: every step cast with cooldowns wiped every frame for 60 s; pools fixed, nothing NaN', () => {
  const { g, clock } = arena({ art: true, awake: true, echoes: 2, foes: Array.from({ length: 12 }, (_, i) => [1 + (i % 4), (i >> 2) - 1.5]) });
  press(g, clock); const K = g.sentinel, sizes = [K.pulses.length, K.slashes.length, K.flashes.length, K.picks.length, ...K.slashes.map((q: any) => q.ids.length)];
  for (let i = 0; i < 60 / DT; i++) {
    g.player.attackReadyAt = 0; if (g.weaponArts) { g.weaponArts.armed = true; g.weaponArts.presses = 3; }
    if (!broilOn(g)) press(g, clock, i % 7 === 0 ? 'attack' : null, { x: Math.cos(i * .3), y: Math.sin(i * .3) });
    frame(g, clock, i % 60 < 30);
  }
  assert.deepEqual([K.pulses.length, K.slashes.length, K.flashes.length, K.picks.length, ...K.slashes.map((q: any) => q.ids.length)], sizes, 'no pool grew');
  assert.ok(g.enemies.every((e: any) => Number.isFinite(e.hp) && Number.isFinite(e.x) && Number.isFinite(e.y)));
  for (const q of K.pulses) assert.ok([q.x, q.y, q.power].every(Number.isFinite)); for (const q of K.slashes) assert.ok([q.x0, q.y0, q.power].every(Number.isFinite));
  assert.ok(g.enemies.some((e: any) => lost(e) > 0));
});

test('both views draw it without NaN: the rig on her back (1, 2 and 3 arms, chopping, the cannon, Broil), its effects and the harness; Close View within budget', () => {
  let bad = 0, ops = 0; const num = (v: any) => { if (typeof v === 'number' && !Number.isFinite(v)) bad++; };
  const ctx: any = new Proxy({}, { get: (_t, k) => k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'setLineDash' ? () => {} : typeof k === 'string' && /^(fillStyle|strokeStyle|lineWidth|globalAlpha|lineCap|lineJoin)$/.test(k) ? undefined : (...a: any[]) => { ops++; a.forEach(num); }, set: (_t, _k, v) => { num(v); return true; } });
  const toScreen = (q: any) => [q.x * 32, q.y * 32];
  for (const arms of [1, 2, 3]) {
    const { g, clock } = arena({ echoes: arms - 1, awake: true, art: true, foes: [[1.3, 0], [0, -1.2]] });
    for (const still of [false, true]) for (let i = 0; i < 4; i++) { press(g, clock); for (let k = 0; k < 6; k++) { frame(g, clock); for (const f of ['down', 'up', 'left', 'right']) for (const layer of ['back', 'front']) drawSentinelRigStd(ctx, g, 320, 320, 32, f, clock.t, layer, arms, still); g.presentation = { reduceMotion: still }; drawSentinel(ctx, g, toScreen, 32, clock.t / 1000); } }
    const P = sentinelPose(g, clock.t, arms, false); for (const side of ['left', 'right']) { const k = closeArmKind(side, P[side]); assert.ok(modelSupported(k), k); }
  }
  drawSentinelHarness(ctx, { x: 5, y: 5, state: 'closed' }, 32, 1000); drawSentinelHarness(ctx, { x: 5, y: 5, state: 'opened' }, 32, 1000);
  assert.equal(bad, 0, 'no NaN reached the canvas'); assert.ok(ops > 0);
  const kinds = ['sentinelHarness', 'sentinelCannon', 'sentinelCannonFire', 'sentinelCannonStab', 'sentinelSlash', 'sentinelPulse', 'sentinelSpike', ...CLOSE_ARM_FRAMES.flatMap((_, i) => ['', 'T', 'W'].flatMap((k) => [`sentinelArmL${k}${i}`, `sentinelArmR${k}${i}`])), 'sentinelArmLRest', 'sentinelArmRRest', 'sentinelArmLStab', 'sentinelArmRStab'];
  for (const k of kinds) { assert.ok(modelSupported(k), k); assert.ok(modelTriangleCount(k) <= 256, `${k}: ${modelTriangleCount(k)}`); const out = new Float32Array(256 * 3 * 10 * 2); const n = writeCloseViewModel(out, 0, { kind: k, x: 3, y: 4, z: 0, yaw: .7, phase: 0, pace: 0, pose: 'idle', amount: 0, alpha: 1 }); assert.ok(n > 0, k); for (let i = 0; i < n; i++) assert.ok(Number.isFinite(out[i]), `${k} vertex ${i}`); }
  const total = ['sentinelHarness', 'sentinelArmL2', 'sentinelArmR2', 'sentinelCannon'].reduce((n, k) => n + modelTriangleCount(k), 0); assert.ok(total <= 512, `the whole rig ${total} triangles`);
  assert.ok(heroGearParts('sentinel-rig', '')?.length > 0, 'the control bracer in hand');
  for (const q of [slashPresentation({ on: true, age: .1, x0: 1, y0: 1, x1: 2, y1: 2 }), pulsePresentation({ on: true, x: 1, y: 2, dx: 1, dy: 0 })]) assert.ok(modelSupported(q.kind) && Number.isFinite(q.yaw));
  const cv = readFileSync('src/close-view.ts', 'utf8'), r = readFileSync('src/renderer.ts', 'utf8');
  assert.match(cv, /closeArmKind\('left', P\.left\)/); assert.match(cv, /!form && isSentinelRig\(g\.save\?\.equipment\?\.primary\)/, 'never on the robot or the suit');
  assert.match(r, /drawSentinelRigStd\(ctx, g, rigX, rigY, s, p\.facing, now, "back"/); assert.match(r, /drawSentinelRigStd\(ctx, g, rigX, rigY, s, p\.facing, now, "front"/);
});

// Found first, then loot (Tim, 2026-11-30): the drop sequence of a journey that has not found it is byte for byte as before; once
// found it drops from enemies at FOUND_LOOT's share with the drop's own tier, power and affixes; the flag is saved.
function drops(save: any, n = 1200) { const g: any = new Game(save, 0); const out: any[] = []; for (let i = 0; i < n; i++) { const before = save.inventory.length; g.obtainDrop('foe', i % 2 === 0); const it = save.inventory[before] || save.inventory.at(-1); out.push(JSON.stringify(it)); save.inventory.length = 0; } return out; }
test('loot: never before the find; after it, from enemies at its share, with normal tiers and power; earlier drops unchanged; the flag saved', () => {
  const S = FOUND_LOOT['sentinel-rig'], base = () => { const s: any = freshSave(); s.seed = 'LOOT-SEED'; s.level = 20; return s; };
  assert.ok(S.share > 0 && S.share <= .2 && /-loot:v1$/.test(S.stream) && S.slot === 'primary', 'a data table');
  const before = drops(base()), names = before.map((q) => JSON.parse(q)?.name);
  assert.equal(names.filter((n) => n === SENTINEL_RIG.name).length, 0, 'never before the find');
  // the same journey before this item existed: generateItem without the flag is the baseline, and is what a journey without the find gets
  const plain = Array.from({ length: 1200 }, (_, i) => generateItem(`LOOT-SEED:foe:${i}`, 20, i % 2 === 0 ? { ordinaryMonster: true, orreryLoot: 1 } : { orreryLoot: 1 }));
  assert.deepEqual(before.map((q) => JSON.parse(q).name), plain.map((q) => q.name), 'pre-find drops unchanged');
  const found: any = base(); found.sentinelRig.unlocked = true; const after = drops(found).map((q) => JSON.parse(q));
  const got = after.filter((q) => q.name === SENTINEL_RIG.name), slotN = after.filter((q) => q.slot === 'primary').length;
  assert.ok(got.length > 0, 'it drops once found'); assert.ok(got.length / slotN > S.share * .1 && got.length / slotN < S.share * 1.5, `about its share (${got.length}/${slotN})`);
  assert.ok(got.every((q) => isValidItem(q) && q.slot === 'primary' && Number(q.power) >= 20 && ['common', 'rare', 'epic', 'relic'].includes(q.tier)), 'normal tiers and power');
  const other = after.filter((q, i) => q.name !== SENTINEL_RIG.name); assert.ok(other.length > 0);
  // the flag: set by the find, kept through a save and a migration
  const s2: any = migrateSave(deserializeSave(serializeSave(found))); assert.equal(s2.sentinelRig.unlocked, true);
  const old: any = migrateSave({ ...JSON.parse(JSON.stringify(freshSave())), sentinelRig: { find: { rx: 3, ry: 12, state: 'opened', i: 0 } } }); assert.equal(old.sentinelRig.unlocked, true, 'an opened find counts as found');
});
