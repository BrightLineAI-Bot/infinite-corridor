// SEA_WEAPONS (Tim, 2026-12-21, after r1356 let the Moon Phase swing aboard: "yes to all"): the Greatbow and the Architect's
// Compass work aboard too (the robot at sea, the power armour at sea, a plain skiff), the same as on land. Their gates
// (game.ts greatbowBlocked, compassBlocked) took the Moon Phase's gate with the boat left in (moonbeamBlocked(now, false)), so
// no tap, hold or release began afloat. Nothing they do moves the hull: it stays on the water, aboard. Weapon arts stay off.
// A synthetic journey only: the robot empowered, put to sea through the real voyage, as tests/moon-phase-afloat.test.ts does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { BOAT, aboard, submersible, ensureBoatState } from '../src/boats.ts';
import { greatbowItem } from '../src/greatbow-find.ts';
import { compassItem } from '../src/architects-compass-find.ts';
import { createCombatant } from '../src/combat.ts';

const DT = 1 / 60;
const input = (press: string | null, held: string | null) => { let used = false; return { state: { x: 0, y: 0 }, consume: (k: string) => k === press && !used && (used = true), held: (k: string) => k === held }; };
function atSea(weapon: 'bow' | 'compass', mode: 'robot' | 'armour' | 'skiff') {
  const s: any = freshSave(); s.seed = 'SEA-WEAPONS'; s.level = 30; s.closeView = false; s.perception.aperture = 3255; s.farArray = { listeners: 3, gate: 3 };
  s.consumables.submersible = 1; s.materials.cinderIron = 50; s.capabilities = { ...(s.capabilities || {}), swim: false };
  s.boat = { owned: true, hull: BOAT.maxHull, aboard: false, home: { rx: 0, ry: 0, x: 5, y: 5 }, moored: { rx: 0, ry: 0, x: 5, y: 5 } }; ensureBoatState(s);
  const g: any = new Game(s, 0); g.rx = 3; g.ry = 3; g.loadArea('overworld'); g.enemies = []; g.paused = false; s.session.paused = false;
  g.map.tiles = g.map.tiles.map((t: any) => ({ ...t, kind: t.x < 14 ? 'ash' : 'ocean', blocked: false, structure: null, buildingId: null, environment: null, elev: 0, slope: false }));
  g.map.objects = g.map.objects.filter((o: any) => o.kind === 'skiff'); Object.assign(g.player, { x: 12, y: 16, hp: 1000 }); s.maxHp = 1000;
  const clock = { t: 1000 }; const step = (press: string | null = null, held: string | null = null) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, input(press, held), clock.t); clock.t += DT * 1000; };
  if (mode !== 'skiff') { assert.equal(g.useConsumable('submersible', 0), true, g.message); assert.ok(g.mechUp()); for (let i = 0; i < 240 && !(aboard(s) && g.player.x > 17); i++) { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, { state: { x: 1, y: 0 }, consume: () => false, held: () => false }, clock.t); clock.t += DT * 1000; } }
  else { s.boat.aboard = true; s.boat.moored = null; g.player.x = 20; }
  for (let i = 0, still = 0; i < 600 && still < 20; i++) { const x = g.player.x, y = g.player.y; step(); still = Math.hypot(g.player.x - x, g.player.y - y) < 1e-9 ? still + 1 : 0; } // the hull's momentum coasts out
  assert.ok(aboard(s), `at sea: ${g.message}`);
  if (mode !== 'skiff') assert.ok(submersible(s) && s.boat.mechSub, 'the robot at sea');
  if (mode === 'armour') { assert.equal(g.useConsumable('submersible', 0), true, g.message); assert.equal(s.mech.empowered, true, 'the power armour at sea'); assert.ok(aboard(s) && s.boat.mechSub); }
  s.equipment.primary = { ...(weapon === 'bow' ? greatbowItem(s, false) : compassItem(s, false)), power: 60, tier: 'rare' }; s.activeWeaponSlot = 'primary'; g.player.attackReadyAt = 0; s.lastAim = { x: 1, y: 0 };
  const foe = Object.assign(createCombatant('ashling', g.player.x + 3, g.player.y), { id: 'foe-sea', hp: 1e6, maxHp: 1e6, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] });
  g.enemies = [foe];
  return { s, g, step, foe };
}
const hullOnWater = (g: any) => g.map.tiles.find((t: any) => t.x === Math.floor(g.player.x + .5) && t.y === Math.floor(g.player.y + .7))?.kind === 'ocean';

