// The Wandering Belfry (2026-12-27; the boss catalogue's W1): its data and pool row (belfry.ts, world-beasts.ts), the part-break
// framework (part-break.ts), its runtime (belfry-moves.ts), its hooks (belfry-hooks.ts), its Echo Vesper and first-kill Belfry Stones,
// and its art in both views (belfry-rig.ts, belfry-render.ts, close-view-beast-belfry.ts). Headless fights in the pack arena
// (tests/pachy-harness.ts); the claim, rewards and resume in the Game; a stand-and-swing duel against early, mid, late and endgame builds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { BELFRY, BELFRY_ATTACKS, BELFRY_MOVES, BELFRY_PROFILE, BELFRY_CAPS, BELFRY_POOL, BELFRY_PARTS, BELFRY_YOKE, BELFRY_SPOILS, BELFRY_KIND, BELFRY_ID, BELFRY_APERTURE, VESPER, VESPER_ECHO, VESPER_ECHO_ID, isBelfry } from '../src/belfry.ts';
import { belfryPools, belfryRunOf, resetBelfryRuntime, stampLeg, moveAllowed, onStone, belfryPoseDefaults } from '../src/belfry-moves.ts';
import { belfryGrabInput, belfryTick, belfryDodge, belfrySlain, belfryEngaged, BELFRY_HEARD } from '../src/belfry-hooks.ts';
import { PART_BREAK, partsOf, partStruck, partDamage, partBroken, brokenCount, partHealth, partAt, partState, restoreParts } from '../src/part-break.ts';
import { createBelfryPose, belfryPose, BEL_MAT } from '../src/belfry-rig.ts';
import { drawBelfry, drawBelfryGround, BELFRY_DANGER } from '../src/belfry-render.ts';
import { belfryMesh, createBelfryTrack, sampleBelfry, BELFRY_BONES, BELFRY_CV, BELFRY_SKELETON } from '../src/close-view-beast-belfry.ts';
import { CLOSE_VIEW_BEASTS, closeViewSectionBeast } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, DANGER } from '../src/monster-pack.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, BEAST_HOMES, PLACEMENT, PASSING, POOL, POOL_LATE, POOL_FRESH, POOL_FRESH_IDS, ensureWorldBeasts, poolEligible, poolClaim, poolTotal, poolRoll, poolPickRoll, poolLateRoll, poolWeight, poolPickWeight, poolFreshRoll, poolFreshWeight, rotationBoost, isDinoRoamer, poolVersion, beastClaimChance, tuneWorldBeast, worldBeastFor, POOL_JOIN, NEW_BEAST_KIN } from '../src/world-beasts.ts';
import { castleSection } from '../src/landscape.ts';
import { WAYMARK_GUIDES } from '../src/waymark-guides.ts';
import { ECHOES, echoDrop, grantSlainEchoes } from '../src/echoes.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Belfry'); }; try { return fn(); } finally { Math.random = r; } };
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 16, y: 17 }, dodge: o.dodge }); w.width = 32; return w; }
function belIn(w, o: any = {}) { const e: any = beast(w, BELFRY_KIND, { id: o.id || 'B', x: o.x ?? 16, y: o.y ?? 12, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); if (o.moves) e.packAttacks = o.moves; if (o.yaw != null) e.belYaw = o.yaw; return e; }
const by = (w, id) => w.hurts.filter((h) => h.source === id);
const kneelNow = (w, e) => { if (w.now < 100) e.hp = e.maxHp * .45; };
function fire(id, o: any = {}) {
  const w = world(o), e = belIn(w, { moves: [id], hp: o.hp, yaw: o.yaw }); let marked = false, markedFirst = null;
  run(w, o.seconds || 9, (t) => { const F = e.belFx; if (F && (F.marks.some((q) => q.on) || F.stones.some((q) => q.on && !q.rest))) marked = true; if (w.hurts.length && markedFirst === null) markedFirst = marked; if (o.kneel) kneelNow(w, e); o.each?.(w, e, t); });
  return { w, e, markedFirst };
}

// ------------------------------------------------------------------------------------------------ the catalogue and the pool row
test('the catalogue: last world-beast row at chance 0, ring 6+, Aperture 6, home the old keeps, never passing or called by a lair; a unique pack entry', () => {
  assert.equal(WORLD_BEAST_IDS.filter((id) => !NEW_BEAST_KIN.includes(id) /* the new kin of POOL version 5 (2026-12-29) join after */ && id !== 'rendhorn' /* the Rendhorn (2026-12-31): listed after them, never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).at(-6), BELFRY_ID, 'listed last but the five world bosses of POOL version 4 (2026-12-28), which joined after it'); const B = WORLD_BEASTS.belfry; assert.equal(B, BELFRY_PROFILE);
  assert.equal(B.chance, 0); assert.equal(B.minDepth, 6); assert.equal(B.home, 'keeps'); assert.equal(B.kind, BELFRY_KIND);
  assert.equal(BEAST_APERTURE.belfry, BELFRY_APERTURE); assert.equal(BELFRY_APERTURE, 6);
  assert.ok(PASSING.not.includes('belfry') && PLACEMENT.bigBeasts.includes('belfry') && WAYMARK_GUIDES.lairSkip.includes('belfry'));
  assert.ok(BEAST_HOMES.keeps.section({ biome: 'castle' }) && !BEAST_HOMES.keeps.section({ biome: 'desert' }) && BEAST_HOMES.keeps.tile({ kind: 'castleCourt' }) && !BEAST_HOMES.keeps.tile({ kind: 'grass' }));
  const P = MONSTER_PACK.belfry; assert.ok(P.prototypeOnly && P.unique && P.noEcho); assert.deepEqual(P.attacks, BELFRY_MOVES);
  assert.equal(Object.keys(MONSTER_PACK).at(-1), 'pachy', 'the roster\'s last kind is unchanged');
  assert.equal(BELFRY_MOVES.length, 6); for (const id of BELFRY_MOVES) { const A = ATTACK_MODULES[id]; assert.ok(A && A.windup > 0 && A.cooldown > 0 && A.name && A.text && A.damage > 0, id); }
  assert.ok(Object.isFrozen(BELFRY) && Object.isFrozen(BELFRY_ATTACKS) && Object.isFrozen(BELFRY_CAPS) && Object.isFrozen(BELFRY_PARTS) && Object.isFrozen(BELFRY_PARTS.parts[0]), 'frozen data tables');
  // the catalogue's numbers
  const W = (id) => BELFRY_ATTACKS[id].windup; assert.deepEqual([W('belToll'), W('belMasonry'), W('belStamp'), W('belChoir'), W('belInhale'), W('belFlail')], [.9, .8, 1, .75, .85, 1.1]);
  assert.deepEqual(BELFRY_MOVES.map((id) => BELFRY_ATTACKS[id].damage), [1, .6, 1.55, .45, .35, 1.5]); assert.equal(BELFRY_ATTACKS.belInhale.active, 1.4);
  assert.deepEqual(BELFRY_ATTACKS.belToll.range, [0, 6]); assert.deepEqual(BELFRY_ATTACKS.belMasonry.range, [3, 9]); assert.deepEqual(BELFRY_ATTACKS.belStamp.range, [0, 3.5]); assert.deepEqual(BELFRY_ATTACKS.belChoir.range, [2, 8]); assert.deepEqual(BELFRY_ATTACKS.belInhale.range, [1.5, 6]);
  assert.equal(BELFRY.flail.radius, 4.5); assert.equal(BELFRY.masonry.stay, 8); assert.equal(BELFRY.choir.bolts, 5); assert.equal(BELFRY.inhale.seconds, 2); assert.equal(BELFRY.kneel.at, .5); assert.equal(BELFRY.kneel.legs, undefined, '2026-12-27: broken legs never kneel it');
  assert.deepEqual(BELFRY_PARTS.parts.map((p) => p.share), [.12, .12, .12, .12, .06]); assert.equal(BELFRY_PARTS.parts[BELFRY_YOKE].reach, 'high');
  assert.equal(BELFRY_CAPS.stones, 6); assert.equal(BELFRY_CAPS.bolts, 5); assert.equal(BELFRY_CAPS.rings, 3);
  assert.equal(BELFRY_DANGER.fill, DANGER.fill); assert.equal(BELFRY_DANGER.edge, DANGER.edge);
  assert.ok(!/random/i.test(JSON.stringify([BELFRY_PROFILE, BELFRY_ATTACKS, P.lore, VESPER_ECHO])));
});

// ------------------------------------------------------------------------------------------------ the part-break framework
test('part breaks (part-break.ts): a part takes the blow struck beside it; it breaks at its share of the health; high parts only from above; a ranged blow shares; plain records', () => {
  const T = Object.freeze({ id: 'toy', version: 1, meleeReach: 1.5, partReach: .5, parts: Object.freeze([{ id: 'a', tag: 'leg', share: .1, at: [1, 0], radius: .5, reach: 'ground' }, { id: 'b', tag: 'leg', share: .1, at: [-1, 0], radius: .5, reach: 'ground' }, { id: 'h', tag: 'top', share: .05, at: [0, 0], radius: .5, reach: 'high', ranged: .5 }]) });
  const e: any = { maxHp: 1000, hp: 1000 }; partsOf(e, T); assert.deepEqual(e.parts, { v: PART_BREAK.version, id: 'toy', dealt: [0, 0, 0], mask: 0 });
  assert.equal(partStruck(T, e, 0, 0, 0, { x: 1.8, y: 0 }, false, 1), 0, 'beside part a'); assert.equal(partStruck(T, e, 0, 0, Math.PI, { x: 1.8, y: 0 }, false, 1), 1, 'turned: part b is there now');
  assert.equal(partStruck(T, e, 0, 0, 0, { x: 0, y: 1.6 }, false, 1), -1, 'the body'); assert.equal(partStruck(T, e, 0, 0, 0, { x: 0, y: 1.6 }, true, 1), 2, 'from above: the high part'); assert.equal(partStruck(T, e, 0, 0, 0, { x: 9, y: 0 }, false, 1), -2, 'out of reach: ranged');
  assert.equal(partDamage(T, e, 99, 0), 0); assert.ok(Math.abs(partHealth(e, T, 0) - .01) < 1e-9); assert.equal(partDamage(T, e, 1, 0), 1, 'broke at 10%'); assert.ok(partBroken(e, 0) && partHealth(e, T, 0) === 0);
  assert.equal(partStruck(T, e, 0, 0, 0, { x: 1.8, y: 0 }, false, 1), -1, 'a broken part takes nothing: the body'); assert.equal(partDamage(T, e, 500, -1), 0, 'the body fills no part');
  assert.equal(partDamage(T, e, 100, -2), 4, 'a ranged blow: half of it to the high part, which breaks at 5%'); assert.equal(brokenCount(e, T, 'leg'), 1); assert.equal(brokenCount(e, T), 2);
  const saved = JSON.parse(JSON.stringify(partState(e))), f: any = { maxHp: 1000 }; assert.ok(restoreParts(f, T, saved)); assert.deepEqual(f.parts, e.parts, 'a plain record, restored as it was'); assert.equal(restoreParts(f, T, { v: 99 }), false);
  const P = { x: 0, y: 0 }; partAt(T, 0, 5, 5, Math.PI / 2, P); assert.ok(Math.abs(P.x - 5) < 1e-9 && Math.abs(P.y - 6) < 1e-9);
});

// ------------------------------------------------------------------------------------------------ the moves
const STAND = { belToll: { x: 16, y: 16.5 }, belMasonry: { x: 16, y: 18 }, belStamp: { x: 17.6, y: 14.4 }, belChoir: { x: 16, y: 17.5 }, belInhale: { x: 16, y: 14.2 }, belFlail: { x: 16, y: 15.8 } };
test('every move is marked before it lands, lands on a Wayfarer who stays, and misses one who rolls', () => noRandom(() => {
  for (const id of BELFRY_MOVES) {
    const kneel = id === 'belFlail', r = fire(id, { player: STAND[id], kneel }); assert.ok(by(r.w, id).length > 0, `${id} landed`); assert.equal(r.markedFirst, true, `${id}: marked before it landed`);
    const d = fire(id, { player: STAND[id], kneel, dodge: () => true }); assert.equal(d.w.hurts.length, 0, `${id}: a roll takes nothing`);
  }
}));
test('Tolling: three rings roll out to 6 tiles, 1.0 each, jumpable; standing higher than the bell, or on a fallen stone, it passes under her', () => {
  const r = fire('belToll', { player: STAND.belToll, seconds: 4 }); const h = by(r.w, 'belToll'); assert.ok(h.length >= 1 && h.length <= 3); assert.equal(h[0].amount, 100); assert.ok(h.every((q) => q.jumpable));
  let peak = 0; fire('belToll', { player: STAND.belToll, seconds: 4, each: (w, e) => { peak = Math.max(peak, e.belFx.rings.filter((q) => q.on).length); } }); assert.equal(peak, 3, 'three rings');
  const hi = world({ player: STAND.belToll }); hi.elevation = (x, y) => y > 15 ? 1 : 0; const e = belIn(hi, { moves: ['belToll'] }); run(hi, 4); assert.equal(by(hi, 'belToll').length, 0, 'on higher ground');
  const st = fire('belToll', { player: STAND.belToll, seconds: 4, each: (w, e2) => { const q = e2.belFx.stones[0]; Object.assign(q, { on: true, rest: true, x: w.player.x, y: w.player.y, left: 9 }); } }); assert.equal(by(st.w, 'belToll').length, 0, 'on a fallen stone'); void e;
});
test('Masonry Fall: 4 to 6 stones, one on her and the rest ahead; 0.6 each; they stay 8 s as cover blocks; never more than 6', () => {
  let n = 0, firstOnHer = false; const r = fire('belMasonry', { player: STAND.belMasonry, seconds: 3, each: (w, e) => { const live = e.belFx.stones.filter((q) => q.on); if (live.length > n) { n = live.length; const s0 = live.find((q) => q.n === 0); firstOnHer = !!s0 && Math.hypot(s0.x - w.player.x, s0.y - w.player.y) < .01; } } });
  assert.ok(n >= 4 && n <= 6, `${n} stones`); assert.ok(firstOnHer, 'the first on her'); assert.equal(by(r.w, 'belMasonry')[0].amount, 60);
  const e = r.e, rest = e.belFx.stones.filter((q) => q.on && q.rest); assert.ok(rest.length >= 4 && rest.every((q) => q.left > 4), 'they stand'); assert.ok(onStone(e, rest[0].x, rest[0].y));
  run(r.w, 9); assert.equal(e.belFx.stones.filter((q) => q.on && q.rest && q.seq <= n).length, 0, 'gone after their 8 s');
  let peak = 0; const w = world({ player: STAND.belMasonry }), q = belIn(w, { moves: ['belMasonry'] }); run(w, 40, (t) => { w.player.x = 16 + Math.sin(t) * 4; peak = Math.max(peak, q.belFx.stones.filter((s) => s.on).length); }); assert.ok(peak <= BELFRY_CAPS.stones && q.belFx.stones.length === 6, `at most six (${peak})`);
});
test('Nave Stamp: the leg on her side lifts, its shadow tracks her, then commits and drops: 1.55; a broken leg on her side cannot stamp', () => {
  const r = fire('belStamp', { player: STAND.belStamp, seconds: 3, yaw: Math.PI / 2 }); const h = by(r.w, 'belStamp'); assert.equal(h.length, 1); assert.equal(h[0].amount, 155);
  let leg = null, lifted = 0, side = 0; fire('belStamp', { player: STAND.belStamp, seconds: 3, yaw: Math.PI / 2, each: (w, e) => { if (e.belRun.move === 'belStamp') { if (leg === null) { leg = e.belStampLeg; const y = e.belYaw; side = -Math.sin(y) * (w.player.x - e.x) + Math.cos(y) * (w.player.y - e.y) >= 0 ? 1 : -1; } lifted = Math.max(lifted, e.belStampK); } } });
  assert.ok(leg >= 0 && BELFRY_PARTS.parts[leg].side === side && lifted > .8, `leg ${leg} on her side (${side}) lifts`);
  let locked = null; const g = fire('belStamp', { player: STAND.belStamp, seconds: 3, yaw: Math.PI / 2, each: (w, e) => { const R = e.belRun; if (R.move === 'belStamp' && R.phase === 'windup' && R.mt / R.total < 1 - BELFRY.stamp.track - .03 && !locked) locked = { x: R.d.tx, y: R.d.ty }; if (locked) w.player.x = locked.x + BELFRY.stamp.radius + .6; } });
  assert.ok(locked, 'committed'); assert.equal(by(g.w, 'belStamp').length, 0, 'out of the shadow: nothing');
  const w = world({ player: STAND.belStamp }), e = belIn(w, { yaw: Math.PI / 2 }); partsOf(e, BELFRY_PARTS); e.parts.mask = 1 | 4; // both left legs broken
  assert.equal(stampLeg(e, w.player), -1); assert.equal(moveAllowed(e, belfryRunOf(e), 'belStamp', w.player), false); w.player.x = 14.4; assert.ok(stampLeg(e, w.player) >= 0, 'its right side still stamps');
});
test('Choir Windows: five bolts down marked lanes, 0.45 each; walls and its fallen stones stop them', () => {
  let lanes = 0; const r = fire('belChoir', { player: STAND.belChoir, seconds: 3, each: (w, e) => { lanes = Math.max(lanes, e.belFx.marks.filter((q) => q.on && q.kind === 'lane').length); } });
  assert.equal(lanes, 5); assert.equal(by(r.w, 'belChoir')[0].amount, 45); assert.ok(by(r.w, 'belChoir').length <= 2);
  const wall = world({ player: STAND.belChoir }); wall.tileOpen = (x, y) => !(y > 15.2 && y < 16.2); belIn(wall, { moves: ['belChoir'] }); run(wall, 3); assert.equal(by(wall, 'belChoir').length, 0, 'a wall stops them');
  const cover = fire('belChoir', { player: STAND.belChoir, seconds: 3, each: (w, e) => { for (let i = 0; i < 6; i++) Object.assign(e.belFx.stones[i], { on: true, rest: true, x: 14.4 + i * .65, y: 15.6, left: 9 }); } });
  assert.equal(by(cover.w, 'belChoir').length, 0, 'its fallen stones are cover');
});
test('Door-Mouth Inhale and the Bell Chamber: it pulls her in; caught, a toll every 0.5 s (0.35 each) for 2 s; mashing breaks out sooner; she is thrown out', () => {
  const pulls = []; const r = fire('belInhale', { player: { x: 16, y: 16.5 }, seconds: 5, yaw: Math.PI / 2, each: (w) => { if (!w._p) { w._p = true; w.pull = (src, step, reach) => { pulls.push(step); const dx = src.x - w.player.x, dy = src.y - w.player.y, m = Math.hypot(dx, dy) || 1; if (m <= reach) { w.player.x += dx / m * Math.min(step, m); w.player.y += dy / m * Math.min(step, m); } return true; }; } } });
  assert.ok(pulls.length > 0, 'pulled'); const tolls = by(r.w, 'belInhale'); assert.ok(tolls.length >= 3 && tolls.length <= 4, `${tolls.length} tolls`); assert.equal(tolls[0].amount, 35); assert.ok(r.w.said.includes(BELFRY.text.caught) && r.w.said.includes(BELFRY.text.freed));
  const m = fire('belInhale', { player: { x: 16, y: 13.9 }, seconds: 5, yaw: Math.PI / 2, each: (w, e) => { if (e.belHolding) e.belMash = (e.belMash || 0) + 1; } }); assert.ok(by(m.w, 'belInhale').length <= 1, 'mashed out at once');
  // the game's hook takes her presses while she is held
  const e: any = { kind: 'belfry', id: 'B', hp: 10, belHolding: true, belMash: 0 }, g: any = { enemies: [e], player: { heldFirm: true, heldUntil: 5000, heldBy: 'B' } };
  assert.ok(belfryGrabInput(g, { consume: (k) => k === 'attack' || k === 'dodge' }, 100)); assert.equal(e.belMash, 2);
});
test('the parts: the exposed leg struck beside it breaks at 12% of its health, makes it flinch briefly and limps it a little; the yoke breaks only from above (a stone or a jump) or by a share of ranged blows, and silences Tolling', () => {
  const w = world({ player: { x: 16, y: 20 } }), e = belIn(w, { hp: 10000, yaw: Math.PI / 2 }); run(w, .2); const leg = { x: 0, y: 0 }; partAt(BELFRY_PARTS, 1, e.x, e.y, e.belYaw, leg); // front-right: heading south, west of it
  Object.assign(w.player, { x: leg.x - .9, y: leg.y }); e.belRun.gap = 99; e.belRun.exp = 1; e.belRun.expT = 99; // 2026-12-27: only the exposed leg takes part damage
  for (let i = 0; i < 11; i++) { e.hp -= 100; run(w, 1 / 30); } assert.ok(!partBroken(e, 1), 'not at 11%'); e.hp -= 120; run(w, 1 / 30);
  assert.ok(partBroken(e, 1), 'broken at 12%'); assert.ok(e.belRun.stagger > .5 && e.belRun.stagger <= BELFRY.breaks.stagger, 'a short flinch (2026-12-27: Monster Hunter short)'); assert.ok(w.said.includes(BELFRY.text.leg)); assert.equal(e.belBroken & 2, 2);
  // the limp: slower
  const speed = (mask) => { const q = world({ player: { x: 16, y: 28 } }), b = belIn(q, { x: 16, y: 4, yaw: Math.PI / 2 }); partsOf(b, BELFRY_PARTS); b.parts.mask = mask; b.belRun = undefined; belfryRunOf(b).gap = 99; run(q, 3); return b.y - 4; };
  assert.ok(speed(2) < speed(0) && speed(2) > speed(0) * .85, 'a broken leg slows its walk a little (2026-12-27: it walks on, on its stilt)');
  // the yoke: a blow from beside the body, not high, goes to the body or a leg, never the yoke
  const y = world({ player: { x: 16, y: 14.3 } }), b = belIn(y, { hp: 10000, yaw: Math.PI / 2 }); run(y, .1); b.belRun.gap = 99;
  for (let i = 0; i < 10; i++) { b.hp -= 100; run(y, 1 / 30); } assert.ok(!partBroken(b, BELFRY_YOKE), 'not from the ground');
  const stoneAt = b.belFx.stones[0]; Object.assign(stoneAt, { on: true, rest: true, x: y.player.x, y: y.player.y, left: 9 }); b.hp -= 650; run(y, 1 / 30); assert.ok(partBroken(b, BELFRY_YOKE), 'from a fallen stone'); assert.ok(y.said.includes(BELFRY.text.yoke));
  assert.equal(moveAllowed(b, b.belRun, 'belToll', y.player), false, 'Tolling silenced');
  const air = world({ player: { x: 16, y: 14.3 } }), c = belIn(air, { hp: 10000 }); run(air, .1); c.belHerAir = true; c.hp -= 650; run(air, 1 / 30); assert.ok(partBroken(c, BELFRY_YOKE), 'in a jump');
  const far = world({ player: { x: 16, y: 25 } }), d = belIn(far, { hp: 10000 }); run(far, .1); d.belRun.gap = 99; for (let i = 0; i < 17; i++) { d.hp -= 100; run(far, 1 / 30); } assert.ok(!partBroken(d, BELFRY_YOKE)); d.hp -= 100; run(far, 1 / 30); assert.ok(partBroken(d, BELFRY_YOKE), 'ranged: 35% of each blow to the yoke'); assert.equal(brokenCount(d, BELFRY_PARTS, 'leg'), 0, 'and none to a leg');
});
test('the Kneeling Tower: at half health, never from broken legs; the bell tears loose; Bell Flail 1.5 (duck under it beside the tower); Masonry Fall twice as often; no more Tolling', () => {
  const w = world(), e = belIn(w, { hp: 1000 }); run(w, .2); assert.equal(e.belRun.kneel, false); partsOf(e, BELFRY_PARTS); e.parts.mask = 1 | 2; run(w, .5); assert.ok(!e.belRun.kneel, '2026-12-27: two legs broken do not kneel it');
  const h = world(), f = belIn(h, { hp: 1000 }); run(h, .2); f.hp = 499; run(h, 2); assert.ok(f.belRun.kneel && f.belKneel > .7 && f.belLoose > .7, 'half health'); assert.ok(h.said.includes(BELFRY.text.kneel));
  assert.equal(moveAllowed(f, f.belRun, 'belToll', h.player), false); assert.equal(moveAllowed(f, f.belRun, 'belFlail', h.player), true); assert.equal(moveAllowed(e, belfryRunOf(belIn(world(), { id: 'Z' })), 'belFlail', h.player), false, 'standing, no flail');
  const r = fire('belFlail', { player: STAND.belFlail, kneel: true, seconds: 8 }); assert.equal(by(r.w, 'belFlail')[0].amount, 150);
  const duck = fire('belFlail', { player: { x: 16, y: 12 + BELFRY.flail.duck - .3 }, kneel: true, seconds: 8 }); assert.equal(by(duck.w, 'belFlail').length, 0, 'ducked under it');
  let cd = 0; fire('belMasonry', { player: STAND.belMasonry, kneel: true, seconds: 8, each: (w, e) => { cd = Math.max(cd, e.belRun.cd.belMasonry || 0); } }); assert.ok(Math.abs(cd - BELFRY_ATTACKS.belMasonry.cooldown * BELFRY.kneel.masonry) < .05, `its cooldown halved (${cd})`);
});

// ------------------------------------------------------------------------------------------------ bounds, determinism, resume
test('deterministic (no Math.random), bounded pools that never grow, one actor, a varied fight', () => {
  const one = () => noRandom(() => { const w = world(), e = belIn(w, { hp: 1e6 }); const log = []; const peaks = { rings: 0, stones: 0, bolts: 0, marks: 0, bursts: 0 };
    run(w, 80, (t) => { w.player.x = 16 + Math.sin(t * .5) * 6; w.player.y = 19 + Math.cos(t * .35) * 5; if (t > 35 && t < 35.05) e.hp = 4e5; const R = e.belRun; if (R.move && log.at(-1) !== `${R.move}${R.seq}`) log.push(`${R.move}${R.seq}`);
      for (const k of Object.keys(peaks)) peaks[k] = Math.max(peaks[k], e.belFx[k].filter((q) => q.on).length); });
    return { log, peaks, n: w.enemies.length, sizes: Object.keys(peaks).map((k) => e.belFx[k].length) }; });
  const a = one(), b = one(); assert.deepEqual(a.log, b.log, 'the same fight'); assert.ok(new Set(a.log.map((x) => x.replace(/\d+$/, ''))).size >= 6, a.log.join());
  assert.deepEqual(a.sizes, [BELFRY_CAPS.rings, BELFRY_CAPS.stones, BELFRY_CAPS.bolts, BELFRY_CAPS.marks, BELFRY_CAPS.bursts], 'pools made once at their caps');
  assert.ok(a.peaks.stones <= 6 && a.peaks.bolts <= 5 && a.peaks.rings <= 3); assert.equal(a.n, 1, 'one actor');
});
test('exact resume: a reload resumes no move or hold; its rings, bolts and stones go; its broken parts and the Kneeling Tower are kept', () => {
  const w = world({ player: STAND.belInhale }), e = belIn(w, { moves: ['belInhale'], hp: 1000, yaw: Math.PI / 2 }); run(w, 1.8); partsOf(e, BELFRY_PARTS); e.parts.mask = 1 | 2; e.hp = 450; run(w, .2);
  const back = JSON.parse(JSON.stringify(e)); resetBelfryRuntime(back); assert.equal(back.belRun.move, null); assert.equal(back.belHolding, false);
  for (const k of ['rings', 'stones', 'bolts', 'marks']) assert.equal(back.belFx[k].filter((q) => q.on).length, 0, k);
  assert.equal(back.parts.mask, 3, 'breaks kept'); const w2 = world(); w2.enemies.push(back); run(w2, .1); assert.ok(back.belRun.kneel, 'still kneeling'); assert.equal(back.belBroken & 3, 3);
});

// ------------------------------------------------------------------------------------------------ the pool: old rolls unchanged
// The pool's pick as it was before the Belfry joined (world-beasts.ts poolClaim at 56081dbf65, verbatim but for the ids it reads and
// its one fresh member, the Unfolder).
function oldPoolClaim(save, rx, ry, free, ground = () => true, v = poolVersion(save), fresh = false) {
  const FRESH = ['unfolder'];
  const ids = WORLD_BEAST_IDS.filter((id) => id !== BELFRY_ID && !POOL_JOIN[id] /* the world bosses joined after (2026-12-28), at POOL version 4 */ && poolEligible(save, id, rx, ry)), r = poolRoll(save, rx, ry);
  if (!ids.length || r >= poolTotal(save, ids, free, rx, ry)) return null;
  const here = ids.filter(ground); if (!here.length || r >= poolTotal(save, here, free, rx, ry)) return null;
  const open = here.filter(free), base = open.filter((id) => !POOL_LATE.includes(id) && !FRESH.includes(id));
  let others = 0, count = 0; for (const id of open) if (!isDinoRoamer(id) && !FRESH.includes(id)) { others += rotationBoost(save, id, v); count++; } const dinoBoost = count ? others / count : 1;
  const weight = (id) => isDinoRoamer(id) && v >= POOL.rotation.from ? poolWeight(id, rx, ry) * dinoBoost : poolPickWeight(save, id, rx, ry, v);
  let sum = 0; for (const id of base) sum += weight(id);
  let pick = null; if (sum > 0) { let k = poolPickRoll(save, rx, ry) * sum; for (const id of base) { k -= weight(id); if (k < 0) { pick = id; break; } } pick ||= base[base.length - 1]; }
  for (const id of POOL_LATE) { if (!open.includes(id)) continue; const w = weight(id); sum += w; if (poolLateRoll(save, id, rx, ry) * sum < w) pick = id; }
  if (fresh) for (const id of FRESH) { if (!open.includes(id)) continue; const w = poolFreshWeight(save, id, rx, ry) * rotationBoost(save, id, v); sum += w; if (poolFreshRoll(save, id, rx, ry) * sum < w) pick = id; }
  return pick;
}
test('the pool at version 2 (pinned; version 3 roams: tests/boss-roam.test.ts): every section a journey has entered rolls exactly as before; on fresh ground it takes about its share (more in keep country), and every other section goes to the beast it went to before; the rates of the others hold', () => {
  assert.deepEqual(POOL_FRESH_IDS, ['unfolder', 'belfry']); assert.equal(POOL_FRESH.belfry, BELFRY_POOL); assert.equal(POOL.version, 6 /* POOL version 6: the Elderthorn (2027-01-01) */ /* POOL version 5: the new kin (2026-12-29); the world bosses joined at 4 */, 'the world bosses (2026-12-28; tests/world-bosses-pool.test.ts) after the roam (2026-12-27; tests/boss-roam.test.ts): this test pins version 2, the fresh-ground rule');
  const s: any = freshSave(); s.seed = 'BEL-POOL'; ensureWorldBeasts(s); s.perception.aperture = 39652; const free = () => true;
  let claims = 0, mine = 0, changed = 0, castle = 0, castleMine = 0; const before = {}, after = {};
  for (let rx = 6; rx < 86; rx++) for (let ry = -25; ry < 25; ry++) {
    const was0 = oldPoolClaim(s, rx, ry, free, () => true, 2), was = poolClaim(s, rx, ry, free, () => true, 2, false); assert.equal(was, was0, `explored ${rx},${ry}`);
    const old = oldPoolClaim(s, rx, ry, free, () => true, 2, true), now = poolClaim(s, rx, ry, free, () => true, 2, true);
    if (old) { claims++; before[old] = (before[old] || 0) + 1; } if (now) after[now] = (after[now] || 0) + 1;
    const near = poolFreshWeight(s, BELFRY_ID, rx, ry) === BELFRY_POOL.castle; if (near && old) castle++;
    if (now === BELFRY_ID) { mine++; if (near) castleMine++; assert.ok(old, 'it only takes a section some beast would claim'); } else if (now !== old) changed++;
  }
  assert.equal(changed, 0, 'never a different older beast'); const n = WORLD_BEAST_IDS.filter((id) => !POOL_JOIN[id] /* the world bosses: no candidates at version 2 (2026-12-28) */ && poolEligible(s, id, 40, 10)).length;
  assert.ok(mine / claims < 2.5 / (n - 1) && mine / claims > .25 / (n - 1), `${mine} of ${claims} claims (${n} eligible)`);
  assert.ok(castle > 0 && castleMine / castle > (mine - castleMine) / Math.max(1, claims - castle), 'more often in keep country');
  // the others' rates: each beast keeps every claim it had, but for those the Belfry took
  for (const id of Object.keys(before)) assert.ok((after[id] || 0) <= before[id] && (after[id] || 0) >= before[id] - mine, id);
  console.log(`  pool rates over ${claims} fresh claims: belfry ${mine} (${castleMine} of ${castle} in keep country); before → after ${Object.keys(before).sort().map((k) => `${k} ${before[k]}→${after[k] || 0}`).join(', ')}`);
  assert.equal(beastClaimChance(BELFRY_ID, 40, 5), 0, 'it adds nothing to the total');
  assert.ok(!poolEligible(s, BELFRY_ID, 3, 2), 'inside ring 6: never'); const low: any = freshSave(); low.perception.aperture = 0; assert.ok(!poolEligible(low, BELFRY_ID, 40, 4), 'before its tier: never');
  let c = null; for (let x = 0; x < 60 && !c; x++) for (let y = 0; y < 60 && !c; y++) if (castleSection(s.seed, x, y)) c = [x, y]; assert.ok(c); assert.equal(poolFreshWeight(s, BELFRY_ID, c[0] + 2, c[1] - 1), BELFRY_POOL.castle); assert.equal(poolFreshWeight(s, 'unfolder', 3, 4), poolFreshWeight(s, 'unfolder', 3, 4));
});
test('in the game (POOL version 3, the roam, 2026-12-27): an explored section can be claimed by it as a first entry can, the same roll either way', () => {
  let seen = null, seenExplored = null; const s: any = freshSave(); s.seed = 'BEL-ENTRY'; ensureWorldBeasts(s); s.perception.aperture = 39652; s.explored = {};
  const map = { tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false })), objects: [] };
  for (let rx = 8; rx < 260 && !seen; rx++) { const key = `${rx},7`, a = JSON.parse(JSON.stringify(s)), b = JSON.parse(JSON.stringify(s)); b.explored[key] = true; a.beastGap = b.beastGap = { fresh: 99 };
    const fa = worldBeastFor(a, map, rx, 7), fb = worldBeastFor(b, map, rx, 7); assert.equal(fb?.worldBeast, fa?.worldBeast, `explored ${key} rolls as a first entry`); if (fa?.worldBeast === BELFRY_ID) seen = key; if (fb?.worldBeast === BELFRY_ID) seenExplored = key; }
  assert.ok(seen, 'met on a first entry'); assert.ok(seenExplored, 'met on explored ground'); assert.equal(s.beastRotation.v, POOL.version);
});

