// The Boss Forge's mounts, reworked (Tim, 2026-12-29): the Little Keel carries her sitting down inside it and the Hodback is a little
// mortar tank she rides with only her head and shoulders out of the hatch (both views: the rider cut at the rim, the near rim drawn
// over her); both go where the Triceratops goes (indoors where there is room, by the same rule paths); Beastmaster keeps them; foes can
// break the Hodback's Lay Course (each block has health, the save drops a broken block); Mortar Lob leaves the turret's muzzle.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { createCombatant } from '../src/combat.ts';
import { fallDamage } from '../src/landscape.ts';
import { MOUNT_BEASTS, FORGED_MOUNT_IDS, PERSISTENT_MOUNT_IDS, INDOOR_MOUNT_IDS, TRICERATOPS_INDOOR, BEASTMASTER, MOUNT_RIDE, indoorMount, beastmasterMount, beastmasterOffered, stableMount, startRide, ridingMount, mountById } from '../src/beast-mounts.ts';
import { FORGE_MOUNTS, ensureForgedRecord, forgeRiding, courseBetween, courseStrike, FORGE_POSE } from '../src/forge-mounts.ts';
import { FORGE_RIDER_ORDER, forgeRiderCut } from '../src/forge-mounts-render.ts';
import { drawMount, drawMountFront, MOUNT_DRAW } from '../src/beast-mounts-render.ts';
import { FORGE_MOUNT_MODELS } from '../src/forge-mounts-view.ts';
import { FIELD_PASSIVES } from '../src/lattice-fields.ts';
import { ensureLattice } from '../src/transit-lattice.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
function pad() { const held = new Set<string>(), pressed = new Set<string>(); return { held, pressed, input: { state: { x: 0, y: 0 }, consume: (k: string) => pressed.delete(k), held: (k: string) => held.has(k) } }; }
const flat = () => ({ width: 32, height: 32, exits: { west: 16, east: 16, north: 16, south: 16 }, tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'savannaGrass', elev: 0, blocked: false })), objects: [] as any[], enemySpawns: [] });
const foe = (g: any, id: string, x: number, y: number, extra = {}) => { const e = Object.assign(createCombatant('rootBrute', x, y), { id, hp: 5000, maxHp: 5000, speedMultiplier: 1e-6, damage: 0, cooldown: 99, meleePatterns: [], aggro: false }, extra); g.enemies.push(e); return e; };
// A keep's floor (tests/triceratops-indoors.test.ts): a big hall (x 1-10, y 1-12), a doorway at (11, 6), a three-wide corridor east of it.
function keep() {
  const width = 24, height = 16, tiles = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const hall = x >= 1 && x <= 10 && y >= 1 && y <= 12, door = x === 11 && y === 6, hallway = x >= 12 && x <= 22 && y >= 5 && y <= 7;
    tiles.push({ x, y, kind: hall || door || hallway ? 'dungeonFloor' : 'dungeonWall', elev: 0, blocked: !(hall || door || hallway), ...(door ? { doorway: true } : {}) });
  }
  return { width, height, tiles, objects: [], enemySpawns: [], exits: {} };
}
function indoors(seed = 'FORGE-INDOORS') {
  const s: any = freshSave(); s.seed = seed; const g: any = new Game(s, 0); g.area = 'dungeon'; g.map = keep(); g.enemies = []; g.builds = []; g.projectiles = [];
  s.session.activeDungeonId = 'keep-test'; Object.assign(g.player, { x: 5, y: 6, facing: 'right', hp: s.maxHp }); s.lastAim = { x: 1, y: 0 };
  return g;
}
function outdoors(beast: string, map: any = flat()) {
  const save: any = freshSave(); save.seed = 'FORGE-LOOK'; const g: any = new Game(save, 0); g.map = map; g.enemies = []; g.builds = []; g.projectiles = []; g.tickWorldBeasts = () => {};
  Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: save.maxHp, stamina: save.maxStamina }); save.lastAim = { x: 1, y: 0 };
  const m = stableMount(save, beast).mount; ensureForgedRecord(m); startRide(save, m.id); g._mountHp = g.player.hp;
  return { g, m, save, ...pad(), t: { now: 1000 } };
}
const run = (W: any, ms: number) => { for (let i = 0; i < ms; i += 50) { W.t.now += 50; W.g.update(.05, W.input, W.t.now); } };

// ------------------------------------------------------------------------------------------------ where they may go: the Triceratops's rules
test('one rule path: the forged mounts are indoor mounts beside the Triceratops; the caught mounts stay outdoors', () => {
  assert.deepEqual([...INDOOR_MOUNT_IDS], [...PERSISTENT_MOUNT_IDS, ...FORGED_MOUNT_IDS]);
  for (const b of ['triceratops', 'hodback', 'littleKeel']) assert.equal(indoorMount({ beast: b }), true, b);
  for (const b of ['briarStag', 'stalker', 'crimsonTyrant']) assert.equal(indoorMount({ beast: b }), false, b);
  const src = readFileSync(new URL('../src/game.ts', import.meta.url), 'utf8');
  assert.ok(!/isBeastHotelId\(this\.save\.session\.activeDungeonId\) && persistentMount/.test(src), 'the Beast Hotel reads indoorMount, not the Triceratops alone');
});

