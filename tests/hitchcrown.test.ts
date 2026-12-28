// The Hitchcrown (Tim, 2026-12-27; the third boss of his catalogue): a parasite crown of bone and wet ribbons that rides the creatures of a
// room and leaps from host to host. Its table; where it turns up (new crossings at crossing variety version 3, new keep floors, new ground
// near the Blight Mire; every older crossing and explored ground regenerates as it was); its moves and their marks; what it does to a host;
// the leap and the blow in the air; unhorsed; the Royal Decree and its adds; alone at a quarter; bounds; exact resume; the save record;
// its reward and Usurper paid once; both views; and duels against the stage builds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { arena, beast, run } from './pachy-harness.ts';
import { HITCH, HITCH_KIND, HITCH_ATTACKS, HITCH_MOVES, HITCH_SPAWN, HITCH_KIN, HITCH_CAPS, HITCH_SAVE, hitchSpawns, hitchPools, hitchLive, tuneHitch, hitchEarly, hitchWindowMult, hitchFrame,
  ensureHitchState, noteHitchSlain, hitchSlainBefore, resetHitchRuntime, hitchPoseDefaults, hitchMount, hitchRelease, hitchHostOk, hitchStaggered, hitchLandHit, hitchKeepRoll, hitchRestore } from '../src/hitchcrown.ts';
import { drawHitch, drawHitchGround, hitchStance } from '../src/hitch-render.ts';
import { hitchMesh, createHitchTrack, sampleHitch, HITCH_SKELETON, HITCH_CV, hitchSeatZ } from '../src/close-view-beast-hitch.ts';
import { CLOSE_VIEW_BEASTS, closeViewBeastAllowance } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, neverInPacks, staggerClass } from '../src/monster-pack.ts';
import { LESSER_BEASTS } from '../src/croc-burrow.ts';
import { BEAST_PASSIVES, BEAST_PASSIVE_TEXT, USURPER } from '../src/beast-passives.ts';
import { ECHOES } from '../src/echoes.ts';
import { CROSSING_VARIETY, crossingKin } from '../src/crossing-variety.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, generatePinnedDungeon, footprintOpen } from '../src/game.ts';
import { APERTURE_THRESHOLDS, regionalThreat } from '../src/world.ts';
import { populateDungeonEncounters, footFlood } from '../src/arenas.ts';
import { LETHAL_KINDS } from '../src/landscape.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { hashSeed } from '../src/random.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const noRandom = (fn: () => any) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Hitchcrown'); }; try { return fn(); } finally { Math.random = r; } };
// A headless room (tests/pachy-harness.ts): the crown and ordinary hosts (never bosses), the kit's adds as plain creatures.
function world(o: any = {}) { const w: any = arena({ player: o.player || { x: 20, y: 26 }, dodge: o.dodge }); w.los = () => true;
  w.hitchAdds = (e: any, n: number) => { for (let i = 0; i < n; i++) { const a: any = createCombatant('riftLynx', e.x + 2 + i, e.y + 1, false, []); Object.assign(a, { id: `kit-${e.id}-${e.kitCalls || 0}-${i}`, kitAddOf: e.id, summonedBy: e.id, noRewards: true, aggro: true, hp: 300, maxHp: 300, damage: 10 }); a.packAttacks = [...MONSTER_PACK.riftLynx.attacks]; w.enemies.push(a); } e.kitCalls = (e.kitCalls || 0) + 1; return n; };
  return w; }
