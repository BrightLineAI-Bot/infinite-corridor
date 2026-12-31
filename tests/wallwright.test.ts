// The Wallwright (Tim, 2026-12-28: "finish the bosses and make all those echoes and all their stuff available once they're defeated"; design
// catalogue M2): a mason-beetle mid-boss that builds walls, pillboxes and ramps during the fight, with a path check after every build so it
// never seals the Wayfarer in. Its table; the path check; its moves (each marked, each bounded); Load-Bearing at half health; its stonework's
// stand-ins; where it is laid (version-pinned on new ground and new places only; old journeys regenerate byte for byte); its reward (Mason's
// Eye, taught once, and working; its material); the save record and exact resume mid-fight with its structures standing; both views; and
// duels at par builds against the Foundry Bailiffs' reference.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { arena, run } from './pachy-harness.ts';
import { WALL, WALL_KIND, WORKS_KIND, WALL_ATTACKS, WALL_MOVES, WALL_PHASES, WALL_SPAWN, WALL_PLACES, WALL_CAPS, WALL_SAVE, wallPools, wallLive, wallBlocks, wallWorks, tuneWall, wallEarly, wallBuildOk,
  wallFieldSpawns, wallPlaceSpawns, wallRoll, ensureWallState, noteWallSlain, wallSlainBefore, resetWallRuntime, wallWindowMult, wallBlockHp, cellsOn } from '../src/wallwright.ts';
import { wallWorld, wallPin, wallHome } from '../src/wallwright-hooks.ts';
import { drawWall, drawWallGround, wallStance, WALL_FORM } from '../src/wallwright-render.ts';
import { wallMesh, createWallTrack, sampleWall, WALL_SKELETON, drawWallCloseFx } from '../src/close-view-beast-wall.ts';
import { CLOSE_VIEW_BEASTS } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, PACK_KINDS } from '../src/monster-pack.ts';
import { BEAST_PASSIVES, BEAST_PASSIVE_TEXT, MASON_EYE } from '../src/beast-passives.ts';
import { ECHOES, toggleEcho, grantSlainEchoes } from '../src/echoes.ts';
import { BUILD, placeBuild, stoneStack, buildLife, buildRefusal } from '../src/building.ts';
import { BOSS_MATERIALS, bossOf, bossMaterialDrop } from '../src/boss-skins.ts';
import { BESTIARY_LORE } from '../src/bestiary-lore.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, generatePinnedDungeon } from '../src/game.ts';
import { pentagonPlan } from '../src/pentagon.ts';
import { regionalThreat } from '../src/world.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { hashSeed } from '../src/random.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { characterStats } from '../src/game.ts';
import { seaBossRow } from '../src/sea-creatures.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const sha = (o: any) => createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 16);
const noRandom = (fn: () => any) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Wallwright'); }; try { return fn(); } finally { Math.random = r; } };

// ------------------------------------------------------------------------------------------------ a headless world with a tile grid
// The pack world (tests/pachy-harness.ts) over a map of `size` tiles a side, with the real hooks (wallwright-hooks.ts wallWorld) on a game
// stand-in: they lay and lift its stone on the tiles, check the path and make its stand-ins. `wall(x, y)` closes a tile; `door` its ways out.
function world(o: any = {}) {
  const size = o.size || 32, tiles = Array.from({ length: size * size }, (_, i) => ({ x: i % size, y: (i / size) | 0, kind: 'floor', ...(o.wall?.(i % size, (i / size) | 0) ? { blocked: true, kind: 'wall' } : {}) }));
  for (const d of o.doors || []) Object.assign(tiles[d.y * size + d.x], { door: true, blocked: false, kind: 'door' });
  const w: any = arena({ size, player: o.player || { x: 16, y: 22 } }), map = { tiles, width: size, height: size, objects: [], entry: o.entry || null };
  const pass = (x: number, y: number) => { const t = map.tiles[y * size + x]; return !!t && !t.blocked && !t.build; };
  w.map = map; w.width = size; w.height = size;
  w.open = (x: number, y: number) => { for (let ty = Math.floor(y + .5); ty <= Math.floor(y + .88 - 1e-6); ty++) for (let tx = Math.floor(x + .24); tx <= Math.floor(x + .76 - 1e-6); tx++) if (tx < 0 || ty < 0 || tx >= size || ty >= size || !pass(tx, ty)) return false; return true; };
  w.move = (e: any, dx: number, dy: number) => { if (!w.open(e.x + dx, e.y + dy)) return false; e.x += dx; e.y += dy; return true; };
  w.shotBlocked = (x: number, y: number) => !pass(Math.floor(x), Math.floor(y));
  w.push = (src: any, step: number) => { const dx = w.player.x - src.x, dy = w.player.y - src.y, d = Math.hypot(dx, dy) || 1; if (w.open(w.player.x + dx / d * step, w.player.y + dy / d * step)) { w.player.x += dx / d * step; w.player.y += dy / d * step; } return true; };
  w.slows = []; w.slow = (k: number, t: number) => w.slows.push([k, t]);
  const game: any = { map, area: o.area || 'overworld', player: w.player, save: freshSave(), get enemies() { return w.enemies; }, set enemies(v) { w.enemies = v; } };
  Object.assign(w, wallWorld(game, (kind: string, x: number, y: number) => createCombatant(kind, x, y, false, []))); w.game = game;
  return w;
}
function mason(w: any, o: any = {}) {
  const e: any = createCombatant(WALL_KIND, o.x ?? 16, o.y ?? 16, false, []); tuneWall(e, { hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); Object.assign(e, { id: o.id || 'ww', hp: o.hp ?? 1e6, maxHp: o.hp ?? 1e6, aggro: true });
  e.packAttacks = [...(o.moves || e.packAttacks)]; wallPools(e); w.enemies.push(e); return e;
}
const stones = (w: any) => w.map.tiles.filter((t: any) => t.wallwright);
const works = (w: any) => w.enemies.filter((q: any) => q.kind === WORKS_KIND && !q.dead);
// she can still walk from her tile to a way out and to the Wallwright (her tiles: no wall, no stone)
function freeWay(w: any, e: any, exits: any[]) {
  const size = w.width, seen = new Uint8Array(size * size), st = [Math.floor(w.player.y + .75) * size + Math.floor(w.player.x + .5)], ok = (i: number) => { const t = w.map.tiles[i]; return t && !t.blocked && !t.build; };
  if (!ok(st[0])) { const x = st[0] % size, y = (st[0] / size) | 0; st.length = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (ok((y + dy) * size + x + dx)) st.push((y + dy) * size + x + dx); }
  for (const i of st) seen[i] = 1;
  while (st.length) { const i = st.pop()!, x = i % size, y = (i / size) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * size + nx; if (nx < 0 || ny < 0 || nx >= size || ny >= size || seen[j] || !ok(j)) continue; seen[j] = 1; st.push(j); } }
  const near = (x: number, y: number) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (seen[(y + dy) * size + x + dx]) return true; return false; };
  return { exit: exits.some((q) => seen[q.y * size + q.x]), foe: near(Math.round(e.x), Math.round(e.y)) };
}

