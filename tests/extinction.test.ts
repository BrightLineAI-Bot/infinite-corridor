// Extinction (Tim, 2026-12-12; src/extinction.ts): the Driver's Whip's necromancer passive. Held with the whip, a foe carries twice
// the Cripple stacks, and the whip's charge runs a ladder: a small release looses a Wraith Lunge, a medium one Wraith Mode (Cripple
// ticks twice as fast for 8 s), a full one Breach the Multiverse and two wraiths that slash three different foes each. Integration
// tests on a full Game (the real update, lash, charge and damage paths) on a flat 32 x 32 floor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { EXTINCTION, extinctionOn, extinctionBands, extinctionBand, extinctionRelease, liveWraiths, savedExtinction, drawExtinction, drawWraithBody, wraithModeLeft } from '../src/extinction.ts';
import { CRIPPLE, crippleStacks, crippleCap, applyCripple, tickCripple, crippleDps } from '../src/cripple.ts';
import { BREACH, whipItem, breachShare } from '../src/drivers-whip.ts';
import { WEAPON_ARTS, artShare } from '../src/weapon-arts.ts';
import { TOOL_FORMS, TOOL_FORM_KEYS, fieldForm } from '../src/lattice-fields.ts';
import { RELIQUARY, reliquaryOrder, WORLD_WITHHELD } from '../src/world-routes.ts';
import { PROGRESSION_ROWS, ROW_BY_ID } from '../src/progression.ts';
import { lookupRules, rowFacts, findRows, pairVerdict } from '../src/hunter-rules.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { hashSeed } from '../src/random.ts';

const E = EXTINCTION, B = E.bands, G = WEAPON_ARTS.hold.grace, DT = .02;
const PROP: any = { 'Cinder Pike': 'reach' }, KEY: any = { 'Cinder Pike': 'primary-cinder-pike' };
// A flat open arena, its foes standing still; `weapon` 'whip' or a weapon name; `passives` the Lattice's.
function arena({ weapon = 'whip', passives = ['field:extinction'] as string[], foes = [[1.2, 0]] as number[][], lvl = 15 } = {}) {
  const s: any = freshSave(); s.seed = 'EXTINCTION'; s.level = lvl; s.stats = { Might: 1, Finesse: 10, Focus: 1, Vigor: 5, Resolve: 1 };
  s.equipment.primary = weapon === 'whip' ? whipItem(s) : { id: KEY[weapon], name: weapon, slot: 'primary', power: lvl, basePower: lvl, upgradeRank: 0, property: PROP[weapon], tier: 'rare', affixes: [] };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = passives;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }));
  return { s, g, clock: { t: 1000 } };
}
const frame = (g: any, clock: any, held = false) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: (k: string) => k === 'attack' && held }, clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, seconds: number) => { for (let i = 0; i < Math.round(seconds / DT); i++) frame(g, clock); };
const press = (g: any, clock: any) => g.primaryAttack(clock.t, { x: 1, y: 0 });
function arm(g: any, clock: any) { const at = { x: g.player.x, y: g.player.y }; for (let i = 0; i < WEAPON_ARTS.arm.presses; i++) { press(g, clock); idle(g, clock, .44); } Object.assign(g.player, at); }
// A press held for the grace and `seconds` more, then let go (or `keep`: still held at the end).
function hold(g: any, clock: any, seconds: number, keep = false, after = () => {}) { press(g, clock); after(); for (let i = 0; i < Math.round((G + seconds) / DT); i++) frame(g, clock, true); if (!keep) frame(g, clock, false); }
function spy(g: any) { const log: any[] = []; const own = g.artBlow.bind(g); g.artBlow = (e: any, amount: number, ...rest: any[]) => { log.push({ id: e.id, amount }); return own(e, amount, ...rest); }; return log; }
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;
const until = (g: any, clock: any, cond: () => boolean, max = 4) => { let n = 0; while (!cond() && n * DT < max) { frame(g, clock); n++; } assert.ok(cond(), 'reached'); return n * DT; };

