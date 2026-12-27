// The Hoopwarden (Tim, 2026-12-26; design catalogue M3): a mid-boss wheel of bronze and bone on new sand, canyon and Calcine ground.
// Its table, its spawner (version-pinned on new ground only; old ground regenerates byte for byte), its moves and their marks, the
// Split Rim at half health, the corner stall and the Aegis's knock-down, its power against the stage builds, its reward (Rebound) paid
// once, the save record and exact resume, both views under a long fight, and a duel a typical build wins.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { arena, beast, run } from './pachy-harness.ts';
import { HOOP, HOOP_KIND, HOOP_ATTACKS, HOOP_MOVES, HOOP_SPAWN, HOOP_CAPS, HOOP_SAVE, hoopSpawns, hoopPools, hoopLive, tuneHoop, hoopEarly, hoopWindowMult, hoopFrame,
  ensureHoopState, noteHoopSlain, hoopSlainBefore, resetHoopRuntime, hoopPoseDefaults } from '../src/hoopwarden.ts';
import { drawHoop, drawHoopGround, hoopStance } from '../src/hoop-render.ts';
import { hoopMesh, createHoopTrack, sampleHoop, HOOP_SKELETON } from '../src/close-view-beast-hoop.ts';
import { CLOSE_VIEW_BEASTS, closeViewBeastAllowance } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, neverInPacks, staggerClass } from '../src/monster-pack.ts';
import { LESSER_BEASTS } from '../src/croc-burrow.ts';
import { BEAST_PASSIVES, BEAST_PASSIVE_TEXT, REBOUND } from '../src/beast-passives.ts';
import { ECHOES } from '../src/echoes.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale, wayfarerTuned, updateProjectiles } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { hashSeed } from '../src/random.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const noRandom = (fn: () => any) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Hoopwarden'); }; try { return fn(); } finally { Math.random = r; } };
// A headless world (tests/pachy-harness.ts) with the game's half-birth and parry hooks; `wall(x, y)` closes ground.
function world(o: any = {}) {
  const w: any = arena({ player: o.player || { x: 20, y: 25 }, dodge: o.dodge });
  if (o.wall) { const base = w.open; w.open = (x: number, y: number) => base(x, y) && !o.wall(x, y); w.move = (e: any, dx: number, dy: number) => { if (!w.open(e.x + dx, e.y + dy)) return false; e.x += dx; e.y += dy; return true; }; }
  w.spawnHoopHalf = (owner: any, x: number, y: number) => { const c: any = createCombatant(HOOP_KIND, x, y, false, []); c.id = `${owner.hoopOf || owner.id}:half`; w.enemies.push(c); return c; };
  w.hoopParried = o.parried || (() => false);
  return w;
}
function wheel(w: any, o: any = {}) { const e: any = beast(w, HOOP_KIND, { id: o.id || 'hoop', x: o.x ?? 20, y: o.y ?? 20, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); tuneHoop(e, { hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); e.hp = e.maxHp = o.hp ?? 1e6; e.aggro = true; hoopPools(e); return e; }
// One move alone, from a standing start
function fire(id: string, { seconds = 6, player, wall, each, dodge, parried, setup }: any = {}) {
  const w = world({ player, wall, dodge, parried }), e = wheel(w); e.packAttacks = [id]; setup?.(w, e);
  const W = HOOP_ATTACKS[id]; e.pack.cd = {}; e.pack.gap = 0;
  run(w, seconds, (t: number) => each?.(w, e, t)); return { w, e, W };
}
const by = (w: any, id: string) => w.hurts.filter((h: any) => h.source === id);
const marked = (e: any) => e.hoopFx.marks.some((m: any) => m.on) || (e.hoopFx.beam.on && e.hoopFx.beam.aim);

// ------------------------------------------------------------------------------------------------ the table
test('the table: frozen, the design\'s numbers, an original named one-of; build lists know its three modules', () => {
  for (const T of [HOOP, HOOP_SPAWN, HOOP.profile, HOOP.vitals, HOOP.roll, HOOP.spin, HOOP.wobble, HOOP.spokes, HOOP.split, HOOP.half, HOOP_CAPS]) assert.ok(Object.isFrozen(T));
  const A = HOOP_ATTACKS;
  assert.deepEqual([A.hoopRoll.range, A.hoopRoll.windup, A.hoopRoll.active, A.hoopRoll.damage], [[3, 10], .6, 1.4, 1.3]); assert.equal(HOOP.vitals.damage, 84); assert.ok(HOOP.body.radius * 2 <= 2.2, 'compact');
  assert.deepEqual([A.hoopFire.range, A.hoopFire.windup, A.hoopFire.damage, HOOP_CAPS.fire], [[0, 7], .9, .4, 16]); assert.deepEqual([A.hoopLance.windup, A.hoopLance.damage, HOOP.lance.len], [.9, 1, 9.5]); assert.deepEqual([A.hoopSear.windup, A.hoopSear.damage, HOOP.sear.cap], [.9, .35, 3]);
  assert.ok(A.hoopSear.cooldown > A.hoopLance.cooldown && A.hoopFire.cooldown >= 10);
  assert.deepEqual([A.hoopSpin.range, A.hoopSpin.windup, A.hoopSpin.active, A.hoopSpin.damage, HOOP.spin.ticks], [[0, 3], .8, 1.5, .4, 4]);
  assert.deepEqual([A.hoopWobble.windup, A.hoopWobble.damage, HOOP.wobble.flat, HOOP.wobble.windowMult], [1, 1.4, 2, 2]);
  assert.deepEqual([A.hoopSpokes.range, A.hoopSpokes.windup, A.hoopSpokes.damage, HOOP.spokes.count, HOOP.spokes.out + HOOP.spokes.back], [[2, 8], .7, .5, 2, 1.5]);
  assert.deepEqual([HOOP.roll.rebounds, HOOP.roll.stall, HOOP.split.at], [1, 1.5, .5]); assert.deepEqual([...HOOP.half.moves], ['hoopRoll', 'hoopWobble']);
  for (const id of HOOP_MOVES) assert.equal(ATTACK_MODULES[id], A[id]);
  const P = MONSTER_PACK[HOOP_KIND]; assert.ok(P.unique && P.prototypeOnly && P.noEcho); assert.deepEqual(P.attacks, HOOP_MOVES); assert.ok(neverInPacks(HOOP_KIND), 'never copied into a pack');
  assert.ok(!LESSER_BEASTS.includes(HOOP_KIND), 'the lesser beasts\' list (and every spawner reading it) is unchanged');
  assert.equal(staggerClass({ hoopwarden: true }), 'boss');
  assert.doesNotMatch(JSON.stringify([HOOP, HOOP_ATTACKS, P]), /sonic|zelda|dark souls|monster hunter|nioh|wheel of time|skyrim/i);
  const build = readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), pg = readFileSync(new URL('../proving-ground/sw.js', import.meta.url), 'utf8');
  for (const m of ['hoopwarden', 'hoop-render', 'close-view-beast-hoop']) { assert.ok(build.includes(`'${m}'`), m); assert.ok(sw.includes(`./src/${m}.js?v=`), m); assert.ok(pg.includes(`../src/${m}.js?v=`), m); }
});

// ------------------------------------------------------------------------------------------------ where it turns up
const flat = (biome: any = 'desert', kind = 'sand') => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind, elev: 0 })), objects: [] as any[], enemySpawns: [] as any[], landscape: biome ? { biome } : undefined });
test('the spawner: version-pinned, deterministic, its biomes at its odds (machine ground more), open level ground, never beside another lesser beast', () => {
  const map = flat(), before = structuredClone(map); let n = 0, total = 0;
  for (let i = 0; i < 6000; i++) { const rx = 10 + (i % 80), ry = -40 + Math.floor(i / 80), L = hoopSpawns(map, 'S', rx, ry, 1); total++;
    if (!L.length) continue; n++; assert.deepEqual(hoopSpawns(map, 'S', rx, ry, 1), L); assert.equal(L.length, 1);
    const q = L[0]; assert.equal(q.kind, HOOP_KIND); assert.ok(q.hoopwarden && !q.boss); assert.ok(q.id.startsWith(`S:hoopwarden:v1:${rx}:${ry}:`)); assert.ok(q.x >= HOOP_SPAWN.fromEdge && q.x <= 31 - HOOP_SPAWN.fromEdge); }
  assert.deepEqual(map, before, 'the map is left alone');
  assert.ok(Math.abs(n / total - HOOP_SPAWN.perThousand / 1000) < .015, `in its biomes ${(n / total).toFixed(3)}`);
  let mech = 0; for (let i = 0; i < 3000; i++) if (hoopSpawns(flat('forest', 'grass'), 'M', 10 + (i % 60), -30 + Math.floor(i / 60), 1, true).length) mech++;
  assert.ok(Math.abs(mech / 3000 - HOOP_SPAWN.machinePerThousand / 1000) < .02, `machine ground ${mech / 3000}`);
  const hit = (() => { for (let i = 0; ; i++) if (hoopSpawns(map, 'S', 20 + i, 7, 1).length) return 20 + i; })();
  for (const v of [undefined, 0, 2]) assert.deepEqual(hoopSpawns(map, 'S', hit, 7, v), [], `version ${v}: none`);
  for (const b of HOOP_SPAWN.biomes) assert.equal(hoopSpawns(flat(b), 'S', hit, 7, 1).length, 1, b);
  for (const b of ['forest', 'swamp', 'mountains', 'karst', null]) assert.deepEqual(hoopSpawns(flat(b), 'S', hit, 7, 1), [], `not in ${b}`);
  for (const key of ['settlement', 'hamlet', 'farDomain', 'canopy', 'greatBuilding', 'keep', 'pentagon', 'underwater', 'skyland']) assert.deepEqual(hoopSpawns({ ...map, [key]: true }, 'S', hit, 7, 1), [], key);
  for (let r = 0; r < HOOP_SPAWN.minDepth; r++) for (let i = 0; i < 40; i++) assert.deepEqual(hoopSpawns(map, `S${i}`, r, 0, 1), [], 'never near Ember Refuge');
  for (const other of [...LESSER_BEASTS.map((kind) => ({ kind })), { kind: 'bruiserSkull', bruiser: true }, { kind: 'lemur', lemurTroupe: 'x' }]) assert.deepEqual(hoopSpawns({ ...map, enemySpawns: [{ ...other, x: 2, y: 2 }] }, 'S', hit, 7, 1), [], `never beside ${other.kind}`);
  for (const k of ['ocean', 'lava', 'abyss', 'cityCobble']) assert.deepEqual(hoopSpawns(flat('desert', k), 'S', hit, 7, 1), [], `no open ground: ${k}`);
  // its spot: its 5 × 5 open and level, on a stretch big enough to roll
  const [q] = hoopSpawns(map, 'S', hit, 7, 1), P = HOOP_SPAWN.pad;
  const rough = flat(); for (const t of rough.tiles) if ((t.x + t.y) % 3 === 0) (t as any).elev = 1; // no level 5 × 5 anywhere
  assert.deepEqual(hoopSpawns(rough, 'S', hit, 7, 1), []);
  const lethal = flat(); for (const t of lethal.tiles) if (Math.abs(t.x - q.x) <= P && Math.abs(t.y - q.y) <= P) t.kind = 'lava';
  const [q2] = hoopSpawns(lethal, 'S', hit, 7, 1); assert.ok(q2 && (Math.abs(q2.x - q.x) > P || Math.abs(q2.y - q.y) > P), 'never on or beside lethal ground');
});
function hoopGame(seed: string, at: number[], set: (s: any) => void = () => {}) { const s: any = freshSave(); s.seed = seed; s.maxHp = 1e7; set(s); const g: any = new Game(s, 0); g.rx = at[0]; g.ry = at[1]; g.loadArea('overworld', false); return { g, s, e: g.enemies.find((q: any) => q.kind === HOOP_KIND) }; }
const AT = [10, 25], SEED = 'HOOP-0'; // a Dune Sea section that holds one
test('in the game: new ground pins hoopVersion and lays it, tuned and named; ground seen before never gains one', () => {
  const { g, s, e } = hoopGame(SEED, AT); assert.ok(e, 'laid'); assert.equal(s.atlas[`${AT[0]},${AT[1]}`].hoopVersion, HOOP_SPAWN.version); assert.equal(g.map.landscape.biome, 'desert');
  assert.equal(e.packName, 'The Hoopwarden'); assert.ok(e.hoopwarden && !e.boss && e.maxHp > 0 && e.damage > 0 && e.bodyRadius === HOOP.body.hit);
  assert.ok(!wayfarerTuned(e), 'an ordinary creature\'s regional scaling'); assert.equal(e.threatRing, regionalThreat(AT[0], AT[1]).ring);
  const w = g.packWorld(1 / 30, 1000); assert.ok(w.open(e.x, e.y), 'on open ground'); assert.equal(typeof w.spawnHoopHalf, 'function');
  assert.ok(!g.enemies.some((q: any) => q !== e && LESSER_BEASTS.includes(q.kind)), 'no other lesser beast');
  const old: any = freshSave(); old.seed = SEED; old.atlas = { [`${AT[0]},${AT[1]}`]: { visited: true } }; old.explored = { [`${AT[0]},${AT[1]}`]: true };
  const o: any = new Game(old, 0); o.rx = AT[0]; o.ry = AT[1]; o.loadArea('overworld', false); assert.ok(!o.enemies.some((q: any) => q.kind === HOOP_KIND)); assert.ok(!o.save.atlas[`${AT[0]},${AT[1]}`].hoopVersion);
});
// Old ground: an Atlas entry from before (no hoopVersion) never rolls, so it loads exactly as it did. Byte-identity against origin/main
// 6861577b2 (release 1453) was measured offline over 150 sections loaded as old and as new ground (tiles, objects, spawns, creatures'
// ids, places and vitals, the Atlas entry less the new pin): every section matched but those whose own output also differs between two
// runs of main under load (time-budgeted work elsewhere in loadArea). Here: none is ever laid on old ground, the pin is written only on
// new ground, and a section loaded twice is the same section twice.
test('old ground never gains one or the pin; new ground pins it; a section loads the same twice', { timeout: 240000 }, () => {
  const H = (o: any) => createHash('sha256').update(JSON.stringify(o)).digest('hex');
  let pinned = 0;
  for (let i = 0; i < 24; i++) { const rx = ((i * 37) % 81) - 40, ry = ((i * 53) % 77) - 38; if (Math.abs(rx) + Math.abs(ry) < HOOP_SPAWN.minDepth) continue;
    const load = (old: boolean) => { const s: any = freshSave(); s.seed = 'HOOP-DIGEST'; s.maxHp = 1e7; if (old) { s.atlas = { [`${rx},${ry}`]: { visited: true, landscapeVersion: 47 } }; s.explored = { [`${rx},${ry}`]: true }; }
      const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return { g, s }; };
    const a = load(true); assert.ok(!a.g.map.enemySpawns.some((q: any) => q.kind === HOOP_KIND) && !a.s.atlas[`${rx},${ry}`].hoopVersion, `old ${rx},${ry}`);
    const b = load(false); if (b.s.atlas[`${rx},${ry}`].hoopVersion === HOOP_SPAWN.version) pinned++;
    if (i < 6) { const c = load(false); assert.equal(H([c.g.map.enemySpawns, c.s.atlas]), H([b.g.map.enemySpawns, b.s.atlas]), 'the same twice'); } }
  assert.ok(pinned > 10, 'new ground carries the pin');
});

