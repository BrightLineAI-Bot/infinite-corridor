// The drone and the Strider Rig's climb on the great tree's grove (Tim, 2026-12-28: "If I use the drone, it does some weird walky
// platforming. It doesn't take me exactly where I want to go"; "I'm trying to use Stegosaur's Grip and the Strider Rig, and that's not
// letting me climb the tree"; "the drone can't fly to its full height at the top of the canopy, so you can't even really explore up there").
// Diagnosed on his save (a Hollow Grove tier, an ascent, the drone up, the rig ridden, the Grip in a Lattice slot, Close View):
// - the drone never lifted in a grove (game.ts droneLiftAllowed was the open world and interior heightfields only), so its held Jump was
//   the old dungeon carry, which only holds a jump's height while the stick moves her level: no climb, no height over the canopy;
// - every tile of a great tree is a ramp (`slope`), and clingSurface never took a ramp as a face, so no part of a tree could be held;
// - the drone being up refused the rig's climb outright (rigClimbReady);
// - topping out onto a narrow limb, a let-go stick kept the carry going across it and off its far side.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { dungeonHistory } from '../src/interactions.ts';
import { GROVE_ASCENT } from '../src/grove-ascent.ts';
import { DRONE_LIFT } from '../src/vehicle-gates.ts';
import { STRIDER_RIG } from '../src/strider-rig.ts';
import { roofDeckIndex } from '../src/roof-decks.ts';
import { DINO_WILDS } from '../src/dino-wilds.ts';

const W = 32, HZ = 60, DT = 1000 / HZ, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// A Game in a generated grove of the given direction: the rig ridden, Stegosaur's Grip set, the drone up with a full charge.
function grove(seed: string, dir = 'ascent', { rig = true, drone = true } = {}) {
  const s: any = freshSave(); s.seed = seed; const id = `dungeon:${seed}:g1:5:7:dungeon-gate`;
  const h: any = dungeonHistory(s, id); h.groveAscent = GROVE_ASCENT.version; h.groveDir = dir; h.generatorVersion = 5;
  s.echoes.owned.wildStego = true; s.echoes.equipped = ['wildStego'];
  if (rig) { s.consumables.striderRig = 1; s.striderRig = { v: 1, unlocked: true, riding: true, dodges: 0, plate: 1, broken: false, find: null }; }
  if (drone) s.mech = { built: true, active: true, plate: 1000, fuel: 3, cooldown: 0, mode: 'drone', healCd: 0, rocketCd: 0 };
  const g: any = new Game(s, 0); g.rx = 5; g.ry = 7; g.loadArea('overworld', false);
  s.session.dungeonReturn = { rx: 5, ry: 7, x: 16, y: 16 }; s.session.activeDungeonId = id; g.loadArea('dungeon');
  g.player.x = g.map.entry.x; g.player.y = g.map.entry.y; g.settleArrival(); g.enemies = [];
  assert.ok(g.map.groveAscent, `${seed} lays a grove`);
  return g;
}
function driver(g: any, t0 = 5000) {
  let t = t0; const go = (x = 0, y = 0, jump = false, held = false) => { let j = jump; g.enemies = []; g.update(1 / HZ, { state: { x, y }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: (k: string) => k === 'jump' && held }, t += DT); };
  return { go, hold: (ms: number, x = 0, y = 0, held = false) => { for (let i = 0; i < ms / DT; i++) go(x, y, false, held); }, now: () => t };
}
// Floor cells (level 0, open) beside tree wood `lo`..`hi` levels up, with open floor behind them to stand on.
function woodFaces(m: any, lo: number, hi: number) {
  const out: any[] = [];
  for (let y = 2; y < W - 2; y++) for (let x = 2; x < W - 2; x++) { const t = m.tiles[y * W + x]; if (!t || t.blocked || t.canopy || (t.elev || 0) !== 0) continue;
    for (const [dx, dy] of N4) { const u = m.tiles[(y + dy) * W + x + dx], b = m.tiles[(y - dy) * W + x - dx];
      if (u?.canopy && u.slope && !u.blocked && u.elev >= lo && u.elev <= hi && b && !b.blocked && !b.canopy && !(b.elev > 0)) out.push({ x, y, dx, dy, elev: u.elev, tx: x + dx, ty: y + dy }); } }
  return out;
}
// Climb the face from its foot: walk into it, Jump into it, then push up (Close View: toward it, where the camera looks; the standard
// view: up the screen). Returns the level she stands on after.
function climb(g: any, c: any, cv: boolean) {
  const d = driver(g), p = g.player; if (cv) { const yaw = Math.atan2(c.dy, c.dx); g.stickYaw = () => yaw; }
  p.x = c.x - c.dx * .3; p.y = c.y - .25 - c.dy * .3; d.hold(150);
  d.hold(500, c.dx, c.dy); d.go(c.dx, c.dy, true);
  const grabbed = !!g.wallCling?.climb, up = cv ? [c.dx, c.dy] : [0, -1];
  for (let i = 0; i < 600 && g.wallCling; i++) d.go(up[0], up[1]);
  d.hold(800);
  return { grabbed, level: g.playerLevel(), hp: p.hp, d };
}
// A floor cell with open floor (level 0, no wood, nothing blocked) three tiles round it.
function openFloor(m: any) { for (let y = 4; y < W - 4; y++) for (let x = 4; x < W - 4; x++) { let ok = true; for (let dy = -3; dy <= 3 && ok; dy++) for (let dx = -3; dx <= 3 && ok; dx++) { const t = m.tiles[(y + dy) * W + x + dx]; ok = !!t && !t.blocked && !t.canopy && !(t.elev > 0); } if (ok) return { x, y }; } throw new Error('no open floor'); }
// The canopy's top: its highest deck of 20 cells or more (the crowns' broad layer; the few-cell decks over it are twigs).
const topDeck = (m: any) => { let best: any = null; for (const d of roofDeckIndex(m).decks) if (d.canopy && d.cells.length >= 20 && (!best || d.level > best.level)) best = d; return best; };

