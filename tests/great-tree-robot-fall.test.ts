// Great trees in the robot (Tim, 2026-12-22, on his phone at r1357, Standard View, in the robot at the top of a compact jungle great
// tree: "great trees are still largely broken... in standard view the great trees just don't work"; "there's no physics, it's just
// instant death. Not even a chance to do the glider"). Replayed headlessly from his state: the climb itself works under the step
// rules, but the robot was up (save.mech active, not the drone), and the robot kept FALL's old instant rule (game.fallApplies was
// on foot only). A step off a limb, or a jump or boost that ended over the gap, landed in the frame it began from the limb's height:
// from the crown or a high limb, death with no airtime, no glider and no branch below to catch it. game.ts TREE_FALL.robot: on a
// section with a great tree the robot falls under FALL like the Wayfarer on foot (robotTreeFall / mechStill). Every test here
// fails before that change. A synthetic journey (seed TREE-STANDARD-1) grows the same compact jungle tree his section has.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, FALL, GLIDE, TREE_FALL } from '../src/game.ts';
import { fallDamage, elevationAt } from '../src/landscape.ts';
import { ensureMech } from '../src/vehicle-gates.ts';

const SEED = 'TREE-STANDARD-1', RX = 2, RY = -18, W = 32, HZ = 30;
const inp = (x: number, y = 0, jump = false) => { let j = jump; return { state: { x, y }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: () => false }; };
const at = (m: any, x: number, y: number) => m.tiles[y * W + x];
const deaths = (g: any) => g.save.worldFlags.deaths || 0;
// The Wayfarer in the robot on the synthetic tree's section (glider found when `glider`), health full.
function inRobot({ glider = false } = {}) {
  const s: any = freshSave(); s.seed = SEED; s.maxHp = 400; if (glider) s.glider = true;
  s.mech = { built: true, active: true, fuel: 3, cooldown: 0, plate: 3 }; ensureMech(s);
  Object.assign(s.session, { area: 'overworld', rx: RX, ry: RY, x: 16, y: 16 });
  const g: any = new Game(s, 0); g.enemies = []; g.map.enemySpawns = [];
  assert.ok(g.map.canopy, 'the synthetic section grows a great tree'); assert.equal(g.mechUp(), true, 'in the robot');
  return g;
}
function drive(g: any, t0 = 5000) { let t = t0; return { step(x = 0, y = 0, jump = false) { t += 1000 / HZ; g.update(1 / HZ, inp(x, y, jump), t); g.enemies = []; return t; }, now: () => t }; }
// Stand on the crown's west column (its tile under the box) with full health; the ground lies west of it, far below.
function onCrown(g: any) {
  const c = g.map.canopy; g.player.x = c.x0; g.player.y = c.y0 - .25; g.player.hp = g.save.maxHp;
  assert.equal(at(g.map, c.x0, c.y0).kind, 'canopyTrunk'); assert.equal(at(g.map, c.x0, c.y0).elev, c.top);
  assert.ok((at(g.map, c.x0 - 5, c.y0).elev || 0) === 0, 'open ground five tiles west of the crown');
  const d = drive(g); for (let i = 0; i < 4; i++) d.step(0); g.player.hp = g.save.maxHp; return d;
}

test('the table: the robot falls under FALL on a great tree, and (FALL_MODES.robot, 2026-12-22) everywhere else too', () => {
  assert.equal(TREE_FALL.robot, true);
  const g = inRobot(); assert.equal(g.robotTreeFall(), true); assert.equal(g.mechStill(), false); assert.equal(g.fallApplies(), true, 'a fall applies in the robot here');
  const canopy = g.map.canopy; g.map.canopy = null; assert.equal(g.mechStill(), false, 'no great tree: the robot falls too (FALL_MODES.robot)'); assert.equal(g.fallApplies(), true);
  g.fall = { z: 9, vz: -3, from: 12, scale: 1, t: .2, tree: true }; assert.equal(g.fallApplies(), true, 'a tree fall carried over a seam goes on falling'); g.fall = null; g.map.canopy = canopy;
  g.save.mech.active = false; assert.equal(g.mechStill(), false); assert.equal(g.fallApplies(), true, 'on foot as before');
});

test('in the robot, a jump off the crown out over the ground is a fall with real airtime, not a death the frame the jump ends', () => {
  const g = inRobot(); g.map.canopyDecks = []; // canopy-steady: the robot now stands on the canopy layer (CANOPY_LAYER.robot) and lands on the deck west of the crown; this is the jump out over open ground, so the layer is taken off the loaded map
  const d = onCrown(g), top = g.map.canopy.top, d0 = deaths(g);
  d.step(-1, 0, true); assert.ok(d.now() < g.jumpUntil, 'jumping');
  let airborne = 0, frames = 0, firstZ = NaN, lowZ = Infinity, sawDoom = false;
  for (let i = 0; i < HZ * 8 && deaths(g) === d0; i++) {
    d.step(-1);
    // standing on the crown found the glider (release 635), so after TREE_FALL.clear levels the fall is the closed freefall: still a fall
    const z = g.fall ? g.fall.z : g.glide && g.glide.open === false ? g.glide.z : null;
    if (z != null) { if (!frames) firstZ = z; frames++; lowZ = Math.min(lowZ, z); sawDoom ||= g.fallDoomed(); if (g.fall) assert.equal(g.fall.tree, true, 'a great tree\'s fall'); }
    if (d.now() >= g.jumpUntil && z == null && g.player.hp > 0 && deaths(g) === d0 && frames) break;
    if (deaths(g) === d0 && g.player.hp > 0) airborne = i;
  }
  assert.ok(frames >= HZ, `a fall of a second or more after the jump (was none: ${frames} frames)`);
  assert.ok(firstZ >= top - .5, 'it begins at the crown\'s height'); assert.ok(lowZ < firstZ - 10, 'and comes down gradually');
  assert.ok(sawDoom, 'the red cue warns while it would kill where it lands');
  assert.ok(airborne > HZ, 'alive in the air for more than a second after jumping');
  assert.equal(deaths(g) - d0, 1, 'a fall of the whole tree still kills on landing (the fall table is unchanged)');
});

