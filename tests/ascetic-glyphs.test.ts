// The Ascetic's Headdress, three more things (Tim, 2026-12-24). The charged Smite Pop: in Smite mode a held Attack charges through
// three levels (0.4 / 0.9 / 1.5 s, Gathered Breath sooner) and pops x1.25 / x1.5 / x1.8 as hard and as wide; a tap is the instant Pop;
// a dodge, a stun or a swap cancels it unspent. Brimming, a new glyph: every gauge and meter it reaches fills 15% faster a copy (three at
// most). And a meaning in the Headdress for every melee-host glyph, by mode, Tether's pulls building Encumbered and Still the Great
// Sweep's freeze. Numbers: ascetic-headdress.ts ASCETIC.pop.charge, ASCETIC.glyphs; glyphs.ts METER_GLYPH.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ASCETIC, asceticItem, asceticGauge, asceticRate, restoreAscetic, smiteOf, smiteThreshold, popScale, popChargeLevel, asceticCharging, asceticMoveScale, asceticRingSpec, asceticReadiness,
  gaugeFillSeconds, headdressGlyphs, headdressGlyphText, groundOn, asceticTakenScale, drawAsceticEffects, drawAsceticRing } from '../src/ascetic-headdress.ts';
import { GLYPHS, GLYPH_IDS, GLYPH_V1_IDS, METER_GLYPH, CHARGE_GLYPH, SKILL_GLYPHS, ARMOR_GLYPHS, RESONANCES, TRIADS, meterGlyphCount, meterFillScale, glyphFitsHost, glyphDustCost, glyphDrop, craftGlyph, ensureGlyphState, normalizeSockets, socketGlyph, DUPLICATE_GLYPH_NOTE } from '../src/glyphs.ts';
import { pullMeterOf, encumberedLeft } from '../src/hit-cast-passives.ts';
import { sweepFrozen } from '../src/great-sweep.ts';
import { hashSeed } from '../src/random.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, gearReadout } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { MOONBEAM, moonbeamPress, tickMoonbeam } from '../src/moonbeam.ts';
import { MAGE_MASTER, mageSwing, ensureMageMeter } from '../src/mage-master.ts';
import { RAMPART_STAFF } from '../src/rampart-staff.ts';
import { rampartAbsorb } from '../src/rampart-staff.ts';
import { RAMPART_ITEM } from '../src/items.ts';
import { drawChargeRings } from '../src/combat-visuals.ts';

const DT = .02, C = ASCETIC.pop.charge, H = ASCETIC.glyphs, P = ASCETIC.pop, KEY = ASCETIC.spikes.key, HP = 1e5, B = METER_GLYPH;
const TILES = () => Array.from({ length: 1600 }, (_, i) => ({ x: i % 40, y: Math.floor(i / 40), kind: 'ash', blocked: false }));
const SALVAGE = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 6, basePower: 6, upgradeRank: 0, property: 'steady' };
type Opts = { spikes?: boolean, glyphs?: (string | null)[], foes?: number[][], awake?: boolean, armor?: (string | null)[], fixed?: boolean };
function arena({ spikes = true, glyphs = [null, null, null], foes = [[1.4, 0]], awake = false, armor = [], fixed = true }: Opts = {}) {
  const s: any = freshSave(); s.seed = 'ASCETIC-GLYPHS'; s.level = 30; s.stats = { Might: 6, Finesse: 4, Focus: 16, Vigor: 4, Resolve: 2 };
  s.equipment.primary = { ...asceticItem(s, 0), glyphs: [...glyphs, null, null].slice(0, Math.max(3, glyphs.length)), ...(awake ? { awakened: { resonance: 'ascetic', version: 1 } } : {}) };
  if (armor.length) s.equipment.armor = { id: 'coat', name: 'Coat', slot: 'armor', power: 5, tier: 'relic', affixes: [], glyphs: [...armor] };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.extra = { passive: 3, echo: 0 };
  s.asceticHeaddress = { ...(s.asceticHeaddress || {}), v: 1, unlocked: true, finds: [] }; s.lattice.passives = spikes ? [KEY] : [];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 40, height: 40, exits: null, objects: [], enemySpawns: [], tiles: TILES() };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  // `fixed`: anchored (`unique`), so nothing moves them; Tether's tests use free foes
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e9, maxHp: HP, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro: true, ...(fixed ? { unique: true } : {}) }));
  return { s, g, clock: { t: 1000 } };
}
// One frame through the real input path: `press` Attack this frame, `held` it held.
const step = (g: any, clock: any, press = false, held = false) => { let used = false; g.player.invulnerableUntil = clock.t + 1e6;
  g.update(DT, { state: { x: 0, y: 0 }, consume: (k: string) => k === 'attack' && press && !used && (used = true), held: (k: string) => k === 'attack' && held, reset() {} }, clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) step(g, clock); };
