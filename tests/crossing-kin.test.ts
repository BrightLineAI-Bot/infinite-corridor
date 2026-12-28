// Crossing variety version 2 (Tim, 2026-12-25: "The Foundry Bailiffs can also appear in dungeons as well. They can just be dungeon
// creatures. And the Augerjaw"): a crossing first generated from CROSSING_VARIETY.kin.from on may hold the Foundry Bailiffs (all
// three, their squad and sentry) or the Augerjaw, pinned `kin` on its history and laid on floor the entry reaches on foot. They are
// tuned as dungeon creatures (the crossing's own scaling), fight inside its walls, resume exactly, and never hold its clear. Every
// crossing generated before regenerates byte for byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave } from '../src/types.ts';
import { Game, generatePinnedDungeon, characterStats, regionalScale, wayfarerTuned, activeDungeonEnemies, footprintOpen } from '../src/game.ts';
import { APERTURE_THRESHOLDS, regionalThreat } from '../src/world.ts';
import { populateDungeonEncounters, footFlood } from '../src/arenas.ts';
import { LETHAL_KINDS } from '../src/landscape.ts';
import { CROSSING_VARIETY, crossingKin, crossingPlan, crossingMasonry } from '../src/crossing-variety.ts';
import { BRUISER_KINDS, TURRET_KIND, BRUISERS, isBruiser } from '../src/bruisers.ts';
import { crocGround, IRON_KIND } from '../src/croc-burrow.ts';
import { boardOf } from '../src/bruiser-squad.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { render } from '../src/renderer.ts';
import { CLOSE_VIEW_HOOKS, CLOSE_VIEW_PLACES, closeViewShowing, closeViewBeasts, resetCloseViewCamera, setCloseViewCanvasFactory } from '../src/close-view.ts';
import { resetCloseViewGL } from '../src/close-view-gl.ts';

const K = CROSSING_VARIETY.kin;
const TIERS = [1, 3, 6, 13, 21];
const crossingId = (seed: string, i: number) => { const rx = (i * 37) % 181 - 90, ry = (i * 53) % 167 - 83; return `dungeon:${seed}:g1:${rx}:${ry}:dungeon-g1-${rx}-${ry}-${1000 + i}`; };
const at = (id: string) => { const p = id.split(':'); return [Number(p[3]), Number(p[4])]; };
const saveAt = (seed: string, tier: number) => { const s: any = freshSave(); s.seed = seed; s.perception = { ...s.perception, aperture: tier ? APERTURE_THRESHOLDS[tier - 1] : 0 }; return s; };
const laid = (m: any) => JSON.stringify([m.tiles, m.objects, m.enemySpawns, m.name, m.width]);
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
// A history from before this version: pinned by an older layout pool, crossing variety 0 (before 1432), or crossing variety 1 (1432..1434).
const old = (s: any, id: string, i: number) => { const k = i % 3; s.consequences.dungeons[id] = k === 0 ? { discovered: true, visits: 1, generatorVersion: 5, layoutVersion: 1, layoutPool: [1, 3, 4, 5][(i >> 2) % 4], themePool: [1, 2, 3][(i >> 2) % 3] } : { crossingVariety: k - 1, groveAscent: 0, hordeRate: 1, dinoWilds: 0, relayAnnex: 0 }; }; // relayAnnex 0: its Unseen Crossing holds no relay (relay-network.ts RELAY_ANNEX) // dinoWilds 0: the Bonewild's roll held (dino-wilds.ts) // hordeRate 1: a history from before 1439 rolls the horde at its old rate // groveAscent 0: a history pinned since 1428 holds its grove roll (without it the fixture would roll today's grove)
function enter(s: any, id: string, ring: number[] | null = null) {
  s.session.activeDungeonId = id; const [rx, ry] = ring || at(id); s.session.dungeonReturn = { rx, ry, x: 16, y: 16 };
  const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('dungeon'); return g;
}
// Fresh crossings holding `kin`, found on scratch saves (generatePinnedDungeon only), tier 13.
function findKin(kin: string, seed: string, n = 1) { const out: string[] = []; for (let i = 0; i < 6000 && out.length < n; i++) { const id = crossingId(seed, i), s = saveAt(seed, 13); generatePinnedDungeon(s, id); if (s.consequences.dungeons[id].kin === kin) out.push(id); } return out; }

