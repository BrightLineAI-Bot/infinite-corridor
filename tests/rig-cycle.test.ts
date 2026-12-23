// Tim, 2026-12-23 (on r1392): "something going on with my robot or my power suit. It's not showing... I don't know where my drone
// is... I should cycle through: robot, power suit, drone, unequipped... if you have the [Strider] Rig equipped, it should function
// similarly to the robot... I should just be able to keep using it. And it'll just keep running... if it needs repairing or
// rebuilt, it'll do the auto build thing". The Robot slot goes round the frame (vehicle-gates.ts FRAME_CYCLE, game.ts
// cycleFrame); a door entered from the skiff no longer leaves the save aboard inside (boats.ts leaveSkiffAtDoor: the root cause
// of the robot not coming up); the Strider Rig stays on, climbs back on and re-forges like the robot (strider-rig.ts STRIDER_RIG.plate).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { ensureSlots, setSlot } from '../src/spell-slots.ts';
import { FRAME_CYCLE, frameState, frameCycleAfter, MECH_POWER } from '../src/vehicle-gates.ts';
import { ensureBoatState, reboardAtDoor, leaveSkiffAtDoor } from '../src/boats.ts';
import { STRIDER_RIG, striderAbsorb, ensureStriderRig } from '../src/strider-rig.ts';

const once = (action: string) => { let used = false; return { state: { x: 0, y: 0 }, consume: (k: string) => k === action && !used && (used = true), held: () => false }; };
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const reload = (g: any, t: number) => { g.snapshotArea(false); return new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t) as any; };

function frameGame({ iron = 10, gate = 5, seed = 'RIG-CYCLE' } = {}) {
  const s: any = freshSave(); s.seed = seed; s.perception.aperture = 3255; s.farArray = { listeners: 10, gate }; s.consumables.submersible = 1; s.materials = { ...(s.materials || {}), cinderIron: iron };
  const g: any = new Game(s, 0); g.rx = 3; g.ry = 3; g.loadArea('overworld'); g.enemies = []; ensureSlots(s); assert.equal(setSlot(s, 'd', 'robot').ok, true);
  return { s, g };
}
const round = (g: any, n: number, t0 = 1000) => { const out: string[] = []; for (let i = 0; i < n; i++) { g.update(.05, once('utility'), t0 + i * 100); out.push(frameState(g.save)); } return out; };

test('the round: robot, power suit, drone, unequipped, and round again; a form that cannot come out is skipped and said', () => {
  assert.deepEqual([...FRAME_CYCLE.order], ['robot', 'suit', 'drone', 'off']);
  assert.deepEqual(frameCycleAfter('off'), ['robot', 'suit', 'drone']); assert.deepEqual(frameCycleAfter('robot'), ['suit', 'drone', 'off']);
  assert.deepEqual(frameCycleAfter('suit'), ['drone', 'off']); assert.deepEqual(frameCycleAfter('drone'), ['off']);
  { const { g } = frameGame(); assert.deepEqual(round(g, 5), ['robot', 'suit', 'drone', 'off', 'robot'], 'all four'); }
  { const { g, s } = frameGame({ iron: 0 }); assert.deepEqual(round(g, 4), ['robot', 'drone', 'off', 'robot'], 'no cinder iron: no suit'); }
  { const { g } = frameGame({ iron: 0 }); round(g, 2); assert.match(g.message, /cinder iron/, `the skip says why: ${g.message}`); assert.equal(g.droneUp(), true); assert.equal(g.mechUp(), false, 'one form at a time'); }
  { const { g } = frameGame({ gate: 3 }); assert.deepEqual(round(g, 4), ['robot', 'suit', 'off', 'robot'], 'before the fourth Gate: no drone'); }
  { const { g } = frameGame({ iron: 0, gate: 3 }); assert.deepEqual(round(g, 3), ['robot', 'off', 'robot'], 'the robot alone'); }
  { const { g, s } = frameGame(); s.mech = { built: true, active: false, plate: 60, fuel: 1, cooldown: 9 }; assert.deepEqual(round(g, 1), ['drone'], 'the robot still knitting: past it to the drone'); assert.match(g.message, /knitting/); }
  { const { g, s } = frameGame(); const iron = s.materials.cinderIron; round(g, 2); assert.equal(s.materials.cinderIron, iron - MECH_POWER.burn, 'the suit burns its iron'); assert.equal(g.mechUp(), true); }
  { const { g, s } = frameGame(); round(g, 3); g.droneLift = { z: 2 }; g.update(.05, once('utility'), 5000); assert.equal(frameState(s), 'drone', 'carried by the drone: no change'); assert.match(g.message, /carrying you/); g.droneLift = null; }
  // a slot set to Drone still calls the drone alone
  { const { g, s } = frameGame(); setSlot(s, 'd', 'drone'); g.update(.05, once('utility'), 1000); assert.equal(frameState(s), 'drone'); }
});

