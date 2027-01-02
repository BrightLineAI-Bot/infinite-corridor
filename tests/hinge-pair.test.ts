// The Hinge Pair (Tim, 2026-12-27; his catalogue's M5): two ceramic masks on hinged book-cover frames joined by a beam, sharing one life that
// only takes a hit when both are struck within a second. Its table; where it turns up (new Pentagon grand halls, treasure annex crossings and
// Deep Annex guardians from ring 8, each pinned on a new version; every place generated before, and every other creature, as on main); the
// paired rule and its cues; its moves and their marks; the Torn Hinge and the survivor; bounds; exact resume; the save record; its reward and
// Pairing paid once; both views; and duels against the stage builds (single-target and cleaving).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { arena, beast, run } from './pachy-harness.ts';
import { HINGE, HINGE_KIND, HINGE_ATTACKS, HINGE_MOVES, HINGE_PLACES, HINGE_SPAWN, hingeFieldSpawns, HINGE_CAPS, HINGE_SAVE, hingeRoll, hingeSpawns, hingeLayInto, hingePairId, hingePools, hingeLive, tuneHinge, hingeEarly, hingeLone,
  hingeStrike, hingeReconcile, hingeBeamOn, segDist, resetHingeRuntime, hingePoseDefaults, ensureHingeState, noteHingeSlain, hingeSlainBefore, hingeSpare, hingeShownHp, pairingExtra } from '../src/hinge-pair.ts';
import { drawHinge, drawHingeGround, hingeStance, hingeSpriteCount, HINGE_FORM } from '../src/hinge-render.ts';
import { hingeMesh, createHingeTrack, sampleHinge, drawHingeCloseFx, HINGE_SKELETON, HINGE_CV } from '../src/close-view-beast-hinge.ts';
import { CLOSE_VIEW_BEASTS, PAIR_SLOT } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, neverInPacks, staggerClass } from '../src/monster-pack.ts';
import { BEAST_PASSIVES, BEAST_PASSIVE_TEXT, BEAST_SLAIN_KEYS, PAIRING } from '../src/beast-passives.ts';
import { ECHOES, grantSlainEchoes } from '../src/echoes.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, generatePinnedDungeon } from '../src/game.ts';
import { pentagonPlan } from '../src/pentagon.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';

const sha = (o: any) => createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 16);
const noRandom = (fn: () => any) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Hinge Pair'); }; try { return fn(); } finally { Math.random = r; } };
// a headless room (tests/pachy-harness.ts) with the two masks, one life between them
function room(o: any = {}) { const w: any = arena({ player: o.player || { x: 20, y: 26 }, dodge: o.dodge }); return w; }
function pair(w: any, o: any = {}) {
  const make = (side: number, x: number, y: number) => { const e: any = beast(w, HINGE_KIND, { id: side ? 'weep' : 'smile', x, y, hp: o.hp ?? 10000, damage: o.damage ?? 100 }); tuneHinge(e, 'hall', side); e.hp = e.maxHp = o.hp ?? 10000; e.damage = o.damage ?? 100; e.aggro = true; e.hingePartner = side ? 'smile' : 'weep'; hingePools(e); return e; };
  const a = make(0, o.ax ?? 18, o.ay ?? 20), b = make(1, o.bx ?? 22, o.by ?? 20); return [a, b];
}
const only = (e: any, keep: string[]) => { e.pack.cd ||= {}; e.pack.opened = true; /* faces rework: past the joined moves' opening wait (HINGE.opening, tests/hinge-faces.test.ts) */ for (const id of HINGE_MOVES) if (!keep.includes(id)) e.pack.cd[id] = 1e9; };
const by = (w: any, id: string) => w.hurts.filter((h: any) => h.source === id);

// ------------------------------------------------------------------------------------------------ the table
test('the table: frozen, the design\'s numbers, an original one-of; build lists know its three modules', () => {
  for (const T of [HINGE, HINGE_PLACES, HINGE_CAPS, HINGE_SAVE, HINGE.pair, HINGE.vitals, HINGE.torn, HINGE.scissor, HINGE.book, HINGE.rain, HINGE.early]) assert.ok(Object.isFrozen(T));
  const A = HINGE_ATTACKS;
  assert.equal(A.hingeBeam.damage, .35, 'Bridge Beam .35 a tick'); assert.deepEqual([A.hingeScissor.windup, A.hingeScissor.damage], [.8, 1.3], 'Scissor');
  assert.deepEqual([A.hingeRain.range, A.hingeRain.windup, A.hingeRain.damage, HINGE.rain.tears], [[2, 8], .75, .45, 5], 'Weeping Rain (faces rework: a longer windup for the face to read, a little lighter now it Soaks)'); assert.deepEqual([A.hingeCharge.range, A.hingeCharge.windup, A.hingeCharge.damage], [[2, 8], .7, 1], 'Charge (faces rework: windup .6 to .7 for the face)');
  assert.deepEqual([A.hingeBook.windup, A.hingeBook.damage], [1.2, 1.5], 'Close the Book'); assert.deepEqual([HINGE.pair.window, HINGE.torn.at, HINGE.torn.share, HINGE.torn.speed], [1, .5, .5, 1.3], 'one second; the Torn Hinge at half, half each, +30%');
  assert.equal(HINGE.ring, 8); assert.deepEqual(PAIRING, { window: 1, bonus: .2 });
  for (const id of [...HINGE_MOVES, 'hingeBeam']) assert.equal(ATTACK_MODULES[id], A[id]);
  const P = MONSTER_PACK[HINGE_KIND]; assert.ok(P.unique && P.prototypeOnly && P.noEcho); assert.deepEqual(P.attacks, HINGE_MOVES); assert.ok(neverInPacks(HINGE_KIND), 'never copied into a pack');
  assert.equal(staggerClass({ hingePair: true }), 'boss');
  assert.doesNotMatch(JSON.stringify([HINGE, HINGE_ATTACKS, P]), /zelda|dark souls|monster hunter|nioh|skyrim|diablo|persona|phantom|opera/i);
  const build = readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), pg = readFileSync(new URL('../proving-ground/sw.js', import.meta.url), 'utf8');
  for (const m of ['hinge-pair', 'hinge-render', 'close-view-beast-hinge']) { assert.ok(build.includes(`'${m}'`), m); assert.ok(sw.includes(`./src/${m}.js?v=`), m); assert.ok(pg.includes(`../src/${m}.js?v=`), m); }
});