// ------------------------------------------------------------------------------------------------ the Game: claim, rewards, the save
function claimGame(seed, rx = 14) {
  for (let ry = 4; ry < 40; ry++) { const s: any = freshSave(); s.seed = seed; s.perception.aperture = 39652; const g: any = new Game(s, 0);
    for (const id of WORLD_BEAST_IDS) { s.worldBeasts[id].cooldown = 1e9; s.worldBeasts[id].active = null; } s.worldBeasts.belfry.cooldown = 0; s.worldBeasts.belfry.active = { rx, ry, tries: 0 };
    g.rx = rx; g.ry = ry; g.loadArea('overworld', false); const e = g.enemies.find((q) => isBelfry(q)); if (e && !g.map.settlement) return { g, s, e }; }
  return { g: null, s: null, e: null };
}
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
test('in the game: tuned as a world boss (its row\'s vitals), its arrival told; it fights, its breaks are kept on its hunt, and its toll is heard next door', () => {
  const { g, s, e } = claimGame('BEL-CLAIM'); assert.ok(e); assert.equal(e.worldBeast, BELFRY_ID); assert.ok(e.boss);
  const c: any = tuneWorldBeast(createCombatant(BELFRY_KIND, 0, 0, true, []), s, BELFRY_ID, characterStats(s)); assert.ok(Math.abs(e.maxHp - c.maxHp) <= Math.max(2, c.maxHp * .001) || e.maxHp >= c.maxHp, `${e.maxHp} against ${c.maxHp}`);
  assert.ok(String(g.message).includes('The Wandering Belfry is here')); e.aggro = true; const E = belfryEngaged(g); assert.ok(E.engaged && E.belfry === e);
  let now = 1000; s.maxHp = g.player.hp = 1e7; for (let i = 0; i < 5; i++) { now += 33; g.update(1 / 30, idle, now); }
  partsOf(e, BELFRY_PARTS); e.parts.mask = 4; e.parts.dealt[2] = .12; g.update(1 / 30, idle, now += 33); assert.equal(s.worldBeasts.belfry.active.parts.mask, 4, 'kept on its hunt');
  const f: any = createCombatant(BELFRY_KIND, 5, 5, true, []); Object.assign(f, { id: 'world-beast:belfry:x', worldBeast: BELFRY_ID, hp: 100, maxHp: 100 }); const g2: any = { save: s, enemies: [f], player: g.player, area: 'overworld', rx: 0, ry: 0 };
  belfryTick(g2, 1 / 30, now); assert.equal(f.parts.mask, 4, 'restored onto a Belfry loaded again');
  const away: any = { save: s, enemies: [], area: 'overworld', rx: s.worldBeasts.belfry.active.rx + 1, ry: s.worldBeasts.belfry.active.ry, message: '' }; belfryTick(away, 1 / 30, now); assert.equal(away.message, BELFRY_HEARD.text, 'heard from next door');
  away.message = ''; belfryTick(away, 1 / 30, now); assert.equal(away.message, '', 'once a section'); away.rx += 3; belfryTick(away, 1 / 30, now); assert.equal(away.message, '', 'not from farther off');
});
test('its first fall teaches Vesper (certain, two notches) and pays a Belfry Stone for each leg broken; never twice; caught up on load', () => {
  const { g, s, e } = claimGame('BEL-PAY'); const marks = Number(s.currency) || 0; partsOf(e, BELFRY_PARTS); e.parts.mask = 1 | 2 | 8; e.hp = 0; e.dead = true; g.defeatEnemy(e);
  assert.ok(s.echoes.owned[VESPER_ECHO_ID], 'Vesper'); assert.equal(ECHOES[VESPER_ECHO_ID].name, 'Vesper'); assert.equal(ECHOES[VESPER_ECHO_ID].cost, 2); assert.equal(ECHOES[VESPER_ECHO_ID].trigger, 'dodge');
  assert.equal(s.materials[BELFRY_SPOILS.material], 3, 'three legs, three stones'); assert.ok(s.currency > marks, 'the bounty'); assert.equal(s.worldBeasts.belfry.slain, 1); assert.equal(s.worldBeasts.belfry.spoils, true);
  assert.equal(belfrySlain(g, e, true), null, 'once a kill'); assert.equal(echoDrop(s, e, true, 1, true), null, 'the Echo once');
  const e2: any = createCombatant(BELFRY_KIND, 5, 5, true, []); Object.assign(e2, { id: 'world-beast:belfry:2', worldBeast: BELFRY_ID, hp: 0, dead: true }); partsOf(e2, BELFRY_PARTS); e2.parts.mask = 15; g.enemies.push(e2); g.defeatEnemy(e2); assert.equal(s.materials.belfryStone, 3 + 1, 'the second kill pays no stones a broken leg, only the one every later kill leaves (boss-skins.ts BOSS_MATERIALS, 2026-12-27)');
  const c: any = freshSave(); c.worldBeasts = { belfry: { slain: 1 } }; assert.ok(grantSlainEchoes(c).includes(VESPER_ECHO_ID), 'caught up on load');
});
test('Vesper: every 4th dodge rings a bell at her feet for 0.4 of her weapon\'s hit, staggering; nothing without it set', () => {
  const pops = []; const game: any = { save: { echoes: { owned: { [VESPER_ECHO_ID]: true }, equipped: [VESPER_ECHO_ID] } }, player: { x: 3, y: 4 }, artPower: () => 100, dodgeBurst: (x, y, r, b, now, pop) => pops.push({ x, y, ...pop }) };
  const rung = []; for (let i = 0; i < 8; i++) rung.push(belfryDodge(game, i)); assert.deepEqual(rung, [false, false, false, true, false, false, false, true]);
  assert.equal(pops.length, 2); assert.equal(pops[0].amount, 40); assert.equal(pops[0].radius, VESPER.radius); assert.equal(pops[0].stagger, VESPER.stagger); assert.equal(pops[0].x, 3.5);
  const off: any = { save: { echoes: { owned: {}, equipped: [] } }, player: { x: 0, y: 0 }, dodgeBurst: () => { throw new Error('no'); } }; for (let i = 0; i < 8; i++) assert.equal(belfryDodge(off, i), false);
  assert.equal(VESPER_ECHO.cost, 2); assert.equal(VESPER.every, 4); assert.equal(VESPER.share, .4);
});
test('the save: additive at schema 14 (its hunt is save.worldBeasts.belfry, its parts on it; the Belfry Stone a material; unknown fields kept)', () => {
  const f: any = freshSave(); assert.deepEqual(Object.keys(f.worldBeasts.belfry).sort(), ['active', 'cooldown', 'cycle', 'escaped', 'slain']);
  const parts = { v: 1, id: 'belfry', dealt: [.12, 0, .05, 0, 0], mask: 1 };
  const m: any = migrateSave({ ...freshSave(), materials: { ...freshSave().materials, belfryStone: 2 }, worldBeasts: { belfry: { cycle: 1, slain: 1, spoils: true, keepMe: 'x', active: { rx: 30, ry: 4, tries: 0, wounds: .4, parts } } } });
  assert.equal(m.version, 14); assert.equal(m.worldBeasts.belfry.keepMe, 'x'); assert.equal(m.worldBeasts.belfry.spoils, true); assert.deepEqual(m.worldBeasts.belfry.active.parts, parts); assert.equal(m.materials.belfryStone, 2);
  const back: any = deserializeSave(serializeSave(m)); assert.equal(back.worldBeasts.belfry.slain, 1); assert.deepEqual(back.worldBeasts.belfry.active.parts, parts); assert.equal(back.materials.belfryStone, 2);
  const old: any = migrateSave({ ...freshSave(), worldBeasts: { unfolder: { slain: 1 } } }); assert.ok(old.worldBeasts.belfry && old.worldBeasts.belfry.active === null, 'an older save gains its record');
});