function doorGame() {
  const s: any = freshSave(); s.seed = 'RIG-CYCLE'; s.perception.aperture = 3255; s.farArray = { listeners: 10, gate: 5 }; s.consumables.submersible = 3; s.materials = { ...(s.materials || {}), cinderIron: 10 };
  const g: any = new Game(s, 0); let door: any = null;
  for (let r = 1; r < 5 && !door; r++) for (let rx = -r; rx <= r && !door; rx++) for (const ry of [-r, r]) { g.rx = rx; g.ry = ry; g.loadArea('overworld'); door = g.map.objects.find((q: any) => q.kind === 'dungeon' && q.actions?.includes('enter')); if (door) break; }
  assert.ok(door, 'a dungeon door near the Refuge'); g.enemies = []; ensureSlots(s); setSlot(s, 'd', 'robot');
  s.boat = { owned: true, hull: 60, aboard: true, moored: null, home: { rx: 0, ry: 0, x: 16, y: 16 }, sub: true, subHull: 40 }; ensureBoatState(s);
  Object.assign(g.player, { x: door.x, y: door.y, hp: g.player.maxHp }); return { s, g, door };
}

test('the root cause: a door entered from the skiff left the save aboard inside, so the robot never came up; now the skiff ties up at the door', () => {
  const { s, g, door } = doorGame(), at = { rx: g.rx, ry: g.ry, x: g.player.x, y: g.player.y };
  const r = g.interact('enter', door.id); assert.equal(r.ok, true, r.message); assert.equal(g.area, 'dungeon'); assert.equal(!!g.map.underwater, false);
  assert.equal(s.boat.aboard, false, 'ashore inside the dungeon (main kept the save aboard here)');
  assert.deepEqual([s.boat.moored.rx, s.boat.moored.ry], [at.rx, at.ry], 'the skiff is tied up at the door'); assert.ok(s.boat.doorMoor);
  const subs = s.consumables.submersible;
  g.update(.05, once('utility'), 1000); assert.equal(g.mechUp(), true, `the Robot button calls the robot (main: "${'The submersible is already whole.'}"): ${g.message}`);
  assert.equal(s.consumables.submersible, subs - 1, 'one frame built into the robot, none fitted to a skiff'); assert.equal(s.boat.subHull, 40);
  g.update(.05, once('utility'), 1100); assert.equal(frameState(s), 'suit', 'the power suit shows inside');
  // a save made inside before the fix (stale aboard) is put right on load
  s.boat.aboard = true; s.boat.moored = null; delete s.boat.doorMoor; const back = reload(g, 2000); assert.equal(back.area, 'dungeon'); assert.equal(back.save.boat.aboard, false, 'repaired on load'); assert.equal(back.mechUp(), true, 'the suit is up after the reload'); assert.equal(frameState(back.save), 'suit');
  assert.equal(back.save.boat.moored.rx, at.rx);
});

test('leaving by the same door puts her back aboard where the skiff is tied; anywhere else it stays moored', () => {
  const s: any = freshSave(); s.boat = { owned: true, hull: 60, aboard: true, moored: null }; ensureBoatState(s);
  const m = leaveSkiffAtDoor(s, { rx: 2, ry: -1, x: 9.21, y: 25.43 }); assert.deepEqual(m, { rx: 2, ry: -1, x: 9, y: 26 }); assert.equal(s.boat.aboard, false); assert.deepEqual(s.boat.doorMoor, m);
  assert.equal(reboardAtDoor(s, 2, -1, 9.21, 25.43), true); assert.equal(s.boat.aboard, true); assert.equal(s.boat.moored, null); assert.equal(s.boat.doorMoor, undefined);
  leaveSkiffAtDoor(s, { rx: 2, ry: -1, x: 9.21, y: 25.43 }); assert.equal(reboardAtDoor(s, 2, -1, 14, 25), false, 'too far from it'); assert.equal(s.boat.aboard, false); assert.deepEqual(s.boat.moored, m, 'still moored there'); assert.equal(s.boat.doorMoor, undefined);
  // the robot's own voyage keeps its skiff where it was moored, and the robot stays up
  const r: any = freshSave(); r.boat = { owned: true, hull: 60, aboard: true, mechSub: true, mechSubFrom: { rx: 1, ry: 1, x: 4, y: 4 } }; ensureBoatState(r);
  assert.deepEqual(leaveSkiffAtDoor(r, { rx: 5, ry: 5, x: 1, y: 1 }), { rx: 1, ry: 1, x: 4, y: 4 }); assert.equal(r.boat.doorMoor, undefined); assert.equal(r.boat.mechSub, false);
  // in the game: out of the door, the frame follows the land rules again
  const { g, door } = doorGame(); g.interact('enter', door.id); assert.equal(g.leaveDungeon(), true); assert.equal(g.area, 'overworld'); assert.equal(g.save.boat.doorMoor, undefined);
});

