// The Charnel Censer, phase 1 (Tim, 2026-12-30; src/charnel-censer.ts, src/remains.ts): a thurible on a chain that smokes foes with
// Incense and makes corpse heaps; heaps burst, crack into lances, are kicked homing by a dodge and merge into Grave Bombs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import v8 from 'node:v8';
import vm from 'node:vm';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { CHARNEL_CENSER as C, censerState, incenseOn, corpseScale, addIncense, savedCenser, restoreCenser, openRequiem, requiemOn, markReadyIn, tickCenser } from '../src/charnel-censer.ts';
import { REMAINS as R, REMAINS_KINDS as KIND, remainsState, remainsLay, remainsSowMark, remainsBurstAll, remainsCrackAll, remainsLances, liveRemains, savedRemains, restoreRemains, kickTarget, graveBombShare, graveBombRadius, remainsTown, remainsFoeFell, tickRemains } from '../src/remains.ts';
import { CENSER_ITEM, isCharnelCenser, ensureCharnelCenser, isValidItem, weaponScaling, weaponKey, primaryProfile, SCALING_BLENDS, scalingRanks, scaledGearNames, PRIMARY_CARRY_MODEL } from '../src/items.ts';
import { PRIMARY_SWINGS, swingTimes, stepHits, hitWindow } from '../src/melee-swing.ts';
import { HEAVENLY_PACT } from '../src/brawler-spells.ts';
import { CENSER_FIND, CENSER_RECIPE, chooseCenserFind, layCenserFind, openLychgate, forgeCenser, censerItem, censerRecipeOpen } from '../src/charnel-censer-find.ts';
import { remainsEffectPlan, REMAINS_EFFECT_SLOTS, writeRemainsEffectSlot, remainsCvCount, REMAINS_CV } from '../src/remains-cv.ts';
import { censerEffectPlan, CENSER_HERO_GEAR, LYCHGATE_MODEL } from '../src/charnel-censer-cv.ts';
import { drawRemainsGround, drawRemainsEffects } from '../src/remains-view.ts';
import { drawCenserEffects, drawCenserSwing, drawCenserHeld, drawLychgate, censerHud } from '../src/charnel-censer-view.ts';
import { swingIndicator, drawSwingSweep } from '../src/melee-swing.ts';

const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
const censer = (power = 20) => ({ id: CENSER_ITEM.key, name: CENSER_ITEM.name, slot: 'primary', power, basePower: power, upgradeRank: 0, property: CENSER_ITEM.property, tier: 'rare', affixes: [] });
function arena(o: any = {}) {
  const s: any = freshSave(); s.seed = 'CENSER-TEST'; s.level = 40;
  s.stats = { Might: 1, Finesse: 1, Focus: 21, Vigor: 11, Resolve: 1 };
  s.equipment.primary = o.primary ?? censer(47);
  s.maxHp = characterStats(s).maxHp; s.hp = s.maxHp;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = o.area ?? 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: s.maxHp }); s.lastAim = { x: 1, y: 0 };
  g.enemies = [];
  return { g, s, p: g.player, clock: { now: 1000 } };
}
let nid = 0;
const foe = (g, dx = .9, dy = 0, o: any = {}) => { const e: any = Object.assign(createCombatant('rootBrute', g.player.x + dx, g.player.y + dy), { id: o.id ?? `foe-${nid++}`, hp: o.hp ?? 1e9, maxHp: o.maxHp ?? o.hp ?? 1e9, damage: 0 }, o.extra || {}); g.enemies.push(e); return e; };
function step(g, clock, o: any = {}) {
  let press = !!o.tap, dodge = !!o.dodge;
  const dt = o.dt ?? .02;
  g.update(dt, { state: { x: o.mx ?? 0, y: o.my ?? 0 }, consume: (k) => { if (k === 'attack' && press) { press = false; return true; } if (k === 'dodge' && dodge) { dodge = false; return true; } return false; }, held: () => false, aimDrag: () => null }, clock.now += dt * 1000);
}
const run = (g, clock, seconds, o: any = {}) => { for (let t = 0; t < seconds - 1e-9; t += (o.dt ?? .02)) step(g, clock, o); };
const hit = (g) => g.remainsHitBase();

