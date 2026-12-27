// The awakened Ascetic's Headdress in Smite mode (Tim, 2026-12-25: "a building aura... as it gets full gauge... adds more
// burning... when he [pops] or does the charged [pop] it does more damage... I do like the puddles"). With Viscera Spikes set and
// the Headdress awakened: the Viscera Aura grows round her with the gauge (none empty), burning each foe inside (a share of her
// damage rate, in full on each, hers: it builds Smite) and banking heat that the next Smite Pop releases (then it empties with the gauge);
// each Viscera Spike that strikes leaves a Tainted Puddle that marks (+30% from her, slowed) as Tainted Ground does. Wave mode and
// an unawakened Headdress are unchanged. Numbers: ascetic-headdress.ts ASCETIC.awakened.aura and .puddle.
import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { ASCETIC, ASCETIC_LOOK, asceticItem, asceticGauge, groundOn, asceticTakenScale, restoreAscetic, savedAscetic, smiteOf, smiteThreshold, asceticPop, auraOf, auraRadius, auraStore, puddlesLive, popScale, drawAsceticEffects, drawAsceticGround, taintedNow } from '../src/ascetic-headdress.ts';
import { foeDealtScale } from '../src/hit-cast-passives.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, gearReadout, characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { awakenedText, activeSkill } from '../src/constellation.ts';

