// Forestroke (Tim, 2026-12-26; brawler-spells.ts FORESTROKE, spell-cast.ts castForestroke / primeMoves): a spell that spends
// stamina to ready at once every move of the build in hand that swings arm (the weapon's held art or ladder, the awakened move's
// every-third count, the weapons' own counts), so Transpose can be laid and Mage Master charged with no arming swings. Measured on
// the real Game: what each build arms, the cost (2.5% of maximum stamina a swing saved, at least 4), the cooldown, the refusals
// (nothing to ready, too little stamina, recovering), the cooldown-bypass states (Essence Walk, Heavenly Pact: double the cost,
// the cooldown left as it was), the next swing after a cast, 60 s of casts with the cooldown wiped, and exact resume.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, actionReadiness } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { SPELLS } from '../src/items.ts';
import { FORESTROKE as F, forestrokeCost, forestrokeBypass, ESSENCE_WALK } from '../src/brawler-spells.ts';
import { WEAPON_ARTS, AWAKENED_ARTS, weaponArtArmed } from '../src/weapon-arts.ts';
import { runeOn, liveAwakened } from '../src/awakened-arts.ts';
import { magePips } from '../src/mage-master.ts';
import { primeMoves } from '../src/spell-cast.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { CASTABLES } from '../src/spell-slots.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';
import { snapshotSave, splitSnapshot, assembleSave, validateJourney } from '../src/persistence.ts';
import { createLabFixture } from '../src/proving-ground-labs.ts';

const MAX = 199, DT = .02, ID = 'forestroke', KEY = 'spell:forestroke';
const WEAPONS: any = {
  'salvage-blade': { name: 'Salvage Blade', property: 'steady' }, 'verge-cleaver': { name: 'Verge Cleaver', property: 'impact' },
  'fourfold-daggers': { name: 'Fourfold Daggers', property: 'paired' }, 'cinder-pike': { name: 'Cinder Pike', property: 'reach' },
  'iron-fists': { name: 'Iron Fists', property: 'brawler' }, 'drivers-whip': { name: "Driver's Whip", property: 'lash' },
  'sky-hammer': { name: 'Sky Crash', property: 'star' }, 'sentinel-rig': { name: 'Sentinel Rig', property: 'rig' }, 'atlas-stone': { name: 'Atlas Stone', property: 'titan' },
};
const item = (key: string, awakened = false) => ({ id: `primary-${key}-test`, slot: 'primary', power: 10, tier: 'rare', affixes: [], ...WEAPONS[key], ...(awakened ? { awakened: true } : {}) });
function arena({ weapon = 'salvage-blade', awakened = false, passives = ['field:transpose'] as string[], primary = null as any } = {}) {
  const s: any = freshSave(); s.seed = 'FORESTROKE'; s.level = 15; s.equipment.primary = primary || item(weapon, awakened);
  s.stats.Finesse = 46; // maximum stamina 199 at level 15 (game.ts characterStats)
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = passives; // the Lattice open (weapon-arts.test.ts)
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15, stamina: g.save.maxStamina }); assert.equal(g.save.maxStamina, MAX); s.lastAim = { x: 1, y: 0 };
  g.enemies = [Object.assign(createCombatant('ashling', 11.2, 10), { id: 'foe', hp: 1e6, maxHp: 1e6, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] })];
  const clock = { t: 1000 }; g.lastUpdateNow = clock.t;
  return { s, g, clock };
}
function frame(g: any, clock: any, held = false) { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: (k: string) => k === 'attack' && held, reset() {} }, clock.t); clock.t += DT * 1000; g.lastUpdateNow = clock.t; }
const idle = (g: any, clock: any, n: number) => { for (let i = 0; i < n; i++) frame(g, clock); };
const press = (g: any, clock: any) => { g.lastUpdateNow = clock.t; return g.primaryAttack(clock.t, { x: 1, y: 0 }); };
const swingOut = (g: any, clock: any) => { press(g, clock); idle(g, clock, Math.max(40, Math.ceil(((g.player.attackReadyAt || 0) - clock.t) / 1000 / DT) + 1)); };
const cast = (g: any, clock: any) => { g.lastUpdateNow = clock.t; return g.castSpell(ID); };
// A press held past the grace and `seconds` more, then let go.
function charge(g: any, clock: any, seconds: number) { press(g, clock); for (let i = 0; i < Math.round((WEAPON_ARTS.hold.grace + seconds) / DT) + 1; i++) frame(g, clock, true); frame(g, clock, false); }