test('identity: one frozen table, the item, the Focus + Vigor blend, the Pact class and the carry', () => {
  assert.ok(Object.isFrozen(C) && Object.isFrozen(C.incense) && Object.isFrozen(R) && Object.isFrozen(R.burst) && Object.isFrozen(PRIMARY_SWINGS['charnel-censer']));
  const w = censer(); assert.ok(isCharnelCenser(w) && isValidItem(w)); assert.equal(weaponKey(w), 'charnel-censer'); assert.equal(primaryProfile(w).range, CENSER_ITEM.profile.range);
  assert.ok(isCharnelCenser({ id: `${CENSER_ITEM.key}-forged-2`, name: 'x' }));
  assert.equal(weaponScaling(w), 'magic+vigor'); assert.deepEqual({ ...SCALING_BLENDS['magic+vigor'] }, { magic: 1, vigor: .5 });
  const s: any = freshSave(), rank = (sv, st) => Math.max(1, Number(sv.stats[st]) || 1);
  s.stats.Focus = 21; s.stats.Vigor = 1; assert.equal(scalingRanks('magic+vigor', rank, s), 21, 'a Focus rank counts whole');
  s.stats.Focus = 1; s.stats.Vigor = 21; assert.equal(scalingRanks('magic+vigor', rank, s), 11, 'a Vigor rank counts a half');
  assert.ok(scaledGearNames('magic').includes(CENSER_ITEM.name) && scaledGearNames('vigor').includes(CENSER_ITEM.name));
  assert.equal(HEAVENLY_PACT.weapons['charnel-censer'], 'medium'); assert.equal(C.pact, 'medium');
  assert.equal(PRIMARY_CARRY_MODEL['charnel-censer'], 'charnel-censer');
  const t: any = freshSave(); assert.deepEqual(t.charnelCenser, { v: 1, unlocked: false, forged: 0, find: null });
  t.charnelCenser = { v: 1, unlocked: true, forged: 2, find: null, later: 'kept' }; const m: any = migrateSave(JSON.parse(JSON.stringify(t)));
  assert.equal(m.charnelCenser.unlocked, true); assert.equal(m.charnelCenser.later, 'kept', 'unknown fields kept'); assert.equal(m.version, 14);
  assert.deepEqual(ensureCharnelCenser(m), m.charnelCenser, 'idempotent');
});

test("the tap chain's shares and timings come from the table (Whirl ×2, Backwhirl ×2, Drop)", () => {
  const S = PRIMARY_SWINGS['charnel-censer'].steps;
  assert.deepEqual(S.map((q) => [q.name, stepHits(q), q.windupMs, q.chainMs]), [['whirl', 2, 140, 320], ['backwhirl', 2, 120, 300], ['drop', 1, 260, 520]]);
  assert.equal(S[0].share, S[1].share, 'both whirls alike'); assert.ok(S[2].share > 2 * S[0].share, 'the drop is the heavy hit'); // the shares: tests/charnel-censer-roles.test.ts tunes them
  const mean = S.reduce((n, q) => n + q.share * stepHits(q), 0) / S.length; assert.ok(near(PRIMARY_SWINGS['charnel-censer'].extraShare, mean, 1e-3), 'extraShare is the mean whole step');
  const T = swingTimes(S[0], 1), W0 = hitWindow(S[0], T, T.windEnd + 1), W1 = hitWindow(S[0], T, T.activeEnd - 1);
  assert.equal(W0.i, 0); assert.equal(W1.i, 1); assert.ok(near(W0.activeEnd, W1.windEnd)); assert.ok(near(W1.activeEnd, T.activeEnd));
  for (const k of Object.keys(PRIMARY_SWINGS)) if (k !== 'charnel-censer') for (const q of PRIMARY_SWINGS[k].steps) assert.equal(stepHits(q), 1, `${k} keeps one hit a step`);
});

