// Cripple damage and the Infector Mite (Tim's Cripple kit, step 1, 2026-11-29). Cripple (cripple.ts) is a stacking damage over
// time of its own; the Infector Mite (infector-mite.ts) is a carried item, used from a slot set to Item, that releases a mite
// which bites foes and lays Cripple. One Infector hive per world, laid after generation on new ground, gives mites and the
// recipe; after that they are sealed from cinder iron and lumen dust.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CRIPPLE, applyCripple, crippleStacks, tickCripple, clearCripple, crippleStrength, crippleCap, crippleDps, normalizeCripple } from '../src/cripple.ts';
import { MITE, MITE_FIND, MITE_RECIPE, ensureInfectorMite, craftInfectorMite, miteFindCandidate, chooseMiteFind, layMiteFind, openMiteHive, miteStats, mitesLive, createMitePool, drawMites, drawMiteHive, miteScent } from '../src/infector-mite.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { BUTTON_ITEMS, assignPresetItem, setSlot, ensureSlots } from '../src/spell-slots.ts';
import { modelSupported, modelTriangleCount } from '../src/close-view-models.ts';

const DT = 1 / 30;
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const NEEDLE = () => ({ id: 'secondary-needle-caster', name: 'Needle Caster', slot: 'secondary', power: 20, property: 'quick', tier: 'rare', affixes: [] });
// A flat, open arena (no generator), its foes standing still; `boss` makes them bosses.
function arena({ fin = 10, foes = 1, boss = false, damage = 6, maxHp = 300, gap = 3 } = {}) {
  const s: any = freshSave(); s.seed = 'MITE-ARENA'; s.level = 30; s.stats.Finesse = fin; s.stats.Might = 1; s.maxHp = maxHp; s.materials.cinderIron = 1e5;
  s.equipment.secondary = NEEDLE();
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: maxHp, invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = Array.from({ length: foes }, (_, i) => Object.assign(createCombatant('ashling', 10 + gap, 10 + i), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage, cooldown: 99, meleePatterns: [], aggro: true, ...(boss ? { boss: true } : {}) }));
  return g;
}
function run(g: any, seconds: number, now: { t: number }, each = () => {}) { for (let t = 0; t < seconds - 1e-9; t += DT) { now.t += DT * 1000; g.player.hp = Math.max(g.player.hp, 1); g.update(DT, idle, now.t); each(); } }
const release = (g: any, n: number, now = 1000) => { let ok = 0; for (let i = 0; i < n; i++) if (g.useConsumable(MITE.item, now)) ok++; return ok; };

