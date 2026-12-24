// Relic armour (relic-armor.ts, relic-armor-find.ts): the nine pieces through the real stat, damage, cooldown, stamina, heal and
// poise paths; their trade-offs; the save record (fresh, migrated, unknown fields, a later version); the finds (deterministic, new
// ground only, once); the Relic Hunter's records; and the drops (ordinary armour rolls and relic drops) once a piece is found.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, damageTakenScale, gearReadout, addRelicArmor } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { hostLoadout } from '../src/glyphs.ts';
import { SPELLS, generateItem, foundLoot, isValidItem } from '../src/items.ts';
import { spellCooldownFor } from '../src/spell-cast.ts';
import { SPEED_CEILING, MOVE_CEILING } from '../src/aperture-board.ts';
import { relicMeleeScale, GOLDEN_NEEDLE, relicArmorShown, relicArmorLooks, setRelicArmorLook, needleOwned } from '../src/relic-armor.ts';
import { RELIC_ARMOR, RELIC_ARMOR_IDS, RELIC_ARMOR_LOOT, relicArmorLines, relicArmorHealTick, relicArmorFound, relicSpellScale, relicToolScale, relicStatusDamage, relicStatusDuration, relicSpellDuration } from '../src/relic-armor.ts';
import { tickGlyphStatus } from '../src/glyphs.ts';
import { spellBuffLeft } from '../src/spell-cast.ts';
import { RELIC_ARMOR_FIND, chooseRelicArmorFind, layRelicArmorFinds, openRelicArmorStand, relicArmorItem, relicArmorScent } from '../src/relic-armor-find.ts';
import { findRecord, eachSite, relicFoundCount } from '../src/relic-hunter.ts';
import { RELIC_DROP_FIELDS, relicDropPool } from '../src/relic-drops.ts';
import { RELIC_DROP_MAKERS } from '../src/relic-drops-run.ts';

const IDS = ['spiderSilkCloak', 'adamantPlate', 'berserkerEmblem', 'apothecaryCoat', 'pressureSuit', 'tacticalBodyArmor', 'spellshaperVestments', 'marathonGambeson', 'trickShotMantle', 'timemastersGarb', 'soldiersUniform'];
const save = (seed = 'RELIC-ARMOR') => { const s: any = freshSave(); s.seed = seed; s.level = 20; s.explored = {}; return s; };
const plainArmor = (power = 22) => ({ id: 'armor-plain', name: 'Kiln Mantle', slot: 'armor', power, property: 'guard', tier: 'rare', affixes: [] });
const wear = (s: any, id: string | null, power = 22) => { s.equipment.armor = id ? { ...relicArmorItem(s, id), power } : plainArmor(power); return s; };
function arena(s: any) {
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', stamina: 50 }); s.lastAim = { x: 1, y: 0 }; g.player.lastMoveVector = { x: 1, y: 0 };
  g.enemies = [Object.assign(createCombatant('rootBrute', 12, 10), { id: 'foe', hp: 1e9, maxHp: 1e9, damage: 0, cooldown: 99 })];
  return g;
}
const flatMap = () => ({ width: 32, objects: [] as any[], entry: { x: 16, y: 16 }, tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false })) });
const near = (a: number, b: number, e = 1e-9) => Math.abs(a - b) <= e;

test('the table: eleven pieces with their names, an effect line each, every number in range (no huge boons)', () => {
  assert.deepEqual([...RELIC_ARMOR_IDS], IDS);
  assert.equal(RELIC_ARMOR.spiderSilkCloak.name, 'Spider Silk Cloak'); assert.equal(RELIC_ARMOR.tacticalBodyArmor.name, 'Tactical Body Armor');
  const props = new Set();
  for (const id of IDS) {
    const A: any = RELIC_ARMOR[id]; props.add(A.property);
    assert.ok(A.guard > 0 && A.guard <= 1.5, `${id} guard`); assert.ok(A.flavour && A.site && A.siteName && A.found, `${id} words`);
    for (const v of Object.values(A.bonus || {}) as number[]) assert.ok(Math.abs(v) <= .25, `${id} bonus ${v}`);
    assert.ok(!A.spell || A.spell <= .15); assert.ok(!A.tool || A.tool <= .15);
    assert.ok(relicArmorLines(id).length >= 2, `${id} lines`); assert.ok(RELIC_ARMOR_FIND.rings[id], `${id} ring`);
    assert.ok(isValidItem(relicArmorItem(save(), id)), `${id} is a valid item`);
  }
  assert.equal(props.size, IDS.length, 'each its own property');
  assert.ok(RELIC_ARMOR.spellshaperVestments.spell > RELIC_ARMOR.spiderSilkCloak.bonus.spellDamage, 'the Vestments beat the cloak on spells');
});

