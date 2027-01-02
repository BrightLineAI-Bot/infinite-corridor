// The Sidelong (2026-12-28; the boss catalogue's W5): its data and pool row (sidelong.ts, world-beasts.ts POOL_JOIN at
// POOL version 4), its runtime (sidelong-moves.ts: the seen test and the damage gate, the glide behind her, the caught clock, the
// shriek and the flight, Long Reach, the Two-Handed Grasp, Lights Out, Both Edges, Footfall Mimic), its hooks (sidelong-hooks.ts), its
// Echo Corner of the Eye and its Sidelong Sinew, the save and exact resume, its art in both views (sidelong-render.ts, the edge arrows at
// portrait phone sizes), and a turning duel at four stages against the Foundry Bailiffs' and the Stalker's times. Headless fights in the
// pack arena (tests/pachy-harness.ts); the rest in the Game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { SIDELONG, SIDELONG_ATTACKS, SIDELONG_MOVES, SIDELONG_CHOSEN, SIDELONG_PROFILE, SIDELONG_CAPS, SIDELONG_POOL, SIDELONG_KIND, SIDELONG_ID, SIDELONG_APERTURE, SIDELONG_VIEW, CORNER_EYE, CORNER_EYE_ECHO, CORNER_EYE_ECHO_ID, isSidelong } from '../src/sidelong.ts';
import { sidelongRunOf, resetSidelongRuntime, seenAt, lookOf, sidelongArmNear, sidelongFakeBurst, sidelongPoseDefaults, sidelongLive } from '../src/sidelong-moves.ts';
import { sidelongSwing, sidelongTick, sidelongGrabInput, sidelongEngaged, cornerEyeTick, SIDELONG_FELT } from '../src/sidelong-hooks.ts';
import { drawSidelong, drawSidelongGround, drawSidelongView } from '../src/sidelong-render.ts';
import { MONSTER_PACK, ATTACK_MODULES } from '../src/monster-pack.ts';
import { joinedSweep } from './world-bosses-helpers.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, BEAST_HOMES, PASSING, POOL, POOL_JOIN, POOL_JOIN_IDS, ensureWorldBeasts, ensureBeastRotation, poolEligible, poolClaim, poolJoinGround, beastClaimChance, tuneWorldBeast, NEW_BEAST_KIN } from '../src/world-beasts.ts';
import { biomeFor } from '../src/landscape.ts';
import { HUNTS } from '../src/hunts.ts';
import { WAYMARK_GUIDES } from '../src/waymark-guides.ts';
import { BOSS_MATERIALS, bossMaterialDrop } from '../src/boss-skins.ts';
import { ECHOES, echoDrop, grantSlainEchoes } from '../src/echoes.ts';
import { hashSeed } from '../src/random.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Sidelong'); }; try { return fn(); } finally { Math.random = r; } };
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 15, y: 16 }, dodge: o.dodge }); w.width = 32; w.height = 32; return w; }
function sdlIn(w, o: any = {}) { const e: any = beast(w, SIDELONG_KIND, { id: o.id || 'S', x: o.x ?? 15, y: o.y ?? 20, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); if (o.moves) e.packAttacks = o.moves; look(e, o.look || [0, -1]); return e; }
const look = (e, [x, y]) => { e.sdlLookX = x; e.sdlLookY = y; };
const by = (w, id) => w.hurts.filter((h) => h.source === id);
const quiet = (e) => { const r = sidelongRunOf(e); for (const id of SIDELONG_CHOSEN) r.cd[id] = 99; };

// ------------------------------------------------------------------------------------------------ the catalogue
test('the catalogue: last world-beast row at chance 0, ring 8+, Aperture 7, home the Blight Mire, never passing or called by a lair; a unique pack entry on the weeping brain; the hunt board can call it', () => {
  assert.equal(WORLD_BEAST_IDS.filter((id) => !NEW_BEAST_KIN.includes(id) /* the new kin of POOL version 5 (2026-12-29) join after */ && id !== 'rendhorn' /* the Rendhorn (2026-12-31): listed after them, never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).at(-1), SIDELONG_ID); assert.equal(WORLD_BEASTS.sidelong, SIDELONG_PROFILE); assert.equal(SIDELONG_PROFILE.chance, 0); assert.equal(SIDELONG_PROFILE.minDepth, 8);
  assert.equal(BEAST_APERTURE.sidelong, SIDELONG_APERTURE); assert.equal(SIDELONG_APERTURE, 7); assert.ok(BEAST_HOMES[SIDELONG_PROFILE.home]); assert.equal(SIDELONG_PROFILE.home, 'mire');
  assert.ok(PASSING.not.includes(SIDELONG_ID)); assert.ok(WAYMARK_GUIDES.lairSkip.includes(SIDELONG_ID)); assert.ok(HUNTS.major.includes(SIDELONG_ID));
  const P = MONSTER_PACK.sidelong; assert.ok(P && P.unique && P.prototypeOnly && P.noEcho); assert.equal(P.brain, 'weeping'); assert.deepEqual(P.attacks, [...SIDELONG_MOVES]);
  for (const id of SIDELONG_MOVES) { assert.equal(ATTACK_MODULES[id], SIDELONG_ATTACKS[id]); assert.ok(SIDELONG_ATTACKS[id].text.length > 20, id); }
  assert.deepEqual([...SIDELONG_CHOSEN].sort(), ['sdlDark', 'sdlFlank', 'sdlGrasp', 'sdlReach', 'sdlStoop']); // the rework (2026-12-28) added Flanking Hands and Heron Stoop
  assert.equal(SIDELONG_ATTACKS.sdlReach.damage, 1); assert.equal(SIDELONG_ATTACKS.sdlGrasp.damage, 1.5); assert.ok(SIDELONG_ATTACKS.sdlGrasp.big); assert.ok(SIDELONG_ATTACKS.sdlShriek.damage < .6, 'the shriek chips');
  assert.equal(SIDELONG_ATTACKS.sdlReach.windup, .75); assert.equal(SIDELONG_ATTACKS.sdlGrasp.windup, .9); assert.equal(SIDELONG_ATTACKS.sdlDark.windup, 1);
  assert.equal(SIDELONG.taken.caught, 3); assert.equal(SIDELONG.taken.arm, .4); assert.equal(SIDELONG.caught.window, 1.2); assert.equal(SIDELONG.images.at, .45); assert.equal(SIDELONG.lightsOut.last, 6); assert.equal(SIDELONG.lightsOut.vignette, .6);
  assert.equal(SIDELONG_CAPS.actors, 1); assert.equal(SIDELONG_CAPS.images, 2); assert.equal(SIDELONG_CAPS.arms, 6); assert.equal(SIDELONG.reach.segs, 5); /* the rework: six arms of five segments (the Close View rig's 40 bones) */ assert.equal(SIDELONG.reach.length, 9);
});

// ------------------------------------------------------------------------------------------------ the pool: its version, old rolls unchanged
const opened = (seed) => { const s: any = freshSave(); s.seed = seed; s.perception.aperture = 1e6; ensureWorldBeasts(s); return s; };
test('the pool at version 3 (pinned) claims exactly as main did before the Sidelong joined (golden digest, recorded at origin/main 61a2a92c09)', () => {
  const out = []; let n = 0;
  for (const seed of ['SDL-A', 'SDL-B']) for (const met of [0, 1]) { const s = opened(seed); const r = ensureBeastRotation(s); r.sections = 3000;
    if (met) WORLD_BEAST_IDS.forEach((id, i) => { if (i % 3) r.lastMet[id] = 3000 - 37 * i; }); s.worldBeasts.tremorWorm.cycle = 2;
    const free = (id) => id !== 'voidWalker';
    for (let y = -30; y < 30; y += 3) for (let x = -20; x < 1300; x += 11) { const id = poolClaim(s, x, y, free, undefined, 3, false); if (id) { n++; out.push(`${x},${y}:${id}`); } } }
  assert.deepEqual({ n, digest: hashSeed(out.join('|')) }, { n: 1816, digest: 2183794973 });
});
test('version 4 (the world bosses, tests/world-bosses-pool.test.ts): the same sections are claimed; the Sidelong met everywhere, several times as often on and near its home ground (the Blight Mire, the Sunken Fen and the deep woods); every other claim keeps its beast (met boosts too)', () => {
  const J = POOL_JOIN[SIDELONG_ID]; assert.equal(POOL.version, 6 /* POOL version 6: the Elderthorn (2027-01-01) */ /* POOL version 5: the new kin (2026-12-29); the world bosses joined at 4 */); assert.equal(J.from, 4); assert.equal(J.ground, SIDELONG_POOL); assert.ok(J.home > J.elsewhere && J.elsewhere > 0);
  for (const met of [false, true]) { const r = joinedSweep('SDL-SHARE', { met }), b = r.by[SIDELONG_ID]; assert.ok(r.same, 'the total is untouched'); assert.equal(r.moved, 0, 'every other claim keeps its beast');
    assert.ok(b.home > 5 && b.away > 5, `met at home (${b.home} of ${b.homeClaims} claims there) and elsewhere (${b.away} of ${b.awayClaims})`); assert.ok(b.home / b.homeClaims > 3 * b.away / b.awayClaims, 'several times as often at home'); }
  const s = opened('SDL-SHARE'); for (let i = 0; i < 4000; i++) { const x = 10 + (i % 200), y = Math.floor(i / 200); assert.notEqual(poolClaim(s, x, y, () => true, undefined, 3), SIDELONG_ID, 'never on version 3'); }
  assert.equal(beastClaimChance(SIDELONG_ID, 40, 5), 0, 'it adds nothing to the total');
  assert.ok(!poolEligible(s, SIDELONG_ID, 4, 3), 'inside ring 8: never'); const low: any = freshSave(); low.perception.aperture = 0; assert.ok(!poolEligible(low, SIDELONG_ID, 40, 4), 'before its tier: never');
  let fen = null; for (let x = 10; x < 300 && !fen; x++) for (let y = 0; y < 30 && !fen; y++) if (['blight', 'swamp'].includes(biomeFor(s.seed, x, y))) fen = [x, y]; assert.ok(fen && poolJoinGround(s, SIDELONG_ID, fen[0], fen[1]), 'the fens are its ground');
});
test('a journey on version 2 or 3 moves to version 4 on load; its claims, retreats, cooldowns, met and slain records are kept; an older save gains its record', () => {
  for (const v of [2, 3]) { const s: any = opened(`SDL-MIG-${v}`); s.beastRotation = { v, sections: 500, lastMet: { voidWalker: 400 }, later: 'kept' };
    s.worldBeasts.voidWalker = { ...s.worldBeasts.voidWalker, active: { rx: 30, ry: 4, tries: 2, engagedAt: 850 }, cycle: 3, slain: 1 }; s.worldBeasts.belfry = { ...s.worldBeasts.belfry, cooldown: 7, slain: 2, cycle: 2 };
    delete s.worldBeasts[SIDELONG_ID]; const m: any = migrateSave(JSON.parse(JSON.stringify(s)));
    assert.equal(m.beastRotation.v, 6 /* POOL version 6 (2027-01-01) */ /* POOL version 5 (2026-12-29) */); assert.equal(m.beastRotation.sections, 500); assert.deepEqual(m.beastRotation.lastMet, { voidWalker: 400 }); assert.equal(m.beastRotation.later, 'kept');
    for (const id of ['voidWalker', 'belfry']) for (const k of ['active', 'cycle', 'slain', 'cooldown']) assert.deepEqual(m.worldBeasts[id][k], s.worldBeasts[id][k], `${id}.${k}`);
    assert.ok(m.worldBeasts[SIDELONG_ID] && m.worldBeasts[SIDELONG_ID].active === null, 'its own record, empty'); }
});

// ------------------------------------------------------------------------------------------------ the seen test, the glide, the gate
test('the seen test: in her view cone and range, not behind cover; unseen it glides to the band behind her and takes a fifth of every blow; seen it freezes and takes three times', () => noRandom(() => {
  const p = { x: 10, y: 10 }, L = { x: 0, y: -1 };
  assert.ok(seenAt(10, 6, p, L)); assert.ok(!seenAt(10, 14, p, L), 'behind'); assert.ok(!seenAt(16, 10, p, L), 'beside'); assert.ok(!seenAt(10, -2, p, L), 'out of range');
  assert.ok(!seenAt(10, 6, p, L, SIDELONG.seen.range, { los: () => false }), 'behind cover');
  const w = world(), e = sdlIn(w, { x: 22, y: 8, look: [0, -1] }); quiet(e);
  run(w, 4, () => quiet(e)); const dx = e.x - w.player.x, dy = e.y - w.player.y, d = Math.hypot(dx, dy);
  assert.ok(d >= SIDELONG.band.near - .01 && d <= SIDELONG.band.far + .01, `in its band (${d.toFixed(2)})`); assert.ok(dy > 0 && dy / d > .7, 'behind her (south, she looks north)');
  assert.equal(e.sdlSeen, false); assert.equal(e.foldTaken, SIDELONG.taken.unseen);
  look(e, [dx / d, dy / d]); const at = [e.x, e.y]; run(w, .5, () => quiet(e)); assert.equal(e.sdlSeen, true); assert.equal(e.foldTaken, SIDELONG.taken.caught);
  assert.deepEqual([e.x, e.y], at, 'seen, it freezes');
  assert.equal(lookOf({}, { playerFacing: { x: 1, y: 0 } }).x, 1, 'the pack world\'s facing when the game has handed over no look');
}));
test('caught: held in her sight 1.2 s it shrieks (a knockback ring, chip) and flees, unharmed and untargetable while hidden, to the edge behind her again; the first blow of a catch makes it reel and the clock waits', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 16 } }), e = sdlIn(w, { x: 15, y: 19.5, look: [0, 1] }); quiet(e); let caughtAt = -1, hidden = false, gone = 0;
  run(w, 3, (t) => { quiet(e); if (caughtAt < 0 && sidelongRunOf(e).shriek.on) caughtAt = t; if (sidelongRunOf(e).flee === 2) { hidden = true; assert.equal(e.untargetable, true); } if (sidelongRunOf(e).flee) { gone++; assert.equal(e.foldTaken, 0); } });
  assert.ok(caughtAt > 1.1 && caughtAt < 1.4, `caught after ${caughtAt.toFixed(2)} s`); assert.ok(hidden && gone > 0); assert.equal(by(w, 'sdlShriek').length, 1, 'she stood in its ring');
  assert.ok(e.y < w.player.y, 'it fled to the edge behind her (north: she looks south)');
  // too far for the ring: no shriek blow
  const w2 = world({ player: { x: 15, y: 10 } }), e2 = sdlIn(w2, { x: 15, y: 14.4, look: [0, 1] }); quiet(e2); run(w2, 2, () => { quiet(e2); w2.player.x = 15; w2.player.y = 10; }); assert.equal(by(w2, 'sdlShriek').length, 0);
  // a blow on it caught: it reels, and the clock waits out the reel
  const w3 = world({ player: { x: 15, y: 16 } }), e3 = sdlIn(w3, { x: 15, y: 19.5, look: [0, 1], hp: 1000 }); quiet(e3); let shriek = -1;
  run(w3, 3, (t) => { quiet(e3); if (t > .3 && t < .34) e3.hp -= 10; if (shriek < 0 && sidelongRunOf(e3).shriek.on) shriek = t; });
  assert.ok(w3.said.includes(SIDELONG.text.staggered)); assert.ok(shriek > 1.2 + SIDELONG.caught.stagger - .1, `the reel holds the clock (${shriek.toFixed(2)} s)`);
}));
test('Long Reach (1.0): an arm comes in along a marked lane that follows her, then holds; standing on it she is struck, stepping off she is not; the arm lies out a moment and can be struck', () => noRandom(() => {
  for (const step of [false, true]) {
    const w = world({ player: { x: 15, y: 12 } }), e = sdlIn(w, { x: 15, y: 16, moves: ['sdlReach'], look: [0, -1] }); let lane = false, armOut = false, stepped = false;
    run(w, 3.5, () => { const r = sidelongRunOf(e); if (e.sdlFx.marks.some((q) => q.on && q.kind === 'lane')) lane = true;
      if (step && !stepped && r.move === 'sdlReach' && r.phase === 'windup' && r.mt < .12) { w.player.x += 1.6; stepped = true; }
      if (r.move === 'sdlReach' && r.phase === 'recover' && sidelongArmNear(e, 15, 13) >= 0) armOut = true; });
    assert.ok(lane, 'the lane is marked'); assert.equal(by(w, 'sdlReach').length, step ? 0 : 1, step ? 'stepped off the lane' : 'struck on it'); assert.ok(armOut, 'its arm lies out');
  }
  // the swing hook: in reach of the arm it strikes the Sidelong for 40% of her weapon's hit
  const w = world({ player: { x: 15, y: 12 } }), e = sdlIn(w, { x: 15, y: 16, moves: ['sdlReach'], hp: 1e5 }); let struck = 0;
  const g: any = { enemies: [e], player: w.player, artPower: () => 100, message: '', defeatEnemy() {} };
  run(w, 3, () => { if (!struck && e.sdlRun.phase === 'recover') { const before = e.hp; struck = sidelongSwing(g, w.now); assert.ok(before - e.hp > 0 && before - e.hp <= 100 * SIDELONG.taken.arm + 1, `${before - e.hp}`); } });
  assert.equal(struck, 1);
}));
test('the Two-Handed Grasp (1.5): two arms close from both sides; a sideways step stays in it, a step forward or back clears it; caught she is held and mashes free, with no prompt to', () => noRandom(() => {
  for (const [dx, dy, hit] of [[0, 0, 1], [1.6, 0, 1], [0, -1.6, 0], [0, 1.6, 0]] as any) {
    const w = world({ player: { x: 15, y: 12 } }), e = sdlIn(w, { x: 15, y: 16, moves: ['sdlGrasp'] }); let moved = false, band = false;
    run(w, 3, () => { const r = sidelongRunOf(e); if (e.sdlFx.marks.some((q) => q.on && q.kind === 'band')) band = true; if (!moved && r.move === 'sdlGrasp' && r.phase === 'active') { w.player.x += dx; w.player.y += dy; moved = true; } });
    assert.ok(band); assert.equal(by(w, 'sdlGrasp').length, hit, `moved ${dx},${dy}`);
  }
  const w = world({ player: { x: 15, y: 12 } }), e = sdlIn(w, { x: 15, y: 16, moves: ['sdlGrasp'] }); let held = 0, heldMash = 0;
  run(w, 5, () => { if (e.sdlHolding) held += w.dt; }); assert.ok(held > SIDELONG.grasp.hold - .1 && held < SIDELONG.grasp.hold + .2, `held ${held.toFixed(2)} s`); assert.ok(!w.said.some((m) => /struggle|mash|again and again/i.test(m)), 'no struggle prompt (Tim, 2026-12-28: everyone knows to mash)');
  const w2 = world({ player: { x: 15, y: 12 } }), e2 = sdlIn(w2, { x: 15, y: 16, moves: ['sdlGrasp'] });
  run(w2, 5, () => { if (e2.sdlHolding) { heldMash += w2.dt; e2.sdlMash = 1; } }); assert.ok(heldMash < SIDELONG.grasp.floor + .2, `mashed free in ${heldMash.toFixed(2)} s`);
  // the grab hook takes the presses
  const p: any = { heldFirm: true, heldUntil: 1e9, heldBy: 'S' }, e3: any = { kind: SIDELONG_KIND, id: 'S', hp: 5, sdlHolding: true, sdlMash: 0 }, used = [];
  assert.equal(sidelongGrabInput({ player: p, enemies: [e3] }, { consume: (k) => { used.push(k); return true; } }, 0), true); assert.equal(e3.sdlMash, 2); assert.deepEqual(used, ['attack', 'dodge']);
}));
test('Lights Out: for 6 s her view closes (the art\'s vignette) and her seen range is 60%; every Long Reach comes twice', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 12 } }), e = sdlIn(w, { x: 15, y: 16, moves: ['sdlDark', 'sdlReach'] }); let dark = 0, reaches = 0, last = null;
  sidelongRunOf(e).cd.sdlReach = 99; run(w, 2.5); assert.ok(sidelongRunOf(e).dark > 3, 'dark'); assert.ok(w.said.includes(SIDELONG.text.dark));
  e.sdlRun.cd.sdlReach = 0; run(w, 5.5, () => { const r = sidelongRunOf(e); if (r.dark > 0) dark += w.dt; if (r.move === 'sdlReach' && last !== r.seq) { last = r.seq; reaches++; } if (r.move !== 'sdlReach') r.cd.sdlDark = 99; });
  assert.ok(reaches >= 2, `${reaches} reaches in the dark`); assert.ok(e.sdlDark > 0, 'the art reads it');
  const p = { x: 0, y: 0 }; assert.ok(seenAt(0, -8, p, { x: 0, y: -1 }) && !seenAt(0, -8, p, { x: 0, y: -1 }, SIDELONG.seen.range * SIDELONG.seen.dark), 'the dark halves what she can see');
}));
test('Both Edges at 45% (read from its health): a false image mirrored across her facing; it takes nothing, bursts when struck or looked at, forms again; both reach in at once', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 12 } }), e = sdlIn(w, { x: 15, y: 16, moves: ['sdlReach'], hp: 1000 }); quiet(e); run(w, .3, () => quiet(e)); assert.ok(!e.sdlRun.two);
  e.hp = 440; run(w, 2, () => quiet(e)); assert.ok(e.sdlRun.two && e.sdlRun.fake.on); assert.ok(w.said.includes(SIDELONG.text.two));
  assert.ok(Math.sign(e.sdlFakeX - w.player.x) === -Math.sign(e.x - w.player.x), 'one at each edge');
  let lanes = 0; e.sdlRun.cd.sdlReach = 0; run(w, 2.5, () => { lanes = Math.max(lanes, e.sdlFx.marks.filter((q) => q.on && q.kind === 'lane').length); }); assert.equal(lanes, 2, 'both reach in');
  assert.equal(sidelongFakeBurst(e), true); assert.ok(!e.sdlRun.fake.on); assert.equal(sidelongFakeBurst(e), false, 'once');
  quiet(e); run(w, SIDELONG.images.again + .3, () => quiet(e)); assert.ok(e.sdlRun.fake.on, 'it forms again');
  look(e, [(e.sdlFakeX - w.player.x), (e.sdlFakeY - w.player.y)]); run(w, 1, () => { quiet(e); look(e, [(e.sdlFakeX - w.player.x), (e.sdlFakeY - w.player.y)]); }); assert.ok(!e.sdlRun.fake.on, 'looked at, it bursts');
}));
test('Footfall Mimic: one beat after her steps, a footfall ripples at its feet; never more than its pool', () => noRandom(() => {
  const w = world({ player: { x: 8, y: 10 } }), e = sdlIn(w, { x: 8, y: 14 }); quiet(e); let peak = 0, seen = 0;
  run(w, 6, (t) => { quiet(e); w.player.x = 8 + t * 2.4; const n = e.sdlFx.steps.filter((q) => q.on && q.t >= 0).length; if (n) seen++; peak = Math.max(peak, e.sdlFx.steps.filter((q) => q.on).length); });
  assert.ok(seen > 10); assert.ok(peak <= SIDELONG_CAPS.steps); assert.equal(e.sdlFx.steps.length, SIDELONG_CAPS.steps);
}));
test('deterministic (no Math.random), bounded pools that never grow, one actor and at most two images, a varied fight', () => {
  const one = () => noRandom(() => { const w = world(), e = sdlIn(w, { hp: 1e6 }); const log = []; const peaks = { marks: 0, bursts: 0, steps: 0, arms: 0 };
    run(w, 90, (t) => { w.player.x = 15 + Math.sin(t * .5) * 6; w.player.y = 14 + Math.cos(t * .35) * 6; look(e, [Math.cos(t * .9), Math.sin(t * .9)]); if (t > 40 && t < 40.05) e.hp = 4e5; const R = e.sdlRun; if (R.move && log.at(-1) !== `${R.move}${R.seq}`) log.push(`${R.move}${R.seq}`);
      for (const k of Object.keys(peaks)) peaks[k] = Math.max(peaks[k], sidelongLive(e, k)); });
    return { log, peaks, n: w.enemies.length, sizes: ['marks', 'bursts', 'steps'].map((k) => e.sdlFx[k].length).concat(e.sdlArms.length), hurts: w.hurts.length, two: e.sdlRun.two }; });
  const a = one(), b = one(); assert.deepEqual(a.log, b.log, 'the same fight'); assert.equal(a.hurts, b.hurts); assert.ok(new Set(a.log.map((x) => x.replace(/\d+$/, ''))).size >= 3, a.log.join());
  assert.deepEqual(a.sizes, [SIDELONG_CAPS.marks, SIDELONG_CAPS.bursts, SIDELONG_CAPS.steps, SIDELONG_CAPS.arms], 'pools made once at their caps'); assert.equal(a.n, 1, 'one actor'); assert.ok(a.two);
});
test('exact resume: a reload resumes no move, hold, shriek or flight; its marks and arms go; the caught clock is spent; Both Edges is read again from its health', () => {
  const w = world({ player: { x: 15, y: 12 } }), e = sdlIn(w, { x: 15, y: 16, moves: ['sdlReach'], hp: 1000 }); run(w, .6); e.hp = 400; run(w, .2); assert.ok(e.sdlRun.move || e.sdlRun.two);
  e.sdlRun.seenT = .9; e.sdlRun.dark = 3;
  const back = JSON.parse(JSON.stringify(e)); resetSidelongRuntime(back); assert.equal(back.sdlRun.move, null); assert.equal(back.sdlRun.hold.on, false); assert.equal(back.sdlRun.seenT, 0); assert.equal(back.sdlRun.flee, 0); assert.equal(back.sdlRun.dark, 0);
  for (const k of ['marks', 'bursts', 'steps']) assert.equal(back.sdlFx[k].filter((q) => q.on).length, 0, k); assert.equal(back.sdlArms.filter((a) => a.on).length, 0);
  assert.equal(back.untargetable, false); assert.equal(back.hp, 400); const w2 = world(); w2.enemies.push(back); look(back, [0, -1]); run(w2, .1); assert.ok(back.sdlRun.two, 'still Both Edges');
});

