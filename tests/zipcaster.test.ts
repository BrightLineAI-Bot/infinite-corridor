// The Zipcaster and Rocket Rain (Tim, 2026-11-30; zipcaster.ts). A tool of homing rockets: decent homing (a limited turn for a short
// time), fast, a small blast on reaching a foe, each rocket taking its own foe so a salvo spreads. One rocket a shot; three awakened
// (the tool fan); Echo glyphs add more, at most five. Might and Finesse together. Charged Air (the Great Sweep's size passive) widens
// the blast; Cluster Shell never applies. Every ninth shot calls Rocket Rain. Found once a world at any tier, never forged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ZIPCASTER, ROCKET_RAIN, ZIP_FIND, ensureZipcaster, zipItem, isZipcaster, salvoCount, salvoShare, salvoOffset, chooseZipFinds, layZipFinds, openZipCache, zipScent,
  rocketsLive, dropsLive, rocketRain, zipPool, drawZipcaster, drawZipcasterStd, drawZipCache, rocketPresentation, dropPresentation } from '../src/zipcaster.ts';
import { tierFindCandidate } from '../src/sky-hammer.ts'; // the tiered finds (one at every Infinite tier) the Zipcaster shares
import { rangedWeapon, toolScaling, isValidItem, APERTURE_BANDS, FOUND_LOOT, generateItem } from '../src/items.ts';
import { FIELD_PASSIVES } from '../src/lattice-fields.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { modelSupported, modelTriangleCount, writeCloseViewModel, heroGearParts } from '../src/close-view-models.ts';
import { simpleToolAppearanceKind } from '../src/action-motion.ts';