function crown(w: any, o: any = {}) { const e: any = beast(w, HITCH_KIND, { id: o.id || 'crown', x: o.x ?? 20, y: o.y ?? 20, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); tuneHitch(e, { hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); e.hp = e.maxHp = o.hp ?? 1e6; e.aggro = true; hitchPools(e); return e; }
function host(w: any, kind: string, x: number, y: number, o: any = {}) { return beast(w, kind, { id: o.id || `${kind}-${x}-${y}`, x, y, hp: o.hp ?? 5000, damage: o.damage ?? 20, extra: { boss: false, ...(o.extra || {}) } }) as any; }
const by = (w: any, id: string) => w.hurts.filter((h: any) => h.source === id);
const marked = (e: any, kind: string) => e.hitchFx.marks.some((m: any) => m.on && m.kind === kind);
const only = (e: any, keep: string[]) => { for (const id of HITCH_MOVES) if (!keep.includes(id)) e.pack.cd[id] = 1e9; };

// ------------------------------------------------------------------------------------------------ the table
test('the table: frozen, the design\'s numbers, an original one-of; build lists know its three modules', () => {
  for (const T of [HITCH, HITCH_SPAWN, HITCH_KIN, HITCH_CAPS, HITCH.ride, HITCH.leap, HITCH.unhorsed, HITCH.decree, HITCH.lone, HITCH.fan]) assert.ok(Object.isFrozen(T));
  const A = HITCH_ATTACKS;
  assert.deepEqual([HITCH.ride.speed, HITCH.ride.damage, HITCH.ride.staggerMult], [1.6, 1.4, 1.5], 'a host: +60% speed, +40% damage; ×1.5 while it is staggered');
  assert.deepEqual([A.hitchLunge.windup, A.hitchLunge.damage], [.6, 1], 'Crowned Lunge'); assert.deepEqual([A.hitchLeap.windup, HITCH.leap.range, HITCH.leap.airMult], [.5, 7, 3], 'Leap');
  assert.deepEqual([A.hitchLash.range, A.hitchLash.windup, A.hitchLash.damage], [[0, 3], .55, .55], 'Rein Lash'); assert.deepEqual([HITCH.unhorsed.seconds, HITCH.unhorsed.mult], [3, 2], 'unhorsed');
  assert.deepEqual([HITCH.decree.at, HITCH.decree.adds, HITCH.decree.cap], [.5, 2, 4], 'Royal Decree'); assert.deepEqual([HITCH.lone.at, HITCH.fan.count, A.hitchFan.damage, HITCH_CAPS.darts], [.25, 5, .45, 5], 'alone, the Tine Fan');
  assert.equal(HITCH.ring, 6);
  for (const id of HITCH_MOVES) assert.equal(ATTACK_MODULES[id], A[id]);
  const P = MONSTER_PACK[HITCH_KIND]; assert.ok(P.unique && P.prototypeOnly && P.noEcho); assert.deepEqual(P.attacks, HITCH_MOVES); assert.ok(neverInPacks(HITCH_KIND), 'never copied into a pack');
  assert.ok(!LESSER_BEASTS.includes(HITCH_KIND), 'the lesser beasts\' list (and every spawner reading it) is unchanged'); assert.equal(staggerClass({ hitchcrown: true }), 'boss');
  assert.doesNotMatch(JSON.stringify([HITCH, HITCH_ATTACKS, P]), /zelda|dark souls|monster hunter|nioh|skyrim|diablo|sauron|ring of power/i);
  const build = readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), pg = readFileSync(new URL('../proving-ground/sw.js', import.meta.url), 'utf8');
  for (const m of ['hitchcrown', 'hitch-render', 'close-view-beast-hitch']) { assert.ok(build.includes(`'${m}'`), m); assert.ok(sw.includes(`./src/${m}.js?v=`), m); assert.ok(pg.includes(`../src/${m}.js?v=`), m); }
});

// ------------------------------------------------------------------------------------------------ where it turns up
const flat = (biome: any = 'swamp', kind = 'bogGround') => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind: kind === 'bogGround' ? 'ash' : kind, elev: 0 })), objects: [] as any[], enemySpawns: [{ id: 'o', kind: 'thunderhorn', x: 2, y: 2 }] as any[], landscape: biome ? { biome } : undefined });
test('the overworld spawner: version-pinned, deterministic, near the Blight Mire at its odds from ring 6, with its hosts, safe level ground, never beside another lesser beast', () => {
  const map = flat(), before = structuredClone(map); let n = 0, total = 0;
  for (let i = 0; i < 6000; i++) { const rx = 10 + (i % 80), ry = -40 + Math.floor(i / 80), L = hitchSpawns(map, 'S', rx, ry, 1); total++;
    if (!L.length) continue; n++; assert.deepEqual(hitchSpawns(map, 'S', rx, ry, 1), L);
    const [q, ...hosts] = L; assert.equal(q.kind, HITCH_KIND); assert.ok(q.hitchcrown && !q.boss && q.id.startsWith(`S:hitchcrown:v1:${rx}:${ry}:`)); assert.equal(hosts.length, HITCH_SPAWN.hosts, 'its hosts with it');
    for (const h of hosts) { assert.equal(h.hitchHostOf, q.id); assert.equal(h.kind, 'thunderhorn', 'of the kinds the section holds'); assert.ok(Math.hypot(h.x - q.x, h.y - q.y) <= HITCH_SPAWN.spread + 1); } }
  assert.deepEqual(map, before, 'the map is left alone');
  assert.ok(Math.abs(n / total - HITCH_SPAWN.perThousand / 1000) < .015, `in its biomes ${(n / total).toFixed(3)}`);
  const hit = (() => { for (let i = 0; ; i++) if (hitchSpawns(map, 'S', 20 + i, 7, 1).length) return 20 + i; })();
  for (const v of [undefined, 0, HITCH_SPAWN.version + 1, 1.5]) assert.deepEqual(hitchSpawns(map, 'S', hit, 7, v), [], `version ${v}: none`); /* 2 (the roam, 2026-12-27) is a version too: tests/boss-roam.test.ts */
  for (const b of HITCH_SPAWN.biomes) assert.ok(hitchSpawns(flat(b), 'S', hit, 7, 1).length, b);
  for (const b of ['desert', 'forest', 'mountains', null]) assert.deepEqual(hitchSpawns(flat(b), 'S', hit, 7, 1), [], `not in ${b}`);
  for (const key of ['settlement', 'hamlet', 'farDomain', 'canopy', 'greatBuilding', 'keep', 'pentagon', 'underwater', 'skyland']) assert.deepEqual(hitchSpawns({ ...map, [key]: true }, 'S', hit, 7, 1), [], key);
  for (let i = 0; i < 400; i++) { const rx = (i % 9) - 4, ry = Math.floor(i / 9) % 9 - 4; if (Math.floor(Math.hypot(rx, ry)) < HITCH.ring) assert.deepEqual(hitchSpawns(map, `S${i}`, rx, ry, 1), [], 'never inside ring 6'); }
  for (const other of [...LESSER_BEASTS.map((kind) => ({ kind })), { kind: 'bruiserSkull', bruiser: true }, { kind: 'lemur', lemurTroupe: 'x' }, { kind: 'hoopwarden', hoopwarden: true }]) assert.deepEqual(hitchSpawns({ ...map, enemySpawns: [{ ...other, x: 2, y: 2 }] }, 'S', hit, 7, 1), [], `never beside ${other.kind}`);
  for (const k of ['toxicWater', 'swampWater', 'lava', 'mireWater']) assert.deepEqual(hitchSpawns(flat('swamp', k), 'S', hit, 7, 1), [], `no safe ground: ${k}`);
  const [q] = hitchSpawns(map, 'S', hit, 7, 1), P = HITCH_SPAWN.pad, lethal = flat(); for (const t of lethal.tiles) if (Math.abs(t.x - q.x) <= P && Math.abs(t.y - q.y) <= P) t.kind = 'toxicWater';
  const [q2] = hitchSpawns(lethal, 'S', hit, 7, 1); assert.ok(q2 && (Math.abs(q2.x - q.x) > P || Math.abs(q2.y - q.y) > P), 'never on or beside lethal ground');
  assert.equal(hitchSpawns({ ...map, enemySpawns: [] }, 'S', hit, 7, 1)[1].kind, HITCH_SPAWN.fallback[hashSeed(`S:hitchcrown:v1:${hit}:7:host:0`) % HITCH_SPAWN.fallback.length], 'a bare section: its fallback hosts');
});
const SEED = 'HITCH-MIRE';
function findSection(seed = SEED) { for (let i = 0; i < 3000; i++) { const rx = 6 + (i % 50), ry = -25 + Math.floor(i / 50); if (hashSeed(`${seed}:hitchcrown:v${HITCH_SPAWN.version}:${rx}:${ry}`) % 1000 >= HITCH_SPAWN.perThousand) continue; /* the version new ground pins (2 since the roam, 2026-12-27: tests/boss-roam.test.ts) */
  const s: any = freshSave(); s.seed = seed; s.maxHp = 1e7; const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); if (g.enemies.some((q: any) => q.kind === HITCH_KIND) && HITCH_SPAWN.biomes.includes(g.map.landscape?.biome) /* its home (version 2 lays it anywhere) */) return [rx, ry]; } return null; }
const AT = findSection()!;
function hitchGame(set: (s: any) => void = () => {}) { const s: any = freshSave(); s.seed = SEED; s.maxHp = 1e7; set(s); const g: any = new Game(s, 0); g.rx = AT[0]; g.ry = AT[1]; g.loadArea('overworld', false); return { g, s, e: g.enemies.find((q: any) => q.kind === HITCH_KIND) }; }
test('in the game: new ground pins hitchVersion and lays it with its hosts, tuned as an ordinary creature of its ring; ground seen before never gains one', () => {
  assert.ok(AT, 'a section of the Blight Mire\'s country holds one');
  const { g, s, e } = hitchGame(); assert.equal(s.atlas[`${AT[0]},${AT[1]}`].hitchVersion, HITCH_SPAWN.version); assert.ok(HITCH_SPAWN.biomes.includes(g.map.landscape.biome));
  assert.equal(e.packName, 'The Hitchcrown'); assert.ok(e.hitchcrown && !e.boss && e.maxHp > 0 && e.damage > 0); assert.equal(e.threatRing, regionalThreat(AT[0], AT[1]).ring, 'the region\'s ordinary scaling');
  const hosts = g.enemies.filter((q: any) => q.hitchHostOf === e.id); assert.equal(hosts.length, HITCH_SPAWN.hosts); for (const h of hosts) assert.equal(h.threatRing, e.threatRing, 'its hosts scaled as every creature here');
  const w = g.packWorld(1 / 30, 1000); for (const q of [e, ...hosts]) assert.ok(w.open(q.x, q.y), 'on open ground');
  g.player.x = e.x + 3; g.player.y = e.y; g.update(1 / 30, idle, 1000); assert.equal(e.hitchState, 'ride', 'riding one of its hosts from its first frame'); assert.ok(hosts.some((h: any) => h.hitchRidden?.by === e.id));
  const old: any = freshSave(); old.seed = SEED; old.atlas = { [`${AT[0]},${AT[1]}`]: { visited: true } }; old.explored = { [`${AT[0]},${AT[1]}`]: true };
  const o: any = new Game(old, 0); o.rx = AT[0]; o.ry = AT[1]; o.loadArea('overworld', false); assert.ok(!o.enemies.some((q: any) => q.kind === HITCH_KIND || q.hitchHostOf)); assert.ok(!o.save.atlas[`${AT[0]},${AT[1]}`].hitchVersion);
});
// Explored ground: byte identity with origin/main 67fee5388 (release 1460), measured offline for this branch: 60 sections loaded as old ground
// (spawns and creatures: ids, places, vitals) digest the same on both, and over 500 fresh sections every spawn but the Hitchcrown's own group
// is the same. Here: old ground never gains it or the pin, and a section loads the same twice.
test('old ground never gains it or the pin; a section loads the same twice', { timeout: 240000 }, () => {
  const H = (o: any) => createHash('sha256').update(JSON.stringify(o)).digest('hex');
  for (let i = 0; i < 16; i++) { const rx = ((i * 37) % 81) - 40, ry = ((i * 53) % 77) - 38; if (Math.floor(Math.hypot(rx, ry)) < HITCH.ring) continue;
    const load = (old: boolean) => { const s: any = freshSave(); s.seed = 'HITCH-DIGEST'; s.maxHp = 1e7; if (old) { s.atlas = { [`${rx},${ry}`]: { visited: true, landscapeVersion: 47 } }; s.explored = { [`${rx},${ry}`]: true }; }
      const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return { g, s }; };
    const a = load(true); assert.ok(!a.g.map.enemySpawns.some((q: any) => q.kind === HITCH_KIND) && !a.s.atlas[`${rx},${ry}`].hitchVersion, `old ${rx},${ry}`);
    if (i < 5) { const b = load(false), c = load(false); assert.equal(H([c.g.map.enemySpawns, c.s.atlas]), H([b.g.map.enemySpawns, b.s.atlas]), 'the same twice'); } }
});

