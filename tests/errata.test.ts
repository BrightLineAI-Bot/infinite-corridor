// The Errata (2026-12-28; the boss catalogue's W3): its data and pool row (errata.ts, world-beasts.ts POOL version 4), its swarm
// (page-swarm.ts), its runtime (errata-moves.ts), its hooks (errata-hooks.ts), its Echo Erratum and its material, the Gilt Leaf, and its
// art in both views (errata-render.ts, close-view-beast-errata.ts). Headless fights in the pack arena (tests/pachy-harness.ts); the claim,
// rewards, the save and exact resume in the Game; a stand-and-swing duel against early, mid, late and endgame builds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { ERRATA, ERRATA_SWARM, ERRATA_ATTACKS, ERRATA_MOVES, ERRATA_PICKED, ERRATA_PROFILE, ERRATA_CAPS, ERRATA_POOL, ERRATA_KIND, ERRATA_ID, ERRATA_APERTURE, ERRATA_MATERIAL, ERRATA_PAGE, ERRATUM, ERRATUM_ECHO, ERRATUM_ECHO_ID, isErrata } from '../src/errata.ts';
import { errataRunOf, resetErrataRuntime, errataDmg, errataSwarm, errataStruck, inCone, inLane, segDist, mainCards, ERRATA_SHAPES, errataPoseDefaults } from '../src/errata-moves.ts';
import { errataTick, errataLandHit, errataRewrite, errataEngaged, errataReach } from '../src/errata-hooks.ts';
import { drawErrata, drawErrataGround, drawErratum, ERRATA_DANGER, cardShown, shownCount } from '../src/errata-render.ts';
import { errataMesh, createErrataTrack, sampleErrata, ERRATA_BONES, ERRATA_CV } from '../src/close-view-beast-errata.ts';
import { createSwarm, strideOrder, defineShape, stepSwarm, aimShape } from '../src/page-swarm.ts';
import { CLOSE_VIEW_BEASTS, closeViewSectionBeast } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, DANGER } from '../src/monster-pack.ts';
import { joinedSweep } from './world-bosses-helpers.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, PLACEMENT, PASSING, POOL, POOL_JOIN, POOL_JOIN_IDS, poolJoinGround, ensureWorldBeasts, ensureBeastRotation, poolEligible, poolClaim, beastClaimChance, tuneWorldBeast, NEW_BEAST_KIN } from '../src/world-beasts.ts';
import { WAYMARK_GUIDES } from '../src/waymark-guides.ts';
import { HUNTS } from '../src/hunts.ts';
import { ECHOES, echoDrop, grantSlainEchoes } from '../src/echoes.ts';
import { BOSS_MATERIALS, bossOf } from '../src/boss-skins.ts';
import { vulnScale } from '../src/hit-cast-passives.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale, PLAYER_CLOCKS, RESUME_PLAYER_CLOCKS } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { hashSeed } from '../src/random.ts';
import { castleSection } from '../src/landscape.ts';
import { hamletSection } from '../src/settlements.ts';
import { BOSS_THEMES } from '../src/soundtrack-director.ts';
import { SONGS, LINER_NOTES, validateSong } from '../src/soundtrack-songs.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Errata'); }; try { return fn(); } finally { Math.random = r; } };
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 16, y: 18 }, dodge: o.dodge }); w.width = 32; w.poisons = []; w.poison = (seconds, dps) => { w.poisons.push({ seconds, dps }); }; return w; }
function errataIn(w, o: any = {}) { const e: any = beast(w, ERRATA_KIND, { id: o.id || 'E', x: o.x ?? 16, y: o.y ?? 13, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); if (o.moves) e.packAttacks = o.moves; return e; }
const by = (w, id) => w.hurts.filter((h) => h.source === id);
function fire(id, o: any = {}) { const w = world(o), e = errataIn(w, { moves: [id], hp: o.hp }); let marked = false, markedFirst = null;
  run(w, o.seconds || 8, (t) => { if (o.hold !== false) { w.player.x = (o.player || { x: 16 }).x; w.player.y = (o.player || { y: 18 }).y; } if (e.errFx?.marks.some((q) => q.on)) marked = true; if (by(w, id).length && markedFirst === null) markedFirst = marked; o.each?.(w, e, t); });
  return { w, e, markedFirst }; }

// ------------------------------------------------------------------------------------------------ the catalogue and the pool row
test('the catalogue: last world-beast row at chance 0, ring 12+, Aperture 8, never passing or called by a lair, on the hunt board; a unique pack entry; its own theme', () => {
  assert.equal(WORLD_BEAST_IDS.filter((id) => !NEW_BEAST_KIN.includes(id) /* the new kin of POOL version 5 (2026-12-29) join after */ && id !== 'rendhorn' /* the Rendhorn (2026-12-31): listed after them, never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).at(-3), ERRATA_ID, 'the third of the five world bosses of POOL version 4 (2026-12-28), listed last in joining order'); assert.equal(WORLD_BEAST_IDS.filter((id) => !NEW_BEAST_KIN.includes(id) /* the new kin of POOL version 5 (2026-12-29) join after */ && id !== 'rendhorn' /* the Rendhorn (2026-12-31): listed after them, never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).at(-4), 'lodestarKeel'); const B = WORLD_BEASTS.errata; assert.equal(B, ERRATA_PROFILE);
  assert.equal(B.chance, 0); assert.equal(B.minDepth, 12); assert.equal(B.kind, ERRATA_KIND); assert.equal(BEAST_APERTURE.errata, ERRATA_APERTURE); assert.equal(ERRATA_APERTURE, 8);
  assert.ok(PASSING.not.includes(ERRATA_ID) && PLACEMENT.bigBeasts.includes(ERRATA_ID) && WAYMARK_GUIDES.lairSkip.includes(ERRATA_ID) && HUNTS.major.includes(ERRATA_ID));
  const P = MONSTER_PACK.errata; assert.ok(P.prototypeOnly && P.unique && P.noEcho); assert.deepEqual(P.attacks, [...ERRATA_MOVES]);
  for (const id of ERRATA_MOVES) { const A = ATTACK_MODULES[id]; assert.equal(A, ERRATA_ATTACKS[id]); assert.ok(A.windup > 0 && A.cooldown > 0 && A.name && A.text.length > 40, id); }
  assert.deepEqual([...ERRATA_PICKED].sort(), ['errBlades', 'errFace', 'errGreat', 'errHand', 'errLeaves', 'errPaste', 'errWall', 'errWhirl'], 'the Rewrite and the ink run on clocks of their own (the second wave of shapes, 2026-12-28: tests/errata-wave2.test.ts)');
  assert.ok(Object.isFrozen(ERRATA) && Object.isFrozen(ERRATA_ATTACKS) && Object.isFrozen(ERRATA_CAPS) && Object.isFrozen(ERRATA_SWARM), 'frozen data tables');
  // the catalogue's numbers
  assert.deepEqual([ERRATA_ATTACKS.errHand.windup, ERRATA_ATTACKS.errHand.damage, ...ERRATA_ATTACKS.errHand.range], [.7, 1.1, 0, 4]);
  assert.deepEqual([ERRATA_ATTACKS.errBlades.windup, ERRATA_ATTACKS.errBlades.damage, ERRATA.blades.blades, ERRATA.blades.bleed, ERRATA.blades.bleedFor], [.8, .55, 3, .1, 4]);
  assert.deepEqual([ERRATA_ATTACKS.errFace.windup, ERRATA_ATTACKS.errFace.damage, ERRATA.face.mark], [1.2, 0, 1.5]);
  assert.deepEqual([ERRATA_ATTACKS.errWall.windup, ERRATA_ATTACKS.errWall.damage, ERRATA_ATTACKS.errWall.active, ERRATA.wall.radius], [.6, 1.5, 2, 3]);
  assert.deepEqual([...ERRATA.rewrite.at, ERRATA.rewrite.heal, ERRATA.rewrite.swirl], [.66, .33, .05, 3]);
  assert.deepEqual([ERRATA.marginalia.at, ERRATA.marginalia.scribbles, ERRATA.marginalia.life, ERRATA_ATTACKS.errInk.damage, ERRATA_CAPS.ink], [.5, 3, 4, .4, 12]);
  assert.deepEqual([ERRATA.taken.page, ERRATA.taken.swarm, ERRATA.taken.fire, ERRATA.scatter.per, ERRATA.scatter.max], [1, .15, 1.5, .3, 1]);
  assert.deepEqual([ERRATA_SWARM.cards, ERRATA_SWARM.tier.low, ERRATA_CAPS.scribbles], [120, 48, 3]);
  const big = ERRATA_MOVES.filter((id) => ERRATA_ATTACKS[id].big); assert.deepEqual(big, ['errWall'], 'the Folio Wall is the big hit');
  assert.equal(BOSS_THEMES.errata, 'unreadPages'); assert.deepEqual(validateSong(SONGS.unreadPages), []); assert.equal(LINER_NOTES.find((n) => n.id === 'unreadPages')?.beast, 'The Errata');
  assert.equal(ERRATA_DANGER.fill, DANGER.fill); assert.equal(ERRATA_DANGER.edge, DANGER.edge);
});

// ------------------------------------------------------------------------------------------------ the pool: version 7, older versions unchanged
const opened = (seed) => { const s: any = freshSave(); s.seed = seed; s.perception.aperture = 1e6; ensureWorldBeasts(s); return s; };
// A sweep of claims at a pinned version (recorded at the Lodestar Keel's commit bba5c5243b, before the Errata joined).
function sweep(v) { const out = []; let n = 0;
  for (const seed of ['ERRATA-A', 'ERRATA-B']) for (const met of [0, 1]) { const s = opened(seed); const r = ensureBeastRotation(s); r.sections = 3000;
    if (met) WORLD_BEAST_IDS.filter((id) => id !== ERRATA_ID).forEach((id, i) => { if (i % 3) r.lastMet[id] = 3000 - 37 * i; }); s.worldBeasts.tremorWorm.cycle = 2;
    const free = (id) => id !== 'voidWalker';
    for (let y = -30; y < 30; y += 3) for (let x = -20; x < 1300; x += 11) { const id = poolClaim(s, x, y, free, undefined, v, false); if (id) { n++; out.push(`${x},${y}:${id}`); } } }
  return { n, digest: hashSeed(out.join('|')) }; }
test('version 3 (pinned) claims byte-identically to the Lodestar Keel\'s branch before the Errata joined (golden digest recorded at bba5c5243b; tests/world-bosses-pool.test.ts holds release 1492\'s)', () => {
  assert.deepEqual(sweep(3), { n: 1822, digest: 3978616796 }, 'version 3: the roam');
});
test('version 4 (the world bosses, tests/world-bosses-pool.test.ts): the same sections are claimed; the Errata met everywhere, several times as often on and near its home ground (keep country, hamlets and Pentagons); every other claim keeps its beast (met boosts too)', () => {
  const J = POOL_JOIN[ERRATA_ID]; assert.equal(POOL.version, 6 /* POOL version 6: the Elderthorn (2027-01-01) */ /* POOL version 5: the new kin (2026-12-29); the world bosses joined at 4 */); assert.equal(J.from, 4); assert.equal(J.ground, ERRATA_POOL); assert.ok(J.home > J.elsewhere && J.elsewhere > 0);
  for (const met of [false, true]) { const r = joinedSweep('ERRATA-SHARE', { met }), b = r.by[ERRATA_ID]; assert.ok(r.same, 'the total is untouched'); assert.equal(r.moved, 0, 'every other claim keeps its beast');
    assert.ok(b.home > 5 && b.away > 5, `met at home (${b.home} of ${b.homeClaims} claims there) and elsewhere (${b.away} of ${b.awayClaims})`); assert.ok(b.home / b.homeClaims > 3 * b.away / b.awayClaims, 'several times as often at home'); }
  const s = opened('ERRATA-SHARE'); for (let i = 0; i < 4000; i++) { const x = 10 + (i % 200), y = Math.floor(i / 200); assert.notEqual(poolClaim(s, x, y, () => true, undefined, 3), ERRATA_ID, 'never on version 3'); }
  assert.equal(beastClaimChance(ERRATA_ID, 40, 5), 0); assert.ok(!poolEligible(s, ERRATA_ID, 6, 4), 'inside ring 12: never'); const low: any = freshSave(); low.perception.aperture = 0; assert.ok(!poolEligible(low, ERRATA_ID, 40, 4), 'before its tier: never');
  // its ground: keep country (a section beside a keep), a hamlet (its own section: ERRATA_POOL.near.hamlet 0, 2026-12-28)
  let keep = null, ham = null; for (let x = 12; x < 300 && !(keep && ham); x++) for (let y = -20; y < 20 && !(keep && ham); y++) { if (!keep && castleSection(s.seed, x, y)) keep = [x + 1, y]; if (!ham && hamletSection(s.seed, x, y)) ham = [x, y]; }
  assert.ok(keep && poolJoinGround(s, ERRATA_ID, keep[0], keep[1]), 'beside a keep'); assert.ok(ham && poolJoinGround(s, ERRATA_ID, ham[0], ham[1]), 'a hamlet');
  assert.deepEqual(ERRATA_POOL.near, { keep: 1, hamlet: 0 }, 'one section out from a keep; a hamlet\'s own section (hamlets stand on most 2x2 blocks)');
});
test('a journey on version 2 or 3 moves to version 4 on load; its claims, retreats, cooldowns, met and slain records are kept; an older save gains its record', () => {
  for (const v of [2, 3]) { const s: any = opened(`ERRATA-MIG-${v}`); s.beastRotation = { v, sections: 500, lastMet: { voidWalker: 400 }, later: 'kept' };
    s.worldBeasts.voidWalker = { ...s.worldBeasts.voidWalker, active: { rx: 30, ry: 4, tries: 2, engagedAt: 850 }, cycle: 3, slain: 1 }; s.worldBeasts.belfry = { ...s.worldBeasts.belfry, cooldown: 7, slain: 2, cycle: 2 };
    delete s.worldBeasts[ERRATA_ID]; const m: any = migrateSave(JSON.parse(JSON.stringify(s)));
    assert.equal(m.beastRotation.v, 6 /* POOL version 6 (2027-01-01) */ /* POOL version 5 (2026-12-29) */); assert.equal(m.beastRotation.sections, 500); assert.deepEqual(m.beastRotation.lastMet, { voidWalker: 400 }); assert.equal(m.beastRotation.later, 'kept');
    for (const id of ['voidWalker', 'belfry']) for (const k of ['active', 'cycle', 'slain', 'cooldown']) assert.deepEqual(m.worldBeasts[id][k], s.worldBeasts[id][k], `${id}.${k}`);
    assert.ok(m.worldBeasts[ERRATA_ID] && m.worldBeasts[ERRATA_ID].active === null, 'its own record, empty'); }
});

// ------------------------------------------------------------------------------------------------ the swarm
test('the swarm: one fixed pool of 120 cards (typed arrays, never reallocated), shapes made once, every tier\'s share spread through each shape; deterministic; kept off the save', () => noRandom(() => {
  const o = strideOrder(120, ERRATA_SWARM.stride); assert.equal(new Set(o).size, 120, 'a permutation');
  for (const k of ['cloud', 'hand', 'face', 'swirl']) { const S = ERRATA_SHAPES[k]; assert.ok(S instanceof Float32Array && S.length === 360, k); assert.ok([...S].every(Number.isFinite), k); }
  assert.equal(shownCount('full'), 120); assert.equal(shownCount('low'), 48); assert.equal(shownCount('balanced'), 84);
  // the low tier's share of the hand still covers its palm and every finger: points out along x from 0 to near 4
  const H = ERRATA_SHAPES.hand; let lo = Infinity, hi = -Infinity, ys = new Set(); for (let i = 0; i < 120; i++) if (cardShown(i, 'low')) { lo = Math.min(lo, H[i * 3]); hi = Math.max(hi, H[i * 3]); ys.add(Math.sign(Math.round(H[i * 3 + 1] * 2))); }
  assert.ok(lo < .5 && hi > 3.5 && ys.size === 3, `low tier spans the hand ${lo.toFixed(2)}..${hi.toFixed(2)}`);
  const w = world(), e = errataIn(w); run(w, 1); const sw = errataSwarm(e), pos = sw.pos; run(w, 20, () => { w.player.x = 16 + Math.sin(w.now / 900) * 5; });
  assert.equal(errataSwarm(e), sw, 'the same pool'); assert.equal(sw.pos, pos, 'the same arrays'); assert.equal(sw.n, ERRATA_CAPS.cards);
  assert.ok([...sw.pos].every(Number.isFinite) && [...sw.spin].every(Number.isFinite));
  assert.ok(!('errSwarm' in JSON.parse(JSON.stringify(e))), 'never in a save'); assert.ok(!Object.keys({ ...e }).includes('errSwarm'));
  const a = createSwarm(8), sh = defineShape(8, strideOrder(8, 3), (k, n, q) => { q[0] = k; q[1] = 0; q[2] = 1; }); aimShape(a, sh, 0, 8, 0, 0, 0); for (let i = 0; i < 200; i++) stepSwarm(a, 1 / 30, ERRATA_SWARM, true);
  for (let i = 0; i < 8; i++) assert.ok(Math.abs(a.pos[i * 3] - sh[i * 3]) < .02 && Math.abs(a.pos[i * 3 + 2] - 1) < .02, 'cards settle on their targets (reduced motion: no flutter)');
}));

// ------------------------------------------------------------------------------------------------ the moves
const STAND = { errHand: { x: 16, y: 16 }, errBlades: { x: 16, y: 17.5 }, errWall: { x: 16, y: 17 } };
test('every damaging move is marked before it lands, lands on a Wayfarer who stays, and misses one who rolls', () => noRandom(() => {
  for (const id of ['errHand', 'errBlades', 'errWall']) {
    const r = fire(id, { player: STAND[id] }); assert.ok(by(r.w, id).length > 0, `${id} landed`); assert.equal(r.markedFirst, true, `${id}: marked before it landed`);
    const d = fire(id, { player: STAND[id], dodge: () => true }); assert.equal(d.w.hurts.length, 0, `${id}: a roll takes nothing`);
  }
}));
test('Open Hand: a cone at her, 1.1 inside it, nothing beside it once it has committed', () => {
  const r = fire('errHand', { player: STAND.errHand }); const h = by(r.w, 'errHand'); assert.equal(h[0].amount, Math.ceil(100 * 1.1));
  const g = fire('errHand', { player: STAND.errHand, hold: false, each: (w, e) => { const R = e.errRun; if (R.move === 'errHand' && R.phase === 'windup' && e.errK > ERRATA.hand.track + .05) { const a = R.d.a + ERRATA.hand.half + .5; w.player.x = R.cx + Math.cos(a) * 2.5; w.player.y = R.cy + Math.sin(a) * 2.5; } } });
  assert.equal(by(g.w, 'errHand').length, 0, 'stepped out of the cone');
  assert.ok(inCone(3, 0, 0, 0, 0, 4, .5) && !inCone(0, 3, 0, 0, 0, 4, .5) && !inCone(5, 0, 0, 0, 0, 4, .5));
});
test('Paper Blades: three marked lanes, a blade runs each; .55 a cut and a Papercut bleed (the poison tick, 4 s); the gap between lanes is safe', () => {
  let lanes = 0; const r = fire('errBlades', { player: STAND.errBlades, each: (w, e) => { lanes = Math.max(lanes, e.errFx.marks.filter((q) => q.on && q.kind === 'lane').length); } });
  assert.equal(lanes, 3); const h = by(r.w, 'errBlades'); assert.ok(h.length >= 1 && h[0].amount === Math.ceil(100 * .55)); assert.ok(r.w.poisons.length >= 1 && r.w.poisons[0].seconds === 4 && r.w.poisons[0].dps === Math.round(100 * .1), 'a Papercut');
  const g = fire('errBlades', { player: STAND.errBlades, hold: false, each: (w, e) => { const R = e.errRun; if (R.move === 'errBlades' && R.phase !== 'recover' && e.errK > ERRATA.blades.track + .05) { const a = R.d.a + ERRATA.blades.spread / 2; w.player.x = R.cx + Math.cos(a) * 5.5; w.player.y = R.cy + Math.sin(a) * 5.5; } } });
  assert.equal(by(g.w, 'errBlades').length, 0, 'between the lanes'); assert.ok(inLane(3, 0, 0, 0, 0, 8, .45) && !inLane(3, 1, 0, 0, 0, 8, .45));
});
test('The Reading Face: caught in its gaze at the wind-up\'s end she is Marked and its next blow lands x1.5 (once); a dodge or a broken line of sight escapes it', () => {
  const marked = (o: any = {}) => { const w = world({ player: { x: 16, y: 19 } }), e = errataIn(w, { moves: ['errFace'] }); if (o.los) w.los = o.los; let m = false;
    run(w, 6, () => { w.player.x = 16; w.player.y = 19; if (o.roll) w.player.invulnerableUntil = w.now + 100; if (e.errMarked) m = true; }); return { m, w, e }; };
  const a = marked(); assert.ok(a.m && a.w.said.includes(ERRATA.text.marked)); assert.equal(marked({ roll: true }).m, false, 'dodged through the gaze'); assert.equal(marked({ los: () => false }).m, false, 'out of its sight');
  assert.equal(errataDmg(a.e, 'errHand'), Math.ceil(100 * 1.1));
  // the Mark: the next blow x1.5, then gone
  const w = world({ player: STAND.errHand }), e = errataIn(w, { moves: ['errHand'] }); e.errMarked = true; errataRunOf(e).markLeft = 99; run(w, 8, () => { w.player.x = STAND.errHand.x; w.player.y = STAND.errHand.y; });
  const h = by(w, 'errHand'); assert.equal(h[0].amount, Math.ceil(Math.ceil(100 * 1.1) * 1.5), 'Marked'); if (h[1]) assert.equal(h[1].amount, Math.ceil(100 * 1.1), 'spent'); assert.equal(e.errMarked, false);
});
test('Folio Wall: a ring of radius 3 with one gap round where she stood; collapsing after 2 s it strikes 1.5 inside; out through the gap is safe, through the wall cuts', () => {
  const r = fire('errWall', { player: STAND.errWall, seconds: 9 }); const h = by(r.w, 'errWall'); assert.ok(h.length === 1 && h[0].amount === Math.ceil(100 * 1.5), 'collapsed on her');
  // out through the gap
  const g = fire('errWall', { player: STAND.errWall, hold: false, seconds: 9, each: (w, e) => { const R = e.errRun, d = R.d; if (R.move === 'errWall' && R.phase === 'active') { const k = Math.min(1, (w.now % 1e9) / 1e9); void k; w.player.x = d.tx + Math.cos(d.gapA) * 3.6; w.player.y = d.ty + Math.sin(d.gapA) * 3.6; } } });
  assert.equal(by(g.w, 'errWall').length, 0, 'out through the gap: untouched');
  // out through the wall: a cut (a share), and no collapse
  const c = fire('errWall', { player: STAND.errWall, hold: false, seconds: 9, each: (w, e) => { const R = e.errRun, d = R.d; if (R.move === 'errWall' && R.phase === 'active') { const a = d.gapA + Math.PI; w.player.x = d.tx + Math.cos(a) * 3.6; w.player.y = d.ty + Math.sin(a) * 3.6; } } });
  const ch = by(c.w, 'errWall'); assert.equal(ch.length, 1); assert.equal(ch[0].amount, Math.ceil(100 * 1.5 * ERRATA.wall.cut), 'the wall\'s cut, not its collapse');
});
test('Rewrite at 66% and 33%: it swirls, the True Page moves, it heals 5% unless she strikes the True Page within the swirl; a reload never repeats one', () => {
  const go = (strike) => { const w = world(), e = errataIn(w, { hp: 1000 }); e.packAttacks = []; let page0 = null, moved = false;
    run(w, 8, (t) => { if (t > 1 && t < 1.04) e.hp = 650; const R = e.errRun; if (R.move === 'errRewrite') { if (page0 === null) page0 = R.pageTurn; if (strike && t > 2) errataStruck(e, true, w.player.x, w.player.y); } if (R.pageTurn !== 0) moved = true; w.player.x = 16; w.player.y = 18; });
    return { e, w, moved }; };
  const a = go(false); assert.equal(a.e.errRun.rewrites, 1); assert.equal(a.e.hp, 700, 'healed 5%'); assert.ok(a.moved && a.w.said.includes(ERRATA.text.rewritten));
  const b = go(true); assert.equal(b.e.hp, 650, 'spoiled: no heal'); assert.ok(b.w.said.includes(ERRATA.text.broken) || b.e.errRun.d.broken !== undefined);
  // one never fought below a threshold is simply past it (a pursuit, a load), silently
  const c = errataIn(world(), { id: 'C', hp: 1000 }); c.hp = 300; const cw = world(); cw.enemies.push(c); run(cw, .3); assert.equal(c.errRun.rewrites, 2); assert.ok(c.errRun.split); assert.ok(!cw.said.length, 'no announcement'); assert.equal(c.hp, 300);
  // saved and reloaded mid-swirl: no move resumes and the count is kept
  const s = JSON.parse(JSON.stringify(a.e)); resetErrataRuntime(s); assert.equal(s.errRun.move, null); assert.equal(s.errRun.rewrites, 1);
});
test('Marginalia at 50%: three Scribbles write ink lines (at most 12, oldest first); wet ink is harmless, set ink chips .4 a tick, jumpable; burning shortens the ink', () => {
  const w = world(), e = errataIn(w, { hp: 1000 }); e.packAttacks = []; let ink = 0, wet = 0;
  run(w, 40, (t) => { if (t < .05) e.hp = 480; w.player.x = 16 + Math.sin(t * .8) * 4; w.player.y = 18 + Math.cos(t * .5) * 3; ink = Math.max(ink, e.errFx.ink.filter((q) => q.on).length); if (e.errFx.ink.some((q) => q.on && q.t < ERRATA.marginalia.wet)) wet++; });
  assert.ok(e.errRun.split && e.errSplit && w.said.includes(ERRATA.text.marginalia)); assert.ok(ink >= 6 && ink <= ERRATA_CAPS.ink, `${ink} ink lines`); assert.ok(wet > 0);
  assert.equal(mainCards(e), ERRATA_SWARM.cards - 3 * ERRATA.marginalia.cards, 'half the pages split off');
  const h = by(w, 'errInk'); assert.ok(h.length >= 1 && h.every((q) => q.amount === Math.ceil(100 * .4) && q.jumpable));
  assert.ok(segDist(1, 1, 0, 0, 2, 0) === 1);
  const b = world(), f = errataIn(b, { hp: 1000 }); f.packAttacks = []; let life = 0; run(b, 6, (t) => { if (t < .05) f.hp = 480; f.glyphBurn = { until: b.now + 1000, dps: 1 }; for (const q of f.errFx.ink) if (q.on) life = Math.max(life, q.life); });
  assert.equal(life, ERRATA.marginalia.life * ERRATA.marginalia.burnLife, 'burning: the ink lasts half as long'); assert.ok(f.errBurn);
});
test('the True Page: only it takes the whole blow (x1); the swarm x0.15 (x1.5 while it burns); her reach or her lock reaches it; swarm blows put the next shape off, at most 1 s a wait', () => {
  const w = world({ player: { x: 16, y: 26 } }), e = errataIn(w); e.packAttacks = []; run(w, .5, () => { w.player.x = 16; w.player.y = 26; });
  assert.ok(!e.errOnPage && Math.abs(vulnScale(e, w.now) - .15) < 1e-9, 'far off: the swarm');
  e.errLocked = true; run(w, .1, () => { w.player.x = 16; w.player.y = 26; }); assert.ok(e.errOnPage && vulnScale(e, w.now) === 1, 'locked on: the page'); e.errLocked = false;
  w.player.x = e.x; w.player.y = e.y + 1; run(w, .05, () => { w.player.x = e.x; w.player.y = e.y + 1; }); assert.ok(e.errOnPage, 'within her reach');
  const f = errataIn(world({ player: { x: 16, y: 26 } }), { id: 'F' }); const fw = world({ player: { x: 16, y: 26 } }); fw.enemies.push(f); f.glyphBurn = { until: 1e12, dps: 1 }; run(fw, .2, () => { fw.player.x = 16; fw.player.y = 26; });
  assert.ok(Math.abs(f.foldTaken - .15 * 1.5) < 1e-9, 'burning: x1.5 on the swarm');
  assert.equal(errataReach({ equipment: { primary: null } }), Math.max(ERRATA.page.reach, 1.7 + ERRATA.page.pad), 'the Salvage Blade\'s reach (bare hands use its profile)');
  assert.ok(errataReach({ equipment: { primary: { id: 'primary-cinder-pike', name: 'Cinder Pike' } } }) > errataReach({ equipment: { primary: null } }), 'the Pike reaches further');
  // scatter: on the swarm between moves it waits longer, at most `max`
  const R = errataRunOf(e); R.move = null; R.gap = .5; R.scatter = 0; for (let i = 0; i < 6; i++) errataStruck(e, false, 16, 20); assert.ok(Math.abs(R.gap - (.5 + ERRATA.scatter.max)) < 1e-9, `gap ${R.gap}`);
  // the hook: game.ts landHit reads e.errOnPage
  const game: any = { player: { x: 16, y: 20 }, message: '' }; R.gap = .2; R.scatter = 0; e.errOnPage = false; assert.equal(errataLandHit(game, e, 10, 0), true); assert.ok(R.gap > .2);
});
test('deterministic (no Math.random), bounded pools that never grow, one actor, a varied fight', () => {
  const one = () => noRandom(() => { const w = world(), e = errataIn(w, { hp: 1e6 }); const log = []; const peaks = { marks: 0, ink: 0, bursts: 0 };
    run(w, 90, (t) => { w.player.x = 16 + Math.sin(t * .6) * 5; w.player.y = 18 + Math.cos(t * .4) * 4; if (t > 30 && t < 30.05) e.hp = 4.8e5; const R = e.errRun; if (R.move && log.at(-1) !== `${R.move}${R.seq}`) log.push(`${R.move}${R.seq}`);
      for (const k of Object.keys(peaks)) peaks[k] = Math.max(peaks[k], e.errFx[k].filter((q) => q.on).length); });
    return { log, peaks, n: w.enemies.length, sizes: Object.keys(peaks).map((k) => e.errFx[k].length), x: e.x, y: e.y, card: Array.from(errataSwarm(e).pos.slice(0, 6)) }; });
  const a = one(), b = one(); assert.deepEqual(a, b, 'the same fight'); assert.ok(new Set(a.log.map((x) => x.replace(/\d+$/, ''))).size >= 5, a.log.join());
  assert.deepEqual(a.sizes, [ERRATA_CAPS.marks, ERRATA_CAPS.ink, ERRATA_CAPS.bursts], 'pools made once at their caps'); assert.ok(a.peaks.ink <= 12); assert.equal(a.n, 1, 'one actor');
});
test('a retreat: it never walks home; it scatters where it is and fades (fleeStep), its marks gone', () => {
  const w = world(), e = errataIn(w, { moves: ['errWall'] }); run(w, 2); e.fleeTo = { x: 30, y: 30, home: true }; e.retreating = true; const x = e.x; let faded = false;
  run(w, 3, () => { if (e.fleeDone) faded = true; }); assert.ok(faded, 'gone'); assert.ok(Math.abs(e.x - x) < .5, 'it did not walk'); assert.equal(e.errFx.marks.filter((q) => q.on).length, 0); assert.equal(e.errShape, 'scatter');
});

// ------------------------------------------------------------------------------------------------ the Game: claim, rewards, the save
function claimGame(seed, rx = 16) {
  for (let ry = 4; ry < 40; ry++) { const s: any = freshSave(); s.seed = seed; s.perception.aperture = 39652; const g: any = new Game(s, 0);
    for (const id of WORLD_BEAST_IDS) { s.worldBeasts[id].cooldown = 1e9; s.worldBeasts[id].active = null; } s.worldBeasts.errata.cooldown = 0; s.worldBeasts.errata.active = { rx, ry, tries: 0 };
    g.rx = rx; g.ry = ry; g.loadArea('overworld', false); const e = g.enemies.find((q) => isErrata(q)); if (e && !g.map.settlement) return { g, s, e }; }
  return { g: null, s: null, e: null };
}
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
test('in the game: tuned as a world boss, its arrival told; it fights; the hooks give her reach and lock; the soundtrack can tell', () => {
  const { g, s, e } = claimGame('ERRATA-CLAIM'); assert.ok(e); assert.equal(e.worldBeast, ERRATA_ID); assert.ok(e.boss);
  const c: any = tuneWorldBeast(createCombatant(ERRATA_KIND, 0, 0, true, []), s, ERRATA_ID, characterStats(s)); assert.ok(Math.abs(e.maxHp - c.maxHp) <= Math.max(2, c.maxHp * .001) || e.maxHp >= c.maxHp, `${e.maxHp} against ${c.maxHp}`);
  assert.ok(String(g.message).includes('The Errata is here')); e.aggro = true;
  const p = g.player; p.hp = s.maxHp = 1e7; let now = 1000; for (let i = 0; i < 200; i++) { now += 1000 / 30; g.update(1 / 30, idle, now); p.hp = 1e7; }
  assert.equal(e.errReach, errataReach(s)); assert.equal(e.errLocked, false); const E = errataEngaged(g); assert.ok(E.engaged && E.errata === e); assert.ok(e.errRun.seq >= 1, 'it moved');
});
test('its first fall teaches Erratum (certain, one notch) and pays a Gilt Leaf (one every later kill too) and its journal page once; the Echo never twice; caught up on load', () => {
  const { g, s, e } = claimGame('ERRATA-PAY'); const marks = Number(s.currency) || 0; e.hp = 0; e.dead = true; g.defeatEnemy(e);
  assert.ok(s.echoes.owned[ERRATUM_ECHO_ID], 'Erratum'); assert.equal(ECHOES[ERRATUM_ECHO_ID].name, 'Erratum'); assert.equal(ECHOES[ERRATUM_ECHO_ID].cost, 1);
  assert.equal(s.materials.giltLeaf, ERRATA_MATERIAL.first); assert.ok(s.currency > marks, 'the bounty'); assert.equal(s.worldBeasts.errata.slain, 1);
  assert.equal(BOSS_MATERIALS.giltLeaf.boss, ERRATA_ID); assert.ok(BOSS_MATERIALS.giltLeaf.pending); assert.equal(bossOf(e), ERRATA_ID);
  assert.equal(echoDrop(s, e, true, 1, true), null, 'the Echo once');
  g.update(1 / 30, idle, 2000); g.update(1 / 30, idle, 2040); assert.equal(s.narrative.journal.filter((j) => j.recordId === ERRATA_PAGE.id).length, 1, 'its journal page'); g._errataPaged = false; g.update(1 / 30, idle, 2080); assert.equal(s.narrative.journal.filter((j) => j.recordId === ERRATA_PAGE.id).length, 1, 'once');
  const e2: any = createCombatant(ERRATA_KIND, 5, 5, true, []); Object.assign(e2, { id: 'world-beast:errata:2', worldBeast: ERRATA_ID, hp: 0, dead: true }); g.enemies.push(e2); g.defeatEnemy(e2); assert.equal(s.materials.giltLeaf, 2);
  const c: any = freshSave(); c.worldBeasts = { errata: { slain: 1 } }; assert.ok(grantSlainEchoes(c).includes(ERRATUM_ECHO_ID), 'caught up on load');
});
test('Erratum: a felling blow is rewritten into 1 health and a 2-tile push, once every 20 s; never a fall into a hazard; nothing without it set; its clock pauses and resumes', () => {
  const foe: any = { id: 'f', x: 10, y: 10, hp: 5 }; const mk = (owned) => ({ save: { echoes: { owned: owned ? { [ERRATUM_ECHO_ID]: true } : {}, equipped: owned ? [ERRATUM_ECHO_ID] : [] }, session: {} }, player: { x: 11, y: 10, hp: -40 }, enemies: [foe], moveGrounded(p, dx, dy) { p.x += dx; p.y += dy; return true; } });
  const g: any = mk(true); assert.equal(errataRewrite(g, 1000), true); assert.equal(g.player.hp, ERRATUM.hp); assert.ok(Math.abs(g.player.x - 13) < 1e-9, 'pushed 2 tiles from the foe'); assert.equal(g.player.echoErratumReadyAt, 21000); assert.ok(g.player.invulnerableUntil >= 1500);
  g.player.hp = -1; assert.equal(errataRewrite(g, 15000), false, 'not again inside 20 s'); assert.equal(g.player.hp, -1); g.player.hp = -1; assert.equal(errataRewrite(g, 21000), true, 'again after');
  const hz: any = mk(true); assert.equal(errataRewrite(hz, 1000, true), false, 'a fall into a hazard is no blow'); const off: any = mk(false); assert.equal(errataRewrite(off, 1000), false);
  const live: any = mk(true); live.player.hp = 5; assert.equal(errataRewrite(live, 1000), false, 'standing: nothing');
  assert.ok(PLAYER_CLOCKS.includes('echoErratumReadyAt') && RESUME_PLAYER_CLOCKS.includes('echoErratumReadyAt'), 'a player clock: paused, and resumed on reload');
  assert.equal(ERRATUM_ECHO.cost, 1); assert.equal(ERRATUM.cooldown, 20000); assert.equal(ERRATUM.push, 2); drawErratum(mockCtx(), { t: .3, x: 1, y: 1 }, 48);
  // in the game: a felling blow with it set
  const s: any = freshSave(); s.seed = 'ERRATA-ECHO'; s.echoes.owned[ERRATUM_ECHO_ID] = true; s.echoes.equipped = [ERRATUM_ECHO_ID]; const G: any = new Game(s, 0); G.rx = 3; G.ry = 2; G.loadArea('overworld', false);
  G.player.hp = 0; G.update(1 / 30, idle, 5000); assert.equal(G.player.hp, ERRATUM.hp, 'the game rewrote it'); assert.ok(G.player.echoErratumReadyAt > 5000);
});
test('the save: additive at schema 14 (its hunt is save.worldBeasts.errata; the Gilt Leaf a material; unknown fields kept)', () => {
  const f: any = freshSave(); assert.deepEqual(Object.keys(f.worldBeasts.errata).sort(), ['active', 'cooldown', 'cycle', 'escaped', 'slain']); assert.equal(f.beastRotation.v, 6 /* POOL version 6 (2027-01-01) */ /* POOL version 5 (2026-12-29) */ /* POOL version 4, the world bosses (2026-12-28) */);
  const m: any = migrateSave({ ...freshSave(), materials: { ...freshSave().materials, giltLeaf: 2 }, worldBeasts: { errata: { cycle: 2.7, slain: 1, keepMe: 'x', active: { rx: 30, ry: 4, tries: 1, wounds: .3 } } } });
  assert.equal(m.version, 14); assert.equal(m.worldBeasts.errata.cycle, 2); assert.equal(m.worldBeasts.errata.keepMe, 'x'); assert.equal(m.worldBeasts.errata.active.wounds, .3); assert.equal(m.materials.giltLeaf, 2);
  const back: any = deserializeSave(serializeSave(m)); assert.equal(back.worldBeasts.errata.slain, 1); assert.equal(back.materials.giltLeaf, 2);
  const old: any = migrateSave({ ...freshSave(), worldBeasts: { skyWhale: { slain: 1 } } }); assert.ok(old.worldBeasts.errata && old.worldBeasts.errata.active === null);
});
test('exact resume in the game: saved mid-fight past half, it comes back as hurt as it was, split, its Rewrites kept, no move or ink under way, its swarm made again', () => {
  const { g, s, e } = claimGame('ERRATA-RESUME'); const p = g.player; p.hp = s.maxHp = 1e7; e.aggro = true; let t = 1000;
  for (let i = 0; i < 300; i++) { t += 1000 / 30; p.hp = 1e7; p.invulnerableUntil = 1e15; g.update(1 / 30, idle, t); if (i === 60) e.hp = Math.round(e.maxHp * .45); }
  for (let i = 0; i < 120 && !e.errRun.move; i++) { t += 1000 / 30; p.hp = 1e7; g.update(1 / 30, idle, t); }
  assert.ok(e.errRun.split); const share = e.hp / e.maxHp, rw = e.errRun.rewrites; assert.equal(rw, 1);
  const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 500), b = r.enemies.find((q: any) => isErrata(q));
  assert.ok(b); assert.ok(Math.abs(b.hp / b.maxHp - share) < .02, `as hurt (${(b.hp / b.maxHp).toFixed(3)} against ${share.toFixed(3)})`);
  assert.equal(b.errRun?.move ?? null, null, 'no move resumes'); assert.equal((b.errFx?.ink || []).filter((q) => q.on).length, 0, 'no ink'); assert.equal(b.errRun.rewrites, rw, 'its Rewrites kept'); assert.ok(b.errRun.split);
  let t2 = t + 500; for (let i = 0; i < 10; i++) { t2 += 1000 / 30; r.player.hp = 1e9; r.update(1 / 30, idle, t2); } assert.ok(b.errSwarm && b.errSwarm.n === 120, 'its swarm made again'); assert.equal(r.enemies.filter((q: any) => isErrata(q)).length, 1);
});

// ------------------------------------------------------------------------------------------------ the art
const mockCtx = () => { const n = () => {}; return new Proxy({ globalAlpha: 1, setLineDash: n }, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && /^(save|restore|beginPath|moveTo|lineTo|arc|ellipse|fill|stroke|closePath|fillRect|strokeRect|translate|rotate|scale|setLineDash|quadraticCurveTo)$/.test(k) ? n : o[k]), set: (o, k, v) => { o[k] = v; return true; } }); };
test('Standard View: draws every shape, the True Page, every mark, the ink, her Mark, on each tier and with reduced motion; the portrait; fallen', () => {
  const w = world(), e = errataIn(w, { hp: 1000 }); const seen = new Set(); let k = 0;
  run(w, 80, (t) => { w.player.x = 16 + Math.sin(t * .6) * 4; w.player.y = 18 + Math.cos(t * .4) * 3; if (t > 30 && t < 30.05) e.hp = 600; if (t > 50 && t < 50.05) e.hp = 480; seen.add(e.errShape); if (k++ % 4) return;
    for (const pres of [{}, { reduceMotion: true }, { quality: 'low' }, { effectiveQuality: 'balanced' }]) { assert.equal(drawErrata(mockCtx(), e, 48, w.now, 0, 0, pres), true); drawErrataGround(mockCtx(), e, 48, w.now, { quiet: !!(pres as any).reduceMotion, player: w.player }); } });
  for (const sh of ['cloud', 'hand', 'blades', 'face', 'wall', 'swirl']) assert.ok(seen.has(sh), `${sh} drawn (${[...seen].join()})`);
  assert.equal(drawErrata(mockCtx(), { kind: ERRATA_KIND, x: 0, y: 0, hp: 1, maxHp: 1 }, 48, 0, 0, 0, { reduceMotion: true }), true, 'the portrait');
  e.hp = 0; e.dead = true; run(w, 2); assert.equal(e.errShape, 'fallen'); assert.equal(drawErrata(mockCtx(), e, 48, w.now), true);
  const tomb: any = { ...JSON.parse(JSON.stringify(e)) }; assert.equal(drawErrata(mockCtx(), tomb, 48, 0), true, 'a tombstone from a save: its pages lie where they fell');
});
test('Close View: the True Page and 39 sheaves on the beast rig (40 bones, the slot\'s most), within every tier\'s budget; the frame reused; its cards follow the swarm', () => {
  assert.equal(ERRATA_BONES, 40); assert.ok(ERRATA_BONES <= BEAST_SLOT.maxBones);
  for (const tier of ['full', 'balanced', 'low']) { const m = errataMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier] && m.triangles <= ERRATA_CV.triangles[tier], `${tier}: ${m.triangles}`); }
  assert.ok(errataMesh('full').triangles > errataMesh('low').triangles);
  assert.ok(CLOSE_VIEW_BEASTS[ERRATA_KIND]); assert.ok(closeViewSectionBeast({ worldBeast: ERRATA_ID, hp: 1 }));
  const w = world(), e = errataIn(w); run(w, 2.2); const tr = createErrataTrack(), env = { now: 1000, x: e.x + .5, y: e.y + .75, z: 0, scale: 1, tier: 'full' };
  const f = sampleErrata(tr, e, env); assert.ok(f && f.mesh === errataMesh('full') && f.skin.length >= ERRATA_BONES * 12); assert.equal(sampleErrata(tr, e, env), f, 'the frame is reused'); assert.ok(f.skin.every(Number.isFinite));
  const before = Array.from(f.skin.slice(12, 24)); run(w, 2, () => { w.player.x = 10; }); const f2 = sampleErrata(tr, e, { ...env, now: 3000 }); assert.notDeepEqual(Array.from(f2.skin.slice(12, 24)), before, 'a sheaf moved with its card');
  assert.ok(Object.keys(errataPoseDefaults()).includes('errCX'));
});

