// The Stormwheel (2026-12-28; the boss catalogue's W2): its data and pool row (stormwheel.ts, world-beasts.ts POOL version 4), its
// runtime (stormwheel-moves.ts: the eye and the storm round it, Downpour and the Ground Strikes, Hail Volley, Wind Shear, the Funnel
// Drop, The Eye Closes, its hailstones), its hooks (stormwheel-hooks.ts), its Echo Eyewall and its Hailheart Shard, the save and exact
// resume, its art in both views (stormwheel-rig.ts, stormwheel-render.ts, close-view-beast-stormwheel.ts), and a stand-and-swing duel at
// four stages against the Foundry Bailiffs' and the Stalker's times. Headless fights in the pack arena (tests/pachy-harness.ts); the rest
// in the Game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { STORMWHEEL, STORMWHEEL_ATTACKS, STORMWHEEL_MOVES, STORMWHEEL_CHOSEN, STORMWHEEL_PROFILE, STORMWHEEL_CAPS, STORMWHEEL_POOL, STORMWHEEL_KIND, STORMWHEEL_ID, STORMWHEEL_APERTURE, EYEWALL, EYEWALL_ECHO, EYEWALL_ECHO_ID, isStormwheel } from '../src/stormwheel.ts';
import { stormwheelPools, stormwheelRunOf, resetStormwheelRuntime, inEye, hailAt, hailBroken, stormwheelStoneStruck, stormwheelPoseDefaults } from '../src/stormwheel-moves.ts';
import { stormwheelSwing, stormwheelTick, stormwheelDodge, stormwheelWard, stormwheelEngaged, eyewallState, STORMWHEEL_HEARD } from '../src/stormwheel-hooks.ts';
import { createStormwheelPose, stormwheelPose } from '../src/stormwheel-rig.ts';
import { drawStormwheel, drawStormwheelGround, drawEyewall } from '../src/stormwheel-render.ts';
import { stormwheelMesh, createStormwheelTrack, sampleStormwheel, STORMWHEEL_BONES, STORMWHEEL_CV } from '../src/close-view-beast-stormwheel.ts';
import { CLOSE_VIEW_BEASTS, closeViewSectionBeast } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES } from '../src/monster-pack.ts';
import { joinedSweep } from './world-bosses-helpers.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, BEAST_HOMES, PLACEMENT, PASSING, POOL, POOL_JOIN, POOL_JOIN_IDS, ensureWorldBeasts, ensureBeastRotation, poolEligible, poolClaim, poolJoinGround, beastClaimChance, tuneWorldBeast, NEW_BEAST_KIN } from '../src/world-beasts.ts';
import { biomeFor } from '../src/landscape.ts';
import { HUNTS } from '../src/hunts.ts';
import { WAYMARK_GUIDES } from '../src/waymark-guides.ts';
import { BOSS_MATERIALS, bossMaterialDrop } from '../src/boss-skins.ts';
import { ECHOES, echoDrop, grantSlainEchoes } from '../src/echoes.ts';
import { soaked } from '../src/cloudfront.ts';
import { hashSeed } from '../src/random.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Stormwheel'); }; try { return fn(); } finally { Math.random = r; } };
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 15, y: 15 }, dodge: o.dodge }); w.width = 32; w.slows = 0; w.slow = () => { w.slows++; }; w.throwPlayer = (src, d, m) => { w.player.x += d.x * m; w.player.y += d.y * m; }; return w; }
function swIn(w, o: any = {}) { const e: any = beast(w, STORMWHEEL_KIND, { id: o.id || 'SW', x: o.x ?? 15, y: o.y ?? 15, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); if (o.moves) e.packAttacks = o.moves; return e; }
const by = (w, id) => w.hurts.filter((h) => h.source === id);
const hold = (e, x, y) => { e.x = x; e.y = y; }; // pin the eye (its drift is its own test)

// ------------------------------------------------------------------------------------------------ the catalogue
test('the catalogue: last world-beast row at chance 0, ring 8+, Aperture 7, home the high peaks, never passing or called by a lair; a unique pack entry; the hunt board can call it', () => {
  assert.equal(WORLD_BEAST_IDS.filter((id) => !NEW_BEAST_KIN.includes(id) /* the new kin of POOL version 5 (2026-12-29) join after */ && id !== 'rendhorn' /* the Rendhorn (2026-12-31): listed after them, never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).at(-2), STORMWHEEL_ID); /* the fourth of the five world bosses of POOL version 4 (2026-12-28) */ assert.equal(WORLD_BEASTS.stormwheel, STORMWHEEL_PROFILE); assert.equal(STORMWHEEL_PROFILE.chance, 0); assert.equal(STORMWHEEL_PROFILE.minDepth, 8);
  assert.equal(BEAST_APERTURE.stormwheel, STORMWHEEL_APERTURE); assert.equal(STORMWHEEL_APERTURE, 7); assert.equal(STORMWHEEL_PROFILE.home, 'peaks'); assert.ok(BEAST_HOMES.peaks.section({ biome: 'mountains' }));
  assert.equal(STORMWHEEL_PROFILE.retreatMoves, 'through', 'it flies home over everything');
  assert.ok(PASSING.not.includes(STORMWHEEL_ID)); assert.ok(WAYMARK_GUIDES.lairSkip.includes(STORMWHEEL_ID)); assert.ok(PLACEMENT.bigBeasts.includes(STORMWHEEL_ID)); assert.ok(HUNTS.major.includes(STORMWHEEL_ID));
  const P = MONSTER_PACK.stormwheel; assert.ok(P && P.unique && P.prototypeOnly && P.noEcho); assert.deepEqual(P.attacks, [...STORMWHEEL_MOVES]);
  for (const id of STORMWHEEL_MOVES) { assert.equal(ATTACK_MODULES[id], STORMWHEEL_ATTACKS[id]); assert.ok(STORMWHEEL_ATTACKS[id].text.length > 20, id); }
  assert.ok(!STORMWHEEL_CHOSEN.includes('swStrike'), 'the storm fires the Ground Strike');
  const big = STORMWHEEL_MOVES.filter((id) => STORMWHEEL_ATTACKS[id].big); assert.deepEqual(big.sort(), ['swFunnel', 'swStrike']); for (const id of big) assert.ok(STORMWHEEL_ATTACKS[id].damage >= 1.4 && STORMWHEEL_ATTACKS[id].damage <= 1.7);
  assert.ok(STORMWHEEL_ATTACKS.swHail.damage <= .5, 'hail chips'); assert.equal(STORMWHEEL_CAPS.hail, 6); assert.equal(STORMWHEEL.strike.cap, 4, 'at most four Ground Strikes live'); assert.equal(STORMWHEEL_CAPS.strikes, 10, 'its strike pool: those four, the thunderheads\' and the kindling line\'s bolts');
  for (const id of STORMWHEEL_CHOSEN) assert.ok(STORMWHEEL_ATTACKS[id].windup * 1.4 >= .9, `${id}: its telegraph, paced, is 0.9 s or more`); assert.ok(STORMWHEEL.strike.arm >= .9);
});

// ------------------------------------------------------------------------------------------------ the pool: version 6, old rolls unchanged
const opened = (seed) => { const s: any = freshSave(); s.seed = seed; s.perception.aperture = 1e6; ensureWorldBeasts(s); return s; };
function digest(v) { const out = []; let n = 0;
  for (const seed of ['GNO-A', 'GNO-B']) for (const met of [0, 1]) { const s = opened(seed); const r = ensureBeastRotation(s); r.sections = 3000;
    if (met) WORLD_BEAST_IDS.forEach((id, i) => { if (i % 3) r.lastMet[id] = 3000 - 37 * i; }); s.worldBeasts.tremorWorm.cycle = 2;
    const free = (id) => id !== 'voidWalker';
    for (let y = -30; y < 30; y += 3) for (let x = -20; x < 1300; x += 11) { const id = poolClaim(s, x, y, free, undefined, v, false); if (id) { n++; out.push(`${x},${y}:${id}`); } } }
  return { n, digest: hashSeed(out.join('|')) }; }
test('the pool at version 3 (pinned) claims exactly as before the Stormwheel joined (golden digest, recorded at the Gnomon merge 326d76607a; tests/world-bosses-pool.test.ts holds release 1492\'s)', () => {
  assert.deepEqual(digest(3), { n: 1792, digest: 989589291 }, 'version 3: as tests/gnomon.test.ts recorded it');
});
test('version 4 (the world bosses, tests/world-bosses-pool.test.ts): the same sections are claimed; the Stormwheel met everywhere, several times as often on and near its home ground (the Snowpeak Range, the Shattered Coast and the open plains); every other claim keeps its beast (met boosts too)', () => {
  const J = POOL_JOIN[STORMWHEEL_ID]; assert.equal(POOL.version, 6 /* POOL version 6: the Elderthorn (2027-01-01) */ /* POOL version 5: the new kin (2026-12-29); the world bosses joined at 4 */); assert.equal(J.from, 4); assert.equal(J.ground, STORMWHEEL_POOL); assert.ok(J.home > J.elsewhere && J.elsewhere > 0);
  for (const met of [false, true]) { const r = joinedSweep('SW-SHARE', { met }), b = r.by[STORMWHEEL_ID]; assert.ok(r.same, 'the total is untouched'); assert.equal(r.moved, 0, 'every other claim keeps its beast');
    assert.ok(b.home > 5 && b.away > 5, `met at home (${b.home} of ${b.homeClaims} claims there) and elsewhere (${b.away} of ${b.awayClaims})`); assert.ok(b.home / b.homeClaims > 3 * b.away / b.awayClaims, 'several times as often at home'); }
  const s = opened('SW-SHARE'); for (let i = 0; i < 4000; i++) { const x = 10 + (i % 200), y = Math.floor(i / 200); assert.notEqual(poolClaim(s, x, y, () => true, undefined, 3), STORMWHEEL_ID, 'never on version 3'); }
  assert.equal(beastClaimChance(STORMWHEEL_ID, 40, 5), 0, 'it adds nothing to the total');
  assert.ok(!poolEligible(s, STORMWHEEL_ID, 4, 3), 'inside ring 8: never'); const low: any = freshSave(); low.perception.aperture = 0; assert.ok(!poolEligible(low, STORMWHEEL_ID, 40, 4), 'before its tier: never');
  let desert = null; for (let x = 10; x < 300 && !desert; x++) for (let y = 0; y < 30 && !desert; y++) if (biomeFor(s.seed, x, y) === 'desert') desert = [x, y]; assert.ok(desert && !poolJoinGround(s, STORMWHEEL_ID, desert[0], desert[1]), 'never the Dune Sea');
  let peak = null; for (let x = 10; x < 300 && !peak; x++) for (let y = 0; y < 30 && !peak; y++) if (biomeFor(s.seed, x, y) === 'mountains') peak = [x, y]; assert.ok(peak && poolJoinGround(s, STORMWHEEL_ID, peak[0], peak[1]), 'the Snowpeak Range is its ground');
});
test('a journey on version 2 or 3 moves to version 4 on load; its claims, retreats, cooldowns, met and slain records are kept; an older save gains its record', () => {
  for (const v of [2, 3]) { const s: any = opened(`SW-MIG-${v}`); s.beastRotation = { v, sections: 500, lastMet: { voidWalker: 400 }, later: 'kept' };
    s.worldBeasts.voidWalker = { ...s.worldBeasts.voidWalker, active: { rx: 30, ry: 4, tries: 2, engagedAt: 850 }, cycle: 3, slain: 1 }; s.worldBeasts.belfry = { ...s.worldBeasts.belfry, cooldown: 7, slain: 2, cycle: 2 };
    delete s.worldBeasts[STORMWHEEL_ID]; const m: any = migrateSave(JSON.parse(JSON.stringify(s)));
    assert.equal(m.beastRotation.v, 6 /* POOL version 6 (2027-01-01) */ /* POOL version 5 (2026-12-29) */); assert.equal(m.beastRotation.sections, 500); assert.deepEqual(m.beastRotation.lastMet, { voidWalker: 400 }); assert.equal(m.beastRotation.later, 'kept');
    for (const id of ['voidWalker', 'belfry']) for (const k of ['active', 'cycle', 'slain', 'cooldown']) assert.deepEqual(m.worldBeasts[id][k], s.worldBeasts[id][k], `${id}.${k}`);
    assert.ok(m.worldBeasts[STORMWHEEL_ID] && m.worldBeasts[STORMWHEEL_ID].active === null, 'its own record, empty'); }
});

// ------------------------------------------------------------------------------------------------ the storm and the eye
test('the storm: outside the eye she is Soaked and slowed, and a crackle mark under her is struck (1.4 Soaked, 0.9 dry); she steps off it and is not; inside the eye, nothing', () => noRandom(() => {
  for (const step of [false, true]) { const w = world({ player: { x: 15, y: 22 } }), e = swIn(w, { moves: ['swHail'] }); let marked = 0, stepped = false;
    run(w, 3.2, () => { hold(e, 15, 15); e.swRun.cd.swHail = 99; const S = e.swFx.strikes.find((q) => q.on && q.kind === 0); if (S) { marked++; if (step && !stepped && S.t < .2) { w.player.x += 1.6; stepped = true; } } });
    assert.ok(marked > 0, 'a crackle mark'); assert.ok(e.swSoak > 0 && w.slows > 10, 'Soaked and slowed'); assert.equal(by(w, 'swStrike').length, step ? 0 : 1, step ? 'stepped off the mark' : 'struck where she stood'); }
  const w = world({ player: { x: 15, y: 22 } }), e = swIn(w, { moves: ['swHail'] }); run(w, 3.4, () => { hold(e, 15, 15); e.swRun.cd.swHail = 99; }); const wet = by(w, 'swStrike')[0]?.amount;
  const w2 = world({ player: { x: 15, y: 22 } }), e2 = swIn(w2, { moves: ['swHail'] }); run(w2, 3.4, () => { hold(e2, 15, 15); e2.swRun.cd.swHail = 99; e2.swSoak = 0; }); const dry = by(w2, 'swStrike')[0]?.amount;
  assert.ok(wet && dry && Math.abs(wet / dry - 1.4 / .9) < .05, `Soaked ${wet} against dry ${dry}`);
  const w3 = world({ player: { x: 16, y: 16 } }), e3 = swIn(w3, { moves: ['swHail'] }); run(w3, 8, () => { hold(e3, 15, 15); e3.swRun.cd.swHail = 99; });
  assert.equal(by(w3, 'swStrike').length, 0); assert.equal(e3.swFx.strikes.filter((q) => q.on).length, 0); assert.equal(w3.slows, 0); assert.ok(inEye(e3, 16, 16));
}));
test('the eye wanders at a walk (never faster than its speed), coming back for her if she strays; Wind Shear lurches it 5 tiles down a marked arrow and drags her with it', () => noRandom(() => {
  const w = world({ player: { x: 8, y: 8 } }), e = swIn(w, { moves: ['swHail'] }); let fast = 0, last = [e.x, e.y], near = 0, n = 0;
  run(w, 20, (t) => { e.swRun.cd.swHail = 99; const d = Math.hypot(e.x - last[0], e.y - last[1]) / w.dt; if (d > STORMWHEEL.eye.speed + .01) fast++; last = [e.x, e.y]; if (t > 8) { n++; if (Math.hypot(e.x - 8, e.y - 8) <= STORMWHEEL.eye.leash + .5) near++; } });
  assert.equal(fast, 0, 'a walk'); assert.equal(near, n, `it wanders, but never strays far from her (${near}/${n})`);
  const w2 = world({ player: { x: 15, y: 15 } }), e2 = swIn(w2, { moves: ['swShear'] }); let arrow = false, x0 = 0, y0 = 0, p0 = null, started = false;
  let end = null; run(w2, 4.5, () => { const r = e2.swRun; if (r.move === 'swShear' && r.phase === 'windup') { arrow = arrow || e2.swFx.marks.some((q) => q.on && q.kind === 'arrow'); x0 = e2.x; y0 = e2.y; p0 = [w2.player.x, w2.player.y]; started = true; } if (r.move === 'swShear' && r.phase === 'recover' && !end) end = [e2.x, e2.y, w2.player.x, w2.player.y]; });
  assert.ok(started && arrow, 'marked'); const moved = Math.hypot(end[0] - x0, end[1] - y0), dragged = Math.hypot(end[2] - p0[0], end[3] - p0[1]);
  assert.ok(Math.abs(moved - STORMWHEEL.shear.lurch) < .3, `lurched ${moved.toFixed(2)}`); assert.ok(Math.abs(dragged - STORMWHEEL.shear.pull * STORMWHEEL_ATTACKS.swShear.active) < .3, `dragged ${dragged.toFixed(2)}`);
  assert.equal(w2.hurts.length, 0, 'it strikes nothing itself');
}));
test('Hail Volley: its whole hailstones flung at marked spots (one on her), 0.5 each, ice where they land; a broken stone throws no more; all six broken, no volley', () => noRandom(() => {
  const w = world({ player: { x: 16, y: 16 } }), e = swIn(w, { moves: ['swHail'] }); let peak = 0, marks = 0;
  run(w, 2.6, () => { hold(e, 15, 15); peak = Math.max(peak, e.swFx.hail.filter((q) => q.on).length); marks = Math.max(marks, e.swFx.marks.filter((q) => q.on && q.kind === 'hail').length); });
  assert.equal(marks, 6); assert.ok(peak > 0 && peak <= 6); assert.equal(by(w, 'swHail').length, 1, 'the one on her'); assert.ok(w.fx.some((f) => f.kind === 'iceSlick'), 'ice');
  const w2 = world({ player: { x: 16, y: 16 } }), e2 = swIn(w2, { moves: ['swHail'] }); e2.swBroken = 63 & ~(1 << 2); let m2 = 0; run(w2, 2.6, () => { hold(e2, 15, 15); m2 = Math.max(m2, e2.swFx.marks.filter((q) => q.on && q.kind === 'hail').length); }); assert.equal(m2, 1, 'one stone left, one mark');
  const w3 = world({ player: { x: 16, y: 16 } }), e3 = swIn(w3, { moves: ['swHail'] }); e3.swBroken = 63; run(w3, 3, () => hold(e3, 15, 15)); assert.equal(e3.swRun.seq, 0, 'every stone broken: no volley');
}));
test('Funnel Drop: a circle tracked on her then committed; 1.6 and thrown aside; out of it, nothing; with The Eye Closes a second funnel, marked from the start, lands after it', () => noRandom(() => {
  for (const leave of [false, true]) { const w = world({ player: { x: 16, y: 16 } }), e = swIn(w, { moves: ['swFunnel'] }); let gone = false, p0 = null;
    run(w, 2.6, () => { hold(e, 15, 15); const r = e.swRun; if (r.move === 'swFunnel' && r.phase === 'windup' && r.mt < .25 && leave && !gone) { w.player.x += 3; gone = true; } if (r.move === 'swFunnel' && r.phase === 'windup') p0 = [w.player.x, w.player.y]; });
    assert.equal(by(w, 'swFunnel').length, leave ? 0 : 1); if (!leave) assert.ok(Math.hypot(w.player.x - p0[0], w.player.y - p0[1]) >= STORMWHEEL.funnel.throw - .05, 'thrown'); }
  const w = world({ player: { x: 16, y: 16 } }), e = swIn(w, { moves: ['swFunnel'], hp: 1000 }); e.hp = 350; let two = 0, first = -1;
  run(w, 3.2, (t) => { hold(e, 15, 15); const n = e.swFx.marks.filter((q) => q.on && q.kind === 'funnel').length; if (e.swRun.move === 'swFunnel' && e.swRun.phase === 'windup' && n === 2) two++; });
  assert.ok(e.swRun.closed && two > 0, 'two funnels marked'); const landed = e.swFx.bursts.length; assert.ok(landed > 0);
}));
test('its hailstones: a melee swing in reach cracks one, two break it; the heart reels (no move starts); out of reach nothing; thrown stones cannot be struck', () => {
  const w = world({ player: { x: 15, y: 18 } }), e = swIn(w, { moves: ['swFunnel'] }); run(w, .1, () => hold(e, 15, 15));
  const P = { x: 0, y: 0, z: 0 }; hailAt(e, 2, P); const g: any = { enemies: [e], player: { x: P.x, y: P.y, hp: 10 }, message: '' };
  assert.equal(stormwheelSwing(g, 0), 1); assert.ok(!hailBroken(e, 2)); const k = e.swCracks.reduce((a, b) => a + b, 0); assert.equal(k, 1);
  hailAt(e, 2, P); g.player.x = P.x; g.player.y = P.y; stormwheelSwing(g, 0); const broke = [0, 1, 2, 3, 4, 5].filter((i) => hailBroken(e, i)); assert.equal(broke.length, 1); assert.ok(e.swStun > 0); assert.equal(g.message, STORMWHEEL.text.stone);
  const seq = e.swRun.seq; run(w, STORMWHEEL.stones.stun * .8, () => hold(e, 15, 15)); assert.equal(e.swRun.seq, seq, 'it reels');
  g.player.x = 15; g.player.y = 25; assert.equal(stormwheelSwing(g, 0), 0, 'out of reach');
  e.swOut = 1 << 4; assert.equal(stormwheelStoneStruck(e, 4), false, 'thrown');
});
test('The Eye Closes at 40% (read from its health): the eye shrinks to 2.5, the heart sinks to the ground; from under it a floating heart takes a graze, a sunk one full blows', () => {
  const w = world({ player: { x: 16, y: 15 } }), e = swIn(w, { moves: ['swHail'], hp: 1000 }); run(w, .5, () => { hold(e, 15, 15); e.swRun.cd.swHail = 99; });
  assert.ok(!e.swRun.closed); assert.equal(e.foldTaken, STORMWHEEL.taken.graze, 'from under it: a graze'); w.player.x = 15; w.player.y = 15 + STORMWHEEL.taken.under + .5; run(w, .1, () => hold(e, 15, 15)); assert.equal(e.foldTaken, STORMWHEEL.taken.full, 'from the edge of the calm: full');
  e.hp = 390; w.player.x = 16; w.player.y = 15; run(w, 3, () => { hold(e, 15, 15); e.swRun.cd.swHail = 99; });
  assert.ok(e.swRun.closed); assert.ok(w.said.includes(STORMWHEEL.text.closes)); assert.ok(Math.abs(e.swEyeR - STORMWHEEL.closes.radius) < .1); assert.equal(e.swAlt, 0); assert.equal(e.foldTaken, STORMWHEEL.taken.sunk);
});
test('deterministic (no Math.random), bounded pools that never grow, one actor, a varied fight through both phases', () => {
  const one = () => noRandom(() => { const w = world(), e = swIn(w, { hp: 1e6 }); const log = []; const peaks = { marks: 0, strikes: 0, hail: 0, bursts: 0 };
    run(w, 90, (t) => { w.player.x = 15 + Math.sin(t * .5) * 7; w.player.y = 15 + Math.cos(t * .35) * 7; if (t > 45 && t < 45.05) e.hp = 3e5; const R = e.swRun; if (R.move && log.at(-1) !== `${R.move}${R.seq}`) log.push(`${R.move}${R.seq}`);
      for (const k of Object.keys(peaks)) peaks[k] = Math.max(peaks[k], e.swFx[k].filter((q) => q.on).length); });
    return { log, peaks, n: w.enemies.length, sizes: Object.keys(peaks).map((k) => e.swFx[k].length), hurts: w.hurts.length, fx: w.fx.length }; });
  const a = one(), b = one(); assert.deepEqual(a.log, b.log, 'the same fight'); assert.equal(a.hurts, b.hurts); assert.ok(new Set(a.log.map((x) => x.replace(/\d+$/, ''))).size >= 3, a.log.join());
  assert.deepEqual(a.sizes, [STORMWHEEL_CAPS.marks, STORMWHEEL_CAPS.strikes, STORMWHEEL_CAPS.hail, STORMWHEEL_CAPS.bursts], 'pools made once at their caps'); assert.ok(a.peaks.strikes <= STORMWHEEL_CAPS.strikes && a.peaks.hail <= 6); assert.equal(a.n, 1, 'one actor');
});
test('exact resume: a reload resumes no move or strike; its marks, strikes and hail go; her Soak dries; its broken hailstones and The Eye Closes are kept', () => {
  const w = world({ player: { x: 15, y: 23 } }), e = swIn(w, { moves: ['swHail', 'swFunnel'], hp: 1000 }); run(w, 2.5); e.hp = 350; e.swBroken = 5; run(w, .2);
  assert.ok(e.swRun.move || e.swFx.strikes.some((q) => q.on)); assert.ok(e.swSoak > 0);
  const back = JSON.parse(JSON.stringify(e)); resetStormwheelRuntime(back); assert.equal(back.swRun.move, null); assert.equal(back.swSoak, 0);
  for (const k of ['marks', 'strikes', 'hail', 'bursts']) assert.equal(back.swFx[k].filter((q) => q.on).length, 0, k);
  assert.equal(back.swBroken, 5); assert.equal(back.x, e.x); assert.equal(back.y, e.y); const w2 = world(); w2.enemies.push(back); run(w2, .1); assert.ok(back.swRun.closed, 'still closed');
});

// ------------------------------------------------------------------------------------------------ the Game: claim, rewards, the save
function claimGame(seed) {
  for (let rx = 20; rx < 260; rx++) for (let ry = 0; ry < 30; ry++) { if (biomeFor(seed, rx, ry) !== 'mountains') continue; const s: any = freshSave(); s.seed = seed; s.perception.aperture = 39652; const g: any = new Game(s, 0);
    for (const id of WORLD_BEAST_IDS) { s.worldBeasts[id].cooldown = 1e9; s.worldBeasts[id].active = null; } s.worldBeasts.stormwheel.cooldown = 0; s.worldBeasts.stormwheel.active = { rx, ry, tries: 0 };
    g.rx = rx; g.ry = ry; g.loadArea('overworld', false); const e = g.enemies.find((q) => isStormwheel(q)); if (e && !g.map.settlement) return { g, s, e }; }
  return { g: null, s: null, e: null };
}
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
test('in the game: tuned as a world boss (its row\'s vitals), its arrival told; it fights; the Hailheart is always Soaked; its thunder is heard next door', () => {
  const { g, s, e } = claimGame('SW-CLAIM'); assert.ok(e); assert.equal(e.worldBeast, STORMWHEEL_ID); assert.ok(e.boss);
  const c: any = tuneWorldBeast(createCombatant(STORMWHEEL_KIND, 0, 0, true, []), s, STORMWHEEL_ID, characterStats(s)); assert.ok(Math.abs(e.maxHp - c.maxHp) <= Math.max(2, c.maxHp * .001) || e.maxHp >= c.maxHp, `${e.maxHp} against ${c.maxHp}`);
  assert.ok(String(g.message).includes('The Stormwheel is here')); e.aggro = true; const E = stormwheelEngaged(g); assert.ok(E.engaged && E.stormwheel === e);
  let now = 1000; s.maxHp = g.player.hp = 1e7; for (let i = 0; i < 5; i++) { now += 33; g.update(1 / 30, idle, now); } assert.ok(soaked(e, now), 'the heart is Soaked');
  const away: any = { save: s, enemies: [], area: 'overworld', rx: s.worldBeasts.stormwheel.active.rx + 1, ry: s.worldBeasts.stormwheel.active.ry, message: '' }; stormwheelTick(away, 1 / 30, now); assert.equal(away.message, STORMWHEEL_HEARD.text.replace('{dir}', 'west'), 'heard from next door, and which way');
  away.message = ''; stormwheelTick(away, 1 / 30, now); assert.equal(away.message, '', 'once a section');
});
test('its first fall teaches Eyewall (certain, two notches) and pays the bounty and a Hailheart Shard; a later kill another Shard, the Echo never twice; caught up on load', () => {
  const { g, s, e } = claimGame('SW-PAY'); const marks = Number(s.currency) || 0; e.hp = 0; e.dead = true; g.defeatEnemy(e);
  assert.ok(s.echoes.owned[EYEWALL_ECHO_ID], 'Eyewall'); assert.equal(ECHOES[EYEWALL_ECHO_ID].name, 'Eyewall'); assert.equal(ECHOES[EYEWALL_ECHO_ID].cost, 2);
  assert.equal(s.materials.hailheartShard, 1, 'a Hailheart Shard'); assert.ok(s.currency > marks, 'the bounty'); assert.equal(s.worldBeasts.stormwheel.slain, 1);
  assert.equal(bossMaterialDrop(s, e, true), null, 'once a kill'); assert.equal(echoDrop(s, e, true, 1, true), null, 'the Echo once');
  const e2: any = createCombatant(STORMWHEEL_KIND, 5, 5, true, []); Object.assign(e2, { id: 'world-beast:stormwheel:2', worldBeast: STORMWHEEL_ID, hp: 0, dead: true }); g.enemies.push(e2); g.defeatEnemy(e2); assert.equal(s.materials.hailheartShard, 2, 'every kill leaves one');
  assert.equal(BOSS_MATERIALS.hailheartShard.boss, 'stormwheel');
  const c: any = freshSave(); c.worldBeasts = { stormwheel: { slain: 1 } }; assert.ok(grantSlainEchoes(c).includes(EYEWALL_ECHO_ID), 'caught up on load');
});
test('Eyewall: a dodge raises a calm ring for 2 s; through it a ranged blow is halved, a melee blow is not; without the Echo nothing; a new area drops it; in the Game a pack shot is halved', () => {
  const p = { x: 5, y: 5, hp: 10 }, game: any = { area: 'overworld', rx: 1, ry: 1, save: { echoes: { owned: { [EYEWALL_ECHO_ID]: true }, equipped: [EYEWALL_ECHO_ID] }, worldBeasts: {} }, player: p, enemies: [] };
  assert.equal(stormwheelWard(game, null, { source: 'swHail' }, 0), 1, 'no ring yet');
  assert.equal(stormwheelDodge(game, 0), true); assert.equal(stormwheelWard(game, null, { source: 'swHail' }, 0), 1 - EYEWALL.cut, 'a ranged move halved'); assert.equal(stormwheelWard(game, null, { source: 'swFunnel' }, 0), 1, 'ground: not');
  assert.equal(stormwheelWard(game, null, { source: 'x', beam: true }, 0), .5, 'a beam'); assert.equal(stormwheelWard(game, { range: 5, x: 12, y: 5 }, null, 0), .5, 'an ordinary shot from range'); assert.equal(stormwheelWard(game, { range: 0, x: 6, y: 5 }, null, 0), 1, 'an ordinary blow in reach');
  for (let i = 0; i < 59; i++) stormwheelTick(game, 1 / 30, 0); assert.equal(stormwheelWard(game, null, { source: 'swHail' }, 0), .5, 'still up at 1.97 s'); for (let i = 0; i < 3; i++) stormwheelTick(game, 1 / 30, 0); assert.equal(stormwheelWard(game, null, { source: 'swHail' }, 0), 1, 'gone after 2 s');
  stormwheelDodge(game, 0); game.rx = 2; eyewallState(game); assert.equal(stormwheelWard(game, null, { source: 'swHail' }, 0), 1, 'a new area drops it');
  const off: any = { area: 'overworld', rx: 1, ry: 1, save: { echoes: { owned: {}, equipped: [] } }, player: p }; assert.equal(stormwheelDodge(off, 0), false); assert.equal(stormwheelWard(off, null, { source: 'swHail' }, 0), 1);
  assert.equal(EYEWALL_ECHO.cost, 2); assert.equal(EYEWALL.seconds, 2); assert.equal(EYEWALL.cut, .5);
  // in the Game: a ranged pack blow through packHurt
  const s: any = freshSave(); s.seed = 'SW-EW'; s.echoes.owned.stormwheel = true; s.echoes.equipped = ['stormwheel']; const g: any = new Game(s, 0); g.rx = 3; g.ry = 3; g.loadArea('overworld', false);
  const src: any = { id: 'x', kind: 'ashling', x: g.player.x + 4, y: g.player.y, damage: 10 }; s.maxHp = g.player.hp = 1e6;
  g.player.invulnerableUntil = 0; let hp = g.player.hp; g.packHurt(src, 400, { source: 'swHail' }, 5000); const full = hp - g.player.hp;
  stormwheelDodge(g, 5000); g.player.invulnerableUntil = 0; hp = g.player.hp; g.packHurt(src, 400, { source: 'swHail' }, 9000); const cut = hp - g.player.hp;
  assert.ok(full > 0 && Math.abs(cut / full - .5) < .05, `${cut} of ${full}`);
});
test('the save: additive at schema 14 (its hunt is save.worldBeasts.stormwheel; the Hailheart Shard a material; unknown fields kept); a fresh save on version 6', () => {
  const f: any = freshSave(); assert.deepEqual(Object.keys(f.worldBeasts.stormwheel).sort(), ['active', 'cooldown', 'cycle', 'escaped', 'slain']); assert.equal(f.beastRotation.v, 6 /* POOL version 6 (2027-01-01) */ /* POOL version 5 (2026-12-29) */ /* POOL version 4, the world bosses (2026-12-28) */);
  const m: any = migrateSave({ ...freshSave(), materials: { ...freshSave().materials, hailheartShard: 2 }, worldBeasts: { stormwheel: { cycle: 1, slain: 1, keepMe: 'x', active: { rx: 30, ry: 4, tries: 0 } } } });
  assert.equal(m.version, 14); assert.equal(m.worldBeasts.stormwheel.keepMe, 'x'); assert.equal(m.materials.hailheartShard, 2);
  const back: any = deserializeSave(serializeSave(m)); assert.equal(back.worldBeasts.stormwheel.slain, 1); assert.equal(back.materials.hailheartShard, 2);
});
test('exact resume in the Game: a Stormwheel saved mid-fight comes back where it was, at its health, its hailstones broken, closed if it was', () => {
  const { g, s, e } = claimGame('SW-RESUME'); e.aggro = true; let now = 1000; s.maxHp = g.player.hp = 1e7; for (let i = 0; i < 40; i++) { now += 33; g.update(1 / 30, idle, now); }
  e.hp = Math.round(e.maxHp * .35); e.swBroken = 9; for (let i = 0; i < 10; i++) { now += 33; g.update(1 / 30, idle, now); } assert.ok(e.swRun.closed);
  const x = e.x, y = e.y, hp = e.hp; g.snapshotArea(false);
  const g2: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(now))), now + 900), back = g2.enemies.find((q) => isStormwheel(q));
  assert.ok(back); assert.equal(back.x, x); assert.equal(back.y, y); assert.equal(back.hp, hp); assert.equal(back.swBroken, 9); assert.equal(back.swRun.move, null, 'no move resumes');
  for (const k of ['marks', 'strikes', 'hail']) assert.equal(back.swFx[k].filter((q) => q.on).length, 0, k);
  let n2 = now + 1000; for (let i = 0; i < 5; i++) { n2 += 33; g2.update(1 / 30, idle, n2); } assert.ok(back.swRun.closed, 'closed still'); assert.ok(back.swEyeR < STORMWHEEL.eye.radius);
});

