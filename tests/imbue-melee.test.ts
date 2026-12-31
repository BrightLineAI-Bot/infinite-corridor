// Imbue Weapon on every melee weapon (Tim, 2026-12-30: "Imbue weapons should work on all of the weapons... all melee
// weapons"; not the Greatbow: "I don't think you can imbue your arrows"). Every melee weapon's own attacks carry Imbue's
// Focus-scaled magic: swings, arts, charge-ladder releases, awakened moves and the shots the weapon makes. A blow carries
// imbue x min(1, its share of a full hit), so an Echo copy or a lesser hit carries less and no blow more than one Imbue.
// Never the Greatbow, spells, Heavenly Pact's strikes, tool shots, a mount's or an item's blows, or damage over time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { createCombatant, wayfarerDamage } from '../src/combat.ts';
import { IMBUE, imbueShare, imbueWeaponFactor } from '../src/brawler-spells.ts';
import { FOURFOLD_DAGGERS, QUANDRIX_STAFF, TREPHINING_ITEM } from '../src/items.ts';
import { whipItem } from '../src/drivers-whip.ts';
import { rampartItem } from '../src/rampart-staff-find.ts';
import { compassItem } from '../src/architects-compass-find.ts';
import { moonbeamItem } from '../src/moonbeam-find.ts';
import { greatbowItem } from '../src/greatbow-find.ts';
import { skyHammerItem } from '../src/sky-hammer.ts';
import { atlasItem } from '../src/atlas-stone.ts';
import { sentinelItem } from '../src/sentinel-rig.ts';
import { gourdItem } from '../src/benders-gourd.ts';

