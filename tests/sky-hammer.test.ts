// The Sky Crash (Tim, 2026-11-30): a Might + Focus primary, a lump of fallen star on a haft. Slow, heavy physical slams (through
// game.ts artBlow and the glyphs); each raises light spears (magic) that home in on the lock or spread over foes, pierce and fly
// on. Echo glyphs add afterimage hammers (no spears; a nova each). Awakened, every third slam rolls a Starfall wave (the Arc
// Wave's great crescent). Impact Crater: the standard charge, and damage taken while it charges stores wrath. Heightened Senses
// quickens the hammer as its hits chain. Rare finds at every Infinite tier. Numbers: sky-hammer.ts SKY_HAMMER, SKY_HAMMER_FIND.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sensesDecay, sensesPaused, SKY_HAMMER, SKY_HAMMER_FIND, isSkyHammer, skyHammerItem, spearsLive, hammersLive, sensesStacks, sensesStacksMax, sensesBonus, slamCadenceMs, craterWrath,
  tierFindCandidate, chooseTierFinds, ensureSkyHammer, laySkyHammerFinds, openFallenStar, skyHammerScent, drawSkyHammerEffects, drawSkyHammerStd, drawFallenStar, drawMeteorHead, raiseSpears } from '../src/sky-hammer.ts';
import { generateItem, FOUND_LOOT, foundLoot, weaponKey, weaponScaling, scaledGearNames, isValidItem, primaryProfile, SCALING_BLENDS, SCALING_LABELS, primaryCarryKind } from '../src/items.ts';
import { WEAPON_ARTS, AWAKENED_ARTS, artShare, artWindow, artFor, awakenedFor, noteArtHurt, artWrath, MAGIC_DAMAGE_SOURCES } from '../src/weapon-arts.ts';
import { PRIMARY_SWINGS } from '../src/melee-swing.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, scaledBonus, statRank, PRIMARY_PRESS } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { CHARGE_GLYPH } from '../src/glyphs.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { TOOL_FORMS } from '../src/lattice-fields.ts';
import { heroGearParts } from '../src/close-view-models.ts';
import { CLOSE_VIEW_HELD_GEAR } from '../src/close-view-player-presentation.ts';
import { drawRangedEffects } from '../src/combat-visuals.ts';
import { createLabFixture } from '../src/proving-ground-labs.ts';

const DT = .02, H = SKY_HAMMER, C = WEAPON_ARTS.charge, AWAKE = { resonance: 'wildfire', version: 1 };
const BUILD = (lvl: number, might: number, focus: number) => ({ Might: might, Finesse: 1, Focus: focus, Vigor: Math.max(1, lvl - might - focus), Resolve: 1 });
function arena({ lvl = 15, awake = false, echoes = 0, foes = [[1.2, 0]] as number[][], art = false, extra = {} as any, stats = null as any, anchored = true } = {}) {
  const s: any = freshSave(); s.seed = 'SKY-HAMMER'; s.level = lvl; if (stats) s.stats = stats;
  s.equipment.primary = { ...skyHammerItem(s, 0), tier: 'relic', glyphs: [...Array(echoes).fill('echo'), null, null, null].slice(0, 3), ...(awake ? { awakened: { ...AWAKE } } : {}), ...extra };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = art ? ['field:impact-crater'] : [];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }, anchored ? { unique: true } : {}));
  return { s, g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any, held = false) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: (k: string) => k === 'attack' && held }, clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const press = (g: any, clock: any, action: string | null = null) => { g.attackAction = action; try { return g.primaryAttack(clock.t, { x: 1, y: 0 }); } finally { g.attackAction = null; } };
const slam = (g: any, clock: any) => { press(g, clock); idle(g, clock, Math.ceil(H.slam.windupMs / 1000 / DT) + 1); };
const lost = (e: any) => 1e7 - e.hp;
function spy(g: any, name: string) { const log: any[] = []; const own = g[name].bind(g); g[name] = (e: any, amount: number, ...rest: any[]) => { log.push({ id: e.id, amount }); return own(e, amount, ...rest); }; return log; }
// A blow landed inside the next update (as every blow lands: after the frame's start, before its settlement), `n` health.
function hurter(g: any) { const own = g.tickCripples.bind(g); g.__hurt = 0; g.tickCripples = (...a: any[]) => { if (g.__hurt) { g.player.hp -= g.__hurt; g.__hurt = 0; } return own(...a); }; return (n: number) => { g.__hurt = n; }; }
const near = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

test('the weapon: one data table; Might + Focus through a data-driven blend; found first, never forged', () => {
  const s: any = freshSave(), w = skyHammerItem(s, 3);
  assert.ok([H, H.slam, H.spears, H.echoes, H.wave, H.crater, H.crater.wrath, H.senses, SKY_HAMMER_FIND].every(Object.isFrozen));
  assert.equal(weaponKey(w), 'sky-hammer'); assert.equal(weaponScaling(w), 'might+magic'); assert.equal(SCALING_LABELS['might+magic'], 'Might + Focus');
  assert.ok(isSkyHammer(w) && isValidItem(w) && primaryProfile(w) === primaryProfile({ name: 'Sky Crash' })); assert.equal(primaryCarryKind(w), 'sky-hammer');
  assert.ok(scaledGearNames('might').includes(H.name) && scaledGearNames('magic').includes(H.name) && !scaledGearNames('stamina').includes(H.name), 'listed under both of its stats');
  const B = SCALING_BLENDS['might+magic']; assert.ok(Object.isFrozen(B)); assert.deepEqual({ ...B }, { might: 1, magic: 1 }, 'every invested point in either stat counts');
  // the blend: a build split between Might and Focus reads what a one-stat build reads on its own stat at the same points
  const at = (might: number, focus: number, channel: string) => { const q: any = freshSave(); q.level = 30; q.stats = BUILD(30, might, focus); q.equipment.primary = skyHammerItem(q); return scaledBonus(q, 'might+magic', channel) - scaledBonus(q, 'might', channel) + (statRank(q, 'Might') - 1) * 2; };
  const split = freshSave() as any; split.stats = BUILD(30, 11, 11); split.equipment.primary = skyHammerItem(split);
  const one = freshSave() as any; one.stats = BUILD(30, 21, 1); one.equipment.primary = skyHammerItem(one);
  assert.equal(scaledBonus(split, 'might+magic', 'melee'), scaledBonus(one, 'might', 'melee'), 'Might 11 + Focus 11 on the hammer = Might 21 on a Might weapon');
  assert.equal(scaledBonus(one, 'might+magic', 'melee'), scaledBonus(one, 'might', 'melee'), 'a build in Might alone reads its Might');
  assert.equal(scaledBonus(split, 'might+magic', 'melee') - scaledBonus(split, 'might', 'melee'), (11 - 1) * 2, 'Focus points count at Might\'s strength on the slam');
  assert.ok(at(1, 21, 'melee') > at(1, 1, 'melee'), 'Focus grows the slam too');
  assert.ok(PROGRESSION_ROWS.some((r: any) => r.id === 'gear:sky-hammer') && PROGRESSION_ROWS.some((r: any) => r.id === 'field:impact-crater') && PROGRESSION_ROWS.some((r: any) => r.id === 'awakened:starfall-wave'));
  assert.equal(FOUND_LOOT['sky-hammer'].field, 'skyHammer', 'its loot stream waits for the find (items.ts FOUND_LOOT; Tim, 2026-11-30)'); assert.equal(MAGIC_DAMAGE_SOURCES['sky-hammer'], 'spell-damage', 'Transpose reaches its magic');
  const src = readFileSync('src/sky-hammer.ts', 'utf8'); assert.match(src, /export const SKY_HAMMER = Object\.freeze/); assert.ok(TOOL_FORMS['impact-crater'].text.includes('Sky Crash'));
});