const DT = .02, AU = ASCETIC.awakened.aura, PU = ASCETIC.awakened.puddle, Gr = ASCETIC.ground, AWAKE = { resonance: 'blood-tide', version: 1 };
const TILES = () => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false }));
function arena({ spikes = true, awake = true, foes = [[1.4, 0]] as number[][] } = {}) {
  const s: any = freshSave(); s.seed = 'ASCETIC-SMITE-AWAKE'; s.level = 30; s.stats = { Might: 6, Finesse: 4, Focus: 16, Vigor: 4, Resolve: 2 };
  s.equipment.primary = { ...asceticItem(s, 0), glyphs: [null, null, null], ...(awake ? { awakened: { ...AWAKE } } : {}) };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.extra = { passive: 3, echo: 0 };
  s.asceticHeaddress = { v: 1, unlocked: true, finds: [] }; s.lattice.passives = spikes ? [ASCETIC.spikes.key] : [];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: TILES() };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e9, maxHp: 1e5, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro: true, unique: true }));
  return { s, g, clock: { t: 1000 } };
}
const input = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
// `g.pin`: her damage rate held at 1000 a second (the arena's foes take none of her other damage, so it would fall away)
const frame = (g: any, clock: any) => { if (g.pin && g.ascetic) { g.ascetic.rate = 1000; g.ascetic.rateW = 1; } g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, input, clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const near = (a: number, b: number, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const fill = (g: any, gauge: number, extra: any = {}) => (g.pin = true, restoreAscetic(g, { v: 1, gauge, rate: 1000, rateW: 1, calm: 0, fighting: true, waves: 0, zone: null, ...extra }));
const mine = (g: any, e: any, n: number) => { const before = Math.max(0, e.hp); e.hp -= n; g.asceticOwn(e, before - Math.max(0, e.hp)); };
// one spike banked on `e` and let go: her blow of one threshold, then the blows settle
const spike = (g: any, clock: any, e: any) => { const n0 = g.ascetic.spikeCount; mine(g, e, smiteThreshold(e, 1000) * 1.01); for (let i = 0; i < 40 && g.ascetic.spikeCount === n0; i++) frame(g, clock); return g.ascetic.spikeCount > n0; };

test('the tables: frozen; the aura, its heat and the puddles; the awakened text and the gear rows say them (Smite mode, awakened, only)', () => {
  assert.ok(Object.isFrozen(AU) && Object.isFrozen(PU));
  assert.deepEqual([AU.radius, AU.minRadius, AU.tick, AU.burn, AU.bank, AU.store], [3, .8, .25, .05, .06, 2.5]);
  assert.deepEqual([PU.radius, PU.secs, PU.pool], [.9, 2, 8]); // 2 s (Tim, 2026-12-26; was 1.5) assert.equal(ASCETIC.pop.awake, 1.25, 'the Pop\'s awakened scale is kept');
  assert.equal(auraRadius(0), 0); assert.equal(auraRadius(.1), AU.minRadius); assert.ok(near(auraRadius(.5), 1.5)); assert.equal(auraRadius(1), AU.radius); assert.equal(auraRadius(NaN), 0);
  assert.ok(near(auraStore(1000), 2500)); assert.ok(Number.isFinite(auraStore(NaN)));
  const { s } = arena(), txt = awakenedText(s.equipment.primary);
  assert.match(txt, /Viscera Rite/); assert.match(txt, /Viscera Aura/); assert.match(txt, /Tainted Puddle for 2 s/); assert.match(txt, /\+30%/); assert.match(txt, /25% harder/); assert.doesNotMatch(txt, /every third swing/, 'never the generic crescent');
  const rows = (o: any) => gearReadout(arena(o).s, 'primary').map((q: any) => q.id);
  assert.ok(rows({}).includes('aura') && rows({}).includes('puddles'));
  for (const o of [{ awake: false }, { spikes: false }]) assert.ok(!rows(o).includes('aura') && !rows(o).includes('puddles'), JSON.stringify(o));
});

test('the aura: only awakened in Smite mode, none with the gauge empty; its reach follows the fill; Wave mode and unawakened have none', () => {
  for (const [o, on] of [[{}, true], [{ awake: false }, false], [{ spikes: false }, false]] as [any, boolean][]) {
    const { g, clock } = arena(o); idle(g, clock, 2); fill(g, .5); frame(g, clock);
    assert.equal(auraOf(g).on, on, JSON.stringify(o)); if (on) assert.ok(near(auraOf(g).radius, 1.5));
  }
  const { g, clock } = arena(); idle(g, clock, 2); fill(g, 0); frame(g, clock); assert.equal(auraOf(g).on, false, 'empty: no aura');
  fill(g, 1); frame(g, clock); assert.equal(auraOf(g).radius, AU.radius, 'full: its whole reach');
  g.save.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 6 }; frame(g, clock); assert.equal(auraOf(g).on, false, 'taken off: gone');
});

test('the aura burns each foe inside for the full amount (harder as the gauge fills), never those outside; the burn is hers (Smite) and never fills the gauge', () => {
  const burnt = (gauge: number, foes: number[][]) => { const { g, clock } = arena({ foes }); idle(g, clock, 2); fill(g, gauge); const hp = g.enemies.map((e: any) => e.hp); idle(g, clock, 200); return { g, lost: g.enemies.map((e: any, i: number) => hp[i] - e.hp) }; };
  const half = burnt(.5, [[1, 0]]), full = burnt(1, [[1, 0]]);
  assert.ok(half.lost[0] > 0 && full.lost[0] > half.lost[0] * 1.8, `harder with the gauge: ${half.lost[0]} / ${full.lost[0]}`);
  const rate = 1000; assert.ok(Math.abs(full.lost[0] / 4 - AU.burn * rate) <= AU.burn * rate * .1, `about ${AU.burn} s of her rate a second at full: ${full.lost[0] / 4}`); // 4 s
  assert.ok(smiteOf(full.g.enemies[0]).pool > 0, 'it builds Smite'); assert.equal(asceticGauge(full.g), 1);
  assert.ok(asceticGauge(half.g) <= .5 + 1e-9, 'the burn never fills the gauge (the Headdress\'s own)');
  // Tim, 2026-12-26 ("equal damage to all enemies within the radius"): deliberately changed from a shared burn to the full burn on each foe
  const pair = burnt(1, [[1, 0], [1, .5]]); for (const l of pair.lost) assert.ok(near(l, full.lost[0], .05), `each foe takes the full burn: ${pair.lost} vs ${full.lost[0]}`);
  const far = burnt(.5, [[1, 0], [6, 0]]); assert.equal(far.lost[1], 0, 'outside its reach: untouched');
});

test('heat banks while the aura burns, never past the store; a Pop releases it once (with the Pop\'s scale), then it is empty', () => {
  const { g, clock } = arena(); idle(g, clock, 2); fill(g, 1); idle(g, clock, 50);
  const h1 = auraOf(g).heat; assert.ok(near(h1, AU.bank * 1000 * 1, .1), `about ${AU.bank} s of her rate a second: ${h1}`);
  idle(g, clock, 50 * 60); assert.ok(auraOf(g).heat <= auraStore(1000) * 1.0001, 'held to the store');
  const pop = (heat: number) => { const a = arena(); idle(a.g, a.clock, 2); fill(a.g, 1, { aura: { heat } }); const e = a.g.enemies[0]; assert.ok(!smiteOf(e) || smiteOf(e).pool === 0, 'no Smite to pop: the heat alone differs'); const hp = e.hp; assert.ok(asceticPop(a.g, a.clock.t)); return { a, lost: hp - e.hp }; };
  const none = pop(0), hot = pop(1000);
  assert.ok(near(hot.lost - none.lost, 1000 * popScale(1, true), 1e-6), `the heat x the Pop's scale: ${hot.lost - none.lost}`);
  assert.equal(auraOf(hot.a.g).heat, 0, 'spent'); assert.equal(asceticGauge(hot.a.g), 0, 'with the gauge');
  const again = hot.a.g.enemies[0].hp; asceticPop(hot.a.g, hot.a.clock.t); const second = again - hot.a.g.enemies[0].hp;
  assert.ok(near(second, ASCETIC.pop.base * 1000 * popScale(0, true), 1e-3), `released once: ${second}`);
  // unawakened: a saved heat is never released
  const plain = arena({ awake: false }); idle(plain.g, plain.clock, 2); fill(plain.g, 1, { aura: { heat: 1000 } }); const e = plain.g.enemies[0], hp = e.hp; asceticPop(plain.g, plain.clock.t);
  assert.ok(near(hp - e.hp, ASCETIC.pop.base * 1000 * popScale(1, false), 1e-6));
});

test('Tainted Puddles: a spike leaves one under its foe; inside +30% from her and slowed, dealing less; it wears away; overlapping never stacks', () => {
  const { g, clock } = arena({ foes: [[1.4, 0], [6, 0]] }); idle(g, clock, 2); fill(g, 0); g.ascetic.rate = 1000; g.ascetic.rateW = 1; const [a, b] = g.enemies;
  assert.ok(spike(g, clock, a)); assert.equal(puddlesLive(g), 1); frame(g, clock);
  assert.ok(taintedNow(a, clock.t) && !taintedNow(b, clock.t), 'only the foe in it');
  const base = asceticTakenScale(b, clock.t); assert.ok(near(asceticTakenScale(a, clock.t), base * (1 + Gr.taken)), `+30%: ${asceticTakenScale(a, clock.t)} vs ${base}`);
  assert.equal(foeDealtScale(a), 1 - Gr.foeCut); assert.equal(foeDealtScale(b), 1);
  const own = g.tickCripples.bind(g); g.tickCripples = (...q: any[]) => { a.x += .02; return own(...q); }; frame(g, clock); const x0 = a.x; idle(g, clock, 5); g.tickCripples = own;
  assert.ok(near((a.x - x0) / 5, .02 * (1 - Gr.slow), 1e-6), `slowed: ${(a.x - x0) / 5}`);
  assert.ok(spike(g, clock, a)); assert.ok(puddlesLive(g) >= 2); frame(g, clock); assert.ok(near(asceticTakenScale(a, clock.t), asceticTakenScale(b, clock.t) * (1 + Gr.taken)), 'two puddles: one mark');
  idle(g, clock, Math.ceil((PU.secs + Gr.linger + .2) / DT)); assert.equal(puddlesLive(g), 0, 'worn away'); assert.ok(!taintedNow(a, clock.t), 'and the mark with it');
});

test('puddles: a fixed pool (the oldest reused); none unawakened or in Wave mode; they end when taken off or in another area', () => {
  const foes = Array.from({ length: 12 }, (_, i) => [1 + (i % 4) * 1.2, Math.floor(i / 4) * 1.2 - 1.2]);
  const { g, clock } = arena({ foes }); idle(g, clock, 2); fill(g, 0); g.ascetic.rate = 1000; g.ascetic.rateW = 1;
  for (const e of g.enemies) mine(g, e, smiteThreshold(e, 1000) * 1.01); idle(g, clock, 30);
  assert.ok(g.ascetic.spikeCount >= 10, `${g.ascetic.spikeCount} spikes`); assert.equal(g.ascetic.puddles.length, PU.pool); assert.equal(puddlesLive(g), PU.pool, 'the pool, full, never more');
  const head = g.save.equipment.primary; g.save.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 6 }; frame(g, clock); assert.equal(puddlesLive(g), 0, 'taken off'); g.save.equipment.primary = head;
  const plain = arena({ awake: false }); idle(plain.g, plain.clock, 2); fill(plain.g, 0); plain.g.ascetic.rate = 1000; plain.g.ascetic.rateW = 1;
  assert.ok(spike(plain.g, plain.clock, plain.g.enemies[0])); assert.equal(puddlesLive(plain.g), 0, 'unawakened: a spike leaves none'); frame(plain.g, plain.clock); assert.ok(!taintedNow(plain.g.enemies[0], plain.clock.t));
  assert.equal(auraOf(plain.g).heat, 0);
});