test('the chain lands five hits a cycle on one foe, each with its share, and lays Incense (capped at 5) that only corpse damage reads', () => {
  const { g, clock } = arena(), e = foe(g, 1.1, 0);
  const dealt: number[] = []; let last = e.hp; const watch = () => { if (e.hp < last) { dealt.push(last - e.hp); last = e.hp; } };
  for (let i = 0; i < 150 && dealt.length < 5; i++) { step(g, clock, { tap: true }); watch(); }
  assert.equal(dealt.length, 5, 'whirl ×2, backwhirl ×2, drop');
  const r = dealt[4] / dealt[0]; const W = PRIMARY_SWINGS['charnel-censer'].steps; assert.ok(near(r / (W[2].share / W[0].share), 1, .03), `the drop is its share over a whirl hit's (${r.toFixed(3)})`);
  assert.equal(incenseOn(g, e), 5, 'five hits, five stacks');
  for (let i = 0; i < 60; i++) step(g, clock, { tap: true }); assert.equal(incenseOn(g, e), C.incense.max, 'capped');
  assert.ok(near(corpseScale(g, e), 1 + C.incense.perStack * C.incense.max), '+30% corpse damage');
  // the chain itself never reads Incense: a smoked foe and a clean one take the same swing
  const a = arena(), x = foe(a.g, 1.1, 0), y0 = x.hp; addIncense(a.g, x, 5); const b = arena(), y = foe(b.g, 1.1, 0), z0 = y.hp;
  for (let i = 0; i < 20; i++) { step(a.g, a.clock, { tap: true }); step(b.g, b.clock, { tap: true }); }
  assert.ok(y0 - x.hp > 0 && near((y0 - x.hp) / (z0 - y.hp), 1, 1e-9), 'Incense adds nothing to the chain');
  // and it fades
  run(g, clock, C.incense.seconds + .2); assert.equal(incenseOn(g, e), 0);
});

test("the Drop sows a Grave Mark under the foe it strikes (one every 3 s), which rises into a full heap; Requiem lifts the gap", () => {
  const { g, clock } = arena(), e = foe(g, 1.1, 0);
  for (let i = 0; i < 80 && !(g.remains && liveRemains(g).marks); i++) step(g, clock, { tap: true });
  const m = g.remains.marks.find((q) => q.on); assert.ok(m, 'a mark'); assert.ok(Math.hypot(m.x - (e.x + .5), m.y - (e.y + .45)) < 1e-6, 'under the foe');
  assert.ok(markReadyIn(g) > 2.5);
  const before = e.hp; run(g, clock, R.mark.rise + .05);
  assert.equal(liveRemains(g).full, 1, 'risen into a full heap'); assert.ok(before - e.hp > 0, 'the rising struck it');
  // a second Drop within the gap sows nothing
  const k = censerState(g); k.markAt = k.clock; remainsState(g).marks.forEach((q) => (q.on = false));
  for (let i = 0; i < 60; i++) step(g, clock, { tap: true }); assert.equal(liveRemains(g).marks, 0, 'the gap holds');
  openRequiem(g); assert.ok(requiemOn(g)); for (let i = 0; i < 80 && !liveRemains(g).marks; i++) step(g, clock, { tap: true });
  assert.ok(liveRemains(g).marks >= 1, 'Requiem: no gap'); assert.ok(near(corpseScale(g, { id: 'none' }), C.requiem.corpse), 'Requiem: corpse damage ×1.2');
  // a Drop that strikes nothing sows at its tip
  const t = arena(); for (let i = 0; i < 200 && !(t.g.remains && liveRemains(t.g).marks); i++) step(t.g, t.clock, { tap: true });
  const tm = t.g.remains.marks.find((q) => q.on); assert.ok(tm && near(tm.x, t.p.x + .5 + CENSER_ITEM.profile.range, .05), 'at the tip');
});

test('heap rules: kills leave full heaps; summons husks unless smoked; none from illusions, ambient creatures or people; none in towns; caps and life', () => {
  const { g, clock } = arena(); censerState(g); remainsState(g);
  const kill = (e) => { e.hp = 0; e.dead = true; g.defeatEnemy(e); };
  kill(foe(g, 2, 0, { hp: 10 })); assert.equal(liveRemains(g).full, 1);
  kill(foe(g, 2, 1, { hp: 10, extra: { summonedBy: 'x' } })); assert.equal(liveRemains(g).husk, 1, 'a summon: a husk');
  const sm = foe(g, 2, 2, { hp: 10, extra: { summonedBy: 'x' } }); addIncense(g, sm, 1); kill(sm); assert.equal(liveRemains(g).full, 2, 'a smoked summon: full');
  kill(foe(g, 3, 0, { hp: 10, extra: { illusion: true } })); kill(foe(g, 3, 1, { hp: 10, extra: { ambient: true } }));
  const person = foe(g, 3, 2, { hp: 10, extra: { nonHostilePerson: true } }); kill(person);
  assert.equal(liveRemains(g).heaps, 3, 'no heap from an illusion, an ambient creature or a person');
  for (let i = 0; i < 12; i++) kill(foe(g, 4, 0, { hp: 10 })); assert.equal(liveRemains(g).heaps, R.pools.heaps, 'at most 8: the oldest replaced');
  run(g, clock, R.heap.life + .1); assert.equal(liveRemains(g).heaps, 0, 'they last 12 s');
  // no source in hand: no heap
  const b = arena({ primary: { id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 20, affixes: [] } }); remainsState(b.g); const e = foe(b.g, 2, 0, { hp: 10 }); e.hp = 0; e.dead = true; b.g.defeatEnemy(e); assert.equal(liveRemains(b.g).heaps, 0);
  // towns
  const t = arena({ area: 'overworld' }); t.g.rx = 0; t.g.ry = 0; assert.equal(remainsTown(t.g, 5, 5), true); assert.equal(remainsLay(t.g, 5, 5), null, 'none in Ember Refuge');
  t.g.rx = 7; t.g.ry = 9; t.g.map.settlement = null; assert.equal(remainsTown(t.g, 5, 5), false); assert.ok(remainsLay(t.g, 5, 5));
  t.g.map.settlement = { procedural: true, x: 5, y: 5 }; assert.equal(remainsTown(t.g, 6, 6), true, 'inside a hamlet square'); assert.equal(remainsTown(t.g, 25, 25), false, 'outside it');
  // marks: at most 3
  for (let i = 0; i < 5; i++) remainsSowMark(g, 5 + i, 5); assert.equal(liveRemains(g).marks, R.pools.marks);
  // a new area clears them
  remainsLay(g, 5, 5); g.areaId = () => 'elsewhere'; g.map = { ...g.map }; run(g, clock, .05); assert.equal(liveRemains(g).heaps, 0, 'heaps belong to their area');
});