const near = (a: number, b: number, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const fill = (g: any, gauge: number) => restoreAscetic(g, { v: 1, gauge, rate: 1000, rateW: 1, calm: 0, fighting: true, waves: 0, zone: null });
const steady = (g: any, gauge = 1) => { g.ascetic.rate = 1000; g.ascetic.rateW = 1; g.ascetic.gauge = gauge; };
const lostOf = (g: any) => g.enemies.map((e: any) => 1e9 - e.hp);
const mine = (g: any, e: any, n: number) => { const before = Math.max(0, e.hp); e.hp -= n; g.asceticOwn(e, before - Math.max(0, e.hp)); };
// Press Attack, hold it `secs` s, let go; the rate and the gauge held steady for the release. Returns the level popped and what each foe lost.
function charge(g: any, clock: any, secs: number, gauge = 1) {
  const before = lostOf(g); step(g, clock, true, true); assert.ok(asceticCharging(g), 'a held press begins a charge');
  for (let t = DT; t < secs - 1e-9; t += DT) step(g, clock, false, true);
  const level = g.ascetic.hold.level; steady(g, gauge); step(g, clock, false, false);
  return { level, lost: lostOf(g).map((v: number, i: number) => v - before[i]) };
}

test('the tables: the charge (three levels, x1.25 / x1.5 / x1.8), the Headdress glyphs, Brimming; frozen data', () => {
  assert.ok(Object.isFrozen(C) && Object.isFrozen(H) && Object.isFrozen(B) && Object.isFrozen(H.tether) && Object.isFrozen(H.ignite.wave));
  assert.deepEqual([...C.at], [.4, .9, 1.5]); assert.deepEqual([...C.mul], [1, 1.25, 1.5, 1.8]); assert.deepEqual([...C.radius], [1, 1, 1, 1]); // Tim 2026-12-24: a charge raises damage, not reach
  assert.ok(C.pull.length === 4 && C.freeze.length === 4 && C.pull[0] === 0 && C.freeze[0] === 1, 'a tap: no pull, Still\'s plain touch');
  assert.deepEqual([popChargeLevel(0), popChargeLevel(.39), popChargeLevel(.4), popChargeLevel(.9), popChargeLevel(1.49), popChargeLevel(1.5), popChargeLevel(9)], [0, 0, 1, 2, 2, 3, 3]);
  assert.equal(popChargeLevel(.52, .343), 3, 'Gathered Breath x3: level 3 at about half a second');
  assert.equal(P.base, .4, 'the open tuning item: left at .4'); assert.equal(P.awake, 1.25);
  assert.deepEqual([B.id, B.per, B.max, B.dust, B.drop, [...B.hosts]], ['brimming', .15, 3, 12, .01, ['melee', 'tool', 'armor']]);
  assert.ok(GLYPHS.brimming && GLYPHS.brimming.name === B.name && GLYPHS.brimming.sigil === B.sigil && GLYPHS.brimming.color === B.color);
  assert.ok(!Object.values(GLYPHS).some((q: any) => q !== GLYPHS.brimming && (q.sigil === B.sigil || q.color === B.color || q.name === B.name)), 'its own name, sigil and colour');
  for (const h of ['melee', 'tool', 'spell', 'armor', 'skill']) assert.ok(GLYPHS.brimming.text[h]?.length > 20, h);
  for (const h of ['melee', 'tool', 'armor']) assert.match(GLYPHS.brimming.text[h], /15% faster/); assert.match(GLYPHS.brimming.text.spell, /nothing/i); assert.ok(SKILL_GLYPHS.brimming);
  assert.equal(GLYPHS.brimming.mods, undefined); assert.equal(GLYPHS.brimming.hit, undefined); assert.equal(ARMOR_GLYPHS.brimming, undefined, 'no armor stat');
  for (const r of [...Object.values(RESONANCES), ...Object.values(TRIADS)]) assert.ok(!r.pair.includes('brimming'), r.name);
  assert.ok(GLYPH_IDS.includes('brimming') && !GLYPH_V1_IDS.includes('brimming') && GLYPH_IDS.indexOf('brimming') > GLYPH_IDS.indexOf(CHARGE_GLYPH.id), 'after the first eleven');
  // Gathered Breath keeps its meaning (Tim's ruling): its text and table are unchanged
  assert.match(GLYPHS[CHARGE_GLYPH.id].text.melee, /30% sooner/); assert.equal(CHARGE_GLYPH.per, .7);
  const row = PROGRESSION_ROWS.find((q: any) => q.id === 'glyph:brimming'); assert.ok(row, 'a progression row'); assert.match(JSON.stringify(row), /rare drop/i);
});

test('charged Smite Pop: a tap pops at once (x1); each level of the hold pops harder and wider; it spends the gauge; ×1.8 at a full charge', () => {
  const tap = arena(); idle(tap.g, tap.clock, 2); fill(tap.g, 1); const t0 = charge(tap.g, tap.clock, DT); assert.equal(t0.level, 0); assert.ok(near(t0.lost[0], P.base * 1000, 1e-6), `a tap: the plain Pop (${t0.lost[0]})`);
  assert.equal(asceticGauge(tap.g), 0, 'spent'); assert.equal(tap.g.message, 'Smite Pop!');
  for (const [secs, lv] of [[.45, 1], [.95, 2], [1.55, 3], [3, 3]] as [number, number][]) {
    const { g, clock } = arena(); idle(g, clock, 2); fill(g, 1); const r = charge(g, clock, secs);
    assert.equal(r.level, lv, `${secs} s: level ${lv}`); assert.ok(near(r.lost[0], P.base * 1000 * C.mul[lv], 1e-6), `level ${lv}: x${C.mul[lv]} (${r.lost[0]})`);
    assert.equal(asceticGauge(g), 0); assert.equal(g.message, `Smite Pop x${C.mul[lv]}!`); assert.equal(g.ascetic.lastLevel, lv);
  }
  // the gauge still sets the base: half full, a full charge is x1.8 of a half-full pop
  { const { g, clock } = arena(); idle(g, clock, 2); fill(g, .5); const r = charge(g, clock, 1.55, .5); assert.ok(near(r.lost[0], P.base * 1000 * popScale(.5) * C.mul[3], 1e-6)); }
  // reach (Tim 2026-12-24: a charge raises damage, not reach): a foe past the Pop's reach stays out of it at every level
  const far = [[P.radius + 1.5, 0]];
  { const { g, clock } = arena({ foes: far }); idle(g, clock, 2); fill(g, .8); const r = charge(g, clock, DT, .8); assert.equal(r.lost[0], 0); assert.equal(g.message, 'Nothing to pop.'); assert.ok(near(asceticGauge(g), .8), 'kept'); }
  { const { g, clock } = arena({ foes: far }); idle(g, clock, 2); fill(g, .8); const r = charge(g, clock, .45, .8); assert.equal(r.lost[0], 0, 'a charge never widens the reach'); assert.ok(near(asceticGauge(g), .8), 'kept'); }
  // Wave mode: Attack stays a tap (the Wave on the press, no charge)
  { const { g, clock } = arena({ spikes: false }); idle(g, clock, 2); fill(g, 1); step(g, clock, true, true); assert.ok(groundOn(g)); assert.ok(!asceticCharging(g)); }
});

test('the charge: the ring, the level cues, the slowed walk; the gauge waits while held, its buff stays; Gathered Breath brings each level sooner', () => {
  const { g, clock } = arena(); idle(g, clock, 2); fill(g, .6); const e = g.enemies[0];
  step(g, clock, true, true); assert.equal(asceticMoveScale(g), 1, 'a tap\'s part: her full pace');
  const R0 = asceticRingSpec(g); assert.ok(R0 && near(R0.tap, .4) && near(R0.small, .9) && near(R0.full, 1.5) && R0.max > R0.full && R0.hi === R0.lo, 'the ring\'s bands at the levels; no perfect window');
  const bonus = asceticTakenScale(e, clock.t);
  for (let i = 0; i < 30; i++) { mine(g, e, 5000); step(g, clock, false, true); }
  assert.ok(near(asceticGauge(g), .6, 1e-9), `the fill waits (${asceticGauge(g)})`); assert.ok(near(asceticTakenScale(e, clock.t), bonus, 1e-9), 'the gauge\'s buff stays on');
  assert.equal(g.ascetic.hold.level, 1); assert.equal(asceticMoveScale(g), C.moveScale, 'level 1: the slowed walk'); assert.ok(g.ascetic.hold.flash > 0, 'a ring flashed as it was reached');
  assert.equal(asceticReadiness(g).label, 'x1.25', 'the Attack button: the level it would pop at');
  assert.ok(g.padRumble, 'a pad pulse for the level');
  // drawn with no NaN, both passes
  const bad: string[] = []; const ctx: any = new Proxy({}, { get: (t: any, k: string) => k in t ? t[k] : k === 'canvas' ? { width: 800, height: 800 } : k === 'measureText' ? () => ({ width: 10 }) : (...a: any[]) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(k); }, set: (t: any, k: string, v: any) => { if (typeof v === 'number' && !Number.isFinite(v)) bad.push(k); t[k] = v; return true; } });
  drawChargeRings(ctx, g, 860, 1720); drawAsceticRing(ctx, g, () => [400, 400], 40, 1); drawAsceticEffects(ctx, g, () => [400, 400], 40, 1); drawAsceticEffects(ctx, g, () => [400, 400], 40, 1, {} as any); assert.deepEqual(bad, []);
  // Gathered Breath (three in a relic coat): level 3 at a third of the time
  const b = arena({ armor: ['gathered-breath', 'gathered-breath', 'gathered-breath'] }); idle(b.g, b.clock, 2); fill(b.g, 1);
  const k = b.g.chargeQuicken(C.span); assert.ok(near(k, .343, 1e-9)); const r = charge(b.g, b.clock, C.at[2] * k + 2 * DT); assert.equal(r.level, 3, 'three Gathered Breath: full at about half a second');
  const plain = arena(); idle(plain.g, plain.clock, 2); fill(plain.g, 1); assert.equal(charge(plain.g, plain.clock, C.at[2] * k + 2 * DT).level, 1, 'without: level 1 by then');
});