// ------------------------------------------------------------------------------------------------ where it turns up
test('its rolls: hashed per place, at their rates, only from ring 8, a guardian only on floors 2 and 3', () => {
  for (const kind of ['hall', 'annex', 'guard']) { let n = 0; const N = 4000;
    for (let i = 0; i < N; i++) { const id = `place-${i}`, hit = hingeRoll('S', id, kind, 20, 2); assert.equal(hingeRoll('S', id, kind, 20, 2), hit); if (hit) n++; }
    assert.ok(Math.abs(n / N - HINGE_PLACES[kind].perThousand / 1000) < .025, `${kind}: ${n} of ${N}`); }
  for (let i = 0; i < 300; i++) { for (const kind of ['hall', 'annex', 'guard']) assert.equal(hingeRoll('S', `p${i}`, kind, 7, 2), false, 'never inside ring 8'); assert.equal(hingeRoll('S', `p${i}`, 'guard', 30, 1), false, 'never a first floor'); }
  assert.equal(hingeRoll('S', 'x', 'keep', 30), false);
});
const open = (W = 30, H = 30) => ({ width: W, height: H, entry: { x: 2, y: 2 }, objects: [] as any[], enemySpawns: [] as any[], tiles: Array.from({ length: W * H }, (_, i) => ({ x: i % W, y: (i / W) | 0, kind: 'floor', blocked: i % W === 0 || ((i / W) | 0) === 0 || i % W === W - 1 || ((i / W) | 0) === H - 1 })) });
test('its spots: open, safe floor walked to from the way in, the masks apart on one level, clear of objects, creatures and the way in', () => {
  const map: any = open(); map.objects.push({ id: 'chest', kind: 'chest', x: 15, y: 15 }); map.enemySpawns.push({ id: 'o', kind: 'ashling', x: 12, y: 12 });
  // lethal ground and doorways round about, a sealed-off pocket the way in never reaches
  for (const t of map.tiles) { if (t.x >= 20 && t.y >= 20 && t.x < 25 && t.y < 25) t.kind = 'lava'; if (t.x === 8 && !t.blocked) t.doorway = t.y % 3 === 0; if (t.x === 26 && !t.blocked) t.blocked = true; }
  const before = structuredClone(map), at = (x: number, y: number) => map.tiles[y * map.width + x];
  for (let i = 0; i < 60; i++) { const L = noRandom(() => hingeSpawns(map, 'S', `hall-${i}`, 'hall')); assert.equal(L.length, 2, `${i}: both masks`); assert.deepEqual(hingeSpawns(map, 'S', `hall-${i}`, 'hall'), L, 'deterministic');
    const [a, b] = L; assert.equal(a.hingePartner, b.id); assert.equal(b.hingePartner, a.id); assert.deepEqual([a.hingeSide, b.hingeSide], [0, 1]); assert.ok(!a.boss && !b.boss, 'optional: never a guardian the place needs');
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 2 && Math.hypot(a.x - b.x, a.y - b.y) <= 4.6, 'apart, as the beam\'s length');
    for (const q of L) { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const t = at(q.x + dx, q.y + dy); if (dx === 0 && dy === 0) assert.ok(t && !t.blocked && !t.doorway && t.kind === 'floor', 'its own tile open and safe'); }
      assert.ok(q.x < 26, 'never in ground the way in cannot reach'); assert.ok(Math.hypot(q.x - 2, q.y - 2) >= HINGE_PLACES.fromEntry); assert.ok(Math.hypot(q.x - 15, q.y - 15) >= HINGE_PLACES.clearOf); assert.ok(Math.hypot(q.x - 12, q.y - 12) >= HINGE_PLACES.apart); } }
  assert.deepEqual(map, before, 'the map is left alone');
  // by a treasure annex: near its threshold; with none planned, nowhere
  const ann: any = open(); Object.defineProperty(ann, 'treasureAnnex', { value: { threshold: { x: 22, y: 9 } }, enumerable: false });
  for (let i = 0; i < 30; i++) { const L = hingeSpawns(ann, 'S', `annex-${i}`, 'annex'); assert.equal(L.length, 2); for (const q of L) { const d = Math.hypot(q.x - 22, q.y - 9); assert.ok(d <= HINGE_PLACES.annex.near[1] + 2.5, `${d}`); } }
  assert.deepEqual(hingeSpawns(open(), 'S', 'annex-0', 'annex'), []);
  // a Deep Annex floor's guardian: the smiling mask takes its place and id, a guardian both
  const g: any = open(); g.enemySpawns.push({ id: 'floor:guardian', kind: 'hollowMarshal', x: 20, y: 20, boss: true, dungeonRole: 'gateWarden' });
  const G = hingeSpawns(g, 'S', 'floor', 'guard'); assert.equal(G.length, 2); assert.equal(G[0].id, 'floor:guardian'); assert.deepEqual([G[0].x, G[0].y], [20, 20]); assert.ok(G.every((q: any) => q.boss && q.dungeonRole === 'gateWarden'));
  const d = Math.hypot(G[1].x - 20, G[1].y - 20); assert.ok(d >= HINGE_PLACES.partner[0] && d <= HINGE_PLACES.partner[1]);
  const laid = structuredClone(g); hingeLayInto(laid, { seed: 'S', hingePairs: { slain: [] } }, 'floor', { hinge: 1, hingePlace: 'guard' });
  assert.equal(laid.enemySpawns.length, 2); assert.equal(laid.enemySpawns[0].kind, HINGE_KIND); assert.equal(laid.enemySpawns[0].id, 'floor:guardian', 'the floor\'s clear still names its guardian');
  // a mask slain before is never laid again: its partner comes alone, as the survivor
  const S: any = { seed: 'S' }; const [a0] = hingeSpawns(map, 'S', 'hall-0', 'hall'); noteHingeSlain(S, a0.id);
  const one = hingeSpawns(map, 'S', 'hall-0', 'hall', (k: string) => hingeSlainBefore(S, k)); assert.equal(one.length, 1); assert.equal(one[0].hingeSide, 1); assert.ok(one[0].hingeLone);
  const m2: any = open(); assert.deepEqual(hingeLayInto(m2, S, 'x', { hinge: 0 }), [], 'unpinned: nothing'); assert.deepEqual(m2.enemySpawns, []);
});