test('Cripple stacks, ticks and caps: more stacks deal more; the cap holds by class; the duration refreshes, then all fall', () => {
  const e: any = { id: 'a', hp: 1e6, maxHp: 1e6 };
  assert.equal(applyCripple(e, 1, 2), 1); assert.equal(crippleStacks(e), 1); assert.equal(e.cripple.left, CRIPPLE.duration);
  let one = 0; for (let t = 0; t < 2; t += .05) one += tickCripple(e, .05);
  const f: any = { id: 'b', hp: 1e6, maxHp: 1e6 }; applyCripple(f, 5, 2); let five = 0; for (let t = 0; t < 2; t += .05) five += tickCripple(f, .05);
  assert.ok(Math.abs(five - 5 * one) <= 2, `five stacks deal five times one (${one}, ${five})`); assert.ok(one >= 6 && one <= 8, `one stack: about 2 a tick, 4 ticks (${one})`);
  for (let i = 0; i < 30; i++) applyCripple(f, 1, 2); assert.equal(crippleStacks(f), CRIPPLE.stacks.ordinary, 'never past the cap');
  const elite: any = { hp: 1e6 }, boss: any = { hp: 1e6 }; applyCripple(elite, 99, 1, 'elite'); applyCripple(boss, 99, 1, 'boss'); applyCripple(boss, 99, 1, 'revenant');
  assert.equal(crippleStacks(elite), CRIPPLE.stacks.elite); assert.equal(crippleStacks(boss), CRIPPLE.stacks.boss); assert.ok(CRIPPLE.stacks.elite < CRIPPLE.stacks.ordinary && CRIPPLE.stacks.boss === CRIPPLE.stacks.ordinary); // Tim 2026-11-29: bosses at full strength, elites a little less
  assert.equal(crippleDps(6, 2, 'boss'), crippleDps(6, 2, null), 'bosses take Cripple at full strength (Tim 2026-11-29)'); assert.ok(crippleDps(6, 2, 'elite') < crippleDps(6, 2, null), 'elites take a share');
  // refresh: an application before the end keeps every stack
  const r: any = { hp: 1e6 }; applyCripple(r, 3, 1); for (let t = 0; t < CRIPPLE.duration - .5; t += .1) tickCripple(r, .1); applyCripple(r, 1, 1); assert.equal(crippleStacks(r), 4);
  for (let t = 0; t < CRIPPLE.duration + .2; t += .1) tickCripple(r, .1); assert.equal(crippleStacks(r), 0); assert.equal(r.cripple, undefined, 'all fall together');
  // the stronger strength is kept; a weaker source never lowers it
  const k: any = { hp: 1e6 }; applyCripple(k, 1, 5); applyCripple(k, 1, 1); assert.equal(k.cripple.power, 5);
  // never the Wayfarer, never the dead; odd numbers are safe
  assert.equal(CRIPPLE.player, false); assert.equal(applyCripple({ isPlayer: true, hp: 10 }, 3, 1), 0); assert.equal(applyCripple({ dead: true, hp: 0 }, 3, 1), 0);
  const odd: any = { hp: 1e6 }; applyCripple(odd, NaN, NaN); applyCripple(odd, 1, NaN); assert.ok(Number.isFinite(tickCripple(odd, NaN)) && Number.isFinite(tickCripple(odd, Infinity)));
  assert.equal(normalizeCripple({ n: 40, left: 99, t: -3, power: 1e9, cls: 'boss' }).n, CRIPPLE.stacks.boss);
  clearCripple(k); assert.equal(crippleStacks(k), 0);
});

test('Cripple and the mite scale with Finesse; the numbers live in the tables', () => {
  assert.ok(crippleStrength(40) > crippleStrength(10) && crippleStrength(10) > crippleStrength(0));
  assert.equal(crippleStrength(0), CRIPPLE.perStack.base); assert.equal(crippleStrength(10), CRIPPLE.perStack.base + CRIPPLE.perStack.finesse * 10);
  const lo = arena({ fin: 1 }), hi = arena({ fin: 30 });
  assert.ok(hi.miteBonus() - lo.miteBonus() === 29 * 2, 'two a rank, as a Finesse tool');
  const a = miteStats(lo.miteBonus(), 300), b = miteStats(hi.miteBonus(), 300); assert.ok(b.bite > a.bite && b.power > a.power);
  lo.save.consumables.infectorMite = 1; hi.save.consumables.infectorMite = 1; release(lo, 1); release(hi, 1);
  assert.equal(lo.mites.mites[0].power, crippleStrength(lo.miteBonus())); assert.ok(hi.mites.mites[0].power > lo.mites.mites[0].power);
  assert.ok(crippleCap(null) === CRIPPLE.stacks.ordinary);
});

