// Forestroke with Mage Master and Transpose (Tim, 2026-12-27: "Forestroke is not casting the mages in Mage Master... it's doing
// the Transpose glyph but not casting the mages"; "you can stack it up to 6 seconds"). Forestroke releases Mage Master's small
// band (the seal and the Mage buff) and then the full band's summoning as a full charge makes it (mage-master.ts
// MAGE_MASTER.forestroke, mageForestroke): a black mage for a Mage meter pip, the cap and the oldest-gives-way rule kept, the
// no-mage gathering with an empty meter. A Transpose seal laid over a standing one adds its time, the sum never above
// WEAPON_ARTS.arts.transpose.stack (6 s), and a recast never shortens a seal. Measured on the real Game from a fresh save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { ensureLattice } from '../src/transit-lattice.ts';
import { WEAPON_ARTS, placeSeal, sealBase } from '../src/weapon-arts.ts';
import { MAGE_MASTER as M, mageRelease, magePips, liveMages } from '../src/mage-master.ts';
import { ensureSlots } from '../src/spell-slots.ts';
import { SPELLS } from '../src/items.ts';

const T = WEAPON_ARTS.arts.transpose, DT = .02, ID = 'forestroke', KEY = 'spell:forestroke';
const blade = () => ({ id: 'primary-sb-test', name: 'Salvage Blade', slot: 'primary', power: 10, property: 'steady', tier: 'rare', affixes: [] });
function arena({ passives = ['field:transpose', 'field:mage-master'], pips = 0 } = {}) {
  const s: any = freshSave(); s.seed = 'FORESTROKE-MAGES'; s.level = 15; s.stats.Finesse = 46; s.equipment.primary = blade();
  s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); s.lattice.passives = passives;
  ensureSlots(s); s.magicSkills.slots.c = KEY; // Forestroke slotted, as on Tim's preset
  s.mageMeter.pips = pips;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', invulnerableUntil: 1e15, stamina: g.save.maxStamina }); s.lastAim = { x: 1, y: 0 };
  g.enemies = [Object.assign(createCombatant('ashling', 13, 10), { id: 'foe', hp: 1e6, maxHp: 1e6, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] })];
  const clock = { t: 1000 }; g.lastUpdateNow = clock.t;
  return { s, g, clock };
}
function frame(g: any, clock: any) { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} }, clock.t); clock.t += DT * 1000; g.lastUpdateNow = clock.t; }
const idle = (g: any, clock: any, seconds: number) => { for (let i = 0; i < Math.round(seconds / DT); i++) frame(g, clock); };
// Forestroke cast with its cooldown wiped and stamina full (each cast measured alone).
const cast = (g: any, clock: any) => { g.save.magicSkills.cooldowns[KEY] = 0; g.player.stamina = g.save.maxStamina; g.lastUpdateNow = clock.t; return g.castSpell(ID); };
const mages = (g: any) => (g.mageMaster?.mages || []).filter((m: any) => m.on);

test('the tables: Transpose stacks to 6 s (base 4, perfect 6, hits to 10); Forestroke summons with Mage Master', () => {
  assert.equal(T.base, 4); assert.equal(T.perfectBase, 6); assert.equal(T.cap, 10); assert.equal(T.stack, 6);
  assert.ok(T.stack >= T.perfectBase && T.stack <= T.cap, 'a stack is never past the cap hits can reach');
  assert.equal(M.forestroke.summon, true); assert.ok(Object.isFrozen(M.forestroke));
  assert.match(SPELLS[ID].text, /up to 6 s/); assert.match(SPELLS[ID].text, /a black mage for a Mage meter pip/);
});

test('Forestroke with Transpose and Mage Master: the seal, the Mage buff and a black mage, empowered in the seal', () => {
  const { g, clock } = arena({ pips: 2 });
  assert.equal(g.save.magicSkills.slots.c, KEY);
  assert.equal(cast(g, clock), true, g.message); assert.match(g.message, /A black mage answers/);
  assert.equal(g.weaponArts.seal.on, true, 'Transpose lays its seal'); assert.ok(g.mageMaster.buff > 0, 'the Mage buff');
  assert.equal(mages(g).length, 1, 'a mage is summoned'); assert.equal(magePips(g.save), 1, 'for one pip');
  idle(g, clock, .2); assert.equal(mages(g)[0].emp, true, 'standing in the seal: empowered');
  assert.equal(cast(g, clock), true); assert.equal(mages(g).length, 2); assert.equal(magePips(g.save), 0);
  // the meter empty with mages out: the seal and buff still go, no third mage, nothing undone
  assert.equal(cast(g, clock), true, g.message); assert.equal(mages(g).length, 2); assert.equal(g.weaponArts.seal.on, true);
  idle(g, clock, 2); assert.ok(liveMages(g).orbs > 0 || g.mageMaster.stats.orbs > 0, 'the mages cast');
});

