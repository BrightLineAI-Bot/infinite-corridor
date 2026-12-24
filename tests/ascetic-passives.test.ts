// The Ascetic's Headdress, two more passives (Tim, 2026-12-24). The held charge: while the Viscera gauge is full and the Wave not
// fired she deals +2% more (free with the Headdress, gone the moment the Wave fires). Viscera Spikes: a Transit Lattice passive,
// drawn in once a Headdress has been found, working only while it is worn: all her damage builds Smite on each foe; each threshold
// (3 s of her damage rate, within 2-25% of the foe's health) banks a spike, several from one big blow, at most 5; once her blows on
// it settle (0.22 s) they erupt under it 0.1 s apart, each 16% of the damage that filled it, +10% for each after the first.
// Never on their own. Numbers: ascetic-headdress.ts ASCETIC.held, .spikes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ASCETIC, ASCETIC_LOOK, asceticItem, asceticGauge, asceticRate, asceticTakenScale, groundOn, heldCharge, restoreAscetic, spikesLive, spikesOffered, smiteOf, smiteThreshold, drawAsceticEffects } from '../src/ascetic-headdress.ts';
import { SPIKE_CV, SPIKE_EFFECT_SLOTS, SPIKE_EFFECT_MODELS, spikeEffectPlan, spikeEffectTriangles, spikeEffectBudget, writeSpikeEffectSlot, SPIKE_EFFECT_TRIANGLES } from '../src/ascetic-spikes-cv.ts';
import { vulnScale } from '../src/hit-cast-passives.ts';
import { freshSave } from '../src/types.ts';
import { Game, gearReadout } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { toggleLatticePassive, latticePassiveGroups } from '../src/constellation.ts';
import { fieldForm, TOOL_FORM_KEYS, spikesOn, spikesSlotted, spikesIdle } from '../src/lattice-fields.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { drawRangedEffects } from '../src/combat-visuals.ts';