test('a release with no hostile foe in reach does nothing and keeps the gauge; a dodge, a stun, a grab or a swap cancels a charge unspent', () => {
  { const { g, clock } = arena({ foes: [] }); idle(g, clock, 2); fill(g, .9); const r = charge(g, clock, 1.6, .9); assert.equal(r.level, 3); assert.equal(g.message, 'Nothing to pop.'); assert.ok(near(asceticGauge(g), .9), 'kept'); assert.ok(!asceticCharging(g)); }
  const cancels: [string, (g: any, s: any, t: number) => void][] = [
    ['a dodge', (g, s, t) => { g.player.dodgeUntil = t + 300; }], ['a stun', (g, s, t) => { g.player.stunnedUntil = t + 300; }], ['a grab', (g, s, t) => { g.player.heldUntil = t + 300; }],
    ['a swap to the Salvage Blade', (g, s) => { s.equipment.primary = { ...SALVAGE }; }], ['Viscera Spikes set aside', (g, s) => { s.lattice.passives = []; }],
  ];
  for (const [name, act] of cancels) {
    const { s, g, clock } = arena(); idle(g, clock, 2); fill(g, .7); const hp = g.enemies[0].hp, head = s.equipment.primary, passives = [...s.lattice.passives];
    step(g, clock, true, true); for (let i = 0; i < 30; i++) step(g, clock, false, true); assert.ok(asceticCharging(g));
    act(g, s, clock.t); step(g, clock, false, true); assert.ok(!asceticCharging(g), `${name}: cancelled`); assert.equal(asceticMoveScale(g), 1);
    s.equipment.primary = head; s.lattice.passives = passives; g.player.dodgeUntil = g.player.stunnedUntil = g.player.heldUntil = 0;
    for (let i = 0; i < 5; i++) step(g, clock, false, i < 3); // still held, then let go: nothing pops
    assert.equal(g.enemies[0].hp, hp, `${name}: nothing popped`); assert.ok(near(asceticGauge(g), .7, 1e-9), `${name}: the gauge kept (${asceticGauge(g)})`);
  }
});