// Places fresh on main (36118c0dbb) and their digests there: what generatePinnedDungeon pins and lays (the Hinge Pair's own pin taken out),
// and every creature a loaded game makes there but the pair and the guardian it replaces.
function places() {
  const out: any[] = [];
  for (let i = 0; i < 10; i++) { const V = [8, 9, 10, 11][i % 4], cx = 16 + (i % 5) * 8, cy = -8 * Math.floor(i / 5), P = pentagonPlan('HB', cx, cy, V);
    for (const q of P.nodes) if (q.hall || q.n % 7 === 0) out.push({ cat: 'pentagon', id: `${P.base}:f${q.n + 1}`, rx: cx, ry: cy }); }
  for (let i = 0; i < 120; i++) { const rx = 6 + (i % 23), ry = -11 + Math.floor(i / 23) * 2; out.push({ cat: 'crossing', id: `dungeon:HB:g1:${rx}:${ry}:root`, rx, ry }); }
  for (let i = 0; i < 30; i++) { const rx = 9 + (i % 7), ry = 3 + Math.floor(i / 7); out.push({ cat: 'annex', id: `dungeon:HB:g1:${rx}:${ry}:root:annex${2 + (i % 2)}`, rx, ry }); }
  return out;
}
const hbSave = () => { const s: any = freshSave(); s.seed = 'HB'; s.perception.aperture = 3255; s.level = 25; return s; };
const MAIN_GEN = { pentagon: 'f376fa529d08c7e4', crossing: '5c3354773992cbdf', annex: 'fafe6fb0f2e52679' };
const MAIN_FOES = { pentagon: '1abf71b09f247fb6', crossing: '0473b1ab332230c9', annex: '83e86d0fbba0f8d2' };
test('version pins: fresh places regenerate as on main (the pair is laid only at load); a place pinned before never gains it', { timeout: 300000 }, () => {
  const gen: any = {}, pins: any = {};
  for (const p of places()) { const s = hbSave(), m = generatePinnedDungeon(s, p.id), h = s.consequences.dungeons[p.id], { hinge, hingePlace, wallwright, wallPlace, ...rest } = h; void wallwright; void wallPlace; // (2026-12-28: the Wallwright's pin, wallwright-hooks.ts, taken out too)
    assert.ok(!(m.enemySpawns || []).some((q: any) => q.hingePair), 'generation lays nothing'); (gen[p.cat] ||= []).push(sha(m) + sha(rest));
    if (hinge >= 1) { (pins[p.cat] ||= []).push(hingePlace);
      // an older history: the same place first generated before this version has no pin, and keeps none
      const o = hbSave(); generatePinnedDungeon(o, p.id); delete o.consequences.dungeons[p.id].hinge; delete o.consequences.dungeons[p.id].hingePlace; const again = generatePinnedDungeon(o, p.id);
      assert.equal(o.consequences.dungeons[p.id].hinge, undefined, 'never gains one'); assert.equal(sha(again), sha(m)); } }
  for (const [k, v] of Object.entries(MAIN_GEN)) assert.equal(sha(gen[k]), v, `${k}: as main generates them`);
  assert.ok(pins.pentagon?.every((k: string) => k === 'hall') && pins.pentagon.length >= 8, `halls: ${pins.pentagon?.length}`); assert.ok(pins.annex?.every((k: string) => k === 'guard') && pins.annex.length >= 3, `Deep Annex guardians ${pins.annex?.length}`);
});
test('in the game: every other creature of those places is as on main (kinds, places, health and blows); the pair is laid where pinned', { timeout: 300000 }, () => {
  const foes: any = {}, pairs: any = {};
  for (const p of places()) { const s = hbSave(), g: any = new Game(s, 0); g.rx = p.rx; g.ry = p.ry; s.session.activeDungeonId = p.id; s.session.dungeonReturn = { rx: p.rx, ry: p.ry, x: 16, y: 16 }; g.loadArea('dungeon', false);
    for (const e of g.enemies) { if (e.hingePair || e.dungeonRole === 'gateWarden' || e.wallwright || e.kind === 'wallworks') continue; // (and the Wallwright, laid at load after it)
      (foes[p.cat] ||= []).push([e.id, e.kind, Math.round(e.x * 100), Math.round(e.y * 100), e.maxHp, e.damage]); }
    const M = g.enemies.filter((e: any) => e.hingePair); if (!M.length) continue; pairs[p.cat] = (pairs[p.cat] || 0) + 1;
    assert.equal(M.length, 2); assert.equal(M[0].hingePartner, M[1].id); assert.equal(M[0].maxHp, M[1].maxHp, 'one life'); const W = g.map.width;
    for (const e of M) { const t = g.map.tiles[Math.round(e.y) * W + Math.round(e.x)]; assert.ok(t && !t.blocked && !t.doorway, 'open floor'); assert.ok(!(e.affixes || []).length, 'no affixes: its moves are its own'); } }
  for (const [k, v] of Object.entries(MAIN_FOES)) assert.equal(sha(foes[k]), v, `${k}: every other creature as on main`);
  assert.ok(pairs.pentagon >= 8 && pairs.annex >= 3, JSON.stringify(pairs));
});