// Computed on origin/main before this change (release 1434, the same loops): 300 crossing histories from before, a third each
// pinned by an older layout pool, by crossing variety 0 and by crossing variety 1, laid out and peopled; and 60 of them entered in
// the Game, every creature's id, kind, place, health, blow and pace.
const OLD = { maps: '85e9d6a4cf8a053f4cd4f6c7a03f7f6c5c8ccc1e24572329e7d809eaf5d300f0' /* recaptured on main eb292d4b47 with the fixture's Bonewild pin (dinoWilds 0) and relay-annex pin (relayAnnex 0): the same on this branch */, game: '2109b57709403b8ff683831eab657f2cb84db3fd98c79109701f1f30bedb0034' };

test('the version gate: every crossing generated before (layout pools, variety 0, variety 1) regenerates byte for byte, in the generator and in the Game', () => {
  const maps = createHash('sha256');
  for (let i = 0; i < 300; i++) {
    const seed = `KINOLD${i % 7}`, id = crossingId(seed, i), s = saveAt(seed, TIERS[i % 5]); old(s, id, i);
    const m: any = generatePinnedDungeon(s, id); populateDungeonEncounters(m, { monsterPack: true });
    assert.ok(!m.enemySpawns.some((q: any) => q.dungeonKin), id); assert.equal(s.consequences.dungeons[id].kin, undefined, `${id}: never gains the pin`);
    maps.update(laid(m)); { const { hinge, hingePlace, wallwright, wallPlace, ...h } = s.consequences.dungeons[id]; void hinge; void hingePlace; void wallwright; void wallPlace; /* (2026-12-28: and the Wallwright's, wallwright-hooks.ts) */ maps.update(JSON.stringify(h)); } // (the Hinge Pair's pin, hinge-pair.ts, added after: these histories carry no generator pin, so the generator takes them as first generated)
  }
  assert.equal(maps.digest('hex'), OLD.maps, 'every old crossing as it was');
  const game = createHash('sha256');
  for (let i = 0; i < 60; i++) { const seed = `KINGAME${i % 5}`, id = crossingId(seed, i), s = saveAt(seed, TIERS[i % 5]); old(s, id, i); const g = enter(s, id);
    game.update(JSON.stringify(g.enemies.filter((e: any) => !e.hingePair && !e.wallwright && e.kind !== 'wallworks').map((e: any) => [e.id, e.kind, e.x, e.y, e.maxHp, e.damage, e.speedMultiplier]))); } // (the Hinge Pair laid at load, as above)
  assert.equal(game.digest('hex'), OLD.game, 'and entered, every creature as it was');
  // version 1's draws are version 2's: a fresh crossing's plan, masonry and roster are the same rolls
  const s = saveAt('KINV', 13), id = crossingId('KINV', 5), m: any = generatePinnedDungeon(s, id), h = s.consequences.dungeons[id];
  assert.equal(h.crossingVariety, CROSSING_VARIETY.version); assert.ok(CROSSING_VARIETY.version >= K.from); // (version 3, 2026-12-27: the Hitchcrown's slice; tests/hitchcrown.test.ts)
  assert.equal(m.crossingPlan, crossingPlan('KINV', id)); assert.ok(h.kin !== undefined, 'a fresh crossing pins its draw (0 for none)');
  if (m.masonry) assert.equal(m.masonry.palette, crossingMasonry('KINV', id)); assert.ok(CROSSING_VARIETY.rosters[h.roster], 'its roster pinned as before');
});

