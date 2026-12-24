// Tim's action-rule decisions of 2026-11-13 (claude/action-rules):
// 3. The glider is for great trees only: it deploys only when the Wayfarer leaves a great tree's crown or canopy (game.ts treeLaunch,
//    CANOPY_FALL_MS); the 926 Jump-mid-fall glider catch and the 641 freefall off any 4+ drop are gone, so those drops are ordinary
//    falls with their damage. Jump mid-fall with nothing to catch you says so (FALL.nothing). A closed glide in an old save that was
//    not a tree's (no `tree` mark, no glideHome) resumes as a fall at its height.
//    Other items, each in its own section below: 1 Rift Step tap/hold, 2 held Jump brings up the drone, 4 the drone-catch cap,
//    5 the phone action cluster (Jump and Dodge largest), 6 the landing roll.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, FALL, GLIDE, CANOPY_FALL_MS, JUMP } from '../src/game.ts';
import { fallDamage } from '../src/landscape.ts';
import { learnRank, BRANCHES, riftStep, RIFT_AIM } from '../src/constellation.ts';
import { ensureSlots } from '../src/spell-slots.ts';
import { APERTURE_SKILLS } from '../src/items.ts';
import { DRONE, DRONE_LIFT, setMechMode } from '../src/vehicle-gates.ts';

const SEED = 'ROOF', W = 32, ROW = 30; let M = 100;
const inp = (x: number, y = 0, jump = false, hold = false, dodge = false) => { let j = jump, d = dodge; return { state: { x, y }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : k === 'dodge' && d ? (d = false, true) : false, held: (k: string) => k === 'jump' && hold }; };
export function wayfarer({ rift = false, drone = false, glider = false } = {}) {
  const s: any = freshSave(); s.seed = SEED; s.maxHp = 100; s.perception.aperture = 3255; s.farArray = { listeners: 10, gate: 5 }; s.consumables.submersible = 1; s.materials.lumenDust = 50;
  if (rift) { for (let i = 0; i < APERTURE_SKILLS[BRANCHES.rift.active].maxRank; i++) learnRank(s, 'rift'); s.magicSkills.selected = 'rift-step'; }
  if (glider) s.glider = true;
  Object.assign(s.session, { area: 'overworld', rx: -2, ry: 0, x: 16, y: 16 });
  const g: any = new Game(s, 0); g.enemies = []; g.map.enemySpawns = []; g.player.hp = g.player.maxHp = s.maxHp;
  if (drone) { setMechMode(s, 'drone'); g.useConsumable('submersible', 0); s.mech.fuel = DRONE.carry; assert.ok(g.droneUp(), 'the drone is up'); }
  g.update(1 / 60, inp(0), 4000); g.enemies = []; g.player.hp = g.player.maxHp; M = g.save.maxHp; return g;
}
const open = (g: any, x: number, y: number, elev: number, extra = {}) => Object.assign(g.map.tiles[y * W + x], { kind: 'ash', blocked: false, elev, slope: false, environment: undefined, structure: undefined, buildingId: undefined, canopy: false, skyPlatform: false, ...extra });
// A cliff on row ROW: x 1..4 at `high` (a great tree's canopy platform when `tree`), x 5..20 at `low`.
function cliff(g: any, high: number, low = 0, tree = false) { for (let y = ROW - 1; y <= ROW + 1; y++) for (let x = 1; x <= 20; x++) open(g, x, y, x <= 4 ? high : low, x <= 4 && tree ? { canopy: true, skyPlatform: true } : {}); g.player.x = 3.6; g.player.y = ROW - .25; }
function drive(g: any, hz = 60, t0 = 5000) { let t = t0; const dt = 1 / hz; return { step(x = 0, y = 0, jump = false, hold = false, dodge = false) { t += 1000 / hz; g.update(dt, inp(x, y, jump, hold, dodge), t); g.enemies = []; return t; }, now: () => t, dt }; }
const deaths = (g: any) => g.save.worldFlags.deaths || 0;