const DT = .02, S = ASCETIC.spikes, M = S.smite, KEY = S.key, HP = 1e5; // foes: a large pool of health that never runs out, read as 1e5 for the threshold
const TILES = () => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false }));
const SALVAGE = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 6, basePower: 6, upgradeRank: 0, property: 'steady' };
function arena({ spikes = true, worn = true, foes = [[1.4, 0]] as number[][], passives = [] as string[], lvl = 30 } = {}) {
  const s: any = freshSave(); s.seed = 'ASCETIC-PASSIVES'; s.level = lvl; s.stats = { Might: 6, Finesse: 4, Focus: 16, Vigor: 4, Resolve: 2 };
  s.equipment.primary = worn ? { ...asceticItem(s, 0), glyphs: [null, null, null] } : { ...SALVAGE, power: 0 };
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.extra = { passive: 3, echo: 0 };
  s.asceticHeaddress = { ...(s.asceticHeaddress || {}), v: 1, unlocked: true, finds: [] };
  s.lattice.passives = [...(spikes ? [KEY] : []), ...passives];
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: TILES() };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('rootBrute', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e9, maxHp: HP, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro: true, unique: true }));
  return { s, g, clock: { t: 1000 } };
}
const input = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const frame = (g: any, clock: any) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, input, clock.t); clock.t += DT * 1000; };
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const near = (a: number, b: number, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const fill = (g: any, gauge: number) => restoreAscetic(g, { v: 1, gauge, rate: 1000, rateW: 1, calm: 0, fighting: true, waves: 0, zone: null });
const hit = (g: any, clock: any, e: any, n: number) => { e.hp -= n; frame(g, clock); }; // health lost between frames: what the tick reads, from any source
const count = (g: any) => g.ascetic?.spikeCount || 0;


test('the tables: frozen, the held charge +2%, Smite\'s share, threshold, cap, the spikes\' share, chain, settle, gap, pool', () => {
  assert.ok(Object.isFrozen(ASCETIC.held) && Object.isFrozen(S) && Object.isFrozen(M) && Object.isFrozen(ASCETIC_LOOK.spike) && Object.isFrozen(SPIKE_CV));
  assert.equal(ASCETIC.held.bonus, .02);
  assert.deepEqual([M.share, M.every, M.floor, M.ceil, M.cap], [1, 3, .02, .25, 5]);
  assert.deepEqual([S.damage, S.chain, S.settle, S.gap, S.wait, S.reach, S.pool], [.16, .1, .22, .1, 1.2, 1.8, 10]);
  assert.ok(S.still < S.life, 'reduced motion: shorter');
  // the threshold: her rate x 3 s, never under 2% nor over 25% of the foe's health
  assert.equal(smiteThreshold({ maxHp: 1e5 }, 1000), 3000); assert.equal(smiteThreshold({ maxHp: 1e5 }, 10), 2000); assert.equal(smiteThreshold({ maxHp: 1e5 }, 1e6), 25000);
  assert.equal(smiteThreshold({ maxHp: 400 }, 1000), 100, 'a weakling: a quarter of its health'); assert.ok(Number.isFinite(smiteThreshold({}, NaN)));
});

test('the held charge: +2% only while the gauge is full and the Wave unfired; gone the moment it fires, or with the Headdress off', () => {
  const { s, g, clock } = arena({ spikes: false }); idle(g, clock, 2); const e = g.enemies[0];
  fill(g, .99); assert.ok(near(vulnScale(e, clock.t), 1 + ASCETIC.bonus), 'not yet full: the passive alone');
  g.ascetic.gauge = 1; assert.ok(heldCharge(g.ascetic)); assert.ok(near(vulnScale(e, clock.t), 1 + ASCETIC.bonus + ASCETIC.held.bonus), `full: ${vulnScale(e, clock.t)}`);
  idle(g, clock, 30); assert.equal(asceticGauge(g), 1, 'held: the gauge waits'); assert.ok(near(asceticTakenScale(e, clock.t), 1.07), 'and the bonus with it');
  const head = s.equipment.primary; s.equipment.primary = SALVAGE; assert.equal(vulnScale(e, clock.t), 1, 'taken off: nothing at once'); s.equipment.primary = head; frame(g, clock);
  g.primaryAttack(clock.t, { x: 1, y: 0 }); assert.ok(groundOn(g), 'the Wave fired');
  assert.ok(near(vulnScale(e, clock.t), 1 + ASCETIC.bonus), 'fired: gone the same instant (the ground\'s mark comes with the next tick)');
  frame(g, clock); assert.ok(near(vulnScale(e, clock.t), (1 + ASCETIC.bonus) * (1 + ASCETIC.ground.taken)), 'in the ground: the passive and the ground, no held bonus');
  const row = gearReadout(s, 'primary').find((q: any) => q.id === 'held'); assert.equal(row.value, 2); assert.match(row.text, /^\+2% more while the gauge is full/);
});

test('unlock and slotting: a Tools pick offered once a Headdress has been found; refused before; its card and its progression row', () => {
  assert.ok(TOOL_FORM_KEYS.includes(KEY)); assert.ok(latticePassiveGroups().find((q: any) => q.id === 'tools').keys.includes(KEY));
  const f = fieldForm(KEY); assert.equal(f.name, 'Viscera Spikes'); assert.match(f.text, /builds Smite/); assert.match(f.text, /16% of the damage that filled it/); assert.match(f.text, /Nothing without the Headdress/);
  const s: any = freshSave(); s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s);
  assert.equal(spikesOffered(s), false); const r = toggleLatticePassive(s, KEY); assert.equal(r.ok, false); assert.match(r.message, /Find the Ascetic's Headdress first/);
  s.asceticHeaddress = { v: 1, unlocked: true, finds: [] }; assert.ok(spikesOffered(s)); assert.ok(toggleLatticePassive(s, KEY).ok); assert.ok(spikesSlotted(s));
  s.asceticHeaddress.unlocked = false; assert.ok(spikesOffered(s), 'already set: it stays clearable'); assert.ok(toggleLatticePassive(s, KEY).ok); assert.ok(!spikesSlotted(s));
  const row = PROGRESSION_ROWS.find((q: any) => q.id === KEY); assert.ok(row, 'a progression row'); assert.match(JSON.stringify(row), /Headdress/);
});

test('no Smite and no spikes without the passive, or with it set and the Headdress off (the slot says so)', () => {
  for (const [spikes, worn] of [[false, true], [true, false]]) {
    const { s, g, clock } = arena({ spikes, worn }); idle(g, clock, 2); const e = g.enemies[0];
    for (let i = 0; i < 6; i++) { g.toolReadyAt = 0; g.player.attackReadyAt = 0; g.fireSecondary(clock.t, { x: 1, y: 0 }); idle(g, clock, 25); }
    for (let i = 0; i < 20; i++) hit(g, clock, e, 5e4); idle(g, clock, 60);
    assert.ok(1e9 - e.hp > 0, 'she deals damage'); assert.equal(count(g), 0); assert.equal(spikesLive(g), 0); assert.ok(!(smiteOf(e)?.smite > 0) && !(smiteOf(e)?.banked > 0));
    assert.equal(spikesIdle(s), spikes && !worn ? `Inactive: wear the ${ASCETIC.name}` : '');
  }
  const w = arena(); assert.ok(spikesOn(w.s)); assert.equal(spikesIdle(w.s), '', 'worn and set: nothing to say');
  // set aside mid-fight: Smite and the banked spikes go
  const { s, g, clock } = arena(); idle(g, clock, 2); fill(g, 0); const e = g.enemies[0]; hit(g, clock, e, 5e3); assert.ok(smiteOf(e).banked > 0 || smiteOf(e).smite > 0);
  s.lattice.passives = []; frame(g, clock); assert.equal(smiteOf(e).smite, 0); assert.equal(smiteOf(e).banked, 0); idle(g, clock, 40); assert.equal(count(g), 0);
});

test('Smite builds from every kind of hit: tool shots, spells, the Wave and damage over time; never from the spikes themselves', () => {
  const kinds: [string, (g: any, c: any) => void][] = [
    ['tool shots (Spark Coil)', (g, c) => { for (let i = 0; i < 3; i++) { g.toolReadyAt = 0; g.player.attackReadyAt = 0; g.fireSecondary(c.t, { x: 1, y: 0 }); idle(g, c, 12); } }],
    ['a spell (Cinder Dart)', (g, c) => { g.save.magicSkills.cooldowns = {}; g.spellCooldownRemaining = 0; g.save.equippedSpell = 'cinder-dart'; assert.ok(g.castSpell('cinder-dart')); idle(g, c, 40); }],
    ['the Viscera Wave', (g, c) => { g.ascetic.gauge = 1; g.primaryAttack(c.t, { x: 1, y: 0 }); assert.ok(groundOn(g)); idle(g, c, 2); }],
    ['damage over time', (g, c) => { const e = g.enemies[0]; for (let i = 0; i < 30; i++) hit(g, c, e, 7); }],
  ];
  for (const [name, act] of kinds) {
    const { g, clock } = arena(); idle(g, clock, 2); restoreAscetic(g, { v: 1, gauge: 0, rate: 1e6, rateW: 1, calm: 0, fighting: true, waves: 0, zone: null }); // a huge rate: the threshold at the foe's 25%, nothing banks
    const e = g.enemies[0], before = e.hp; act(g, clock); const lost = before - e.hp; frame(g, clock); const q = smiteOf(e); // the tick reads what was lost up to the frame before
    assert.ok(lost > 0, `${name}: deals damage`);
    if (name === 'the Viscera Wave') { assert.ok(q && q.banked === M.cap, `${name}: 3 s of a huge rate, a colossal blow: ${q?.banked} banked`); continue; } // the Wave is that rate: it fills the cap at once
    assert.ok(q && q.banked === 0 && near(q.smite, lost * M.share, 1e-6), `${name}: Smite ${q?.smite} for ${lost} lost`);
  }
  // the spikes' own damage never builds Smite: a release, then nothing more
  const { g, clock } = arena(); idle(g, clock, 2); fill(g, 0); const e = g.enemies[0]; g.ascetic.rate = 1000; g.ascetic.rateW = 1;
  const th = smiteThreshold(e, asceticRate(g.ascetic)); hit(g, clock, e, th * 2.5); assert.equal(smiteOf(e).banked, 2); const left = smiteOf(e).smite;
  idle(g, clock, 40); assert.equal(count(g), 2, 'two spikes'); assert.ok(near(smiteOf(e).smite, left, 1e-9), `Smite unchanged by them: ${smiteOf(e).smite} vs ${left}`); assert.equal(smiteOf(e).banked, 0);
});

test('threshold, overflow and cap: one big blow banks several at once, the overflow carries, never more than 5 a foe', () => {
  const { g, clock } = arena({ foes: [[1.4, 0], [1.6, 1.2]] }); idle(g, clock, 2); fill(g, 0); g.ascetic.rate = 1000; g.ascetic.rateW = 1;
  const [e, f] = g.enemies, th = smiteThreshold(e, 1000), rate = () => { g.ascetic.rate = 1000; g.ascetic.rateW = 1; }; // the threshold reads her rate before the blow: held steady here
  e.hp -= th * .6; frame(g, clock); const q0 = smiteOf(e); assert.equal(q0.banked, 0); assert.ok(near(q0.fill, .6, .02), `fill ${q0.fill}`);
  rate(); e.hp -= th * 2.9; frame(g, clock); const q1 = smiteOf(e); assert.equal(q1.banked, 3, 'one blow of 2.9 thresholds on top of .6: three banked'); assert.ok(near(q1.fill, .5, .05), `the overflow carries: ${q1.fill}`);
  rate(); f.hp -= th * 40; frame(g, clock); const q2 = smiteOf(f); assert.equal(q2.banked, M.cap, 'a colossal blow: at most 5'); assert.ok(q2.smite <= q2.threshold + 1e-6, 'and no more than one threshold held over');
});

test('the release: nothing while her blows keep landing; once they settle the banked spikes erupt 0.1 s apart, each a step stronger', () => {
  const { g, clock } = arena(); idle(g, clock, 2); fill(g, 0); g.ascetic.rate = 1000; g.ascetic.rateW = 1; const e = g.enemies[0], th = smiteThreshold(e, 1000);
  hit(g, clock, e, th * 3.05); assert.equal(smiteOf(e).banked, 3);
  for (let i = 0; i < 8; i++) hit(g, clock, e, 1); assert.equal(count(g), 0, 'still landing (every frame): held');
  const times: number[] = [], amounts: number[] = []; let hp = e.hp;
  for (let i = 0; i < 60 && times.length < 3; i++) { const n = count(g); frame(g, clock); if (count(g) > n) { times.push(clock.t); amounts.push(hp - e.hp); } hp = e.hp; }
  assert.equal(times.length, 3, 'three spikes'); const t0 = times[0] - (clock.t - (times.length ? 0 : 0));
  for (let i = 1; i < 3; i++) assert.ok(Math.abs(times[i] - times[i - 1] - S.gap * 1000) <= DT * 1000 + 1, `0.1 s apart: ${times[i] - times[i - 1]} ms`);
  const base = th * S.damage; for (let i = 0; i < 3; i++) assert.ok(near(amounts[i], base * (1 + S.chain * i), 1e-6), `spike ${i}: ${amounts[i]} vs ${base * (1 + S.chain * i)}`);
  void t0;
  // the settle: the first spike comes 0.22 s after the last blow (to a frame)
  const { g: h, clock: c2 } = arena(); idle(h, c2, 2); fill(h, 0); h.ascetic.rate = 1000; h.ascetic.rateW = 1; const k = h.enemies[0];
  hit(h, c2, k, smiteThreshold(k, 1000) * 1.2); const last = c2.t - DT * 1000; let first = 0; for (let i = 0; i < 40 && !first; i++) { frame(h, c2); if (count(h)) first = c2.t - DT * 1000; }
  assert.ok(first - last >= S.settle * 1000 && first - last <= S.settle * 1000 + 2 * DT * 1000, `settled ${first - last} ms`);
  // blows that never stop: the bank waits at most 1.2 s
  const { g: w, clock: c3 } = arena(); idle(w, c3, 2); fill(w, 0); w.ascetic.rate = 1000; w.ascetic.rateW = 1; const m = w.enemies[0];
  hit(w, c3, m, smiteThreshold(m, 1000) * 1.1); const b = c3.t; let at = 0; for (let i = 0; i < 100 && !at; i++) { hit(w, c3, m, 2); if (count(w)) at = c3.t; }
  assert.ok(at && at - b <= S.wait * 1000 + 3 * DT * 1000, `released while still struck after ${at - b} ms`);
});

test('a fallen foe\'s banked spikes curve into the nearest foe within reach; none near: they are lost', () => {
  const { g, clock } = arena({ foes: [[1.4, 0], [2.4, 0], [7, 0]] }); idle(g, clock, 2); fill(g, 0); g.ascetic.rate = 1000; g.ascetic.rateW = 1;
  const [k, n2, far] = g.enemies; k.hp -= smiteThreshold(k, 1000) * 2.2; frame(g, clock); assert.equal(smiteOf(k).banked, 2);
  k.dead = true; const hp = n2.hp, fh = far.hp; idle(g, clock, 30);
  assert.equal(count(g), 2); assert.ok(hp - n2.hp > 0, 'the nearest took them'); assert.equal(far.hp, fh);
  assert.ok(g.ascetic.spikes.some((q: any) => q.curve), 'drawn curving from where it fell');
  const { g: lone, clock: c2 } = arena({ foes: [[1.4, 0], [7, 0]] }); idle(lone, c2, 2); fill(lone, 0); lone.ascetic.rate = 1000; lone.ascetic.rateW = 1;
  const [a, b] = lone.enemies; a.hp -= smiteThreshold(a, 1000) * 2.2; frame(lone, c2); a.dead = true; const bh = b.hp; idle(lone, c2, 30);
  assert.equal(count(lone), 0, 'none within reach: lost'); assert.equal(b.hp, bh);
});

test('a spike is a plain blow: no landHit, no multiples (the +5% and the held +2% are not taken again)', () => {
  const { g, clock } = arena(); idle(g, clock, 2); fill(g, 1); g.ascetic.rate = 1000; g.ascetic.rateW = 1; const e = g.enemies[0];
  let lands = 0; const own = g.landHit.bind(g); g.landHit = (...a: any[]) => { lands++; return own(...a); };
  const th = smiteThreshold(e, 1000); hit(g, clock, e, th * 1.01); let hp = e.hp; for (let i = 0; i < 30 && !count(g); i++) { hp = e.hp; frame(g, clock); }
  assert.ok(near(hp - e.hp, th * S.damage, 1e-6), `${hp - e.hp} vs ${th * S.damage}`); assert.equal(lands, 0);
});

test('60 s of every spell and tool shot with cooldowns wiped each frame, the Wave as it fills: no NaN, bounded pools', () => {
  const { s, g, clock } = arena({ foes: [[1.5, 0], [2, 1], [-1, 2], [3, -1], [0, -3]] }); idle(g, clock, 2);
  const spells = ['cinder-dart', 'fire-burst', 'ember-ring', 'grave-sun', 'gravity-well', 'stillpoint'];
  for (let i = 0; i < 60 / DT; i++) {
    s.magicSkills.cooldowns = {}; g.spellCooldownRemaining = 0; s.equippedSpell = spells[i % spells.length]; try { g.castSpell(s.equippedSpell); } catch { /* a spell the save lacks */ }
    g.toolReadyAt = 0; g.player.attackReadyAt = 0; g.fireSecondary(clock.t, { x: 1, y: (i % 7 - 3) / 7 });
    if (asceticGauge(g) >= 1) g.primaryAttack(clock.t, { x: 1, y: 0 }); frame(g, clock);
    for (const e of g.enemies) if (e.hp < 1e6 || e.dead) { e.hp = 1e9; e.dead = false; }
    assert.ok(spikesLive(g) <= S.pool);
    for (const e of g.enemies) { const q = smiteOf(e); if (q) assert.ok(q.banked <= M.cap && Number.isFinite(q.smite) && q.releasing <= M.cap); }
  }
  const K = g.ascetic; assert.equal(K.spikes.length, S.pool); assert.ok(K.spikeCount > 10 && Number.isFinite(K.spikeDealt), `${K.spikeCount} spikes`);
  for (const f of K.spikes) for (const v of [f.life, f.x, f.y, f.tx, f.ty]) assert.ok(Number.isFinite(v));
  for (const e of g.enemies) assert.ok(Number.isFinite(e.hp) && Number.isFinite(e.x));
  assert.ok(g.projectiles.length < 400 && g.effects.length < 400);
});

// Sustained DPS: the Headdress with a tool (the Spark Coil, pressed as it is ready) and a spell (Cinder Dart, cast as it is ready),
// the Wave fired as it fills; one standing foe for 40 s, and a pack of five for 30 s. Viscera Spikes against Tempo in the same slot.
// (Tim's own build, the power suit, the Aether Orrery, Fire Burst and three buffs, is measured by a scratch harness: the report.)
function dps(passives: string[], pack: boolean) {
  const foes = pack ? [[1.6, 0], [2.2, .8], [2.2, -.8], [3, .4], [3, -.4]] : [[1.6, 0]];
  const { s, g, clock } = arena({ spikes: false, passives, foes }); idle(g, clock, 2); s.equippedSpell = 'cinder-dart';
  if (pack) for (const e of g.enemies) e.maxHp = 4000; // a pack of ordinary foes; one foe a boss-sized pool
  const secs = pack ? 30 : 40; for (let i = 0; i < secs / DT; i++) {
    g.fireSecondary(clock.t, { x: 1, y: 0 }); try { g.castSpell('cinder-dart'); } catch { /* */ } if (asceticGauge(g) >= 1) g.primaryAttack(clock.t, { x: 1, y: 0 });
    frame(g, clock); for (const e of g.enemies) e.dead = false;
  }
  return g.enemies.reduce((n: number, e: any) => n + (1e9 - e.hp), 0) / secs;
}
test('the measured gain: Viscera Spikes add 12-25% sustained DPS to the Headdress build, alone and on a pack, and stay a choice against Tempo', (t) => {
  for (const pack of [false, true]) {
    const none = dps([], pack), spikes = dps([KEY], pack), tempo = dps(['field:tempo'], pack), gain = spikes / none - 1, tg = tempo / none - 1;
    t.diagnostic(`${pack ? 'pack' : 'one foe'}: none ${Math.round(none)}, Viscera Spikes ${Math.round(spikes)} (+${(gain * 100).toFixed(1)}%), Tempo ${Math.round(tempo)} (+${(tg * 100).toFixed(1)}%)`);
    assert.ok(gain >= .12 && gain <= .25, `${pack ? 'pack' : 'one foe'}: +${(gain * 100).toFixed(1)}% (${Math.round(none)} -> ${Math.round(spikes)})`);
    assert.ok(Math.abs(gain - tg) <= .15, `${pack ? 'pack' : 'one foe'}: Spikes +${(gain * 100).toFixed(1)}% vs Tempo +${(tg * 100).toFixed(1)}%: neither a trap nor a strict upgrade`);
  }
});

// A canvas that records every number it is handed (and fails on a non-finite one).
function mockCtx() { const bad: string[] = []; let calls = 0;
  const ctx: any = new Proxy({}, { get(t: any, k: string) { if (k in t) return t[k]; if (k === 'canvas') return { width: 800, height: 800 }; if (k === 'measureText') return () => ({ width: 10 });
    if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} }); return (...a: any[]) => { calls++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${k}(${a.join(',')})`); }; },
    set(t: any, k: string, v: any) { if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${k}=${v}`); t[k] = v; return true; } });
  return { ctx, bad, calls: () => calls }; }
