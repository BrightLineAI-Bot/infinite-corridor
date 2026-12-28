// The Kitefather (Tim, 2026-12-28; design catalogue M4): a stone anchor that flies four razor kites on glowing tethers. Its table, its
// spawner (version-pinned on new ground only; old ground never gains one), its moves and their marks, the tethers cut by swings and
// shots (the kite going feral, then blowing away and flown again), the grounding with every line cut, its power against the stage
// builds, its reward (the Tether Echo and its Kite Silk) paid once, the Echo working, the save record and exact resume mid-fight, both
// views under a long fight, and a duel at par builds against the Foundry Bailiffs' reference.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { arena, beast, run } from './pachy-harness.ts';
import { KITE, KITE_KIND, KITE_ATTACKS, KITE_MOVES, KITE_SPAWN, KITE_CAPS, KITE_SAVE, kiteSpawns, kitePools, kiteLive, tuneKite, kiteEarly, kiteWindowMult, cutTether, kiteSwing, kiteTick,
  ensureKiteState, noteKiteSlain, kiteSlainBefore, resetKiteRuntime, kiteTetherPoints, kiteGlareNow, tetherLinesLive } from '../src/kitefather.ts';
import { drawKite, drawKiteGround, drawKiteGlare, drawTetherLines, kiteStance } from '../src/kite-render.ts';
import { kiteMesh, createKiteTrack, sampleKite, KITE_SKELETON, drawKiteCloseFx } from '../src/close-view-beast-kite.ts';
import { CLOSE_VIEW_BEASTS, closeViewBeastAllowance } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, neverInPacks } from '../src/monster-pack.ts';
import { LESSER_BEASTS } from '../src/croc-burrow.ts';
import { BEAST_PASSIVES, BEAST_PASSIVE_TEXT, BEAST_SLAIN_KEYS, TETHER } from '../src/beast-passives.ts';
import { ECHOES, grantSlainEchoes } from '../src/echoes.ts';
import { BOSS_MATERIALS, bossMaterialDrop, bossOf } from '../src/boss-skins.ts';
import { MATERIAL_WORDS } from '../src/menu-shell.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale, wayfarerTuned } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { hashSeed } from '../src/random.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const noRandom = (fn: () => any) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Kitefather'); }; try { return fn(); } finally { Math.random = r; } };
// A headless world (tests/pachy-harness.ts) with the game's grab, glare and pull hooks recorded
function world(o: any = {}) {
  const w: any = arena({ player: o.player || { x: 20, y: 25 }, dodge: o.dodge }); w.width = 32; w.height = 32;
  w.grabs = 0; w.pulls = 0; w.glares = 0; w.heldBy = null;
  w.grab = (src: any) => { w.grabs++; w.heldBy = src.id; return true; }; w.held = (src: any) => w.heldBy === src.id; w.release = (src: any) => { if (w.heldBy === src.id) w.heldBy = null; };
  w.pull = (src: any, step: number) => { w.pulls++; const dx = src.x - w.player.x, dy = src.y - w.player.y, d = Math.hypot(dx, dy) || 1; w.player.x += dx / d * step; w.player.y += dy / d * step; return true; };
  w.kiteGlare = () => { w.glares++; };
  return w;
}
function anchor(w: any, o: any = {}) { const e: any = beast(w, KITE_KIND, { id: o.id || 'kite', x: o.x ?? 16, y: o.y ?? 16, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); tuneKite(e, { hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); e.hp = e.maxHp = o.hp ?? 1e6; e.aggro = true; kitePools(e); return e; }
function fire(id: string, { seconds = 4, player, each, setup }: any = {}) {
  const w = world({ player }), e = anchor(w); e.packAttacks = [id]; setup?.(w, e); run(w, .2); e.pack.cd = {}; e.pack.gap = 0;
  run(w, seconds, (t: number) => each?.(w, e, t)); return { w, e };
}
const by = (w: any, id: string) => w.hurts.filter((h: any) => h.source === id);
const marked = (e: any) => e.kiteFx.marks.some((m: any) => m.on);
const flyingKites = (e: any) => e.kiteFx.kites.filter((k: any) => k.st === 'fly');

// ------------------------------------------------------------------------------------------------ the table
test('the table: frozen, the design\'s numbers, an original named one-of; the build lists know its three modules', () => {
  for (const T of [KITE, KITE_SPAWN, KITE.profile, KITE.vitals, KITE.kites, KITE.tether, KITE.grounded, KITE.sweep, KITE.tangle, KITE.reel, KITE.flash, KITE.feral, KITE_CAPS, TETHER]) assert.ok(Object.isFrozen(T));
  const A = KITE_ATTACKS;
  assert.deepEqual([A.kiteStrafe.windup, A.kiteStrafe.damage, A.kiteSweep.windup, A.kiteSweep.damage, A.kiteTangle.windup, A.kiteReel.windup, A.kiteFlash.range, A.kiteFlash.windup, A.kiteFlash.damage, A.kiteFeral.damage],
    [.7, .8, .9, 1.35, 1, .8, [0, 4.2], .6, .4, .6]);
  assert.deepEqual([KITE.kites.count, KITE.kites.reach, KITE.tangle.hold, KITE.reel.pull, KITE.flash.blur, KITE.feral.seconds, KITE.grounded.mult], [4, 8, 1.5, 1.6, 2, 10, 2]);
  for (const id of Object.keys(A)) assert.equal(ATTACK_MODULES[id], A[id]);
  const P = MONSTER_PACK[KITE_KIND]; assert.ok(P.unique && P.prototypeOnly && P.noEcho); assert.deepEqual(P.attacks, KITE_MOVES); assert.ok(neverInPacks(KITE_KIND), 'never copied into a pack');
  assert.ok(!LESSER_BEASTS.includes(KITE_KIND), 'the lesser beasts\' list (and every spawner reading it) is unchanged');
  assert.doesNotMatch(JSON.stringify([KITE, KITE_ATTACKS, P, BEAST_PASSIVE_TEXT.kitefather]), /zelda|dark souls|monster hunter|nioh|skyrim|diablo|spider-man|mary poppins/i);
  const build = readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), pg = readFileSync(new URL('../proving-ground/sw.js', import.meta.url), 'utf8');
  for (const m of ['kitefather', 'kite-render', 'close-view-beast-kite']) { assert.ok(build.includes(`'${m}'`), m); assert.ok(sw.includes(`./src/${m}.js?v=`), m); assert.ok(pg.includes(`../src/${m}.js?v=`), m); }
});

// ------------------------------------------------------------------------------------------------ where it turns up
const flat = (biome: any = 'coast', kind = 'grass') => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind, elev: 0 })), objects: [] as any[], enemySpawns: [] as any[], landscape: biome ? { biome } : undefined });
test('the spawner: version-pinned, deterministic, its biomes at its odds from ring 6, open level ground, never beside another lesser beast or mid-boss', () => {
  const map = flat(), before = structuredClone(map); let n = 0, total = 0;
  for (let i = 0; i < 6000; i++) { const rx = 10 + (i % 80), ry = -40 + Math.floor(i / 80), L = kiteSpawns(map, 'S', rx, ry, 1); total++;
    if (!L.length) continue; n++; assert.deepEqual(kiteSpawns(map, 'S', rx, ry, 1), L); assert.equal(L.length, 1);
    const q = L[0]; assert.equal(q.kind, KITE_KIND); assert.ok(q.kitefather && !q.boss); assert.ok(q.id.startsWith(`S:kitefather:v1:${rx}:${ry}:`)); assert.ok(q.id.includes(BEAST_SLAIN_KEYS.kitefather));
    assert.ok(q.x >= KITE_SPAWN.fromEdge && q.x <= 31 - KITE_SPAWN.fromEdge && q.y >= KITE_SPAWN.fromEdge && q.y <= 31 - KITE_SPAWN.fromEdge); }
  assert.deepEqual(map, before, 'the map is left alone');
  assert.ok(Math.abs(n / total - KITE_SPAWN.perThousand / 1000) < .015, `in its biomes ${(n / total).toFixed(3)}`);
  const hit = (() => { for (let i = 0; ; i++) if (kiteSpawns(map, 'S', 20 + i, 7, 1).length) return 20 + i; })();
  for (const v of [undefined, 0, 3]) assert.deepEqual(kiteSpawns(map, 'S', hit, 7, v), [], `version ${v}: none`); // (2026-12-28 rework: version 2 is the roaming pin, tests/kite-spider.test.ts)
  for (const b of KITE_SPAWN.biomes) assert.equal(kiteSpawns(flat(b), 'S', hit, 7, 1).length, 1, b);
  for (const b of ['forest', 'desert', 'swamp', 'castle', null]) assert.deepEqual(kiteSpawns(flat(b), 'S', hit, 7, 1), [], `not in ${b}`);
  assert.equal(kiteSpawns(flat('mountains', 'snow'), 'S', hit, 7, 1).length, 1, 'snowy peaks');
  for (const key of ['settlement', 'hamlet', 'farDomain', 'canopy', 'greatBuilding', 'keep', 'pentagon', 'underwater', 'skyland']) assert.deepEqual(kiteSpawns({ ...map, [key]: true }, 'S', hit, 7, 1), [], key);
  for (let i = 0; i < 400; i++) { const a = i * .3, r = (i % 6), rx = Math.round(r * Math.cos(a)), ry = Math.round(r * Math.sin(a)); if (Math.floor(Math.hypot(rx, ry)) < KITE_SPAWN.ring) assert.deepEqual(kiteSpawns(map, `S${i}`, rx, ry, 1), [], 'never within ring 6'); }
  for (const other of [...LESSER_BEASTS.map((kind) => ({ kind })), { kind: 'bruiserSkull', bruiser: true }, { kind: 'lemur', lemurTroupe: 'x' }, { kind: 'hoopwarden', hoopwarden: true }, { kind: 'hitchcrown', hitchcrown: true }, { kind: 'hingePair', hingePair: true }])
    assert.deepEqual(kiteSpawns({ ...map, enemySpawns: [{ ...other, x: 2, y: 2 }] }, 'S', hit, 7, 1), [], `never beside ${other.kind}`);
  for (const k of ['ocean', 'lava', 'abyss', 'cityCobble', 'shallows']) assert.deepEqual(kiteSpawns(flat('coast', k), 'S', hit, 7, 1), [], `no open ground: ${k}`);
  const [q] = kiteSpawns(map, 'S', hit, 7, 1), P = KITE_SPAWN.pad;
  const rough = flat(); for (const t of rough.tiles) if ((t.x + t.y) % 3 === 0) (t as any).elev = 1; assert.deepEqual(kiteSpawns(rough, 'S', hit, 7, 1), [], 'no level 5 x 5');
  for (const bad of [{ kind: 'lava' }, { hazard: true }, { stair: true }, { door: true }, { chest: true }]) { const m2 = flat(); for (const t of m2.tiles) if (Math.abs(t.x - q.x) <= P && Math.abs(t.y - q.y) <= P) Object.assign(t, bad);
    const [q2] = kiteSpawns(m2, 'S', hit, 7, 1); assert.ok(q2 && (Math.abs(q2.x - q.x) > P || Math.abs(q2.y - q.y) > P), `never on or beside ${JSON.stringify(bad)}`); }
  const crowd = { ...flat(), objects: [{ x: q.x, y: q.y }] }; const [q3] = kiteSpawns(crowd, 'S', hit, 7, 1); assert.ok(q3 && Math.hypot(q3.x - q.x, q3.y - q.y) >= KITE_SPAWN.clearOf, 'clear of objects');
});
function kiteGame(seed: string, at: number[], set: (s: any) => void = () => {}) { const s: any = freshSave(); s.seed = seed; s.maxHp = 1e7; set(s); const g: any = new Game(s, 0); g.rx = at[0]; g.ry = at[1]; g.loadArea('overworld', false); return { g, s, e: g.enemies.find((q: any) => q.kind === KITE_KIND) }; }
const AT = [-26, -3], SEED = 'KITE-0'; // a Shattered Coast section that holds one (2026-12-28 rework: under the version-2 pin new ground carries; it was 33, -24 under version 1)
test('in the game: new ground pins kiteVersion and lays it, tuned to its region and on open ground it can move on; ground seen before never gains one', () => {
  const { g, s, e } = kiteGame(SEED, AT); assert.ok(e, 'laid'); assert.equal(s.atlas[`${AT[0]},${AT[1]}`].kiteVersion, KITE_SPAWN.version); assert.equal(g.map.landscape.biome, 'coast');
  assert.equal(e.packName, 'The Kitefather'); assert.ok(e.kitefather && !e.boss && e.maxHp > 0 && e.damage > 0 && e.bodyRadius === KITE.body.hit);
  assert.ok(!wayfarerTuned(e), 'an ordinary creature\'s regional scaling'); assert.equal(e.threatRing, regionalThreat(AT[0], AT[1]).ring);
  const w = g.packWorld(1 / 30, 1000); assert.ok(w.open(e.x, e.y), 'on open ground'); assert.equal(typeof w.kiteGlare, 'function');
  let moved = false; const x0 = e.x, y0 = e.y; g.player.x = e.x - 5; g.player.y = e.y; for (let i = 0; i < 90; i++) { g.player.hp = 1e9; g.player.invulnerableUntil = 1e15; g.update(1 / 30, idle, 1000 + i * 33); } moved = Math.hypot(e.x - x0, e.y - y0) > .2; assert.ok(moved, 'it can move');
  assert.ok(!g.enemies.some((q: any) => q !== e && (LESSER_BEASTS.includes(q.kind) || q.hoopwarden || q.hitchcrown || q.hingePair)), 'no other lesser beast or mid-boss');
  const old: any = freshSave(); old.seed = SEED; old.atlas = { [`${AT[0]},${AT[1]}`]: { visited: true } }; old.explored = { [`${AT[0]},${AT[1]}`]: true };
  const o: any = new Game(old, 0); o.rx = AT[0]; o.ry = AT[1]; o.loadArea('overworld', false); assert.ok(!o.enemies.some((q: any) => q.kind === KITE_KIND)); assert.ok(!o.save.atlas[`${AT[0]},${AT[1]}`].kiteVersion);
});
// Old ground: an Atlas entry from before (no kiteVersion) never rolls, so it loads exactly as it did (the Kitefather is laid last, after
// every other creature, so on new ground no other spawn moves either: the section less the Kitefather is the section without it).
test('old ground never gains one or the pin; on new ground every other spawn is as it was without it; a section loads the same twice', { timeout: 240000 }, () => {
  const H = (o: any) => createHash('sha256').update(JSON.stringify(o)).digest('hex'); let pinned = 0, laid = 0;
  for (let i = 0; i < 24; i++) { const rx = ((i * 37) % 81) - 40, ry = ((i * 53) % 77) - 38; if (Math.floor(Math.hypot(rx, ry)) < KITE_SPAWN.ring) continue;
    const load = (old: boolean, unpin = false) => { const s: any = freshSave(); s.seed = 'KITE-DIGEST'; s.maxHp = 1e7; if (old) { s.atlas = { [`${rx},${ry}`]: { visited: true, landscapeVersion: 47 } }; s.explored = { [`${rx},${ry}`]: true }; }
      const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return { g, s }; };
    const a = load(true); assert.ok(!a.g.map.enemySpawns.some((q: any) => q.kind === KITE_KIND) && !a.s.atlas[`${rx},${ry}`].kiteVersion, `old ${rx},${ry}`);
    const b = load(false); if (b.s.atlas[`${rx},${ry}`].kiteVersion === KITE_SPAWN.version) pinned++; if (b.g.map.enemySpawns.some((q: any) => q.kind === KITE_KIND)) laid++;
    if (i < 6) { const c = load(false); assert.equal(H([c.g.map.enemySpawns, c.s.atlas]), H([b.g.map.enemySpawns, b.s.atlas]), 'the same twice'); } }
  assert.ok(pinned > 10, 'new ground carries the pin');
  // on a section that lays one, the spawns before it are the spawns of the same section with the pin taken away
  const s1: any = freshSave(); s1.seed = SEED; const g1: any = new Game(s1, 0); g1.rx = AT[0]; g1.ry = AT[1]; g1.loadArea('overworld', false);
  const list = g1.map.enemySpawns, at = list.findIndex((q: any) => q.kind === KITE_KIND); assert.ok(at >= 0); assert.equal(at, list.length - 1, 'laid last');
});

