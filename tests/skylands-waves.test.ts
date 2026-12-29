// More waves, harder blows (Tim, 2026-12-29: "For Skylands, maybe they hit harder and have more waves"). skylands.ts SKY_WAVES: a
// run on islands begun from this release is stamped on its history (`skyWaves`, game.ts as the climb or the rerun begins) and takes
// the longer plan: a cloud hold of five waves (was three), a Divine Challenge of four rounds (was three), a gauntlet of five (was
// four). A run without the stamp (begun before, saved, exactly resumed) keeps the plan, and the islands, it was begun with. The
// blows: SKY_BAILIFF's shares of one Bailiff's blow (from ring 100 up) and SKY_BASE's shares of her health (below it) both raised,
// held so a par build's biggest blow stays under 40% of her health early and near 70% at ring 1000, and a full wave standing on her
// takes more than a couple of seconds to fell her (she neither dodges nor drinks).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, generatePinnedDungeon } from '../src/game.ts';
import { SKY_WAVES, SKY_MODES, SKY_ISLES, SKY_BAILIFF, SKY_BASE, skylandPlan, skyIsleCount, skyWavesPinned, stampSkyWaves, skylandWave, skylandSection, rollSkylandMode, ensureSkylands } from '../src/skylands.ts';

const BEASTS = { tremorWorm: { slain: 1 }, lightningGiant: { slain: 2 }, morphingBlob: { slain: 1 } };
const withHistory = (id: string, h: any = {}) => { const s: any = freshSave(); s.seed = id.split(':')[1]; s.worldBeasts = structuredClone(BEASTS); s.consequences.dungeons[id] = { discovered: true, bypassed: false, visits: 1, abandoned: 0, guardianDefeated: false, resolved: false, visitOpen: true, skyWave: 0, ...h }; return s; };
const sizes = (plan: any[]) => plan.map((w: any) => w.count + (w.lead ? 1 : 0));

test('the table: a round or two more a run, every round within the cap of nine at once', () => {
  assert.equal(SKY_WAVES.cloudWaves.length - SKY_MODES.cloudWaves.length, 2);
  assert.equal(SKY_WAVES.rushRounds.length - SKY_MODES.rushRounds.length, 1);
  assert.equal(SKY_WAVES.gauntletCloud + SKY_WAVES.gauntletRounds.length - (SKY_MODES.gauntletCloud + SKY_MODES.gauntletRounds.length), 1);
  for (const w of SKY_WAVES.cloudWaves) assert.ok(w.count >= 1 && w.count <= SKY_ISLES.maxFoes && Array.isArray(w.traits));
  for (const n of [...SKY_WAVES.rushRounds, ...SKY_WAVES.gauntletRounds]) assert.ok(n >= 1 && n <= SKY_ISLES.maxFoes);
  assert.ok(Object.isFrozen(SKY_WAVES) && Object.isFrozen(SKY_WAVES.cloudWaves) && Object.isFrozen(SKY_WAVES.cloudWaves[0].traits));
});