test('the draw: a data table; the Bailiffs from the Stalker\'s tier, the Augerjaw from tier 2; rare; version 1 never draws', () => {
  assert.ok(Object.isFrozen(K) && Object.isFrozen(K.kinds.bailiffs.vitals) && Object.isFrozen(K.place));
  assert.equal(K.kinds.bailiffs.tier, 3); assert.equal(K.kinds.augerjaw.tier, 2);
  const share = (tier: number, variety = K.from) => { const c: any = {}; for (let i = 0; i < 20000; i++) { const k = crossingKin(`KD${i % 9}`, crossingId(`KD${i % 9}`, i), tier, variety); c[k] = (c[k] || 0) + 1; } return c; };
  const top = share(13), two = share(2), one = share(1), v1 = share(13, 1);
  assert.ok(Math.abs(top.bailiffs / 20000 - K.kinds.bailiffs.perThousand / 1000) < .006, `bailiffs ${top.bailiffs}`); assert.ok(Math.abs(top.augerjaw / 20000 - K.kinds.augerjaw.perThousand / 1000) < .006, `augerjaw ${top.augerjaw}`);
  assert.ok(!two.bailiffs && Math.abs(two.augerjaw - top.augerjaw) < 1e-9, 'below the Stalker\'s tier: the Augerjaw alone, at its own rate'); assert.deepEqual(Object.keys(one), ['0'], 'tier 1: neither');
  assert.deepEqual(Object.keys(v1), ['0'], 'a version 1 crossing never draws');
  assert.ok((top.bailiffs + top.augerjaw) / 20000 < .16, 'not every crossing: a notable fight');
});

test('laid where they stand and move: reachable on foot, open floor, clear of the entry, the guardian, every object; the trio all three on one level; the Augerjaw on ground it burrows; deterministic', () => {
  const P = K.place; let trios = 0, augers = 0, none = 0, rolled = 0;
  for (let i = 0; i < 900; i++) {
    const seed = `KP${i % 7}`, id = crossingId(seed, i), s = saveAt(seed, TIERS[1 + i % 4]), m: any = generatePinnedDungeon(s, id), h = s.consequences.dungeons[id];
    if (!(h.crossingVariety >= K.from)) { assert.equal(h.kin, undefined); continue; }
    const kin = m.enemySpawns.filter((q: any) => q.dungeonKin); if (crossingKin(seed, id, h.ladder.tier) && !h.kin) none++; if (h.kin) rolled++;
    if (!h.kin) { assert.equal(kin.length, 0); continue; }
    if (h.kin === 'hitchcrown') continue; // version 3's Hitchcrown and its hosts (tests/hitchcrown.test.ts)
    const walk = footFlood(m, m.entry), guard = m.enemySpawns.find((q: any) => q.boss);
    assert.equal(kin.length, h.kin === 'bailiffs' ? 3 : 1, `${id}: ${h.kin}`);
    for (const q of kin) { const t = m.tiles[q.y * m.width + q.x];
      assert.ok(walk[q.y * m.width + q.x] === 1 && !t.blocked && !t.environment && !LETHAL_KINDS.has(t.kind) && !t.doorway && !['bridge', 'sealedGate', 'dungeonWater', 'canyon'].includes(t.kind), `${id}: ${q.kind} on reachable open floor (${t.kind})`);
      assert.ok(Math.hypot(q.x - m.entry.x, q.y - m.entry.y) >= P.fromEntry && (!guard || Math.hypot(q.x - guard.x, q.y - guard.y) >= P.fromGuardian), `${id}: clear of the entry and guardian`);
      for (const o of m.objects) assert.ok(Math.hypot(q.x - o.x, q.y - o.y) >= P.clearOf, `${id}: clear of ${o.kind}`);
      assert.ok(footprintOpen(m, m.width, q.x, q.y), `${id}: its body fits`); }
    if (h.kin === 'bailiffs') { trios++; assert.deepEqual(kin.map((q: any) => q.kind), BRUISER_KINDS); assert.equal(new Set(kin.map((q: any) => q.bruTrio)).size, 1); assert.equal(new Set(kin.map((q: any) => Number(m.tiles[q.y * m.width + q.x].elev) || 0)).size, 1, 'one level'); }
    else { augers++; const t = m.tiles[kin[0].y * m.width + kin[0].x]; assert.ok(['soft', 'rock'].includes(crocGround(t)), `${id}: burrowable (${t.kind})`); assert.equal(kin[0].kind, IRON_KIND); }
    // the encounter pass counts them and keeps off them
    populateDungeonEncounters(m, { monsterPack: true }); for (const e of m.enemySpawns.filter((q: any) => q.encounterSpawn)) for (const q of kin) assert.ok(Math.hypot(e.x - q.x, e.y - q.y) >= 2.25);
    // the same again, and through JSON
    const again = JSON.parse(JSON.stringify(s)), b: any = generatePinnedDungeon(again, id); assert.deepEqual(b.enemySpawns.filter((q: any) => q.dungeonKin), kin);
  }
  assert.ok(trios >= 12 && augers >= 12, `trios ${trios}, Augerjaws ${augers}`); assert.ok(none <= (rolled + none) * .4, `a crossing with no room for it holds none, for good (${none} of ${rolled + none})`);
});