test('3. a long drop off a great tree\'s canopy is still the tree glide (freefall, Jump opens it); off plain ground it is a fall', () => {
  const g = wayfarer({ glider: true }); cliff(g, 6, 0, true); const d = drive(g); for (let i = 0; i < 90 && !g.glide; i++) d.step(1);
  assert.ok(g.glide && g.glide.open === false && g.glide.tree === true, 'off the tree: the freefall glide'); assert.equal(g.message, GLIDE.falling);
  d.step(0, 0, true); assert.equal(g.glide.open, true, 'Jump opens it'); for (let k = 0; k < 600 && g.glide; k++) d.step(0); assert.equal(g.player.hp, M, 'down unharmed');
  const k = wayfarer({ glider: true }); cliff(k, 6); const dk = drive(k); let fell = false; for (let i = 0; i < 90 && !k.glide && !fell; i++) { dk.step(1); fell = !!k.fall; }
  assert.ok(fell && !k.glide, 'plain ground: an ordinary fall');
});

test('3. the tree launch lasts CANOPY_FALL_MS after leaving the canopy; later, a drop is an ordinary fall', () => {
  const g = wayfarer({ glider: true }); assert.equal(g.treeLaunch(5000), false, 'never on a tree');
  g.lastCrownAt = 5000; assert.equal(g.treeLaunch(5000 + CANOPY_FALL_MS - 1), true); assert.equal(g.treeLaunch(5000 + CANOPY_FALL_MS), false);
});

test('3. a jump off high plain ground: Jump mid-jump opens no glider; off a great tree it does', () => {
  for (const tree of [false, true]) {
    const g = wayfarer({ glider: true }); cliff(g, 6, 0, tree); g.player.x = 4.4; const d = drive(g); d.step(0); d.step(1, 0, true); for (let i = 0; i < 6; i++) d.step(1);
    assert.ok(g.jumpUntil > d.now(), 'mid-jump'); d.step(1, 0, true);
    if (tree) { assert.ok(g.glide && g.glide.open && g.glide.tree, 'opened mid-jump off the tree'); assert.equal(g.message, GLIDE.open); }
    else { assert.equal(g.glide, null, 'no glider off plain ground'); }
  }
});

test('3. Rift Step out over a 6+ drop with the glider owned is an ordinary (lethal) fall, not a freefall glide', () => {
  const g = wayfarer({ rift: true, glider: true }); cliff(g, 6); /* MOVE_FEEL (traversal feel, round 1): falls are fatal from 6 levels (was 4) */ g.player.lastMoveVector = { x: 1, y: 0 }; g.lastUpdateNow = 5000;
  assert.equal(riftStep(g, 5000), true); assert.equal(g.glide, null, 'no glide'); assert.ok(g.fall && g.fall.z === 6, 'a fall from six levels');
  const d = drive(g, 60, 5000), d0 = deaths(g); for (let i = 0; i < 200 && deaths(g) === d0 && g.player.hp > 0; i++) d.step(0); assert.ok(deaths(g) > d0 || g.player.hp <= 0, 'fatal, as the table says');
  assert.equal(fallDamage(6, M), Infinity);
});

test('3. Jump while falling with no drone says nothing can catch you, and the fall goes on', () => {
  const g = wayfarer({ glider: true }); cliff(g, 3); const d = drive(g); for (let i = 0; i < 90 && !g.fall; i++) d.step(1); assert.ok(g.fall);
  for (let i = 0; i < 9; i++) d.step(0); // MOVE_FEEL.jump.coyoteMs: past the coyote time (a Jump just after the ledge is a jump from it now)
  d.step(0, 0, true); assert.equal(g.message, FALL.nothing); assert.ok(g.fall, 'still falling'); assert.equal(g.glide, null);
  for (let i = 0; i < 120 && g.fall; i++) d.step(0); assert.equal(M - g.player.hp, fallDamage(3, M), 'the ordinary three-level damage');
});