// Three banked on one foe and two on a foe that falls (they curve to the first): a release under way.
const raise = (g: any, clock: any) => { fill(g, 0); g.ascetic.rate = 1000; g.ascetic.rateW = 1; const [a, b] = g.enemies; a.hp -= smiteThreshold(a, 1000) * 3.4; b.hp -= smiteThreshold(b, 1000) * 2.1; frame(g, clock); b.dead = true; };

test('Standard View: Smite rings, banked beads and every phase of a spike (straight and curved) draw with no NaN; reduced motion holds them still and shorter', () => {
  for (const reduce of [false, true]) {
    const { g, clock } = arena({ foes: [[1.4, 0], [2.6, .4]] }); idle(g, clock, 2); g.presentation = { reduceMotion: reduce }; raise(g, clock);
    const at = (q: any) => [400 + (q.x - g.player.x) * 40, 400 + (q.y - g.player.y) * 40];
    let std = 0, flat = 0, most = 0; for (let i = 0; i < 60; i++) { const m = mockCtx(), fl = mockCtx(); drawAsceticEffects(m.ctx, g, at, 40, i * .02); drawAsceticEffects(fl.ctx, g, at, 40, i * .02, {} as any); assert.deepEqual(m.bad, []); assert.deepEqual(fl.bad, []); std += m.calls(); flat += fl.calls(); most = Math.max(most, spikesLive(g)); frame(g, clock); }
    for (const f of g.ascetic.spikes) if (f.seq) assert.equal(f.max, reduce ? S.still : S.life);
    assert.ok(most >= 2, `spikes stood together: ${most}`); assert.ok(std > flat, 'the standing spikes are drawn only in Standard View'); assert.equal(spikesLive(g), 0, 'and gone after their life');
    assert.equal(count(g), 5, 'three, then the fallen foe\'s two into its neighbour');
    const m = mockCtx(); raise(g, clock); drawRangedEffects(m.ctx, g, 412, 860); assert.deepEqual(m.bad, []);
  }
});