// ------------------------------------------------------------------------------------------------ crossings (variety version 3) and keeps
const crossingId = (seed: string, i: number) => { const rx = (i * 37) % 181 - 90, ry = (i * 53) % 167 - 83; return `dungeon:${seed}:g1:${rx}:${ry}:dungeon-g1-${rx}-${ry}-${1000 + i}`; };
const saveAt = (seed: string, tier: number) => { const s: any = freshSave(); s.seed = seed; s.perception = { ...s.perception, aperture: tier ? APERTURE_THRESHOLDS[tier - 1] : 0 }; return s; };
// Computed on origin/main 67fee5388 (release 1460) with the same loops (tools: the branch's report): 300 crossings pinned at variety
// version 2 laid out and peopled, and 40 of them entered in the Game.
const V2 = { maps: 'ef376a245b0b67e01550d01877c7c3169ad41bcadde8b26c2941e8876a04c834', game: 'a351e4a01d8aea9e4892b47350e0602b00170c4e900df66f489c3b4c7c9a3fb1' };
test('crossing variety version 3: a version 2 crossing regenerates byte for byte (never the Hitchcrown); version 3 adds its own slice after the others\', from ring 6', { timeout: 240000 }, () => {
  const K = CROSSING_VARIETY.kin; assert.equal(CROSSING_VARIETY.version, 3); assert.equal(K.kinds.hitchcrown.from, 3); assert.equal(K.from, 2);
  const v2 = (s: any, id: string) => { s.consequences.dungeons[id] = { crossingVariety: 2, groveAscent: 0, hordeRate: 1, dinoWilds: 0, relayAnnex: 0 }; };
  const maps = createHash('sha256');
  for (let i = 0; i < 300; i++) { const seed = `HV2${i % 7}`, id = crossingId(seed, i), s = saveAt(seed, [1, 3, 6, 13, 21][i % 5]); v2(s, id);
    const m: any = generatePinnedDungeon(s, id); populateDungeonEncounters(m, { monsterPack: true }); assert.notEqual(s.consequences.dungeons[id].kin, 'hitchcrown');
    maps.update(JSON.stringify([m.tiles, m.objects, m.enemySpawns, m.name, m.width])); { const { hinge, hingePlace, wallwright, wallPlace, ...h } = s.consequences.dungeons[id]; void hinge; void hingePlace; void wallwright; void wallPlace; maps.update(JSON.stringify(h)); } /* (2026-12-28: and the Wallwright's pin, wallwright-hooks.ts) */ } // (the Hinge Pair's pin, hinge-pair.ts, added after: these histories carry no generator pin, so the generator takes them as first generated)
  assert.equal(maps.digest('hex'), V2.maps, 'every version 2 crossing as on main');
  const game = createHash('sha256');
  for (let i = 0; i < 40; i++) { const seed = `HV2G${i % 5}`, id = crossingId(seed, i), s = saveAt(seed, 13); v2(s, id); s.session.activeDungeonId = id; const p = id.split(':'); s.session.dungeonReturn = { rx: +p[3], ry: +p[4], x: 16, y: 16 };
    const g: any = new Game(s, 0); g.rx = +p[3]; g.ry = +p[4]; g.loadArea('dungeon'); game.update(JSON.stringify(g.enemies.filter((e: any) => !e.hingePair && !e.wallwright && e.kind !== 'wallworks').map((e: any) => [e.id, e.kind, e.x, e.y, e.maxHp, e.damage, e.speedMultiplier]))); } // (the Hinge Pair laid at load, as above)
  assert.equal(game.digest('hex'), V2.game, 'and entered, every creature as on main');
  // the draw: the Bailiffs' and the Augerjaw's slices are version 2's exactly; the Hitchcrown's comes after, held inside ring 6
  let same = 0, crowns = 0, inside = 0; for (let i = 0; i < 20000; i++) { const seed = `HD${i % 9}`, id = crossingId(seed, i), a = crossingKin(seed, id, 13, 2, 50), b = crossingKin(seed, id, 13, 3, 50), c = crossingKin(seed, id, 13, 3, 5);
    if (b === 'hitchcrown') { crowns++; assert.equal(a, 0); } else { assert.equal(b, a); same++; } if (c === 'hitchcrown') inside++; }
  assert.equal(inside, 0, 'never inside ring 6'); assert.ok(Math.abs(crowns / 20000 - K.kinds.hitchcrown.perThousand / 1000) < .006, `${crowns} in 20000`);
});
test('in a crossing: laid with its hosts on floor the entry reaches, clear of the entry, the guardian and every object; tuned by the crossing; never again once fallen', { timeout: 240000 }, () => {
  let found = 0, fallen = false;
  for (let i = 0; i < 1500 && found < 6; i++) { const seed = `HK${i % 7}`, id = crossingId(seed, i), s = saveAt(seed, 13), m: any = generatePinnedDungeon(s, id), h = s.consequences.dungeons[id];
    if (h.kin !== 'hitchcrown') continue; found++; const kin = m.enemySpawns.filter((q: any) => q.dungeonKin === 'hitchcrown'), [c, ...hosts] = kin, walk = footFlood(m, m.entry), P = CROSSING_VARIETY.kin.place;
    assert.equal(c.kind, HITCH_KIND); assert.equal(hosts.length, HITCH_KIN.hosts); assert.ok(c.id.includes(':hitchcrown:crossing:v3:'));
    for (const q of kin) { const t = m.tiles[q.y * m.width + q.x]; assert.ok(walk[q.y * m.width + q.x] === 1 && !t.blocked && !LETHAL_KINDS.has(t.kind) && !t.doorway, `${q.kind} on reachable floor`); assert.ok(footprintOpen(m, m.width, q.x, q.y), 'its body fits');
      for (const o of m.objects) assert.ok(Math.hypot(q.x - o.x, q.y - o.y) >= P.clearOf, `clear of ${o.kind}`); assert.ok(Math.hypot(q.x - m.entry.x, q.y - m.entry.y) >= P.fromEntry); }
    if (!fallen) { fallen = true; s.session.activeDungeonId = id; const p = id.split(':'); s.session.dungeonReturn = { rx: +p[3], ry: +p[4], x: 16, y: 16 }; const g: any = new Game(s, 0); g.rx = +p[3]; g.ry = +p[4]; g.loadArea('dungeon');
      const e = g.enemies.find((q: any) => q.kind === HITCH_KIND), guard = g.enemies.find((q: any) => q.dungeonRole === 'gateWarden' || q.dungeonRole === 'objectiveGuardian');
      assert.ok(e.dungeonThreatTuningVersion && e.maxHp > 0, 'the crossing\'s own scaling'); if (guard) assert.ok(e.maxHp < guard.maxHp * 3, 'a crossing\'s order of strength');
      assert.ok(!(h.combatClear?.required || []).includes(e.id), 'never among the required guardians');
      e.hp = 0; e.dead = true; g.defeatEnemy(e); assert.equal(generatePinnedDungeon(s, id).enemySpawns.filter((q: any) => q.dungeonKin === 'hitchcrown').length, 0, 'never laid again, nor its hosts'); } }
  assert.ok(found >= 4, `${found} crossings hold it`);
});
test('keeps: a keep floor first generated from now on rolls once (pinned hitchKeep) from ring 6; a floor generated before never gains it', () => {
  let laid = 0, rolled = 0;
  for (let i = 0; i < 160; i++) { const rx = 10 + i, ry = 3, id = `building:KEEP:${rx}:${ry}:keep:3:f${1 + (i % 3)}`, s: any = freshSave(); s.seed = 'KEEP'; const m: any = generatePinnedDungeon(s, id), h = s.consequences.dungeons[id];
    assert.ok(h.hitchKeep === 0 || h.hitchKeep === 1); assert.equal(!!h.hitchKeep, h.hitchKeep === 1 && m.enemySpawns.some((q: any) => q.kind === HITCH_KIND)); if (hitchKeepRoll('KEEP', id, Math.floor(Math.hypot(rx, ry)))) rolled++; if (h.hitchKeep) laid++;
    const old: any = freshSave(); old.seed = 'KEEP'; old.consequences.dungeons[id] = { generatorVersion: 5, discovered: true }; const m2: any = generatePinnedDungeon(old, id); assert.equal(old.consequences.dungeons[id].hitchKeep, undefined); assert.ok(!m2.enemySpawns.some((q: any) => q.kind === HITCH_KIND), 'an old floor: none'); }
  assert.ok(laid >= 6 && laid <= rolled, `${laid} floors of ${rolled} rolled`);
  for (let i = 0; i < 200; i++) assert.equal(hitchKeepRoll('KEEP', `building:KEEP:2:2:keep:3:f${i}`, 2), false, 'never inside ring 6');
});