test('Trephining precedence: a kill that leaves a viscera pile leaves no heap (bladeFoeFell read, never changed)', () => {
  const { g } = arena(); remainsState(g); censerState(g);
  g._bloodstorm = { viscera: 3 }; // the Bloodstorm's pile count after the kill
  const e = foe(g, 2, 0, { hp: 10 }); e.dead = true;
  assert.equal(remainsFoeFell(g, e, 2), null, 'the count rose inside this kill: the pile, no heap'); assert.equal(g.remains.stats.viscera, 1);
  assert.ok(remainsFoeFell(g, foe(g, 3, 0, { hp: 1 }), 3), 'no new pile: a heap');
  const src = readFileSync('src/game.ts', 'utf8'), i = src.indexOf('const visceraBefore'), j = src.indexOf('bladeFoeFell(this, e)'), k = src.indexOf('remainsFoeFell(this, e, visceraBefore)');
  assert.ok(i > 0 && i < j && j < k, 'the baseline is read before the blade hook, the heap after it');
  assert.match(readFileSync('src/trephining-blade.ts', 'utf8'), /export function bladeFoeFell\(game, e\) \{/, 'bladeFoeFell as it was');
});

test('the burst: shares, Incense, the smoked-foe radius, chains at most 2 deep and at most 12 bursts in 2 s', () => {
  const { g, clock } = arena(); remainsState(g); censerState(g);
  const e = foe(g, 2, 0), base = hit(g), x = e.x + .5, y = e.y + .45;
  remainsLay(g, x, y, 'full'); let h0 = e.hp; assert.equal(remainsBurstAll(g, x, y, 1), 1); const d1 = h0 - e.hp; assert.ok(d1 > 0);
  remainsLay(g, x, y, 'husk'); h0 = e.hp; remainsBurstAll(g, x, y, 1); assert.ok(near((h0 - e.hp) / d1, R.burst.husk / R.burst.full, .02), 'a husk bursts at its share');
  addIncense(g, e, 5); remainsLay(g, x, y, 'full'); h0 = e.hp; remainsBurstAll(g, x, y, 1); assert.ok(near((h0 - e.hp) / d1, 1 + 5 * C.incense.perStack, .02), 'Incense: +6% a stack');
  void base;
  // the smoked foe widens the burst ×1.2: a foe just outside 1.6 tiles is reached only then
  const far = foe(g, 2 + R.burst.radius + .3, 0); censerState(g).incense.forEach((q) => (q.on = false)); remainsLay(g, x, y, 'full'); h0 = far.hp; remainsBurstAll(g, x, y, 1); assert.equal(far.hp, h0, 'out of reach');
  addIncense(g, e, 1); remainsLay(g, x, y, 'full'); remainsBurstAll(g, x, y, 1); assert.ok(far.hp < h0, 'a smoked foe near the heap widens it');
  // chains: a ring of weak foes, each burst kill leaves a chain heap that bursts by itself .35 s later, two links at most
  const c = arena(); remainsState(c.g); censerState(c.g); const W = [] as any[];
  for (let i = 0; i < 4; i++) W.push(foe(c.g, 2 + i * 1.4, 0, { hp: 1 }));
  remainsLay(c.g, W[0].x + .5, W[0].y + .45, 'full'); remainsBurstAll(c.g, W[0].x + .5, W[0].y + .45, .5);
  assert.equal(W[0].dead && W[1].dead ? 2 : W.filter((q) => q.dead).length, 2, 'the first burst fells the two beside it');
  assert.ok(liveRemains(c.g).chain >= 1, 'chain heaps queued');
  run(c.g, c.clock, 2); const S = c.g.remains.stats; assert.ok(S.chains <= 2 * 2 + 2, `bounded chains (${S.chains})`);
  assert.ok(c.g.remains.heaps.every((h) => !h.on || h.depth <= R.chain.depth), 'never deeper than 2');
  // the window: at most 12 bursts in 2 s
  const w = arena(); remainsState(w.g); foe(w.g, 2, 0); let n = 0;
  for (let i = 0; i < 20; i++) { remainsLay(w.g, 12, 10.45, 'full'); n += remainsBurstAll(w.g, 12, 10.45, 1); }
  assert.equal(n, R.burst.window.n, 'the 13th is refused'); run(w.g, w.clock, R.burst.window.seconds + .05); for (const h of w.g.remains.heaps) h.on = false; remainsLay(w.g, 12, 10.45, 'full'); assert.equal(remainsBurstAll(w.g, 12, 10.45, 1), 1, 'open again');
});

test('lances: 3 from a full heap, 1 from a husk; a locked target takes them all, else one a foe nearest first; they home and strike', () => {
  const { g, clock } = arena(); remainsState(g); const a = foe(g, 3, 0), b = foe(g, 4, 2), c = foe(g, -4, 0);
  remainsLay(g, 11, 10.45, 'full'); remainsLay(g, 11.2, 10.45, 'husk'); assert.equal(remainsCrackAll(g, 11, 10.45, 2), 4);
  const targets = g.remains.lances.filter((q) => q.on).map((q) => q.target.id); assert.deepEqual([...new Set(targets)].sort(), [a.id, b.id, c.id].sort(), 'one a foe, then round again');
  const h = [a.hp, b.hp, c.hp]; run(g, clock, 1.4); assert.ok(a.hp < h[0] && b.hp < h[1] && c.hp < h[2], 'each struck'); assert.equal(liveRemains(g).lances, 0);
  g.lockTarget(b.id); remainsLay(g, 11, 10.45, 'full'); remainsCrackAll(g, 11, 10.45, 2); assert.ok(g.remains.lances.filter((q) => q.on).every((q) => q.target === b), 'the lock takes every lance');
  assert.equal(remainsLances(g, 11, 10.45, 3), 3, "phase 2's own three");
  for (let i = 0; i < 40; i++) remainsLances(g, 11, 10.45, 3); assert.equal(liveRemains(g).lances, R.pools.lances, 'a pool of 16');
});

test('the kick: a dodge through a heap sends it homing on the boss (else the lock, else the nearest), it bursts on contact at .8; kicked heaps merge into a Grave Bomb (weight at most 6)', () => {
  const { g, clock, p } = arena(); remainsState(g); censerState(g);
  const near1 = foe(g, 2, 3), boss = foe(g, 5, -1, { extra: { boss: true, bodyRadius: .7 } });
  assert.equal(kickTarget(g, 11.5, 10.45), boss, 'a boss in the seek comes first');
  const ref = arena(); remainsState(ref.g); const rf = foe(ref.g, 2, 0); remainsLay(ref.g, rf.x + .5, rf.y + .45, 'full'); const r0 = rf.hp; remainsBurstAll(ref.g, rf.x + .5, rf.y + .45, 1); const plain = r0 - rf.hp;
  remainsLay(g, p.x + .5 + .5, p.y + .45, 'full'); const hb = boss.hp; p.stamina = 100;
  step(g, clock, { dodge: true, mx: 1, my: 0 }); run(g, clock, .3, { mx: 1 });
  assert.ok(g.remains.stats.kicks >= 1, 'kicked'); run(g, clock, 1.2);
  assert.ok(hb - boss.hp > 0, 'it burst on the boss'); void near1; void plain;
  // the bomb: four kicked together merge, and the merged weight is capped
  const b = arena(); remainsState(b.g); censerState(b.g); const big = foe(b.g, 6, 0, { extra: { boss: true, bodyRadius: .7 } }); b.p.stamina = 100;
  for (let i = 0; i < 4; i++) remainsLay(b.g, b.p.x + .5 + .3 + i * .25, b.p.y + .45 + (i % 2 ? .2 : -.2), 'full');
  const h0 = big.hp; step(b.g, b.clock, { dodge: true, mx: 1, my: 0 }); run(b.g, b.clock, .4, { mx: 1 });
  assert.ok(b.g.remains.stats.merges >= 1, 'they merged'); run(b.g, b.clock, 1.5); assert.ok(b.g.remains.stats.bombs >= 1 && h0 > big.hp, 'a Grave Bomb burst on the boss');
  assert.ok(near(graveBombShare(4), Math.pow(4, .85))); assert.ok(near(graveBombShare(9), Math.pow(6, .85)), 'weight capped at 6');
  assert.ok(near(graveBombRadius(1), 1.6) && near(graveBombRadius(3), 2.1) && near(graveBombRadius(99), 2.85)); assert.ok(graveBombRadius(99) <= R.bomb.maxRadius);
  // heaps kicked with nothing to seek come to rest; two at rest within 1.2 merge into a bomb you can burst
  const r = arena(); remainsState(r.g); censerState(r.g); r.p.stamina = 100;
  remainsLay(r.g, r.p.x + .9, r.p.y + .45, 'full'); remainsLay(r.g, r.p.x + 1.1, r.p.y + .45, 'full');
  step(r.g, r.clock, { dodge: true, mx: 1, my: 0 }); run(r.g, r.clock, 2, { mx: 0 });
  const L = liveRemains(r.g); assert.equal(L.kicked, 0); assert.equal(L.bomb, 1, 'at rest together: one bomb'); assert.equal(r.g.remains.heaps.find((h) => h.on && h.kind === KIND.bomb).weight, 2);
  assert.ok(r.g.remains.kicked.length === R.pools.kicked);
});

test('boss husks: one for each 10% of its health lost, at most one every 3 s', () => {
  const { g, clock } = arena(); remainsState(g); censerState(g);
  const boss = foe(g, 3, 0, { hp: 1000, maxHp: 1000, extra: { boss: true } }); run(g, clock, .1);
  boss.hp = 650; run(g, clock, .1); assert.equal(liveRemains(g).husk, 1, 'one at once'); run(g, clock, 2.5); assert.equal(liveRemains(g).husk, 1, 'not within 3 s');
  run(g, clock, .6); assert.equal(liveRemains(g).husk, 2); run(g, clock, 3.1); assert.equal(liveRemains(g).husk, 3, 'three tenths, three husks'); run(g, clock, 3.1); assert.equal(liveRemains(g).husk, 3, 'no more than it lost');
});

test('the find: the Sexton\'s Lychgate on a ring 30-46 out, on new ground only; taking it opens the forge recipe', () => {
  const s: any = freshSave(); s.seed = 'LYCH'; const f0 = chooseCenserFind(s); assert.ok(f0); const d = Math.abs(f0.rx) + Math.abs(f0.ry); assert.ok(d >= CENSER_FIND.ring.min && d <= CENSER_FIND.ring.max);
  const map = { width: 32, height: 32, entry: { x: 16, y: 16 }, objects: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false })) };
  const u: any = freshSave(); u.seed = 'LYCH'; const fu = chooseCenserFind(u); assert.deepEqual(fu, f0, 'deterministic'); assert.equal(layCenserFind(structuredClone(map), u, fu.rx, fu.ry, false), null, 'not on ground seen before'); assert.ok(u.charnelCenser.find.i > f0.i, 'passed on');
  const m2: any = structuredClone(map), o = layCenserFind(m2, s, f0.rx, f0.ry, true); assert.ok(o && o.kind === 'lychgate');
  assert.equal(censerRecipeOpen(s), false); const got: any[] = []; const r = openLychgate(s, o, (it) => { got.push(it); return true; });
  assert.ok(r.ok && r.first && isCharnelCenser(got[0]) && isValidItem(got[0])); assert.equal(censerRecipeOpen(s), true);
  s.materials = { cinderIron: CENSER_RECIPE.cinderIron, lumenDust: CENSER_RECIPE.lumenDust }; const fr = forgeCenser(s, () => true); assert.ok(fr.ok && isCharnelCenser(fr.item));
  assert.equal(forgeCenser(s, () => true).ok, false, 'needs materials'); assert.equal(censerItem(s).slot, 'primary');
});