test('3. old saves: a closed glide that was not a tree\'s resumes as a fall at its height; a tree\'s closed glide and an open glide resume as glides', () => {
  const g = wayfarer({ glider: true }); cliff(g, 0); g.player.x = 10; const snap = JSON.parse(JSON.stringify(g.exportSnapshot(6000)));
  // as release 926 wrote a 641 freefall: closed, no tree mark, no glideHome
  snap.session.playerRuntime.glide = { z: 6.5, vx: .3, vy: 0, open: false, fallFrom: 7, vz: -2 }; snap.session.playerRuntime.glideHome = null; snap.session.playerRuntime.fall = null;
  const a: any = new Game(migrateSave(JSON.parse(JSON.stringify(snap))), 0);
  assert.equal(a.glide, null, 'no glide'); assert.deepEqual([a.fall.z, a.fall.vz, a.fall.from], [6.5, -2, 7], 'a fall at its height and speed, counted from where it began');
  const da = drive(a, 60, 7000), d0 = deaths(a); for (let i = 0; i < 200 && deaths(a) === d0 && a.player.hp > 0; i++) da.step(0); assert.ok(deaths(a) > d0 || a.player.hp <= 0, 'seven levels: the lethal fall it was');
  // a tree's closed glide (marked) and an open glide stay glides
  for (const q of [{ z: 6.5, vx: 0, vy: 0, open: false, fallFrom: 7, vz: -2, tree: true }, { z: 6.5, vx: 0, vy: 0, open: true, fallFrom: null }]) {
    const s2 = JSON.parse(JSON.stringify(snap)); s2.session.playerRuntime.glide = q; const b: any = new Game(migrateSave(s2), 0); assert.ok(b.glide && b.glide.open === q.open, 'still a glide'); assert.equal(b.fall, null);
    const back = JSON.parse(JSON.stringify(b.exportSnapshot(6000))); assert.equal(back.session.playerRuntime.glide.tree, true, 'saved as a tree glide');
  }
  // a closed glide with a glideHome (a crown launch before the mark existed) stays a glide
  const s3 = JSON.parse(JSON.stringify(snap)); s3.session.playerRuntime.glideHome = { rx: -2, ry: 0, x: 10, y: 10 }; const c: any = new Game(migrateSave(s3), 0); assert.ok(c.glide && c.glide.open === false);
});

// 4. The drone-catch trap (pre-publish review): a caught lift climbs no higher than the catch, so a catch never costs more than the
//    fall it caught. Before, holding Jump after catching a three-level fall climbed to base + DRONE_LIFT.max (5) and an empty booster
//    then dropped the Wayfarer five levels to their death.
// 2026-12-22 (Tim: the drone "arrests your flight, can take you up in a different direction"): the ceiling is the catch plus DRONE_LIFT.catchClimb,
//    and a drop after it is charged from where the drone let go (tests/booster-drone-hold.test.ts).
test('4. a drone catch\'s ceiling is the catch height plus DRONE_LIFT.catchClimb, and a drop after it costs from the release', () => {
  for (const fuel of [DRONE.carry, .6]) {
    const g = wayfarer({ drone: true }); cliff(g, 3); const d = drive(g); for (let i = 0; i < 120 && !(g.fall && g.fall.z < 2.6); i++) d.step(1); assert.ok(g.fall, 'falling from three levels');
    g.save.mech.fuel = fuel; const z = g.fall.z; d.step(0, 0, true, true); assert.ok(g.droneLift, 'caught'); assert.equal(g.droneLift.cap, z + DRONE_LIFT.catchClimb, 'the cap is the catch height plus catchClimb');
    let top = 0; for (let k = 0; k < 600 && g.droneLift; k++) { d.step(0, 0, false, true); top = Math.max(top, g.droneLift?.z ?? 0); } // hold Jump the whole way
    for (let k = 0; k < 200 && (g.droneLift || g.fall); k++) d.step(0);
    assert.ok(top <= z + DRONE_LIFT.catchClimb + 1e-9, `never above the cap (${top.toFixed(3)})`);
    if (top - 0 < 4) assert.ok(M - g.player.hp <= fallDamage(Math.ceil(top), M), `charged from the release (lost ${M - g.player.hp})`); else assert.ok(deaths(g) <= 1, 'a release four or more levels up is a lethal fall, by the table');
  }
});