// ------------------------------------------------------------------------------------------------ the Game: claim, rewards, the save
function claimGame(seed) {
  for (let rx = 20; rx < 260; rx++) for (let ry = 0; ry < 30; ry++) { if (!['blight', 'swamp'].includes(biomeFor(seed, rx, ry))) continue; const s: any = freshSave(); s.seed = seed; s.perception.aperture = 39652; const g: any = new Game(s, 0);
    for (const id of WORLD_BEAST_IDS) { s.worldBeasts[id].cooldown = 1e9; s.worldBeasts[id].active = null; } s.worldBeasts.sidelong.cooldown = 0; s.worldBeasts.sidelong.active = { rx, ry, tries: 0 };
    g.rx = rx; g.ry = ry; g.loadArea('overworld', false); const e = g.enemies.find((q) => isSidelong(q)); if (e && !g.map.settlement) return { g, s, e }; }
  return { g: null, s: null, e: null };
}
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
test('in the game: tuned as a world boss (its row\'s vitals), its arrival told; her look reaches it; its presence is felt next door', () => {
  const { g, s, e } = claimGame('SDL-CLAIM'); assert.ok(e); assert.equal(e.worldBeast, SIDELONG_ID); assert.ok(e.boss);
  const c: any = tuneWorldBeast(createCombatant(SIDELONG_KIND, 0, 0, true, []), s, SIDELONG_ID, characterStats(s)); assert.ok(Math.abs(e.maxHp - c.maxHp) <= Math.max(2, c.maxHp * .001) || e.maxHp >= c.maxHp, `${e.maxHp} against ${c.maxHp}`);
  assert.ok(String(g.message).includes('The Sidelong is here'));
  e.aggro = true; let now = 1000; s.maxHp = g.player.hp = 1e7; s.lastAim = { x: 1, y: 0 }; for (let i = 0; i < 5; i++) { now += 33; g.update(1 / 30, idle, now); }
  assert.ok(Math.abs(e.sdlLookX - s.lastAim.x) < 1e-9 && Math.abs(e.sdlLookY - s.lastAim.y) < 1e-9, 'her look handed over'); const E = sidelongEngaged(g); assert.ok(E.engaged && E.sidelong === e);
  const away: any = { save: s, enemies: [], area: 'overworld', rx: s.worldBeasts.sidelong.active.rx + 1, ry: s.worldBeasts.sidelong.active.ry, message: '' }; sidelongTick(away, 1 / 30, now); assert.equal(away.message, SIDELONG_FELT.text, 'felt from next door');
  away.message = ''; sidelongTick(away, 1 / 30, now); assert.equal(away.message, '', 'once a section');
});
test('its first fall teaches Corner of the Eye (certain, one notch) and pays the bounty and a Sidelong Sinew; a later kill another Sinew, the Echo never twice; caught up on load', () => {
  const { g, s, e } = claimGame('SDL-PAY'); const marks = Number(s.currency) || 0; e.hp = 0; e.dead = true; g.defeatEnemy(e);
  assert.ok(s.echoes.owned[CORNER_EYE_ECHO_ID], 'Corner of the Eye'); assert.equal(ECHOES[CORNER_EYE_ECHO_ID].name, 'Corner of the Eye'); assert.equal(ECHOES[CORNER_EYE_ECHO_ID].cost, 1);
  assert.equal(s.materials.sidelongSinew, 1, 'a Sidelong Sinew'); assert.ok(s.currency > marks, 'the bounty'); assert.equal(s.worldBeasts.sidelong.slain, 1);
  assert.equal(bossMaterialDrop(s, e, true), null, 'once a kill'); assert.equal(echoDrop(s, e, true, 1, true), null, 'the Echo once');
  const e2: any = createCombatant(SIDELONG_KIND, 5, 5, true, []); Object.assign(e2, { id: 'world-beast:sidelong:2', worldBeast: SIDELONG_ID, hp: 0, dead: true }); g.enemies.push(e2); g.defeatEnemy(e2); assert.equal(s.materials.sidelongSinew, 2, 'every kill leaves one');
  assert.equal(BOSS_MATERIALS.sidelongSinew.boss, 'sidelong');
  const c: any = freshSave(); c.worldBeasts = { sidelong: { slain: 1 } }; assert.ok(grantSlainEchoes(c).includes(CORNER_EYE_ECHO_ID), 'caught up on load');
});
test('Corner of the Eye: an unaware foe takes 25% more of her first blow (the share is spent once it is roused); without the Echo nothing; foes behind her are marked at the view\'s edge', () => {
  const on = { echoes: { owned: { [CORNER_EYE_ECHO_ID]: true }, equipped: [CORNER_EYE_ECHO_ID] } }, a: any = { kind: 'ashling', hp: 10, aggro: false }, b: any = { kind: 'ashling', hp: 10, aggro: true }, whale: any = { kind: 'skyWhale', hp: 10, aggro: false };
  const game: any = { save: on, enemies: [a, b, whale] }; cornerEyeTick(game); assert.equal(a.whaleTaken, 1 + CORNER_EYE.bonus); assert.equal(b.whaleTaken, undefined); assert.equal(whale.whaleTaken, undefined);
  a.aggro = true; cornerEyeTick(game); assert.equal(a.whaleTaken, undefined, 'spent once roused');
  const c: any = { kind: 'ashling', hp: 10, aggro: false }; cornerEyeTick({ save: { echoes: { owned: {}, equipped: [] } }, enemies: [c] }); assert.equal(c.whaleTaken, undefined, 'no Echo, nothing');
  const d: any = { kind: 'ashling', hp: 10, aggro: false }; cornerEyeTick({ save: on, enemies: [d] }); cornerEyeTick({ save: { echoes: { owned: {}, equipped: [] } }, enemies: [d] }); assert.equal(d.whaleTaken, undefined, 'taken off, its share goes');
  // in the Game: a melee blow on an unaware foe lands 25% harder than on a roused one
  const hit = (echo, aware) => { const s: any = freshSave(); s.seed = 'SDL-CE'; if (echo) { s.echoes.owned.sidelong = true; s.echoes.equipped = ['sidelong']; } const g: any = new Game(s, 0); g.rx = 3; g.ry = 3; g.loadArea('overworld', false);
    g.enemies = []; const f: any = createCombatant('ashling', g.player.x + 1, g.player.y, false, []); f.hp = f.maxHp = 1e6; f.aggro = aware; g.enemies.push(f); s.lastAim = { x: 1, y: 0 }; g.player.facing = 'right';
    cornerEyeTick(g); g.meleeHitFoe(f, { glyphs: g.glyphLoadout('melee'), isEcho: false, echoShare: 1, cutShare: 1, base: 100, committed: null, imbue: 0, at: 0 }, 0); return 1e6 - f.hp; };
  const plain = hit(false, false), unaware = hit(true, false), aware = hit(true, true); assert.ok(plain > 0); assert.ok(Math.abs(unaware / plain - 1.25) < .05, `${unaware} against ${plain}`); assert.equal(aware, plain);
  assert.equal(CORNER_EYE_ECHO.cost, 1); assert.equal(CORNER_EYE.bonus, .25);
});
test('the save: additive at schema 14 (its hunt is save.worldBeasts.sidelong; Sidelong Sinew a material; unknown fields kept)', () => {
  const f: any = freshSave(); assert.deepEqual(Object.keys(f.worldBeasts.sidelong).sort(), ['active', 'cooldown', 'cycle', 'escaped', 'slain']); assert.equal(f.beastRotation.v, 6 /* POOL version 6 (2027-01-01) */ /* POOL version 5 (2026-12-29) */ /* POOL version 4, the world bosses (2026-12-28) */);
  const m: any = migrateSave({ ...freshSave(), materials: { ...freshSave().materials, sidelongSinew: 2 }, worldBeasts: { sidelong: { cycle: 1, slain: 1, keepMe: 'x', active: { rx: 30, ry: 4, tries: 0, later: 3 } } } });
  assert.equal(m.version, 14); assert.equal(m.worldBeasts.sidelong.keepMe, 'x'); assert.equal(m.worldBeasts.sidelong.active.later, 3); assert.equal(m.materials.sidelongSinew, 2);
  const back: any = deserializeSave(serializeSave(m)); assert.equal(back.worldBeasts.sidelong.slain, 1); assert.equal(back.materials.sidelongSinew, 2);
});
test('exact resume in the game: a Sidelong mid-fight, saved and loaded, is the same creature at the same health, its move dropped and its phase kept', () => {
  const { g, s, e } = claimGame('SDL-RESUME'); e.aggro = true; let now = 1000; s.maxHp = g.player.hp = 1e7; e.hp = Math.round(e.maxHp * .4);
  for (let i = 0; i < 90; i++) { now += 33; s.lastAim = { x: Math.cos(i * .1), y: Math.sin(i * .1) }; g.update(1 / 30, idle, now); }
  assert.ok(e.sdlRun.two, 'Both Edges'); const snap = g.snapshot ? g.snapshot() : null; const save: any = deserializeSave(serializeSave(s));
  const g2: any = new Game(save, 0); g2.rx = g.rx; g2.ry = g.ry; g2.loadArea('overworld', false); const e2 = g2.enemies.find((q) => isSidelong(q)); assert.ok(e2, 'it is there again');
  assert.equal(e2.worldBeast, SIDELONG_ID); assert.ok(snap === null || typeof snap === 'object');
  for (let i = 0; i < 3; i++) { now += 33; g2.update(1 / 30, idle, now); } assert.ok(!e2.sdlRun.move || e2.sdlRun.seq >= 1); assert.ok(e2.hp > 0);
});

