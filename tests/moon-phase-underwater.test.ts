// SEA_WEAPONS (Tim, 2026-12-21: "yes to all"): the Moon Phase swings on a dive below the surface (map.underwater) too: taps,
// holds and charged moves, as on land. Its gate (game.ts moonbeamBlocked) took the weapon arts' frame gate, which is shut
// underwater. Its steps and dashes below move through canStand and the guarded combat step (the seabed's own footing), so no
// move carries the diver into the rock walls or out of the cave. A real dive from a real buoy: rig and Lens, and the
// submersible (the robot's sea form) going under. The Greatbow and the Architect's Compass stay off below.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateRegion } from '../src/world.ts';
import { applyLandscape, biomeFor } from '../src/landscape.ts';
import { Game, footprintOpen, footprintHazard } from '../src/game.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { diveSite, grantLens, buyRig } from '../src/diving.ts';
import { buySkiff, forgeSubmersible, fitSubmersible } from '../src/boats.ts';
import { grantTidemantle } from '../src/water-traversal.ts';
import { moonbeamItem } from '../src/moonbeam-find.ts';
import { MOONBEAM_GIFT } from '../src/items.ts';
import { greatbowItem } from '../src/greatbow-find.ts';
import { compassItem } from '../src/architects-compass-find.ts';
import { createCombatant } from '../src/combat.ts';

const SEED = 'LANDTEST', DT = 1 / 60;
let found: any = null;
function diveSection() {
  if (found) return found;
  for (let r = 2; r <= 30; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    if (Math.max(Math.abs(x), Math.abs(y)) !== r || biomeFor(SEED, x, y) !== 'sea') continue;
    const m = generateRegion(SEED, x, y); applyLandscape(m, SEED, x, y, {}); const site = diveSite(m, SEED, x, y); if (site) return (found = { rx: x, ry: y, site });
  }
  throw new Error('no dive site');
}
const input = (press: string | null, held: string | null, mx = 0, my = 0) => { let used = false; return { state: { x: mx, y: my }, consume: (k: string) => k === press && !used && (used = true), held: (k: string) => k === held }; };
function dive({ sub = false, robot = false } = {}) {
  const s: any = Object.assign(freshSave(), { seed: SEED }); s.level = 30; s.closeView = false; grantTidemantle(s, 'test'); s.currency = 999; s.materials.cinderIron = 9; s.perception.aperture = 3255;
  buySkiff(s, { rx: 0, ry: 0, x: 1, y: 1 });
  if (robot) { s.mech = { built: true, active: true, empowered: false, plate: 50 }; s.boat.aboard = true; s.boat.mechSub = true; s.boat.mechSubFrom = { rx: 0, ry: 0, x: 1, y: 1 }; s.worldBeasts = { voidWalker: { slain: 1 } }; s.farArray = { listeners: 1 }; }
  else if (sub) { s.worldBeasts = { voidWalker: { slain: 1 } }; s.farArray = { listeners: 1 }; s.boat.aboard = true; forgeSubmersible(s); fitSubmersible(s); }
  else { buyRig(s); grantLens(s, 'test'); }
  const { rx, ry } = diveSection(), g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld');
  const buoy = g.map.objects.find((o: any) => o.kind === 'diveSite'); s.boat.aboard = true; g.player.x = buoy.x; g.player.y = buoy.y - .2;
  const r = g.diveAction(buoy); assert.equal(r.ok, true, r.message); assert.ok(g.area === 'dungeon' && g.map.underwater, 'below the surface');
  g.enemies = []; g.paused = false; s.session.paused = false; s.maxHp = 1000; g.player.hp = 1000;
  s.equipment.primary = { ...moonbeamItem(s), id: MOONBEAM_GIFT.id, power: 60 }; s.activeWeaponSlot = 'primary'; g.player.attackReadyAt = 0;
  const clock = { t: 90000 }; const step = (press: string | null = null, held: string | null = null, mx = 0, my = 0) => { g.player.invulnerableUntil = clock.t + 1e6; s.session.breath = 20; g.update(DT, input(press, held, mx, my), clock.t); clock.t += DT * 1000; };
  for (let i = 0; i < 10; i++) step();
  return { s, g, step, clock };
}
const W = (g: any) => g.map.width;
const stands = (g: any, x = g.player.x, y = g.player.y) => footprintOpen(g.map, W(g), x, y) && !footprintHazard(g.map, W(g), x, y);
// The move a held charge let go into (its drawn record: light = the step, medium = the dash, auger/full = the full moves), read
// from the release frames: a dash stopped by the rock at once is over within the frame it began.
const letGo = (g: any, frame: () => void) => { const before = g.player.attackVisual; for (let q = 0; q < 6; q++) { frame(); const v = g.player.attackVisual; if (v && v !== before && v.weaponKind === 'moonbeam' && v.moonbeamMove !== 'charge') return v.moonbeamMove; } return null; };
const foeAt = (g: any, x: number, y: number) => Object.assign(createCombatant('ashling', x, y), { id: `foe-${x}-${y}`, hp: 1e6, maxHp: 1e6, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] });