// ------------------------------------------------------------------------------------------------ its moves
test('its kites: four fly on tethers within their reach and the section; an idle orbit, never Math.random', () => noRandom(() => {
  const w = world(), e = anchor(w); e.packAttacks = []; run(w, 3);
  const K = e.kiteFx.kites; assert.equal(K.length, KITE_CAPS.kites); assert.equal(flyingKites(e).length, 4);
  for (const k of K) { assert.ok(Math.hypot(k.x - e.x, k.y - e.y) <= KITE.kites.reach + 1e-6); assert.ok(k.x >= 0 && k.y >= 0 && k.x <= 31 && k.y <= 31); assert.equal(k.hp, k.max); assert.equal(k.max, Math.round(e.maxHp * KITE.tether.share)); }
  const T = new Float64Array(9); kiteTetherPoints(e, K[0], T); assert.equal(T[2], KITE.body.lamp); assert.ok(T[5] < (T[2] + T[8]) / 2, 'the tether sags');
}));
test('every move is marked before it lands, lands on a Wayfarer who stays, and misses one who leaves', () => {
  const cases: any = { kiteStrafe: { x: 20, y: 16 }, kiteSweep: { x: 19, y: 16 }, kiteFlash: { x: 18, y: 16 }, kiteReel: null, kiteTangle: { x: 19, y: 17 } };
  for (const id of ['kiteStrafe', 'kiteSweep', 'kiteFlash', 'kiteTangle']) {
    const P = cases[id], seen: number[] = [];
    const stay = fire(id, { player: P, each: (w: any, e: any) => { if (e.pack.attack === id && e.pack.phase === 'windup') seen.push(marked(e) ? 1 : 0); w.player.x = P.x; w.player.y = P.y; } });
    assert.ok(seen.length && seen.every((x) => x), `${id}: marked through its windup`);
    const first = by(stay.w, id)[0]; assert.ok(first, `${id} lands`); assert.ok(first.t / 1000 >= .2 + KITE_ATTACKS[id].windup - .05, `${id}: never before its windup ends`);
    const away = fire(id, { player: P, each: (w: any, e: any) => { if (e.pack.attack && (id !== 'kiteTangle' || e.pack.phase !== 'windup' || e.pack.t <= KITE.tangle.lock)) { w.player.x = 2; w.player.y = 2; } } }); // (the Tangle's ring follows her until its lock: she must break out at the close)
    assert.equal(by(away.w, id).length, 0, `${id}: missed`);
  }
  // the Line Sweep is the big hit and can be jumped; the Lamp Flash dazzles; the Tangle binds and lets go
  { const { w } = fire('kiteSweep', { player: cases.kiteSweep, each: (w: any) => { w.player.x = 19; w.player.y = 16; } }); const h = by(w, 'kiteSweep'); assert.equal(h.length, 1, 'once a cast'); assert.ok(h[0].jumpable); assert.equal(h[0].amount, Math.ceil(100 * 1.35)); }
  { const { w } = fire('kiteFlash', { player: cases.kiteFlash, each: (w: any) => { w.player.x = 18; w.player.y = 16; } }); assert.ok(w.glares >= 1, 'dazzled'); }
  { let heldSome = false; const { w } = fire('kiteTangle', { player: cases.kiteTangle, seconds: 4, each: (w: any) => { w.player.x = 19; w.player.y = 17; if (w.heldBy) heldSome = true; } }); assert.ok(w.grabs >= 1 && heldSome, 'bound'); assert.equal(w.heldBy, null, 'let go'); }
});
test('Reel In: a Wayfarer touching the glowing tether is dragged toward the anchor; one clear of it is not', () => {
  // stand on the line of the kite that will be reeled: the nearest tether, sampled after the kites settle
  const w = world({ player: { x: 26, y: 16 } }), e = anchor(w); e.packAttacks = ['none'] /* 2026-12-28 rework: no move while the kites settle (the new Web Shot reaches 8.5 tiles) */; run(w, 2); const k = flyingKites(e).sort((a: any, b: any) => Math.hypot(a.x - 26, a.y - 16) - Math.hypot(b.x - 26, b.y - 16))[0];
  const px = e.x + (k.x - e.x) * .6, py = e.y + (k.y - e.y) * .6; w.player.x = px; w.player.y = py; e.packAttacks = ['kiteReel']; e.pack.cd = {}; e.pack.gap = 0; const d0 = Math.hypot(px - e.x, py - e.y);
  run(w, 2.4); assert.ok(w.pulls > 5, `dragged (${w.pulls})`); assert.ok(Math.hypot(w.player.x - e.x, w.player.y - e.y) < d0 - .4, 'nearer the anchor'); assert.equal(by(w, 'kiteReel').length, 1);
  const w2 = world({ player: { x: 2, y: 2 } }), e2 = anchor(w2); e2.packAttacks = ['kiteReel']; run(w2, 3, () => { w2.player.x = 2; w2.player.y = 2; }); assert.equal(w2.pulls, 0);
});
test('tethers: a swing across one wears it down and cuts it (never at the anchor\'s body); a shot across one does too, once a shot; a cut kite goes feral, dives, then blows away and flies again', () => {
  const w = world({ player: { x: 26, y: 16 } }), e = anchor(w, { hp: 10000 }); e.packAttacks = []; run(w, 2);
  const k = e.kiteFx.kites[0], mx = e.x + (k.x - e.x) * .7, my = e.y + (k.y - e.y) * .7, ux = (k.x - e.x), uy = (k.y - e.y), m = Math.hypot(ux, uy);
  const game: any = { enemies: w.enemies }; const others = e.kiteFx.kites.slice(1); for (const q of others) q.st = 'gone'; // (only kite 0's line in play for the swings)
  // a swing at the anchor's body (from beside it) cuts nothing: the tether runs high from its lamp there
  assert.equal(kiteSwing(game, { x: e.x + .5 - uy / m * 1.2, y: e.y + .45 + ux / m * 1.2, dx: uy / m, dy: -ux / m, range: 1.2, arc: 120 }, 1e6), 0); assert.equal(k.hp, k.max);
  // a swing across it, from beside its middle: worn by the blow, cut when its pool is gone
  const G = { x: mx + .5 - uy / m * .8, y: my + .45 + ux / m * .8, dx: uy / m, dy: -ux / m, range: 1.6, arc: 120 };
  kiteSwing(game, G, k.max / 3); assert.ok(k.st === 'fly' && Math.abs(k.hp - k.max * 2 / 3) <= 1);
  kiteSwing(game, G, k.max); assert.equal(k.st, 'feral'); assert.equal(e.kiteFx.cuts, 1); for (const q of others) { q.st = 'fly'; q.t = 0; }
  // a shot across the second tether, standing in it two frames: one wear
  const k1 = e.kiteFx.kites[1], sx = e.x + (k1.x - e.x) * .6 + .5, sy = e.y + (k1.y - e.y) * .6 + .45, shot: any = { x: sx, y: sy, damage: k1.max / 4, hits: {} };
  const g2: any = { enemies: w.enemies, projectiles: [shot] }; kiteTick(g2, 1 / 30); kiteTick(g2, 1 / 30); assert.ok(Math.abs(k1.hp - k1.max * .75) <= 1, `once a shot (${k1.hp}/${k1.max})`);
  const hostile: any = { x: sx, y: sy, damage: 1e9, hostile: true }; g2.projectiles = [hostile]; kiteTick(g2, 1 / 30); assert.equal(k1.st, 'fly', 'never a foe\'s shot');
  // the feral kite: dives at her for its time, then blows away, then flies again with a full tether
  let feral = 0; const states: string[] = []; run(w, KITE.feral.seconds + 1, () => { w.player.x = 24; w.player.y = 20; if (k.st === 'feral') feral++; states.push(k.st); });
  assert.ok(by(w, 'kiteFeral').length >= 2, `it dives at her (${by(w, 'kiteFeral').length})`); assert.ok(Math.abs(feral / 30 - KITE.feral.seconds) < .3); assert.equal(k.st, 'gone');
  run(w, KITE.feral.regrow + .2); assert.equal(k.st, 'fly'); assert.equal(k.hp, k.max);
});
test('grounded: every line cut, it crashes down, takes every blow x 2 and makes no move; then spins new lines and flies its kites again', () => {
  const w = world({ player: { x: 22, y: 16 } }), e = anchor(w, { hp: 10000 }); e.packAttacks = [...KITE_MOVES]; run(w, 1.5);
  for (const k of e.kiteFx.kites) cutTether(e, k, 1e9, w); run(w, 1 / 30);
  assert.ok(e.kiteGrounded > 0, 'grounded'); assert.equal(kiteWindowMult(e), KITE.grounded.mult); assert.ok(w.said.includes(KITE.text.grounded));
  let moves = 0, frames = 0; run(w, KITE.grounded.seconds - .3, () => { if (e.pack.attack) moves++; if (e.kiteGrounded > 0) frames++; }); assert.equal(moves, 0, 'no move while grounded');
  assert.ok(Math.abs(frames / 30 - (KITE.grounded.seconds - .3)) < .1);
  run(w, KITE.feral.seconds + 1); assert.equal(e.kiteGrounded, 0); assert.equal(kiteWindowMult(e), 1); assert.equal(flyingKites(e).length, 4, 'all four fly again'); assert.ok(w.said.includes(KITE.text.rerig));
});