// ------------------------------------------------------------------------------------------------ the table
test('the table: frozen, the catalogue\'s numbers, an original named one-of; its four modules in the build lists', () => {
  for (const T of [WALL, WALL.vitals, WALL.block, WALL.course, WALL.pillbox, WALL.pillbox.bolt, WALL.ramp, WALL.trowel, WALL.mortar, WALL.boulder, WALL.phase, WALL.path, WALL_SPAWN, WALL_PLACES, WALL_CAPS]) assert.ok(Object.isFrozen(T));
  const A = WALL_ATTACKS;
  assert.deepEqual([A.wallCourse.windup, WALL.course.min, WALL.course.max, WALL.block.share, WALL.block.level], [.9, 3, 5, .06, 2]);
  assert.deepEqual([A.wallPillbox.windup, WALL.pillbox.every, A.wallPillbox.damage, WALL.pillbox.share, WALL.pillbox.cap], [1.2, 1.6, .4, .08, 2]);
  assert.deepEqual([A.wallTrowel.range, A.wallTrowel.windup, A.wallTrowel.damage], [[0, 2.2], .5, 1.1]);
  assert.deepEqual([A.wallMortar.range, A.wallMortar.windup, A.wallMortar.damage, WALL.mortar.count, WALL.mortar.slow, WALL.mortar.slowFor], [[3, 8], .75, .6, 3, .6, 2]);
  assert.deepEqual([A.wallRamp.windup, A.wallRamp.damage, A.wallBoulder.damage, WALL.phase.at], [.8, 1.3, 1.35, .5]);
  assert.deepEqual([WALL_CAPS.blocks, WALL_CAPS.works, WALL_CAPS.patches], [24, 6, 6]); // 2026-12-28 rework: room for a Cave-In's ring and the new boxes (was 14 blocks, 4 structures)
  for (const id of WALL_MOVES) assert.equal(ATTACK_MODULES[id], A[id]);
  for (const k of [WALL_KIND, WORKS_KIND]) { const P = MONSTER_PACK[k]; assert.ok(P.unique && P.prototypeOnly && P.noEcho, k); assert.ok(!PACK_KINDS.includes(k)); assert.ok(BESTIARY_LORE[k]?.met, `${k} lore`); }
  assert.equal(MONSTER_PACK[WALL_KIND].name, 'The Wallwright'); assert.equal(Object.keys(MONSTER_PACK).at(-1), 'pachy', 'the Pachydomus stays last');
  const build = readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), pg = readFileSync(new URL('../proving-ground/sw.js', import.meta.url), 'utf8');
  for (const m of ['wallwright', 'wallwright-hooks', 'wallwright-render', 'close-view-beast-wall']) { assert.ok(build.includes(`'${m}'`), m); assert.ok(sw.includes(`./src/${m}.js?v=`), m); assert.ok(pg.includes(`../src/${m}.js?v=`), m); }
  const src = ['wallwright', 'wallwright-hooks', 'wallwright-render', 'close-view-beast-wall'].map((m) => readFileSync(new URL(`../src/${m}.ts`, import.meta.url), 'utf8')).join('\n');
  assert.doesNotMatch(src, /Math\.random\(/);
});

// ------------------------------------------------------------------------------------------------ the path check
test('the path check: a build is refused if it would seal her in, cut every way out she had or cut her off from the Wallwright', () => {
  // a corridor 3 wide running east to a way out at its end; she in it, the Wallwright beside her
  const W = 20, H = 9, wall = (x: number, y: number) => y < 3 || y > 5 || x < 1, pass = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && !wall(x, y), grid = { w: W, h: H, pass };
  const exits = [{ x: 19, y: 4 }], her = { x: 10, y: 4 }, foe = { x: 7, y: 4 };
  assert.ok(wallBuildOk(grid, her, foe, [], exits).ok, 'nothing built: fine');
  assert.equal(wallBuildOk(grid, her, foe, [{ x: 12, y: 3 }, { x: 12, y: 4 }, { x: 12, y: 5 }], exits).why, 'exit', 'across the corridor between her and the way out');
  assert.ok(wallBuildOk(grid, her, foe, [{ x: 12, y: 3 }, { x: 12, y: 4 }], exits).ok, 'a gap left: fine');
  assert.equal(wallBuildOk(grid, her, foe, [{ x: 8, y: 3 }, { x: 8, y: 4 }, { x: 8, y: 5 }], exits).why, 'foe', 'between her and it');
  assert.equal(wallBuildOk(grid, her, foe, [{ x: 10, y: 4 }], exits).why, 'under-her');
  // a pocket: every way out shut but a few tiles: refused for room
  const box = [{ x: 9, y: 3 }, { x: 9, y: 4 }, { x: 9, y: 5 }, { x: 11, y: 3 }, { x: 11, y: 4 }, { x: 11, y: 5 }];
  assert.ok(!wallBuildOk(grid, her, foe, box, exits).ok, 'boxed in');
  // no ways out known (an open field): she keeps her room
  assert.ok(wallBuildOk({ w: 32, h: 32, pass: () => true }, { x: 16, y: 16 }, { x: 13, y: 16 }, [{ x: 18, y: 15 }, { x: 18, y: 16 }, { x: 18, y: 17 }]).ok);
  assert.equal(wallBuildOk(null as any, her, foe, []).ok, false);
});
test('in play: over long fights in cramped rooms every build leaves her a way out and a way to it; refused builds say so', { timeout: 120000 }, () => {
  let builds = 0, refused = 0;
  for (let k = 0; k < 6; k++) {
    // a room 9 high and 15 wide with one door; she by the door side, the Wallwright inside
    const wall = (x: number, y: number) => x < 8 || x > 22 || y < 10 || y > 18, door = { x: 22, y: 14 }, w = world({ wall: (x: number, y: number) => wall(x, y) && !(x === door.x && y === door.y), doors: [door], player: { x: 19 + (k % 3), y: 12 + (k % 5) } });
    const e = mason(w, { id: `ww${k}`, x: 11 + (k % 2), y: 14 }), check = w.wallCanBuild; let calls = 0; w.wallCanBuild = (o: any, c: any) => { calls++; return check(o, c); };
    let last = -1; run(w, 40, () => { w.player.hp = 1e6; assert.ok(calls <= WALL.path.checks, `${calls} path checks in a frame`); calls = 0; const n = stones(w).length; if (n > last) { builds++; const f = freeWay(w, e, [door]); assert.ok(f.exit, `a way out (fight ${k})`); assert.ok(f.foe, `a way to it (fight ${k})`); } last = n;
      assert.ok(wallBlocks(e) <= WALL_CAPS.blocks && wallWorks(e) <= WALL_CAPS.works && wallWorks(e, 'pillbox') <= WALL.pillbox.cap); refused = w.said.filter((t: string) => t === WALL.text.refused).length; });
  }
  assert.ok(builds >= 10, `${builds} builds`); console.log(`  ${builds} builds, ${refused} refused in the last fight`);
});

