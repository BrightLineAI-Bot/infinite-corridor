// Mage Master (Tim, 2026-12-12; src/mage-master.ts): the Salvage Blade's mage passive. Landed swings fill a 3-pip Mage meter; the
// blade's charge runs a ladder (small: a burst or Transpose's seal and a 5 s magic buff; medium: the mages charge, then lob great
// orbs that burst into rings; full: a pip summons a black mage). Mages in Transpose's seal are empowered. Integration tests on a
// full Game (the real update, swing, charge and damage paths) on a flat 32 x 32 floor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { normalizeSockets, socketGlyph } from '../src/glyphs.ts';
import { WEAPON_ARTS, placeSeal, sealRadius, sealBase } from '../src/weapon-arts.ts';
import { MAGE_MASTER, mageBands, mageBand, bigShare, mageRelease, mageBonus, sealRise, liveMages, savedMageMaster, ensureMageMeter, mageOn, waveRadius, drawMageBody, drawMageMaster } from '../src/mage-master.ts';
import { TOOL_FORMS, TOOL_FORM_KEYS, fieldForm } from '../src/lattice-fields.ts';
import { RELIQUARY, reliquaryOrder, WORLD_WITHHELD } from '../src/world-routes.ts';
import { PROGRESSION_ROWS, ROW_BY_ID } from '../src/progression.ts';
import { lookupRules, rowFacts, findRows, pairVerdict } from '../src/hunter-rules.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { hashSeed } from '../src/random.ts';

const M = MAGE_MASTER, B = M.bands, T = WEAPON_ARTS.arts.transpose, G = WEAPON_ARTS.hold.grace, DT = .02;
const WEAPONS: any = {
  blade: () => ({ id: 'primary-sb-test', name: 'Salvage Blade', slot: 'primary', power: 10, property: 'steady', tier: 'rare', affixes: [] }),
  cleaver: () => ({ id: 'primary-verge-cleaver', name: 'Verge Cleaver', slot: 'primary', power: 10, property: 'impact', tier: 'rare', affixes: [] }),
};
function arena({ foes = [[3, 0]] as any[], passives = ['field:mage-master'], weapon = 'blade', breath = 0, pips = 0, echo = 0 } = {}) {
  const s: any = freshSave(); s.seed = 'MAGE-MASTER'; s.level = 15; s.equipment.primary = WEAPONS[weapon]();
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = passives;
  if (breath) { s.equipment.primary = normalizeSockets(s.equipment.primary); s.glyphs['gathered-breath'] = breath; for (let i = 0; i < breath; i++) assert.equal(socketGlyph(s, 'melee', i, 'gathered-breath').ok, true); }
  if (echo) { s.equipment.primary = normalizeSockets(s.equipment.primary); s.glyphs.echo = echo; for (let i = 0; i < echo; i++) assert.equal(socketGlyph(s, 'melee', breath + i, 'echo').ok, true); }
  s.mageMeter.pips = pips;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy, extra]: any, i: number) => Object.assign(createCombatant('ashling', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e6, maxHp: 1e6, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] }, extra || {}));
  return { s, g, clock: { t: 1000 } };
}
function frame(g: any, clock: any, held = false) { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: (k: string) => k === 'attack' && held }, clock.t); clock.t += DT * 1000; }
const idle = (g: any, clock: any, seconds: number) => { for (let i = 0; i < Math.round(seconds / DT); i++) frame(g, clock, false); };
const press = (g: any, clock: any) => g.primaryAttack(clock.t, { x: 1, y: 0 });
function arm(g: any, clock: any) { const at = { x: g.player.x, y: g.player.y }; for (let i = 0; i < WEAPON_ARTS.arm.presses; i++) { press(g, clock); idle(g, clock, .8); } Object.assign(g.player, at); }
// A press held for the grace and `seconds` more (frames of DT), then let go (or `keep`: still held at the end).
function hold(g: any, clock: any, seconds: number, keep = false) { press(g, clock); for (let i = 0; i < Math.round((G + seconds) / DT); i++) frame(g, clock, true); if (!keep) frame(g, clock, false); }
// A mage summoned at the Wayfarer's feet (x, y): the full band's release, through the real path, with a pip given.
function summonAt(g: any, clock: any, x: number, y: number) { const at = { x: g.player.x, y: g.player.y }; Object.assign(g.player, { x, y }); g.save.mageMeter.pips = Math.max(1, g.save.mageMeter.pips); assert.equal(mageRelease(g, clock.t, LATE), true); Object.assign(g.player, at); return g.mageMaster.mages.filter((m: any) => m.on).sort((a: any, b: any) => b.seq - a.seq)[0]; }
function spyBlows(g: any) { const log: any[] = []; const own = g.mageBlow.bind(g); g.mageBlow = (e: any, amount: number, ...rest: any[]) => { log.push({ id: e.id, amount }); return own(e, amount, ...rest); }; return log; }
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;
// A full release past the perfect window (charge-ring.ts; a perfect full release summons a sublime mage, 2026-12-17, tested in
// mage-sublime.test.ts), so these keep measuring the plain summon.
const LATE = B.full + .5;

test('the table: one data table, Tim\'s numbers, the Lattice text, the build lists', () => {
  assert.ok(Object.isFrozen(M) && Object.isFrozen(M.bands) && Object.isFrozen(M.empowered));
  assert.equal(M.meter.pips, 3); assert.equal(M.meter.hitsPerPip, 3); assert.equal(M.mages.cap, 3); assert.equal(M.mages.life, 20); assert.equal(M.buff.seconds, 5);
  assert.ok(B.small < B.full && B.full < B.max); assert.ok(M.buff.transpose > M.buff.spellDamage, 'with Transpose the small charge gives more');
  assert.equal(M.seal.perMage, .1); assert.ok(M.seal.cap >= M.seal.perMage && M.seal.cap <= .5); assert.ok(M.pylon.spellDamage < T.spellDamage && M.pylon.radius < T.radius, 'the pylon is a smaller, weaker Transpose');
  assert.ok(M.big.max > M.big.min && M.empowered.damage > 1);
  const text = TOOL_FORMS['mage-master'].text; assert.match(text, /^With the Salvage Blade: /); assert.match(text, /Nothing with any other weapon\./); assert.match(text, /Transpose/); assert.match(text, /Gathered Breath/);
  assert.ok(TOOL_FORM_KEYS.includes('field:mage-master')); assert.equal(fieldForm('field:mage-master').name, 'Mage Master');
  const build = readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), pg = readFileSync(new URL('../proving-ground/sw.js', import.meta.url), 'utf8');
  assert.ok(build.includes("'mage-master'")); assert.ok(sw.includes('./src/mage-master.js?v=')); assert.ok(pg.includes('../src/mage-master.js?v='));
});

