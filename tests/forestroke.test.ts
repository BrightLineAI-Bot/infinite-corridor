// Forestroke (Tim, 2026-12-26; brawler-spells.ts FORESTROKE, spell-cast.ts castForestroke / forestrokeMoves): a spell that spends
// stamina to FIRE at once every move of the build in hand that arming swings would release (the weapon's art or ladder, the
// awakened every-third move, the weapons' own counts), as if the swings had been made. Measured on the real Game: each move fires
// on the cast and its counter is left as its own release leaves it, the cost (2.5% of maximum stamina a swing those moves still
// needed, at least 4), the cooldown, the refusals (nothing that can fire, too little stamina, recovering), the out-of-reach skip,
// the cooldown-bypass states (Essence Walk, Heavenly Pact: double the cost, the cooldown left as it was), 60 s of casts with the
// cooldown wiped, and exact resume.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, actionReadiness } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { SPELLS } from '../src/items.ts';
import { FORESTROKE as F, forestrokeCost, forestrokeBypass, ESSENCE_WALK } from '../src/brawler-spells.ts';
import { WEAPON_ARTS, AWAKENED_ARTS, weaponArtArmed, liveArtShots } from '../src/weapon-arts.ts';
import { runeOn, liveAwakened } from '../src/awakened-arts.ts';
import { magePips, MAGE_MASTER } from '../src/mage-master.ts';
import { forestrokeMoves } from '../src/spell-cast.ts';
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
function arena({ weapon = 'salvage-blade', awakened = false, passives = ['field:transpose'] as string[], primary = null as any, foeAt = 11.2 } = {}) {
  const s: any = freshSave(); s.seed = 'FORESTROKE'; s.level = 15; s.equipment.primary = primary || item(weapon, awakened);
  s.stats.Finesse = 46; // maximum stamina 199 at level 15 (game.ts characterStats)
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = passives; // the Lattice open (weapon-arts.test.ts)
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15, stamina: g.save.maxStamina }); assert.equal(g.save.maxStamina, MAX); s.lastAim = { x: 1, y: 0 };
  g.enemies = [Object.assign(createCombatant('ashling', foeAt, 10), { id: 'foe', hp: 1e6, maxHp: 1e6, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] })];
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


const lost = (g: any) => 1e6 - g.enemies[0].hp;
const settle = (g: any, clock: any, n = 60) => idle(g, clock, n);
const spent = (g: any) => { g.weaponArts.armed = false; g.weaponArts.presses = 0; };

test('one data table; a spell row found as Essence Walk is (Infinite III), slotted like any; the texts say its numbers', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(F)), { perSwing: .025, min: 4, held: 0, reach: 2, bypass: { states: { essenceUntil: 2, pactUntil: 2 } }, messages: { none: 'Forestroke: nothing in your hands can be released now.' } });
  const S: any = SPELLS[ID]; assert.ok(S && S.primer && S.cooldown === 8 && S.unlockTier === SPELLS['essence-walk'].unlockTier);
  assert.match(S.text, /^Releases at once/); assert.match(S.text, /2\.5% of your maximum stamina for every swing those moves still needed \(at least 4\)/); assert.match(S.text, /double the stamina/); assert.match(S.text, /Essence Walk or Heavenly Pact/);
  assert.equal(CASTABLES[KEY].kind, 'spell'); assert.ok(PROGRESSION_ROWS.find((r: any) => r.id === KEY)); assert.ok(!ESSENCE_WALK.exempt.includes(ID), 'not on Essence Walk\'s exempt list');
  assert.equal(forestrokeCost(MAX, 3), 15); assert.equal(forestrokeCost(310, 6), 47); assert.equal(forestrokeCost(50, 1), 4); assert.equal(forestrokeCost(MAX, 0), 0); assert.equal(forestrokeCost(MAX, 0, 1), 4, 'an armed art fired: the minimum');
  assert.equal(forestrokeCost(NaN, 3), 4); assert.equal(forestrokeCost(MAX, -2), 0);
  assert.equal(forestrokeBypass({}, 0), 0); assert.equal(forestrokeBypass({ essenceUntil: 5000 }, 1000), 2); assert.equal(forestrokeBypass({ pactUntil: 5000 }, 1000), 2); assert.equal(forestrokeBypass({ pactUntil: 500 }, 1000), 0);
});