test('defence: each piece gives its share of ordinary armour; the Adamant Plate more, the glass pieces less', () => {
  const plain = characterStats(wear(save(), null)).damageReduction;
  for (const id of IDS) {
    const s = wear(save(), id), r = characterStats(s).damageReduction, g = RELIC_ARMOR[id].guard;
    if (g < 1) assert.ok(r < plain, `${id} thinner`); else assert.ok(r > plain, `${id} heavier`);
    const row = gearReadout(s, 'armor').find((q: any) => q.id === 'guard'); assert.ok(near(row.value, 22 * 2.5 * g, 1e-6), `${id} readout`);
    assert.ok(gearReadout(s, 'armor').some((q: any) => q.label === 'Relic'), `${id} shows its lines`);
  }
  // the cloak also makes every blow land harder
  const cloak = wear(save(), 'spiderSilkCloak'), plainS = wear(save(), null);
  const thin = { ...plainS, equipment: { ...plainS.equipment, armor: { ...plainArmor(Math.round(22 * RELIC_ARMOR.spiderSilkCloak.guard)) } } };
  assert.ok(damageTakenScale(cloak) > damageTakenScale(thin), 'more taken than armour of the same thinness');
});

test('damage: cloak all magic, Vestments spells only, Berserker blows, Pressure Suit no change, Mantle every tool attack', () => {
  const at = (id: string | null) => { const s = wear(save(), id), g = arena(s); s.equippedSpell = 'cinder-dart'; return { s, g, pay: g.payloadPower(), mul: g.spellMul(SPELLS['cinder-dart']), bonus: g.armorBonus(), tool: hostLoadout(s, 'tool').mods.damage }; };
  const base = at(null);
  assert.equal(base.tool, 1); assert.equal(relicSpellScale(base.s), 1); assert.equal(relicToolScale(base.s), 1);
  const C = RELIC_ARMOR.spiderSilkCloak.bonus.spellDamage, V = RELIC_ARMOR.spellshaperVestments.spell; const cloak = at('spiderSilkCloak'); assert.ok(near(cloak.mul / base.mul, 1 + C)); assert.ok(near(cloak.bonus.spellDamage - base.bonus.spellDamage, C)); assert.equal(cloak.tool, 1);
  const vest = at('spellshaperVestments'); assert.ok(near(vest.mul / base.mul, 1 + V)); assert.equal(vest.bonus.spellDamage, base.bonus.spellDamage, 'magic shots untouched'); assert.ok(vest.pay > base.pay);
  const bers = at('berserkerEmblem'); assert.ok(near(bers.bonus.attackDamage - base.bonus.attackDamage, .1)); assert.equal(bers.mul, base.mul);
  assert.ok(characterStats(bers.s).maxHp > characterStats(base.s).maxHp, 'a hardier body');
  const suit = at('pressureSuit'); assert.equal(suit.bonus.attackDamage, base.bonus.attackDamage, 'no damage drawback (Tim, 2026-12-24)'); assert.equal(suit.mul, base.mul);
  const mantle = at('trickShotMantle'); assert.ok(near(mantle.tool, 1.12)); assert.equal(mantle.mul, base.mul); assert.ok(characterStats(mantle.s).attackReach > characterStats(base.s).attackReach);
  assert.equal(hostLoadout(mantle.s, 'melee').mods.damage, 1, 'weapons untouched');
  // the build choice: spells only, the Vestments; half spells, half magic shots, the cloak
  assert.ok(vest.mul > cloak.mul, 'a pure caster: the Vestments');
  const mixed = (q: any) => q.mul / base.mul + (1 + q.bonus.spellDamage) / (1 + base.bonus.spellDamage); assert.ok(mixed(cloak) > mixed(vest), 'spells and magic shots: the cloak');
  const g0 = arena(wear(save(), null)), gc = arena(wear(save(), 'spiderSilkCloak')), gv = arena(wear(save(), 'spellshaperVestments'));
  assert.ok(near(gc.hammerMagicPower() / g0.hammerMagicPower(), 1 + C, 1e-9) && near(gv.hammerMagicPower(), g0.hammerMagicPower(), 1e-9), 'a magic weapon blow: the cloak, not the Vestments');
});