// ------------------------------------------------------------------------------------------------ as dungeon creatures
const STAGE: any = { 460: [60, 69, 69, 39652], 1400: [140, 160, 150, 39652] };
function parSave(points: number, seed: string) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = seed; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * .5), V = Math.round(points * .25), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
const [TRIO_ID] = findKin('bailiffs', 'KG0'), [AUGER_ID] = findKin('augerjaw', 'KG0');

test('tuned as dungeon creatures: the crossing\'s own scaling (its threat, the dungeon boost, the regional ramp), never the Stalker\'s or a Warden\'s power', () => {
  assert.ok(TRIO_ID && AUGER_ID, 'a crossing of each');
  const look = (id: string, ring: number) => { const g = enter(parSave(460, 'KG0'), id, [ring, 0]); return { g, kin: g.enemies.filter((e: any) => e.dungeonKin), brute: g.enemies.find((e: any) => e.dungeonRole === 'blocker' && !e.dungeonKin), guard: g.enemies.find((e: any) => e.dungeonRole === 'gateWarden' || e.dungeonRole === 'objectiveGuardian') }; };
  for (const id of [TRIO_ID, AUGER_ID]) {
    const a = look(id, 120), b = look(id, 400);
    for (const e of a.kin) { assert.ok(!wayfarerTuned(e) && !e.boss && e.dungeonThreatTuningVersion, `${e.kind}: ordinary and dungeon-tuned`); assert.equal(e.packName, e.bruiser ? BRUISERS[e.kind].name : 'The Augerjaw'); }
    // the regional ramp an ordinary creature takes: health and blow grow with the ring as the crossing's own creatures' do
    const k0 = a.kin[0], k1 = b.kin.find((e: any) => e.id === k0.id), r0 = a.guard, r1 = b.guard;
    assert.ok(Math.abs(k1.maxHp / k0.maxHp - r1.maxHp / r0.maxHp) < .02 * (r1.maxHp / r0.maxHp), `health ×${(k1.maxHp / k0.maxHp).toFixed(2)} as the guardian's ×${(r1.maxHp / r0.maxHp).toFixed(2)}`);
    assert.ok(Math.abs(k1.damage / k0.damage - r1.damage / r0.damage) < .03 * (r1.damage / r0.damage), 'and the blow');
    // a crossing guardian's order of strength, not a world beast's
    const sum = a.kin.reduce((n: number, e: any) => n + e.maxHp, 0); assert.ok(sum > a.guard.maxHp && sum < a.guard.maxHp * 3.5, `together ${sum} against the guardian's ${a.guard.maxHp}`);
    // the same kind laid on the overworld keeps its own tuning (the Stalker's share, a Warden's power)
    const over = a.g.createEnemyFromSpawn({ ...a.g.map.enemySpawns.find((q: any) => q.id === k0.id), dungeonKin: undefined }, 'dungeon'); regionalScale(over, regionalThreat(120, 0));
    assert.ok(wayfarerTuned(over) && over.maxHp > k0.maxHp * 5, `outside a crossing's table: ${over.maxHp} against ${k0.maxHp}`);
  }
});