test('one data table; a spell row found as Essence Walk is (Infinite III), slotted like any; the texts say its numbers', () => {
  assert.deepEqual(JSON.parse(JSON.stringify({ perSwing: F.perSwing, min: F.min, bypass: F.bypass })), { perSwing: .025, min: 4, bypass: { states: { essenceUntil: 2, pactUntil: 2 } } });
  const S: any = SPELLS[ID]; assert.ok(S && S.primer && S.cooldown === 8 && S.unlockTier === SPELLS['essence-walk'].unlockTier);
  assert.match(S.text, /2\.5% of your maximum stamina for every swing it saves you \(at least 4\)/); assert.match(S.text, /double the stamina/); assert.match(S.text, /Essence Walk or Heavenly Pact/);
  assert.equal(CASTABLES[KEY].kind, 'spell'); assert.ok(PROGRESSION_ROWS.find((r: any) => r.id === KEY));
  assert.ok(!ESSENCE_WALK.exempt.includes(ID), 'not on Essence Walk\'s exempt list');
  // cost: 2.5% of maximum stamina a swing saved, rounded, at least 4; nothing to save, nothing to pay; never NaN
  assert.equal(forestrokeCost(MAX, 3), 15); assert.equal(forestrokeCost(310, 5), 39); assert.equal(forestrokeCost(50, 1), 4); assert.equal(forestrokeCost(200, 0), 0);
  assert.equal(forestrokeCost(NaN, 3), 4); assert.equal(forestrokeCost(200, -2), 0);
  assert.equal(forestrokeBypass({}, 0), 0); assert.equal(forestrokeBypass({ essenceUntil: 5000 }, 1000), 2); assert.equal(forestrokeBypass({ pactUntil: 5000 }, 1000), 2); assert.equal(forestrokeBypass({ pactUntil: 500 }, 1000), 0);
});

test('every armable move is armed by the cast: arts and ladders, awakened counts, the weapons\' own counts', () => {
  const cases: [string, any][] = [
    ['Transpose', { passives: ['field:transpose'] }], ['Mage Master', { passives: ['field:mage-master'] }], ['Mage Master + Transpose', { passives: ['field:mage-master', 'field:transpose'] }],
    ['Lava Slash', { weapon: 'verge-cleaver', passives: ['field:lava-slash'] }], ['Blade Stream', { weapon: 'fourfold-daggers', passives: ['field:blade-stream'] }],
    ['Cinder Javelin', { weapon: 'cinder-pike', passives: ['field:cinder-javelin'] }], ['Cyclone Heel', { weapon: 'iron-fists', passives: ['field:ki-blast'] }],
    ['Breach', { weapon: 'drivers-whip', passives: ['field:breach'] }], ['Impact Crater', { weapon: 'sky-hammer', passives: ['field:impact-crater'] }], ['Broil', { weapon: 'sentinel-rig', passives: ['field:broil'] }],
  ];
  for (const [name, o] of cases) {
    const { g, clock } = arena(o); assert.equal(weaponArtArmed(g), false, name);
    assert.equal(cast(g, clock), true, `${name}: ${g.message}`); assert.equal(weaponArtArmed(g), true, name);
    assert.equal(g.weaponArts.presses, WEAPON_ARTS.arm.presses, name); assert.ok(g.weaponArts.flashes.some((f: any) => f.kind === 'primed' && f.life > 0), `${name}: the primed flash`);
    assert.equal(g.player.stamina, MAX - forestrokeCost(MAX, 3), `${name}: three presses saved`);
  }
  // awakened every-third counts: the next counting swing releases the move
  for (const w of ['salvage-blade', 'verge-cleaver', 'fourfold-daggers', 'cinder-pike', 'drivers-whip', 'sky-hammer']) {
    const { g, clock } = arena({ weapon: w, awakened: true, passives: [] }); assert.equal(cast(g, clock), true, `${w}: ${g.message}`);
    assert.equal(((g.awakenSwings || 0) + 1) % AWAKENED_ARTS.every, 0, w); assert.equal(g.player.stamina, MAX - forestrokeCost(MAX, AWAKENED_ARTS.every - 1), w);
    assert.ok(g.awakenedArts.flashes.some((f: any) => f.kind === 'primed' && f.life > 0), `${w}: the ring`);
  }
  // both at once: the art (3) and the awakened count (2), one cast, one cost
  { const { g, clock } = arena({ awakened: true }); assert.equal(cast(g, clock), true); assert.equal(g.player.stamina, MAX - forestrokeCost(MAX, 5)); assert.equal(weaponArtArmed(g), true); assert.equal(((g.awakenSwings || 0) + 1) % 3, 0); }
  // part-way: the cost is only for the swings still lacking
  { const { g, clock } = arena({ awakened: true }); swingOut(g, clock); const before = g.player.stamina; const R = primeMoves(g); assert.equal(R.swings, 2 + 1, `${R.swings}`); assert.equal(cast(g, clock), true); assert.equal(before - g.player.stamina, forestrokeCost(MAX, 3)); }
  // nothing armed by swings: never cast (the rig's and the stone's awakenings are every chop/launch; Titan's Hunger is a bank)
  for (const o of [{ passives: [] }, { weapon: 'sentinel-rig', awakened: true, passives: [] }, { weapon: 'atlas-stone', awakened: true, passives: ['field:titans-hunger'] }]) {
    const { g, clock } = arena(o); assert.equal(cast(g, clock), false); assert.equal(g.message, F.messages.none); assert.equal(g.player.stamina, MAX); assert.ok(!(g.save.magicSkills.cooldowns[KEY] > 0));
  }
});