const HP = 5e9;
const plain = (id, name, property) => () => ({ id, name, slot: 'primary', property, tier: 'relic', affixes: [] });
// A Focus build (the reference build of imbue-weapon.test.ts): level 28, 200 Focus, relic gear at +10, no glyphs.
function build(make) {
  const s = freshSave(); s.seed = 'IMBUE-MELEE'; s.level = 28; s.weaponLevel = 12; s.perception.aperture = 17900;
  s.stats = { Might: 1, Finesse: 4, Focus: 200, Vigor: 77, Resolve: 75 };
  s.equipment.primary = { ...make(s), power: 44, basePower: 34, upgradeRank: 10, glyphs: [] }; delete s.equipment.primary.awakened;
  s.equipment.secondary = { id: 'secondary-ref', name: 'Lumen Spindle', slot: 'secondary', power: 37, tier: 'relic', basePower: 27, upgradeRank: 10, affixes: [], glyphs: [] };
  s.equipment.armor = { id: 'armor-ref', name: 'Kiln Mantle', slot: 'armor', power: 45, tier: 'relic', basePower: 35, upgradeRank: 10, affixes: [], glyphs: [] };
  s.spellGlyphs = {}; s.maxHp = characterStats(s).maxHp; s.maxStamina = characterStats(s).maxStamina;
  return s;
}
function arena(s, foes = [[11.2, 10]]) {
  const g = new Game(s, 0); g.paused = false; s.session.paused = false;
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: s.maxHp, stamina: s.maxStamina }); s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([x, y], i) => Object.assign(createCombatant('rootBrute', x, y), { id: `foe-${i}`, hp: HP, maxHp: HP, damage: 0, cooldown: 1e9, speed: 0, meleePatterns: [] }));
  return g;
}
const lost = (g) => g.enemies.reduce((n, e) => n + (HP - e.hp), 0);
// `secs` of tapping Attack (and `press` each frame) at 30 fps, Imbue kept up; `imbued` false zeroes its magic (the same casts).
function fight(make, imbued, { secs = 5, press = ['attack'], great = false, foes } = {}) {
  const s = build(make), g = arena(s, foes); let t = 1000; if (!imbued) g.imbueBonus = () => 0;
  for (let i = 0; i < secs * 30; i++) {
    if (great) { s.moonbeam ||= { v: 1, gauge: 0, uses: 0, daggers: 0 }; s.moonbeam.uses = 10; }
    if (!(t < (g.imbueUntil || 0) - 200)) { s.magicSkills.cooldowns['spell:imbue-weapon'] = 0; g.castSpell('imbue-weapon'); }
    const set = new Set(press);
    g.update(1 / 30, { state: { x: 0, y: 0 }, consume: (k) => set.has(k) ? (set.delete(k), true) : false, held: () => false, reset() {} }, t += 1000 / 30);
    for (const e of g.enemies) e.dead = false; Object.assign(g.player, { x: 10, y: 10, hp: s.maxHp, stamina: s.maxStamina }); s.lastAim = { x: 1, y: 0 }; g.player.facing = 'right';
  }
  return lost(g);
}
// One blow through a Game hook, Imbue up or zeroed; returns the health it took.
function blow(make, imbued, hit) {
  const s = build(make), g = arena(s); g.update(1 / 30, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, 1000);
  g.imbueUntil = 1e12; if (!imbued) g.imbueBonus = () => 0; const e = g.enemies[0], before = e.hp; hit(g, e, 2000); return { d: before - e.hp, g };
}
const melee = {
  'Verge Cleaver': plain('primary-verge-cleaver', 'Verge Cleaver', 'impact'), 'Cinder Pike': plain('primary-cinder-pike', 'Cinder Pike', 'reach'),
  'Salvage Blade': plain('primary-salvage-blade', 'Salvage Blade', 'blade'), 'Fourfold Daggers': plain(FOURFOLD_DAGGERS.key, FOURFOLD_DAGGERS.name, FOURFOLD_DAGGERS.property),
  'Iron Fists': plain('primary-iron-fists', 'Iron Fists', 'brawler'), "Driver's Whip": (s) => whipItem(s), 'Rampart Staff': (s) => rampartItem(s),
  "Architect's Compass": (s) => compassItem(s), 'Quandrix Staff': plain(QUANDRIX_STAFF.key, QUANDRIX_STAFF.name, QUANDRIX_STAFF.property),
  'Sky Hammer': (s) => skyHammerItem(s, 1), 'Atlas Stone': (s) => atlasItem(s, 1), 'Sentinel Rig': (s) => sentinelItem(s, 1),
  'Moon Phase': (s) => moonbeamItem(s), 'Trephining Blade': plain(TREPHINING_ITEM.key, TREPHINING_ITEM.name, TREPHINING_ITEM.property), "Bender's Gourd": (s) => gourdItem(s),
};

test('the share rule: one whole Imbue for a full blow, its share for a lesser one, never more than one', () => {
  assert.equal(IMBUE.shareCap, 1);
  assert.equal(imbueShare(100, 1), 100); assert.equal(imbueShare(100, .25), 25); assert.equal(imbueShare(100, 3), 100, 'a release three hits strong carries one Imbue');
  for (const bad of [0, -1, NaN, undefined]) { assert.equal(imbueShare(100, bad), 0); assert.equal(imbueShare(bad, 1), 0); }
  assert.equal(imbueWeaponFactor('moonbeam'), 1, 'no weapon has a factor of its own unless measured'); assert.equal(imbueWeaponFactor(null), 1);
  const make = melee['Verge Cleaver'];
  const gain = (k) => { const at = (on) => blow(make, on, (g, e, t) => g.artBlow(e, g.imbueHitBase(t) * k, t)).d; return at(true) - at(false); };
  const { g } = blow(make, true, () => {}), full = g.weaponImbue(1, 1, 2000);
  assert.ok(full > 50 && full === Math.round(g.imbueBonus(2000)), `the whole Imbue on a full hit: ${full}`);
  const one = gain(1), quarter = gain(.25), triple = gain(3);
  assert.ok(one > 0, `an art blow carries Imbue: ${one}`);
  assert.ok(Math.abs(quarter - one / 4) <= 2, `a quarter blow a quarter: ${quarter} of ${one}`);
  assert.ok(Math.abs(triple - one) <= 2, `three hits' worth carries one Imbue: ${triple} of ${one}`);
});