test('the art fires on the cast, at the armed tap-and-let-go, and its presses start again from zero', () => {
  { const { g, clock } = arena(); assert.equal(cast(g, clock), true, g.message); assert.equal(g.weaponArts.seal.on, true, 'Transpose lays its seal at once');
    assert.ok(Math.abs(g.weaponArts.seal.left - WEAPON_ARTS.arts.transpose.base) < 1e-9, 'the early window\'s seal'); assert.equal(g.weaponArts.armed, false); assert.equal(g.weaponArts.presses, 0);
    assert.equal(g.player.stamina, MAX - forestrokeCost(MAX, 3)); assert.ok(g.weaponArts.flashes.some((f: any) => f.kind === 'primed' && f.life > 0)); }
  { const { g, clock } = arena({ passives: ['field:mage-master'] }); assert.equal(cast(g, clock), true, g.message); assert.ok(g.mageMaster?.buff > 0, 'Mage Master\'s small band: the Mage buff'); settle(g, clock, 5); assert.ok(lost(g) > 0, 'and its burst'); assert.equal(magePips(g.save), MAGE_MASTER.noMage.pips, 'then the full band\'s summoning: no mage out, an empty meter gathers its pips (2026-12-27)'); assert.equal(g.weaponArts.presses, 0); }
  { const { g, clock } = arena({ passives: ['field:mage-master', 'field:transpose'] }); assert.equal(cast(g, clock), true); assert.equal(g.weaponArts.seal.on, true, 'with Transpose, its seal'); assert.ok(g.mageMaster.buff > 0); }
  { const { g, clock } = arena({ weapon: 'verge-cleaver', passives: ['field:lava-slash'] }); assert.equal(cast(g, clock), true, g.message); settle(g, clock); assert.ok(lost(g) > 0, 'Lava Slash lands'); }
  { const { g, clock } = arena({ weapon: 'fourfold-daggers', passives: ['field:blade-stream'] }); assert.equal(cast(g, clock), true); assert.ok(g.weaponArts.streams.some((q: any) => q.on), 'Blade Stream'); }
  { const { g, clock } = arena({ weapon: 'cinder-pike', passives: ['field:cinder-javelin'] }); assert.equal(cast(g, clock), true); assert.ok(g.weaponArts.windup.on || liveArtShots(g) > 0, 'the javelin winds up'); settle(g, clock); assert.ok(lost(g) > 0); }
  { const { g, clock } = arena({ weapon: 'sky-hammer', passives: ['field:impact-crater'] }); assert.equal(cast(g, clock), true, g.message); settle(g, clock); assert.ok(lost(g) > 0, 'Impact Crater'); }
  // already armed: it fires the stored charge, for the minimum
  { const { g, clock } = arena(); for (let i = 0; i < 3; i++) swingOut(g, clock); assert.equal(weaponArtArmed(g), true); const before = g.player.stamina; assert.equal(cast(g, clock), true); assert.equal(before - g.player.stamina, F.min); assert.equal(g.weaponArts.seal.on, true); }
  // the held arts are not fired (they run only while Attack is held); Breach with nothing crippled fizzles: skipped, nothing paid
  for (const o of [{ weapon: 'iron-fists', passives: ['field:ki-blast'] }, { weapon: 'sentinel-rig', passives: ['field:broil'] }, { weapon: 'drivers-whip', passives: ['field:breach'] }, { weapon: 'atlas-stone', passives: ['field:titans-hunger'] }, { passives: [] }]) {
    const { g, clock, s } = arena(o); const ok = cast(g, clock); assert.equal(ok, false, `${JSON.stringify(o)}: ${g.message}`); assert.equal(g.message, F.messages.none); assert.equal(g.player.stamina, MAX); assert.ok(!(s.magicSkills.cooldowns[KEY] > 0));
  }
});