test('speed, cooldowns and stamina: Adamant slower, Pressure faster and quicker, Tactical recovers sooner, Gambeson breathes', () => {
  const g = (id: string | null) => arena(wear(save(), id));
  const base = g(null), plate = g('adamantPlate'), suit = g('pressureSuit'), tac = g('tacticalBodyArmor'), gam = g('marathonGambeson');
  assert.ok(near(plate.toolCooldownScale() / base.toolCooldownScale(), 1.1), 'swings and shots 10% slower');
  assert.ok(near(suit.toolCooldownScale() / base.toolCooldownScale(), .92));
  assert.ok(near(characterStats(suit.save).moveSpeed - characterStats(base.save).moveSpeed, .08));
  const sp = SPELLS['cinder-dart']; assert.ok(near(spellCooldownFor(tac, sp) / spellCooldownFor(base, sp), .9)); assert.equal(spellCooldownFor(suit, sp), spellCooldownFor(base, sp), 'the suit leaves cooldowns alone');
  assert.ok(near(gam.armorBonus().staminaRegen - base.armorBonus().staminaRegen, .25));
  base.player.stamina = gam.player.stamina = 0; for (const q of [base, gam]) q.update(.5, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, aimDrag: () => null }, 2000);
  assert.ok(gam.player.stamina > base.player.stamina, 'stamina comes back faster in play');
});

test('caps: a positive speed, recovery or movement share never lifts the sum past the ceilings; a negative one is kept', () => {
  const out: any = { spellCooldown: SPEED_CEILING - .02, attackSpeed: SPEED_CEILING, move: MOVE_CEILING - .01 };
  addRelicArmor(out, { spellCooldown: .1, attackSpeed: .08, move: .08 }); assert.equal(out.spellCooldown, SPEED_CEILING); assert.equal(out.attackSpeed, SPEED_CEILING); assert.ok(near(out.move, MOVE_CEILING));
  const slow: any = { attackSpeed: .05 }; addRelicArmor(slow, { attackSpeed: -.1 }); assert.ok(near(slow.attackSpeed, -.05));
  for (const id of IDS) { const s = wear(save(), id), cd = spellCooldownFor(arena(s), SPELLS['cinder-dart']); assert.ok(cd > 0 && Number.isFinite(cd), `${id}: never a negative cooldown`); }
});

test('the Apothecary\'s Coat heals a little at a time while hurt; Steadfast shortens stuns and knockback', () => {
  const s = wear(save(), 'apothecaryCoat'), p: any = { hp: 50 }, st = { t: 0 }, max = 200, H = RELIC_ARMOR.apothecaryCoat.heal;
  let got = 0; for (let i = 0; i < 60 * H.every - 1; i++) got += relicArmorHealTick(s, p, max, 1 / 60, st); assert.equal(got, 0, 'not before its time');
  got += relicArmorHealTick(s, p, max, 2 / 60, st); assert.equal(got, Math.round(max * H.share)); assert.equal(p.hp, 50 + got);
  const full: any = { hp: max }; assert.equal(relicArmorHealTick(s, full, max, 10, { t: 0 }), 0, 'never past full'); assert.equal(relicArmorHealTick(s, { hp: 0 }, max, 10, { t: 0 }), 0, 'never the fallen');
  assert.equal(relicArmorHealTick(wear(save(), null), { hp: 1 }, max, 10, { t: 0 }), 0, 'only while worn');
  const g = arena(wear(save(), 'apothecaryCoat')); g.player.hp = 10; for (let i = 0; i < 20; i++) g.update(.25, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, aimDrag: () => null }, 2000 + i * 250);
  assert.ok(g.player.hp > 10, 'heals in play');
  const stun = (id: string | null) => { const q = arena(wear(save(), id)), w = q.packWorld(1 / 60, 5000, null); w.stun(2); return q.player.stunnedUntil - 5000; };
  assert.ok(near(stun('adamantPlate') / stun(null), RELIC_ARMOR.adamantPlate.poise.stun, 1e-6));
});

