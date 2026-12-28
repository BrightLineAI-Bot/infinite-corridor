// The Wallwright's rework (Tim, 2026-12-28, wave 2): its back a walking work site; mortar boxes; a barracks box of short-lived workers
// (biters, gunners, swarms); Block Hurl; Demolition (timed and proximity charges); its traps (False Floor, Cave-In) with the path check
// still guaranteeing a way out and every trap telegraphed; Hod Rush and Wing Pass; sticky charges that never kill; the roaming pin
// (version 2, more often near keeps and castles) with version 1 regenerating exactly as release 1492; pools grown in place from a
// release-1492 record; exact resume; both views.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { arena, run } from './pachy-harness.ts';
import { wallLate } from '../src/wallwright.ts';
import { WALL, WALL_KIND, WORKS_KIND, MITE_KIND, WALL_ATTACKS, WALL_MOVES, WALL_PHASES, WALL_SPAWN, WALL_PLACES, WALL_CAPS, WALL_COST, WALL_FX_VERSION, wallPools, wallLive, wallBlocks, wallWorks,
  tuneWall, wallFieldSpawns, wallRoll, resetWallRuntime, wallMites } from '../src/wallwright.ts';
import { wallWorld, wallHome, wallPin, wallSlain } from '../src/wallwright-hooks.ts';
import { drawWall, drawWallGround, WALL_FORM, WALL_MASONRY } from '../src/wallwright-render.ts';
import { wallMesh, createWallTrack, sampleWall, WALL_SKELETON, drawWallCloseFx } from '../src/close-view-beast-wall.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, PACK_KINDS } from '../src/monster-pack.ts';
import { BESTIARY_LORE } from '../src/bestiary-lore.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';