test('obtained: a reliquary\'s, from the seeded pool (the spider can lead to it); the others keep their order for every seed', () => {
  assert.ok(RELIQUARY.pool.includes('field:mage-master')); assert.ok(WORLD_WITHHELD.includes('field:mage-master'));
  const row = ROW_BY_ID['field:mage-master']; assert.equal(row.v1.route, 'R'); assert.equal(row.group, 'arts'); assert.equal(row.name, 'Mage Master');
  const before = RELIQUARY.pool.filter((id: string) => id !== 'field:mage-master' && id !== 'field:aura-shards' && id !== 'field:double-major' && id !== 'field:extinction' && id !== 'field:night-hawk' && id !== 'field:earth-mother' && id !== 'field:trick-shot' /* 2026-12-12: joined after; Trick Shot 2026-12-30 */); assert.equal(before.length, 9);
  for (const seed of ['A', 'B', 'POOL-A', 'SEED-7', 'x1']) { // the pool of nine as it was ordered before Mage Master joined
    const was = [...before].sort((a, b) => hashSeed(`${seed}:${RELIQUARY.stream}:${a}`) - hashSeed(`${seed}:${RELIQUARY.stream}:${b}`) || (a < b ? -1 : 1));
    assert.deepEqual(reliquaryOrder(seed).filter((id: string) => id !== 'field:mage-master' && id !== 'field:aura-shards' && id !== 'field:double-major' && id !== 'field:extinction' && id !== 'field:night-hawk' && id !== 'field:earth-mother' && id !== 'field:trick-shot'), was); }
});

test('the meter: a pip every third landed swing, three at most, a miss counts nothing; saved additively', () => {
  const { s, g, clock } = arena({ foes: [[1, 0]] });
  for (let i = 0; i < 2; i++) { press(g, clock); idle(g, clock, .8); } assert.deepEqual([s.mageMeter.pips, s.mageMeter.hits], [0, 2]);
  press(g, clock); idle(g, clock, .8); assert.deepEqual([s.mageMeter.pips, s.mageMeter.hits], [1, 0], 'the third hit fills a pip');
  for (let i = 0; i < 12; i++) { press(g, clock); idle(g, clock, .8); } assert.deepEqual([s.mageMeter.pips, s.mageMeter.hits], [3, 0], 'full: three pips, nothing counted past them');
  const miss = arena({ foes: [[6, 0]] }); for (let i = 0; i < 6; i++) { press(miss.g, miss.clock); idle(miss.g, miss.clock, .8); } assert.deepEqual([miss.s.mageMeter.pips, miss.s.mageMeter.hits], [0, 0], 'swings at the air fill nothing');
  // normalised in freshSave and migrateSave; unknown fields kept; nonsense clamped
  assert.deepEqual(freshSave().mageMeter, { pips: 0, hits: 0 });
  const old: any = freshSave(); delete old.mageMeter; assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(old))).mageMeter, { pips: 0, hits: 0 });
  const odd: any = freshSave(); odd.mageMeter = { pips: 9, hits: 'x', future: 1 }; assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(odd))).mageMeter, { pips: 3, hits: 0, future: 1 });
  assert.deepEqual(ensureMageMeter({ mageMeter: { pips: 1.7, hits: 5 } } as any).mageMeter, { pips: 1, hits: 2 });
});

test('the ladder\'s bands: small, medium, full; the great orbs\' share grows through the medium band; Gathered Breath sooner and longer', () => {
  assert.equal(mageBand(0), 'small'); assert.equal(mageBand(B.small - .01), 'small'); assert.equal(mageBand(B.small), 'medium'); assert.equal(mageBand(B.full - .01), 'medium'); assert.equal(mageBand(B.full), 'full');
  assert.equal(bigShare(B.small), M.big.min); assert.equal(bigShare(B.full), M.big.max); assert.ok(bigShare((B.small + B.full) / 2) > M.big.min && bigShare(9) === M.big.max, 'capped');
  const one = { ...mageBands(.7) }, none = { ...mageBands(1) };
  assert.ok(one.small < none.small && one.full < none.full, 'each band comes sooner'); assert.ok(one.max - one.full > none.max - none.full, 'the full band stays open longer');
  const many = mageBands(.05); assert.ok(many.max - many.full <= (B.max - B.full) * M.breath.longCap + 1e-9, 'never past longCap');
  // in a game: one Gathered Breath glyph in the blade
  const { g } = arena({ breath: 1 }); assert.ok(g.chargeQuicken(M.breath.span) < 1);
});