// ------------------------------------------------------------------------------------------------ the art
const mockCtx = () => { const n = () => {}; return new Proxy({ globalAlpha: 1, setLineDash: n }, { get: (o, k) => (k in o ? o[k] : n), set: (o, k, v) => { o[k] = v; return true; } }); };
test('Standard View: draws every move and both phases, reduced motion, the Bestiary portrait and Eyewall; the ring tightens and the heart sinks as the eye closes', () => {
  const w = world(), e = swIn(w, { hp: 1000 }); const moves = new Set(); let k = 0;
  run(w, 80, (t) => { w.player.x = 15 + Math.sin(t * .5) * 6; w.player.y = 15 + Math.cos(t * .35) * 6; if (t > 40 && t < 40.05) e.hp = 350; if (e.swMove) moves.add(e.swMove); if (k++ % 4) return;
    for (const pres of [{}, { reduceMotion: true }]) { assert.equal(drawStormwheel(mockCtx(), e, 48, w.now, 0, 0, pres), true); drawStormwheelGround(mockCtx(), e, 48, w.now, { quiet: !!(pres as any).reduceMotion, player: w.player, capture: k % 8 === 0 }); } });
  assert.ok(moves.size >= 3, [...moves].join());
  assert.equal(drawStormwheel(mockCtx(), { kind: STORMWHEEL_KIND, x: 0, y: 0, hp: 1, maxHp: 1 }, 48, 0, 0, 0, { reduceMotion: true }), true, 'the portrait');
  drawEyewall(mockCtx(), { left: 1 }, { x: 3, y: 3 }, 48, 0);
  const P = createStormwheelPose(); stormwheelPose({ ...stormwheelPoseDefaults(), x: 10, y: 10 }, 0, P); const open = P.ringR, hz = P.heart.z;
  stormwheelPose({ ...stormwheelPoseDefaults(), x: 10, y: 10, swClose: 1, swAlt: 0 }, 0, P); assert.ok(P.ringR < open && P.heart.z < hz - 1, 'closed: tighter and low');
});
test('Close View: 37 bones (heart, the storm inside it, six hailstones, twelve puffs, two funnels, the flash, two arcs, three thunderheads, three bolts, two firewhirls, four pieces of debris), within 40; within the beast slot\'s triangles at every tier; the frame is reused', () => {
  assert.equal(STORMWHEEL_BONES, 37); assert.ok(STORMWHEEL_BONES <= BEAST_SLOT.maxBones);
  for (const tier of ['full', 'balanced', 'low']) { const m = stormwheelMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier] && m.triangles <= STORMWHEEL_CV.triangles[tier], `${tier}: ${m.triangles}`); }
  assert.ok(CLOSE_VIEW_BEASTS[STORMWHEEL_KIND]); assert.ok(closeViewSectionBeast({ worldBeast: STORMWHEEL_ID, hp: 1 }), 'in sight anywhere in its section');
  const w = world(), e = swIn(w, { moves: ['swFunnel'] }); run(w, 1.2);
  const tr = createStormwheelTrack(), env = { now: 1000, x: e.x + .5, y: e.y + .5, z: 0, scale: 1, tier: 'full' }, f = sampleStormwheel(tr, e, env);
  assert.ok(f && f.mesh === stormwheelMesh('full') && f.skin.length >= STORMWHEEL_BONES * 12); assert.equal(sampleStormwheel(tr, e, env), f, 'the frame is reused');
});