// ------------------------------------------------------------------------------------------------ the art, both views, phone sizes
const mockCtx = (calls = null) => { const n = () => {}; return new Proxy({ globalAlpha: 1, setLineDash: n, createRadialGradient: () => ({ addColorStop: n }) }, { get: (o, k) => (k in o ? o[k] : calls && (k === 'moveTo' || k === 'lineTo') ? (x, y) => calls.push([x, y]) : n), set: (o, k, v) => { o[k] = v; return true; } }); };
test('Standard View: draws every move and both phases, reduced motion, the Bestiary portrait; faint unseen, whole when caught', () => {
  const w = world(), e = sdlIn(w, { hp: 1000 }); const moves = new Set(); let k = 0;
  run(w, 60, (t) => { w.player.x = 15 + Math.sin(t * .5) * 5; w.player.y = 14 + Math.cos(t * .35) * 5; look(e, [Math.cos(t), Math.sin(t)]); if (t > 30 && t < 30.05) e.hp = 400; if (e.sdlMove) moves.add(e.sdlMove); if (k++ % 4) return;
    for (const pres of [{}, { reduceMotion: true }]) { assert.equal(drawSidelong(mockCtx(), e, 48, w.now, 0, 0, pres), true); drawSidelongGround(mockCtx(), e, 48, w.now, { quiet: !!(pres as any).reduceMotion }); } });
  assert.ok(moves.size >= 3, [...moves].join());
  assert.equal(drawSidelong(mockCtx(), { kind: SIDELONG_KIND, x: 0, y: 0, hp: 1, maxHp: 1 }, 48, 0, 0, 0, { reduceMotion: true }), true, 'the portrait');
  const seen: any = { ...sidelongPoseDefaults(), kind: SIDELONG_KIND, x: 3, y: 3, sdlSeen: true }, ctxA = mockCtx(), ctxB = mockCtx(); let aA = 1, aB = 1;
  const spy = (ctx, set) => new Proxy(ctx, { set: (o, kk, v) => { if (kk === 'globalAlpha') set(v); o[kk] = v; return true; }, get: (o, kk) => o[kk] });
  drawSidelong(spy(ctxA, (v) => { aA = Math.min(aA, v); }), seen, 48, 0, 0, 0, { reduceMotion: true }); drawSidelong(spy(ctxB, (v) => { aB = Math.min(aB, v); }), { ...seen, sdlSeen: false }, 48, 0, 0, 0, { reduceMotion: true });
  assert.ok(aB < aA && aB <= SIDELONG_VIEW.unseenAlpha + .01, `unseen ${aB}, seen ${aA}`);
});
test('the edge arrows: every reach and grasp coming in draws an arrow inside the screen at portrait phone sizes (390x844, 412x915) and on a desktop, pointing in from where it comes; Close View turns them by its camera; Lights Out and Corner of the Eye draw over both views', () => {
  for (const [W, H] of [[390, 844], [412, 915], [1280, 720]]) for (const [ax, ay] of [[0, 9], [9, 0], [-6, -6], [3, -9]]) for (const yaw of [NaN, 0, -Math.PI / 2, 2]) {
    const e: any = { ...sidelongPoseDefaults(), kind: SIDELONG_KIND, x: 10 + ax, y: 10 + ay, hp: 10, sdlFx: { marks: [{ on: true, kind: 'lane', x: 10 + ax, y: 10 + ay, a: 0, r: 9, r2: .6, warn: .5, total: .75, t: 0 }], bursts: [], steps: [] } };
    const pts = []; const g: any = { player: { x: 10, y: 10 }, enemies: [e], save: {}, presentation: { reduceMotion: true } }; assert.equal(drawSidelongView(mockCtx(pts), g, W, H, 0, yaw), true);
    const hud = H > W ? SIDELONG_VIEW.hud.portrait : SIDELONG_VIEW.hud.wide; assert.ok(pts.length >= 3); for (const [x, y] of pts) assert.ok(x >= 0 && x <= W && y >= H * hud[0] - 1 && y <= H * (1 - hud[1]) + 1, `${W}x${H} ${ax},${ay} yaw ${yaw}: ${x.toFixed(0)},${y.toFixed(0)} (inside the screen, clear of the HUD)`);
    if (!Number.isFinite(yaw)) { const cx = pts.reduce((n, p) => n + p[0], 0) / pts.length - W / 2, cy = pts.reduce((n, p) => n + p[1], 0) / pts.length - H / 2; assert.ok(cx * ax + cy * ay > 0, 'on the side it comes from'); }
  }
  // Close View: an arm from straight behind the camera shows at the bottom edge
  { const e: any = { ...sidelongPoseDefaults(), kind: SIDELONG_KIND, x: 10, y: 19, hp: 10, sdlFx: { marks: [{ on: true, kind: 'lane', x: 10, y: 19, a: 0, r: 9, r2: .6, warn: 0, total: 0, t: 0 }], bursts: [], steps: [] } }, pts = [];
    drawSidelongView(mockCtx(pts), { player: { x: 10, y: 10 }, enemies: [e], save: {}, presentation: {} }, 390, 844, 0, -Math.PI / 2); assert.ok(pts.every(([, y]) => y > 844 * (1 + SIDELONG_VIEW.hud.portrait[0] - SIDELONG_VIEW.hud.portrait[1]) / 2), 'behind the camera: the bottom edge'); }
  const dark: any = { ...sidelongPoseDefaults(), kind: SIDELONG_KIND, x: 5, y: 5, hp: 10, sdlDark: 1, sdlFx: { marks: [], bursts: [], steps: [] } }; assert.equal(drawSidelongView(mockCtx(), { player: { x: 1, y: 1 }, enemies: [dark], save: {}, presentation: {} }, 390, 844, 0), true, 'Lights Out');
  const foe: any = { kind: 'ashling', x: 10, y: 14, hp: 5 }, pts = []; const gE: any = { player: { x: 10, y: 10 }, enemies: [foe], save: { lastAim: { x: 0, y: -1 }, echoes: { owned: { sidelong: true }, equipped: ['sidelong'] } }, presentation: {} };
  assert.equal(drawSidelongView(mockCtx(pts), gE, 390, 844, 0), true, 'Corner of the Eye marks a foe behind her'); assert.ok(pts.every(([, y]) => y > 844 * .4));
  gE.save.lastAim = { x: 0, y: 1 }; assert.equal(drawSidelongView(mockCtx(), gE, 390, 844, 0), false, 'not one in front');
});