// ------------------------------------------------------------------------------------------------ riding
test('a host: +60% speed and +40% blow while ridden, its flinches shrugged (a poise break still lands), and all of it given back exactly when let go', () => {
  const w = world(), e = crown(w), h = host(w, 'thunderhorn', 21, 20); h.speedMultiplier = 1.1; h.damage = 25; h.baseDamage = 25; run(w, 1 / 30);
  assert.equal(e.hitchState, 'ride'); assert.equal(e.hitchHost, h.id); assert.ok(Math.abs(h.speedMultiplier - 1.1 * 1.6) < 1e-9); assert.equal(h.damage, 35); assert.equal(h.baseDamage, 35);
  assert.ok(Math.hypot(e.x - h.x, e.y - h.y) < .2, 'seated on its head');
  h.hitStun = .18; run(w, 1 / 30); assert.equal(h.hitStun, 0, 'super-armour: a flinch never lands'); assert.ok(!hitchStaggered(h));
  h.bhv = { ...(h.bhv || {}), stagger: .5 }; assert.ok(hitchStaggered(h)); run(w, 1 / 30); assert.ok(h.bhv.stagger > 0, 'a poise break does');
  assert.equal(hitchWindowMult(e, w.enemies), HITCH.ride.staggerMult, 'its crown takes ×1.5 while it is staggered'); h.bhv.stagger = 0; assert.equal(hitchWindowMult(e, w.enemies), 1);
  hitchRelease(h); assert.equal(h.speedMultiplier, 1.1); assert.equal(h.damage, 25); assert.equal(h.baseDamage, 25); assert.equal(h.hitchRidden, undefined);
  for (const bad of [{ boss: true }, { worldBeast: 'x' }, { flying: true }, { hoopwarden: true }, { ambient: true }, { illusion: true }]) assert.ok(!hitchHostOk({ ...h, ...bad, hitchRidden: undefined }, e, w), JSON.stringify(bad));
  assert.ok(hitchHostOk({ ...h, boss: true, dungeonRole: 'gateWarden', hitchRidden: undefined }, e, w, true), 'a guardian only by decree');
});
test('every move is marked before it lands, lands on a Wayfarer who stays, and misses one who leaves', () => {
  const cases: any = { hitchLunge: { p: { x: 21.6, y: 20 }, ride: true }, hitchLash: { p: { x: 22, y: 20 }, ride: true }, hitchPounce: { p: { x: 23, y: 20 }, ride: false }, hitchFan: { p: { x: 25, y: 20 }, ride: false, lone: true } };
  for (const [id, c] of Object.entries(cases) as any) {
    const go = (stay: boolean) => { const w = world({ player: c.p }), e = crown(w); if (c.ride) host(w, 'thunderhorn', 20, 20, { extra: { speedMultiplier: .0001 } }); else e.hitchSeated = true; if (c.lone) { e.hitchLone = true; e.hitchDecree = true; e.hp = e.maxHp * .2; }
      only(e, [id]); e.pack.gap = 0; const seen: number[] = []; const kind = id === 'hitchLash' ? 'cone' : 'lane';
      run(w, 3, () => { if (e.pack.attack === id && e.pack.phase === 'windup') seen.push(marked(e, kind) ? 1 : 0); if (stay || !(e.pack.attack || hitchLive(e, 'darts'))) { w.player.x = c.p.x; w.player.y = c.p.y; } else { w.player.x = 3; w.player.y = 36; } });
      return { w, seen }; };
    const a = go(true); assert.ok(a.seen.length && a.seen.every(Boolean), `${id}: marked through its windup`); const first = by(a.w, id)[0]; assert.ok(first, `${id} lands`); assert.ok(first.t / 1000 >= HITCH_ATTACKS[id].windup - .05, `${id}: never before its windup ends`);
    assert.equal(by(go(false).w, id).length, 0, `${id}: missed`);
  }
  // the Lunge carries its host (at the host's crowned speed); the Fan throws five darts from a fixed pool
  { const w = world({ player: { x: 24, y: 20 } }), e = crown(w), h = host(w, 'thunderhorn', 20, 20); only(e, ['hitchLunge']); e.pack.gap = 0; let moved = 0, held = 0, x0 = h.x;
    run(w, 2, () => { w.player.x = 24; w.player.y = 20; if (e.pack.attack === 'hitchLunge' && e.pack.phase === 'active') { moved = Math.max(moved, h.x - x0); if (h.hitchHeld === e.id) held++; } }); assert.ok(moved > 2, `the host lunged ${moved.toFixed(1)} tiles`); assert.ok(held > 0, 'the crown drives it'); }
  { const w = world({ player: { x: 25, y: 20 } }), e = crown(w); e.hitchSeated = true; e.hitchLone = true; e.hitchDecree = true; e.hp = e.maxHp * .2; only(e, ['hitchFan']); e.pack.gap = 0; let most = 0;
    run(w, 2, () => { w.player.x = 25; w.player.y = 20; most = Math.max(most, hitchLive(e, 'darts')); }); assert.equal(most, HITCH.fan.count); assert.equal(e.hitchFx.darts.length, HITCH_CAPS.darts); }
});
test('Leap: it springs in an arc to another host within 7 tiles, its landing ring shown; in the air every blow is ×3 and the first knocks it down', () => {
  const w = world({ player: { x: 26, y: 20 } }), e = crown(w), a = host(w, 'thunderhorn', 20, 20, { id: 'a' }), b = host(w, 'thunderhorn', 25, 20, { id: 'b' }); only(e, ['hitchLeap']);
  let ring = false, air = 0, rode: string[] = [];
  run(w, 8, () => { w.player.x = 26; w.player.y = 21; if (e.pack.attack === 'hitchLeap' && e.pack.phase === 'windup') ring ||= marked(e, 'ring'); air = Math.max(air, e.hitchAir); if (e.hitchState === 'ride' && rode.at(-1) !== e.hitchHost) rode.push(e.hitchHost); });
  assert.deepEqual(rode.slice(0, 2), ['a', 'b'], 'from host to host (the one nearer her)'); assert.ok(ring, 'its landing ring shows'); assert.ok(air > HITCH.leap.arc * .8, `an arc ${air.toFixed(2)} tiles high`);
  assert.ok(!a.hitchRidden && b.hitchRidden, 'the old host let go, the new one crowned'); assert.ok(Math.abs(a.speedMultiplier - (MONSTER_PACK.thunderhorn ? a.speedMultiplier : 1)) < 1e-9);
  { const w2 = world(), e2 = crown(w2); host(w2, 'thunderhorn', 20, 20, { id: 'a' }); host(w2, 'thunderhorn', 20 + HITCH.leap.range + 1.5, 20, { id: 'far' }); only(e2, ['hitchLeap']); let leaps = 0;
    run(w2, 12, () => { w2.player.x = 30; w2.player.y = 26; const s2 = e2.pack; if (s2.attack === 'hitchLeap' && s2.phase === 'windup' && s2.t > HITCH_ATTACKS.hitchLeap.windup - .04) { leaps++; const q = w2.enemies.find((o: any) => o.id === s2.data.to); assert.ok(Math.hypot(q.x - e2.x, q.y - e2.y) <= HITCH.leap.range, 'never past its reach'); } }); }
  // caught in the air: ×3, and down it comes, unhorsed
  const w3 = world({ player: { x: 26, y: 21 } }), e3 = crown(w3, { hp: 10000 }); host(w3, 'thunderhorn', 20, 20, { id: 'a' }); host(w3, 'thunderhorn', 25, 20, { id: 'b' }); only(e3, ['hitchLeap']);
  const game: any = { enemies: w3.enemies, message: '', defeatEnemy() {} }; let struck = false;
  run(w3, 6, () => { w3.player.x = 26; w3.player.y = 21; if (!struck && e3.hitchState === 'leap' && e3.pack.phase === 'active') { struck = true; assert.equal(hitchWindowMult(e3, w3.enemies), 3); e3.hp -= 100; assert.equal(hitchLandHit(game, e3, 100), 200, '×3 in all'); assert.equal(e3.hitchState, 'unhorsed', 'knocked down'); assert.equal(e3.hp, 9700); } });
  assert.ok(struck);
});
test('unhorsed: its host falls and for 3 s it scuttles for the next, open (×2); then it leaps; killing hosts never touches its health', () => {
  const w = world({ player: { x: 24, y: 24 } }), e = crown(w, { hp: 5000 }), a = host(w, 'thunderhorn', 20, 20, { id: 'a' }), b = host(w, 'thunderhorn', 26, 20, { id: 'b' }); only(e, ['hitchLeap']); e.hitchFx.leapCd = 99;
  run(w, .2); assert.equal(e.hitchHost, 'a'); a.hp = 0; a.dead = true; const hp0 = e.hp; const st: string[] = []; let d0 = 0, d1 = 0;
  run(w, 3.6, (t: number) => { st.push(e.hitchState); if (t < .05) d0 = Math.hypot(b.x - e.x, b.y - e.y); if (e.hitchState === 'unhorsed') { d1 = Math.hypot(b.x - e.x, b.y - e.y); assert.equal(hitchWindowMult(e, w.enemies), HITCH.unhorsed.mult); } });
  const n = st.filter((x) => x === 'unhorsed').length / 30; assert.ok(Math.abs(n - HITCH.unhorsed.seconds) < .1, `${n.toFixed(2)} s unhorsed`); assert.ok(d1 < d0, 'scuttling toward the next host');
  assert.equal(e.hp, hp0, 'its host\'s fall cost it nothing'); run(w, 3); assert.equal(e.hitchHost, 'b', 'and it rides again');
});
test('Royal Decree at half: it rides the strongest in reach (a guardian or an elite before a bigger plain one) and calls two adds through the kit, never more than four of its own', () => {
  const w = world({ player: { x: 24, y: 24 } }), e = crown(w, { hp: 1000 }); host(w, 'thunderhorn', 20, 20, { id: 'a', hp: 9000 }); host(w, 'riftLynx', 24, 18, { id: 'elite', hp: 3000, extra: { eliteId: 'el' } });
  only(e, ['hitchLeap']); e.hitchFx.leapCd = 99; run(w, .2); assert.equal(e.hitchHost, 'a');
  e.hp = 490; run(w, 2.5); assert.ok(e.hitchDecree); assert.equal(e.hitchHost, 'elite', 'the elite, not the biggest'); assert.equal(w.enemies.filter((q: any) => q.kitAddOf === e.id).length, HITCH.decree.adds, 'two adds');
  assert.ok(w.said.some((t: string) => /Royal Decree/.test(t))); e.hp = 300; run(w, 1); assert.equal(w.enemies.filter((q: any) => q.kitAddOf === e.id).length, HITCH.decree.adds, 'once');
  // a guardian in the room outranks the elite; the cap counts its adds already standing
  const w2 = world(), e2 = crown(w2, { hp: 1000 }); host(w2, 'riftLynx', 21, 20, { id: 'el', extra: { eliteId: 'x' } }); host(w2, 'thunderhorn', 25, 22, { id: 'g', extra: { boss: true, dungeonRole: 'gateWarden' } });
  for (let i = 0; i < 3; i++) { const q = host(w2, 'riftLynx', 30, 30 + i, { id: `old${i}` }); q.kitAddOf = e2.id; q.hp = 0; q.dead = i > 1; } only(e2, ['hitchLeap']); run(w2, .2); e2.hp = 400; run(w2, 2.5);
  assert.equal(e2.hitchHost, 'g', 'the guardian'); assert.ok(w2.enemies.filter((q: any) => q.kitAddOf === e2.id && !q.dead).length <= HITCH.decree.cap, 'within the cap');
});
test('alone at a quarter: with no host in reach it skitters on its own for good, quicker, and gains the Tine Fan; with no host at all it is still a fair fight', () => {
  const w = world({ player: { x: 24, y: 20 } }), e = crown(w, { hp: 1000 }); e.hitchSeated = true; e.hitchDecree = true; e.hp = 240; const used = new Set<string>(); let speed = 0, px = e.x, py = e.y;
  run(w, 20, (t: number) => { w.player.x = 20 + Math.cos(t * .4) * 4; w.player.y = 20 + Math.sin(t * .4) * 4; if (e.pack.attack) used.add(e.pack.attack); else if (e.hitchState === 'skitter') speed = Math.max(speed, Math.hypot(e.x - px, e.y - py) * 30); px = e.x; py = e.y; });
  assert.ok(e.hitchLone, 'alone for good'); assert.ok(used.has('hitchFan'), [...used].join()); assert.ok(!used.has('hitchLunge') && !used.has('hitchLeap')); assert.ok(speed > HITCH.skitter.speed * 1.3, `quicker (${speed.toFixed(2)} t/s)`);
  host(w, 'thunderhorn', 21, 21, { id: 'late' }); run(w, 5); assert.notEqual(e.hitchState, 'ride', 'it never rides again once alone');
  // no host from the start, above a quarter: it fights on foot (lash and pounce), and it lands blows
  const w2 = world({ player: { x: 22, y: 20 } }), e2 = crown(w2, { hp: 1e6 }); e2.hitchSeated = true; const u2 = new Set<string>(); run(w2, 15, () => { w2.player.x = 22; w2.player.y = 21; if (e2.pack.attack) u2.add(e2.pack.attack); });
  assert.ok(u2.has('hitchLash') && u2.has('hitchPounce') && !u2.has('hitchFan'), [...u2].join()); assert.ok(w2.hurts.length >= 3, 'a fight on its own');
});