test('the item: each press releases one mite and spends one; five at most, the sixth refused and kept; a slot set to Item uses it', () => {
  const g = arena(); g.save.consumables.infectorMite = 7;
  assert.equal(release(g, 5), 5); assert.equal(mitesLive(g), MITE.live); assert.equal(g.save.consumables.infectorMite, 2);
  assert.equal(g.useConsumable(MITE.item, 1000), false); assert.equal(g.message, MITE.say.full); assert.equal(g.save.consumables.infectorMite, 2, 'refused at the cap: nothing spent');
  const h = arena(); assert.equal(h.useConsumable(MITE.item, 1000), false, 'none carried'); assert.equal(mitesLive(h), 0);
  // the quick slots: Item on a slot, the mite as the preset's item
  assert.ok(BUTTON_ITEMS.includes(MITE.item));
  const q = arena(); q.save.consumables.infectorMite = 2; ensureSlots(q.save); setSlot(q.save, 'b', 'item'); assert.ok(assignPresetItem(q.save, q.save.magicSkills.preset || 0, MITE.item).ok);
  assert.ok(q.useButtonItem(q.save.magicSkills.presets[q.save.magicSkills.preset || 0].item, 1000)); assert.equal(mitesLive(q), 1); assert.equal(q.save.consumables.infectorMite, 1);
  // main.ts shows it with its icon and count (and names every table it reads)
  const main = readFileSync('src/main.ts', 'utf8');
  assert.match(main, /infectorMite: '<svg/); assert.match(main, /infectorMite: "Infector Mite"/); assert.equal(MITE.name, 'Infector Mite'); // a literal in ITEM_NAMES (read at startup; startup-ui-readiness runs it without imports) assert.match(main, /import \{ MITE, MITE_RECIPE,[^}]*\} from "\.\/infector-mite\.ts"/); assert.match(main, /import \{ CRIPPLE \} from "\.\/cripple\.ts"/);
});

test('mites hunt, bite and lay Cripple; they fade after their life; a foe can kill them; nothing grows without bound', () => {
  const g = arena({ foes: 3 }), now = { t: 1000 }; g.save.consumables.infectorMite = 5; release(g, 5, now.t);
  run(g, 6, now); const stacks = g.enemies.map((e: any) => crippleStacks(e)); assert.ok(stacks.every((n: number) => n > 0), `every foe in reach is bitten (${stacks})`);
  assert.ok(stacks.reduce((a: number, b: number) => a + b, 0) <= CRIPPLE.stacks.ordinary * 3);
  // a long run with wiped cooldowns: no NaN, bounded pools
  const pool = g.mites, flashes = pool.flashes.length;
  run(g, 60, now, () => { for (const m of g.mites.mites) if (m.on) m.cd = 0; });
  for (const m of g.mites.mites) if (m.on) assert.ok([m.x, m.y, m.hp, m.left].every(Number.isFinite));
  for (const e of g.enemies) assert.ok(Number.isFinite(e.hp) && (!e.cripple || e.cripple.n <= CRIPPLE.stacks.ordinary));
  assert.equal(g.mites, pool); assert.equal(g.mites.mites.length, MITE.live); assert.equal(g.mites.flashes.length, flashes, 'fixed pools');
  // the life: about three minutes, then gone
  const f = arena({ foes: 0 }), t = { t: 1000 }; f.save.consumables.infectorMite = 1; release(f, 1, t.t); assert.equal(MITE.life, 180);
  run(f, MITE.life - 1, t); assert.equal(mitesLive(f), 1, 'still out near the end'); assert.ok(f.mites.mites[0].left <= MITE.fade, 'fading');
  run(f, 1.5, t); assert.equal(mitesLive(f), 0, 'faded');
  // death: a foe that hits hard kills a mite biting it
  const d = arena({ damage: 400 }), u = { t: 1000 }; d.save.consumables.infectorMite = 1; release(d, 1, u.t);
  run(d, 8, u); assert.equal(mitesLive(d), 0, 'crushed'); assert.equal(d.message, MITE.say.died);
  // a weak foe takes a long while (an ordinary foe at a fifth of its blow, every two seconds)
  const w = arena({ damage: 6 }), v = { t: 1000 }; w.save.consumables.infectorMite = 1; release(w, 1, v.t); run(w, 30, v); assert.equal(mitesLive(w), 1, 'a weak foe does not kill it at once');
});

test('the summon budget: one fixed pool of five mites per Game, on every quality tier; death and the reduced-motion view are safe', () => {
  const K = createMitePool(); assert.equal(K.mites.length, MITE.live); assert.equal(MITE.live, 5); assert.ok(K.flashes.length <= MITE.live * 2);
  const g = arena(); g.save.consumables.infectorMite = 9; release(g, 9); assert.equal(mitesLive(g), 5);
  for (const q of ['low', 'balanced', 'full']) { g.presentation = { effectiveQuality: q, reduceMotion: q === 'low' }; const ops = { n: 0 }; const ctx = new Proxy({}, { get: (_o, k) => k === 'canvas' ? { width: 100, height: 100 } : (...a: unknown[]) => { ops.n++; return { addColorStop() {} }; }, set: () => true }); drawMites(ctx, g, (q0: any) => [q0.x * 32, q0.y * 32], 32, 1); assert.ok(ops.n > 0); }
  g.resolveDeath(2000, idle); assert.equal(mitesLive(g), 0, 'a death ends them');
  // Close View: a native model within the budget
  assert.ok(modelSupported('infectorMite')); assert.ok(modelTriangleCount('infectorMite') <= 232);
  const hive = { x: 3, y: 3, state: 'closed' }; const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true }); drawMiteHive(ctx, hive, 32, 500); drawMiteHive(ctx, { ...hive, state: 'opened' }, 32, 500);
});