test('a stamped run takes the longer plan at every Ascension and pact, never past nine at once; the same seed, the same waves', () => {
  const extra: any = { cloud: 2, rush: 1, gauntlet: 1 };
  for (const mode of ['cloud', 'rush', 'gauntlet']) for (const t of [0, 3, 6, 9]) for (const pact of [null, { round: 3 }, { lighten: 1 }]) {
    const id = `skyland:W:4,-2:m${mode}:v3:t${t}:r5`, old = skylandPlan(id, withHistory(id), 'hollowMarshal', pact), s = withHistory(id, { skyWaves: SKY_WAVES.version }), plan = skylandPlan(id, s, 'hollowMarshal', pact);
    assert.equal(plan.length - old.length, extra[mode], `${mode} t${t} ${JSON.stringify(pact)}: ${sizes(old)} -> ${sizes(plan)}`);
    assert.ok(sizes(plan).every((n) => n >= 1 && n <= SKY_ISLES.maxFoes), `${mode} t${t}: ${sizes(plan)}`); assert.equal(plan.filter((w: any) => w.lead).length, 1, 'one lead');
    assert.equal(JSON.stringify(skylandPlan(id, withHistory(id, { skyWaves: SKY_WAVES.version }), 'hollowMarshal', pact)), JSON.stringify(plan), 'deterministic');
    const n = skyIsleCount(id, s); assert.ok(n >= SKY_ISLES.count[0] && n <= SKY_ISLES.count[1]);
    for (let w = 0; w < plan.length; w++) { const open = Array.from({ length: 64 }, (_, i) => ({ x: 4 + (i % 8) * 2, y: 4 + Math.floor(i / 8) * 2 })), a = skylandWave(id, w, open, { x: 12, y: 12 }, 'hollowMarshal', plan), b = skylandWave(id, w, open, { x: 12, y: 12 }, 'hollowMarshal', plan);
      assert.ok(a.length <= SKY_ISLES.maxFoes); assert.equal(JSON.stringify(a), JSON.stringify(b)); }
  }
  // tier 0, no pact: cloud 6 5 5 4 3 (the lead takes the fourth), rush 1 2 2 3, gauntlet 6 5 2 2 3
  const at = (mode: string) => { const id = `skyland:W:4,-2:m${mode}:v3:t0:r5`; return skylandPlan(id, withHistory(id, { skyWaves: SKY_WAVES.version })).map((w: any) => w.count); };
  assert.deepEqual(at('cloud'), [6, 5, 5, 4, 3]); assert.deepEqual(at('rush'), [1, 2, 2, 3]); assert.deepEqual(at('gauntlet'), [6, 5, 2, 2, 3]);
});

test('the stamp: only a fresh run on islands; an annex skyway, a release 571 arena, a cleared run or a stamp of another version are left alone', () => {
  assert.equal(stampSkyWaves({}, 'skyland:S:1,1:mcloud:v3:t0:r1').skyWaves, SKY_WAVES.version);
  assert.equal(stampSkyWaves({}, 'skyland:S:1,1:mrush:v2:t0:r1').skyWaves, SKY_WAVES.version);
  for (const id of ['skyland:S:1,1:mannexa:t0:r1', 'skyland:S:1,1:t0:r1', 'overworld:1,1']) assert.equal(stampSkyWaves({}, id).skyWaves, undefined, id);
  assert.equal(stampSkyWaves({ resolved: true }, 'skyland:S:1,1:mcloud:v3:t0:r1').skyWaves, undefined);
  const id = 'skyland:S:1,1:mcloud:v3:t0:r1'; assert.equal(skyWavesPinned(id, withHistory(id)), false); assert.equal(skyWavesPinned(id, withHistory(id, { skyWaves: 'x' })), false); assert.equal(skyWavesPinned(id, withHistory(id, { skyWaves: 1 })), true);
  const annex = 'skyland:S:1,1:mannexa:t0:r1'; assert.equal(JSON.stringify(skylandPlan(annex, withHistory(annex, { skyWaves: 1 }))), JSON.stringify(skylandPlan(annex, withHistory(annex))), 'the annex keeps its skyways');
});

test('runs without the stamp regenerate byte for byte (108 :v3 runs, digested on main at 286f92ecd0 before this change)', () => {
  const d = createHash('sha256'); let n = 0;
  for (const seed of ['SKY', 'WAVES']) for (let r = 1; r <= 6; r++) for (const mode of ['rush', 'cloud', 'gauntlet']) for (const t of [0, 3, 7]) {
    const id = `skyland:${seed}:${r * 3},${-r}:m${mode}:v3:t${t}:r${r}`, q: any = withHistory(id, { skyWave: 1 }); q.seed = seed;
    const m: any = generatePinnedDungeon(q, id); n++;
    d.update(JSON.stringify([id, m.width, m.height, m.tiles, m.objects, m.enemySpawns, m.skyPlan, m.name, m.entry, m.objective, m.skyIsles, m.layout, m.landscape ?? null]));
  }
  assert.equal(n, 108); assert.equal(d.digest('hex'), 'fdfb66d3320c077321db1e93a953da5d158acfea5a1dd50ec7bb93336d223660');
});