// ------------------------------------------------------------------------------------------------ bounds, determinism, both views
function ctx2d(bad: string[] = []) { return new Proxy({ canvas: { width: 800, height: 600 }, globalAlpha: 1 } as any, { get(t, k) { if (k in t) return t[k]; return (...a: any[]) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(String(k)); return { addColorStop() {} }; }; }, set(t, k, v) { t[k] = v; return true; } }); }
test('bounded: a minute and a half of fight drawn in both views every frame, reduced motion too: finite, fixed pools, one crown, adds within the cap, at most five darts, the same fight twice', () => {
  const fight = (reduce: boolean) => noRandom(() => { const bad: string[] = [], ctx = ctx2d(bad), w = world({ player: { x: 20, y: 25 } }), e = crown(w, { hp: 9000, damage: 30 }), tr = createHitchTrack(); const log: string[] = [];
    const hosts = [host(w, 'thunderhorn', 21, 20, { id: 'h0', hp: 400 }), host(w, 'riftLynx', 17, 21, { id: 'h1', hp: 400 }), host(w, 'veilSpinner', 23, 23, { id: 'h2', hp: 400 })]; let adds = 0, darts = 0;
    run(w, 90, (t: number) => { const r = 3 + 2 * Math.sin(t * .23); w.player.x = 20 + Math.cos(t * .6) * r; w.player.y = 21 + Math.sin(t * .6) * r;
      if (t > 10 && t < 10.04) hosts[0].hp = 0, hosts[0].dead = true; if (t > 30 && t < 30.04) e.hp = 4400; if (t > 45 && t < 45.04) for (const q of w.enemies) if (q !== e) { q.hp = 0; q.dead = true; } if (t > 50 && t < 50.04) e.hp = 2000;
      assert.equal(w.enemies.filter((q: any) => q.kind === HITCH_KIND).length, 1); adds = Math.max(adds, w.enemies.filter((q: any) => q.kitAddOf === e.id && !q.dead).length); darts = Math.max(darts, hitchLive(e, 'darts'));
      for (const k of Object.keys(HITCH_CAPS)) assert.equal(e.hitchFx[k].length, (HITCH_CAPS as any)[k]);
      if (e.pack.attack && log.at(-1) !== e.pack.attack + e.pack.seq) log.push(e.pack.attack + e.pack.seq);
      for (const v of [e.x, e.y, e.hp, e.hitchAir, e.hitchSeat]) assert.ok(Number.isFinite(v));
      drawHitchGround(ctx, e, 32, w.now, { quiet: reduce }); drawHitch(ctx, e, 32, w.now, 0, 0, { reduceMotion: reduce });
      const F = sampleHitch(tr, e, { now: w.now, x: e.x + .5, y: e.y + .5, z: 0, reduce, tier: ['full', 'balanced', 'low'][Math.floor(t) % 3], target: w.player, seat: e.hitchState === 'ride' ? 1.1 : NaN });
      assert.ok(F && F.skin.every(Number.isFinite) && F.emitK.every(Number.isFinite) && Number.isFinite(F.z)); });
    assert.deepEqual(bad, [], 'every canvas number finite'); return { log, hurts: w.hurts.map((h: any) => `${h.source}:${h.amount}:${Math.round(h.t)}`), at: [e.x.toFixed(4), e.y.toFixed(4)], adds, darts, lone: e.hitchLone }; });
  const a = fight(false), b = fight(false); assert.deepEqual(a, b, 'deterministic'); assert.ok(a.adds <= HITCH.decree.cap && a.darts <= HITCH_CAPS.darts); assert.ok(a.lone, 'alone at the end');
  const kinds = new Set(a.log.map((x) => x.replace(/\d+$/, ''))); for (const id of HITCH_MOVES) assert.ok(kinds.has(id), `${id} in the fight (${[...kinds]})`);
  fight(true);
  // every state in Standard View, reduced motion and not, the Bestiary portrait
  const bad: string[] = [], ctx = ctx2d(bad), e: any = createCombatant(HITCH_KIND, 10, 10, false, []); Object.assign(e, hitchPoseDefaults()); hitchPools(e);
  for (const set of [{}, { hitchState: 'ride', hitchSeat: .9, hitchHostScale: 1.6 }, { hitchState: 'leap', hitchAir: 1.2 }, { hitchState: 'unhorsed' }, { hitchLash: 1 }, { hitchLash: -.5 }, { hitchCrouch: 1 }, { hitchLone: true }, { dead: true }])
    for (const reduce of [false, true]) for (let a2 = 0; a2 < 8; a2++) assert.equal(drawHitch(ctx, { ...e, ...set, hitchFace: { x: Math.cos(a2), y: Math.sin(a2) } }, 40, 1234, 0, 0, { reduceMotion: reduce, effectiveQuality: a2 % 2 ? 'low' : 'full' }), true);
  assert.deepEqual(bad, []); assert.ok(hitchStance({ hitchState: 'ride', hitchSeat: 1, hitchHostScale: 2 }).lift > hitchStance({}).lift, 'it sits on its host\'s head');
});
test('Close View: its small body (seven bones) within the budget; socketed to its host\'s head (a body\'s head bone or the card\'s top); legs alone, the halo riding', () => {
  assert.ok(CLOSE_VIEW_BEASTS[HITCH_KIND]); assert.equal(closeViewBeastAllowance(HITCH_KIND), 'beast'); assert.ok(HITCH_SKELETON.count <= 8 && HITCH_SKELETON.count <= BEAST_SLOT.maxBones);
  for (const tier of ['full', 'balanced', 'low'] as const) { const M = hitchMesh(tier); assert.ok(M.triangles <= (HITCH_CV.triangles as any)[tier] && M.triangles <= (BEAST_SLOT.triangles as any)[tier], `${tier} ${M.triangles}`); assert.ok(M.triangles > 150); }
  const e: any = createCombatant(HITCH_KIND, 10, 10, false, []); Object.assign(e, hitchPoseDefaults()); hitchPools(e); e.hp = 10; const I = HITCH_SKELETON.index;
  const pose = (set: any, env: any = {}) => { const tr = createHitchTrack(), F = sampleHitch(tr, { ...e, ...set }, { now: 1000, x: 10.5, y: 10.5, z: .3, tier: 'full', reduce: true, ...env }); return { tr, F }; };
  const ride = pose({ hitchState: 'ride', hitchSeat: .9 }), body = pose({ hitchState: 'ride', hitchSeat: .9 }, { seat: 2.4 }), alone = pose({ hitchState: 'skitter' });
  assert.ok(Math.abs(ride.F.z - (.3 + .9 * HITCH_CV.cardSeat)) < 1e-9, 'on a card: the standard view\'s seat'); assert.ok(Math.abs(body.F.z - (.3 + 2.4 + HITCH_CV.sit)) < 1e-9, 'on a body: its head bone'); assert.ok(alone.F.z < .5, 'alone: on the ground');
  assert.equal(hitchSeatZ({ hitchState: 'leap', hitchSeat: .5, hitchAir: 1 }, {}), .5 * HITCH_CV.cardSeat + 1, 'a leap\'s lift on top');
  assert.ok(ride.tr.pose.scl[I.halo] > .5 && ride.tr.pose.scl[I.legs] < .01, 'riding: the halo, no legs'); assert.ok(alone.tr.pose.scl[I.legs] === 1 && alone.tr.pose.scl[I.halo] < .01, 'alone: its legs');
  const dead = createHitchTrack(); sampleHitch(dead, { ...e, dead: true }, { now: 0, x: 0, y: 0, z: 0, dead: true }); assert.equal(sampleHitch(dead, { ...e, dead: true }, { now: 5000, x: 0, y: 0, z: 0, dead: true }), null, 'its death fades');
});

