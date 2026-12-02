// The Strider Rig climbs walls with Stegosaur's Grip (Tim, 2026-11-30; strider-rig.ts STRIDER_RIG.wallClimb, game.ts rigClimb*).
// Riding with the Grip set, the stick pushed into a wall the cling could take grabs it (from the ground too) and climbs it: into the
// wall climbs, along it walks along, let go drops off as the cling's fall. 5 seconds of climbing until the rig stands on ground
// again; at most `maxRise` levels over where it set out, topping out onto a ledge it reaches. The cling's exclusions hold (the Great
// Castle, sealed towers, a Pentagon but its outer faces and never its roof). The robot and the power suit climb it too. Without
// the rig nothing changes: the ordinary cling is tests/wall-cling.test.ts, run unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { STRIDER_RIG } from '../src/strider-rig.ts';
import { WALL_CLING } from '../src/echoes.ts';

const DT = 1000 / 60, CL = STRIDER_RIG.wallClimb;
const inp = (x: number, y: number, jump = false) => { let j = jump; return { state: { x, y }, consume: (k: string) => k === 'jump' && j ? (j = false, true) : false, held: () => false }; };
function driver(g: any, t0 = 1000) {
  let t = t0; const step = (x = 0, y = 0, jump = false) => { t += DT; g.update(DT / 1000, inp(x, y, jump), t); g.enemies = []; g.player.hp = g.player.maxHp || 999; };
  return { step, hold: (ms: number, x = 0, y = 0) => { for (let i = 0; i < ms / DT; i++) step(x, y); }, now: () => t };
}
// An open plain on an overworld section (as tests/wall-cling.test.ts), riding the rig; `grip` sets Stegosaur's Grip.
function plain(build: (t: any) => void = () => {}, { grip = true, ride = true, form = 'wayfarer' } = {}) {
  const s: any = freshSave(); s.seed = 'RIG-CLIMB'; s.maxHp = 999; s.hp = 999;
  if (grip) { s.echoes.owned.wildStego = true; s.echoes.equipped = ['wildStego']; }
  s.consumables.striderRig = 1; s.striderRig = { v: 1, unlocked: true, riding: ride, dodges: 0, find: null };
  if (form !== 'wayfarer') s.mech = { built: true, active: true, mode: 'robot', plate: 100, fuel: 1, cooldown: 0, empowered: form === 'suit' };
  Object.assign(s.session, { area: 'overworld', rx: 5, ry: 5, x: 16, y: 16 });
  const g: any = new Game(s, 0); g.enemies = []; g.map.objects = []; g.map.enemySpawns = []; g.map.landscape = { version: 1, biome: 'plains', name: null };
  for (const t of g.map.tiles) { for (const k of ['structure', 'buildingId', 'environment', 'perch', 'pentagon', 'canopy', 'skyPlatform', 'towerAir', 'greatBuilding', 'wallSides', 'encSides']) delete t[k]; Object.assign(t, { kind: 'grass', blocked: false, elev: 0, slope: false, landscape: 'plains' }); build(t); }
  g.player.x = 11.5; g.player.y = 15; g.player.maxHp = 999; g.player.hp = 999;
  return { s, g, d: driver(g) };
}
const cliff = (h: number) => (t: any) => { if (t.x >= 13) t.elev = h; };
// walk right into the wall until the rig takes it (or 40 frames)
const grab = (g: any, d: any) => { for (let i = 0; i < 40 && !g.wallCling; i++) d.step(1, 0); return g.wallCling; };

