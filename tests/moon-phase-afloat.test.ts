// MOON_AFLOAT (Tim, 2026-12-21, live r1349): "I can't swing it while I'm on the water. I'm in the robot and it's not working."
// The robot at sea is a submersible skiff (boats.ts mechSub: aboard), and the Moon Phase's gate (game.ts moonbeamBlocked) took the
// weapon arts' frame gate, which is shut aboard: no tap, hold or charge began there, while an ordinary weapon swung. A synthetic
// journey only: the robot empowered, put to sea through the real voyage, the Moon Phase in hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { BOAT, aboard, submersible, ensureBoatState } from '../src/boats.ts';
import { moonbeamItem } from '../src/moonbeam-find.ts';
import { MOONBEAM_GIFT } from '../src/items.ts';
import { createCombatant } from '../src/combat.ts';

const DT = 1 / 60;
const input = (press: string | null, held: string | null, mx = 0, my = 0) => { let used = false; return { state: { x: mx, y: my }, consume: (k: string) => k === press && !used && (used = true), held: (k: string) => k === held }; };
function atSea({ robot = true } = {}) {
  const s: any = freshSave(); s.seed = 'MOON-AFLOAT'; s.level = 30; s.closeView = false; s.perception.aperture = 3255; s.farArray = { listeners: 3, gate: 3 };
  s.consumables.submersible = 1; s.materials.cinderIron = 50; s.capabilities = { ...(s.capabilities || {}), swim: false };
  s.boat = { owned: true, hull: BOAT.maxHull, aboard: false, home: { rx: 0, ry: 0, x: 5, y: 5 }, moored: { rx: 0, ry: 0, x: 5, y: 5 } }; ensureBoatState(s);
  const g: any = new Game(s, 0); g.rx = 3; g.ry = 3; g.loadArea('overworld'); g.enemies = []; g.paused = false; s.session.paused = false;
  g.map.tiles = g.map.tiles.map((t: any) => ({ ...t, kind: t.x < 14 ? 'ash' : 'ocean', blocked: false, structure: null, buildingId: null, environment: null, elev: 0, slope: false }));
  g.map.objects = g.map.objects.filter((o: any) => o.kind === 'skiff'); Object.assign(g.player, { x: 12, y: 16, hp: 1000 }); s.maxHp = 1000;
  const clock = { t: 1000 }; const step = (press: string | null = null, held: string | null = null, mx = 0, my = 0) => { g.player.invulnerableUntil = clock.t + 1e6; g.update(DT, input(press, held, mx, my), clock.t); clock.t += DT * 1000; };
  if (robot) { assert.equal(g.useConsumable('submersible', 0), true, g.message); assert.ok(g.mechUp()); }
  else { s.boat.aboard = true; s.boat.moored = null; g.player.x = 20; }
  if (robot) for (let i = 0; i < 240 && !(aboard(s) && g.player.x > 17); i++) step(null, null, 1, 0);
  for (let i = 0; i < 30; i++) step();
  assert.ok(aboard(s), `at sea: ${g.message}`); if (robot) { assert.ok(submersible(s) && s.boat.mechSub); assert.equal(g.useConsumable('submersible', 0), true, g.message); assert.equal(s.mech.empowered, true, 'the power armor at sea'); assert.ok(aboard(s) && s.boat.mechSub); }
  s.equipment.primary = { ...moonbeamItem(s), id: MOONBEAM_GIFT.id, power: 60 }; s.activeWeaponSlot = 'primary'; g.player.attackReadyAt = 0; s.lastAim = { x: 1, y: 0 };
  const foe = Object.assign(createCombatant('ashling', g.player.x + 1.3, g.player.y), { id: 'foe-afloat', hp: 1e6, maxHp: 1e6, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [] });
  g.enemies = [foe];
  return { s, g, clock, step, foe };
}

test('in the robot at sea the Moon Phase taps: the swing is drawn and lands', () => {
  const { s, g, step, foe } = atSea();
  assert.equal(g.moonbeamBlocked(), false, 'the robot at sea does not shut the Moon Phase');
  step('attack', 'attack'); step();
  assert.equal(g.player.attackVisual?.weaponKind, 'moonbeam'); assert.equal(g.player.attackVisual?.moonbeamMove, 'slash1');
  for (let i = 0; i < 40; i++) step();
  assert.ok(foe.hp < foe.maxHp, 'the cut struck the foe beside the hull'); assert.ok(aboard(s) && s.boat.mechSub, 'still the robot at sea');
});

test('in the robot at sea a held press charges and lets go into its charged move; the hull stays on the water', () => {
  for (const [ms, modes] of [[400, ['step']], [900, ['dash']], [1500, ['spin', 'flourish', 'dash']]] as const) {
    const { s, g, step } = atSea();
    step('attack', 'attack'); for (let t = 0; t < ms; t += DT * 1000) step(null, 'attack');
    assert.ok(g.moonbeam?.hold, `${ms} ms: the charge is held`);
    let mode = null; for (let i = 0; i < 6 && !mode; i++) { step(); mode = g.moonbeam?.action?.mode || null; }
    assert.ok(mode, `${ms} ms: the charge was let go into a move`);
    for (let i = 0; i < 90; i++) step();
    const tile = g.map.tiles.find((t: any) => t.x === Math.floor(g.player.x + .5) && t.y === Math.floor(g.player.y + .7));
    assert.equal(tile?.kind, 'ocean', `${ms} ms (${mode}): the hull is still on the water`); assert.ok(aboard(s));
  }
});

test('in a plain skiff the Moon Phase swings too, as every other weapon does; weapon arts stay off aboard', () => {
  const { g, step } = atSea({ robot: false });
  assert.equal(g.moonbeamBlocked(), false); assert.equal(g.artBlocked(), true, 'arts are still shut aboard');
  step('attack', 'attack'); step(); assert.equal(g.player.attackVisual?.weaponKind, 'moonbeam');
});

test('the Moon Phase keeps the rest of its gate: a glide still shuts it (a dive below no longer does: tests/moon-phase-underwater.test.ts)', () => {
  const { g } = atSea();
  g.glide = { t: 0 }; assert.equal(g.moonbeamBlocked(), true, 'gliding'); g.glide = null;
  g.map.underwater = true; assert.equal(g.moonbeamBlocked(), false, 'underwater (SEA_WEAPONS)'); assert.equal(g.artBlocked(), true, 'weapon arts stay off below'); g.map.underwater = false;
  assert.equal(g.moonbeamBlocked(), false);
});