for (const mode of ['robot', 'armour', 'skiff'] as const) {
  test(`${mode} at sea: the Greatbow looses a tap, a held draw and its release; the hull stays on the water`, () => {
    const { s, g, step, foe } = atSea('bow', mode);
    assert.equal(g.greatbowBlocked(), false, 'aboard does not shut the Greatbow'); assert.equal(g.artBlocked(), true, 'weapon arts stay shut aboard');
    const x0 = g.player.x, y0 = g.player.y;
    step('attack', 'attack'); step();
    assert.equal(g.player.attackVisual?.weaponKind, 'greatbow', 'the tap looses a volley');
    for (let i = 0; i < 90; i++) step();
    assert.ok(foe.hp < foe.maxHp, 'the volley struck the foe off the bow');
    const hurt = foe.maxHp - foe.hp; g.player.attackReadyAt = 0; if (g.greatbow) g.greatbow.ready = 0;
    step('attack', 'attack'); for (let i = 0; i < 50; i++) step(null, 'attack');
    assert.ok(g.greatbow?.hold, 'a held press draws'); step();
    for (let i = 0; i < 120; i++) step();
    assert.ok(foe.maxHp - foe.hp > hurt, 'the drawn shot struck too');
    assert.ok(aboard(s) && hullOnWater(g), 'still aboard, on the water'); assert.ok(Math.hypot(g.player.x - x0, g.player.y - y0) < 1e-6, 'the bow never moves the hull');
  });

  test(`${mode} at sea: the Architect's Compass's tap erupts under the foe and its hold releases; no block stands on the water`, () => {
    const { s, g, step, foe } = atSea('compass', mode);
    assert.equal(g.compassBlocked(), false, 'aboard does not shut the Compass'); assert.equal(g.artBlocked(), true, 'weapon arts stay shut aboard');
    const x0 = g.player.x, y0 = g.player.y;
    step('attack', 'attack'); step();
    assert.equal(g.player.attackVisual?.weaponKind, 'architects-compass', 'the tap raises');
    for (let i = 0; i < 40; i++) step();
    assert.ok(foe.hp < foe.maxHp, 'the eruption struck the foe in the water');
    assert.equal(g.compass.blocks.filter((b: any) => b.on).length, 0, 'stone never stands on the sea');
    const hurt = foe.maxHp - foe.hp; g.player.attackReadyAt = 0; g.compass.ready = 0;
    step('attack', 'attack'); for (let i = 0; i < 70; i++) step(null, 'attack');
    assert.ok(g.compass?.hold, 'a held press gathers'); step();
    for (let i = 0; i < 90; i++) step();
    assert.ok(foe.maxHp - foe.hp > hurt, 'the release struck too');
    assert.equal(g.compass.spires.filter((b: any) => b.on).length, 0, 'no spire on the sea'); assert.ok(!(g.compass.stand?.on), 'never stood up on stone');
    assert.ok(aboard(s) && hullOnWater(g), 'still aboard, on the water'); assert.ok(Math.hypot(g.player.x - x0, g.player.y - y0) < 1e-6, 'the compass never moves the hull');
  });
}

test('the rest of the gate holds: a glide and the tool slot still shut the Greatbow and the Compass aboard', () => {
  const { g, s } = atSea('bow', 'skiff');
  g.glide = { t: 0 }; assert.equal(g.greatbowBlocked(), true, 'gliding'); assert.equal(g.compassBlocked(), true, 'gliding'); g.glide = null;
  s.activeWeaponSlot = 'secondary'; assert.equal(g.greatbowBlocked(), true, 'the tool out'); s.activeWeaponSlot = 'primary';
  assert.equal(g.greatbowBlocked(), false); assert.equal(g.compassBlocked(), false);
});