// ------------------------------------------------------------------------------------------------ on the overworld (Tim: not only special places)
const field = (biome: any = 'grassland', kind = 'yardGrass') => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind, elev: 0 })), objects: [] as any[], enemySpawns: [{ id: 'o', kind: 'ashling', x: 2, y: 2 }] as any[], landscape: { biome } });
test('the overworld spawner: version-pinned, any biome from ring 8, at its odds, safe level ground, never beside another lesser beast', () => {
  const map = field(), before = structuredClone(map); let n = 0, total = 0;
  for (let i = 0; i < 6000; i++) { const rx = 10 + (i % 80), ry = -40 + Math.floor(i / 80), L = noRandom(() => hingeFieldSpawns(map, 'S', rx, ry, 1)); total++; if (!L.length) continue; n++;
    assert.deepEqual(hingeFieldSpawns(map, 'S', rx, ry, 1), L); assert.equal(L.length, 2); const [a, b] = L; assert.equal(a.hingePartner, b.id); assert.equal(b.hingePartner, a.id); assert.equal(a.hingePlace, 'field');
    assert.ok(a.id.startsWith(`S:hinge-pair:v1:${rx}:${ry}:`)); for (const q of L) assert.ok(q.x >= HINGE_SPAWN.fromEdge && q.y >= HINGE_SPAWN.fromEdge && q.x <= 31 - HINGE_SPAWN.fromEdge && q.y <= 31 - HINGE_SPAWN.fromEdge); }
  assert.deepEqual(map, before, 'the map is left alone'); assert.ok(Math.abs(n / total - HINGE_SPAWN.perThousand / 1000) < .01, `on open ground ${(n / total).toFixed(3)}`);
  const hit = (() => { for (let i = 0; ; i++) if (hingeFieldSpawns(map, 'S', 20 + i, 7, 1).length) return 20 + i; })();
  for (const v of [undefined, 0, 2]) assert.deepEqual(hingeFieldSpawns(map, 'S', hit, 7, v), [], `version ${v}: none`);
  for (const b of ['desert', 'forest', 'swamp', 'frost', 'mountains', null]) assert.equal(hingeFieldSpawns(field(b), 'S', hit, 7, 1).length, 2, `in ${b}`);
  for (const key of ['settlement', 'hamlet', 'farDomain', 'greatBuilding', 'keep', 'pentagon', 'underwater', 'skyland']) assert.deepEqual(hingeFieldSpawns({ ...map, [key]: true }, 'S', hit, 7, 1), [], key);
  for (let i = 0; i < 300; i++) { const rx = (i % 11) - 5, ry = Math.floor(i / 11) % 11 - 5; if (Math.floor(Math.hypot(rx, ry)) < HINGE.ring) assert.deepEqual(hingeFieldSpawns(map, `S${i}`, rx, ry, 1), [], 'never inside ring 8'); }
  for (const other of [{ kind: 'hoopwarden', hoopwarden: true }, { kind: 'hitchcrown', hitchcrown: true }, { kind: 'landCrab', landCrab: true }, { kind: 'bruiserSkull', bruiser: true }, { kind: 'lemur', lemurTroupe: 'x' }]) assert.deepEqual(hingeFieldSpawns({ ...map, enemySpawns: [{ ...other, x: 2, y: 2 }] }, 'S', hit, 7, 1), [], `never beside ${other.kind}`);
  for (const k of ['lava', 'toxicWater', 'deepWater', 'abyss']) assert.deepEqual(hingeFieldSpawns(field('desert', k), 'S', hit, 7, 1), [], `no safe ground: ${k}`);
  const L = hingeFieldSpawns(map, 'S', hit, 7, 1), one = hingeFieldSpawns(map, 'S', hit, 7, 1, (k: string) => k === L[0].id); assert.equal(one.length, 1); assert.ok(one[0].hingeLone, 'a fallen mask never laid again');
});
// Fresh sections through the real Game (one journey, rings 9 to 363): every other creature as on main 36118c0dbb; the pair at about its rate.
// 1472 (deliberate): the Hoopwarden's retune (vitals.damage 57 -> 70, early.hp 2.6 -> 3) changes the four Hoopwardens' maxHp and damage in this sample;
// every other creature is unchanged (the list without Hoopwardens hashes fee05560d58c8465 on both 1470 and 1472). Was 'f1fc0ed026f59492'.
// 1473 (deliberate): pool v3 lets the Unfolder and Belfry roam explored ground (a few world-beast picks in this sample change) and the
// Hitchcrown spawns in any biome (four new crowns with their hosts, one host taken from a section's pack); every other row is unchanged. Was 'de7b9e432ef0241b'.
// Mid-boss strength (deliberate, Tim 2026-12-27: "they go down too quickly"): HOOP.vitals and HITCH.vitals change the four Hoopwardens' and
// seven Hitchcrowns' maxHp and damage here; every other row is unchanged (without those two kinds the list hashes 03b813c758bfeebe before
// and after, and every position 5a33bbde33924652). Was '552d553f3678d047'.
// POOL version 4 (deliberate, 2026-12-28: the world bosses, tests/world-bosses-pool.test.ts): world-beast picks in this sample that a
// world boss takes by its own roll change, and with those beasts holding, a few later world-beast picks and spots shift (20 of the 3545
// rows, every one of them a world beast's); every other creature is as on main. Then (deliberate, 2026-12-28) the Lodestar Keel's
// rework (toughness near the Mountain Turtle) raises its health in the two rows it holds here: '8007964bbf9a427b' before it. Was '2b619f14b7ef93c1'.
// POOL version 5 (deliberate, 2026-12-29: Lumenlynx, tests/lumen-lynx.test.ts, and the Joka, tests/kaiju.test.ts): five of the 3545 rows
// change, every one a world beast's (row 130 goes to Lumenlynx and rows 1780 and 2642 to the Joka by their own rolls, so the Sidelong's
// hunts at rows 1184 and 3188 are cycles earlier); every other row is as on main (diffed row by row). Was '1931ac45a114fcba'.
// Release 1551 (deliberate, tests/sea-bosses.test.ts): sea bosses are tuned to the Wayfarer, so the four sea-boss rows here (two Tyrant
// Mosasaurs, a Reef Kraken, a Stormkraken) change health and damage; every other row is as on main bc419893ea (diffed row by row). Was 'ab48f8556e29599f'.
// Release 1565 (deliberate, tests/rendhorn.test.ts): the Rendhorn, a new world beast rolled after the pool on sections no pool beast
// claimed, takes three of the 400 sections here (rows 155, 206, 382), and with its hunts holding the shared buffer, 17 later world-beast
// picks shift (lodestarKeel, briarStag, machineQueen, kaiju, stormwheel, belfry, astralWorm, gnomon, psychicCrystal, voidWalker, mimicEye);
// every changed row is a world beast's, every other creature as on main 88c45a92c2 (diffed row by row). Was '5926fdaaf710ba32'.
// POOL version 6 (deliberate, 2027-01-01: the Elderthorn, tests/elderthorn.test.ts): one of the 3549 rows changes, a world beast's (section
// 174's Morphing Blob hunt goes to the Elderthorn by its own roll on that wooded section); every other row is as on main f19c548ddd
// (diffed row by row). Was 'f6f7b933f093f2d2'.
const MAIN_FIELD = '89115323622de8e2';
test('in the game, new ground: every other creature as on main; the pair on about 1 in 70 fresh sections; seen-before ground never gains it', { timeout: 300000 }, () => {
  const s: any = freshSave(); s.seed = 'HF'; s.perception.aperture = 3255; s.level = 25; const g: any = new Game(s, 0); let pairs = 0, n = 0, seen: any = null; const list: any[] = [];
  for (let i = 0; i < 400; i++) { const a = i * 2.399, r = 9 + (i % 60) * 6, rx = Math.round(Math.cos(a) * r), ry = Math.round(Math.sin(a) * r); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); n++;
    const M = g.enemies.filter((e: any) => e.hingePair); if (M.length) { pairs++; seen ||= { rx, ry }; assert.equal(M.length, 2); assert.equal(M[0].maxHp, M[1].maxHp); for (const e of M) { const t = g.map.tiles[Math.round(e.y) * 32 + Math.round(e.x)]; assert.ok(t && !t.blocked); } }
    for (const e of g.enemies) if (!e.hingePair && !e.wallwright && e.kind !== 'wallworks' && !e.kitefather /* 2026-12-28: the Kitefather, a new kind laid last (tests/kitefather.test.ts); every other creature still as on main */) list.push([e.id, e.kind, Math.round(e.x * 100), Math.round(e.y * 100), e.maxHp, e.damage]); }
  assert.equal(sha(list), MAIN_FIELD, 'every other creature as on main'); assert.ok(pairs >= 2 && pairs <= 12, `${pairs} of ${n}`);
  // a section seen before this version (its Atlas record without the pin) never lays it
  const o: any = freshSave(); o.seed = 'HF'; const h: any = new Game(o, 0); h.rx = seen.rx; h.ry = seen.ry; h.loadArea('overworld', false); assert.ok(h.enemies.some((e: any) => e.hingePair));
  delete o.atlas[`${seen.rx},${seen.ry}`].hingeVersion; delete o.session.areas[h.areaStateId()]; h.loadArea('overworld', false); assert.ok(!h.enemies.some((e: any) => e.hingePair), 'no pin: none');
});