const noRandom = (fn: () => any) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Wallwright'); }; try { return fn(); } finally { Math.random = r; } };
// the pack world over a tile grid, with the real hooks (as tests/wallwright.test.ts builds it)
function world(o: any = {}) {
  const size = o.size || 32, tiles = Array.from({ length: size * size }, (_, i) => ({ x: i % size, y: (i / size) | 0, kind: 'floor', ...(o.wall?.(i % size, (i / size) | 0) ? { blocked: true, kind: 'wall' } : {}) }));
  for (const d of o.doors || []) Object.assign(tiles[d.y * size + d.x], { door: true, blocked: false, kind: 'door' });
  const w: any = arena({ size, player: o.player || { x: 16, y: 22 } }), map = { tiles, width: size, height: size, objects: [], entry: null };
  const pass = (x: number, y: number) => { const t: any = map.tiles[y * size + x]; return !!t && !t.blocked && !t.build; };
  w.map = map; w.width = size; w.height = size;
  w.open = (x: number, y: number) => { for (let ty = Math.floor(y + .5); ty <= Math.floor(y + .88 - 1e-6); ty++) for (let tx = Math.floor(x + .24); tx <= Math.floor(x + .76 - 1e-6); tx++) if (tx < 0 || ty < 0 || tx >= size || ty >= size || !pass(tx, ty)) return false; return true; };
  w.move = (e: any, dx: number, dy: number) => { if (!w.open(e.x + dx, e.y + dy)) return false; e.x += dx; e.y += dy; return true; };
  w.shotBlocked = (x: number, y: number) => !pass(Math.floor(x), Math.floor(y));
  w.slows = []; w.slow = (k: number, t: number) => w.slows.push([k, t]);
  const game: any = { map, area: o.area || 'overworld', player: w.player, save: freshSave(), get enemies() { return w.enemies; }, set enemies(v) { w.enemies = v; } };
  game.scaleToRegion = (c: any) => { c.threatRing = 60; c.scaled = true; return c; };
  Object.assign(w, wallWorld(game, (kind: string, x: number, y: number) => createCombatant(kind, x, y, false, []))); w.game = game;
  return w;
}
function mason(w: any, o: any = {}) {
  const e: any = createCombatant(WALL_KIND, o.x ?? 16, o.y ?? 16, false, []); tuneWall(e, { hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); Object.assign(e, { id: o.id || 'ww', hp: o.hp ?? 1e6, maxHp: o.hp ?? 1e6, aggro: true });
  e.packAttacks = [...(o.moves || e.packAttacks)]; wallPools(e); w.enemies.push(e); return e;
}
function fire(id: string, o: any = {}) { const w = world(o), e = mason(w, { moves: [id], ...o.foe }); e.pack.cd = {}; e.pack.gap = 0; o.setup?.(w, e); run(w, o.seconds ?? 5, (t: number) => o.each?.(w, e, t)); return { w, e }; }
const hits = (w: any, src: string) => w.hurts.filter((h: any) => h.source === src).length;
const stones = (w: any) => w.map.tiles.filter((t: any) => t.wallwright);
const mites = (w: any) => w.enemies.filter((q: any) => q.kind === MITE_KIND && !q.dead);
const work = (e: any, kind: string) => e.wallFx.works.find((q: any) => q.on && q.kind === kind);
const marked = (e: any) => e.wallFx.marks.some((m: any) => m.on && m.warn > 0) || e.wallFx.blasts.some((q: any) => q.on);

test('the rework\'s table: frozen, every new move a module, its biggest blow inside the knife-edge it had, its worker a named kind with lore; no Math.random', () => {
  for (const T of [WALL.hurl, WALL.mortarBox, WALL.hive, WALL.mites, WALL.mites.biter, WALL.mites.gunner, WALL.mites.swarm, WALL.demo, WALL.stage, WALL.cave, WALL.rush, WALL.flight, WALL.flight.grenade, WALL.sticky, WALL_PHASES, WALL_COST, WALL_SPAWN.roam, WALL_PLACES.v1, WALL_MASONRY]) assert.ok(Object.isFrozen(T));
  assert.equal(WALL_MOVES.length, 15); for (const id of WALL_MOVES) { assert.equal(ATTACK_MODULES[id], WALL_ATTACKS[id], id); assert.ok(WALL_ATTACKS[id].windup >= .5, `${id}: a beat to read it`); }
  for (const id of [...WALL_PHASES.one, ...WALL_PHASES.two]) assert.ok(WALL_MOVES.includes(id), id);
  const peak = Math.max(...WALL_MOVES.map((id) => WALL_ATTACKS[id].damage), WALL.flight.grenade.dmg); assert.equal(peak, WALL_ATTACKS.wallBoulder.damage, 'Boulder Charge stays its biggest blow (the knife-edge, unchanged)'); assert.ok(peak <= 1.35);
  const P = MONSTER_PACK[MITE_KIND]; assert.ok(P && P.unique && P.prototypeOnly && P.noEcho); assert.ok(!PACK_KINDS.includes(MITE_KIND)); assert.ok(BESTIARY_LORE[MITE_KIND]?.met);
  const src = ['wallwright', 'wallwright-hooks', 'wallwright-render', 'close-view-beast-wall'].map((m) => readFileSync(new URL(`../src/${m}.ts`, import.meta.url), 'utf8')).join('\n'); assert.doesNotMatch(src, /Math\.random\(/);
});

test('Block Hurl: a block over its head, a marked landing, a hit on one who stays and none on one who leaves; missed, it lands as rubble one high', () => {
  let carried = 0, ring = false, rubble = 0;
  const { w } = fire('wallHurl', { seconds: 2.2, each: (w: any, e: any) => { w.player.x = 16; w.player.y = 22; carried = Math.max(carried, e.wallCarry || 0); if (e.pack.attack === 'wallHurl' && e.pack.phase === 'windup' && e.wallFx.marks.some((m: any) => m.on && m.kind === 'ring')) ring = true; rubble = Math.max(rubble, stones(w).length); } });
  assert.ok(carried > .8 && ring); assert.equal(hits(w, 'wallHurl'), 1); assert.equal(rubble, 0, 'it shattered on her');
  let left = false; const { w: w2 } = fire('wallHurl', { seconds: 2.2, each: (w: any, e: any) => { if (e.pack.phase === 'active') left = true; w.player.x = left ? 24 : 16; w.player.y = 22; rubble = Math.max(rubble, stones(w).length); } }); assert.equal(hits(w2, 'wallHurl'), 0, 'stepped off the mark');
  assert.equal(rubble, 1, 'missed: it lies as rubble'); assert.ok(stones(w2).every((t: any) => t.buildLevel === WALL.hurl.rubble.level));
});

test('Mortar Box: a box that lobs a marked shell at her every few seconds; stands whole until broken; at most two', () => {
  const { w, e } = fire('wallMortarBox', { seconds: 12, each: (w: any) => { w.player.x = 16; w.player.y = 22; } });
  const W = work(e, 'mortarbox'); assert.ok(W, 'a mortar box'); assert.equal(stones(w).length, 1); const n = hits(w, 'wallMortarBox'); assert.ok(n >= 2 && n <= 4, `${n} shells`);
  const stand = w.enemies.find((q: any) => q.kind === WORKS_KIND && !q.dead); assert.equal(stand.maxHp, Math.round(1e6 * WALL.mortarBox.share)); stand.hp = 0; run(w, 1 / 30, () => {}); assert.ok(!work(e, 'mortarbox'), 'broken');
  // she moves on: every shell lands where she was when it was fired, so a Wayfarer on the move is never hit
  const { w: w2 } = fire('wallMortarBox', { seconds: 12, each: (w: any, _e: any, t: number) => { w.player.x = 10 + (t * 3) % 12; w.player.y = 22; } }); assert.ok(hits(w2, 'wallMortarBox') <= 1, 'a runner outpaces its shells');
  const W3 = world(), e3 = mason(W3, { moves: ['wallMortarBox'] }); run(W3, 60, () => { W3.player.x = 16; W3.player.y = 22; e3.pack.cd = {}; e3.wallHod = WALL.hod.max; assert.ok(wallWorks(e3, 'mortarbox') <= WALL.mortarBox.cap); });
});

test('Barracks Box: biters, gunners and swarms, a few at a time, regionally scaled, each gone after its minute; all gone when it falls', () => {
  const roles = new Set(); let most = 0, scaled = true;
  const { w, e } = fire('wallHive', { seconds: 40, each: (w: any, e: any) => { if (work(e, 'hive')) e.pack.cd.wallHive = 999; w.player.x = 16; w.player.y = 24; w.player.hp = 1e6; const m = mites(w); most = Math.max(most, m.length); for (const q of m) { roles.add(q.wallMiteRole); scaled &&= q.scaled === true && q.noRewards && q.summonedBy === 'ww'; } } });
  assert.deepEqual([...roles].sort(), ['biter', 'gunner', 'swarm']); assert.ok(most >= 2 && most <= WALL.hive.alive, `${most} at once`); assert.ok(scaled, 'every worker took the region\'s scaling and pays nothing');
  assert.ok(work(e, 'hive') === undefined || work(e, 'hive').made <= WALL.hive.total); assert.ok(hits(w, 'wallMite') + hits(w, 'wallMiteShot') >= 1, 'they fight');
  // a minute, then dust (the box long gone)
  const left = mites(w); run(w, WALL.mites.life + 1, () => { w.player.x = 16; w.player.y = 24; e.pack.cd.wallHive = 999; }); for (const q of left) assert.ok(q.dead, 'crumbled'); assert.equal(mites(w).length, 0);
  // the Wallwright falls: its workers go with it
  const { w: w2, e: e2 } = fire('wallHive', { seconds: 12, each: (w: any) => { w.player.x = 16; w.player.y = 24; } }); assert.ok(wallMites(e2, w2.enemies) >= 1);
  e2.dead = true; e2.hp = 0; wallSlain(w2.game, e2); assert.equal(wallMites(e2, w2.enemies), 0);
  // a gunner's shot stops on stone
  const W3 = world({ wall: (x: number, y: number) => y === 20 && x >= 4 && x <= 28 }); const e3 = mason(W3, { moves: ['wallTrowel'], y: 12 }); e3.pack.cd = { wallTrowel: 999 };
  const g: any = W3.spawnWallMite(e3, 'gunner', 16, 16, 'g1'); g.wallMiteCd = 0; run(W3, 6, () => { W3.player.x = 16; W3.player.y = 23; g.x = Math.min(g.x, 16); g.y = Math.min(g.y, 16); }); assert.equal(hits(W3, 'wallMiteShot'), 0, 'behind the wall');
});

test('Demolition: red-banded charge blocks, timed and proximity, each with its blast ring before it goes; a broken one is disarmed', () => {
  let rings = 0; const { w, e } = fire('wallDemo', { seconds: 6, each: (w: any, e: any) => { w.player.x = 16; w.player.y = 22; rings = Math.max(rings, e.wallFx.blasts.filter((q: any) => q.on).length); } });
  assert.ok(rings >= WALL.demo.min, `${rings} charges`); const kinds = new Set(e.wallFx.blasts.map((q: any) => q.kind)); assert.ok(kinds.has('timed'));
  // a Wayfarer who stands among them is caught; every blast had warn time (a fuse) first
  const { w: w2, e: e2 } = fire('wallDemo', { seconds: 8, each: (w: any, e: any) => { const q = e.wallFx.blasts.find((b: any) => b.on); if (q) { w.player.x = q.x + .6; w.player.y = q.y; } else { w.player.x = 16; w.player.y = 22; } } });
  assert.ok(hits(w2, 'wallDemo') >= 1, 'caught standing by a charge');
  // one broken first: disarmed, no blast from it
  const { w: w3, e: e3 } = fire('wallDemo', { seconds: 1.6, each: (w: any) => { w.player.x = 16; w.player.y = 22; } }); const st = w3.enemies.find((q: any) => q.kind === WORKS_KIND && !q.dead);
  const armed = e3.wallFx.blasts.filter((q: any) => q.on).length; st.hp = 0; run(w3, 2 / 30, () => {}); assert.ok(armed >= 2); assert.equal(e3.wallFx.blasts.filter((q: any) => q.on).length, 0, 'every charge disarmed with its blocks');
  run(w3, 6, () => { w3.player.x = 16; w3.player.y = 22; e3.pack.cd.wallDemo = 999; }); assert.equal(hits(w3, 'wallDemo'), 0);
});

test('False Floor: a low stage across her way; on it, it sparks (marked) and blows out under her; off it in time, nothing', () => {
  let lit = false;
  const step = (w: any, e: any, leave: boolean) => { const W = work(e, 'stage'); if (W && W.arm === 1) lit = true; if (!W) { w.player.x = 16; w.player.y = 21; return; }
    const c = W.cells.find((c: any) => c.on); if (leave && W.arm === 1) { w.player.x = 16; w.player.y = 12; } else if (W.arm === 0) { w.player.x = c.x; w.player.y = c.y - .2; } };
  const { w } = fire('wallStage', { seconds: 4, each: (w: any, e: any) => step(w, e, false) }); assert.ok(lit, 'it sparked first'); assert.equal(hits(w, 'wallStage'), 1, 'blown out under her'); assert.ok(w.said.includes(WALL.text.stageLit));
  const { w: w2 } = fire('wallStage', { seconds: 4, each: (w: any, e: any) => step(w, e, true) }); assert.equal(hits(w2, 'wallStage'), 0, 'stepped off when it sparked');
  const { w: w3, e: e3 } = fire('wallStage', { seconds: 1.4, each: (w: any) => { w.player.x = 16; w.player.y = 21; } }); const S = stones(w3); assert.ok(S.length >= WALL.stage.len && S.every((t: any) => t.buildLevel === WALL.stage.level), 'one high: a step up');
  run(w3, WALL.stage.life + 1, () => { w3.player.x = 16; w3.player.y = 12; e3.pack.cd.wallStage = 999; }); assert.equal(stones(w3).length, 0, 'never stood on, it crumbles'); assert.equal(hits(w3, 'wallStage'), 0);
});

// she can still walk from her tile to a way out and to the Wallwright
function freeWay(w: any, e: any, exits: any[]) {
  const size = w.width, seen = new Uint8Array(size * size), st = [Math.floor(w.player.y + .75) * size + Math.floor(w.player.x + .5)], ok = (i: number) => { const t = w.map.tiles[i]; return t && !t.blocked && !t.build; };
  for (const i of st) seen[i] = 1;
  while (st.length) { const i = st.pop()!, x = i % size, y = (i / size) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * size + nx; if (nx < 0 || ny < 0 || nx >= size || ny >= size || seen[j] || !ok(j)) continue; seen[j] = 1; st.push(j); } }
  const near = (x: number, y: number) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (seen[(y + dy) * size + x + dx]) return true; return false; };
  return { exit: exits.length ? exits.some((q) => seen[q.y * size + q.x]) : true, foe: near(Math.round(e.x), Math.round(e.y)) };
}
test('Cave-In: it walls her in with one gap, the floor marked as the walls lean in; inside she is crushed, out through the gap she is not; never sealed', () => {
  let ring = 0, floor = false, way = true;
  const { w } = fire('wallCaveIn', { seconds: 4, each: (w: any, e: any) => { w.player.x = 16; w.player.y = 22; const W = work(e, 'cave'); if (W) { ring = Math.max(ring, W.cells.filter((c: any) => c.on).length); way &&= freeWay(w, e, []).foe; } if (e.wallFx.marks.some((m: any) => m.on && m.kind === 'floor')) floor = true; } });
  assert.ok(ring >= WALL.cave.min && ring <= WALL_CAPS.cells, `${ring} blocks`); assert.ok(floor, 'its floor marked'); assert.ok(way, 'a way to it through the gap'); assert.equal(hits(w, 'wallCaveIn'), 1, 'stayed: crushed');
  assert.equal(stones(w).length, 0, 'the walls came down');
  // she leaves through the gap while they lean
  const { w: w2 } = fire('wallCaveIn', { seconds: 4, each: (w: any, e: any) => { const W = work(e, 'cave'); if (W?.arm === 1) { const gx = Math.sign(w.player.x - e.x) || 0, gy = gx ? 0 : 1; void gy; w.player.x = 16; w.player.y = 26; } else if (!W) { w.player.x = 16; w.player.y = 22; } } });
  assert.equal(hits(w2, 'wallCaveIn'), 0, 'out through the gap');
  // cramped rooms: every Cave-In it raises leaves her a way out and a way to it
  let raised = 0; for (let k = 0; k < 8; k++) { const door = { x: 22, y: 14 }, wall = (x: number, y: number) => x < 8 || x > 22 || y < 9 || y > 19;
    const W = world({ wall: (x: number, y: number) => wall(x, y) && !(x === door.x && y === door.y), doors: [door], player: { x: 15 + (k % 5), y: 11 + (k % 6) } }), e = mason(W, { id: `cv${k}`, x: 10 + (k % 3), y: 14, moves: ['wallCaveIn'] }); e.pack.cd = {}; e.pack.gap = 0;
    run(W, 3, () => { W.player.hp = 1e6; if (work(e, 'cave')) { raised++; const f = freeWay(W, e, [door]); assert.ok(f.exit && f.foe, `fight ${k}: never sealed`); } }); }
  assert.ok(raised > 0, 'it raised some');
});