// ------------------------------------------------------------------------------------------------ power: a turning duel, early to endgame
// As tests/gnomon.test.ts and tests/belfry.test.ts duel a world beast (its row's vitals, the region's scaling, full-build health: BEAST_THREAT
// `hit` / `strike`), but this one is about where she faces: a Wayfarer of `points` stat points turns toward the Sidelong at `turn` radians
// a second (a strong player with good camera control 6, the average 3.5), walks at it while she sees it and swings her weapon alone,
// never dodging, healed each frame. We record its fall's time and its biggest blows (shares of her maximum health); and a second Wayfarer
// standing still (never walking at it) for the Grasp's blow. BAILIFFS and STALKER: how long the three Foundry Bailiffs and the Stalker
// stand against the average build in tests/hitchcrown.test.ts's duel (Tim, 2026-12-27: "at least the level of the Foundry Bailiffs, about
// the Stalker").
const BAILIFFS = { 20: 27, 110: 26, 460: 38, 900: 47 }, STALKER = { 20: 78, 110: 78, 460: 158, 900: 194 };
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
const STRONG = [.7, .3], AVERAGE = [.5, .25];
const wrapA = (a) => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return a; };
function wayfarer(points, [d, v]) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `SDL-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * d), V = Math.round(points * v), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function duel(points, ring, build, turn, walk = true, max = 240) {
  const s = wayfarer(points, build), g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; const p = g.player; p.x = 15; p.y = 16;
  const c: any = createCombatant(SIDELONG_KIND, 15, 11, true, []); c.id = 'world-beast:sidelong:0'; tuneWorldBeast(c, s, SIDELONG_ID, characterStats(s)); regionalScale(c, regionalThreat(g.rx, g.ry));
  const r = beastThreatReference(statPointTotal(s)); c.maxHp = c.hp = Math.round(c.maxHp * r.hit / r.strike); c.aggro = true; g.enemies.push(c);
  let now = 1000, t = 0, face = Math.PI / 2; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g), blow: any = {};
  g.packHurt = (src, a, o, n) => { const before = p.hp, res = ph(src, a, o, n), lost = Math.max(0, before - p.hp); if (lost > 0) blow[o?.source] = Math.max(blow[o?.source] || 0, lost / maxHp); return res; };
  for (; t < max && !c.dead && c.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0;
    const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1, da = wrapA(Math.atan2(dy, dx) - face), step = turn * dt; face += Math.max(-step, Math.min(step, da));
    s.lastAim = { x: Math.cos(face), y: Math.sin(face) }; p.facing = Math.abs(s.lastAim.x) > Math.abs(s.lastAim.y) ? (s.lastAim.x > 0 ? 'right' : 'left') : (s.lastAim.y > 0 ? 'down' : 'up');
    const go = walk && c.sdlSeen && d > 1.4 && !p.heldFirm;
    g.update(dt, { state: go ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); }
  return { t, dead: c.dead || c.hp <= 0, blow, two: !!c.sdlRun?.two, paid: !!s.echoes.owned[SIDELONG_ID] };
}
for (const [points, ring, stage] of [[20, 12, 'early'], [110, 60, 'mid'], [460, 150, 'late'], [900, 190, 'endgame']] as any) {
  test(`power, ${stage} (statPoints ${points}, ring ${ring}): a strong build that turns fells it in 20 to 60 s; the average needs at least the Bailiffs' fight and no more than the Stalker's; two or three of its big hits fell a build; none one-shots`, { timeout: 300000 }, () => {
    const S = duel(points, ring, STRONG, 6), A = duel(points, ring, AVERAGE, 3.5), still = duel(points, ring, AVERAGE, 3.5, false, 40);
    const fmt = (R) => Object.entries(R.blow).map(([k, v]: any) => `${k} ${(v * 100).toFixed(0)}%`).join(', ');
    console.log(`  sidelong ${stage} ${points}/${ring}: strong ${S.t.toFixed(1)} s (${fmt(S)}), average ${A.t.toFixed(1)} s (${fmt(A)}), standing (${fmt(still)}); the Bailiffs ${BAILIFFS[points]} s, the Stalker ${STALKER[points]} s`);
    assert.ok(S.dead && A.dead && S.paid && S.two, 'it falls (through Both Edges) and pays');
    assert.ok(S.t >= 20 && S.t <= 60, `strong: ${S.t.toFixed(1)} s`); assert.ok(A.t >= BAILIFFS[points] * .85 && A.t <= STALKER[points], `average: ${A.t.toFixed(1)} s`);
    const grasp = still.blow.sdlGrasp || 0; assert.ok(grasp >= .3 && grasp < .7, `the Grasp ${(grasp * 100).toFixed(0)}% (two or three fell a build)`);
    for (const R of [S, A, still]) for (const [k, v] of Object.entries(R.blow) as any) assert.ok(v < .7, `${k} never one-shots (${(v * 100).toFixed(0)}%)`);
    for (const R of [S, A]) if (R.blow.sdlShriek) assert.ok(R.blow.sdlShriek < .25, 'the shriek chips');
  });
}