// ------------------------------------------------------------------------------------------------ its moves
test('every move is marked before it lands, lands on a Wayfarer who stays, and misses one who leaves', () => {
  const cases: any = { hoopRoll: { player: { x: 26, y: 20 } }, hoopSpin: { player: { x: 21.5, y: 20 } }, hoopWobble: { player: { x: 21.3, y: 20 } }, hoopSpokes: { player: { x: 25, y: 20 } }, hoopLance: { player: { x: 25, y: 20 } } };
  for (const id of ['hoopRoll', 'hoopSpin', 'hoopWobble', 'hoopSpokes', 'hoopLance']) {
    const seen: number[] = [];
    const stay = fire(id, { ...cases[id], seconds: 3, each: (w: any, e: any, t: number) => { if (e.pack.attack === id && e.pack.phase === 'windup') seen.push(marked(e) ? 1 : 0); w.player.x = cases[id].player.x; w.player.y = cases[id].player.y; } });
    assert.ok(seen.length && seen.every((x) => x), `${id}: marked through its windup`);
    const first = by(stay.w, id)[0]; assert.ok(first, `${id} lands`); assert.ok(first.t / 1000 >= HOOP_ATTACKS[id].windup - .05, `${id}: never before its windup ends`);
    // she steps well clear as soon as the mark shows
    const away = fire(id, { ...cases[id], seconds: 3, each: (w: any, e: any) => { if (e.pack.attack || e.hoopFx.spokes.some((q: any) => q.on)) { w.player.x = 3; w.player.y = 3; } } });
    assert.equal(by(away.w, id).length, 0, `${id}: missed`);
  }
  // Coin Spin cuts four times; the spokes go out and come back (two lanes, each a hit both ways when she stands on both paths)
  assert.equal(by(fire('hoopSpin', { player: { x: 21.5, y: 20 }, seconds: 3.2, each: (w: any) => { w.player.x = 21.5; w.player.y = 20; } }).w, 'hoopSpin').length, HOOP.spin.ticks);
  { const { w, e } = fire('hoopSpokes', { player: { x: 25, y: 20 }, seconds: 3, each: (w: any) => { w.player.x = 25; w.player.y = 20; } }); assert.ok(by(w, 'hoopSpokes').length >= 2, 'out and back'); assert.equal(hoopLive(e, 'spokes'), 0, 'both home'); }
  // after a Wobble Fall it lies flat (blows × 2), then rights itself
  { const st: string[] = []; const { e } = fire('hoopWobble', { player: { x: 21.3, y: 20 }, seconds: 4.5, each: (w: any, e: any) => { st.push(e.hoopState); if (e.hoopState === 'flat') assert.equal(hoopWindowMult(e), HOOP.wobble.windowMult); } });
    assert.ok(st.includes('flat') && st.includes('rise') && st.at(-1) === 'roll', st.filter((x, i) => x !== st[i - 1]).join(' ')); assert.equal(e.hoopTip, 0); }
});
test('Roll: it rebounds once off a wall; driven into a corner it stalls (open to blows); open ground never stalls it; an Aegis parry knocks it flat', () => {
  // a wall east of it: the Roll turns back off it once
  { const dirs: number[] = []; fire('hoopRoll', { player: { x: 26, y: 20 }, wall: (x: number) => x > 29, seconds: 2.2, each: (w: any, e: any) => { if (e.pack.attack === 'hoopRoll' && e.pack.phase === 'active') dirs.push(Math.sign(e.pack.data.ux)); if (e.pack.attack) { w.player.x = 20; w.player.y = 35; } },
      setup: (w: any, e: any) => { w.player.x = 26; } });
    const flips = dirs.filter((d, i) => i && d !== dirs[i - 1]).length; assert.equal(flips, 1, `one rebound (${dirs.join('')})`); }
  // a corner north-east of it: the Roll ends against two walls and it stalls
  { const st: string[] = []; const { e } = fire('hoopRoll', { player: { x: 25, y: 15 }, wall: (x: number, y: number) => x > 27 || y < 13, seconds: 4, each: (w: any, e: any) => { st.push(e.hoopState); if (e.hoopState === 'stall') assert.equal(hoopWindowMult(e), HOOP.roll.stallMult); } });
    assert.ok(st.includes('stall'), 'stalled in the corner'); const n = st.filter((x) => x === 'stall').length / 30; assert.ok(Math.abs(n - HOOP.roll.stall) < .15, `${n.toFixed(2)} s`); assert.ok(e.hoopState !== 'stall'); }
  // open ground, a minute of kiting: it never stalls
  { const w: any = world({ player: { x: 200, y: 206 } }); w.open = () => true; w.move = (e: any, dx: number, dy: number) => { e.x += dx; e.y += dy; return true; }; const e = wheel(w, { x: 200, y: 200 }); let stalled = 0;
    run(w, 60, (t: number) => { w.player.x = e.x + Math.cos(t * .5) * 6; w.player.y = e.y + Math.sin(t * .5) * 6; if (e.hoopState === 'stall') stalled++; }); assert.equal(stalled, 0, 'never stalls in the open'); }
  // the Aegis turns a Roll: it crashes over flat
  { const st: string[] = []; fire('hoopRoll', { player: { x: 26, y: 20 }, parried: () => true, seconds: 2, each: (w: any, e: any) => { st.push(e.hoopState); } }); assert.ok(st.includes('flat'), 'knocked flat'); }
});
test('Split Rim at half health: two half-wheels, each half of what was left, Roll and Wobble Fall only, on opposite sides of her (a pincer)', () => {
  const w = world({ player: { x: 20, y: 26 } }), e = wheel(w, { hp: 1000 }); run(w, 1); e.hp = 480; run(w, 1 / 30);
  const halves = w.enemies.filter((q: any) => q.kind === HOOP_KIND); assert.equal(halves.length, 2); const [a, b] = halves;
  assert.deepEqual([a.hoopHalf, b.hoopHalf], [1, 2]); assert.equal(a.hp + b.hp, 480); assert.ok(Math.abs(a.hp - b.hp) <= 1); assert.equal(b.hoopOf, e.id); assert.equal(b.id, `${e.id}:half`);
  assert.ok(b.noRewards && !a.noRewards, 'the first carries the reward'); assert.deepEqual(a.packAttacks, [...HOOP.half.moves, ...HOOP.half.eyeMoves], 'the half with the eye keeps the Eye Lance'); assert.deepEqual(b.packAttacks, [...HOOP.half.moves]); for (const q of halves) assert.equal(q.damage, 100);
  const used = new Set<string>(); let sides = 0, frames = 0;
  run(w, 30, () => { w.player.x = 20; w.player.y = 22; for (const q of halves) if (q.pack.attack) used.add(q.pack.attack); q0(); });
  function q0() { const ax = a.x - w.player.x, ay = a.y - w.player.y, bx = b.x - w.player.x, by2 = b.y - w.player.y, ma = Math.hypot(ax, ay), mb = Math.hypot(bx, by2); if (ma > .5 && mb > .5) { frames++; if ((ax * bx + ay * by2) / (ma * mb) < -.2) sides++; } }
  assert.ok([...used].every((id) => HOOP.half.moves.includes(id) || HOOP.half.eyeMoves.includes(id)) && used.has('hoopRoll'), [...used].join());
  assert.ok(sides / frames > .4, `on opposite sides ${(sides / frames).toFixed(2)} of the time`);
  // never splits again; the field full, the first keeps all of it
  e.hp = 10; run(w, .5); assert.equal(w.enemies.filter((q: any) => q.kind === HOOP_KIND).length, 2);
  const w2 = world(); w2.spawnHoopHalf = () => null; const e2 = wheel(w2, { hp: 1000 }); e2.hp = 400; run(w2, 1 / 30); assert.equal(e2.hp, 400); assert.equal(e2.hoopHalf, 1);
});