test('the awakened move fires on the cast, aimed as a swing aims; its count is left at its next multiple', () => {
  { const { g, clock } = arena({ awakened: true, passives: [] }); assert.equal(cast(g, clock), true, g.message); assert.equal(runeOn(g, g.enemies[0]), true, 'Spell runes on the foe a swing would strike'); assert.equal((g.awakenSwings || 0) % 3, 0); assert.ok(g.awakenSwings > 0); assert.equal(g.player.stamina, MAX - forestrokeCost(MAX, 3)); }
  { const { g, clock } = arena({ weapon: 'verge-cleaver', awakened: true, passives: [] }); assert.equal(cast(g, clock), true); let seen = 0; for (let i = 0; i < 30; i++) { frame(g, clock); seen = Math.max(seen, liveAwakened(g).fissures); } assert.equal(seen, 1, 'Fissure'); settle(g, clock, 20); assert.ok(lost(g) > 0); }
  { const { g, clock } = arena({ weapon: 'fourfold-daggers', awakened: true, passives: [] }); assert.equal(cast(g, clock), true); assert.equal(liveAwakened(g).blades, 1, 'Returning blades'); }
  { const { g, clock } = arena({ weapon: 'cinder-pike', awakened: true, passives: [] }); assert.equal(cast(g, clock), true); assert.equal(liveAwakened(g).lances, 1, 'Lance'); assert.ok(lost(g) > 0); }
  for (const w of ['drivers-whip', 'sky-hammer']) { const { g, clock } = arena({ weapon: w, awakened: true, passives: [] }); assert.equal(cast(g, clock), true, `${w}: ${g.message}`); assert.equal(g.awakenSwings % 3, 0, w); assert.ok(g.awakenedArts.flashes.some((f: any) => f.kind === 'primed' && f.life > 0), w); }
  // part-way: one swing made, two to go: paid for two
  { const { g, clock } = arena({ weapon: 'verge-cleaver', awakened: true, passives: [] }); swingOut(g, clock); const n = g.awakenSwings, before = g.player.stamina; assert.equal(forestrokeMoves(g).swings, 3 - (n % 3)); assert.equal(cast(g, clock), true); assert.equal(before - g.player.stamina, forestrokeCost(MAX, 3 - (n % 3))); }
  // the art and the awakened move in one cast, art first: one cost for both
  { const { g, clock } = arena({ awakened: true }); assert.equal(cast(g, clock), true); assert.match(g.message, /2 moves released/); assert.equal(g.weaponArts.seal.on, true); assert.equal(runeOn(g, g.enemies[0]), true); assert.equal(g.player.stamina, MAX - forestrokeCost(MAX, 6)); }
  // out of reach: Spell runes needs a foe a swing would strike; it is skipped, and the art alone is paid for
  { const { g, clock } = arena({ awakened: true, foeAt: 18 }); assert.equal(cast(g, clock), true); assert.match(g.message, /1 move released/); assert.equal(runeOn(g, g.enemies[0]), false); assert.equal(g.player.stamina, MAX - forestrokeCost(MAX, 3)); }
  { const { g, clock, s } = arena({ awakened: true, foeAt: 18, passives: [] }); assert.equal(cast(g, clock), false, 'nothing can go'); assert.equal(g.player.stamina, MAX); assert.ok(!(s.magicSkills.cooldowns[KEY] > 0)); }
  // the rig's and the stone's awakenings are every chop and launch: nothing to fire
  { const { g, clock } = arena({ weapon: 'sentinel-rig', awakened: true, passives: [] }); assert.equal(cast(g, clock), false); }
});

test('the weapons\' own counts fire on the cast: Keynote, Heartstring, Tide Crash, the Compass\'s full band', () => {
  const own = (id: string, name: string) => arena({ primary: { id, name, slot: 'primary', power: 10, tier: 'rare', affixes: [], awakened: true }, passives: [] });
  { const { g, clock } = own('rampart-staff', 'Rampart Staff'); g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} }, clock.t); assert.equal(cast(g, clock), true, g.message); assert.equal(g.rampart.stats.keynotes, 1, 'the Keynote rings'); assert.equal(g.rampart.slams, 0); }
  { const { g, clock } = own('trephining-blade', 'Trephining Blade'); assert.equal(cast(g, clock), true, g.message); assert.equal(g.blade.stats.threads, 1, 'Heartstring threads the foe'); assert.equal(g.blade.slashes, 0); }
  { const { g, clock } = own('benders-gourd', "Bender's Gourd"); assert.equal(cast(g, clock), true, g.message); assert.equal(g.gourd.taps % 3, 0, 'the crash fist'); assert.ok(g.gourd.ripples.some((r: any) => r.on && r.crash)); }
  { const { g, clock } = own('architects-compass', "Architect's Compass"); assert.equal(cast(g, clock), true, g.message); assert.equal(g.compass.stats.worms, 1, 'the Upheaval and its worm'); assert.equal(g.compass.armed, false); assert.equal(g.compass.presses, 0);
    assert.equal(forestrokeMoves(g).swings, 3, 'Grinding Tiles skipped with no blocks standing; the full band from zero again'); }
});