test('the slam: the slowest primary per swing; a wind-up, then a physical blow through artBlow on every foe in the impact', () => {
  const steps = PRIMARY_SWINGS['verge-cleaver'].steps; assert.ok(H.slam.ms > PRIMARY_PRESS.ms && steps.every((q: any) => H.slam.ms > (q.chainMs ?? q.recoveryMs)), 'slower than every other primary per swing');
  const { g, clock } = arena({ foes: [[1.2, 0], [1.6, .6], [5, 0]] }), log = spy(g, 'artBlow');
  press(g, clock); assert.equal(log.length, 0, 'nothing lands on the press'); assert.equal(g.weaponArts?.presses ?? 0, 0, 'no art selected: no presses counted');
  idle(g, clock, Math.floor(H.slam.windupMs / 1000 / DT) - 2); assert.equal(log.length, 0, 'the wind-up');
  idle(g, clock, 4); assert.deepEqual(log.map((q) => q.id).sort(), ['foe-0', 'foe-1'], 'the impact strikes the foes in its circle');
  assert.ok(near(log[0].amount, g.artPower(clock.t) * H.slam.share, 1e-3), 'a share of a normal hit of the weapon');
  assert.ok(g.player.attackReadyAt - (clock.t - (H.slam.windupMs + 60)) >= H.slam.ms - 40, 'the next press waits the cadence');
  assert.equal(press(g, clock).length, 0); idle(g, clock, 20); assert.equal(log.length, 2, 'a press inside the cadence is no slam');
  assert.equal(g.player.attackVisual.weaponKind, 'sky-hammer');
});

test('light spears: three rise round the impact; with a lock every spear hunts it; without, they spread over the nearest foes', () => {
  assert.equal(H.spears.count, 3);
  { const { g, clock } = arena({ foes: [[1.2, 0], [4, 3], [4, -3], [-4, 2]] }); g.lockTarget('foe-3'); const log = spy(g, 'hammerMagic');
    slam(g, clock); assert.equal(spearsLive(g), 3, 'three spears');
    assert.ok(g.skyHammer.spears.filter((q: any) => q.on).every((q: any) => q.target?.id === 'foe-3'), 'all on the lock');
    idle(g, clock, 60); assert.equal(log.filter((q) => q.id === 'foe-3').length, 3, 'all three strike the locked foe'); }
  { const { g, clock } = arena({ foes: [[1.2, 0], [4, 3], [4, -3]] }); const log = spy(g, 'hammerMagic');
    slam(g, clock); const targets = new Set(g.skyHammer.spears.filter((q: any) => q.on).map((q: any) => q.target?.id)); assert.equal(targets.size, 3, 'one foe each');
    idle(g, clock, 60); assert.deepEqual([...new Set(log.map((q) => q.id))].sort(), ['foe-0', 'foe-1', 'foe-2'], 'spread over the foes near'); }
});

test('light spears pierce with a per-foe list: a foe on the way is struck once, the spear flies on past its target and ends', () => {
  const { g, clock } = arena({ foes: [[-3, 0]] }); const K = (g.skyHammer ||= null);
  const log = spy(g, 'hammerMagic'); g.lockTarget('foe-0');
  const blocker = Object.assign(createCombatant('rootBrute', 9.2, 10), { id: 'between', hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }); g.enemies.push(blocker);
  raiseSpears(g, 13.5, 10.45, 1, 50, 0, -1, 0); const q = g.skyHammer.spears.find((o: any) => o.on); q.x = 13.5; q.y = 10.45; q.dx = -1; q.dy = 0;
  let passed = false; for (let i = 0; i < 80 && q.on; i++) { frame(g, clock); if (!q.homing) passed = true; }
  const hits = log.map((r) => r.id); assert.deepEqual(hits.filter((id) => id === 'between'), ['between'], 'the foe on the way: once'); assert.deepEqual(hits.filter((id) => id === 'foe-0'), ['foe-0'], 'its target: once');
  assert.ok(passed, 'having struck its target it flies straight on'); assert.equal(q.on, false, 'then ends'); assert.ok(log.every((r) => near(r.amount, 50)));
  void K;
});

test('Echo glyphs: one afterimage hammer each (at most two) after the slam, an Echo copy and a nova round her; no spears from them', () => {
  for (const n of [0, 1, 2, 3]) {
    const { g, clock } = arena({ echoes: n, foes: [[1.2, 0], [-1, .2]] }), echo = spy(g, 'hammerEcho'), magic = spy(g, 'hammerMagic'), blow = spy(g, 'artBlow');
    slam(g, clock); const made = Math.min(n, H.echoes.max); assert.equal(hammersLive(g), made, `${n} Echo glyphs: ${made} afterimages`); assert.equal(spearsLive(g), H.spears.count, 'the slam\'s spears only');
    const spearsBefore = g.skyHammer.seq; idle(g, clock, Math.ceil((H.echoes.firstMs + H.echoes.gapMs * 2) / 1000 / DT) + 2);
    assert.equal(echo.filter((q) => q.id === 'foe-0').length, made, 'each comes down on the slam\'s spot');
    if (made) { assert.ok(near(echo[0].amount, blow[0].amount * H.echoes.shares[0], 1e-3), 'at the Echo share'); assert.ok(magic.some((q) => q.id === 'foe-1'), 'its nova strikes round the Wayfarer'); }
    let spears = 0; for (const q of g.skyHammer.spears) if (q.seq > spearsBefore) spears++; assert.equal(spears, 0, 'no new spears from an afterimage');
  }
});