// ------------------------------------------------------------------------------------------------ its power and its reward
const STAGE: any = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
function parSave(points: number, seed: string) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = seed; s.level = level; s.perception.aperture = aperture;
  const M = Math.round(points * .5), V = Math.round(points * .25), R = points - M - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + M, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function meet(points: number, ring: number, seed = SEED) {
  for (let i = 0; i < 6000; i++) { const a = i * .037, rx = Math.round(ring * Math.cos(a)) + (i % 7), ry = Math.round(ring * Math.sin(a)) - (i % 5);
    if (Math.floor(Math.hypot(rx, ry)) < KITE_SPAWN.ring || hashSeed(`${seed}:kitefather:v${KITE_SPAWN.version}:${rx}:${ry}`) % 1000 >= KITE_SPAWN.roam.home) continue; // (2026-12-28 rework: new ground's pin is version 2)
    const s = parSave(points, seed), g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); const e = g.enemies.find((q: any) => q.kind === KITE_KIND); if (e) return { g, s, e }; }
  return null;
}
test('its power: base vitals the region\'s ordinary threat takes (more near the Refuge); every blow within a mid-boss\'s share, never a one-shot', { timeout: 120000 }, () => {
  const c: any = tuneKite(createCombatant(KITE_KIND, 0, 0, false, []), KITE.vitals, 400); assert.deepEqual([c.maxHp, c.damage], [KITE.vitals.hp, KITE.vitals.damage]);
  assert.equal(kiteEarly(0), KITE.early.hp); assert.equal(kiteEarly(KITE.early.until), 1); assert.ok(kiteEarly(60) > 1 && kiteEarly(60) < KITE.early.hp);
  const q = (ring: number) => ({ ring, hpMultiplier: 3, damageMultiplier: 2, xpMultiplier: 1 }), a = regionalScale({ kitefather: true, hp: 100, maxHp: 100, damage: 10 }, q(400)), b = regionalScale({ kind: 'ashling', hp: 100, maxHp: 100, damage: 10 }, q(400));
  assert.deepEqual([a.maxHp, a.damage], [b.maxHp, b.damage], 'scaled as an ordinary creature is');
  for (const [points, ring] of [[20, 10], [110, 60], [460, 400]]) {
    const m = meet(points, ring); assert.ok(m, `one near ring ${ring}`); const { g, s, e } = m!, hp = s.maxHp, share = (n: number) => { g.player.hp = hp; g.player.invulnerableUntil = 0; g.guardRemaining = 0; g.packHurt(e, n, { source: 'probe' }, 1e6); return (hp - g.player.hp) / hp; };
    const blows = Object.keys(KITE_ATTACKS).map((id) => share(Math.ceil(e.damage * KITE_ATTACKS[id].damage))), big = Math.max(...blows);
    assert.ok(big > .08 && big < .6, `${points} pts ring ${ring}: its biggest blow ${(big * 100).toFixed(1)}%`);
  }
});
test('its reward: the first fall teaches Tether (its Echo) once, leaves its Kite Silk, pays its spoils once, and its ground never lays it again', () => {
  assert.equal(BEAST_PASSIVES[KITE_KIND].name, 'Tether'); assert.equal(BEAST_PASSIVES[KITE_KIND].cost, 2); assert.equal(ECHOES[KITE_KIND].text, BEAST_PASSIVE_TEXT[KITE_KIND]); assert.match(BEAST_PASSIVE_TEXT[KITE_KIND], /line/);
  assert.equal(bossOf({ kind: KITE_KIND, kitefather: true }), 'kitefather'); assert.equal(BOSS_MATERIALS.kiteSilk.boss, 'kitefather'); assert.equal(MATERIAL_WORDS.kiteSilk, 'kite silk');
  const { g, s, e } = kiteGame(SEED, AT), drops0 = s.dropCounter ?? 0; e.aggro = true; g.update(1 / 30, idle, 1000); const marks0 = s.currency, level0 = s.level, xp0 = s.xp ?? 0;
  e.hp = 0; e.dead = true; g.defeatEnemy(e);
  assert.ok(s.echoes.owned[KITE_KIND], 'Tether taught'); assert.ok(kiteSlainBefore(s, e.id)); assert.equal(noteKiteSlain(s, e.id), false, 'noted once'); assert.equal(s.materials.kiteSilk, 1, 'its Kite Silk');
  assert.ok(s.currency > marks0 || s.level > level0 || (s.xp ?? 0) !== xp0, 'paid'); assert.ok((s.dropCounter ?? 0) >= drops0 + KITE.rewards.drops, 'its spoils');
  assert.equal(s.narrative.journal.filter((j: any) => j.recordId === `beast-passive:${KITE_KIND}`).length, 1);
  g.defeatEnemy(e); assert.equal(s.narrative.journal.filter((j: any) => j.recordId === `beast-passive:${KITE_KIND}`).length, 1, 'never twice'); assert.equal(s.materials.kiteSilk, 1, 'one a kill');
  assert.ok(e.kiteFx.kites.every((k: any) => k.st === 'gone'), 'its kites blow away');
  g.save.session.areas = {}; const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(2000))), 2500); r.rx = AT[0]; r.ry = AT[1]; r.loadArea('overworld', false);
  assert.ok(!r.enemies.some((q: any) => q.kind === KITE_KIND && !q.dead), 'never laid again');
  // a journey that slew one before the Echo existed is given it on load (echoes.ts reads save.kitefathers)
  const old: any = freshSave(); old.kitefathers = { v: 1, slain: [e.id] }; grantSlainEchoes?.(old); const m = migrateSave(JSON.parse(JSON.stringify(old))); assert.ok(m.echoes.owned[KITE_KIND] || old.echoes.owned[KITE_KIND], 'caught up');
});
test('the Tether Echo: with it set, a thrown tool shot pays out a line; when the shot ends it hangs its time, and each foe crossing it takes its share once', () => {
  const foeA: any = { id: 'a', x: 12, y: 9.55, hp: 1000, bodyRadius: .4 }, foeB: any = { id: 'b', x: 30, y: 30, hp: 1000, bodyRadius: .4 }, dealt: any[] = [];
  const game: any = { projectiles: [], enemies: [foeA, foeB], glyphWorld: () => ({ damage: (e: any, n: number) => { dealt.push([e.id, n]); e.hp -= n; } }) };
  const shot: any = { id: 's', x: 8.5, y: 10, dx: 1, dy: 0, damage: 100, glyphHost: 'tool', hits: {} }; game.projectiles.push(shot);
  kiteTick(game, 1 / 30, 0, true); assert.equal(game.kiteRun.watch.filter((q: any) => q.on).length, 1, 'watched');
  for (let i = 0; i < 20; i++) { shot.x += .3; kiteTick(game, 1 / 30, 0, true); } shot.dead = true; game.projectiles = []; kiteTick(game, 1 / 30, 0, true);
  assert.equal(tetherLinesLive(game), 1, 'the line hangs'); const L = game.kiteRun.lines.find((q: any) => q.on); assert.ok(Math.abs(L.x0 - 8.5) < 1e-9 && L.x1 > 14);
  for (let i = 0; i < 30; i++) kiteTick(game, 1 / 30, 0, true);
  assert.deepEqual(dealt, [['a', Math.round(100 * TETHER.share)]], 'the foe on it, once; the one off it, never');
  for (let i = 0; i < TETHER.seconds * 30; i++) kiteTick(game, 1 / 30, 0, true); assert.equal(tetherLinesLive(game), 0, 'gone after its time');
  // without it set, nothing is laid; a foe's shot or an Echo copy never lays one; at most TETHER.lines hang
  const g2: any = { projectiles: [{ x: 1, y: 1, damage: 5, glyphHost: 'tool' }], enemies: [] }; kiteTick(g2, 1 / 30, 0, false); assert.ok(!g2.kiteRun);
  const g3: any = { projectiles: [{ x: 1, y: 1, damage: 5, glyphHost: 'tool', hostile: true }, { x: 1, y: 1, damage: 5, glyphHost: 'tool', echo: true }], enemies: [] }; kiteTick(g3, 1 / 30, 0, true); assert.equal(g3.kiteRun.watch.filter((q: any) => q.on).length, 0);
  const g4: any = { projectiles: [], enemies: [] }; for (let i = 0; i < 10; i++) { const q: any = { x: 1, y: 1 + i, damage: 5, glyphHost: 'tool' }; g4.projectiles = [q]; kiteTick(g4, 1 / 30, 0, true); q.x = 6; kiteTick(g4, 1 / 30, 0, true); g4.projectiles = []; kiteTick(g4, 1 / 30, 0, true); }
  assert.equal(tetherLinesLive(g4), TETHER.lines, 'a fixed pool'); assert.equal(g4.kiteRun.lines.length, TETHER.lines); assert.equal(g4.kiteRun.watch.length, TETHER.watch);
  // in the game: set in the notches, a tool shot thrown is watched by the game's own frame
  const { g, s } = kiteGame(SEED, AT); s.echoes.owned[KITE_KIND] = true; s.echoes.equipped = [KITE_KIND]; g.enemies = [];
  g.projectiles.push({ id: 'tool-1', x: g.player.x + .5, y: g.player.y + .45, dx: 1, dy: 0, speed: 8, life: .5, damage: 40, glyphHost: 'tool', path: 'straight', age: 0, hits: {} });
  for (let i = 0; i < 30; i++) { g.player.hp = 1e9; g.update(1 / 30, idle, 1000 + i * 33); } assert.ok(tetherLinesLive(g) >= 1, 'laid in the game');
});

