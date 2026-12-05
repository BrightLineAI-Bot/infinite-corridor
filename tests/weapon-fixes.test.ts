// Weapon fixes and boosts (Tim, 2026-12-05; the weapons survey's findings):
// 1. Heavy and Swift on a swung weapon scale the whole blow (profile damage + weapon bonus), as the fists and tools always did.
// 2. Swift on the Atlas Stone and the held Cyclone Heel quickens their own clocks (the stone's roll; the spin's ticks), so the
//    glyph is no loss there; Heavy slows the stone's roll and leaves the Cyclone Heel as it was.
// 3. Auto aim takes a foe the blow can actually touch (the swing's reach plus the contact pad, bodyRadius - .38) before one only
//    the aim's slack reaches.
// 4. The Atlas Stone's sends follow the foe they were aimed at: pushed on as it comes home it goes at that foe, and rolling out it
//    turns toward it (bounded), so it hits a foe that moves.
// 5. Two Echo glyphs in a swung weapon add a third copy at 25%, as on a tool.
// 6. The low performers' data tables: Cinder Pike, Fourfold Daggers, the Sentinel Rig's chops and cannon, the Driver's Whip's
//    lashes and the Quandrix Staff's hands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, pickMeleeTarget } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { GLYPHS, echoPlan, hostLoadout } from '../src/glyphs.ts';
import { ATLAS, atlasItem, rollPace, savedAtlas, restoreAtlas } from '../src/atlas-stone.ts';
import { CYCLONE_HOLD } from '../src/brawler-spells.ts';
import { PRIMARY_SWINGS } from '../src/melee-swing.ts';
import { FOURFOLD_DAGGERS } from '../src/items.ts';
import { DRIVERS_WHIP } from '../src/drivers-whip.ts';
import { SENTINEL_RIG } from '../src/sentinel-rig.ts';
import { QUANDRIX } from '../src/quandrix-staff.ts';

const DT = .02;
const TILES = () => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false }));
const ITEMS: any = {
  blade: () => ({ id: 'salvage-blade', name: 'Salvage Blade', property: 'steady' }),
  cleaver: () => ({ id: 'primary-verge-cleaver', name: 'Verge Cleaver', property: 'impact' }),
  fists: () => ({ id: 'primary-if-test', name: 'Iron Fists', property: 'brawler' }),
  atlas: (s: any) => atlasItem(s, 0),
};
function arena(kind: string, glyphs: string[] = [], foes: number[][] = [[1, 0]]) {
  const s: any = freshSave(); s.seed = 'WEAPON-FIXES'; s.level = 15; s.stats = { Might: 10, Finesse: 1, Focus: 10, Vigor: 4, Resolve: 1 };
  s.equipment.primary = { ...ITEMS[kind](s), slot: 'primary', power: 17, basePower: 17, tier: 'epic', affixes: [], glyphs: [...glyphs, null, null, null].slice(0, Math.max(3, glyphs.length)) };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = [];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: TILES() };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e9, maxHp: 1e9, unique: true, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], rangedPatterns: [] }));
  const clock = { t: 1000 }; for (let i = 0; i < 3; i++) frame(g, clock, false); return { s, g, clock };
}
function frame(g: any, clock: any, press: boolean, held = false, move?: (g: any, t: number) => void) {
  g.player.invulnerableUntil = clock.t + 1e6; g.player.stamina = 1e6; g.player.hp = g.save.maxHp; if (move) move(g, clock.t);
  let t = press; g.update(DT, { state: { x: 0, y: 0 }, consume: (k: string) => { if (k === 'attack' && t) { t = false; return true; } return false; }, held: (k: string) => k === 'attack' && held, reset() {} }, clock.t); clock.t += DT * 1000;
}
const dealt = (g: any, i = 0) => 1e9 - g.enemies[i].hp;
// Damage over `secs` of a press every frame (the Attack button held down as taps).
function mash(kind: string, glyphs: string[], secs = 6, foes: number[][] = [[1, 0]], move?: (g: any, t: number) => void) {
  const { g, clock } = arena(kind, glyphs, foes); for (let i = 0; i < secs / DT; i++) frame(g, clock, true, false, move); return g.enemies.map((_: any, i: number) => dealt(g, i));
}

