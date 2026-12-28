// DEATH_EMPTIES (game.ts; Tim, 2026-12-28: "When you die, your meter and gauges empty, so you have to refill them"): a death empties
// every combat build-up meter and gauge; health, stamina and potions follow their existing rules; items and progression are untouched;
// a reload after the death keeps them empty, and a save taken mid-death resolves (and empties) exactly once.
// Moonbeam and Moon Phase are exempt (Tim, 2026-12-28): their gauge, uses and daggers survive a death.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, DEATH_EMPTIES, emptyDeathGauges } from '../src/game.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { moonbeamState } from '../src/moonbeam.ts';
import { asceticState } from '../src/ascetic-headdress.ts';
import { atlasState } from '../src/atlas-stone.ts';
import { weaponArtsState } from '../src/weapon-arts.ts';
import { chargedRelease } from '../src/hit-cast-passives.ts';
import { circuitState } from '../src/bruiser-echo.ts';
import { payloadState } from '../src/sky-whale-echo.ts';
import { limbsState } from '../src/lemur-echo.ts';
import { gourdState } from '../src/benders-gourd.ts';
import { nightHawkState } from '../src/night-hawk.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const reload = (g: any, now: number) => migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(now))));

function filled() {
  const s: any = freshSave(); s.seed = 'DEATH-GAUGES'; s.level = 12; s.xp = 345; s.perception.aperture = 900;
  s.consumables.restorativeDraught = 5; s.mageMeter = { pips: 2, hits: 1, part: .5, sublime: true, future: 'kept' };
  s.moonbeam = { v: 1, gauge: 80, uses: 6, daggers: 2, unlocked: true };
  const g: any = new Game(s, 0);
  moonbeamState(g).tapHits = 2;
  const A = asceticState(g); A.gauge = .9; A.aura.heat = 40;
  const T = atlasState(g); T.hunger = 12; T.gain = 2;
  const W = weaponArtsState(g); W.armed = true; W.presses = 3;
  chargedRelease(g); g._hcp.edge.n = 3; g._hcp.edge.el = 'fire'; g._hcp.rr.n = 2; g._hcp.rr.paid[0] = 4;
  const C = circuitState(g); C.charge = 4; C.nodes[0].foe = { id: 'x' };
  const P = payloadState(g); P.loads = 3; P.count = 2;
  limbsState(g).orbit[0].on = true;
  const G = gourdState(g); G.slip.n = 5; G.slip.max = true;
  const N = nightHawkState(g); N.shield.store = 40; N.shield.left = 3;
  g.player.chopSwings = 2; g.player.echoGolemHits = 2;
  return { s, g };
}
function assertEmpty(g: any, s: any, where: string) {
  assert.equal(s.mageMeter.pips, 0, `${where}: Mage pips`); assert.equal(s.mageMeter.hits, 0, `${where}: Mage hits`);
  assert.ok(!('part' in s.mageMeter) && !('sublime' in s.mageMeter), `${where}: Mage part and sublime`);
  assert.equal(s.mageMeter.future, 'kept', `${where}: unknown fields kept`);
  // Moonbeam and Moon Phase are exempt (Tim, 2026-12-28): the gauge, the great-form uses, the daggers and the tap count are kept
  assert.deepEqual([s.moonbeam.gauge, s.moonbeam.uses, s.moonbeam.daggers], [80, 6, 2], `${where}: Moon Phase kept`); assert.equal(s.moonbeam.unlocked, true);
  assert.equal(moonbeamState(g).tapHits, 2, `${where}: Moonbeam tap count kept`);
  assert.equal(Number(g.ascetic?.gauge) || 0, 0, `${where}: Viscera gauge`); assert.equal(Number(g.ascetic?.aura?.heat) || 0, 0, `${where}: aura heat`);
  assert.equal(Number(g.atlas?.hunger) || 0, 0, `${where}: Titan's Hunger`);
  assert.equal(!!g.weaponArts?.armed, false, `${where}: art armed`); assert.equal(Number(g.weaponArts?.presses) || 0, 0, `${where}: art presses`);
  assert.equal(Number(g._hcp?.edge?.n) || 0, 0, `${where}: Arcane Edge`); assert.equal(Number(g._hcp?.rr?.n) || 0, 0, `${where}: Rapid Reload`);
  assert.equal(Number(g._circuit?.charge) || 0, 0, `${where}: Closed Circuit`); assert.equal(Number(g._payloadBay?.loads) || 0, 0, `${where}: Payload Bay`);
  assert.ok(!(g._borrowedLimbs?.orbit || []).some((q: any) => q.on), `${where}: Borrowed Limbs`);
  assert.equal(Number(g.gourd?.slip?.n) || 0, 0, `${where}: Slipstream`);
  assert.equal(Number(g.nightHawk?.shield?.store) || 0, 0, `${where}: Wind Vortex store`);
  assert.equal(Number(g.player.chopSwings) || 0, 0, `${where}: Triceratops Chop`); assert.equal(Number(g.player.echoGolemHits) || 0, 0, `${where}: Dome Rush`);
}