test('the table: one frozen data table, Tim\'s numbers, the Lattice text, the build lists', () => {
  assert.ok(Object.isFrozen(E) && Object.isFrozen(E.bands) && Object.isFrozen(E.lunge) && Object.isFrozen(E.mode) && Object.isFrozen(E.wraiths));
  assert.equal(E.capMul, 2); assert.equal(E.mode.seconds, 8); assert.equal(E.mode.tickRate, 2); assert.equal(E.wraiths.count, 2); assert.equal(E.wraiths.slashes, 3);
  assert.ok(E.lunge.range >= 4 && E.lunge.range <= 5, 'the lunge runs 4 to 5 tiles'); assert.ok(E.pool <= 3 && E.pool >= E.wraiths.count + 1, 'at most three wraiths');
  assert.ok(B.small < B.full && B.full < B.max); assert.equal(E.full.share, WEAPON_ARTS.charge.perfectShare, 'Breach at a perfect release\'s share');
  assert.ok(E.wraiths.share < E.lunge.share / 3, 'the wraiths are modest: flavour and stack-spreading');
  assert.equal(crippleCap(null), CRIPPLE.stacks.ordinary); assert.equal(crippleCap(null, E.capMul), CRIPPLE.stacks.ordinary * 2); assert.equal(CRIPPLE.stacks.ordinary * E.capMul, 20, '10 -> 20');
  const text = TOOL_FORMS.extinction.text; assert.match(text, /^With the Driver's Whip: /); assert.match(text, /Nothing with any other weapon\./); assert.match(text, /Wraith Mode/); assert.match(text, /Breach/);
  assert.ok(TOOL_FORM_KEYS.includes('field:extinction')); assert.equal(TOOL_FORM_KEYS[TOOL_FORM_KEYS.length - 1], 'field:extinction', 'added at the end'); assert.equal(fieldForm('field:extinction').name, 'Extinction');
  const build = readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), pg = readFileSync(new URL('../proving-ground/sw.js', import.meta.url), 'utf8');
  assert.ok(build.includes("'extinction'")); assert.ok(sw.includes('./src/extinction.js?v=')); assert.ok(pg.includes('../src/extinction.js?v='));
});

test('the stack cap: doubled only with Extinction held and the whip in hand', () => {
  const lay = (o: any) => { const e = o.g.enemies[0]; for (let i = 0; i < 40; i++) o.g.crippleFoe(e, 1, 1); return crippleStacks(e); };
  assert.equal(lay(arena()), 20, 'held with the whip: 20');
  assert.equal(lay(arena({ passives: [] })), 10, 'without it: 10');
  assert.equal(lay(arena({ passives: ['field:breach'] })), 10, 'Breach alone: 10');
  assert.equal(lay(arena({ weapon: 'Cinder Pike' })), 10, 'another weapon: 10');
  // set aside with 20 stacks: they fall to the plain cap on the next tick; the bosses' and elites' caps double too
  const a = arena(); lay(a); a.s.lattice.passives = []; a.g.tickCripples(DT, a.clock.t); assert.equal(crippleStacks(a.g.enemies[0]), 10);
  const boss: any = { hp: 1e6 }, elite: any = { hp: 1e6 }; applyCripple(boss, 99, 1, 'boss', 2); applyCripple(elite, 99, 1, 'elite', 2);
  assert.equal(crippleStacks(boss), CRIPPLE.stacks.boss * 2); assert.equal(crippleStacks(elite), CRIPPLE.stacks.elite * 2);
  assert.equal(crippleCap(null, 9), CRIPPLE.stacks.ordinary * CRIPPLE.maxCapMul, 'a multiple never past maxCapMul'); assert.equal(crippleCap(null, NaN), CRIPPLE.stacks.ordinary);
  // the real lashes reach 20 too
  const w = arena(); for (let i = 0; i < 30; i++) { press(w.g, w.clock); idle(w.g, w.clock, .44); } assert.equal(crippleStacks(w.g.enemies[0]), 20, 'lashes stack to 20');
});

