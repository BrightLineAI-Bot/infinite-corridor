// The deep dungeons' foes tuned to the Wayfarer (2026-12-31: every deep archetype, and Fractured packs inside one; Tim, 2026-12-30: its final bosses and foes were "laughably weak"; "they need to
// scale with your level... full on gate revenant damage and health"). deep-dungeons.ts THREEFOLD_TUNING: the final boss a whole Gate
// Revenant for her, each wing's warden half of one (a Margin Warden's share), every other foe at least `ordinary` of one by its kind;
// then its region and the Threat Sigil as for a Gate Revenant. Runtime only; a foe saved before keeps its wounds as a share.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale, threatHealth, damageTakenScale } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { tuneGatePredator } from '../src/monster-pack.ts';
import { immersionThreat } from '../src/immersion.ts';
import { RULES as MARGIN_RULES } from '../src/marginalia.ts';
import { THREEFOLD_TUNING, DEEP_TUNING, isThreefoldDeep, isTunedDeep, threefoldRank } from '../src/deep-dungeons.ts';
import { rankVitals } from '../src/fractured.ts';

const RX = 140, RY = -20, DT = 1 / 30;
const kinds = ['deep-v1', 'deep-v2:threefold'];
function wayfarer(step = 0) {
  const s = freshSave(); s.seed = 'TF-BOSSES'; s.level = 30; s.stats = { Might: 40, Finesse: 10, Focus: 10, Vigor: 30, Resolve: 20 };
  s.equipment.primary = { id: 'tf-blade', name: 'Test Blade', slot: 'primary', property: 'steady', power: 40, basePower: 40, upgradeRank: 0, affixes: [] };
  s.maxHp = s.hp = characterStats(s).maxHp; s.threatSigil = { step, carry: 0 }; return s;
}
function enter(s, kind, rx = RX, ry = RY) {
  s.session.activeDungeonId = `dungeon:${s.seed}:g${s.worldGeneration}:${rx}:${ry}:${kind}`; s.session.dungeonReturn = { rx, ry, x: 16, y: 16 };
  const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('dungeon', false); return g;
}
// What a Gate Revenant tuned for her carries here, region included (as one in a crossing): the reference every share is of.
function revenantHere(s, rx = RX, ry = RY) {
  const st = characterStats(s), rev = tuneGatePredator(Object.assign(createCombatant('gateRevenant', 0, 0, false, []), { gatePredator: true }), s, st);
  return { rev, q: immersionThreat(s, rx, ry) };
}
const shareHere = (s, share, rx = RX, ry = RY) => { const { rev, q } = revenantHere(s, rx, ry), e = { threefoldTuning: 1, maxHp: Math.round(rev.maxHp * share), hp: Math.round(rev.maxHp * share), damage: Math.round(rev.damage * share) }; return regionalScale(e, q); };
const finalOf = (g) => g.enemies.find((e) => e.dungeonRole === 'finalBoss');

const ARCHETYPES = ['deep-v1', 'deep-v2:threefold', 'deep-v2:descent', 'deep-v2:loop', 'deep-v2:flooded', 'deep-v2:fortress'];
// Every foe of a deep dungeon, each level of a multi-level one in turn.
function everyLevel(s, kind) {
  let g = enter(s, kind); const out = [...g.enemies], maps = [g.map];
  const seen = new Set([g.map.levelId]); for (const lv of (g.map.levels || []).map((l) => l.id).filter((id) => !seen.has(id))) { seen.add(lv); s.session.activeDungeonLevelId = lv; g = new Game(s, 0); g.rx = RX; g.ry = RY; g.loadArea('dungeon', false); out.push(...g.enemies); maps.push(g.map); }
  delete s.session.activeDungeonLevelId; return { enemies: [...new Map(out.map((e) => [e.id, e])).values()], maps };
}
const floorOf = (s, e, rx = RX, ry = RY) => { const { rev, q } = revenantHere(s, rx, ry), own = createCombatant(e.kind, 0, 0, false, []), ref = createCombatant(DEEP_TUNING.reference, 0, 0, false, []); return rev.maxHp * DEEP_TUNING.revenantShare.ordinary * own.maxHp / ref.maxHp * rankVitals(e).hp * q.hpMultiplier; };