test('stamina cost and cooldown; refused with too little stamina, nothing changes', () => {
  const { g, clock, s } = arena();
  g.player.stamina = forestrokeCost(MAX, 3) - 1; assert.equal(cast(g, clock), false); assert.match(g.message, /needs 15 stamina \(you have 14\)/);
  assert.equal(g.weaponArts?.seal?.on || false, false, 'refused: nothing fired'); assert.ok(!(s.magicSkills.cooldowns[KEY] > 0), 'refused: no cooldown');
  g.player.stamina = MAX; assert.equal(cast(g, clock), true); assert.equal(g.player.stamina, MAX - 15); assert.equal(s.magicSkills.cooldowns[KEY], g.spellCooldownFor(SPELLS[ID])); assert.equal(s.magicSkills.cooldowns[KEY], 8);
});

test('the cooldown: refused outside Essence Walk and Heavenly Pact; under either, cast for double, the cooldown left as it was', () => {
  const run = (state: string | null) => {
    const { g, clock, s } = arena(); assert.equal(cast(g, clock), true); const left = s.magicSkills.cooldowns[KEY]; assert.ok(left > 0); g.weaponArts.seal.on = false; if (state) g[state] = clock.t + 5000;
    const before = g.player.stamina, ok = cast(g, clock); return { ok, paid: before - g.player.stamina, cd: s.magicSkills.cooldowns[KEY], left, g };
  };
  const none = run(null); assert.equal(none.ok, false); assert.match(none.g.message, /recovers in \d+s/); assert.equal(none.paid, 0); assert.equal(none.g.weaponArts.seal.on, false);
  for (const st of ['essenceUntil', 'pactUntil']) {
    const r = run(st); assert.equal(r.ok, true, `${st}: ${r.g.message}`); assert.equal(r.paid, 2 * forestrokeCost(MAX, 3), `${st}: double`); assert.equal(r.cd, r.left, `${st}: the cooldown carries on`); assert.equal(r.g.weaponArts.seal.on, true); assert.match(r.g.message, /2x while recovering/);
  }
  // under the real Essence Walk the doubled cost replaces Essence Walk's own price (never added on top)
  { const { g, clock, s } = arena(); s.magicSkills.cooldowns['spell:essence-walk'] = 0; g.lastUpdateNow = clock.t; assert.equal(g.castSpell('essence-walk'), true, g.message);
    assert.equal(cast(g, clock), true); const before = g.player.stamina; assert.equal(g.essenceCostFor(ID), 2 * forestrokeCost(MAX, 3), 'the Essence Walk slot shows the doubled cost');
    assert.equal(cast(g, clock), true, g.message); assert.equal(before - g.player.stamina, 30); }
  // too little stamina for the double: refused, nothing changes
  { const { g, clock, s } = arena(); assert.equal(cast(g, clock), true); g.weaponArts.seal.on = false; g.pactUntil = clock.t + 5000;
    g.player.stamina = 2 * forestrokeCost(MAX, 3) - 1; const cd = s.magicSkills.cooldowns[KEY]; assert.equal(cast(g, clock), false); assert.match(g.message, /needs 30 stamina/);
    assert.equal(g.player.stamina, 29); assert.equal(g.weaponArts.seal.on, false); assert.equal(s.magicSkills.cooldowns[KEY], cd); }
});

test('the slot shows the cost; recovering under a bypass state it shows the double; nothing to fire, unavailable', () => {
  const { g, clock, s } = arena(); s.magicSkills.slots.a = KEY; idle(g, clock, 1);
  let r = actionReadiness(g, clock.t).spell; assert.equal(r.staCost, 15); assert.equal(r.available, true);
  cast(g, clock); r = actionReadiness(g, clock.t).spell; assert.ok(r.remaining > 0, JSON.stringify(r));
  g.pactUntil = clock.t + 5000; r = actionReadiness(g, clock.t).spell; assert.equal(r.remaining, 0); assert.equal(r.essence, 30); assert.equal(r.available, true);
  const b = arena({ passives: [] }); b.s.magicSkills.slots.a = KEY; idle(b.g, b.clock, 1); assert.equal(actionReadiness(b.g, b.clock.t).spell.available, false);
});

