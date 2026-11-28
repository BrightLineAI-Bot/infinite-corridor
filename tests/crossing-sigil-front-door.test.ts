// Crossing Sigils lead to the front door (Tim, 2026-11-28: "Crossing sigils should just take you out of the dungeon and should
// just take you to the front door of the dungeon, or the Pentagon... that's just how they work"; and they never target a
// Waystone). From inside any interior a sigil takes you out to its front door and no farther, whatever Wayglass is chosen; a
// Pentagon's front door is its outer gate (pentagonFrontDoor), never the door of the chamber you are in. In the open world it
// still takes you to the chosen Wayglass, or the active one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave } from '../src/types.ts';
import { Game, CROSSING_SIGIL, WAYSTONE_WARP, isDungeonGuardian, footprintOpen, footprintHazard, mapWidth } from '../src/game.ts';
import { snapshotSave, splitSnapshot, assembleSave, validateJourney } from '../src/persistence.ts';
import { ASCENDANCY, saplingHere } from '../src/ascendancy.ts';
import { LABYRINTHS, labyrinthHere, labyrinthPlan } from '../src/labyrinths.ts';
import { sectionRegion, LANDSCAPE_VERSION } from '../src/landscape.ts';
import { PENTAGON, pentagonPlan, pentagonVaultId, pentagonFrontDoor } from '../src/pentagon.ts';
import { pentagonArenaId } from '../src/pentagon-arena.ts';
import { shaftHere } from '../src/the-deep.ts';

const FAR = { rx: 4, ry: -2, x: 16, y: 16, name: 'Far Glass' };
const fresh = (seed) => { const s = freshSave(); s.seed = seed; s.consumables.crossingSigil = 3; s.checkpoints['4,-2'] = { ...FAR }; return s; };
const at = (s, rx, ry) => { const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
function roundTrip(g, now = 5000) {
  const { main, puts } = splitSnapshot(snapshotSave(g.exportSnapshot(now)));
  const v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts))));
  assert.equal(v.health, 'healthy', v.error); return v.save;
}
// Out at the front door: open world, safe ground, one sigil spent, nothing carried changed, not at the chosen Wayglass, and the
// journey resumes exactly there after a save and reload.
function frontDoor(g, s, before, door, label, near = 3) {
  assert.equal(g.area, 'overworld', `${label}: out in the open world`);
  const w = mapWidth(g.map, 'overworld');
  assert.ok(footprintOpen(g.map, w, g.player.x, g.player.y), `${label}: not inside a wall`);
  assert.equal(footprintHazard(g.map, w, g.player.x, g.player.y), null, `${label}: not on a hazard`);
  assert.deepEqual([g.rx, g.ry], [door.rx, door.ry], `${label}: in the front door's section`);
  assert.ok(Math.hypot(g.player.x - door.x, g.player.y - door.y) < near, `${label}: by the front door (${g.player.x}, ${g.player.y} vs ${door.x}, ${door.y})`);
  assert.equal(s.consumables.crossingSigil, before.sigils - 1, `${label}: one sigil spent`);
  assert.deepEqual(structuredClone({ currency: s.currency, inventory: s.inventory, materials: s.materials, equipment: s.equipment }), before.carried, `${label}: nothing carried lost`);
  assert.ok(!g.glide && !g.swimming && !g.fallen, `${label}: on its feet`);
  assert.match(g.message, /Crossing Sigil burns away and tears you out to the front door of /, `${label}: says so`);
  assert.doesNotMatch(g.message, /Far Glass/, `${label}: no onward Wayglass leg`);
  const back = new Game(structuredClone(roundTrip(g)), 9000);
  assert.deepEqual([back.area, back.rx, back.ry, back.player.x, back.player.y, back.save.consumables.crossingSigil], ['overworld', g.rx, g.ry, g.player.x, g.player.y, s.consumables.crossingSigil], `${label}: resumes exactly there`);
}
const carried = (s) => ({ sigils: s.consumables.crossingSigil, carried: structuredClone({ currency: s.currency, inventory: s.inventory, materials: s.materials, equipment: s.equipment }) });