// ------------------------------------------------------------------------------------------------ its moves
function fire(id: string, o: any = {}) { const w = world(o), e = mason(w, { moves: [id], ...o.foe }); e.pack.cd = {}; e.pack.gap = 0; o.setup?.(w, e); run(w, o.seconds ?? 5, (t: number) => o.each?.(w, e, t)); return { w, e }; }
test('Lay Course: a marked line of three to five two-high blocks across her way behind her, with a stand-in; it crumbles in time', () => {
  let marked = false;
  const { w, e } = fire('wallCourse', { seconds: 1.6, each: (w: any, e: any) => { if (e.pack.attack === 'wallCourse' && e.pack.phase === 'windup' && e.wallFx.marks.some((m: any) => m.on && m.kind === 'cell')) marked = true; w.player.x = 16; w.player.y = 21; } });
  assert.ok(marked, 'marked first'); const S = stones(w); assert.ok(S.length >= 3 && S.length <= 5, `${S.length} blocks`); for (const t of S) { assert.equal(t.buildLevel, 2); assert.ok(t.perch && t.build === 'stone'); assert.ok(t.y > 21, 'behind her'); }
  assert.equal(works(w).length, 1); const q = works(w)[0]; assert.equal(q.maxHp, wallBlockHp(e) * S.length); assert.ok(q.noRewards && q.passiveBehavior && q.summonedBy === e.id);
  run(w, WALL.block.life + 1, () => { w.player.x = 16; w.player.y = 21; e.pack.cd.wallCourse = 99; }); assert.equal(stones(w).length, 0, 'crumbled'); assert.equal(works(w).length, 0);
  assert.ok(w.map.tiles.every((t: any) => !t.build && !t.perch), 'every tile as it was');
});
test('the stonework: a block\'s worth of damage takes the block nearest her; a pillbox stands whole until broken; a stand-in pays nothing', () => {
  const { w, e } = fire('wallCourse', { seconds: 1.6, each: (w: any) => { w.player.x = 16; w.player.y = 21; } }), q = works(w)[0], n = stones(w).length;
  q.hp -= wallBlockHp(e) + 1; run(w, 1 / 30, () => {}); assert.equal(stones(w).length, n - 1, 'a block\'s worth and a little: one block'); q.hp -= wallBlockHp(e) - 1; run(w, 1 / 30, () => {}); assert.equal(stones(w).length, n - 2, 'two blocks\' worth: two');
  const W2 = world(), e2 = mason(W2, { moves: ['wallPillbox'] }); e2.pack.cd = {}; e2.pack.gap = 0; run(W2, 2, () => { W2.player.x = 16; W2.player.y = 22; });
  const pb = works(W2)[0]; assert.ok(pb, 'a pillbox'); assert.equal(stones(W2).length, 4); pb.hp = 1; run(W2, 1 / 30, () => {}); assert.equal(stones(W2).length, 4, 'whole while it stands');
  pb.hp = 0; run(W2, 1 / 30, () => {}); assert.equal(stones(W2).length, 0, 'broken'); assert.ok(pb.dead && pb.noRewards && pb.rewarded);
  // in the game: a stand-in that falls is no kill (no codex count, no drop, no Echo)
  const s: any = freshSave(); s.seed = 'WW-WORK'; const g: any = new Game(s, 0); const o: any = tuneWall(createCombatant(WALL_KIND, 10, 10, false, [])); o.id = 'owner'; wallPools(o); g.enemies.push(o);
  const c: any = createCombatant(WORKS_KIND, 12, 10, false, []); Object.assign(c, { id: 'owner:work:1', wallOf: 'owner', wallWorkId: 'owner:work:1', hp: 0, dead: true, summonedBy: 'owner', noRewards: true }); g.enemies.push(c);
  const kills = JSON.stringify(s.codex || {}), xp = s.xp; g.defeatEnemy(c); assert.equal(JSON.stringify(s.codex || {}), kills, 'not counted'); assert.equal(s.xp, xp, 'nothing paid');
});
test('Pillbox: 2 × 2, a sentry\'s bolt through its slit every 1.6 s while she stands before it; stone stops a bolt; at most two', () => {
  const { w, e } = fire('wallPillbox', { seconds: 8, each: (w: any) => { w.player.x = 16; w.player.y = 22; } });
  const P = stones(w); assert.equal(P.length, 4); const xs = [...new Set(P.map((t: any) => t.x))], ys = [...new Set(P.map((t: any) => t.y))]; assert.deepEqual([xs.length, ys.length], [2, 2]);
  const bolts = w.hurts.filter((h: any) => h.source === 'wallPillbox'); assert.ok(bolts.length >= 2 && bolts.length <= 6, `${bolts.length} bolts in about six seconds`);
  for (let i = 1; i < bolts.length; i++) assert.ok(bolts[i].t - bolts[i - 1].t >= WALL.pillbox.every * 1000 - 40, 'a bolt every 1.6 s');
  assert.ok(wallLive(e, 'bolts') <= WALL_CAPS.bolts);
  // she hides behind stone: no bolt reaches her
  const W2 = world({ wall: (x: number, y: number) => y === 19 && x >= 8 && x <= 24 }), e2 = mason(W2, { moves: ['wallPillbox'], y: 12 }); e2.pack.cd = {}; e2.pack.gap = 0; e2.aggro = true;
  run(W2, 1.5, () => { W2.player.x = 16; W2.player.y = 16; }); const before = W2.hurts.filter((h: any) => h.source === 'wallPillbox').length; e2.packAttacks = ['wallMortar']; e2.pack.cd = { wallMortar: 99 };
  run(W2, 5, () => { W2.player.x = 16; W2.player.y = 22; }); assert.equal(W2.hurts.filter((h: any) => h.source === 'wallPillbox').length, before, 'behind the wall');
  // the cap
  const W3 = world(), e3 = mason(W3, { moves: ['wallPillbox'] }); run(W3, 40, () => { W3.player.x = 16; W3.player.y = 22; e3.pack.cd = {}; e3.wallHod = WALL.hod.max; assert.ok(wallWorks(e3, 'pillbox') <= WALL.pillbox.cap); });
});
test('Trowel Smack, Mortar Lob and Ramp and Drop: marked, they land on a Wayfarer who stays and miss one who leaves', () => {
  { const { w } = fire('wallTrowel', { seconds: 1.5, each: (w: any) => { w.player.x = 17.6; w.player.y = 16; } }); assert.ok(w.hurts.some((h: any) => h.source === 'wallTrowel'), 'smacked'); }
  { const { w } = fire('wallTrowel', { seconds: 1.5, setup: (w: any) => { w.player.x = 17.6; w.player.y = 16; }, each: (w: any, e: any) => { if (e.pack.phase === 'windup' && e.pack.t < .2) { w.player.x = 22; w.player.y = 16; } } }); assert.ok(!w.hurts.some((h: any) => h.source === 'wallTrowel'), 'stepped out'); }
  { let marks = 0; const { w, e } = fire('wallMortar', { seconds: 2, each: (w: any, e: any) => { w.player.x = 16; w.player.y = 21; marks = Math.max(marks, e.wallFx.marks.filter((m: any) => m.on && m.kind === 'ring').length); } });
    assert.equal(marks, WALL.mortar.count); assert.equal(w.hurts.filter((h: any) => h.source === 'wallMortar').length, 1, 'one gob\'s hit'); assert.ok(w.slows.some(([k, t]: any) => k === WALL.mortar.slow && t === WALL.mortar.slowFor), 'slowed');
    assert.ok(wallLive(e, 'patches') >= 1 && wallLive(e, 'patches') <= WALL_CAPS.patches); }
  { let rose = 0, marked = false; const { w, e } = fire('wallRamp', { seconds: 4, each: (w: any, e: any) => { w.player.x = 16; w.player.y = 21; rose = Math.max(rose, e.wallLift || 0); if (e.wallFx.marks.some((m: any) => m.on && m.kind === 'drop')) marked = true; } });
    assert.ok(rose >= 2, 'it climbed its ramp'); assert.ok(marked, 'the landing marked'); assert.equal(w.hurts.filter((h: any) => h.source === 'wallRamp').length, 1, 'dropped on her');
    const R = stones(w).map((t: any) => t.buildLevel).sort(); assert.deepEqual(R, [1, 2], 'the ramp stays: one block, then two'); assert.equal(e.wallLift, 0); assert.ok(w.open(e.x, e.y), 'back on open ground'); }
  { const { w } = fire('wallRamp', { seconds: 4, each: (w: any, e: any) => { w.player.x = e.pack?.attack === 'wallRamp' && e.wallState === 'air' ? 25 : 16; w.player.y = 21; } }); assert.equal(w.hurts.filter((h: any) => h.source === 'wallRamp').length, 0, 'left the mark'); }
});
test('Load-Bearing at half health: the hod is empty, it builds no more, pulls its own blocks into a boulder, and a charge into stone dazes it', () => {
  const w = world(), e = mason(w, { hp: 1000 }); e.pack.cd = {}; e.pack.gap = 0;
  run(w, 14, () => { w.player.x = 16; w.player.y = 22; e.hp = 1000; }); const built = wallBlocks(e); assert.ok(built >= 2, `it built ${built}`);
  e.hp = 490; run(w, 1 / 30, () => {}); assert.equal(e.wallPhase, 2); assert.equal(e.wallHod, 0); assert.ok(w.said.includes(WALL.text.phase));
  assert.deepEqual([...e.packAttacks].sort(), [...WALL_PHASES.two].sort()); // 2026-12-28 rework: Load-Bearing also throws, flies and flings charges
  const seen = new Set(); let pulled = false, dazed = false; const before = wallBlocks(e);
  run(w, 25, () => { w.player.hp = 1e6; if (e.pack.attack) seen.add(e.pack.attack); if (e.pack.attack === 'wallBoulder' && wallBlocks(e) < before) pulled = true; if (e.wallState === 'dazed') dazed = true; e.hp = 490; });
  assert.ok(![...seen].some((id: any) => ['wallCourse', 'wallPillbox', 'wallRamp', 'wallMortarBox', 'wallHive', 'wallDemo', 'wallStage', 'wallCaveIn'].includes(id)), 'no building'); // (the rework's builds too) assert.ok(seen.has('wallBoulder')); assert.ok(pulled || before === 0, 'its walls pulled back');
  // into stone: dazed, every blow × 1.5
  const W2 = world({ wall: (x: number) => x <= 9 }), e2 = mason(W2, { x: 14, y: 16, moves: ['wallBoulder'] }); e2.wallPhase = 2; e2.packAttacks = ['wallBoulder']; e2.pack.cd = {}; e2.pack.gap = 0;
  run(W2, 3, () => { W2.player.x = 10.2; W2.player.y = 16; W2.player.hp = 1e6; if (e2.wallState === 'dazed') dazed = true; }); assert.ok(dazed, 'dazed on the wall');
  e2.wallState = 'dazed'; assert.equal(wallWindowMult(e2), WALL.boulder.dazeMult); e2.wallState = 'walk'; assert.equal(wallWindowMult(e2), 1);
});
test('bounded: a long fight never passes its pools, its blocks, its structures or its stand-ins; no Math.random; the pools are allocated once', { timeout: 120000 }, () => {
  noRandom(() => { const w = world(), e = mason(w, { hp: 4000 }); const F = e.wallFx; let maxB = 0, maxW = 0;
    run(w, 90, (t: number) => { w.player.hp = 1e6; w.player.x = 16 + Math.sin(t * .4) * 6; w.player.y = 20 + Math.cos(t * .3) * 4; if (t > 45) e.hp = Math.min(e.hp, 1900);
      maxB = Math.max(maxB, wallBlocks(e)); maxW = Math.max(maxW, works(w).length);
      for (const k of ['bolts', 'marks', 'patches', 'stones', 'bursts', 'works']) assert.equal(F[k].length, (WALL_CAPS as any)[k]); assert.equal(e.wallFx, F, 'the same pools'); });
    assert.ok(maxB <= WALL_CAPS.blocks && maxW <= WALL_CAPS.works, `${maxB} blocks, ${maxW} stand-ins`); assert.ok(maxB >= 3); });
});