test('without Extinction the whip\'s charge is Breach as today; with another weapon Extinction does nothing', () => {
  // Breach alone: the ring's perfect window, the release's share, no wraiths, no ladder
  const { g, clock } = arena({ passives: ['field:breach'], foes: [[1.2, 0], [2, .5]] }); const log = spy(g);
  arm(g, clock); assert.equal(g.weaponArts.art, 'breach'); assert.equal(g.extinctionLadder(), false);
  const power = g.artPower(clock.t);
  press(g, clock); const stacks = crippleStacks(g.enemies[0]); log.length = 0; for (let i = 0; i < Math.round((G + 1.15) / DT) + 1; i++) frame(g, clock, true); frame(g, clock, false);
  const own = log.find((q) => q.id === 'foe-0'); assert.ok(own && Math.abs(own.amount - power * artShare(1.15) * BREACH.share * breachShare(stacks)) < 1e-6 * own.amount, 'its blast, exactly as Breach\'s perfect release');
  assert.equal(g.extinction, undefined, 'no Extinction runtime at all'); assert.equal(liveWraiths(g), 0);
  // a Cinder Pike with Extinction held: no ladder, no art, no runtime, the plain cap
  const p = arena({ weapon: 'Cinder Pike', foes: [[1.2, 0]] }); assert.equal(extinctionOn(p.s), false); assert.equal(p.g.extinctionLadder(), false);
  for (let i = 0; i < 4; i++) { press(p.g, p.clock); idle(p.g, p.clock, .8); } hold(p.g, p.clock, 2.2);
  assert.equal(p.g.extinction, undefined); assert.equal(p.g.weaponArts, undefined, 'the pike never arms it');
  // the plain whip, nothing held: no art, the plain tick
  const n = arena({ passives: [] }); for (let i = 0; i < 4; i++) { press(n.g, n.clock); idle(n.g, n.clock, .44); } hold(n.g, n.clock, 1.2); assert.equal(n.g.extinction, undefined);
});

test('the bands: small, medium and full by seconds held past the grace; Gathered Breath brings them sooner', () => {
  assert.equal(extinctionBand(0), 'small'); assert.equal(extinctionBand(B.small - .01), 'small'); assert.equal(extinctionBand(B.small), 'medium'); assert.equal(extinctionBand(B.full - .01), 'medium'); assert.equal(extinctionBand(B.full), 'full');
  const b = { ...extinctionBands(.8) }; assert.ok(near(b.small, B.small * .8) && near(b.full, B.full * .8) && b.max > b.full);
  // held to the cap it releases itself (a full release)
  const { g, clock } = arena({ foes: [[2, 0], [3, 1]] }); arm(g, clock); hold(g, clock, B.max + .1, true);
  assert.equal(g.weaponArts.hold.on, false, 'released itself'); assert.equal(g.extinction.stats.fulls, 1);
});

test('small: a Wraith Lunge dashes along the aim and chops the first foe once, for the whip\'s share and its stacks', () => {
  const { g, clock } = arena({ foes: [[4.6, 0], [5.6, 0], [1.5, 3]] }); const log = spy(g); arm(g, clock); log.length = 0; // beyond the lash's reach: only the wraith strikes
  for (const e of g.enemies) delete e.cripple;
  const power = g.artPower(clock.t), x0 = g.player.x + .5;
  hold(g, clock, B.small / 2, false, () => { log.length = 0; }); assert.equal(g.extinction.stats.lunges, 1); assert.equal(liveWraiths(g), 1);
  const w = g.extinction.wraiths.find((q: any) => q.on); assert.equal(w.kind, 'lunge');
  until(g, clock, () => w.phase === 'dash'); idle(g, clock, .06); assert.ok(w.x > x0 + .7, 'it dashes along the aim'); assert.ok(w.tn > 0, 'with an afterimage trail');
  until(g, clock, () => g.extinction.stats.chops === 1);
  assert.equal(log.length, 1, 'one heavy chop'); assert.equal(log[0].id, 'foe-0', 'the first foe along the aim'); assert.ok(near(log[0].amount, power * E.lunge.share, 1e-6 * log[0].amount), `${log[0].amount} vs ${power * E.lunge.share}`);
  assert.equal(crippleStacks(g.enemies[0]), E.lunge.stacks); assert.equal(crippleStacks(g.enemies[1]), 0); assert.equal(crippleStacks(g.enemies[2]), 0);
  until(g, clock, () => liveWraiths(g) === 0, 2); assert.equal(log.length, 1, 'then it dissolves');
  // nothing in its path: it chops at the dash's end (the foe nearest there), never past its range
  const e2 = arena({ foes: [[E.lunge.range + 1.2, .2]] }); const log2 = spy(e2.g); arm(e2.g, e2.clock); log2.length = 0; hold(e2.g, e2.clock, .1, false, () => { log2.length = 0; });
  const w2 = e2.g.extinction.wraiths.find((q: any) => q.on); let far = 0; for (let i = 0; i < 80 && w2.on; i++) { frame(e2.g, e2.clock); far = Math.max(far, w2.x - (10.5 + .2 + .6)); }
  assert.ok(far <= E.lunge.range + .01, `bounded (${far})`); assert.equal(log2.length, 1, 'the foe at the end is chopped');
  // a wall stops it
  const e3 = arena({ foes: [[4, 0]] }); for (const t of e3.g.map.tiles) if (t.x === 12 && t.y === 10) t.blocked = true; arm(e3.g, e3.clock); hold(e3.g, e3.clock, .1);
  const w3 = e3.g.extinction.wraiths.find((q: any) => q.on); let mx = 0; for (let i = 0; i < 80 && w3.on; i++) { frame(e3.g, e3.clock); mx = Math.max(mx, w3.x); } assert.ok(mx < 12.05, `stopped at the wall (${mx})`);
});

