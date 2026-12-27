// The Strider Rig climbs walls with Stegosaur's Grip (Tim, 2026-11-30; final rules 2026-12-02; strider-rig.ts STRIDER_RIG.wallClimb,
// game.ts rigClimb*). Riding with the Grip set, a JUMP into a wall the cling could take grabs it (walking into one never does). The
// stick is read as the screen shows it: up climbs, down climbs down, left and right move along a wall ahead. 5 seconds of
// climbing until the rig stands on ground again, as far as its seconds carry it (2026-12-27; once at most 5 levels), topping out onto a ledge it reaches. When it stops climbing it
// slides down the wall to the ground at its foot, quick and eased, never a fall. The cling's exclusions hold (the Great Castle,
// sealed towers, a Pentagon but its outer faces and never its roof). The robot and the power suit climb it too. Without the rig
// nothing changes: the ordinary cling is tests/wall-cling.test.ts, run unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { STRIDER_RIG } from '../src/strider-rig.ts';
import { WALL_CLING } from '../src/echoes.ts';

const DT = 1000 / 60, CL = STRIDER_RIG.wallClimb;
const inp = (x: number, y: number, jump = false) => { let j = jump; return { state: { x, y }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: () => false }; };
function driver(g: any, t0 = 1000) {
  let t = t0; const step = (x = 0, y = 0, jump = false) => { t += DT; g.update(DT / 1000, inp(x, y, jump), t); g.enemies = []; };
  return { step, hold: (ms: number, x = 0, y = 0) => { for (let i = 0; i < ms / DT; i++) step(x, y); }, now: () => t };
}
// An open plain on an overworld section (as tests/wall-cling.test.ts), riding the rig; `grip` sets Stegosaur's Grip.
function plain(build: (t: any) => void = () => {}, { grip = true, ride = true, form = 'wayfarer' } = {}) {
  const s: any = freshSave(); s.seed = 'RIG-CLIMB';
  if (grip) { s.echoes.owned.wildStego = true; s.echoes.equipped = ['wildStego']; }
  s.consumables.striderRig = 1; s.striderRig = { v: 1, unlocked: true, riding: ride, dodges: 0, plate: 1, find: null };
  if (form !== 'wayfarer') s.mech = { built: true, active: true, mode: 'robot', plate: 100, fuel: 1, cooldown: 0, empowered: form === 'suit' };
  Object.assign(s.session, { area: 'overworld', rx: 5, ry: 5, x: 16, y: 16 });
  const g: any = new Game(s, 0); g.enemies = []; g.map.objects = []; g.map.enemySpawns = []; g.map.landscape = { version: 1, biome: 'plains', name: null };
  for (const t of g.map.tiles) { for (const k of ['structure', 'buildingId', 'environment', 'perch', 'pentagon', 'canopy', 'skyPlatform', 'towerAir', 'greatBuilding', 'wallSides', 'encSides']) delete t[k]; Object.assign(t, { kind: 'grass', blocked: false, elev: 0, slope: false, landscape: 'plains' }); build(t); }
  g.player.x = 11.5; g.player.y = 15;
  return { s, g, d: driver(g) };
}
const cliff = (h: number) => (t: any) => { if (t.x >= 13) t.elev = h; };
// jump right into the wall, holding right, until the rig takes it (or 40 frames)
const grab = (g: any, d: any) => { d.step(1, 0, true); for (let i = 0; i < 40 && !g.wallCling; i++) d.step(1, 0); return g.wallCling; };
const grounded = (g: any, d: any) => !(d.now() < (g.jumpUntil || 0)) && !g.fall && !g.wallCling;