test('4. the cap survives a save and reload mid-lift (exact resume), and an ordinary jump lift has none', () => {
  const g = wayfarer({ drone: true }); cliff(g, 3); const d = drive(g); for (let i = 0; i < 120 && !(g.fall && g.fall.z < 2.6); i++) d.step(1);
  d.step(0, 0, true, true); for (let k = 0; k < 10; k++) d.step(0, 0, false, true); const L = { ...g.droneLift }, x = g.player.x, y = g.player.y;
  const back: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(d.now())))), d.now());
  assert.deepEqual([back.droneLift.z, back.droneLift.vz, back.droneLift.base, back.droneLift.cap], [L.z, L.vz, L.base, L.cap]); assert.deepEqual([back.player.x, back.player.y], [x, y]);
  const k = wayfarer({ drone: true }); cliff(k, 0); const dk = drive(k); dk.step(0, 0, true); dk.step(0, 0, true, true); assert.ok(k.droneLift); assert.equal(k.droneLift.cap, undefined, 'a lift from a jump keeps base + max');
});

// 2. Jump held from the ground brings up the drone at the jump's peak (JUMP.liftAt), under the double press's rules.
test('2. holding Jump from the ground starts the drone lift at the jump\'s peak; a tap is a plain jump; the double press still works', () => {
  const g = wayfarer({ drone: true }); cliff(g, 0); const d = drive(g); const t0 = d.step(0, 0, true, true); const start = g.jumpStart; assert.ok(Number.isFinite(start));
  const peak = start + JUMP.base * JUMP.liftAt; let began = -1;
  for (let i = 0; i < 40 && began < 0; i++) { const t = d.step(0, 0, false, true); if (g.droneLift) began = t; }
  assert.ok(began >= peak && began < peak + 1000 / 60 + 1e-6, `the lift began at the peak (${began - start} ms in)`); assert.equal(g.message, DRONE_LIFT.engage);
  for (let i = 0; i < 30; i++) d.step(0, 0, false, true); assert.ok(g.droneLift.z > 1, 'climbing while held'); assert.ok(t0 > 0);
  // a tap, or a let-go before the peak: a plain jump
  for (const holdFrames of [0, 5]) { const k = wayfarer({ drone: true }); cliff(k, 0); const dk = drive(k); dk.step(0, 0, true, holdFrames > 0); for (let i = 0; i < holdFrames; i++) dk.step(0, 0, false, true);
    for (let i = 0; i < 60; i++) { dk.step(0); assert.equal(k.droneLift ?? null, null, `let go after ${holdFrames} frames: no lift`); } }
  // held from the ground with no fuel: a plain jump, nothing said about the drone
  const e = wayfarer({ drone: true }); cliff(e, 0); e.save.mech.fuel = 0; const de = drive(e); de.step(0, 0, true, true); for (let i = 0; i < 40; i++) { de.step(0, 0, false, true); assert.equal(e.droneLift ?? null, null); } assert.notEqual(e.message, DRONE_LIFT.none);
  // without the drone up: a plain jump
  const n = wayfarer(); cliff(n, 0); const dn = drive(n); dn.step(0, 0, true, true); for (let i = 0; i < 40; i++) dn.step(0, 0, false, true); assert.equal(n.droneLift ?? null, null);
  // the double press still works (before the peak, with no hold)
  const q = wayfarer({ drone: true }); cliff(q, 0); const dq = drive(q); dq.step(0, 0, true); dq.step(0, 0, true, true); assert.ok(q.droneLift, 'second press');
});

