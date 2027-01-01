// The Gnomon (2026-12-28; the boss catalogue's W7): its data and pool row (gnomon.ts, world-beasts.ts POOL version 4), its runtime
// (gnomon-moves.ts: the suns, the shadow, Umbra and the Eclipse Bite, Noon, Midnight, the Sundial Strike, the Hour Stones, Two Suns, the
// stall and the broken stones), its hooks (gnomon-hooks.ts), its Echo Hour Stone and its Gnomon Glass, the save and exact resume, its
// art in both views (gnomon-rig.ts, gnomon-render.ts, close-view-beast-gnomon.ts), and a stand-and-swing duel at four stages against
// the Foundry Bailiffs' and the Stalker's times. Headless fights in the pack arena (tests/pachy-harness.ts); the rest in the Game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { GNOMON, UMBRA, GNOMON_ATTACKS, GNOMON_MOVES, GNOMON_CHOSEN, GNOMON_PROFILE, GNOMON_CAPS, GNOMON_POOL, GNOMON_KIND, GNOMON_ID, GNOMON_APERTURE, HOUR_STONE, HOUR_STONE_ECHO, HOUR_STONE_ECHO_ID, isGnomon } from '../src/gnomon.ts';
import { gnomonPools, gnomonRunOf, resetGnomonRuntime, inShadow, shadowsOver, sunAt, stoneAt, stoneBroken, strikeLine, gnomonSunStruck, gnomonStoneStruck, gnomonPoseDefaults } from '../src/gnomon-moves.ts';
import { gnomonSwing, gnomonTick, gnomonBoost, gnomonEngaged, hourStoneState, GNOMON_FELT } from '../src/gnomon-hooks.ts';
import { createGnomonPose, gnomonPose } from '../src/gnomon-rig.ts';
import { drawGnomon, drawGnomonGround, drawHourStone } from '../src/gnomon-render.ts';
import { gnomonMesh, createGnomonTrack, sampleGnomon, GNOMON_BONES, GNOMON_CV } from '../src/close-view-beast-gnomon.ts';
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
import { hashSeed } from '../src/random.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Gnomon'); }; try { return fn(); } finally { Math.random = r; } };
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 15, y: 18 }, dodge: o.dodge }); w.width = 32; return w; }
function gnoIn(w, o: any = {}) { const e: any = beast(w, GNOMON_KIND, { id: o.id || 'G', x: o.x ?? 15, y: o.y ?? 13, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); if (o.moves) e.packAttacks = o.moves; if (o.sun != null) e.gnoSunA = o.sun; e.gnoAnchor = o.walk !== true; /* pinned: these tests measure from a still foot (its walk: tests/gnomon-rework.test.ts) */ return e; }
const by = (w, id) => w.hurts.filter((h) => h.source === id);

// ------------------------------------------------------------------------------------------------ the catalogue
test('the catalogue: last world-beast row at chance 0, ring 8+, Aperture 8, home the Dune Sea, never passing or called by a lair; a unique pack entry; the hunt board can call it', () => {
  assert.equal(WORLD_BEAST_IDS.filter((id) => !NEW_BEAST_KIN.includes(id) /* the new kin of POOL version 5 (2026-12-29) join after */ && id !== 'rendhorn' /* the Rendhorn (2026-12-31): listed after them, never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).at(-5), GNOMON_ID); /* the first of the five world bosses of POOL version 4 (2026-12-28), listed last in joining order */ assert.equal(WORLD_BEASTS.gnomon, GNOMON_PROFILE); assert.equal(GNOMON_PROFILE.chance, 0); assert.equal(GNOMON_PROFILE.minDepth, 8);
  assert.equal(BEAST_APERTURE.gnomon, GNOMON_APERTURE); assert.equal(GNOMON_APERTURE, 8); assert.ok(BEAST_HOMES[GNOMON_PROFILE.home]); assert.equal(GNOMON_PROFILE.home, 'dunes');
  assert.ok(PASSING.not.includes(GNOMON_ID)); assert.ok(WAYMARK_GUIDES.lairSkip.includes(GNOMON_ID)); assert.ok(PLACEMENT.bigBeasts.includes(GNOMON_ID)); assert.ok(HUNTS.major.includes(GNOMON_ID));
  const P = MONSTER_PACK.gnomon; assert.ok(P && P.unique && P.prototypeOnly && P.noEcho); assert.deepEqual(P.attacks, [...GNOMON_MOVES]);
  for (const id of GNOMON_MOVES) { assert.equal(ATTACK_MODULES[id], GNOMON_ATTACKS[id]); assert.ok(GNOMON_ATTACKS[id].text.length > 20, id); }
  assert.ok(!GNOMON_CHOSEN.includes('gnoBite'), 'the clock fires the Bite');
  const big = GNOMON_MOVES.filter((id) => GNOMON_ATTACKS[id].big); assert.deepEqual(big.sort(), ['gnoBite', 'gnoHand', 'gnoStrike']); /* Full Boss II (2026-12-28): the master's hand */ for (const id of big) assert.ok(GNOMON_ATTACKS[id].damage >= 1.5 && GNOMON_ATTACKS[id].damage <= 1.7);
  for (const id of GNOMON_MOVES) if (GNOMON_ATTACKS[id].hour) assert.ok(GNOMON_ATTACKS[id].damage < .65, `${id}: an hour chips`); assert.equal(GNOMON_CAPS.bolts, 10); assert.equal(GNOMON_CAPS.stones, 12);
});

// ------------------------------------------------------------------------------------------------ the pool: version 4, old rolls unchanged
const opened = (seed) => { const s: any = freshSave(); s.seed = seed; s.perception.aperture = 1e6; ensureWorldBeasts(s); return s; };
test('the pool at version 3 (pinned) claims exactly as main did before the Gnomon joined (golden digest, recorded at origin/main 2e907d4fec)', () => {
  const out = []; let n = 0;
  for (const seed of ['GNO-A', 'GNO-B']) for (const met of [0, 1]) { const s = opened(seed); const r = ensureBeastRotation(s); r.sections = 3000;
    if (met) WORLD_BEAST_IDS.forEach((id, i) => { if (i % 3) r.lastMet[id] = 3000 - 37 * i; }); s.worldBeasts.tremorWorm.cycle = 2;
    const free = (id) => id !== 'voidWalker';
    for (let y = -30; y < 30; y += 3) for (let x = -20; x < 1300; x += 11) { const id = poolClaim(s, x, y, free, undefined, 3, false); if (id) { n++; out.push(`${x},${y}:${id}`); } } }
  assert.deepEqual({ n, digest: hashSeed(out.join('|')) }, { n: 1792, digest: 989589291 });
});
test('version 4 (the world bosses, tests/world-bosses-pool.test.ts): the same sections are claimed; the Gnomon met everywhere, several times as often on and near its home ground (the Dune Sea and the ash lands); every other claim keeps its beast (met boosts too)', () => {
  const J = POOL_JOIN[GNOMON_ID]; assert.equal(POOL.version, 6 /* POOL version 6: the Elderthorn (2027-01-01) */ /* POOL version 5: the new kin (2026-12-29); the world bosses joined at 4 */); assert.equal(J.from, 4); assert.equal(J.ground, GNOMON_POOL); assert.ok(J.home > J.elsewhere && J.elsewhere > 0);
  for (const met of [false, true]) { const r = joinedSweep('GNO-SHARE', { met }), b = r.by[GNOMON_ID]; assert.ok(r.same, 'the total is untouched'); assert.equal(r.moved, 0, 'every other claim keeps its beast');
    assert.ok(b.home > 5 && b.away > 5, `met at home (${b.home} of ${b.homeClaims} claims there) and elsewhere (${b.away} of ${b.awayClaims})`); assert.ok(b.home / b.homeClaims > 3 * b.away / b.awayClaims, 'several times as often at home'); }
  const s = opened('GNO-SHARE'); for (let i = 0; i < 4000; i++) { const x = 10 + (i % 200), y = Math.floor(i / 200); assert.notEqual(poolClaim(s, x, y, () => true, undefined, 3), GNOMON_ID, 'never on version 3'); }
  assert.equal(beastClaimChance(GNOMON_ID, 40, 5), 0, 'it adds nothing to the total');
  assert.ok(!poolEligible(s, GNOMON_ID, 4, 3), 'inside ring 8: never'); const low: any = freshSave(); low.perception.aperture = 0; assert.ok(!poolEligible(low, GNOMON_ID, 40, 4), 'before its tier: never');
  let desert = null; for (let x = 10; x < 300 && !desert; x++) for (let y = 0; y < 30 && !desert; y++) if (biomeFor(s.seed, x, y) === 'desert') desert = [x, y]; assert.ok(desert && poolJoinGround(s, GNOMON_ID, desert[0], desert[1]), 'the Dune Sea is its ground');
});
test('a journey on version 2 or 3 moves to version 4 on load; its claims, retreats, cooldowns, met and slain records are kept; an older save gains its record', () => {
  for (const v of [2, 3]) { const s: any = opened(`GNO-MIG-${v}`); s.beastRotation = { v, sections: 500, lastMet: { voidWalker: 400 }, later: 'kept' };
    s.worldBeasts.voidWalker = { ...s.worldBeasts.voidWalker, active: { rx: 30, ry: 4, tries: 2, engagedAt: 850 }, cycle: 3, slain: 1 }; s.worldBeasts.belfry = { ...s.worldBeasts.belfry, cooldown: 7, slain: 2, cycle: 2 };
    delete s.worldBeasts[GNOMON_ID]; const m: any = migrateSave(JSON.parse(JSON.stringify(s)));
    assert.equal(m.beastRotation.v, 6 /* POOL version 6 (2027-01-01) */ /* POOL version 5 (2026-12-29) */); assert.equal(m.beastRotation.sections, 500); assert.deepEqual(m.beastRotation.lastMet, { voidWalker: 400 }); assert.equal(m.beastRotation.later, 'kept');
    for (const id of ['voidWalker', 'belfry']) for (const k of ['active', 'cycle', 'slain', 'cooldown']) assert.deepEqual(m.worldBeasts[id][k], s.worldBeasts[id][k], `${id}.${k}`);
    assert.ok(m.worldBeasts[GNOMON_ID] && m.worldBeasts[GNOMON_ID].active === null, 'its own record, empty'); }
});

// ------------------------------------------------------------------------------------------------ the moves
test('the shadow: a quad from its foot away from the sun; standing in it builds Umbra a stack a second, the light takes one off every two; at five the shadow bites (1.5, a ring closing on the spot she stood): she stays and is bitten, rolls out and is not', () => noRandom(() => {
  for (const dodge of [false, true]) {
    const w = world({ player: { x: 15, y: 16 } }), e = gnoIn(w, { moves: ['gnoStones'], sun: -Math.PI / 2 }); e.gnoUmbra = 0;
    assert.ok(inShadow(e, -Math.PI / 2, 15, 16) && !inShadow(e, -Math.PI / 2, 15, 10) && !inShadow(e, -Math.PI / 2, 18, 16), 'south of its foot, under a northern sun');
    let biteAt = -1; run(w, 7, (t) => { e.gnoSunA = -Math.PI / 2; e.gnoRun.cd.gnoStones = 99; if (biteAt < 0 && e.gnoRun.bite.on) { biteAt = t; if (dodge) w.player.x += 2.5; } });
    assert.ok(biteAt > 4.6 && biteAt < 5.6, `the bite at five stacks (${biteAt.toFixed(2)} s)`);
    assert.equal(by(w, 'gnoBite').length, dodge ? 0 : 1, dodge ? 'rolled out of the ring' : 'bitten where she stood');
  }
  const w = world({ player: { x: 15, y: 16 } }), e = gnoIn(w, { moves: ['gnoStones'], sun: -Math.PI / 2 }); run(w, .1); e.gnoUmbra = 4; w.player.x = 20; run(w, 2, () => { e.gnoRun.cd.gnoStones = 99; });
  assert.ok(Math.abs(e.gnoUmbra - 3) < .1, `the light takes a stack every two seconds (${e.gnoUmbra.toFixed(2)})`); assert.equal(e.foldTaken, GNOMON.taken.light, 'her blows from the light land twice');
  w.player.x = 15; run(w, .1, () => { e.gnoSunA = -Math.PI / 2; }); assert.equal(e.foldTaken, GNOMON.taken.shadow);
}));
test('Noon: the sun leaps overhead, the shadow shrinks to a disc at its foot (radius 3) that bursts for 1.2; outside it, nothing', () => {
  for (const [x, y, hit] of [[15, 15, 1], [15, 17.5, 0]] as any) { const w = world({ player: { x, y } }), e = gnoIn(w, { moves: ['gnoNoon'] }); let disc = false, sawNoon = 0;
    run(w, 4, () => { if (e.gnoFx.marks.some((q) => q.on && q.kind === 'disc')) disc = true; sawNoon = Math.max(sawNoon, e.gnoNoon); });
    assert.ok(disc && sawNoon > .8); assert.equal(by(w, 'gnoNoon').length, hit, `${x},${y}`); }
});
test('Midnight: the whole dial goes dark for 3 s but a keyhole of light; the dark builds Umbra fast (1.6 a second), the keyhole none; with Two Suns the keyhole drifts', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 18 } }), e = gnoIn(w, { moves: ['gnoMidnight'] }); let dark = 0, hole = null, moved = 0, peak = 0;
  run(w, 7, () => { const r = e.gnoRun; if (r.move === 'gnoMidnight' && r.phase === 'active') { dark++; const H = e.gnoFx.marks.find((q) => q.on && q.kind === 'hole'); if (H) { if (hole && (H.x !== hole[0] || H.y !== hole[1])) moved++; hole = [H.x, H.y]; } peak = Math.max(peak, e.gnoUmbra); } });
  assert.ok(dark / 30 > 2.8 && dark / 30 < 3.2, `${(dark / 30).toFixed(2)} s of dark`); assert.ok(hole); assert.equal(moved, 0, 'one sun: the keyhole stands'); assert.ok(peak > 3.5, `the dark counts fast (${peak.toFixed(2)})`);
  // in the keyhole: nothing builds
  const w2 = world({ player: { x: 15, y: 18 } }), e2 = gnoIn(w2, { moves: ['gnoMidnight'] }); let inHole = 0;
  run(w2, 7, () => { const r = e2.gnoRun; if (r.move === 'gnoMidnight') { const H = e2.gnoFx.marks.find((q) => q.on && q.kind === 'hole'); if (H) { w2.player.x = H.x; w2.player.y = H.y; } if (r.phase === 'active') inHole = Math.max(inHole, e2.gnoUmbra); } e2.gnoSunA = Math.PI / 2; });
  assert.ok(inHole < .5, `the keyhole is light (${inHole.toFixed(2)})`);
  const w3 = world({ player: { x: 15, y: 18 } }), e3 = gnoIn(w3, { moves: ['gnoMidnight'], hp: 1000 }); e3.hp = 450; let moved3 = 0, last = null;
  run(w3, 7, () => { const H = e3.gnoFx.marks.find((q) => q.on && q.kind === 'hole'); if (e3.gnoRun.phase === 'active' && H) { if (last && (H.x !== last[0] || H.y !== last[1])) moved3++; last = [H.x, H.y]; } });
  assert.ok(moved3 > 10, 'Two Suns: the keyhole drifts');
}));
test('Sundial Strike: only when she stands by its shadow\'s line; the obelisk tips and slams down along it (1.6), the line marked as it begins; off the line, nothing', () => {
  const w = world({ player: { x: 15, y: 17 } }), e = gnoIn(w, { moves: ['gnoStrike'] }); e.gnoSunA = -Math.PI / 2;
  assert.ok(Number.isFinite(strikeLine(e, 15, 17)) && !Number.isFinite(strikeLine(e, 21, 13)));
  let marked = false, tipped = 0; run(w, 3, () => { if (e.gnoFx.marks.some((q) => q.on && q.kind === 'line')) marked = true; tipped = Math.max(tipped, e.gnoTip); });
  assert.ok(marked && tipped > .99); assert.equal(by(w, 'gnoStrike').length, 1);
  const w2 = world({ player: { x: 15, y: 17 } }), e2 = gnoIn(w2, { moves: ['gnoStrike'] }); e2.gnoSunA = -Math.PI / 2; let dodged = false;
  run(w2, 3, () => { if (!dodged && e2.gnoRun.move === 'gnoStrike' && e2.gnoRun.mt < .15) { w2.player.x = 18; dodged = true; } }); assert.equal(by(w2, 'gnoStrike').length, 0, 'stepped off the line');
  const w3 = world({ player: { x: 21, y: 13 } }), e3 = gnoIn(w3, { moves: ['gnoStrike'] }); run(w3, 2, () => { e3.gnoSunA = -Math.PI / 2; }); assert.equal(e3.gnoRun.seq, 0, 'off its line it never strikes');
});
test('Hour Stones (Full Boss II): the stone its shadow points at strikes with its own hour; a broken stone strikes no more; every stone broken: no volley', () => {
  const w = world({ player: { x: 15, y: 22 } }), e = gnoIn(w, { moves: ['gnoStones'] }); let fired = -1;
  run(w, 3.2, () => { e.gnoSunA = -Math.PI / 2 + Math.PI / 3 - Math.PI; if (fired < 0 && e.gnoFlare) fired = Math.log2(e.gnoFlare); }); // its shadow points at two o'clock
  assert.equal(fired, 2, 'the hour now: two o\'clock'); assert.ok(e.gnoRun.hours >= 1);
  const w4 = world(), e4 = gnoIn(w4, { moves: ['gnoStones'] }); e4.gnoBroken = 4095; run(w4, 3); assert.equal(e4.gnoRun.seq, 0, 'every stone broken: no volley');
});
test('its sun: blows on it (melee in reach, or a share of any blow from range) fill its stagger pool; full, it flinches and the clock stalls 2 s; its stones crack under three swings and break', () => {
  const w = world({ player: { x: 15, y: 25 } }), e = gnoIn(w, { moves: ['gnoStones'], hp: 10000 }); run(w, .2); const a0 = e.gnoSunA;
  assert.equal(gnomonSunStruck(e, 100), false); assert.equal(gnomonSunStruck(e, 300), true, 'the pool (3.5%) is full'); assert.equal(e.gnoStall, GNOMON.sun.stall);
  run(w, 1, () => { e.gnoRun.cd.gnoStones = 99; }); assert.ok(Math.abs(e.gnoSunA - a0) < .05, 'stalled: the sun stands'); run(w, 1.5, () => { e.gnoRun.cd.gnoStones = 99; }); assert.ok(e.gnoSunA - a0 > .05, 'and circles again');
  const r = gnomonRunOf(e); r.pool = 0; e.gnoStall = 0; e.hp -= 800; run(w, .1); assert.ok(r.pool >= 399 || e.gnoStall > 0, 'from range: half of the blow on the sun');
  assert.equal(gnomonStoneStruck(e, 3), false); assert.equal(gnomonStoneStruck(e, 3), false); assert.ok(!stoneBroken(e, 3)); assert.equal(gnomonStoneStruck(e, 3), true); /* three swings (Full Boss II) */ assert.ok(stoneBroken(e, 3)); assert.equal(gnomonStoneStruck(e, 3), false, 'once');
  // the swing hook: in reach of the sun and of a stone
  const P = { x: 0, y: 0 }; stoneAt(e, 6, P, 32); const g: any = { enemies: [e], player: { x: P.x, y: P.y, hp: 10 }, artPower: () => 50, message: '' }; e.gnoRun.two = false;
  assert.equal(gnomonSwing(g, 0) >= 1, true); assert.equal(e.gnoCracks[6], 1); sunAt(e, 0, P); g.player.x = P.x; g.player.y = P.y; const before = gnomonRunOf(e).pool; gnomonSwing(g, 0); assert.ok(gnomonRunOf(e).pool > before || e.gnoStall > 0, 'the sun struck');
});
test('Two Suns at half health (read from its health): a second sun circles the other way; where their shadows cross Umbra builds two a second', () => {
  const w = world({ player: { x: 15, y: 16 } }), e = gnoIn(w, { moves: ['gnoStones'], hp: 1000 }); run(w, .5); assert.ok(!e.gnoRun.two); e.hp = 480; run(w, .1);
  assert.ok(e.gnoRun.two); assert.ok(w.said.includes(GNOMON.text.two)); const a1 = e.gnoSunA, a2 = e.gnoSun2A; run(w, 2, () => { e.gnoRun.cd.gnoStones = 99; });
  assert.ok(e.gnoSunA > a1 && e.gnoSun2A < a2, 'they circle opposite ways');
  e.gnoSunA = -Math.PI / 2; e.gnoSun2A = -Math.PI / 2; assert.equal(shadowsOver(e, 15, 16), 2); e.gnoUmbra = 0; run(w, 1, () => { e.gnoSunA = e.gnoSun2A = -Math.PI / 2; e.gnoRun.cd.gnoStones = 99; });
  assert.ok(e.gnoUmbra > 1.8 && e.gnoUmbra <= 2.1, `the overlap: ${e.gnoUmbra.toFixed(2)}`);
});
test('deterministic (no Math.random), bounded pools that never grow, one actor, a varied fight', () => {
  const one = () => noRandom(() => { const w = world(), e = gnoIn(w, { hp: 1e6 }); const log = []; const peaks = { marks: 0, bolts: 0, bursts: 0 };
    run(w, 90, (t) => { w.player.x = 15 + Math.sin(t * .5) * 6; w.player.y = 14 + Math.cos(t * .35) * 6; if (t > 40 && t < 40.05) e.hp = 4e5; const R = e.gnoRun; if (R.move && log.at(-1) !== `${R.move}${R.seq}`) log.push(`${R.move}${R.seq}`);
      for (const k of Object.keys(peaks)) peaks[k] = Math.max(peaks[k], e.gnoFx[k].filter((q) => q.on).length); });
    return { log, peaks, n: w.enemies.length, sizes: Object.keys(peaks).map((k) => e.gnoFx[k].length), hurts: w.hurts.length }; });
  const a = one(), b = one(); assert.deepEqual(a.log, b.log, 'the same fight'); assert.equal(a.hurts, b.hurts); assert.ok(new Set(a.log.map((x) => x.replace(/\d+$/, ''))).size >= 4, a.log.join());
  assert.deepEqual(a.sizes, [GNOMON_CAPS.marks, GNOMON_CAPS.bolts, GNOMON_CAPS.bursts], 'pools made once at their caps'); assert.ok(a.peaks.bolts <= GNOMON_CAPS.bolts); assert.equal(a.n, 1, 'one actor');
});
test('exact resume: a reload resumes no move or bite; its marks, bolts and bursts go; Umbra is spent; its suns keep their places, its broken stones and Two Suns are kept', () => {
  const w = world({ player: { x: 15, y: 22 } }), e = gnoIn(w, { moves: ['gnoStones'], hp: 1000 }); run(w, 2.6, () => { e.gnoSunA = 0; }); e.hp = 450; e.gnoBroken = 5; e.gnoUmbra = 3; run(w, .2);
  assert.ok(e.gnoRun.move || ['bolts', 'zones', 'beams', 'bots'].some((k) => e.gnoFx[k].some((b) => b.on)));
  const back = JSON.parse(JSON.stringify(e)); resetGnomonRuntime(back); assert.equal(back.gnoRun.move, null); assert.equal(back.gnoRun.bite.on, false); assert.equal(back.gnoUmbra, 0);
  for (const k of ['marks', 'bolts', 'zones', 'beams', 'bots', 'bursts']) assert.equal(back.gnoFx[k].filter((q) => q.on).length, 0, k);
  assert.equal(back.gnoBroken, 5); assert.equal(back.gnoSunA, e.gnoSunA); const w2 = world(); w2.enemies.push(back); run(w2, .1); assert.ok(back.gnoRun.two, 'still Two Suns');
});