test('medium: Wraith Mode makes Cripple tick twice as often for 8 s; it cannot be extended, entering it again refreshes it; the aura shows', () => {
  const { g, clock } = arena({ foes: [[2, 0]] }); arm(g, clock); hold(g, clock, (B.small + B.full) / 2);
  assert.equal(g.extinction.stats.modes, 1); assert.ok(near(wraithModeLeft(g), E.mode.seconds, DT * 2)); assert.equal(liveWraiths(g), 0, 'no wraith: a mode');
  // the tick: count ticks on a fresh record over 2 s, in and out of the mode
  const count = (rate: number) => { const e: any = { hp: 1e9 }; applyCripple(e, 4, 1); let n = 0; for (let i = 0; i < 16; i++) { const d = tickCripple(e, .125, 1, rate); if (d > 0) n++; } return n; }; // 2 s in exact binary steps
  assert.equal(count(1), Math.round(2 / CRIPPLE.tick)); assert.equal(count(E.mode.tickRate), Math.round(2 / CRIPPLE.tick) * 2, 'twice as many ticks');
  assert.equal(crippleDps(5, 1, null, 1, 2), crippleDps(5, 1) * 2);
  // through the Game: the same stacks deal twice the damage a second in the mode, and the duration is unchanged
  const dmg = (mode: boolean) => { const o = arena({ foes: [[6, 0]] }); if (mode) { o.g.extinction = undefined; arm(o.g, o.clock); hold(o.g, o.clock, 1); } const e = o.g.enemies[0]; delete e.cripple; o.g.crippleFoe(e, 6, 2); const hp0 = e.hp; idle(o.g, o.clock, 4.4); return hp0 - e.hp; }; // inside the 5 s duration; whole ticks, so about twice
  const plain = dmg(false), fast = dmg(true); assert.ok(plain > 0 && fast / plain > 1.8 && fast / plain < 2.2, `${fast} vs ${plain}`);
  { const o = arena({ foes: [[6, 0]] }); arm(o.g, o.clock); hold(o.g, o.clock, 1); const e = o.g.enemies[0]; delete e.cripple; o.g.crippleFoe(e, 3, 1); idle(o.g, o.clock, CRIPPLE.duration - .1); assert.ok(crippleStacks(e) > 0); idle(o.g, o.clock, .2); assert.equal(crippleStacks(e), 0, 'the duration runs on the plain clock'); }
  // no extension: re-entering refreshes to 8 s, never past it
  idle(g, clock, 3); const left = wraithModeLeft(g); assert.ok(left < E.mode.seconds - 2.9);
  arm(g, clock); hold(g, clock, 1); assert.ok(wraithModeLeft(g) <= E.mode.seconds + 1e-9 && wraithModeLeft(g) > E.mode.seconds - .1, 'refreshed to 8 s, never 8 + what was left');
  idle(g, clock, E.mode.seconds + .1); assert.equal(wraithModeLeft(g), 0, 'it ends'); assert.equal(g.extinctionTickRate?.() ?? 1, 1);
  // set aside (the whip unequipped or the passive dropped): it ends
  arm(g, clock); hold(g, clock, 1); assert.ok(wraithModeLeft(g) > 0); g.save.lattice.passives = []; frame(g, clock); assert.equal(wraithModeLeft(g), 0);
});

