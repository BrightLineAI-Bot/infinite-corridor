// Aura Shards (Tim, 2026-12-12; src/lattice-fields.ts AURA_SHARDS, src/spell-clone.ts ownAura): a Transit Lattice field passive.
// With it held, the auras (Cripple Vortex, Shadow Boxing, Essence Walk, Imbue Weapon) count, while they last, as one of the
// Wayfarer's own lingering spell fields centred on her (Sanctum, Wellspring Ground) and as a spell running (Charged Air,
// Spellblade). Without it nothing changes. Found in a reliquary from the seeded pool (Exploration), a Lattice pick (Classic).
// Integration tests on a full Game (the real update, cast and damage paths) on a flat 32 x 32 floor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { AURA_SHARDS, FIELD, FIELD_PASSIVES, FIELD_KEYS, fieldForm, auraNames } from '../src/lattice-fields.ts';
import { ownAura, auraLive, auraRadius } from '../src/spell-clone.ts';
import { CRIPPLE_VORTEX } from '../src/cripple-spells.ts';
import { SPELLS, APERTURE_BANDS } from '../src/items.ts';
import { RELIQUARY, reliquaryOrder, WORLD_WITHHELD, worldWithheld, earnedWorld } from '../src/world-routes.ts';
import { PROGRESSION_ROWS, ROW_BY_ID, startJourney, progressionState } from '../src/progression.ts';
import { reliquaryEnd, openReliquary } from '../src/world-finds.ts';
import { toggleLatticePassive } from '../src/constellation.ts';
import { generateDungeon } from '../src/world.ts';
import { lookupRules, rowFacts, pairVerdict, spellPresence, auraShardsFacts, findRows } from '../src/hunter-rules.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const KEY = 'field:aura-shards', AURAS = Object.keys(AURA_SHARDS.auras), DT = 1 / 30;
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
function arena(passives: string[] = [], { foes = [] as number[][], seed = 'AURA' } = {}) {
  const s: any = freshSave(); s.seed = seed; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = passives.map((id) => `field:${id}`); s.maxHp = 100;
  s.stats.Focus = 10; s.stats.Finesse = 10; s.level = 20;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: 100 }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([fx, fy], i) => Object.assign(createCombatant('ashling', 10 + fx, 10 + fy), { id: `foe-${i}`, hp: 1e7, maxHp: 1e7, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro: true }));
  return { s, g, clock: { t: 1000 } };
}
const cast = (g: any, id: string, clock: { t: number }) => { g.lastUpdateNow = clock.t; return g.castSpell(id); };
const run = (g: any, seconds: number, clock: { t: number }, each: () => void = () => {}) => { for (let t = 0; t < seconds - 1e-9; t += DT) { clock.t += DT * 1000; g.lastUpdateNow = clock.t; each(); g.update(DT, idle, clock.t); } };
// The two queries as they were before Aura Shards (release 515, spell-clone.ts), for the "nothing changes" proof.
const oldInOwnField = (g: any) => { const p = g.player, x = p.x + .5, y = p.y + .45; return g.ownSpellFx(true).some((e: any) => Math.hypot(e.x - x, e.y - y) <= e.radius); };
const oldRunning = (g: any, now: number) => now < (g.aegisUntil || 0) || now < (g.boxingUntil || 0) || !!g.orbit || (g.shadowCloneActive(now) && !g.shadowClone.marginalia && !g.shadowClone.boxing) || g.ownSpellFx().length > 0;