test('the rig climbs a grove\'s tree wood and tops out on the level above, the drone up beside her, in both views', () => {
  let n = 0;
  for (const seed of ['TREE-RIG-1', 'TREE-RIG-2', 'TREE-RIG-3']) for (const cv of [false, true]) {
    const probe = grove(seed), faces = woodFaces(probe.map, 2, 7); assert.ok(faces.length >= 3, `${seed}: faces to try`);
    for (const c of [faces[0], faces[Math.floor(faces.length / 2)], faces[faces.length - 1]]) {
      const g = grove(seed); assert.ok(g.droneUp() && g.rigClimbReady(6000), 'riding, the Grip set, the drone up: ready to climb');
      assert.ok(g.clingSurface(g.map.tiles[c.ty * W + c.tx], 0), 'tree wood two or more levels up is a face');
      const hp0 = g.player.hp, r = climb(g, c, cv); n++;
      assert.ok(r.grabbed, `${seed} ${cv ? 'Close View' : 'standard'}: the Jump into the wood grabs it (${JSON.stringify(c)})`);
      assert.equal(r.level, c.elev, `${seed} ${cv ? 'Close View' : 'standard'}: stands on the ledge reached (${JSON.stringify(c)})`);
      assert.ok(r.hp >= hp0 && !g.fall && !g.wallCling, 'unhurt, standing');
    }
  }
  assert.equal(n, 18);
});

test('with the drone up a held Jump on the rig\'s climb is no lift, and a second press inside the grace keeps the hold', () => {
  const g0 = grove('TREE-RIG-1'), c = woodFaces(g0.map, 3, 7)[0];
  const g = grove('TREE-RIG-1'), d = driver(g), p = g.player; p.x = c.x - c.dx * .3; p.y = c.y - .25 - c.dy * .3; d.hold(150); d.hold(500, c.dx, c.dy);
  d.go(c.dx, c.dy, true, true); assert.ok(g.wallCling?.climb, 'grabbed');
  for (let i = 0; i < 8; i++) d.go(c.dx, c.dy, false, true);
  d.go(c.dx, c.dy, true, true); assert.ok(g.wallCling?.climb && !g.wallCling.slide && !g.droneLift, 'the double jump\'s second press keeps the hold; no lift');
  for (let i = 0; i < 60; i++) d.go(0, -1, false, true);
  assert.ok(g.wallCling?.climb && !g.wallCling.slide && !g.droneLift && !g.mechBoosting && g.skyAir > .5, `Jump held while climbing: still climbing (${g.skyAir})`);
});