test('riding with Stegosaur\'s Grip, a jump into a wall starts the climb; walking or holding into one never does; only with the Grip, only riding', () => {
  const walk = plain(cliff(9)); for (let i = 0; i < 100; i++) walk.d.step(1, 0); assert.equal(walk.g.wallCling, null, 'held into the wall 1.6 s on the ground: no climb');
  const { g, d } = plain(cliff(9)); const c = grab(g, d); assert.ok(c && c.climb === true && !c.slide, 'a jump into it grabs it'); assert.equal(c.nx, 1);
  const none = plain(cliff(9), { grip: false }); assert.equal(grab(none.g, none.d), null, 'no Grip, no climb');
  const foot = plain(cliff(9), { ride: false }); for (let i = 0; i < 60; i++) foot.d.step(1, 0); assert.equal(foot.g.wallCling, null, 'on foot a walk takes nothing');
  assert.ok(grab(foot.g, foot.d) && !foot.g.wallCling.climb, 'on foot the jump clings as before (the Grip\'s own cling)');
});

test('the controls are the screen\'s: up climbs, down climbs down, left and right move along a wall ahead; it tops out onto a ledge', () => {
  // a wall to the side (east): up and down are the climb; held into it or up, it holds
  const { g, d } = plain(cliff(9)); grab(g, d); const z0 = g.skyAir;
  d.hold(400, 0, -1); assert.ok(g.wallCling?.climb && g.skyAir > z0 + .4, `up climbs (${z0} -> ${g.skyAir})`); assert.ok(Math.abs(g.player.y - 15) < 1e-6, 'straight up');
  const z1 = g.skyAir; d.hold(200, 1, 0); assert.ok(g.wallCling?.climb && !g.wallCling.slide && Math.abs(g.skyAir - z1) < 1e-9, 'held into it: holds');
  d.hold(200, 0, 1); assert.ok(g.wallCling?.climb && !g.wallCling.slide && g.skyAir < z1, 'down climbs down');
  // a wall ahead (north): up climbs (into it), left and right move along it
  const north = plain((t: any) => { if (t.y <= 12) t.elev = 9; }); north.g.player.y = 12.9; north.d.step(0, -1, true); for (let i = 0; i < 40 && !north.g.wallCling; i++) north.d.step(0, -1);
  assert.ok(north.g.wallCling?.climb && north.g.wallCling.ny === -1, 'a wall ahead');
  const nz = north.g.skyAir; north.d.hold(300, 0, -1); assert.ok(north.g.skyAir > nz + .3, 'up climbs');
  const x0 = north.g.player.x; north.d.hold(300, 1, 0); assert.ok(north.g.wallCling?.climb && !north.g.wallCling.slide && north.g.player.x > x0 + .2, 'right moves right along it');
  const x1 = north.g.player.x; north.d.hold(300, -1, 0); assert.ok(north.g.player.x < x1 - .2, 'left moves left');
  // the top: onto a 4-level plateau, standing on it
  const top = plain(cliff(4)); grab(top.g, top.d); top.d.hold(4000, 0, -1); top.d.hold(500);
  assert.ok(top.g.player.x > 12.6 && top.g.elevationHere(top.g.player.x, top.g.player.y) === 4 && grounded(top.g, top.d), `topped out onto the ledge (${top.g.player.x})`);
  assert.equal(top.g.rigClimbT, 0, 'the clock back on ground');
});