test('small band, no Transpose: a burst of magic round her and the 5 s Mage buff, which strengthens the mages', () => {
  const { s, g, clock } = arena({ foes: [[1, 0], [1.5, 1], [5, 0]] }); arm(g, clock); const log = spyBlows(g);
  hold(g, clock, B.small / 2); const K = g.mageMaster;
  assert.deepEqual(log.map((q) => q.id).sort(), ['foe-0', 'foe-1'], 'the burst: within its radius only');
  assert.ok(near(log[0].amount / g.magePower(), M.small.share, .25), 'the burst is small.share of the mage power (the buff raised the power since)');
  assert.equal(g.weaponArts.armed, false, 'the charge is spent'); assert.equal(g.weaponArts.seal.on, false, 'no seal without Transpose');
  assert.ok(K.buff > M.buff.seconds - .1); assert.ok(near(mageBonus(s).spellDamage, M.buff.spellDamage, 1e-9));
  const m = summonAt(g, clock, 13.5, 10); idle(g, clock, M.mages.rise + .05); // out of the pylon's reach (radius 2)
  log.length = 0; for (let i = 0; i < 200 && !log.length; i++) frame(g, clock);
  assert.ok(log.length >= 1); assert.ok(near(log[0].amount / g.magePower(), M.orb.share * (1 + M.buff.mages), 1e-6), 'the buff strengthens the mages');
  void m; idle(g, clock, M.buff.seconds); assert.equal(K.buff, 0); assert.equal(mageBonus(s), null, 'after 5 s it is gone');
});

test('small band with Transpose: the seal is set as today, and a larger buff (no burst)', () => {
  const { s, g, clock } = arena({ foes: [[1, 0]], passives: ['field:mage-master', 'field:transpose'] }); arm(g, clock); const log = spyBlows(g);
  hold(g, clock, B.small / 2); const S = g.weaponArts.seal;
  assert.equal(S.on, true); assert.ok(S.left > sealBase('early') - .2 && S.left <= sealBase('early')); assert.equal(log.length, 0, 'no burst');
  assert.ok(near(mageBonus(s).spellDamage, M.buff.transpose, 1e-9), 'the larger buff (her seal buff is the seal\'s own)');
});

test('medium band: the mages glow and charge, a foe touching one is struck; released, each lobs a great orb that bursts into a ring', () => {
  const { g, clock } = arena({ foes: [[2.4, 0], [6, -2], [6, 2], [7, 0]] }); arm(g, clock);
  const a = summonAt(g, clock, 12.4, 10), b = summonAt(g, clock, 12.4, 12); idle(g, clock, M.mages.rise + .05);
  const log = spyBlows(g); const orbs0 = g.mageMaster.stats.orbs;
  hold(g, clock, (B.small + B.full) / 2, true); const K = g.mageMaster;
  assert.equal(K.charging, true); assert.ok(a.glow > .5 && b.glow > .5, 'they glow');
  assert.ok(K.stats.touches > 0 && log.some((q) => q.id === 'foe-0'), 'the foe touching a mage is struck'); assert.ok(log.filter((q) => q.id === 'foe-0').every((q) => q.amount > 0));
  const castWhile = K.stats.orbs; for (let i = 0; i < 10; i++) frame(g, clock, true); assert.equal(K.stats.orbs, castWhile, 'no casting while they charge with her');
  const held = g.weaponArts.hold.held; frame(g, clock, false);
  assert.equal(K.charging, false); assert.equal(K.stats.bigs, 2, 'one great orb a mage'); const big = K.bigs.find((q: any) => q.on);
  assert.ok(near(big.power / g.magePower(), bigShare(held), .02), `the share by how long she held (${big.power / g.magePower()} vs ${bigShare(held)})`);
  log.length = 0; idle(g, clock, 2); assert.equal(liveMages(g).waves, 0, 'the rings ran out');
  assert.ok(K.stats.waveHits >= 2, 'both rings strike'); assert.ok(K.stats.waveHits <= 2 * g.enemies.length, 'each ring strikes a foe once at most (two rings may cross one)');
  assert.ok(waveRadius(M.wave.time) === M.wave.radius && waveRadius(0) === 0); void orbs0;
  // no mage out: the Wayfarer launches one great orb herself (Tim, 2026-12-12), no burst and no buff
  const lone = arena({ foes: [[1, 0]] }); arm(lone.g, lone.clock); hold(lone.g, lone.clock, (B.small + B.full) / 2);
  assert.equal(lone.g.mageMaster.stats.bigs, 1, 'her own great orb'); assert.equal(lone.g.mageMaster.buff, 0, 'not the small release');
});

test('the hold is capped: held to the end it summons itself; Gathered Breath holds the end open longer and reaches each band sooner', () => {
  const plain = arena({ pips: 1 }); arm(plain.g, plain.clock); hold(plain.g, plain.clock, B.max + .3, true);
  assert.equal(liveMages(plain.g).mages, 1, 'released itself at the cap'); assert.equal(plain.g.weaponArts.hold.on, false); assert.equal(plain.s.mageMeter.pips, 0);
  // a hold just past the breath's cap but under the plain one: without the glyph it is still charging
  const t = mageBands(.7).max + .1; assert.ok(t < B.max);
  const p2 = arena({ pips: 1 }); arm(p2.g, p2.clock); hold(p2.g, p2.clock, t, true); assert.equal(liveMages(p2.g).mages, 0, 'without the glyph still charging'); assert.equal(p2.g.weaponArts.hold.on, true);
  const br = arena({ pips: 1, breath: 1 }); const k = br.g.chargeQuicken(M.breath.span), cap = mageBands(k).max; arm(br.g, br.clock); hold(br.g, br.clock, cap - .1, true);
  assert.equal(br.g.weaponArts.hold.on, true, 'the breath\'s full band is still open'); assert.equal(liveMages(br.g).mages, 0);
  for (let i = 0; i < 20; i++) frame(br.g, br.clock, true); assert.equal(liveMages(br.g).mages, 1, 'then it releases itself');
  // sooner: a release at 0.5 s is small without the glyph, medium with it
  assert.equal(mageBand(.5, 1), 'small'); assert.equal(mageBand(.5, k), 'medium');
});