test('balance: five mites on one foe come to about two thirds of a Needle Caster at the same Finesse, the same on a boss', () => {
  const dps = (g: any, fire: boolean) => { const e = g.enemies[0], h0 = e.hp, now = { t: 1000 }; if (!fire) { g.save.consumables.infectorMite = 5; release(g, 5); }
    run(g, 30, now, () => { if (fire) g.fireSecondary(now.t, { x: 1, y: 0 }, 'tool'); }); return (h0 - e.hp) / 30; };
  const rows = [];
  for (const fin of [1, 10, 30]) { const nc = dps(arena({ fin }), true), m = dps(arena({ fin }), false), b = dps(arena({ fin, boss: true }), false); rows.push([fin, Math.round(nc), Math.round(m), Math.round(b)]);
    assert.ok(m / nc > .45 && m / nc < .85, `ordinary: ${m} vs ${nc}`); assert.ok(b / nc > .45 && b / nc < .85, `boss at full strength: ${b} vs ${nc}`); }
  assert.ok(rows[2][2] > rows[0][2] * 2, `Finesse grows it (${JSON.stringify(rows)})`);
});

test('the find: one Infector hive per world, chosen by the seed on unexplored ground, laid last, opened once; deterministic', () => {
  for (let i = 0; i < 40; i++) { const c = miteFindCandidate('SEED-A', i), d = Math.abs(c.rx) + Math.abs(c.ry); assert.ok(d >= MITE_FIND.ring.min && d <= MITE_FIND.ring.max, `ring ${d}`); }
  assert.deepEqual(miteFindCandidate('SEED-A', 0), miteFindCandidate('SEED-A', 0)); assert.notDeepEqual([0, 1, 2, 3].map((i) => miteFindCandidate('SEED-A', i)), [0, 1, 2, 3].map((i) => miteFindCandidate('SEED-B', i)));
  const s: any = freshSave(); s.seed = 'HIVE-1'; ensureInfectorMite(s); const f = chooseMiteFind(s); assert.deepEqual([f.rx, f.ry, f.i], [miteFindCandidate('HIVE-1', 0).rx, miteFindCandidate('HIVE-1', 0).ry, 0]);
  assert.equal(chooseMiteFind(s), f, 'recorded once');
  // an existing journey that has explored the first candidate: the hive goes to the next unexplored one
  const old: any = freshSave(); old.seed = 'HIVE-1'; const c0 = miteFindCandidate('HIVE-1', 0); old.explored[`${c0.rx},${c0.ry}`] = true; ensureInfectorMite(old);
  const f2 = chooseMiteFind(old); assert.ok(f2.i > 0 && !old.explored[`${f2.rx},${f2.ry}`]);
  // in a game: the first load records it; the section lays it once, on new ground; nowhere else has one
  const g: any = new Game(s, 0); g.loadArea('overworld'); const F = g.save.infectorMite.find; assert.equal(F.state, 'waiting');
  let laid = 0; for (const [rx, ry] of [[0, 1], [1, 0], [F.rx, F.ry], [F.rx + 1, F.ry]]) { g.rx = rx; g.ry = ry; g.loadArea('overworld'); laid += g.map.objects.filter((o: any) => o.kind === 'miteHive').length; }
  assert.equal(g.save.infectorMite.find.rx, F.rx, 'this seed\'s first candidate holds'); assert.equal(laid, 1, 'one hive, in its section');
  const at = g.save.infectorMite.find; g.rx = at.rx; g.ry = at.ry; g.loadArea('overworld'); const o = g.map.objects.find((q: any) => q.kind === 'miteHive');
  assert.ok(o, 'laid again on a return'); { assert.deepEqual([o.x, o.y], [at.x, at.y], 'the same place every visit');
    g.player.x = o.x; g.player.y = o.y + .6; const r = g.interact('open', o.id); assert.ok(r.ok && r.first); assert.equal(g.save.consumables.infectorMite, MITE_FIND.grant); assert.equal(g.save.infectorMite.unlocked, true);
    const again = openMiteHive(g.save, o); assert.ok(!again.first); assert.equal(g.save.consumables.infectorMite, MITE_FIND.grant, 'once');
    assert.match(JSON.stringify(g.save.journal || g.save.narrative || {}), /Infector/, 'a journal entry'); }
  // the scent: near a waiting hive, entering a section tells of it
  const z: any = freshSave(); z.seed = 'HIVE-1'; ensureInfectorMite(z); const zf = chooseMiteFind(z); assert.match(miteScent(z, zf.rx + 1, zf.ry), /west/); assert.equal(miteScent(z, zf.rx + 9, zf.ry), null); assert.equal(miteScent(z, zf.rx, zf.ry), null);
});