test('5 seconds of climbing, held by time not levels (2026-12-27); letting go or running out slides it down safely to the wall\'s foot, quick and eased, no fall damage', () => {
  assert.equal(CL.seconds, 5); assert.ok(CL.maxRise >= 64, 'a far ceiling only'); assert.ok(CL.slide >= 3 && CL.slide <= 4);
  const { g, d } = plain(cliff(12)); grab(g, d); const t0 = d.now(), hp0 = g.player.hp; let hi = 0, slideAt = -1;
  while (d.now() - t0 < 5400 && slideAt < 0) { d.step(0, -1); hi = Math.max(hi, g.skyAir || 0); if (g.wallCling?.slide) slideAt = d.now(); }
  assert.ok(hi > 5 && hi <= CL.speed * CL.seconds + 1e-6, `past the old 5 levels, as far as 5 s carry it (${hi})`); assert.ok(Math.abs((slideAt - t0) / 1000 - CL.seconds) < .1, `the slide starts when the 5 s are spent (${(slideAt - t0) / 1000})`);
  // the slide: eased in, never faster than `slide` levels a second; down to the ground at the wall's foot, unhurt
  const zs: number[] = [hi]; for (let i = 0; i < 200 && g.wallCling; i++) { d.step(0, -1); if (g.wallCling) zs.push(g.skyAir ?? 0); }
  const v = zs.map((z, i) => i ? (zs[i - 1] - z) / (DT / 1000) : 0).slice(1); assert.ok(v[0] < CL.slide * .5 && Math.max(...v) <= CL.slide + 1e-6, `eased, at most ${CL.slide}/s (${v[0].toFixed(2)} .. ${Math.max(...v).toFixed(2)})`);
  d.hold(300); assert.ok(grounded(g, d), 'on the ground'); assert.equal(g.player.hp, hp0, 'no fall damage from 5 levels'); assert.ok(g.player.hp > 0 && !g.fallen);
  assert.ok(g.player.x > 12 && g.elevationHere(g.player.x, g.player.y) === 0, 'at the wall\'s foot'); assert.equal(g.rigClimbT, 0, 'and the clock reset on the ground');
  // let go mid-climb: the same safe slide; the stick moves it along the wall as it slides
  const lg = plain(cliff(12)); grab(lg.g, lg.d); lg.d.hold(2500, 0, -1); const hp1 = lg.g.player.hp, y0 = lg.g.player.y; assert.ok(lg.g.skyAir > 3);
  lg.d.step(0, 0); assert.ok(lg.g.wallCling?.slide, 'let go: it slides'); assert.ok(lg.g.rigClimbT > 2, 'its clock kept while it slides');
  lg.d.hold(250, 0, 1); assert.ok(lg.g.player.y > y0 + .1, 'moved along as it slides'); lg.d.hold(1500);
  assert.ok(grounded(lg.g, lg.d) && lg.g.player.hp === hp1, 'down unhurt'); assert.equal(lg.g.rigClimbT, 0);
  // Jump on the wall: no leap from the height, the same slide
  const jp = plain(cliff(12)); grab(jp.g, jp.d); jp.d.hold(2000, 0, -1); jp.d.step(0, -1, true); assert.ok(jp.g.wallCling?.slide && !jp.g.wallKick, 'Jump: it slides down'); jp.d.hold(2000); assert.ok(grounded(jp.g, jp.d) && jp.g.player.hp === hp1);
});

test('the cling\'s exclusions: the Great Castle, a sealed tower\'s air, a Pentagon\'s walls and parapet; its outer face is climbed, never onto its roof', () => {
  const cases: Record<string, (t: any) => void> = {
    pentagon: (t) => { if (t.x >= 13) Object.assign(t, { kind: 'pentWall', blocked: true, pentagon: 'wall' }); },
    parapet: (t) => { if (t.x >= 13) Object.assign(t, { kind: 'castleWall', landscape: 'castle', greatBuilding: true, blocked: true, elev: 5, pentagon: 'outer', pentParapet: true }); },
    castle: (t) => { if (t.x >= 13) Object.assign(t, { kind: 'castleWall', landscape: 'castle', greatBuilding: true, blocked: true }); },
    tower: (t) => { if (t.x >= 13) Object.assign(t, { elev: 4, towerAir: true }); },
    water: (t) => { if (t.x >= 13) Object.assign(t, { kind: 'lakeWater', blocked: true }); },
  };
  for (const [name, build] of Object.entries(cases)) { const { g, d } = plain(build); assert.ok(!grab(g, d)?.climb, name); }
  const rock = plain((t) => { if (t.x >= 13) Object.assign(t, { kind: 'crag', blocked: true }); }); assert.ok(grab(rock.g, rock.d)?.climb, 'plain rock is climbed');
  const face = plain((t) => { if (t.x >= 13) Object.assign(t, { kind: 'castleCourt', landscape: 'castle', greatBuilding: true, elev: 5, pentagon: 'outer', pentRoof: true, structure: 'buildingRoof' }); });
  assert.ok(grab(face.g, face.d)?.climb, 'a Pentagon\'s outer face is climbed (as the cling)');
  let hi = 0; for (let i = 0; i < 300 && face.g.wallCling; i++) { face.d.step(0, -1); hi = Math.max(hi, face.g.skyAir || 0); }
  assert.ok(hi <= face.g.clingPentagonCap() + 1e-6, `never up to the Pentagon's roof (${hi} <= ${face.g.clingPentagonCap()})`);
  assert.ok(face.g.elevationHere(face.g.player.x, face.g.player.y) < 5, 'never onto it');
});