// ------------------------------------------------------------------------------------------------ where it is laid
const field = (biome = 'grassland', kind = 'yardGrass') => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind, elev: 0 })), objects: [] as any[], enemySpawns: [{ id: 'o', kind: 'ashling', x: 2, y: 2 }] as any[], landscape: { biome } });
test('the overworld spawner: version-pinned, from ring 5, at its odds (keep country more), open level ground, never beside another mid-boss', () => {
  const map = field(), before = structuredClone(map); let n = 0, h = 0, total = 0;
  for (let i = 0; i < 6000; i++) { const rx = 10 + (i % 80), ry = -40 + Math.floor(i / 80), L = noRandom(() => wallFieldSpawns(map, 'S', rx, ry, 1, false)), H = wallFieldSpawns(map, 'S', rx, ry, 1, true); total++; if (H.length) h++; if (!L.length) continue; n++;
    assert.deepEqual(wallFieldSpawns(map, 'S', rx, ry, 1, false), L); assert.equal(L.length, 1); const q = L[0]; assert.equal(q.id, `S:wallwright:v1:${rx}:${ry}:0`); assert.ok(q.wallwright && !q.boss);
    assert.ok(q.x >= WALL_SPAWN.fromEdge && q.y >= WALL_SPAWN.fromEdge && q.x <= 31 - WALL_SPAWN.fromEdge && q.y <= 31 - WALL_SPAWN.fromEdge); }
  assert.deepEqual(map, before, 'the map is left alone');
  assert.ok(Math.abs(n / total - WALL_SPAWN.perThousand / 1000) < .006, `elsewhere ${(n / total).toFixed(3)}`); assert.ok(Math.abs(h / total - WALL_SPAWN.homePerThousand / 1000) < .015, `keep country ${(h / total).toFixed(3)}`);
  const hit = (() => { for (let i = 0; ; i++) if (wallFieldSpawns(map, 'S', 20 + i, 7, 1, true).length) return 20 + i; })();
  for (const v of [undefined, 0, 3]) assert.deepEqual(wallFieldSpawns(map, 'S', hit, 7, v as any, true), [], `version ${v}: none`); // 2026-12-28 rework: version 2 is the roaming pin (tests/wallwright-rework.test.ts)
  assert.deepEqual(wallFieldSpawns(map, 'S', 1, 2, 1, true), [], 'not inside ring 5');
  for (const key of ['settlement', 'hamlet', 'farDomain', 'greatBuilding', 'keep', 'pentagon', 'underwater', 'skyland']) assert.deepEqual(wallFieldSpawns({ ...map, [key]: true } as any, 'S', hit, 7, 1, true), [], key);
  for (const kind of ['hoopwarden', 'hitchcrown', 'hingePair', 'landCrab', 'mireCroc']) assert.deepEqual(wallFieldSpawns({ ...map, enemySpawns: [{ id: 'x', kind, x: 3, y: 3 }] } as any, 'S', hit, 7, 1, true), [], `beside ${kind}`);
  assert.deepEqual(wallFieldSpawns({ ...map, tiles: map.tiles.map((t: any) => ({ ...t, kind: 'lava' })) } as any, 'S', hit, 7, 1, true), [], 'never on lethal ground');
  assert.deepEqual(wallFieldSpawns(map, 'S', hit, 7, 1, true, (id: string) => id === `S:wallwright:v1:${hit}:7:0`), [], 'never once slain');
  // keep country: within a section of an Overland Castle
  let home = 0; for (let i = 0; i < 400; i++) if (wallHome('S', i % 40, Math.floor(i / 40))) home++; assert.ok(home > 20 && home < 160, `${home} of 400 sections`);
});
// Old ground and places: a section seen before (no `wallVersion`) never lays one; fresh ground and places generate and lay every other creature
// exactly as on main: the digests below were measured there over the same sections and places (the places' on 2e907d4fec, release 1488,
// unchanged on 61a2a92c09, release 1491; the field's re-measured on 61a2a92c09, where the Kitefather, laid before the Wallwright, joined its sections).
const MAIN_FIELD = { n: 200, creatures: 1631, digest: '1c7e70c562c28000' }; // release 1551: sea bosses (tuned to the Wayfarer) hashed by place only; the same on main bc419893ea and here // 2026-12-28: the Kitefather taken out (its rework's roaming pin lays it on more ground, last of all, tests/kite-spider.test.ts); with it in at its old pin this sweep is still 1633 / 1797ace926230d3b
function fieldDigest(N: number) {
  const h = createHash('sha256'); let walls = 0, creatures = 0; const s: any = freshSave(); s.seed = 'WALL-DIGEST'; s.maxHp = 1e7; const g: any = new Game(s, 0);
  for (let i = 0; i < N; i++) { const a = i * 2.399, ring = 6 + (i * 7) % 180, rx = Math.round(ring * Math.cos(a)), ry = Math.round(ring * Math.sin(a)); g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
    for (const e of g.enemies) { if (e.kind === WALL_KIND || e.kind === WORKS_KIND) { walls++; continue; } if (e.kitefather) continue; creatures++; h.update(seaBossRow(e.kind) /* release 1551: sea bosses are tuned to the Wayfarer, so only their place is pinned here (tests/sea-bosses.test.ts pins their vitals) */ ? `${rx},${ry}:${e.id}:${e.kind}:${e.x.toFixed(3)}:${e.y.toFixed(3)}|` : `${rx},${ry}:${e.id}:${e.kind}:${e.x.toFixed(3)}:${e.y.toFixed(3)}:${e.maxHp}:${e.damage}|`); }
    h.update(JSON.stringify(g.map.objects?.filter((o: any) => o.kind !== 'trioCrystal' && o.kind !== 'crownSling' /* release 1549: laid at load, presentation only */ /* the Infinite Trio's crystals (2026-12-29): new ground only, taken out like the Wallwright */).map((o: any) => [o.kind, o.x, o.y]) || [])); }
  return { n: N, creatures, walls, digest: h.digest('hex').slice(0, 16) };
}
test('fresh overworld ground: every other creature and object as on main; it is laid on some, pinned only on new ground', { timeout: 300000 }, () => {
  const D = fieldDigest(MAIN_FIELD.n); assert.deepEqual({ n: D.n, creatures: D.creatures, digest: D.digest }, MAIN_FIELD); assert.ok(D.walls >= 1, `${D.walls} laid`);
  // the pin: new ground only
  const s: any = freshSave(); s.seed = 'WALL-DIGEST'; const g: any = new Game(s, 0); g.rx = 30; g.ry = 9; g.loadArea('overworld', false); assert.equal(s.atlas['30,9'].wallVersion, WALL_SPAWN.version);
  const o: any = freshSave(); o.seed = 'WALL-DIGEST'; o.atlas = { '30,9': { visited: true } }; o.explored = { '30,9': true }; const go: any = new Game(o, 0); go.rx = 30; go.ry = 9; go.loadArea('overworld', false); assert.equal(o.atlas['30,9'].wallVersion, undefined, 'ground seen before never gains it');
});
function places() { const out: any[] = [];
  for (let i = 0; i < 10; i++) { const V = [8, 9, 10, 11][i % 4], cx = 16 + (i % 5) * 8, cy = -8 * Math.floor(i / 5), P = pentagonPlan('WB', cx, cy, V); for (const q of P.nodes) if (q.hall || q.n % 7 === 0) out.push({ cat: 'pentagon', id: `${P.base}:f${q.n + 1}`, rx: cx, ry: cy }); }
  for (let i = 0; i < 160; i++) { const rx = 6 + (i % 23), ry = -11 + Math.floor(i / 23) * 2; out.push({ cat: 'crossing', id: `dungeon:WB:g1:${rx}:${ry}:root`, rx, ry }); }
  return out; }