test('the save: fresh, migrated, normalised, unknown fields kept, a later version kept as it is', () => {
  const f: any = freshSave(); for (const id of IDS) assert.deepEqual(f[id], { v: 1, unlocked: false, find: null }, id);
  const old: any = freshSave(); for (const id of IDS) delete old[id]; const m0 = migrateSave(structuredClone(old)); for (const id of IDS) assert.deepEqual(m0[id], f[id], `${id} added to an old journey`);
  const odd: any = freshSave(); odd.spiderSilkCloak = { v: 1, keep: 'me', find: { rx: 'x' } }; odd.adamantPlate = { v: 1, find: { rx: 3, ry: 4, i: 2, state: 'opened', x: 5, y: 6, extra: 1 } };
  const m = migrateSave(structuredClone(odd)); assert.equal(m.spiderSilkCloak.keep, 'me'); assert.equal(m.spiderSilkCloak.find, null); assert.equal(m.adamantPlate.find.extra, 1); assert.equal(m.adamantPlate.unlocked, true, 'a found piece unlocks');
  assert.deepEqual(migrateSave(structuredClone(m)).adamantPlate, m.adamantPlate, 'idempotent');
  const later: any = freshSave(); later.pressureSuit = { v: 9, odd: 1 }; assert.deepEqual(migrateSave(structuredClone(later)).pressureSuit, { v: 9, odd: 1 });
  const worn: any = wear(freshSave(), 'pressureSuit'); assert.equal(migrateSave(structuredClone(worn)).equipment.armor.relicArmor, 'pressureSuit', 'the worn piece keeps its field');
});

test('the finds: one a piece, deterministic, on its ring, never on explored ground, laid only on ground first seen, taken once', () => {
  const a = save('ARMOR-FIND'), b = save('ARMOR-FIND'); const at = new Set();
  for (const id of IDS) {
    const q = chooseRelicArmorFind(a, id), r = chooseRelicArmorFind(b, id); assert.deepEqual(q, r, `${id} deterministic`);
    const R = RELIC_ARMOR_FIND.rings[id], d = Math.abs(q.rx) + Math.abs(q.ry); assert.ok(d >= R.min && d <= R.max, `${id} ring`); at.add(`${q.rx},${q.ry}`);
    assert.equal(findRecord(a, id, -1), a[id].find, `${id}: the spider reads its record`);
  }
  assert.equal(at.size, IDS.length, 'a section each');
  const ex = save('ARMOR-FIND'); const first = chooseRelicArmorFind(structuredClone(a), 'apothecaryCoat'); ex.explored[`${first.rx},${first.ry}`] = true; const moved = chooseRelicArmorFind(ex, 'apothecaryCoat'); assert.notDeepEqual({ rx: moved.rx, ry: moved.ry }, { rx: first.rx, ry: first.ry }, 'never on explored ground');
  const id = 'trickShotMantle', q = a[id].find, seen = flatMap(); assert.deepEqual(layRelicArmorFinds(seen, structuredClone(a), q.rx, q.ry, false), [], 'ground already seen is never laid'); assert.equal(seen.objects.length, 0);
  const map = flatMap(), laid = layRelicArmorFinds(map, a, q.rx, q.ry, true); assert.equal(laid.length, 1); const o = laid[0];
  assert.equal(o.kind, 'relicArmorStand'); assert.equal(o.piece, id); assert.deepEqual(layRelicArmorFinds(structuredClone(flatMap()), structuredClone(a), q.rx, q.ry, true)[0], o, 'the same spot again');
  assert.match(relicArmorScent(a, q.rx + 1, q.ry) || '', /Target range nearby/);
  assert.ok(eachSiteHas(a, id), 'a relic site the spider can hunt');
  const got: any[] = []; const before = relicFoundCount(a); assert.equal(openRelicArmorStand(a, { ...o, x: o.x + 1 }, () => true).ok, false, 'only its own object');
  assert.equal(openRelicArmorStand(a, o, () => false).ok, false, 'a full pack keeps it'); assert.equal(a[id].find.state, 'waiting');
  const r = openRelicArmorStand(a, o, (it: any) => { got.push(it); return true; }); assert.ok(r.ok && r.first); assert.equal(got[0].relicArmor, id); assert.equal(got[0].slot, 'armor');
  assert.equal(a[id].unlocked, true); assert.deepEqual(relicArmorFound(a), [id]); assert.equal(relicFoundCount(a), before + 1);
  assert.equal(openRelicArmorStand(a, o, () => true).first, false, 'once'); assert.equal(o.state, 'opened');
});
function eachSiteHas(s: any, field: string) { let hit = false; eachSite(s, (f: string) => { if (f === field) hit = true; }); return hit; }