test('on a dive the Moon Phase taps: the swing is drawn and lands on a foe beside the diver', () => {
  for (const [name, o] of [['rig', {}], ['submersible', { sub: true }], ['robot', { robot: true }]] as const) {
    const { g, step, s } = dive(o);
    if (name === 'robot') assert.ok(s.boat.mechSub && s.mech.active, 'the robot went under as a submersible');
    assert.equal(g.moonbeamBlocked(), false, `${name}: a dive does not shut the Moon Phase`);
    const foe = foeAt(g, g.player.x, g.player.y - 1.2); g.enemies = [foe]; g.save.lastAim = { x: 0, y: -1 };
    step('attack', 'attack'); step();
    assert.equal(g.player.attackVisual?.weaponKind, 'moonbeam'); assert.equal(g.player.attackVisual?.moonbeamMove, 'slash1');
    for (let i = 0; i < 40; i++) step();
    assert.ok(foe.hp < foe.maxHp, 'the cut struck'); assert.ok(g.map.underwater && stands(g), 'still below, on open seabed');
  }
});

test('on a dive every held charge lets go into its move, aimed every way from every open tile near a wall: the diver never ends in rock or out of the cave', () => {
  const { g, step } = dive();
  const w = W(g), tiles = g.map.tiles;
  // Open tiles with rock beside them: the hardest places to start a dash from.
  const starts = tiles.filter((t: any) => !t.blocked && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tiles[(t.y + dy) * w + t.x + dx]?.blocked) && stands(g, t.x, t.y - .2));
  assert.ok(starts.length > 20, 'a cave with walls');
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [.7071, .7071], [-.7071, .7071], [.7071, -.7071], [-.7071, -.7071]];
  let moves = 0, moved = 0; const bad: string[] = [], modes = new Set<string>();
  for (const [ms, n] of [[400, 6], [900, 6], [1500, 4]] as const) for (let i = 0; i < n; i++) {
    const t = starts[(i * 7 + ms) % starts.length]; const [dx, dy] = dirs[(i + ms) % dirs.length];
    Object.assign(g.player, { x: t.x, y: t.y - .2 }); g.save.lastAim = { x: dx, y: dy }; g.player.attackReadyAt = 0; g.moonbeam = null; g.enemies = [];
    for (let k = 0; k < 30; k++) step(); g.player.attackReadyAt = 0;
    const x0 = g.player.x, y0 = g.player.y;
    step('attack', 'attack', dx, dy); for (let q = 0; q < ms; q += DT * 1000) step(null, 'attack', dx, dy);
    const mode = letGo(g, () => step(null, null, dx, dy));
    for (let q = 0; q < 100; q++) { step(); if (!stands(g)) { bad.push(`${ms} ms (${mode}) from ${t.x},${t.y} toward ${dx},${dy}: in rock at ${g.player.x.toFixed(2)},${g.player.y.toFixed(2)}`); break; } }
    if (mode) { moves++; modes.add(mode); } if (Math.hypot(g.player.x - x0, g.player.y - y0) > .2) moved++;
    if (g.area !== 'dungeon' || !g.map.underwater) bad.push(`${ms} ms: left the dive`);
  }
  assert.deepEqual(bad, [], 'no move ends in the rock'); assert.ok(moves >= 14, `charged moves let go below: ${moves}`); assert.ok(modes.has('light') && modes.has('medium') && modes.size >= 3, [...modes].join());
  assert.ok(moved > 0, 'some moves carried the diver along the seabed');
});