// ------------------------------------------------------------------------------------------------ the save, exact resume, the reward
test('the save record: additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept, bounded', () => {
  assert.deepEqual(freshSave().hitchcrowns, { v: 1, slain: [] });
  const m: any = migrateSave({ ...freshSave(), hitchcrowns: { slain: ['a', 3, '', 'a', 'b'], keepMe: 7 } }); assert.deepEqual(m.hitchcrowns.slain, ['a', 'b']); assert.equal(m.hitchcrowns.keepMe, 7); assert.equal(m.version, 14);
  assert.deepEqual(migrateSave({ ...freshSave(), hitchcrowns: 'junk' } as any).hitchcrowns, { v: 1, slain: [] }); assert.deepEqual(migrateSave({ ...freshSave(), hitchcrowns: undefined } as any).hitchcrowns, { v: 1, slain: [] });
  const s = freshSave(); for (let i = 0; i < HITCH_SAVE.keep + 20; i++) noteHitchSlain(s, `h${i}`); assert.equal((s as any).hitchcrowns.slain.length, HITCH_SAVE.keep); assert.ok(hitchSlainBefore(s, `h${HITCH_SAVE.keep + 19}`)); assert.ok(!hitchSlainBefore(s, 'h0'));
  assert.equal(ensureHitchState(null), null);
});
test('exact resume: mid-fight it reloads with no move, leap or dart under way, riding the host it rode (its buffs once, not twice); a host whose crown is gone gets its own back', () => {
  const { g, e } = hitchGame(); const p = g.player; p.x = e.x - 3; p.y = e.y; p.hp = p.maxHp = 1e7; e.aggro = true;
  let t = 1000; for (let i = 0; i < 240; i++) { t += 1000 / 30; p.hp = 1e9; p.invulnerableUntil = 1e15; g.update(1 / 30, idle, t); p.x = e.x - 3; p.y = e.y; }
  // save mid-move if one is under way
  for (let i = 0; i < 120 && !e.pack.attack; i++) { t += 1000 / 30; p.hp = 1e9; g.update(1 / 30, idle, t); }
  const rode = e.hitchState === 'ride' ? e.hitchHost : null, hostBefore = rode ? g.enemies.find((q: any) => q.id === rode) : null, saved = hostBefore ? { s: hostBefore.speedMultiplier, d: hostBefore.damage, r: { ...hostBefore.hitchRidden } } : null;
  const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 500), b = r.enemies.find((q: any) => q.kind === HITCH_KIND);
  assert.ok(b); assert.equal(b.pack?.attack ?? null, null, 'no move resumes'); assert.equal(hitchLive(b, 'darts'), 0); assert.notEqual(b.hitchState, 'leap'); assert.equal(b.hp, e.hp);
  if (rode) { assert.equal(b.hitchState, 'ride'); assert.equal(b.hitchHost, rode); const h = r.enemies.find((q: any) => q.id === rode); assert.equal(h.speedMultiplier, saved!.s); assert.equal(h.damage, saved!.d); assert.deepEqual(h.hitchRidden, saved!.r, 'its own numbers kept to give back'); assert.deepEqual([b.x, b.y], [h.x, h.y]); }
  let t2 = t + 500; for (let i = 0; i < 60; i++) { t2 += 1000 / 30; r.player.hp = 1e9; r.update(1 / 30, idle, t2); } assert.ok(r.enemies.filter((q: any) => q.hitchRidden && !q.dead).length <= 1, 'one host crowned at most');
  // an orphan: its crown gone from the save, the host gets its own speed and blow back on load
  const orphan: any = { id: 'o', kind: 'riftLynx', hp: 10, speedMultiplier: 1.6, damage: 14, hitchRidden: { by: 'gone', speed: 1, damage: 10, baseDamage: null } }, fake: any = { enemies: [orphan] };
  hitchRestore(fake); assert.equal(orphan.speedMultiplier, 1); assert.equal(orphan.damage, 10); assert.equal(orphan.hitchRidden, undefined);
  const q: any = createCombatant(HITCH_KIND, 5, 5, false, []); hitchPools(q); q.hitchFx.darts[2].on = true; Object.assign(q, { hitchState: 'leap', hitchAir: 1.2, hitchHost: null }); resetHitchRuntime(q); assert.equal(q.hitchState, 'skitter'); assert.equal(q.hitchAir, 0); assert.equal(hitchLive(q, 'darts'), 0);
});
test('its reward: the first fall teaches Usurper (its Echo, 2 notches) once and pays its spoils once; its ground never lays it (or its hosts) again; adds pay nothing', () => {
  assert.equal(BEAST_PASSIVES[HITCH_KIND].name, 'Usurper'); assert.equal(BEAST_PASSIVES[HITCH_KIND].cost, 2); assert.equal(ECHOES[HITCH_KIND].text, BEAST_PASSIVE_TEXT[HITCH_KIND]); assert.match(BEAST_PASSIVE_TEXT[HITCH_KIND], /staggered/);
  assert.deepEqual([USURPER.seconds, USURPER.damage, USURPER.speed], [3, .15, .15]);
  const { g, s, e } = hitchGame(), now = 2000; e.aggro = true; const xp0 = s.xp ?? 0, level0 = s.level, marks0 = s.currency;
  e.hp = 0; e.dead = true; g.defeatEnemy(e); assert.ok(s.echoes.owned[HITCH_KIND], 'Usurper taught'); assert.ok(hitchSlainBefore(s, e.id)); assert.equal(noteHitchSlain(s, e.id), false, 'noted once');
  assert.ok(s.currency > marks0 || s.level > level0 || (s.xp ?? 0) !== xp0, 'paid'); assert.equal(s.narrative.journal.filter((j: any) => j.recordId === `beast-passive:${HITCH_KIND}`).length, 1);
  g.defeatEnemy(e); assert.equal(s.narrative.journal.filter((j: any) => j.recordId === `beast-passive:${HITCH_KIND}`).length, 1, 'never twice');
  assert.ok(!g.enemies.some((q: any) => q.hitchRidden), 'its host let go');
  g.save.session.areas = {}; const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(now))), now + 500); r.rx = AT[0]; r.ry = AT[1]; r.loadArea('overworld', false);
  assert.ok(!r.enemies.some((q: any) => (q.kind === HITCH_KIND || q.hitchHostOf) && !q.dead), 'never laid again, nor its hosts');
});
test('Usurper: set, felling a staggered foe gives 3 s of +15% damage and +15% speed; an unstaggered kill gives nothing; it never stacks', () => {
  const { g, s } = hitchGame((s) => { s.echoes.owned[HITCH_KIND] = true; s.echoes.equipped.push(HITCH_KIND); });
  const foe = (st: any) => { const q: any = createCombatant('riftLynx', g.player.x + 1, g.player.y, false, []); Object.assign(q, { id: `u${g.enemies.length}`, hp: 0, maxHp: 50, dead: true, ...st }); g.enemies.push(q); return q; };
  g.lastUpdateNow = 5000; g.defeatEnemy(foe({ hitStun: .1 })); assert.ok(!(g.usurperUntil > 5000), 'a flinch is not a stagger');
  g.defeatEnemy(foe({ bhv: { stagger: .4 } })); assert.equal(g.usurperUntil, 5000 + USURPER.seconds * 1000);
  g.lastUpdateNow = 6000; g.defeatEnemy(foe({ hitStun: .6 })); assert.equal(g.usurperUntil, 6000 + USURPER.seconds * 1000, 'renewed, never stacked');
  // its blow: the window's share more on a hit that lands
  const t: any = createCombatant('riftLynx', 3, 3, false, []); Object.assign(t, { id: 'tgt', hp: 1000, maxHp: 1000 }); g.enemies.push(t); t.hp -= 100; g.landHit(t, 100, 7000); assert.equal(t.hp, 900 - Math.round(100 * USURPER.damage));
  t.hp = 1000; t.hp -= 100; g.landHit(t, 100, 9500); assert.equal(t.hp, 900, 'over after 3 s');
  // and its speed: the walk is quicker in the window
  g.enemies = []; let clock = 20000; const step = { state: { x: 1, y: 0 }, consume: () => false, held: () => false, reset() {} };
  const walk = (until: number) => { g.usurperUntil = until; for (let i = 0; i < 5; i++) { clock += 1000 / 30; g.update(1 / 30, step, clock); } const x0 = g.player.x; for (let i = 0; i < 10; i++) { clock += 1000 / 30; g.update(1 / 30, step, clock); } return Math.abs(g.player.x - x0); };
  const slow = walk(0), fast = walk(1e9); assert.ok(fast > slow * 1.1, `${fast.toFixed(3)} against ${slow.toFixed(3)}`); void s;
});

