// The cinder iron audit (Tim, 2026-12-21: "we need to make sure that things are burning cinder iron... using the robot or the power
// suit... continually using the power suit, continually using tool shots... those will burn cinder iron"). Each consumer is used in
// the real Game loop for a minute of game time and the cinder iron it burned is checked against its data table: the power suit
// (MECH_POWER.burn every MECH_POWER.every s, ashore and at sea), the robot's re-forged plating (MECH_POWER.replate per re-forge, at
// most one per MECH_POWER.replateDelay s), and tool shots (ROUNDS: roundIronCost a round once the belt is empty). Each stops at 0:
// the suit drops back to the plain robot, broken plating folds the robot away, and a tool refuses to fire. The plain robot and the
// drone burn none (release 317, 321 and 383). Pause holds the suit's clock, and a reload resumes it exactly. Synthetic fixtures only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MECH_POWER, mechAbsorb, mechEmpowered, setMechMode } from '../src/vehicle-gates.ts';
import { ROUNDS, roundIronCost, usesRounds } from '../src/tool-forms.ts';
import { RANGED_WEAPONS } from '../src/items.ts';
import { BOAT, aboard, ensureBoatState } from '../src/boats.ts';
import { Game } from '../src/game.ts';
import { freshSave } from '../src/types.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const DT = .05, MINUTE = 60;
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const ready = (iron, gates = 2) => { const s = freshSave(); s.seed = 'CINDER-BURN'; s.perception.aperture = 3255; s.farArray = { listeners: gates * (gates + 1) / 2, gate: gates + 1 }; s.consumables.submersible = 1; s.materials.cinderIron = iron; return s; };
const ashore = (s) => { const g = new Game(s, 0); g.rx = 3; g.ry = 3; g.loadArea('overworld'); g.enemies = []; return g; };
const iron = (s) => s.materials.cinderIron;
// Runs `secs` of game time from clock `t`; returns the clock after.
function run(g, secs, t = 1000, input = idle, each = null) { const n = Math.round(secs / DT); for (let i = 0; i < n; i++) { each?.(g, i); g.update(DT, typeof input === 'function' ? input(i) : input, t); t += DT * 1000; } return t; }
// The suit's burns in `secs` from switching it on: the first iron at once, then one each `every` s.
const suitBurns = (secs) => MECH_POWER.burn * (1 + Math.floor(secs / MECH_POWER.every + 1e-9));

test('the power suit burns MECH_POWER.burn every MECH_POWER.every s; the plain robot burns none', () => {
  const plain = ready(100), g = ashore(plain); g.useConsumable('submersible', 0); assert.ok(g.mechUp());
  run(g, MINUTE); assert.equal(iron(plain), 100, 'the plain robot keeps up for nothing (release 317, 383)'); assert.ok(g.mechUp());
  const s = ready(100), h = ashore(s); h.useConsumable('submersible', 0); h.useConsumable('submersible', 0); assert.equal(mechEmpowered(s), true);
  assert.equal(iron(s), 100 - MECH_POWER.burn, 'the first iron is spent on switching it on');
  run(h, MINUTE + DT); assert.equal(100 - iron(s), suitBurns(MINUTE), `a minute in the suit burns ${suitBurns(MINUTE)}`);
  assert.equal(mechEmpowered(s), true, 'still the suit');
});

test('out of iron, the suit drops back to the plain robot and the burn stops; it cannot be switched on again', () => {
  const s = ready(2), g = ashore(s); g.useConsumable('submersible', 0); g.useConsumable('submersible', 0); assert.equal(iron(s), 1);
  run(g, MECH_POWER.every + DT); assert.equal(iron(s), 0); assert.equal(mechEmpowered(s), true, 'the last iron bought one more stretch');
  run(g, MECH_POWER.every + DT); assert.equal(mechEmpowered(s), false, 'spent'); assert.ok(g.mechUp(), 'the plain robot stays up'); assert.equal(iron(s), 0);
  run(g, MINUTE); assert.equal(iron(s), 0, 'never below zero'); assert.equal(s.mech.burnIn, undefined, 'no clock left running');
  g.useConsumable('submersible', 0); assert.equal(mechEmpowered(s), false, 'no iron: the press stows the robot instead'); assert.equal(g.mechUp(), false);
});