// A duel in the crossing with its walls opened (as tests/foundry-bailiffs.test.ts duels the Stalker): par gear, the Wayfarer swings at
// the nearest foe and never dies; what it measures is how long the foes stand and how hard they hit.
function duel(points: number, ring: number, id: string, who: string) {
  const s = parSave(points, 'KG0'), g = enter(s, id, [ring, 0]), p = g.player; g.paused = false; s.session.paused = false;
  const foes = g.enemies.filter((e: any) => who === 'guardian' ? e.dungeonRole === 'gateWarden' || e.dungeonRole === 'objectiveGuardian' : e.dungeonKin);
  for (const t of g.map.tiles) { t.blocked = false; t.environment = undefined; t.elev = 0; t.pit = false; t.water = false; t.hazard = false; if (/Wall/.test(t.kind)) t.kind = t.kind.replace('Wall', 'Floor'); }
  g.map.objects = g.map.objects.filter((o: any) => o.kind === 'exit'); g.projectiles = []; g.stalkerBarred = () => false;
  const cx = g.map.width >> 1, cy = g.map.height >> 1, lo = 3, hi = Math.min(g.map.width, g.map.height) - 4; p.x = cx - 5; p.y = cy;
  foes.forEach((e: any, i: number) => { e.x = cx + (i - 1) * 2.4; e.y = cy + (i % 2) * 2; e.aggro = true; }); g.enemies = foes;
  let now = 1000, t = 0, big = 0; const max = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g);
  g.packHurt = (src: any, a: any, o: any, n: any) => { const b = p.hp, r = ph(src, a, o, n), lost = Math.max(0, b - p.hp); if (lost > 0 && o?.source !== 'bruSwat') big = Math.max(big, lost); return r; };
  const alive = () => g.enemies.filter((e: any) => !e.dead && e.hp > 0 && e.kind !== TURRET_KIND);
  for (; t < 200 && alive().length; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0;
    const tgt = alive().sort((a: any, c: any) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y))[0], dx = tgt.x - p.x, dy = tgt.y - p.y, d = Math.hypot(dx, dy) || 1;
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k: string) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(lo, Math.min(hi, p.x)); p.y = Math.max(lo, Math.min(hi, p.y)); }
  return { t, dead: !alive().length, big: big / max };
}
for (const [points, ring, label] of [[460, 400, 'a mid build'], [1400, 800, 'a late build']] as any) {
  test(`power, ${label} (statPoints ${points}, ring ${ring}): a notable fight, longer than the crossing's guardian, never a one-shot`, { timeout: 240000 }, () => {
    const G = duel(points, ring, TRIO_ID, 'guardian'), T = duel(points, ring, TRIO_ID, 'kin'), A = duel(points, ring, AUGER_ID, 'kin');
    console.log(`  ${label}: guardian ${G.t.toFixed(1)} s | Bailiffs ${T.t.toFixed(1)} s, biggest blow ${(T.big * 100).toFixed(0)}% | Augerjaw ${A.t.toFixed(1)} s, biggest ${(A.big * 100).toFixed(0)}%`);
    assert.ok(G.dead && T.dead && A.dead, 'all fall');
    assert.ok(T.t >= G.t * 1.25 && T.t <= G.t * 3, `the trio ×${(T.t / G.t).toFixed(2)} of the guardian`); assert.ok(A.t >= G.t * 1.1 && A.t <= G.t * 3, `the Augerjaw ×${(A.t / G.t).toFixed(2)}`);
    assert.ok(T.big < .35 && A.big < .35, `no blow takes a third of a par Wayfarer (${(T.big * 100).toFixed(0)}%, ${(A.big * 100).toFixed(0)}%)`);
  });
}