test('Hod Rush and Wing Pass: marked lanes; the rush hits and dazes itself on stone; the pass flies over, wings and grenades, and lands on open ground', () => {
  { const { w } = fire('wallRush', { seconds: 3, each: (w: any) => { w.player.x = 22; w.player.y = 16; } }); assert.equal(hits(w, 'wallRush'), 1); }
  { let dazed = false; const W = world({ wall: (x: number) => x >= 25 }), e = mason(W, { moves: ['wallRush'] }); e.pack.cd = {}; e.pack.gap = 0;
    run(W, 3, () => { W.player.x = 23.5; W.player.y = 16; W.player.hp = 1e6; if (e.wallState === 'dazed') dazed = true; }); assert.ok(dazed, 'into the wall: dazed'); }
  let rose = 0, wings = 0, lane = false;
  const { w, e } = fire('wallFlight', { seconds: 3.5, each: (w: any, e: any) => { w.player.x = 16; w.player.y = 21; rose = Math.max(rose, e.wallLift || 0); wings = Math.max(wings, e.wallWings || 0); if (e.wallFx.marks.some((m: any) => m.on && m.kind === 'lane')) lane = true; } });
  assert.ok(lane && wings === 1 && rose >= WALL.flight.lift * .9, `lift ${rose}`); assert.equal(hits(w, 'wallFlight'), 1, 'its wings'); assert.ok(hits(w, 'wallGrenade') <= WALL.flight.drops.length);
  assert.ok(w.open(e.x, e.y), 'landed on open ground'); assert.equal(e.wallLift, 0);
  let gone = false; const { w: w2 } = fire('wallFlight', { seconds: 3.5, each: (w: any, e: any) => { if (e.pack.phase === 'active') gone = true; w.player.x = gone ? 4 : 16; w.player.y = gone ? 4 : 21; } }); assert.equal(hits(w2, 'wallFlight') + hits(w2, 'wallGrenade'), 0, 'out of its lane');
});

