// Beast trim and kept wounds (Tim, 2026-11-30, after release 1120, on the Crimson Tyrant): "Their health is too high — take it down by
// about a third"; "The world bosses can hit slightly harder, about 10% harder" ("monster damage is good"); "I think the world boss's
// health is resetting. Coming back after fighting it for ~5 minutes and its health has reset is brutal."
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { BEAST_THREAT, beastThreatReference } from '../src/stages.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, beastProfileVitals, tuneWorldBeast, BEAST_BALANCE, BEAST_ENGAGEMENT, ensureWorldBeasts } from '../src/world-beasts.ts';
import { pentagonArenaVitals, pentagonArenaRow, pentagonArenaRoster } from '../src/pentagon-arena.ts';
import { createCombatant } from '../src/combat.ts';
import { tuneGatePredator, gateRevenantVitals, GATE_REVENANT, DRAGON } from '../src/monster-pack.ts';
import { farDomainCentre } from '../src/far-realms.ts';
import { dragonRecord } from '../src/crimson-dragon.ts';

const at = (points) => { const s = freshSave(); s.statPoints = points; return s; };
// The release-1120 tuning, for comparison: endurance 4, no force.
const before = (P, points) => { const r = beastThreatReference(points);
  return { hp: Math.round(BEAST_BALANCE.hp * 4 * Math.max(Number(P.nativeHpFloor) || 0, Math.round(r.strike * P.hitsToKill + P.hpPerLevel * r.level))), damage: Math.max(1, Math.round(BEAST_BALANCE.damage * 1.35 * P.damageShare * r.toughness)) }; };

test('the trim is data: endurance 8/3 (a third off), force 1.1, version 5; lethality and the Gate Revenant unchanged', () => {
  assert.equal(BEAST_THREAT.version, 5); assert.equal(BEAST_THREAT.endurance, 8 / 3); assert.equal(BEAST_THREAT.force, 1.1); assert.equal(BEAST_THREAT.lethality, 1.35); assert.equal(BEAST_THREAT.gateVersion, 2);
  for (const points of [0, 20, 110, 460, 900, 1400]) {
    const s = at(points), r = beastThreatReference(points);
    for (const id of WORLD_BEAST_IDS) {
      const P = WORLD_BEASTS[id], v = beastProfileVitals(P, s, {}), o = before(P, points);
      assert.ok(Math.abs(v.hp - o.hp * 2 / 3) <= 1, `${points} ${id}: health ${v.hp} against ${o.hp}`);
      assert.ok(Math.abs(v.damage - o.damage * 1.1) <= 1, `${points} ${id}: blows ${v.damage} against ${o.damage}`);
      assert.equal(v.damage, Math.max(1, Math.round(BEAST_BALANCE.damage * BEAST_THREAT.lethality * BEAST_THREAT.force * P.damageShare * r.toughness)));
      const c = tuneWorldBeast(createCombatant(P.kind, 0, 0, true, []), s, id, {}); if (points >= 20 && !P.health) assert.equal(c.maxHp, v.hp, `${points} ${id}: the trimmed health is what it carries`); // a row with `health` (the Ancient Ankylosaurus: the Stalker's) carries that beast's health
    }
    assert.equal(gateRevenantVitals(s, {}).hp, Math.max(GATE_REVENANT.hpFloor, Math.round((r.hit * GATE_REVENANT.referenceHits + r.level * GATE_REVENANT.referenceLevelHp) * GATE_REVENANT.beastShare)), 'the Revenant is not a world beast');
  }
  // The Stillworks' finale: its rows' factors on top, blows ×1.1 there too (force is outside the row's lethality measure).
  const s = at(460); for (const row of pentagonArenaRoster(() => true)) { const v = pentagonArenaVitals(pentagonArenaRow(row.id), s, {}, { ring: 15 }), P = row.profile || WORLD_BEASTS[row.beast], r = beastThreatReference(460);
    const kd = Math.max(1, (row.damage || 1) / BEAST_THREAT.lethality); assert.ok(Math.abs(v.damage - BEAST_BALANCE.damage * 1.35 * 1.1 * P.damageShare * r.toughness * kd) <= 1, `${row.id} finale blows`); }
});

// A roaming beast: the Morphing Blob holding 7,2.
const blobGame = () => { const s = at(110); s.seed = 'TORMENT-RESTORE'; s.worldBeasts.morphingBlob.active = { rx: 7, ry: 2, tries: 1 }; const g = new Game(s, 0); g.rx = 7; g.ry = 2; g.loadArea('overworld', false); return g; };
const blob = (g) => g.enemies.find((e) => e.worldBeast === 'morphingBlob' && !e.dead);
const share = (e) => e.hp / e.maxHp;
const go = (g, rx, ry) => { g.rx = rx; g.ry = ry; g.loadArea('overworld', false); };