// ------------------------------------------------------------------------------------------------ the art
const mockCtx = () => { const n = () => {}; return new Proxy({ globalAlpha: 1, setLineDash: n }, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && /^(save|restore|beginPath|moveTo|lineTo|arc|ellipse|fill|stroke|closePath|fillRect|strokeRect|translate|rotate|scale|setLineDash|quadraticCurveTo)$/.test(k) ? n : o[k]), set: (o, k, v) => { o[k] = v; return true; } }); };
test('Standard View: draws every move and both phases, reduced motion, the Bestiary portrait; a broken leg is a stilt; the stamp foot reaches her', () => {
  const w = world(), e = belIn(w, { hp: 1000 }); const moves = new Set(); let k = 0;
  run(w, 90, (t) => { w.player.x = 16 + Math.sin(t * .5) * 5; w.player.y = 19 + Math.cos(t * .35) * 4; if (t > 40 && t < 40.05) { partsOf(e, BELFRY_PARTS); e.parts.mask = 1; e.hp = 450; } if (e.belMove) moves.add(e.belMove); if (k++ % 4) return; for (const pres of [{}, { reduceMotion: true }]) { assert.equal(drawBelfry(mockCtx(), e, 48, w.now, 0, 0, pres), true); drawBelfryGround(mockCtx(), e, 48, w.now, { quiet: !!pres.reduceMotion }); } });
  assert.ok(moves.size >= 6, [...moves].join());
  assert.equal(drawBelfry(mockCtx(), { kind: BELFRY_KIND, x: 0, y: 0, hp: 1, maxHp: 1 }, 48, 0, 0, 0, { reduceMotion: true }), true, 'the portrait');
  const P = createBelfryPose(); belfryPose({ ...belfryPoseDefaults(), x: 10, y: 10, belBroken: 2, belKneel: 1, belKneelLeg: 1, belLoose: 1 }, 0, P, 1);
  assert.equal(P.on[3], 1, 'its hip stump'); assert.equal(P.b[4 * 11 + 9], BEL_MAT.frame, 'its knee is the stilt (2026-12-27)'); assert.equal(P.b[5 * 11 + 9], BEL_MAT.iron, 'its foot the stilt\'s iron shoe'); assert.equal(P.on[7], 1); assert.ok(P.bell.chain, 'the bell out on its chain');
  belfryPose({ ...belfryPoseDefaults(), x: 10, y: 10, belYaw: Math.PI / 2, belStampLeg: 0, belStampK: 0, belStampReach: 1, belStampX: 13.2, belStampY: 13.5 }, 0, P, 1);
  assert.ok(Math.hypot(P.b[2 * 11] - 13.2, P.b[2 * 11 + 1] - 13.5) < .05, 'the stamping foot over its mark');
});
test('Close View: 26 bones (4 legs × 3, nave, spire, 2 yoke, bell, 4 shutters, 4 stilts, the strain), within 40; at most 2600 / 1400 / 600 triangles; a broken leg laid at nothing; the frame is reused', () => {
  assert.equal(BELFRY_BONES, 26); assert.ok(BELFRY_BONES <= BEAST_SLOT.maxBones);
  for (const tier of ['full', 'balanced', 'low']) { const m = belfryMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier] && m.triangles <= BELFRY_CV.triangles[tier], `${tier}: ${m.triangles}`); }
  assert.ok(belfryMesh('full').triangles >= 1200, `its masonry at full: ${belfryMesh('full').triangles}`);
  assert.ok(CLOSE_VIEW_BEASTS[BELFRY_KIND]); assert.ok(closeViewSectionBeast({ worldBeast: BELFRY_ID, hp: 1 }), 'in sight anywhere in its section');
  const w = world(), e = belIn(w, { moves: ['belStamp'] }); run(w, 2); partsOf(e, BELFRY_PARTS); e.parts.mask = 4; run(w, .1);
  const tr = createBelfryTrack(), env = { now: 1000, x: e.x + .5, y: e.y + .75, z: 0, scale: 1, tier: 'full' }, f = sampleBelfry(tr, e, env);
  assert.ok(f && f.mesh === belfryMesh('full') && f.skin.length >= BELFRY_BONES * 12); assert.equal(sampleBelfry(tr, e, env), f, 'the frame is reused');
  assert.ok(tr.pose.scl[7] < .01 && tr.pose.scl[8] < .01 && tr.pose.scl[6] > .1, 'back-left: knee and foot gone, its hip kept'); assert.ok(tr.pose.scl[BELFRY_SKELETON.index.stiltBL] > .1 && tr.pose.scl[BELFRY_SKELETON.index.stiltFL] < .01, 'its stilt laid in their place');
});

