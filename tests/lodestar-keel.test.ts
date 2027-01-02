// The Lodestar Keel (2026-12-28; the boss catalogue's W6): its data and pool row (lodestar-keel.ts, world-beasts.ts POOL version 4), its
// runtime (lodestar-keel-moves.ts), its hooks (lodestar-keel-hooks.ts), its Echo Lodestone and its material Lode Iron, and its art in both
// views (lodestar-keel-render.ts, close-view-beast-keel.ts). Headless fights in the pack arena (tests/pachy-harness.ts); the claim, the
// slope, rewards, the save and exact resume in the Game; a stand-and-swing duel against early, mid, late and endgame builds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { KEEL, KEEL_ATTACKS, KEEL_MOVES, KEEL_PICKED, KEEL_PROFILE, KEEL_CAPS, KEEL_POOL, KEEL_KIND, KEEL_ID, KEEL_APERTURE, KEEL_GEAR, KEEL_MATERIAL, LODESTONE, LODESTONE_ECHO, LODESTONE_ECHO_ID, isKeel } from '../src/lodestar-keel.ts';
import { keelRunOf, resetKeelRuntime, keelDmg, keelGrounded, inLane, keelPoseDefaults } from '../src/lodestar-keel-moves.ts';
import { keelTick, keelLandHit, keelEngaged, keelGear, lodestoneState } from '../src/lodestar-keel-hooks.ts';
import { drawKeel, drawKeelGround, drawLodestone, KEEL_DANGER } from '../src/lodestar-keel-render.ts';
import { keelMesh, createKeelTrack, sampleKeel, KEEL_BONES, KEEL_CV } from '../src/close-view-beast-keel.ts';
import { CLOSE_VIEW_BEASTS, closeViewSectionBeast } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, DANGER } from '../src/monster-pack.ts';
import { joinedSweep } from './world-bosses-helpers.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, BEAST_HOMES, PLACEMENT, PASSING, POOL, POOL_JOIN, POOL_JOIN_IDS, poolJoinGround, ensureWorldBeasts, ensureBeastRotation, poolEligible, poolClaim, beastClaimChance, tuneWorldBeast, NEW_BEAST_KIN } from '../src/world-beasts.ts';
import { WAYMARK_GUIDES } from '../src/waymark-guides.ts';
import { HUNTS } from '../src/hunts.ts';
import { ECHOES, echoDrop, grantSlainEchoes } from '../src/echoes.ts';
import { BOSS_MATERIALS, bossOf } from '../src/boss-skins.ts';
import { vulnScale } from '../src/hit-cast-passives.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { hashSeed } from '../src/random.ts';
import { biomeFor, sectionRegion } from '../src/landscape.ts';
import { BOSS_THEMES } from '../src/soundtrack-director.ts';
import { SONGS, LINER_NOTES, validateSong } from '../src/soundtrack-songs.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Lodestar Keel'); }; try { return fn(); } finally { Math.random = r; } };
// the arena, with the world pull recorded (the game's is the real one: brink, the dodge guard, the boat)
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 16, y: 18 }, dodge: o.dodge }); w.width = 32; w.pulls = [];
  w.pull = (src, step, radius, brink) => { const dx = src.x - w.player.x, dy = src.y - w.player.y, d = Math.hypot(dx, dy); if (!d || d > radius) return false; w.pulls.push({ x: dx / d, y: dy / d, step, brink, t: w.now }); w.player.x += dx / d * Math.min(step, Math.max(0, d - 1)); w.player.y += dy / d * Math.min(step, Math.max(0, d - 1)); return true; };
  return w; }
