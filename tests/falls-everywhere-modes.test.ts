// Falls everywhere, in every mode (Tim, 2026-12-22: "There should be physics everywhere... the same jump and fall physics in every
// location... the fall physics isn't working"). Audited headlessly: in the robot a step or jump off any cliff, great-building roof,
// skyway platform, terrace or chasm edge away from a great tree landed the same frame with the whole height at once (release 926 kept
// the robot on the instant rule; release 1361 lifted it on great trees only); a mount did the same everywhere; a skyway's floating
// discs (release 587) were left by an instant drop on foot too, and their sections (no landscape) carried no fall at all; and a jump
// out over a chasm below a ledge died the frame the box crossed the rim, where a walk off the same rim fell first. game.ts FALL_MODES
// (robot, mount, discs, flat, boost) and the jump's own height in `intoAir`. Every test here fails before that change. The fall table
// (fallDamage), terminal speed, the robot's plating (mechAbsorb) and the great-tree glider rules are unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import * as GAME from '../src/game.ts';
import { fallDamage } from '../src/landscape.ts';
import { ensureMech } from '../src/vehicle-gates.ts';
import { stableMount } from '../src/beast-mounts.ts';
import { discAt } from '../src/skylands.ts';

const { Game, GLIDE } = GAME as any, FALL_MODES: any = (GAME as any).FALL_MODES || {}; // read so each test fails on its own before the change

const W = 32, ROW = 27, HZ = 60;
const inp = (x: number, y = 0, jump = false, hold = false) => { let j = jump; return { state: { x, y }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: (k: string) => k === 'jump' && hold }; };
const deaths = (g: any) => g.save.worldFlags.deaths || 0;
// The Wayfarer on an open-world section (seed ROOF, -2,0), in the robot, mounted or on foot; the glider found (it must still not open off a tree).
function wayfarer(mode: 'robot' | 'mount' | 'foot') {
  const s: any = freshSave(); s.seed = 'ROOF'; s.maxHp = 100; s.glider = true;
  Object.assign(s.session, { area: 'overworld', rx: -2, ry: 0, x: 16, y: 16 });
  if (mode === 'robot') { s.mech = { built: true, active: true, fuel: 3, cooldown: 0, plate: 3 }; ensureMech(s); }
  const g: any = new Game(s, 0); g.enemies = []; g.map.enemySpawns = [];
  if (mode === 'mount') { stableMount(g.save, 'briarStag'); g.summonMount(); assert.ok(g.mountRide(), 'mounted'); }
  if (mode === 'robot') assert.equal(g.mechUp(), true, 'in the robot');
  g.update(1 / HZ, inp(0), 4000); g.enemies = []; g.player.hp = g.player.maxHp = g.save.maxHp; return g;
}
const open = (g: any, x: number, y: number, elev: number, extra = {}) => Object.assign(g.map.tiles[y * W + x], { kind: 'ash', blocked: false, elev, slope: false, environment: undefined, structure: undefined, buildingId: undefined, chasm: undefined, skyPlatform: undefined, roofLift: undefined, greatBuilding: undefined, canopy: undefined, ...extra });
// x 1..4 at `high` (dressed as `top`), x 5..24 at `low` (dressed as `bottom`); the Wayfarer at the top's east edge.
function edge(g: any, high: number, low = 0, top = {}, bottom = {}) { for (let y = ROW - 2; y <= ROW + 1; y++) for (let x = 1; x <= 24; x++) open(g, x, y, x <= 4 ? high : low, x <= 4 ? top : bottom); g.player.x = 3.6; g.player.y = ROW - .25; g.player.hp = g.save.maxHp; }
function drive(g: any, t0 = 5000) { let t = t0; return { step(x = 0, y = 0, jump = false, hold = false) { t += 1000 / HZ; g.update(1 / HZ, inp(x, y, jump, hold), t); g.enemies = []; return t; }, now: () => t }; }
// Off the edge east (a walk, or a jump on the third frame); the frames in the air, what was lost, a death, the red cue, the glider.
function off(g: any, jump = false) {
  const d = drive(g), hp0 = g.player.hp, d0 = deaths(g); let air = 0, low = hp0, doom = false, glider = false, hurtInAir = false;
  for (let i = 0; i < HZ * 6; i++) { d.step(i < 40 ? 1 : 0, 0, jump && i === 2); low = Math.min(low, g.player.hp);
    if (g.fall) { air++; doom ||= g.fallDoomed(); if (g.player.hp < hp0) hurtInAir = true; } if (g.glide || g.message === GLIDE.falling) glider = true;
    if (deaths(g) > d0 || (air && !g.fall && i > 45)) break; }
  return { air, dead: deaths(g) > d0, lost: hp0 - low, doom, glider, hurtInAir };
}