test('exact resume: a run begun before keeps its three waves and three islands; a stamped one its five, through a snapshot', () => {
  for (const [stamp, waves] of [[false, 3], [true, 5]] as any) {
    const id = 'skyland:RES:7,2:mcloud:v3:t0:r3', s: any = withHistory(id, { skyWave: 1, ...(stamp ? { skyWaves: SKY_WAVES.version } : {}) }); s.seed = 'RES';
    Object.assign(s.session, { area: 'dungeon', rx: 7, ry: 2, x: 0, y: 0, activeDungeonId: id, dungeonReturn: { rx: 7, ry: 2, x: 16, y: 16 } });
    const g: any = new Game(s, 1000); assert.equal(g.map.skyPlan.length, waves); assert.equal(g.map.skyIsles.length, Math.min(SKY_ISLES.count[1], Math.max(SKY_ISLES.count[0], waves)));
    const live = g.enemies.filter((e: any) => !e.dead).map((e: any) => e.id).sort(); assert.ok(live.length >= 2 && live.every((q: string) => q.includes(':w1:')), 'the second round stands');
    const back: any = new Game(migrateSave(structuredClone(g.exportSnapshot(2000))), 2000);
    assert.equal(back.map.skyPlan.length, waves); assert.equal(JSON.stringify(back.map.tiles), JSON.stringify(g.map.tiles)); assert.equal(back.save.consequences.dungeons[id].skyWaves, stamp ? SKY_WAVES.version : undefined);
    assert.deepEqual(back.enemies.filter((e: any) => !e.dead).map((e: any) => e.id).sort(), live);
  }
});