// ------------------------------------------------------------------------------------------------ in the crossing's walls
// Live in the crossing as generated (walls, its other creatures): she stands near them, unhurt, and they fight her.
function live(id: string, seconds: number, each: (g: any, t: number) => void = () => {}) {
  const s: any = parSave(460, 'KG0'); s.maxHp = 1e7; const g = enter(s, id), p = g.player, kin = g.enemies.filter((e: any) => e.dungeonKin);
  const walk = footFlood(g.map, g.map.entry), c = kin[0]; let spot = null;
  const W0 = g.map.width, open = (x: number, y: number) => walk[y * W0 + x] === 1 && !g.map.tiles[y * W0 + x].environment, roomy = (x: number, y: number) => [-1, 0, 1].every((dy) => [-1, 0, 1].every((dx) => open(x + dx, y + dy)));
  // a few steps from them on foot (never across a chasm): the nearest open tile 4 to 7 steps away, open all round her if it can be
  const steps = new Int16Array(W0 * g.map.height).fill(-1), q = [Math.round(c.y) * W0 + Math.round(c.x)]; steps[q[0]] = 0;
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % W0, y = (i - x) / W0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + dy) * W0 + x + dx; if (steps[j] < 0 && open(x + dx, y + dy)) { steps[j] = steps[i] + 1; q.push(j); } } }
  for (const strict of [true, false]) for (const i of q) { if (spot) break; const x = i % W0, y = (i - x) / W0; if (steps[i] >= 4 && steps[i] <= 7 && (strict ? roomy(x, y) : true) && footprintOpen(g.map, W0, x, y)) spot = { x, y }; }
  assert.ok(spot, 'a place for her near them');
  Object.assign(p, spot); p.hp = p.maxHp = 1e7; for (const e of kin) e.aggro = true; g.paused = false; s.session.paused = false;
  let now = 1000; for (let t = 0; t < seconds; t += 1 / 30) { now += 1000 / 30; g.update(1 / 30, idle, now); p.hp = p.maxHp; p.stunnedUntil = 0; each(g, t); }
  return { g, s, kin, now };
}
test('the Bailiffs in a crossing: they fight inside its walls (never in one), set their one sentry on open floor, their squad at work; the active creatures stay within the crossing\'s cap', { timeout: 120000 }, () => {
  let turret = null, walled = 0, moves = new Set(), maxActive = 0, sentries = 0; const cap = (g: any) => g.map.activeEnemyCap;
  const r = live(TRIO_ID, 50, (g) => {
    for (const e of g.enemies) if ((isBruiser(e) || e.kind === TURRET_KIND) && !e.dead && !footprintOpen(g.map, g.map.width, e.x, e.y, true)) walled++;
    for (const e of g.enemies.filter(isBruiser)) if (e.pack?.attack) moves.add(e.pack.attack);
    const ts = g.enemies.filter((e: any) => e.kind === TURRET_KIND && !e.dead); sentries = Math.max(sentries, ts.length); if (ts[0]) turret ||= { x: ts[0].x, y: ts[0].y, hp: ts[0].maxHp, ring: ts[0].threatRing };
    maxActive = Math.max(maxActive, activeDungeonEnemies(g.enemies, g.player, g.map).length);
  });
  assert.equal(walled, 0, 'no robot or sentry ever stands in a wall'); assert.ok(moves.size >= 4, `their moves: ${[...moves]}`); assert.ok(boardOf(r.kin[0]), 'one squad board');
  assert.ok(turret, `the sentry is set down (${[...moves]})`); assert.ok(sentries <= 1, 'one at a time'); assert.ok(footprintOpen(r.g.map, r.g.map.width, turret.x, turret.y), 'on open floor');
  assert.ok(turret.hp < r.kin[0].maxHp && turret.ring === r.kin[0].threatRing, 'its health a share of its robot\'s, at its ring');
  assert.ok(maxActive <= cap(r.g), `active ${maxActive} within the cap ${cap(r.g)}`);
});
test('the Augerjaw in a crossing: it burrows under the floor (only ground it may), comes up, fights, and never stands in a wall or on deadly ground', { timeout: 120000 }, () => {
  let under = 0, bad = 0, walled = 0, moved = 0, last: any = null; const seen = new Set();
  live(AUGER_ID, 30, (g) => { const e = g.enemies.find((q: any) => q.dungeonKin); if (!e || e.dead) return; seen.add(e.crocState);
    const t = g.map.tiles[Math.floor(e.y + .5) * g.map.width + Math.floor(e.x + .5)]; if (!t || t.blocked || LETHAL_KINDS.has(t.kind)) walled++;
    if (last) moved += Math.hypot(e.x - last.x, e.y - last.y); last = { x: e.x, y: e.y };
    if (e.crocState === 'under') { under++; if (!['soft', 'rock'].includes(crocGround(t))) bad++; } if (e.pack?.attack) seen.add(e.pack.attack); });
  assert.ok(under > 15 && seen.has('up'), `it burrows a while and surfaces (${under} frames under; ${[...seen]})`); assert.ok(moved > 4, `it moves (${moved.toFixed(1)} tiles)`); assert.equal(bad, 0, 'under only ground it may burrow'); assert.equal(walled, 0, 'never in a wall');
  assert.ok([...seen].some((k) => String(k).startsWith('iron')), `it attacks (${[...seen]})`);
});
test('the crossing\'s clear: they are never among its required guardians; the guardian\'s fall clears it while they stand; felled, they are never laid again', () => {
  const s = parSave(460, 'KG0'), g = enter(s, TRIO_ID), h = s.consequences.dungeons[TRIO_ID], kin = g.enemies.filter((e: any) => e.dungeonKin);
  assert.ok(h.combatClear?.required?.length); for (const e of kin) assert.ok(!h.combatClear.required.includes(e.id), `${e.kind} not required`);
  for (const e of g.enemies.filter((q: any) => q.boss && !q.worldBeast)) { e.hp = 0; e.dead = true; g.defeatEnemy(e); }
  assert.equal(h.combatClear.completed, true, 'cleared with the trio standing');
  for (const e of kin) { e.hp = 0; e.dead = true; g.defeatEnemy(e); } assert.ok(s.echoes.owned.foundryBailiffs, 'the trio\'s Echo, as on the overworld');
  const again: any = generatePinnedDungeon(s, TRIO_ID); assert.equal(again.enemySpawns.filter((q: any) => q.dungeonKin).length, 0, 'never laid again');
  const a = parSave(460, 'KG0'), ga = enter(a, AUGER_ID), croc = ga.enemies.find((e: any) => e.dungeonKin); croc.hp = 0; croc.dead = true; ga.defeatEnemy(croc);
  assert.equal(generatePinnedDungeon(a, AUGER_ID).enemySpawns.filter((q: any) => q.dungeonKin).length, 0);
});
test('exact resume mid-fight in a crossing: the trio comes back with no move, hold or relay, its sentry as it was; the Augerjaw up on its feet; their tuning kept', { timeout: 120000 }, () => {
  for (const id of [TRIO_ID, AUGER_ID]) {
    let sentryAt = 0; const r = live(id, id === TRIO_ID ? 50 : 14, (g, t) => { if (!sentryAt && g.enemies.some((e: any) => e.kind === TURRET_KIND && !e.dead)) sentryAt = t; }), g = r.g, before = new Map(g.enemies.filter((e: any) => e.dungeonKin && !e.dead).map((e: any) => [e.id, { maxHp: e.maxHp, damage: e.damage, hp: e.hp }]));
    const turret = g.enemies.find((e: any) => e.kind === TURRET_KIND && !e.dead && e.bruLife > 1), saved = g.exportSnapshot(r.now);
    const back: any = new Game(deserializeSave(serializeSave(saved)), r.now + 500); assert.equal(back.area, 'dungeon'); assert.equal(back.save.session.activeDungeonId, id);
    const kin = back.enemies.filter((e: any) => e.dungeonKin && !e.dead); assert.equal(kin.length, before.size, 'the same ones stand');
    for (const e of kin) { const b: any = before.get(e.id); assert.equal(e.maxHp, b.maxHp); assert.equal(e.damage, b.damage); assert.equal(e.hp, b.hp, 'its wounds kept'); assert.equal(e.pack?.attack ?? null, null, 'no move resumes'); assert.ok(!e.bruHolding && !e.crocHolding); if (e.croc) assert.notEqual(e.crocState, 'under'); }
    if (id === TRIO_ID) assert.ok(sentryAt > 0, 'a sentry was set down in the fight');
    if (turret) { const bt = back.enemies.find((e: any) => e.kind === TURRET_KIND && !e.dead); assert.ok(bt, 'the sentry comes back'); assert.ok(Math.abs(bt.bruLife - turret.bruLife) < 1e-6 && bt.maxHp === turret.maxHp, 'as it was'); }
    let t = r.now + 500; for (let i = 0; i < 90; i++) { t += 1000 / 30; back.update(1 / 30, idle, t); } assert.ok(back.enemies.some((e: any) => e.dungeonKin && !e.dead), 'and fights on');
  }
});

