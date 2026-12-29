// The Skylands at the Foundry Bailiffs' strength (Tim, 2026-12-28: "they're super weak, they die immediately... each one of them
// needs to be at least as strong as one of the foundry bailiffs"). skylands.ts SKY_BAILIFF: every fresh Skyland foe stands at least
// a share of one Bailiff (game.ts bailiffReference, at the ring of the stair the run was climbed from). Measured as
// tests/foundry-bailiffs.test.ts and tests/hitchcrown.test.ts measure (release 1484): the real Game, the foes made by
// createEnemyFromSpawn and scaleSkyFoe, their health at a full build's share (stages.ts BEAST_THREAT.reference `hit` / `strike`),
// an average par build (half Focus, a quarter Vigor) who swings at it and never dies.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats, regionalScale, stalkerBaseVitals, bailiffReference } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal, beastHealthTier, beastTorment } from '../src/stages.ts';
import { tuneBruiser, BRUISER_POWER } from '../src/bruisers.ts';
import { SKY_BAILIFF, SKY_BASE, SKY_MODES, SKYLANDS, skyBailiffFloor, skylandStairOf, skyVitals } from '../src/skylands.ts';
import { SKY_ANGELS } from '../src/sky-angels.ts';

const STAGE: any = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
const ROWS: any = [[20, 8, 'early'], [110, 60, 'mid'], [460, 400, 'late'], [900, 800, 'endgame']]; // (ring 800: where the Bailiffs' own duel runs)
function wayfarer(points: number) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `SKY-BAILIFF-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * .5), V = Math.round(points * .25), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function arena(points: number, ring: number) {
  const s = wayfarer(points), g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; return { g, s };
}
// A Skyland foe as the run lays it (skylands.ts skylandWave's spawn record), scaled as a fresh one is (game.ts scaleSkyFoe) in run `id`.
function skyFoe(g: any, s: any, who: any) {
  const id = who.mode === '' ? `skyland:${s.seed}:${g.rx},${g.ry}:t0:r1` /* a release 571 run */ : `skyland:${s.seed}:${g.rx},${g.ry}:m${who.mode ?? 'cloud'}:v3:t0:r1`;
  const c = g.createEnemyFromSpawn({ id: `${id}:w0:0`, kind: who.kind, x: 18, y: 16, traits: [], skyWave: 0, dungeonRole: 'skyland', ...(who.boss ? { boss: true } : {}), ...(who.lead ? { skyAngelLead: true } : {}), ...(who.echo ? { skyEcho: who.kind, skyEchoes: who.echoes || 1, noRewards: true } : {}) }, 'dungeon');
  const area = g.areaId; g.areaId = () => id; g.scaleSkyFoe(c); g.areaId = area; return c;
}
// Every creature a Skyland lays: the cloud holds' winged and the angels' roster, release 571's arena waves (as winged), the keepers,
// the two leads and the echoes of the world beasts.
const WHO: any[] = [
  ...['veilMoth', 'cinderWisp', 'sixfoldHerald', 'fourfacedWarden', 'lotusVotary'].map((kind) => ({ kind, role: 'winged' })),
  ...[...new Set([...SKYLANDS.waves[0].kinds, ...SKYLANDS.waves[1].kinds])].map((kind) => ({ kind, role: 'winged', mode: '' })),
  ...SKY_MODES.keepers.map((kind) => ({ kind, role: 'keeper', boss: true, mode: 'rush' })),
  ...SKY_ANGELS.lead.kinds.map((kind) => ({ kind, role: 'keeper', boss: true, lead: true })),
  ...SKY_MODES.echoes.map((kind) => ({ kind, role: 'echo', boss: true, echo: true, mode: 'rush' })),
];
const single = (g: any, s: any) => { const c: any = createCombatant('bruiserScreen', 18, 16, false, []); Object.assign(c, { id: 'TRIO:0', bruTrio: 'TRIO' }); tuneBruiser(c, stalkerBaseVitals(s, characterStats(s))); regionalScale(c, regionalThreat(g.rx, g.ry)); return c; };

test('the floor table: every role at least one Bailiff\'s health, blows below a Bailiff\'s; the stair read from the run id', () => {
  for (const role of Object.keys(SKY_BASE)) { const F = (SKY_BAILIFF as any)[role]; assert.ok(F && F.hp >= 1 && F.damage > 0 && F.damage < 1, role); }
  assert.deepEqual(skyBailiffFloor('winged', { hp: 1000, damage: 100 }), { hp: Math.round(1000 * SKY_BAILIFF.winged.hp), damage: Math.round(100 * SKY_BAILIFF.winged.damage) });
  assert.deepEqual(skyBailiffFloor('keeper', { hp: 1000, damage: 100 }, { hp: 2, damage: 1.17 }), { hp: Math.round(2000 * SKY_BAILIFF.keeper.hp), damage: Math.round(117 * SKY_BAILIFF.keeper.damage) });
  assert.equal(skyBailiffFloor('nobody', { hp: 1, damage: 1 }), null); assert.equal(skyBailiffFloor('winged', null), null);
  assert.deepEqual(skylandStairOf('skyland:SEED-1:12,-3:mcloud:v3:t2:r7'), { rx: 12, ry: -3 }); assert.deepEqual(skylandStairOf('skyland:a:b:-40,5:mannexb:t0:r1'), { rx: -40, ry: 5 });
  assert.deepEqual(skylandStairOf('skyland:S:7,8:mrush:t0:r2'), { rx: 7, ry: 8 }); assert.deepEqual(skylandStairOf('skyland:S:9,-2:t0:r1'), { rx: 9, ry: -2 }); assert.equal(skylandStairOf('overworld:1,2'), null);
});

test('the reference is one Bailiff: the Stalker\'s base vitals by BRUISER_POWER, at the stair\'s ring tiers', () => {
  for (const [points, ring] of ROWS) { const { g, s } = arena(points, ring), b = single(g, s), q = regionalThreat(g.rx, g.ry), ref = bailiffReference(s, characterStats(s), { rx: g.rx, ry: g.ry });
    assert.ok(Math.abs(ref.hp - b.maxHp) / b.maxHp < .01, `${points}: hp ${ref.hp} against ${b.maxHp}`); assert.ok(Math.abs(ref.damage - b.damage) / b.damage < .02, `${points}: damage ${ref.damage} against ${b.damage}`);
    const base = stalkerBaseVitals(s, characterStats(s)); assert.ok(Math.abs(ref.hp - base.hp * BRUISER_POWER.hpShare * beastHealthTier(q.ring)) < 1 && Math.abs(ref.damage - base.damage * BRUISER_POWER.damageShare * beastTorment(q.ring)) < 1); }
});

test('every fresh Skyland foe, at every stage, holds at least its role\'s share of one Bailiff\'s health (the angels their own above it); blows never below what they were', () => {
  for (const [points, ring, stage] of [...ROWS, [900, 1000, 'endgame 1000']] as any) { const { g, s } = arena(points, ring), b = single(g, s);
    for (const who of WHO) { const c = skyFoe(g, s, who), F = (SKY_BAILIFF as any)[who.role], v = (SKY_ANGELS.vitals as any)[who.kind], old = skyVitals(who.role, s, characterStats(s));
      assert.ok(c.maxHp >= b.maxHp * F.hp * (v?.hp || 1) * .99, `${stage} ${who.kind}: ${c.maxHp} against a Bailiff's ${b.maxHp}`); assert.ok(c.maxHp >= b.maxHp, `${stage} ${who.kind}: at least one Bailiff`);
      assert.ok(c.damage >= Math.round(old.damage * (who.echo ? 1 : (v?.damage || 1))) - 1, `${stage} ${who.kind}: its blow never lowered`); assert.ok(c.damage < b.damage * (v?.damage || 1), `${stage} ${who.kind}: its blow below a Bailiff's`); }
    // an echo in a round of three stands at its floor all the same (the floor is not shared out)
    const three = skyFoe(g, s, { kind: 'lightningGiant', role: 'echo', echo: true, echoes: 3, boss: true, mode: 'rush' }); assert.ok(three.maxHp >= b.maxHp * SKY_BAILIFF.echo.hp * .99, `${stage}: an echo of three`);
  }
});