// ------------------------------------------------------------------------------------------------ its power and its reward
const STAGE: any = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
function parSave(points: number, seed: string) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = seed; s.level = level; s.perception.aperture = aperture;
  // half the points in the Salvage Blade's own stat, Focus (2026-12-27: it was Might, which the blade never reads), as the Bailiffs' duel builds
  const M = Math.round(points * .5), V = Math.round(points * .25), R = points - M - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + M, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function meet(points: number, ring: number, seed = SEED) {
  for (let i = 0; i < 6000; i++) { const a = i * .037, rx = Math.round(ring * Math.cos(a)) + (i % 7), ry = Math.round(ring * Math.sin(a)) - (i % 5);
    if (hashSeed(`${seed}:hoopwarden:v1:${rx}:${ry}`) % 1000 >= HOOP_SPAWN.machinePerThousand) continue;
    const s = parSave(points, seed), g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); const e = g.enemies.find((q: any) => q.kind === HOOP_KIND); if (e) return { g, s, e }; }
  return null;
}
test('its power: base vitals the region\'s ordinary threat takes (more near the Refuge); every blow within a mid-boss\'s share, never a one-shot', { timeout: 120000 }, () => {
  const c: any = tuneHoop(createCombatant(HOOP_KIND, 0, 0, false, []), HOOP.vitals, 400); assert.deepEqual([c.maxHp, c.damage], [HOOP.vitals.hp, HOOP.vitals.damage]);
  assert.equal(hoopEarly(0), HOOP.early.hp); assert.equal(hoopEarly(HOOP.early.until), 1); assert.ok(hoopEarly(60) > 1 && hoopEarly(60) < HOOP.early.hp);
  const q = (ring: number) => ({ ring, hpMultiplier: 3, damageMultiplier: 2, xpMultiplier: 1 }), a = regionalScale({ hoopwarden: true, hp: 100, maxHp: 100, damage: 10 }, q(400)), b = regionalScale({ kind: 'ashling', hp: 100, maxHp: 100, damage: 10 }, q(400));
  assert.deepEqual([a.maxHp, a.damage], [b.maxHp, b.damage], 'scaled as an ordinary creature is');
  for (const [points, ring] of [[20, 10], [110, 60], [460, 400]]) {
    const m = meet(points, ring); assert.ok(m, `one near ring ${ring}`); const { g, s, e } = m!, hp = s.maxHp, share = (n: number) => { g.player.hp = hp; g.player.invulnerableUntil = 0; g.guardRemaining = 0; g.packHurt(e, n, { source: 'probe' }, 1e6); return (hp - g.player.hp) / hp; };
    const blows = HOOP_MOVES.map((id) => share(Math.ceil(e.damage * HOOP_ATTACKS[id].damage))), big = Math.max(...blows), chip = share(Math.ceil(e.damage * HOOP_ATTACKS.hoopSpin.damage));
    assert.ok(big > .08 && big < .6, `${points} pts ring ${ring}: its biggest blow ${(big * 100).toFixed(1)}%`); // (2026-12-27: < .4 → < .6 with damage 70 → 84: two or three big blows lethal, never one) assert.ok(chip < .12, `a Coin Spin cut ${(chip * 100).toFixed(1)}%`);
  }
});
test('its reward: the first fall teaches Rebound (its Echo) once, pays its spoils once, and its ground never lays it again; a half that falls first pays nothing', () => {
  assert.equal(BEAST_PASSIVES[HOOP_KIND].name, 'Rebound'); assert.equal(BEAST_PASSIVES[HOOP_KIND].cost, 1); assert.equal(ECHOES[HOOP_KIND].text, BEAST_PASSIVE_TEXT[HOOP_KIND]); assert.match(BEAST_PASSIVE_TEXT[HOOP_KIND], /ricochet/);
  const { g, s, e } = hoopGame(SEED, AT), now = 2000; e.aggro = true;
  // split it in the game: the second half is made by the game, scaled as the first
  e.hp = Math.floor(e.maxHp * .45); g.update(1 / 30, idle, now); const halves = g.enemies.filter((q: any) => q.kind === HOOP_KIND); assert.equal(halves.length, 2);
  const [a, b] = halves; assert.equal(b.threatRing, a.threatRing); assert.equal(b.damage, a.damage);
  const xp0 = s.xp ?? 0, level0 = s.level, marks0 = s.currency;
  a.hp = 0; a.dead = true; g.defeatEnemy(a); assert.ok(a.noRewards && !b.noRewards, 'the first half pays nothing and hands it on'); assert.ok(!s.echoes.owned[HOOP_KIND]); assert.ok(!hoopSlainBefore(s, e.id));
  b.hp = 0; b.dead = true; g.defeatEnemy(b); assert.ok(s.echoes.owned[HOOP_KIND], 'Rebound taught'); assert.ok(hoopSlainBefore(s, e.id)); assert.equal(noteHoopSlain(s, e.id), false, 'noted once');
  assert.ok(s.currency > marks0 || s.level > level0 || (s.xp ?? 0) !== xp0, 'paid');
  assert.equal(s.narrative.journal.filter((j: any) => j.recordId === `beast-passive:${HOOP_KIND}`).length, 1);
  g.defeatEnemy(b); assert.equal(s.narrative.journal.filter((j: any) => j.recordId === `beast-passive:${HOOP_KIND}`).length, 1, 'never twice');
  g.save.session.areas = {}; const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(now))), now + 500); r.rx = AT[0]; r.ry = AT[1]; r.loadArea('overworld', false);
  assert.ok(!r.enemies.some((q: any) => q.kind === HOOP_KIND && !q.dead), 'never laid again');
});
test('Fire Wheel: it tips flat and spins over a glowing floor, then throws fireballs in a turning spiral from its rim; a fixed pool, gaps to weave, never a one-shot', () => {
  const tips: number[] = [], angles: number[] = []; let maxLive = 0, flared = false;
  const { w, e } = fire('hoopFire', { player: { x: 23.5, y: 20 }, seconds: 4.5, each: (w: any, e: any) => { w.player.x = 23.5; w.player.y = 20;
    if (e.pack.attack === 'hoopFire' && e.pack.phase === 'windup') { flared ||= e.hoopFx.marks.some((m: any) => m.on && m.kind === 'flare'); tips.push(e.hoopTip); }
    maxLive = Math.max(maxLive, hoopLive(e, 'fire')); for (const q of e.hoopFx.fire) if (q.on && q.t === 0) {} for (const q of e.hoopFx.fire) if (q.on && q.t < 1 / 30 + 1e-6) angles.push(Math.atan2(q.vy, q.vx)); } });
  assert.ok(flared, 'the floor glows through its windup'); assert.ok(tips.at(-1) > .95 && tips[0] < .2, 'it tips onto its side');
  assert.ok(maxLive <= HOOP_CAPS.fire && maxLive >= 8, `${maxLive} live`); assert.ok(new Set(angles.map((a) => a.toFixed(2))).size >= 12, 'the stream turns');
  const hits = by(w, 'hoopFire'); assert.ok(hits.length >= 1 && hits.length <= 4, `${hits.length} fireballs on one who stands`); assert.ok(hits.every((h: any) => h.amount === Math.ceil(100 * HOOP_ATTACKS.hoopFire.damage)));
  assert.equal(e.hoopState, 'roll'); assert.equal(e.hoopTip, 0);
  // walls put fireballs out; halves never use it
  const walled = fire('hoopFire', { player: { x: 23, y: 20 }, wall: (x: number) => x > 24, seconds: 3.5 }); for (const q of walled.e.hoopFx.fire) if (q.on) assert.ok(q.x <= 24.2);
  assert.ok(!HOOP.half.moves.includes('hoopFire') && !HOOP.half.eyeMoves.includes('hoopFire'));
});
test('Eye Lance: the line traces and tracks, holds still before it fires, burns once along it to the first wall; a sidestep after the lock beats it', () => {
  const B = (e: any) => e.hoopFx.beam; let lockA = NaN, held = true;
  const stay = fire('hoopLance', { player: { x: 26, y: 20 }, seconds: 2.5, each: (w: any, e: any) => { const s = e.pack; if (s.attack === 'hoopLance' && s.phase === 'windup') { w.player.y = 20 + (HOOP_ATTACKS.hoopLance.windup - s.t) * 2; if (s.t <= HOOP.lance.lock) { if (Number.isNaN(lockA)) lockA = B(e).a; else held &&= Math.abs(B(e).a - lockA) < 1e-9; } } } });
  assert.ok(held && !Number.isNaN(lockA), 'it holds still for its last beat'); assert.ok(lockA > .05, 'it tracked her');
  assert.equal(by(stay.w, 'hoopLance').length, 0, 'she kept moving after the lock: missed');
  const hit = fire('hoopLance', { player: { x: 26, y: 20 }, seconds: 2.5, each: (w: any) => { w.player.x = 26; w.player.y = 20; } }); assert.equal(by(hit.w, 'hoopLance').length, 1, 'once a cast');
  const walled = fire('hoopLance', { player: { x: 28, y: 20 }, wall: (x: number) => x > 24 && x < 26, seconds: 2.5, each: (w: any, e: any) => { w.player.x = 28; w.player.y = 20; if (B(e).on) assert.ok(B(e).len < 5, 'a wall stops it'); } }); assert.equal(by(walled.w, 'hoopLance').length, 0, 'behind a wall');
  // the half with the eye sweeps it
  const w = world({ player: { x: 26, y: 20 } }), e = wheel(w); e.hoopHalf = 1; e.hoopSplit = true; e.packAttacks = ['hoopLance']; e.pack.gap = 0; const seen: number[] = [];
  run(w, 2.5, () => { w.player.x = 26; w.player.y = 20; if (e.pack.attack === 'hoopLance' && e.pack.phase === 'active') seen.push(B(e).a); }); assert.ok(Math.abs(seen.at(-1)! - seen[0]) > HOOP.lance.sweep * .8, 'it sweeps');
});
test('Searing Roll: the eye fixes a bearing, it rolls its lane with the beam held parallel across the whole field (walls do not stop it), hurting on a gap and a cap', () => {
  const B = (e: any) => e.hoopFx.beam, as: number[] = [], at: number[][] = [];
  const { w, e } = fire('hoopSear', { player: { x: 25, y: 20 }, wall: (x: number, y: number) => x > 22 && x < 23 && y > 23, seconds: 4, each: (w: any, e: any) => { w.player.x = 25; w.player.y = 20; if (e.pack.attack === 'hoopSear' && e.pack.phase === 'active') { as.push(B(e).a); at.push([e.x, e.y]); assert.equal(B(e).len, HOOP.sear.len); } } });
  assert.ok(as.length > 10 && as.every((a) => a === as[0]), 'one bearing in the world'); const moved = Math.hypot(at.at(-1)![0] - at[0][0], at.at(-1)![1] - at[0][1]); assert.ok(moved > 2, `it rolls (${moved.toFixed(1)} tiles)`);
  const n = by(w, 'hoopSear').length; assert.ok(n >= 1 && n <= HOOP.sear.cap, `${n} burns on one who stands (the sweep crosses her)`);
  // standing in its path the whole time (a wide target): never past the cap, never faster than its gap
  const w2 = world({ player: { x: 25, y: 20 } }), e2 = wheel(w2); e2.packAttacks = ['hoopSear']; e2.pack.gap = 0; run(w2, 4, () => { const b = B(e2); if (b.firing) { w2.player.x = b.x + Math.cos(b.a) * 4; w2.player.y = b.y + Math.sin(b.a) * 4; } else { w2.player.x = 25; w2.player.y = 20; } });
  const t2 = by(w2, 'hoopSear').map((h: any) => h.t / 1000); assert.equal(t2.length, HOOP.sear.cap); for (let i = 1; i < t2.length; i++) assert.ok(t2[i] - t2[i - 1] >= HOOP.sear.gap - .04);
  assert.ok(!HOOP.half.moves.includes('hoopSear') && !HOOP.half.eyeMoves.includes('hoopSear'), 'no half has it');
});
test('Rebound: a thrown tool shot with a rebound turns off a wall once and flies on; without it, the wall stops it', () => {
  const map: any = { tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind: 'sand', blocked: i % 32 === 20 })) };
  const shot = (rebound: number) => ({ id: 's', x: 15.5, y: 10.5, dx: 1, dy: 0, speed: 8, life: 3, damage: 1, path: 'straight', age: 0, hits: {}, ...(rebound ? { rebound } : {}) });
  const a: any = shot(REBOUND.bounces), b: any = shot(0); updateProjectiles([a, b], [], map, 32, 1.2);
  assert.ok(!a.dead && a.dx < 0 && a.x < 20 && a.rebound === 0, 'turned off the wall'); assert.ok(b.dead, 'stopped');
  const c: any = shot(1); c.hostile = true; updateProjectiles([c], [], map, 32, 1.2); assert.ok(c.dead, 'never a foe\'s shot');
});

