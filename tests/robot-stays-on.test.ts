// The power suit "going off" (Tim, 2026-12-11: "my robot suit, my power suit is just going off from time to time... turning off
// randomly, periodically"). Nothing stowed the suit: a replay of his journey kept it up throughout. Its plating was a flat 60 (set
// for a 60-health Wayfarer), so at high level one blow broke it, and every 20 s the re-forge said "The plating gives out... blows
// reach you", with the plating bar empty most of every fight. The plating now grows with maximum health (MECH.plateShare), the
// re-forge says the suit stays on, and the gauge shows it filling back. Synthetic fixtures only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MECH, MECH_POWER, MECH_VOID, MECH_NOTES, ensureMech, mechAbsorb, tickMech, voidTick, mechPlateMax, mechPlateShown, mechReforgeShown, mechEmpowered } from '../src/vehicle-gates.ts';
import { Game } from '../src/game.ts';
import { freshSave, migrateSave } from '../src/types.ts';

const HIGH = 1658; // a high-level Wayfarer's health
const robot = (maxHp, iron = 500, extra = {}) => { const s = freshSave(); s.maxHp = maxHp; s.hp = maxHp; s.materials.cinderIron = iron; s.mech = { built: true, active: true, plate: 1e9, ...extra }; ensureMech(s); return s; };

test('the plating grows with maximum health, and nothing changes for a low-level Wayfarer', () => {
  assert.equal(mechPlateMax(freshSave()), MECH.plate, 'a fresh journey (60 health) keeps 60');
  assert.equal(mechPlateMax({ maxHp: 200 }), MECH.plate, 'unchanged up to 200 health');
  assert.equal(mechPlateMax({ maxHp: HIGH }), Math.round(HIGH * MECH.plateShare));
  assert.equal(robot(60).mech.plate, MECH.plate, 'clamped to 60 at low health');
  assert.equal(robot(HIGH).mech.plate, Math.round(HIGH * MECH.plateShare), 'whole plating at high health');
});

test('the suit stays up through five minutes of blows while cinder iron lasts, re-forging to the scaled plating', () => {
  const s = freshSave(); s.seed = 'MECH'; s.perception.aperture = 3255; s.farArray = { listeners: 3, gate: 3 }; s.consumables.submersible = 1; s.materials.cinderIron = 500;
  const g: any = new Game(s, 0); g.rx = 3; g.ry = 3; g.loadArea('overworld');
  g.useConsumable('submersible', 0); g.useConsumable('submersible', 0); assert.ok(g.mechUp() && mechEmpowered(s), 'the power suit is on');
  let t = 1000, frame = 0, strips = 0, replated = 0, downFrames = 0, whole = 0;
  const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
  const mirage = g.tickMirage.bind(g);
  g.tickMirage = (dt) => { mirage(dt); if (frame % 37 === 0) g.player.hp -= 150; }; // a 150-health blow every 1.85 s (never on a re-forge's frame), inside the frame
  for (; frame < 6000; frame++) {
    g.enemies = []; s.maxHp = HIGH; if (frame % 37 === 0) g.player.hp = HIGH;
    const was = s.mech.replateIn > 0;
    g.update(.05, idle, t); t += 50;
    if (!g.mechUp() || !mechEmpowered(s)) downFrames++;
    if (!was && s.mech.replateIn > 0) { strips++; assert.match(g.message, /stays on/); }
    if (g.message === MECH_NOTES.replated) { if (s.mech.plate === mechPlateMax(s)) whole++; replated++; g.message = ''; }
  }
  assert.equal(downFrames, 0, 'never stowed, never dropped out of the power suit');
  assert.ok(strips >= 2 && replated >= 2, `the plating broke and was re-forged (${strips}, ${replated})`);
  assert.equal(whole, replated, 're-forged to the scaled plating');
  assert.ok(strips <= 300 / (MECH_POWER.replateDelay + 3 * 1.85) + 1, `at most once per re-forge and three blows (${strips})`);
});