test('Aura Shards: a field passive with its auras in a data table, and text in the style of the others', () => {
  assert.ok(FIELD_KEYS.includes(KEY)); assert.equal(fieldForm(KEY).name, 'Aura Shards'); assert.equal(FIELD_PASSIVES['aura-shards'].rules, AURA_SHARDS);
  assert.deepEqual(AURAS, ['cripple-vortex', 'shadow-boxing', 'essence-walk', 'heavenly-pact' /* 2026-12-24 */, 'imbue-weapon']);
  for (const id of [...AURAS, ...Object.keys(AURA_SHARDS.notAuras)]) assert.ok(SPELLS[id], id);
  for (const id of Object.keys(AURA_SHARDS.notAuras)) assert.ok(!AURAS.includes(id), `${id} is listed once`);
  assert.equal(AURA_SHARDS.auras['cripple-vortex'].radius, CRIPPLE_VORTEX.radius);
  for (const A of Object.values(AURA_SHARDS.auras) as any[]) { assert.ok(A.radius > 0 && typeof A.clock === 'string' && A.why); assert.ok(!/\d/.test(A.why), 'no numbers restated'); }
  const text = FIELD_PASSIVES['aura-shards'].text;
  assert.match(text, /^Your auras \(Cripple Vortex, Shadow Boxing, Essence Walk, Heavenly Pact and Imbue Weapon\) count as lingering spells/); assert.ok(text.includes(auraNames()));
  for (const n of ['Sanctum', 'Wellspring Ground', 'Charged Air', 'Spellblade', 'Drift Field']) assert.ok(text.includes(n), n);
  assert.ok(!/\b(claude|opus|sonnet|haiku|gpt)\b/i.test(text));
});

test('Cripple Vortex with Wellspring Ground: recovery is 30% faster only with Aura Shards held', () => {
  const recovered = (passives: string[]) => {
    const { s, g, clock } = arena(passives); assert.ok(cast(g, 'cripple-vortex', clock)); assert.ok(g.crippleVortex);
    s.magicSkills.cooldowns['spell:ember-ring'] = 5; const vortexCd = s.magicSkills.cooldowns['spell:cripple-vortex'];
    run(g, 2, clock); return { ring: 5 - s.magicSkills.cooldowns['spell:ember-ring'], vortex: vortexCd - s.magicSkills.cooldowns['spell:cripple-vortex'], field: g.inOwnField() };
  };
  const plain = recovered(['wellspring']), shards = recovered(['wellspring', 'aura-shards']), alone = recovered(['aura-shards']);
  assert.equal(plain.field, false, 'without Aura Shards the aura is not a field'); assert.equal(shards.field, true);
  const rate = 1 + FIELD_PASSIVES.wellspring.rate;
  assert.ok(Math.abs(shards.ring / plain.ring - rate) < .02, `${shards.ring} vs ${plain.ring}`);
  assert.ok(Math.abs(shards.vortex / plain.vortex - rate) < .02, 'its own cooldown too');
  assert.ok(Math.abs(alone.ring - plain.ring) < 1e-9, 'Aura Shards alone speeds nothing');
});

test('Sanctum: inside an aura (Aura Shards held) she takes less and mends; without it, nothing', () => {
  const mended = (passives: string[]) => { const { g, clock } = arena(passives); cast(g, 'cripple-vortex', clock); g.player.hp = 50; run(g, 1, clock); return g.player.hp; };
  const plain = mended(['sanctum']), shards = mended(['sanctum', 'aura-shards']);
  assert.equal(plain, 50, 'no field, no mend (and no foe to leech from)');
  assert.ok(shards > 50 + 100 * FIELD_PASSIVES.sanctum.mend * .9, `mended ${shards}`); // as tests/lattice-fields-515.test.ts measures it
  // the guard: a hostile shot that lands while she stands in the aura loses Sanctum's share (Essence Walk in both runs)
  const hurt = (passives: string[]) => { const { g, clock } = arena(passives); cast(g, 'essence-walk', clock); run(g, DT, clock); g.player.invulnerableUntil = 0; g.player.hp = 80;
    g.projectiles.push({ id: 'foe-shot', x: g.player.x + .5, y: g.player.y + .45, dx: 1, dy: 0, speed: .01, life: 1, damage: 20, hostile: true, hits: {}, age: 0 });
    run(g, DT * 2, clock); return 80 - g.player.hp; };
  const a = hurt(['sanctum']), b = hurt(['sanctum', 'aura-shards']);
  assert.ok(a > 5, `the shot landed (${a})`); assert.ok(b < a * (1 - FIELD_PASSIVES.sanctum.guard) + 1, `${b} vs ${a}`);
});