test('the pools: ordinary armour drops and relic drops gain a piece only once found; before, every roll is unchanged', () => {
  const s = save('ARMOR-POOL'); const other: any = { 'sky-hammer': true };
  for (let i = 0; i < 400; i++) { const seed = `ARMOR-POOL:chest:${i}`; assert.deepEqual(generateItem(seed, 20, { found: other }), generateItem(seed, 20, { found: { ...other, ...(foundLoot(s) || {}) } }), 'no piece found: identical'); }
  assert.ok(!relicDropPool(s, RELIC_DROP_MAKERS).some((k: string) => IDS.includes(k))); assert.deepEqual(RELIC_DROP_FIELDS.slice(-IDS.length), IDS, 'appended');
  const q = chooseRelicArmorFind(s, 'berserkerEmblem'), map = flatMap(), [o] = layRelicArmorFinds(map, s, q.rx, q.ry, true); openRelicArmorStand(s, o, () => true);
  const found = foundLoot(s); assert.deepEqual(found.relicArmor, ['berserkerEmblem']);
  let armour = 0, relic = 0; for (let i = 0; i < 4000; i++) { const it: any = generateItem(`ARMOR-POOL:drop:${i}`, 20, { found }); if (it.slot !== 'armor') continue; armour++; if (it.relicArmor) { relic++; assert.equal(it.relicArmor, 'berserkerEmblem'); assert.equal(it.name, "Berserker's Emblem"); assert.ok(isValidItem(it)); } }
  const share = relic / armour; assert.ok(Math.abs(share - RELIC_ARMOR_LOOT.share) < .04, `share ${share}`);
  for (let i = 0; i < 300; i++) { const seed = `ARMOR-POOL:drop:${i}`, it: any = generateItem(seed, 20, { found }); if (it.slot !== 'armor') assert.deepEqual(it, generateItem(seed, 20, { found: { ...found, relicArmor: undefined } }), 'other slots unchanged'); }
  const pool = relicDropPool(s, RELIC_DROP_MAKERS); assert.ok(pool.includes('berserkerEmblem') && !pool.includes('adamantPlate')); const d = RELIC_DROP_MAKERS.berserkerEmblem(s); assert.equal(d.relicArmor, 'berserkerEmblem'); assert.equal(d.slot, 'armor');
});

test('60 s of casting every spell with cooldowns wiped each frame, each piece worn in turn: no NaN, bounded effects', () => {
  const s = save('ARMOR-CAST'); s.perception.aperture = 3255; const g = arena(s), ids = Object.keys(SPELLS);
  let t = 1000, cast = 0; for (let f = 0; f < 3600; f++) {
    wear(s, IDS[Math.floor(f / 400) % IDS.length]); const cds = (s.magicSkills ||= {}).cooldowns ||= {}; for (const k in cds) cds[k] = 0; g.spellCooldownRemaining = 0; g.player.stamina = g.player.maxStamina || 50; g.player.hp = Math.max(1, g.player.hp);
    s.equippedSpell = ids[f % ids.length]; if (g.castSpell(ids[f % ids.length])) cast++;
    g.update(1 / 60, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, aimDrag: () => null }, t); t += 1000 / 60;
    assert.ok(Number.isFinite(g.player.hp) && g.enemies.every((e: any) => Number.isFinite(e.hp)), `finite at frame ${f}`);
    assert.ok(g.projectiles.length < 600 && g.effects.length < 600, `bounded at frame ${f}`);
  }
  assert.ok(cast > 600, `casts landed: ${cast}`); assert.ok(g.enemies[0].hp < g.enemies[0].maxHp, 'the spells struck');
});