test('Brimming in the Headdress: the Viscera gauge fills 15% faster a copy, adding to Echo\'s, under one cap; Heavy slows it, Swift quickens it', () => {
  const G = ASCETIC.gauge; assert.equal(G.fastCap, 1.6);
  assert.equal(gaugeFillSeconds(0), 30); assert.equal(gaugeFillSeconds(2), 25, 'Echo x2 as before');
  assert.ok(near(gaugeFillSeconds(0, 1), 30 / 1.15)); assert.ok(near(gaugeFillSeconds(2, 1), 30 / 1.35)); assert.ok(near(gaugeFillSeconds(2, 3), 30 / G.fastCap), 'Echo x2 and Brimming x3 (1.65): the cap, 1.6');
  assert.ok(near(gaugeFillSeconds(0, 9), 30 / 1.45), 'never more than three copies'); assert.ok(near(gaugeFillSeconds(2, 3, 2), 30 / G.fastCap), 'Swift inside the cap too');
  assert.ok(near(gaugeFillSeconds(0, 0, 1), 30 * H.swift.gauge)); assert.ok(near(gaugeFillSeconds(0, 0, 0, 1), 30 * H.heavy.gauge)); assert.ok(near(gaugeFillSeconds(2, 3, 0, 1), 30 / G.fastCap * H.heavy.gauge), 'Heavy after the cap');
  // in play: the same steady damage fills it 1.15 times as far with one copy (in any gear host)
  const fillBy = (glyphs: (string | null)[], armor: (string | null)[] = []) => { const { g, clock } = arena({ spikes: false, glyphs, armor }); idle(g, clock, 2); fill(g, 0); const e = g.enemies[0];
    for (let i = 0; i < 150; i++) { e.hp -= 1000 * DT; g.ascetic.rate = 1000; g.ascetic.rateW = 1; step(g, clock); } return asceticGauge(g); };
  const none = fillBy([]), one = fillBy(['brimming']), armor = fillBy([], ['brimming']), heavy = fillBy(['heavy']);
  assert.ok(near(one / none, 1.15, .01) && near(armor / none, 1.15, .01), `x1.15 (${one / none}, armor ${armor / none})`); assert.ok(near(heavy / none, 1 / H.heavy.gauge, .01), `Heavy slower (${heavy / none})`);
  const { s } = arena({ glyphs: ['brimming', 'echo', 'echo'] }); const row = gearReadout(s, 'primary').find((q: any) => q.id === 'gauge'); assert.ok(near(row.value, 30 / 1.35, 1e-9), `the gear card (${row.value})`);
  assert.equal(headdressGlyphs(s).brim, 1); assert.equal(meterGlyphCount(s), 1);
});