test('indoors: a forged mount answers in the hall, refuses the corridor and the doorway (the Triceratops\'s messages), and is ridden there for real', () => {
  for (const beast of FORGED_MOUNT_IDS) {
    const g = indoors(), m = stableMount(g.save, beast).mount; ensureForgedRecord(m);
    g.player.x = 15; let r = g.summonMount(m.id); assert.equal(r.ok, false); assert.equal(r.message, TRICERATOPS_INDOOR.cramped, `${beast}: the corridor`);
    g.player.x = 11; r = g.summonMount(m.id); assert.equal(r.message, TRICERATOPS_INDOOR.cramped, `${beast}: the doorway`);
    g.player.x = 5; r = g.summonMount(m.id); assert.ok(r.ok, r.message); assert.equal(g.save.mounts.riding, m.id);
    assert.equal(g.mountRide()?.id, m.id, 'ridden indoors: drawn, moved and fought as outside'); assert.equal(forgeRiding(g)?.id, m.id, 'its moves are hers');
    for (let i = 0; i < 10; i++) g.tickMount(.05); assert.equal(g.save.mounts.riding, m.id, 'the hall is roomy');
    g.player.x = 14; g.tickMount(.05); assert.equal(g.save.mounts.riding, null, 'into the corridor: she climbs down'); assert.equal(g.message, TRICERATOPS_INDOOR.climbDown);
    // a hold of Act indoors calls the one she rode last
    g.player.x = 5; assert.ok(g.mountCallable()); r = g.actMount(); assert.ok(r?.ok, r?.message); assert.equal(g.save.mounts.riding, m.id);
  }
  // the Triceratops is ridden indoors for real too now (it had been in the save but drawn and moved as on foot); a caught mount still waits outside
  const g = indoors(), t = stableMount(g.save, 'triceratops').mount; assert.ok(g.summonMount(t.id).ok); assert.equal(g.mountRide()?.id, t.id);
  const h = indoors(), stag = stableMount(h.save, 'briarStag').mount; const r = h.summonMount(stag.id); assert.equal(r.ok, false); assert.match(r.message, /Mounts cannot be ridden in here/);
});

test('indoors its moves work: Trowel Smack strikes, a course is laid and keyed to the floor it stands on', () => {
  const g = indoors(), m = stableMount(g.save, 'hodback').mount; ensureForgedRecord(m); assert.ok(g.summonMount(m.id).ok);
  const e = foe(g, 'imp', 6.3, 6); const W: any = { g, ...pad(), t: { now: 1000 } }; run(W, 50); W.pressed.add('spell'); run(W, 50);
  assert.ok(e.hp < 5000, 'the smack struck indoors'); g.enemies = []; m.cd = {};
  g.player.x = 4; g.player.y = 6; W.pressed.add('spell2'); run(W, 50);
  assert.ok(m.course, 'a course stands'); assert.match(m.course.at, /^in:/, 'keyed to this floor'); assert.equal(m.course.hp.length, m.course.cells.length);
  assert.equal(migrateSave(JSON.parse(JSON.stringify(g.save))).mounts.stable.find((q: any) => q.beast === 'hodback').course.at, m.course.at, 'the indoor key survives normalising');
});

test('terraces and falls: a forged mount costs what a walker does on the same steps (the riders\' rule, game.ts FALL_MODES.mount)', () => {
  const W = 32, ROW = 27, HZ = 60;
  const inp = (x: number) => ({ state: { x, y: 0 }, consume: () => false, held: () => false });
  function game(who: string) {
    const s: any = freshSave(); s.seed = 'ROOF'; s.maxHp = 100; Object.assign(s.session, { area: 'overworld', rx: -2, ry: 0, x: 16, y: 16 });
    const g: any = new Game(s, 0); g.enemies = []; g.map.enemySpawns = [];
    if (who !== 'foot') { const m = stableMount(g.save, who).mount; ensureForgedRecord(m); assert.ok(g.summonMount(m.id).ok); assert.ok(g.mountRide(), 'mounted'); }
    for (let y = ROW - 2; y <= ROW + 1; y++) for (let x = 1; x <= 28; x++) Object.assign(g.map.tiles[y * W + x], { kind: 'ash', blocked: false, elev: [3, 1, 0][Math.min(2, x - 1)], slope: false, environment: undefined, structure: undefined, buildingId: undefined, chasm: undefined, canopy: undefined, skyPlatform: undefined });
    g.player.x = 1.1; g.player.y = ROW - .25; return g;
  }
  function ride(g: any) { g.update(1 / HZ, inp(0), 4000); g.enemies = []; g.player.hp = g.save.maxHp; const hp0 = g.player.hp; let t = 5000, low = hp0; for (let i = 0; i < HZ * 3; i++) { t += 1000 / HZ; g.update(1 / HZ, inp(1), t); g.enemies = []; low = Math.min(low, g.player.hp); } return { lost: hp0 - low, seated: !!g.mountRide() }; }
  const foot = ride(game('foot'));
  for (const b of FORGED_MOUNT_IDS) { const r = ride(game(b)); assert.ok(r.lost <= foot.lost, `${b}: ${r.lost} lost, a walker ${foot.lost}`); assert.equal(r.seated, true, `${b}: still riding`); }
  assert.ok(fallDamage(3, 100) > 0);
});

test('a forged mount\'s leap dodges nothing, as every mount\'s: no i-frames, not a dodge', () => {
  const W = outdoors('littleKeel'), { g } = W, p = g.player; run(W, 100); const inv = p.invulnerableUntil || 0, dodge = p.dodgeUntil || 0;
  W.pressed.add('jump'); run(W, 50); assert.ok(g.mountLeap(W.t.now), 'a mount\'s leap'); for (let i = 0; i < 6; i++) { assert.equal(p.invulnerableUntil || 0, inv); assert.equal(p.dodgeUntil || 0, dodge); run(W, 50); }
});

// ------------------------------------------------------------------------------------------------ Beastmaster
test('Beastmaster keeps the forged mounts: its table names them, it is offered for one, and its text says so', () => {
  assert.deepEqual([...BEASTMASTER.mounts], [...PERSISTENT_MOUNT_IDS, ...FORGED_MOUNT_IDS]); assert.ok(Object.isFrozen(BEASTMASTER.mounts));
  for (const b of FORGED_MOUNT_IDS) assert.equal(beastmasterMount({ beast: b }), true);
  assert.equal(beastmasterMount({ beast: 'briarStag' }), false, 'a caught mount keeps its riding life');
  const s: any = freshSave(); assert.equal(beastmasterOffered(s), false); stableMount(s, 'hodback'); assert.equal(beastmasterOffered(s), true, 'a forged mount alone is enough');
  assert.match(FIELD_PASSIVES.beastmaster.text, /forged mounts/);
});