test('Charged Air and Spellblade count an aura as a spell running only with Aura Shards', () => {
  const tool = { id: 't', name: 'Needle Caster', slot: 'secondary', property: 'quick', power: 5, tier: 'common', affixes: [] };
  const shot = (passives: string[]) => { const { s, g, clock } = arena(passives); s.equipment.secondary = { ...tool }; cast(g, 'cripple-vortex', clock); run(g, DT, clock); g.fireSecondary(clock.t + 50, { x: 1, y: 0 }); return g.projectiles.find((p: any) => !p.hostile && String(p.id).startsWith('shot-')); };
  const plain = shot(['charged-air']), charged = shot(['charged-air', 'aura-shards']);
  assert.equal(plain.scale, undefined, 'Cripple Vortex alone is not a spell running'); assert.equal(charged.scale, FIELD_PASSIVES['charged-air'].scale); assert.ok(charged.damage > plain.damage);
  for (const id of ['cripple-vortex', 'imbue-weapon', 'essence-walk']) {
    const { g, clock } = arena(['spellblade', 'aura-shards']), before = g.fistPower(); assert.equal(g.spellbladeOn(), false);
    assert.ok(cast(g, id, clock), id); assert.ok(g.spellRunning(clock.t), id); assert.ok(g.spellbladeOn(clock.t), id);
    assert.ok(Math.abs(g.fistPower() / before - (1 + FIELD_PASSIVES.spellblade.damage)) < 1e-9, id);
    const { g: h, clock: hc } = arena(['spellblade']); cast(h, id, hc); assert.equal(h.spellbladeOn(hc.t), false, `${id} without Aura Shards`);
  }
});

test('each aura: a field centred on her and a spell running while it lasts (Aura Shards held); not after; the others never', () => {
  for (const id of AURAS) {
    const { g, clock } = arena(['aura-shards']); assert.equal(ownAura(g, clock.t), null);
    assert.ok(cast(g, id, clock), id); run(g, DT, clock);
    assert.equal(ownAura(g, clock.t), id); assert.ok(auraLive(g, id, clock.t)); assert.ok(g.inOwnField(), id); assert.ok(g.spellRunning(clock.t), id);
    assert.ok(auraRadius(g, id) > 0); g.player.x = 20; assert.ok(g.inOwnField(), `${id} goes with her`);
    assert.equal(g.ownSpellFx(true).length, 0, `${id} is not a placed field (Drift Field has nothing to drag)`);
    run(g, SPELLS[id].lifetime + .5, clock); assert.equal(ownAura(g, clock.t), null, `${id} ended`); assert.equal(g.inOwnField(), false, id);
    // without Aura Shards: never a field, and a spell running only where it already was (Shadow Boxing)
    const { g: h, clock: hc } = arena([]); cast(h, id, hc); run(h, DT, hc); assert.equal(ownAura(h, hc.t), null); assert.equal(h.inOwnField(), false, id); assert.equal(h.spellRunning(hc.t), id === 'shadow-boxing', id);
  }
  // Pierce grows Cripple Vortex's field with the aura itself
  { const { g, clock } = arena(['aura-shards']); cast(g, 'cripple-vortex', clock); g.crippleVortex.radius = 3.4; assert.equal(auraRadius(g, 'cripple-vortex'), 3.4); }
  for (const id of Object.keys(AURA_SHARDS.notAuras)) { const { g, clock } = arena(['aura-shards']); cast(g, id, clock); assert.equal(ownAura(g, clock.t), null, id); assert.equal(g.inOwnField(), false, id); }
});

test('without Aura Shards nothing changes: the field and spell-running checks equal the old ones, frame by frame, every spell cast', () => {
  const { s, g, clock } = arena(['wellspring', 'sanctum', 'charged-air', 'spellblade', 'drift-field'], { foes: [[2, 0], [-3, 1]] }); let frames = 0, inField = 0, running = 0;
  run(g, 20, clock, () => { s.magicSkills.cooldowns = {}; if (frames % 7 === 0) cast(g, Object.keys(SPELLS)[(frames / 7) % Object.keys(SPELLS).length], clock);
    const a = g.inOwnField(), b = g.spellRunning(clock.t); assert.equal(a, oldInOwnField(g)); assert.equal(b, oldRunning(g, clock.t)); assert.equal(ownAura(g, clock.t), null); frames++; if (a) inField++; if (b) running++; });
  assert.ok(inField > 0 && running > 0, `fields ${inField}, running ${running} of ${frames}`);
  // the passive held while the Lattice is closed does nothing either
  const { s: c, g: k, clock: kc } = arena(['wellspring', 'aura-shards']); c.farArray.listeners = 0; cast(k, 'cripple-vortex', kc); assert.equal(ownAura(k, kc.t), null); assert.equal(k.inOwnField(), false);
});