// The Strider Rig (an arena as tests/strider-rig.test.ts has it).
const DT = 1 / 50;
const tiles = () => Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false, elev: 0 }));
function arena({ foes = [] as number[][], iron = 0 } = {}) {
  const s: any = freshSave(); s.seed = 'RIG-CYCLE-ARENA'; s.level = 30; s.maxHp = 400; s.consumables.striderRig = 1; s.materials = { ...(s.materials || {}), cinderIron: iron };
  s.equipment.primary = { id: 'primary-cinder-pike', name: 'Cinder Pike', slot: 'primary', power: 30, property: 'reach', tier: 'epic', affixes: [] };
  const g: any = new Game(s, 0); g.map = { ...g.map, width: 32, height: 32, exits: {}, objects: [], enemySpawns: [], tiles: tiles() }; g.area = 'dungeon';
  Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: 400, maxHp: 400, invulnerableUntil: 1e15, stamina: 999, maxStamina: 999 }); s.maxStamina = 999; s.lastAim = { x: 1, y: 0 };
  g.enemies = foes.map(([x, y], i) => Object.assign(createCombatant('ashling', x, y), { id: `foe-${i}`, hp: 1e9, maxHp: 1e9, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro: true }));
  assert.ok(g.useConsumable(STRIDER_RIG.item, 1000), g.message); return g;
}
const steps = (g: any, now: { t: number }, n: number, input: any = idle, each: (i: number) => void = () => {}) => { for (let i = 0; i < n; i++) { each(i); now.t += DT * 1000; g.update(DT, input, now.t); } };
const lost = (g: any) => g.enemies.reduce((n: number, e: any) => n + (e.maxHp - e.hp), 0);

test('the Strider Rig keeps running: put off by the ground it climbs back on, it fires with every attack, and a death keeps her on it', () => {
  const g = arena({ foes: [[14, 10]] }), now = { t: 1000 }, R = g.save.striderRig;
  g.save.boat = { owned: true, hull: 60, aboard: true }; steps(g, now, 1); assert.equal(R.riding, false, 'a boat puts her off'); assert.equal(R.resume, true, 'and the rig waits'); assert.equal(g.message, STRIDER_RIG.say.boat);
  g.save.boat.aboard = false; steps(g, now, 1); assert.equal(R.riding, true, 'back on as soon as the ground allows'); assert.equal(g.message, STRIDER_RIG.say.back); assert.equal(R.resume, undefined);
  let pressed = false; const attack = { state: { x: 0, y: 0 }, consume: (k: string) => k === 'attack' && !pressed && (pressed = true), held: () => false };
  steps(g, now, 40, attack); assert.ok(lost(g) > 0, 'the gatling burst struck the foe out of the pike\'s reach');
  g.player.hp = 0; g.resolveDeath(now.t + 20, idle); assert.equal(R.riding, true, 'a death keeps her on it (as the robot stays up)'); assert.equal(R.dodges, 0);
  // her own press steps off and clears the wait; a press while waiting cancels the climb back on
  assert.ok(g.useConsumable(STRIDER_RIG.item, now.t)); assert.equal(R.riding, false); assert.equal(R.resume, undefined); steps(g, now, 5); assert.equal(R.riding, false, 'stepped off by her own hand: it stays off');
  assert.ok(g.useConsumable(STRIDER_RIG.item, now.t)); g.map.underwater = true; steps(g, now, 1); assert.equal(R.riding, false, 'a sunken map puts her off'); assert.equal(R.resume, true);
  assert.ok(g.useConsumable(STRIDER_RIG.item, now.t)); assert.equal(R.resume, undefined); assert.equal(g.message, STRIDER_RIG.say.stay); g.map.underwater = false; steps(g, now, 5); assert.equal(R.riding, false, 'cancelled: it stays off');
});