function bmWorld(beast: string, set = true) {
  const W = outdoors(beast), s = W.save; s.level = 40; s.perception.aperture = 3255; s.farArray = { listeners: 1 }; ensureLattice(s); if (set) s.lattice.passives = [BEASTMASTER.key];
  return W;
}
test('with Beastmaster a heavy blow never throws her from a forged mount; without it, it does (MOUNT_RIDE.knockoff)', () => {
  for (const beast of FORGED_MOUNT_IDS) {
    const W = bmWorld(beast), { g, m, save } = W; run(W, 50); assert.equal(save.mounts.beastmaster?.with, m.id, 'remembered while ridden');
    g.player.hp = save.maxHp * (1 - MOUNT_RIDE.knockoff - .1); run(W, 50); assert.equal(ridingMount(save)?.id, m.id, `${beast}: still riding`);
    const O = bmWorld(beast, false); run(O, 50); O.g.player.hp = O.save.maxHp * (1 - MOUNT_RIDE.knockoff - .1); run(O, 50); assert.equal(ridingMount(O.save), null, `${beast}: thrown off without it`);
  }
});

test('with Beastmaster a forged mount set down by anything but her choice comes back for her; climbing down herself, it waits; the record round-trips', () => {
  const W = bmWorld('hodback'), { g, m, save } = W; run(W, 50);
  let blocked = true; const real = g.mountBlock.bind(g); g.mountBlock = (q: any) => (blocked ? 'Get out of the water first.' : real(q));
  run(W, 50); assert.equal(ridingMount(save), null, 'set down'); run(W, 500); assert.equal(ridingMount(save), null, 'not while blocked');
  blocked = false; run(W, Math.ceil(BEASTMASTER.returnSeconds * 1000) + 150); assert.equal(ridingMount(save)?.id, m.id, 'back on it'); assert.match(g.message, /comes back for you/);
  // after her death too
  g.player.hp = 0; run(W, 50); assert.equal(ridingMount(save), null); g.recoverFromDeath(W.t.now + 100); g.map = flat(); g.enemies = []; g.area = 'overworld'; Object.assign(g.player, { x: 10, y: 10 });
  run(W, Math.ceil(BEASTMASTER.returnSeconds * 1000) + 300); assert.equal(ridingMount(save)?.id, m.id, 'it came back where she woke');
  const back = deserializeSave(serializeSave(save)); assert.equal(back.mounts.beastmaster.with, m.id, 'the remembered forged mount survives a reload');
  g.actMount(); assert.equal(ridingMount(save), null); assert.equal(save.mounts.beastmaster.with, null, 'her own choice: forgotten'); run(W, 3000); assert.equal(ridingMount(save), null, 'it waits');
});

// ------------------------------------------------------------------------------------------------ the course breaks
test('Lay Course blocks have health: a foe\'s blow or shot across one chips it instead of her; at nothing it drops and leaves the saved course', () => {
  const C = FORGE_MOUNTS.hodback.moves.course; assert.ok(C.block.hp > 0 && C.block.hp < 1 && C.block.self > 0 && C.block.self <= 1);
  const W = outdoors('hodback'), { g, m, save } = W; run(W, 50); W.pressed.add('spell2'); run(W, 50);
  assert.deepEqual(m.course.hp, [1, 1, 1], 'three whole blocks'); const whole = C.block.hp * save.maxHp;
  const brute = foe(g, 'brute', 15, 10); assert.deepEqual({ ...courseBetween(g, brute) }, { x: 12, y: 10 }, 'the middle block stands between');
  const hp = g.player.hp; assert.equal(g.packHurt(brute, whole * .4, {}, W.t.now + 5), false, 'the stone takes it'); assert.equal(g.player.hp, hp, 'not her');
  const i = m.course.cells.findIndex((q: number[]) => q[0] === 12 && q[1] === 10); assert.ok(Math.abs(m.course.hp[i] - .6) < 1e-9, `chipped (${m.course.hp[i]})`);
  g.packHurt(brute, whole * .7, {}, W.t.now + 10); assert.equal(m.course.cells.length, 2, 'broken: dropped from the course'); assert.equal(m.course.hp.length, 2, 'its health in step');
  assert.equal(g.map.tiles[10 * 32 + 12].forgeCourse, undefined, 'its tile is open again'); assert.ok(!g.map.tiles[10 * 32 + 12].perch);
  assert.equal(courseBetween(g, brute), null, 'the way is open: the next blow is hers');
  // a hostile shot into a block is absorbed by it and chips it
  const j = m.course.cells.findIndex((q: number[]) => q[1] === 9), [sx, sy] = m.course.cells[j];
  g.projectiles.push({ id: 'bolt', x: sx + 2.5, y: sy + .5, dx: -1, dy: 0, speed: 8, life: 2, age: 0, damage: whole * .25, hostile: true, hits: {}, path: 'straight' }); g.enemies = [];
  run(W, 500); assert.ok(Math.abs(m.course.hp[m.course.cells.findIndex((q: number[]) => q[0] === sx && q[1] === sy)] - .75) < 1e-9, 'the shot chipped it');
  // her own Trowel Smack reaching a block chips it by block.self of the blow
  const before = m.course.hp.slice(); m.cd = {}; W.pressed.add('spell'); run(W, 50);
  assert.ok(m.course.hp.some((v: number, k: number) => v < before[k]), 'her smack chipped her own stone');
  const chip = FORGE_MOUNTS.hodback.moves.smack.damage * C.block.self / whole; assert.ok(m.course.hp.every((v: number, k: number) => Math.abs(before[k] - v) < 1e-9 || Math.abs(before[k] - v - chip) < 1e-9));
  // the last block broken: the course is gone
  for (const [x, y] of m.course.cells.slice()) courseStrike(g, x, y, whole * 2); assert.equal(m.course, null); assert.equal(g.map.tiles.filter((t: any) => t.forgeCourse).length, 0);
});