test('Sticky Charge: stuck to her it rides with her and goes off; good damage, never a kill; missed, it goes off on the ground', () => {
  const { w, e } = fire('wallSticky', { seconds: 1.5, each: (w: any) => { w.player.x = 16; w.player.y = 22; } });
  const q = e.wallFx.blasts.find((b: any) => b.on && b.kind === 'sticky'); assert.ok(q?.stuck, 'stuck to her'); assert.ok(w.said.includes(WALL.text.stuck));
  w.hurt = (_s: any, n: number, o: any) => { w.hurts.push({ source: o.source, amount: n }); w.player.hp -= n; return true; }; w.player.hp = 30;
  run(w, 4, () => { w.player.x = 6; w.player.y = 6; e.pack.cd.wallSticky = 999; }); assert.equal(hits(w, 'wallSticky'), 1, 'it rode with her'); assert.equal(w.player.hp, WALL.sticky.spare, 'left on her feet');
  const { w: w2 } = fire('wallSticky', { seconds: 5, each: (w: any, e: any) => { w.player.x = e.pack.phase === 'active' || !e.pack.attack ? 26 : 16; w.player.y = 22; } }); assert.equal(hits(w2, 'wallSticky'), 0, 'missed: off on the ground, away from her');
});

test('bounded: a long fight with every move never passes its pools, blocks, structures, workers or stand-ins; the pools are allocated once', { timeout: 120000 }, () => {
  noRandom(() => { const w = world(), e = mason(w, { hp: 6000 }); const F = e.wallFx, seen = new Set(); let maxB = 0, maxW = 0, maxM = 0;
    run(w, 150, (t: number) => { w.player.hp = 1e6; w.player.x = 16 + Math.sin(t * .4) * 6; w.player.y = 20 + Math.cos(t * .3) * 4; if (t > 90) e.hp = Math.min(e.hp, 2900); if (e.pack.attack) seen.add(e.pack.attack);
      maxB = Math.max(maxB, wallBlocks(e)); maxW = Math.max(maxW, w.enemies.filter((q: any) => q.kind === WORKS_KIND && !q.dead).length); maxM = Math.max(maxM, mites(w).length);
      for (const k of ['bolts', 'marks', 'patches', 'stones', 'bursts', 'works', 'blasts']) assert.equal(F[k].length, (WALL_CAPS as any)[k]); assert.equal(e.wallFx, F); });
    assert.ok(maxB <= WALL_CAPS.blocks && maxW <= WALL_CAPS.works && maxM <= WALL.hive.alive, `${maxB} blocks, ${maxW} stand-ins, ${maxM} workers`);
    assert.ok(seen.size >= 10, `${seen.size} moves used: ${[...seen].join(', ')}`); assert.equal(e.wallPhase, 2); });
});