test('full: Breach fires as its art does, and two wraiths each slash three different foes (spread across them), then dissipate', () => {
  const foes = [[1.5, 0], [2.5, 1.5], [2.5, -1.5], [4, 0], [3.5, 2.5], [3.5, -2.5]];
  const { g, clock } = arena({ foes }); const log = spy(g); arm(g, clock);
  for (const e of g.enemies) delete e.cripple; g.crippleFoe(g.enemies[0], 6, 1); log.length = 0;
  const power = g.artPower(clock.t); let stacks = 0;
  hold(g, clock, B.full + .5 /* past the perfect window (charge-ring.ts, 2026-12-16; tested in charge-ring.test.ts): the plain full share */, false, () => { stacks = crippleStacks(g.enemies[0]); log.length = 0; });
  assert.equal(g.extinction.stats.fulls, 1); assert.equal(g.weaponArts.armed, false, 'the charge spent');
  const breach = log.filter((q) => q.id === 'foe-0'); assert.ok(breach.length >= 1 && near(breach[0].amount, power * E.full.share * BREACH.share * breachShare(stacks), 1e-6 * breach[0].amount), 'Breach\'s blast on the crippled foe, by its stacks');
  assert.equal(liveWraiths(g), E.wraiths.count, 'two wraiths fly out of the burst');
  const ws = g.extinction.wraiths.filter((q: any) => q.on), seen = new Map<any, string[]>(); log.length = 0;
  until(g, clock, () => { for (const w of ws) if (w.on && w.n > 0) seen.set(w, w.hits.slice(0, w.n).map((e: any) => e?.id)); return liveWraiths(g) === 0; }, E.wraiths.life + 1);
  const slashes = log.filter((q) => near(q.amount, power * E.wraiths.share, 1e-6 * q.amount));
  assert.equal(slashes.length, E.wraiths.count * E.wraiths.slashes, 'two wraiths x three slashes');
  for (const w of ws) { const ids = seen.get(w) || []; assert.equal(ids.length, E.wraiths.slashes); assert.equal(new Set(ids).size, E.wraiths.slashes, `each slashes three different foes (${ids})`); }
  assert.ok(ws.every((w: any) => w.hits.every((e: any) => e === null)), 'no foe kept once it is gone');
  const all = new Set(slashes.map((q) => q.id)); assert.ok(all.size >= 5, `spread across the foes (${[...all]})`);
  for (const id of all) assert.ok(crippleStacks(g.enemies.find((e: any) => e.id === id)) >= E.wraiths.stacks, 'each slash lays Cripple');
  // nothing crippled near and nobody to hunt: the charge is kept
  const k = arena({ foes: [[20, 0]] }); arm(k.g, k.clock); for (const e of k.g.enemies) delete e.cripple; hold(k.g, k.clock, B.full + .1);
  assert.equal(k.g.weaponArts.armed, true, 'kept'); assert.equal(liveWraiths(k.g), 0); assert.equal(k.g.message, E.messages.none);
  // a lone foe: three slashes, the wraiths come back to it once it is struck
  const one = arena({ foes: [[2, 0]] }); const l1 = spy(one.g); arm(one.g, one.clock); l1.length = 0; hold(one.g, one.clock, B.full + .1); until(one.g, one.clock, () => liveWraiths(one.g) === 0, 6);
  assert.equal(one.g.extinction.stats.slashes, E.wraiths.count * E.wraiths.slashes);
});