// ------------------------------------------------------------------------------------------------ the climb and the rerun stamp
const hasStair = (x: number, y: number) => { const s: any = freshSave(); s.seed = 'SKY'; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld'); return g.map.objects.some((o: any) => o.kind === 'skyStair'); };
let stairAt: any = null; const stair = () => { for (let r = 14; r < 60 && !stairAt; r++) for (let x = -r; x <= r && !stairAt; x++) { const y = r - Math.abs(x); if (skylandSection('SKY', x, y) && hasStair(x, y)) stairAt = [x, y]; } return stairAt; };
test('a climb and a rerun begun now are stamped and fight the longer plan, every round of it, to the clear', () => {
  const [rx, ry] = stair(), s: any = freshSave(); s.seed = 'SKY'; s.skylands = { sigils: 0, best: 3, runs: 0, clears: 0 };
  let run = 1; while (rollSkylandMode('SKY', { rx, ry }, run) !== 'cloud') run++; s.skylands.runs = run - 1;
  const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld'); const st = g.map.objects.find((o: any) => o.kind === 'skyStair');
  g.player.x = st.x; g.player.y = st.y; if (st.disc) g.skyLevel = st.elev; assert.ok(g.interact('ascend:0', st.id).ok);
  const id = g.areaId(); assert.equal(s.consequences.dungeons[id].skyWaves, SKY_WAVES.version); assert.equal(g.map.skyPlan.length, SKY_WAVES.cloudWaves.length); assert.equal(g.map.skyIsles.length, 5);
  const move = { state: { x: 0, y: 0 }, consume: () => false, held: () => false }; let t = 1000, most = 0, rounds = 0; g.player.invulnerableUntil = 1e15;
  for (let k = 0; k < 12 && !s.consequences.dungeons[id]?.resolved; k++) { const live = g.enemies.filter((e: any) => !e.dead); if (live.length) { rounds++; most = Math.max(most, live.length); } for (const e of g.enemies) { e.hp = 0; e.dead = true; g.defeatEnemy(e); } for (let i = 0; i < 60; i++) { t += 50; g.update(.05, move, t); } }
  assert.equal(s.consequences.dungeons[id].resolved, true); assert.equal(rounds, SKY_WAVES.cloudWaves.length, 'five waves fought'); assert.ok(most <= SKY_ISLES.maxFoes, `${most} at once`);
  ensureSkylands(s).viscera = 9; assert.ok(g.rerunSkyland().ok); const next = g.areaId(); assert.notEqual(next, id); assert.equal(s.consequences.dungeons[next].skyWaves, SKY_WAVES.version, 'the rerun is stamped too');
  assert.equal(g.map.skyPlan.length, SKY_WAVES.cloudWaves.length);
});

// ------------------------------------------------------------------------------------------------ the blows
const STAGE: any = { 20: [10, 12, 10, 400], 900: [100, 109, 100, 39652] };
function arena(points: number, ring: number) {
  const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `SKY-WAVES-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * .5), V = Math.round(points * .25), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; s.worldBeasts = structuredClone(BEASTS);
  const g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; return { g, s };
}
// A whole wave of a stamped run on a par build at her real health, standing and swinging (no dodge, no potion): her biggest blow,
// and when she falls (-1: she stood the `max` seconds or cleared it).
function wave(points: number, ring: number, mode: string, w: number, max = 6) {
  const { g, s } = arena(points, ring), id = `skyland:${s.seed}:${g.rx},${g.ry}:m${mode}:v3:t0:r1`; s.consequences.dungeons[id] = { discovered: true, skyWave: 0, skyWaves: SKY_WAVES.version };
  const plan = skylandPlan(id, s), open = g.map.tiles.filter((t: any) => t.x >= 4 && t.x <= 27 && t.y >= 4 && t.y <= 27).map((t: any) => ({ x: t.x, y: t.y })), area = g.areaId; g.areaId = () => id;
  const foes = skylandWave(id, w, open, { x: 20, y: 16 }, 'hollowMarshal', plan).map((sp: any) => { const c = g.createEnemyFromSpawn(sp, 'dungeon'); g.scaleSkyFoe(c); c.aggro = true; g.enemies.push(c); return c; }); g.areaId = area;
  const p = g.player; p.x = 10; p.y = 16; p.hp = s.maxHp; let now = 1000, t = 0, big = 0, fell = -1; const dt = 1 / 30;
  { let hv = p.hp; Object.defineProperty(p, 'hp', { get: () => hv, set: (v) => { const l = hv - v; if (l > 0 && l < 1e8) big = Math.max(big, l); if (v <= 0 && fell < 0) fell = t; hv = v; }, configurable: true }); }
  for (; t < max && fell < 0 && foes.some((e: any) => !e.dead && e.hp > 0); t += dt) { now += 1000 * dt;
    const c = foes.filter((e: any) => !e.dead && e.hp > 0).sort((a: any, b: any) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0], dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1;
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k: string) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0;
    p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); for (const e of foes) { e.x = Math.max(3, Math.min(28, e.x)); e.y = Math.max(3, Math.min(28, e.y)); } }
  return { big: big / s.maxHp, fell, n: foes.length };
}
test('harder blows: the shares raised over release 1506\'s and 688\'s', () => {
  assert.ok(SKY_BAILIFF.winged.damage > .25 && SKY_BAILIFF.keeper.damage > .3 && SKY_BAILIFF.echo.damage > .35);
  assert.ok(SKY_BASE.winged.damageShare > .08 && SKY_BASE.keeper.damageShare > .12 && SKY_BASE.echo.damageShare > .15);
  assert.ok(SKY_BAILIFF.winged.hp >= 1, 'every foe still at least one Bailiff');
});
for (const [points, ring, stage, cap] of [[20, 8, 'early', .4], [900, 1000, 'endgame (ring 1000)', .72]] as any) {
  test(`a full wave, ${stage}: no blow past ${cap * 100}% of a par build's health, and no fall in under two seconds`, { timeout: 600000 }, () => {
    const rows = [];
    for (const [mode, w] of [['cloud', 0], ['cloud', 3], ['rush', 3], ['gauntlet', 4]] as any) { const R = wave(points, ring, mode, w);
      rows.push(`${mode} w${w} (${R.n}) ${(R.big * 100).toFixed(0)}%${R.fell >= 0 ? ` fell ${R.fell.toFixed(1)} s` : ''}`);
      assert.ok(R.big < cap, `${stage} ${mode} wave ${w}: biggest blow ${(R.big * 100).toFixed(0)}%`); assert.ok(R.fell < 0 || R.fell >= 2, `${stage} ${mode} wave ${w}: fell in ${R.fell.toFixed(1)} s`); }
    console.log(`  skylands waves ${stage}: ${rows.join(', ')}`);
  });
}