test('full charge: a pip summons a mage where she stands; three at most, a fourth replaces the oldest; no pip fizzles and keeps the charge', () => {
  const { s, g, clock } = arena({ pips: 3 }); arm(g, clock);
  hold(g, clock, LATE); const K = g.mageMaster, m1 = K.mages.find((m: any) => m.on);
  assert.ok(m1 && near(m1.x, 10.5, .01) && near(m1.y, 10.45, .01), 'where she stands'); assert.equal(s.mageMeter.pips, 2); assert.equal(g.message, M.messages.summon);
  const seqs = [m1.seq]; for (let i = 0; i < 2; i++) { idle(g, clock, .5); seqs.push(summonAt(g, clock, 10 + i, 12).seq); }
  assert.equal(liveMages(g).mages, 3);
  idle(g, clock, .5); const m4 = summonAt(g, clock, 15, 15); assert.equal(liveMages(g).mages, 3, 'never more than three');
  const on = K.mages.filter((m: any) => m.on).map((m: any) => m.seq).sort(); assert.ok(!on.includes(seqs[0]), 'the oldest gave way'); assert.ok(on.includes(m4.seq)); assert.equal(g.message, M.messages.replace);
  // no pip: a fizzle, the charge stays stored
  s.mageMeter.pips = 0; arm(g, clock); const n = liveMages(g).mages; hold(g, clock, LATE);
  assert.equal(liveMages(g).mages, n); assert.equal(g.message, M.messages.fizzle); assert.equal(g.weaponArts.armed, true, 'kept'); assert.equal(K.stats.fizzles, 1);
});

test('a mage\'s life is fixed: hits, seals and new summons never extend it', () => {
  const { g, clock } = arena({ foes: [[1, 0]], passives: ['field:mage-master', 'field:transpose'] }); const m = summonAt(g, clock, 10.5, 10.45);
  placeSeal(g, clock.t, 'perfect'); for (let i = 0; i < 6; i++) { press(g, clock); idle(g, clock, .8); } summonAt(g, clock, 13, 13);
  assert.ok(near(m.left, M.mages.life - m.age, 1e-6), 'left + age is its life'); assert.ok(m.left < M.mages.life - 4);
  idle(g, clock, m.left + .1); assert.equal(m.on, false, 'gone at its time');
});

test('the mini pylon: near a mage, a weaker Transpose buff (never on top of the seal\'s own)', () => {
  const { s, g, clock } = arena({ foes: [], passives: ['field:mage-master', 'field:transpose'] }); summonAt(g, clock, 10.5, 10.45); frame(g, clock);
  assert.deepEqual({ ...mageBonus(s) }, { spellDamage: M.pylon.spellDamage, damageTaken: M.pylon.damageTaken });
  Object.assign(g.player, { x: 14, y: 10 }); idle(g, clock, M.pylon.linger + .1); assert.equal(mageBonus(s), null, 'out of its reach (after the linger)');
  Object.assign(g.player, { x: 10, y: 10 }); placeSeal(g, clock.t, 'early'); frame(g, clock); frame(g, clock);
  assert.equal(g.weaponArts.buff, true); assert.ok(near(mageBonus(s).spellDamage, sealRise(1), 1e-9), 'in the seal: the seal\'s rise, not the pylon'); assert.equal(mageBonus(s).damageTaken, 0);
});

test('empowered: a mage in the seal hits 1.5x, builds Encumbered and pulls foes toward it; the seal grows and its buff rises per mage, capped', () => {
  for (const sealFirst of [true, false]) {
    const { s, g, clock } = arena({ foes: [[4, 0]], passives: ['field:mage-master', 'field:transpose'] });
    if (sealFirst) placeSeal(g, clock.t, 'perfect');
    const m = summonAt(g, clock, 10, 10); if (!sealFirst) { idle(g, clock, .3); placeSeal(g, clock.t, 'perfect'); }
    const pulls: any[] = []; const own = g.pullBuild.bind(g); g.pullBuild = (e: any, amt: number, now: number) => { pulls.push(amt); return own(e, amt, now); };
    const dealt: any[] = []; const ownBlow = g.mageBlow.bind(g); g.mageBlow = (e: any, a: number, ...r: any[]) => { const d = ownBlow(e, a, ...r); dealt.push(d); return d; };
    idle(g, clock, .3); assert.equal(m.emp, true, `${sealFirst ? 'seal first' : 'mage first'}: empowered`);
    assert.ok(near(g.weaponArts.seal.grow, M.seal.grow, 1e-6), 'the seal grew'); assert.ok(near(sealRadius(g), T.radius + M.seal.grow, 1e-6));
    const x0 = g.enemies[0].x, orbs = g.mageMaster.stats.orbs; for (let i = 0; i < 200 && g.mageMaster.stats.orbs === orbs; i++) frame(g, clock);
    const o = g.mageMaster.orbs.find((q: any) => q.on); assert.ok(near(o.power / g.magePower(), M.orb.share * M.empowered.damage, 1e-6), 'stronger');
    for (let i = 0; i < 100 && g.mageMaster.stats.orbHits === 0; i++) frame(g, clock);
    assert.ok(pulls.length >= 1 && near(pulls[0], dealt[0] * M.empowered.encumber, 1e-6), 'Encumbered builds from its hits'); assert.ok(g.enemies[0].x < x0, 'pulled toward the mage');
    assert.ok(mageBonus(s).spellDamage >= sealRise(1) - 1e-9);
  }
  // two empowered mages: the seal grows twice; the buff rises twice; the rise is capped
  const { s, g, clock } = arena({ foes: [], passives: ['field:mage-master', 'field:transpose'] }); placeSeal(g, clock.t, 'perfect'); summonAt(g, clock, 10, 10); summonAt(g, clock, 11, 10); idle(g, clock, .6);
  assert.equal(g.mageMaster.empowered, 2); assert.ok(near(g.weaponArts.seal.grow, 2 * M.seal.grow, 1e-6)); assert.ok(near(mageBonus(s).spellDamage, sealRise(2), 1e-9));
  assert.equal(sealRise(99), M.seal.cap); assert.equal(sealRise(2), 2 * M.seal.perMage);
  // a mage outside the normal radius is not empowered (even inside the grown one)
  summonAt(g, clock, 10.5 + T.radius + .3, 10.45); idle(g, clock, .2); assert.equal(g.mageMaster.empowered, 2);
  // the grown radius is the buff's: standing just past the normal radius she is still in the seal
  Object.assign(g.player, { x: 10 + T.radius + .2, y: 10 }); idle(g, clock, T.linger + .2); assert.equal(g.weaponArts.buff, true, 'inside the grown seal');
});