test('the robot and the power suit ride it up the wall too', () => {
  for (const form of ['robot', 'suit']) {
    const { g, d } = plain(cliff(9), { form }); assert.ok(g.mechUp(), `${form} is up`);
    assert.ok(grab(g, d)?.climb, `${form}: a jump grabs`); const z0 = g.skyAir; d.hold(500, 0, -1); assert.ok(g.skyAir > z0 + .5, `${form}: climbs`);
    const hp = g.player.hp; d.step(0, 0); d.hold(3000); assert.ok(grounded(g, d) && g.player.hp === hp, `${form}: slides down unhurt`);
  }
});

test('exact resume mid-climb and mid-slide: the same hold, height and clock; with the wall gone, set down on the ground unhurt', () => {
  const { s, g, d } = plain(cliff(9)); grab(g, d); d.hold(900, 0, -1);
  const before = { x: g.player.x, y: g.player.y, sky: g.skyAir, cling: g.savedWallCling(), t: g.rigClimbT };
  assert.equal(before.cling.climb, true);
  g.exportSnapshot(d.now()); const saved: any = migrateSave(structuredClone(s)), rt = saved.session.playerRuntime;
  assert.equal(saved.version, 14); assert.deepEqual(rt.wallCling, before.cling, 'the climb, additively'); assert.ok(Math.abs(rt.rigClimbT - before.t) < 1e-9, 'and its clock');
  g.wallCling = null; g.rigClimbT = 0; g.skyAir = null;
  g.rigClimbT = rt.rigClimbT; g.restoreWallCling(rt.wallCling, rt.wallKick, d.now(), rt.wallHolds);
  assert.deepEqual({ x: g.player.x, y: g.player.y, sky: g.skyAir, cling: g.savedWallCling(), t: g.rigClimbT }, before, 'exactly as saved');
  d.hold(300, 0, -1); assert.ok(g.wallCling?.climb && g.skyAir > before.sky, 'and climbs on');
  // mid-slide: it slides on
  d.step(0, 0); d.hold(100); const mid = g.savedWallCling(); assert.ok(mid.slide && mid.vs > 0);
  g.exportSnapshot(d.now()); const s2: any = migrateSave(structuredClone(s)); g.wallCling = null; g.restoreWallCling(s2.session.playerRuntime.wallCling, null, d.now(), 0);
  assert.deepEqual(g.savedWallCling(), mid, 'mid-slide, as saved'); const hp = g.player.hp; d.hold(3000); assert.ok(grounded(g, d) && g.player.hp === hp, 'and down unhurt');
  // a fresh Game on the generated section (no such wall there): set down, no fall
  const r: any = new Game(structuredClone(saved), d.now() + 5000); assert.equal(r.wallCling, null); assert.ok(!(d.now() + 5000 < (r.jumpUntil || 0)), 'on the ground');
  const rd = driver(r, d.now() + 5000); for (let i = 0; i < 30; i++) rd.step(); assert.ok(!r.fall, 'set down, not dropped');
});