test('the drone lifts her in an ascending grove: up its full lift over where she jumped, carried where the stick points, in both views', () => {
  for (const cv of [false, true]) {
    const g = grove('TREE-DRONE-1', 'ascent', { rig: false }), d = driver(g), p = g.player, open = openFloor(g.map); p.x = open.x; p.y = open.y - .25; d.hold(200);
    assert.ok(g.droneLiftAllowed() && DRONE_LIFT.levels === true, 'the drone may lift in a grove');
    const yaw = Math.PI / 4; if (cv) g.stickYaw = () => yaw; // Close View hands the update a stick already turned by its camera (close-view.ts closeViewSteer)
    const sx = Math.cos(yaw), sy = Math.sin(yaw), x0 = p.x, y0 = p.y, l0 = g.playerLevel();
    d.go(0, 0, true, true); for (let i = 0; i < 6; i++) d.go(0, 0); d.go(0, 0, true, true);
    assert.ok(g.droneLift, 'the second press starts the lift');
    let hi = 0; for (let i = 0; i < 90; i++) { d.go(0, 0, false, true); hi = Math.max(hi, g.playerLevel()); }
    assert.ok(Math.abs(hi - (l0 + DRONE_LIFT.max)) < 1e-9, `up to its full lift (${l0} -> ${hi})`);
    const ax = p.x, ay = p.y; for (let i = 0; i < 30; i++) d.go(sx, sy, false, true);
    const mx = p.x - ax, my = p.y - ay, m = Math.hypot(mx, my);
    assert.ok(m > .8 && (mx * sx + my * sy) / m > .99, `carried along the stick (${mx.toFixed(2)}, ${my.toFixed(2)})`);
    assert.ok(Math.hypot(p.x - x0, p.y - y0) > .8 && g.playerLevel() === l0 + DRONE_LIFT.max, 'level at the top while it hovers');
  }
});

test('over the canopy\'s top deck the drone lifts her its full height over it, flies her across, and sets her down on it', () => {
  for (const seed of ['TREE-DRONE-1', 'TREE-DRONE-2']) {
    const g = grove(seed, 'ascent', { rig: false }), d = driver(g), p = g.player, top = topDeck(g.map);
    const cells = top.cells.slice().sort((a: number, b: number) => a - b), mid = cells[Math.floor(cells.length / 2)];
    p.x = mid % W; p.y = Math.floor(mid / W) - .25; p.footLevel = top.level; g.setRoofDeck(top); d.hold(300);
    assert.equal(g.playerLevel(), top.level, `${seed}: standing on the top deck (${top.level})`);
    d.go(0, 0, true, true); for (let i = 0; i < 6; i++) d.go(0, 0); d.go(0, 0, true, true);
    let hi = 0; for (let i = 0; i < 90 && hi < top.level + DRONE_LIFT.max; i++) { d.go(0, 0, false, true); hi = Math.max(hi, g.playerLevel()); }
    assert.ok(Math.abs(hi - (top.level + DRONE_LIFT.max)) < 1e-9, `${seed}: ${DRONE_LIFT.max} levels over the canopy top (${hi})`);
    // across the deck to another of its cells, then feathered down onto it (Jump held while she sinks fast)
    const dist = (i: number) => Math.hypot(i % W - p.x, Math.floor(i / W) - .25 - p.y), far = cells.filter((i: number) => dist(i) >= 1.2).sort((a: number, b: number) => dist(a) - dist(b))[0];
    assert.ok(far != null, 'another deck cell to fly to');
    const tx = far % W, ty = Math.floor(far / W) - .25, hp0 = p.hp;
    for (let i = 0; i < 60 && Math.hypot(tx - p.x, ty - p.y) > .05; i++) { const ex = tx - p.x, ey = ty - p.y, l = Math.hypot(ex, ey); d.go(l > .05 ? ex / l * Math.min(1, l * 3) : 0, l > .05 ? ey / l * Math.min(1, l * 3) : 0, false, true); }
    assert.ok(Math.hypot(tx - p.x, ty - p.y) < .1, `${seed}: flown over the deck cell steered to (${tx},${ty} at ${p.x.toFixed(2)},${p.y.toFixed(2)} z ${g.droneLift?.z} fuel ${g.save.mech.fuel.toFixed(2)} hi ${hi})`);
    for (let i = 0; i < 400 && (g.droneLift || g.fall); i++) d.go(0, 0, false, !!g.droneLift && g.droneLift.vz < -1.5);
    d.hold(300);
    assert.equal(g.playerLevel(), top.level, `${seed}: set down on the top deck`);
    assert.ok(Math.hypot(tx - p.x, ty - p.y) < .1 && p.hp >= hp0, `${seed}: where she let go, unhurt`);
  }
});