test('bounded: 60 s of every release with the charge re-armed each frame never grows a pool, never passes 3 wraiths, leaves no NaN', () => {
  const foes = Array.from({ length: 10 }, (_, i) => [1 + (i % 5), (i >> 1) % 3 - 1]);
  const { g, clock } = arena({ foes }); arm(g, clock); frame(g, clock);
  const K = g.extinction || (g.extinctionRelease(clock.t, 0), g.extinction), sizes = () => [K.wraiths.length, ...K.wraiths.map((w: any) => w.trail.length + w.hits.length)], first = sizes();
  let most = 0;
  for (let i = 0; i < 3000; i++) {
    const held = [B.small / 2, (B.small + B.full) / 2, B.full + .1][(i / 9 | 0) % 3];
    g.weaponArts.armed = true; g.weaponArts.presses = WEAPON_ARTS.arm.presses; // the charge re-armed every frame (cooldowns wiped)
    if (i % 9 === 0 || i % 23 === 0) extinctionRelease(g, clock.t, held); frame(g, clock, i % 7 === 0);
    for (const e of g.enemies) { if (e.hp < 1e6) e.hp = 1e7; e.dead = false; }
    most = Math.max(most, liveWraiths(g)); assert.ok(liveWraiths(g) <= 3);
    if (i % 50 === 0) for (const w of K.wraiths) for (const v of Object.values(w)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `finite (${v})`);
    for (const e of g.enemies) assert.ok(crippleStacks(e) <= crippleCap(null, E.capMul));
  }
  assert.deepEqual(sizes(), first, 'the pools never grow'); assert.equal(most, 3);
  assert.ok(K.stats.lunges > 50 && K.stats.chops > 5 && K.stats.slashes > 50 && K.stats.modes > 50 && K.stats.fulls > 50, JSON.stringify(K.stats));
  for (const e of g.enemies) assert.ok(Number.isFinite(e.hp) && Number.isFinite(e.x) && Number.isFinite(e.y));
  assert.ok(Number.isFinite(wraithModeLeft(g)));
});

test('save: Wraith Mode resumes with its time left; wraiths in flight end; a pause stops the clock; additive at schema 14', () => {
  const { g, clock } = arena({ foes: [[3, 0], [4, 1]] }); arm(g, clock); hold(g, clock, 1); idle(g, clock, 1.5);
  arm(g, clock); hold(g, clock, .1); assert.equal(liveWraiths(g), 1, 'a lunge in flight');
  const left = wraithModeLeft(g); assert.ok(left > 0 && left < E.mode.seconds);
  const snap = g.exportSnapshot(clock.t); assert.deepEqual(snap.session.playerRuntime.extinction, { v: 1, mode: Math.round(left * 1000) / 1000 });
  const r: any = new Game(deserializeSave(serializeSave(snap)), clock.t + 10);
  assert.ok(near(wraithModeLeft(r), left, .002), 'exactly resumed'); assert.equal(liveWraiths(r), 0, 'wraiths in flight end'); assert.equal(r.save.version, 14);
  r.setPaused(true, clock.t + 20); r.setPaused(false, clock.t + 60000); assert.ok(near(wraithModeLeft(r), left, .002), 'a pause: time passes, the mode does not');
  const { g: g0 } = arena({ passives: [] }); assert.equal(savedExtinction(g0), null); assert.equal(g0.exportSnapshot(1000).session.playerRuntime.extinction ?? null, null);
  // nonsense in the record is clamped
  const odd: any = g.exportSnapshot(clock.t); odd.session.playerRuntime.extinction = { v: 1, mode: 1e9, future: 1 }; const o: any = new Game(deserializeSave(serializeSave(odd)), clock.t); assert.equal(wraithModeLeft(o), E.mode.seconds);
  // a new area ends the wraiths, a death ends Wraith Mode too
  arm(g, clock); hold(g, clock, .1); assert.equal(liveWraiths(g), 1); g.orreryWhere = () => 'elsewhere'; frame(g, clock); assert.equal(liveWraiths(g), 0); assert.ok(wraithModeLeft(g) > 0);
  g.player.hp = 0; frame(g, clock); assert.equal(wraithModeLeft(g), 0);
});