const DT = .02, AWAKE = { resonance: 'wildfire', version: 1 }, Z = ZIPCASTER, RK = Z.rocket;
const tiles = () => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false }));
function arena({ echoes = 0, awake = false, passives = [] as string[], foes = [[3, 0]] as number[][], lvl = 30, stats = { Might: 15, Finesse: 15 } } = {}) {
  const s: any = freshSave(); s.seed = 'ZIP-ARENA'; s.level = lvl; s.stats = { Focus: 1, Vigor: 1, Resolve: 1, ...stats };
  s.equipment.secondary = { ...zipItem(s), tier: 'relic', glyphs: Array.from({ length: 3 }, (_, i) => i < echoes ? 'echo' : null) }; if (awake) s.equipment.secondary.awakened = { ...AWAKE };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = passives;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: tiles() };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return { s, g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const shoot = (g: any, clock: any, dir = { x: 1, y: 0 }) => { g.toolReadyAt = 0; g.player.attackReadyAt = 0; return g.fireSecondary(clock.t, dir, null); };
const lost = (e: any) => 1e7 - e.hp;

test('the tool: Might and Finesse together; its numbers in tables; found, never forged or rolled; wired in', () => {
  const s: any = freshSave(), z = zipItem(s), w = rangedWeapon(z);
  assert.ok(isZipcaster(z) && isValidItem(z)); assert.equal(w.zipcaster, true); assert.equal(w.damageType, 'physical'); assert.equal(toolScaling(z), 'might+stamina');
  assert.equal(rangedWeapon({ name: Z.name, id: 'x' }), w, 'known by name too');
  assert.ok(Object.isFrozen(Z) && Object.isFrozen(ROCKET_RAIN) && Object.isFrozen(ZIP_FIND));
  assert.ok(PROGRESSION_ROWS.some((r: any) => r.id === 'gear:zipcaster')); assert.equal(simpleToolAppearanceKind(w), 'zipcaster'); assert.ok(heroGearParts('zipcaster', '')?.length > 0);
  assert.equal(/ZIP_RECIPE|forgeZip/.test(readFileSync('src/items.ts', 'utf8') + readFileSync('src/main.ts', 'utf8') + readFileSync('src/zipcaster.ts', 'utf8')), false, 'no forge');
  for (const f of ['scripts/build.mjs', 'sw.js', 'proving-ground/sw.js']) assert.match(readFileSync(f, 'utf8'), /zipcaster/, f);
  // damage grows with both stats
  const p = (Might: number, Finesse: number) => arena({ stats: { Might, Finesse } }).g.zipPower(0);
  assert.ok(p(21, 1) > p(1, 1) && p(1, 21) > p(1, 1), 'Might and Finesse both lift it'); assert.ok(p(11, 11) > p(1, 1));
  { const a = arena({ stats: { Might: 1, Finesse: 1 } }).g; a.save.stats.Focus = 41; assert.equal(a.zipPower(0), p(1, 1), 'Focus does not'); }
});

test('rockets a shot: one; three awakened (the tool fan); Echo glyphs add more, five at most', () => {
  assert.deepEqual([salvoCount(false, 0), salvoCount(true, 0), salvoCount(false, 1), salvoCount(false, 2), salvoCount(true, 1), salvoCount(true, 2), salvoCount(true, 3), salvoCount(false, 9)], [1, 3, 2, 3, 4, 5, 5, 5]);
  assert.deepEqual([salvoShare(0, true), salvoShare(1, true), salvoShare(2, true), salvoShare(3, true)], [1, Z.salvo.fanShare, Z.salvo.fanShare, Z.salvo.echoShare]);
  assert.deepEqual([0, 1, 2, 3, 4].map(salvoOffset).map((a) => Math.sign(a)), [0, 1, -1, 1, -1]);
  for (const [echoes, awake, n] of [[0, false, 1], [0, true, 3], [2, false, 3], [2, true, 5], [3, true, 5]] as any) {
    const { g, clock } = arena({ echoes, awake, foes: [[6, 0]] }); assert.ok(shoot(g, clock)); assert.equal(rocketsLive(g), n, `${echoes} Echo, awakened ${awake}`);
  }
  // the Echo glyphs are rockets, never a delayed copy of the shot; nothing enters the shared shot list
  const { g, clock } = arena({ echoes: 2, foes: [[6, 0]] }); shoot(g, clock); assert.equal((g.glyphTimers || []).filter((q: any) => q.kind === 'shot').length, 0); assert.equal(g.projectiles.length, 0);
});

test('homing: decent, not perfect: a rocket turns toward its foe at most its turn rate, for a short time, and bursts on reaching it', () => {
  const { g, clock } = arena({ foes: [[2, -3]] }); shoot(g, clock, { x: 1, y: 0 }); const r = g.zipcaster.rockets.find((q: any) => q.on);
  const h0 = Math.atan2(r.dy, r.dx); frame(g, clock); const h1 = Math.atan2(r.dy, r.dx); assert.ok(Math.abs(h1 - h0) <= RK.turn * DT + 1e-9 && Math.abs(h1 - h0) > 0, 'a limited turn a frame');
  for (let i = 0; i < 60 && r.on; i++) frame(g, clock); assert.ok(lost(g.enemies[0]) > 0, 'it found its foe off to the side');
  // after `home` s it flies straight on
  const b = arena({ foes: [[-6, 0]] }); shoot(b.g, b.clock, { x: 1, y: 0 }); const q = b.g.zipcaster.rockets.find((x: any) => x.on);
  for (let i = 0; i < Math.ceil(RK.home / DT) + 2 && q.on; i++) frame(b.g, b.clock); const ha = Math.atan2(q.dy, q.dx); frame(b.g, b.clock); assert.equal(Math.atan2(q.dy, q.dx), ha, 'no more turning'); assert.ok(RK.turn * RK.home < Math.PI, 'it cannot turn right round');
  // fast: faster than the Rift Bombard's shell
  assert.ok(RK.speed > rangedWeapon({ name: 'Rift Bombard' }).speed);
});

test('spread: each rocket of a salvo takes its own foe, nearest first; a small blast on the one it reaches', () => {
  const { g, clock } = arena({ awake: true, foes: [[3, -1.5], [3.5, 0], [3, 1.5]] }); shoot(g, clock);
  const foes = g.zipcaster.rockets.filter((q: any) => q.on).map((q: any) => q.foe?.id); assert.equal(new Set(foes).size, 3, `three foes (${foes})`);
  idle(g, clock, 40); assert.ok(g.enemies.every((e: any) => lost(e) > 0), 'every one was struck');
  assert.ok(RK.blast < 1, 'a small blast');
});

test('Cluster Shell never applies; Charged Air (the Great Sweep\'s size passive) widens the blast; the Might kit\'s passives strengthen it', () => {
  const { g, clock } = arena({ passives: ['field:cluster-shell'], foes: [[3, 0]] }); for (let i = 0; i < 4; i++) { shoot(g, clock); idle(g, clock, 30); }
  assert.equal(g.projectiles.filter((p: any) => /cluster/.test(p.id)).length, 0, 'no bomblets'); assert.equal(g.projectiles.length, 0); assert.ok(lost(g.enemies[0]) > 0);
  const CA = FIELD_PASSIVES['charged-air'];
  // a rocket set just short of its foe bursts at a known point; a second foe stands beside that point, between the plain blast and the wider one
  const blastAt = (passives: string[]) => { const a = arena({ passives, foes: [[3, 0], [3 + .5 - .535 - .5, .72]] }); a.g.boxingUntil = 1e15; a.g.enemies[1].bodyRadius = .38; a.g.enemies[0].bodyRadius = .38;
    const K = zipPool(a.g), r = K.rockets[0]; Object.assign(r, { on: true, x: 13.5 - .64, y: 10.45, dx: 1, dy: 0, foe: null, age: 0, power: 100, blast: RK.blast * a.g.zipBlastScale(a.clock.t) }); a.g.enemies[1].y = 10.45 + .72 - .45; a.g.enemies[1].x = 13.5 - .535 - .5;
    frame(a.g, a.clock); return a.g; };
  assert.ok(Math.abs(arena({ passives: ['field:charged-air'] }).g.zipBlastScale(0) - 1) < 1e-9, 'no spell running: no widening');
  const wide = blastAt(['field:charged-air']), narrow = blastAt([]);
  assert.ok(wide.spellRunning(0) && Math.abs(wide.zipBlastScale(0) - CA.blast) < 1e-9, 'Charged Air widens it as it widens the Great Sweep');
  assert.ok(lost(narrow.enemies[0]) > 0 && lost(wide.enemies[0]) > 0, 'the struck foe'); assert.equal(lost(narrow.enemies[1]), 0, 'out of the plain blast'); assert.ok(lost(wide.enemies[1]) > 0, 'inside the wider one');
  const base = arena().g, buffed = arena({ passives: ['field:charged-air', 'field:spellblade'] }).g; buffed.boxingUntil = 1e15;
  assert.ok(buffed.zipPower(0) > base.zipPower(0) * (1 + CA.damage) * (1 + FIELD_PASSIVES.spellblade.damage) - 1e-6, 'Charged Air, Spellblade and Shadow Boxing strengthen it');
  assert.match(readFileSync('src/zipcaster.ts', 'utf8'), /Cluster Shell \(the Rift Bombard's bomblets\) never applies/);
});

test('Rocket Rain: every ninth shot rockets fall onto the spots foes stood on; honest telegraphs; the count is durable', () => {
  assert.equal(ROCKET_RAIN.every, 9);
  const { g, clock } = arena({ foes: [[4, -2], [5, 1], [3, 3]] });
  for (let i = 0; i < 8; i++) { shoot(g, clock); idle(g, clock, 3); assert.equal(dropsLive(g), 0, `no rain after shot ${i + 1}`); }
  assert.equal(g.save.zipcaster.shots, 8);
  shoot(g, clock); assert.equal(dropsLive(g), ROCKET_RAIN.spots * ROCKET_RAIN.perSpot, 'the ninth calls the rain'); assert.equal(g.save.zipcaster.shots, 0);
  const D = g.zipcaster.drops.filter((d: any) => d.on), near = (d: any) => g.enemies.some((e: any) => Math.hypot(e.x + .5 - d.x, e.y + .45 - d.y) <= ROCKET_RAIN.jitter + 1e-9);
  assert.ok(D.every(near), 'each falls by a foe'); const before = g.enemies.map(lost);
  idle(g, clock, Math.ceil((ROCKET_RAIN.fall + D.length * ROCKET_RAIN.stagger) / DT) + 2); assert.equal(dropsLive(g), 0);
  assert.ok(g.enemies.every((e: any, i: number) => lost(e) > before[i]), 'and bursts there');
  // the shot count survives a reload
  for (let i = 0; i < 4; i++) shoot(g, clock); const s2: any = migrateSave(deserializeSave(serializeSave(g.save))); assert.equal(s2.zipcaster.shots, 4);
  // with no foe near it falls along the aim
  const e = arena({ foes: [] }); assert.equal(rocketRain(e.g, e.clock.t, 10, 1, 0), 6); assert.ok(e.g.zipcaster.drops.every((d: any) => d.x > 10.5 && Math.abs(d.y - 10.45) <= ROCKET_RAIN.jitter + 1e-9));
});

test('the Rift Bombard (unchanged): its shell already rises with Might (the melee bonus and Might Mastery), and a non-Might build\'s does not', () => {
  const shell = (Might: number, Finesse = 1, lvl = 30) => { const s: any = freshSave(); s.seed = 'B'; s.level = lvl; s.stats = { Might, Finesse, Focus: 1, Vigor: 1, Resolve: 1 }; s.equipment.secondary = { id: 'secondary-rift-bombard', name: 'Rift Bombard', slot: 'secondary', power: lvl, tier: 'rare', affixes: [] }; s.rounds = { v: 1, empowered: 0, loaded: 99 };
    const g: any = new Game(s, 0); g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: tiles() }; g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10 }); g.enemies = []; g.fireSecondary(1000, { x: 1, y: 0 }, null); return g.projectiles[0]?.damage; };
  assert.equal(toolScaling({ name: 'Rift Bombard' }), 'might');
  const lowMight = shell(1, 21), midMight = shell(21), highMight = shell(41);
  assert.ok(lowMight > 0 && midMight > lowMight && highMight > midMight, `rises with Might at one level (${lowMight}, ${midMight}, ${highMight})`);
});