// ------------------------------------------------------------------------------------------------ power: a stand-and-swing duel, early to endgame
// As tests/unfolder.test.ts duels a beast: a Wayfarer of `points` stat points swinging her weapon alone, never dodging, healed each frame;
// she walks to its exposed leg (a leg-breaker, as the catalogue's strong builds do; 2026-12-27: only the leg under strain breaks). We record its fall's time and its biggest
// blow (shares of her maximum health). STRONG: a damage build; AVERAGE: the reference's.
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
const STRONG = [.7, .3], AVERAGE = [.5, .25];
function wayfarer(points, [d, v]) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `BEL-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * d), V = Math.round(points * v), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function duel(points, ring, build, aim = 'leg', max = 240) {
  const s = wayfarer(points, build), g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; const p = g.player; p.x = 10; p.y = 18;
  const c: any = createCombatant(BELFRY_KIND, 18, 12, true, []); c.id = 'world-beast:belfry:0'; tuneWorldBeast(c, s, BELFRY_ID, characterStats(s)); regionalScale(c, regionalThreat(g.rx, g.ry));
  const r = beastThreatReference(statPointTotal(s)); c.maxHp = c.hp = Math.round(c.maxHp * r.hit / r.strike); c.aggro = true; g.enemies.push(c);
  let now = 1000, t = 0; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g), blow = {}, PT = { x: 0, y: 0 };
  g.packHurt = (src, a, o, n) => { const before = p.hp, res = ph(src, a, o, n), lost = Math.max(0, before - p.hp); if (lost > 0) blow[o?.source] = Math.max(blow[o?.source] || 0, lost / maxHp); return res; };
  for (; t < max && !c.dead && c.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0; p.heldUntil = 0; p.heldFirm = false;
    let tx = c.x, ty = c.y; if (aim === 'leg') { const x = Number.isInteger(c.belExposed) ? c.belExposed : -1; if (x >= 0) { partAt(BELFRY_PARTS, x, c.x, c.y, c.belYaw || 0, PT); tx = PT.x; ty = PT.y; } } // 2026-12-27: the exposed leg (only it breaks)
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1, cdx = c.x - p.x, cdy = c.y - p.y, cd = Math.hypot(cdx, cdy) || 1;
    p.facing = Math.abs(cdx) > Math.abs(cdy) ? (cdx > 0 ? 'right' : 'left') : (cdy > 0 ? 'down' : 'up'); s.lastAim = { x: cdx / cd, y: cdy / cd };
    g.update(dt, { state: d > (aim === 'leg' ? .9 : 1.6) ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); }
  return { t, dead: c.dead || c.hp <= 0, blow, legs: brokenCount(c, BELFRY_PARTS, 'leg'), kneel: !!c.belRun?.kneel };
}
for (const [points, ring, stage] of [[20, 12, 'early'], [110, 60, 'mid'], [460, 150, 'late'], [900, 190, 'endgame']] as any) {
  test(`power, ${stage} (statPoints ${points}, ring ${ring}): a strong build fells it in 20 to 60 s, the average a little slower; two or three of its big hits fell a build; none one-shots`, { timeout: 300000 }, () => {
    const S = duel(points, ring, STRONG), A = duel(points, ring, AVERAGE, 'body');
    const fmt = (R) => Object.entries(R.blow).map(([k, v]: any) => `${k} ${(v * 100).toFixed(0)}%`).join(', ');
    console.log(`  belfry ${stage} ${points}/${ring}: strong ${S.t.toFixed(1)} s (legs broken ${S.legs}; ${fmt(S)}), average ${A.t.toFixed(1)} s (${fmt(A)})`);
    assert.ok(S.dead && A.dead, 'it falls'); assert.ok(S.legs >= 2 && S.kneel, 'the leg-breaker breaks legs and it kneels');
    assert.ok(S.t >= 20 && S.t <= 60, `strong: ${S.t.toFixed(1)} s`); assert.ok(A.t >= S.t && A.t <= 80, `average: ${A.t.toFixed(1)} s`);
    const heavy = Math.max(A.blow.belStamp || 0, A.blow.belFlail || 0); assert.ok(heavy >= .33 && heavy < 1, `its heaviest blow ${(heavy * 100).toFixed(0)}% of the average build (two or three fell it)`);
    for (const R of [S, A]) for (const [k, v] of Object.entries(R.blow) as any) assert.ok(v < 1, `${k} never one-shots (${(v * 100).toFixed(0)}%)`);
    if (A.blow.belInhale) assert.ok(A.blow.belInhale < .25, 'a chamber toll chips');
  });
}