const wbSave = () => { const s: any = freshSave(); s.seed = 'WB'; s.perception.aperture = 3255; s.level = 25; return s; };
const MAIN_GEN = { pentagon: '891ee198f187408e', crossing: '60eabbf2720444b4' }, MAIN_FOES = { pentagon: '065f18f16c7b6cb1', crossing: '0519ea49f41cf7e6' };
test('fresh places: generation as on main (the Wallwright\'s pin taken out); every other creature as on main; laid on open floor where pinned; old places never gain it', { timeout: 300000 }, () => {
  const gen: any = {}, foes: any = {}, laid: any = {};
  for (const p of places()) { const s = wbSave(), m = generatePinnedDungeon(s, p.id), h = s.consequences.dungeons[p.id], { wallwright, wallPlace, ...rest } = h; (gen[p.cat] ||= []).push(sha(m) + sha(rest));
    assert.ok(!(m.enemySpawns || []).some((q: any) => q.wallwright), 'generation lays nothing');
    if (wallwright >= 1) { const o = wbSave(); generatePinnedDungeon(o, p.id); delete o.consequences.dungeons[p.id].wallwright; delete o.consequences.dungeons[p.id].wallPlace; generatePinnedDungeon(o, p.id); assert.equal(o.consequences.dungeons[p.id].wallwright, undefined, 'never gains one'); }
    const s2 = wbSave(), g: any = new Game(s2, 0); g.rx = p.rx; g.ry = p.ry; s2.session.activeDungeonId = p.id; s2.session.dungeonReturn = { rx: p.rx, ry: p.ry, x: 16, y: 16 }; g.loadArea('dungeon', false);
    for (const e of g.enemies) { if (e.wallwright || e.kind === WORKS_KIND) { laid[p.cat] = (laid[p.cat] || 0) + 1; const t = g.map.tiles[Math.round(e.y) * g.map.width + Math.round(e.x)]; assert.ok(t && !t.blocked && !t.doorway && !t.stair, 'open floor'); continue; }
      (foes[p.cat] ||= []).push([e.id, e.kind, Math.round(e.x * 100), Math.round(e.y * 100), e.maxHp, e.damage]); } }
  for (const [k, v] of Object.entries(MAIN_GEN)) assert.equal(sha(gen[k]), v, `${k}: as main generates them`);
  for (const [k, v] of Object.entries(MAIN_FOES)) assert.equal(sha(foes[k]), v, `${k}: every other creature as on main`);
  assert.ok(laid.pentagon >= 2 && laid.crossing >= 2, JSON.stringify(laid));
  // the pin itself: fresh only, its kinds, from ring 5
  const h: any = {}; wallPin('S', 'x', h, false, 'keep', 40, true); assert.equal(h.wallwright, undefined, 'not fresh');
  wallPin('S', 'x', h, true, 'keep', 3, true); assert.equal(h.wallwright, undefined, 'inside ring 5'); wallPin('S', 'x', h, true, null, 40, true); assert.equal(h.wallwright, undefined, 'no kind');
  let hits = 0; for (let i = 0; i < 2000; i++) { const q: any = {}; wallPin('S', `k${i}`, q, true, 'keep', 40, true); assert.ok(q.wallwright === 0 || q.wallwright === WALL_PLACES.version /* 2026-12-28 rework: version 2 */); if (q.wallwright) { hits++; assert.equal(q.wallPlace, 'keep'); } }
  assert.ok(Math.abs(hits / 2000 - WALL_PLACES.keep.perThousand / 1000) < .03, `${hits} keep floors`); assert.equal(wallRoll('S', 'x', 'nowhere', 40), false);
});