test('a pause holds the suit clock and a reload resumes it exactly', () => {
  const straight = ready(100), a = ashore(straight); a.useConsumable('submersible', 0); a.useConsumable('submersible', 0); run(a, 37);
  const s = ready(100), g = ashore(s); g.useConsumable('submersible', 0); g.useConsumable('submersible', 0);
  let t = run(g, 13); const held = s.mech.burnIn, ironHeld = iron(s);
  g.setPaused(true, t); t = run(g, MINUTE, t); assert.equal(s.mech.burnIn, held, 'paused: the clock holds'); assert.equal(iron(s), ironHeld); g.setPaused(false, t);
  const back = deserializeSave(serializeSave(s)); assert.equal(back.mech.empowered, true); assert.equal(back.mech.burnIn, held, 'saved mid-burn');
  const h = ashore(back); assert.ok(h.mechUp()); run(h, 24, t);
  assert.equal(iron(back), iron(straight), 'the same iron as an unbroken run'); assert.ok(Math.abs(back.mech.burnIn - straight.mech.burnIn) < 1e-6, `clock ${back.mech.burnIn} vs ${straight.mech.burnIn}`);
});

test('the power suit at sea burns the same', () => {
  const s = ready(100); s.boat = { owned: true, hull: BOAT.maxHull, aboard: false, home: { rx: 0, ry: 0, x: 5, y: 5 }, moored: { rx: 0, ry: 0, x: 5, y: 5 } }; ensureBoatState(s);
  const g = ashore(s); g.useConsumable('submersible', 0);
  g.map.tiles = g.map.tiles.map((q) => ({ ...q, kind: q.x < 14 ? 'ash' : 'ocean', blocked: false, structure: null, buildingId: null, environment: null, elev: 0, slope: false }));
  g.map.objects = g.map.objects.filter((o) => o.kind === 'skiff'); Object.assign(g.player, { x: 12, y: 16, hp: 100 }); s.maxHp = 100;
  let t = 1000; for (let i = 0; i < 60 && !aboard(s); i++) { t += 50; g.update(DT, { state: { x: 1, y: 0 }, consume: () => false, held: () => false }, t); }
  assert.ok(aboard(s), 'at sea'); const before = iron(s); run(g, MINUTE, t); assert.equal(iron(s), before, 'the sea robot form burns none');
  g.useConsumable('submersible', 0); assert.equal(mechEmpowered(s), true, g.message);
  run(g, MINUTE + DT, t, (i) => ({ state: { x: 0, y: 0 }, consume: (k) => k === 'dodge' && i % 20 === 0, held: () => false })); // diving under and up
  assert.equal(before - iron(s), suitBurns(MINUTE));
});

test('re-forged plating burns MECH_POWER.replate each time; with none left the robot folds away', () => {
  const s = ready(100), g = ashore(s); g.useConsumable('submersible', 0); let forged = 0;
  run(g, MINUTE - DT, 1000, idle, () => { if (g.mechUp() && !(s.mech.replateIn > 0)) { const r = mechAbsorb(s, 1e6); if (r.stripped) forged++; } });
  assert.equal(forged, Math.ceil((MINUTE - DT) / MECH_POWER.replateDelay), 'one re-forge per delay under constant blows');
  assert.equal(100 - iron(s), forged * MECH_POWER.replate);
  const poor = ready(MECH_POWER.replate), h = ashore(poor); h.useConsumable('submersible', 0);
  assert.equal(mechAbsorb(poor, 1e6).stripped, true); assert.equal(iron(poor), 0); run(h, MECH_POWER.replateDelay + DT);
  assert.equal(mechAbsorb(poor, 1e6).broke, true, 'no iron: the plating gives out'); assert.equal(h.mechUp(), false); assert.equal(iron(poor), 0);
});