test('every deep archetype: the final boss a whole Gate Revenant for her (twice a Margin Warden), each warden half of one, every foe above its floor', () => {
  assert.equal(DEEP_TUNING, THREEFOLD_TUNING); assert.equal(DEEP_TUNING.revenantShare.finalBoss, 1); assert.equal(DEEP_TUNING.revenantShare.finalBoss, 2 * MARGIN_RULES.warden.revenantShare, 'the final boss: twice a Margin Warden');
  assert.equal(DEEP_TUNING.revenantShare.warden, MARGIN_RULES.warden.revenantShare);
  const finals = new Set();
  for (const kind of ARCHETYPES) {
    const s = wayfarer(), { enemies, maps } = everyLevel(s, kind); assert.ok(maps.every(isTunedDeep), kind); if (kind.endsWith('threefold') || kind === 'deep-v1') assert.ok(isThreefoldDeep(maps[0]));
    const want = shareHere(s, 1), half = shareHere(s, .5), bosses = enemies.filter((e) => e.dungeonRole === 'finalBoss');
    assert.equal(bosses.length, 1, `${kind}: one final boss`); const [boss] = bosses; finals.add(boss.kind);
    assert.equal(boss.threefoldTuning, DEEP_TUNING.version);
    assert.equal(boss.maxHp, want.maxHp, `${kind} (${boss.kind}): its health is a Gate Revenant's here`); assert.equal(boss.hp, boss.maxHp); assert.equal(boss.damage, want.damage, `${kind}: and its blow`);
    const wardens = enemies.filter((e) => threefoldRank(e.dungeonRole) === 'warden'); if (kind.endsWith('threefold') || kind === 'deep-v1') assert.equal(wardens.length, 3, `${kind}: three wing wardens`);
    for (const w of wardens) { assert.equal(w.maxHp, half.maxHp, `${kind} ${w.id}`); assert.equal(w.damage, half.damage); }
    const foes = enemies.filter((e) => threefoldRank(e.dungeonRole) === 'ordinary' && !e.ambient && !e.passiveBehavior && !e.marginWarden && e.damage > 0);
    assert.ok(foes.length >= 8, `${kind}: its foes (${foes.length})`);
    for (const e of foes) { const floor = floorOf(s, e); assert.ok(e.maxHp >= Math.floor(floor * .98), `${kind} ${e.id}: ${e.maxHp} under its floor ${Math.round(floor)}`); }
    assert.ok(foes.some((e) => e.threefoldTuning), `${kind}: at this ring the floor lifts its foes`);
  }
  assert.ok(finals.size >= 4, `the archetypes' own bosses (${[...finals]})`);
  // An ordinary crossing is not a deep dungeon's.
  const s = wayfarer(), g = enter(s, 'room'); assert.equal(isTunedDeep(g.map), false); assert.ok(!g.enemies.some((e) => e.threefoldTuning));
});

test('Fractured packs inside a deep dungeon take the ordinary floor, their rank kept over it, never lowered; outside, as before', () => {
  const s = wayfarer(); s.fractured = 'frenzied'; const g = enter(s, 'deep-v2:loop'), packs = g.enemies.filter((e) => e.fractured && !e.fracWarden);
  assert.ok(packs.length >= 4, `Fractured packs here (${packs.length})`); assert.ok(packs.some((e) => e.fracRank), 'a ranked member among them');
  for (const e of packs) { assert.equal(e.threefoldTuning, DEEP_TUNING.version, e.id); const floor = floorOf(s, e); assert.ok(e.maxHp >= Math.floor(floor * .98) && e.maxHp <= Math.ceil(floor * 1.02) + 2, `${e.id} (${e.fracRank || 'plain'}): ${e.maxHp} at its floor ${Math.round(floor)}`); }
  const low = freshSave(); low.seed = 'TF-BOSSES'; low.level = 3; low.maxHp = low.hp = characterStats(low).maxHp; low.fractured = 'frenzied'; const g2 = enter(low, 'deep-v2:loop', 3, 1);
  for (const e of g2.enemies.filter((e) => e.fractured && !e.fracWarden)) assert.ok(e.maxHp >= Math.floor(floorOf(low, e, 3, 1) * .98), `${e.id}: never under the floor`);
  const fs = wayfarer(); fs.fractured = 'frenzied'; const plain = enter(fs, 'room'); assert.ok(plain.enemies.some((e) => e.fractured), 'packs in the crossing'); assert.ok(!plain.enemies.some((e) => e.threefoldTuning), 'a crossing\'s packs keep Fractured mode\'s own tuning');
});