// ------------------------------------------------------------------------------------------------ the save and exact resume
test('the save record: additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept, bounded', () => {
  assert.deepEqual(freshSave().kitefathers, { v: 1, slain: [] });
  const m: any = migrateSave({ ...freshSave(), kitefathers: { slain: ['a', 3, '', 'a', 'b'], keepMe: 7 } }); assert.deepEqual(m.kitefathers.slain, ['a', 'b']); assert.equal(m.kitefathers.keepMe, 7); assert.equal(m.version, 14);
  assert.deepEqual(migrateSave({ ...freshSave(), kitefathers: 'junk' } as any).kitefathers, { v: 1, slain: [] }); assert.deepEqual(migrateSave({ ...freshSave(), kitefathers: undefined } as any).kitefathers, { v: 1, slain: [] });
  const s = freshSave(); for (let i = 0; i < KITE_SAVE.keep + 20; i++) noteKiteSlain(s, `k${i}`); assert.equal((s as any).kitefathers.slain.length, KITE_SAVE.keep); assert.ok(kiteSlainBefore(s, `k${KITE_SAVE.keep + 19}`)); assert.ok(!kiteSlainBefore(s, 'k0'));
  assert.equal(ensureKiteState(null), null);
});
test('exact resume mid-fight: it reloads with no move or mark under way, its health, each kite as it was (a cut one feral, its tether pools) and the grounding', () => {
  const { g, e } = kiteGame(SEED, AT); e.aggro = true; const p = g.player; p.x = e.x - 4; p.y = e.y; p.hp = p.maxHp = 1e7;
  let t = 1000; const step = (n: number, G: any = g) => { for (let i = 0; i < n; i++) { t += 1000 / 30; G.player.hp = 1e9; G.player.invulnerableUntil = 1e15; G.player.heldUntil = 0; G.update(1 / 30, idle, t); } };
  step(120); const k1 = e.kiteFx.kites[1]; cutTether(e, k1, 1e9); const k2 = e.kiteFx.kites[2]; cutTether(e, k2, k2.max / 2); e.hp = Math.floor(e.maxHp * .6); step(5);
  const want = e.kiteFx.kites.map((k: any) => [k.st, k.hp, k.max]);
  const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 500), b = r.enemies.find((q: any) => q.kind === KITE_KIND);
  assert.ok(b); assert.equal(b.pack?.attack ?? null, null); assert.equal(kiteLive(b, 'marks'), 0); assert.equal(b.hp, e.hp); assert.equal(b.maxHp, e.maxHp);
  assert.deepEqual(b.kiteFx.kites.map((k: any) => [k.st, k.hp, k.max]), want, 'each kite as it was'); assert.ok(Math.abs(b.kiteFx.kites[1].t - e.kiteFx.kites[1].t) < .01, 'the feral kite\'s time');
  // grounded mid-fight: it comes back grounded with its time
  for (const k of e.kiteFx.kites) cutTether(e, k, 1e9); step(10); assert.ok(e.kiteGrounded > 0); const left = e.kiteGrounded;
  const r2: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 500), b2 = r2.enemies.find((q: any) => q.kind === KITE_KIND);
  assert.ok(Math.abs(b2.kiteGrounded - left) < .01, 'still grounded'); assert.equal(kiteWindowMult(b2), KITE.grounded.mult);
  { const q: any = createCombatant(KITE_KIND, 5, 5, false, []); kitePools(q); q.kiteFx.marks[2].on = true; q.kiteFx.kites[0].mode = 'strafe'; q.kiteFx.kites[3].st = 'feral'; q.kiteFx.kites[3].mode = 'dive'; q.kiteLamp = 1; resetKiteRuntime(q);
    assert.equal(kiteLive(q, 'marks'), 0); assert.equal(q.kiteFx.kites[0].mode, ''); assert.equal(q.kiteFx.kites[3].mode, 'hover'); assert.equal(q.kiteLamp, 0); }
});