test('every spell cast with cooldowns wiped each frame for 60 s, Aura Shards and every field passive held: no NaN, bounded', () => {
  const { s, g, clock } = arena(['aura-shards', 'wellspring'], { foes: [[2, 0], [-2, 1], [0, 3]] }); s.lattice.extra.passive = 3; s.lattice.passives.push('field:sanctum', 'field:charged-air', 'field:spellblade');
  const ids = Object.keys(SPELLS); let most = { fx: 0, shots: 0 }, i = 0;
  run(g, 60, clock, () => { s.magicSkills.cooldowns = {}; g.spellCooldownRemaining = 0; cast(g, ids[i++ % ids.length], clock); g.player.hp = Math.max(g.player.hp, 1);
    most.fx = Math.max(most.fx, g.effects.length); most.shots = Math.max(most.shots, g.projectiles.length); });
  assert.ok(Number.isFinite(g.player.hp) && Number.isFinite(g.player.x) && Number.isFinite(g.player.y));
  for (const e of g.enemies) assert.ok(Number.isFinite(e.hp), e.id);
  if (g.crippleVortex) for (const k of ['left', 'power', 'radius', 'every']) assert.ok(Number.isFinite(g.crippleVortex[k]), k);
  for (const v of Object.values(s.magicSkills.cooldowns) as number[]) assert.ok(Number.isFinite(v) && v >= 0);
  assert.ok(most.fx < 400 && most.shots < 400, `bounded (${most.fx} effects, ${most.shots} shots)`);
});