test('nothing with another weapon; the Salvage Blade unchanged without the passive', () => {
  const other = arena({ weapon: 'cleaver', foes: [[1, 0]] }); for (let i = 0; i < 6; i++) { press(other.g, other.clock); idle(other.g, other.clock, .8); }
  assert.deepEqual([other.s.mageMeter.pips, other.s.mageMeter.hits], [0, 0]); assert.equal(other.g.mageLadder(), false); assert.equal(mageOn(other.s), false);
  assert.equal(other.g.weaponArts?.armed ?? false, false, 'no art armed'); assert.equal(other.g.mageMaster ?? null, null);
  // Transpose alone: the ring's perfect window and the seal as ever
  const t = arena({ passives: ['field:transpose'], pips: 3 }); arm(t.g, t.clock); assert.equal(t.g.mageLadder(), false); assert.equal(t.g.weaponArts.art, 'transpose');
  hold(t.g, t.clock, 1.15); assert.equal(t.g.weaponArts.seal.on, true); assert.ok(t.g.weaponArts.seal.left > sealBase('perfect') - .2, 'a perfect release: the long seal');
  assert.equal(t.g.weaponArts.seal.grow, 0); assert.equal(t.g.mageMaster ?? null, null); assert.equal(t.s.mageMeter.pips, 3, 'the meter untouched');
  // no passive at all: no art
  const none = arena({ passives: [] }); arm(none.g, none.clock); assert.equal(none.g.weaponArts?.armed ?? false, false);
});

test('bounded: 60 s of every release (pips refilled, the charge re-armed every frame) never grows a pool, leaves no NaN', () => {
  const foes: any[] = []; for (let i = 0; i < 12; i++) foes.push([(i % 4) * 1.5 - 2, Math.floor(i / 4) * 1.5 - 1.5]);
  const { s, g, clock } = arena({ foes, passives: ['field:mage-master', 'field:transpose'], pips: 3 }); arm(g, clock);
  const K = () => g.mageMaster; let n = 0;
  const sizes = () => [K().mages.length, K().orbs.length, K().bigs.length, K().waves.length, K().flashes.length, ...K().waves.map((w: any) => w.hit.length)];
  summonAt(g, clock, 10, 10); const first = sizes();
  for (let i = 0; i < Math.round(60 / DT); i++) {
    s.mageMeter.pips = 3; g.weaponArts.armed = true; g.weaponArts.presses = WEAPON_ARTS.arm.presses;
    const phase = i % 150; // a press every 3 s: 0-1.4 s held, cycling small, medium and full
    if (phase === 0) press(g, clock);
    const band = Math.floor(i / 150) % 3, len = band === 0 ? .3 : band === 1 ? 1.4 : 2.3;
    frame(g, clock, phase * DT < G + len);
    for (const e of g.enemies) { if (e.hp < 1e5) e.hp = 1e6; e.dead = false; }
    if (i % 50 === 0) { for (const e of g.enemies) { e.x = 8 + ((e.x + 1.3) % 6); } }
    const L = liveMages(g); assert.ok(L.mages <= M.mages.cap && L.orbs <= M.orb.pool && L.bigs <= M.big.pool && L.waves <= M.wave.pool && L.flashes <= M.view.flashes);
    if (i % 25 === 0) for (const list of [K().mages, K().orbs, K().bigs, K().waves]) for (const q of list) for (const v of Object.values(q)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `finite (${v})`);
    n++;
  }
  assert.deepEqual(sizes(), first, 'the pools never grow');
  assert.ok(K().stats.summons >= 5 && K().stats.bigs >= 3 && K().stats.orbs > 10 && K().stats.waveHits > 0, JSON.stringify(K().stats));
  for (const e of g.enemies) assert.ok(Number.isFinite(e.hp) && Number.isFinite(e.x) && Number.isFinite(e.y));
  assert.ok(Number.isFinite(g.magePower()) && Number.isFinite(sealRadius(g))); assert.equal(n, 3000);
});

test('save: the meter in the save, the mages and the buff resumed exactly in their area; orbs in flight end; a pause stops them', () => {
  const { s, g, clock } = arena({ foes: [[4, 0]], pips: 2 }); arm(g, clock); hold(g, clock, B.small / 2); summonAt(g, clock, 11, 11); idle(g, clock, 1.2);
  const m = g.mageMaster.mages.find((q: any) => q.on), buff = g.mageMaster.buff; assert.ok(buff > 0);
  const snap = g.exportSnapshot(clock.t); assert.equal(snap.session.playerRuntime.mageMaster.mages.length, 1);
  const r: any = new Game(deserializeSave(serializeSave(snap)), clock.t + 10);
  assert.equal(r.save.mageMeter.pips, 1, 'the meter kept'); assert.equal(liveMages(r).mages, 1); assert.equal(liveMages(r).orbs, 0, 'orbs in flight end');
  const q = r.mageMaster.mages.find((x: any) => x.on); assert.ok(near(q.left, m.left, .01) && near(q.x, m.x, .01) && near(q.age, m.age, .01)); assert.ok(near(r.mageMaster.buff, buff, .01));
  const left = q.left; r.setPaused(true, clock.t + 20); r.setPaused(false, clock.t + 60000); assert.equal(r.mageMaster.mages.find((x: any) => x.on).left, left, 'a pause: time passes, the mage does not');
  const { g: g0 } = arena({ passives: [] }); assert.equal(savedMageMaster(g0), null); assert.equal(g0.exportSnapshot(1000).session.playerRuntime.mageMaster ?? null, null);
  assert.equal(r.save.version, 14); void s;
});