test('Wave mode, awakened: unchanged (no aura, no heat, no puddles; its save carries nothing new); the aura never stops the gauge filling', () => {
  const { g, clock } = arena({ spikes: false }); idle(g, clock, 2); fill(g, .5); idle(g, clock, 30);
  assert.equal(auraOf(g).on, false); assert.equal(auraOf(g).heat, 0); assert.equal(puddlesLive(g), 0);
  assert.deepEqual(Object.keys(savedAscetic(g)).sort(), ['calm', 'fighting', 'gauge', 'rate', 'rateW', 'v', 'waves', 'zone']);
  // Smite mode, awakened: her own blows still fill the gauge while the aura burns
  const sm = arena(); idle(sm.g, sm.clock, 2); fill(sm.g, .5); const e = sm.g.enemies[0];
  for (let i = 0; i < 100; i++) { mine(sm.g, e, 1000 * DT); frame(sm.g, sm.clock); }
  assert.ok(auraOf(sm.g).on && asceticGauge(sm.g) > .5, `filling: ${asceticGauge(sm.g)}`);
});

test('exact resume: the heat and the live puddles (in their area) come back; bad values are clamped; another area drops the puddles', () => {
  const { s, g, clock } = arena(); idle(g, clock, 2); fill(g, .8); g.ascetic.rate = 1000; g.ascetic.rateW = 1; idle(g, clock, 25);
  assert.ok(spike(g, clock, g.enemies[0])); const saved = JSON.parse(JSON.stringify(savedAscetic(g)));
  assert.ok(saved.aura.heat > 0 && saved.puddles.list.length === puddlesLive(g) && saved.puddles.where === g.ascetic.where);
  const g2: any = new Game(s, 0); g2.map = g.map; g2.area = g.area; restoreAscetic(g2, saved);
  assert.ok(near(auraOf(g2).heat, saved.aura.heat)); assert.equal(puddlesLive(g2), saved.puddles.list.length);
  const live = g.ascetic.puddles.filter((f: any) => f.life > 0), back = g2.ascetic.puddles.filter((f: any) => f.life > 0);
  assert.deepEqual(back.map((f: any) => [f.x, f.y, f.life]), live.map((f: any) => [f.x, f.y, f.life]));
  assert.deepEqual(JSON.parse(JSON.stringify(savedAscetic(g2))), saved, 'saved again: the same');
  const odd = arena(); restoreAscetic(odd.g, { ...saved, aura: { heat: 1e30, t: NaN }, puddles: { where: saved.puddles.where, list: [{ x: NaN, y: 1, life: 1 }, { x: 1, y: 1, life: 1e9 }, null] } });
  assert.ok(auraOf(odd.g).heat <= auraStore(1000) + 1e-6); assert.equal(odd.g.ascetic.aura.t, 0); assert.equal(puddlesLive(odd.g), 1);
  assert.ok(odd.g.ascetic.puddles.every((f: any) => f.life <= PU.secs * 2));
  const away = arena(); restoreAscetic(away.g, { ...saved, puddles: { ...saved.puddles, where: 'somewhere-else' } }); assert.equal(puddlesLive(away.g), 0);
  const old = arena(); restoreAscetic(old.g, { v: 1, gauge: .5, rate: 1000, rateW: 1, calm: 0, fighting: true, waves: 0, zone: null }); assert.equal(auraOf(old.g).heat, 0, 'an older save: no heat'); assert.equal(puddlesLive(old.g), 0);
});