test('a roaming beast keeps its wounds inside its window: leaving, a lost snapshot, a death and a reload all find it as hurt', () => {
  const g = blobGame(), e = blob(g); assert.ok(e, 'it is there'); e.hp = Math.round(e.maxHp * .4); e.aggro = true; g.tickWorldBeasts(1 / 30);
  const q = g.save.worldBeasts.morphingBlob.active; assert.ok(Number.isFinite(q.engagedAt), 'the hunt is engaged'); assert.ok(Math.abs(q.wounds - .4) < .001 && Math.abs(q.hpShare - .4) < .001, 'its wounds and hpShare are kept every frame');
  g.snapshotArea(false); go(g, 8, 2); go(g, 7, 2); assert.ok(Math.abs(share(blob(g)) - .4) < .01, 'left and come back');
  delete g.save.session.areas[g.areaStateId()]; go(g, 7, 2); assert.ok(Math.abs(share(blob(g)) - .4) < .01, 'made again without its snapshot (before: whole unless the Wayfarer had died)');
  g.player.hp = 0; g.resolveDeath(5000, { reset() {} }); go(g, 7, 2); assert.ok(Math.abs(share(blob(g)) - .4) < .01, 'after a death');
  const s2 = migrateSave(JSON.parse(JSON.stringify(g.save))), g2 = new Game(s2, 0); go(g2, 7, 2); assert.ok(Math.abs(share(blob(g2)) - .4) < .01, 'after a reload');
  // its retreat's next section and its home ground: made again from the hunt, it is as hurt as it ran
  const flee = g2.createEnemyFromSpawn({ id: 'world-beast:morphingBlob:0:flee:1', kind: WORLD_BEASTS.morphingBlob.kind, x: 16, y: 16, boss: true, worldBeast: 'morphingBlob', retreating: true, traits: [] }, 'overworld');
  assert.ok(Math.abs(share(flee) - .4) < .01, 'a retreat leg');
  // whole again: nothing kept
  const b = blob(g2); b.hp = b.maxHp; g2.tickWorldBeasts(1 / 30); assert.equal(g2.save.worldBeasts.morphingBlob.active.hpShare, undefined); assert.equal(g2.save.worldBeasts.morphingBlob.active.wounds, undefined);
});

test('the window is fifteen minutes of play and is never restarted; once it closes the beast retreats as before', () => {
  assert.equal(BEAST_ENGAGEMENT.seconds, 900);
  const g = blobGame(), e = blob(g); e.hp = Math.round(e.maxHp * .5); e.aggro = true; g.tickWorldBeasts(1 / 30);
  const q = g.save.worldBeasts.morphingBlob.active, t0 = q.engagedAt; g.player.hp = 0; g.resolveDeath(5000, { reset() {} }); go(g, 7, 2);
  assert.equal(g.save.worldBeasts.morphingBlob.active.engagedAt, t0, 'a death does not restart it');
  g.save.playSeconds = t0 + 899; g.tickWorldBeasts(1 / 30); assert.ok(!blob(g).retreating, 'still holding at 899 s');
  g.save.playSeconds = t0 + 901; g.tickWorldBeasts(1 / 30); assert.ok(blob(g).retreating, 'gone at 901 s');
});

// The Crimson Tyrant on its Red Throne (its domain), where it comes home if you wait.
const seed = 'TRIM-THRONE';
const throneSave = () => { const s = freshSave(); s.seed = seed; s.statPoints = 460; s.perception = { ...(s.perception || {}), aperture: 1e6 }; return s; };
const tyrant = (g) => g.enemies.find((e) => e.worldBeast === 'crimsonTyrant' && !e.dead);
const comeHome = (g) => { g.domainVisit.clock = g.domainVisit.wait; g.domainTick(1 / 30); return tyrant(g); };

