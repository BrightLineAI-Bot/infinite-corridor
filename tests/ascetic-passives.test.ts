// The Ascetic's Headdress, two more passives (Tim, 2026-12-24). The gauge bonus: while it is worn she deals up to +5% more as the
// Viscera gauge fills (0 empty, +5% full, held full it stays; the Wave spends it). The gauge fills faster from bursts (a burst counting
// up to 2.5 s more of her rate). Viscera Spikes: a Transit Lattice passive, drawn in once a Headdress has been found, working only while it
// is worn: her own damage (never a hazard's or another creature's) builds Smite on each foe; each threshold
// (3 s of her damage rate, within 2-25% of the foe's health) banks a spike, several from one big blow, at most 5; once her blows on
// it settle (0.22 s) they erupt under it 0.1 s apart, each 16% of the damage that filled it, +10% for each after the first.
// Never on their own. Numbers: ascetic-headdress.ts ASCETIC.charge, .gauge, .spikes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ASCETIC, ASCETIC_LOOK, asceticItem, asceticGauge, asceticRate, asceticTakenScale, groundOn, gaugeBonus, gaugeGain, restoreAscetic, savedAscetic, spikesLive, spikesOffered, smiteOf, smiteThreshold, drawAsceticEffects, asceticImbueHit, popScale, asceticReadiness } from '../src/ascetic-headdress.ts';
import { SPIKE_CV, SPIKE_EFFECT_SLOTS, SPIKE_EFFECT_MODELS, spikeEffectPlan, spikeEffectTriangles, spikeEffectBudget, writeSpikeEffectSlot, SPIKE_EFFECT_TRIANGLES } from '../src/ascetic-spikes-cv.ts';
import { vulnScale } from '../src/hit-cast-passives.ts';
import { freshSave } from '../src/types.ts';
import { Game, gearReadout } from '../src/game.ts';
import { wayfarerDamage } from '../src/combat.ts';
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
// Her own damage, as every blow of hers reports it (game.ts asceticOwn, astralPlayerHit's hook); `stray` health lost from no blow of hers.
const mine = (g: any, e: any, n: number) => { const before = Math.max(0, e.hp); e.hp -= n; g.asceticOwn(e, before - Math.max(0, e.hp)); };
const hit = (g: any, clock: any, e: any, n: number) => { mine(g, e, n); frame(g, clock); };
const count = (g: any) => g.ascetic?.spikeCount || 0;


test('the tables: frozen, the gauge bonus up to +5%, the faster gauge, Smite\'s share, threshold, cap, the spikes\' share, chain, settle, gap, pool', () => {
  assert.ok(Object.isFrozen(ASCETIC.charge) && Object.isFrozen(S) && Object.isFrozen(M) && Object.isFrozen(ASCETIC_LOOK.spike) && Object.isFrozen(SPIKE_CV));
  assert.equal(ASCETIC.charge.top, .05); assert.deepEqual([ASCETIC.gauge.fillSecs, ASCETIC.gauge.burst], [30, 2.5]);
  assert.ok(near(gaugeGain(1e6, .02, 100, 30), (ASCETIC.gauge.fillCap * .02 + 2.5) / 30), 'one frame\'s blow counts up to 2.5 s of her rate past the old cap'); assert.ok(near(gaugeGain(1e6, .02, 100, 30, 0), ASCETIC.gauge.fillCap * .02 / 30), 'the allowance spent: the old cap'); assert.ok(near(gaugeGain(100, 1, 100, 30), 1 / 30), 'steady: unchanged');
  assert.deepEqual([M.share, M.every, M.floor, M.ceil, M.cap], [1, 3, .02, .25, 5]);
  assert.deepEqual([S.damage, S.chain, S.settle, S.gap, S.wait, S.reach, S.pool], [.16, .1, .22, .1, 1.2, 1.8, 10]);
  assert.ok(S.still < S.life, 'reduced motion: shorter');
  // the threshold: her rate x 3 s, never under 2% nor over 25% of the foe's health
  assert.equal(smiteThreshold({ maxHp: 1e5 }, 1000), 3000); assert.equal(smiteThreshold({ maxHp: 1e5 }, 10), 2000); assert.equal(smiteThreshold({ maxHp: 1e5 }, 1e6), 25000);
  assert.equal(smiteThreshold({ maxHp: 400 }, 1000), 100, 'a weakling: a quarter of its health'); assert.ok(Number.isFinite(smiteThreshold({}, NaN)));
});