test('a dungeon: out to its front door, not on to the chosen Wayglass; the button says so', () => {
  const s = fresh('SIGIL-DOOR'), g = new Game(s, 0), gate = g.map.objects.find((o) => o.kind === 'dungeon');
  Object.assign(g.player, { x: gate.x, y: gate.y }); assert.ok(g.interact('enter', gate.id).ok, g.message);
  const door = { ...s.session.dungeonReturn }, way = g.sigilWayOut();
  assert.equal(way.where, CROSSING_SIGIL.messages.door(g.map.name)); assert.equal(way.door, null, 'the ordinary way out');
  assert.equal(CROSSING_SIGIL.messages.burn(way.where, 3), `Burn a Crossing Sigil ×3: out to the front door of ${g.map.name}`);
  const before = carried(s); assert.ok(g.useCrossingSigil('4,-2'), g.message); frontDoor(g, s, before, door, 'dungeon');
});

test('a boss fight: out to the front door all the same; the guardian is whole and calm again', () => {
  const s = fresh('SIGIL-ANY'), g = new Game(s, 0), gate = g.map.objects.find((o) => o.kind === 'dungeon');
  Object.assign(g.player, { x: gate.x, y: gate.y }); assert.ok(g.interact('enter', gate.id).ok, g.message);
  const id = g.areaId(), guard = g.enemies.find((e) => !e.dead && isDungeonGuardian(e)); assert.ok(guard, 'a guardian');
  guard.hp = Math.round(guard.maxHp / 3); guard.aggro = true;
  const door = { ...s.session.dungeonReturn }, before = carried(s);
  assert.ok(g.useCrossingSigil('4,-2'), g.message); frontDoor(g, s, before, door, 'boss fight'); assert.match(g.message, /fight you left behind/);
  s.session.activeDungeonId = id; s.session.dungeonReturn = door; g.loadArea('dungeon', false);
  const again = g.enemies.find((e) => e.id === guard.id); assert.equal(again.hp, again.maxHp); assert.ok(!again.aggro);
});

const LAB = 'TIM1';
test('a labyrinth: out of a chamber deep inside, to the door you came in by', () => {
  let lab = null;
  for (let d = LABYRINTHS.minRing; d < 40 && !lab; d++) for (let x = -d; x <= d && !lab; x++) for (const y of [d - Math.abs(x), Math.abs(x) - d]) { if (!labyrinthHere(LAB, x, y, sectionRegion(LAB, x, y, LANDSCAPE_VERSION))) continue; if (at(fresh(LAB), x, y).map.objects.some((o) => o.labyrinthDoor)) { lab = { x, y }; break; } }
  const s = fresh(LAB), g = at(s, lab.x, lab.y), entry = g.map.objects.find((o) => o.labyrinthDoor);
  g.player.x = entry.x; g.player.y = entry.y; assert.ok(g.interact('enter', entry.id).ok, g.message);
  const door = { ...s.session.dungeonReturn }, P = labyrinthPlan(g.map.building.base);
  for (let hop = 0; hop < 3; hop++) { const pass = g.map.objects.find((q) => String(q.id).startsWith('lab-pass-') && !q.lock && !q.barred && P.nodes[Number(String(q.id).slice(9))]?.parent === g.map.building.node); if (!pass) break; g.player.x = pass.x; g.player.y = pass.y; if (!g.interact(pass.actions[0], pass.id).ok) break; }
  assert.notEqual(g.map.building.node, 0, 'deep inside');
  const before = carried(s); assert.ok(g.useCrossingSigil('4,-2'), g.message); frontDoor(g, s, before, door, 'labyrinth');
});