test('the weapons with counts of their own: the Rampart Staff, the Trephining Blade, the Bender\'s Gourd, the Architect\'s Compass', () => {
  const own: [string, any, (g: any) => boolean][] = [
    ['Rampart Staff', { id: 'rampart-staff', name: 'Rampart Staff' }, (g) => (g.rampart.slams + 1) % 3 === 0],
    ['Trephining Blade', { id: 'trephining-blade', name: 'Trephining Blade' }, (g) => (g.blade.slashes + 1) % 3 === 0],
    ["Bender's Gourd", { id: 'benders-gourd', name: "Bender's Gourd" }, (g) => (g.gourd.taps + 1) % 3 === 0],
    ["Architect's Compass", { id: 'architects-compass', name: "Architect's Compass" }, (g) => g.compass.armed && (g.compass.taps + 1) % 3 === 0],
  ];
  for (const [name, base, ok] of own) {
    const { g, clock } = arena({ primary: { ...base, slot: 'primary', power: 10, tier: 'rare', affixes: [], awakened: true }, passives: [] });
    const R = primeMoves(g); assert.ok(R.moves >= 1 && R.swings >= 2, `${name}: ${JSON.stringify(R)}`);
    assert.equal(cast(g, clock), true, `${name}: ${g.message}`); assert.ok(ok(g), name); assert.equal(primeMoves(g).swings, 0, `${name}: all readied`);
  }
});

test('stamina cost and cooldown; no cast when already armed or when stamina is too low', () => {
  const { g, clock, s } = arena();
  g.player.stamina = forestrokeCost(MAX, 3) - 1; assert.equal(cast(g, clock), false); assert.match(g.message, /needs 15 stamina \(you have 14\)/);
  assert.equal(weaponArtArmed(g), false, 'refused: nothing armed'); assert.ok(!(s.magicSkills.cooldowns[KEY] > 0), 'refused: no cooldown');
  g.player.stamina = MAX; assert.equal(cast(g, clock), true); assert.equal(g.player.stamina, MAX - 15); assert.equal(s.magicSkills.cooldowns[KEY], g.spellCooldownFor(SPELLS[ID])); assert.equal(s.magicSkills.cooldowns[KEY], 8);
  s.magicSkills.cooldowns[KEY] = 0; assert.equal(cast(g, clock), false, 'all armed'); assert.equal(g.message, F.messages.ready); assert.equal(g.player.stamina, MAX - 15, 'costs nothing'); assert.equal(s.magicSkills.cooldowns[KEY], 0, 'no cooldown started');
});