test('riding with Stegosaur\'s Grip, pushing into a wall grabs it (from the ground) and climbs; only with the Grip, only riding', () => {
  const { g, d } = plain(cliff(4)); const c = grab(g, d);
  assert.ok(c && c.climb === true, 'the rig takes the wall'); assert.equal(c.nx, 1); const z0 = g.skyAir;
  d.hold(400, 1, 0); assert.ok(g.wallCling?.climb && g.skyAir > z0 + .4, `it climbs (${z0} -> ${g.skyAir})`);
  // up to the top: onto the plateau (4 levels), standing on it
  d.hold(3000, 1, 0); d.hold(400); assert.equal(g.wallCling, null); assert.ok(g.player.x > 12.6, `topped out onto the ledge (${g.player.x})`); assert.equal(g.elevationHere(g.player.x, g.player.y), 4);
  assert.ok(!(d.now() < (g.jumpUntil || 0)), 'and standing on it'); assert.equal(g.rigClimbT, 0, 'the clock back on ground');
  // without the Grip: no hold; not riding: walking into a wall is no cling either (a jump is, as ever)
  const none = plain(cliff(4), { grip: false }); assert.equal(grab(none.g, none.d), null, 'no Grip, no climb');
  const foot = plain(cliff(4), { ride: false }); assert.equal(grab(foot.g, foot.d), null, 'on foot a walk into a wall takes nothing');
  foot.d.step(1, 0, true); for (let i = 0; i < 40 && !foot.g.wallCling; i++) foot.d.step(1, 0); assert.ok(foot.g.wallCling && !foot.g.wallCling.climb, 'on foot the jump clings as before');
  // along the wall: the stick along it walks the rig along; let go drops off
  const al = plain(cliff(9)); grab(al.g, al.d); al.d.hold(200, 1, 0); const y0 = al.g.player.y; al.d.hold(300, .3, 1); assert.ok(al.g.wallCling?.climb && al.g.player.y > y0 + .2, `along the wall (${y0} -> ${al.g.player.y})`);
  al.d.step(0, 0); assert.equal(al.g.wallCling, null, 'let go: off the wall');
});

test('5 seconds of climbing until the rig stands on ground; at most maxRise levels; the clock resets only on the ground', () => {
  assert.equal(CL.seconds, 5); assert.ok(CL.maxRise >= WALL_CLING.maxRise);
  // a little way up (a drop of 4 levels or more is a fatal fall: landscape.ts fallDamage), then along the wall to and fro
  const { g, d } = plain(cliff(12)); grab(g, d); const t0 = d.now(); d.hold(250, 1, 0); assert.ok(g.skyAir > 0 && g.skyAir < 1);
  let most = 0; while (g.wallCling && d.now() - t0 < 7000) { d.step(.2, Math.floor((d.now() - t0) / 900) % 2 ? 1 : -1); most = Math.max(most, g.rigClimbT || 0); }
  const held = (d.now() - t0) / 1000; assert.ok(Math.abs(held - CL.seconds) < .1, `held ${held} s`); assert.ok(Math.abs(most - CL.seconds) < 1e-6, `the clock ran to its 5 s (${most})`);
  // the clock is kept in the air (a kick off the wall is no reset) and given back only on the ground
  const k = plain(cliff(12)); grab(k.g, k.d); k.d.hold(1000, 1, 0); const spent = k.g.rigClimbT; assert.ok(spent > .9);
  k.d.step(0, 0, true); assert.ok(k.g.wallKick && !k.g.wallCling, 'kicked off'); k.d.step(-1, 0); assert.ok(k.g.rigClimbT >= spent - 1e-9, 'kept in the air');
  k.d.hold(3000); assert.ok(!(k.d.now() < (k.g.jumpUntil || 0)) && !k.g.fall, 'landed'); assert.equal(k.g.rigClimbT, 0, 'reset on the ground');
  assert.ok(k.g.save.striderRig.riding, 'still riding'); k.g.player.x = 11.5; assert.ok(grab(k.g, k.d)?.climb, 'and it climbs again');
  // the peak: maxRise over the start
  const top = plain(cliff(12)); grab(top.g, top.d); let hi = 0; // (the drop from there, when the seconds run out, is a fatal fall: the climb is no protection)
  for (let i = 0; i < 280 && top.g.wallCling; i++) { top.d.step(1, 0); hi = Math.max(hi, top.g.skyAir || 0); }
  assert.ok(Math.abs(hi - CL.maxRise) < 1e-6, `up to ${CL.maxRise} levels (${hi})`);
});