test('it summons exactly as a full charge does: the cap, the oldest giving way, the empty-meter gathering', () => {
  { const { g, clock } = arena({ pips: 3 }); for (let i = 0; i < 3; i++) { assert.equal(cast(g, clock), true); idle(g, clock, .1); }
    assert.equal(mages(g).length, M.mages.cap); const oldest = mages(g).sort((a: any, b: any) => a.seq - b.seq)[0].seq;
    g.save.mageMeter.pips = 1; assert.equal(cast(g, clock), true); assert.equal(mages(g).length, M.mages.cap, 'never past the cap');
    assert.ok(!mages(g).some((m: any) => m.seq === oldest), 'the oldest gave way'); }
  // no mage out and an empty meter: as a full charge (mageRelease, past the perfect window), it gathers its pips
  const a = arena(), b = arena();
  assert.equal(cast(a.g, a.clock), true); assert.equal(mageRelease(b.g, b.clock.t, M.bands.full + .5), true);
  assert.equal(magePips(a.g.save), M.noMage.pips); assert.equal(magePips(a.g.save), magePips(b.g.save)); assert.equal(mages(a.g).length, 0);
  assert.equal(cast(a.g, a.clock), true); assert.equal(mages(a.g).length, 1, 'the next cast summons');
  // Mage Master without Transpose: the burst and the buff, then the mage
  { const { g, clock } = arena({ passives: ['field:mage-master'], pips: 1 }); assert.equal(cast(g, clock), true); assert.equal(mages(g).length, 1); assert.ok(!g.weaponArts.seal?.on, 'no seal without Transpose'); }
  // Transpose alone: its seal, no mages
  { const { g, clock } = arena({ passives: ['field:transpose'], pips: 2 }); assert.equal(cast(g, clock), true); assert.equal(g.weaponArts.seal.on, true); assert.equal(mages(g).length, 0); assert.equal(magePips(g.save), 2); }
});

test('stacked Transposes add their time up to 6 s and no further; a recast never shortens a seal', () => {
  const { g, clock } = arena({ pips: 0 }), S = () => g.weaponArts.seal;
  assert.equal(cast(g, clock), true); assert.ok(Math.abs(S().left - sealBase('early')) < 1e-9, 'one: 4 s');
  idle(g, clock, 1); const left = S().left; assert.ok(left < 3.05 && left > 2.9);
  assert.equal(cast(g, clock), true); assert.ok(Math.abs(S().left - T.stack) < 1e-9, `two: ${left} + 4 capped at 6 (${S().left})`);
  idle(g, clock, 1.5); assert.equal(cast(g, clock), true); assert.ok(Math.abs(S().left - T.stack) < 1e-9, 'three: still 6');
  for (let i = 0; i < 5; i++) { assert.equal(cast(g, clock), true); assert.ok(S().left <= T.stack + 1e-9); }
  idle(g, clock, 3.5); const short = S().left; assert.ok(short > 2 && short < 3);
  // by hand (the art's own release, Mage Master's small band): the same rule, in placeSeal
  placeSeal(g, clock.t, 'early'); assert.ok(Math.abs(S().left - T.stack) < 1e-9);
  S().left = 1; placeSeal(g, clock.t, 'early'); assert.ok(Math.abs(S().left - 5) < 1e-9, '1 + 4');
  S().left = 1; placeSeal(g, clock.t, 'perfect'); assert.ok(Math.abs(S().left - T.perfectBase) < 1e-9, 'never shorter than a fresh perfect seal');
  S().left = 8.5; placeSeal(g, clock.t, 'early'); assert.ok(Math.abs(S().left - 8.5) < 1e-9, 'hits carried it past 6: a recast keeps it');
  S().on = false; S().left = 0; placeSeal(g, clock.t, 'early'); assert.ok(Math.abs(S().left - T.base) < 1e-9, 'no seal standing: a fresh 4 s');
  idle(g, clock, T.base + .1); assert.equal(S().on, false, 'it ends');
});

test('60 s of Forestroke with its cooldown wiped every frame: finite, the mages and pools bounded, the seal capped', () => {
  const { g, clock, s } = arena({ pips: 3 }); let casts = 0;
  for (let i = 0; i < 3000; i++) { if (i % 40 === 0) s.mageMeter.pips = 3; if (cast(g, clock)) casts++; frame(g, clock);
    assert.ok(g.weaponArts.seal.left <= T.stack + 1e-9 && mages(g).length <= M.mages.cap); }
  assert.ok(casts > 1000, `${casts} casts`);
  const K = g.mageMaster; assert.equal(K.mages.length, M.mages.cap); assert.equal(K.orbs.length, M.orb.pool); assert.equal(K.bigs.length, M.big.pool); assert.equal(K.waves.length, M.wave.pool); assert.equal(K.echoes.length, M.echo.pool); assert.equal(K.flashes.length, M.view.flashes);
  assert.equal(g.weaponArts.flashes.length, WEAPON_ARTS.pools.flashes);
  assert.ok([g.player.stamina, g.enemies[0].hp, g.weaponArts.seal.left, K.buff, magePips(s)].every(Number.isFinite));
  assert.ok(g.effects.length < 80 && g.projectiles.length < 80, `${g.effects.length} effects, ${g.projectiles.length} shots`);
  for (const v of Object.values(s.magicSkills.cooldowns)) assert.ok(Number.isFinite(v as number));
});