test('after the cast the next natural arm starts from zero: three presses arm the art again', () => {
  const { g, clock } = arena(); assert.equal(cast(g, clock), true); settle(g, clock, 30);
  for (let i = 0; i < 2; i++) swingOut(g, clock); assert.equal(weaponArtArmed(g), false); swingOut(g, clock); assert.equal(weaponArtArmed(g), true);
  charge(g, clock, 1.15); assert.equal(g.weaponArts.armed, false, 'released by hand as ever');
});

test('60 s casting with the cooldown wiped every frame: finite, bounded, the pools fixed', () => {
  const { g, clock, s } = arena({ awakened: true, passives: ['field:mage-master', 'field:transpose'] }); let casts = 0;
  for (let i = 0; i < 3000; i++) {
    s.magicSkills.cooldowns[KEY] = 0; g.player.stamina = MAX; if (cast(g, clock)) casts++;
    if (i % 25 === 0) press(g, clock); frame(g, clock, i % 150 > 100);
  }
  assert.ok(casts > 1000, `${casts} casts`); assert.ok(Number.isFinite(g.player.stamina) && Number.isFinite(g.enemies[0].hp) && Number.isFinite(g.awakenSwings));
  assert.equal(g.weaponArts.flashes.length, WEAPON_ARTS.pools.flashes); assert.equal(g.awakenedArts.flashes.length, AWAKENED_ARTS.pools.flashes); assert.equal(g.awakenedArts.runes.length, AWAKENED_ARTS.pools.runes);
  assert.ok(g.effects.length < 80 && g.projectiles.length < 80, `${g.effects.length} effects, ${g.projectiles.length} shots`);
  for (const v of Object.values(s.magicSkills.cooldowns)) assert.ok(Number.isFinite(v as number));
  for (const w of [['verge-cleaver', 'field:lava-slash'], ['cinder-pike', 'field:cinder-javelin'], ['fourfold-daggers', 'field:blade-stream']]) {
    const a = arena({ weapon: w[0], awakened: true, passives: [w[1]] }); let n = 0;
    for (let i = 0; i < 3000; i++) { a.s.magicSkills.cooldowns[KEY] = 0; a.g.player.stamina = MAX; if (cast(a.g, a.clock)) n++; frame(a.g, a.clock); }
    assert.ok(n > 100 && Number.isFinite(a.g.enemies[0].hp) && liveArtShots(a.g) <= WEAPON_ARTS.pools.shots && a.g.weaponArts.streams.length === WEAPON_ARTS.pools.streams, `${w[0]}: ${n}`);
  }
});

test('exact resume: the cooldown, the stamina and the seal\'s effects come back as they were; nothing new is saved', () => {
  const { g, clock } = arena(); assert.equal(cast(g, clock), true); idle(g, clock, 10);
  const cd = g.save.magicSkills.cooldowns[KEY], sta = g.player.stamina;
  const { main, puts } = splitSnapshot(snapshotSave(g.exportSnapshot(clock.t)));
  assert.ok(!JSON.stringify(main).includes('primed'), 'its flashes are runtime only');
  const v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts)))); assert.equal(v.health, 'healthy', v.error);
  const h: any = new Game(v.save, 500000); assert.ok(Math.abs(h.save.magicSkills.cooldowns[KEY] - cd) < 1e-9); assert.ok(Math.abs(h.player.stamina - sta) < 1e-6, `${h.player.stamina} vs ${sta}`);
  // the Lava Slash rush it starts is saved and resumed as any release's (playerRuntime.artRush)
  const l = arena({ weapon: 'verge-cleaver', passives: ['field:lava-slash'], foeAt: 13 }); assert.equal(cast(l.g, l.clock), true); assert.ok(l.g.artRush, 'the rush under way');
  const snap = splitSnapshot(snapshotSave(l.g.exportSnapshot(l.clock.t))), v2 = validateJourney(assembleSave(structuredClone(snap.main), new Map(structuredClone(snap.puts))));
  const h2: any = new Game(v2.save, 500000); assert.ok(h2.artRush, 'resumed');
});

test('the Proving Ground cast inspection casts it on scratch state (Transpose in its Lattice)', () => {
  const { game } = createLabFixture({ lab: 'combat-assets', scenario: `cast-spell-${ID}`, seed: 'FORESTROKE-LAB', now: 1000 }) as any;
  game.lastUpdateNow = 2000; assert.equal(game.castSpell(ID), true, game.message); assert.equal(game.weaponArts.seal.on, true);
});