test('awakened: every third slam rolls the Starfall wave (the Arc Wave\'s great crescent), magic and piercing; the others do not', () => {
  assert.equal(awakenedFor(arena({ awake: true }).s), 'starfall-wave'); assert.equal(AWAKENED_ARTS.moves['starfall-wave'].passive, 'impact-crater');
  const { g, clock } = arena({ awake: true, foes: [[1.2, 0], [3, 0], [5, 0]] }), waves = () => g.projectiles.filter((p: any) => p.starWave);
  for (let i = 1; i <= 6; i++) { slam(g, clock); const w = waves(); if (i % 3) assert.equal(w.length, i > 3 ? waves().length : 0, `slam ${i}`); else { assert.ok(w.length >= 1, `slam ${i}: the wave`); const p = w.at(-1); assert.equal(p.damageType, 'magic'); assert.ok(p.arcWave && p.waveHalf > 0 && p.pierce >= 3); } idle(g, clock, Math.ceil(H.slam.ms / 1000 / DT)); }
  { const { g, clock } = arena({ foes: [[1.2, 0]] }); for (let i = 0; i < 3; i++) { slam(g, clock); idle(g, clock, 60); } assert.equal(g.projectiles.filter((p: any) => p.starWave).length, 0, 'unawakened: none'); }
  { const { g, clock } = arena({ awake: true, foes: [[2, 0], [4, 0]] }); const before = g.enemies.map(lost); for (let i = 0; i < 3; i++) { slam(g, clock); if (i < 2) idle(g, clock, 60); } const hp4 = lost(g.enemies[1]); idle(g, clock, 40); assert.ok(lost(g.enemies[1]) > hp4 && before.length, 'the wave reaches the far foe'); }
});

test('Heightened Senses: each slam that lands adds 5% attack speed to the hammer, up to 40%; lost after 1.5 s without a hit; it shows', () => {
  assert.equal(H.senses.per, .05); assert.equal(H.senses.cap, .4); assert.equal(H.senses.decay, 1.5); assert.equal(sensesStacksMax(), 8);
  assert.ok(near(sensesBonus(3), .15) && near(sensesBonus(20), .4)); assert.ok(near(slamCadenceMs(8), H.slam.ms / 1.4));
  const { g, clock } = arena({ foes: [[1.2, 0]] });
  for (let i = 1; i <= 10; i++) { slam(g, clock); assert.equal(sensesStacks(g), Math.min(8, i), `slam ${i}`); const wait = g.player.attackReadyAt - clock.t; idle(g, clock, Math.max(1, Math.ceil(wait / 1000 / DT))); }
  const at = clock.t; press(g, clock); const gap = g.player.attackReadyAt - at; assert.ok(near(gap, H.slam.ms / 1.4, .01), `capped cadence ${gap}`);
  idle(g, clock, Math.ceil((H.senses.decay + .1 + H.slam.windupMs / 1000) / DT)); assert.equal(sensesStacks(g), 8, 'its own slam kept it');
  g.enemies.length = 0; idle(g, clock, Math.ceil((H.senses.decay + .1) / DT)); assert.equal(sensesStacks(g), 0, 'lost after 1.5 s without a hit');
  // the miss: a slam on nothing adds nothing
  slam(g, clock); assert.equal(sensesStacks(g), 0);
  // only the hammer's cadence: another weapon's press is unchanged
  const { g: g2, clock: c2 } = arena(); g2.skyHammer = null; g2.save.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 6, property: 'steady' }; g2.primaryAttack(c2.t, { x: 1, y: 0 }); assert.equal(g2.player.attackReadyAt - c2.t, PRIMARY_PRESS.ms);
  // the indicator: pips over her head while it builds
  const { g: g3, clock: c3 } = arena({ foes: [[1.2, 0]] }); slam(g3, c3); slam(g3, c3); const n = arcs(g3); g3.skyHammer.senses.n = 0; assert.ok(n >= arcs(g3) + 8, 'the pips are drawn');
});

// A canvas stand-in that counts arcs and catches NaN in every numeric argument.
function recorder() {
  const calls = { arc: 0, nan: 0 }, noop = () => {}, grad = { addColorStop: noop };
  const check = (args: any[]) => { for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) calls.nan++; };
  return { calls, ctx: new Proxy({ canvas: { width: 800, height: 600 } } as any, { get(t, k) { if (k in t) return t[k]; if (k === 'arc' || k === 'ellipse') return (...a: any[]) => { calls.arc++; check(a); }; if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad; if (k === 'measureText') return () => ({ width: 10 }); return (...a: any[]) => check(a); }, set(t, k, v) { if (typeof v === 'number' && !Number.isFinite(v)) calls.nan++; t[k] = v; return true; } }) };
}
const arcs = (g: any) => { const r = recorder(); drawRangedEffects(r.ctx, g, 800, 600, null); return r.calls.arc; };