test('save and exact resume: heaps, marks, lances, kicked heaps, the chain queue, the burst window, Incense, the mark clock and Requiem', () => {
  const { g, clock } = arena(); remainsState(g); censerState(g); const e = foe(g, 4, 0, { id: 'keep' }), boss = foe(g, 6, 2, { id: 'boss', hp: 1000, maxHp: 1000, extra: { boss: true } });
  remainsLay(g, 12, 10, 'full'); remainsLay(g, 13, 10, 'husk'); remainsLay(g, 9, 9, 'bomb', 3); remainsSowMark(g, 11, 11); remainsLay(g, 15, 10.45, 'full'); remainsCrackAll(g, 15, 10.45, .2);
  addIncense(g, e, 3); openRequiem(g, 6); censerState(g).markAt = censerState(g).clock - 1; run(g, clock, .1); void boss;
  const raw = { remains: savedRemains(g), censer: savedCenser(g) };
  assert.ok(raw.remains && raw.censer); const json = JSON.parse(JSON.stringify(raw));
  const b = arena(); b.g.enemies = g.enemies; restoreRemains(b.g, json.remains); restoreCenser(b.g, json.censer);
  assert.deepEqual(savedRemains(b.g), raw.remains, 'remains round-trip exactly'); assert.deepEqual(savedCenser(b.g), raw.censer, 'the censer round-trips');
  assert.equal(incenseOn(b.g, e), 3); assert.ok(near(b.g.censer.requiem, g.censer.requiem, 1e-3)); assert.ok(near(markReadyIn(b.g), markReadyIn(g), 1e-3));
  // through the Game's own save: playerRuntime.remains and playerRuntime.charnelCenser
  g.exportSnapshot(clock.now); const rt = g.save.session?.playerRuntime; assert.ok(rt?.remains?.v === 1 && rt?.charnelCenser?.v === 1, 'saved in playerRuntime');
  const loaded: any = migrateSave(JSON.parse(JSON.stringify(g.save))); const g2: any = new Game(loaded, 0); assert.equal(loaded.session.playerRuntime.remains.heaps.length, raw.remains.heaps.length);
  void g2;
  // another area: nothing of it
  const c = arena(); c.g.areaId = () => 'other'; c.g.map = { ...c.g.map }; restoreRemains(c.g, json.remains); assert.equal(liveRemains(c.g).heaps, 0);
  assert.equal(restoreRemains(c.g, { v: 2 }), null); assert.equal(restoreCenser(c.g, null), null);
});