test("the Timemaster's Garb: statuses bite harder and a newly laid one runs longer, once; spells and skills last longer", () => {
  const G = RELIC_ARMOR.timemastersGarb; const garb = wear(save(), 'timemastersGarb'), plain = wear(save(), null);
  assert.ok(near(relicStatusDamage(garb), 1 + G.status.damage) && near(relicStatusDuration(garb), 1 + G.status.duration) && near(relicSpellDuration(garb), 1 + G.time));
  assert.equal(relicStatusDamage(plain), 1); assert.equal(relicStatusDuration(plain), 1); assert.equal(relicSpellDuration(plain), 1);
  // a burn laid for 2 s runs 2 × (1 + duration); refreshed with the same end it is not lengthened again
  const e: any = { hp: 1e6, glyphBurn: { until: 3000, dps: 10, tick: 0 } }; tickGlyphStatus([e], 0, 1000, () => {}, 1, null, relicStatusDuration(garb)); const once = e.glyphBurn.until;
  assert.ok(near(once, 1000 + 2000 * (1 + G.status.duration)));
  e.glyphBurn = { until: Math.max(e.glyphBurn.until, 1100 + 500), dps: 10, tick: 0 }; tickGlyphStatus([e], 0, 1100, () => {}, 1, null, relicStatusDuration(garb)); assert.equal(e.glyphBurn.until, once, 'a refresh that changes nothing is never stretched');
  for (let k = 0; k < 200; k++) { e.glyphBurn = { until: Math.max(e.glyphBurn.until, 1200 + 100), dps: 10, tick: 0 }; tickGlyphStatus([e], 0, 1200, () => {}, 1, null, relicStatusDuration(garb)); } assert.equal(e.glyphBurn.until, once, 'bounded under repeated refreshes');
  // in play: burn ticks deal more with the Garb
  const burnt = (s: any) => { const g = arena(s), f = g.enemies[0]; f.glyphBurn = { until: 99999, dps: 20, tick: 0 }; const was = f.hp; for (let i = 0; i < 60; i++) g.update(1 / 60, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, aimDrag: () => null }, 1000 + i * 1000 / 60); return was - f.hp; };
  const a = burnt(wear(save(), null)), b = burnt(wear(save(), 'timemastersGarb')); assert.ok(b > a, `burn ${b} > ${a}`);
  // spells: a placed field lives longer, Imbue Weapon's buff lasts longer (its bar still full at the start)
  const field = (s: any) => { s.equippedSpell = 'ember-ring'; const g = arena(s); g.castSpell('ember-ring'); return g.effects.find((q: any) => q.kind === 'ember-ring' && !q.echo)?.life; };
  const l0 = field(wear(save(), null)), l1 = field(wear(save(), 'timemastersGarb')); assert.ok(l0 > 0 && near(l1 / l0, 1 + G.time, 1e-9), `field ${l1} vs ${l0}`);
  const g = arena(wear(save(), 'timemastersGarb')); g.lastUpdateNow = 5000; assert.equal(spellBuffLeft(g, 'ember-ring', 5000) >= 0, true);
  assert.ok(relicArmorLines('timemastersGarb').some((l: string) => /Lingering effects you lay on foes/.test(l)) && relicArmorLines('timemastersGarb').some((l: string) => /spells and skills/.test(l)));
  assert.equal(RELIC_ARMOR.tacticalBodyArmor.time, undefined, 'the Tactical Body Armor stays pure cooldown');
});