test('a lift in a grove resumes exactly after a save', () => {
  const g = grove('TREE-DRONE-1', 'ascent', { rig: false }), d = driver(g);
  d.go(0, 0, true, true); for (let i = 0; i < 6; i++) d.go(0, 0); d.go(0, 0, true, true); for (let i = 0; i < 20; i++) d.go(.6, .3, false, true);
  assert.ok(g.droneLift && g.droneLift.vz > 0, 'climbing');
  const snap = migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(d.now())))), q = snap.session.playerRuntime.droneLift;
  assert.equal(q.area, 'dungeon'); assert.equal(q.areaId, g.areaId());
  const back: any = new Game(snap, d.now()); back.enemies = [];
  assert.deepEqual([back.droneLift?.z, back.droneLift?.vz, back.droneLift?.base, back.player.x, back.player.y, back.save.mech.fuel], [g.droneLift.z, g.droneLift.vz, g.droneLift.base, g.player.x, g.player.y, g.save.mech.fuel]);
  const db = driver(back, d.now()); for (let i = 0; i < 40; i++) { d.go(.6, .3, false, i < 20); db.go(.6, .3, false, i < 20);
    assert.equal(!!back.droneLift, !!g.droneLift); if (g.droneLift) assert.ok(Math.abs(back.droneLift.z - g.droneLift.z) < 1e-12); assert.ok(Math.abs(back.player.x - g.player.x) < 1e-12); }
});

// Tim, 2026-12-28 (his answers): "the drone and rig climbing should work in the descending groves as well"; "the rig should be able to
// climb basically everything"; "Stegosaur's Grip should basically work on any vertical surface". The deliberate bans stay.
test('a descending grove: the drone lifts and the rig climbs its wood, as in an ascent (the glider stays off)', () => {
  const down = grove('TREE-DRONE-1', 'descent');
  assert.ok(down.droneLiftAllowed() && !down.glideArea(), 'the lift flies; the glider is still off');
  const d = driver(down), l0 = down.playerLevel(); d.go(0, 0, true, true); for (let i = 0; i < 6; i++) d.go(0, 0); d.go(0, 0, true, true);
  let hi = 0; for (let i = 0; i < 90; i++) { d.go(0, 0, false, true); hi = Math.max(hi, down.playerLevel()); }
  assert.ok(Math.abs(hi - (l0 + DRONE_LIFT.max)) < 1e-9, `full lift in a descent (${hi})`);
  const faces = woodFaces(grove('TREE-RIG-3', 'descent').map, 2, 7); assert.ok(faces.length > 0);
  for (const c of [faces[0], faces[faces.length - 1]]) { const g = grove('TREE-RIG-3', 'descent'), r = climb(g, c, false); assert.ok(r.grabbed, 'grabs the wood'); assert.equal(r.level, c.elev, 'tops out on it'); }
});