test('the Crimson Tyrant keeps its wounds on its throne: leaving, a death, a reload; its claim carries them into its next hunt inside the window', () => {
  const s = throneSave(), c = farDomainCentre(seed, 'crimsonTyrant'), g = new Game(s, 0); go(g, c.rx, c.ry); assert.equal(g.map.farDomain, 'crimsonTyrant');
  let t = comeHome(g); assert.ok(t, 'it comes home'); t.hp = Math.round(t.maxHp * .45); t.aggro = true; g.tickWorldBeasts(1 / 30);
  const q = s.worldBeasts.crimsonTyrant; assert.ok(Number.isFinite(q.active.engagedAt));
  g.snapshotArea(false); go(g, c.rx + 1, c.ry); go(g, c.rx, c.ry); assert.ok(Math.abs(share(tyrant(g)) - .45) < .01, 'left and come back');
  g.player.hp = 0; g.resolveDeath(5000, { reset() {} }); go(g, c.rx, c.ry); assert.ok(Math.abs(share(tyrant(g)) - .45) < .01, 'after a death off its claimed ground');
  const g2 = new Game(migrateSave(JSON.parse(JSON.stringify(g.save))), 0); go(g2, c.rx, c.ry); assert.ok(Math.abs(share(tyrant(g2)) - .45) < .01, 'after a reload');
  // a hunt that went elsewhere comes home with its wounds
  g2.save.worldBeasts.crimsonTyrant.active = { ...g2.save.worldBeasts.crimsonTyrant.active, rx: c.rx + 40, ry: c.ry }; go(g2, c.rx, c.ry); assert.ok(!tyrant(g2), 'away');
  t = comeHome(g2); assert.ok(t && Math.abs(share(t) - .45) < .01, 'summoned home as hurt');
  // its claim: a fall on ground it has claimed four times ends the hunt (Tim, 2026-11-18), but its next hunt inside the window is as hurt
  const S = g2.save, cycle = S.worldBeasts.crimsonTyrant.cycle; dragonRecord(S, c.rx, c.ry).casts = DRAGON.colonize.casts; t.hp = Math.round(t.maxHp * .3); g2.tickWorldBeasts(1 / 30); const engaged = S.worldBeasts.crimsonTyrant.active.engagedAt;
  g2.player.hp = 0; g2.resolveDeath(9000, { reset() {} }); const Q = S.worldBeasts.crimsonTyrant;
  assert.equal(Q.active, null, 'the claim ends the hunt'); assert.equal(Q.cycle, cycle + 1); assert.ok(Math.abs(Q.woundsCarry.share - .3) < .001); assert.equal(Q.woundsCarry.until, engaged + BEAST_ENGAGEMENT.seconds, 'until its window would have closed');
  assert.deepEqual(ensureWorldBeasts(migrateSave(JSON.parse(JSON.stringify(S))), false).worldBeasts.crimsonTyrant.woundsCarry, Q.woundsCarry, 'normalised and kept by a reload');
  go(g2, c.rx, c.ry); t = comeHome(g2); assert.ok(t, 'it comes back to its throne'); assert.ok(Math.abs(share(t) - .3) < .01, `its next hunt, inside the window, starts as hurt (${share(t).toFixed(3)})`);
  const T = () => S.worldBeasts.crimsonTyrant; // a load normalises the record into a new object
  assert.equal(T().woundsCarry, undefined, 'the carried wounds are now the hunt\'s own'); assert.ok(Math.abs(T().active.hpShare - .3) < .001);
  // past the window, a claim's wounds are not carried
  T().active.engagedAt = Number(S.playSeconds) || 0; t.hp = Math.round(t.maxHp * .3); g2.tickWorldBeasts(1 / 30); g2.player.hp = 0; g2.resolveDeath(12000, { reset() {} });
  assert.ok(T().woundsCarry, 'carried again'); S.playSeconds = T().woundsCarry.until + 1; go(g2, c.rx, c.ry); t = comeHome(g2); assert.ok(t); assert.equal(t.hp, t.maxHp, 'past its window it comes back whole'); assert.equal(T().woundsCarry, undefined);
});

test('a beast restored under the old tuning (version 4) takes the trim, keeping its wounds as a share', () => {
  const g = blobGame(), e = blob(g), fresh = { maxHp: e.maxHp, damage: e.damage }; e.hp = Math.round(e.maxHp * .6); g.snapshotArea(false);
  const stored = g.save.session.areas[g.areaStateId()].enemies.find((q) => q.id === e.id); Object.assign(stored, { beastTuningVersion: 4, maxHp: Math.round(fresh.maxHp * 1.5), hp: Math.round(fresh.maxHp * 1.5 * .6), damage: Math.round(fresh.damage / 1.1) });
  go(g, 7, 2); const r = blob(g); assert.equal(r.beastTuningVersion, 5); assert.equal(r.maxHp, fresh.maxHp); assert.equal(r.damage, fresh.damage); assert.ok(Math.abs(share(r) - .6) < .01);
});