test('the gauge bonus: up to +5% rising with the gauge (none empty, half at half); held full it stays; the Wave spends it; off with the Headdress', () => {
  const { s, g, clock } = arena({ spikes: false }); idle(g, clock, 2); const e = g.enemies[0];
  fill(g, 0); assert.equal(gaugeBonus(g.ascetic), 0); assert.ok(near(vulnScale(e, clock.t), 1 + ASCETIC.bonus), 'empty: the passive alone');
  fill(g, .5); assert.ok(near(vulnScale(e, clock.t), 1 + ASCETIC.bonus + .025), `half: +2.5% (${vulnScale(e, clock.t)})`);
  fill(g, 1); assert.ok(near(vulnScale(e, clock.t), 1 + ASCETIC.bonus + ASCETIC.charge.top), `full: +5% (${vulnScale(e, clock.t)})`);
  idle(g, clock, 30); assert.equal(asceticGauge(g), 1, 'held: the gauge waits'); assert.ok(near(asceticTakenScale(e, clock.t), 1.1), 'and the bonus with it');
  const head = s.equipment.primary; s.equipment.primary = SALVAGE; assert.equal(vulnScale(e, clock.t), 1, 'taken off: nothing at once'); s.equipment.primary = head; frame(g, clock);
  g.primaryAttack(clock.t, { x: 1, y: 0 }); assert.ok(groundOn(g), 'the Wave fired');
  assert.ok(near(vulnScale(e, clock.t), 1 + ASCETIC.bonus), 'fired: the gauge spent, the bonus with it (the ground\'s mark comes with the next tick)');
  frame(g, clock); assert.ok(near(vulnScale(e, clock.t), (1 + ASCETIC.bonus) * (1 + ASCETIC.ground.taken)), 'in the ground: the passive and the ground, no gauge bonus');
  const row = gearReadout(s, 'primary').find((q: any) => q.id === 'charge'); assert.equal(row.value, 5); assert.match(row.text, /^up to \+5%/);
});

test('unlock and slotting: a Tools pick offered once a Headdress has been found; refused before; its card and its progression row', () => {
  assert.ok(TOOL_FORM_KEYS.includes(KEY)); assert.ok(latticePassiveGroups().find((q: any) => q.id === 'tools').keys.includes(KEY));
  const f = fieldForm(KEY); assert.equal(f.name, 'Viscera Spikes'); assert.match(f.text, /replaces the Viscera Wave with Smite Pop/); assert.match(f.text, /16% of the damage that filled it/); assert.match(f.text, /Nothing without the Headdress/);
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
  // set aside mid-fight (Tim: "the smites shouldn't disappear"): Smite and the banked spikes wait; nothing releases, nothing builds; set again, they work at once
  const { s, g, clock } = arena(); idle(g, clock, 2); fill(g, 0); g.ascetic.rate = 1000; g.ascetic.rateW = 1; const e = g.enemies[0]; hit(g, clock, e, smiteThreshold(e, 1000) * 2.2);
  const q0 = smiteOf(e); assert.equal(q0.banked, 2); assert.ok(q0.pool > 0);
  s.lattice.passives = []; idle(g, clock, 40); const q1 = smiteOf(e); assert.equal(q1.banked, 2, 'banked spikes kept'); assert.ok(near(q1.pool, q0.pool, 1e-9), 'Smite kept'); assert.equal(count(g), 0, 'and none released');
  hit(g, clock, e, 5000); assert.ok(near(smiteOf(e).pool, q0.pool, 1e-9), 'set aside: her blows lay none');
  s.lattice.passives = [KEY]; idle(g, clock, 30); assert.equal(count(g), 2, 'set again: they erupt');
});