test('every melee weapon\'s attacks are imbued (tapping Attack, Imbue up against Imbue zeroed)', () => {
  for (const [name, make] of Object.entries(melee)) {
    const on = fight(make, true), off = fight(make, false);
    assert.ok(off > 0 && on > off * 1.02, `${name}: ${off} -> ${on}`);
  }
  const great = fight(melee['Moon Phase'], true, { great: true }), greatOff = fight(melee['Moon Phase'], false, { great: true });
  assert.ok(greatOff > 0 && great > greatOff * 1.02, `the Moonbeam (great form): ${greatOff} -> ${great}`);
});

test('the weapon-made blows Imbue reaches since 2026-12-30: each carries it at its share', () => {
  const at = (name, hit) => { const a = blow(melee[name], false, hit).d, b = blow(melee[name], true, hit); return { a, b: b.d, per: b.g.weaponImbue(1, 1, 2000), g: b.g }; };
  const check = (label, r, share = 1) => assert.ok(Math.abs(r.b - r.a - wayfarerDamage(r.per * share)) <= 2 + r.per * .02, `${label}: ${r.a} -> ${r.b} (Imbue ${r.per} x ${share})`);
  check('a Trephining crescent (a blood hit)', at('Trephining Blade', (g, e, t) => g.bladeBlow(e, g.bladeHitBase(t), t, { proc: true, kind: 'crescent' })));
  check('the Undertow\'s tick at its share', at('Trephining Blade', (g, e, t) => g.bladeBlow(e, g.bladeHitBase(t) * .2, t, { proc: false, kind: 'undertow-tick' })), .2);
  check('a Compass eruption', at("Architect's Compass", (g, e, t) => g.compassBlow(e, g.compassPower(t), t, { proc: true, kind: 'erupt' })));
  check('a Quandrix hand', at('Quandrix Staff', (g, e, t) => g.quandrixBlow(e, g.quandrixPower() * .5, t)), .5);
  check('a Sky Hammer light spear', at('Sky Hammer', (g, e, t) => g.hammerMagic(e, g.hammerMagicPower(), t)));
  check('a Night Hawk bird', at('Fourfold Daggers', (g, e, t) => g.hawkBlow(e, g.artPower(t) * .6, t)), .6);
  check('a Mage Master orb', at('Salvage Blade', (g, e, t) => g.mageBlow(e, g.magePower(), t)));
  check('a Rampart Staff art (its own hit the base)', at('Rampart Staff', (g, e, t) => g.rampartBlow(e, g.rampartHitBase(t), t)));
  check('Titan\'s Hunger\'s blast', at('Atlas Stone', (g, e, t) => g.atlasBlow(e, g.artPower(t) * 2, t, 'nuke')));
  check('Impact Crater', at('Sky Hammer', (g, e, t) => g.hammerBlow(e, g.artPower(t) * 2, t, 0, e.x + .5, e.y + .45, 0, true)));
  // Moon Phase: the press snapshots Imbue (moonbeam.ts action), each hit carries it at its share.
  const s = build(melee['Moon Phase']), g = arena(s); g.update(1 / 30, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, 1000);
  g.imbueUntil = 1e12; assert.ok(g.moonbeamImbue(2000) > 0 && Math.abs(g.moonbeamImbue(2000) - g.imbueBonus(2000)) < 1e-9);
});

test('Echo copies carry Imbue at their share', () => {
  const r = (on) => blow(melee["Driver's Whip"], on, (g, e, t) => g.whipCrackBlow(e, g.artPower(t) * .2, t, e.x, e.y, true));
  const a = r(false).d, b = r(true), per = b.g.weaponImbue(1, 1, 2000);
  assert.ok(Math.abs(b.d - a - wayfarerDamage(per * .2)) <= 2, `the crack's Echo copy at a fifth: ${a} -> ${b.d} (Imbue ${per})`);
  const swing = (on) => blow(melee['Verge Cleaver'], on, (g, e, t) => g.artBlow(e, g.artPower(t) * .5, t)).d; // an art's Echo copy at half
  const full = (on) => blow(melee['Verge Cleaver'], on, (g, e, t) => g.artBlow(e, g.artPower(t), t)).d;
  assert.ok(Math.abs((swing(true) - swing(false)) * 2 - (full(true) - full(false))) <= 3, 'half a blow, half the Imbue');
});