test('the table is data: one frozen row a gauge, each with its key, its words and its reset', () => {
  assert.ok(Object.isFrozen(DEATH_EMPTIES) && DEATH_EMPTIES.length >= 13); // was >= 14: the Moonbeam row left (Tim, 2026-12-28: exempt)
  assert.ok(!DEATH_EMPTIES.some((r) => r.key === 'moonbeam'), 'Moonbeam and Moon Phase are exempt from the drain');
  const keys = DEATH_EMPTIES.map((r) => r.key); assert.equal(new Set(keys).size, keys.length);
  for (const r of DEATH_EMPTIES) { assert.ok(Object.isFrozen(r)); assert.equal(typeof r.what, 'string'); assert.equal(typeof r.empty, 'function'); }
  // safe on a game with none of these states made yet, and idempotent
  const g: any = new Game(freshSave(), 0); assert.equal(emptyDeathGauges(g), DEATH_EMPTIES.length); assert.equal(emptyDeathGauges(g), DEATH_EMPTIES.length);
});

test('a death in play empties every gauge; health, stamina and potions follow their rules; items and progression are untouched', () => {
  const { s, g } = filled(); const before = { xp: s.xp, level: s.level, aperture: s.perception.aperture, consumables: { ...s.consumables }, rounds: structuredClone(s.rounds), inventory: structuredClone(s.inventory), materials: structuredClone(s.materials), equipment: structuredClone(s.equipment), deaths: s.worldFlags.deaths || 0 };
  g.player.hp = 0; g.player.stamina = 1; g.player.invulnerableUntil = 0; g.update(1 / 60, idle, 1000);
  assert.equal((s.worldFlags.deaths || 0) - before.deaths, 1, 'one death');
  assertEmpty(g, s, 'after the death');
  assert.equal(g.player.hp, s.maxHp, 'health refilled as before'); assert.equal(g.player.stamina, s.maxStamina, 'stamina refilled as before');
  assert.deepEqual(s.consumables, before.consumables, 'potions above the floor of two and every consumable untouched');
  assert.deepEqual([s.xp, s.level, s.perception.aperture], [before.xp, before.level, before.aperture], 'XP, level, Aperture');
  assert.deepEqual(s.rounds, before.rounds); assert.deepEqual(s.inventory, before.inventory); assert.deepEqual(s.materials, before.materials); assert.deepEqual(s.equipment, before.equipment);
  // and a reload after the death keeps them empty
  const r: any = new Game(reload(g, 1100), 5000); assertEmpty(r, r.save, 'after a reload');
});

test('the potion floor still refills to two; the other death path (recoverFromDeath) empties the same gauges', () => {
  const { s, g } = filled(); s.consumables.restorativeDraught = 0; g.player.hp = 0; g.recoverFromDeath(1000);
  assertEmpty(g, s, 'recoverFromDeath'); assert.equal(s.consumables.restorativeDraught, 2); assert.equal(g.player.hp, s.maxHp);
});

test('a gauge earned again after the death fills from empty, and a reload keeps what was refilled', () => {
  const { s, g } = filled(); g.player.hp = 0; g.player.invulnerableUntil = 0; g.update(1 / 60, idle, 1000);
  s.mageMeter.pips = 1; s.moonbeam.gauge = 20;
  const r: any = new Game(reload(g, 1100), 5000); assert.equal(r.save.mageMeter.pips, 1); assert.equal(r.save.moonbeam.gauge, 20);
});

test('a save taken mid-death (the fall beat) reloads into the same death: it resolves once and empties once', () => {
  const { s, g } = filled(); g.deathBeat = .6; const prior = s.lastDeath?.sequence || 0, deaths = s.worldFlags.deaths || 0;
  g.player.hp = 0; g.player.invulnerableUntil = 0; g.update(1 / 60, idle, 1000);
  assert.ok(g.fallen, 'in the fall beat'); assert.equal(s.mageMeter.pips, 2, 'nothing emptied before the recovery');
  const saved = reload(g, 1020); assert.equal(saved.mageMeter.pips, 2); assert.equal(saved.session.playerRuntime.hp, 0);
  const r: any = new Game(saved, 9000); r.update(1 / 60, idle, 9000);
  assert.equal((r.save.worldFlags.deaths || 0) - deaths, 1, 'resolved exactly once'); assert.equal(r.save.lastDeath.sequence, prior + 1);
  assert.equal(r.player.hp, r.save.maxHp); assertEmpty(r, r.save, 'resumed death');
  for (let i = 0; i < 30; i++) r.update(1 / 60, idle, 9020 + i * 17);
  assert.equal((r.save.worldFlags.deaths || 0) - deaths, 1, 'never a second death'); assert.equal(r.save.mageMeter.pips, 0);
});