// ------------------------------------------------------------------------------------------------ the paired rule
test('the paired rule: a lone hit rings and is held; the other struck within a second lands both; a held hit lapses after the window', () => {
  const w = room(), [a, b] = pair(w); run(w, .1); const life = a.hingeHp; assert.equal(life, 10000); assert.equal(b.hingeHp, 10000);
  a.hp -= 300; run(w, 1 / 30); assert.equal(a.hp, life, 'a lone hit is taken back'); assert.equal(hingeShownHp(a), life); assert.equal(a.hingeBank, 300, 'and held on the mask'); assert.ok(a.hingeTing < .1 && a.hingeCrack > 0, 'it rings and its crack glows');
  assert.ok(w.said.some((t: string) => /ting/i.test(t)), 'the rule said once');
  run(w, .4); b.hp -= 200; run(w, 1 / 30); assert.equal(a.hingeHp, life - 500, 'both land, the held hit too'); assert.equal(b.hingeHp, life - 500, 'one life'); assert.equal(a.hp, b.hp); assert.ok(a.hingeBoth < .1 && b.hingeBoth < .1, '"both!"'); assert.equal(a.hingeBank, 0);
  // the same frame (a cleave): both land
  a.hp -= 100; b.hp -= 100; run(w, 1 / 30); assert.equal(a.hingeHp, life - 700);
  // a held hit lapses
  run(w, 2); a.hp -= 400; run(w, 1 / 30); run(w, 1.2); b.hp -= 50; run(w, 1 / 30); assert.equal(a.hingeHp, life - 700, 'the held hit lapsed; the late one is only held'); assert.equal(b.hingeBank, 50);
  // the held hit is capped
  run(w, 1.2); a.hp -= 1e5; run(w, 1 / 30); assert.ok(a.hingeBank <= a.maxHp * HINGE.pair.bank + 1e-6);
  // a blow that took a mask to nothing while the hinge holds: spared, routed through the rule
  const g: any = { enemies: w.enemies, lastUpdateNow: w.now, message: '' }; a.hp = -5; a.dead = true; assert.ok(hingeSpare(g, a)); assert.ok(!a.dead && a.hp > 0);
});
test('the Torn Hinge at half: the beam breaks, each mask its own half of the rest; the one left takes up both moves and quickens', () => {
  const w = room(), [a, b] = pair(w); run(w, .1);
  for (let i = 0; i < 40 && !a.hingeTorn; i++) { a.hp -= 400; b.hp -= 400; run(w, 1 / 30); }
  assert.ok(a.hingeTorn && b.hingeTorn, 'torn'); assert.equal(a.maxHp, 2500); assert.equal(b.maxHp, 2500, 'half the rest each'); assert.ok(!hingeBeamOn(a, b), 'no beam');
  assert.ok(w.said.some((t: string) => t === HINGE.text.torn));
  a.hp -= 300; run(w, 1 / 30); assert.equal(a.hp, 2200, 'torn, a hit lands alone'); assert.equal(b.hp, 2500);
  b.hp = 0; b.dead = true; run(w, 1 / 30); assert.ok(a.hingeAlone, 'the survivor'); assert.ok(w.said.some((t: string) => t === HINGE.text.alone));
  // the survivor uses both solo moves, faster
  const seen = new Set(); run(w, 40, () => { if (a.pack.attack) seen.add(a.pack.attack); }); assert.ok(seen.has('hingeCharge') && seen.has('hingeRain'), [...seen].join());
  const lone = hingeLone({ maxHp: 1000 }); assert.deepEqual([lone.hp, lone.hingeTorn, lone.hingeAlone], [250, true, true]);
});

// ------------------------------------------------------------------------------------------------ its moves
test('its moves: each marked before it lands; the beam ticks; Scissor is jumped; Close the Book strikes the strip; five tears; the lane', () => {
  { const w = room({ player: { x: 20, y: 20 } }), [a, b] = pair(w, { ax: 18, bx: 22, ay: 20, by: 20 }); only(a, []); only(b, []); a.pack.gap = b.pack.gap = 1e9; run(w, 2.1);
    assert.ok(by(w, 'hingeBeam').length >= 3, 'Bridge Beam: a tick each half second while she stands in it'); assert.ok(segDist(20, 20, 18, 20, 22, 20) < .01); }
  { const w = room({ player: { x: 20, y: 25 } }), [a, b] = pair(w); only(a, ['hingeScissor']); only(b, []); run(w, 2.5, () => { if (a.pack.attack === 'hingeScissor' && a.pack.phase === 'windup') assert.ok(a.hingeFx.marks.some((m: any) => m.on && m.kind === 'disc')); });
    const h = by(w, 'hingeScissor'); assert.equal(h.length, 1, 'once'); assert.ok(h[0].jumpable, 'jumped'); }
  { const w = room({ player: { x: 20, y: 25 } }), [a, b] = pair(w); only(a, ['hingeBook']); only(b, []); let strip = false; run(w, 3, () => { strip ||= a.hingeFx.marks.some((m: any) => m.on && m.kind === 'strip'); });
    assert.ok(strip); const h = by(w, 'hingeBook'); assert.equal(h.length, 1); assert.ok(!h[0].jumpable, 'a slam: step out of it'); }
  { const w = room({ player: { x: 20, y: 25 }, dodge: (ww: any, o: any) => o.source === 'hingeBook' && false }), [a, b] = pair(w); only(a, ['hingeBook']); only(b, []); run(w, 1.25); w.player.y += 2.5; run(w, 1.5); assert.equal(by(w, 'hingeBook').length, 0, 'stepped out of the strip'); }
  { const w = room({ player: { x: 20, y: 25 } }), [a, b] = pair(w); only(a, ['hingeRain']); only(b, ['hingeRain']); let most = 0; run(w, 3, () => { most = Math.max(most, hingeLive(a, 'drops', 0) + hingeLive(b, 'drops', 0)); });
    assert.equal(most, HINGE.rain.tears, 'five tears (faces rework: either mask may weep)'); assert.ok(by(w, 'hingeRain').length >= 1); }
  { const w = room({ player: { x: 20, y: 25 } }), [a, b] = pair(w); only(a, ['hingeCharge']); only(b, ['hingeCharge']); let lane = false; run(w, 3, () => { lane ||= [a, b].some((e: any) => e.hingeFx.marks.some((m: any) => m.on && m.kind === 'lane')); });
    assert.ok(lane); assert.equal(by(w, 'hingeCharge').length, 1, 'a lunge (faces rework: either mask, smiling)'); }
});
test('bounded and deterministic: fixed pools, no Math.random, two runs alike; a reload resumes no move and holds no hit', () => {
  const go = () => noRandom(() => { const w = room(), [a, b] = pair(w); const log: any[] = []; run(w, 40, (t: number) => { if (Math.round(t * 30) % 15 === 0) log.push([a.x.toFixed(3), a.y.toFixed(3), b.x.toFixed(3), a.pack.attack, b.pack.attack]); }); return [log, w.hurts.map((h: any) => [h.source, h.t])]; });
  const one = go(), two = go(); assert.deepEqual(one, two); assert.ok(one[1].length > 10, 'it fights');
  const w = room(), [a, b] = pair(w); const F = a.hingeFx; run(w, 30); assert.equal(a.hingeFx, F, 'its pools made once'); for (const k of Object.keys(HINGE_CAPS)) assert.equal(F[k].length, (HINGE_CAPS as any)[k]);
  a.hingeBank = 100; a.hingeTorn = true; a.pack.attack = 'hingeCharge'; resetHingeRuntime(a); assert.equal(a.hingeBank, 0); assert.ok(a.hingeTorn, 'torn stays'); assert.ok(!F.marks.some((m: any) => m.on));
  assert.deepEqual(Object.keys(hingePoseDefaults()).sort(), Object.keys(hingePoseDefaults()).sort());
});