test('a dash at a wall below stops at the rock face; the diver stays on open seabed', () => {
  const { g, step } = dive();
  const w = W(g), tiles = g.map.tiles;
  const t = tiles.find((t: any) => !t.blocked && tiles[t.y * w + t.x + 1]?.blocked && tiles[t.y * w + t.x - 1] && !tiles[t.y * w + t.x - 1].blocked && stands(g, t.x - .5, t.y - .2));
  assert.ok(t, 'an open tile with rock east of it');
  Object.assign(g.player, { x: t.x - .5, y: t.y - .2 }); g.save.lastAim = { x: 1, y: 0 }; for (let k = 0; k < 10; k++) step(); g.player.attackReadyAt = 0;
  step('attack', 'attack', 1, 0); for (let q = 0; q < 900; q += DT * 1000) step(null, 'attack', 1, 0);
  const mode = letGo(g, () => step(null, null, 1, 0));
  assert.equal(mode, 'medium', 'the dash');
  for (let q = 0; q < 100; q++) { step(); assert.ok(stands(g), `frame ${q}: on open seabed at ${g.player.x},${g.player.y}`); }
  assert.ok(g.player.x + .76 <= t.x + 1 + 1e-6, 'stopped at the rock face');
});

test('below, the Greatbow and the Architect\'s Compass stay off, and the Moon Phase keeps the rest of its gate', () => {
  const { g, s } = dive();
  s.equipment.primary = { ...greatbowItem(s, false), power: 10 }; assert.equal(g.greatbowBlocked(), true, 'the Greatbow below');
  s.equipment.primary = { ...compassItem(s, false), power: 10 }; assert.equal(g.compassBlocked(), true, 'the Compass below');
  assert.equal(g.artBlocked(), true, 'weapon arts stay off below');
  s.equipment.primary = { ...moonbeamItem(s), id: MOONBEAM_GIFT.id, power: 60 };
  g.glide = { t: 0 }; assert.equal(g.moonbeamBlocked(), true, 'gliding'); g.glide = null;
  s.activeWeaponSlot = 'secondary'; assert.equal(g.moonbeamBlocked(), true, 'the tool out'); s.activeWeaponSlot = 'primary';
  assert.equal(g.moonbeamBlocked(), false);
});

test('a dash below saved mid-move resumes exactly: the reloaded dive carries on to the same place in the same state', () => {
  const { g, step, clock } = dive();
  const w = W(g), tiles = g.map.tiles, t = tiles.find((t: any) => !t.blocked && [1, 2, 3, 4].every((k) => tiles[t.y * w + t.x + k] && !tiles[t.y * w + t.x + k].blocked) && stands(g, t.x, t.y - .2));
  assert.ok(t, 'an open run east'); Object.assign(g.player, { x: t.x, y: t.y - .2 }); g.save.lastAim = { x: 1, y: 0 }; for (let k = 0; k < 10; k++) step(); g.player.attackReadyAt = 0;
  step('attack', 'attack', 1, 0); for (let q = 0; q < 900; q += DT * 1000) step(null, 'attack', 1, 0);
  step(null, null, 1, 0); step();
  assert.equal(g.moonbeam?.action?.mode, 'dash', 'mid-dash');
  const copy = g.exportSnapshot(clock.t), back: any = new Game(migrateSave(structuredClone(copy)), clock.t);
  assert.ok(back.area === 'dungeon' && back.map.underwater, 'the reload is below');
  assert.deepEqual([back.player.x, back.player.y], [g.player.x, g.player.y]); assert.equal(back.moonbeam?.action?.mode, 'dash', 'the dash resumes');
  back.paused = false; back.save.session.paused = false;
  for (let i = 0; i < 40; i++) { const now = clock.t; for (const q of [g, back]) { q.player.invulnerableUntil = now + 1e6; q.save.session.breath = 20; q.update(DT, input(null, null), now); } clock.t += DT * 1000; }
  assert.deepEqual([back.player.x, back.player.y], [g.player.x, g.player.y], 'the same place'); assert.equal(back.moonbeam?.action?.mode ?? null, g.moonbeam?.action?.mode ?? null);
  assert.ok(stands(back), 'on open seabed');
});