test('the course\'s health in the save: additive, normalised (a broken block dropped, an old record whole), and an exact round trip', () => {
  const W = outdoors('hodback'), { g, m, save } = W; run(W, 50); W.pressed.add('spell2'); run(W, 50);
  const brute = foe(g, 'brute', 15, 10); g.packHurt(brute, FORGE_MOUNTS.hodback.moves.course.block.hp * save.maxHp * .5, {}, W.t.now + 5);
  const back = deserializeSave(serializeSave(save)), q = back.mounts.stable.find((o: any) => o.beast === 'hodback');
  assert.deepEqual(q.course.cells, m.course.cells); assert.deepEqual(q.course.hp, m.course.hp, 'each block\'s health, exactly'); assert.equal(back.version, 14);
  const raw = JSON.parse(JSON.stringify(save)), r = raw.mounts.stable.find((o: any) => o.beast === 'hodback');
  r.course.hp = [0, .5, 'x']; r.course.extra = 'kept'; const n = migrateSave(raw).mounts.stable.find((o: any) => o.beast === 'hodback');
  assert.equal(n.course.cells.length, 2, 'a block at nothing is gone'); assert.deepEqual(n.course.hp, [.5, 1], 'a junk value reads as whole'); assert.equal(n.course.extra, 'kept', 'unknown fields kept');
  delete r.course.hp; r.course.cells = [[12, 9], [12, 10]]; const old = migrateSave(JSON.parse(JSON.stringify(raw))).mounts.stable.find((o: any) => o.beast === 'hodback');
  assert.deepEqual(old.course.hp, [1, 1], 'a record from before blocks broke reads as whole');
  r.course.hp = [0, 0]; assert.equal(migrateSave(JSON.parse(JSON.stringify(raw))).mounts.stable.find((o: any) => o.beast === 'hodback').course, null, 'every block broken: no course');
});

// ------------------------------------------------------------------------------------------------ the look: the rider sits down in it
function recorder() { const ops: string[] = []; const ctx: any = new Proxy({}, { get: (o: any, k: string) => (k in o ? o[k] : typeof k === 'string' ? (...a: any[]) => { ops.push(k); } : undefined), set: (o: any, k, v) => { o[k] = v; return true; } }); return { ops, ctx }; }
test('the rider cut: she is drawn only above the rim (Standard View), the near rim drawn over her after, and the Close View card cut the same way with no rim of its own', () => {
  const s = 32, p = { x: 5, y: 5, facing: 'right', walkPhase: 0 };
  for (const b of FORGED_MOUNT_IDS) {
    const R = (FORGE_MOUNTS as any)[b].rider, seat = MOUNT_BEASTS[b].seat;
    // her feet are down inside it, the cut a little over them: her lower half hidden, her upper body (the Keel) or head and shoulders (the Hodback) shown
    assert.ok(seat < R.clip && R.clip - seat <= .35, `${b}: the cut ${R.clip} over her feet at ${seat}`); assert.ok(R.card <= (R.rim ?? R.hatch) + 1e-9 && R.card > seat, `${b}: the card's cut, never over the rim or hatch`); // (2026-12-29 beetle pass: the Hodback's card cut raised to its hatch top)
    assert.equal(forgeRiderCut(b), R.clip); assert.equal(forgeRiderCut(b, true), R.card);
    const { ops, ctx } = recorder(); const seatInfo = drawMount(ctx, { id: 'x', beast: b }, p, s, 0, 0, true);
    assert.ok(ops.length > 20, 'the body drawn under her'); assert.equal(seatInfo.up, seat * s);
    assert.ok(Math.abs(seatInfo.clip - ((p.y + .8) * s - R.clip * s)) < 1e-9, `${b}: cut at the rim (${seatInfo.clip})`);
    const n = ops.length; drawMountFront(ctx); assert.ok(ops.length > n + 2, `${b}: the near rim over her (${ops.length - n} ops)`);
    const m = ops.length; drawMountFront(ctx); assert.equal(ops.length, m, 'drawn once');
    // the Close View card: the model draws the mount; the card keeps her, cut at `card`, and no rim (the model's stands in front of the card)
    MOUNT_DRAW.skipForged = true; try { const c = recorder(); const info = drawMount(c.ctx, { id: 'x', beast: b }, p, s, 0, 0, true);
      assert.equal(c.ops.length, 0); assert.ok(Math.abs(info.clip - ((p.y + .8) * s - R.card * s)) < 1e-9); drawMountFront(c.ctx); assert.equal(c.ops.length, 0, 'no rim on the card'); } finally { MOUNT_DRAW.skipForged = false; }
    // other mounts are drawn whole
    const t = recorder(); assert.ok(!Number.isFinite(drawMount(t.ctx, { id: 'y', beast: 'briarStag' }, p, s, 0, 0, true).clip));
  }
  assert.deepEqual([...FORGE_RIDER_ORDER.littleKeel.front], ['lip', 'merlonsFront']); assert.deepEqual([...FORGE_RIDER_ORDER.hodback.front], ['hatchFront']);
  // renderer.ts clips the rider at the cut and restores after her (both views paint her through it)
  const src = readFileSync(new URL('../src/renderer.ts', import.meta.url), 'utf8'), a = src.indexOf('const riderCut = seatInfo && Number.isFinite(seatInfo.clip)'), b2 = src.indexOf('if (riderCut && !cardCut) ctx.restore();'), front = src.indexOf('if (seatInfo) drawMountFront(ctx);'), early = src.indexOf('const cardCutEarly'), late = src.indexOf('if (cardCut) ctx.restore(); if (seatInfo) drawMountFront(ctx);');
  assert.ok(a > 0 && b2 > a && front > b2, 'cut, her, restore, then the front'); // (2026-12-29 beetle pass: the Close View card's cut opens earlier and holds through her gear, edited deliberately)
  assert.ok(early > 0 && early < a && late > b2, 'the Close View card: cut before her back gear, restored just before the front');
  assert.match(src.slice(a, a + 300), /ctx\.clip\(\)/);
});

