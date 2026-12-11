// "There was no message. When the suit went off, it just disappeared" (Tim, 2026-12-11). Every suit change wrote a note, but the
// message line is one line, and the next note (a kill's "Recovered 1 mark", a spell) replaced it, often in the same frame. The
// note that came with a change is now held in front for MECH_NOTES.hold seconds, and a change with no note gets one. Synthetic
// fixtures only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MECH_NOTES, mechCode, mechChangeNote } from '../src/vehicle-gates.ts';
import { Game } from '../src/game.ts';
import { freshSave, migrateSave } from '../src/types.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const once = (action) => { let left = true; return { state: { x: 0, y: 0 }, consume: (k) => { if (k === action && left) { left = false; return true; } return false; }, held: () => false }; };
function suit() {
  const s = freshSave(); s.seed = 'MECH'; s.perception.aperture = 3255; s.farArray = { listeners: 3, gate: 3 }; s.consumables.submersible = 1; s.materials.cinderIron = 50;
  const g: any = new Game(s, 0); g.rx = 3; g.ry = 3; g.loadArea('overworld'); g.enemies = [];
  g.useConsumable('submersible', 0); g.useConsumable('submersible', 0); assert.ok(g.mechUp() && s.mech.empowered, 'the power suit is on');
  s.magicSkills.slots.d = 'robot'; // slot A on screen: the robot (Tim's Preset 1)
  let t = 1000; g.update(.05, idle, t); return { s, g, t: () => (t += 50) };
}

test('the slot-A press that folds the suit away keeps its note when a kill speaks in the same frame', () => {
  const { s, g, t } = suit(), glyphs = g.tickGlyphs.bind(g); let speak = true;
  g.tickGlyphs = (...a) => { const r = glyphs(...a); if (speak) g.message = 'Recovered 1 mark from the fallen creature.'; return r; }; // runs after the slot buttons
  g.update(.05, once('utility'), t()); speak = false;
  assert.equal(g.mechUp(), false, 'slot A folded the suit away');
  assert.ok(g.messageLine().startsWith(MECH_NOTES.stowed), `the suit's note leads the line: ${g.messageLine()}`);
  assert.ok(g.messageLine().includes('Recovered 1 mark'), 'the kill is still said after it'); assert.equal(g.message, 'Recovered 1 mark from the fallen creature.', 'message itself is untouched');
  assert.equal(s.mech.active, false);
});

test('the note holds for MECH_NOTES.hold seconds in front of later notes, then lets go', () => {
  const { g, t } = suit(); g.update(.05, once('utility'), t()); assert.equal(g.messageLine(), 'The robot folds away.');
  for (let i = 0; i < 10; i++) g.update(.05, idle, t());
  g.message = 'Cinder Dart answers.'; g.update(.05, idle, t()); assert.equal(g.messageLine(), 'The robot folds away. Cinder Dart answers.'); assert.equal(g.messageLine(), g.messageLine(), 'the same line, not remade');
  for (let i = 0; i < MECH_NOTES.hold * 20 + 5; i++) g.update(.05, idle, t());
  g.message = 'Rift Step.'; g.update(.05, idle, t()); assert.equal(g.messageLine(), 'Rift Step.', 'let go after the hold');
});

test('a change that came with no note of its own gets one, from any path', () => {
  const { s, g, t } = suit();
  s.mech.active = false; delete s.mech.empowered; g.message = ''; g.update(.05, idle, t()); assert.equal(g.messageLine(), MECH_NOTES.stowed);
  assert.equal(mechChangeNote(1 + 2 + 4, 1 + 2), MECH_NOTES.suitOff); assert.equal(mechChangeNote(1 + 2, 1 + 2 + 4), MECH_NOTES.suitOn);
  assert.equal(mechChangeNote(1 + 2, 0), MECH_NOTES.gone); assert.equal(mechChangeNote(1 + 2 + 8, 1 + 8), MECH_NOTES.docked); assert.equal(mechChangeNote(3, 3), null);
  assert.equal(mechCode({ mech: { built: true, active: true, empowered: true } }), 7); assert.equal(mechCode({}), 0);
});

test('nothing is said for a down Wayfarer or on a reload, and the suit itself is unchanged by the notes', () => {
  const { s, g, t } = suit();
  g.player.hp = 0; s.mech.active = false; g.message = 'The night beneath the dream takes the Wayfarer.'; g.update(.05, idle, t());
  assert.ok(!g.messageLine().startsWith(MECH_NOTES.stowed), `the death line is left alone: ${g.messageLine()}`);
  const back: any = new Game(migrateSave(JSON.parse(JSON.stringify(suit().s))), 0); back.message = 'Welcome back.';
  back.update(.05, idle, 1000); back.update(.05, idle, 1050); assert.ok(!Object.values(MECH_NOTES).some((n) => typeof n === 'string' && String(back.messageLine()).startsWith(n)), `a reload has nothing to say: ${back.messageLine()}`);
  assert.equal(back.mechUp(), true); assert.equal(back.save.mech.empowered, true);
});