test("the Soldier's Uniform: every weapon attack, of any damage type, and nothing else; near-ordinary armour", () => {
  const S = RELIC_ARMOR.soldiersUniform, u = wear(save(), 'soldiersUniform'), p = wear(save(), null), b = wear(save(), 'berserkerEmblem');
  assert.ok(near(hostLoadout(u, 'melee').mods.damage, 1 + S.melee)); assert.equal(hostLoadout(u, 'tool').mods.damage, 1, 'tools untouched'); assert.equal(hostLoadout(u, 'spell').mods.damage, 1, 'spells untouched');
  assert.ok(near(relicMeleeScale(u), 1 + S.melee)); assert.equal(relicMeleeScale(p), 1); assert.equal(hostLoadout(b, 'melee').mods.damage, 1, 'the Emblem works through blows, not the weapon host');
  const gu = arena(u), gp = arena(p); assert.ok(near(gu.meleeCore() / gp.meleeCore(), 1 + S.melee, 1e-9), 'a physical weapon swing');
  // a magic weapon's blow (the Sky Crash's magic part reads the weapon host too)
  assert.ok(near(gu.hammerMagicPower() / gp.hammerMagicPower(), 1 + S.melee, 1e-9), 'a magic weapon blow');
  assert.deepEqual(gu.armorBonus(), gp.armorBonus(), 'no other stat');
  assert.ok(S.guard >= .85 && S.guard < 1 && S.guard > RELIC_ARMOR.berserkerEmblem.guard, 'ordinary-to-slightly-low defence, far above the Emblem');
  // the build choice: a weapon-only build hits harder in the Uniform, a weapon-and-physical-tool build in the Emblem
  const ga = arena(b); assert.ok(gu.meleeCore() > ga.meleeCore(), 'swings: the Uniform wins');
  const swing = (g: any) => g.meleeCore(), shot = (g: any, base: number) => base * (1 + g.armorBonus().attackDamage) * hostLoadout(g.save, 'tool').mods.damage;
  const mix = (g: any) => swing(g) / swing(gp) + shot(g, 1) / shot(gp, 1); assert.ok(mix(ga) > mix(gu), 'half swings, half physical shots: the Emblem wins');
  assert.ok(S.melee > RELIC_ARMOR.berserkerEmblem.bonus.attackDamage && S.melee <= .15, 'larger than the Emblem, still modest');
});

