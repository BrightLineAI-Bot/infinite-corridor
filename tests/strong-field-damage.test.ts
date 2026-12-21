// Strong field monsters hit harder (Tim, 2026-12-21, "yes"): monster-pack.ts STRONG_FIELD.damage 1.1 → 1.3 (version 2). Measured
// with the real Game: each lesser beast as a fresh load lays it (createEnemyFromSpawn, its region as scaleFresh gives it) against the
// stage reference builds (stages.ts BEAST_THREAT.reference: points 20 / 110 / 460, the average build), through the real packHurt and
// its defences. A matched Wayfarer is never felled from full by one blow or one grab (the grab's every cut landing).
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { ATTACK_MODULES, MONSTER_PACK, STRONG_FIELD, strongFieldTune } from '../src/monster-pack.ts';
import { CRAB, landCrabSpawns } from '../src/land-crab.ts';
import { MIRE, mireCrocSpawns } from '../src/mire-croc.ts';
import { IRON, ironCrocSpawns } from '../src/iron-croc.ts';

const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652] };
function wayfarer(points: number) {
  const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = 'SF'; s.level = level; s.perception.aperture = aperture;
  const M = Math.round(points * .5), V = Math.round(points * .25), R = points - M - V; s.stats = { Might: 1 + M, Finesse: 1, Focus: 1, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm };
  s.maxHp = s.hp = characterStats(s).maxHp; return s;
}
const flat = { tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind: 'grass', elev: 0 })), objects: [], enemySpawns: [] };
const LAY = { landCrab: landCrabSpawns, mireCroc: mireCrocSpawns, ironCroc: ironCrocSpawns };
// a grab's whole hold as a share of its move's damage (every cut, slam or tick landing)
const GRAB = { crabGrabOne: CRAB.grabOne.cuts * CRAB.grabOne.share, crabGrabTwo: CRAB.grabTwo.cuts * CRAB.grabTwo.share + CRAB.grabTwo.slams * CRAB.grabTwo.slamShare, mireRoll: MIRE.roll.ticks * MIRE.roll.share, ironClamp: IRON.clamp.ticks * IRON.clamp.share };
// The first section round `ring` holding `kind`, loaded for the build at `points`.
function meet(kind: string, points: number, ring: number) {
  for (let i = 0; i < 6000; i++) { const a = i * .013, rx = Math.round(ring * Math.cos(a)), ry = Math.round(ring * Math.sin(a)); if (!LAY[kind](flat, 'SF', rx, ry, 1).length) continue;
    const s = wayfarer(points), g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); const e = g.enemies.find((q) => q.kind === kind && q.strongField); if (e) return { g, s, e }; }
  return null;
}
// The heaviest single blow and the heaviest grab, as shares of her health, through packHurt.
function worst(g: any, s: any, e: any) {
  const hp = s.maxHp, real = (n: number) => { g.player.hp = hp; g.player.invulnerableUntil = 0; g.guardRemaining = 0; g.packHurt(e, n, { source: 'probe' }, 1e6); return (hp - g.player.hp) / hp; };
  let blow = 0, grab = 0; for (const id of MONSTER_PACK[e.kind].attacks) { const A = ATTACK_MODULES[id]; if (!(A?.damage > 0)) continue; blow = Math.max(blow, real(Math.ceil(e.damage * A.damage))); if (GRAB[id]) grab = Math.max(grab, real(Math.ceil(e.damage * A.damage * GRAB[id]))); }
  return { blow, grab };
}

test('the table: STRONG_FIELD.damage is 1.3 (version 2); strongFieldTune multiplies a blow by it', () => {
  assert.equal(STRONG_FIELD.damage, 1.3); assert.equal(STRONG_FIELD.version, 2); assert.equal(STRONG_FIELD.hp, 1.5);
  const c: any = strongFieldTune({ kind: 'landCrab', maxHp: 100, hp: 100, damage: 1000 }); assert.equal(c.damage, 1300); assert.equal(c.baseDamage, 1300);
});

test('a matched Wayfarer: harder blows, never one blow or one grab from full (landCrab, mireCroc, ironCroc)', { timeout: 600000 }, () => {
  const seen = {};
  for (const kind of Object.keys(LAY)) for (const [points, ring, lo] of [[110, 60, .07], [460, 150, .4]] as const) {
    const m = meet(kind, points, ring); assert.ok(m, `${kind} near ring ${ring}`); const { g, s, e } = m; assert.equal(e.strongVitals, STRONG_FIELD.version);
    const w = worst(g, s, e); seen[`${kind}@${points}`] = w;
    assert.ok(w.blow > lo, `${kind} ${points} pts ring ${ring}: its heaviest blow ${(w.blow * 100).toFixed(1)}% is a real threat`);
    assert.ok(w.blow < .8 && w.grab < .9, `${kind} ${points} pts ring ${ring}: blow ${(w.blow * 100).toFixed(1)}%, grab ${(w.grab * 100).toFixed(1)}%: never a one-shot`);
  }
  { const m = meet('landCrab', 20, 10); assert.ok(m); const w = worst(m.g, m.s, m.e); assert.ok(w.blow < .2 && w.grab < .25, `early: ${(w.blow * 100).toFixed(1)}% / ${(w.grab * 100).toFixed(1)}%`); }
});

test('on load: a lesser beast saved under version 1 (damage 1.1) comes back hitting at 1.3, its wounds kept', () => {
  const m = meet('ironCroc', 110, 60); assert.ok(m); const { g, e } = m; const want = e.damage, wantHp = e.maxHp;
  e.damage = Math.round(want / STRONG_FIELD.damage * 1.1); e.baseDamage = e.damage; e.strongVitals = 1; e.hp = Math.round(e.maxHp * .5); e.aggro = true;
  const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(5000))), 5500); r.rx = g.rx; r.ry = g.ry; r.loadArea('overworld', false);
  const b = r.enemies.find((q) => q.id === e.id); assert.ok(b); assert.equal(b.strongVitals, 2);
  assert.ok(Math.abs(b.damage - want) <= 1, `${b.damage} against ${want}`); assert.ok(Math.abs(b.maxHp - wantHp) <= 1); assert.ok(Math.abs(b.hp / b.maxHp - .5) < .01, 'wounds kept');
});