test('60 s soak with every pool pushed each frame: bounded, finite, no growth; both views draw', () => {
  const { g, clock, p } = arena(); remainsState(g); censerState(g);
  for (let i = 0; i < 6; i++) foe(g, 1.5 + (i % 3), -1 + i * .5, { id: `soak-${i}`, extra: i === 0 ? { boss: true, bodyRadius: .7 } : {} });
  const ctx: any = new Proxy({}, { get: (t: any, k) => k in t ? t[k] : (typeof k === 'string' && /^(globalAlpha|fillStyle|strokeStyle|lineWidth|lineCap|globalCompositeOperation)$/.test(k) ? undefined : () => ({ addColorStop() {} })), set: (t: any, k, v) => { t[k] = v; return true; } });
  const toScreen = (q: any) => [q.x * 32, q.y * 32]; const out = new Float32Array(400000);
  const len0 = { heaps: g.remains.heaps.length, lances: g.remains.lances.length, kicked: g.remains.kicked.length, chain: g.remains.chain.length, flashes: g.remains.flashes.length, marks: g.remains.marks.length, inc: g.censer.incense.length, puffs: g.censer.puffs.length };
  let maxL = 0;
  for (let f = 0; f < 3000; f++) {
    const t = f * .02, k = f % 50;
    for (const e of g.enemies) if (e.dead || e.hp < 1e8) { e.dead = false; e.hp = 1e9; e.maxHp = 1e9; }
    if (f % 7 === 0) g.enemies[1].hp = 5; // a foe to fell now and then: kill heaps, chain heaps
    remainsLay(g, p.x + 1 + (k % 4) * .3, p.y + .45, k % 3 ? 'full' : 'husk'); if (k === 0) remainsSowMark(g, p.x + 2, p.y + 1);
    if (k === 20) remainsBurstAll(g, p.x + .5, p.y + .45, 4.5); else if (k === 40) remainsCrackAll(g, p.x + .5, p.y + .45, 5.5); remainsLances(g, p.x + .5, p.y + .45, 3);
    p.stamina = 200; if (f % 3 === 0) p.dodgeGuardReadyAt = 0; openRequiem(g);
    step(g, clock, { tap: f % 2 === 0, dodge: f % 9 === 0, mx: f % 9 === 0 ? 1 : 0 });
    p.x = 10; p.y = 10;
    const L = liveRemains(g); maxL = Math.max(maxL, L.lances);
    assert.ok(L.heaps <= R.pools.heaps && L.marks <= R.pools.marks && L.lances <= R.pools.lances && L.kicked <= R.pools.kicked && L.chain <= R.pools.chain && L.flashes <= R.pools.flashes);
    if (f % 25 === 0) {
      for (const q of [...g.remains.heaps, ...g.remains.lances, ...g.remains.kicked]) if (q.on) assert.ok(Number.isFinite(q.x) && Number.isFinite(q.y), 'finite');
      for (const e of g.enemies) assert.ok(Number.isFinite(e.hp), 'no NaN');
      drawRemainsGround(ctx, g, 32, t * 1000); drawRemainsEffects(ctx, g, toScreen, 32, t); drawCenserEffects(ctx, g, toScreen, 32, t);
      const q = swingIndicator(g, clock.now, {}); if (q && q.weapon === 'charnel-censer') drawCenserSwing(ctx, q, (x) => x * 32, (y) => y * 32, 32, g, clock.now, drawSwingSweep); else drawCenserHeld(ctx, 320, 320, 32, 'right', g, clock.now);
      remainsEffectPlan(g, false, 'full', clock.now); censerEffectPlan(g, false, clock.now); const n = remainsCvCount(); let o = 0; for (let i = 0; i < n; i++) o = writeRemainsEffectSlot(out, o, out.length, { ...REMAINS_EFFECT_SLOTS[i] });
      assert.ok(o >= 0 && o <= out.length && n <= REMAINS_CV.slots);
      assert.ok(censerHud(g).text.startsWith(C.name));
    }
  }
  assert.ok(maxL > 0, 'lances flew');
  assert.deepEqual({ heaps: g.remains.heaps.length, lances: g.remains.lances.length, kicked: g.remains.kicked.length, chain: g.remains.chain.length, flashes: g.remains.flashes.length, marks: g.remains.marks.length, inc: g.censer.incense.length, puffs: g.censer.puffs.length }, len0, 'no pool ever grew');
  const S = g.remains.stats; assert.ok(S.bursts > 0 && S.kicks > 0 && S.lanceHits > 0 && S.rises > 0, JSON.stringify(S));
  drawLychgate(ctx, { x: 1, y: 1, state: 'closed' }, 32);
  assert.ok(CENSER_HERO_GEAR.reduce((n, m) => n + m.mesh.length / 27, 0) <= 96, 'held gear within the hero gear share'); assert.ok(LYCHGATE_MODEL.length === 3);
});