let pent = null;
const findPent = () => { if (pent) return pent; const g = new Game(fresh(LAB), 0); for (let cx = -64; cx <= 64 && !pent; cx += PENTAGON.every) for (let cy = -64; cy <= 64 && !pent; cy += PENTAGON.every) if (g.pentagonHere(cx, cy)) pent = { cx, cy }; return pent; };
test('a Pentagon chamber entered by a side door: out to the outer gate, not that door', () => {
  const { cx, cy } = findPent(), P = pentagonPlan(LAB, cx, cy, PENTAGON.version), gate = pentagonFrontDoor(P), s = fresh(LAB), g = new Game(s, 0);
  const side = { rx: P.cx + 1, ry: P.cy + 1, x: 6, y: 6 }; // the chamber's own door, elsewhere on the land
  assert.notDeepEqual([side.rx, side.ry], [gate.rx, gate.ry], 'the side door is elsewhere');
  for (const id of [pentagonVaultId(P), `${P.base}:f2`]) {
    s.session.activeDungeonId = id; s.session.dungeonReturn = { ...side }; g.loadArea('dungeon', false); assert.equal(g.area, 'dungeon');
    const way = g.sigilWayOut(); assert.deepEqual(way.door, gate, `${id}: the outer gate`); assert.equal(way.where, 'the front door of the Pentagon');
    const before = carried(s); assert.ok(g.useCrossingSigil('4,-2'), g.message); frontDoor(g, s, before, gate, id, 4);
  }
});

test('the Pentagon\'s Stillworks mid-fight: out to the outer gate; the beast is whole and asleep again', () => {
  const { cx, cy } = findPent(), P = pentagonPlan(LAB, cx, cy, PENTAGON.version), gate = pentagonFrontDoor(P), s = fresh(LAB), g = new Game(s, 0);
  s.session.activeDungeonId = pentagonVaultId(P); s.session.dungeonReturn = { rx: P.cx, ry: P.cy, x: 16, y: 16 }; g.loadArea('dungeon', false);
  const regent = g.enemies.find((q) => String(q.id).endsWith(':guardian')); regent.hp = 0; regent.dead = true; g.defeatEnemy(regent);
  const wall = g.map.objects.find((o) => o.kind === 'pentFinaleWall'); g.player.x = wall.inner.x; g.player.y = wall.inner.y; assert.ok(g.interact('use', wall.id).ok, g.message);
  assert.equal(g.areaId(), pentagonArenaId(P.base)); assert.deepEqual(g.sigilWayOut().door, gate);
  const beast = g.enemies.find((e) => e.pentFinaleBeast && !e.dead); beast.hp = Math.round(beast.maxHp / 2); beast.pentArenaAwake = true; beast.aggro = true;
  const before = carried(s); assert.ok(g.useCrossingSigil('4,-2'), g.message); frontDoor(g, s, before, gate, 'Stillworks', 4); assert.match(g.message, /fight you left behind/);
});

test('the Deep: out at its shaft', () => {
  const SEED = 'DEEP677'; let found = null;
  for (let rx = 6; rx < 90 && !found; rx++) for (let ry = -30; ry < 30 && !found; ry++) if (shaftHere(SEED, rx, ry)) { const o = at(fresh(SEED), rx, ry).map.objects.find((q) => q.kind === 'deepShaft'); if (o) found = { rx, ry }; }
  const s = fresh(SEED), g = at(s, found.rx, found.ry), o = g.map.objects.find((q) => q.kind === 'deepShaft'); g.player.x = o.x; g.player.y = o.y + 1;
  assert.ok(g.interact(o.actions[0], o.id).ok, g.message); assert.equal(g.area, 'dungeon');
  const door = { ...s.session.dungeonReturn }, before = carried(s); assert.ok(g.useCrossingSigil('4,-2'), g.message); frontDoor(g, s, before, door, 'the Deep');
});