// ------------------------------------------------------------------------------------------------ its power, its Echo, its material
const STAGE: any = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
function parSave(points: number, seed: string) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = seed; s.level = level; s.perception.aperture = aperture;
  const M = Math.round(points * .5), V = Math.round(points * .25), R = points - M - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + M, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
const SEED = 'WALL-0';
function meet(points: number, ring: number, seed = SEED) {
  for (let i = 0; i < 9000; i++) { const a = i * .037, rx = Math.round(ring * Math.cos(a)) + (i % 7), ry = Math.round(ring * Math.sin(a)) - (i % 5);
    if (hashSeed(`${seed}:wallwright:v${WALL_SPAWN.version}:${rx}:${ry}`) % 1000 >= WALL_SPAWN.roam.home) continue; // 2026-12-28 rework: new ground is pinned at version 2
    const s = parSave(points, seed), g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); const e = g.enemies.find((q: any) => q.kind === WALL_KIND); if (e) return { g, s, e, rx, ry }; }
  return null;
}
test('its power: base vitals the region\'s ordinary threat takes (more near the Refuge); in the game it is tuned, named and on open ground', { timeout: 120000 }, () => {
  const c: any = tuneWall(createCombatant(WALL_KIND, 0, 0, false, []), WALL.vitals, 400); assert.deepEqual([c.maxHp, c.damage], [WALL.vitals.hp, WALL.vitals.damage]);
  assert.equal(wallEarly(0), WALL.early.hp); assert.equal(wallEarly(WALL.early.until), 1);
  const m = meet(110, 60)!; assert.ok(m, 'one near ring 60'); const { g, e } = m; assert.equal(e.packName, 'The Wallwright'); assert.ok(e.wallwright && !e.boss && e.bodyRadius === WALL.body.hit);
  assert.equal(e.threatRing, regionalThreat(m.rx, m.ry).ring, 'regional scaling'); assert.ok(g.packWorld(1 / 30, 1000).open(e.x, e.y), 'on open ground');
  for (const k of ['wallCellOk', 'wallCanBuild', 'wallLay', 'wallLift', 'spawnWallWork']) assert.equal(typeof g.packWorld(1 / 30, 1000)[k], 'function', k);
});
test('Mason\'s Eye: the first fall teaches it once, with its material; set, her stone stacks three high and her builds stand 5 s longer', { timeout: 120000 }, () => {
  assert.equal(BEAST_PASSIVES[WALL_KIND].name, 'Mason\'s Eye'); assert.equal(BEAST_PASSIVES[WALL_KIND].cost, 1); assert.equal(ECHOES[WALL_KIND].text, BEAST_PASSIVE_TEXT[WALL_KIND]); assert.deepEqual({ ...MASON_EYE }, { stack: 1, life: 5 });
  const m = meet(110, 60)!, { g, s, e } = m; assert.ok(!s.echoes.owned[WALL_KIND]);
  // it builds a little, then falls: its structures come down, it is noted, it pays its Echo and its material, once
  const p = g.player; p.x = e.x - 4; p.y = e.y; e.aggro = true; let t = 1000; for (let i = 0; i < 300; i++) { t += 1000 / 30; p.hp = 1e9; g.update(1 / 30, idle, t); }
  const xp0 = s.xp ?? 0, drops0 = (s.inventory || []).length; e.hp = 0; e.dead = true; g.defeatEnemy(e);
  assert.ok(s.echoes.owned[WALL_KIND], 'Mason\'s Eye taught'); assert.ok(wallSlainBefore(s, e.id)); assert.equal(s.materials.mortarKeystone, 1, 'its material');
  assert.ok(!g.map.tiles.some((q: any) => q.wallwright), 'its stonework down'); assert.ok(!g.enemies.some((q: any) => q.kind === WORKS_KIND && !q.dead), 'its stand-ins gone');
  assert.ok((s.xp ?? 0) > xp0 || s.level > 25, 'experience');
  g.loadArea('overworld', false); assert.ok(!g.enemies.some((q: any) => q.kind === WALL_KIND), 'never laid again');
  // a journey that slew one before: caught up on load
  const old: any = freshSave(); noteWallSlain(old, `${SEED}:wallwright:v1:3:4:0`); assert.deepEqual(grantSlainEchoes(old).includes(WALL_KIND), true);
  // the material: every kill (the first too), recognised by the boss-material system
  assert.equal(bossOf({ kind: WALL_KIND, wallwright: true }), 'wallwright'); assert.equal(BOSS_MATERIALS.mortarKeystone.boss, 'wallwright'); const ms: any = freshSave();
  assert.equal(bossMaterialDrop(ms, { kind: WALL_KIND, wallwright: true }, true)?.material, 'mortarKeystone'); assert.equal(bossMaterialDrop(ms, { kind: WALL_KIND, wallwright: true, noRewards: true }, false), null);
  // the Echo at work: stone stacks to three and stands 15 s; without it two and 10 s
  const b: any = freshSave(); b.seed = 'MASON'; b.materials = { stone: 100, wood: 50 }; const bg: any = new Game(b, 0); bg.loadArea('overworld', false); const P = bg.player;
  assert.equal(stoneStack(b), BUILD.kinds.stone.stack); assert.equal(buildLife(b), BUILD.life);
  b.echoes.owned[WALL_KIND] = true; assert.equal(toggleEcho(b, WALL_KIND).ok, true); assert.equal(stoneStack(b), BUILD.kinds.stone.stack + 1); assert.equal(buildLife(b), BUILD.life + 5);
  const W = bg.map.width || 32; let spot: any = null; for (let y = 6; y < 26 && !spot; y++) for (let x = 6; x < 26 && !spot; x++) { const T = bg.map.tiles[y * W + x]; if (T && !buildRefusal(bg.map, x, y, 'stone', false) && Math.hypot(P.x - x, P.y - y) > 2 && !bg.enemies.some((q: any) => Math.floor(q.x + .5) === x && Math.floor(q.y + .75) === y)) spot = { x, y }; }
  assert.ok(spot); for (let i = 0; i < 3; i++) assert.equal(placeBuild(bg, spot.x, spot.y, 'stone').ok, true, `block ${i + 1}`); assert.equal(bg.map.tiles[spot.y * W + spot.x].buildLevel, 3, 'three high');
  assert.equal(placeBuild(bg, spot.x, spot.y, 'stone').ok, false, 'no fourth'); assert.equal(bg.builds[0].life, BUILD.life + MASON_EYE.life);
  toggleEcho(b, WALL_KIND); assert.equal(stoneStack(b), 2, 'set aside: two again');
  // the Wallwright's own stone takes no block of hers
  assert.match(String(buildRefusal({ tiles: [{ wallwright: 'x', build: 'stone', buildLevel: 1 }], width: 1 } as any, 0, 0, 'stone', false)), /no room|Wallwright/);
});

