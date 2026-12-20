// Illusion hits (Tim, 2026-12-20: "I'm not able to attack some enemies… the tall ones that have swords"). A Mirror Shade's copies
// (monster-pack mirrorClones, made by Game.packWorld's spawnIllusion: `illusion`, 1 HP, noRewards) break in one hit from the
// Moon Phase, the Greatbow and the Architect's Compass, as from any weapon, and the break earns nothing: no gauge, use, mark,
// landed hit, research, experience or marks. And a body blow's auto aim (pickMeleeTarget with the Wayfarer's level, as
// Game.meleeAimAt calls it) never picks a foe two or more levels away, which its swing could never reach.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickMeleeTarget, ELEVATION_REACH, AUTO_AIM, TARGET_LOCK } from '../src/game.ts';
import { moonbeamItem } from '../src/moonbeam-find.ts';
import { greatbowMarked } from '../src/greatbow.ts';
import { arena as gourdArena, foe, frame, run } from './gourd-helpers.ts';
import { arena as bowArena, hold as bowHold } from './greatbow-helpers.ts';
import { GREATBOW } from '../src/greatbow.ts';
import { arena as compassArena, tap as compassTap } from './compass-helpers.ts';

// The Shade far off in a corner (it never acts: pinned, no attacks); a copy of it made by the real spawnIllusion at (x, y).
function shadeAndCopy(r: any, x: number, y: number) {
  const owner = Object.assign(foe('mirrorShade', 26, 26, 'shade', 5000), { packAttacks: [], packBossAttacks: [] });
  r.g.enemies = [owner];
  const copy = r.g.packWorld(1 / 60, r.clock.t).spawnIllusion(owner, x, y, 0);
  Object.assign(copy, { speedMultiplier: 1e-6, packAttacks: [], damage: 0, cooldown: 99 });
  return { owner, copy };
}
// Every on-hit credit path a real blow takes (Game.landHit: glyph procs, Echo hits, stacks, landed counts) and the rewards.
function watch(g: any, s: any) {
  const landed: string[] = [], land = g.landHit.bind(g);
  g.landHit = (e: any, ...rest: any[]) => { landed.push(String(e?.id)); return land(e, ...rest); };
  const before = { xp: s.xp, marks: s.currency, kills: JSON.stringify(s.codex?.kills || {}), creatures: JSON.stringify(s.codex?.creatures || {}) };
  return () => ({ landed, xp: s.xp - before.xp, marks: s.currency - before.marks, kills: JSON.stringify(s.codex?.kills || {}) !== before.kills, creatures: JSON.stringify(s.codex?.creatures || {}) !== before.creatures });
}
const nothingEarned = (seen: any, copy: any, what: string) => {
  assert.equal(seen.landed.includes(String(copy.id)), false, `${what}: the break is no landed hit`);
  assert.equal(seen.xp, 0, `${what}: no experience`); assert.equal(seen.marks, 0, `${what}: no marks`);
  assert.equal(seen.kills, false, `${what}: no research kill`); assert.equal(seen.creatures, false, `${what}: no Bestiary entry`);
};

test('Moon Phase: a tap breaks a Mirror Shade copy in one hit, with no gauge, use or credit; a real foe still fills the gauge', () => {
  const r: any = gourdArena({ foeAt: 30 }); r.s.equipment.primary = moonbeamItem(r.s); r.g.player.attackReadyAt = 0;
  const { g, s, clock } = r, { owner, copy } = shadeAndCopy(r, 11.3, 10);
  s.moonbeam.gauge = 0; s.moonbeam.uses = 0; const seen = watch(g, s);
  assert.equal(g.moonbeamEligible(copy), false, 'the copy is still no target'); assert.equal(g.illusionBreakable(copy), true);
  g.primaryAttack(clock.t, { x: 1, y: 0 }); run(g, clock, 300);
  assert.equal(copy.dead, true, 'the copy broke'); assert.ok(copy.hp <= 0);
  assert.equal(s.moonbeam.gauge, 0, 'no gauge for a copy'); assert.equal(s.moonbeam.uses, 0);
  nothingEarned(seen(), copy, 'Moon Phase'); assert.equal(owner.hp, owner.maxHp, 'the Shade itself untouched');
  // The same tap on the Shade's real body builds the moon as before.
  Object.assign(owner, { x: 11.3, y: 10 }); run(g, clock, 400); g.primaryAttack(clock.t, { x: 1, y: 0 }); run(g, clock, 300);
  assert.ok(owner.hp < owner.maxHp && s.moonbeam.gauge > 0, 'a real foe is struck and credited');
});

test('Moon Phase: an empowered cut breaks a copy without spending a use', () => {
  const r: any = gourdArena({ foeAt: 30 }); r.s.equipment.primary = moonbeamItem(r.s); r.g.player.attackReadyAt = 0;
  const { g, s, clock } = r, { copy } = shadeAndCopy(r, 11.3, 10);
  s.moonbeam.uses = 5; s.moonbeam.gauge = 0; const seen = watch(g, s);
  g.primaryAttack(clock.t, { x: 1, y: 0 }); run(g, clock, 400);
  assert.equal(copy.dead, true); assert.equal(s.moonbeam.uses, 5, 'breaking a copy is not a landed empowered cut');
  nothingEarned(seen(), copy, 'empowered Moon Phase');
});