// ------------------------------------------------------------------------------------------------ the Game: claim, rewards, the save
function claimGame(seed) {
  for (let rx = 20; rx < 260; rx++) for (let ry = 0; ry < 30; ry++) { if (biomeFor(seed, rx, ry) !== 'desert') continue; const s: any = freshSave(); s.seed = seed; s.perception.aperture = 39652; const g: any = new Game(s, 0);
    for (const id of WORLD_BEAST_IDS) { s.worldBeasts[id].cooldown = 1e9; s.worldBeasts[id].active = null; } s.worldBeasts.gnomon.cooldown = 0; s.worldBeasts.gnomon.active = { rx, ry, tries: 0 };
    g.rx = rx; g.ry = ry; g.loadArea('overworld', false); const e = g.enemies.find((q) => isGnomon(q)); if (e && !g.map.settlement) return { g, s, e }; }
  return { g: null, s: null, e: null };
}
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
test('in the game: tuned as a world boss (its row\'s vitals), its arrival told; it fights, its broken stones are kept on its hunt, and its shadow is felt next door', () => {
  const { g, s, e } = claimGame('GNO-CLAIM'); assert.ok(e); assert.equal(e.worldBeast, GNOMON_ID); assert.ok(e.boss);
  const c: any = tuneWorldBeast(createCombatant(GNOMON_KIND, 0, 0, true, []), s, GNOMON_ID, characterStats(s)); assert.ok(Math.abs(e.maxHp - c.maxHp) <= Math.max(2, c.maxHp * .001) || e.maxHp >= c.maxHp, `${e.maxHp} against ${c.maxHp}`);
  assert.ok(String(g.message).includes('The Gnomon is here')); e.aggro = true; const E = gnomonEngaged(g); assert.ok(E.engaged && E.gnomon === e);
  let now = 1000; s.maxHp = g.player.hp = 1e7; for (let i = 0; i < 5; i++) { now += 33; g.update(1 / 30, idle, now); }
  e.gnoBroken = 6; g.update(1 / 30, idle, now += 33); assert.equal(s.worldBeasts.gnomon.active.stones, 6, 'kept on its hunt');
  const f: any = createCombatant(GNOMON_KIND, 5, 5, true, []); Object.assign(f, { id: 'world-beast:gnomon:x', worldBeast: GNOMON_ID, hp: 100, maxHp: 100 }); const g2: any = { save: s, enemies: [f], player: g.player, area: 'overworld', rx: 0, ry: 0 };
  gnomonTick(g2, 1 / 30, now); assert.equal(f.gnoBroken, 6, 'restored onto a Gnomon loaded again');
  const away: any = { save: s, enemies: [], area: 'overworld', rx: s.worldBeasts.gnomon.active.rx + 1, ry: s.worldBeasts.gnomon.active.ry, message: '' }; gnomonTick(away, 1 / 30, now); assert.equal(away.message, GNOMON_FELT.text, 'felt from next door');
  away.message = ''; gnomonTick(away, 1 / 30, now); assert.equal(away.message, '', 'once a section');
});
test('its first fall teaches Hour Stone (certain, two notches) and pays the bounty and a Gnomon Glass; a later kill another Glass, the Echo never twice; caught up on load', () => {
  const { g, s, e } = claimGame('GNO-PAY'); const marks = Number(s.currency) || 0; e.hp = 0; e.dead = true; g.defeatEnemy(e);
  assert.ok(s.echoes.owned[HOUR_STONE_ECHO_ID], 'Hour Stone'); assert.equal(ECHOES[HOUR_STONE_ECHO_ID].name, 'Hour Stone'); assert.equal(ECHOES[HOUR_STONE_ECHO_ID].cost, 2);
  assert.equal(s.materials.gnomonGlass, 1, 'a Gnomon Glass'); assert.ok(s.currency > marks, 'the bounty'); assert.equal(s.worldBeasts.gnomon.slain, 1);
  assert.equal(bossMaterialDrop(s, e, true), null, 'once a kill'); assert.equal(echoDrop(s, e, true, 1, true), null, 'the Echo once');
  const e2: any = createCombatant(GNOMON_KIND, 5, 5, true, []); Object.assign(e2, { id: 'world-beast:gnomon:2', worldBeast: GNOMON_ID, hp: 0, dead: true }); g.enemies.push(e2); g.defeatEnemy(e2); assert.equal(s.materials.gnomonGlass, 2, 'every kill leaves one');
  assert.equal(BOSS_MATERIALS.gnomonGlass.boss, 'gnomon');
  const c: any = freshSave(); c.worldBeasts = { gnomon: { slain: 1 } }; assert.ok(grantSlainEchoes(c).includes(HOUR_STONE_ECHO_ID), 'caught up on load');
});
test('Hour Stone (reworked 2026-12-28): a 12 s clock; her damage climbs 2% a second to 24%, then falls to nothing and climbs again; a new area starts it again; without the Echo nothing', () => {
  const p = { x: 5, y: 5, hp: 10 }, game: any = { save: { echoes: { owned: { [HOUR_STONE_ECHO_ID]: true }, equipped: [HOUR_STONE_ECHO_ID] }, worldBeasts: {} }, player: p, map: {}, enemies: [], area: 'overworld', rx: 1, ry: 1 };
  for (let i = 0; i < 150; i++) gnomonTick(game, 1 / 30, i); assert.ok(Math.abs(gnomonBoost(game) - 1.1) < .005, `5 s: +10% (${gnomonBoost(game)})`);
  for (let i = 0; i < 6.9 * 30; i++) gnomonTick(game, 1 / 30, i); assert.ok(gnomonBoost(game) > 1.235 && gnomonBoost(game) <= 1.24, `near 12 s: +24% (${gnomonBoost(game)})`);
  for (let i = 0; i < 6; i++) gnomonTick(game, 1 / 30, i); assert.ok(gnomonBoost(game) < 1.01, 'past 12 s it falls to nothing'); assert.equal(game._hourStone.turns, 1);
  for (let i = 0; i < 90; i++) gnomonTick(game, 1 / 30, i); assert.ok(gnomonBoost(game) > 1.05, 'and climbs again'); game.rx = 2; gnomonTick(game, 1 / 30, 0); assert.ok(gnomonBoost(game) < 1.01, 'a new area: the clock starts again');
  const off: any = { save: { echoes: { owned: {}, equipped: [] } }, player: p, map: {} }; for (let i = 0; i < 13 * 30; i++) gnomonTick(off, 1 / 30, 0); assert.equal(gnomonBoost(off), 1);
  assert.equal(HOUR_STONE_ECHO.cost, 2); assert.deepEqual([HOUR_STONE.cycle, HOUR_STONE.perSecond, HOUR_STONE.max], [12, .02, .24]);
  // in the Game: the share rides every blow of the frame (combat.ts wayfarerDamage)
  const s: any = freshSave(); s.seed = 'GNO-HS'; s.echoes.owned.gnomon = true; s.echoes.equipped = ['gnomon']; const g: any = new Game(s, 0); g.rx = 3; g.ry = 3; g.loadArea('overworld', false);
  const S = hourStoneState(g); S.on = true; S.clock = 6; assert.ok(Math.abs(gnomonBoost(g) - 1.12) < 1e-9);
});
test('the save: additive at schema 14 (its hunt is save.worldBeasts.gnomon, its broken stones on it; Gnomon Glass a material; unknown fields kept)', () => {
  const f: any = freshSave(); assert.deepEqual(Object.keys(f.worldBeasts.gnomon).sort(), ['active', 'cooldown', 'cycle', 'escaped', 'slain']); assert.equal(f.beastRotation.v, 6 /* POOL version 6 (2027-01-01) */ /* POOL version 5 (2026-12-29) */ /* POOL version 4, the world bosses (2026-12-28) */);
  const m: any = migrateSave({ ...freshSave(), materials: { ...freshSave().materials, gnomonGlass: 2 }, worldBeasts: { gnomon: { cycle: 1, slain: 1, keepMe: 'x', active: { rx: 30, ry: 4, tries: 0, stones: 9 } } } });
  assert.equal(m.version, 14); assert.equal(m.worldBeasts.gnomon.keepMe, 'x'); assert.equal(m.worldBeasts.gnomon.active.stones, 9); assert.equal(m.materials.gnomonGlass, 2);
  const back: any = deserializeSave(serializeSave(m)); assert.equal(back.worldBeasts.gnomon.slain, 1); assert.equal(back.worldBeasts.gnomon.active.stones, 9); assert.equal(back.materials.gnomonGlass, 2);
});