// ------------------------------------------------------------------------------------------------ power: a stand-and-swing duel, early to endgame
// As tests/lodestar-keel.test.ts duels it: a Wayfarer of `points` stat points swinging her weapon alone (the Salvage Blade), never
// dodging, healed each frame; its health is the weapon's share of an average full build's (stages.ts BEAST_THREAT.reference). She walks
// at the True Page (the creature's place), so her swings mostly reach it. BAILIFFS: the Foundry Bailiffs' own duel at each stage
// (tests/hitchcrown.test.ts, measured 2026-12-27); the Stalker stands about 78, 78, 158 and 194 s.
const BAILIFFS: any = { 20: 27, 110: 26, 460: 38, 900: 47 }, STALKER: any = { 20: 78, 110: 78, 460: 158, 900: 194 };
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
const STRONG = [.7, .3], AVERAGE = [.5, .25];
function wayfarer(points, [d, v]) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `ERRATA-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * d), V = Math.round(points * v), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function duel(points, ring, build, max = 240) {
  const s = wayfarer(points, build), g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; const p = g.player; p.x = 12; p.y = 16;
  const c: any = createCombatant(ERRATA_KIND, 18, 12, true, []); c.id = 'world-beast:errata:0'; tuneWorldBeast(c, s, ERRATA_ID, characterStats(s)); regionalScale(c, regionalThreat(g.rx, g.ry));
  const r = beastThreatReference(statPointTotal(s)); c.maxHp = c.hp = Math.round(c.maxHp * r.hit / r.strike); c.aggro = true; g.enemies.push(c);
  let now = 1000, t = 0, taken = 0; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g), blow = {}, plain = {};
  g.packHurt = (src, a, o, n) => { const before = p.hp, marked = !!src?.errMarked, res = ph(src, a, o, n), lost = Math.max(0, before - p.hp); if (lost > 0) { taken += lost; const B = marked ? blow : plain; B[o?.source] = Math.max(B[o?.source] || 0, lost / maxHp); blow[o?.source] = Math.max(blow[o?.source] || 0, lost / maxHp); } return res; };
  for (; t < max && !c.dead && c.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0;
    const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1;
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); }
  return { t, dead: c.dead || c.hp <= 0, dps: taken / t / maxHp, blow, plain, paid: !!s.echoes.owned[ERRATA_ID] };
}
for (const [points, ring, stage] of [[20, 12, 'early'], [110, 60, 'mid'], [460, 150, 'late'], [900, 190, 'endgame']] as any) {
  test(`power, ${stage} (statPoints ${points}, ring ${ring}): a strong build fells it in 20 to 60 s, the average a little slower, at least the Bailiffs' fight and under the Stalker's; two or three of its big hits fell a build, never one (Marked included)`, { timeout: 300000 }, () => {
    const S = duel(points, ring, STRONG), A = duel(points, ring, AVERAGE), B = BAILIFFS[points];
    console.log(`  errata ${stage} ${points}/${ring}: strong ${S.t.toFixed(1)} s, average ${A.t.toFixed(1)} s (the Bailiffs ${B} s, the Stalker ${STALKER[points]} s); taken ${(A.dps * 100).toFixed(1)}%/s; ${Object.entries(A.blow).map(([k, v]: any) => `${k} ${(v * 100).toFixed(0)}%`).join(', ')}`);
    assert.ok(S.dead && A.dead && S.paid, 'it falls and pays');
    assert.ok(S.t >= 20 && S.t <= 60, `strong: ${S.t.toFixed(1)} s`); assert.ok(A.t >= S.t && A.t <= 80, `average: ${A.t.toFixed(1)} s`);
    assert.ok(A.t >= B * .85 && A.t <= B * 2.5 && A.t < STALKER[points], `average ${A.t.toFixed(1)} s against the Bailiffs' ${B} s`);
    const heavy = Math.max(A.blow.errWall || 0, A.blow.errHand || 0); assert.ok(heavy >= .33 && heavy < 1, `its heaviest blow ${(heavy * 100).toFixed(0)}% of the average build`);
    if (A.plain.errInk) assert.ok(A.plain.errInk < .25, 'the ink chips'); if (A.plain.errBlades) assert.ok(A.plain.errBlades < A.plain.errWall || !A.plain.errWall, 'the Blades are lighter than the Wall');
  });
}