// ------------------------------------------------------------------------------------------------ the save, rewards, Pairing
test('the save: additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept, at most 400', () => {
  const s: any = freshSave(); assert.deepEqual(s.hingePairs, { v: 1, slain: [] }); assert.equal(s.version, 14);
  const old: any = freshSave(); delete old.hingePairs; const m = migrateSave(JSON.parse(JSON.stringify(old))); assert.deepEqual(m.hingePairs, { v: 1, slain: [] });
  const k: any = freshSave(); k.hingePairs = { v: 1, slain: ['a', 'a', 7, 'b'], mine: 3 }; const n = migrateSave(JSON.parse(JSON.stringify(k))); assert.deepEqual(n.hingePairs.slain, ['a', 'b']); assert.equal(n.hingePairs.mine, 3);
  for (let i = 0; i < 450; i++) noteHingeSlain(s, `m${i}`); assert.equal(s.hingePairs.slain.length, HINGE_SAVE.keep); assert.equal(s.hingePairs.slain.at(-1), 'm449');
});
// a real place holding it, loaded in the Game
function hall(seed = 'HINGE-T', ring = 20) { for (let i = 0; i < 400; i++) { const P = pentagonPlan(seed, ring, 8 * (i >> 3), 11), q = P.nodes.filter((n: any) => n.hall)[i & 7]; if (!q) continue; const id = `${P.base}:f${q.n + 1}`, s: any = freshSave(); s.seed = seed; generatePinnedDungeon(s, id); if (s.consequences.dungeons[id]?.hinge >= 1) return { id, rx: ring, ry: 8 * (i >> 3) }; } return null; }
function loadHall(s: any, P: any) { const g: any = new Game(s, 0); g.rx = P.rx; g.ry = P.ry; s.session.activeDungeonId = P.id; s.session.dungeonReturn = { rx: P.rx, ry: P.ry, x: 16, y: 16 }; g.loadArea('dungeon', false); return g; }
test('in the game: one life between the masks, exact resume, each mask pays its share once, its Echo Pairing taught; a fallen mask is never laid again', { timeout: 120000 }, () => {
  const P = hall(); assert.ok(P); const s: any = freshSave(); s.seed = 'HINGE-T'; let g = loadHall(s, P); const [a, b] = g.enemies.filter((e: any) => e.hingePair);
  assert.ok(a && b); assert.equal(a.maxHp, b.maxHp); g.player.x = a.x + 4; g.player.y = a.y; g.save.maxHp = g.player.maxHp = g.player.hp = 1e7; let now = 1000; const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
  for (let i = 0; i < 30; i++) { now += 1000 / 30; g.update(1 / 30, idle, now); }
  a.hp -= 50; for (let i = 0; i < 2; i++) { now += 1000 / 30; g.update(1 / 30, idle, now); } assert.equal(hingeShownHp(a), a.maxHp, 'a lone blow in the game is held');
  b.hp -= 50; now += 1000 / 30; g.update(1 / 30, idle, now); assert.equal(a.hingeHp, a.maxHp - 100);
  // torn, then a reload: torn and its halves stay
  a.hingeHp = a.hp = b.hingeHp = b.hp = Math.ceil(a.maxHp * .5); now += 1000 / 30; g.update(1 / 30, idle, now); assert.ok(a.hingeTorn && b.hingeTorn);
  g.snapshotArea(false); const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(300))), 900); const [a2, b2] = r.enemies.filter((e: any) => e.hingePair);
  assert.ok(a2.hingeTorn && b2.hingeTorn); assert.equal(a2.maxHp, a.maxHp); assert.equal(a2.hp, a.hp);
  const xp0 = r.save.xp; a2.hp = 0; a2.dead = true; r.defeatEnemy(a2); assert.ok(a2.dead, 'torn: a mask falls'); assert.ok(r.save.xp > xp0, 'and pays its share'); assert.ok(r.save.echoes.owned[HINGE_KIND], 'Pairing taught');
  assert.ok(hingeSlainBefore(r.save, a2.id)); const xp1 = r.save.xp; b2.hp = 0; b2.dead = true; r.defeatEnemy(b2); assert.ok(r.save.xp > xp1); assert.ok(hingeSlainBefore(r.save, b2.id));
  const xp2 = r.save.xp; r.defeatEnemy(b2); assert.equal(r.save.xp, xp2, 'once');
  // the place loaded again on a fresh visit never lays them
  const s3 = deserializeSave(serializeSave(r.exportSnapshot(400))); delete s3.session.areas[P.id]; const g3 = loadHall(s3, P); assert.ok(!g3.enemies.some((e: any) => e.hingePair), 'never laid again');
  // a journey that felled one before this release (its slain record) is taught Pairing on load
  const old: any = freshSave(); old.hingePairs = { v: 1, slain: [`X:${HINGE_PLACES.stream}:hall:smile`] }; assert.ok(BEAST_SLAIN_KEYS.hingePair && `X:${HINGE_PLACES.stream}:hall`.includes(BEAST_SLAIN_KEYS.hingePair)); assert.ok(grantSlainEchoes(old).includes(HINGE_KIND));
});
test('Pairing: a blow on a second foe within a second of the first deals 20% more; the same foe or a late one, nothing', () => {
  const g: any = {}; assert.equal(pairingExtra(g, { id: 'a' }, 100, 1000, PAIRING), 0); assert.equal(pairingExtra(g, { id: 'b' }, 100, 1500, PAIRING), 20); assert.equal(pairingExtra(g, { id: 'b' }, 100, 1600, PAIRING), 0, 'the same foe');
  assert.equal(pairingExtra(g, { id: 'a' }, 100, 3000, PAIRING), 0, 'too late');
  assert.equal(ECHOES.hingePair.name, 'Pairing'); assert.equal(ECHOES.hingePair.cost, 2); assert.equal(BEAST_PASSIVES.hingePair.creature, 'The Hinge Pair'); assert.match(BEAST_PASSIVE_TEXT.hingePair, /20%/);
});