test('the Close View models: the Keel hollow (its walk round the rim, a dark well below it); the Hodback\'s barrel along its heading and a hatch ring', () => {
  const hex = (c: number) => [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
  const verts = (kind: string, colour: number) => { const [r, g, b] = hex(colour), out: number[][] = []; for (const pt of (FORGE_MOUNT_MODELS as any)[kind]) for (let i = 0; i < pt.mesh.length; i += 9) if (Math.abs(pt.mesh[i + 6] - r) < 1e-6 && Math.abs(pt.mesh[i + 7] - g) < 1e-6 && Math.abs(pt.mesh[i + 8] - b) < 1e-6) out.push([pt.mesh[i] + pt.px, pt.mesh[i + 1], pt.mesh[i + 2] + pt.pz]); return out; };
  const K = FORGE_MOUNTS.littleKeel, Hb = FORGE_MOUNTS.hodback;
  for (const kind of ['littleKeel', 'littleKeelLo']) {
    const well = verts(kind, parseInt(K.view.well.slice(1), 16)); assert.ok(well.length > 0, `${kind}: a well`);
    const top = Math.max(...well.map((v) => v[2])); assert.ok(top < K.rider.card && Math.abs(top - K.rider.cardSeat) < .1, `${kind}: the well (${top}) under the card's cut, at her seated feet`);
  }
  for (const kind of ['hodback', 'hodbackLo']) {
    const barrel = verts(kind, parseInt(Hb.view.barrel.slice(1), 16)).filter((v) => v[0] > .4); assert.ok(barrel.length > 0, `${kind}: a barrel`); // (the iron strap round the hull is the barrel's iron too)
    assert.ok(Math.max(...barrel.map((v) => v[0])) > .6, `${kind}: forward along +X`); assert.ok(Math.abs(Math.max(...barrel.map((v) => v[1]))) < .12, 'on the centre line');
    const ring = verts(kind, parseInt(Hb.view.plate.slice(1), 16)); assert.ok(Math.abs(Math.max(...ring.map((v) => v[2])) * Hb.size - Hb.rider.hatch) < 1e-6, `${kind}: the hatch ring up to ${Hb.rider.hatch} at its size`);
  }
});

test('Mortar Lob leaves the turret\'s muzzle (along the aim and up) and turns the turret to the aim', () => {
  const W = outdoors('hodback'), { g, save } = W; save.lastAim = { x: 0, y: 1 }; g.player.facing = 'down'; run(W, 50); W.pressed.add('spell3'); run(W, 50);
  const S = g.hodMortar.shells.find((q: any) => q.on), M = FORGE_MOUNTS.hodback.moves.lob.muzzle; assert.ok(S, 'a shell in the air');
  const cx = g.player.x + .5, cy = g.player.y + .45; assert.ok(Math.abs(S.oy - (cy + M.forward)) < .2 && Math.abs(S.ox - cx) < .2, `from the muzzle (${S.ox}, ${S.oy})`); assert.equal(S.oz, M.height);
  assert.ok(S.z > 0, 'up off the ground'); assert.ok(FORGE_POSE.ay > .9, 'the turret turned to the aim');
  run(W, 3000); assert.equal(g.hodMortar.shells.filter((q: any) => q.on).length, 0, 'it lands');
  void mountById; void idle;
});

// ------------------------------------------------------------------------------------------------ the Close View rework (Tim, 2026-12-29: "you can still see the character's feet... she should be seated")
import { forgeCardLowest, forgeCardSeat } from '../src/forge-mounts-render.ts';
import { forgeMountFrame, FORGE_CV_ANIM, FORGE_MOUNT_TRIANGLES as TRI } from '../src/forge-mounts-view.ts';
import { writeCloseViewModel, modelTriangleCount } from '../src/close-view-models.ts';
test('seated in Close View: from every camera pitch the card\'s lowest seen row is over her legs and hips, and never a gap under the rim', () => {
  for (const b of FORGED_MOUNT_IDS) {
    const R = (FORGE_MOUNTS as any)[b].rider, rim = R.rim ?? R.hatch;
    assert.equal(forgeCardSeat(b), R.cardSeat); assert.ok(R.card - R.cardSeat >= R.legs - 1e-9, `${b}: the cut ${R.card} at least her legs over her feet ${R.cardSeat}`); assert.ok(R.card <= rim + 1e-9, `${b}: the cut never over the rim`);
    for (let deg = 0; deg <= 80; deg += 5) { const low = forgeCardLowest(b, deg * Math.PI / 180); // behind, three-quarter, side, low: the rim is round, so the yaw changes nothing
      assert.ok(low >= R.cardSeat + R.legs - 1e-9, `${b} at ${deg}°: lowest row ${low} over her legs`); assert.ok(low <= rim + 1e-9, `${b} at ${deg}°: no gap`); }
    // the card as drawn: its rider's feet at cardSeat, cut at `card`, both riding the model's bob
    MOUNT_DRAW.skipForged = true; MOUNT_DRAW.forgeBob = .03; try { const { ctx } = recorder(); const info = drawMount(ctx, { id: 'x', beast: b }, { x: 5, y: 5, facing: 'right', walkPhase: 0 }, 32, 0, 0, true);
      assert.ok(Math.abs(info.up - (R.cardSeat + .03) * 32) < 1e-9, `${b}: her feet at the card seat`); assert.ok(Math.abs(info.clip - ((5.8 - R.card - .03) * 32)) < 1e-9); assert.ok(info.clip < 5.8 * 32 - info.up - R.legs * 32 + 1e-6, 'the cut over her legs'); }
    finally { MOUNT_DRAW.skipForged = false; MOUNT_DRAW.forgeBob = 0; }
  }
});

test('the Hodback a little bigger (its size in both views), its hull chunkier than its legs; the Keel unchanged in size', () => {
  const H = FORGE_MOUNTS.hodback as any; assert.ok(H.size >= 1.1 && H.size <= 1.15); assert.equal(MOUNT_BEASTS.hodback.scale, H.size); assert.equal((FORGE_MOUNTS.littleKeel as any).size, 1);
  assert.equal(MOUNT_BEASTS.hodback.pen, 2, 'its footprint (a pen\'s side) unchanged'); assert.ok(Math.abs(H.moves.lob.muzzle.height - H.rider.hatch) < .01, 'the muzzle at the turret\'s height, at its size');
  const src = readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8'); assert.match(src, /k\.scale = Number\(FORGE_MOUNTS\[ride\.beast\]\?\.size\) \|\| 1/, 'the model drawn at its size');
  // Standard View: drawn wider at its size
  const wide = (size: number) => { const xs: number[] = []; const ctx: any = new Proxy({}, { get: (o: any, k: string) => (k in o ? o[k] : k === 'ellipse' ? (x: number, y: number, rx: number) => { xs.push(rx); } : () => {}), set: (o: any, k, v) => { o[k] = v; return true; } }); drawMount(ctx, { id: 'x', beast: 'hodback' }, { x: 5, y: 5, facing: 'right', walkPhase: 0 }, 32, 0, 0, true); return xs[0]; };
  assert.ok(Math.abs(wide(1) - .62 * 32 * H.size) < 1e-6, 'its shadow spans its size');
  for (const k of Object.keys(TRI)) { assert.ok(TRI[k] <= 256, `${k}: ${TRI[k]} triangles`); assert.equal(modelTriangleCount(k), TRI[k], `${k} registered`); }
});

function frameRec() { return { kind: 'hodback', x: 0, y: 0, z: 0, yaw: 0, phase: 0, pace: 0, pose: 'idle', amount: 0, turn: 0, scale: 1, alpha: 1, reduceMotion: false, lx: NaN, ly: NaN, dx: 0, dy: 0, dz: 0 }; }
const fxRecs = () => [0, 1].map(() => ({ on: false, kind: '', x: 0, y: 0, z: 0, zo: 0, yaw: 0, phase: 0, pace: 0, pose: 'idle', amount: 0, turn: 0, scale: 1, alpha: 1, reduceMotion: false }));
const inp = (o: any = {}) => ({ beast: 'hodback', x: 5, y: 5, dt: 1 / 60, move: '', t: 0, dur: 0, ax: 1, ay: 0, air: -1, lift: false, reduce: false, size: 1.12, facing: 0, ...o });
test('the animation: a gait by distance (the Keel slower and heavier), an idle breath, a lean into turns, the bob the card rides', () => {
  const k = frameRec(), fx = fxRecs(), refs = [...fx]; forgeMountFrame(k, fx, inp());
  let x = 5, bobs: number[] = []; for (let i = 0; i < 60; i++) { x += 3 / 60; bobs.push(forgeMountFrame(k, fx, inp({ x }))); }
  assert.equal(k.pose, 'walk'); assert.ok(k.pace > .8); assert.ok(Math.abs(k.phase - 3 * FORGE_CV_ANIM.hodback.gait / 1.12) < .3, `the cycle by distance (${k.phase})`);
  assert.ok(Math.max(...bobs) - Math.min(...bobs) > .02, 'a gait bob the card rides'); assert.equal(fx[0], refs[0], 'the same effect records, reused');
  const keel = frameRec(); let kx = 5; forgeMountFrame(keel, fx, inp({ beast: 'littleKeel', size: 1 })); let dip = 0; for (let i = 0; i < 60; i++) { kx += 3 / 60; forgeMountFrame(keel, fx, inp({ beast: 'littleKeel', x: kx, size: 1 })); dip = Math.min(dip, keel.dz); }
  assert.ok(keel.phase < k.phase, 'the Keel strides slower'); assert.ok(dip < -.01, 'its buttresses land heavily');
  // idle: it breathes; reduced motion: still
  const still = frameRec(); forgeMountFrame(still, fx, inp()); const p0 = still.phase; for (let i = 0; i < 30; i++) forgeMountFrame(still, fx, inp()); assert.equal(still.pose, 'idle'); assert.ok(still.phase > p0, 'breathing');
  const quiet = frameRec(); forgeMountFrame(quiet, fx, inp({ reduce: true })); for (let i = 0; i < 30; i++) assert.equal(forgeMountFrame(quiet, fx, inp({ reduce: true })), 0, 'no bob under reduced motion');
  // a turn leans into it
  const t = frameRec(); forgeMountFrame(t, fx, inp()); let a = 0, tx = 5, ty = 5; for (let i = 0; i < 20; i++) { a += .08; tx += Math.cos(a) * .05; ty += Math.sin(a) * .05; forgeMountFrame(t, fx, inp({ x: tx, y: ty })); } assert.ok(t.turn > .05, `leaning (${t.turn})`);
});

test('each move\'s Close View pose and effect: the Lob\'s rear back, recoil and muzzle flash; a landing\'s squash and dust ring; the booster\'s flame; the Tug\'s glow', () => {
  const k = frameRec(), fx = fxRecs(); forgeMountFrame(k, fx, inp());
  forgeMountFrame(k, fx, inp({ move: 'lob', t: .05, dur: .35, ax: 0, ay: 1 })); assert.equal(k.pose, 'cast'); assert.ok(Math.abs(k.yaw - Math.PI / 2) < 1e-9, 'turned to the aim');
  assert.equal(fx[0].on, true); assert.equal(fx[0].kind, 'forgeFlash'); assert.ok(Math.abs(fx[0].y - (5 + k.dy + FORGE_CV_ANIM.hodback.muzzle[0] * 1.12)) < 1e-9, 'at the muzzle'); assert.ok(k.dy < 0, 'the recoil pushes it back');
  forgeMountFrame(k, fx, inp({ move: 'lob', t: .3, dur: .35 })); assert.equal(fx[0].on, false, 'the flash is brief');
  forgeMountFrame(k, fx, inp({ move: 'smack', t: .1, dur: .28 })); assert.equal(k.pose, 'attack');
  forgeMountFrame(k, fx, inp({ move: 'ramp', t: .1, dur: .3 })); assert.equal(k.pose, 'jump'); assert.ok(k.amount > .72, 'the landing\'s squash'); assert.equal(fx[0].kind, 'forgeDust');
  const w = fx[0].scale; forgeMountFrame(k, fx, inp({ move: 'ramp', t: .3, dur: .3 })); assert.ok(fx[0].scale > w && fx[0].alpha < 1, 'the ring spreads and fades');
  forgeMountFrame(k, fx, inp({ air: .4 })); assert.equal(k.pose, 'jump'); assert.ok(k.amount < .72);
  const keel = frameRec(); forgeMountFrame(keel, fx, inp({ beast: 'littleKeel', size: 1, lift: true })); assert.equal(fx[0].kind, 'forgeFlame'); assert.equal(keel.pose, 'cast', 'tilted on the lift');
  forgeMountFrame(keel, fx, inp({ beast: 'littleKeel', size: 1, move: 'tug', t: .15, dur: .35 })); assert.equal(fx[0].kind, 'forgeGlow'); assert.ok(fx[0].scale > 1);
  forgeMountFrame(keel, fx, inp({ beast: 'littleKeel', size: 1, move: 'drop', t: .1, dur: .34 })); assert.equal(fx[0].kind, 'forgeDust');
  // each effect is a registered model that writes
  const out = new Float32Array(4096 * 9);
  for (const kind of ['forgeFlash', 'forgeFlame', 'forgeGlow', 'forgeDust', 'hodback', 'littleKeel']) { const n = writeCloseViewModel(out, 0, { ...fx[0], kind, x: 1, y: 1, z: 0, on: true }); assert.ok(n > 0, `${kind} writes`); }
});

// ------------------------------------------------------------------------------------------------ the Hodback as a beetle (Tim, 2026-12-29: "it should clearly read as a beetle... the wings should extend and flap")
import { HODBACK_WINGS, FORGE_MOUNT_MODELS as MODELS } from '../src/forge-mounts-view.ts';
import { HERO_SEAT } from '../src/close-view-hero.ts';
test('the beetle\'s anatomy in Close View: six legs on the tripod gait, the antennae and mandibles moving, a dome; the open model and three wing frames within budget', () => {
  for (const kind of ['hodback', 'hodbackOpen']) {
    const legs = (MODELS as any)[kind].filter((p: any) => Math.abs(p.swing) === 1); assert.equal(legs.length, 6, `${kind}: six legs`);
    const side = (p: any) => Math.sign(p.mesh[1] + p.mesh[10] + p.mesh[19]), fore = (p: any) => p.px;
    const tri = legs.filter((p: any) => p.swing === 1).map((p: any) => `${side(p) > 0 ? 'L' : 'R'}${fore(p) > .1 ? 'f' : fore(p) < -.1 ? 'r' : 'm'}`).sort();
    assert.deepEqual(tri, ['Lf', 'Lr', 'Rm'], `${kind}: one tripod swings together (front and rear of one side, the middle of the other)`);
    assert.ok((MODELS as any)[kind].some((p: any) => p.swing === 4) && (MODELS as any)[kind].some((p: any) => p.swing === 5), 'two antennae sway');
    assert.ok((MODELS as any)[kind].filter((p: any) => p.swing === 8).length === 2, 'two mandibles twitch');
    assert.ok(TRI[kind] <= 256);
  }
  assert.ok(TRI.hodbackLo < TRI.hodback * .6);
  for (let i = 0; i < 3; i++) { assert.ok(TRI[`hodbackWing${i}`] > 0 && TRI[`hodbackWing${i}`] <= 32); assert.equal(modelTriangleCount(`hodbackWing${i}`), TRI[`hodbackWing${i}`]); }
  const zs = (k: string) => { let hi = -9; for (const p of (MODELS as any)[k]) for (let i = 2; i < p.mesh.length; i += 9) hi = Math.max(hi, p.mesh[i] + p.pz); return hi; };
  assert.ok(zs('hodbackWing0') > zs('hodbackWing2'), 'the flap\'s frames go from up to down');
});

test('the wings: open and flapping in the air, folded on the ground, a still spread under reduced motion, nothing allocated', () => {
  const k: any = frameRec(), fx = [...fxRecs(), fxRecs()[0]], refs = [...fx]; const air = (o: any = {}) => inp({ fly: true, ...o }), ground = (o: any = {}) => inp({ fly: false, ...o });
  forgeMountFrame(k, fx, ground()); assert.equal(k.open, false); assert.equal(fx[2].on, false, 'folded on the ground');
  const seen = new Set<string>(); for (let i = 0; i < 30; i++) { forgeMountFrame(k, fx, air()); if (fx[2].on) seen.add(fx[2].kind); }
  assert.equal(k.open, true, 'the elytra part in the air'); assert.equal(fx[2].on, true); assert.ok(seen.size === 3, `every frame of the flap (${[...seen]})`);
  assert.ok(fx[2].alpha < 1, 'translucent'); for (let i = 0; i < 30; i++) forgeMountFrame(k, fx, ground()); assert.equal(k.open, false, 'folded again on landing'); assert.equal(fx[2].on, false);
  const q: any = frameRec(); const kinds = new Set<string>(), alphas = new Set<number>(); for (let i = 0; i < 40; i++) { forgeMountFrame(q, fx, air({ reduce: true })); if (fx[2].on) { kinds.add(fx[2].kind); alphas.add(fx[2].alpha); } }
  assert.deepEqual([...kinds], [`hodbackWing${HODBACK_WINGS.still}`], 'reduced motion: one still spread'); assert.equal(alphas.size, 1, 'no flicker');
  fx.forEach((f, i) => assert.equal(f, refs[i], 'the same records, reused'));
  const keel: any = frameRec(); forgeMountFrame(keel, fx, inp({ beast: 'littleKeel', size: 1, fly: true })); assert.equal(keel.open, false, 'the Keel has no wings');
  const src = readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8'); assert.match(src, /F\.fly = j >= 0 \|\| !!g\.fall/); assert.match(src, /if \(k\.open && kind === 'hodback'\) k\.kind = 'hodbackOpen'/);
});

test('the Close View hero sits down in a forged mount: seated (tucked), her hips at FORGE_MOUNTS rider.hip, riding its bob, not walking', () => {
  assert.ok(HERO_SEAT.tuck && HERO_SEAT.tuck.up < HERO_SEAT.up, 'her legs hang under her, not out in front');
  for (const b of FORGED_MOUNT_IDS) { const R = (FORGE_MOUNTS as any)[b].rider; assert.ok(R.hip > 0 && R.hip < (R.rim ?? R.hatch), `${b}: her hips down inside it`); }
  const src = readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8');
  assert.match(src, /if \(fr > 0\) \{ input\.liftZ \+= fr \+ MOUNT_DRAW\.forgeBob; input\.seat = 1; \} input\.seatTuck = fr > 0;/);
  assert.match(src, /closeViewStriding\(g\) \|\| forgeHeroHip\(g\) > 0 \/\* the rig or the mount walks for her \*\/ \? 0/);
  assert.ok((FORGE_MOUNTS.hodback as any).rider.wall >= .34, 'the hatch wide enough for her shoulders and arms');
});

// ------------------------------------------------------------------------------------------------ the polish pass (Tim, 2026-12-29: "the body seems kind of round... more oblong"; the Keel "looks like a pipe you're in")
test('the beetle\'s body is a long oval (1.5-1.7x as long as it is wide), tapering to the rear, with a seam; the open model in step', () => {
  const col = (c: string) => { const v = parseInt(c.slice(1), 16); return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; };
  const of = (kind: string, c: string) => { const [r, g, b] = col(c), out: number[][] = []; for (const p of (MODELS as any)[kind]) for (let i = 0; i < p.mesh.length; i += 9) if (Math.abs(p.mesh[i + 6] - r) < 1e-6 && Math.abs(p.mesh[i + 7] - g) < 1e-6 && Math.abs(p.mesh[i + 8] - b) < 1e-6) out.push([p.mesh[i] + p.px, p.mesh[i + 1], p.mesh[i + 2] + p.pz]); return out; };
  const H = (FORGE_MOUNTS.hodback as any).view, shell = of('hodback', H.shell), xs = shell.map((v) => v[0]), ys = shell.map((v) => Math.abs(v[1]));
  const len = Math.max(...xs) - Math.min(...xs), wide = 2 * Math.max(...ys); assert.ok(len / wide >= 1.5 && len / wide <= 1.75, `oblong: ${(len / wide).toFixed(2)}`);
  const rear = Math.max(...shell.filter((v) => v[0] < Math.min(...xs) + .2).map((v) => Math.abs(v[1]))), fore = Math.max(...shell.filter((v) => v[0] > Math.max(...xs) - .2).map((v) => Math.abs(v[1])));
  assert.ok(rear < Math.max(...ys) * .5, 'narrower toward the rear'); assert.ok(fore < Math.max(...ys), 'and rounded at the front');
  assert.ok(of('hodback', H.hodRim).some((v) => v[2] > .75), 'the seam down the back');
  const abd = of('hodbackOpen', H.hideDark).filter((v) => v[2] > .2); assert.ok(Math.max(...abd.map((v) => v[0])) - Math.min(...abd.map((v) => v[0])) > 1, 'the open model\'s abdomen as long');
  assert.ok(TRI.hodback <= 256 && TRI.hodbackOpen <= 256 && TRI.hodbackLo < TRI.hodback * .6);
});

test('the Keel as a small citadel: mossy foot, gallery, watch-turret and banner, gatehouse and portcullis round the lodestone, a lit window; the lodestone stays the front\'s glowing blue disc', () => {
  const K = (FORGE_MOUNTS.littleKeel as any).view, M = (MODELS as any).littleKeel;
  const col = (c: string) => { const v = parseInt(c.slice(1), 16); return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; };
  const parts = (c: string) => { const [r, g, b] = col(c); return M.filter((p: any) => Math.abs(p.mesh[6] - r) < 1e-6 && Math.abs(p.mesh[7] - g) < 1e-6 && Math.abs(p.mesh[8] - b) < 1e-6); };
  for (const [c, what] of [[K.moss, 'the mossy foot'], [K.roof, 'the turret\'s roof'], [K.banner, 'the banner'], [K.iron, 'the portcullis'], [K.flameCore, 'the lit window'], [K.lode, 'the lodestone']]) assert.ok(parts(c).length > 0, what);
  assert.ok(parts(K.flameCore).every((p: any) => p.lit) && parts(K.lode).every((p: any) => p.lit), 'the window and the lodestone lit from within');
  const lode = parts(K.lode)[0], lx: number[] = []; for (let i = 0; i < lode.mesh.length; i += 9) lx.push(lode.mesh[i] + lode.px);
  const front = Math.max(...lx); let ahead = 0; for (const p of M) if (p !== lode && !p.swing) for (let i = 0; i < p.mesh.length; i += 9) { const x = p.mesh[i] + p.px, y = p.mesh[i + 1], z = p.mesh[i + 2] + p.pz; if (x > front - .005 && Math.abs(y) < .1 && Math.abs(z - .5) < .1) ahead++; }
  assert.equal(ahead, 0, 'nothing in front of the lodestone: the gate is built round it'); assert.ok(front > .5, 'at the very front');
  let ys: number[] = []; for (let i = 0; i < lode.mesh.length; i += 9) ys.push(lode.mesh[i + 1]); assert.ok(Math.max(...ys) - Math.min(...ys) > .15, 'a broad disc');
  assert.ok(TRI.littleKeel <= 256 && TRI.littleKeelLo < TRI.littleKeel * .6);
});