test('Brimming on the other meters: the Moon Phase\'s gauge, the Mage meter and the Rampart Staff\'s Ballast; at most three copies count', () => {
  const s: any = freshSave(); s.equipment.armor = normalizeSockets({ id: 'coat', name: 'Coat', slot: 'armor', power: 5, tier: 'relic', affixes: [] }); s.glyphs.brimming = 5;
  assert.equal(meterFillScale(s), 1); for (let i = 0; i < 3; i++) assert.ok(socketGlyph(s, 'armor', i, 'brimming').ok); assert.ok(near(meterFillScale(s), 1.45));
  s.equipment.primary = normalizeSockets({ ...SALVAGE, tier: 'rare' }); socketGlyph(s, 'melee', 0, 'brimming'); assert.equal(meterGlyphCount(s), 4); assert.ok(near(meterFillScale(s), 1.45), 'a fourth adds nothing');
  assert.equal(socketGlyph(s, 'ember-ring', 0, 'brimming').ok, false, 'not in a spell'); assert.ok(!glyphFitsHost('brimming', 'skill:rift-step') && glyphFitsHost('brimming', 'tool'));
  // the Moon Phase: a tap's gauge x the scale (moonbeam.ts reads game.meterFill)
  const moon = (k: number) => { const g: any = { save: { equipment: { primary: { id: MOONBEAM.key } }, activeWeaponSlot: 'primary', moonbeam: { v: 1, gauge: 0, uses: 0, daggers: 0 } }, player: { x: 0, y: 0, hp: 100, stamina: 100 }, enemies: [{ id: 'e0', x: 1, y: 0, hp: 1e4 }], area: 'test', map: { levelId: 'root' }, time: 0,
      moonbeamPower: () => 100, moonbeamReach: (n: number) => n, moonbeamCooldownScale: () => 1, moonbeamAim: (d: any) => d || { x: 1, y: 0 }, moonbeamChargeScale: () => 1, moonbeamRephraseOn: () => false, moonbeamOpen: () => true, moonbeamMove: () => true, moonbeamDrag() {},
      moonbeamBlow: (e: any, n: number) => { const a = Math.min(e.hp, n); e.hp -= a; return a; }, moonbeamVisual() {}, chargedRelease() {}, areaId: () => 'one', ...(k ? { meterFill: () => k } : {}) };
    moonbeamPress(g); for (let i = 0; i < 30; i++) { g.time += 10; tickMoonbeam(g, .01, g.time, { held: () => false }); } return g.save.moonbeam.gauge; };
  assert.equal(moon(0), MOONBEAM.gauge.tap); assert.ok(near(moon(1.3), MOONBEAM.gauge.tap * 1.3), `Moon Phase x1.3 (${moon(1.3)})`);
  // the Mage meter: each landed swing counts 1.45 hits; the part carried (save.mageMeter.part), every pip sooner
  const mage = (k: number, swings: number) => { const m: any = freshSave(); m.equipment.primary = { ...SALVAGE }; m.perception.aperture = 3255; m.farArray = { listeners: 1 }; ensureLattice(m); m.lattice.passives = [MAGE_MASTER.field];
    const g: any = { save: m, meterFill: () => k }; for (let i = 0; i < swings; i++) mageSwing(g, [{ id: 'x' }]); return m.mageMeter; };
  assert.deepEqual(mage(1, 2), { pips: 0, hits: 2 }); const q = mage(1.45, 2); assert.equal(q.pips, 0); assert.equal(q.hits, 2); assert.ok(near(q.part, .9, 1e-9), `the part carried (${q.part})`);
  assert.equal(mage(1.45, 3).pips, 1, 'three swings: a pip as before'); assert.equal(mage(1, 6).pips, 2); assert.equal(mage(1.45, 6).pips, 2); assert.equal(mage(1.45, 7).pips, 3, 'seven swings fill all three (nine without)'); assert.equal(mage(1, 7).pips, 2);
  assert.equal(mage(1.45, 30).part, undefined, 'full: nothing carried');
  assert.deepEqual(ensureMageMeter({ mageMeter: { pips: 1, hits: 1, part: .4 } } as any).mageMeter, { pips: 1, hits: 1, part: .4 }); assert.deepEqual(ensureMageMeter({ mageMeter: { pips: 1, hits: 1, part: 'x' } } as any).mageMeter, { pips: 1, hits: 1 }, 'a bad part dropped');
  // the Rampart Staff's Ballast: what she gains, and the second's rate with it
  const ballast = (brims: number) => { const r: any = freshSave(); r.seed = 'BRIM-RAMPART'; r.level = 40; r.stats = { Might: 1, Finesse: 1, Focus: 11, Vigor: 11, Resolve: 21 };
    r.equipment.primary = { id: RAMPART_ITEM.key, name: RAMPART_ITEM.name, slot: 'primary', power: 47, basePower: 47, upgradeRank: 0, property: RAMPART_ITEM.property, tier: 'relic', affixes: [], glyphs: Array.from({ length: 3 }, (_, i) => i < brims ? 'brimming' : null) };
    r.equipment.armor = { id: 'a', name: 'Armor', slot: 'armor', power: 47, affixes: [] }; const g: any = new Game(r, 0); g.map = { ...g.map, tiles: TILES(), width: 40, height: 40 }; g.area = 'dungeon'; g.enemies = [];
    for (let i = 0; i < 3; i++) g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} }, 1000 + i * 20);
    const got = (bucket: number) => { g.rampart.ballast = 0; g.rampart.bucket = bucket; rampartAbsorb(g, 5, 1100); return g.rampart.ballast; }; return [got(RAMPART_STAFF.ballast.rate), got(2)]; };
  const [open0, held0] = ballast(0), [open2, held2] = ballast(2); assert.ok(open0 > 2 && held0 === 2, `a blow's Ballast (${open0}), held to what is left of the second's rate (${held0})`);
  assert.ok(near(open2 / open0, 1.3, 1e-9), `x1.3 with two (${open0} -> ${open2})`); assert.ok(near(held2, 2 * 1.3, 1e-9), `and the rate with it (${held2})`);
});

test('Brimming drops and is forged like Gathered Breath: its own v3 stream (every earlier drop unchanged), 12 dust, the codex; saves additive at schema 14', () => {
  // the old rule, restated: the first stream, then the v2 Gathered Breath; Brimming only where both gave nothing
  const old = (seed: string, n: number) => { const h = hashSeed(`${seed}:glyph-drop:v1:kill:${n}`); if (h % 100 >= 12) return hashSeed(`${seed}:glyph-drop:v2:kill:${n}`) % 10000 >= CHARGE_GLYPH.drop * 10000 ? null : CHARGE_GLYPH.id; return GLYPH_V1_IDS[Math.floor(h / 100) % GLYPH_V1_IDS.length]; };
  const s: any = freshSave(); s.seed = 'BRIM-DROPS'; let brims = 0, nulls = 0;
  for (let n = 0; n < 40000; n++) { const was = old(s.seed, n), got = glyphDrop(s, 'kill', n); if (was !== null) assert.equal(got, was, `drop ${n} unchanged`); else { nulls++; if (got === 'brimming') brims++; else assert.ok(got === null || got === 'benison' /* 2026-12-28: Benison's own v4 stream, where all three gave nothing */); } }
  assert.ok(brims > 0 && Math.abs(brims / nulls - B.drop) < .004, `about 1% of the empty kills (${brims} of ${nulls})`); assert.equal(s.glyphs.brimming, brims); assert.equal(s.glyphCodex.glyphs.brimming, true);
  for (let n = 0; n < 200; n++) assert.notEqual(glyphDrop(s, 'guardian', n, true), 'brimming', 'never a guardian\'s certain glyph');
  // forged: 12 dust, once its pattern is known
  const f: any = freshSave(); f.glyphDust = 30; assert.equal(craftGlyph(f, 'brimming').ok, false, 'unknown pattern'); f.glyphCodex.glyphs.brimming = true;
  assert.equal(glyphDustCost('brimming'), B.dust); const c = craftGlyph(f, 'brimming'); assert.ok(c.ok); assert.equal(f.glyphDust, 18); assert.equal(f.glyphs.brimming, 1);
  // saves: an old save gains a zero count; a set copy and unknown fields are kept
  const o: any = freshSave(); delete o.glyphs.brimming; o.equipment.primary = { ...asceticItem(o, 0), glyphs: ['brimming', 'echo'], mystery: 'kept' };
  const m = migrateSave(JSON.parse(JSON.stringify(o))); assert.equal(m.version, 14); assert.equal(m.glyphs.brimming, 0); assert.deepEqual(m.equipment.primary.glyphs.slice(0, 2), ['brimming', 'echo']); assert.equal(m.equipment.primary.mystery, 'kept');
  assert.equal(freshSave().glyphs.brimming, 0); const e2 = ensureGlyphState({ glyphs: { brimming: 2.7, future: 3 }, equipment: {} } as any); assert.equal(e2.glyphs.brimming, 2); assert.equal(e2.glyphs.future, 3);
  assert.ok(!DUPLICATE_GLYPH_NOTE.ids.includes('brimming'), 'each copy adds (up to three)');
});