test('bounded for 60 s: a pack, her blows, spikes, pops at every fill; no NaN; pools fixed; both views draw with no NaN, still under reduced motion', () => {
  const foes = Array.from({ length: 8 }, (_, i) => [1 + (i % 4), Math.floor(i / 4) - .5]);
  const { g, clock } = arena({ foes }); idle(g, clock, 2); fill(g, .4);
  const bad: string[] = []; let calls = 0;
  const ctx: any = new Proxy({}, { get(t: any, k: string) { if (k in t) return t[k]; return (...a: any[]) => { calls++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(k); }; }, set(t: any, k: string, v: any) { if (typeof v === 'number' && !Number.isFinite(v)) bad.push(k); t[k] = v; return true; } });
  const at = (p: any) => [p.x * 40, p.y * 40];
  for (let i = 0; i < 3000; i++) {
    for (const e of g.enemies) { if (i % 3 === 0) mine(g, e, 400); e.dead = false; e.hp = Math.max(e.hp, 1e8); }
    if (i % 400 === 399) asceticPop(g, clock.t, i % 800 === 399 ? 3 : 0);
    if (i % 500 === 0) g.presentation = { ...(g.presentation || {}), reduceMotion: i % 1000 === 0 };
    frame(g, clock);
    if (i % 25 === 0) { drawAsceticGround(ctx, g, at, 40, clock.t / 1000); drawAsceticEffects(ctx, g, at, 40, clock.t / 1000, {} as any); drawAsceticEffects(ctx, g, at, 40, clock.t / 1000); }
    const U = auraOf(g); assert.ok(Number.isFinite(U.heat) && Number.isFinite(U.radius) && U.heat <= auraStore(1e9));
  }
  assert.deepEqual(bad, []); assert.ok(calls > 0);
  assert.equal(g.ascetic.puddles.length, PU.pool); assert.equal(g.ascetic.eruptions.length, ASCETIC.pools.eruptions); assert.equal(g.ascetic.spikes.length, ASCETIC.spikes.pool);
  assert.ok(g.ascetic.spikeCount > 0 && g.ascetic.aura.dealt > 0 && g.ascetic.aura.released > 0, 'every part ran');
  for (const e of g.enemies) assert.ok(Number.isFinite(e.hp) && Number.isFinite(e.x) && Number.isFinite(e.y));
});