// Impact Crater: three presses arm it, a hold charges it on the standard ring, let go to slam.
function charge(g: any, clock: any, seconds: number, hurt = 0) {
  for (let i = 0; i < 3; i++) { press(g, clock); idle(g, clock, Math.ceil(g.player.attackReadyAt - clock.t) / 1000 / DT + 1); }
  assert.equal(g.weaponArts.armed, true, 'three presses arm it');
  press(g, clock, 'attack'); const n = Math.round((WEAPON_ARTS.hold.grace + seconds) / DT) + 1;
  for (let i = 0; i < n; i++) { frame(g, clock, true); if (hurt && i === 15 && g.weaponArts.hold.on) { g.player.hp -= hurt; } }
  const held = g.weaponArts.hold.on; frame(g, clock, false); return held;
}
test('Impact Crater: armed by three presses; held on the standard ring; each window\'s share; a perfect release says so; the crater and its ring of spears', () => {
  assert.equal(WEAPON_ARTS.arts['impact-crater'].weapon, 'sky-hammer'); assert.equal(artFor(arena({ art: true }).s), 'impact-crater'); assert.equal(artFor(arena().s), null, 'only when selected');
  for (const [secs, win] of [[.4, 'early'], [1.15, 'perfect'], [1.6, 'late']] as [number, string][]) {
    const { g, clock } = arena({ art: true, foes: [[1.2, 0], [1.6, .8]] }), blow = spy(g, 'artBlow'), magic = spy(g, 'hammerMagic');
    const held = charge(g, clock, secs); assert.equal(held, true, `${win}: charging`); const power = g.artPower(clock.t); blow.length = 0; magic.length = 0;
    idle(g, clock, 1); // (released above)
    assert.equal(artWindow(secs), win);
    const crater = g.skyHammer.flashes.find((f: any) => f.kind === 'crater' && f.life > 0); assert.ok(crater, `${win}: the crater`);
    assert.equal(g.skyHammer.spears.filter((q: any) => q.on && q.crater).length, H.crater.spears, `${win}: its ring of spears`);
    idle(g, clock, 40); assert.ok(magic.some((q) => q.id === 'foe-0'), `${win}: the spears strike`);
    if (win === 'perfect') assert.match(g.message, /perfect release/i);
    void power;
  }
  // the blow's amount: the release share times the art's own weight, on every foe in the crater
  { const { g, clock } = arena({ art: true, foes: [[1.2, 0], [1.6, .8]] }); for (let i = 0; i < 3; i++) { press(g, clock); idle(g, clock, 60); }
    const log = spy(g, 'artBlow'); press(g, clock, 'attack'); const hold = Math.round((WEAPON_ARTS.hold.grace + 1.15) / DT) + 1; for (let i = 0; i < hold; i++) frame(g, clock, true); log.length = 0; const power = g.artPower(clock.t); frame(g, clock, false);
    assert.deepEqual(log.map((q) => q.id).sort(), ['foe-0', 'foe-1']); assert.ok(near(log[0].amount, power * C.perfectShare * WEAPON_ARTS.arts['impact-crater'].share, 1e-3), `perfect: ${log[0].amount}`); }
});

test('Impact Crater: overcharged it releases itself at the overcharge share; an early tap is the small poke', () => {
  const { g, clock } = arena({ art: true }); for (let i = 0; i < 3; i++) { press(g, clock); idle(g, clock, 60); }
  const log = spy(g, 'artBlow'); press(g, clock, 'attack'); let released = false, on = false; const power = g.artPower(clock.t);
  for (let i = 0; i < Math.round((WEAPON_ARTS.hold.grace + C.max + .3) / DT); i++) { frame(g, clock, true); if (g.weaponArts.hold.on) { on = true; log.length = 0; } else if (on) { released = true; break; } } // the held press's own slam lands first
  assert.ok(released, 'it released itself while still held'); assert.ok(near(log[0].amount, power * C.overcharge, 1e-3)); assert.match(g.message, /Overcharged/);
  assert.ok(near(artShare(0), C.early[0]));
});

test('Impact Crater: blows taken while charging store wrath: +1% per 1% of health, up to +100%, on the blow and the spears; none unhurt; it resets', () => {
  assert.equal(H.crater.wrath.perShare, 1); assert.equal(H.crater.wrath.cap, 1); assert.equal(craterWrath(0, 100), 0); assert.ok(near(craterWrath(20, 100), .2)); assert.equal(craterWrath(500, 100), 1);
  const run = (hurt: number, mech = false, secs = 1.15) => {
    const { g, clock } = arena({ art: true, foes: [[1.2, 0]] }); g.save.maxHp = 200; g.player.hp = 200; if (mech) g.save.mech = { built: true, active: true, mode: 'robot', fuel: 100, plate: 5000 }; // the robot's plating soaks a blow past her whole health
    for (let i = 0; i < 3; i++) { press(g, clock); idle(g, clock, 60); }
    const blow = spy(g, 'artBlow'), hurt1 = hurter(g); press(g, clock, 'attack'); let wrathSeen = 0; const n = Math.round((WEAPON_ARTS.hold.grace + secs) / DT) + 1;
    for (let i = 0; i < n; i++) { if (i === 20 && hurt) hurt1(hurt); frame(g, clock, true); wrathSeen = Math.max(wrathSeen, artWrath(g)); }
    blow.length = 0; const power = g.artPower(clock.t), magic0 = g.hammerMagicPower(); frame(g, clock, false);
    const spear = g.skyHammer.spears.find((q: any) => q.on && q.crater);
    return { g, clock, amount: blow[0]?.amount, power, wrathSeen, spear: spear?.power, magic0, after: g.weaponArts.hurt };
  };
  const calm = run(0), hit = run(40), huge = run(260, true);
  assert.equal(calm.wrathSeen, 0, 'unhurt: no wrath'); assert.ok(near(calm.amount, calm.power * C.perfectShare), 'unhurt: the plain perfect release');
  assert.ok(near(hit.wrathSeen, .2, 1e-6), '40 of 200 health: +20%'); assert.ok(near(hit.amount, hit.power * C.perfectShare * 1.2, 1e-3), 'perfect × wrath on the blow');
  assert.ok(near(hit.spear, hit.magic0 * C.perfectShare * H.crater.spearShare * 1.2, 1e-3), 'and on the spears');
  assert.ok(near(huge.amount, huge.power * C.perfectShare * 2, 1e-3), 'capped at +100%');
  assert.equal(hit.after, 0, 'the wrath resets after the release');
  // the plating's soak counts: the robot's plating takes the blow, the wrath still grows
  { const { g, clock } = arena({ art: true }); g.save.maxHp = 200; g.player.hp = 200; g.save.mech = { built: true, active: true, mode: 'robot', fuel: 100, plate: 500 };
    for (let i = 0; i < 3; i++) { press(g, clock); idle(g, clock, 60); }
    press(g, clock, 'attack'); for (let i = 0; i < 25; i++) frame(g, clock, true); assert.equal(g.weaponArts.hold.on, true, 'charging in the robot');
    const hp = g.player.hp; hurter(g)(30); frame(g, clock, true); assert.ok(g.player.hp > hp - 30, 'the plating soaked some'); assert.ok(near(g.weaponArts.hurt, 30, 1e-6), `the whole blow counts (${g.weaponArts.hurt})`); }
  // a hit does not cancel the charge; a stun does (as every hold)
  { const { g, clock } = arena({ art: true }); for (let i = 0; i < 3; i++) { press(g, clock); idle(g, clock, 60); } press(g, clock, 'attack'); for (let i = 0; i < 25; i++) frame(g, clock, true);
    hurter(g)(5); frame(g, clock, true); assert.equal(g.weaponArts.hold.on, true, 'a hit: still charging'); assert.ok(g.weaponArts.hurt > 0); g.player.stunnedUntil = clock.t + 500; frame(g, clock, true); assert.equal(g.weaponArts.hold.on, false, 'a stun cancels it'); assert.equal(g.weaponArts.hurt, 0); assert.equal(g.weaponArts.armed, true, 'the stored charge is kept'); }
  assert.equal(noteArtHurt({ weaponArts: null }, 5), 0);
});