test('pools: a release-1492 record grows in place (its structures kept); a reload spends its traps and charges, keeps its boxes', () => {
  const e: any = createCombatant(WALL_KIND, 5, 5, false, []);
  e.wallFx = { v: 1, clock: 3, seq: 4, works: Array.from({ length: 4 }, (_, i) => ({ on: i === 0, id: 'w:1', kind: 'course', n: 3, cells: Array.from({ length: 5 }, (_, j) => ({ on: i === 0 && j < 3, x: j, y: 2, level: 2 })), sx: 1, sy: 0, t: 1, life: 18, next: 0, hp: 10, maxHp: 10, seq: 1 })),
    bolts: Array.from({ length: 6 }, () => ({ on: false })), marks: Array.from({ length: 8 }, () => ({ on: false })), patches: Array.from({ length: 6 }, () => ({ on: false })), stones: Array.from({ length: 6 }, () => ({ on: false })), bursts: Array.from({ length: 6 }, () => ({ on: false })) };
  const F = wallPools(e); assert.equal(F.v, WALL_FX_VERSION); for (const k of ['works', 'bolts', 'marks', 'blasts']) assert.equal(F[k].length, (WALL_CAPS as any)[k]);
  assert.ok(F.works[0].on && F.works[0].cells.length === WALL_CAPS.cells && F.works[0].cells.filter((c: any) => c.on).length === 3, 'its course kept'); assert.equal(F.clock, 3);
  F.works[1].on = true; F.works[1].kind = 'cave'; F.works[1].cells[0].on = true; F.works[2].on = true; F.works[2].kind = 'mortarbox'; F.works[2].cells[0].on = true; F.works[2].n = 1; F.blasts[0].on = true;
  resetWallRuntime(e); assert.ok(!F.works[1].on, 'the trap spent'); assert.ok(F.works[2].on, 'the box stands'); assert.equal(wallLive(e, 'blasts'), 0); assert.deepEqual(e.packAttacks, [...WALL_PHASES.one]);
});