test('Close View: solid spikes from a fixed slot pool under each tier\'s budget; finite and bounded; fewer slots and no side spikes with reduced motion', () => {
  for (const k of Object.keys(SPIKE_EFFECT_MODELS)) { assert.ok(spikeEffectTriangles(k) > 0 && spikeEffectTriangles(k) <= 16, k); assert.ok(SPIKE_EFFECT_MODELS[k].every(Number.isFinite)); }
  assert.ok(SPIKE_CV.budget.low < SPIKE_CV.budget.balanced && SPIKE_CV.budget.balanced < SPIKE_CV.budget.full && SPIKE_CV.budget.full === SPIKE_EFFECT_TRIANGLES && SPIKE_EFFECT_TRIANGLES <= 1000);
  const { g, clock } = arena({ foes: Array.from({ length: 10 }, (_, i) => [1.5 + (i % 5) * .6, (i < 5 ? -.6 : .6)]) }); idle(g, clock, 2); fill(g, 0); g.ascetic.rate = 1000; g.ascetic.rateW = 1;
  const out = new Float32Array(SPIKE_EFFECT_TRIANGLES * 3 * 10 + 30), seen = new Set(); let most = 0, mostReduced = 0;
  for (let f = 0; f < 150; f++) {
    if (f % 30 === 0) for (const e of g.enemies) e.hp -= smiteThreshold(e, 1000) * 3.2;
    if (f === 60) g.enemies[9].dead = true; // a fallen foe: its spikes curve
    frame(g, clock);
    for (const tier of ['full', 'balanced', 'low']) for (const reduce of [false, true]) {
      const n = spikeEffectPlan(g, reduce, tier); assert.ok(n <= (reduce ? SPIKE_CV.reduced : SPIKE_CV.slots)); if (reduce) mostReduced = Math.max(mostReduced, n); else most = Math.max(most, n);
      let tri = 0, off = 0; for (let i = 0; i < n; i++) { const Sl = SPIKE_EFFECT_SLOTS[i]; seen.add(Sl.kind); tri += spikeEffectTriangles(Sl.kind); off = writeSpikeEffectSlot(out, off, out.length, Sl); }
      assert.ok(tri <= spikeEffectBudget(tier), `${tier}: ${tri}`); assert.ok(off <= out.length); for (let i = 0; i < off; i++) if (!Number.isFinite(out[i])) assert.fail(`NaN at ${i}`);
    }
  }
  for (const k of ['flesh', 'fleshTop', 'bone']) assert.ok(seen.has(k), k); assert.ok(most > mostReduced, `fewer with reduced motion (${mostReduced} < ${most})`);
  assert.equal(SPIKE_EFFECT_SLOTS.length, SPIKE_CV.slots, 'the pool never grows');
});