test('the cooldown: refused outside Essence Walk and Heavenly Pact; under either, cast for double, the cooldown left as it was', () => {
  const run = (state: string | null) => {
    const { g, clock, s } = arena(); assert.equal(cast(g, clock), true); g.weaponArts.armed = false; g.weaponArts.presses = 0; // spent (a release)
    const left = s.magicSkills.cooldowns[KEY]; assert.ok(left > 0); if (state) g[state] = clock.t + 5000;
    const before = g.player.stamina, ok = cast(g, clock); return { ok, paid: before - g.player.stamina, cd: s.magicSkills.cooldowns[KEY], left, g };
  };
  const none = run(null); assert.equal(none.ok, false); assert.match(none.g.message, /recovers in \d+s/); assert.equal(none.paid, 0); assert.equal(weaponArtArmed(none.g), false);
  for (const st of ['essenceUntil', 'pactUntil']) {
    const r = run(st); assert.equal(r.ok, true, `${st}: ${r.g.message}`); assert.equal(r.paid, 2 * forestrokeCost(MAX, 3), `${st}: double`); assert.equal(r.cd, r.left, `${st}: the cooldown carries on`); assert.equal(weaponArtArmed(r.g), true);
    assert.match(r.g.message, /2x while recovering/);
  }
  // under Essence Walk the doubled cost replaces Essence Walk's own price (never added on top), through the real Essence Walk cast
  { const { g, clock, s } = arena(); s.magicSkills.cooldowns['spell:essence-walk'] = 0; g.lastUpdateNow = clock.t; assert.equal(g.castSpell('essence-walk'), true, g.message);
    assert.equal(cast(g, clock), true); g.weaponArts.armed = false; g.weaponArts.presses = 0; const before = g.player.stamina;
    assert.equal(g.essenceCostFor(ID), 2 * forestrokeCost(MAX, 3), 'the Essence Walk slot shows the doubled cost');
    assert.equal(cast(g, clock), true, g.message); assert.equal(before - g.player.stamina, 30); }
  // too little stamina for the double: refused, nothing changes
  { const { g, clock, s } = arena(); assert.equal(cast(g, clock), true); g.weaponArts.armed = false; g.weaponArts.presses = 0; g.pactUntil = clock.t + 5000;
    g.player.stamina = 2 * forestrokeCost(MAX, 3) - 1; const cd = s.magicSkills.cooldowns[KEY]; assert.equal(cast(g, clock), false); assert.match(g.message, /needs 30 stamina/);
    assert.equal(g.player.stamina, 29); assert.equal(weaponArtArmed(g), false); assert.equal(s.magicSkills.cooldowns[KEY], cd); }
});

test('the slot shows the cost; recovering under a bypass state it shows the double', () => {
  const { g, clock, s } = arena(); s.magicSkills.slots.a = KEY; idle(g, clock, 1);
  let r = actionReadiness(g, clock.t).spell; assert.equal(r.staCost, 15); assert.equal(r.available, true);
  cast(g, clock); r = actionReadiness(g, clock.t).spell; assert.ok(r.remaining > 0 || r.available === false, JSON.stringify(r));
  g.weaponArts.armed = false; g.weaponArts.presses = 0; g.pactUntil = clock.t + 5000; r = actionReadiness(g, clock.t).spell; assert.equal(r.remaining, 0); assert.equal(r.essence, 30); assert.equal(r.available, true);
});

test('Transpose can be laid right after the cast, with no arming swings', () => {
  const { g, clock } = arena(); assert.equal(cast(g, clock), true); assert.equal(g.weaponArts.seal.on, false);
  charge(g, clock, 1.15); assert.equal(g.weaponArts.seal.on, true, g.message); assert.equal(weaponArtArmed(g), false, 'the release spends the charge');
  // without the cast the same first press and hold lays nothing
  const b = arena(); charge(b.g, b.clock, 1.15); assert.equal(b.g.weaponArts?.seal?.on || false, false);
});