test('lookup_rules: Cripple Vortex × Wellspring says "yes, with Aura Shards"; "yes" while held; nothing of it while unknown', () => {
  const P = spellPresence();
  for (const id of AURAS) { assert.equal(P[id].aura, true, id); assert.equal(P[id].fieldWithAuraShards, true, id); assert.equal(P[id].runningWithAuraShards, true, id); }
  for (const id of Object.keys(SPELLS).filter((x) => !AURAS.includes(x))) { assert.equal(P[id].aura, false); assert.equal(P[id].fieldWithAuraShards, P[id].field, id); assert.equal(P[id].runningWithAuraShards, P[id].running, id); }
  assert.equal(P['cripple-vortex'].field, false, 'without it, as before'); assert.equal(P['imbue-weapon'].running, false);
  const classic = (held: boolean) => { const s: any = freshSave(); s.seed = 'AURA-TALK'; s.perception.aperture = 5000; s.farArray.listeners = 1; s.lattice.passives = held ? ['field:wellspring', KEY] : ['field:wellspring']; return s; };
  const known = classic(false); assert.equal(progressionState(known, ROW_BY_ID[KEY]), 'owned', 'Classic: a Lattice pick, in view');
  const v = lookupRules(known, { name: 'Cripple Vortex', against: 'Wellspring Ground' }).pair.find((p: any) => p.b === 'Wellspring Ground');
  assert.equal(v.verdict, 'yes, with Aura Shards'); assert.match(v.text, /^Yes, with Aura Shards: Wellspring Ground needs/); assert.match(v.text, /Without it, no: Cripple Vortex is an aura that moves with you, not a field/);
  const held = lookupRules(classic(true), { name: 'Cripple Vortex', against: 'Wellspring Ground' }).pair.find((p: any) => p.b === 'Wellspring Ground');
  assert.equal(held.verdict, 'yes'); assert.match(held.text, /you hold Aura Shards/);
  for (const [spell, passive, want] of [['Imbue Weapon', 'Spellblade', 'yes, with Aura Shards'], ['Essence Walk', 'Charged Air', 'yes, with Aura Shards'], ['Shadow Boxing', 'Sanctum', 'yes, with Aura Shards'], ['Cripple Vortex', 'Drift Field', 'no'], ['Kneecapper', 'Wellspring Ground', 'no'], ['Ember Ring', 'Wellspring Ground', 'yes'], ['Shadow Boxing', 'Spellblade', 'yes']])
    assert.equal(lookupRules(known, { name: spell, against: passive }).pair.find((p: any) => p.b === passive)?.verdict, want, `${spell} × ${passive}`);
  const facts: any = lookupRules(known, { name: 'Cripple Vortex' }).matches[0].facts; assert.equal(facts.leavesLingeringField, false); assert.ok(facts.withFieldPassives.includes('Wellspring Ground: no'));
  assert.equal(facts.withAuraShards.leavesLingeringField, true); assert.ok(facts.withAuraShards.withFieldPassives.includes('Wellspring Ground: yes')); assert.ok(facts.withAuraShards.withFieldPassives.includes('Drift Field: no'));
  const wg: any = lookupRules(known, { name: 'Wellspring Ground' }).matches[0].facts; assert.deepEqual(wg.withAuraShards.alsoCount.sort(), ['Cripple Vortex', 'Essence Walk', 'Heavenly Pact' /* 2026-12-24 */, 'Imbue Weapon', 'Shadow Boxing']);
  // Aura Shards itself, and its pairs
  assert.equal(findRows('Aura Shards')[0].row.id, KEY); const F: any = rowFacts(ROW_BY_ID[KEY]); assert.deepEqual(F, auraShardsFacts());
  assert.deepEqual(F.auras.map((a: any) => a.name), ['Cripple Vortex', 'Shadow Boxing', 'Essence Walk', 'Heavenly Pact' /* 2026-12-24 */, 'Imbue Weapon']); assert.match(F.pulses, /no passive adds pulses/);
  const row = (n: string) => findRows(n)[0].row;
  assert.equal(pairVerdict(ROW_BY_ID[KEY], row('Cripple Vortex')).verdict, 'yes'); assert.equal(pairVerdict(row('Kneecapper'), ROW_BY_ID[KEY]).verdict, 'no'); assert.equal(pairVerdict(ROW_BY_ID[KEY], row('Aegis')).verdict, 'no');
  assert.equal(pairVerdict(ROW_BY_ID[KEY], ROW_BY_ID['field:wellspring']).verdict, 'yes'); assert.equal(pairVerdict(ROW_BY_ID[KEY], ROW_BY_ID['field:drift-field']).verdict, 'no');
  // spoilers: under Exploration, before it is found, Cripple Vortex × Wellspring is the old "no" and never names Aura Shards
  const v1: any = startJourney(Object.assign(freshSave(), { seed: 'AURA-V1' }), {}); v1.perception.aperture = 5000; v1.farArray.listeners = 1; v1.level = 30; v1.progression.kept = [...v1.progression.kept, 'spell:cripple-vortex'];
  assert.ok(worldWithheld(v1, KEY)); const out = lookupRules(v1, { name: 'Cripple Vortex', against: 'Wellspring Ground' }), txt = JSON.stringify(out);
  assert.ok(!/Aura Shards/.test(txt), 'not named while unknown'); const p = out.pair.find((q: any) => q.b === 'Wellspring Ground'); if (p.verdict !== 'unknown') assert.equal(p.verdict, 'no');
  assert.equal(pairVerdict(row('Cripple Vortex'), ROW_BY_ID['field:wellspring']).verdict, 'no', 'no save given: as before');
});