// ------------------------------------------------------------------------------------------------ the save record and exact resume
test('save: save.wallwrights additive at schema 14, unknown fields kept, bounded', () => {
  assert.deepEqual(freshSave().wallwrights, { v: 1, slain: [] });
  const m: any = migrateSave({ ...freshSave(), wallwrights: { slain: ['a', 3, '', 'a', 'b'], keepMe: 7 } } as any); assert.deepEqual(m.wallwrights.slain, ['a', 'b']); assert.equal(m.wallwrights.keepMe, 7); assert.equal(m.version, 14);
  assert.deepEqual(migrateSave({ ...freshSave(), wallwrights: 'junk' } as any).wallwrights, { v: 1, slain: [] });
  const s = freshSave(); for (let i = 0; i < WALL_SAVE.keep + 20; i++) noteWallSlain(s, `w${i}`); assert.equal((s as any).wallwrights.slain.length, WALL_SAVE.keep); assert.ok(!wallSlainBefore(s, 'w0')); assert.equal(ensureWallState(null), null);
});
test('exact resume mid-fight: it comes back with its health, phase and hod, no move under way, and its structures stand again with their stand-ins', { timeout: 120000 }, () => {
  const m = meet(110, 60)!, { g, e } = m, p = g.player; e.aggro = true; p.x = e.x - 4; p.y = e.y;
  const lasting = () => (e.wallFx?.works || []).filter((q: any) => q.on && !['demo', 'stage', 'cave'].includes(q.kind)).length; // 2026-12-28 rework: its traps and charges are spent on a reload
  let t = 1000; for (let i = 0; i < 1800 && lasting() < 2; i++) { t += 1000 / 30; p.hp = 1e9; p.invulnerableUntil = 1e15; g.update(1 / 30, idle, t); p.x = Math.max(2, Math.min(28, p.x)); }
  assert.ok(lasting() >= 1, 'it built'); const stood = e.wallFx.works.filter((q: any) => q.on && !['demo', 'stage', 'cave'].includes(q.kind)).map((q: any) => [q.id, q.kind, q.cells.filter((c: any) => c.on).map((c: any) => [c.x, c.y, c.level])]).sort();
  const hp = e.hp, hod = e.wallHod;
  const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 500), b = r.enemies.find((q: any) => q.kind === WALL_KIND);
  assert.ok(b); assert.equal(b.hp, hp); assert.equal(b.wallHod, hod); assert.equal(b.pack?.attack ?? null, null); assert.equal(b.wallLift, 0); for (const k of ['bolts', 'marks', 'patches', 'stones']) assert.equal(wallLive(b, k), 0, k);
  const back = b.wallFx.works.filter((q: any) => q.on).map((q: any) => [q.id, q.kind, q.cells.filter((c: any) => c.on).map((c: any) => [c.x, c.y, c.level])]).sort();
  assert.ok(back.length >= 1 && back.length <= stood.length, 'its structures'); for (const w of back) { const W = r.map.width || 32; for (const [x, y, lv] of w[2]) assert.equal(r.map.tiles[y * W + x].buildLevel, lv, 'laid again'); assert.ok(r.enemies.some((q: any) => q.id === w[0] && !q.dead), 'with its stand-in'); }
  // Load-Bearing survives a reload
  e.hp = Math.floor(e.maxHp * .4); for (let i = 0; i < 3; i++) { t += 1000 / 30; g.update(1 / 30, idle, t); } assert.equal(e.wallPhase, 2);
  const r2: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 500), b2 = r2.enemies.find((q: any) => q.kind === WALL_KIND); assert.equal(b2.wallPhase, 2); assert.equal(b2.wallHod, 0); assert.deepEqual([...b2.packAttacks].sort(), [...WALL_PHASES.two].sort()); /* 2026-12-28 rework: Load-Bearing's list */
  let t2 = t + 500; for (let i = 0; i < 120; i++) { t2 += 1000 / 30; r2.player.hp = 1e9; r2.player.invulnerableUntil = 1e15; r2.update(1 / 30, idle, t2); } assert.ok(r2.enemies.filter((q: any) => q.kind === WORKS_KIND && !q.dead).length <= WALL_CAPS.works);
  const q: any = createCombatant(WALL_KIND, 5, 5, false, []); wallPools(q); q.wallFx.bolts[2].on = true; q.wallState = 'air'; q.wallLift = 2; resetWallRuntime(q); assert.equal(wallLive(q, 'bolts'), 0); assert.equal(q.wallLift, 0); assert.equal(q.wallState, 'walk');
});