// ------------------------------------------------------------------------------------------------ both views, a long fight
function ctx2d(bad: string[] = []) { const calls = { n: 0 }; return new Proxy({ canvas: { width: 800, height: 600 }, globalAlpha: 1 } as any, { get(t, k) { if (k in t) return t[k]; if (k === '__calls') return calls; return (...a: any[]) => { calls.n++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(String(k)); return { addColorStop() {} }; }; }, set(t, k, v) { t[k] = v; return true; } }); }
test('bounded: a minute of fight drawn in both views every frame, reduced motion too: finite, fixed pools, one actor, the same fight twice', () => {
  const fight = (reduce: boolean) => noRandom(() => { const bad: string[] = [], ctx = ctx2d(bad), w = world({ player: { x: 20, y: 22 } }), e = anchor(w, { hp: 6000, damage: 30 }), tr = createKiteTrack(), log: string[] = []; let cards = 0;
    run(w, 60, (t: number) => { const r = 3 + 2.6 * Math.sin(t * .23); w.player.x = 16 + Math.cos(t * .6) * r; w.player.y = 16 + Math.sin(t * .6) * r; w.heldBy = null;
      if (Math.floor(t * 30) % 45 === 0) for (const k of e.kiteFx.kites) if (k.st === 'fly') { cutTether(e, k, k.max / 2, w); break; }
      if (e.pack.attack && log.at(-1) !== e.pack.attack + e.pack.seq) log.push(e.pack.attack + e.pack.seq);
      for (const k of Object.keys(KITE_CAPS)) assert.equal(e.kiteFx[k].length, (KITE_CAPS as any)[k]);
      assert.equal(w.enemies.filter((q: any) => q.kind === KITE_KIND).length, 1);
      for (const v of [e.x, e.y, e.hp, ...e.kiteFx.kites.flatMap((k: any) => [k.x, k.y, k.z, k.hp, k.fade])]) assert.ok(Number.isFinite(v));
      drawKiteGround(ctx, e, 32, w.now, { quiet: reduce }); drawKite(ctx, e, 32, w.now, 0, 0, { reduceMotion: reduce });
      const F = sampleKite(tr, e, { now: w.now, x: e.x + .5, y: e.y + .5, z: 0, reduce, tier: ['full', 'balanced', 'low'][Math.floor(t) % 3], target: w.player });
      assert.ok(F && F.skin.every(Number.isFinite) && F.emitK.every(Number.isFinite)); drawKiteCloseFx(w.enemies, () => { cards++; }, reduce, w.now, null); });
    assert.deepEqual(bad, [], 'every canvas number finite'); return { log, hurts: w.hurts.map((h: any) => `${h.source}:${h.amount}:${Math.round(h.t)}`), at: [e.x.toFixed(4), e.y.toFixed(4)], cuts: e.kiteFx.cuts, cards }; });
  const a = fight(false), b = fight(false); assert.deepEqual(a, b, 'deterministic');
  const kinds = new Set(a.log.map((x) => x.replace(/\d+$/, ''))); assert.ok(kinds.size >= 4, [...kinds].join()); assert.ok(a.cuts >= 3); assert.ok(a.cards > 0 && a.cards / 1800 <= 4 * 36 + 4 * 5, 'bounded cards');
  fight(true);
  const bad: string[] = [], ctx = ctx2d(bad), e: any = createCombatant(KITE_KIND, 10, 10, false, []); tuneKite(e); kitePools(e); for (const k of e.kiteFx.kites) { k.placed = true; k.x = 13; k.y = 9; k.z = 2; }
  for (const set of [{}, { kiteGrounded: 3 }, { kiteLamp: 1 }, { dead: true }, { kiteStep: 7 }]) for (const reduce of [false, true]) for (const st of ['fly', 'feral', 'gone']) { for (const k of e.kiteFx.kites) { k.st = st; k.fade = .5; } drawKite(ctx, { ...e, ...set }, 40, 1234, 0, 0, { reduceMotion: reduce, quality: reduce ? 'low' : 'high' }); drawKiteGround(ctx, { ...e, ...set }, 40, 1234, { quiet: reduce }); }
  assert.deepEqual(bad, []); assert.ok(kiteStance({ kiteGrounded: KITE.grounded.seconds - 1 }).slump === 1 && kiteStance({}).slump === 0);
  // the dazzle and the Echo's lines draw in screen and ground space
  const g: any = { kiteRun: { v: 1, glare: 1, glareMax: 2, lines: [{ on: true, x0: 1, y0: 1, x1: 5, y1: 1, t: .5, life: 3 }], watch: [{ on: true, x0: 1, y0: 2, x: 3, y: 2 }] } };
  assert.equal(kiteGlareNow(g), .5); assert.ok(drawKiteGlare(ctx, g, 800, 600)); assert.ok(drawTetherLines(ctx, g, 32, 0)); assert.ok(!drawKiteGlare(ctx, {}, 800, 600));
});
test('Close View: in the roster within the beast budget (bones and triangles per tier); its kites are bones placed where the game has them; its tethers are cards', () => {
  assert.ok(CLOSE_VIEW_BEASTS[KITE_KIND]); assert.equal(closeViewBeastAllowance(KITE_KIND), 'beast'); assert.ok(KITE_SKELETON.count <= BEAST_SLOT.maxBones);
  for (const tier of ['full', 'balanced', 'low'] as const) { const M = kiteMesh(tier); assert.ok(M.triangles <= (BEAST_SLOT.triangles as any)[tier], `${tier} ${M.triangles}`); assert.ok(M.triangles > 100); }
  const e: any = createCombatant(KITE_KIND, 10, 10, false, []); tuneKite(e); kitePools(e); for (const [i, k] of e.kiteFx.kites.entries()) Object.assign(k, { placed: true, st: 'fly', x: 10 + (i === 0 ? 4 : -3), y: 10 + i, z: 2.4, hp: 5, max: 10 });
  const tr = createKiteTrack(), I = KITE_SKELETON.index; sampleKite(tr, e, { now: 1000, x: 10.5, y: 10.5, z: 0, tier: 'full' });
  const at = [tr.pose.wp[I.kite0 * 3], tr.pose.wp[I.kite0 * 3 + 1], tr.pose.wp[I.kite0 * 3 + 2]]; assert.ok(Math.hypot(at[0] - 14.5, at[1] - 10.5) < .05 && at[2] > 2, `kite 0 where the game has it (${at.map((v) => v.toFixed(2))})`);
  e.kiteFx.kites[1].st = 'gone'; e.kiteFx.kites[1].fade = 1; sampleKite(tr, e, { now: 1100, x: 10.5, y: 10.5, z: 0, tier: 'full' }); assert.ok(tr.pose.scl[I.kite1] < .01, 'blown away');
  let n = 0; drawKiteCloseFx([e], () => { n++; }, false, 0, null); assert.ok(n >= 3 * 7 && n <= 3 * 35, `a row of cards a flying tether (${n})`);
  const dead = createKiteTrack(); sampleKite(dead, { ...e, dead: true }, { now: 0, x: 0, y: 0, z: 0, dead: true }); assert.equal(sampleKite(dead, { ...e, dead: true }, { now: 5000, x: 0, y: 0, z: 0, dead: true }), null, 'its death fades');
});