// One blow of each mode with `glyphs` in the Headdress: the Wave (Wave mode) or a tap Pop (Smite mode), the gauge full, her rate 1000.
function blow(spikes: boolean, glyphs: (string | null)[], foes: number[][], o: Opts = {}) {
  const k = arena({ spikes, glyphs, foes, ...o }); const { g, clock } = k; idle(g, clock, 2); fill(g, 1); k.g.player.hp = 50;
  const before = lostOf(g), xs = g.enemies.map((e: any) => e.x); if (spikes) assert.ok(g.asceticPress(clock.t, { x: 1, y: 0 })); else assert.ok(g.primaryAttack(clock.t, { x: 1, y: 0 }) || groundOn(g));
  return { ...k, lost: lostOf(g).map((v: number, i: number) => v - before[i]), moved: g.enemies.map((e: any, i: number) => xs[i] - e.x) };
}
const WAVE = 3000, POP = P.base * 1000; // one foe's blow: the Wave's 3 s of the rate, a full pop's .4 s

test('each glyph in the Headdress, in Wave mode and in Smite mode (Ignite, Chain, Pierce, Leech, Heavy, Swift, Volatile; the text for each mode)', () => {
  // Ignite: the struck foe burns (2 s after the Wave, 3 s after a pop)
  { const w = blow(false, ['ignite'], [[1.4, 0]]), b = w.g.enemies[0].glyphBurn; assert.ok(b && near(b.until - w.clock.t, H.ignite.wave.secs * 1000, 1e-9) && b.dps === Math.round(WAVE * H.ignite.wave.share), `Wave: a burn (${JSON.stringify(b)})`); }
  { const p = blow(true, ['ignite'], [[1.4, 0]]), b = p.g.enemies[0].glyphBurn; assert.ok(b && near(b.until - p.clock.t, H.ignite.pop.secs * 1000, 1e-9) && b.dps === Math.round(POP * H.ignite.pop.share), 'Smite: popped foes burn'); }
  { const n = blow(true, [], [[1.4, 0]]); assert.equal(n.g.enemies[0].glyphBurn, undefined, 'none without'); }
  // Chain: on to one foe beyond the reach
  const outW = [[1.4, 0], [ASCETIC.wave.radius + 1.2, 0]], outP = [[1.4, 0], [P.radius + 1.2, 0]];
  { const a = blow(false, ['chain'], outW), z = blow(false, [], outW); assert.equal(z.lost[1], 0); assert.ok(near(a.lost[1], WAVE * H.chain.wave, 1e-6), `Wave arcs (${a.lost[1]})`); }
  { const a = blow(true, ['chain'], outP), z = blow(true, [], outP); assert.equal(z.lost[1], 0); assert.ok(near(a.lost[1], POP * H.chain.pop, 1e-6), `a pop arcs (${a.lost[1]})`); }
  // Pierce: the Wave's blow runs on through the foe behind
  const line = [[3.4, 0], [4.7, 0]];
  { const a = blow(false, ['pierce'], line), z = blow(false, [], line); assert.equal(z.lost[1], 0); assert.ok(near(a.lost[1], WAVE * H.pierce.wave, 1e-6), `Wave skewers (${a.lost[1]})`); }
  // Leech: she heals a share of what it dealt (at least 1% of her health)
  { const a = blow(false, ['leech'], [[1.4, 0]]), z = blow(false, [], [[1.4, 0]]); assert.ok(a.g.player.hp - z.g.player.hp >= Math.floor(WAVE * H.leech.wave) - 1, `Wave heals (${a.g.player.hp} vs ${z.g.player.hp})`); }
  { const a = blow(true, ['leech', 'leech'], [[1.4, 0]]), z = blow(true, [], [[1.4, 0]]); assert.ok(a.g.player.hp - z.g.player.hp >= Math.floor(Math.max(POP * H.leech.pop, a.s.maxHp * H.leech.floor) * 2) - 1, 'a pop heals, a copy each'); }
  // Heavy and Swift: the blow, and the gauge (above)
  { const a = blow(false, ['heavy'], [[1.4, 0]]), b = blow(false, ['swift'], [[1.4, 0]]); assert.ok(near(a.lost[0], WAVE * H.heavy.damage, 1e-6) && near(b.lost[0], WAVE * H.swift.damage, 1e-6), `Wave ${a.lost[0]} / ${b.lost[0]}`); }
  { const a = blow(true, ['heavy', 'heavy'], [[1.4, 0]]), b = blow(true, ['swift'], [[1.4, 0]]); assert.ok(near(a.lost[0], POP * H.heavy.damage ** 2, 1e-6) && near(b.lost[0], POP * H.swift.damage, 1e-6), `Pop ${a.lost[0]} / ${b.lost[0]}`); }
  // Volatile: wider
  const wideW = [[ASCETIC.wave.radius + .6, 0]], wideP = [[P.radius + 1.5, 0]];
  { const a = blow(false, ['volatile'], wideW), z = blow(false, [], wideW); assert.equal(z.lost[0], 0); assert.ok(a.lost[0] > 0, 'a wider Wave'); }
  { const a = blow(true, ['volatile'], wideP), z = arena({ foes: wideP }); idle(z.g, z.clock, 2); fill(z.g, 1); assert.equal(z.g.asceticPress(z.clock.t, { x: 1, y: 0 }), false); assert.ok(a.lost[0] > 0, 'a wider Pop'); }
  // Smite mode: a spike arcs (Chain) and skewers (Pierce)
  const spike = (glyphs: string[], foes: number[][]) => { const { g, clock } = arena({ glyphs, foes }); idle(g, clock, 2); fill(g, 0); steady(g, 0); const e = g.enemies[0]; mine(g, e, smiteThreshold(e, 1000) * 1.05); step(g, clock); const hp = g.enemies[1].hp; idle(g, clock, 30); return hp - g.enemies[1].hp; };
  const th = smiteThreshold({ maxHp: HP }, 1000) * ASCETIC.spikes.damage;
  assert.ok(near(spike(['chain'], [[1.4, 0], [1.4, 1.5]]), th * H.chain.spike, 1e-6), 'a spike arcs to the foe beside it'); assert.equal(spike([], [[1.4, 0], [1.4, 1.5]]), 0);
  assert.ok(near(spike(['pierce'], [[1.4, 0], [2.6, 0]]), th * H.pierce.spike, 1e-6), 'a spike skewers the foe behind'); assert.equal(spike(['pierce'], [[1.4, 0], [.2, 0]]), 0, 'not the foe in front');
  // the text: a Headdress line for every melee-host glyph, changing with the mode
  for (const id of GLYPH_V1_IDS) { const w = headdressGlyphText(id, false), m = headdressGlyphText(id, true); assert.ok(w && m, id); if (id !== 'echo') assert.notEqual(w, m, `${id}: by mode`); }
  assert.match(headdressGlyphText('tether', false)!, /Encumbered/); assert.match(headdressGlyphText('still', true)!, /freeze/); assert.match(headdressGlyphText('brimming', true)!, /faster/);
});