test('a mid build keeps its ordinary foes where its ordinary threat puts them; the floor only lifts', () => {
  const s = freshSave(); s.seed = 'TF-BOSSES'; s.level = 4; s.maxHp = s.hp = characterStats(s).maxHp; const g = enter(s, 'deep-v2:threefold', 3, 1);
  const { rev, q } = revenantHere(s, 3, 1), ref = createCombatant(DEEP_TUNING.reference, 0, 0, false, []);
  for (const e of g.enemies.filter((e) => threefoldRank(e.dungeonRole) === 'ordinary' && !e.ambient && !e.passiveBehavior && e.damage > 0)) {
    const own = createCombatant(e.kind, 0, 0, false, []), floor = rev.maxHp * DEEP_TUNING.revenantShare.ordinary * own.maxHp / ref.maxHp * q.hpMultiplier;
    if (!e.threefoldTuning) assert.ok(e.maxHp >= Math.floor(floor * .98), `${e.id}: left to its ordinary threat only when that is above the floor`);
  }
  assert.equal(finalOf(g).maxHp, shareHere(s, 1, 3, 1).maxHp, 'the final boss is still a Gate Revenant for her');
});

test('its blows carry its tuned damage (e.damage), not a table number', () => {
  const seen = (scale) => {
    const s = wayfarer(), g = enter(s, 'deep-v2:threefold'), boss = finalOf(g), p = g.player; boss.damage = Math.round(boss.damage * scale);
    for (const t of g.map.tiles) if (Math.abs(t.x - g.map.hub.x) < 8 && Math.abs(t.y - g.map.hub.y) < 6) Object.assign(t, { blocked: false, structure: null, environment: null, elev: 0, pit: false, water: false, hazard: false });
    boss.x = g.map.hub.x + 1.5; boss.y = g.map.hub.y; boss.aggro = true; g.enemies = [boss]; g.projectiles = []; p.x = g.map.hub.x; p.y = g.map.hub.y;
    const blows = []; let now = 1000; // what she loses each frame, with nothing else here to hurt her (its shots and blows land within a frame)
    for (let i = 0; i < 12 / DT; i++) { s.maxHp = 1e8; p.hp = 1e8; p.dead = false;
      g.update(DT, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {}, aimDrag: () => null }, now += DT * 1000); if (p.hp < 1e8) blows.push(1e8 - p.hp); }
    return { boss, top: Math.max(0, ...blows), n: blows.length };
  };
  const a = seen(1), b = seen(3);
  assert.ok(a.n > 0 && b.n > 0, 'it attacks within twelve seconds');
  assert.ok(a.top >= a.boss.damage * damageTakenScale(wayfarer(), false, characterStats(wayfarer())) * .3, `its heaviest blow (${a.top} landed) is a share of its damage (${a.boss.damage})`);
  assert.ok(b.top >= a.top * 2.5, `three times the damage, about three times the blow (${a.top} -> ${b.top})`);
});

test('no double scaling: a reload, an Immersion retune and the Threat Sigil take it once', () => {
  for (const kind of kinds) {
    const s = wayfarer(2), g = enter(s, kind), boss = finalOf(g), want = shareHere(s, 1);
    assert.equal(boss.maxHp, Math.round(want.maxHp * threatHealth(2)), `${kind}: the Threat Sigil's health, as for every foe`); assert.equal(boss.damage, want.damage, 'its blow: the Sigil adds to the damage she takes, not to this');
    const vitals = (q) => q.enemies.filter((e) => e.threefoldTuning).map((e) => [e.id, e.maxHp, e.damage]).sort(), before = vitals(g);
    g.retuneImmersion(); g.applyThreatSigil(); assert.deepEqual(vitals(g), before, 'again in place: unchanged');
    g.snapshotArea(); const g2 = new Game(s, 0); g2.rx = RX; g2.ry = RY; g2.loadArea('dungeon', false); assert.deepEqual(vitals(g2), before, `${kind}: a reload`);
    g2.snapshotArea(); const g3 = new Game(s, 0); g3.rx = RX; g3.ry = RY; g3.loadArea('dungeon', false); assert.deepEqual(vitals(g3), before, `${kind}: and another`);
  }
});