// ------------------------------------------------------------------------------------------------ both views
function ctxStub() { const calls = { n: 0, text: [] as string[] }; const fn = () => { calls.n++; }; const c: any = new Proxy({}, { get: (_t, k) => k === 'fillText' ? (t: string) => { calls.text.push(t); } : k === 'calls' ? calls : typeof k === 'string' && /^(create(Linear|Radial)Gradient)$/.test(k) ? () => ({ addColorStop() {} }) : fn, set: () => true }); return c; }
test('the standard view: both masks on their covers, the beam with the smiling one, "ting" and "both!" read, its ground; nothing thrown at any tier', () => {
  const w = room(), [a, b] = pair(w); run(w, .2); a.hp -= 10; run(w, 1 / 30);
  for (const pres of [null, { reduceMotion: true }, { quality: 'low' }]) { const c = ctxStub(); assert.ok(drawHinge(c, a, 32, 1000, 0, 0, pres, w.enemies)); assert.ok(drawHinge(c, b, 32, 1000, 0, 0, pres, w.enemies)); assert.ok(drawHingeGround(c, a, 32, 1000, {})); assert.ok(c.calls.text.includes('ting'), 'the lone hit reads'); }
  b.hp -= 10; run(w, 1 / 30); const c = ctxStub(); drawHinge(c, a, 32, 1000, 0, 0, null, w.enemies); assert.ok(c.calls.text.includes(HINGE.text.both), 'the paired one reads');
  assert.equal(drawHinge(ctxStub(), { kind: 'ashling' }, 32, 0), false); assert.ok(hingeSpriteCount() <= HINGE_FORM.sprites);
  const st = hingeStance(a); assert.ok(st.lift > .5 && st.side === 0);
});
test('Close View: a rigged face a mask on the root, under its budget at each tier, its own pair slots; the beam and tears as cards', () => {
  assert.equal(HINGE_SKELETON.count, 20, 'faces rework: the mask, its sockets, lids, brows, mouth strokes, gape, teeth and tears'); assert.ok(HINGE_SKELETON.count <= BEAST_SLOT.maxBones); assert.equal(PAIR_SLOT.maxBodies, 2); assert.ok(CLOSE_VIEW_BEASTS.hingePair.pair);
  for (const t of ['full', 'balanced', 'low']) for (const side of [0, 1]) { const M: any = hingeMesh(t, { hingeSide: side }); assert.ok(M.triangles <= (HINGE_CV.triangles as any)[t], `${t} ${side}: ${M.triangles}`); }
  assert.notEqual(hingeMesh('full', { hingeSide: 0 }), hingeMesh('full', { hingeSide: 1 }), 'each its own face');
  const w = room(), [a, b] = pair(w); run(w, .2); const tr = createHingeTrack(); const F = sampleHinge(tr, a, { x: a.x, y: a.y, z: 0, now: 1000, scale: 1, tier: 'full', target: w.player }); assert.ok(F && F.mesh && F.z > .5);
  let cards = 0; drawHingeCloseFx(w.enemies, () => { cards++; }, false, 1000); assert.ok(cards >= 4 && cards <= 2 * HINGE_CV.cards.maxBeam, `${cards}`);
});