test('Tether: every Headdress pull builds Encumbered (the Wave\'s, a pop\'s, a charged pop\'s, the awakened ground\'s); anchored foes are never moved and build nothing; no recursion', () => {
  const free = { fixed: false };
  { const w = blow(false, ['tether'], [[3, 0]], free), e = w.g.enemies[0]; assert.ok(near(w.moved[0], H.tether.wave, 1e-6), `the Wave draws it in (${w.moved[0]})`); assert.ok(near(pullMeterOf(e), WAVE * H.tether.build / (HP * .3), 1e-6), `Encumbered from the blow (${pullMeterOf(e)})`); }
  { const z = blow(false, [], [[3, 0]], free); assert.equal(z.moved[0], 0); assert.equal(pullMeterOf(z.g.enemies[0]), 0, 'no Tether: no pull, nothing built'); }
  { const p = blow(true, ['tether'], [[3, 0]], free); assert.ok(near(p.moved[0], H.tether.pop, 1e-6)); assert.ok(pullMeterOf(p.g.enemies[0]) > 0, 'a pop pulls and builds'); }
  { const p = blow(true, ['tether'], [[1.2, 0]], free); assert.ok(p.moved[0] < H.tether.pop && pullMeterOf(p.g.enemies[0]) > 0, 'never nearer than its rest; still a pull'); }
  // a charged pop pulls by itself (level 2: .5 tiles, level 3: 1), Tether or not
  { const { g, clock } = arena({ foes: [[4, 0]], fixed: false }); idle(g, clock, 2); fill(g, 1); const x = g.enemies[0].x; const r = charge(g, clock, 1.55); assert.equal(r.level, 3); assert.ok(near(x - g.enemies[0].x, C.pull[3], 1e-6), `a full charge draws it ${C.pull[3]} tile`); assert.ok(pullMeterOf(g.enemies[0]) > 0); }
  { const { g, clock } = arena({ foes: [[4, 0]], fixed: false, glyphs: ['tether'] }); idle(g, clock, 2); fill(g, 1); const x = g.enemies[0].x; charge(g, clock, 1.55); assert.ok(near(x - g.enemies[0].x, C.pull[3] + H.tether.pop, 1e-6), 'with Tether: both'); }
  // the awakened Tainted Ground's pull, no glyph needed
  { const { g, clock } = arena({ spikes: false, awake: true, foes: [[3, 0]], fixed: false }); idle(g, clock, 2); fill(g, 1); assert.ok(g.primaryAttack(clock.t, { x: 1, y: 0 }) || groundOn(g)); const m0 = pullMeterOf(g.enemies[0]);
    idle(g, clock, 40); assert.ok(pullMeterOf(g.enemies[0]) > m0, `the ground's pull builds it (${m0} -> ${pullMeterOf(g.enemies[0])})`); }
  // anchored (a boss): never moved, nothing built, by any of them
  { const a = blow(false, ['tether'], [[3, 0]], { fixed: true }); assert.equal(a.moved[0], 0); assert.equal(pullMeterOf(a.g.enemies[0]), 0); }
  { const { g, clock } = arena({ foes: [[4, 0]], glyphs: ['tether'] }); idle(g, clock, 2); fill(g, 1); const x = g.enemies[0].x; charge(g, clock, 1.55); assert.equal(g.enemies[0].x, x); assert.equal(pullMeterOf(g.enemies[0]), 0, 'anchored: nothing'); }
  // no recursion: three foes Encumbered at once by one pop, one pull each, and the proc pulls nothing more
  { const { g, clock } = arena({ foes: [[3, 0], [3, 1.5], [3, -1.5]], fixed: false, glyphs: ['tether'] }); idle(g, clock, 2); for (const e of g.enemies) e.maxHp = 40; fill(g, 1);
    let moves = 0, builds = 0; const mg = g.moveGrounded.bind(g), pb = g.pullBuild.bind(g); g.moveGrounded = (...a: any[]) => { moves++; return mg(...a); }; g.pullBuild = (...a: any[]) => { builds++; return pb(...a); };
    g.asceticPress(clock.t, { x: 1, y: 0 }); assert.equal(moves, 3); assert.equal(builds, 3); assert.ok(g.enemies.every((e: any) => encumberedLeft(e) > 0), 'all three Encumbered');
    const sm = g.enemies.map((e: any) => smiteOf(e)?.pool || 0); idle(g, clock, 5); assert.equal(moves, 3, 'no pull after'); assert.deepEqual(g.enemies.map((e: any) => smiteOf(e)?.pool || 0), sm, 'the pop and its pulls lay no Smite'); }
});