test('Smite builds from every kind of her hits (tool shots, spells, her burns); never from another creature, a hazard or the spikes themselves', () => {
  const kinds: [string, (g: any, c: any) => void][] = [
    ['tool shots (Spark Coil)', (g, c) => { for (let i = 0; i < 3; i++) { g.toolReadyAt = 0; g.player.attackReadyAt = 0; g.fireSecondary(c.t, { x: 1, y: 0 }); idle(g, c, 12); } }],
    ['a spell (Cinder Dart)', (g, c) => { g.save.magicSkills.cooldowns = {}; g.spellCooldownRemaining = 0; g.save.equippedSpell = 'cinder-dart'; assert.ok(g.castSpell('cinder-dart')); idle(g, c, 40); }],
    ['her burn (a glyph burn ticking)', (g, c) => { const e = g.enemies[0]; e.glyphBurn = { until: c.t + 1000, dps: 300, tick: 0 }; idle(g, c, 40); }],
  ];
  for (const [name, act] of kinds) {
    const { g, clock } = arena(); idle(g, clock, 2); restoreAscetic(g, { v: 1, gauge: 0, rate: 1e6, rateW: 1, calm: 0, fighting: true, waves: 0, zone: null }); // a huge rate: the threshold at the foe's 25%, nothing banks
    const e = g.enemies[0], before = e.hp; act(g, clock); const lost = before - e.hp; frame(g, clock); const q = smiteOf(e); // the tick reads what was lost up to the frame before
    assert.ok(lost > 0, `${name}: deals damage`);
    assert.ok(q && q.banked === 0 && near(q.smite, lost * M.share, 1e-6), `${name}: Smite ${q?.smite} for ${lost} lost`);
  }
  // not hers: health lost to a hazard or another creature (no blow of hers reports it) builds nothing
  { const { g, clock } = arena(); idle(g, clock, 2); fill(g, 0); const e = g.enemies[0]; for (let i = 0; i < 30; i++) { e.hp -= 5000; frame(g, clock); }
    assert.ok(!(smiteOf(e)?.smite > 0) && !(smiteOf(e)?.banked > 0)); idle(g, clock, 40); assert.equal(count(g), 0); }
  // the spikes' own damage never builds Smite: a release, then nothing more
  const { g, clock } = arena(); idle(g, clock, 2); fill(g, 0); const e = g.enemies[0]; g.ascetic.rate = 1000; g.ascetic.rateW = 1;
  const th = smiteThreshold(e, asceticRate(g.ascetic)); hit(g, clock, e, th * 2.5); assert.equal(smiteOf(e).banked, 2); const left = smiteOf(e).smite;
  idle(g, clock, 40); assert.equal(count(g), 2, 'two spikes'); assert.ok(near(smiteOf(e).smite, left, 1e-9), `Smite unchanged by them: ${smiteOf(e).smite} vs ${left}`); assert.equal(smiteOf(e).banked, 0);
});

test('threshold, overflow and cap: one big blow banks several at once, the overflow carries, never more than 5 a foe', () => {
  const { g, clock } = arena({ foes: [[1.4, 0], [1.6, 1.2]] }); idle(g, clock, 2); fill(g, 0); g.ascetic.rate = 1000; g.ascetic.rateW = 1;
  const [e, f] = g.enemies, th = smiteThreshold(e, 1000), rate = () => { g.ascetic.rate = 1000; g.ascetic.rateW = 1; }; // the threshold reads her rate before the blow: held steady here
  mine(g, e, th * .6); frame(g, clock); const q0 = smiteOf(e); assert.equal(q0.banked, 0); assert.ok(near(q0.fill, .6, .02), `fill ${q0.fill}`);
  rate(); mine(g, e, th * 2.9); frame(g, clock); const q1 = smiteOf(e); assert.equal(q1.banked, 3, 'one blow of 2.9 thresholds on top of .6: three banked'); assert.ok(near(q1.fill, .5, .05), `the overflow carries: ${q1.fill}`);
  rate(); mine(g, f, th * 40); frame(g, clock); const q2 = smiteOf(f); assert.equal(q2.banked, M.cap, 'a colossal blow: at most 5'); assert.ok(q2.smite <= q2.threshold + 1e-6, 'and no more than one threshold held over');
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
  const [k, n2, far] = g.enemies; mine(g, k, smiteThreshold(k, 1000) * 2.2); frame(g, clock); assert.equal(smiteOf(k).banked, 2);
  k.dead = true; const hp = n2.hp, fh = far.hp; idle(g, clock, 30);
  assert.equal(count(g), 2); assert.ok(hp - n2.hp > 0, 'the nearest took them'); assert.equal(far.hp, fh);
  assert.ok(g.ascetic.spikes.some((q: any) => q.curve), 'drawn curving from where it fell');
  const { g: lone, clock: c2 } = arena({ foes: [[1.4, 0], [7, 0]] }); idle(lone, c2, 2); fill(lone, 0); lone.ascetic.rate = 1000; lone.ascetic.rateW = 1;
  const [a, b] = lone.enemies; mine(lone, a, smiteThreshold(a, 1000) * 2.2); frame(lone, c2); a.dead = true; const bh = b.hp; idle(lone, c2, 30);
  assert.equal(count(lone), 0, 'none within reach: lost'); assert.equal(b.hp, bh);
});