test('drawing: both views, the bands\' ring, the aura, every phase, reduced motion and the low tier; nothing thrown', () => {
  const { g, clock } = arena({ foes: [[2, 0], [3, 1], [3, -1]] }); arm(g, clock); hold(g, clock, 1); arm(g, clock); hold(g, clock, B.full + .1); arm(g, clock); hold(g, clock, .1); idle(g, clock, .2); arm(g, clock); press(g, clock); for (let i = 0; i < 40; i++) frame(g, clock, true);
  extinctionRelease(g, clock.t, .1); frame(g, clock, true); // a lunge out while the next charge is held
  assert.ok(liveWraiths(g) >= 1 && g.extinction.mode > 0 && g.weaponArts.hold.on, 'a wraith out, the mode on, a charge held');
  let calls = 0; const ctx: any = new Proxy({}, { get: (o: any, k) => (k in o ? o[k] : typeof k === 'string' && /^(save|restore|beginPath|arc|fill|stroke|moveTo|lineTo|quadraticCurveTo|ellipse|closePath|fillRect|setLineDash)$/.test(k) ? () => { calls++; } : undefined), set: (o: any, k, v) => { o[k] = v; return true; } });
  const toScreen = (q: any) => [q.x * 40, q.y * 40];
  for (const pres of [{}, { reduceMotion: true }, { effectiveQuality: 'low' }]) { g.presentation = pres; drawExtinction(ctx, g, toScreen, 40, 1.3); }
  assert.ok(calls > 100, `${calls}`);
  let captured = 0; drawExtinction(ctx, g, toScreen, 40, 1.3, { captureActor: (spec: any) => { captured++; assert.ok(Number.isFinite(spec.x) && Number.isFinite(spec.y) && typeof spec.draw === 'function'); spec.draw(ctx, 40); return true; } });
  assert.ok(captured >= 1, 'Close View lifts the wraiths as cards');
  for (const [sw, rise, fade] of [[0, 1, 0], [.5, 1, 0], [0, .3, 0], [0, 1, .6]]) { drawWraithBody(ctx, 100, 100, 40, 1, 2, false, 1, 0, sw, rise, fade, 1, false); drawWraithBody(ctx, 100, 100, 40, 1, 2, true, -1, .3, sw, rise, fade, 2, true); }
  const src = readFileSync(new URL('../src/extinction.ts', import.meta.url), 'utf8'); assert.ok(!/createRadialGradient|createLinearGradient|new Array\(|Array\.from|\.push\(/.test(src.slice(src.indexOf('// ---------------------------------------------------------------- presentation'))), 'no per-frame allocation in the drawing');
});

test('the spider: lookup_rules knows Extinction and its pairings (Cripple, Breach, Cripple Vortex, Aura Shards)', () => {
  const row = PROGRESSION_ROWS.find((q: any) => q.id === 'field:extinction'); assert.ok(row); assert.equal(findRows('Extinction')[0].row.id, 'field:extinction');
  const F: any = rowFacts(row); assert.equal(F.crippleCap.multiplier, 2); assert.equal(F.crippleCap.ordinary, 20); assert.equal(F.wraiths.wraithMode.seconds, 8); assert.equal(F.wraiths.wraithMode.tickRate, 2); assert.equal(F.wraiths.wraithMode.extendable, false);
  assert.deepEqual(F.charge.secondsAfterGrace.medium, [B.small, B.full]); assert.match(F.weapon, /Driver's Whip only/); assert.match(F.charge.full, /Breach/); assert.match(F.charge.small, /Wraith Lunge/);
  const by = (id: string) => PROGRESSION_ROWS.find((q: any) => q.id === id);
  assert.equal(pairVerdict(row, by('field:breach')).verdict, 'yes'); assert.equal(pairVerdict(by('field:breach'), row).verdict, 'yes', 'either order');
  assert.equal(pairVerdict(row, by('spell:cripple-vortex')).verdict, 'yes'); assert.match(pairVerdict(row, by('spell:cripple-vortex')).text, /doubled cap/);
  assert.equal(pairVerdict(row, by('spell:kneecapper')).verdict, 'yes'); assert.equal(pairVerdict(row, by('awakened:cripple-clones')).verdict, 'yes');
  const sh = pairVerdict(row, by('field:aura-shards')); assert.equal(sh.verdict, 'unrelated'); assert.match(sh.text, /Wraith Mode/);
  assert.equal(pairVerdict(row, by('gear:cinder-pike')).verdict, 'no'); assert.equal(pairVerdict(row, by('gear:drivers-whip')).verdict, 'yes');
  const s: any = freshSave(); s.seed = 'SPIDER'; s.progression = { ...(s.progression || {}), kept: [...(s.progression?.kept || []), 'field:extinction'] }; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = ['field:extinction'];
  const out: any = lookupRules(s, { name: 'Extinction', against: 'Breach the Multiverse' }); const text = JSON.stringify(out);
  assert.ok(text.includes('Extinction')); if (out.matches[0].known) { assert.ok(out.matches[0].facts?.crippleCap); assert.match(out.matches[0].text, /With the Driver's Whip/); }
});

test('obtained: a reliquary\'s, from the seeded pool, added at the end; the others keep their order for every seed; a Lattice pick in Classic', () => {
  assert.deepEqual(RELIQUARY.pool.slice(-3), ['field:extinction', 'field:night-hawk', 'field:earth-mother'], 'added at the end (Night Hawk, then Earth Mother, joined after it, 2026-12-12)'); assert.ok(WORLD_WITHHELD.includes('field:extinction'));
  const row = ROW_BY_ID['field:extinction']; assert.equal(row.v1.route, 'R'); assert.equal(row.group, 'arts'); assert.equal(row.name, 'Extinction'); assert.deepEqual(row.own, ['field', 'extinction']);
  const before = RELIQUARY.pool.filter((id: string) => id !== 'field:extinction' && id !== 'field:night-hawk' && id !== 'field:earth-mother' /* joined after */); assert.equal(before.length, 13); // 2026-12-30: 13 with Trick Shot (which joined beside Sunburst Ricochet, not at the end)
  for (const seed of ['A', 'B', 'POOL-A', 'SEED-7', 'x1']) {
    const was = [...before].sort((a, b) => hashSeed(`${seed}:${RELIQUARY.stream}:${a}`) - hashSeed(`${seed}:${RELIQUARY.stream}:${b}`) || (a < b ? -1 : 1));
    assert.deepEqual(reliquaryOrder(seed).filter((id: string) => id !== 'field:extinction' && id !== 'field:night-hawk' && id !== 'field:earth-mother'), was); }
});

test('every band spends the stored charge (Tim, 2026-12-12): no chaining Wraith Mode then Breach off one charge; three presses re-arm', () => {
  const { g, clock } = arena({ foes: [[2, 0], [3, 1]] }); g.crippleFoe(g.enemies[0], 5, 1);
  for (const [name, held] of [['small', B.small / 2], ['medium', (B.small + B.full) / 2]] as [string, number][]) {
    arm(g, clock); assert.equal(g.weaponArts.armed, true, `${name}: armed`); hold(g, clock, held);
    assert.equal(g.weaponArts.armed, false, `${name}: the charge is spent`); assert.equal(g.weaponArts.presses, 0, `${name}: the presses start again`);
    // holding again at once (the press that begins the hold is a lash: one press, not armed): no charge, no full release
    const fulls = g.extinction.stats.fulls, modes = g.extinction.stats.modes, lunges = g.extinction.stats.lunges;
    hold(g, clock, B.max + .2); assert.equal(g.weaponArts.hold.on, false); assert.equal(g.extinction.stats.fulls, fulls, `${name}: no Breach without re-arming`);
    assert.equal(g.extinction.stats.modes, modes); assert.equal(g.extinction.stats.lunges, lunges); assert.equal(g.weaponArts.armed, false);
    idle(g, clock, 1.2);
  }
  // re-armed with the usual three presses: the full release fires
  for (const e of g.enemies) delete e.cripple; g.crippleFoe(g.enemies[0], 5, 1);
  arm(g, clock); assert.equal(g.weaponArts.armed, true); hold(g, clock, B.full + .1); assert.equal(g.extinction.stats.fulls, 1); assert.equal(g.weaponArts.armed, false, 'and Breach spends it too');
});