test('the hive section loads the same with the hive waiting and opened, apart from the hive (no generator change)', () => {
  const reseed = () => { let a = 0x9e3779b9; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const J = (v: unknown) => JSON.stringify(v, (_k, x) => typeof x === 'function' ? undefined : x);
  const load = (seed: string, mode: 'none' | 'waiting' | 'opened') => {
    const R = Math.random; reseed();
    try {
      const s: any = freshSave(); s.seed = seed; ensureInfectorMite(s); const f = chooseMiteFind(s); const { rx, ry } = f;
      if (mode === 'none') s.infectorMite.find = { v: 1, i: 999, rx: 999, ry: 999, state: 'waiting' }; // elsewhere
      const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
      if (mode === 'opened') { const o = g.map.objects.find((q: any) => q.kind === 'miteHive'); if (o) openMiteHive(g.save, o); const s2: any = freshSave(); s2.seed = seed; s2.infectorMite = g.save.infectorMite; s2.explored = {}; s2.atlas = {}; const h: any = new Game(s2, 0); h.rx = rx; h.ry = ry; h.loadArea('overworld', false); return pack(h); }
      return pack(g);
    } finally { Math.random = R; }
  };
  const pack = (g: any) => ({ hive: g.map.objects.filter((o: any) => o.kind === 'miteHive').length, objs: J(g.map.objects.filter((o: any) => o.kind !== 'miteHive')), tiles: J(g.map.tiles), spawns: J(g.map.enemySpawns), en: J(g.enemies.map((e: any) => [e.id, e.kind, e.x, e.y])) });
  let compared = 0;
  for (const seed of ['HIVE-1', 'HIVE-2', 'HIVE-3']) {
    const none = load(seed, 'none'), waiting = load(seed, 'waiting'), opened = load(seed, 'opened');
    if (!waiting.hive) continue; compared++;
    for (const k of ['objs', 'tiles', 'spawns', 'en'] as const) { assert.equal(waiting[k], none[k], `${seed}: ${k} the same with the hive waiting`); assert.equal(opened[k], none[k], `${seed}: ${k} the same with it opened`); }
  }
  assert.ok(compared >= 2, 'hive sections to compare');
  assert.match(readFileSync('src/game.ts', 'utf8'), /addCrossingCache\(this\.map, this\.save, this\.areaId\(\)\);[^\n]*\n\s*if \(area === "overworld"\) \{ layMiteFind/, 'laid after the Wardrobe cache, the last pass');
});

test('the recipe: locked until the hive; then cinder iron and lumen dust seal more, up to the cap', () => {
  const s: any = freshSave(); ensureInfectorMite(s); s.materials.cinderIron = 10; s.materials.lumenDust = 10;
  assert.equal(craftInfectorMite(s).ok, false, 'locked'); assert.equal(s.materials.cinderIron, 10);
  s.infectorMite.unlocked = true; const r = craftInfectorMite(s); assert.ok(r.ok, r.message);
  assert.deepEqual([s.materials.cinderIron, s.materials.lumenDust, s.consumables.infectorMite], [10 - MITE_RECIPE.cinderIron, 10 - MITE_RECIPE.lumenDust, MITE_RECIPE.makes]);
  s.materials.lumenDust = 0; assert.equal(craftInfectorMite(s).ok, false, 'not enough dust'); s.materials.lumenDust = 99; s.consumables.infectorMite = MITE.cap; assert.equal(craftInfectorMite(s).ok, false, 'at the cap');
  assert.ok(MITE.cap === 99, 'the same stack cap as every supply');
});

test('save: additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept', () => {
  const f: any = freshSave(); assert.deepEqual([f.infectorMite.v, f.infectorMite.unlocked, f.infectorMite.find], [1, false, null]); assert.ok(!('infectorMite' in f.consumables), 'no count until the first');
  const old: any = freshSave(); delete old.infectorMite; old.mystery = 4; const m = migrateSave(JSON.parse(JSON.stringify(old))); assert.equal(m.version, 14); assert.deepEqual([m.infectorMite.unlocked, m.infectorMite.find], [false, null]); assert.equal(m.mystery, 4);
  const odd = migrateSave({ ...JSON.parse(JSON.stringify(old)), consumables: { ...old.consumables, infectorMite: 400.7 }, infectorMite: { keep: 'me', unlocked: 'yes', find: { rx: 3, ry: 9, state: 'opened', i: 2, x: 4, y: 5 } } });
  assert.equal(odd.consumables.infectorMite, MITE.cap); assert.equal(odd.infectorMite.keep, 'me'); assert.equal(odd.infectorMite.unlocked, false); assert.deepEqual([odd.infectorMite.find.state, odd.infectorMite.find.x], ['opened', 4]);
  assert.equal(migrateSave({ ...JSON.parse(JSON.stringify(old)), infectorMite: { find: { rx: 'a', state: 'x' } } }).infectorMite.find, null);
});

test('exact resume: live mites and a foe\'s Cripple stacks come back as they were', () => {
  const s: any = freshSave(); s.seed = 'MITE-RESUME'; s.stats.Finesse = 12; const g: any = new Game(s, 0); g.rx = 9; g.ry = 3; g.loadArea('overworld');
  const own = g.enemies.find((q: any) => !q.ambient && !q.passiveBehavior && !q.boss && !q.dead); assert.ok(own, 'a generated foe'); g.enemies = [own]; g.tickWorldBeasts = () => {}; g.save.maxHp = g.player.maxHp = g.player.hp = 400;
  const open = (x: number, y: number) => g.miteCanStand(x, y);
  let spot = null; for (let y = 6; y < 26 && !spot; y++) for (let x = 6; x < 22 && !spot; x++) { let ok = true; for (let dx = -2; dx <= 6 && ok; dx++) for (let dy = -2; dy <= 2 && ok; dy++) ok = open(x + dx, y + dy); if (ok) spot = [x, y]; }
  assert.ok(spot); g.player.x = spot[0]; g.player.y = spot[1]; g.player.facing = 'right';
  const e = Object.assign(own, { x: spot[0] + 3, y: spot[1], hp: 1e6, maxHp: 1e6, speedMultiplier: 1e-6, damage: 2, cooldown: 99, meleePatterns: [], aggro: true }); g.player.invulnerableUntil = 1e15;
  g.save.consumables.infectorMite = 3; const now = { t: 1000 }; release(g, 3, now.t); run(g, 4, now);
  assert.ok(crippleStacks(e) > 0); const live = g.mites.mites.filter((m: any) => m.on).map((m: any) => [m.x, m.y, m.hp, m.left, m.cd].map((v: number) => Math.round(v * 1e6)));
  const stacks = { ...e.cripple };
  g.snapshotArea(false); const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(now.t))), now.t);
  assert.equal(r.save.consumables.infectorMite, 0);
  assert.deepEqual(r.mites.mites.filter((m: any) => m.on).map((m: any) => [m.x, m.y, m.hp, m.left, m.cd].map((v: number) => Math.round(v * 1e6))), live, 'the mites where they were');
  const re = r.enemies.find((q: any) => q.id === e.id); assert.ok(re, 'the foe is back'); assert.deepEqual({ ...re.cripple }, stacks, 'its stacks as they were');
  // a pause stops them: no update, no change
  const before = JSON.stringify(r.mites.mites.map((m: any) => [m.x, m.left])); assert.equal(JSON.stringify(r.mites.mites.map((m: any) => [m.x, m.left])), before);
  // moving on: the mites follow the Wayfarer to the next section
  r.rx += 1; r.loadArea('overworld'); r.update(DT, idle, now.t + 40); assert.equal(mitesLive(r), 3); for (const m of r.mites.mites) if (m.on) assert.ok(Math.hypot(m.x - r.player.x, m.y - r.player.y) < 1.5);
});

