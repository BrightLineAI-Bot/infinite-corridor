// Canyon craters wait for the robot (Tim, 2026-11-30: "The canyons should only be available after you get the robot";
// crater-gate.ts). The crater still stands where its pinned roll put it (generation untouched), visible, but its mouth is sealed
// with hard clay until the robot is the Wayfarer's (Infinite III and the second Gate, or a robot built); Shale's "Five Hearts of
// Clay" is offered only from then; a rumour leads to the nearest crater and the Atlas marks craters seen; a Wayfarer saved inside
// a crater is never put out; Divine Viscera won elsewhere is never gated.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { CANYON, canyonHere, canyonIdFor } from '../src/canyon.ts';
import { CRATER_GATE, ROBOT_GATE, robotHeld } from '../src/crater-gate.ts';
import { VEHICLE_GATES, mechGate } from '../src/vehicle-gates.ts';
import { APERTURE_BANDS } from '../src/items.ts';
import { QUESTS, questDue } from '../src/quests.ts';
import { startJourney } from '../src/progression.ts';
import { nextRumour, rumourLive, rumourZone, RUMOURS } from '../src/leads.ts';
import { nearestCrater, craterAt } from '../src/world-leads.ts';
import { refineTesseract } from '../src/tesseract-refine.ts';
import { grantTesseract } from '../src/tesseracts.ts';

const SEED = 'CANYON1';
let spot = null;
const findCrater = () => { if (spot) return spot;
  for (let x = 6; x < 90 && !spot; x++) for (let y = -40; y < 40 && !spot; y++) if (canyonHere(SEED, x, y)) { const s = freshSave(); s.seed = SEED; const g = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); if (g.map.objects.some((o) => o.dungeonType === 'canyon')) spot = [x, y]; }
  return spot; };
// The robot's gate met (Infinite III and the second Gate unlocked), with no robot built yet.
const unlock = (s) => { s.perception.aperture = APERTURE_BANDS[ROBOT_GATE.tier].threshold; s.farArray = { ...(s.farArray || {}), gate: 1 + ROBOT_GATE.gates }; return s; };
function atCrater(prepare = (s) => s) {
  const [x, y] = findCrater(), s = prepare(freshSave()); s.seed = SEED;
  const g = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); g.enemies = [];
  const o = g.map.objects.find((q) => q.dungeonType === 'canyon'); g.player.x = o.x; g.player.y = o.y; g.message = '';
  return { s, g, o, x, y };
}

test('the robot\'s gate is one table: the craters, Shale\'s quest and the robot itself read it', () => {
  assert.deepEqual(ROBOT_GATE, { tier: 13, gates: 2 });
  assert.equal(VEHICLE_GATES.mechTier, ROBOT_GATE.tier); assert.equal(VEHICLE_GATES.mechGates, ROBOT_GATE.gates);
  const s = freshSave(); assert.equal(robotHeld(s, 0), false); assert.equal(mechGate(s).ok, false);
  unlock(s); assert.equal(robotHeld(s, ROBOT_GATE.tier), true); assert.equal(mechGate(s).ok, true, 'the same rule as the robot');
  assert.equal(robotHeld(s, ROBOT_GATE.tier - 1), false, 'Infinite II is not enough');
  const t = freshSave(); t.mech = { built: true, active: false, mode: 'robot', plate: 10 }; assert.equal(robotHeld(t, 0), true, 'a robot already built is kept');
  assert.ok(QUESTS['corridor-golem'].gate.robot, 'Shale waits for it');
});