test('drawing: both views, no throw, reduced motion and the low tier', () => {
  const { g, clock } = arena({ foes: [[3, 0]], passives: ['field:mage-master', 'field:transpose'], pips: 2 }); placeSeal(g, clock.t, 'early'); summonAt(g, clock, 10, 10); summonAt(g, clock, 12, 11); idle(g, clock, 1.5);
  arm(g, clock); hold(g, clock, 1, true);
  let calls = 0; const ctx: any = new Proxy({}, { get: (o: any, k) => (k in o ? o[k] : typeof k === 'string' && /^(save|restore|beginPath|arc|fill|stroke|moveTo|lineTo|quadraticCurveTo|ellipse|closePath|fillRect|setLineDash|rect|clip)$/.test(k) ? () => { calls++; } : undefined), set: (o: any, k, v) => { o[k] = v; return true; } });
  const toScreen = (q: any) => [q.x * 40, q.y * 40];
  for (const presentation of [{}, { reduceMotion: true }, { effectiveQuality: 'low' }]) { g.presentation = presentation; drawMageMaster(ctx, g, toScreen, 40, 1.5); }
  const cards: any[] = []; drawMageMaster(ctx, g, toScreen, 40, 1.5, { captureActor: (spec: any) => { cards.push(spec); spec.draw(ctx, 40); return true; } });
  assert.ok(cards.length >= 2 && cards.every((c) => typeof c.sample === 'function' && c.sample() === null), 'Close View: lifted as cards');
  drawMageBody(ctx, 100, 100, 40, 1, 0, true, 1, -1, 0, 1, 1, true, .5); assert.ok(calls > 50);
});

test('the spider: lookup_rules knows Mage Master through the tables (and its pairs with Transpose and Gathered Breath)', () => {
  const row = PROGRESSION_ROWS.find((q: any) => q.id === 'field:mage-master'); assert.ok(row); assert.equal(findRows('Mage Master')[0].row.id, 'field:mage-master');
  const F: any = rowFacts(row); assert.equal(F.mages.cap, M.mages.cap); assert.equal(F.mages.seconds, M.mages.life); assert.equal(F.mages.extendable, false); assert.equal(F.meter.pips, M.meter.pips);
  assert.deepEqual(F.charge.secondsAfterGrace.medium, [B.small, B.full]); assert.match(F.weapon, /Salvage Blade only/); assert.match(F.withGatheredBreath.bands, /sooner/);
  const tr = PROGRESSION_ROWS.find((q: any) => q.id === 'field:transpose'), br = PROGRESSION_ROWS.find((q: any) => q.id === 'glyph:gathered-breath'), pike = PROGRESSION_ROWS.find((q: any) => q.id === 'gear:cinder-pike');
  assert.equal(pairVerdict(row, tr).verdict, 'yes'); assert.equal(pairVerdict(row, br).verdict, 'yes'); assert.equal(pairVerdict(row, pike).verdict, 'no'); assert.equal(pairVerdict(tr, row).verdict, 'yes', 'either order');
  const s: any = freshSave(); s.seed = 'SPIDER'; s.progression = { ...(s.progression || {}), kept: [...(s.progression?.kept || []), 'field:mage-master'] }; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = ['field:mage-master'];
  const out: any = lookupRules(s, { name: 'Mage Master', against: 'Transpose' }); const text = JSON.stringify(out);
  assert.ok(text.includes('Mage Master'));
  if (out.matches[0].known) { assert.ok(out.matches[0].facts?.mages); assert.match(out.matches[0].text, /With the Salvage Blade/); }
});

test('the pylon stacks: +10% per mage she stands near, up to +30% (Tim, 2026-12-12); mages cast every 0.7 s', () => {
  assert.equal(M.mages.cadence, .7); assert.equal(M.pylon.cap, .3);
  const { s, g, clock } = arena({ foes: [] }); summonAt(g, clock, 10.5, 10.45); summonAt(g, clock, 11.3, 10.45); summonAt(g, clock, 10.5, 11.3); Object.assign(g.player, { x: 10.2, y: 10.4 }); frame(g, clock);
  assert.ok(near(mageBonus(s).spellDamage, .3, 1e-9), `three near: +30% (${mageBonus(s).spellDamage})`);
  // the count follows her each frame while any is near (no linger at the old count)
  const nearCount = () => g.mageMaster.mages.filter((m: any) => m.on && Math.hypot(g.player.x + .5 - m.x, g.player.y + .45 - m.y) <= M.pylon.radius).length;
  Object.assign(g.player, { x: 9.2, y: 10.45 }); frame(g, clock); assert.equal(nearCount(), 2);
  assert.ok(near(mageBonus(s).spellDamage, 2 * M.pylon.spellDamage, 1e-9), `two near: +20% at once (${mageBonus(s).spellDamage})`);
  Object.assign(g.player, { x: 13.2, y: 10.45 }); frame(g, clock); assert.equal(nearCount(), 1); assert.ok(near(mageBonus(s).spellDamage, M.pylon.spellDamage, 1e-9), 'one near: +10%');
  // none near: the last count lingers `linger` s, then it is gone
  Object.assign(g.player, { x: 18, y: 10 }); frame(g, clock); assert.equal(nearCount(), 0); assert.ok(near(mageBonus(s).spellDamage, M.pylon.spellDamage, 1e-9), 'lingering');
  idle(g, clock, M.pylon.linger + .05); assert.equal(mageBonus(s), null); assert.equal(g.mageMaster.pylonN, 0);
});

// ---------------------------------------------------------------- the tuning pass (Tim, 2026-12-12): Echo glyphs, the no-mage full charge
// Frames until `cond` (at most `max` s); returns the seconds it took.
function until(g: any, clock: any, cond: () => boolean, max = 3, held = false) { let n = 0; while (!cond() && n * DT < max) { frame(g, clock, held); n++; } assert.ok(cond(), 'reached'); return n * DT; }