test('a spike is a plain blow: no landHit, no multiples (the +5% and the gauge bonus are not taken again)', () => {
  const { g, clock } = arena(); idle(g, clock, 2); fill(g, 1); g.ascetic.rate = 1000; g.ascetic.rateW = 1; const e = g.enemies[0];
  let lands = 0; const own = g.landHit.bind(g); g.landHit = (...a: any[]) => { lands++; return own(...a); };
  const th = smiteThreshold(e, 1000); hit(g, clock, e, th * 1.01); let hp = e.hp; for (let i = 0; i < 30 && !count(g); i++) { hp = e.hp; frame(g, clock); }
  assert.ok(near(hp - e.hp, th * S.damage, 1e-6), `${hp - e.hp} vs ${th * S.damage}`); assert.equal(lands, 0);
});

test('60 s of every spell and tool shot with cooldowns wiped each frame, Smite Pop as it fills: no NaN, bounded pools', () => {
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

test('Imbue Weapon with the Headdress: half its magic on every hit it does not already reach; ends with Imbue or the Headdress; never compounds', () => {
  const { s, g, clock } = arena({ spikes: true, foes: [[1.4, 0], [2, 1]] }); idle(g, clock, 2); const [e, f] = g.enemies, T = { glyphHost: 'tool' }, SP = { glyphHost: 'spell' };
  assert.equal(ASCETIC.imbue.share, .5); assert.equal(asceticImbueHit(g, e, clock.t, T), 0, 'Imbue not running: nothing');
  g.imbueUntil = clock.t + 20000; const full = g.imbueBonus(clock.t); assert.ok(full > 0, 'Focus 16: Imbue carries magic');
  const want = Math.max(0, e.hp) - Math.max(0, e.hp - wayfarerDamage(full * .5));
  for (const src of [T, SP, null]) { const hp = e.hp; const a = asceticImbueHit(g, e, clock.t, src); assert.ok(near(a, want, 1e-9) && near(hp - e.hp, want, 1e-9), `${JSON.stringify(src)}: half Imbue (${a} vs ${want})`); }
  for (const src of ['melee', { melee: true }, { brawler: true, glyphHost: 'tool' }, { glyphHost: 'tool', echo: true }, { glyphHost: 'tool', minor: true }, { glyphHost: 'tool', shard: true }, { hostile: true }])
    assert.equal(asceticImbueHit(g, e, clock.t, src as any), 0, `already reached or not a new hit of hers: ${JSON.stringify(src)}`);
  // a real tool shot carries it (landHit), once a hit: Spark Coil with and without Imbue
  const shot = (imbue: boolean) => { const a = arena({ spikes: false }); idle(a.g, a.clock, 2); if (imbue) a.g.imbueUntil = a.clock.t + 1e6; const q = a.g.enemies[0], hp = q.hp; let n = 0; const lh = a.g.landHit.bind(a.g); a.g.landHit = (...x: any[]) => { n++; return lh(...x); };
    for (let i = 0; i < 4; i++) { a.g.toolReadyAt = 0; a.g.player.attackReadyAt = 0; a.g.fireSecondary(a.clock.t, { x: 1, y: 0 }); idle(a.g, a.clock, 25); } return { lost: hp - q.hp, n, per: wayfarerDamage(a.g.imbueBonus(a.clock.t - 1) * .5) }; };
  const plain = shot(false), imb = shot(true); assert.ok(imb.n > 0 && plain.n === imb.n, 'the same hits'); assert.ok(near(imb.lost - plain.lost, imb.n * imb.per, .02), `each hit +${imb.per}: ${imb.lost - plain.lost} over ${imb.n} hits`);
  // it is her damage: Smite reads it; and no landHit, so it never feeds itself
  fill(g, 0); idle(g, clock, 1); let lands = 0; const lh = g.landHit.bind(g); g.landHit = (...x: any[]) => { lands++; return lh(...x); };
  g.ascetic.rate = 1e6; g.ascetic.rateW = 1; const s0 = smiteOf(f)?.smite || 0; const a1 = asceticImbueHit(g, f, clock.t, T); frame(g, clock); assert.ok(near((smiteOf(f)?.smite || 0) - s0, a1, 1e-6), 'Smite counts it'); assert.equal(lands, 0, 'no landHit: no recursion');
  // the Wave carries it, a spike never does
  const { g: w, clock: c2 } = arena({ spikes: false }); idle(w, c2, 2); restoreAscetic(w, { v: 1, gauge: 1, rate: 1000, rateW: 1, calm: 0, fighting: true, waves: 0, zone: null }); w.imbueUntil = c2.t + 1e6;
  const q = w.enemies[0], hp0 = q.hp; w.primaryAttack(c2.t, { x: 1, y: 0 }); assert.ok(near(hp0 - q.hp, 3000 + wayfarerDamage(w.imbueBonus(c2.t) * .5), 1e-6), `the Wave: 3 s of the rate and Imbue's share (${hp0 - q.hp})`);
  const { g: k, clock: c3 } = arena(); idle(k, c3, 2); fill(k, 0); k.ascetic.rate = 1000; k.ascetic.rateW = 1; k.imbueUntil = c3.t + 1e6; const z = k.enemies[0], th = smiteThreshold(z, 1000);
  mine(k, z, th * 1.01); frame(k, c3); let hp = z.hp; for (let i = 0; i < 30 && !count(k); i++) { hp = z.hp; frame(k, c3); } assert.ok(near(hp - z.hp, th * S.damage, 1e-6), `a spike is its own size alone: ${hp - z.hp}`);
  // ends with Imbue or with the Headdress
  g.imbueUntil = clock.t - 1; assert.equal(asceticImbueHit(g, e, clock.t, T), 0, 'Imbue over'); g.imbueUntil = clock.t + 1e4; s.equipment.primary = SALVAGE; assert.equal(asceticImbueHit(g, e, clock.t, T), 0, 'the Headdress off');
  s.equipment.primary = asceticItem(s, 0); const row = gearReadout(s, 'primary').find((r: any) => r.id === 'imbue'); assert.equal(row.value, 50); assert.match(row.text, /^\+50% of Imbue Weapon's magic on all your attacks/);
});

test('two modes: without Viscera Spikes the Wave, the ground and the gauge to +5%; with it Smite Pop and the gauge to +15%; the gear card says which', () => {
  const W = arena({ spikes: false }); idle(W.g, W.clock, 2); fill(W.g, 1); assert.ok(near(vulnScale(W.g.enemies[0], W.clock.t), 1 + ASCETIC.bonus + ASCETIC.charge.top), 'Wave mode: +5% full');
  W.g.primaryAttack(W.clock.t, { x: 1, y: 0 }); assert.ok(groundOn(W.g), 'Wave mode: Attack fires the Wave'); assert.equal(W.g.message, 'Viscera Wave!');
  hit(W.g, W.clock, W.g.enemies[0], 5e4); assert.ok(!(smiteOf(W.g.enemies[0])?.pool > 0), 'Wave mode: no Smite');
  const by = (s: any) => Object.fromEntries(gearReadout(s, 'primary').map((r: any) => [r.id, r]));
  let c = by(W.s); assert.match(c.mode.text, /^Viscera Wave/); assert.ok(c.wave && c.ground && !c.pop); assert.equal(c.charge.value, 5);
  const S2 = arena(); idle(S2.g, S2.clock, 2); fill(S2.g, 1); assert.equal(S2.g.ascetic.spiked, true); assert.ok(near(vulnScale(S2.g.enemies[0], S2.clock.t), 1 + ASCETIC.bonus + ASCETIC.charge.spiked), `Smite mode: +15% full (${vulnScale(S2.g.enemies[0], S2.clock.t)})`);
  fill(S2.g, .4); assert.ok(near(gaugeBonus(S2.g.ascetic), .4 * ASCETIC.charge.spiked, 1e-9), 'rising with the fill');
  assert.equal(asceticReadiness(S2.g).available, true); c = by(S2.s); assert.match(c.mode.text, /^Smite Pop/); assert.ok(c.pop && c.smite && !c.wave && !c.ground); assert.equal(c.charge.value, 15);
  S2.g.primaryAttack(S2.clock.t, { x: 1, y: 0 }); assert.ok(!groundOn(S2.g), 'Smite mode: no Wave, no ground'); assert.equal(S2.g.message, 'Smite Pop!');
});

test('Smite lingers while she keeps at it and after; only a long lull fades it; it builds with the Headdress in Smite mode', () => {
  const { g, clock } = arena(); idle(g, clock, 2); fill(g, 0); g.ascetic.rate = 1000; g.ascetic.rateW = 1; const e = g.enemies[0];
  hit(g, clock, e, 1500); const p0 = smiteOf(e).pool; assert.ok(near(p0, 1500 * ASCETIC.smite.share, 1e-9), `laid: ${p0}`);
  idle(g, clock, Math.round((ASCETIC.smite.lull - .5) / DT)); assert.ok(near(smiteOf(e).pool, p0, 1e-9), 'untouched for less than the lull: all of it');
  idle(g, clock, Math.round(1.5 / DT)); const p1 = smiteOf(e).pool; assert.ok(p1 < p0 && p1 > p0 * .6, `then it fades slowly: ${p1}`);
  g.ascetic.rate = 1000; g.ascetic.rateW = 1; hit(g, clock, e, 500); const p2 = smiteOf(e).pool; assert.ok(near(p2, p1 + 500, 1e-6), 'struck again: it carries on from there'); idle(g, clock, Math.round(5 / DT)); assert.ok(near(smiteOf(e).pool, p2, 1e-9), 'and the lull starts again');
  idle(g, clock, Math.round(40 / DT)); assert.ok(smiteOf(e).pool < p0 * .01, 'in the end it is gone');
  g.ascetic.rate = 1000; g.ascetic.rateW = 1; hit(g, clock, e, 1e9); assert.ok(near(smiteOf(e).pool, ASCETIC.smite.hold * 1000, 1e-9) && near(smiteOf(e).poolFill, 1, 1e-9), `never more than its hold (${smiteOf(e).pool})`);
});

test('Smite Pop: a baseline on every foe near (a fresh one too), plus its Smite, scaled by the fill; it spends the gauge; with no foe near nothing, the gauge kept', () => {
  const P = ASCETIC.pop;
  const pop = (gauge: number, smite = 0, foes = [[1.4, 0]] as number[][]) => { const { g, clock } = arena({ foes }); idle(g, clock, 2); fill(g, gauge); g.ascetic.rate = 1000; g.ascetic.rateW = 1;
    if (smite) hit(g, clock, g.enemies[0], smite); fill(g, gauge); const hp = g.enemies.map((q: any) => q.hp), pool = smiteOf(g.enemies[0])?.pool || 0;
    assert.ok(g.asceticPress(clock.t, { x: 1, y: 0 })); return { g, clock, lost: g.enemies.map((q: any, i: number) => hp[i] - q.hp), pool }; };
  const fresh = pop(1); assert.ok(near(fresh.lost[0], P.base * 1000, 1e-6), `a fresh foe, full gauge: the baseline (${fresh.lost[0]})`); assert.equal(fresh.g.ascetic.gauge, 0, 'spent');
  const empty = pop(0); assert.ok(near(empty.lost[0], P.base * 1000 * P.min, 1e-6), `empty: x${P.min}`);
  const half = pop(.5); assert.ok(near(half.lost[0], P.base * 1000 * popScale(.5), 1e-6)); assert.ok(half.lost[0] > empty.lost[0] && half.lost[0] < fresh.lost[0], 'scaling with the fill');
  const smited = pop(1, 2000); assert.ok(smited.pool > 0 && near(smited.lost[0], P.base * 1000 + P.share * smited.pool, 1e-6), `its Smite on top: ${smited.lost[0]}`); assert.equal(smiteOf(smited.g.enemies[0]).pool, 0, 'Smite spent');
  const pack = pop(1, 0, [[1.4, 0], [2, 1], [-1, 2], [3, -1], [0, -3]]); const total = pack.lost.reduce((a: number, b: number) => a + b, 0); assert.ok(near(total, P.base * 1000, 1e-6) && pack.lost.every((v: number) => v > 0), 'a pack shares the baseline');
  const far = arena({ foes: [[P.radius + 3, 0]] }); idle(far.g, far.clock, 2); fill(far.g, .8); assert.equal(far.g.asceticPress(far.clock.t, { x: 1, y: 0 }), false); assert.equal(far.g.message, 'Nothing to pop.'); assert.ok(near(far.g.ascetic.gauge, .8, 1e-9), 'no foe near: kept');
});

test('a pop releases every popped foe\'s banked spikes at once', () => {
  const { g, clock } = arena(); idle(g, clock, 2); fill(g, 0); g.ascetic.rate = 1000; g.ascetic.rateW = 1; const e = g.enemies[0], th = smiteThreshold(e, 1000);
  mine(g, e, th * 3.1); frame(g, clock); assert.equal(smiteOf(e).banked, 3); assert.equal(count(g), 0);
  g.asceticPress(clock.t, { x: 1, y: 0 }); assert.equal(smiteOf(e).banked, 0); assert.equal(smiteOf(e).releasing, 3);
  idle(g, clock, 20); assert.equal(count(g), 3, 'all three, 0.1 s apart');
});

test('the gauge and Smite are kept through a swap to the Salvage Blade and back, and through a reload; the buff is off while away', () => {
  const { s, g, clock } = arena(); idle(g, clock, 2); fill(g, .7); g.ascetic.rate = 1000; g.ascetic.rateW = 1; const e = g.enemies[0]; hit(g, clock, e, 1500); const pool = smiteOf(e).pool, gauge = asceticGauge(g);
  const head = s.equipment.primary; s.equipment.primary = { ...SALVAGE }; frame(g, clock); assert.equal(vulnScale(e, clock.t), 1, 'away: no buff');
  for (let i = 0; i < 3; i++) { g.player.attackReadyAt = 0; g.primaryAttack(clock.t, { x: 1, y: 0 }); idle(g, clock, 20); } // the Salvage Blade's swings
  hit(g, clock, e, 3000); idle(g, clock, 40);
  assert.ok(near(asceticGauge(g), gauge, 1e-9), `the gauge kept: ${asceticGauge(g)}`); assert.ok(near(smiteOf(e).pool, pool, 1e-9), 'Smite kept (inside its lull), and none laid away');
  const saved = savedAscetic(g); assert.ok(saved && near(saved.gauge, gauge, 1e-9), 'saved while the Headdress is off');
  const g2: any = new Game(s, 0); restoreAscetic(g2, saved); assert.ok(near(asceticGauge(g2), gauge, 1e-9), 'a reload while away: restored');
  s.equipment.primary = head; frame(g, clock); assert.ok(near(vulnScale(e, clock.t), 1 + ASCETIC.bonus + ASCETIC.charge.spiked * asceticGauge(g), 1e-6) && asceticGauge(g) >= gauge - 1e-9, `back: the buff at once (${vulnScale(e, clock.t)}, gauge ${asceticGauge(g)})`);
  const hp = e.hp, rate = asceticRate(g.ascetic), now = smiteOf(e).pool, gg = asceticGauge(g); assert.ok(near(now, pool, 1e-9), 'the Smite laid before is there'); g.asceticPress(clock.t, { x: 1, y: 0 }); const want = popScale(gg) * (ASCETIC.pop.base * rate + ASCETIC.pop.share * pool * Math.min(1, ASCETIC.pop.hold * rate / pool));
  assert.ok(near(hp - e.hp, want, 1e-6), `the pop detonates it (${hp - e.hp} vs ${want}; rate ${rate}, pool ${pool}, gauge ${gg})`);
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
test('the measured gain: Viscera Spikes (Smite mode, popping at full) add 5-25% sustained DPS over Wave mode, alone and on a pack, and stay a choice against Tempo', (t) => {
  for (const pack of [false, true]) {
    const none = dps([], pack), spikes = dps([KEY], pack), tempo = dps(['field:tempo'], pack), gain = spikes / none - 1, tg = tempo / none - 1;
    t.diagnostic(`${pack ? 'pack' : 'one foe'}: none ${Math.round(none)}, Viscera Spikes ${Math.round(spikes)} (+${(gain * 100).toFixed(1)}%), Tempo ${Math.round(tempo)} (+${(tg * 100).toFixed(1)}%)`);
    assert.ok(gain >= .05 && gain <= .25, `${pack ? 'pack' : 'one foe'}: +${(gain * 100).toFixed(1)}% (${Math.round(none)} -> ${Math.round(spikes)})`);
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
const raise = (g: any, clock: any) => { fill(g, 0); g.ascetic.rate = 1000; g.ascetic.rateW = 1; const [a, b] = g.enemies; mine(g, a, smiteThreshold(a, 1000) * 3.4); mine(g, b, smiteThreshold(b, 1000) * 2.1); frame(g, clock); b.dead = true; };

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
    if (f % 30 === 0) for (const e of g.enemies) mine(g, e, smiteThreshold(e, 1000) * 3.2);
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