// ---------------------------------------------------------------- Tim's build (tests/fixtures/heavenly-pact-build.json)
// His caster with the Headdress (his Moon Phase's power and rank, two Echo glyphs) in place of the Moon Phase, Essence Walk, Fire
// Burst spam, Quickening and Force Channel (the heavenly-pact.test.ts loop), Attack pressed at a full gauge (the Wave, or a tap
// Pop); a world beast at ring 280 and, for the pack, five foes round it. Measured 60 s (the report's table): Wave mode awakened
// +7.1% (boss and pack); Smite mode awakened +11.5% on the boss, +24.6% on the pack (2026-12-26: the burn in full on each foe,
// 2 s puddles; it was +8.2% / +13.1% shared with 1.5 s puddles). Here 30 s on the boss: a sanity band (unchanged).
const FIX = JSON.parse(readFileSync(new URL('./fixtures/heavenly-pact-build.json', import.meta.url), 'utf8'));
function timBuild(smite: boolean, awake: boolean) {
  const s: any = freshSave(); Object.assign(s, structuredClone(FIX)); s.perception.aperture = FIX.aperture; delete s.aperture; s.seed = 'SMITE-AWAKE-DPS';
  const m: any = migrateSave(s); const o = m.equipment.primary;
  m.equipment.primary = { ...asceticItem(m, 0), power: o.power, basePower: o.basePower, upgradeRank: o.upgradeRank, extraSockets: 1, glyphs: ['echo', 'echo', null, null, null], ...(awake ? { awakened: { resonance: 'blood-tide', version: 1 } } : {}) };
  m.asceticHeaddress = { v: 1, unlocked: true, finds: [] };
  m.lattice.passives = m.lattice.passives.map((q: string) => q === 'field:shatterpoint' && smite ? 'field:viscera-spikes' : q);
  return m;
}
function run(s: any, pack: boolean, secs = 30) {
  const st = characterStats(s); s.maxHp = st.maxHp; s.maxStamina = st.maxStamina; s.hp = s.maxHp; s.stamina = s.maxStamina; s.session = { ...s.session, paused: false };
  const g: any = new Game(s, 0); g.rx = 0; g.ry = 280; g.loadArea('overworld'); g.setPaused(false, 0); g.enemies = []; g.projectiles = [];
  for (const t of g.map.tiles) if (Math.abs(t.x - 16) < 10 && Math.abs(t.y - 15) < 8) Object.assign(t, { blocked: false, kind: 'grass', structure: null, environment: null, elev: 0 });
  const e = g.createEnemyFromSpawn({ id: 'world-beast:spinoRex:0', kind: 'spinoRex', x: 17.6, y: 15, boss: true, worldBeast: 'spinoRex', traits: [] }, 'overworld');
  regionalScale(e, regionalThreat(0, 280)); const bossHp = e.maxHp; e.hp = 1e13; e.aggro = true; e.damage = 0; g.enemies.push(e);
  const spots = pack ? [[16.8, 14.2], [16.8, 15.8], [18.4, 14.3], [18.4, 15.7], [19.2, 15]] : [];
  for (const [i, [x, y]] of spots.entries()) g.enemies.push(Object.assign(createCombatant('rootBrute', x, y), { id: `p${i}`, hp: 1e13, maxHp: bossHp / 10, damage: 0, cooldown: 1e9, speed: 0, speedMultiplier: 1e-6, meleePatterns: [], aggro: true, unique: true }));
  const dt = 1 / 30, sto: any = {}; let now = 1000, maxP = 0;
  for (let i = 0; i < Math.round(secs / dt); i++) {
    for (const q of g.enemies) { q.sweepFreeze = { build: 0, left: 30, hold: 30, guard: 0, tier: 0, idle: 0, calm: 0, fill: 0 }; q.dead = false; }
    e.x = 17.6; e.y = 15; spots.forEach(([x, y], k) => { g.enemies[k + 1].x = x; g.enemies[k + 1].y = y; });
    const ss = g.save, cd = ss.magicSkills.cooldowns, p = g.player, press: string[] = []; let move = [0, 0];
    const on = now < (g.essenceUntil || 0), quick = activeSkill(ss, 'quickening') !== null;
    if (!on && !(cd['spell:essence-walk'] > 0)) press.push('spell2');
    if (activeSkill(ss, 'force-channel') === null && !(cd['force-channel'] > 0) && (quick || cd.quickening > 0)) press.push('utility');
    if (sto.refill && p.stamina >= ss.maxStamina * .9) sto.refill = false;
    if (!sto.refill && p.stamina < ss.maxStamina * .1) sto.refill = true;
    if (sto.refill) { if (!quick && !(cd.quickening > 0)) press.push('spell'); if (quick && i % 2 === 0) { press.push('dodge'); move = [i % 4 === 0 ? 1 : -1, 0]; } if (!(cd['spell:fire-burst'] > 0)) press.push('spell3'); }
    else press.push('spell3');
    if (asceticGauge(g) >= 1 && !groundOn(g)) press.push('attack');
    const set = new Set(press);
    g.update(dt, { state: { x: move[0], y: move[1] }, consume: (k: string) => set.has(k) ? (set.delete(k), true) : false, held: () => false, reset() {} }, now += dt * 1000);
    g.player.x = 15; g.player.y = 15; g.player.hp = s.maxHp; s.lastAim = { x: 1, y: 0 }; g.player.facing = 'right';
    maxP = Math.max(maxP, puddlesLive(g));
  }
  const lost = g.enemies.reduce((n: number, q: any) => n + (1e13 - q.hp), 0);
  return { dps: lost / secs, aura: g.ascetic.aura.dealt / secs, heat: g.ascetic.aura.released / secs, spikes: g.ascetic.spikeCount, maxP };
}