test('fix 1: Heavy and Swift scale the whole blow of a swung weapon, the weapon bonus as well as the profile damage', () => {
  const none = arena('blade').g, heavy = arena('blade', ['heavy']).g, swift = arena('blade', ['swift']).g;
  assert.ok(none.weaponBonus() > 4 * 7, 'at level 15 the weapon bonus outweighs the profile damage (why the old rule barely moved)');
  assert.ok(Math.abs(heavy.swingBonus() / none.swingBonus() - GLYPHS.heavy.mods.melee.damage) < 1e-9, 'Heavy x1.35 on the weapon bonus');
  assert.ok(Math.abs(swift.swingBonus() / none.swingBonus() - GLYPHS.swift.mods.melee.damage) < 1e-9, 'Swift x.85 on the weapon bonus');
  assert.ok(Math.abs(heavy.meleeCore() / none.meleeCore() - 1.35) < 1e-9, 'meleeCore (arts, the Atlas Stone, the Sky Crash, the staff): the whole blow');
  // One swing on one foe: the blow's ratio is the glyph's (to rounding).
  const one = (glyphs: string[]) => { const { g, clock } = arena('blade', glyphs); frame(g, clock, true); for (let i = 0; i < 4; i++) frame(g, clock, false); return dealt(g); };
  const b = one([]), h = one(['heavy']), w = one(['swift']);
  assert.ok(Math.abs(h / b - 1.35) < .03, `Heavy blow x${(h / b).toFixed(3)}`); assert.ok(Math.abs(w / b - .85) < .03, `Swift blow x${(w / b).toFixed(3)}`);
  // Over time: Heavy now gains (it was a loss: x~.88) and Swift gains less (it was x~1.2) but still gains.
  const [n] = mash('blade', []), [hv] = mash('blade', ['heavy']), [sw] = mash('blade', ['swift']);
  assert.ok(hv / n > 1.04, `Heavy over 6 s x${(hv / n).toFixed(2)}`); assert.ok(sw / n > 1 && sw / n < 1.15, `Swift over 6 s x${(sw / n).toFixed(2)}`);
});

test('fix 1: the Verge Cleaver\'s committed blow carries the glyph-scaled bonus; the fists are unchanged (fistPower already scaled the whole punch)', () => {
  const [n] = mash('cleaver', [], 6), [hv] = mash('cleaver', ['heavy'], 6);
  assert.ok(hv / n > 1.04, `Cleaver Heavy x${(hv / n).toFixed(2)}`);
  const f = arena('fists').g, fh = arena('fists', ['heavy']).g;
  assert.ok(Math.abs(fh.fistPower() / f.fistPower() - 1.35) < 1e-9);
});

test('fix 2: Swift quickens the Atlas Stone\'s roll (and Heavy slows it); Swift quickens the held Cyclone Heel\'s ticks, Heavy leaves them', () => {
  const plain = arena('atlas').g, sw = arena('atlas', ['swift']).g, hv = arena('atlas', ['heavy']).g, two = arena('atlas', ['swift', 'swift', 'swift']).g;
  assert.equal(rollPace(plain), 1);
  assert.ok(Math.abs(rollPace(sw) - 1 / .75) < 1e-9); assert.ok(Math.abs(rollPace(hv) - 1 / 1.25) < 1e-9);
  assert.ok(rollPace(two) <= ATLAS.pace.max && rollPace(two) > rollPace(sw));
  // The stone rolls out faster with Swift: distance in the first frames after it leaves her hands.
  const out = (g: any, clock: any) => { g.atlasPress(clock.t, { x: 1, y: 0 }); for (let i = 0; i < 40 && g.atlas.stone.mode === 'lift'; i++) frame(g, clock, false); const x0 = g.atlas.stone.x; for (let i = 0; i < 10; i++) frame(g, clock, false); return g.atlas.stone.x - x0; };
  const a = arena('atlas', [], [[20, 20]]), b = arena('atlas', ['swift'], [[20, 20]]);
  const dA = out(a.g, a.clock), dB = out(b.g, b.clock); assert.ok(Math.abs(dB / dA - 1 / .75) < .02, `out ${dA.toFixed(2)} vs ${dB.toFixed(2)}`);
  // Over time on one foe Swift is no longer a loss on the stone.
  const S = { secs: 8 }, policy = (g: any, clock: any) => { const K = g.atlas, St = K?.stone; if (!St) return true; const d = Math.hypot(St.x - g.player.x - .5, St.y - g.player.y - .45); return (St.mode === 'follow' && clock.t >= K.readyAt) || (St.mode === 'out' && !St.recall) || (St.mode === 'back' && d <= g.atlasStrikeReach(clock.t) - .05); };
  const run = (glyphs: string[]) => { const { g, clock } = arena('atlas', glyphs); for (let i = 0; i < S.secs / DT; i++) frame(g, clock, policy(g, clock)); return dealt(g); };
  const base = run([]), swift = run(['swift']); assert.ok(swift / base > 1, `Atlas Swift x${(swift / base).toFixed(2)}`);
  // The Cyclone Heel's tick.
  const f = arena('fists').g, fs = arena('fists', ['swift']).g, fh = arena('fists', ['heavy']).g;
  assert.equal(f.cycloneTickMs(), CYCLONE_HOLD.tick * 1000); assert.equal(fh.cycloneTickMs(), CYCLONE_HOLD.tick * 1000, 'Heavy leaves the spin as it was');
  assert.ok(Math.abs(fs.cycloneTickMs() - CYCLONE_HOLD.tick * 1000 * .75) < 1e-9, 'Swift: its own cooldown share');
  assert.equal(CYCLONE_HOLD.tickShare, 2.8, 'Cyclone Heel\'s damage untouched');
});