// ------------------------------------------------------------------------------------------------ duels
// The real Game, a section opened level round it, the crown and two hosts laid as its spawner lays them (createEnemyFromSpawn and the
// region's scaling), and a stage build (tests/unfolder.test.ts STAGE; STRONG a damage build) who swings at the nearest foe and never dies;
// what it measures is how long the crown stands and its (and its hosts') biggest blow as a share of her health.
// Full-build health (Tim, 2026-12-27: "they go down too quickly... at least the level of the Foundry Bailiffs, about the Stalker"): as
// tests/foundry-bailiffs.test.ts duels the Bailiffs and the Stalker, the foes' health is the weapon's share of an average full build
// (stages.ts BEAST_THREAT.reference: `hit` / `strike`), so the swing-only Wayfarer here stands for a full build. BAILIFFS: how long the
// three Bailiffs stand against the average build (the [.5, .25] Focus build) in that duel at each stage, measured 2026-12-27 (statPoints
// 900 at ring 800, where the Bailiffs' duel runs; the Stalker stands about 78, 78, 158 and 194 s).
const fullShare = (s: any) => { const r = beastThreatReference(statPointTotal(s)); return r.hit / r.strike; };
const BAILIFFS: any = { 20: 27, 110: 26, 460: 38, 900: 47 };
const STAGE: any = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
function wayfarer(points: number, [d, v]: number[]) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `HITCH-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * d), V = Math.round(points * v), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function duel(points: number, ring: number, build: number[], max = 200) {
  const s = wayfarer(points, build), g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; const p = g.player; p.x = 10; p.y = 16;
  const id = `D:hitchcrown:v1:${g.rx}:${g.ry}:0`, make = (q: any) => { const c = g.scaleToRegion(g.createEnemyFromSpawn(q)); g.enemies.push(c); return c; };
  const c = make({ id, kind: HITCH_KIND, x: 18, y: 16, hitchcrown: true, boss: false }); ['riftLynx', 'thunderhorn'].forEach((k, i) => make({ id: `${id}:host:${i}`, kind: k, x: 18 + (i ? -2 : 2), y: 16 + (i ? 1 : -1), hitchHostOf: id, traits: [] }));
  const k = fullShare(s); for (const q of g.enemies) { q.aggro = true; q.maxHp = q.hp = Math.max(1, Math.round(q.maxHp * k)); }
  let now = 1000, t = 0, big = 0; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g);
  g.packHurt = (src: any, a: any, o: any, n: any) => { const before = p.hp, res = ph(src, a, o, n); big = Math.max(big, before - p.hp); return res; };
  for (; t < max && !c.dead && c.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0;
    const alive = g.enemies.filter((q: any) => !q.dead && q.hp > 0), tgt = alive.sort((a: any, b: any) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0] || c, dx = tgt.x - p.x, dy = tgt.y - p.y, d = Math.hypot(dx, dy) || 1;
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k: string) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); }
  return { t, dead: c.dead || c.hp <= 0, big: big / maxHp, paid: !!s.echoes.owned[HITCH_KIND] };
}
for (const [points, ring, stage] of [[20, 8, 'early'], [110, 60, 'mid'], [460, 400, 'late'], [900, 1000, 'endgame']] as any) {
  test(`a duel, ${stage} (statPoints ${points}, ring ${ring}): at a full build's share the average build needs at least about the Bailiffs' fight (well short of 2.5 times it), the strong one a little less; its biggest blow a real bite, never a one-shot`, { timeout: 300000 }, () => {
    const S = duel(points, ring, [.7, .3]), A = duel(points, ring, [.5, .25]), B = BAILIFFS[points];
    console.log(`  hitchcrown ${stage} ${points}/${ring}: strong ${S.t.toFixed(1)} s, average ${A.t.toFixed(1)} s (the Bailiffs ${B} s); biggest blow ${(Math.max(S.big, A.big) * 100).toFixed(0)}% of her health`);
    assert.ok(S.dead && A.dead && S.paid, 'it falls and pays'); assert.ok(A.t >= B * .85 && A.t <= B * 2.5, `average ${A.t.toFixed(1)} s against the Bailiffs' ${B} s`); assert.ok(S.t >= 12 && S.t <= A.t * 1.15, `strong ${S.t.toFixed(1)} s`);
    assert.ok(Math.max(S.big, A.big) > .15 && S.big < .7 && A.big < .7, `biggest blow ${(Math.max(S.big, A.big) * 100).toFixed(0)}%`);
  });
}