test('Tim\'s build, one boss 30 s: an awakened Headdress in Smite mode gains clearly but not dominantly (Wave mode\'s awakening for reference)', (t) => {
  const sm0 = run(timBuild(true, false), false), sm1 = run(timBuild(true, true), false), wv0 = run(timBuild(false, false), false), wv1 = run(timBuild(false, true), false);
  const gain = sm1.dps / sm0.dps - 1, wave = wv1.dps / wv0.dps - 1;
  t.diagnostic(`Smite mode ${Math.round(sm0.dps)} -> ${Math.round(sm1.dps)} (+${(gain * 100).toFixed(1)}%: aura ${Math.round(sm1.aura)}/s, heat ${Math.round(sm1.heat)}/s); Wave mode ${Math.round(wv0.dps)} -> ${Math.round(wv1.dps)} (+${(wave * 100).toFixed(1)}%)`);
  for (const r of [sm0, sm1, wv0, wv1]) assert.ok(Number.isFinite(r.dps) && r.dps > 0);
  assert.ok(sm1.aura > 0 && sm1.heat > 0, 'the aura burned and its heat was popped');
  assert.ok(gain > .03 && gain < .25, `clear, not dominant: +${(gain * 100).toFixed(1)}%`); assert.ok(gain > wave * .6 && gain < wave * 3 + .05, `near Wave mode's awakening (+${(wave * 100).toFixed(1)}%)`);
});