test('Echo glyphs in the blade: each mage orb is followed by the Echo copies, at the melee delays (ms → s) and shares; none without', () => {
  const echoDelay = 250 / 1000, share1 = .5, share2 = .25; // glyphs.ts GLYPHS.echo: melee [250 ms, 50%], a third at 25% (500 ms) with two
  for (const n of [0, 1, 2]) {
    const { g, clock } = arena({ foes: [[4, 0]], echo: n }); summonAt(g, clock, 10, 10); const K = g.mageMaster;
    until(g, clock, () => K.stats.orbs >= 1); const first = K.orbs.find((o: any) => o.on && !o.echo); assert.ok(first, 'the first orb');
    const p0 = first.power; assert.equal(liveMages(g).echoes, n, `${n} Echo copies pending`);
    if (!n) { idle(g, clock, .6); assert.equal(K.stats.echoes, 0, 'no glyph, no copy'); continue; }
    const t1 = until(g, clock, () => K.stats.echoes >= 1, 1); assert.ok(t1 >= echoDelay - DT - 1e-9 && t1 <= echoDelay + DT + 1e-9, `the first copy after ${echoDelay} s (${t1})`);
    const c1 = K.orbs.find((o: any) => o.on && o.echo); assert.ok(c1 && near(c1.power, p0 * share1, 1e-6), 'at the Echo share');
    assert.ok(near(c1.mx, first.mx, 1e-9) && near(c1.my, first.my, 1e-9), 'from where the mage stood');
    if (n === 2) { const t2 = until(g, clock, () => K.stats.echoes >= 2, 1); assert.ok(near(t1 + t2, 2 * echoDelay, DT + 1e-9), `the third at twice the delay (${t1 + t2})`);
      const c2 = K.orbs.filter((o: any) => o.on && o.echo).find((o: any) => near(o.power, p0 * share2, 1e-6)); assert.ok(c2, 'the third at 25%'); }
    assert.ok(K.stats.echoes <= n, 'copies make no copies'); const hits = K.stats.orbHits; idle(g, clock, 1.2); assert.ok(K.stats.orbHits > hits, 'the copies strike');
  }
});

test('Echo glyphs: every great orb (each mage\'s, and her own medium release) is followed by its copies', () => {
  // two mages: two great orbs, then two copies (one Echo)
  const { g, clock } = arena({ foes: [[5, 0], [6, 2]], echo: 1 }); arm(g, clock);
  summonAt(g, clock, 11, 10); summonAt(g, clock, 11, 12); idle(g, clock, M.mages.rise + .05); const K = g.mageMaster;
  const bigs0 = K.stats.bigs, e0 = K.stats.echoes; hold(g, clock, (B.small + B.full) / 2); assert.equal(K.stats.bigs - bigs0, 2, 'two great orbs');
  const firstPowers = K.bigs.filter((b: any) => b.on && !b.echo).map((b: any) => b.power).sort();
  idle(g, clock, .25 + DT); assert.equal(K.stats.bigs - bigs0, 4, 'and two Echo copies'); assert.ok(K.stats.echoes - e0 >= 2); void e0;
  const copies = K.bigs.filter((b: any) => b.on && b.echo).map((b: any) => b.power).sort(); assert.equal(copies.length, 2);
  copies.forEach((p: number, i: number) => assert.ok(near(p, firstPowers[i] * .5, 1e-6), 'at 50%'));
  idle(g, clock, 2); assert.equal(liveMages(g).waves, 0); assert.equal(liveMages(g).bigs, 0);
  // no mage out: her own great orb, then its copy, landing where the first did
  const lone = arena({ foes: [[3, 0]], echo: 1 }); arm(lone.g, lone.clock); hold(lone.g, lone.clock, (B.small + B.full) / 2); const L = lone.g.mageMaster;
  assert.equal(L.stats.bigs, 1); assert.equal(lone.g.message, M.messages.selfOrb); const own = L.bigs.find((b: any) => b.on);
  idle(lone.g, lone.clock, .25 + DT); assert.equal(L.stats.bigs, 2, 'her great orb echoes'); const copy = L.bigs.find((b: any) => b.on && b.echo);
  assert.ok(copy && near(copy.power, own.power * .5, 1e-6) && near(copy.x1, own.x1, .05) && near(copy.x0, own.x0, 1e-9), 'at 50%, from where she stood, at her foe');
});

test('a full charge with no mage out, "pips" (the default): an empty meter gathers two pips, nothing summoned; a pip in hand summons as ever', () => {
  assert.equal(M.noMageFull, 'pips'); assert.equal(M.noMage.pips, 2);
  // Tim's sequence (confirmed 2026-12-12): from an empty meter and no mages, three full charges
  const { s, g, clock } = arena({ foes: [[6, 0]], pips: 0 }); const K = () => g.mageMaster;
  arm(g, clock); hold(g, clock, LATE);
  assert.equal(s.mageMeter.pips, 2, '1st: two mage charges'); assert.equal(liveMages(g).mages, 0, '1st: no summon'); assert.equal(g.message, M.messages.gather);
  assert.equal(g.weaponArts.armed, false, 'the charge is spent'); assert.equal(K().stats.fizzles, 0, 'no fizzle'); assert.equal(K().stats.gathers, 1);
  arm(g, clock); hold(g, clock, LATE);
  assert.equal(liveMages(g).mages, 1, '2nd: the first mage'); assert.equal(s.mageMeter.pips, 1, '2nd: pips 2 → 1'); assert.equal(g.message, M.messages.summon);
  arm(g, clock); hold(g, clock, LATE);
  assert.equal(liveMages(g).mages, 2, '3rd: the second mage'); assert.equal(s.mageMeter.pips, 0, '3rd: pips 1 → 0'); assert.equal(K().stats.gathers, 1, 'gathered once');
  // a mage out and the meter empty: the fizzle as ever (the charge kept)
  arm(g, clock); hold(g, clock, LATE); assert.equal(liveMages(g).mages, 2); assert.equal(g.message, M.messages.fizzle); assert.equal(g.weaponArts.armed, true);
  // the cap: gathering never passes the meter (any unknown switch value reads as "pips")
  const odd = arena({ foes: [], pips: 0 }); assert.equal(mageRelease(odd.g, odd.clock.t, LATE, 'nonsense' as any), true); assert.equal(odd.s.mageMeter.pips, Math.min(M.meter.pips, M.noMage.pips)); assert.equal(liveMages(odd.g).mages, 0);
});