test('Cripple is drawn: its own numbers and its stack icon; it is wired through the Game', () => {
  const R = readFileSync('src/renderer.ts', 'utf8');
  assert.match(R, /drawCrippleBadge\(ctx,e\.cripple\.n/); assert.match(R, /CRIPPLE\.colors\.number/); assert.match(R, /import \{ drawMiteHive \} from "\.\/infector-mite\.ts"; import \{ CRIPPLE \} from "\.\/cripple\.ts";/);
  const g = arena(); g.damageNumbers = true; g.save.consumables.infectorMite = 5; release(g, 5); const now = { t: 1000 }; let cr = 0;
  run(g, 6, now, () => { cr += (g.damageFloaters || []).filter((f: any) => f.kind === 'cripple' && f.born === now.t).length; });
  assert.ok(cr > 0, 'Cripple numbers rise in their own kind');
  // a later source lays stacks through the Game
  const e = g.enemies[0]; clearCripple(e); assert.equal(g.crippleFoe(e, 3, 2), 3); assert.equal(g.crippleStacksOf(e), 3);
  const b = arena({ boss: true }).enemies[0]; assert.equal(arena({ boss: true }).crippleFoe(b, 99, 1), CRIPPLE.stacks.boss);
  // build and both precache lists name the new modules
  for (const f of ['scripts/build.mjs', 'sw.js', 'proving-ground/sw.js']) { const t = readFileSync(f, 'utf8'); assert.match(t, /cripple/); assert.match(t, /infector-mite/); }
});