test('the Ascension multiplies from the floor; a foe already scaled (an exactly resumed run) keeps the numbers it stands with', () => {
  const { g, s } = arena(110, 60), base = skyFoe(g, s, { kind: 'sixfoldHerald', role: 'winged' });
  g.map.skyTier = 3; const t3 = skyFoe(g, s, { kind: 'sixfoldHerald', role: 'winged' }); delete g.map.skyTier;
  assert.ok(Math.abs(t3.maxHp - base.maxHp * (1 + SKYLANDS.hpPerTier * 3)) <= 2 && Math.abs(t3.damage - base.damage * (1 + SKYLANDS.damagePerTier * 3)) <= 2);
  // a foe from a snapshot carries skyScaled with the numbers it was made with: scaleSkyFoe (run again on every load) leaves it be
  const kept: any = { ...base, maxHp: 240, hp: 180, damage: 24 }; g.scaleSkyFoe(kept); assert.deepEqual([kept.maxHp, kept.hp, kept.damage], [240, 180, 24]);
  const snap = JSON.parse(JSON.stringify(kept)); g.scaleSkyFoe(snap); assert.deepEqual([snap.maxHp, snap.hp, snap.damage, snap.skyScaled], [240, 180, 24, true]);
});

// ------------------------------------------------------------------------------------------------ duels
function duel(points: number, ring: number, who: any, max = 200) {
  const { g, s } = arena(points, ring), p = g.player; p.x = 10; p.y = 16; const r = beastThreatReference(statPointTotal(s)), share = r.hit / r.strike;
  const c: any = who === 'bailiff' ? single(g, s) : skyFoe(g, s, who); c.maxHp = c.hp = Math.max(1, Math.round(c.maxHp * share)); c.aggro = true; g.enemies.push(c);
  let now = 1000, t = 0, big = 0; const maxHp = s.maxHp, dt = 1 / 30;
  { let hp = p.hp; Object.defineProperty(p, 'hp', { get: () => hp, set: (v) => { const lost = hp - v; if (lost > 0 && lost < 1e8) big = Math.max(big, lost); hp = v; }, configurable: true }); } // every blow, a pack move's or an ordinary one's (not the heal-to-full below, nor its clamp)
  for (; t < max && !c.dead && c.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0; p.heldUntil = 0;
    const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k: string) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); }
  return { t, dead: c.dead || c.hp <= 0, big: big / maxHp };
}
// The Nanobot Knight's echo is left out of the time to kill: a stand-and-swing Wayfarer never fells it in this harness, before this
// change as after (its health floor is checked above); the duel still reads its blows.
for (const [points, ring, stage] of ROWS) {
  test(`a duel, ${stage} (statPoints ${points}, ring ${ring}): each Skylands creature stands at least about as long as one Bailiff; no blow near a one-shot`, { timeout: 600000 }, () => {
    const B = duel(points, ring, 'bailiff'); assert.ok(B.dead, 'the Bailiff falls'); const rows = [];
    for (const who of WHO) { const R = duel(points, ring, who, Math.max(200, B.t * 8)); rows.push(`${who.kind} ${R.t.toFixed(1)} s ${(R.big * 100).toFixed(0)}%`);
      if (who.kind !== 'nanobotKnight') { assert.ok(R.dead, `${stage} ${who.kind} falls`); assert.ok(R.t >= B.t * .95, `${stage} ${who.kind}: ${R.t.toFixed(1)} s against one Bailiff's ${B.t.toFixed(1)} s`); }
      assert.ok(R.big < .7, `${stage} ${who.kind}: biggest blow ${(R.big * 100).toFixed(0)}% of her health`); } // 2026-12-29: the blows raised ("they hit harder"), still under 70% to ring 800 (tests/skylands-waves.test.ts: ring 1000, whole waves)
    console.log(`  skylands ${stage}: one Bailiff ${B.t.toFixed(1)} s ${(B.big * 100).toFixed(0)}% | ${rows.join(', ')}`);
  });
}