// ------------------------------------------------------------------------------------------------ where it roams
const field = () => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind: (i * 7) % 211 === 0 ? 'lava' : 'yardGrass', elev: (i % 97) === 0 ? 1 : 0 })), objects: [{ kind: 'rock', x: 12, y: 9 }] as any[], enemySpawns: [{ id: 'o', kind: 'ashling', x: 2, y: 2 }] as any[], landscape: { biome: 'grassland' } });
test('version 1 ground, places and homes regenerate exactly as release 1492 (digest measured on main de4fb42391)', () => {
  const map = field(), h = createHash('sha256'); let n = 0;
  for (let i = 0; i < 4000; i++) { const rx = -60 + (i % 120), ry = -20 + Math.floor(i / 120); for (const home of [false, true]) { const L = wallFieldSpawns(map, 'DG', rx, ry, 1, home); n += L.length; h.update(JSON.stringify(L)); } }
  for (let i = 0; i < 3000; i++) for (const k of ['keep', 'hall', 'crossing']) h.update(String(wallRoll('DG', `p${i}`, k, 5 + i % 40, 1)));
  for (let i = 0; i < 1500; i++) h.update(String(wallHome('DG', i % 50 - 25, Math.floor(i / 50) - 15, 1)));
  assert.deepEqual({ n, digest: h.digest('hex').slice(0, 16) }, { n: 481, digest: '11cb05b38a7cb034' });
});
test('version 2 (the roaming pin): every biome at its away odds, near keeps and castles at its home odds; new places at the rework\'s odds; ids its own', () => {
  const map = field(); let a = 0, hh = 0, total = 0;
  for (let i = 0; i < 6000; i++) { const rx = 10 + (i % 80), ry = -40 + Math.floor(i / 80); total++; const A = wallFieldSpawns(map, 'S', rx, ry, 2, false), H = wallFieldSpawns(map, 'S', rx, ry, 2, true); if (A.length) { a++; assert.equal(A[0].id, `S:wallwright:v2:${rx}:${ry}:0`); } if (H.length) hh++; }
  assert.ok(Math.abs(a / total - WALL_SPAWN.roam.away / 1000) < .008, `away ${(a / total).toFixed(3)}`); assert.ok(Math.abs(hh / total - WALL_SPAWN.roam.home / 1000) < .02, `home ${(hh / total).toFixed(3)}`);
  assert.ok(WALL_SPAWN.roam.away > WALL_SPAWN.perThousand && WALL_SPAWN.roam.home > WALL_SPAWN.homePerThousand, 'more of it everywhere, most at home');
  // home: a wider ring round castles, and great keeps too
  let h1 = 0, h2 = 0; for (let i = 0; i < 600; i++) { const x = i % 40 - 20, y = Math.floor(i / 40) - 7; if (wallHome('S', x, y, 1)) h1++; if (wallHome('S', x, y, 2)) { h2++; } else assert.ok(!wallHome('S', x, y, 1), 'version 2 home holds version 1 home'); }
  assert.ok(h2 > h1, `${h1} → ${h2} sections`);
  // places: the pin records its version; keeps at the rework's odds
  let keeps = 0; for (let i = 0; i < 3000; i++) { const q: any = {}; wallPin('S', `k${i}`, q, true, 'keep', 40, true); if (q.wallwright) { keeps++; assert.equal(q.wallwright, WALL_PLACES.version); } }
  assert.ok(Math.abs(keeps / 3000 - WALL_PLACES.keep.perThousand / 1000) < .03, `${keeps}`); assert.ok(WALL_PLACES.keep.perThousand > WALL_PLACES.v1.keep);
  // the game pins new ground at version 2, and lays it there (its workers and stand-ins nowhere yet)
  const s: any = freshSave(); s.seed = 'WALL-V2'; const g: any = new Game(s, 0); g.rx = 31; g.ry = 8; g.loadArea('overworld', false); assert.equal(s.atlas['31,8'].wallVersion, 2);
  assert.ok(!g.enemies.some((q: any) => q.kind === MITE_KIND || q.kind === WORKS_KIND));
});