test('the cling\'s exclusions: the Great Castle, a sealed tower\'s air, a Pentagon\'s walls and parapet; its outer face is climbed', () => {
  const cases: Record<string, (t: any) => void> = {
    pentagon: (t) => { if (t.x >= 13) Object.assign(t, { kind: 'pentWall', blocked: true, pentagon: 'wall' }); },
    parapet: (t) => { if (t.x >= 13) Object.assign(t, { kind: 'castleWall', landscape: 'castle', greatBuilding: true, blocked: true, elev: 5, pentagon: 'outer', pentParapet: true }); },
    castle: (t) => { if (t.x >= 13) Object.assign(t, { kind: 'castleWall', landscape: 'castle', greatBuilding: true, blocked: true }); },
    tower: (t) => { if (t.x >= 13) Object.assign(t, { elev: 4, towerAir: true }); },
    water: (t) => { if (t.x >= 13) Object.assign(t, { kind: 'lakeWater', blocked: true }); },
  };
  for (const [name, build] of Object.entries(cases)) { const { g, d } = plain(build); assert.equal(grab(g, d), null, name); }
  const rock = plain((t) => { if (t.x >= 13) Object.assign(t, { kind: 'crag', blocked: true }); }); assert.ok(grab(rock.g, rock.d)?.climb, 'plain rock is climbed');
  const face = plain((t) => { if (t.x >= 13) Object.assign(t, { kind: 'castleCourt', landscape: 'castle', greatBuilding: true, elev: 5, pentagon: 'outer', pentRoof: true, structure: 'buildingRoof' }); });
  assert.ok(grab(face.g, face.d)?.climb, 'a Pentagon\'s outer face is climbed (as the cling)');
  let hi = 0; for (let i = 0; i < 300 && face.g.wallCling; i++) { face.d.step(1, 0); hi = Math.max(hi, face.g.skyAir || 0); }
  assert.ok(hi <= face.g.clingPentagonCap() + 1e-6, `never up to the Pentagon's roof (${hi} <= ${face.g.clingPentagonCap()})`);
  assert.ok(face.g.elevationHere(face.g.player.x, face.g.player.y) < 5, 'never onto it');
});

test('the robot and the power suit ride it up the wall too', () => {
  for (const form of ['robot', 'suit']) {
    const { g, d } = plain(cliff(4), { form }); assert.ok(g.mechUp(), `${form} is up`);
    assert.ok(grab(g, d)?.climb, `${form}: grabs`); const z0 = g.skyAir; d.hold(500, 1, 0); assert.ok(g.skyAir > z0 + .5, `${form}: climbs`);
  }
});

test('exact resume mid-climb: the same hold, height and clock; with the wall gone, set down on the ground unhurt', () => {
  const { s, g, d } = plain(cliff(9)); grab(g, d); d.hold(900, 1, 0);
  const before = { x: g.player.x, y: g.player.y, sky: g.skyAir, cling: g.savedWallCling(), t: g.rigClimbT };
  assert.equal(before.cling.climb, true);
  g.exportSnapshot(d.now()); const saved: any = migrateSave(structuredClone(s)), rt = saved.session.playerRuntime;
  assert.equal(saved.version, 14); assert.deepEqual(rt.wallCling, before.cling, 'the climb, additively'); assert.ok(Math.abs(rt.rigClimbT - before.t) < 1e-9, 'and its clock');
  // into the same map (plain() rewrites the section in place), as the constructor resumes it
  g.wallCling = null; g.rigClimbT = 0; g.skyAir = null;
  g.rigClimbT = rt.rigClimbT; g.restoreWallCling(rt.wallCling, rt.wallKick, d.now(), rt.wallHolds);
  assert.deepEqual({ x: g.player.x, y: g.player.y, sky: g.skyAir, cling: g.savedWallCling(), t: g.rigClimbT }, before, 'exactly as saved');
  d.hold(300, 1, 0); assert.ok(g.wallCling?.climb && g.skyAir > before.sky, 'and climbs on');
  // a fresh Game on the generated section (no such wall there): set down, unhurt
  const r: any = new Game(structuredClone(saved), d.now() + 5000), hp = r.player.hp; assert.equal(r.wallCling, null); assert.ok(!(d.now() + 5000 < (r.jumpUntil || 0)), 'on the ground');
  const rd = driver(r, d.now() + 5000); for (let i = 0; i < 30; i++) { rd.step(); } assert.ok(!r.fall, 'no fall from the height: set down, not dropped'); assert.ok(hp > 0);
});