test('fix 3: auto aim takes a foe the blow can touch before one only the slack reaches; without `contact` nothing changes', () => {
  const p = { x: 10, y: 10, facing: 'right' }, map = { width: 32, height: 32, tiles: TILES() };
  const foe = (id: string, x: number, y: number) => Object.assign(createCombatant('rootBrute', 10 + x, 10 + y), { id });
  const behind = foe('behind', -1, .3), ahead = foe('ahead', 1.7, -.6); // 1.04 tiles behind; 1.80 ahead (past a 1.7 blade)
  const reach = 1.7, core = reach + 1.2;
  assert.equal(pickMeleeTarget(p, [behind, ahead], map, 32, reach + 3, core)?.e.id, 'ahead', 'old callers: unchanged');
  assert.equal(pickMeleeTarget(p, [behind, ahead], map, 32, reach + 3, core, reach)?.e.id, 'behind', 'the foe the blade touches');
  assert.equal(pickMeleeTarget(p, [behind, foe('near-ahead', 1.4, -.3)], map, 32, reach + 3, core, reach)?.e.id, 'near-ahead', 'both touchable: ahead first, as before');
  const big = Object.assign(foe('big', 1.9, 0), { bodyRadius: .7 }); // 1.9 - (.7 - .38) = 1.58: the pad lets the blade touch it
  assert.equal(pickMeleeTarget(p, [behind, big], map, 32, reach + 3, core, reach)?.e.id, 'big');
  // In play: the Salvage Blade strikes the foe behind her (it struck neither before).
  const hits = mash('blade', [], 3, [[-1, .3], [1.7, -.6]]);
  assert.ok(hits[0] > 0 && hits[1] === 0, `behind ${hits[0]}, ahead ${hits[1]}`);
});

test('fix 4: the Atlas Stone hits a foe that circles her; a foe behind the returning stone is not chased', () => {
  const circle = (g: any, t: number) => { const e = g.enemies[0], a = (t / 1000) * 1.2; e.x = g.player.x + Math.cos(a) * 1.15; e.y = g.player.y + Math.sin(a) * 1.15; };
  const policy = (g: any, clock: any) => { const K = g.atlas, St = K?.stone; if (!St) return true; const d = Math.hypot(St.x - g.player.x - .5, St.y - g.player.y - .45); return (St.mode === 'follow' && clock.t >= K.readyAt) || (St.mode === 'out' && !St.recall) || (St.mode === 'back' && d <= g.atlasStrikeReach(clock.t) - .05); };
  const run = (move?: any) => { const { g, clock } = arena('atlas', [], [[1.15, 0]]); for (let i = 0; i < 10 / DT; i++) frame(g, clock, policy(g, clock), false, move); return dealt(g) / 10; };
  const still = run(), moving = run(circle);
  assert.ok(moving > .4 * still, `moving ${moving.toFixed(0)} DPS vs standing ${still.toFixed(0)} (it was 3 vs 266)`);
  // The send keeps its foe; saved and restored with the stone.
  const { g, clock } = arena('atlas', [], [[3, 1]]); g.aimMark = { id: 'foe-0', until: clock.t + 500 };
  assert.equal(g.atlasTarget(clock.t)?.id, 'foe-0');
  g.atlasPress(clock.t, { x: 1, y: 0 }); assert.equal(g.atlas.stone.tid, 'foe-0');
  for (let i = 0; i < 12; i++) frame(g, clock, false);
  const rec = savedAtlas(g, clock.t); assert.equal(rec.stone.tid, 'foe-0');
  const g2: any = arena('atlas', [], [[3, 1]]).g; restoreAtlas(g2, JSON.parse(JSON.stringify(rec)), clock.t); assert.equal(g2.atlas.stone.target?.id, 'foe-0');
  const old = JSON.parse(JSON.stringify(rec)); delete old.stone.tid; restoreAtlas(g2, old, clock.t); assert.equal(g2.atlas.stone.target, null, 'an older record: no foe');
  assert.ok(Object.isFrozen(ATLAS.seek) && ATLAS.seek.kick < Math.PI, 'a foe straight behind the stone is never kicked at');
});