test('the Grip and the rig take any face two levels or more over her (a ramp too, the drone up or not); the deliberate bans hold', () => {
  const g = grove('TREE-RIG-1'), base = 0;
  const ramp = { kind: 'ashMoss', elev: 3, slope: true, blocked: false };
  assert.ok(g.clingSurface(ramp, base), 'a ramp rising like a wall is a face');
  assert.ok(!g.clingSurface({ ...ramp, elev: 1 }, base), 'one level up is a step, not a face');
  assert.ok(g.clingSurface({ kind: 'petrifiedCage', blocked: true, elev: 0 }, base), 'a wall is a face');
  assert.ok(!g.clingSurface({ kind: 'castleWall', blocked: true, towerAir: true }, base), 'a sealed tower\'s air never');
  assert.ok(!g.clingSurface({ kind: 'pentWall', blocked: true, pentagon: 'roof' }, base), 'a Pentagon tile that is not its outer face never');
  assert.ok(!g.clingSurface({ kind: 'lava', blocked: false, elev: 9 }, base), 'lethal ground never');
  assert.ok(!g.clingSurface({ kind: 'deepWater', blocked: true, elev: 0 }, base), 'water is no face');
  // the plain Grip, not riding, the drone up: a Jump into tree wood holds it
  const h = grove('TREE-RIG-1', 'ascent', { rig: false }), c = woodFaces(h.map, 3, 7)[0], d = driver(h), p = h.player;
  assert.ok(h.droneUp());
  p.x = c.x - c.dx * .3; p.y = c.y - .25 - c.dy * .3; d.hold(150); d.hold(500, c.dx, c.dy); d.go(c.dx, c.dy, true);
  for (let i = 0; i < 20 && !h.wallCling; i++) d.go(c.dx, c.dy);
  assert.ok(h.wallCling && !h.wallCling.climb && h.wallCling.lifted, 'the Grip holds the tree, the drone beside her');
});

test('the rig\'s top-out onto a ledge resumes with its ledge after a save', () => {
  // a face whose top-out is still carrying her onto the ledge the frame after the climb (some land on it that same frame)
  let g: any = null, d: any = null, c: any = null;
  for (const f of woodFaces(grove('TREE-RIG-2').map, 3, 7)) {
    const h = grove('TREE-RIG-2'), e = driver(h), p = h.player; p.x = f.x - f.dx * .3; p.y = f.y - .25 - f.dy * .3; e.hold(150); e.hold(500, f.dx, f.dy); e.go(f.dx, f.dy, true);
    for (let i = 0; i < 600 && h.wallCling; i++) e.go(0, -1);
    if (h.wallKick && Number.isInteger(h.wallKick.top) && e.now() < h.jumpUntil) { g = h; d = e; c = f; break; }
  }
  assert.ok(g, 'over the top: carried onto the ledge');
  const snap = migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(d.now()))));
  assert.equal(snap.session.playerRuntime.wallKick.top, g.wallKick.top);
  const back: any = new Game(snap, d.now()); back.enemies = [];
  assert.deepEqual([back.wallKick?.top, back.wallKick?.firm, back.player.x, back.player.y], [g.wallKick.top, g.wallKick.firm, g.player.x, g.player.y]);
  const db = driver(back, d.now()); for (let i = 0; i < 60; i++) { d.go(); db.go(); }
  assert.deepEqual([back.playerLevel(), back.player.x, back.player.y], [g.playerLevel(), g.player.x, g.player.y]);
  assert.equal(g.playerLevel(), c.elev, 'on the ledge');
  assert.ok(STRIDER_RIG.wallClimb.topIn > 0 && STRIDER_RIG.wallClimb.withDrone === true);
});