test('mid-fight resume: a boss keeps its wounds as a share, and one saved before its tuning takes it once with them', () => {
  for (const kind of kinds) {
    const s = wayfarer(), g = enter(s, kind), boss = finalOf(g), max = boss.maxHp; boss.hp = Math.round(max * .4); g.snapshotArea();
    let g2 = new Game(s, 0); g2.rx = RX; g2.ry = RY; g2.loadArea('dungeon', false); let b = finalOf(g2);
    assert.equal(b.maxHp, max); assert.equal(b.hp, Math.round(max * .4), `${kind}: as it was`);
    // A journey saved mid-fight before this tuning: the old, unstamped vitals, 40% of its health left.
    const area = Object.entries(s.session.areas).find(([k]) => k.startsWith(s.session.activeDungeonId))[1], saved = area.enemies.find((e) => e.id === boss.id);
    for (const e of area.enemies) if (e.threefoldTuning) { const share = e.hp / e.maxHp; delete e.threefoldTuning; e.maxHp = 1000; e.hp = Math.round(1000 * share); e.damage = 30; }
    assert.equal(saved.hp, 400);
    g2 = new Game(s, 0); g2.rx = RX; g2.ry = RY; g2.loadArea('dungeon', false); b = finalOf(g2);
    assert.equal(b.maxHp, max, `${kind}: retuned to a Gate Revenant's health`); assert.equal(b.hp, Math.round(max * .4), 'its wounds kept as a share');
    assert.equal(b.damage, shareHere(s, 1).damage); assert.equal(b.threefoldTuning, THREEFOLD_TUNING.version);
    g2.snapshotArea(); const g3 = new Game(s, 0); g3.rx = RX; g3.ry = RY; g3.loadArea('dungeon', false); assert.equal(finalOf(g3).maxHp, max, 'once'); assert.equal(finalOf(g3).hp, Math.round(max * .4));
  }
});

// Tim's own journey (level 43, a 5,183 bar): set THREEFOLD_TIM_SAVE to the copied diagnostic (its `save`), kept out of the repository.
test('Tim\'s journey: a Threefold Deep at his ground has a final boss that takes him well over ten seconds and can end him', { skip: !process.env.THREEFOLD_TIM_SAVE || !existsSync(process.env.THREEFOLD_TIM_SAVE) }, () => {
  const raw = JSON.parse(readFileSync(process.env.THREEFOLD_TIM_SAVE, 'utf8')), base = raw.save || raw, rx = Number(base.session?.rx) || 0, ry = Number(base.session?.ry) || 0;
  for (const kind of kinds) {
    const s = migrateSave(JSON.parse(JSON.stringify(base))); s.session.paused = false; s.scenes.pending = null; s.scenes.waiting = []; s.fractured = null;
    const g = enter(s, kind, rx, ry), boss = finalOf(g), st = characterStats(s), want = revenantHere(s, rx, ry), rev = regionalScale({ ...want.rev, gatePredator: true }, want.q);
    assert.equal(boss.maxHp, Math.round(rev.maxHp * threatHealth(Number(s.threatSigil?.step) || 0)), 'a whole Gate Revenant for him');
    assert.ok(boss.damage * damageTakenScale(s, false, st) > s.maxHp, 'its blow, after his guard, is more than his bar');
    const p = g.player; for (const t of g.map.tiles) if (Math.abs(t.x - g.map.hub.x) < 8 && Math.abs(t.y - g.map.hub.y) < 6) Object.assign(t, { blocked: false, structure: null, environment: null, elev: 0, pit: false, water: false, hazard: false });
    const hp = boss.maxHp; boss.x = g.map.hub.x + 1.5; boss.y = g.map.hub.y; boss.maxHp = boss.hp = 1e12; boss.damage = 0; boss.aggro = true; g.enemies = [boss]; g.projectiles = []; p.x = g.map.hub.x; p.y = g.map.hub.y;
    let now = 1000; for (let i = 0; i < 6 / DT; i++) { p.hp = s.maxHp; const dx = boss.x - p.x, dy = boss.y - p.y, d = Math.hypot(dx, dy) || 1; s.lastAim = { x: dx / d, y: dy / d }; p.facing = dx > 0 ? 'right' : 'left';
      g.update(DT, { state: d > 1.5 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {}, aimDrag: () => null }, now += DT * 1000); }
    const dps = (1e12 - boss.hp) / 6; assert.ok(dps > 0, 'his blows land'); assert.ok(hp / dps > 10, `${kind}: ${Math.round(hp / dps)} s with his weapon (${Math.round(dps)} a second against ${hp})`);
  }
});