test('tool shots burn roundIronCost a round once the belt is empty, and stop at 0', () => {
  const NEEDLE = { id: 'secondary-needle-caster', name: 'Needle Caster', slot: 'secondary', tier: 'relic', power: 10, glyphs: [] };
  const shotsIn = (g) => { let n = 0; return () => { for (const p of g.projectiles) if (String(p.id).startsWith('shot-') && !/-(echo|pellet|fan|shadow)/.test(p.id) && !p._counted) { p._counted = true; n++; } return n; }; };
  const hold = () => ({ state: { x: 0, y: 0 }, consume: (k) => k === 'tool', held: (k) => k === 'tool' });
  const s = ready(1000); s.rounds.loaded = 0; s.equipment.secondary = { ...NEEDLE }; const g = ashore(s); s.lastAim = { x: 1, y: 0 };
  const count = shotsIn(g); run(g, MINUTE, 1000, hold, () => count()); const shots = count();
  assert.ok(shots > 20, `kept firing (${shots})`); assert.equal(1000 - iron(s), shots * roundIronCost(0), 'each round from cinder iron');
  const belt = ready(100); belt.rounds.loaded = 5; belt.equipment.secondary = { ...NEEDLE }; const b = ashore(belt); belt.lastAim = { x: 1, y: 0 };
  const cb = shotsIn(b); run(b, 10, 1000, hold, () => cb()); assert.equal(100 - iron(belt), (cb() - 5) * roundIronCost(0), 'the belt first, then iron');
  const none = ready(roundIronCost(0) - 1); none.rounds.loaded = 0; none.equipment.secondary = { ...NEEDLE }; const z = ashore(none); none.lastAim = { x: 1, y: 0 };
  const cz = shotsIn(z); run(z, 10, 1000, hold, () => cz()); assert.equal(cz(), 0, 'no round to make: the tool does not fire'); assert.equal(iron(none), roundIronCost(0) - 1);
  assert.equal(z.message.startsWith(ROUNDS.messages.empty), true);
  for (const w of Object.values(RANGED_WEAPONS).filter(usesRounds)) { // every firing tool spends its round from cinder iron, in the suit too
    const t = ready(100); t.rounds.loaded = 0; t.equipment.secondary = { id: Object.keys(RANGED_WEAPONS).find((k) => RANGED_WEAPONS[k] === w), name: w.name, slot: 'secondary', tier: 'relic', power: 10, upgradeRank: w.carbine ? 6 : 0, glyphs: [] };
    const q = ashore(t); q.useConsumable('submersible', 0); q.useConsumable('submersible', 0); t.lastAim = { x: 1, y: 0 }; const before = iron(t);
    q.player.attackReadyAt = 0; q.toolReadyAt = 0; assert.ok(q.fireSecondary(50000, { x: 1, y: 0 }), w.name); assert.ok(before - iron(t) >= roundIronCost(0), `${w.name} took its round from iron`);
  }
});

test('the drone burns none: rockets, mending and carrying', () => {
  const s = ready(100, 3), g = ashore(s); assert.equal(setMechMode(s, 'drone').ok, true); g.useConsumable('submersible', 0); assert.ok(g.droneUp());
  s.maxHp = 100; g.player.maxHp = 100; let fired = 0, mended = 0;
  run(g, MINUTE, 1000, (i) => ({ state: { x: 0, y: 0 }, consume: (k) => k === 'jump' && i % 60 === 0, held: (k) => k === 'jump' && i % 60 < 30 }), (h, i) => {
    if (!h.enemies.length) h.enemies = [h.createEnemyFromSpawn({ kind: 'ashling', x: h.player.x + 4, y: h.player.y + 2 })];
    h.enemies[0].hp = h.enemies[0].maxHp = 1e6; // never slain: a kill pays cinder iron
    for (const p of h.projectiles) if (p.droneRocket && !p._counted) { p._counted = true; fired++; }
    if (s.mech.healCd > 0 && !(h._wasResting)) mended++; h._wasResting = s.mech.healCd > 0;
    if (i % 100 === 0) h.player.hp = 20;
  });
  assert.ok(fired > 0, 'it fired rockets'); assert.ok(mended > 0, 'it mended'); assert.equal(iron(s), 100); assert.ok(g.droneUp());
});