test('the Strider Rig re-forges like the robot: with cinder iron she stays on and it is whole again after its delay; off the rig it regrows', () => {
  const P = STRIDER_RIG.plate, g = arena({ iron: 10 }), now = { t: 1000 }, R = g.save.striderRig;
  while (R.plate > 0) striderAbsorb(g, 300);
  assert.equal(R.riding, true, 'she stays on'); assert.equal(R.broken, false); assert.equal(R.reforgeIn, P.reforge); assert.equal(g.save.materials.cinderIron, 10 - P.rebuild, 'the iron is spent at once'); assert.equal(g.message, STRIDER_RIG.say.stripped(P.rebuild, P.reforge));
  assert.deepEqual(striderAbsorb(g, 100), { kept: 100, broke: false }, 're-forging: blows reach her');
  steps(g, now, Math.round((P.reforge - .5) / DT)); assert.ok(R.reforgeIn > 0 && R.plate === 0, 'not yet');
  steps(g, now, Math.round(1 / DT)); assert.equal(R.reforgeIn, undefined); assert.equal(R.plate, 1, 'whole again'); assert.equal(g.message, STRIDER_RIG.say.replated); assert.equal(R.riding, true);
  // with too little iron it breaks and sets her down, as before; a press rebuilds it and climbs on in one
  g.save.materials.cinderIron = P.rebuild - 1; while (!R.broken) striderAbsorb(g, 300); assert.equal(R.riding, false); assert.equal(g.message, STRIDER_RIG.say.broke);
  g.save.materials.cinderIron = P.rebuild; assert.ok(g.useConsumable(STRIDER_RIG.item, now.t)); assert.deepEqual([R.broken, R.plate, R.riding], [false, 1, true]); assert.equal(g.message, STRIDER_RIG.say.rebuiltOn(P.rebuild));
  // off the rig the plating regrows, whole from empty in `regrow` s
  striderAbsorb(g, 400); const worn = R.plate; assert.ok(worn < 1); assert.ok(g.useConsumable(STRIDER_RIG.item, now.t)); assert.equal(R.riding, false);
  steps(g, now, Math.round(P.regrow * (1 - worn) / 2 / DT)); assert.ok(R.plate > worn && R.plate < 1, `regrowing (${R.plate})`);
  steps(g, now, Math.round(P.regrow / DT)); assert.equal(R.plate, 1);
});

test('exact resume: the frame\'s place in the round, a re-forge under way and a climb back on waiting survive a reload', () => {
  { const { g } = frameGame(); round(g, 2); assert.equal(frameState(g.save), 'suit'); const b = reload(g, 5000); assert.equal(frameState(b.save), 'suit'); assert.equal(b.mechUp(), true);
    b.enemies = []; b.update(.05, once('utility'), 5100); assert.equal(frameState(b.save), 'drone', 'the round goes on from where it was'); const c = reload(b, 6000); assert.equal(frameState(c.save), 'drone'); assert.equal(c.droneUp(), true); }
  { const g = arena({ iron: 10 }), now = { t: 1000 }, R = g.save.striderRig; while (R.plate > 0) striderAbsorb(g, 300); steps(g, now, 123); const left = R.reforgeIn; assert.ok(left > 0 && left < STRIDER_RIG.plate.reforge);
    const b = reload(g, now.t); assert.equal(b.save.striderRig.riding, true); assert.ok(Math.abs(b.save.striderRig.reforgeIn - left) < 1e-9, 'the re-forge resumes exactly'); assert.equal(b.save.striderRig.plate, 0); }
  { const g = arena(), now = { t: 1000 }; g.save.boat = { owned: true, hull: 60, aboard: true }; steps(g, now, 1); g.save.boat.aboard = false; const b = reload(g, now.t); assert.equal(b.save.striderRig.resume, true, 'still waiting to climb back on'); assert.equal(b.save.striderRig.riding, false);
    const t = { t: now.t }; steps(b, t, 2); assert.equal(b.save.striderRig.riding, true, 'and climbs back on after the reload'); }
  // normalised: bad values dropped, unknown fields kept
  const s: any = freshSave(); s.striderRig = { v: 1, riding: false, broken: true, reforgeIn: 5, resume: true, extra: 7 }; s.consumables.striderRig = 1; ensureStriderRig(s);
  assert.equal(s.striderRig.reforgeIn, undefined); assert.equal(s.striderRig.resume, undefined); assert.equal(s.striderRig.extra, 7);
  const q: any = freshSave(); q.striderRig = { v: 1, riding: true, reforgeIn: 999, plate: .7 }; q.consumables.striderRig = 1; ensureStriderRig(q); assert.equal(q.striderRig.reforgeIn, STRIDER_RIG.plate.reforge); assert.equal(q.striderRig.plate, 0);
});