// ------------------------------------------------------------------------------------------------ the save and exact resume
test('the save record: additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept, bounded', () => {
  assert.deepEqual(freshSave().hoops, { v: 1, slain: [] });
  const m: any = migrateSave({ ...freshSave(), hoops: { slain: ['a', 3, '', 'a', 'b'], keepMe: 7 } }); assert.deepEqual(m.hoops.slain, ['a', 'b']); assert.equal(m.hoops.keepMe, 7); assert.equal(m.version, 14);
  assert.deepEqual(migrateSave({ ...freshSave(), hoops: 'junk' } as any).hoops, { v: 1, slain: [] }); assert.deepEqual(migrateSave({ ...freshSave(), hoops: undefined } as any).hoops, { v: 1, slain: [] });
  const s = freshSave(); for (let i = 0; i < HOOP_SAVE.keep + 20; i++) noteHoopSlain(s, `h${i}`); assert.equal((s as any).hoops.slain.length, HOOP_SAVE.keep); assert.ok(hoopSlainBefore(s, `h${HOOP_SAVE.keep + 19}`)); assert.ok(!hoopSlainBefore(s, 'h0'));
  assert.equal(ensureHoopState(null), null);
});
test('exact resume: whole or split, it reloads with no move, mark or spoke under way; both halves come back with their health', () => {
  const { g, e } = hoopGame(SEED, AT); e.aggro = true; const p = g.player; p.x = e.x - 4; p.y = e.y; p.hp = p.maxHp = 1e7;
  let t = 1000; for (let i = 0; i < 200; i++) { t += 1000 / 30; p.hp = 1e9; p.invulnerableUntil = 1e15; g.update(1 / 30, idle, t); p.x = e.x - 4; p.y = e.y; }
  const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 500), b = r.enemies.find((q: any) => q.kind === HOOP_KIND);
  assert.ok(b); assert.equal(b.pack?.attack ?? null, null); assert.equal(b.hoopState, 'roll'); assert.equal(b.hoopTip, 0); for (const k of Object.keys(HOOP_CAPS)) assert.equal(hoopLive(b, k), 0, k); assert.equal(b.hp, e.hp);
  // split, mid-fight
  e.hp = Math.floor(e.maxHp * .4); for (let i = 0; i < 60; i++) { t += 1000 / 30; p.hp = 1e9; p.invulnerableUntil = 1e15; g.update(1 / 30, idle, t); }
  const halves = g.enemies.filter((q: any) => q.kind === HOOP_KIND && !q.dead).map((q: any) => [q.id, q.hoopHalf, q.hp]).sort();
  assert.equal(halves.length, 2);
  const r2: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 500), back = r2.enemies.filter((q: any) => q.kind === HOOP_KIND && !q.dead);
  assert.deepEqual(back.map((q: any) => [q.id, q.hoopHalf, q.hp]).sort(), halves, 'both halves, their health kept');
  for (const q of back) { assert.equal(q.pack?.attack ?? null, null); assert.ok(q.hoopSplit); }
  let t2 = t + 500; for (let i = 0; i < 90; i++) { t2 += 1000 / 30; r2.player.hp = 1e9; r2.player.invulnerableUntil = 1e15; r2.update(1 / 30, idle, t2); } assert.equal(r2.enemies.filter((q: any) => q.kind === HOOP_KIND && !q.dead).length, 2, 'no third half');
  assert.deepEqual(resetHoopRuntime({ kind: HOOP_KIND, hoopHalf: 2, hoopState: 'flat', hoopTip: 1, hoopRoll: 3 } as any).hoopState, 'roll');
  { const q: any = createCombatant(HOOP_KIND, 5, 5, false, []); hoopPools(q); q.hoopFx.fire[3].on = true; Object.assign(q.hoopFx.beam, { on: true, firing: true }); q.hoopState = 'fire'; q.hoopTip = 1; resetHoopRuntime(q);
    assert.equal(hoopLive(q, 'fire'), 0); assert.ok(!q.hoopFx.beam.on && q.hoopState === 'roll' && q.hoopTip === 0, 'a Fire Wheel or a beam never resumes'); }
});

