// Treasure annex coffin doors (Tim, 2026-12-09: "The treasure annex doors could be open coffins that have pristine watcher
// symbols"; "The symbols could be illuminated within a dark coffin"). Presentation only: a woken annex's doorways stand as dark
// open sarcophagi with the Watcher's sigil lit inside, in both views. Nothing in the plan, the tiles, the objects or the save moves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, generatePinnedDungeon } from '../src/game.ts';
import { TREASURE_ANNEX, annexSite, treasureAnnexTick, treasureAnnexAct } from '../src/treasure-annex.ts';
import { ANNEX_COFFIN, annexCoffinDoors, annexCoffinDraws, drawAnnexCoffin, drawAnnexTile } from '../src/treasure-annex-render.ts';
import { CLOSE_VIEW_PROP_MODELS, ANNEX_COFFIN_MODEL, modelSupported, modelTriangleCount, MESH_FLOATS } from '../src/close-view-models.ts';
import { CLOSE_VIEW_PROPS, closeViewPropPose } from '../src/close-view.ts';
import { CLOSE_VIEW_ACTOR_LOOK } from '../src/close-view-gl.ts';
import { SIGIL_CELLS } from '../src/watcher.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset: () => {} };
const save = (seed) => { const s: any = freshSave(); s.seed = seed; return s; };
const js = (v) => JSON.stringify(v);
const pinned = (seed, id) => { const s = save(seed); s.consequences.dungeons[id] = { treasureAnnex: TREASURE_ANNEX.version }; return generatePinnedDungeon(s, id); };
function annexOf(type, seed = 'COFFIN') {
  for (let k = 0; k < 400; k++) { const id = `dungeon:${seed}:g1:${3 + (k % 17)}:${-2 - Math.floor(k / 17)}:dungeon-gate`; if (pinned(seed, id).treasureAnnex?.type === type) return { seed, id }; }
  throw new Error(`no ${type} annex for ${seed}`);
}
function enter(seed, id) {
  const s = save(seed); s.consequences.dungeons[id] = { treasureAnnex: TREASURE_ANNEX.version };
  Object.assign(s.session, { area: 'overworld', rx: 3, ry: -2, x: 16, y: 16 }); Object.assign(s.position, { area: 'overworld', rx: 3, ry: -2, x: 16, y: 16 });
  const g: any = new Game(s, 0); g.installSystems(); s.session.activeDungeonId = id; s.session.dungeonReturn = { rx: 3, ry: -2, x: 16, y: 16 }; g.loadArea('dungeon', false);
  return { s, g, plan: g.map.treasureAnnex };
}
const step = (g, t) => g.update(.016, idle, t);
// a canvas that records what it was asked
function recorder() {
  const log: any[] = [], ctx: any = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => { log.push(String(k)); }), set: (o, k, v) => { o[k] = v; if (k === 'globalAlpha' || k === 'fillStyle' || k === 'strokeStyle') log.push(`${String(k)}=${v}`); return true; } });
  return { ctx, log };
}
const AHEAD = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const parts = () => CLOSE_VIEW_PROP_MODELS.annexCoffin as any[];
const colour = (p) => (Math.round(p.mesh[6] * 255) << 16) | (Math.round(p.mesh[7] * 255) << 8) | Math.round(p.mesh[8] * 255);
const luma = (c) => .3 * (c >> 16) + .59 * ((c >> 8) & 255) + .11 * (c & 255);