// 1. Rift Step: one rule in both views. A tap of the button steps; holding it RIFT_AIM.hold arms the aim (the ring), and the next
//    tap on the world takes the aimed step (placeRiftAim, riftStepTo) as before.
const spellInput = (x: number, press: boolean, hold: boolean) => { let p = press; return { state: { x, y: 0 }, consume: (k: string) => k === 'spell' && p ? (p = false, true) : false, held: (k: string) => k === 'spell' && hold }; };
function rifter(closeView: boolean) { const g = wayfarer({ rift: true }); cliff(g, 0); ensureSlots(g.save).a = 'skill:rift-step'; g.riftAimView = () => closeView; g.player.x = 6; g.player.lastMoveVector = { x: 1, y: 0 }; return g; }
for (const view of [false, true]) {
  test(`1. ${view ? 'Close View' : 'the standard view'}: a tap of Rift Step steps at once; a hold arms the aim; the aimed tap steps there`, () => {
    // a tap: pressed and let go inside the frame (a key tap), or let go before the hold
    for (const heldFrames of [0, 3]) {
      const g = rifter(view); let t = 6000; const x0 = g.player.x; g.update(1 / 60, spellInput(0, true, heldFrames > 0), t += 1000 / 60);
      for (let i = 0; i < heldFrames; i++) g.update(1 / 60, spellInput(0, false, true), t += 1000 / 60);
      g.update(1 / 60, spellInput(0, false, false), t += 1000 / 60); assert.ok(g.player.x > x0 + 1, `stepped (held ${heldFrames} frames)`); assert.equal(g.riftAimArmed(), false, 'no aim');
    }
    // a hold: nothing before RIFT_AIM.hold, armed at it, and no step on the let-go
    const g = rifter(view); let t = 6000; const x0 = g.player.x, charges = g.save.magicSkills.riftCharges; g.update(1 / 60, spellInput(0, true, true), t += 1000 / 60); let frames = 1;
    while (!g.riftAimArmed() && frames < 60) { g.update(1 / 60, spellInput(0, false, true), t += 1000 / 60); frames++; }
    assert.ok(g.riftAimArmed(), 'armed'); assert.ok(Math.abs(frames / 60 - RIFT_AIM.hold) <= 1.5 / 60, `armed after the hold (${(frames / 60).toFixed(3)} s)`); assert.equal(g.message, RIFT_AIM.armed);
    g.update(1 / 60, spellInput(0, false, false), t += 1000 / 60); assert.equal(g.player.x, x0, 'the let-go after a hold does not step'); assert.ok(g.riftAimArmed());
    assert.equal(g.placeRiftAim(x0 + .5 + 3, g.player.y + .75, t), true); assert.ok(Math.abs(g.player.x - (x0 + 3)) < .01, `stepped to the point (${g.player.x})`); assert.equal(g.riftAimMark.ok, true);
    if (charges != null) assert.ok(g.save.magicSkills.riftCharges < charges, 'one charge spent');
  });
}
test('1. a held Rift Step lapses as before, a tap while armed steps ahead and drops the aim, and a death clears a pending press', () => {
  const g = rifter(false); let t = 6000; g.aimRiftStep(t); assert.ok(g.riftAimArmed()); const x0 = g.player.x;
  g.update(1 / 60, spellInput(0, true, false), t += 1000 / 60); assert.ok(g.player.x > x0 + 1, 'a tap steps ahead'); assert.equal(g.riftAimArmed(), false);
  const k = rifter(false); k.update(1 / 60, spellInput(0, true, true), 7000); assert.ok(k.riftPress); k.player.hp = 0; for (let i = 0; i < 4; i++) k.update(1 / 60, spellInput(0, false, true), 7000 + i * 17); assert.equal(k.riftPress ?? null, null);
});

// 6. The landing roll (Tim, 2026-11-13): Dodge pressed in the last FALL.roll seconds of a fall (on the fall's own clock) counts the fall
//    FALL.rollLevels less; the fall's first dodge is its one try; 5+ levels stay lethal; not for a plunge.
// Walk east off a cliff of `h` (stick held until the fall begins, then let go), pressing Dodge on the frames in `dodgeAt`, counted back
// from the landing frame `land` (0 = the landing frame, 1 = the frame before it). Returns the hp lost and whether it died.
function rollOff(h: number, dodgeAt: number[], land = -1, opts: { snapAt?: number } = {}) {
  const ground = (q: any) => { for (let y = ROW - 4; y <= ROW + 1; y++) for (let x = 1; x <= 30; x++) open(q, x, y, x <= 4 ? h : 0); }; /* the cliff, with room for a dodge's carry; laid again after a reload (the section regenerates) */
  let g: any = wayfarer(); cliff(g, h); ground(g); g.player.stamina = 100; let t = 5000, frame = 0, began = -1, landed = -1; const d0 = deaths(g), hp0 = g.player.hp;
  const step = (x: number, dodge: boolean) => { t += 1000 / 60; g.update(1 / 60, inp(x, 0, false, false, dodge), t); g.enemies = []; g.player.stamina = 100; };
  for (let i = 0; i < 400; i++) {
    if (opts.snapAt != null && land >= 0 && land - frame === opts.snapAt && g.fall) { const snap = JSON.parse(JSON.stringify(g.exportSnapshot(t))), f0 = { ...g.fall }, x0 = g.player.x, y0 = g.player.y;
      g = new Game(migrateSave(snap), t); g.enemies = []; ground(g); assert.deepEqual([g.player.x, g.player.y], [x0, y0], 'resumed in place'); assert.deepEqual({ ...g.fall }, f0, 'the fall resumes exactly, its roll try included'); }
    const press = land >= 0 && began >= 0 && dodgeAt.includes(land - frame);
    step(began < 0 ? 1 : 0, press); if (began < 0 && g.fall) began = frame; frame++;
    if (began >= 0 && !g.fall && landed < 0) landed = frame - 1; if (landed >= 0 && frame > landed + 30) break;
  }
  return { lost: hp0 - g.player.hp, dead: deaths(g) > d0 || g.player.hp <= 0 || g._fatalFall === true, landed, g };
}
const landFrame = (h: number) => rollOff(h, []).landed; // deterministic: the same frames with no dodge