test('never the Greatbow, spells, Pact strikes, tool shots, items, mounts or damage over time', () => {
  const bow = (s) => greatbowItem(s);
  const arrows = fight(bow, true); assert.ok(arrows > 0, 'the Greatbow strikes'); assert.equal(arrows, fight(bow, false), 'the Greatbow\'s arrows carry no Imbue');
  const cleaver = melee['Verge Cleaver'], shots = fight(cleaver, true, { press: ['tool'] });
  assert.ok(shots > 0, 'the Lumen Spindle strikes'); assert.equal(shots, fight(cleaver, false, { press: ['tool'] }), 'a tool shot carries none');
  const same = (label, hit) => { const a = blow(cleaver, false, hit).d, b = blow(cleaver, true, hit).d; assert.equal(b, a, label); };
  same('a Pact strike', (g, e, t) => g.pactLand(e, 500, t));
  same('an art blow marked as carrying none (a mount\'s, damage over time)', (g, e, t) => g.artBlow(e, g.artPower(t), t, 0, e.x + .5, e.y + .45, 0, false));
  same('the Ki Blast item', (g, e, t) => g.kiStrike(e, g.artPower(t), t));
  same('a Trephining bleed', (g, e, t) => { g.save.equipment.primary = { ...g.save.equipment.primary, ...plain(TREPHINING_ITEM.key, TREPHINING_ITEM.name, TREPHINING_ITEM.property)() }; g.bladeBlow(e, 200, t, { proc: false, kind: 'bleed' }); });
  same('the Atlas Stone\'s roll (its power already holds Imbue)', (g, e, t) => g.atlasBlow(e, 300, t, 'roll'));
  same('the Sky Hammer\'s slam blow (its power already holds Imbue)', (g, e, t) => g.hammerBlow(e, 300, t));
  same('Two Infinities\' second weapon', (g, e, t) => g.twinBlow(e, 300, t));
  // A spell: Cinder Dart cast straight at the foe, Imbue up against zeroed.
  const cast = (on) => { const s = build(cleaver), g = arena(s); let t = 1000; if (!on) g.imbueBonus = () => 0; g.imbueUntil = 1e12;
    for (let i = 0; i < 60; i++) { s.magicSkills.cooldowns = {}; g.spellCooldownRemaining = 0; if (i % 10 === 0) g.castSpell('cinder-dart'); g.update(1 / 30, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, t += 1000 / 30); for (const e of g.enemies) e.dead = false; }
    return lost(g); };
  const c1 = cast(true), c0 = cast(false); assert.ok(c0 > 0, 'the dart lands'); assert.equal(c1, c0, 'a spell carries none');
});

test('a weapon-made shot carries the Imbue snapshotted at the throw (the Awakened crescent, the Starfall wave)', () => {
  const run = (imbue) => { const s = build(melee['Verge Cleaver']), g = arena(s); let t = 1000;
    g.projectiles.push({ id: 'crescent-test', x: 10.5, y: 10.45, dx: 1, dy: 0, speed: 9, life: .55, damage: 100, imbue, damageType: 'physical', path: 'straight', age: 0, hits: {}, pierce: 6, glyphHost: 'melee', crescent: true });
    for (let i = 0; i < 15; i++) g.update(1 / 30, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, t += 1000 / 30);
    return lost(g); };
  const a = run(0), b = run(70); assert.ok(a > 0, 'the crescent strikes'); assert.ok(b > a, `its Imbue lands with it: ${a} -> ${b}`);
});