test('Mage Master charges on the next swing after the cast; the awakened move fires on the next swing', () => {
  { const { g, clock, s } = arena({ passives: ['field:mage-master'] }); assert.equal(magePips(s), 0); assert.equal(cast(g, clock), true);
    charge(g, clock, 2.3); assert.equal(magePips(s), 2, `the full band's gathering (no mage out, empty meter): ${g.message}`); assert.equal(weaponArtArmed(g), false); }
  { const { g, clock } = arena({ passives: ['field:mage-master'] }); charge(g, clock, 2.3); assert.equal(magePips(g.save), 0, 'unarmed, the first hold summons nothing'); }
  // Spell runes (awakened Salvage Blade): the very next swing that strikes runes its foe
  { const { g, clock } = arena({ awakened: true, passives: [] }); assert.equal(cast(g, clock), true); swingOut(g, clock); assert.equal(runeOn(g, g.enemies[0]), true); }
  { const { g, clock } = arena({ awakened: true, passives: [] }); swingOut(g, clock); assert.equal(runeOn(g, g.enemies[0]), false, 'without it the first swing runes nothing'); }
  // Fissure (awakened Verge Cleaver): the next swing cracks the ground
  { const { g, clock } = arena({ weapon: 'verge-cleaver', awakened: true, passives: [] }); assert.equal(cast(g, clock), true); press(g, clock); let seen = 0; for (let i = 0; i < 40; i++) { frame(g, clock); seen = Math.max(seen, liveAwakened(g).fissures); } assert.equal(seen, 1); }
  { const { g, clock } = arena({ weapon: 'verge-cleaver', awakened: true, passives: [] }); press(g, clock); let seen = 0; for (let i = 0; i < 40; i++) { frame(g, clock); seen = Math.max(seen, liveAwakened(g).fissures); } assert.equal(seen, 0, 'without it the first swing cracks nothing'); }
});

test('60 s casting with the cooldown wiped every frame: finite, bounded, the flash pools fixed', () => {
  const { g, clock, s } = arena({ awakened: true, passives: ['field:mage-master', 'field:transpose'] }); let casts = 0;
  for (let i = 0; i < 3000; i++) {
    s.magicSkills.cooldowns[KEY] = 0; g.player.stamina = MAX; if (cast(g, clock)) casts++;
    if (i % 25 === 0) press(g, clock); frame(g, clock, i % 150 > 100);
  }
  assert.ok(casts > 20, `${casts} casts`); assert.ok(Number.isFinite(g.player.stamina) && Number.isFinite(g.enemies[0].hp) && Number.isFinite(g.awakenSwings));
  assert.equal(g.weaponArts.flashes.length, WEAPON_ARTS.pools.flashes); assert.equal(g.awakenedArts.flashes.length, AWAKENED_ARTS.pools.flashes);
  assert.ok(g.effects.length < 60 && g.projectiles.length < 80, `${g.effects.length} effects, ${g.projectiles.length} shots`);
  for (const v of Object.values(s.magicSkills.cooldowns)) assert.ok(Number.isFinite(v as number));
});

test('exact resume: the cooldown and stamina come back as they were; nothing new is saved', () => {
  const { g, clock } = arena(); assert.equal(cast(g, clock), true); idle(g, clock, 10);
  const cd = g.save.magicSkills.cooldowns[KEY], sta = g.player.stamina;
  const { main, puts } = splitSnapshot(snapshotSave(g.exportSnapshot(clock.t)));
  assert.ok(!JSON.stringify(main).includes('primed'), 'the flash is runtime only');
  const v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts)))); assert.equal(v.health, 'healthy', v.error);
  const h: any = new Game(v.save, 500000); assert.ok(Math.abs(h.save.magicSkills.cooldowns[KEY] - cd) < 1e-9); assert.ok(Math.abs(h.player.stamina - sta) < 1e-6, `${h.player.stamina} vs ${sta}`);
});

test('the Proving Ground cast inspection casts it on scratch state (Transpose in its Lattice)', () => {
  const { game } = createLabFixture({ lab: 'combat-assets', scenario: `cast-spell-${ID}`, seed: 'FORESTROKE-LAB', now: 1000 }) as any;
  game.lastUpdateNow = 2000; assert.equal(game.castSpell(ID), true, game.message); assert.equal(weaponArtArmed(game), true);
});