test('the table: the robot, a mount and the skyway discs fall under FALL; flat sections carry it; the booster catches', () => {
  assert.deepEqual({ robot: FALL_MODES.robot, mount: FALL_MODES.mount, discs: FALL_MODES.discs, flat: FALL_MODES.flat, boost: FALL_MODES.boost }, { robot: true, mount: false, discs: true, flat: true, boost: true }); // delta review of 1366: riders keep the old rule (tests/mount-terrace-parity.test.ts)
  const r = wayfarer('robot'); assert.equal(r.map.canopy ?? null, null, 'no great tree on this section'); assert.equal(r.mechStill(), false); assert.equal(r.fallApplies(), true, 'the robot falls off a great tree too');
  const m = wayfarer('mount'); assert.equal(m.fallApplies(), false, 'a rider keeps the old rule (FALL_MODES.mount false)');
});

test('in the robot, a walk or a jump off a cliff is a fall with airtime, hurt by the table on landing (the plating takes its share)', () => {
  for (const jump of [false, true]) {
    const g = wayfarer('robot'); edge(g, 3); const r = off(g, jump);
    assert.ok(r.air >= 25, `${jump ? 'jump' : 'walk'}: real airtime (${r.air} frames; was 0)`); assert.equal(r.hurtInAir, false, 'nothing lost in the air');
    assert.equal(r.dead, false); assert.ok(r.lost > 0 && r.lost <= fallDamage(3, g.save.maxHp), `the table's 40% at most (${r.lost})`);
    assert.equal(r.glider, false, 'off a cliff the glider stays shut (great trees only, as on foot)');
  }
  const g = wayfarer('robot'); edge(g, 6); const r = off(g);
  assert.ok(r.air >= 40, `six levels: a fall of more than half a second (${r.air} frames)`); assert.ok(r.doom, 'the red cue while it would kill');
  assert.equal(r.dead, true, 'six levels still kill on landing (the table is unchanged)');
});

test('in the robot, off a great building\'s roof, a skyway platform and a chasm\'s rim: airtime first, the ground judged where it lands', () => {
  const roof = wayfarer('robot'); edge(roof, 3, 0, { kind: 'arcFloor', structure: 'buildingRoof', greatBuilding: true, roofLift: 1.5 }); const a = off(roof);
  assert.ok(a.air >= 25, `roof: airtime (${a.air})`); assert.equal(a.dead, false); assert.ok(a.lost > 0 && a.lost <= fallDamage(3, roof.save.maxHp));
  const sky = wayfarer('robot'); edge(sky, 3, 0, { skyPlatform: true }); const b = off(sky, true);
  assert.ok(b.air >= 15, `skyway platform: airtime (${b.air})`); assert.equal(b.dead, false); assert.ok(b.lost <= fallDamage(3, sky.save.maxHp));
  for (const jump of [false, true]) { const c = wayfarer('robot'); edge(c, 3, 0, {}, { kind: 'canyon', environment: 'canyon', chasm: true }); const r = off(c, jump);
    assert.ok(r.air >= 25, `chasm rim (${jump ? 'jump' : 'walk'}): airtime before the stars (${r.air})`); assert.equal(r.dead, true, 'the star chasm is still death, where it comes down'); }
});

test('on foot, a jump out over a chasm below a ledge falls first, as a walk off it does (was death the frame the jump crossed the rim)', () => {
  const g = wayfarer('foot'); edge(g, 3, 0, {}, { kind: 'canyon', environment: 'canyon', chasm: true }); const r = off(g, true);
  assert.ok(r.air >= 25, `airtime (${r.air}; was 0)`); assert.equal(r.dead, true, 'the chasm still kills where it lands');
});

test('mounted, a walk or a leap off a cliff costs the table\'s damage (the old rule: FALL_MODES.mount false since the delta review of 1366)', () => {
  for (const jump of [false, true]) { const g = wayfarer('mount'); edge(g, 3); const r = off(g, jump);
    assert.equal(r.air, 0, `${jump ? 'leap' : 'walk'}: landed where the mount's feet came down`); assert.equal(r.dead, false); assert.equal(r.lost, fallDamage(3, g.save.maxHp)); assert.equal(r.hurtInAir, false); }
});

test('in the robot\'s fall, Jump fires its booster: the fall is caught where it is and counts afresh from there', () => {
  const g = wayfarer('robot'); edge(g, 6); const d = drive(g), fuel0 = g.save.mech.fuel, d0 = deaths(g);
  for (let i = 0; i < HZ * 2 && !(g.fall && g.fall.z <= 2.6); i++) d.step(1);
  assert.ok(g.fall && g.fall.z <= 2.6 && g.fall.z > 2, 'falling, about two and a half levels up');
  d.step(0, 0, true, true); assert.equal(g.message, FALL_MODES.boosted); const z = g.fall.z; assert.equal(g.fall.from, z, 'counted afresh from the catch');
  for (let i = 0; i < 10; i++) { d.step(0, 0, false, true); assert.equal(g.mechBoosting, true, 'boosting while held'); assert.equal(g.fall.z, z, 'held in the air'); }
  assert.ok(g.save.mech.fuel < fuel0, 'it burns fuel');
  const hp0 = g.player.hp; for (let i = 0; i < HZ * 2 && g.fall; i++) d.step(0);
  assert.equal(g.fall, null); assert.equal(deaths(g), d0, 'alive: a fall of six levels became one of two and a half');
  assert.ok(hp0 - g.player.hp <= fallDamage(z, g.save.maxHp), 'hurt only by the drop from the catch');
});