test('the rig never tops out onto a crown but from its last step: it holds there and slides down unhurt (GREAT_CROWN)', () => {
  const g = grove('TREE-RIG-1'), m = g.map, d = driver(g), p = g.player;
  let T: any = null; for (const t of m.tiles) if (t.kind === 'canopyTrunk' && (!T || t.elev > T.elev)) T = t;
  const E = T.elev, dir = [[0, 1], [0, -1], [1, 0], [-1, 0]].find(([dx, dy]) => m.tiles[(T.y + dy) * W + T.x + dx]?.kind !== 'canopyTrunk')!;
  // a ledge three levels under the crown beside it (laid for the test): her last ground is not the crown's last step
  for (let k = 1; k <= 3; k++) for (let s = -1; s <= 1; s++) { const x = T.x + dir[0] * k + (dir[1] ? s : 0), y = T.y + dir[1] * k + (dir[0] ? s : 0); Object.assign(m.tiles[y * W + x], { kind: 'ashMoss', elev: E - 3, slope: false, canopy: false, skyPlatform: false, blocked: false }); }
  m.canopyDecks = []; delete g._roofDeckIndex;
  p.x = T.x + dir[0] * 1.3; p.y = T.y + dir[1] * 1.3 - .25; p.footLevel = E - 3; d.hold(300); assert.equal(g.playerLevel(), E - 3);
  d.hold(400, -dir[0], -dir[1]); d.go(-dir[0], -dir[1], true); assert.ok(g.wallCling?.climb, 'the crown\'s trunk is a face');
  const hp0 = p.hp; let hi = 0; for (let i = 0; i < 700 && g.wallCling; i++) { d.go(0, -1); hi = Math.max(hi, g.playerLevel()); }
  d.hold(1500);
  assert.ok(hi > E, 'climbed past the crown\'s height'); assert.equal(g.playerLevel(), E - 3, 'never onto the crown: back on the ledge');
  assert.ok(p.hp >= hp0 && !g.fall, 'unhurt');
});

// "Make the drone lift work in every area that has height levels": a Bonewild (dino-wilds.ts) is a crossing on world ground with real
// levels, so the drone lifts there as on the open world, and the lift resumes exactly after a save.
test('the drone lifts in a levelled crossing that is no grove (a Bonewild), and resumes exactly', () => {
  const s: any = freshSave(); s.seed = 'LEVELS-1'; const id = 'dungeon:LEVELS-1:g1:9:7:dungeon-gate';
  const h: any = dungeonHistory(s, id); h.dinoWilds = DINO_WILDS.version; h.dinoBiome = 'plain'; h.generatorVersion = 5;
  s.mech = { built: true, active: true, plate: 1000, fuel: 3, cooldown: 0, mode: 'drone', healCd: 0, rocketCd: 0 };
  const g: any = new Game(s, 0); g.rx = 9; g.ry = 7; g.loadArea('overworld', false);
  s.session.dungeonReturn = { rx: 9, ry: 7, x: 16, y: 16 }; s.session.activeDungeonId = id; g.loadArea('dungeon'); g.player.x = g.map.entry.x; g.player.y = g.map.entry.y; g.settleArrival(); g.enemies = [];
  assert.ok(g.map.dinoWilds && !g.map.groveAscent && g.levelsLift() && g.droneLiftAllowed(), 'a Bonewild lifts');
  const d = driver(g), l0 = g.playerLevel(); d.go(0, 0, true, true); for (let i = 0; i < 6; i++) d.go(0, 0); d.go(0, 0, true, true);
  for (let i = 0; i < 20; i++) d.go(0, 0, false, true);
  assert.ok(g.droneLift && g.droneLift.vz > 0 && g.playerLevel() > l0 + .5, 'rising');
  const snap = migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(d.now())))), back: any = new Game(snap, d.now()); back.enemies = [];
  assert.deepEqual([back.droneLift?.z, back.droneLift?.vz, back.player.x, back.player.y], [g.droneLift.z, g.droneLift.vz, g.player.x, g.player.y]);
  const db = driver(back, d.now()); let hi = 0; for (let i = 0; i < 90; i++) { d.go(0, 0, false, true); db.go(0, 0, false, true); hi = Math.max(hi, g.playerLevel()); assert.ok(Math.abs(back.playerLevel() - g.playerLevel()) < 1e-12); }
  assert.ok(Math.abs(hi - (l0 + DRONE_LIFT.max)) < 1e-9, `its full lift (${l0} -> ${hi})`);
});