test('before the robot the crater stands where it always did, visible, but sealed: the message names the robot\'s auger', () => {
  const { s, g, o } = atCrater(); assert.ok(o, 'a crater on the land');
  assert.equal(g.craterSealed(o), true); assert.equal(o.name, CANYON.name, 'still named, still on the Atlas'); assert.equal(o.lore, CANYON.messages.entrance); assert.equal('sealedClay' in o, false, 'nothing stored on the generated door');
  for (const action of ['enter', undefined]) {
    const r = g.interact(action, o.id); assert.equal(r.ok, false); assert.equal(r.sealed, true);
    assert.equal(g.area, 'overworld', 'no way in'); assert.equal(g.message, CRATER_GATE.messages.sealed);
    assert.match(g.message, /drilling machine/); assert.match(g.message, /robot's auger/); assert.doesNotMatch(g.message, /dig.*shovel \(Act\)/);
  }
  assert.equal(s.consequences?.dungeons?.[canyonIdFor(SEED, ...findCrater())]?.visits || 0, 0, 'never entered');
  // generation untouched: the door stands at the same spot with the robot as without
  const open = atCrater(unlock); assert.deepEqual(open.o, o, 'the generated door is the same object data with the robot as without');
  assert.deepEqual(open.g.map.tiles.map((t) => t.kind), g.map.tiles.map((t) => t.kind), 'the same land');
});

test('once the robot is unlocked the crater opens (gate met, or a robot built), and it opens at once without leaving the section', () => {
  const a = atCrater(unlock); assert.equal(a.g.craterSealed(a.o), false); assert.equal(a.o.lore, CANYON.messages.entrance);
  const r = a.g.interact('enter', a.o.id); assert.ok(r.ok, r.message); assert.equal(a.g.area, 'dungeon'); assert.ok(a.g.map.canyon);
  const b = atCrater((s) => { s.mech = { built: true, active: true, mode: 'robot', plate: 10 }; return s; }); assert.ok(b.g.interact('enter', b.o.id).ok);
  // standing at a sealed door when the gate is met: the next touch opens it
  const c = atCrater(); const door = JSON.stringify(c.o); assert.equal(c.g.craterSealed(c.o), true); c.g.interact('enter', c.o.id); assert.equal(JSON.stringify(c.o), door, 'a refused touch changes nothing on the door'); unlock(c.s);
  const rc = c.g.interact('enter', c.o.id); assert.ok(rc.ok, rc.message); assert.equal(c.g.area, 'dungeon');
});

test('a Wayfarer saved inside a crater before this release is never put out: the save resumes exactly there', () => {
  const a = atCrater(unlock); a.g.interact('enter', a.o.id); const id = a.g.areaId(), at = [a.g.player.x, a.g.player.y];
  const snap = JSON.parse(JSON.stringify(a.g.exportSnapshot(1000))); snap.perception.aperture = 0; snap.farArray = { ...snap.farArray, gate: 1 }; delete snap.mech; // as if saved there with no robot
  const r = new Game(migrateSave(snap), 2000); assert.equal(r.area, 'dungeon'); assert.equal(r.areaId(), id); assert.deepEqual([r.player.x, r.player.y], at);
  for (let i = 0; i < 30; i++) r.update(1 / 30, { state: { x: 0, y: 0 }, consume: () => false, held: () => false }, 2000 + i * 33);
  assert.equal(r.area, 'dungeon', 'still inside');
});

test('"Five Hearts of Clay" is offered only once the robot is the Wayfarer\'s; the clod message leads with the robot', () => {
  const s = freshSave(); s.seed = 'GOLEM-GATE'; startJourney(s, {}); s.perception.aperture = APERTURE_BANDS[13].threshold;
  assert.equal(questDue(s, 'corridor-golem', 13), false, 'Infinite III without the second Gate: not yet');
  assert.equal(questDue(s, 'corridor-golem', 3), false, 'its old band alone: not yet');
  s.farArray = { ...s.farArray, gate: 3 }; assert.equal(questDue(s, 'corridor-golem', 13), true, 'the robot unlocked: offered');
  const t = freshSave(); t.seed = 'GOLEM-GATE2'; startJourney(t, {}); t.mech = { built: true }; assert.equal(questDue(t, 'corridor-golem', 3), true, 'a robot built: offered at its own band');
  // through the game: settleQuests opens it only after the unlock
  const u = freshSave(); u.seed = 'GOLEM-GATE3'; startJourney(u, {}); u.perception.aperture = APERTURE_BANDS[5].threshold; const g = new Game(u, 0);
  assert.ok(!u.quests?.open?.['corridor-golem']); unlock(u); g.settleQuests(); assert.ok(u.quests.open['corridor-golem'], 'opened once the robot is unlocked');
  assert.match(CANYON.messages.needRobot, /^The clods are too dense to push through by hand\. Call up the robot/);
});

test('a rumour leads to the nearest crater once the robot is unlocked (none before), its area on the Atlas; it ends when the crater is entered', () => {
  const [x, y] = findCrater(), s = freshSave(); s.seed = SEED;
  assert.equal(RUMOURS.crater.open(s), false); assert.equal(nextRumour(s, x - 2, y, true)?.kind === 'crater', false, 'not before the robot');
  unlock(s); assert.ok(RUMOURS.crater.open(s));
  const c = nearestCrater(s, x - 2, y); assert.ok(c && canyonHere(SEED, c.rx, c.ry)); assert.ok(Math.abs(c.rx - (x - 2)) + Math.abs(c.ry - y) <= 2, 'the nearest one');
  const r = nextRumour(s, x - 2, y, true); assert.equal(r.kind, 'crater', JSON.stringify(r)); assert.deepEqual([r.rx, r.ry], [c.rx, c.ry]); assert.equal(r.crater, canyonIdFor(SEED, c.rx, c.ry));
  assert.match(r.text, /crater/); assert.match(r.text, /auger/);
  assert.deepEqual(nextRumour(s, x - 2, y, true), r, 'deterministic');
  assert.ok(rumourLive(s, r)); const z = rumourZone(s, r); assert.ok(z && z.site && Math.abs(z.rx - r.rx) <= z.r && Math.abs(z.ry - r.ry) <= z.r, 'an area round it');
  (s.consequences ||= { dungeons: {} }).dungeons ||= {}; s.consequences.dungeons[r.crater] = { visits: 1 };
  assert.equal(craterAt(s, r.rx, r.ry), null); assert.equal(rumourLive(s, r), false, 'entered: done'); assert.equal(RUMOURS.crater.open(s), false, 'told until the first crater is entered');
});

test('the Atlas marks a crater seen as a crater once the robot is unlocked', async () => {
  const { readFileSync } = await import('node:fs'); const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  assert.match(main, /function atlasSiteKind\(site\)\{return site\?\.kind==="dungeon"&&site\.name===CANYON\.name&&game\.robotReady\(\)\?"canyonCrater":site\?\.kind\}/);
  assert.match(main, /drawAtlasSite\(atlasSiteKind\(site\)/); assert.match(readFileSync(new URL('../src/atlas-view.ts', import.meta.url), 'utf8'), /K\("places", "canyonCrater", "Canyon Crater"/); // 2026-12-18: the Map key's entries are atlas-view.ts MAP_KEY
  const { g } = atCrater(); const site = g.save.atlas[`${findCrater()[0]},${findCrater()[1]}`]?.sites?.find((q) => q.name === CANYON.name);
  assert.ok(site, 'the crater is on the Atlas record either way'); assert.equal(g.robotReady(), false); unlock(g.save); assert.equal(g.robotReady(), true);
});

test('Divine Viscera won elsewhere is not gated: it can be spent before the robot', () => {
  const s = freshSave(); s.seed = 'VISCERA-EARLY'; s.skylands = { ...(s.skylands || {}), viscera: 5 }; assert.equal(robotHeld(s, 0), false);
  const t = grantTesseract(s, 'test:early', 'deep', 0, 'a test'); const r = refineTesseract(s, t.uid, 0); assert.ok(r.ok, r.message); assert.equal(s.skylands.viscera, 2);
});