test('Close View: the coffin door is a supported prop model, inside the budget, a dark case with the Watcher\'s sigil lit inside', () => {
  assert.ok(modelSupported('annexCoffin')); const tris = modelTriangleCount('annexCoffin'); assert.ok(tris <= 256, `${tris} triangles`);
  assert.equal(CLOSE_VIEW_PROPS.objects.annexCoffin, 'annexCoffin', 'mapped as a prop (CLOSE_VIEW_PROPS)');
  const E = new Set(CLOSE_VIEW_ACTOR_LOOK.emissive), lit = parts().filter((p) => E.has(colour(p))), dark = parts().filter((p) => !E.has(colour(p)));
  assert.equal(lit.length, 1, 'one lit part: the sigils'); assert.equal(colour(lit[0]), ANNEX_COFFIN_MODEL.light); assert.equal(ANNEX_COFFIN_MODEL.light, 0xc58cff, 'the Watcher\'s violet, lit from within');
  for (const p of dark) assert.ok(luma(colour(p)) < 40, `the case is dark (${colour(p).toString(16)})`);
  // the sigil is watcher.ts SIGIL_CELLS: each row's run of cells one quad, three times (the great one and one each side)
  const rows = new Map(); for (const { dx, dy } of SIGIL_CELLS) rows.set(dy, [...(rows.get(dy) || []), dx]);
  let runs = 0; for (const xs of rows.values()) { xs.sort((a, b) => a - b); runs += xs.filter((x, i) => i === 0 || x !== xs[i - 1] + 1).length; }
  assert.equal(lit[0].mesh.length / MESH_FLOATS / 3, runs * 2 * 3, 'three sigils of SIGIL_CELLS runs');
  // walked through: nothing solid (case, lining, lid) stands in the walkway below the head, and the lid stands to the left (+y)
  const M = ANNEX_COFFIN_MODEL; let lidY = Infinity;
  for (const p of dark) for (let o = 0; o < p.mesh.length; o += MESH_FLOATS) { const x = p.mesh[o], y = p.mesh[o + 1], z = p.mesh[o + 2];
    if (z < M.height - .2) assert.ok(Math.abs(y) >= M.foot - M.rim - .02, `a clear walkway (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`);
    assert.ok(z >= -1e-6 && z <= M.height + .01, 'standing on the floor, under its height'); if (colour(p) === M.lid) lidY = Math.min(lidY, y); }
  assert.ok(lidY >= M.shoulder - .06, 'the lid is swung aside, off the walkway');
  const glow = CLOSE_VIEW_PROPS.glow.annexCoffin; assert.ok(glow[2] > glow[0] && glow[0] > glow[1], 'its light on the floor is violet');
});

test('the coffin stands across its doorway, open toward the way in, and does not move (nothing to hold still under reduced motion)', () => {
  for (let dir = 0; dir < 4; dir++) {
    const plan: any = { id: `p${dir}`, dir, style: 'ember', door: { x: 5, y: 6 }, gate: { x: 5 + AHEAD[dir][0] * 4, y: 6 + AHEAD[dir][1] * 4 } };
    const [door, gate] = annexCoffinDoors(plan); assert.equal(door.where, 'door'); assert.equal(gate.where, 'gate'); assert.equal(door.kind, 'annexCoffin');
    assert.ok(Math.abs(Math.cos(door.yaw) - AHEAD[dir][0]) < 1e-9 && Math.abs(Math.sin(door.yaw) - AHEAD[dir][1]) < 1e-9, 'the model\'s +x (its way through) points into the annex');
    const a = closeViewPropPose('annexCoffin', door, 0), b = closeViewPropPose('annexCoffin', door, 7777), q = closeViewPropPose('annexCoffin', door, 7777, true);
    assert.deepEqual(a, b); assert.deepEqual(a, q); assert.equal(a.yaw, door.yaw); assert.equal(a.lift, 0); assert.equal(a.scale, 1);
    assert.strictEqual(annexCoffinDoors(plan)[0], door, 'made once per plan');
  }
});