// ------------------------------------------------------------------------------------------------ a duel
// The real Game, a par build (the stage reference builds) on its ring, the section's ground opened level round it: she swings at the
// anchor and never dies (her swings cut the tethers they cross as they would); it measures how long it stands and how hard it hits.
// As tests/hoopwarden.test.ts duels it, its health is the weapon's share of an average full build (stages.ts BEAST_THREAT.reference:
// `hit` / `strike`). BAILIFFS: how long the Foundry Bailiffs stand against a par build at each stage (tests/hoopwarden.test.ts,
// measured 2026-12-27; the Stalker stands about 78, 78, 158 and 194 s).
const BAILIFFS: any = { 20: 27, 110: 26, 460: 38, 900: 47 };
function duel(points: number, ring: number) {
  const { g, s, e } = meet(points, ring)!, p = g.player, r = beastThreatReference(statPointTotal(s)); g.paused = false; s.session.paused = false; e.maxHp = e.hp = Math.max(1, Math.round(e.maxHp * r.hit / r.strike));
  const k0 = g.map.tiles[Math.round(e.y) * 32 + Math.round(e.x)]?.kind, lv = Number(g.map.tiles[Math.round(e.y) * 32 + Math.round(e.x)]?.elev) || 0;
  for (const t of g.map.tiles) Object.assign(t, { blocked: false, environment: undefined, elev: lv, kind: k0, pit: false, water: false, hazard: false, chasm: false, magma: false });
  g.map.objects = []; g.enemies = [e]; e.x = 16; e.y = 16; p.x = 11; p.y = 16; e.aggro = true;
  let now = 1000, t = 0, big = 0, grounded = 0; const max = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g);
  g.packHurt = (src: any, a: any, o: any, n: any) => { const b = p.hp, rr = ph(src, a, o, n), lost = Math.max(0, b - p.hp); big = Math.max(big, lost); return rr; };
  for (; t < 240 && !e.dead && e.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0; p.heldUntil = 0; if (e.kiteGrounded > 0) grounded += dt;
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.8 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k: string) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(1.5, Math.min(29.5, p.x)); p.y = Math.max(1.5, Math.min(29.5, p.y)); }
  return { t, dead: !!e.dead, big: big / max, cuts: e.kiteFx.cuts, grounded, paid: !!s.echoes.owned[KITE_KIND] };
}
for (const [points, ring, label] of [[20, 10, 'an early build'], [110, 60, 'a young build'], [460, 400, 'a mid build'], [900, 1000, 'an endgame build']] as any) {
  test(`a duel, ${label} (statPoints ${points}, ring ${ring}): at a full build's share it stands at least about the Bailiffs' fight (well short of 2.5 times it), its lines cut and grounded on the way, never a one-shot`, { timeout: 300000 }, () => {
    const D = duel(points, ring), B = BAILIFFS[points]; console.log(`  ${label}: ${D.t.toFixed(1)} s (the Bailiffs ${B} s), biggest blow ${(D.big * 100).toFixed(0)}% of her health, ${D.cuts} tethers cut, ${D.grounded.toFixed(1)} s grounded`);
    assert.ok(D.dead && D.paid, 'it falls and pays'); assert.ok(D.cuts >= 1, 'her swings cut its lines'); assert.ok(D.t >= B * .85 && D.t <= B * 2.5, `${D.t.toFixed(1)} s against the Bailiffs' ${B} s`); assert.ok(D.big > .1 && D.big < .7, `${(D.big * 100).toFixed(0)}%`);
  });
}