// ------------------------------------------------------------------------------------------------ in the game, and both views
test('in the game: a worker is born scaled to the region; the Close View body stays in budget with its quarters and wings; both views draw every new piece', () => {
  const s: any = freshSave(); s.seed = 'WALL-MITE'; const g: any = new Game(s, 0); g.rx = 40; g.ry = 12; g.loadArea('overworld', false);
  const o: any = tuneWall(createCombatant(WALL_KIND, 16, 16, false, [])); o.id = 'own'; wallPools(o); g.enemies.push(o);
  const m: any = g.packWorld(1 / 30, 1000).spawnWallMite(o, 'gunner', 14, 16, 'own:m1'); assert.ok(m && Number.isFinite(m.threatRing), 'the region\'s scaling'); assert.ok(m.noRewards && m.summonedBy === 'own');
  assert.ok(WALL_SKELETON.count <= BEAST_SLOT.maxBones); for (const tier of ['full', 'balanced', 'low'] as const) assert.ok((wallMesh(tier) as any).triangles <= BEAST_SLOT.triangles[tier], tier);
  const calls = { n: 0 }, c = new Proxy({} as any, { get(t, k) { if (k in t) return t[k]; return (..._a: any[]) => { calls.n++; return { addColorStop() {} }; }; }, set(t, k, v) { t[k] = v; return true; } });
  const w = world(), e = mason(w, { hp: 3000 }); let cards = 0;
  run(w, 50, (t: number) => { w.player.hp = 1e6; if (t > 25) e.hp = Math.min(e.hp, 1400); assert.equal(drawWall(c, e, 48, t * 1000, 0, 0, null, w.enemies), true); drawWallGround(c, e, 48, t * 1000, {}); drawWallGround(c, e, 48, t * 1000, { bare: true });
    for (const q of w.enemies) if (q !== e) assert.equal(drawWall(c, q, 48, t * 1000, 0, 0, { reduceMotion: true }, w.enemies), true);
    const tr = e._tr ||= createWallTrack(); assert.ok(sampleWall(tr, e, { now: t * 1000, x: e.x, y: e.y, z: 0, tier: 'balanced', reduce: false })); drawWallCloseFx([e], () => { cards++; }, false, t * 1000); });
  assert.ok(calls.n > 1000 && cards > 0); assert.ok(WALL_FORM.sprites <= 32 && WALL_FORM.masonry <= 64);
});

test('far out its health rises (ring-scaled, data table): × 1 to ring WALL.late.from, × WALL.late.hp from WALL.late.to; its blows unchanged', () => {
  assert.ok(Object.isFrozen(WALL.late)); assert.equal(wallLate(0), 1); assert.equal(wallLate(WALL.late.from), 1); assert.equal(wallLate(WALL.late.to), WALL.late.hp); assert.equal(wallLate(5000), WALL.late.hp);
  const a: any = tuneWall(createCombatant(WALL_KIND, 0, 0, false, []), WALL.vitals, 400), b: any = tuneWall(createCombatant(WALL_KIND, 0, 0, false, []), WALL.vitals, 1000);
  assert.equal(a.maxHp, WALL.vitals.hp); assert.equal(b.maxHp, Math.round(WALL.vitals.hp * WALL.late.hp)); assert.equal(a.damage, b.damage);
});