// ------------------------------------------------------------------------------------------------ the art
const mockCtx = () => { const n = () => {}; return new Proxy({ globalAlpha: 1, setLineDash: n }, { get: (o, k) => (k in o ? o[k] : n), set: (o, k, v) => { o[k] = v; return true; } }); };
test('Standard View: draws every move and both phases, reduced motion, the Bestiary portrait, Hour Stone; the blade tips flat along its strike line', () => {
  const w = world(), e = gnoIn(w, { hp: 1000 }); const moves = new Set(); let k = 0;
  run(w, 90, (t) => { w.player.x = 15 + Math.sin(t * .5) * 5; w.player.y = 14 + Math.cos(t * .35) * 5; if (t > 40 && t < 40.05) e.hp = 450; if (e.gnoMove) moves.add(e.gnoMove); if (k++ % 4) return;
    for (const pres of [{}, { reduceMotion: true }]) { assert.equal(drawGnomon(mockCtx(), e, 48, w.now, 0, 0, pres), true); drawGnomonGround(mockCtx(), e, 48, w.now, { quiet: !!(pres as any).reduceMotion, player: w.player, capture: k % 8 === 0 }); } });
  assert.ok(moves.size >= 4, [...moves].join());
  assert.equal(drawGnomon(mockCtx(), { kind: GNOMON_KIND, x: 0, y: 0, hp: 1, maxHp: 1 }, 48, 0, 0, 0, { reduceMotion: true }), true, 'the portrait');
  drawHourStone(mockCtx(), { on: true, x: 3, y: 3, t: 1 }, 48, 0);
  const P = createGnomonPose(); gnomonPose({ ...gnomonPoseDefaults(), x: 10, y: 10, gnoLeanA: 0, gnoTip: 1, gnoTipA: Math.PI / 2 }, 0, P);
  assert.ok(P.topZ < .5 && Math.abs(P.topX - P.x) < .1 && P.topY - P.y > 9, 'lying south along its line');
  gnomonPose({ ...gnomonPoseDefaults(), x: 10, y: 10, gnoLeanA: 0 }, 0, P); assert.ok(P.topZ > 9 && P.topX > P.x, 'standing, leaning a little east');
});
test('Close View: 25 bones (shaft, blade, two arms, two suns, plinth, the hand, twelve stones, four walkers, the guardian), within 40; within the beast slot\'s triangles at every tier; the frame is reused', () => {
  assert.equal(GNOMON_BONES, 25); assert.ok(GNOMON_BONES <= BEAST_SLOT.maxBones);
  for (const tier of ['full', 'balanced', 'low']) { const m = gnomonMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier] && m.triangles <= GNOMON_CV.triangles[tier], `${tier}: ${m.triangles}`); }
  assert.ok(CLOSE_VIEW_BEASTS[GNOMON_KIND]); assert.ok(closeViewSectionBeast({ worldBeast: GNOMON_ID, hp: 1 }), 'in sight anywhere in its section');
  const w = world(), e = gnoIn(w, { moves: ['gnoStrike'] }); run(w, 2);
  const tr = createGnomonTrack(), env = { now: 1000, x: e.x + .5, y: e.y + .5, z: 0, scale: 1, tier: 'full' }, f = sampleGnomon(tr, e, env);
  assert.ok(f && f.mesh === gnomonMesh('full') && f.skin.length >= GNOMON_BONES * 12); assert.equal(sampleGnomon(tr, e, env), f, 'the frame is reused');
});