test('Still: the Great Sweep\'s freeze from the Headdress, to a proc in each mode; a charged pop builds more; bosses resist as they do', () => {
  { const w = blow(false, ['still'], [[1.4, 0]]); assert.ok(sweepFrozen(w.g.enemies[0]), 'Wave mode: one Wave freezes an ordinary foe'); }
  { const z = blow(false, [], [[1.4, 0]]); assert.ok(!z.g.enemies[0].sweepFreeze, 'none without'); }
  { const p = blow(true, ['still'], [[1.4, 0]]); assert.ok(sweepFrozen(p.g.enemies[0]), 'Smite mode: a pop freezes an ordinary foe'); }
  // a boss: a tap adds .5, a full charge x2 of it, toward its 6
  const boss = (secs: number) => { const { g, clock } = arena({ glyphs: ['still'] }); idle(g, clock, 2); g.enemies[0].boss = true; fill(g, 1); charge(g, clock, secs); return g.enemies[0].sweepFreeze; };
  const tap = boss(DT), full = boss(1.55); assert.ok(near(tap.build, H.still.pop, 1e-9) && !(tap.left > 0), `a boss resists (${JSON.stringify(tap)})`); assert.ok(near(full.build, H.still.pop * C.freeze[3], 1e-9), 'a full charge builds twice as much');
  { const { g, clock } = arena({ glyphs: ['still'] }); idle(g, clock, 2); g.enemies[0].boss = true; for (let i = 0; i < 6; i++) { fill(g, 1); charge(g, clock, 1.55); } assert.ok(sweepFrozen(g.enemies[0]), 'six full charges freeze a boss (need 6)'); }
  // spikes touch it too, and the eruptions in Wave mode
  { const { g, clock } = arena({ glyphs: ['still'] }); idle(g, clock, 2); fill(g, 0); steady(g, 0); const e = g.enemies[0]; e.boss = true; mine(g, e, smiteThreshold(e, 1000) * 2.05); step(g, clock); idle(g, clock, 30); assert.ok(near(e.sweepFreeze?.build, H.still.spike * 2, 1e-9), `two spikes (${e.sweepFreeze?.build})`); }
  { const { g, clock } = arena({ spikes: false, glyphs: ['still'], awake: true, foes: [[1.4, 0]] }); idle(g, clock, 2); g.enemies[0].boss = true; fill(g, 1); g.primaryAttack(clock.t, { x: 1, y: 0 }); const b0 = g.enemies[0].sweepFreeze.build;
    idle(g, clock, Math.round((ASCETIC.awakened.every + .1) / DT)); assert.ok(g.enemies[0].sweepFreeze.build > b0, 'an eruption adds its touch'); }
});

test('60 s of charged and tapped pops with every glyph, cooldowns wiped each frame: no NaN, bounded pools, nothing grows', () => {
  for (const spikes of [true, false]) {
    const { s, g, clock } = arena({ spikes, glyphs: ['ignite', 'chain', 'pierce', 'tether', 'still'], foes: [[1.5, 0], [2, 1], [-1, 2], [3, -1], [0, -3], [5, 0], [13, 0]], fixed: false, awake: !spikes });
    s.equipment.primary.glyphs = ['ignite', 'chain', 'pierce', 'tether', 'still']; idle(g, clock, 2); const spells = ['cinder-dart', 'fire-burst', 'ember-ring'];
    for (let i = 0; i < 60 / DT; i++) {
      s.magicSkills.cooldowns = {}; g.spellCooldownRemaining = 0; s.equippedSpell = spells[i % spells.length]; try { g.castSpell(s.equippedSpell); } catch { /* */ }
      g.toolReadyAt = 0; g.player.attackReadyAt = 0; g.fireSecondary(clock.t, { x: 1, y: 0 });
      const ph = i % 90; step(g, clock, ph === 0 || (!spikes && asceticGauge(g) >= 1), ph < 80); // a press, held 1.6 s, let go
      for (const e of g.enemies) if (e.hp < 1e6 || e.dead) { e.hp = 1e9; e.dead = false; }
      assert.ok(g.ascetic.spikes.length === ASCETIC.spikes.pool && g.ascetic.eruptions.length === ASCETIC.pools.eruptions);
    }
    for (const e of g.enemies) { assert.ok(Number.isFinite(e.hp) && Number.isFinite(e.x) && Number.isFinite(e.y), `${e.id}`); const q = smiteOf(e); if (q) assert.ok(Number.isFinite(q.pool) && Number.isFinite(q.smite)); }
    assert.ok(Number.isFinite(asceticGauge(g)) && Number.isFinite(asceticRate(g.ascetic))); assert.ok(g.projectiles.length < 400 && g.effects.length < 400 && (g.glyphVisuals || []).length < 200);
    if (spikes) assert.ok(g.ascetic.charged > 5, `charged pops (${g.ascetic.charged})`);
  }
});