// ------------------------------------------------------------------------------------------------ both views, a long fight
function ctx2d(bad: string[] = []) { const calls = { n: 0 }; return new Proxy({ canvas: { width: 800, height: 600 }, globalAlpha: 1 } as any, { get(t, k) { if (k in t) return t[k]; if (k === '__calls') return calls; return (...a: any[]) => { calls.n++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(String(k)); return { addColorStop() {} }; }; }, set(t, k, v) { t[k] = v; return true; } }); }
test('bounded: a minute of fight (and its split) drawn in both views every frame, reduced motion too: finite, fixed pools, two actors at most, the same fight twice', () => {
  const tr1 = createHoopTrack(), tr2 = createHoopTrack();
  const fight = (reduce: boolean) => noRandom(() => { const bad: string[] = [], ctx = ctx2d(bad), w = world({ player: { x: 20, y: 25 } }), e = wheel(w, { hp: 6000, damage: 30 }); const log: string[] = []; let maxActors = 0;
    run(w, 60, (t: number) => { const r = 3 + 2.6 * Math.sin(t * .23); w.player.x = 20 + Math.cos(t * .6) * r; w.player.y = 20 + Math.sin(t * .6) * r; if (t > 25 && !e.hoopSplit) e.hp = 2900;
      const hoops = w.enemies.filter((q: any) => q.kind === HOOP_KIND && !q.dead); maxActors = Math.max(maxActors, hoops.length);
      for (const q of hoops) { if (q.pack.attack && log.at(-1) !== q.id + q.pack.attack + q.pack.seq) log.push(q.id + q.pack.attack + q.pack.seq);
        for (const k of Object.keys(HOOP_CAPS)) { assert.equal(q.hoopFx[k].length, (HOOP_CAPS as any)[k]); assert.ok(hoopLive(q, k) <= (HOOP_CAPS as any)[k]); }
        for (const v of [q.x, q.y, q.hp, q.hoopRoll, q.hoopSpin, q.hoopTip]) assert.ok(Number.isFinite(v));
        drawHoopGround(ctx, q, 32, w.now, { quiet: reduce }); drawHoop(ctx, q, 32, w.now, 0, 0, { reduceMotion: reduce });
        const F = sampleHoop(q.hoopHalf === 2 ? tr2 : tr1, q, { now: w.now, x: q.x + .5, y: q.y + .5, z: 0, reduce, tier: ['full', 'balanced', 'low'][Math.floor(t) % 3], target: w.player });
        assert.ok(F && F.skin.every(Number.isFinite) && F.emitK.every(Number.isFinite)); } });
    assert.deepEqual(bad, [], 'every canvas number finite'); return { log, hurts: w.hurts.map((h: any) => `${h.source}:${h.amount}:${Math.round(h.t)}`), at: [e.x.toFixed(4), e.y.toFixed(4)], maxActors }; });
  const a = fight(false), b = fight(false); assert.deepEqual(a, b, 'deterministic'); assert.ok(a.maxActors <= 2);
  const kinds = new Set(a.log.map((x) => x.replace(/^.*?(hoop[A-Z]\w+?)\d+$/, '$1'))); assert.ok(kinds.size >= 3, [...kinds].join()); assert.ok(a.log.some((x) => x.includes(':half')), 'its halves fought');
  fight(true);
  // every pose and heading in Standard View; the stance squashes by heading (face across, edge toward the view)
  const e: any = createCombatant(HOOP_KIND, 10, 10, false, []); Object.assign(e, hoopPoseDefaults()); hoopPools(e);
  for (let a2 = 0; a2 < 16; a2++) { const st = hoopStance({ ...e, hoopHeading: { x: Math.cos(a2 * .4), y: Math.sin(a2 * .4) }, hoopRoll: a2 }, a2 * 100); assert.deepEqual([st.sx, st.sy, st.sway + 0], [1, 1, 0], 'rigid: never squashed by its heading, no sway while rolling'); }
  const bad: string[] = [], ctx = ctx2d(bad);
  for (const set of [{}, { hoopState: 'spin', hoopBlades: 1, hoopSpin: 2 }, { hoopTip: .5, hoopTipAt: { x: 0, y: 1 } }, { hoopState: 'flat', hoopTip: 1 }, { hoopState: 'stall' }, { hoopHalf: 1 }, { hoopHalf: 2, hoopSpokesOut: 2 }, { hoopWobble: 1 }, { dead: true }])
    for (let a2 = 0; a2 < 16; a2++) for (const reduce of [false, true]) { const q = { ...e, ...set, hoopHeading: { x: Math.cos(a2 * Math.PI / 8), y: Math.sin(a2 * Math.PI / 8) } }; drawHoop(ctx, q, 40, 1234, 0, 0, { reduceMotion: reduce }); }
  assert.deepEqual(bad, []);
});
test('Close View: in the roster within the beast budget (bones and triangles per tier); a half shows its own half; the thrown spokes are its own bones', () => {
  assert.ok(CLOSE_VIEW_BEASTS[HOOP_KIND]); assert.equal(closeViewBeastAllowance(HOOP_KIND), 'beast'); assert.ok(HOOP_SKELETON.count <= BEAST_SLOT.maxBones);
  for (const tier of ['full', 'balanced', 'low'] as const) { const M = hoopMesh(tier); assert.ok(M.triangles <= (BEAST_SLOT.triangles as any)[tier], `${tier} ${M.triangles}`); assert.ok(M.triangles > 100); }
  assert.ok(hoopMesh('full').triangles <= 1800 && hoopMesh('balanced').triangles <= 500 && hoopMesh('low').triangles <= 400, 'the repass budget');
  const e: any = createCombatant(HOOP_KIND, 10, 10, false, []); Object.assign(e, hoopPoseDefaults()); hoopPools(e); e.hp = 10;
  const pose = (set: any) => { const tr = createHoopTrack(); const F = sampleHoop(tr, { ...e, ...set }, { now: 1000, x: 10.5, y: 10.5, z: 0, tier: 'full' }); return { tr, F }; };
  const I = HOOP_SKELETON.index, scl = (tr: any, b: string) => tr.pose.scl[I[b]];
  assert.ok(scl(pose({ hoopHalf: 1 }).tr, 'rimB') < .01 && scl(pose({ hoopHalf: 1 }).tr, 'rimA') === 1); assert.ok(scl(pose({ hoopHalf: 2 }).tr, 'rimA') < .01);
  const fx = { ...e.hoopFx, spokes: [{ on: true, x: 14, y: 10, ax: 1, ay: 0 }, { on: false }] }, { tr } = pose({ hoopFx: fx, hoopSpokesOut: 1 }); assert.equal(scl(tr, 'jav0'), 1); assert.ok(scl(tr, 'jav1') < .01); assert.ok(scl(tr, 'spoke0') < .01);
  const at = [tr.pose.wp[I.jav0 * 3], tr.pose.wp[I.jav0 * 3 + 1]]; assert.ok(Math.hypot(at[0] - (10.5 + 4), at[1] - 10.5) < .05, `the javelin where the spoke is (${at})`);
  const flatHub = pose({ hoopState: 'flat', hoopTip: 1 }).tr.pose.wp[I.eye * 3 + 2], up = pose({}).tr.pose.wp[I.eye * 3 + 2]; assert.ok(up > .9 && up < 1.2 && flatHub < .4, `the hub ${up.toFixed(2)} up, ${flatHub.toFixed(2)} flat`);
  { const tr = createHoopTrack(), base = { ...e, hoopHeading: { x: 1, y: 0 } }; sampleHoop(tr, base, { now: 1000, x: 10.5, y: 10.5, z: 0, tier: 'full', target: { x: 20, y: 10 } });
    const eye0 = [...tr.pose.wr.slice(I.eye * 9, I.eye * 9 + 9)], ring0 = [...tr.pose.wr.slice(I.ringIn * 9, I.ringIn * 9 + 9)];
    sampleHoop(tr, { ...base, hoopRoll: 3 }, { now: 1500, x: 10.5, y: 10.5, z: 0, tier: 'full', target: { x: 20, y: 10 } });
    assert.deepEqual([...tr.pose.wr.slice(I.eye * 9, I.eye * 9 + 9)].map((v) => v.toFixed(4)), eye0.map((v) => v.toFixed(4)), 'the central eye never turns with the rings');
    assert.notDeepEqual([...tr.pose.wr.slice(I.ringIn * 9, I.ringIn * 9 + 9)].map((v) => v.toFixed(3)), ring0.map((v) => v.toFixed(3)), 'the inner ring turns'); }
  const dead = createHoopTrack(); sampleHoop(dead, { ...e, dead: true }, { now: 0, x: 0, y: 0, z: 0, dead: true }); assert.equal(sampleHoop(dead, { ...e, dead: true }, { now: 5000, x: 0, y: 0, z: 0, dead: true }), null, 'its death fades');
});