function keelIn(w, o: any = {}) { const e: any = beast(w, KEEL_KIND, { id: o.id || 'K', x: o.x ?? 16, y: o.y ?? 14, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); if (o.moves) e.packAttacks = o.moves; return e; }
const by = (w, id) => w.hurts.filter((h) => h.source === id);
function fire(id, o: any = {}) { const w = world(o), e = keelIn(w, { moves: [id], hp: o.hp }); let marked = false, markedFirst = null;
  run(w, o.seconds || 8, (t) => { if (o.hold !== false) { w.player.x = (o.player || { x: 16 }).x; w.player.y = (o.player || { y: 18 }).y; } const F = e.keelFx; if (F && F.marks.some((q) => q.on)) marked = true; const h = w.hurts.filter((q) => q.source === id); if (h.length && markedFirst === null) markedFirst = marked; o.each?.(w, e, t); });
  return { w, e, markedFirst }; }

// ------------------------------------------------------------------------------------------------ the catalogue and the pool row
test('the catalogue: last world-beast row at chance 0, ring 10+, Aperture 8, home over the isles and open water, never passing or called by a lair; a unique pack entry', () => {
  assert.equal(WORLD_BEAST_IDS.filter((id) => !NEW_BEAST_KIN.includes(id) /* the new kin of POOL version 5 (2026-12-29) join after */ && id !== 'rendhorn' /* the Rendhorn (2026-12-31): listed after them, never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).at(-4), KEEL_ID, 'the second of the five world bosses of POOL version 4 (2026-12-28), listed last in joining order'); assert.equal(WORLD_BEAST_IDS.filter((id) => !NEW_BEAST_KIN.includes(id) /* the new kin of POOL version 5 (2026-12-29) join after */ && id !== 'rendhorn' /* the Rendhorn (2026-12-31): listed after them, never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).at(-5), 'gnomon'); const B = WORLD_BEASTS.lodestarKeel; assert.equal(B, KEEL_PROFILE);
  assert.equal(B.chance, 0); assert.equal(B.minDepth, 10); assert.equal(B.home, 'water'); assert.ok(BEAST_HOMES.water.section({ biome: 'isles' })); assert.equal(B.retreatMoves, 'through'); assert.equal(B.kind, KEEL_KIND);
  assert.equal(BEAST_APERTURE.lodestarKeel, KEEL_APERTURE); assert.equal(KEEL_APERTURE, 8);
  assert.ok(PASSING.not.includes(KEEL_ID) && PLACEMENT.bigBeasts.includes(KEEL_ID) && WAYMARK_GUIDES.lairSkip.includes(KEEL_ID) && HUNTS.major.includes(KEEL_ID), 'never passing nor a lair\'s; called from the hunt board as the other new world bosses are');
  const P = MONSTER_PACK.lodestarKeel; assert.ok(P.prototypeOnly && P.unique && P.noEcho); assert.deepEqual(P.attacks, [...KEEL_MOVES]);
  for (const id of KEEL_MOVES) { const A = ATTACK_MODULES[id]; assert.equal(A, KEEL_ATTACKS[id]); assert.ok(A.windup > 0 && A.cooldown > 0 && A.name && A.text.length > 40 && A.damage > 0, id); }
  assert.deepEqual([...KEEL_PICKED].sort(), ['keelClamp', 'keelDoors', 'keelHop', 'keelLaser', 'keelLash', 'keelPrize', 'keelPull', 'keelRockets', 'keelShed'], 'the Drop, the Tilt, the seedfall and the Undercroft run on clocks of their own (the rework, 2026-12-28, added the citadel\'s moves)');
  assert.ok(Object.isFrozen(KEEL) && Object.isFrozen(KEEL_ATTACKS) && Object.isFrozen(KEEL_CAPS), 'one frozen data table');
  // the catalogue's numbers
  assert.deepEqual([KEEL_ATTACKS.keelTilt.windup, KEEL.tilt.every, KEEL.tilt.active, KEEL.tilt.speed], [1.2, 9, 3, 1.2]);
  assert.deepEqual([KEEL_ATTACKS.keelPull.windup, KEEL_ATTACKS.keelPull.active, KEEL_ATTACKS.keelPull.damage, KEEL.pull.metal, KEEL.pull.wood, KEEL.pull.near], [.8, 1.3, .4, 2, .5, 2]);
  assert.deepEqual([KEEL_ATTACKS.keelLash.windup, KEEL_ATTACKS.keelLash.damage, KEEL.lash.lanes], [.7, 1.1, 3]);
  assert.deepEqual([KEEL_ATTACKS.keelShed.windup, KEEL_ATTACKS.keelShed.damage, KEEL.shed.boulders], [.9, 1.4, 3]);
  assert.deepEqual([KEEL_ATTACKS.keelDrop.windup, KEEL_ATTACKS.keelDrop.damage, KEEL.drop.ground, ...KEEL.drop.every, KEEL.taken.grounded], [1.4, 1.7, 4, 18, 22, 2]);
  assert.deepEqual([KEEL.capsize.at, KEEL.capsize.pulse, KEEL.capsize.speed, KEEL.capsize.thornLife, KEEL_CAPS.thorns, KEEL_CAPS.boulders, KEEL.hover], [.4, 1.5, .6, 5, 12, 3, 3]);
  const big = KEEL_MOVES.filter((id) => KEEL_ATTACKS[id].big); assert.deepEqual(big.sort(), ['keelDrop', 'keelShed']); assert.ok(KEEL_ATTACKS.keelDrop.damage > KEEL_ATTACKS.keelShed.damage, 'the Drop is the biggest');
  assert.equal(BOSS_THEMES.lodestarKeel, 'leaningGround', 'its own theme'); assert.deepEqual(validateSong(SONGS.leaningGround), []); assert.equal(LINER_NOTES.find((n) => n.id === 'leaningGround')?.beast, 'The Lodestar Keel');
  assert.equal(KEEL_DANGER.fill, DANGER.fill); assert.equal(KEEL_DANGER.edge, DANGER.edge);
  const words = JSON.stringify([KEEL_PROFILE, KEEL_ATTACKS, P.lore, LODESTONE_ECHO, KEEL_MATERIAL]); assert.ok(!/random|keel-skiff/i.test(words), 'no mount yet (the keel-skiff is for later)');
});

// ------------------------------------------------------------------------------------------------ the pool: version 5, older versions unchanged
const opened = (seed) => { const s: any = freshSave(); s.seed = seed; s.perception.aperture = 1e6; ensureWorldBeasts(s); return s; };
// A sweep of claims at a pinned version (the digest's recipe; recorded at the Gnomon's commit 025cd98f6f, before the Keel joined).
function sweep(v) { const out = []; let n = 0;
  for (const seed of ['KEEL-A', 'KEEL-B']) for (const met of [0, 1]) { const s = opened(seed); const r = ensureBeastRotation(s); r.sections = 3000;
    if (met) WORLD_BEAST_IDS.filter((id) => id !== KEEL_ID).forEach((id, i) => { if (i % 3) r.lastMet[id] = 3000 - 37 * i; }); s.worldBeasts.tremorWorm.cycle = 2;
    const free = (id) => id !== 'voidWalker';
    for (let y = -30; y < 30; y += 3) for (let x = -20; x < 1300; x += 11) { const id = poolClaim(s, x, y, free, undefined, v, false); if (id) { n++; out.push(`${x},${y}:${id}`); } } }
  return { n, digest: hashSeed(out.join('|')) }; }
test('version 3 (pinned) claims byte-identically to the Gnomon\'s branch before the Keel joined (golden digest recorded at 025cd98f6f; tests/world-bosses-pool.test.ts holds release 1492\'s)', () => {
  assert.deepEqual(sweep(3), { n: 1678, digest: 1354119989 }, 'version 3: the roam');
});
test('version 4 (the world bosses, tests/world-bosses-pool.test.ts): the same sections are claimed; the Keel met everywhere, several times as often on and near its home ground (the isles, the skyways and great-tree country); every other claim keeps its beast (met boosts too)', () => {
  const J = POOL_JOIN[KEEL_ID]; assert.equal(POOL.version, 6 /* POOL version 6: the Elderthorn (2027-01-01) */ /* POOL version 5: the new kin (2026-12-29); the world bosses joined at 4 */); assert.equal(J.from, 4); assert.equal(J.ground, KEEL_POOL); assert.ok(J.home > J.elsewhere && J.elsewhere > 0);
  for (const met of [false, true]) { const r = joinedSweep('KEEL-SHARE', { met }), b = r.by[KEEL_ID]; assert.ok(r.same, 'the total is untouched'); assert.equal(r.moved, 0, 'every other claim keeps its beast');
    assert.ok(b.home > 5 && b.away > 5, `met at home (${b.home} of ${b.homeClaims} claims there) and elsewhere (${b.away} of ${b.awayClaims})`); assert.ok(b.home / b.homeClaims > 3 * b.away / b.awayClaims, 'several times as often at home'); }
  const s = opened('KEEL-SHARE'); for (let i = 0; i < 4000; i++) { const x = 10 + (i % 200), y = Math.floor(i / 200); assert.notEqual(poolClaim(s, x, y, () => true, undefined, 3), KEEL_ID, 'never on version 3'); }
  assert.equal(beastClaimChance(KEEL_ID, 40, 5), 0, 'it adds nothing to the total');
  assert.ok(!poolEligible(s, KEEL_ID, 5, 3), 'inside ring 10: never'); const low: any = freshSave(); low.perception.aperture = 0; assert.ok(!poolEligible(low, KEEL_ID, 40, 4), 'before its tier: never');
  // its ground: the isles' biome, the isles', jungle, forest and amberwood regions, a sky stair's section
  let isle = null, wood = null; for (let x = 10; x < 400 && !(isle && wood); x++) for (let y = 0; y < 40 && !(isle && wood); y++) { if (!isle && biomeFor(s.seed, x, y) === 'isles') isle = [x, y]; if (!wood && ['jungle', 'forest', 'amber'].includes(sectionRegion(s.seed, x, y, KEEL_POOL.regionVersion).type)) wood = [x, y]; }
  assert.ok(isle && poolJoinGround(s, KEEL_ID, isle[0], isle[1]), 'the Scattered Isles'); assert.ok(wood && poolJoinGround(s, KEEL_ID, wood[0], wood[1]), 'great-tree country');
});
test('a journey on version 2 or 3 moves to version 4 on load; its claims, retreats, cooldowns, met and slain records are kept; an older save gains its record', () => {
  for (const v of [2, 3]) { const s: any = opened(`KEEL-MIG-${v}`); s.beastRotation = { v, sections: 500, lastMet: { voidWalker: 400 }, later: 'kept' };
    s.worldBeasts.voidWalker = { ...s.worldBeasts.voidWalker, active: { rx: 30, ry: 4, tries: 2, engagedAt: 850 }, cycle: 3, slain: 1 }; s.worldBeasts.belfry = { ...s.worldBeasts.belfry, cooldown: 7, slain: 2, cycle: 2 };
    delete s.worldBeasts[KEEL_ID]; const m: any = migrateSave(JSON.parse(JSON.stringify(s)));
    assert.equal(m.beastRotation.v, 6 /* POOL version 6 (2027-01-01) */ /* POOL version 5 (2026-12-29) */); assert.equal(m.beastRotation.sections, 500); assert.deepEqual(m.beastRotation.lastMet, { voidWalker: 400 }); assert.equal(m.beastRotation.later, 'kept');
    for (const id of ['voidWalker', 'belfry']) for (const k of ['active', 'cycle', 'slain', 'cooldown']) assert.deepEqual(m.worldBeasts[id][k], s.worldBeasts[id][k], `${id}.${k}`);
    assert.ok(m.worldBeasts[KEEL_ID] && m.worldBeasts[KEEL_ID].active === null, 'its own record, empty'); }
});

// ------------------------------------------------------------------------------------------------ the moves
const STAND = { keelPull: { x: 16, y: 19 }, keelLash: { x: 16, y: 17 }, keelShed: { x: 16, y: 18 }, keelDrop: { x: 16, y: 18 } };
test('every move is marked before it lands, lands on a Wayfarer who stays, and misses one who rolls', () => noRandom(() => {
  for (const id of ['keelPull', 'keelLash', 'keelShed', 'keelDrop']) {
    const r = fire(id, { player: STAND[id], seconds: id === 'keelDrop' ? 14 : 8, hold: id !== 'keelPull' /* the Pull drags her in */ }); assert.ok(by(r.w, id).length > 0, `${id} landed`); assert.equal(r.markedFirst, true, `${id}: marked before it landed`);
    const d = fire(id, { player: STAND[id], dodge: () => true, seconds: id === 'keelDrop' ? 14 : 8, hold: id !== 'keelPull' }); assert.equal(d.w.hurts.length, 0, `${id}: a roll takes nothing`);
  }
}));
test('Root Lash: three marked lanes from under it, the middle one at her; 1.1 in a lane, nothing between them', () => {
  const r = fire('keelLash', { player: STAND.keelLash }); const h = by(r.w, 'keelLash'); assert.ok(h.length >= 1); assert.equal(h[0].amount, Math.ceil(100 * 1.1));
  let lanes = 0; fire('keelLash', { player: STAND.keelLash, seconds: 2, each: (w, e) => { lanes = Math.max(lanes, e.keelFx.marks.filter((q) => q.on && q.kind === 'lane').length); } }); assert.equal(lanes, 3);
  assert.ok(inLane(16, 18, 16, 14, Math.PI / 2, 6.5, .5) && !inLane(17.5, 18, 16, 14, Math.PI / 2, 6.5, .5), 'a lane\'s hit test');
  // between the lanes: once it has committed (tracked for `track` of the wind-up), she steps into the gap beside the middle lane
  const g = fire('keelLash', { player: STAND.keelLash, hold: false, each: (w, e) => { const R = e.keelRun; if (R.move === 'keelLash' && R.phase === 'windup' && e.keelK > KEEL.lash.track + .05) { const a = R.d.a + KEEL.lash.spread / 2, d = 3.5; w.player.x = e.x + Math.cos(a) * d; w.player.y = e.y + Math.sin(a) * d; } } });
  assert.equal(by(g.w, 'keelLash').length, 0, 'the gap between two lanes is safe');
});
test('Boulder Shed: three spots marked (one on her), each boulder strikes 1.4 where it lands, then rolls downhill and can be jumped; at most three; they stop at walls', () => {
  let spots = 0, rolled = 0; const r = fire('keelShed', { player: STAND.keelShed, each: (w, e) => { spots = Math.max(spots, e.keelFx.marks.filter((q) => q.on && q.kind === 'spot').length); rolled = Math.max(rolled, e.keelFx.boulders.filter((b) => b.on && b.phase === 'roll').length); } });
  assert.equal(spots, 3); assert.ok(rolled >= 1 && rolled <= KEEL_CAPS.boulders); const h = by(r.w, 'keelShed'); assert.ok(h.length >= 1 && h[0].amount === Math.ceil(100 * 1.4) && !h[0].jumpable, 'its landing');
  // standing off its spots, down its slope: a rolling boulder reaches her, jumpable
  const roll = fire('keelShed', { player: { x: 16, y: 25 }, hold: true, each: (w, e) => { const R = e.keelRun; R.hx = 0; R.hy = 1; R.had = true; e.keelLean = 1; for (const q of e.keelFx.marks) if (q.on && q.kind === 'spot') { q.x = 16; q.y = 20 + q.n * .01; } } });
  const rh = by(roll.w, 'keelShed'); assert.ok(rh.some((q) => q.jumpable), 'rolled into her: jumpable');
  // a wall stops them
  const wall = world({ player: { x: 16, y: 18 } }); wall.tileOpen = (x, y) => y < 22; const e = keelIn(wall, { moves: ['keelShed'] }); let maxY = 0; run(wall, 8, () => { for (const b of e.keelFx.boulders) if (b.on) maxY = Math.max(maxY, b.y); });
  assert.ok(maxY < 22, `stopped at the wall (${maxY.toFixed(2)})`);
});
test('Lodestone Pull: its eye drags her (the world pull, brink kept), twice as hard for metal, half for wood; near its roots it chips 0.4 a second', () => {
  const pulled = (gear) => { const r = fire('keelPull', { player: { x: 16, y: 26 }, seconds: 6, each: (w, e) => { e.keelGear = gear; } }); return r.w.pulls.filter((q) => q.step > 0 && Math.abs(q.y) > .5).reduce((s, q) => s + q.step, 0); };
  const metal = pulled(2), plain = pulled(1), wood = pulled(.5); assert.ok(plain > .4, `pulled ${plain.toFixed(2)}`); assert.ok(Math.abs(metal / plain - 2) < .25 && Math.abs(wood / plain - .5) < .1, `${metal.toFixed(2)} / ${plain.toFixed(2)} / ${wood.toFixed(2)}`);
  const r = fire('keelPull', { player: STAND.keelPull, seconds: 5, hold: false }); assert.ok(r.w.pulls.every((q) => q.brink), 'never onto lethal ground'); const h = by(r.w, 'keelPull'); assert.ok(h.length >= 2 && h.every((q) => q.amount === Math.ceil(100 * .4 * KEEL.pull.tick)), 'chip ticks');
  // its gear in the game: the Robot suit is metal, an iron weapon metal, a staff wood, bare hands wood
  const s: any = freshSave(); assert.equal(keelGear(s), KEEL.pull.metal, 'the Salvage Blade'); s.equipment.primary = { id: 'q', name: 'Quandrix Staff', slot: 'primary', profile: 'primary-quandrix-staff' }; const k = keelGear(s); assert.ok(k === KEEL.pull.wood || k === 1 || k === 2);
  s.equipment.primary = null; assert.equal(keelGear(s), KEEL.pull.wood, 'bare hands'); s.mech = { built: true, active: true, mode: 'suit' }; assert.equal(keelGear(s), KEEL.pull.metal, 'the Robot suit');
  assert.ok(KEEL_GEAR.metal.includes('salvage-blade') && KEEL_GEAR.wood.includes('quandrix-staff'));
});
test('Tilt: every 9 s the ground leans toward its roots after a 1.2 s warning (streaks, a line); for 3 s she slides 1.2 tiles a second, never in the air or underground', () => {
  const w = world({ player: { x: 16, y: 22 } }), e = keelIn(w, { moves: ['keelLash'] }); e.packAttacks = []; let warned = -1, leaned = -1, said = 0;
  run(w, 20, () => { if (e.keelWarn > 0 && warned < 0) warned = w.now; if (e.keelLean >= 1 && leaned < 0) leaned = w.now; w.player.x = 16; w.player.y = 22; });
  assert.ok(warned > 0 && leaned > warned, 'warned first'); assert.ok(w.said.includes(KEEL.text.tilt)); void said;
  const lean = w.pulls.filter((q) => Math.abs(q.step - KEEL.tilt.speed / 30) < 1e-6); assert.ok(lean.length >= 80, `${lean.length} frames of sliding`); // 3 s at 30 frames, twice in 20 s
  const toward = lean[0]; assert.ok(toward.brink, 'brink kept');
  const air = world({ player: { x: 16, y: 22 } }), a = keelIn(air); a.packAttacks = []; run(air, 12, () => { a.keelHerAir = true; }); assert.equal(air.pulls.length, 0, 'airborne or underground: no slide');
  // its heading: toward its root mass, turned by a hashed one of its turns
  const dirs = new Set(lean.map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`)); assert.ok(dirs.size >= 1);
});
test('Keel Drop: its shadow grows round her, it slams down (caught under it, she is inside it: the landing at the Undercroft\'s share of 1.7) and lies grounded 4 s, its eye taking x2 (x0.6 hanging); its own clock, 18 to 22 s', () => {
  const w = world(), e = keelIn(w); e.packAttacks = ['keelDrop']; let landed = -1, groundFor = 0, shadow = false; const drops = [];
  run(w, 80, () => { w.player.x = 16; w.player.y = 18; if (e.keelFx.marks.some((q) => q.on && q.kind === 'shadow')) shadow = true; if (e.keelGrounded) groundFor += w.dt; const h = by(w, 'keelDrop'); if (h.length > drops.length) drops.push(w.now / 1000); });
  assert.ok(shadow); assert.ok(drops.length >= 3, `${drops.length} drops`); assert.equal(by(w, 'keelDrop')[0].amount, Math.ceil(Math.ceil(100 * 1.7) * KEEL.inside.landShare)); void landed;
  for (let i = 1; i < drops.length; i++) { const gap = drops[i] - drops[i - 1]; assert.ok(gap >= 18 + 4 && gap <= 22 + 4 + 2.6, `gap ${gap.toFixed(1)}`); }
  assert.ok(groundFor >= drops.length * 3.9 - .2, `grounded ${groundFor.toFixed(1)} s`);
  const g = keelIn(world(), { id: 'G' }); Object.assign(g, keelPoseDefaults(), { keelGrounded: true, foldTaken: KEEL.taken.grounded }); assert.equal(vulnScale(g, 0), 2); assert.ok(keelGrounded(g));
  const h2 = keelIn(world(), { id: 'H' }); Object.assign(h2, keelPoseDefaults()); assert.ok(Math.abs(vulnScale(h2, 0) - .6) < 1e-9);
});
test('Capsize at 40%: it rolls right side up; the slope pulses back and forth every 1.5 s; seeds fall and sprout thorns (at most 12); read from its health after a reload', () => {
  const w = world(), e = keelIn(w, { hp: 1000 }); e.packAttacks = []; let thorns = 0, flips = 0, last = null, seeds = 0;
  run(w, 30, () => { if (w.now < 100) e.hp = 390; w.player.x = 16 + Math.sin(w.now / 700) * 4; w.player.y = 18; thorns = Math.max(thorns, e.keelFx.thorns.filter((q) => q.on).length); seeds = Math.max(seeds, e.keelFx.marks.filter((q) => q.on && q.kind === 'seed').length);
    if (e.keelLean > 0) { const k = `${Math.sign(e.keelLeanX)}${Math.sign(e.keelLeanY)}`; if (last && k !== last) flips++; last = k; } });
  assert.ok(e.keelRun.capsized && e.keelRoll === 1); assert.ok(w.said.includes(KEEL.text.capsize)); assert.ok(thorns >= 3 && thorns <= KEEL_CAPS.thorns, `${thorns} thorns`); assert.ok(seeds >= 1);
  assert.ok(flips >= 8, `${flips} pulses`); assert.ok(w.pulls.some((q) => Math.abs(q.step - KEEL.capsize.speed / 30) < 1e-6), 'the gentler pulse');
  assert.ok(by(w, 'keelThorn').every((q) => q.amount === Math.ceil(100 * .3) && q.jumpable));
  const b = keelIn(world(), { id: 'B', hp: 1000 }); b.hp = 350; delete b.keelRun; resetKeelRuntime(b); const bw = world(); bw.enemies.push(b); run(bw, .2); assert.ok(b.keelRun.capsized && b.keelRoll === 1, 'upright at once after a load'); assert.ok(!bw.said.includes(KEEL.text.capsize), 'no announcement');
});
test('deterministic (no Math.random), bounded pools that never grow, its actors bounded (itself and its flyers), a varied fight', () => {
  const one = () => noRandom(() => { const w = world(), e = keelIn(w, { hp: 1e6 }); const log = []; const peaks = { marks: 0, boulders: 0, thorns: 0, bursts: 0 };
    run(w, 90, (t) => { w.player.x = 16 + Math.sin(t * .6) * 5; w.player.y = 18 + Math.cos(t * .4) * 4; if (t > 40 && t < 40.05) e.hp = 3e5; const R = e.keelRun; if (R.move && log.at(-1) !== `${R.move}${R.seq}`) log.push(`${R.move}${R.seq}`);
      for (const k of Object.keys(peaks)) peaks[k] = Math.max(peaks[k], e.keelFx[k].filter((q) => q.on).length); });
    return { log, peaks, n: w.enemies.length, sizes: Object.keys(peaks).map((k) => e.keelFx[k].length), x: e.x, y: e.y }; });
  const a = one(), b = one(); assert.deepEqual(a, b, 'the same fight'); assert.ok(new Set(a.log.map((x) => x.replace(/\d+$/, ''))).size >= 4, a.log.join());
  assert.deepEqual(a.sizes, [KEEL_CAPS.marks, KEEL_CAPS.boulders, KEEL_CAPS.thorns, KEEL_CAPS.bursts], 'pools made once at their caps');
  assert.ok(a.peaks.boulders <= 3 && a.peaks.thorns <= 12); assert.ok(a.n >= 1 && a.n <= KEEL_CAPS.actors, `${a.n} actors: itself and at most ${KEEL_CAPS.flyers} flyers`);
});
test('exact resume (the arena): a reload resumes no move; it hangs and drifts; its marks, boulders and thorns go; the slope rights itself', () => {
  const w = world(), e = keelIn(w, { moves: ['keelShed'] }); run(w, 4.2); const R = keelRunOf(e); assert.ok(e.keelFx.boulders.some((b) => b.on) || R.move);
  resetKeelRuntime(e); assert.equal(R.move, null); assert.equal(e.keelAlt, KEEL.hover); assert.equal(e.keelLean, 0); assert.equal(e.keelGrounded, false);
  for (const k of ['marks', 'boulders', 'thorns']) assert.equal(e.keelFx[k].filter((q) => q.on).length, 0, k);
  const back = JSON.parse(JSON.stringify(e)); resetKeelRuntime(back); assert.equal(back.keelRun.move, null, 'from a saved copy too'); assert.ok(keelDmg(e, 'keelDrop') === Math.ceil(100 * 1.7));
});

// ------------------------------------------------------------------------------------------------ the Game: claim, rewards, the save
function claimGame(seed, rx = 14) {
  for (let ry = 4; ry < 40; ry++) { const s: any = freshSave(); s.seed = seed; s.perception.aperture = 39652; const g: any = new Game(s, 0);
    for (const id of WORLD_BEAST_IDS) { s.worldBeasts[id].cooldown = 1e9; s.worldBeasts[id].active = null; } s.worldBeasts.lodestarKeel.cooldown = 0; s.worldBeasts.lodestarKeel.active = { rx, ry, tries: 0 };
    g.rx = rx; g.ry = ry; g.loadArea('overworld', false); const e = g.enemies.find((q) => isKeel(q)); if (e && !g.map.settlement) return { g, s, e }; }
  return { g: null, s: null, e: null };
}
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
test('in the game: tuned as a world boss (its row\'s vitals), its arrival told; it fights, the slope moves her, and the soundtrack can tell', () => {
  const { g, s, e } = claimGame('KEEL-CLAIM'); assert.ok(e); assert.equal(e.worldBeast, KEEL_ID); assert.ok(e.boss);
  const c: any = tuneWorldBeast(createCombatant(KEEL_KIND, 0, 0, true, []), s, KEEL_ID, characterStats(s)); assert.ok(Math.abs(e.maxHp - c.maxHp) <= Math.max(2, c.maxHp * .001) || e.maxHp >= c.maxHp, `${e.maxHp} against ${c.maxHp}`);
  assert.ok(String(g.message).includes('The Lodestar Keel is here')); e.aggro = true; const E = keelEngaged(g); assert.ok(E.engaged && E.keel === e);
  const p = g.player; p.hp = s.maxHp = 1e7; e.packAttacks = []; let now = 1000; keelRunOf(e).tiltIn = 0; let moved = 0;
  for (let i = 0; i < 150; i++) { now += 1000 / 30; const x = p.x, y = p.y; g.update(1 / 30, idle, now); p.hp = 1e7; if (e.keelLean >= 1) moved += Math.hypot(p.x - x, p.y - y); }
  assert.ok(e.keelGear === KEEL.pull.metal, 'her Salvage Blade is iron'); assert.ok(moved > .3 || g.map.tiles.some((t) => t.blocked), `the slope slid her ${moved.toFixed(2)} tiles`);
});
test('its first fall teaches Lodestone (certain, two notches) and pays a Lode Iron (one on every later kill too); the Echo never twice; caught up on load', () => {
  const { g, s, e } = claimGame('KEEL-PAY'); const marks = Number(s.currency) || 0; e.hp = 0; e.dead = true; g.defeatEnemy(e);
  assert.ok(s.echoes.owned[LODESTONE_ECHO_ID], 'Lodestone'); assert.equal(ECHOES[LODESTONE_ECHO_ID].name, 'Lodestone'); assert.equal(ECHOES[LODESTONE_ECHO_ID].cost, 2); assert.equal(ECHOES[LODESTONE_ECHO_ID].trigger, 'hit');
  assert.equal(s.materials.lodeIron, KEEL_MATERIAL.first, 'a Lode Iron'); assert.ok(s.currency > marks, 'the bounty'); assert.equal(s.worldBeasts.lodestarKeel.slain, 1);
  assert.equal(BOSS_MATERIALS.lodeIron.boss, KEEL_ID); assert.ok(BOSS_MATERIALS.lodeIron.pending, 'no cosmetic is made from it yet'); assert.equal(bossOf(e), KEEL_ID);
  assert.equal(echoDrop(s, e, true, 1, true), null, 'the Echo once');
  const e2: any = createCombatant(KEEL_KIND, 5, 5, true, []); Object.assign(e2, { id: 'world-beast:lodestarKeel:2', worldBeast: KEEL_ID, hp: 0, dead: true }); g.enemies.push(e2); g.defeatEnemy(e2); assert.equal(s.materials.lodeIron, KEEL_MATERIAL.first + KEEL_MATERIAL.every);
  const sum: any = createCombatant(KEEL_KIND, 5, 5, true, []); Object.assign(sum, { id: 'x', noRewards: true, hp: 0, dead: true }); g.enemies.push(sum); g.defeatEnemy(sum); assert.equal(s.materials.lodeIron, 2, 'nothing from one that pays no rewards');
  const c: any = freshSave(); c.worldBeasts = { lodestarKeel: { slain: 1 } }; assert.ok(grantSlainEchoes(c).includes(LODESTONE_ECHO_ID), 'caught up on load');
});
test('Lodestone: every 5th hit that lands pulls the foes within 3 tiles of the one struck a tile toward it; never a world beast or boss; bounded; nothing without it set', () => {
  const hit: any = { id: 'h', x: 10, y: 10, hp: 100, maxHp: 100 }, near: any = { id: 'n', x: 12.5, y: 10, hp: 100 }, far: any = { id: 'f', x: 16, y: 10, hp: 100 }, boss: any = { id: 'b', x: 10, y: 12, hp: 100, boss: true }, wb: any = { id: 'w', x: 8, y: 10, hp: 100, worldBeast: 'tremorWorm' };
  const game: any = { save: { echoes: { owned: { [LODESTONE_ECHO_ID]: true }, equipped: [LODESTONE_ECHO_ID] } }, enemies: [hit, near, far, boss, wb], moveGrounded(f, dx, dy) { f.x += dx; f.y += dy; return true; } };
  for (let i = 1; i <= 4; i++) assert.equal(keelLandHit(game, hit, 10, i), false); assert.equal(near.x, 12.5, 'not before the 5th');
  assert.equal(keelLandHit(game, hit, 10, 5), true); assert.ok(Math.abs(near.x - 11.5) < 1e-9, 'pulled a tile toward it'); assert.equal(far.x, 16, 'out of reach'); assert.equal(boss.y, 12, 'never a boss'); assert.equal(wb.x, 8, 'never a world beast');
  const S = lodestoneState(game); assert.equal(S.flash.length, LODESTONE.foes); assert.ok(S.flash.some((q) => q.on)); keelTick({ ...game, area: 'dungeon' }, 1, 0); assert.ok(S.flash.every((q) => !q.on), 'its flashes fade');
  const crowd: any[] = Array.from({ length: 12 }, (_, i) => ({ id: `c${i}`, x: 10 + Math.cos(i) * 2, y: 10 + Math.sin(i) * 2, hp: 10 })); game.enemies = [hit, ...crowd]; for (let i = 0; i < 5; i++) keelLandHit(game, hit, 10, 0);
  assert.equal(crowd.filter((q) => Math.hypot(q.x - 10, q.y - 10) < 1.9).length, LODESTONE.foes, 'at most six pulled');
  const off: any = { save: { echoes: { owned: {}, equipped: [] } }, enemies: [hit, near] }; for (let i = 0; i < 10; i++) assert.equal(keelLandHit(off, hit, 10, 0), false);
  assert.equal(LODESTONE_ECHO.cost, 2); assert.equal(LODESTONE.every, 5); assert.equal(LODESTONE.step, 1);
});
test('Lodestone in the game: a set Echo pulls the foes round the struck one on every 5th landed hit (game.ts landHit)', () => {
  const s: any = freshSave(); s.seed = 'KEEL-ECHO'; s.echoes.owned[LODESTONE_ECHO_ID] = true; s.echoes.equipped = [LODESTONE_ECHO_ID]; const g: any = new Game(s, 0); g.rx = 3; g.ry = 2; g.loadArea('overworld', false);
  for (const t of g.map.tiles) { t.blocked = false; t.water = false; t.hazard = false; t.elev = 0; t.kind = 'yardGrass'; t.structure = null; } g.map.objects = [];
  const a: any = createCombatant('riftLynx', 10, 10, false, []), b: any = createCombatant('riftLynx', 12.4, 10, false, []); Object.assign(a, { id: 'a', hp: 1e6, maxHp: 1e6 }); Object.assign(b, { id: 'b', hp: 1e6, maxHp: 1e6 }); g.enemies = [a, b];
  for (let i = 0; i < 5; i++) g.landHit(a, 10, 1000 + i); assert.ok(b.x < 12.4 - .5, `pulled to ${b.x.toFixed(2)}`);
});
test('the save: additive at schema 14 (its hunt is save.worldBeasts.lodestarKeel, normalised in freshSave and migrateSave; Lode Iron a material; unknown fields kept)', () => {
  const f: any = freshSave(); assert.deepEqual(Object.keys(f.worldBeasts.lodestarKeel).sort(), ['active', 'cooldown', 'cycle', 'escaped', 'slain']); assert.equal(f.beastRotation.v, 6 /* POOL version 6 (2027-01-01) */ /* POOL version 5 (2026-12-29) */ /* POOL version 4, the world bosses (2026-12-28) */);
  const m: any = migrateSave({ ...freshSave(), materials: { ...freshSave().materials, lodeIron: 2 }, worldBeasts: { lodestarKeel: { cycle: 2.7, slain: 1, keepMe: 'x', active: { rx: 30, ry: 4, tries: 1, wounds: .3 } } } });
  assert.equal(m.version, 14); assert.equal(m.worldBeasts.lodestarKeel.cycle, 2); assert.equal(m.worldBeasts.lodestarKeel.keepMe, 'x'); assert.equal(m.worldBeasts.lodestarKeel.active.wounds, .3); assert.equal(m.materials.lodeIron, 2);
  const back: any = deserializeSave(serializeSave(m)); assert.equal(back.worldBeasts.lodestarKeel.slain, 1); assert.equal(back.materials.lodeIron, 2);
  const old: any = migrateSave({ ...freshSave(), worldBeasts: { skyWhale: { slain: 1 } } }); assert.ok(old.worldBeasts.lodestarKeel && old.worldBeasts.lodestarKeel.active === null, 'an older save gains its record');
});
test('exact resume in the game: saved mid-fight, capsized, it comes back as hurt as it was, upright, with no move, boulder or thorn under way', () => {
  const { g, s, e } = claimGame('KEEL-RESUME'); const p = g.player; p.hp = s.maxHp = 1e7; e.aggro = true; let t = 1000;
  for (let i = 0; i < 300; i++) { t += 1000 / 30; p.hp = 1e7; p.invulnerableUntil = 1e15; g.update(1 / 30, idle, t); if (i === 60) e.hp = Math.round(e.maxHp * .35); }
  for (let i = 0; i < 120 && !e.keelRun.move; i++) { t += 1000 / 30; p.hp = 1e7; g.update(1 / 30, idle, t); }
  assert.ok(e.keelRun.capsized); const share = e.hp / e.maxHp;
  const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 500), b = r.enemies.find((q: any) => isKeel(q));
  assert.ok(b, 'it is still there'); assert.ok(Math.abs(b.hp / b.maxHp - share) < .02, `as hurt as it was (${(b.hp / b.maxHp).toFixed(3)} against ${share.toFixed(3)})`);
  assert.equal(b.keelRun?.move ?? null, null, 'no move resumes'); for (const k of ['boulders', 'thorns']) assert.equal((b.keelFx?.[k] || []).filter((q) => q.on).length, 0, k);
  let t2 = t + 500; for (let i = 0; i < 10; i++) { t2 += 1000 / 30; r.player.hp = 1e9; r.update(1 / 30, idle, t2); } assert.ok(b.keelRun.capsized && b.keelRoll === 1, 'upright at once'); assert.equal(r.enemies.filter((q: any) => isKeel(q)).length, 1, 'one Keel');
});

// ------------------------------------------------------------------------------------------------ the art
const mockCtx = () => { const n = () => {}; return new Proxy({ globalAlpha: 1, setLineDash: n }, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && /^(save|restore|beginPath|moveTo|lineTo|arc|ellipse|fill|stroke|closePath|fillRect|strokeRect|translate|rotate|scale|setLineDash|quadraticCurveTo)$/.test(k) ? n : o[k]), set: (o, k, v) => { o[k] = v; return true; } }); };
test('Standard View: draws it hanging, grounded and capsized, every mark, boulders, thorns, the slope\'s streaks, reduced motion, the Bestiary portrait and Lodestone\'s pulls', () => {
  const w = world(), e = keelIn(w, { hp: 1000, moves: ['keelPull', 'keelLash', 'keelShed', 'keelDrop'] /* the first build's moves (the citadel's: tests/lodestar-keel-citadel.test.ts) */ }); const seen = new Set(); let k = 0;
  run(w, 70, (t) => { w.player.x = 16 + Math.sin(t * .6) * 4; w.player.y = 18 + Math.cos(t * .4) * 3; if (t > 35 && t < 35.05) e.hp = 350; seen.add(e.keelMove || (e.keelLean > 0 ? 'lean' : 'hang')); if (e.keelGrounded) seen.add('grounded'); if (e.keelRoll === 1) seen.add('capsized'); if (k++ % 3) return;
    for (const pres of [{}, { reduceMotion: true }]) { assert.equal(drawKeel(mockCtx(), e, 48, w.now, 0, 0, pres, w.player), true); drawKeelGround(mockCtx(), e, 48, w.now, { quiet: !!pres.reduceMotion, player: w.player }); } });
  for (const s of ['keelPull', 'keelLash', 'keelShed', 'keelDrop', 'grounded', 'capsized', 'lean']) assert.ok(seen.has(s), `${s} drawn (${[...seen].join()})`);
  assert.equal(drawKeel(mockCtx(), { kind: KEEL_KIND, x: 0, y: 0, hp: 1, maxHp: 1 }, 48, 0, 0, 0, { reduceMotion: true }), true, 'the portrait');
  drawLodestone(mockCtx(), [{ on: true, x0: 1, y0: 1, x1: 3, y1: 1, t: .1 }], 48);
});
test('Close View: the walking citadel: a hull, its eye, two doors, six legs of three and four root cables of two: 30 bones (at most 40), within every tier\'s budget; the frame is reused', () => {
  assert.equal(KEEL_BONES, 30); assert.ok(KEEL_BONES <= BEAST_SLOT.maxBones);
  for (const tier of ['full', 'balanced', 'low']) { const m = keelMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier] && m.triangles <= KEEL_CV.triangles[tier], `${tier}: ${m.triangles}`); }
  assert.ok(keelMesh('full').triangles >= 1200, 'its strata, turf, trees and outcrops at full');
  assert.ok(CLOSE_VIEW_BEASTS[KEEL_KIND]); assert.ok(closeViewSectionBeast({ worldBeast: KEEL_ID, hp: 1 }), 'in sight anywhere in its section');
  const w = world(), e = keelIn(w); run(w, 2.2); const tr = createKeelTrack(), env = { now: 1000, x: e.x + .5, y: e.y + .75, z: 0, scale: 1, tier: 'full' };
  const f = sampleKeel(tr, e, env); assert.ok(f && f.mesh === keelMesh('full') && f.skin.length >= KEEL_BONES * 12); assert.equal(sampleKeel(tr, e, env), f, 'the frame is reused');
  e.keelRoll = 1; e.keelGrounded = true; e.keelAlt = 0; const f2 = sampleKeel(tr, e, { ...env, now: 2000 }); assert.ok(f2 && f2.air === 0 && f2.skin.every((v) => Number.isFinite(v)), 'capsized and grounded');
});

// ------------------------------------------------------------------------------------------------ power: a stand-and-swing duel, early to endgame
// As tests/unfolder.test.ts duels a world beast: a Wayfarer of `points` stat points (the reference's gear and Aperture) swinging her
// weapon alone (the Salvage Blade: iron, so Lodestone Pull drags her at its hardest), never dodging, healed each frame; its health is the
// weapon's share of an average full build's (stages.ts BEAST_THREAT.reference). She stands under it: her blows reach its underworks (x0.6)
// until its Keel Drop grounds it (x2). The rework (2026-12-28, Tim: "a FULL beast, above the Stalker"): its health is KEEL_POWER.hpShare of
// the Stalker's, so the average build's fight runs longer than the Stalker's in this same duel. BAILIFFS: how long the three Foundry
// Bailiffs stand against the average build in the Bailiffs' own duel at each stage (tests/hitchcrown.test.ts, measured 2026-12-27);
// STALKER: how long the Stalker stands against the average build in this very duel at each stage and ring (g.spawnStalker, its health the
// same weapon share; measured 2026-12-28 with this harness: 78.0, 77.6, 86.3 and 94.5 s).
// TURTLE: how long the Mountain Turtle (its world-beast row, tuned and scaled as here) stands against the average build in this same duel
// (measured 2026-12-28: 74.6, 137.0, 104.5 and 195.5 s). Tim, 2026-12-28: the Keel is "a full on boss... close to the turtle in strength".
const BAILIFFS: any = { 20: 27, 110: 26, 460: 38, 900: 47 }, STALKER: any = { 20: 78, 110: 78, 460: 86, 900: 95 }, TURTLE: any = { 20: 75, 110: 137, 460: 105, 900: 196 };
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
const STRONG = [.7, .3], AVERAGE = [.5, .25];
function wayfarer(points, [d, v]) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `KEEL-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * d), V = Math.round(points * v), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function duel(points, ring, build, max = 300) {
  const s = wayfarer(points, build), g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; const p = g.player; p.x = 12; p.y = 16;
  const c: any = createCombatant(KEEL_KIND, 18, 12, true, []); c.id = 'world-beast:lodestarKeel:0'; tuneWorldBeast(c, s, KEEL_ID, characterStats(s)); regionalScale(c, regionalThreat(g.rx, g.ry));
  const r = beastThreatReference(statPointTotal(s)); c.maxHp = c.hp = Math.round(c.maxHp * r.hit / r.strike); c.aggro = true; g.enemies.push(c);
  let now = 1000, t = 0, taken = 0, big = 0; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g), blow = {};
  g.packHurt = (src, a, o, n) => { const before = p.hp, res = ph(src, a, o, n), lost = Math.max(0, before - p.hp); if (lost > 0) { taken += lost; big = Math.max(big, lost); blow[o?.source] = Math.max(blow[o?.source] || 0, lost / maxHp); } return res; };
  for (; t < max && !c.dead && c.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0;
    const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1;
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); }
  return { t, dead: c.dead || c.hp <= 0, dps: taken / t / maxHp, big: big / maxHp, blow, paid: !!s.echoes.owned[KEEL_ID] };
}
for (const [points, ring, stage] of [[20, 12, 'early'], [110, 60, 'mid'], [460, 150, 'late'], [900, 190, 'endgame']] as any) {
  test(`power, ${stage} (statPoints ${points}, ring ${ring}): a full boss: the average build's fight runs longer than the Stalker's and close to the Mountain Turtle's, the strong build's shorter; two or three of its big hits fell a build, never one`, { timeout: 300000 }, () => {
    const S = duel(points, ring, STRONG), A = duel(points, ring, AVERAGE), B = BAILIFFS[points];
    console.log(`  lodestarKeel ${stage} ${points}/${ring}: strong ${S.t.toFixed(1)} s, average ${A.t.toFixed(1)} s (the Stalker ${STALKER[points]} s, the Turtle ${TURTLE[points]} s, the Bailiffs ${B} s); taken ${(A.dps * 100).toFixed(1)}%/s; ${Object.entries(A.blow).map(([k, v]: any) => `${k} ${(v * 100).toFixed(0)}%`).join(', ')}`);
    assert.ok(S.dead && A.dead && S.paid, 'it falls and pays');
    assert.ok(S.t >= 20 && S.t < A.t, `strong: ${S.t.toFixed(1)} s`); assert.ok(A.t > STALKER[points] && A.t >= TURTLE[points] * .65 && A.t <= TURTLE[points] * 1.6, `average ${A.t.toFixed(1)} s against the Stalker's ${STALKER[points]} s and the Turtle's ${TURTLE[points]} s`);
    const heavy = Math.max(A.blow.keelDrop || 0, A.blow.keelShed || 0); assert.ok(heavy >= .33 && heavy < 1, `its heaviest blow ${(heavy * 100).toFixed(0)}% of the average build (two or three fell it)`);
    for (const id of Object.keys(A.blow).filter((k) => /^keel/.test(k))) assert.ok(A.blow[id] <= heavy + 1e-9, `${id} no bigger than its heaviest`);
    if (A.blow.keelSlash) assert.ok(A.blow.keelSlash < .15, 'the Undercroft\'s blades chip');
    if (A.blow.keelPull) assert.ok(A.blow.keelPull < .2, 'the Pull chips'); if (A.blow.keelThorn) assert.ok(A.blow.keelThorn < .25, 'the thorns chip');
  });
}