// ------------------------------------------------------------------------------------------------ both views
function ctx2d() { const calls = { n: 0 }; return new Proxy({ calls } as any, { get(t, k) { if (k in t) return t[k]; if (k === 'canvas') return { width: 800, height: 600 }; return (..._a: any[]) => { calls.n++; return { addColorStop() {} }; }; }, set(t, k, v) { t[k] = v; return true; } }); }
test('both views: the Standard View draws it, its ground and its stonework in every pose; the Close View body is in the beast budget and follows the pose', () => {
  const w = world(), e = mason(w, { hp: 1000 }); let n = 0; const c = ctx2d();
  run(w, 30, (t: number) => { w.player.hp = 1e6; if (t > 15) e.hp = Math.min(e.hp, 490); if (Math.round(t * 30) % 10) return; n++;
    assert.equal(drawWall(c, e, 48, t * 1000, 0, 0, null, w.enemies), true); drawWallGround(c, e, 48, t * 1000, {}); for (const q of works(w)) drawWall(c, q, 48, t * 1000, 0, 0, { reduceMotion: true }, w.enemies);
    const tr = (e as any)._tr ||= createWallTrack(); const F = sampleWall(tr, e, { now: t * 1000, x: e.x, y: e.y, z: 0, tier: 'balanced', reduce: false }); assert.ok(F && F.boneCount === WALL_SKELETON.count); });
  assert.ok(n > 50 && c.calls.n > 1000); const S = wallStance({ ...e, wallHod: 0, wallPhase: 2, wallState: 'dazed' }, 0, true); assert.equal(S.shown, 0); assert.ok(S.dazed && S.cracked);
  assert.ok(WALL_SKELETON.count <= BEAST_SLOT.maxBones, `${WALL_SKELETON.count} bones`); for (const tier of ['full', 'balanced', 'low'] as const) { const tri = (wallMesh(tier) as any).triangles; assert.ok(tri <= BEAST_SLOT.triangles[tier], `${tier}: ${tri}`); }
  assert.ok(CLOSE_VIEW_BEASTS[WALL_KIND]); let cards = 0; drawWallCloseFx([e], () => { cards++; }, false, 1000); assert.ok(cards <= WALL_CAPS.bolts * 3 + WALL_CAPS.stones + WALL_CAPS.patches + WALL_CAPS.blasts * 2); // (2026-12-28 rework: its charges' cards)
  assert.ok(WALL_FORM.sprites <= 32);
});

// ------------------------------------------------------------------------------------------------ duels
// The real Game, a par build (the stage reference builds) on its ring, the section's ground opened level round it: she swings at the
// Wallwright (and whatever stone stands in her way) and never dies; what it measures is how long it stands and how hard it hits. As
// tests/foundry-bailiffs.test.ts duels the Bailiffs and the Stalker, its health is the weapon's share of an average full build (stages.ts
// BEAST_THREAT.reference: `hit` / `strike`). BAILIFFS: how long the three Bailiffs stand against a par build in that duel at each stage
// (measured 2026-12-27, release 1484; the Stalker stands about 78, 78, 158 and 194 s).
const BAILIFFS: any = { 20: 27, 110: 26, 460: 38, 900: 47 };
function duel(points: number, ring: number) {
  const { g, s, e } = meet(points, ring)!, p = g.player, r = beastThreatReference(statPointTotal(s)); g.paused = false; s.session.paused = false; e.maxHp = e.hp = Math.max(1, Math.round(e.maxHp * r.hit / r.strike));
  const k0 = g.map.tiles[Math.round(e.y) * 32 + Math.round(e.x)]?.kind, lv = Number(g.map.tiles[Math.round(e.y) * 32 + Math.round(e.x)]?.elev) || 0;
  for (const t of g.map.tiles) Object.assign(t, { blocked: false, environment: undefined, elev: lv, kind: k0, pit: false, water: false, hazard: false, chasm: false, magma: false, structure: undefined, ruin: undefined });
  g.map.objects = []; g.enemies = [e]; e.x = 16; e.y = 16; p.x = 11; p.y = 16; e.aggro = true;
  let now = 1000, t = 0, big = 0, built = 0; const max = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g);
  g.packHurt = (src: any, a: any, o: any, n: any) => { const b = p.hp, res = ph(src, a, o, n), lost = Math.max(0, b - p.hp); big = Math.max(big, lost); return res; };
  for (; t < 240 && !e.dead && e.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0; built = Math.max(built, wallBlocks(e));
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.8 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k: string) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(1.5, Math.min(29.5, p.x)); p.y = Math.max(1.5, Math.min(29.5, p.y)); }
  return { t, dead: !!e.dead || !(e.hp > 0), big: big / max, built, phase: e.wallPhase };
}
for (const [points, ring, label] of [[20, 10, 'an early build'], [110, 60, 'a young build'], [460, 400, 'a mid build'], [900, 1000, 'an endgame build']] as any) {
  test(`a duel, ${label} (statPoints ${points}, ring ${ring}): at a full build's share it stands at least about the Bailiffs' fight (well short of 2.5 times it), builds on the way, never a one-shot`, { timeout: 300000 }, () => {
    const D = duel(points, ring), B = BAILIFFS[points]; console.log(`  ${label}: ${D.t.toFixed(1)} s (the Bailiffs ${B} s), biggest blow ${(D.big * 100).toFixed(0)}% of her health, ${D.built} blocks at most`);
    assert.ok(D.dead, 'it falls'); assert.ok(D.built >= 2, 'it built'); assert.equal(D.phase, 2, 'Load-Bearing on the way');
    assert.ok(D.t >= B * (points === 900 ? 1.05 : .85) && D.t <= B * 2.5, /* 2026-12-28 rework: the endgame at or above the Bailiffs (WALL.late) */ `${D.t.toFixed(1)} s against the Bailiffs' ${B} s`); assert.ok(D.big > .1 && D.big < .7, `${(D.big * 100).toFixed(0)}%`);
  });
}