test('6. FALL holds the landing roll as data', () => {
  assert.ok(FALL.roll >= .3 && FALL.roll <= .34); /* MOVE_FEEL.roll.window: .22 -> .32 s */ assert.equal(FALL.rollLevels, 1); assert.ok(FALL.rollPose > 0); assert.equal(FALL.rolled, 'Rolled!');
});

test('6. a roll in the window counts the fall one level less: 2 free, 3 = 15%, 4 = 40%, 5+ still fatal', () => {
  for (const h of [2, 3, 4, 5, 7]) {
    const L = landFrame(h), plain = rollOff(h, []), r = rollOff(h, [3], L);
    if (fallDamage(h, M) === Infinity) assert.ok(plain.dead, `${h}: lethal unrolled`); else assert.equal(plain.lost, fallDamage(h, M), `${h}: unrolled`);
    if (fallDamage(h - 1, M) === Infinity) { assert.ok(r.dead, `${h} levels rolled: still lethal`); continue; }
    assert.equal(r.dead, false, `${h} rolled: alive`); assert.equal(r.lost, fallDamage(h - 1, M), `${h} levels rolled = ${h - 1}`);
    assert.ok(r.g.message.includes(FALL.rolled), `said: ${r.g.message}`); assert.ok(r.g.player.landRollUntil > 0, 'the roll is drawn on landing');
  }
});

test('6. the window\'s edges: FALL.roll seconds of the fall\'s clock before the landing frame counts, a frame earlier does not', () => {
  const L = landFrame(3), back = Math.floor(FALL.roll * 60 + 1e-9) - 1; // pressed `back` frames before landing, the fall's clock then reads (back + 1) frames short of the landing frame's
  assert.ok((back + 1) / 60 <= FALL.roll + 1e-9 && (back + 2) / 60 > FALL.roll, 'the two frames straddle the window');
  assert.equal(rollOff(3, [back], L).lost, fallDamage(2, M), 'at the window\'s edge: rolled');
  assert.equal(rollOff(3, [back + 1], L).lost, fallDamage(3, M), 'one frame early: no roll');
  assert.equal(rollOff(3, [0], L).lost, fallDamage(2, M), 'on the landing frame itself: rolled');
});

test('6. too early does not count, and a fall has one try: spamming Dodge does not roll', () => {
  const L = landFrame(3);
  assert.equal(rollOff(3, [20], L).lost, fallDamage(3, M), 'pressed early: an ordinary dodge in the air');
  assert.equal(rollOff(3, [20, 3], L).lost, fallDamage(3, M), 'early, then in the window: the first dodge was the try');
  assert.equal(rollOff(3, [24, 22, 20, 18, 16, 14, 12, 10, 8, 6, 4, 2], L).lost, fallDamage(3, M), 'spammed: no roll'); // from before the wider window (MOVE_FEEL.roll.window, 19 frames)
});

test('6. exact resume: a save mid-fall after the roll try reloads with it, and the landing still rolls', () => {
  const L = landFrame(3);
  assert.equal(rollOff(3, [5], L, { snapAt: 3 }).lost, fallDamage(2, M), 'rolled after the reload');
  assert.equal(rollOff(3, [20], L, { snapAt: 3 }).lost, fallDamage(3, M), 'an early try stays spent after the reload');
});