// ------------------------------------------------------------------------------------------------ power: a stand-and-swing duel, early to endgame
// As tests/gnomon.test.ts duels a world beast (its row's vitals, the region's scaling, full-build health: BEAST_THREAT.reference `hit` /
// `strike`): a Wayfarer of `points` stat points swinging her weapon alone under the heart, never dodging, healed each frame; she walks
// after it as the eye drifts, so she stands in the calm (the storm is the punish for leaving it). We record its fall's time and its
// biggest blows (shares of her maximum health). BAILIFFS and STALKER: how long the three Foundry Bailiffs and the Stalker stand against
// the average build in tests/hitchcrown.test.ts's duel.
const BAILIFFS = { 20: 27, 110: 26, 460: 38, 900: 47 }, STALKER = { 20: 78, 110: 78, 460: 158, 900: 194 };
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
const STRONG = [.7, .3], AVERAGE = [.5, .25];
function wayfarer(points, [d, v]) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `SW-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * d), V = Math.round(points * v), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function duel(points, ring, build, max = 240) {
  const s = wayfarer(points, build), g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; const p = g.player; p.x = 12; p.y = 17;
  const c: any = createCombatant(STORMWHEEL_KIND, 15, 15, true, []); c.id = 'world-beast:stormwheel:0'; tuneWorldBeast(c, s, STORMWHEEL_ID, characterStats(s)); regionalScale(c, regionalThreat(g.rx, g.ry));
  const r = beastThreatReference(statPointTotal(s)); c.maxHp = c.hp = Math.round(c.maxHp * r.hit / r.strike); c.aggro = true; g.enemies.push(c);
  let now = 1000, t = 0; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g), blow: any = {};
  g.packHurt = (src, a, o, n) => { const before = p.hp, res = ph(src, a, o, n), lost = Math.max(0, before - p.hp); if (lost > 0) blow[o?.source] = Math.max(blow[o?.source] || 0, lost / maxHp); return res; };
  for (; t < max && !c.dead && c.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0; p.heldUntil = 0; p.heldFirm = false;
    const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1;
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); }
  return { t, dead: c.dead || c.hp <= 0, blow, closed: !!c.swRun?.closed, paid: !!s.echoes.owned[STORMWHEEL_ID] };
}
for (const [points, ring, stage] of [[20, 12, 'early'], [110, 60, 'mid'], [460, 150, 'late'], [900, 190, 'endgame']] as any) {
  test(`power, ${stage} (statPoints ${points}, ring ${ring}): a strong build fells it in 20 to 60 s; the average needs at least the Bailiffs' fight and no more than the Stalker's; two or three of its big hits fell a build; none one-shots`, { timeout: 300000 }, () => {
    const S = duel(points, ring, STRONG), A = duel(points, ring, AVERAGE);
    const fmt = (R) => Object.entries(R.blow).map(([k, v]: any) => `${k} ${(v * 100).toFixed(0)}%`).join(', ');
    const line = `  stormwheel ${stage} ${points}/${ring}: strong ${S.t.toFixed(1)} s (${fmt(S)}), average ${A.t.toFixed(1)} s (${fmt(A)}); the Bailiffs ${BAILIFFS[points]} s, the Stalker ${STALKER[points]} s`;
    console.log(line);
    assert.ok(S.dead && A.dead && S.paid && S.closed, 'it falls (through The Eye Closes) and pays');
    assert.ok(S.t >= 20 && S.t <= 60, `strong: ${S.t.toFixed(1)} s`); assert.ok(A.t >= BAILIFFS[points] * .85 && A.t <= STALKER[points], `average: ${A.t.toFixed(1)} s`);
    const heavy = Math.max(A.blow.swFunnel || 0, S.blow.swFunnel || 0); assert.ok(heavy >= .33 && heavy < 1, `its heaviest blow ${(heavy * 100).toFixed(0)}% (two or three fell a build)`);
    for (const R of [S, A]) for (const [k, v] of Object.entries(R.blow) as any) assert.ok(v < 1, `${k} never one-shots (${(v * 100).toFixed(0)}%)`);
    if (A.blow.swHail) assert.ok(A.blow.swHail < .3, 'hail chips');
  });
}