test('the finds: one at every Infinite tier (the Sky Crash\'s tiered finds), on unexplored ground, laid last, taken once; its section otherwise unchanged', () => {
  assert.equal(ZIP_FIND.key, 'zipcaster-find:v1'); assert.equal(ZIP_FIND.tiers, 40); assert.equal(ZIP_FIND.kind, 'zipCache');
  for (let t = 0; t < 40; t += 3) for (let i = 0; i < 10; i++) { const c = tierFindCandidate(ZIP_FIND, 'SEED-A', t, i), d = Math.abs(c.rx) + Math.abs(c.ry), R = ZIP_FIND.ring; assert.ok(d >= Math.min(R.cap, R.min + R.perTier * t) && d <= Math.min(R.cap, R.max + R.perTier2 * t)); }
  const s: any = freshSave(); s.seed = 'ZC-1'; ensureZipcaster(s); const rec = chooseZipFinds(s, 39);
  assert.equal(rec.finds.length, 40, 'one a tier'); assert.deepEqual(rec.finds.map((f: any) => f.t), [...Array(40).keys()]);
  assert.equal(new Set(rec.finds.map((f: any) => `${f.rx},${f.ry}`)).size, 40, 'every tier its own section');
  const old: any = freshSave(); old.seed = 'ZC-1'; const c0 = tierFindCandidate(ZIP_FIND, 'ZC-1', 0, 0); old.explored[`${c0.rx},${c0.ry}`] = true; ensureZipcaster(old); const f0 = chooseZipFinds(old, 0).finds[0];
  assert.ok(f0.i > 0 && !old.explored[`${f0.rx},${f0.ry}`], 'never on seen ground');
  // at every tier a find exists in the world and can be laid and taken: walk to it (Game.loadArea lays the current tier's; here each tier's directly)
  for (const tier of [0, 4, 13, 25, 39]) {
    const q: any = freshSave(); q.seed = `ZC-T${tier}`; const g: any = new Game(q, 0);
    const R = chooseZipFinds(q, tier), f = R.finds.find((x: any) => x.t === tier); assert.ok(f && f.state === 'waiting', `tier ${tier}: chosen`);
    let laid: any = null; for (let k = 0; k < 6 && !laid; k++) { g.rx = f.rx; g.ry = f.ry; g.map = null; g.loadArea('overworld'); layZipFinds(g.map, q, tier, g.rx, g.ry, true); laid = g.map.objects.find((o: any) => o.kind === 'zipCache' && o.tier === tier); }
    assert.ok(laid, `tier ${tier}: laid in its section`); assert.equal(g.map.objects.at(-1).kind, 'zipCache', 'the very last object');
    assert.ok(!q.inventory.some(isZipcaster), 'no tier gives it');
    const n0 = q.inventory.length; g.player.x = laid.x; g.player.y = laid.y + .6; const r = g.interact('open', laid.id); assert.ok(r.ok && r.first, r.message); assert.equal(q.inventory.length, n0 + 1); assert.ok(isZipcaster(q.inventory.at(-1)));
    assert.equal(openZipCache(q, laid, () => true).first, false, 'taken once');
  }
  const z: any = freshSave(); z.seed = 'ZC-1'; ensureZipcaster(z); const zf = chooseZipFinds(z, 0).finds[0]; assert.match(zipScent(z, zf.rx + 1, zf.ry) || '', /west/); assert.equal(zipScent(z, zf.rx + 9, zf.ry), null);
  assert.match(readFileSync('src/game.ts', 'utf8'), /laySkyHammerFinds\([^\n]*layStormWinderFinds\([^\n]*laySentinelFinds\([^\n]*layZipFinds\(/, 'laid in the tiered-find pass after the Sky Crash\'s and Storm Winder\'s');
  assert.equal(/zipcaster/i.test(readFileSync('src/world-routes.ts', 'utf8') + readFileSync('src/journey-start.ts', 'utf8')), false, 'never a tier milestone or gate');
  const row = PROGRESSION_ROWS.find((r: any) => r.id === 'gear:zipcaster'); assert.equal(row.v0.gate, null, 'no gate'); assert.equal(row.tier, null, 'no tier');
  const reseed = () => { let a = 0x9e3779b9; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const J = (v: unknown) => JSON.stringify(v, (_k, x) => typeof x === 'function' ? undefined : x);
  const load = (seed: string, mode: string) => { const Rn = Math.random; reseed(); try { const s: any = freshSave(); s.seed = seed; ensureZipcaster(s); const { rx, ry } = chooseZipFinds(s, 0).finds[0];
    if (mode === 'none') s.zipcaster.finds[0] = { t: 0, i: 999, rx: 999, ry: 999, state: 'waiting' };
    const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
    return { n: g.map.objects.filter((o: any) => o.kind === 'zipCache').length, objs: J(g.map.objects.filter((o: any) => !['fallenStar', 'stormCairn', 'sentinelHarness', 'zipCache'].includes(o.kind))), tiles: J(g.map.tiles), spawns: J(g.map.enemySpawns) }; } finally { Math.random = Rn; } };
  let compared = 0; for (const seed of ['ZC-1', 'ZC-2', 'ZC-3', 'ZC-4']) { const none = load(seed, 'none'), wait = load(seed, 'waiting'); if (!wait.n) continue; compared++; for (const k of ['objs', 'tiles', 'spawns'] as const) assert.equal(wait[k], none[k], `${seed} ${k}`); }
  assert.ok(compared >= 2, 'sections to compare');
});

test('save: additive at schema 14, normalised, unknown fields kept; rockets in the air are runtime only', () => {
  const f: any = freshSave(); assert.deepEqual(f.zipcaster, { v: 1, unlocked: false, finds: [], shots: 0 });
  const raw: any = freshSave(); delete raw.zipcaster; assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(raw))).zipcaster, { v: 1, unlocked: false, finds: [], shots: 0 });
  const odd: any = migrateSave({ ...JSON.parse(JSON.stringify(freshSave())), zipcaster: { keep: 1, shots: 99, finds: [{ t: 0, rx: 2, ry: 9, state: 'waiting', i: 0 }] } });
  assert.deepEqual([odd.zipcaster.keep, odd.zipcaster.shots, odd.zipcaster.finds[0].state], [1, ROCKET_RAIN.every - 1, 'waiting']);
  assert.equal(ensureZipcaster({ zipcaster: { shots: NaN } }).shots, 0);
  const { g, clock } = arena(); shoot(g, clock); const s2 = deserializeSave(serializeSave(g.save)); assert.deepEqual(Object.keys(s2.zipcaster).sort(), ['finds', 'shots', 'unlocked', 'v'], 'no rocket in the save'); assert.equal(JSON.stringify(s2.session?.playerRuntime || {}).includes('zip'), false);
});

test('bounded: fired with cooldowns wiped every frame for 60 s, awakened with Echo glyphs; pools fixed, nothing NaN', () => {
  const { g, clock } = arena({ awake: true, echoes: 3, foes: Array.from({ length: 12 }, (_, i) => [2 + (i % 4), (i >> 2) - 1.5]) });
  shoot(g, clock); const K = g.zipcaster, sizes = [K.rockets.length, K.drops.length, K.flashes.length, K.picks.length];
  for (let i = 0; i < 60 / DT; i++) { shoot(g, clock, { x: Math.cos(i * .2), y: Math.sin(i * .2) }); frame(g, clock); assert.ok(rocketsLive(g) <= RK.pool); }
  assert.deepEqual([K.rockets.length, K.drops.length, K.flashes.length, K.picks.length], sizes, 'no pool grew'); assert.equal(g.projectiles.length, 0);
  for (const r of K.rockets) assert.ok([r.x, r.y, r.dx, r.dy, r.power, r.blast].every(Number.isFinite)); assert.ok(g.enemies.every((e: any) => Number.isFinite(e.hp)));
  assert.ok(K.picks.every((q: any) => q === null), 'no foe kept past a shot');
});

test('both views draw it without NaN: rockets, the rain and its telegraphs, bursts, the launcher and the cache; Close View within budget', () => {
  let bad = 0, ops = 0; const num = (v: any) => { if (typeof v === 'number' && !Number.isFinite(v)) bad++; };
  const ctx: any = new Proxy({}, { get: (_t, k) => k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : typeof k === 'string' && /^(fillStyle|strokeStyle|lineWidth|globalAlpha|lineCap|lineJoin)$/.test(k) ? undefined : (...a: any[]) => { ops++; a.forEach(num); }, set: (_t, _k, v) => { num(v); return true; } });
  const toScreen = (q: any) => [q.x * 32, q.y * 32]; let captures = 0; const capture = { captureActor: (q: any) => { captures++; const p = q.sample(); if (p) { assert.ok(modelSupported(p.kind), p.kind); assert.ok([p.x, p.y, p.lift, p.yaw].every(Number.isFinite)); } return true; } };
  const { g, clock } = arena({ awake: true, echoes: 2, foes: [[4, -1], [5, 1]] });
  for (let i = 0; i < 9; i++) shoot(g, clock);
  for (let i = 0; i < 40; i++) { frame(g, clock); for (const still of [false, true]) { g.presentation = { reduceMotion: still }; drawZipcaster(ctx, g, toScreen, 32, clock.t / 1000); drawZipcaster(ctx, g, toScreen, 32, clock.t / 1000, capture); } }
  for (const f of ['left', 'right', 'down', 'up']) drawZipcasterStd(ctx, 100, 100, 32, f, true); drawZipCache(ctx, { x: 3, y: 3, state: 'closed' }, 32, 0); drawZipCache(ctx, { x: 3, y: 3, state: 'opened' }, 32, 0);
  assert.equal(bad, 0); assert.ok(ops > 0 && captures > 0);
  for (const k of ['zipRocket', 'zipRocketFall']) { assert.ok(modelSupported(k)); assert.ok(modelTriangleCount(k) <= 256, k); const out = new Float32Array(256 * 60); const n = writeCloseViewModel(out, 0, { kind: k, x: 1, y: 1, z: 2, yaw: 1, phase: 0, pace: 0, pose: 'idle', amount: 0, alpha: 1 }); assert.ok(n > 0); for (let i = 0; i < n; i++) assert.ok(Number.isFinite(out[i])); }
  assert.equal(rocketPresentation({ on: false }), null); assert.equal(dropPresentation({ on: true, wait: .1 }), null, 'a drop not yet falling is not drawn');
});

// Found first, then loot (Tim, 2026-11-30): the drop sequence of a journey that has not found it is byte for byte as before; once
// found it drops from enemies at FOUND_LOOT's share with the drop's own tier, power and affixes; the flag is saved.
function drops(save: any, n = 1200) { const g: any = new Game(save, 0); const out: any[] = []; for (let i = 0; i < n; i++) { const before = save.inventory.length; g.obtainDrop('foe', i % 2 === 0); const it = save.inventory[before] || save.inventory.at(-1); out.push(JSON.stringify(it)); save.inventory.length = 0; } return out; }
test('loot: never before the find; after it, from enemies at its share, with normal tiers and power; earlier drops unchanged; the flag saved', () => {
  const S = FOUND_LOOT['zipcaster'], base = () => { const s: any = freshSave(); s.seed = 'LOOT-SEED'; s.level = 20; return s; };
  assert.ok(S.share > 0 && S.share <= .2 && /-loot:v1$/.test(S.stream) && S.slot === 'secondary', 'a data table');
  const before = drops(base()), names = before.map((q) => JSON.parse(q)?.name);
  assert.equal(names.filter((n) => n === ZIPCASTER.name).length, 0, 'never before the find');
  // the same journey before this item existed: generateItem without the flag is the baseline, and is what a journey without the find gets
  const plain = Array.from({ length: 1200 }, (_, i) => generateItem(`LOOT-SEED:foe:${i}`, 20, i % 2 === 0 ? { ordinaryMonster: true, orreryLoot: 1 } : { orreryLoot: 1 }));
  assert.deepEqual(before.map((q) => JSON.parse(q).name), plain.map((q) => q.name), 'pre-find drops unchanged');
  const found: any = base(); found.zipcaster.unlocked = true; const after = drops(found).map((q) => JSON.parse(q));
  const got = after.filter((q) => q.name === ZIPCASTER.name), slotN = after.filter((q) => q.slot === 'secondary').length;
  assert.ok(got.length > 0, 'it drops once found'); assert.ok(got.length / slotN > S.share * .1 && got.length / slotN < S.share * 1.5, `about its share (${got.length}/${slotN})`);
  assert.ok(got.every((q) => isValidItem(q) && q.slot === 'secondary' && Number(q.power) >= 20 && ['common', 'rare', 'epic', 'relic'].includes(q.tier)), 'normal tiers and power');
  const other = after.filter((q, i) => q.name !== ZIPCASTER.name); assert.ok(other.length > 0);
  // the flag: set by the find, kept through a save and a migration
  const s2: any = migrateSave(deserializeSave(serializeSave(found))); assert.equal(s2.zipcaster.unlocked, true);
  const old: any = migrateSave({ ...JSON.parse(JSON.stringify(freshSave())), zipcaster: { finds: [{ t: 0, rx: 3, ry: 12, state: 'opened', i: 0 }] } }); assert.equal(old.zipcaster.unlocked, true, 'an opened find counts as found');
});