test('Impact Crater: Gathered Breath brings the perfect window sooner, by the same amount as for every art', () => {
  const firstPerfect = (art: boolean, weapon: string) => {
    const { g, clock, s } = arena({ art, foes: [[1.2, 0]] }); if (weapon === 'cleaver') { s.equipment.primary = { id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 15, property: 'impact', tier: 'relic', affixes: [], glyphs: [CHARGE_GLYPH.id, null, null] }; s.lattice.passives = ['field:lava-slash']; }
    else s.equipment.primary.glyphs = art ? [CHARGE_GLYPH.id, null, null] : [null, null, null];
    for (let i = 0; i < 3; i++) { press(g, clock); idle(g, clock, 70); }
    press(g, clock, 'attack'); let t0 = -1; for (let i = 0; i < 200; i++) { frame(g, clock, true); if (g.weaponArts.hold.on && t0 < 0) t0 = clock.t; if (t0 >= 0 && artWindow(g.weaponArts.hold.held) === 'perfect') return clock.t - t0; } return -1;
  };
  const plain = (() => { const { g, clock, s } = arena({ art: true }); for (let i = 0; i < 3; i++) { press(g, clock); idle(g, clock, 70); } press(g, clock, 'attack'); let t0 = -1; for (let i = 0; i < 200; i++) { frame(g, clock, true); if (g.weaponArts.hold.on && t0 < 0) t0 = clock.t; if (t0 >= 0 && artWindow(g.weaponArts.hold.held) === 'perfect') return clock.t - t0; } void s; return -1; })();
  const hammer = firstPerfect(true, 'hammer'), cleaver = firstPerfect(true, 'cleaver');
  assert.ok(plain > 0 && hammer > 0 && cleaver > 0); assert.ok(hammer < plain - 60, `sooner (${hammer} against ${plain} ms)`); assert.ok(Math.abs(hammer - cleaver) <= DT * 1000 + 1, `as for the Verge Cleaver's art (${hammer}, ${cleaver})`);
});

test('Impact Crater in the robot and the power suit: it arms, charges and releases (artFrameBlocked)', () => {
  for (const mech of [{ built: true, active: true, mode: 'robot', fuel: 100, plate: 50 }, { built: true, active: true, mode: 'robot', fuel: 100, plate: 50, empowered: true }]) {
    const { g, clock } = arena({ art: true, foes: [[1.2, 0]] }); g.save.mech = { ...mech }; assert.equal(g.mechUp(), true); assert.equal(g.artBlocked(clock.t), false);
    const log = spy(g, 'artBlow'); assert.equal(charge(g, clock, 1.15), true, 'charged'); assert.ok(g.skyHammer.flashes.some((f: any) => f.kind === 'crater' && f.life > 0), 'the crater'); assert.ok(log.length > 0);
  }
  { const { g, clock } = arena({ art: true }); g.save.mech = { built: true, active: true, mode: 'drone', fuel: 100, plate: 50 }; assert.equal(g.artBlocked(clock.t), true, 'not on the drone'); }
});

test('a dodge or a stun before the impact drops the slam; foes that hold their ground are never knocked', () => {
  { const { g, clock } = arena({ foes: [[1.2, 0]] }); const log = spy(g, 'artBlow'); press(g, clock); g.player.dodgeUntil = clock.t + 200; idle(g, clock, 20); assert.equal(log.length, 0); }
  { const { g, clock } = arena({ foes: [[1.2, -.7], [1.2, .9]], anchored: false }); g.enemies[0].boss = true; const x0 = g.enemies.map((e: any) => [e.x, e.y]); slam(g, clock);
    assert.ok(Math.hypot(g.enemies[0].x - x0[0][0], g.enemies[0].y - x0[0][1]) < .02, 'the boss holds its ground'); assert.ok(Math.hypot(g.enemies[1].x - x0[1][0], g.enemies[1].y - x0[1][1]) > .1, 'the other is knocked'); }
});