test('Greatbow: an arrow breaks a Mirror Shade copy in one hit, marks nothing and credits nothing', () => {
  const r: any = bowArena({ foeAt: 30 }), { g, s, clock } = r, { copy } = shadeAndCopy(r, 13, 10); const seen = watch(g, s);
  assert.equal(g.greatbowEligible(copy), false, 'never the bow\'s target');
  frame(g, clock, 'attack', 'attack'); frame(g, clock); run(g, clock, 600); // the tap's volley along the aim
  assert.equal(copy.dead, true, 'the volley broke the copy');
  assert.equal(greatbowMarked(g, copy), false); nothingEarned(seen(), copy, 'Greatbow volley');
  // The light arrow (a lone, marking arrow) also stops in a copy and breaks it, laying no mark.
  const r2: any = bowArena({ foeAt: 30 }), b = shadeAndCopy(r2, 13, 10), seen2 = watch(r2.g, r2.s);
  bowHold(r2.g, r2.clock, (GREATBOW.hold.grace + GREATBOW.hold.light + .05) * 1000); run(r2.g, r2.clock, 600);
  assert.equal(b.copy.dead, true, 'the light arrow broke the copy'); assert.equal(greatbowMarked(r2.g, b.copy), false);
  nothingEarned(seen2(), b.copy, 'Greatbow light arrow'); assert.equal(b.owner.hp, b.owner.maxHp);
});

test("Architect's Compass: the tap's slash breaks a Mirror Shade copy in one hit and credits nothing", () => {
  const r: any = compassArena({ foeAt: 30 }), { g, s, clock } = r, { owner, copy } = shadeAndCopy(r, 11, 10); const seen = watch(g, s);
  assert.equal(g.compassEligible(copy), false, 'never the compass\'s target');
  compassTap(g, clock);
  assert.equal(copy.dead, true, 'the slash broke the copy'); nothingEarned(seen(), copy, 'Compass'); assert.equal(owner.hp, owner.maxHp);
});

test('illusions break only where they can be struck: hidden, untargetable or far below, a copy is left alone', () => {
  const r: any = gourdArena({ foeAt: 30 }), { g } = r, { copy } = shadeAndCopy(r, 11.3, 10);
  for (const flag of ['hidden', 'untargetable', 'farBelow']) { copy[flag] = true; assert.equal(g.breakIllusion(copy), false, flag); assert.equal(copy.dead, false); copy[flag] = false; }
  const real = foe('ashling', 12, 10, 'real', 50); g.enemies.push(real);
  assert.equal(g.breakIllusion(real), false, 'never a real foe'); assert.equal(real.hp, 50);
  assert.equal(g.breakIllusion(copy), true); assert.equal(copy.dead, true); assert.equal(g.breakIllusion(copy), false, 'once');
});

// A flat floor with a two-level ledge just ahead of the Wayfarer (tiles x 11-13, y 9-11), on a landscape section.
function ledgeRoom() {
  const r: any = gourdArena({ foeAt: 30 }), { g } = r;
  g.map.landscape = { v: 1 };
  for (const t of g.map.tiles) t.elev = t.x >= 11 && t.x <= 13 && t.y >= 9 && t.y <= 11 ? ELEVATION_REACH.levels : 0;
  const up = foe('ashling', 11.3, 10, 'on-ledge', 500), behind = foe('ashling', 8.7, 10.2, 'behind', 500);
  g.enemies = [up, behind]; g.player.facing = 'right'; return { ...r, up, behind };
}

test('melee auto aim: a foe two levels up is skipped for a reachable one; spells (no level) pick as before', () => {
  const { g, up, behind } = ledgeRoom(), w = 32, reach = 1.4;
  assert.equal(g.playerLevel(), 0); assert.equal(g.bodyReach(up), false, 'a swing never lands two levels up'); assert.equal(g.bodyReach(behind), true);
  const old = pickMeleeTarget(g.player, g.enemies, g.map, w, reach + AUTO_AIM.meleeExtra, reach + TARGET_LOCK.meleeSlack, reach);
  assert.equal(old?.e.id, 'on-ledge', 'without the level (as before, and as spells pick) the foe ahead wins');
  const now = pickMeleeTarget(g.player, g.enemies, g.map, w, reach + AUTO_AIM.meleeExtra, reach + TARGET_LOCK.meleeSlack, reach, g.playerLevel());
  assert.equal(now?.e.id, 'behind', 'with it, the reachable foe');
  const aim = g.meleeAimAt(reach, w); assert.ok(aim && aim.x < 0, 'the real swing aim turns to the reachable foe'); assert.equal(g.aimMark?.id, 'behind');
  g.enemies = [up]; assert.equal(g.meleeAimAt(reach, w), null, 'alone, the unreachable foe is not aimed at');
  assert.equal(pickMeleeTarget(g.player, g.enemies, g.map, w, 3, 3, null, g.playerLevel()), null);
  up.flying = true; assert.equal(pickMeleeTarget(g.player, g.enemies, g.map, w, 3, 3, null, g.playerLevel())?.e.id, 'on-ledge', 'a flier is reached at any height');
  up.flying = false; up.y = 10; g.map.tiles[10 * 32 + 11].elev = 1; g.map.tiles[10 * 32 + 12].elev = 1;
  assert.equal(pickMeleeTarget(g.player, g.enemies, g.map, w, 3, 3, null, g.playerLevel())?.e.id, 'on-ledge', 'one level apart: still reached');
});