// ------------------------------------------------------------------------------------------------ drawn in a crossing: the standard view and Close View
const W = 390, H = 844;
function ctx2d(bad: string[] = []) { return new Proxy({ canvas: null as any, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) },
  { get: (o: any, k: any) => k in o ? o[k] : (...a: any[]) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(String(k)); }, set: (o: any, k: any, v: any) => { o[k] = v; return true; } }); }
class GL { constructor() { let next = 1; const c = new Map(); return new Proxy(this, { get: (o: any, k: any) => { if (k in o) return o[k]; if (typeof k === 'string' && /^[A-Z][A-Z0-9_]+$/.test(k)) { if (!c.has(k)) c.set(k, next++); return c.get(k); } return () => {}; } }); }
  isContextLost() { return false; } getError() { return (this as any).NO_ERROR; } getExtension() { return null; } createShader() { return {}; } getShaderParameter() { return true; } createProgram() { return {}; } createBuffer() { return {}; } createVertexArray() { return {}; } createTexture() { return {}; }
  getProgramParameter(_p: any, k: any) { return k === (this as any).ACTIVE_UNIFORMS || k === (this as any).ACTIVE_ATTRIBUTES ? 0 : true; } }
test('drawn in a crossing: the standard view paints them with finite numbers; Close View (where a place allows it) gives each its own body', { timeout: 120000 }, () => {
  for (const id of [TRIO_ID, AUGER_ID]) {
    const r = live(id, 6), g = r.g; g.presentation = { effectiveQuality: 'low', reduceMotion: false }; g.lastUpdateNow = r.now;
    const bad: string[] = [], screen: any = ctx2d(bad); screen.canvas = { width: W, height: H };
    for (let i = 0; i < 3; i++) render(screen, g, W, H, r.now + i * 16); assert.deepEqual(bad, [], 'standard view: finite');
    // Close View: crossings refuse it in play (close-view.ts CLOSE_VIEW_PLACES); a place that allowed it would draw them as their bodies
    const prev = (globalThis as any).WebGL2RenderingContext, gl: any = new GL(); (globalThis as any).WebGL2RenderingContext = GL; let made = 0;
    const ground: any = { width: W, height: H, getContext: () => ctx2d(bad) };
    setCloseViewCanvasFactory(() => (++made === 1 ? ground : { width: W, height: H, addEventListener() {}, getContext: (k: string) => k === 'webgl2' ? gl : ctx2d(bad) }) as any);
    { const e = g.enemies.find((q: any) => q.dungeonKin && !q.dead), dx = e.x - g.player.x, dy = e.y - g.player.y, d = Math.hypot(dx, dy) || 1; g.player.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); g.save.lastAim = { x: dx / d, y: dy / d }; } // she faces them
    CLOSE_VIEW_HOOKS.gl = true; CLOSE_VIEW_HOOKS.places = { ...CLOSE_VIEW_PLACES.allowed, crossing: true }; resetCloseViewGL(); resetCloseViewCamera(); g.save.closeView = true;
    try { let shown = false; for (let i = 0; i < 4; i++) { g.lastUpdateNow += 16; render(screen, g, W, H, g.lastUpdateNow); shown ||= closeViewShowing(g); }
      assert.ok(shown, 'Close View draws the crossing'); const B = closeViewBeasts(), kin = g.enemies.filter((e: any) => e.dungeonKin && !e.dead && Math.hypot(e.x - g.player.x, e.y - g.player.y) < 9);
      assert.ok(kin.length, 'near her'); assert.ok(kin.some((e: any) => B.tracks.has(e)), `their Close View bodies (${[...B.tracks.keys()].map((q: any) => q.kind)}; ${id}; ${kin.map((e: any) => [e.kind, e.x.toFixed(1), e.y.toFixed(1), e.crocState])} her ${g.player.x},${g.player.y})`);
      for (const q of B.tracks.keys() as any) assert.ok(q.dungeonKin || q.kind === TURRET_KIND, `${q.kind}: only theirs`); assert.deepEqual(bad, [], 'Close View: finite'); }
    finally { CLOSE_VIEW_HOOKS.gl = null; CLOSE_VIEW_HOOKS.places = null; resetCloseViewGL(); resetCloseViewCamera(); setCloseViewCanvasFactory(null); if (prev === undefined) delete (globalThis as any).WebGL2RenderingContext; else (globalThis as any).WebGL2RenderingContext = prev; }
  }
});