test('in the robot, Jump in that fall opens the glider, and the glide comes down alive', () => {
  const g = inRobot({ glider: true }), d = onCrown(g), d0 = deaths(g);
  d.step(-1, 0, true);
  let i = 0; for (; i < HZ * 4 && !g.fall && !g.glide; i++) d.step(-1);
  assert.ok(g.fall || g.glide, 'falling after the jump (was dead the frame it ended)');
  if (g.fall) { assert.equal(g.message, GLIDE.falling); d.step(-1, 0, true); }
  else d.step(-1, 0, true); // the closed freefall: Jump opens it
  assert.ok(g.glide && g.glide.open === true, 'the glider opens in the robot');
  for (let k = 0; k < HZ * 60 && g.glide; k++) d.step(-.3);
  assert.equal(g.glide, null, 'the glide lands'); assert.equal(deaths(g), d0, 'alive'); assert.ok(g.player.hp > 0);
});

// A limb with the branch below it 2 or 3 levels down, beside it on the grid (a walk off its side lands there).
function limbOverBranch(g: any) {
  const m = g.map, N = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const a of m.tiles) { if (!a.canopy || a.blocked || a.kind === 'canopyTrunk') continue;
    for (const [dx, dy] of N) { const b = at(m, a.x + dx, a.y + dy); if (!b || !b.canopy || b.blocked || b.kind === 'canopyTrunk') continue; const drop = (a.elev || 0) - (b.elev || 0); if (drop >= 2 && drop <= 3) return { a, b, dx, dy, drop }; } }
  return null;
}
test('in the robot, a walk off a limb falls with airtime onto the branch below and is hurt by the table, not at once', () => {
  const g = inRobot(), L = limbOverBranch(g); assert.ok(L, 'a limb over a branch two or three levels down');
  g.player.x = L.a.x; g.player.y = L.a.y - .25; g.player.hp = g.save.maxHp; const d = drive(g); d.step(0); g.player.hp = g.save.maxHp;
  const hp0 = g.player.hp, d0 = deaths(g); let frames = 0, landed = false;
  for (let i = 0; i < HZ * 3; i++) { if (frames) d.step(0); else d.step(L.dx, L.dy); // the stick let go once over the edge
    if (!frames && g.elevationHere(g.player.x, g.player.y) < L.a.elev) { assert.ok(g.fall, 'over the edge: in the air (was landed at once)'); assert.equal(g.player.hp, hp0, 'nothing lost before landing'); }
    if (g.fall) frames++; else if (frames) { landed = true; break; } }
  assert.ok(landed, 'it fell and landed'); assert.ok(frames >= 4, `real airtime: ${frames} frames (was 0)`);
  assert.equal(deaths(g), d0, 'alive'); const lost = hp0 - g.player.hp; assert.ok(lost > 0 && lost <= fallDamage(L.drop, g.save.maxHp) + 1e-9, `hurt by the fall table, the robot's plating taking its share as before (${lost})`);
  const u = at(g.map, Math.floor(g.player.x + .5), Math.floor(g.player.y + .75)); assert.ok(u.canopy, 'on the branch below');
});

test('a save made mid-fall in the robot resumes in the air and goes on frame for frame', () => {
  const g = inRobot(), d = onCrown(g);
  d.step(-1, 0, true); for (let i = 0; i < HZ * 4 && !(g.fall && g.fall.z < g.map.canopy.top - 1); i++) d.step(-1);
  assert.ok(g.fall, 'mid-fall');
  const snap = migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(d.now())))); assert.ok(snap.session.playerRuntime.fall, 'the fall is saved');
  const back: any = new Game(snap, d.now()); back.enemies = []; back.map.enemySpawns = []; back.setPaused?.(false, d.now());
  assert.equal(back.mechUp(), true, 'still in the robot'); assert.ok(back.fall, 'resumed in the air');
  assert.deepEqual({ x: back.player.x, y: back.player.y, z: back.fall.z, vz: back.fall.vz, from: back.fall.from, tree: back.fall.tree }, { x: g.player.x, y: g.player.y, z: g.fall.z, vz: g.fall.vz, from: g.fall.from, tree: g.fall.tree });
  const db = drive(back, d.now());
  for (let i = 0; i < 6; i++) { d.step(-1); db.step(-1); assert.ok(g.fall && back.fall); assert.equal(back.fall.z, g.fall.z); assert.equal(back.player.x, g.player.x); }
  assert.ok(elevationAt(g.map, W, g.player.x, g.player.y) < g.fall.z - FALL.minDrop, 'still well above the ground');
});