test('re-forging: the gauge fills back up, a pause holds it, and a reload resumes it exactly', () => {
  const s = robot(HIGH), r = mechAbsorb(s, 10000);
  assert.equal(r.stripped, true); assert.equal(s.mech.active, true); assert.equal(MECH_NOTES.stripped(false).includes('stays on'), true);
  assert.equal(mechPlateShown(s), 0); assert.equal(mechReforgeShown(s), 0);
  tickMech(s, MECH_POWER.replateDelay / 4, true); assert.ok(Math.abs(mechReforgeShown(s) - .25) < 1e-9, 'a quarter re-forged');
  const back = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.equal(back.mech.replateIn, s.mech.replateIn); assert.equal(back.mech.plate, 0); assert.equal(back.mech.active, true);
  tickMech(back, MECH_POWER.replateDelay, true); assert.equal(back.mech.plate, mechPlateMax(back)); assert.equal(mechPlateShown(back), 1); assert.equal(mechReforgeShown(back), 0);
  // Whole scaled plating survives a reload (the old clamp cut it to 60).
  const again = migrateSave(JSON.parse(JSON.stringify(back))); assert.equal(again.mech.plate, mechPlateMax(again));
  // Paused, the frame never ticks: the re-forge waits.
  const g: any = new Game(robot(HIGH), 0); g.rx = 3; g.ry = 3; g.loadArea('overworld'); mechAbsorb(g.save, 10000); const left = g.save.mech.replateIn;
  g.setPaused(true, 1000); for (let i = 0; i < 100; i++) g.update(.05, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, 1000 + i * 50);
  assert.equal(g.save.mech.replateIn, left, 'held while paused');
});

test('the stowed regrowth and a star-void take the same seconds from full at any health; with no iron the robot still folds away', () => {
  for (const hp of [60, 400, HIGH]) {
    const s = robot(hp); s.mech.active = false; s.mech.plate = 0; tickMech(s, MECH.plate / MECH.plateRegen - .01, true);
    assert.ok(s.mech.plate < mechPlateMax(s), `not yet whole at ${hp}`); tickMech(s, .02, true); assert.equal(s.mech.plate, mechPlateMax(s), `whole on time at ${hp}`);
    const v = robot(hp); let secs = 0; while (!voidTick(v, .01).gone) secs += .01;
    assert.ok(Math.abs(secs - MECH.plate / MECH_VOID.plate) < .03, `the void takes ${secs.toFixed(2)} s at ${hp}`); assert.equal(v.mech.built, false); assert.equal(v.mech.plate, mechPlateMax(v));
  }
  const s = robot(HIGH, 0); s.mech.plate = 5; const r = mechAbsorb(s, 1000);
  assert.equal(r.broke, true); assert.equal(s.mech.active, false); assert.match(MECH_NOTES.broke(), /no cinder iron/);
});

test('a robot torn apart in a star-void says so when the Wayfarer wakes, and the button forges a new frame', () => {
  const s = freshSave(); s.seed = 'SUB'; s.perception.aperture = 3255; s.farArray = { listeners: 3, gate: 3 }; s.consumables.submersible = 2; s.materials.cinderIron = 50;
  const g: any = new Game(s, 0); g.rx = 36; g.ry = 2; g.loadArea('overworld'); g.enemies = []; g.useConsumable('submersible', 0);
  g.map.tiles = g.map.tiles.map((t) => ({ ...t, kind: t.x >= 14 ? 'starVoid' : 'sleepMeadow', blocked: t.x >= 14, landscape: 'dream', elev: 0, slope: false, structure: null, environment: null }));
  Object.assign(g.player, { x: 11, y: 10, hp: 100, maxHp: 100 }); s.maxHp = 100;
  let t = 1000, woke = '';
  for (let i = 0; i < 400 && !woke; i++) { t += 50; g.update(.05, { state: { x: i < 40 ? 1 : 0, y: 0 }, consume: () => false, held: () => false }, t); if (/recovered|Felled/.test(g.message)) woke = g.message; }
  assert.ok(woke.startsWith(MECH_NOTES.torn), `the respawn line keeps why the robot is gone: ${woke}`); assert.equal(s.mech.built, false); assert.equal(g.voidTorn, false, 'said once');
  for (let i = 0; i < 60; i++) { t += 50; g.update(.05, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, t); }
  assert.equal(g.useConsumable('submersible', t), true); assert.equal(g.mechUp(), true, 'a new frame'); assert.equal(s.consumables.submersible, 0);
});