test('fix 5: two Echo glyphs in a swung weapon add a third copy at 25%, as on a tool; one Echo is unchanged', () => {
  assert.equal(GLYPHS.echo.third.melee, .25); assert.equal(GLYPHS.echo.third.tool, .25);
  const s: any = freshSave(); s.equipment.primary = { ...ITEMS.blade(), slot: 'primary', power: 10, glyphs: ['echo', null, null] };
  assert.deepEqual(echoPlan(hostLoadout(s, 'melee')).copies.map((c: any) => c.share), [.5]);
  s.equipment.primary.glyphs = ['echo', 'echo', null]; const plan = echoPlan(hostLoadout(s, 'melee'));
  assert.deepEqual(plan.copies.map((c: any) => [c.delay, c.share]), [[250, .5], [500, .25]]);
  const [one] = mash('blade', ['echo']), [two] = mash('blade', ['echo', 'echo']);
  assert.ok(two / one > 1.1, `a second Echo x${(two / one).toFixed(2)} (it added nothing)`);
});

test('boosts: the low performers\' data tables (pike x1.4, daggers x1.3, whip lashes x1.4, rig chops and cannon x1.4, staff hands .39)', () => {
  const close = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
  const pike = PRIMARY_SWINGS['cinder-pike'], daggers = PRIMARY_SWINGS['fourfold-daggers'];
  assert.ok(close(pike.steps.map((q: any) => q.share), [1.638, 1.568, 1.862]) && pike.extraShare === 1.638, 'Cinder Pike x1.4 (was 1.17/1.12/1.33)');
  assert.ok(close(daggers.steps.map((q: any) => q.share), [.78, .78, .91]) && daggers.extraShare === 1.014, 'Fourfold Daggers x1.3 (was .6/.6/.7)');
  assert.equal(FOURFOLD_DAGGERS.share, .55, 'the Echo replay\'s cut share is scaled through extraShare, not here');
  assert.ok(close(DRIVERS_WHIP.steps.map((q: any) => q.share), [.84, .84, 1.12]), 'Driver\'s Whip lashes x1.4 (was .6/.6/.8)');
  assert.ok(close([SENTINEL_RIG.chops.left.share, SENTINEL_RIG.chops.right.share, SENTINEL_RIG.cannon.share], [2.15, 2.15, 2.8]), 'Sentinel Rig x1.4 (was .95/.95/1.35), then the Sentinel Rig boost 2026-12-05 (tests/sentinel-boost.test.ts)');
  assert.equal(QUANDRIX.hand.share, .39, 'Quandrix Staff hands (was .355)');
  // Each extraShare stays the mean of its steps' shares (the Echo and the Clone keep their part of the swing).
  for (const w of [pike, daggers]) { const mean = w.steps.reduce((a: number, q: any) => a + q.share, 0) / w.steps.length; assert.ok(Math.abs(w.extraShare / mean - (w === pike ? 1.638 / ((1.638 + 1.568 + 1.862) / 3) : 1.014 / ((.78 + .78 + .91) / 3))) < 1e-9); }
});

test('boosts land in play: a Cinder Pike deals well over its old damage on one foe (no glyph)', () => {
  const run = (item: any) => { const s: any = freshSave(); s.seed = 'WEAPON-FIXES'; s.level = 15; s.stats = { Might: 10, Finesse: 10, Focus: 1, Vigor: 4, Resolve: 1 };
    s.equipment.primary = { ...item, slot: 'primary', power: 17, basePower: 17, tier: 'epic', affixes: [], glyphs: [null, null, null] }; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = [];
    const g: any = new Game(s, 0); g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: TILES() }; g.area = 'dungeon';
    Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
    g.enemies = [Object.assign(createCombatant('rootBrute', 11, 10), { id: 'foe-0', hp: 1e9, maxHp: 1e9, unique: true, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], rangedPatterns: [] })];
    const clock = { t: 1000 }; for (let i = 0; i < 6 / DT; i++) frame(g, clock, true); return dealt(g) / 6; };
  const pike = run({ id: 'primary-cinder-pike', name: 'Cinder Pike', property: 'ember' });
  assert.ok(pike > 145 * 1.25, `Cinder Pike ${pike.toFixed(0)} DPS (145 before, level 15, item power 17, Finesse 10)`);
});