// ------------------------------------------------------------------------------------------------ power: a stand-and-swing duel, early to endgame
// As tests/belfry.test.ts duels a world beast (its row's vitals, the region's scaling, full-build health: BEAST_THREAT.reference `hit` /
// `strike`): a Wayfarer of `points` stat points swinging her weapon alone at its foot, never dodging, healed each frame. We record its
// fall's time and its biggest blows (shares of her maximum health). BAILIFFS and STALKER: how long the three Foundry Bailiffs and the
// Stalker stand against the average build in tests/hitchcrown.test.ts's duel (Tim, 2026-12-27: "at least the level of the Foundry
// Bailiffs, about the Stalker").
const BAILIFFS = { 20: 27, 110: 26, 460: 38, 900: 47 }, STALKER = { 20: 78, 110: 78, 460: 158, 900: 194 };
// Full Boss II (2026-12-28: "a spectacle boss above the Stalker"): the Stalker measured in THIS duel (the same builds, stand and swing,
// healed each frame; g.spawnStalker, its health the weapon's share as here): average 78 / 84 / 92 / 107 s, strong 77 / 78 / 80 / 81 s.
const STALKER_HERE = { 20: 78, 110: 84, 460: 92, 900: 107 };
// Tim (2026-12-28, the follow-up): "full-on boss, close to the turtle in strength": the Mountain Turtle measured in this same duel
// (WORLD_BEASTS.mountainTurtle tuned as here): average 110 / 112 / 121 / 120 s, strong 89 / 74 / 92 / 95 s.
const TURTLE_HERE = { 20: 110, 110: 112, 460: 121, 900: 120 };
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
const STRONG = [.7, .3], AVERAGE = [.5, .25];
function wayfarer(points, [d, v]) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `GNO-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * d), V = Math.round(points * v), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function duel(points, ring, build, max = 300) {
  const s = wayfarer(points, build), g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; const p = g.player; p.x = 10; p.y = 18;
  const c: any = createCombatant(GNOMON_KIND, 16, 14, true, []); c.id = 'world-beast:gnomon:0'; tuneWorldBeast(c, s, GNOMON_ID, characterStats(s)); regionalScale(c, regionalThreat(g.rx, g.ry));
  const r = beastThreatReference(statPointTotal(s)); c.maxHp = c.hp = Math.round(c.maxHp * r.hit / r.strike); c.aggro = true; g.enemies.push(c);
  let now = 1000, t = 0; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g), blow: any = {};
  g.packHurt = (src, a, o, n) => { const before = p.hp, res = ph(src, a, o, n), lost = Math.max(0, before - p.hp); if (lost > 0) blow[o?.source] = Math.max(blow[o?.source] || 0, lost / maxHp); return res; };
  for (; t < max && !c.dead && c.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0; p.heldUntil = 0; p.heldFirm = false;
    const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1;
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); }
  return { t, dead: c.dead || c.hp <= 0, blow, two: !!c.gnoRun?.two, paid: !!s.echoes.owned[GNOMON_ID] };
}
for (const [points, ring, stage] of [[20, 12, 'early'], [110, 60, 'mid'], [460, 150, 'late'], [900, 190, 'endgame']] as any) {
  test(`power, ${stage} (statPoints ${points}, ring ${ring}): above the Stalker, close to the Mountain Turtle (Full Boss II): the average needs at least the Stalker's fight and within 15% of the Turtle's in this duel, a strong build at most 110 s; two or three of its big hits fell a build; none one-shots`, { timeout: 300000 }, () => {
    const S = duel(points, ring, STRONG), A = duel(points, ring, AVERAGE);
    const fmt = (R) => Object.entries(R.blow).map(([k, v]: any) => `${k} ${(v * 100).toFixed(0)}%`).join(', ');
    console.log(`  gnomon ${stage} ${points}/${ring}: strong ${S.t.toFixed(1)} s (${fmt(S)}), average ${A.t.toFixed(1)} s (${fmt(A)}); the Bailiffs ${BAILIFFS[points]} s, the Stalker ${STALKER[points]} s`);
    assert.ok(S.dead && A.dead && S.paid && S.two, 'it falls (through Two Suns) and pays');
    assert.ok(S.t >= 20 && S.t <= 110, `strong: ${S.t.toFixed(1)} s`); assert.ok(A.t >= STALKER_HERE[points] && Math.abs(A.t / TURTLE_HERE[points] - 1) <= .15, `average: ${A.t.toFixed(1)} s against the Stalker's ${STALKER_HERE[points]} s and the Turtle's ${TURTLE_HERE[points]} s`);
    const heavy = Math.max(A.blow.gnoBite || 0, A.blow.gnoStrike || 0, S.blow.gnoBite || 0, S.blow.gnoStrike || 0); assert.ok(heavy >= .33 && heavy < 1, `its heaviest blow ${(heavy * 100).toFixed(0)}% (two or three fell a build)`);
    for (const R of [S, A]) for (const [k, v] of Object.entries(R.blow) as any) assert.ok(v < 1, `${k} never one-shots (${(v * 100).toFixed(0)}%)`);
    if (A.blow.gnoStones) assert.ok(A.blow.gnoStones < .3, 'a bolt chips');
  });
}