test('the finds: one at every Infinite tier, on ground not yet explored, laid last in its section, taken once; versioned; never on seen ground', () => {
  assert.equal(SKY_HAMMER_FIND.key, 'sky-hammer-find:v1'); assert.equal(SKY_HAMMER_FIND.tiers, 40);
  for (let t = 0; t < 40; t += 3) for (let i = 0; i < 10; i++) { const c = tierFindCandidate(SKY_HAMMER_FIND, 'SEED', t, i), d = Math.abs(c.rx) + Math.abs(c.ry), R = SKY_HAMMER_FIND.ring; assert.ok(d >= Math.min(R.cap, R.min + R.perTier * t) && d <= Math.min(R.cap, R.max + R.perTier2 * t)); }
  const s: any = freshSave(); s.seed = 'STAR-1'; ensureSkyHammer(s); const rec = chooseTierFinds(s, 'skyHammer', SKY_HAMMER_FIND, 39);
  assert.equal(rec.finds.length, 40, 'one a tier'); assert.deepEqual(rec.finds.map((f: any) => f.t), [...Array(40).keys()]);
  assert.equal(new Set(rec.finds.map((f: any) => `${f.rx},${f.ry}`)).size, 40, 'every tier its own section');
  const old: any = freshSave(); old.seed = 'STAR-1'; const c0 = tierFindCandidate(SKY_HAMMER_FIND, 'STAR-1', 0, 0); old.explored[`${c0.rx},${c0.ry}`] = true; ensureSkyHammer(old); const f0 = chooseTierFinds(old, 'skyHammer', SKY_HAMMER_FIND, 0).finds[0];
  assert.ok(f0.i > 0 && !old.explored[`${f0.rx},${f0.ry}`], 'never on seen ground');
  // at every tier a find exists in the world and can be laid and taken: walk to it
  for (const tier of [0, 4, 13, 25, 39]) {
    const q: any = freshSave(); q.seed = `STAR-T${tier}`; q.perception.aperture = 0; const g: any = new Game(q, 0); q.perception.aperture = tier ? [0, 6, 18, 36, 72][Math.min(4, tier)] : 0;
    const tierNow = tier; const R = chooseTierFinds(q, 'skyHammer', SKY_HAMMER_FIND, tierNow), f = R.finds.find((x: any) => x.t === tierNow); assert.ok(f && f.state === 'waiting', `tier ${tier}: chosen`);
    let laid: any = null; for (let k = 0; k < 6 && !laid; k++) { const F = R.finds.find((x: any) => x.t === tierNow); g.rx = F.rx; g.ry = F.ry; g.map = null; g.loadArea('overworld'); laySkyHammerFinds(g.map, q, tierNow, g.rx, g.ry, true); laid = g.map.objects.find((o: any) => o.kind === 'fallenStar' && o.tier === tierNow); }
    assert.ok(laid, `tier ${tier}: laid in its section`);
    const n0 = q.inventory.length; g.player.x = laid.x; g.player.y = laid.y + .6; const r = g.interact('open', laid.id); assert.ok(r.ok && r.first, r.message); assert.equal(q.inventory.length, n0 + 1); assert.ok(isSkyHammer(q.inventory.at(-1)));
    assert.equal(openFallenStar(q, laid, () => true).first, false, 'taken once');
  }
  const z: any = freshSave(); z.seed = 'STAR-1'; ensureSkyHammer(z); const zf = chooseTierFinds(z, 'skyHammer', SKY_HAMMER_FIND, 0).finds[0]; assert.match(skyHammerScent(z, zf.rx + 1, zf.ry) || '', /west/); assert.equal(skyHammerScent(z, zf.rx + 9, zf.ry), null);
  const src = readFileSync('src/game.ts', 'utf8'); assert.match(src, /layStriderFind\([^\n]*\n\s*if \(area === "overworld"\) \{ const tier = apertureTier[^\n]*laySkyHammerFinds/, 'laid after the Strider Rig\'s wreck, the last pass');
  assert.equal(/skyHammer|sky-hammer/i.test(readFileSync('src/world-routes.ts', 'utf8')), false, 'never a tier milestone');
});

test('the finds never change a section a journey generated: the section is the same with the find absent, waiting or opened', () => {
  const reseed = () => { let a = 0x9e3779b9; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const J = (v: unknown) => JSON.stringify(v, (_k, x) => typeof x === 'function' ? undefined : x);
  const load = (seed: string, mode: string) => { const Rn = Math.random; reseed(); try { const s: any = freshSave(); s.seed = seed; ensureSkyHammer(s); const f = chooseTierFinds(s, 'skyHammer', SKY_HAMMER_FIND, 0).finds[0]; const { rx, ry } = f;
    if (mode === 'none') s.skyHammer.finds[0] = { t: 0, i: 999, rx: 999, ry: 999, state: 'waiting' }; if (mode === 'opened') s.skyHammer.finds[0].state = 'opened';
    const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
    return { n: g.map.objects.filter((o: any) => o.kind === 'fallenStar').length, objs: J(g.map.objects.filter((o: any) => o.kind !== 'fallenStar' && o.kind !== 'stormCairn')), tiles: J(g.map.tiles), spawns: J(g.map.enemySpawns) }; } finally { Math.random = Rn; } };
  let compared = 0; for (const seed of ['STAR-1', 'STAR-2', 'STAR-3', 'STAR-4']) { const none = load(seed, 'none'), wait = load(seed, 'waiting'); if (!wait.n) continue; compared++; for (const k of ['objs', 'tiles', 'spawns'] as const) assert.equal(wait[k], none[k], `${seed} ${k}`); }
  assert.ok(compared >= 2, 'sections to compare');
});

test('save: additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept; Heightened Senses resume exactly', () => {
  const f: any = freshSave(); assert.deepEqual(f.skyHammer, { v: 1, unlocked: false, finds: [] });
  const old: any = freshSave(); delete old.skyHammer; old.mystery = 7; const m = migrateSave(JSON.parse(JSON.stringify(old))); assert.equal(m.version, 14); assert.deepEqual(m.skyHammer.finds, []); assert.equal(m.mystery, 7);
  const odd = migrateSave({ ...JSON.parse(JSON.stringify(old)), skyHammer: { keep: 'me', finds: [{ t: 2, i: 1, rx: 3, ry: 4, state: 'opened', x: 5, y: 6 }, { t: 2, rx: 1, ry: 1, state: 'waiting' }, { t: 99, rx: 0, ry: 0, state: 'waiting' }, 'junk'] } });
  assert.equal(odd.skyHammer.keep, 'me'); assert.equal(odd.skyHammer.unlocked, true, 'an opened find unlocks it'); assert.deepEqual(odd.skyHammer.finds, [{ t: 2, i: 1, rx: 3, ry: 4, state: 'opened', x: 5, y: 6 }], 'one a tier, in range');
  const { g, clock } = arena({ foes: [[1.2, 0]] }); for (let i = 0; i < 4; i++) { slam(g, clock); idle(g, clock, 48); } const n = sensesStacks(g), idleS = g.skyHammer.senses.idle; assert.equal(n, 4);
  g.setPaused(true, clock.t); const g2: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(clock.t + 10))), clock.t + 1000);
  assert.equal(sensesStacks(g2), n, 'the stacks'); assert.ok(near(g2.skyHammer.senses.idle, idleS, 1e-3), 'their idle clock');
  assert.equal(spearsLive(g2), 0, 'the spears are runtime only');
});

test('bounded: every cast and slam with the cadence wiped for 60 s: fixed pools, no NaN, nothing grows', () => {
  const { g, clock } = arena({ awake: true, echoes: 2, art: true, foes: [[1.2, 0], [3, 2], [-2, -3], [4, -1], [0, 3]] });
  const pools = () => [g.skyHammer.spears.length, g.skyHammer.hammers.length, g.skyHammer.novas.length, g.skyHammer.flashes.length];
  slam(g, clock); const size = pools(); let peak = 0;
  for (let i = 0; i < 3000; i++) { g.player.attackReadyAt = 0; if (i % 2 === 0) press(g, clock); frame(g, clock, i % 400 > 300); peak = Math.max(peak, g.projectiles.length);
    for (const q of g.skyHammer.spears) if (q.on) assert.ok(Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.dx));
    assert.ok([g.player.x, g.player.y].every(Number.isFinite)); for (const e of g.enemies) e.hp = 1e7; }
  assert.deepEqual(pools(), size, 'the pools never grow'); assert.ok(spearsLive(g) <= H.pools.spears && hammersLive(g) <= H.pools.hammers); assert.ok(peak <= 80, `projectiles stay bounded (${peak})`);
  assert.ok(g.enemies.every((e: any) => Number.isFinite(e.hp)));
});