test('6. a plunge does not roll: its landing takes the fall\'s full damage', () => {
  const g: any = wayfarer(); g.save.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 1 }; cliff(g, 3); let t = 5000;
  const step = (press: string[] = [], x = 0) => { const left = new Set(press); t += 1000 / 60; g.update(1 / 60, { state: { x, y: 0 }, consume: (k: string) => left.delete(k), held: () => false }, t); g.enemies = []; g.player.stamina = 100; };
  for (let j = 0; j < 60 && !(g.player.x > 4.3); j++) step([], 1); step(['jump'], 1); for (let j = 0; j < 8; j++) step([], 1);
  step(['attack']); assert.ok(g.plunge, 'plunging'); const hp = g.player.hp; for (let k = 0; k < 120 && g.fall; k++) step(['dodge']);
  assert.equal(hp - g.player.hp, fallDamage(3, M), 'the plunge\'s three-level fall costs its 40%');
});

// 5. The phone action cluster (styles.css "HUD 2026-11-13"): Jump and Dodge are the two largest buttons; the cross stays inside the
//    3.56 x 3.24 cluster; neighbouring circles keep at least .12 of a button between their edges and none touches the Build/Potion
//    pills (the earlier Jump mis-presses came from Jump crowding its neighbours). Measured in a browser at 412x915 and 360x740 too.
test('5. the action cluster: Jump and Dodge largest, compact, and no tap targets touching', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8'), block = css.slice(css.indexOf('/* HUD 2026-11-13'));
  const n = (k: string, prop: string) => { const m = block.match(new RegExp(`\\.action-diamond button\\.core\\.${k} \\{[^}]*?${prop}: calc\\(var\\(--button\\) \\* ([\\d.]+)\\)`)); assert.ok(m, `${k} ${prop}`); return Number(m![1]); };
  const b: Record<string, { x: number; y: number; r: number }> = {};
  // 2026-12-11 (Tim): Act moved to the left row; slot C's circle (core.spell-b) holds its old place in the cross
  for (const k of ['tool', 'spell-b', 'jump', 'dodge', 'attack']) { const w = n(k, 'width'); assert.equal(n(k, 'height'), w, `${k} is round`); b[k] = { x: n(k, 'left') + w / 2, y: n(k, 'top') + w / 2, r: w / 2 }; }
  const sizes = Object.entries(b).sort((p, q) => q[1].r - p[1].r).map(([k]) => k); assert.deepEqual(sizes.slice(0, 2).sort(), ['dodge', 'jump'], 'Jump and Dodge are the two largest');
  for (const k in b) { const c = b[k]; assert.ok(c.x - c.r >= 0 && c.y - c.r >= 0 && c.x + c.r <= 3.56 + 1e-9 && c.y + c.r <= 3.24 + 1e-9, `${k} inside the cluster`); }
  const keys = Object.keys(b); for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) { const p = b[keys[i]], q = b[keys[j]];
    assert.ok(Math.hypot(p.x - q.x, p.y - q.y) - p.r - q.r >= .12 - 1e-9, `${keys[i]} and ${keys[j]} keep .12 apart`); }
  // the pills under the cross (release 261/874 rules, unchanged): Build/slot C at (0, 2.52) and Potion at (2.4, 2.52), 1.16 x .72
  for (const [x0, y0] of [[0, 2.52], [2.4, 2.52]]) for (const k in b) { const c = b[k], nx = Math.max(x0, Math.min(c.x, x0 + 1.16)), ny = Math.max(y0, Math.min(c.y, y0 + .72));
    assert.ok(Math.hypot(c.x - nx, c.y - ny) - c.r > .05, `${k} clears the pill at ${x0}`); }
  assert.ok(b.jump.r * 2 >= 1.1 && b.dodge.r * 2 >= 1.1, 'big enough to hit');
  assert.match(css, /\.action-diamond\.potion|button\.potion \{ left: calc\(var\(--button\) \* 2\.4\); top: calc\(var\(--button\) \* 2\.52\)/);
});
