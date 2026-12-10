// Treasure annex eye walls (Tim, 2026-12-10: "treasure annexes that are behind illusory walls... just the eye from the watcher
// sigil... if you hit the wall... it will open up"): EYE_WALL in treasure-annex-state.ts, the rules in treasure-annex.ts, the
// drawing in treasure-annex-render.ts and close-view-models.ts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, generatePinnedDungeon, tileOpen } from '../src/game.ts';
import { LETHAL_KINDS } from '../src/landscape.ts';
import { SIGIL_CELLS } from '../src/watcher.ts';
import {
  TREASURE_ANNEX, EYE_WALL, BLOOM, annexSite, eyeRoll, planTreasureAnnex, applyTreasureAnnex, treasureAnnexStrikes, treasureAnnexEyeAct, sealedEyeWall,
} from '../src/treasure-annex.ts';
import { drawAnnexEyeWall, drawAnnexBloom, annexCoffinDoors, annexCoffinDraws, eyeFlare, ANNEX_EYE } from '../src/treasure-annex-render.ts';
import { CLOSE_VIEW_PROP_MODELS, ANNEX_EYE_MODEL } from '../src/close-view-models.ts';
import { closeViewPropPose, CLOSE_VIEW_PROPS } from '../src/close-view.ts';
import { createLabFixture, scenariosForLab } from '../src/proving-ground-labs.ts';
import { BattleSfx, BATTLE_SFX } from '../src/battle-sfx.ts';
import { ANNEX_CUES } from '../src/treasure-annex.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset: () => {} };
const save = (seed) => { const s: any = freshSave(); s.seed = seed; return s; };
const js = (v) => JSON.stringify(v);
const AHEAD = [[0, 1], [1, 0], [0, -1], [-1, 0]], FACING = ['down', 'right', 'up', 'left'];
const standable = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind) && !t.hole;
const flood = (map, from) => { const W = map.width, H = map.tiles.length / W, f = { x: Math.round(from.x), y: Math.round(from.y) }, seen = new Set([f.y * W + f.x]), q = [f];
  for (let n = 0; n < q.length; n++) { const p = q[n]; for (const [dx, dy] of AHEAD) { const x = p.x + dx, y = p.y + dy, i = y * W + x; if (x < 0 || y < 0 || x >= W || y >= H || seen.has(i) || !standable(map.tiles[i])) continue; seen.add(i); q.push({ x, y }); } }
  return seen; };