test('a full charge with no mage out, "two": two mages at once, side by side, for at most one pip (none needed); with a mage out, one as ever', () => {
  for (const pips of [2, 0]) {
    const { s, g, clock } = arena({ foes: [], pips }); assert.equal(mageRelease(g, clock.t, LATE, 'two'), true);
    const on = g.mageMaster.mages.filter((m: any) => m.on); assert.equal(on.length, M.noMage.mages, 'two mages'); assert.equal(s.mageMeter.pips, Math.max(0, pips - M.noMage.cost), `pips ${pips}: at most one spent`);
    assert.equal(g.message, M.messages.summonTwo); assert.ok(near(Math.hypot(on[0].x - on[1].x, on[0].y - on[1].y), M.noMage.spread, 1e-6), 'side by side');
    assert.ok(near((on[0].x + on[1].x) / 2, 10.5, 1e-6) && near((on[0].y + on[1].y) / 2, 10.45, 1e-6), 'either side of her');
    // a mage out: the full charge is the plain summon (a pip, else a fizzle)
    const before = liveMages(g).mages, p = s.mageMeter.pips, ok = mageRelease(g, clock.t, LATE, 'two');
    if (p > 0) { assert.equal(ok, true); assert.equal(liveMages(g).mages, before + 1); assert.equal(s.mageMeter.pips, p - 1); } else { assert.equal(ok, false, 'no pip: a fizzle'); assert.equal(liveMages(g).mages, before); }
  }
});

test('bounded with Echo: 60 s of three mages, two Echo glyphs and every release re-armed each frame: no pool grows, no NaN, pending copies capped', () => {
  const foes: any[] = []; for (let i = 0; i < 12; i++) foes.push([(i % 4) * 1.5 - 2, Math.floor(i / 4) * 1.5 - 1.5]);
  const { s, g, clock } = arena({ foes, passives: ['field:mage-master', 'field:transpose'], pips: 3, echo: 2 }); arm(g, clock);
  const K = () => g.mageMaster; summonAt(g, clock, 10, 10); summonAt(g, clock, 11, 10); summonAt(g, clock, 10, 11);
  const sizes = () => [K().mages.length, K().orbs.length, K().bigs.length, K().waves.length, K().echoes.length, K().flashes.length]; const first = sizes();
  for (let i = 0; i < Math.round(60 / DT); i++) {
    s.mageMeter.pips = 3; g.weaponArts.armed = true; g.weaponArts.presses = WEAPON_ARTS.arm.presses;
    for (const m of K().mages) if (m.on && m.cool > 0) m.cool = 0; // cooldowns wiped every frame
    const phase = i % 100; if (phase === 0) press(g, clock); const band = Math.floor(i / 100) % 3, len = band === 0 ? .3 : band === 1 ? 1.4 : 2.3;
    frame(g, clock, phase * DT < G + len);
    for (const e of g.enemies) { if (e.hp < 1e5) e.hp = 1e6; e.dead = false; }
    const L = liveMages(g); assert.ok(L.mages <= M.mages.cap && L.orbs <= M.orb.pool && L.bigs <= M.big.pool && L.waves <= M.wave.pool && L.echoes <= M.echo.pool && L.flashes <= M.view.flashes);
    if (i % 25 === 0) for (const list of [K().mages, K().orbs, K().bigs, K().waves, K().echoes]) for (const q of list) for (const v of Object.values(q)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `finite (${v})`);
  }
  assert.deepEqual(sizes(), first, 'the pools never grow'); assert.ok(K().stats.echoes > 20, JSON.stringify(K().stats));
  assert.ok(Number.isFinite(mageBonus(s)?.spellDamage ?? 0) && (mageBonus(s)?.spellDamage ?? 0) >= 0);
  // pending copies are not saved: a resume starts with none
  const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(clock.t))), clock.t + 10); assert.equal(liveMages(r).echoes, 0); assert.ok(liveMages(r).mages >= 1);
});

test('the spider and the Lattice text know the tuning: cadence, the stacking pylon, the self orb, Echo and the no-mage full charge', () => {
  const F: any = rowFacts(ROW_BY_ID['field:mage-master']);
  assert.match(F.mages.casts, /every 0\.7 s/); assert.match(F.mages.pylon, /for each mage/); assert.match(F.mages.pylon, /\+30%/);
  assert.match(F.charge.medium, /hurl one great orb yourself/); assert.match(F.charge.fullWithNoMageOut, /empty Mage meter it fills 2 pips/); assert.match(F.withEcho, /Echo copies/);
  const text = TOOL_FORMS['mage-master'].text; assert.match(text, /hurl one yourself/); assert.match(text, /gathers 2 pips/); assert.match(text, /Echo glyphs/);
});

// Tim, 2026-12-27: "the mages will drop and then they'll just sit there... they should still be shooting even if I don't have the
// Salvage Blade, for their duration". A mage already out keeps casting with the blade or the passive set aside.
test('a summoned mage keeps casting for its whole life with the Salvage Blade put away and the passive cleared', () => {
  const { s, g, clock } = arena({ pips: 1 }); arm(g, clock); hold(g, clock, LATE);
  const K = g.mageMaster; assert.ok(K.mages.some((m: any) => m.on), 'a mage is out');
  s.equipment.primary = null; s.lattice.passives = []; assert.equal(mageOn(s), false, 'the blade and the passive are gone');
  const before = K.stats.orbs; idle(g, clock, 3);
  assert.ok(K.stats.orbs > before, `it still casts (${before} -> ${K.stats.orbs})`);
});