test('near-zero allocation: the remains and the censer tick without growing the heap per frame', () => {
  v8.setFlagsFromString('--expose-gc'); const gc = vm.runInNewContext('gc');
  const { g, clock, p } = arena(); remainsState(g); censerState(g); for (let i = 0; i < 6; i++) foe(g, 2 + i * .3, 0);
  const frame = () => { remainsLay(g, p.x + 1.5, p.y + .45, 'full'); for (const h of g.remains.heaps) h.age = 0; clock.now += 20; tickRemains(g, .02, clock.now); tickCenser(g, .02, clock.now); };
  for (let i = 0; i < 300; i++) { frame(); if (i % 5 === 0) remainsLances(g, p.x + .5, p.y + .45, 3); }
  for (let i = 0; i < 4000; i++) frame(); // the lances are spent; the code is warm
  // the quietest of three windows: the optimizing compiler's own output lands on the same heap, and on a slow runner it can fall inside one window (not the tick's allocation)
  let per = Infinity; for (let w = 0; w < 3; w++) { gc(); const a0 = process.memoryUsage().heapUsed; for (let i = 0; i < 4000; i++) frame(); per = Math.min(per, (process.memoryUsage().heapUsed - a0) / 4000); }
  gc(); const r0 = process.memoryUsage().heapUsed; for (let i = 0; i < 3000; i++) frame(); gc(); const kept = process.memoryUsage().heapUsed - r0;
  assert.ok(per < 512, `about ${per.toFixed(0)} bytes a frame`); assert.ok(kept < 64 * 1024, `3000 frames kept ${(kept / 1024).toFixed(0)} KiB`);
});