test('the coffin doors stand only once the annex has woken (the door), and the lamp gate is the necropolis gate, open once it lets go', () => {
  const { seed, id } = annexOf('lamps'), { s, g, plan } = enter(seed, id), ctx = recorder().ctx;
  const before = js(g.map.tiles), objects = js(g.map.objects);
  assert.equal(annexCoffinDraws(ctx, g, 32, 0).length, 0, 'sealed: nothing (the crossing is as it was)');
  assert.equal(js(g.map.tiles), before, 'looking does not change the tiles'); assert.equal(js(g.map.objects), objects);
  g.player.x = plan.threshold.x; g.player.y = plan.threshold.y; step(g, 1000); assert.equal(annexSite(s, id).stage, 'woken');
  let live = annexCoffinDraws(ctx, g, 32, 1000); assert.deepEqual(live.map((d) => d.object.where), ['door', 'gate', 'slab'], 'woken: the door, and the sealed necropolis gate (its portal and its slab; was the door alone, the bars drawn in the tile)');
  const list = live, first = live[0]; live = annexCoffinDraws(ctx, g, 32, 1016); assert.strictEqual(live, list, 'the same list each frame'); assert.strictEqual(live[0], first, 'the same draw each frame');
  const lamps = plan.lamps.slice().sort((a, b) => a.order - b.order);
  for (const q of lamps) { const o = g.map.objects.find((p) => p.id === q.id); g.player.x = q.x; g.player.y = q.y; treasureAnnexAct(g, o, 'light', () => true); }
  assert.equal(annexSite(s, id).stage, 'open');
  live = annexCoffinDraws(ctx, g, 32, 2000); assert.deepEqual(live.map((d) => d.object.where), ['door', 'gate'], 'open: the necropolis gate stands open, its slab gone down (was: the gate a coffin too)');
  for (const d of live) { assert.equal(d.object.x, d.x); assert.equal(d.object.y, d.y); const t = g.map.tiles[d.y * g.map.width + d.x]; assert.equal(t.kind, 'annexArch'); assert.equal(t.blocked, false, 'walked through'); }
  // drawing them changes nothing of the game's
  const tiles = js(g.map.tiles), objs = js(g.map.objects), saved = js(s);
  for (const d of live) d.fn(); drawAnnexCoffin(ctx, live[0].object, 32, 5000, true);
  assert.equal(js(g.map.tiles), tiles); assert.equal(js(g.map.objects), objs); assert.equal(js(s), saved);
  assert.equal(g.map.objects.some((o) => o.kind === 'annexCoffin'), false, 'never a map object');
  g.area = 'overworld'; assert.equal(annexCoffinDraws(ctx, g, 32, 0).length, 0, 'only in its crossing');
});

test('Standard View: a dark case with the sigil lit inside, its light breathing slowly; steady under reduced motion', () => {
  const o = { x: 3, y: 4, side: 1, kind: 'annexCoffin' };
  const at = (now, quiet) => { const r = recorder(); drawAnnexCoffin(r.ctx, o, 32, now, quiet); return r.log; };
  assert.deepEqual(at(100, true), at(1900, true), 'reduced motion: the same frame at any time');
  assert.notDeepEqual(at(100, false), at(1500, false), 'it breathes otherwise');
  const log = at(0, false); assert.ok(log.includes(`fillStyle=${ANNEX_COFFIN.shell}`) && log.includes(`fillStyle=${ANNEX_COFFIN.inner}`), 'the dark case and its darker inside');
  assert.ok(log.includes(`strokeStyle=${ANNEX_COFFIN.sigil}`), 'the bright sigil'); assert.ok(luma(parseInt(ANNEX_COFFIN.shell.slice(1), 16)) < 40 && luma(parseInt(ANNEX_COFFIN.sigil.slice(1), 16)) > 200);
  // bounded: a fixed number of canvas calls a coffin, whenever it is drawn
  const n = log.length; for (let t = 0; t < 6000; t += 333) assert.equal(at(t, false).length, n);
  // the doorway's floor under it: still the annex tile, drawn by the annex painter
  assert.equal(drawAnnexTile(recorder().ctx, { kind: 'annexArch', annex: 'moonstone', detail: 2 }, 1, 1, 32, [], 4), true);
});

test('treasure annexes are unchanged: the same plans, tiles and rules (presentation only)', () => {
  const { seed, id } = annexOf('maze'), a = pinned(seed, id), b = pinned(seed, id);
  assert.equal(js(a.treasureAnnex), js(b.treasureAnnex)); assert.equal(js(a.tiles), js(b.tiles));
  const { g, plan } = enter(seed, id); g.player.x = plan.threshold.x; g.player.y = plan.threshold.y; step(g, 1000);
  const door = g.map.tiles[plan.door.y * g.map.width + plan.door.x]; assert.equal(door.kind, 'annexArch'); assert.equal(door.blocked, false);
  assert.equal(treasureAnnexTick(g, 1016), false);
});