// Tim, 2026-12-26, revised the same day ("the aura in this picture was dope... doesn't need to look more powerful than this...
// extend the penumbra on the floor so it can be like a light red hue that extends to the full maximum distance... organic in shape,
// like it was before. The bubbles were too wild."): deliberately changed from the small heat glow (nothing past 1.2 tiles) to a
// light red hue to the aura's reach, deeper with the stored heat, and the small ragged ring round her, capped; no bubbles, no sparks.
test('the drawing: a light hue to the aura\'s reach (deeper with heat, nothing beyond it), a small capped ring round her; a small orbit of orbs with heat; still under reduced motion', () => {
  const look = (gauge: number, heat: number, t = 1, reduce = false, quality = 'full', pass = 'ground') => {
    const { g, clock } = arena(); idle(g, clock, 2); fill(g, gauge, { aura: { heat } }); frame(g, clock); g.ascetic.aura.heat = heat; g.ascetic.rate = 1000; g.ascetic.rateW = 1; g.presentation = { ...(g.presentation || {}), reduceMotion: reduce, effectiveQuality: quality };
    const p = g.player, X = (p.x + .5) * 40, out: any[] = []; let far = 0, pts: number[] = [], arc = false, ax = 0, ay = 0, ar = 0;
    const ctx: any = new Proxy({}, { get(o: any, k: string) { if (k in o) return o[k];
      if (k === 'beginPath') return () => { far = 0; pts = []; arc = false; };
      if (k === 'moveTo' || k === 'lineTo') return (x: number) => { far = Math.max(far, Math.abs(x - X)); pts.push(x); };
      if (k === 'arc') return (x: number, y: number, r: number) => { arc = true; ax = x; ay = y; ar = r; };
      if (k === 'ellipse') return () => { arc = true; };
      if (k === 'fill' || k === 'stroke') return () => out.push({ op: k, style: k === 'fill' ? o.fillStyle : o.strokeStyle, a: o.globalAlpha, far: far / 40, arc, pts: pts.join(','), orb: arc ? { x: (Math.abs(ax - X) + ar) / 40, at: `${ax},${ay}`, r: ar / 40 } : null });
      return () => {}; }, set(o: any, k: string, v: any) { o[k] = v; return true; } });
    const T = (q: any) => [q.x * 40, q.y * 40];
    if (pass === 'floor') drawAsceticGround(ctx, g, T, 40, t, {} as any); else if (pass === 'effects') drawAsceticEffects(ctx, g, T, 40, t); else drawAsceticGround(ctx, g, T, 40, t); return out;
  };
  const L = ASCETIC.look, hue = (o: any[]) => o.find((q) => q.op === 'fill' && q.style === L.blood && !q.arc), rim = (o: any[]) => o.find((q) => q.op === 'stroke' && q.style === L.vein);
  assert.equal(look(0, 0).filter((q) => q.style === L.blood || q.style === L.vein).length, 0, 'gauge empty: no aura drawn');
  for (const gauge of [.5, 1]) { const o = look(gauge, 0), h = hue(o), R = auraRadius(gauge);
    assert.ok(h && h.far >= R * .85 && h.far <= R * 1.2, `the hue reaches the aura (${R} tiles): ${h?.far}`);
    assert.ok(o.every((q) => q.far <= R * 1.2 + 1e-9 || q.arc), 'nothing beyond its reach'); }
  const r0 = rim(look(.3, 0)), r1 = rim(look(1, 2500));
  assert.ok(r1.far <= AU.radius * .5, `the ring stays small at a full gauge and heat: ${r1.far} tiles`); assert.ok(near(r1.a, r0.a, 1e-6) || r1.a <= r0.a + .05, 'and no louder than its low look');
  const cool = hue(look(1, 0)).a, hot = hue(look(1, 2500)).a; assert.ok(hot > cool && hot <= .13, `light, deeper with the heat: ${cool} / ${hot}`);
  // Tim, 2026-12-26 (third revision: "a smaller ring of bubbles that rotate around the character"; fourth: the r1445 low-heat bubbles,
  // "that size... they rotate around, so some of them get larger and smaller"): deliberately changed from "no bubbles" to a tight
  // orbit of orbs only while heat is stored, lit slot by slot with it, a fixed size (never larger with more heat), the near ones larger.
  const O = ASCETIC_LOOK.orbs, halos = (o: any[]) => o.filter((q) => q.op === 'fill' && q.orb && q.style === L.deep); // each orb's dark halo
  const all = (h: number, t = 1, reduce = false, quality = 'full') => halos(look(1, h, t, reduce, quality, 'floor')); // Close View's floor: every orb
  assert.equal(all(0).length, 0, 'no heat: no orbs'); assert.equal(all(2500).length, O.max, 'a full store: every slot');
  assert.equal(all(1250).length, O.max / 2, 'half a store: half'); assert.equal(all(2500, 1, false, 'low').length, Math.ceil(O.max / 2), 'the low tier: half the slots');
  for (const q of all(2500)) assert.ok(q.orb.x <= 1.75, `close round her: ${q.orb.x} tiles`);
  for (const h of [400, 2500, 1e9]) for (const q of all(h)) assert.ok(q.orb.r <= O.size / 2 * O.near * O.halo + 1e-9, `never larger with more heat (${h}): ${q.orb.r}`);
  for (const q of all(2500)) assert.ok(q.orb.r <= O.size / 2 * O.near * O.halo + 1e-9, `size bounded: ${q.orb.r}`);
  assert.ok(look(1, 2500, 1, false, 'full', 'floor').every((q) => !q.orb || q.style !== L.deep || q.a <= .35), 'semi-translucent halos');
  // Standard View: the far half under her (the ground pass), the near half over her (the effects pass), the near ones larger
  const farHalf = halos(look(1, 2500)), nearHalf = halos(look(1, 2500, 1, false, 'full', 'effects'));
  assert.equal(farHalf.length + nearHalf.length, O.max, 'every orb once'); assert.ok(farHalf.length > 0 && nearHalf.length > 0);
  assert.ok(Math.max(...farHalf.map((q) => q.orb.r)) < Math.min(...nearHalf.map((q) => q.orb.r)) + 1e-9, 'the near side swells, the far side shrinks');
  // Tim, 2026-12-27: the orbs ride the aura ring (its radius, at ground level, no lift), and the near ones crossing her are see-through
  assert.equal(O.lift, 0, 'on the ring, not lifted to her head'); assert.ok(O.alpha <= .5, 'a little more transparent');
  assert.ok(Math.max(...nearHalf.map((q) => q.a)) < Math.min(...farHalf.map((q) => q.a)), 'the near ones, over her, are see-through');
  for (const q of all(2500)) assert.ok(q.orb.x <= Math.min(AU.radius, ASCETIC_LOOK.aura.ring) + O.size / 2 * O.near * O.halo + 1e-9, `on the ring: ${q.orb.x} tiles`);
  const at = (o: any[]) => o.map((q) => q.orb.at + ':' + q.orb.r).join('|');
  assert.equal(at(all(2500, 1, true)), at(all(2500, 3.3, true)), 'reduced motion: the orbs hold still, no swelling'); assert.notEqual(at(all(2500, 1)), at(all(2500, 3.3)), 'otherwise they orbit');
  assert.equal(hue(look(1, 2500, 1, true)).pts, hue(look(1, 2500, 3.3, true)).pts, 'reduced motion: still'); assert.notEqual(hue(look(1, 2500, 1)).pts, hue(look(1, 2500, 3.3)).pts, 'otherwise its edge drifts');
});