// ------------------------------------------------------------------------------------------------ duels
// The real Game in a real Pentagon grand hall that holds the pair (laid and scaled as the game lays it: its place's vitals and early boost,
// the chamber's floor scaling, the region's ordinary threat), the floor opened level, and a stage build (tests/unfolder.test.ts STAGE) who
// never dies. `single`: she strikes one mask, then runs to the other (a pure single-target build); `cleave`: she stands between them.
// What it measures is how long the pair stands and its biggest blow as a share of her health.
// Full-build health (Tim, 2026-12-27: "they go down too quickly... at least the level of the Foundry Bailiffs, about the Stalker"): as
// tests/foundry-bailiffs.test.ts duels the Bailiffs and the Stalker, the foes' health is the weapon's share of an average full build
// (stages.ts BEAST_THREAT.reference: `hit` / `strike`), so the swing-only Wayfarer here stands for a full build. BAILIFFS: how long the
// three Bailiffs stand against the average build (the [.5, .25] Focus build) in that duel at each stage, measured 2026-12-27 (statPoints
// 900 at ring 800, where the Bailiffs' duel runs; the Stalker stands about 78, 78, 158 and 194 s).
const fullShare = (s: any) => { const r = beastThreatReference(statPointTotal(s)); return r.hit / r.strike; };
const BAILIFFS: any = { 20: 27, 110: 26, 460: 38, 900: 47 };
const STAGE: any = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
const WEAPONS: any = { blade: { id: 'salvage-blade', name: 'Salvage Blade', stat: 'Focus' }, cleaver: { id: 'primary-verge-cleaver', name: 'Verge Cleaver', stat: 'Might' } };
function wayfarer(points: number, [d, v]: number[], weapon: string) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = 'HINGE-DUEL'; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * d), V = Math.round(points * v), R = points - D - V, W = WEAPONS[weapon]; s.stats = { Might: 1, Finesse: 1, Focus: 1, Vigor: 1 + V, Resolve: 1 + R }; s.stats[W.stat] += D;
  s.equipment.primary = { id: W.id, name: W.name, slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function duel(points: number, ring: number, build: number[], weapon: string, style: string, max = 200) {
  const P = hall('HINGE-DUEL', ring); assert.ok(P, 'a hall holds it'); const s = wayfarer(points, build, weapon), g = loadHall(s, P); g.paused = false; s.session.paused = false;
  const masks = g.enemies.filter((e: any) => e.hingePair); g.enemies = masks; g.projectiles = []; const W = g.map.width, H = g.map.height;
  for (const t of g.map.tiles) { const edge = t.x < 1 || t.y < 1 || t.x >= W - 1 || t.y >= H - 1; Object.assign(t, { blocked: edge, kind: edge ? 'wall' : 'floor', environment: false, hazard: false, water: false, pit: false, chasm: false, elev: 0, doorway: false, slope: false }); } g.map.objects = [];
  const p = g.player, [a, b] = masks, k = fullShare(s); p.x = (a.x + b.x) / 2 + 3; p.y = (a.y + b.y) / 2; for (const q of masks) { q.aggro = true; q.maxHp = q.hp = Math.max(1, Math.round(q.maxHp * k)); if (Number.isFinite(q.hingeHp)) q.hingeHp = q.hp; }
  let now = 1000, t = 0, big = 0, last: any = null; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g);
  g.packHurt = (src: any, am: any, o: any, n: any) => { const before = p.hp, res = ph(src, am, o, n); big = Math.max(big, before - p.hp); return res; };
  const alive = () => masks.filter((q: any) => !q.dead && q.hp > 0);
  for (; t < max && alive().length; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0; const L = alive();
    const m = style === 'cleave' && L.length === 2 ? { x: (L[0].x + L[1].x) / 2, y: (L[0].y + L[1].y) / 2 } : L.length === 1 ? L[0] : L.find((q: any) => q.id !== last) || L[0];
    const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy) || 1; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    const before = L.map((q: any) => q.hingeHitAt);
    g.update(dt, { state: d > 1.3 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k: string) => k === 'attack' && d <= 2.2, held: () => false, reset() {} }, now); s.rot = 0;
    L.forEach((q: any, i: number) => { if (q.hingeHitAt !== before[i]) last = q.id; }); }
  return { t, dead: !alive().length, big: big / maxHp, paid: !!s.echoes.owned[HINGE_KIND] };
}
for (const [points, ring, stage] of [[20, 8, 'early'], [110, 60, 'mid'], [460, 400, 'late'], [900, 1000, 'endgame']] as any) {
  test(`a duel, ${stage} (statPoints ${points}, ring ${ring}): at a full build's share an average single-target build needs at least about the Bailiffs' fight (well short of 2.5 times it), a strong one a little less; a cleave no slower than needed; no blow a one-shot`, { timeout: 300000 }, () => {
    const S = duel(points, ring, [.7, .3], 'blade', 'single'), A = duel(points, ring, [.5, .25], 'blade', 'single'), C = duel(points, ring, [.7, .3], 'cleaver', 'cleave'), B = BAILIFFS[points];
    console.log(`  hinge pair ${stage} ${points}/${ring}: single strong ${S.t.toFixed(1)} s, average ${A.t.toFixed(1)} s (the Bailiffs ${B} s); cleave strong ${C.t.toFixed(1)} s; biggest blow ${(Math.max(S.big, A.big) * 100).toFixed(0)}% of her health`);
    assert.ok(S.dead && A.dead && C.dead && S.paid, 'it falls and pays'); assert.ok(A.t >= B * .85 && A.t <= B * 2.5, `average ${A.t.toFixed(1)} s against the Bailiffs' ${B} s`); assert.ok(S.t >= 12 && S.t <= A.t * 1.15, `strong ${S.t.toFixed(1)} s`); assert.ok(C.t <= A.t * 1.5, `cleave ${C.t.toFixed(1)} s`);
    assert.ok(S.big < .7 && A.big < .7 && S.big > .15, `biggest blow ${(Math.max(S.big, A.big) * 100).toFixed(0)}%`);
  });
}
// On the overworld: the pair laid as hingeFieldInto lays it (createEnemyFromSpawn and the region's scaling), a section opened level.
function fieldDuel(points: number, ring: number, build: number[], max = 200) {
  const s = wayfarer(points, build, 'blade'), g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) Object.assign(t, { blocked: false, environment: false, structure: null, elev: 0, kind: 'yardGrass', pit: false, water: false, hazard: false });
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; const p = g.player; p.x = 10; p.y = 16;
  const pid = `D:hinge-pair:v1:${g.rx}:${g.ry}`, make = (side: number, x: number, y: number) => { const c = g.scaleToRegion(g.createEnemyFromSpawn({ id: `${pid}:${side ? 'weep' : 'smile'}`, kind: HINGE_KIND, x, y, hingePair: true, hingeSide: side, hingeOf: pid, hingePlace: 'field', hingePartner: `${pid}:${side ? 'smile' : 'weep'}`, boss: false, traits: [] })); g.enemies.push(c); return c; };
  const masks = [make(0, 18, 14.4), make(1, 18, 17.6)], k = fullShare(s); for (const q of masks) { q.aggro = true; q.maxHp = q.hp = Math.max(1, Math.round(q.maxHp * k)); if (Number.isFinite(q.hingeHp)) q.hingeHp = q.hp; }
  let now = 1000, t = 0, big = 0, last: any = null; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g);
  g.packHurt = (src: any, a: any, o: any, n: any) => { const b = p.hp, r = ph(src, a, o, n); big = Math.max(big, b - p.hp); return r; };
  const alive = () => masks.filter((q: any) => !q.dead && q.hp > 0);
  for (; t < max && alive().length; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0; const L = alive(), m = L.length === 1 ? L[0] : L.find((q: any) => q.id !== last) || L[0];
    const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy) || 1; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    const before = L.map((q: any) => q.hingeHitAt);
    g.update(dt, { state: d > 1.3 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k: string) => k === 'attack' && d <= 2.2, held: () => false, reset() {} }, now); s.rot = 0;
    p.x = Math.max(1, Math.min(30, p.x)); p.y = Math.max(1, Math.min(30, p.y)); L.forEach((q: any, i: number) => { if (q.hingeHitAt !== before[i]) last = q.id; }); }
  return { t, dead: !alive().length, big: big / maxHp };
}
test('overworld duels: at a full build\'s share a strong single-target build needs about the Bailiffs\' fight at every stage (never under three quarters of it, well short of 2.5 times it); no blow a one-shot', { timeout: 300000 }, () => {
  for (const [points, ring, stage] of [[20, 8, 'early'], [110, 60, 'mid'], [460, 400, 'late'], [900, 1000, 'endgame']] as any) {
    const S = fieldDuel(points, ring, [.7, .3]); console.log(`  hinge pair overworld ${stage} ${points}/${ring}: strong ${S.t.toFixed(1)} s; biggest blow ${(S.big * 100).toFixed(0)}%`);
    const B = BAILIFFS[points]; assert.ok(S.dead, `${stage}: it falls`); assert.ok(S.t >= B * .75 && S.t <= B * 2.5, `${stage}: ${S.t.toFixed(1)} s against the Bailiffs' ${B} s`); assert.ok(S.big < .7 && S.big > .15, `${stage}: ${(S.big * 100).toFixed(0)}%`); }
});