test('both views draw it: the hammer carried, swung and raised, the find, the spears, afterimages and craters, with no NaN; Close View models within budget', () => {
  const { g, clock } = arena({ echoes: 2, awake: true, art: true, foes: [[1.2, 0], [3, 1], [3, -1]] });
  slam(g, clock); idle(g, clock, 4); const r = recorder(); drawSkyHammerEffects(r.ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 1.5); assert.equal(r.calls.nan, 0); assert.ok(r.calls.arc > 6, 'drawn');
  for (const k of [-1, 0, .3, .5, .9]) for (const facing of ['left', 'right', 'up', 'down']) { const q = recorder(); drawSkyHammerStd(q.ctx, 100, 100, 40, facing, k, { x: 1, y: 0 }, 0, 0, 1); assert.equal(q.calls.nan, 0); }
  { const q = recorder(); drawSkyHammerStd(q.ctx, 100, 100, 40, 'right', -1, null, .8, .6, 1, true); drawMeteorHead(q.ctx, 10, 10, 8, 1, 1, 1, true); drawFallenStar(q.ctx, { x: 3, y: 4, state: 'closed' }, 40, 1000); drawFallenStar(q.ctx, { x: 3, y: 4, state: 'opened' }, 40, 1000); assert.equal(q.calls.nan, 0); }
  { const q = recorder(); g.presentation = { reduceMotion: true, safeMode: true }; drawSkyHammerEffects(q.ctx, g, (p: any) => [p.x * 40, p.y * 40], 40, 9); assert.equal(q.calls.nan, 0); }
  let tris = 0; for (const p of heroGearParts('sky-hammer')) tris += p.mesh.length / 27; assert.ok(tris > 40 && tris <= 96, `the held hammer within the largest held gear (${tris})`);
  for (const p of heroGearParts('sky-hammer')) for (const v of p.mesh) assert.ok(Number.isFinite(v));
  assert.equal(CLOSE_VIEW_HELD_GEAR['sky-hammer'].grip, 'one');
  assert.match(readFileSync('src/renderer.ts', 'utf8'), /drawSkyHammerStd\(/); assert.match(readFileSync('src/combat-visuals.ts', 'utf8'), /drawSkyHammerEffects\(/);
  assert.match(readFileSync('src/close-view-hero.ts', 'utf8'), /function skyHammerPose\(/);
  // Close View: a real fixture's frame, the hammer carried, slammed and raised; the poses come out finite
  const lab = createLabFixture({ lab: 'combat-assets', scenario: 'blade-spark-ashling', now: 100000 }).game; lab.save.closeView = true; lab.save.equipment.primary = skyHammerItem(lab.save); lab.save.activeWeaponSlot = 'primary';
  for (const t of lab.map.tiles) { t.blocked = false; t.openAir = false; }
  let t = 100000; const step = (n: number) => { for (let i = 0; i < n; i++) { lab.player.invulnerableUntil = t + 1e6; lab.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, t); t += DT * 1000; } };
  step(2); lab.primaryAttack(t, { x: 1, y: 0 }); step(8); assert.equal(lab.player.attackVisual.weaponKind, 'sky-hammer'); const q = recorder(); drawRangedEffects(q.ctx, lab, 800, 600, new Set()); assert.equal(q.calls.nan, 0);
});

test('loot: never dropped before the find; once found it drops as ordinary loot (tiers, affixes, power); drops before the find are unchanged; the unlock is saved', () => {
  const F = FOUND_LOOT['sky-hammer']; assert.ok(Object.isFrozen(FOUND_LOOT) && Object.isFrozen(F)); assert.equal(F.slot, 'primary'); assert.equal(F.share, .1); assert.equal(F.stream, 'sky-hammer-loot:v1');
  const J = (v: unknown) => JSON.stringify(v);
  // a journey that has not found it: obtainDrop's source carries nothing new, and every drop is byte-identical to the old roll
  const s: any = freshSave(); s.seed = 'LOOT-1'; assert.equal(foundLoot(s), null);
  const before = Array.from({ length: 400 }, (_, i) => generateItem(`LOOT-1:foe:${i}`, 20, i % 3 ? { ordinaryMonster: true, orreryLoot: 1 } : null));
  assert.ok(!before.some((it) => isSkyHammer(it)), 'never before the find');
  // after: the same seeds roll the same item unless the hammer's own stream picks a primary still a table item
  const after = Array.from({ length: 400 }, (_, i) => generateItem(`LOOT-1:foe:${i}`, 20, { ...(i % 3 ? { ordinaryMonster: true, orreryLoot: 1 } : {}), found: { 'sky-hammer': true } }));
  const hammers = after.filter((it) => isSkyHammer(it)); assert.ok(hammers.length > 0, 'it drops once found');
  for (let i = 0; i < 400; i++) if (!isSkyHammer(after[i])) assert.equal(J(after[i]), J(before[i]), `drop ${i} unchanged`); else { assert.equal(before[i].slot, 'primary'); assert.equal(after[i].power, before[i].power); assert.equal(after[i].tier, before[i].tier); assert.deepEqual(after[i].affixes, before[i].affixes, 'its tier, affixes and power are the roll\'s own'); }
  for (const h of hammers) { assert.ok(isValidItem(h)); assert.equal(weaponScaling(h), 'might+magic'); }
  const rate = hammers.length / before.filter((it) => it.slot === 'primary').length; assert.ok(rate > .02 && rate < .2, `about a tenth of the primaries still table items (${rate.toFixed(3)})`);
  // the game: obtainDrop asks for it only once found; the unlock comes from taking a find and is saved
  const g: any = new Game(s, 0); let seen = 0; for (let i = 0; i < 300; i++) { g.obtainDrop('test-foe'); } seen = s.inventory.filter((it: any) => isSkyHammer(it)).length; assert.equal(seen, 0, 'no hammer from 300 drops before the find');
  ensureSkyHammer(s); const R = chooseTierFinds(s, 'skyHammer', SKY_HAMMER_FIND, 0); const f0 = R.finds[0]; Object.assign(f0, { x: 5, y: 5 });
  const o = { kind: 'fallenStar', tier: 0, id: 'x', state: 'closed', actions: ['open'] }; assert.equal(openFallenStar(s, o, () => true).first, true); assert.equal(s.skyHammer.unlocked, true); assert.deepEqual(foundLoot(s), { 'sky-hammer': true });
  const back: any = deserializeSave(serializeSave(s)); assert.equal(back.skyHammer.unlocked, true, 'saved and resumed');
  const g2: any = new Game(back, 0); back.inventory = []; back.dropCounter = 0; let got = 0; for (let i = 0; i < 600 && !got; i++) { g2.obtainDrop('test-foe'); got = back.inventory.filter((it: any) => isSkyHammer(it)).length; } assert.ok(got > 0, 'drops in play once found');
});

test('Heightened Senses and Impact Crater: the clock stands still while it charges (to an overcharge), the release is a hit; 2.5 s with Gathered Breath, 1.5 s without; it still lapses when you stop', () => {
  assert.equal(H.senses.decay, 1.5); assert.equal(H.senses.long, 2.5);
  const build = (gb: boolean) => { const a = arena({ art: true, foes: [[1.2, 0]] }); if (gb) a.s.equipment.primary.glyphs = [CHARGE_GLYPH.id, null, null]; return a; };
  // a full charge held to the overcharge, well past 1.5 s: the stacks hold, and the release refreshes them
  for (const secs of [1.15, C.max + .2]) {
    const { g, clock } = build(false); for (let i = 0; i < 3; i++) { press(g, clock); idle(g, clock, Math.ceil((g.player.attackReadyAt - clock.t) / 1000 / DT) + 1); }
    const n0 = sensesStacks(g); assert.ok(n0 >= 2, `stacks built (${n0})`);
    press(g, clock, 'attack'); let paused = false, minN = 99; for (let i = 0; i < Math.round((WEAPON_ARTS.hold.grace + secs) / DT); i++) { frame(g, clock, true); if (sensesPaused(g)) paused = true; minN = Math.min(minN, sensesStacks(g)); if (!g.weaponArts.hold.on && paused) break; }
    frame(g, clock, false); assert.ok(paused, 'it was charging'); assert.ok(minN >= n0, `the stacks held through the charge (${secs} s)`);
    assert.ok(g.skyHammer.senses.idle < .1, 'the release is a hit: the clock starts again'); assert.ok(sensesStacks(g) >= n0);
    idle(g, clock, Math.ceil(1.2 / DT)); assert.ok(sensesStacks(g) >= n0, 'and carries on after');
  }
  // the window
  { const { g } = build(false); assert.equal(sensesDecay(g), 1.5); } { const { g } = build(true); assert.equal(sensesDecay(g), 2.5, 'Gathered Breath'); }
  for (const [gb, wait, kept] of [[false, 2, false], [true, 2, true], [true, 2.7, false]] as [boolean, number, boolean][]) {
    const { g, clock } = build(gb); slam(g, clock); slam(g, clock); assert.ok(sensesStacks(g) > 0); g.enemies.length = 0; idle(g, clock, Math.ceil(wait / DT));
    assert.equal(sensesStacks(g) > 0, kept, `${gb ? 'Gathered Breath' : 'plain'}: ${wait} s idle`);
  }
  // the indicator: a paused ring on the lit pips while it charges
  { const { g } = build(false); g.skyHammer ||= null; const a: any = arena({ art: true }); slam(a.g, a.clock); const plainArcs = arcs(a.g); a.g.weaponArts = { hold: { on: true }, art: 'impact-crater', flashes: [], shots: [], streams: [], seal: {}, windup: {}, fist: {} }; assert.ok(arcs(a.g) > plainArcs, 'paused: ringed pips'); void g; }
});

test('the star-rock\'s blue veins: drawn through the head in Standard View, brighter on a slam and a charge; lit slivers in Close View within budget', () => {
  assert.match(SKY_HAMMER.look.crack, /^#[0-9a-f]{2}[0-9a-f]{2}ff$/i, 'blue'); const strokes = (heat: number) => { const out: any = { alpha: [] as number[] }; const ctx = new Proxy({ canvas: { width: 1, height: 1 } } as any, { get(t, k) { if (k in t) return t[k]; return () => {}; }, set(t, k, v) { if (k === 'globalAlpha') out.alpha.push(v); t[k] = v; return true; } }); drawMeteorHead(ctx, 50, 50, 20, .3, heat, 0, true, 0); return out.alpha; };
  { const sum = (a: number[]) => a.reduce((x, y) => x + y, 0); assert.ok(sum(strokes(1)) > sum(strokes(.2)) + .3, 'brighter with heat (a slam, a charge)'); }
  const parts = heroGearParts('sky-hammer'), lit = parts.filter((p: any) => Math.abs(p.mesh[6] - 0x5a / 255) < 1e-3 && Math.abs(p.mesh[8] - 1) < 1e-3); assert.equal(lit.length, 3, 'three lit veins');
  let tris = 0; for (const p of parts) tris += p.mesh.length / 27; assert.ok(tris <= 96, `${tris}`);
});

test('blue and gold (Tim, 2026-11-30): the gear is blue; the strength it turns to magic is gold with blue accents; Mystical Armor, the stored wrath and the Senses glow gold', async () => {
  const { STAR_PALETTE } = await import('../src/sky-hammer.ts'); const { STORM_WINDER } = await import('../src/storm-winder.ts');
  const L = SKY_HAMMER.look, S = STORM_WINDER.look, gold = STAR_PALETTE.gold, isBlue = (c: string) => { const n = parseInt(c.slice(1), 16); return (n & 255) > ((n >> 16) & 255) + 60; }, isGold = (c: string) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) & 255) > 220 && (n & 255) < 190; };
  for (const c of [L.crack, S.sigil, S.storm]) assert.ok(isBlue(c), `blue gear ${c}`);
  for (const c of [L.spear, L.nova, L.impact, L.crater, L.wrath, L.senses, SKY_HAMMER.wave.color, S.mantle, S.gold, S.violet]) assert.ok(isGold(c), `gold magic ${c}`);
  for (const c of [L.spearGlow, L.novaCore]) assert.ok(isBlue(c), `blue accents ${c}`);
  assert.equal(L.spear, gold); assert.equal(S.mantle, gold);
});