const near = (map, seen, p) => { const W = map.width; for (const [dx, dy] of [[0, 0], ...AHEAD]) if (seen.has((p.y + dy) * W + p.x + dx)) return true; return false; };
const EYE = { treasureAnnex: TREASURE_ANNEX.version, annexEye: EYE_WALL.version };
function eyeAnnex(seed = 'EYE', type = null) {
  for (let k = 0; k < 400; k++) { const id = `dungeon:${seed}:g1:${3 + (k % 17)}:${-2 - Math.floor(k / 17)}:dungeon-gate`, s = save(seed); s.consequences.dungeons[id] = { ...EYE };
    const plan = generatePinnedDungeon(s, id).treasureAnnex; if (plan?.entry === 'eye' && (!type || plan.type === type)) return { seed, id }; }
  throw new Error(`no eye annex for ${seed}`);
}
function enter(seed, id, edit = (s) => {}) {
  const s = save(seed); s.consequences.dungeons[id] = { ...EYE }; edit(s);
  Object.assign(s.session, { area: 'overworld', rx: 3, ry: -2, x: 16, y: 16 }); Object.assign(s.position, { area: 'overworld', rx: 3, ry: -2, x: 16, y: 16 });
  const g: any = new Game(s, 0); g.installSystems(); s.session.activeDungeonId = id; s.session.dungeonReturn = { rx: 3, ry: -2, x: 16, y: 16 }; g.loadArea('dungeon', false);
  return { s, g, plan: g.map.treasureAnnex };
}
const doorTile = (g, plan) => g.map.tiles[plan.door.y * g.map.width + plan.door.x];
const atThreshold = (g, plan) => { g.player.x = plan.threshold.x; g.player.y = plan.threshold.y; g.player.facing = FACING[plan.dir]; };
const step = (g, t) => g.update(.016, idle, t);
// a canvas that records what is drawn (the points every path passes through)
function recorder() {
  const log = { points: [], arcs: [], fillRect: 0, lineTo: 0 };
  const api = { arc: (x, y, r) => { log.points.push([x, y]); log.arcs.push([x, y, r]); }, ellipse: (x, y) => log.points.push([x, y]), moveTo: (x, y) => log.points.push([x, y]),
    lineTo: (x, y) => { log.lineTo++; log.points.push([x, y]); }, quadraticCurveTo: (a, b, x, y) => { log.points.push([a, b], [x, y]); }, fillRect: () => { log.fillRect++; } };
  const ctx: any = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k in api ? api[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  return { ctx, log };
}

test('the table and the version gate: eye walls only for annexes rolled from now on; old annexes keep the coffin door, byte for byte', () => {
  assert.deepEqual({ version: EYE_WALL.version, share: EYE_WALL.share, stream: EYE_WALL.stream }, { version: 1, share: .5, stream: 'annex-eye:v1' });
  assert.equal(EYE_WALL.message, 'The wall was never there.');
  // an annex pinned before (no `annexEye`) plans exactly as it did: no entry field, the coffin door
  let checked = 0;
  for (let k = 0; k < 30; k++) {
    const seed = `EG${k % 5}`, id = `dungeon:${seed}:g1:${k}:${-k}:dungeon-gate`;
    const a = save(seed); a.consequences.dungeons[id] = { treasureAnnex: 1 }; const ma = generatePinnedDungeon(a, id);
    const b = save(seed); b.consequences.dungeons[id] = { ...EYE }; const mb = generatePinnedDungeon(b, id);
    const c = save(seed); c.consequences.dungeons[id] = { treasureAnnex: 0 }; const mc = generatePinnedDungeon(c, id);
    assert.equal(js(ma), js(mc), 'the map as generated'); assert.equal(js(mb), js(mc), 'an eye wall annex leaves the map as generated too');
    assert.equal(a.consequences.dungeons[id].annexEye, undefined, 'an old pin never gains an entry');
    if (!ma.treasureAnnex) continue; checked++;
    assert.equal(ma.treasureAnnex.entry, undefined); assert.equal(mb.treasureAnnex.entry, 'eye');
    const { entry, ...rest } = mb.treasureAnnex; assert.equal(js(rest), js(ma.treasureAnnex), 'the same plan but for its entry');
    assert.equal(js(planTreasureAnnex(mc, seed, id)), js(ma.treasureAnnex), 'the coffin plan as before');
    for (const cell of mb.treasureAnnex.cells) assert.ok(mc.tiles[cell.i].blocked && !mc.tiles[cell.i].environment, 'over solid wall only');
  }
  assert.ok(checked >= 10, `${checked} annexes`);
  // a crossing generated before (its generator pinned) never gains one; a turning crossing never has an eye wall
  const old = save('EG-OLD'), oid = 'dungeon:EG-OLD:g1:4:4:dungeon-gate'; old.consequences.dungeons[oid] = { discovered: true, visits: 1, generatorVersion: 5, layoutVersion: 1, layoutPool: 5, themePool: 3 };
  generatePinnedDungeon(old, oid); assert.equal(old.consequences.dungeons[oid].annexEye, undefined);
  const t = save('EG-T'), tid = 'dungeon:EG-T:g1:4:5:dungeon-gate'; t.consequences.dungeons[tid] = { turningAnnex: 1, annexEye: 1 };
  assert.notEqual(generatePinnedDungeon(t, tid).treasureAnnex?.entry, 'eye');
});

test('the share is deterministic: an annex rolled fresh draws its entry once per crossing, about half of them eye walls', () => {
  let eye = 0, all = 0;
  for (const seed of ['ES1', 'ES2', 'ES3', 'ES4']) {
    const a = save(seed), b = save(seed);
    for (let k = 0; k < 90; k++) { const id = `dungeon:${seed}:g1:${k}:${k % 7}:dungeon-gate`; const ma = generatePinnedDungeon(a, id), mb = generatePinnedDungeon(b, id);
      const ha = a.consequences.dungeons[id], hb = b.consequences.dungeons[id];
      assert.equal(ha.annexEye, hb.annexEye); assert.equal(js(ma.treasureAnnex || null), js(mb.treasureAnnex || null));
      if (ha.treasureAnnex !== 1) { assert.equal(ha.annexEye, undefined, 'only an annex draws an entry'); continue; }
      all++; assert.equal(ha.annexEye, eyeRoll(seed, id) ? 1 : 0); if (ha.annexEye) eye++;
      assert.equal(ma.treasureAnnex?.entry === 'eye', ha.annexEye === 1);
      generatePinnedDungeon(a, id); assert.equal(a.consequences.dungeons[id].annexEye, ha.annexEye, 'pinned: the same every load'); }
  }
  let rolled = 0; for (let k = 0; k < 2000; k++) if (eyeRoll('ESR', `dungeon:ESR:g1:${k}:0:dungeon-gate`)) rolled++;
  assert.ok(rolled > 900 && rolled < 1100, `${rolled} of 2000`);
  assert.ok(all >= 20, `${all} annexes rolled`); assert.ok(eye > 0 && eye < all, `${eye} of ${all} eye walls`);
});

test('the eye alone is drawn (never the full sigil): Standard View and Close View', () => {
  const s = 64, o = { x: 4, y: 6, dir: 0 }, R = s * ANNEX_EYE.size, cx = (o.x + .5) * s, cy = (o.y + .5 - ANNEX_EYE.toward) * s;
  const { ctx, log } = recorder(); drawAnnexEyeWall(ctx, o, s, 0, false);
  assert.ok(log.points.length > 0);
  for (const [x, y] of log.points) assert.ok(Math.hypot(x - cx, y - cy) <= R * 1.3, `every mark within the eye's reach (${(Math.hypot(x - cx, y - cy) / R).toFixed(2)} R)`);
  assert.equal(log.lineTo, 0, 'no tools (their strokes are lines)');
  assert.ok(!log.points.some(([x, y]) => y < cy - R * 1.1), 'no lid above it');
  // the full sigil (a coffin's) reaches its lid and tools: the eye wall's drawing is not it
  const full = recorder(); drawAnnexEyeWall(full.ctx, o, s, .5, false); assert.equal(full.log.lineTo, 0);
  // Close View: the model's cells are SIGIL_CELLS' ring, eye, pupil and orbit, and nothing else, proud of the wall's face
  const cells = SIGIL_CELLS.filter((c) => EYE_WALL.parts.includes(c.part)); assert.ok(cells.length > 20);
  assert.ok(SIGIL_CELLS.some((c) => c.part === 'lid') && SIGIL_CELLS.some((c) => c.part === 'tools'));
  assert.deepEqual([...ANNEX_EYE_MODEL.parts], [...EYE_WALL.parts]);
  for (const kind of ['annexEyeWall', 'annexEyeWallLit']) {
    const parts = CLOSE_VIEW_PROP_MODELS[kind]; assert.ok(Array.isArray(parts) && parts.length === 1 && parts[0].lit === true, kind);
    const P = parts[0], tris = P.mesh.length / 27; assert.ok(tris > 0 && tris <= 256, `${tris} triangles`);
    const zs = [], ys = []; for (let i = 0; i < P.mesh.length; i += 9) { assert.ok(P.mesh[i] + P.px > ANNEX_EYE_MODEL.face, 'proud of the wall'); zs.push(P.mesh[i + 2] + P.pz); ys.push(P.mesh[i + 1] + (P.py || 0)); }
    const R = ANNEX_EYE_MODEL.radius, up = Math.max(...zs) - ANNEX_EYE_MODEL.high, down = ANNEX_EYE_MODEL.high - Math.min(...zs);
    assert.ok(up <= R * .9 && down <= R * .9, `the ring's height only (${(up / R).toFixed(2)} R up, ${(down / R).toFixed(2)} R down): no lid above, no tools below`);
    assert.ok(Math.max(...ys.map(Math.abs)) <= R * 1.3, 'as wide as the slash');
  }
  assert.equal(CLOSE_VIEW_PROPS.objects.annexEyeWall, 'annexEyeWall');
  const dim = CLOSE_VIEW_PROPS.glow.annexEyeWall, bright = CLOSE_VIEW_PROPS.glow.annexEyeWallLit; assert.ok(dim && bright && Math.max(...dim) < Math.max(...bright) * .5, 'softly lit while it stands, never as bright as its flare');
  // steady: the standing eye draws the same at any moment (no pulse), with or without reduced motion
  const t1 = recorder(), t2 = recorder(); drawAnnexEyeWall(t1.ctx, o, s, 0, false); drawAnnexEyeWall(t2.ctx, o, s, 0, true); assert.equal(js(t1.log.points), js(t2.log.points));
  assert.equal(closeViewPropPose('annexEyeWall', { yaw: 1.25 }, 1000).yaw, 1.25);
});

test('nothing wakes it on approach: no tile, line or bloom; it stays solid wall', () => {
  const { seed, id } = eyeAnnex(), { s, g, plan } = enter(seed, id), W = g.map.width, door = doorTile(g, plan), was = js(door);
  assert.equal(sealedEyeWall(g), plan); assert.ok(door.blocked && !door.annex, 'the crossing\'s own wall');
  g.message = 'before'; atThreshold(g, plan);
  for (let t = 1000; t < 1600; t += 16) step(g, t);
  assert.equal(annexSite(s, id).stage, 'sealed'); assert.equal(g.message, 'before'); assert.equal(g.annexBloom, null); assert.equal(js(doorTile(g, plan)), was);
  assert.equal(tileOpen(g.map, W, plan.door.x + .5, plan.door.y + .5), false, 'blocking until opened');
  // she cannot walk into it
  const [ix, iy] = AHEAD[plan.dir]; for (let k = 0; k < 40; k++) { g.player.x += ix * .05; g.player.y += iy * .05; } g.player.x = plan.threshold.x; g.player.y = plan.threshold.y;
  // a press of Act facing away, or a swing aimed away, opens nothing
  g.player.facing = FACING[(plan.dir + 2) % 4]; assert.equal(treasureAnnexEyeAct(g, 2000), null);
  g.player.meleeAim = { x: -ix, y: -iy }; g.player.attackUntil = 2300; assert.equal(treasureAnnexStrikes(g, 2000, .016), false);
  assert.equal(annexSite(s, id).stage, 'sealed');
  // the draws: the eye carved in the wall, no coffin at the door
  const live = annexCoffinDraws({}, g, 32, 2000, false); assert.deepEqual(live.map((d) => d.object.kind).filter((k) => k !== 'annexCoffin'), live.map((d) => d.object.kind));
  assert.ok(live.some((d) => d.object.kind === 'annexEyeWall' && d.object.x === plan.door.x && d.object.y === plan.door.y));
});

test('Act facing it opens it, once', () => {
  const { seed, id } = eyeAnnex(), { s, g, plan } = enter(seed, id); atThreshold(g, plan); step(g, 1000);
  const r = g.interact(); assert.equal(r.ok, true); assert.equal(r.opened, true); assert.equal(g.message, EYE_WALL.message);
  assert.notEqual(annexSite(s, id).stage, 'sealed'); assert.equal(doorTile(g, plan).kind, 'annexArch'); assert.equal(doorTile(g, plan).blocked, false);
  assert.ok(g.annexBloom?.eye); assert.deepEqual([g.annexBloom.x, g.annexBloom.y], [plan.door.x, plan.door.y]);
  assert.equal(sealedEyeWall(g), null); g.message = 'later'; assert.equal(treasureAnnexEyeAct(g, 1200), null); assert.equal(g.message, 'later', 'it opens once');
  assert.ok(annexCoffinDoors(plan).every((o) => o.where !== 'door'), 'no coffin door for an eye wall');
});

test('a melee hit opens it, and the fight is untouched (no damage, effects, hit stop or shots made)', () => {
  const { seed, id } = eyeAnnex(), { s, g, plan } = enter(seed, id), [ix, iy] = AHEAD[plan.dir]; atThreshold(g, plan); step(g, 1000);
  g.primaryAttack(2000, { x: ix, y: iy });
  const before = js({ effects: g.effects, projectiles: g.projectiles, hitStop: g.hitStop || null, hp: g.player.hp, enemies: g.enemies.map((e) => e.hp) });
  assert.equal(treasureAnnexStrikes(g, 2016, .016), true);
  assert.equal(js({ effects: g.effects, projectiles: g.projectiles, hitStop: g.hitStop || null, hp: g.player.hp, enemies: g.enemies.map((e) => e.hp) }), before);
  assert.equal(annexSite(s, id).stage === 'sealed', false); assert.equal(g.message, EYE_WALL.message);
  g.message = 'later'; g.primaryAttack(3000, { x: ix, y: iy }); for (let t = 3016; t < 3400; t += 16) step(g, t); assert.equal(g.message, 'later', 'once');
});

test('a shot or a spell striking it opens it; a shot elsewhere does not', () => {
  const { seed, id } = eyeAnnex(), [ix, iy] = AHEAD[eyeAnnexPlan(seed, id).dir];
  { const { s, g, plan } = enter(seed, id); atThreshold(g, plan); step(g, 1000);
    // a hostile shot is not hers; a shot of hers flying along the wall, not into it, misses it
    g.projectiles.push({ id: 'foe', hostile: true, x: plan.door.x + .5 - ix * .6, y: plan.door.y + .5 - iy * .6, dx: ix, dy: iy, speed: 9, life: 1, damage: 1 });
    g.projectiles.push({ id: 'past', x: plan.threshold.x + .5, y: plan.threshold.y + .5, dx: -iy, dy: ix, speed: 9, life: .2, damage: 1 });
    for (let t = 1016; t < 1200; t += 16) step(g, t); assert.equal(annexSite(s, id).stage, 'sealed');
    g.projectiles.length = 0; g.projectiles.push({ id: 'mine', x: plan.threshold.x + .5 - ix * 2, y: plan.threshold.y + .5 - iy * 2, dx: ix, dy: iy, speed: 9, life: 1, damage: 1 });
    for (let t = 1216; t < 1800 && annexSite(s, id).stage === 'sealed'; t += 16) step(g, t);
    assert.notEqual(annexSite(s, id).stage, 'sealed', 'her shot opens it'); assert.equal(g.message, EYE_WALL.message); }
  { const { s, g, plan } = enter(seed, id); atThreshold(g, plan); step(g, 1000);
    g.effects.push({ id: 'blast', kind: 'rift-blast', x: plan.threshold.x + .5, y: plan.threshold.y + .5, life: .3, radius: 1.2, damage: 4, hits: {} });
    assert.equal(treasureAnnexStrikes(g, 1016, .016), true); assert.notEqual(annexSite(s, id).stage, 'sealed', 'a spell that reaches it opens it'); }
  { const { s, g, plan } = enter(seed, id); atThreshold(g, plan); step(g, 1000);
    g.effects.push({ id: 'heal', kind: 'ward', x: plan.threshold.x + .5, y: plan.threshold.y + .5, life: .3, radius: 3, damage: 0 });
    assert.equal(treasureAnnexStrikes(g, 1016, .016), false); assert.equal(annexSite(s, id).stage, 'sealed', 'nothing that deals no harm'); }
});
function eyeAnnexPlan(seed, id) { const s = save(seed); s.consequences.dungeons[id] = { ...EYE }; return generatePinnedDungeon(s, id).treasureAnnex; }

test('exact resume: sealed stays a wall; opened mid-flare resumes the flare at the wall; later it is simply open', () => {
  const { seed, id } = eyeAnnex(), { s, g, plan } = enter(seed, id); atThreshold(g, plan); step(g, 1000); g.sync();
  const sealed = migrateSave(JSON.parse(js(s))), g0: any = new Game(sealed, 5000); assert.ok(doorTile(g0, g0.map.treasureAnnex).blocked); assert.equal(g0.annexBloom, null);
  s.playSeconds = 100; g.interact(); g.sync(); const site = annexSite(s, id); assert.equal(site.wokeAt, 100);
  const mid = JSON.parse(js(s)); mid.playSeconds = 100.3; const g1: any = new Game(migrateSave(mid), 9000);
  assert.equal(doorTile(g1, g1.map.treasureAnnex).kind, 'annexArch'); assert.ok(g1.annexBloom?.eye); assert.ok(Math.abs(g1.annexBloom.t0 - (9000 - 300)) < 1e-6);
  assert.deepEqual([g1.annexBloom.x, g1.annexBloom.y], [plan.door.x, plan.door.y]); assert.ok(Math.abs(eyeFlare(g1, 9000) - (1 - 300 / EYE_WALL.flareMs)) < 1e-6);
  const late = JSON.parse(js(s)); late.playSeconds = 130; const g2: any = new Game(migrateSave(late), 9000); assert.equal(g2.annexBloom, null); assert.equal(doorTile(g2, g2.map.treasureAnnex).blocked, false);
  assert.equal(sealedEyeWall(g2), null); g2.message = 'x'; assert.equal(treasureAnnexEyeAct(g2, 9100), null); assert.equal(g2.message, 'x', 'never opens again');
});

test('reduced motion: one glow, no motes, no stone shards; the flare fades in place', () => {
  const gb: any = { annexBloom: { x: 3, y: 3, t0: 0, eye: true }, map: { treasureAnnex: { style: 'moonstone' } }, presentation: {} };
  const a = recorder(); assert.equal(drawAnnexBloom(a.ctx, gb, 32, 300), true); assert.equal(a.log.fillRect, BLOOM.motes + 1, 'the motes and the stone fading');
  gb.presentation.reduceMotion = true; const b = recorder(); assert.equal(drawAnnexBloom(b.ctx, gb, 32, 300), true); assert.equal(b.log.fillRect, 0, 'no motes, no stone'); assert.equal(b.log.arcs.length, 1, 'one glow');
  const o = { x: 3, y: 3, dir: 1 }, q1 = recorder(), q2 = recorder(); drawAnnexEyeWall(q1.ctx, o, 32, .9, true); drawAnnexEyeWall(q2.ctx, o, 32, .2, true);
  assert.equal(js(q1.log.points), js(q2.log.points), 'under reduced motion the flare does not grow');
  const m1 = recorder(), m2 = recorder(); drawAnnexEyeWall(m1.ctx, o, 32, .9, false); drawAnnexEyeWall(m2.ctx, o, 32, .2, false); assert.notEqual(js(m1.log.points), js(m2.log.points));
});

test('solvable over generated crossings: every eye wall is reached on foot from the entry and faced from its threshold; opened, the shrine is reached', () => {
  let eyes = 0; const types = { lamps: 0, walkway: 0, maze: 0 }, tiers = [0, 30, 90, 200, 400, 800];
  for (let k = 0; k < 300; k++) {
    const seed = `EV${k % 9}`, id = `dungeon:${seed}:g1:${(k * 7) % 61 - 30}:${(k * 11) % 53 - 26}:dungeon-gate`, s = save(seed);
    s.perception.aperture = tiers[k % tiers.length]; s.consequences.dungeons[id] = { ...EYE };
    const map = generatePinnedDungeon(s, id), plan = map.treasureAnnex; if (!plan) continue; eyes++; types[plan.type]++;
    assert.equal(plan.entry, 'eye'); const W = map.width, [ix, iy] = AHEAD[plan.dir];
    assert.deepEqual([plan.door.x - plan.threshold.x, plan.door.y - plan.threshold.y], [ix, iy], 'the wall is the tile ahead of the threshold');
    const before = flood(map, map.entry); assert.ok(before.has(plan.threshold.y * W + plan.threshold.x), `${id}: the threshold reached on foot`);
    assert.ok(map.tiles[plan.door.y * W + plan.door.x].blocked, 'a wall until opened');
    const site = { stage: plan.type === 'lamps' ? 'woken' : 'open', lit: [] }; applyTreasureAnnex(map, plan, site);
    const woken = flood(map, map.entry); for (const i of before) assert.ok(woken.has(i), 'nothing cut off');
    if (plan.type === 'lamps') { assert.ok(plan.lamps.every((q) => woken.has(q.y * W + q.x)), `${id}: lamps`); site.stage = 'open'; applyTreasureAnnex(map, plan, site); }
    const open = flood(map, map.entry); assert.ok(near(map, open, plan.altar), `${id}: the altar`);
    for (const c of plan.cells) if (standable(map.tiles[c.i])) assert.ok(open.has(c.i), `${id}: annex tile ${c.x},${c.y}`);
    assert.ok(flood(map, plan.altar).has(Math.round(map.entry.y) * W + Math.round(map.entry.x)), 'a way back out');
  }
  assert.ok(eyes >= 120, `${eyes} eye walls`); for (const t of Object.keys(types)) assert.ok(types[t] >= 15, `${t}: ${types[t]}`);
});

test('render bounded: one record for the eye made once a plan, a reused live list, the flare only while it lasts', () => {
  const { seed, id } = eyeAnnex(), { g, plan } = enter(seed, id); atThreshold(g, plan); step(g, 1000);
  const recs = annexCoffinDoors(plan); assert.ok(recs.length <= 3); assert.equal(annexCoffinDoors(plan), recs, 'made once');
  const a = annexCoffinDraws({}, g, 32, 1000, false), first = a[0]; const b = annexCoffinDraws({}, g, 32, 1016, false); assert.equal(a, b, 'the same list'); assert.equal(b[0], first);
  assert.equal(b.filter((d) => d.object.where === 'eye').length, 1);
  g.interact(); const t0 = g.annexBloom.t0;
  const { ctx, log } = recorder(), lit = annexCoffinDraws(ctx, g, 32, t0 + 100, false); assert.ok(lit.some((d) => d.object.kind === 'annexEyeWallLit'));
  for (const d of lit) d.fn(); assert.ok(log.points.length > 0, 'the flare drawn');
  const after = annexCoffinDraws(ctx, g, 32, t0 + EYE_WALL.flareMs + 1, false); assert.ok(!after.some((d) => d.object.where === 'eye'), 'gone once the flare is over');
  for (let k = 0; k < 40; k++) assert.equal(treasureAnnexStrikes(g, t0 + k * 16, .016), false, 'nothing to look at once open');
});

test('Proving Ground: eye wall scenarios are the production eye wall, scratch only', () => {
  const ids = scenariosForLab('treasure-annex').map((q) => q.id); for (const id of ['eye-wall', 'eye-opened', 'eye-close-view']) assert.ok(ids.includes(id), id);
  const f = createLabFixture({ lab: 'treasure-annex', scenario: 'eye-wall' }), plan = f.game.map.treasureAnnex;
  assert.equal(f.save.name, 'Proving Ground Wayfarer'); assert.equal(plan.entry, 'eye'); assert.equal(f.diagnostics.annex.entry, 'eye'); assert.equal(f.diagnostics.annex.stage, 'sealed');
  assert.equal(f.game.player.facing, FACING[plan.dir]); assert.ok(doorTile(f.game, plan).blocked);
  const r = f.game.interact(); assert.equal(r.opened, true, 'Act in the lab opens it, as in play');
  const o = createLabFixture({ lab: 'treasure-annex', scenario: 'eye-opened' }); assert.equal(doorTile(o.game, o.game.map.treasureAnnex).kind, 'annexArch');
  const c = createLabFixture({ lab: 'treasure-annex', scenario: 'eye-close-view' }); assert.equal(c.save.closeView, true); assert.equal(c.diagnostics.annex.stage, 'sealed');
});

// a fake AudioContext (as tests/dino-duel.test.ts makes one): records every source started
class Param { value; events = []; constructor(v = 0) { this.value = v; } setValueAtTime(v, t) { this.events.push(['set', v, t]); return this; } linearRampToValueAtTime(v, t) { this.events.push(['lin', v, t]); return this; }
  exponentialRampToValueAtTime(v, t) { if (!(v > 0)) throw new Error('exp to 0'); this.events.push(['exp', v, t]); return this; } setTargetAtTime() { return this; } cancelScheduledValues() { return this; } }
class FakeNode { connect(n) { return n; } disconnect() {} }
class FakeSource extends FakeNode { startAt = null; stopAt = null; onended = null; constructor(ctx) { super(); ctx.sources.push(this); } start(t = 0) { this.startAt = t; } stop(t) { this.stopAt = t; } }
class FakeCtx { currentTime = 10; sampleRate = 8000; sources = []; destination = new FakeNode();
  createGain() { const n: any = new FakeNode(); n.gain = new Param(1); return n; } createOscillator() { const n: any = new FakeSource(this); n.frequency = new Param(440); return n; }
  createBiquadFilter() { const n: any = new FakeNode(); n.frequency = new Param(350); n.Q = new Param(1); return n; } createStereoPanner() { const n: any = new FakeNode(); n.pan = new Param(); return n; }
  createBufferSource() { return new FakeSource(this); } createBuffer(c, length) { const d = new Float32Array(length); return { length, getChannelData: () => d }; } }

test('the sound: one cue the moment it breaks (never on resume, never again); quiet, short, silent muted, safe with no audio', () => {
  assert.equal(typeof (globalThis as any).AudioContext, 'undefined', 'the tests run with no AudioContext');
  const { seed, id } = eyeAnnex(), { s, g, plan } = enter(seed, id); atThreshold(g, plan); step(g, 1000);
  assert.equal(g.annexCues, undefined, 'nothing before it breaks');
  s.playSeconds = 50; g.interact(); g.sync();
  assert.deepEqual(g.annexCues, [{ sound: ANNEX_CUES.eye, x: plan.door.x, y: plan.door.y }], 'one cue, at the wall');
  g.interact(); g.primaryAttack(3000, { x: AHEAD[plan.dir][0], y: AHEAD[plan.dir][1] }); for (let t = 3016; t < 3300; t += 16) step(g, t); assert.equal(g.annexCues.length, 1, 'once');
  const mid = JSON.parse(js(s)); mid.playSeconds = 50.2; const g1: any = new Game(migrateSave(mid), 9000); assert.ok(g1.annexBloom?.eye, 'the flare resumes'); assert.equal(g1.annexCues, undefined, 'but the sound does not');
  // a coffin door's wake has its own gentler cue
  const coffin = save(seed); coffin.consequences.dungeons[id] = { treasureAnnex: 1 }; Object.assign(coffin.session, { area: 'overworld', rx: 3, ry: -2, x: 16, y: 16 }); Object.assign(coffin.position, { area: 'overworld', rx: 3, ry: -2, x: 16, y: 16 });
  const gc: any = new Game(coffin, 0); gc.installSystems(); coffin.session.activeDungeonId = id; coffin.session.dungeonReturn = { rx: 3, ry: -2, x: 16, y: 16 }; gc.loadArea('dungeon', false);
  gc.player.x = plan.threshold.x; gc.player.y = plan.threshold.y; step(gc, 1000); assert.equal(gc.annexCues?.[0]?.sound, ANNEX_CUES.wake);
  assert.ok(BATTLE_SFX.sounds.annexWake[0] < BATTLE_SFX.sounds.annexEyeBreak[0], 'gentler');
  // the sound effects: played once, quiet and about a second and a half long; muted, nothing scheduled
  const ctx: any = new FakeCtx(), events = [], b = new BattleSfx(ctx, { seed: 3, onEvent: (e) => events.push(e) });
  assert.ok(b.annexCue(g.annexCues[0], g.player)); const ev = events.find((e) => e.name === 'annexEyeBreak'); assert.ok(ev);
  assert.ok(ev.end - ev.at >= 1 && ev.end - ev.at <= 1.6, `${(ev.end - ev.at).toFixed(2)} s`); assert.ok(BATTLE_SFX.sounds.annexEyeBreak[0] <= .4, 'not loud');
  assert.ok(ctx.sources.length > 0 && ctx.sources.length <= 16, `${ctx.sources.length} sources (bounded)`); assert.ok(ctx.sources.every((q) => q.stopAt != null), 'every source ends');
  assert.ok(b.annexCue({ sound: ANNEX_CUES.wake, x: plan.door.x, y: plan.door.y }, g.player));
  const quiet: any = new FakeCtx(), m = new BattleSfx(quiet, { seed: 3 }); m.setMuted(true); const before = quiet.sources.length;
  assert.equal(m.annexCue(g.annexCues[0], g.player), false); assert.equal(quiet.sources.length, before, 'muted: nothing scheduled');
  assert.equal(b.annexCue({ sound: 'roarSpino' }, g.player), false, 'only its own sounds'); assert.equal(b.annexCue(null, g.player), false);
});