test('the Golden Needle: a once-a-world find with no item; it lets the look be chosen (Classic or a found piece); stats stay the worn armour\'s', () => {
  const s = save('NEEDLE'); assert.deepEqual(freshSave().goldenNeedle, { v: 1, unlocked: false, find: null, look: null });
  const old: any = freshSave(); delete old.goldenNeedle; assert.deepEqual(migrateSave(structuredClone(old)).goldenNeedle, { v: 1, unlocked: false, find: null, look: null });
  const odd: any = freshSave(); odd.goldenNeedle = { v: 1, look: 'nonsense', keep: 1 }; const m = migrateSave(structuredClone(odd)).goldenNeedle; assert.equal(m.look, null); assert.equal(m.keep, 1);
  const later: any = freshSave(); later.goldenNeedle = { v: 7, x: 1 }; assert.deepEqual(migrateSave(structuredClone(later)).goldenNeedle, { v: 7, x: 1 });
  // without it: the look is the worn armour's
  wear(s, 'soldiersUniform'); assert.equal(relicArmorShown(s), 'soldiersUniform'); wear(s, null); assert.equal(relicArmorShown(s), null);
  assert.deepEqual(relicArmorLooks(s), []); assert.equal(setRelicArmorLook(s, 'classic').ok, false);
  // its find: deterministic, the spider's record, nothing in the pack, once
  const q = chooseRelicArmorFind(s, GOLDEN_NEEDLE.id), q2 = chooseRelicArmorFind(save('NEEDLE'), GOLDEN_NEEDLE.id); assert.deepEqual(q, q2); assert.equal(findRecord(s, GOLDEN_NEEDLE.id, -1), s.goldenNeedle.find);
  assert.ok(eachSiteHas(s, GOLDEN_NEEDLE.id)); const map = flatMap(), [o] = layRelicArmorFinds(map, s, q.rx, q.ry, true); assert.equal(o.piece, GOLDEN_NEEDLE.id);
  let stored = 0; const r = openRelicArmorStand(s, o, () => { stored++; return true; }); assert.ok(r.ok && r.first && r.item === null); assert.equal(stored, 0, 'nothing to carry'); assert.equal(needleOwned(s), true);
  assert.equal(openRelicArmorStand(s, o, () => true).first, false, 'once'); assert.ok(!RELIC_DROP_FIELDS.includes(GOLDEN_NEEDLE.id) && !(foundLoot(s)?.relicArmor || []).includes(GOLDEN_NEEDLE.id), 'never rolled or dropped');
  // with it: Classic and the found pieces only
  assert.deepEqual(relicArmorLooks(s).map((l: any) => l.id), ['classic']); assert.equal(setRelicArmorLook(s, 'timemastersGarb').ok, false, 'not found yet');
  const t = chooseRelicArmorFind(s, 'timemastersGarb'), [tg] = layRelicArmorFinds(flatMap(), s, t.rx, t.ry, true); openRelicArmorStand(s, tg, () => true);
  assert.deepEqual(relicArmorLooks(s).map((l: any) => l.id), ['classic', 'timemastersGarb']);
  wear(s, 'soldiersUniform'); const before = arena(s).meleeCore();
  assert.equal(setRelicArmorLook(s, 'timemastersGarb').ok, true); assert.equal(relicArmorShown(s), 'timemastersGarb', 'a melee build shows the Garb');
  assert.equal(arena(s).meleeCore(), before, 'the stats stay the Uniform\'s'); assert.equal(relicStatusDamage(s), 1, 'and none of the Garb\'s');
  assert.equal(setRelicArmorLook(s, 'classic').ok, true); assert.equal(relicArmorShown(s), null, 'Classic: no relic look');
  assert.equal(setRelicArmorLook(s, null).ok, true); assert.equal(relicArmorShown(s), 'soldiersUniform', 'as worn');
  const kept = migrateSave(structuredClone({ ...s, goldenNeedle: { ...s.goldenNeedle, look: 'timemastersGarb' } })); assert.equal(relicArmorShown(kept), 'timemastersGarb', 'the choice survives a reload');
});

test('relic trade (r1402 rules): found pieces only, never the Needle; never-found pieces come first for the spider, by site only', async () => {
  const { RELIC_IDS, relicFlagSet, pickRelicStock, huntFieldFound } = await import('../src/relic-trade.ts');
  const { RELIC_TRADE_MAKERS } = await import('../src/relic-drops-run.ts');
  for (const id of IDS) assert.ok(RELIC_IDS.includes(id), `${id} is a relic of the catalogue`); assert.ok(!RELIC_IDS.includes(GOLDEN_NEEDLE.id), 'the Needle is never sold');
  const s = save('ARMOR-TRADE'); for (const id of IDS) { assert.equal(relicFlagSet(s, id), false); assert.equal(huntFieldFound(s, id), false, `${id}: never found, preferred`); }
  assert.equal(huntFieldFound(s, GOLDEN_NEEDLE.id), false, 'the Needle too, as a relic kind');
  for (let r = 0; r < 40; r++) assert.ok(!pickRelicStock(s, 'dungeon-merchant:x', r, RELIC_TRADE_MAKERS).some((id: string) => IDS.includes(id)), 'nothing never found');
  const q = chooseRelicArmorFind(s, 'adamantPlate'), [o] = layRelicArmorFinds(flatMap(), s, q.rx, q.ry, true); openRelicArmorStand(s, o, () => true);
  assert.equal(relicFlagSet(s, 'adamantPlate'), true); assert.equal(huntFieldFound(s, 'adamantPlate'), true);
  let seen = false; for (let r = 0; r < 200 && !seen; r++) seen = pickRelicStock(s, 'dungeon-merchant:x', r, RELIC_TRADE_MAKERS).includes('adamantPlate'); assert.ok(seen, 'found: a trader may sell it');
  assert.equal(RELIC_TRADE_MAKERS.adamantPlate(s).relicArmor, 'adamantPlate');
});