test('a Mislaid Threshold still returns to its source, and a chosen Wayglass is ignored', () => {
  const s = fresh('SIGIL-THRESH'), g = at(s, 2, 1); g.player.x = 16; g.player.y = 16; g.startDisplacement({ id: 'test-threshold' }, false);
  assert.equal(g.area, 'dungeon'); assert.equal(g.sigilWayOut().where, CROSSING_SIGIL.messages.threshold);
  assert.ok(g.useCrossingSigil('4,-2'), g.message); assert.deepEqual([g.area, g.rx, g.ry], ['overworld', 2, 1]); assert.equal(s.session.activeDisplacement, null);
});

const RITE = 'RITE1';
test('the Rite (open world): the sigil breaks it and takes you to the chosen Wayglass, as before', () => {
  let dais = null; for (let x = 4; x < 80 && !dais; x++) for (let y = -30; y < 30 && !dais; y++) if (saplingHere(RITE, x, y) && at(fresh(RITE), x, y).map.objects.some((o) => o.kind === 'saplingDais')) dais = [x, y];
  const [x, y] = dais, s = fresh(RITE), g = at(s, x, y), o = g.map.objects.find((q) => q.kind === 'saplingDais');
  g.player.x = o.x; g.player.y = o.y + 1; g.lastUpdateNow = 1000; assert.ok(g.interact('begin', o.id).ok); g.riteTick(.05, 1000 + ASCENDANCY.grace * 1000 + 10);
  assert.equal(g.sigilWayOut(), null, 'the open world');
  assert.ok(g.useCrossingSigil('4,-2'), g.message); assert.deepEqual([g.rx, g.ry], [4, -2]); assert.equal(g.rite, null); assert.equal(s.ascendancy[`${x},${y}`].tries, 1);
  const back = new Game(structuredClone(roundTrip(g)), 9000); assert.deepEqual([back.area, back.rx, back.ry], ['overworld', 4, -2], 'resumes there'); assert.ok(!back.rite, 'the rite over');
});

test('a sigil never targets a Waystone, inside or out', () => {
  const key = `${WAYSTONE_WARP.prefix}pentagon:${LAB}:0:0:v11:f3`;
  const s = fresh('SIGIL-STONE'), g = at(s, 6, 1);
  assert.ok(g.useCrossingSigil(key), g.message); assert.deepEqual([g.area, g.rx, g.ry], ['overworld', s.activeCheckpoint.rx, s.activeCheckpoint.ry], 'outside: the active Wayglass');
  const gate = g.map.objects.find((o) => o.kind === 'dungeon'); assert.ok(gate, 'a crossing at the active Wayglass');
  Object.assign(g.player, { x: gate.x, y: gate.y }); assert.ok(g.interact('enter', gate.id).ok); const door = { ...s.session.dungeonReturn };
  assert.ok(g.useCrossingSigil(key)); assert.deepEqual([g.area, g.rx, g.ry], ['overworld', door.rx, door.ry], 'inside: the front door');
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  assert.match(main, /if \(stone && \(sigilAtlas \|\| game\.rite\)\) \{ \$\("#mapDetail"\)\.textContent = CROSSING_SIGIL\.messages\.waystone; return; \}/);
  assert.match(main, /const stone = way \? null : selectedWaystone\(\);/);
  assert.match(main, /travel\.textContent = way \? CROSSING_SIGIL\.messages\.burn\(way\.where, left\)/);
});

test('the same journey, the same sigil, the same front door', () => {
  const run = () => { const s = fresh('SIGIL-DET'), g = new Game(s, 0), gate = g.map.objects.find((o) => o.kind === 'dungeon'); Object.assign(g.player, { x: gate.x, y: gate.y }); g.interact('enter', gate.id); g.useCrossingSigil('4,-2'); return [g.rx, g.ry, g.player.x, g.player.y, g.message]; };
  assert.deepEqual(run(), run());
});