test('a skyway\'s discs: off a disc is a fall from its height (on foot and in the robot), hurt by the table where it lands', () => {
  for (const robot of [false, true]) {
    const s: any = freshSave(); s.seed = 'SKY'; s.maxHp = 100; if (robot) { s.mech = { built: true, active: true, fuel: 3, cooldown: 0, plate: 3 }; ensureMech(s); }
    const g: any = new Game(s, 0); g.rx = -16; g.ry = 7; g.loadArea('overworld'); g.enemies = []; g.map.enemySpawns = [];
    assert.equal(!!g.map.landscape, false, 'a flat section'); assert.equal(g.fallApplies(), true, 'it carries the fall model (FALL_MODES.flat)');
    const disc = g.map.skyDiscs.find((q: any) => q.level === 2), p = g.player; assert.ok(disc);
    Object.assign(p, { x: disc.x - .5, y: disc.y - .75 }); g.skyLevel = 2; p.hp = g.save.maxHp; g.update(1 / HZ, inp(0), 4000);
    assert.equal(g.skyLevel, 2, 'on the level-two disc');
    // walk out away from every other disc
    const away = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => !g.map.skyDiscs.some((q: any) => q !== disc && Math.hypot(disc.x + dx * 2 - q.x, disc.y + dy * 2 - q.y) <= q.r + .3))!;
    const d = drive(g), hp0 = p.hp; let air = 0, z0 = NaN;
    for (let i = 0; i < HZ * 3; i++) { d.step(i < 40 ? away[0] : 0, i < 40 ? away[1] : 0); if (g.fall) { if (!air) z0 = g.fall.z; air++; assert.equal(p.hp, hp0, 'nothing lost in the air'); } else if (air) break; }
    assert.ok(air >= 8, `${robot ? 'robot' : 'on foot'}: airtime off the disc (${air}; was an instant drop)`); assert.equal(z0 <= 2 + 1e-9 && z0 > 1, true, 'from the disc\'s height');
    assert.equal(g.skyLevel, discAt(g.map, p.x + .5, p.y + .75, { maxLevel: 2 })?.level ?? 0); assert.ok(hp0 - p.hp <= fallDamage(2, g.save.maxHp));
    if (!robot) assert.equal(hp0 - p.hp, fallDamage(2, g.save.maxHp), 'two levels: 15%, as before');
  }
});

test('in the robot, pause holds a fall off a cliff and a save mid-fall resumes in the air frame for frame', () => {
  const g = wayfarer('robot'); edge(g, 6); const d = drive(g); for (let i = 0; i < HZ * 2 && !(g.fall && g.fall.vz < -2); i++) d.step(1);
  assert.ok(g.fall, 'mid-fall'); const before = { ...g.fall }, x = g.player.x; g.setPaused(true, d.now());
  for (let i = 0; i < 20; i++) d.step(1); assert.deepEqual({ ...g.fall }, before, 'paused: nothing moves'); assert.equal(g.player.x, x); g.setPaused(false, d.now());
  const snap = migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(d.now())))); assert.ok(snap.session.playerRuntime.fall, 'the fall is saved');
  const back: any = new Game(snap, d.now()); back.enemies = []; back.map.enemySpawns = [];
  for (let y = ROW - 2; y <= ROW + 1; y++) for (let xx = 1; xx <= 24; xx++) open(back, xx, y, xx <= 4 ? 6 : 0); // the same test ground
  assert.equal(back.mechUp(), true); assert.ok(back.fall, 'resumed in the air');
  assert.deepEqual({ x: back.player.x, y: back.player.y, z: back.fall.z, vz: back.fall.vz, from: back.fall.from }, { x: g.player.x, y: g.player.y, z: g.fall.z, vz: g.fall.vz, from: g.fall.from });
  const db = drive(back, d.now()), d0 = deaths(g), b0 = deaths(back);
  for (let i = 0; i < HZ * 2 && (g.fall || back.fall); i++) { d.step(0); db.step(0); assert.equal(!!back.fall, !!g.fall, `frame ${i}`); if (g.fall) assert.ok(Math.abs(back.fall.z - g.fall.z) < 1e-12); assert.equal(back.player.x, g.player.x); }
  assert.equal(deaths(g) - d0, 1); assert.equal(deaths(back) - b0, 1, 'the landing kills once on each copy');
});