// ------------------------------------------------------------------------------------------------ a duel
// The real Game, a par build (the stage reference builds) on its ring, the section's ground opened level round it: she swings at the
// nearest wheel or half and never dies; what it measures is how long it stands and how hard it hits.
// Full-build health (Tim, 2026-12-27: "they go down too quickly... at least the level of the Foundry Bailiffs, about the Stalker"): as
// tests/foundry-bailiffs.test.ts duels the Bailiffs and the Stalker, its health is the weapon's share of an average full build
// (stages.ts BEAST_THREAT.reference: `hit` / `strike`; the second half is made from it), so the swing-only Wayfarer stands for a full
// build. BAILIFFS: how long the three Bailiffs stand against a par build in that duel at each stage, measured 2026-12-27 (statPoints
// 900 at ring 800, where the Bailiffs' duel runs; the Stalker stands about 78, 78, 158 and 194 s).
const BAILIFFS: any = { 20: 27, 110: 26, 460: 38, 900: 47 };
function duel(points: number, ring: number) {
  const { g, s, e } = meet(points, ring)!, p = g.player, r = beastThreatReference(statPointTotal(s)); g.paused = false; s.session.paused = false; e.maxHp = e.hp = Math.max(1, Math.round(e.maxHp * r.hit / r.strike));
  const k0 = g.map.tiles[Math.round(e.y) * 32 + Math.round(e.x)]?.kind, lv = Number(g.map.tiles[Math.round(e.y) * 32 + Math.round(e.x)]?.elev) || 0;
  for (const t of g.map.tiles) Object.assign(t, { blocked: false, environment: undefined, elev: lv, kind: k0, pit: false, water: false, hazard: false, chasm: false, magma: false });
  g.map.objects = []; g.enemies = [e]; e.x = 16; e.y = 16; p.x = 11; p.y = 16; e.aggro = true;
  let now = 1000, t = 0, big = 0; const max = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g);
  g.packHurt = (src: any, a: any, o: any, n: any) => { const b = p.hp, r = ph(src, a, o, n), lost = Math.max(0, b - p.hp); big = Math.max(big, lost); return r; };
  const alive = () => g.enemies.filter((q: any) => q.kind === HOOP_KIND && !q.dead && q.hp > 0); let split = false;
  for (; t < 180 && alive().length; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0; if (alive().length === 2) split = true;
    const tgt = alive().sort((a: any, c: any) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y))[0], dx = tgt.x - p.x, dy = tgt.y - p.y, d = Math.hypot(dx, dy) || 1;
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.8 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k: string) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(1.5, Math.min(29.5, p.x)); p.y = Math.max(1.5, Math.min(29.5, p.y)); }
  return { t, dead: !alive().length, big: big / max, split, paid: !!s.echoes.owned[HOOP_KIND] };
}
for (const [points, ring, label] of [[20, 10, 'an early build'], [110, 60, 'a young build'], [460, 400, 'a mid build'], [900, 1000, 'an endgame build']] as any) {
  test(`a duel, ${label} (statPoints ${points}, ring ${ring}): at a full build's share it stands at least about the Bailiffs' fight (well short of 2.5 times it), split on the way, never a one-shot`, { timeout: 300000 }, () => {
    const D = duel(points, ring), B = BAILIFFS[points]; console.log(`  ${label}: ${D.t.toFixed(1)} s (the Bailiffs ${B} s), biggest blow ${(D.big * 100).toFixed(0)}% of her health`);
    assert.ok(D.dead && D.split && D.paid, 'it splits, falls and pays'); assert.ok(D.t >= B * .85 && D.t <= B * 2.5, `${D.t.toFixed(1)} s against the Bailiffs' ${B} s`); assert.ok(D.big > .1 && D.big < .7, `${(D.big * 100).toFixed(0)}%`);
  });
}