test('obtained: a reliquary\'s, from the seeded pool (as Fire Lord and Mage Master); a Lattice pick in Classic', () => {
  assert.ok(RELIQUARY.pool.includes(KEY)); assert.ok(WORLD_WITHHELD.includes(KEY));
  const row = ROW_BY_ID[KEY]; assert.equal(row.v1.route, 'R'); assert.equal(row.group, 'lattice'); assert.equal(row.name, 'Aura Shards'); assert.ok(PROGRESSION_ROWS.includes(row));
  for (const seed of ['A', 'B', 'POOL-A', 'SEED-7', 'x1']) { const order = reliquaryOrder(seed).filter((id) => id !== KEY), was = [...order].sort((a, b) => order.indexOf(a) - order.indexOf(b)); assert.equal(order.length, RELIQUARY.pool.length - 1); assert.deepEqual(order, was); }
  // Exploration: withheld until a reliquary gives it; then the Lattice takes it
  const s: any = startJourney(Object.assign(freshSave(), { seed: 'AURA-REACH' }), {}); s.perception.aperture = APERTURE_BANDS[13].threshold; s.farArray.listeners = 1; s.level = 30;
  assert.ok(worldWithheld(s, KEY)); assert.equal(toggleLatticePassive(s, KEY).ok, false);
  const map = generateDungeon('AURA-REACH');
  for (let i = 0; i < RELIQUARY.pool.length && !earnedWorld(s, KEY); i++) openReliquary(s, reliquaryEnd(s, map, RELIQUARY.certain[i % 4] === 'horde' && i ? 'deep' : RELIQUARY.certain[i % 4], `r${i}`, 'a', { x: 5, y: 5 }) || (s.feats.reliquary.sites[`r${i}`] = { kind: 'deep', area: 'a', x: 1, y: 1, state: 'waiting' }, { kind: 'reliquary', site: `r${i}` }));
  assert.ok(earnedWorld(s, KEY), 'a reliquary gave it'); assert.ok(!worldWithheld(s, KEY)); s.lattice.passives = []; assert.ok(toggleLatticePassive(s, KEY).ok); assert.ok(s.lattice.passives.includes(KEY));
  // Classic: a Lattice pick once the Lattice opens
  const c: any = startJourney(Object.assign(freshSave(), { seed: 'AURA-C' }), { mode: 0 }); c.perception.aperture = APERTURE_BANDS[13].threshold; c.farArray.listeners = 1; ensureLattice(c);
  assert.ok(!worldWithheld(c, KEY)); assert.ok(toggleLatticePassive(c, KEY).ok);
});

test('save and exact resume: nothing new in the save; mid-aura, a reload is still inside its field and recovering faster', () => {
  const { s, g, clock } = arena(['wellspring', 'aura-shards']); cast(g, 'cripple-vortex', clock); run(g, 1, clock); s.magicSkills.cooldowns['spell:ember-ring'] = 5;
  const text = serializeSave(g.exportSnapshot(clock.t)), back: any = migrateSave(deserializeSave(text));
  assert.deepEqual(back.lattice.passives, ['field:wellspring', KEY]); assert.ok(!('auraShards' in back) && !JSON.stringify(back.session.playerRuntime).includes('aura'), 'no new save field');
  const h: any = new Game(back, clock.t); h.lastUpdateNow = clock.t; assert.ok(h.crippleVortex); assert.equal(ownAura(h, clock.t), 'cripple-vortex'); assert.ok(h.inOwnField()); assert.ok(h.spellRunning(clock.t));
  // both carry on alike
  for (const x of [g, h]) { x.map = g.map; x.area = 'dungeon'; Object.assign(x.player, { x: 10, y: 10 }); x.enemies = []; }
  const c1 = { t: clock.t }, c2 = { t: clock.t }; run(g, 1, c1); run(h, 1, c2);
  assert.ok(Math.abs(s.magicSkills.cooldowns['spell:ember-ring'] - h.save.magicSkills.cooldowns['spell:ember-ring']) < 1e-6);
  assert.ok(5 - h.save.magicSkills.cooldowns['spell:ember-ring'] > 1.25, 'Wellspring Ground after the reload');
  // a Shadow Boxing window (a resumed clock) too
  const { g: b, clock: bc } = arena(['spellblade', 'aura-shards']); cast(b, 'imbue-weapon', bc); const r: any = new Game(migrateSave(deserializeSave(serializeSave(b.exportSnapshot(bc.t)))), bc.t);
  assert.ok(r.spellbladeOn(bc.t), 'Imbue Weapon resumed counts as a spell running');
  assert.ok(FIELD.minLife > 0);
});
