// The Unfolder (Tim, 2026-12-26): its data and pool row (unfolder.ts, world-beasts.ts), its runtime (unfolder-moves.ts), its hooks
// (unfolder-hooks.ts), its Echo Fold and first-kill Net Fragment, and its art in both views (unfolder-rig.ts, unfolder-render.ts,
// close-view-beast-unfolder.ts). Headless fights in the pack arena (tests/pachy-harness.ts); the claim, power, bounce, rewards and
// resume in the Game; a stand-and-swing duel against early, mid, late and endgame builds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { UNFOLDER, UNFOLDER_ATTACKS, UNFOLDER_MOVES, UNFOLDER_PROFILE, UNFOLDER_CAPS, UNFOLDER_POOL, UNFOLDER_SPOILS, UNFOLDER_KIND, UNFOLDER_ID, UNFOLDER_APERTURE, FOLD, FOLD_ECHO, FOLD_ECHO_ID, isUnfolder } from '../src/unfolder.ts';
import { unfolderPools, unfolderRunOf, resetUnfolderRuntime, unfolderDmg, unfolderClosed, inCross, inSquare, unfolderPoseDefaults } from '../src/unfolder-moves.ts';
import { unfolderBounce, unfolderTick, unfolderRiftStep, unfolderSlain, unfolderEngaged, foldState } from '../src/unfolder-hooks.ts';
import { createUnfolderPose, unfolderPose } from '../src/unfolder-rig.ts';
import { drawUnfolder, drawUnfolderGround, drawFoldFaces, UNFOLDER_DANGER } from '../src/unfolder-render.ts';
import { unfolderMesh, createUnfolderTrack, sampleUnfolder, UNFOLDER_BONES, UNFOLDER_CV } from '../src/close-view-beast-unfolder.ts';
import { CLOSE_VIEW_BEASTS, closeViewSectionBeast } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, DANGER } from '../src/monster-pack.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, BEAST_HOMES, PLACEMENT, PASSING, POOL, POOL_LATE, POOL_FRESH, POOL_FRESH_IDS, ensureWorldBeasts, poolEligible, poolClaim, poolTotal, poolRoll, poolPickRoll, poolLateRoll, poolWeight, poolFreshRoll, beastClaimChance, tuneWorldBeast, worldBeastFor, POOL_JOIN, NEW_BEAST_KIN } from '../src/world-beasts.ts';
import { WAYMARK_GUIDES } from '../src/waymark-guides.ts';
import { ECHOES, echoDrop, grantSlainEchoes } from '../src/echoes.ts';
import { vulnScale } from '../src/hit-cast-passives.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { BOSS_THEMES } from '../src/soundtrack-director.ts';
import { SONGS, LINER_NOTES, validateSong } from '../src/soundtrack-songs.ts';

const F = UNFOLDER.face, H = F / 2;
const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Unfolder'); }; try { return fn(); } finally { Math.random = r; } };
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 16, y: 18 }, dodge: o.dodge }); w.width = 32; return w; }
function unfIn(w, o: any = {}) { const e: any = beast(w, UNFOLDER_KIND, { id: o.id || 'U', x: o.x ?? 16, y: o.y ?? 13, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); if (o.moves) e.packAttacks = o.moves; return e; }
const by = (w, id) => w.hurts.filter((h) => h.source === id);
// One move alone: it knows only that move. `each(w, e, t)` runs every frame.
function fire(id, o: any = {}) {
  const w = world(o), e = unfIn(w, { moves: [id], hp: o.hp }); let marked = false, markedFirst = null;
  run(w, o.seconds || 9, (t) => { const F2 = e.unfFx; if (F2 && (F2.marks.some((q) => q.on) || F2.lines.some((q) => q.on))) marked = true; if (w.hurts.length && markedFirst === null) markedFirst = marked; o.each?.(w, e, t); });
  return { w, e, markedFirst };
}

// ------------------------------------------------------------------------------------------------ the catalogue and the pool row
test('the catalogue: last world-beast row at chance 0, ring 10+, Aperture 8, home the Lumen Wilds, never passing or called by a lair; a unique pack entry', () => {
  assert.equal(WORLD_BEAST_IDS.filter((id) => !NEW_BEAST_KIN.includes(id) /* the new kin of POOL version 5 (2026-12-29) join after */ && id !== 'rendhorn' /* the Rendhorn (2026-12-31): listed after them, never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).at(-7), UNFOLDER_ID, 'listed last but the Wandering Belfry (2026-12-27) and the five world bosses of POOL version 4 (2026-12-28), which joined after it'); assert.equal(WORLD_BEAST_IDS.filter((id) => !NEW_BEAST_KIN.includes(id) /* the new kin of POOL version 5 (2026-12-29) join after */ && id !== 'rendhorn' /* the Rendhorn (2026-12-31): listed after them, never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).at(-6), 'belfry'); assert.deepEqual(WORLD_BEAST_IDS.filter((id) => !NEW_BEAST_KIN.includes(id) /* the new kin of POOL version 5 (2026-12-29) join after */ && id !== 'rendhorn' /* the Rendhorn (2026-12-31): listed after them, never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).slice(-5), ['gnomon', 'lodestarKeel', 'errata', 'stormwheel', 'sidelong']); const B = WORLD_BEASTS.unfolder; assert.equal(B, UNFOLDER_PROFILE);
  assert.equal(B.chance, 0); assert.equal(B.minDepth, 10); assert.equal(B.home, 'lumen'); assert.equal(B.kind, UNFOLDER_KIND); assert.equal(B.retreatMoves, 'through');
  assert.equal(BEAST_APERTURE.unfolder, UNFOLDER_APERTURE); assert.equal(UNFOLDER_APERTURE, 8);
  assert.ok(PASSING.not.includes('unfolder') && PLACEMENT.bigBeasts.includes('unfolder') && WAYMARK_GUIDES.lairSkip.includes('unfolder'));
  assert.ok(BEAST_HOMES.lumen && BEAST_HOMES.lumen.section({ lumen: true }) && !BEAST_HOMES.lumen.section({ lumen: false }) && BEAST_HOMES.lumen.tile({ kind: 'alienMoss' }) && !BEAST_HOMES.lumen.tile({ kind: 'grass' }));
  const P = MONSTER_PACK.unfolder; assert.ok(P.prototypeOnly && P.unique && P.noEcho); assert.deepEqual(P.attacks, UNFOLDER_MOVES);
  assert.equal(Object.keys(MONSTER_PACK).at(-1), 'pachy', 'the roster\'s last kind is unchanged');
  assert.equal(UNFOLDER_MOVES.length, 5); for (const id of UNFOLDER_MOVES) { const A = ATTACK_MODULES[id]; assert.ok(A && A.windup > 0 && A.cooldown > 0 && A.name && A.text && A.damage > 0, id); }
  assert.ok(Object.isFrozen(UNFOLDER) && Object.isFrozen(UNFOLDER_ATTACKS) && Object.isFrozen(UNFOLDER_CAPS), 'one frozen data table');
  // the catalogue's numbers: windups, the big hits and the chip
  assert.equal(UNFOLDER_ATTACKS.unfStamp.windup, 1); assert.equal(UNFOLDER_ATTACKS.unfStrip.windup, .8); assert.equal(UNFOLDER_ATTACKS.unfStrip.active, .9); assert.equal(UNFOLDER_ATTACKS.unfRoll.windup, .7); assert.equal(UNFOLDER_ATTACKS.unfRoll.active, 1.1);
  assert.equal(UNFOLDER_ATTACKS.unfCrown.windup, .9); assert.equal(UNFOLDER_ATTACKS.unfTheorem.windup, 1.2); assert.equal(UNFOLDER.crown.close, 1.6); assert.equal(UNFOLDER.crown.break, .04); assert.equal(UNFOLDER.roll.tumbles, 4);
  assert.deepEqual([UNFOLDER_ATTACKS.unfStamp.damage, UNFOLDER_ATTACKS.unfStrip.damage, UNFOLDER_ATTACKS.unfRoll.damage, UNFOLDER_ATTACKS.unfCrown.damage, UNFOLDER_ATTACKS.unfTheorem.damage], [1.6, 1, .8, 1.45, .35]);
  assert.equal(UNFOLDER.taken.open, 2.5); assert.equal(UNFOLDER.taken.closed, 0); assert.equal(UNFOLDER.hyper.at, .5); assert.equal(UNFOLDER.face, 3.15); assert.equal(UNFOLDER.radius, 1.44); assert.equal(UNFOLDER.crown.half, 1.575); assert.equal(UNFOLDER.theorem.size, 8.1); assert.equal(UNFOLDER.hover, 2); // Tim, 2026-12-28: the cube 10% smaller (face, radius, cage and grid x0.9 of 3.5, 1.6, 1.75, 9)
  assert.equal(UNFOLDER_CAPS.lines, 18); assert.equal(UNFOLDER_CAPS.walls, 4); assert.equal(BOSS_THEMES.unfolder, 'foldedSquare', 'its own theme'); assert.deepEqual(validateSong(SONGS.foldedSquare), []); assert.equal(LINER_NOTES.find((n) => n.id === 'foldedSquare')?.beast, 'The Unfolder');
  assert.equal(UNFOLDER_DANGER.fill, DANGER.fill); assert.equal(UNFOLDER_DANGER.edge, DANGER.edge);
  const words = JSON.stringify([UNFOLDER_PROFILE, UNFOLDER_ATTACKS, P.lore, FOLD_ECHO]); assert.ok(!/random/i.test(words));
});

// ------------------------------------------------------------------------------------------------ the moves
const STAND = { unfStamp: { x: 16, y: 18 }, unfStrip: { x: 16, y: 17 }, unfRoll: { x: 16, y: 20.5 }, unfCrown: { x: 16, y: 15.5 }, unfTheorem: { x: 16, y: 18 } };
test('every move is marked before it lands, lands on a Wayfarer who stays, and misses one who rolls', () => noRandom(() => {
  for (const id of UNFOLDER_MOVES) {
    const r = fire(id, { player: STAND[id] }); assert.ok(by(r.w, id).length > 0, `${id} landed`); assert.equal(r.markedFirst, true, `${id}: marked before it landed`);
    const d = fire(id, { player: STAND[id], dodge: () => true }); assert.equal(d.w.hurts.length, 0, `${id}: a roll takes nothing`);
  }
}));
test('Net Stamp: it flies over her and slams a cross: 1.6 inside it, nothing in the gaps between its arms; tracked, then committed', () => {
  // the hit test itself: the hub, the column (one ahead, two behind), the arms; the four corner gaps are safe
  for (const [u, v, inside] of [[0, 0, true], [F, 0, true], [2 * F, 0, true], [-F, 0, true], [0, F, true], [0, -F, true], [F, F, false], [-F, F, false], [F, -F, false], [-F, -F, false], [2 * F, F, false], [3 * F, 0, false]])
    assert.equal(inCross(10 + u, 10 + v, 10, 10, 0, .15), inside, `${u},${v}`);
  const r = fire('unfStamp', { player: { x: 16, y: 18 } }); const h = by(r.w, 'unfStamp'); assert.ok(h.length >= 1); assert.equal(h[0].amount, Math.ceil(100 * 1.6), 'the stamp is 1.6 of its blow');
  // she walks into a gap as it commits: nothing lands
  let lockedAt = null; const g = fire('unfStamp', { player: { x: 16, y: 18 }, seconds: 3, each: (w, e) => { const R = e.unfRun; if (R.move === 'unfStamp' && R.phase === 'windup' && e.unfK > UNFOLDER.stamp.track + .02 && !lockedAt) { const q = e.unfFx.marks.find((m) => m.on && m.kind === 'cross'); lockedAt = q; } if (lockedAt) { const c = Math.cos(lockedAt.a), s = Math.sin(lockedAt.a); w.player.x = lockedAt.x + (c - s) * F; w.player.y = lockedAt.y + (s + c) * F; } } });
  assert.ok(lockedAt, 'it committed'); assert.equal(by(g.w, 'unfStamp').length, 0, 'the gap is safe');
});
test('Strip Sweep: a six-face clock hand swept through the marked arc; only its tip can be jumped; behind the hand is safe', () => {
  const near = fire('unfStrip', { player: { x: 16, y: 16 } }); const n = by(near.w, 'unfStrip'); assert.ok(n.length >= 1); assert.equal(n[0].jumpable, false, 'near its core: no jump');
  let placed = false; const far = fire('unfStrip', { player: { x: 16, y: 16 }, each: (w, e) => { const R = e.unfRun; if (R.move === 'unfStrip' && R.phase === 'windup' && !placed) { placed = true; const d = Math.hypot(w.player.x - e.x, w.player.y - e.y) || 1, k = (UNFOLDER.strip.tipFrom * F + 1) / d; w.player.x = e.x + (w.player.x - e.x) * k; w.player.y = e.y + (w.player.y - e.y) * k; } } }); // at the tip, along the bearing it swings toward
  const f2 = by(far.w, 'unfStrip'); assert.ok(f2.length >= 1 && f2[0].jumpable, 'at the tip it is jumpable');
  const arc = []; const one = fire('unfStrip', { player: { x: 16, y: 16 }, seconds: 2, each: (w, e) => { const q = e.unfFx.marks.find((m) => m.on && m.kind === 'arc'); if (q) arc.push(q); } });
  assert.ok(arc.length && Math.abs(arc[0].span * 2 - UNFOLDER.strip.sweep) < 1e-9 && arc[0].r === UNFOLDER.strip.faces * F, 'its arc and length are marked'); // a beast tell's sector: half-angle `span` (beast-tells.ts, 2026-12-31) void one;
});
test('Edge Roll: shut tight (sealed, untargetable), it tumbles four times down a marked lane, each landing 0.8 where it lands', () => {
  let open = 0, during = 0, squares = 0; const r = fire('unfRoll', { player: { x: 16, y: 13 + F * 2 }, each: (w, e) => { if (e.unfRun.move === 'unfRoll' && e.unfRun.phase === 'active') { during++; if (!e.untargetable) open++; } squares = Math.max(squares, e.unfFx.marks.filter((q) => q.on && q.kind === 'square').length); } });
  assert.ok(during > 0 && open === 0, 'sealed through every tumble'); assert.equal(squares, UNFOLDER.roll.tumbles, 'four footprints marked');
  const h = by(r.w, 'unfRoll'); assert.ok(h.length >= 1 && h[0].amount === Math.ceil(100 * .8));
  const off = fire('unfRoll', { player: { x: 16, y: 13 + F * 2 }, each: (w, e) => { if (e.unfRun.move === 'unfRoll' && e.unfRun.phase === 'active') { w.player.x = 16 + F * 1.2; } } }); assert.equal(by(off.w, 'unfRoll').length, 0, 'off the lane: nothing');
  assert.ok(inSquare(1, 1, 1, 1, .3, H) && !inSquare(1 + H + .5, 1, 1, 1, 0, H));
});
test('Crown: four walls (at most four blockers) land round her; she is held inside; it folds for 1.45 unless she breaks a face (4% of its health) or stood outside', () => {
  const hold = (w, e) => { const g = { enemies: w.enemies, player: w.player }; w.player.x += .3; w.player.y -= .2; unfolderTick(g, w.dt, w.now); }; // she pushes north-east against the walls
  let walls = 0, maxOff = 0; const r = fire('unfCrown', { player: { x: 16, y: 15.5 }, seconds: 5, each: (w, e) => { walls = Math.max(walls, e.unfFx.walls.filter((q) => q.on).length); if (e.unfRun.d.caged && e.unfFx.walls.some((q) => q.on)) { hold(w, e); maxOff = Math.max(maxOff, Math.abs(w.player.x - e.unfRun.d.tx), Math.abs(w.player.y - e.unfRun.d.ty)); } } });
  assert.equal(walls, UNFOLDER_CAPS.walls, 'four walls'); assert.ok(maxOff <= UNFOLDER.crown.half, `held inside (${maxOff.toFixed(2)})`);
  const h = by(r.w, 'unfCrown'); assert.equal(h.length, 1); assert.equal(h[0].amount, Math.ceil(100 * 1.45)); assert.ok(r.w.said.includes(UNFOLDER.text.caged));
  // a face broken: 4% of its health dealt while the cage stands
  const b = fire('unfCrown', { player: { x: 16, y: 15.5 }, seconds: 5, hp: 10000, each: (w, e) => { if (e.unfRun.d.caged && e.unfFx.walls.some((q) => q.on) && !e.unfRun.d.broken) e.hp -= 10000 * .041; } });
  assert.equal(by(b.w, 'unfCrown').length, 0, 'broken: it never closes'); assert.ok(b.w.said.includes(UNFOLDER.text.broken));
  // she steps out before it lands
  const o = fire('unfCrown', { player: { x: 16, y: 15.5 }, seconds: 5, each: (w, e) => { if (e.unfRun.move === 'unfCrown' && e.unfRun.phase === 'windup' && e.unfK > UNFOLDER.crown.track + .05) w.player.x = e.unfRun.d.tx + UNFOLDER.crown.half + 1.2; } });
  assert.equal(by(o.w, 'unfCrown').length, 0, 'out before it landed: nothing');
});
test('Theorem: a grid of at most 18 thin lines over 9x9 tiles round her, each arming in turn after its glow; 0.35 a line', () => {
  let peak = 0, ats = null; const r = fire('unfTheorem', { player: { x: 16, y: 18 }, seconds: 8, each: (w, e) => { const live = e.unfFx.lines.filter((q) => q.on); peak = Math.max(peak, live.length); if (live.length === 18 && !ats) ats = live.map((q) => q.at); } });
  assert.ok(peak <= UNFOLDER_CAPS.lines && peak === 18); assert.equal(new Set(ats.map((a) => a.toFixed(3))).size, 18, 'one at a time'); assert.ok(Math.max(...ats) - Math.min(...ats) >= 17 * UNFOLDER.theorem.stagger - 1e-9);
  const L = r.e.unfFx.lines; assert.ok(by(r.w, 'unfTheorem').every((h) => h.amount === Math.ceil(100 * .35))); assert.ok(by(r.w, 'unfTheorem').length >= 1 && by(r.w, 'unfTheorem').length <= 2, 'standing still, one line each way at most'); void L;
});

// ------------------------------------------------------------------------------------------------ the shell, the Hypercube, bounds
test('invulnerable while closed (sealed: untargetable, every blow scaled to nothing); every attack opens it and the core takes x2.5', () => {
  const w = world(), e = unfIn(w); run(w, .1); assert.equal(e.untargetable, true); assert.equal(e.foldTaken, 0); assert.equal(vulnScale(e, 0), 0); assert.ok(unfolderClosed(e));
  for (const id of UNFOLDER_MOVES.filter((m) => m !== 'unfRoll')) { let opened = false; fire(id, { player: STAND[id], seconds: 4, each: (w2, q) => { if (q.unfRun.move === id && !q.untargetable) opened = true; } }); assert.ok(opened, `${id} opens it`); }
  let after = false; fire('unfRoll', { player: STAND.unfRoll, each: (w2, q) => { if (q.unfRun.move === 'unfRoll' && q.unfRun.phase === 'recover' && !q.untargetable) after = true; } }); assert.ok(after, 'the Edge Roll opens it as it recovers');
  const o = unfIn(world(), { id: 'O' }); Object.assign(o, { unfOpen: 1, unfClosed: false, untargetable: false, foldTaken: UNFOLDER.taken.open }); assert.equal(vulnScale(o, 0), 2.5);
});
test('in the game: a melee blow into the shut cube rings off and staggers her; it takes nothing; open, her blows take x2.5', () => {
  const { g, s, e } = claimGame('UNF-BOUNCE'); assert.ok(e); const p = g.player; s.maxHp = p.hp = 1e7; e.aggro = true;
  let now = 1000; const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
  for (let i = 0; i < 5; i++) { now += 33; g.update(1 / 30, idle, now); }
  Object.assign(e, { x: p.x + 1.2, y: p.y, unfOpen: 0 }); unfolderRunOf(e).gap = 99; g.update(1 / 30, idle, now += 33); assert.ok(e.untargetable && e.unfClosed);
  const hp = e.hp; s.lastAim = { x: 1, y: 0 }; assert.equal(unfolderBounce(g, now), true, 'it rang off'); assert.ok(p.stunnedUntil > now, 'she is staggered'); assert.equal(unfolderBounce(g, now + 10), false, 'once a beat');
  for (let i = 0; i < 20; i++) { now += 33; g.update(1 / 30, { ...idle, consume: (k) => k === 'attack' && i % 5 === 0 }, now); p.hp = 1e7; Object.assign(e, { x: p.x + 1.2, y: p.y }); }
  assert.equal(e.hp, hp, 'shut, it takes nothing');
  // open: the same swing is 2.5 times the hit it is on an ordinary foe (game.ts's melee path reads foldTaken)
  Object.assign(e, { unfOpen: 1, unfClosed: false, untargetable: false, foldTaken: UNFOLDER.taken.open }); assert.equal(vulnScale(e, now), 2.5);
});
test('the Hypercube at half health: an inner cube, paired stamps (a second cross turned 45 degrees), a second Edge Roll lane; read from its health after a reload', () => {
  const r = fire('unfStamp', { player: { x: 16, y: 18 }, hp: 1000, each: (w, e) => { if (w.now < 100) e.hp = 400; } });
  assert.ok(r.e.unfRun.hyper && r.w.said.length >= 0); const s2 = by(r.w, 'unfStamp'); assert.ok(s2.length >= 2, `paired: ${s2.length}`);
  assert.ok(Math.abs(s2[1].t - s2[0].t - UNFOLDER.hyper.pairDelay * 1000) < 60, 'the second lands after its delay');
  let crosses = 0, turns = new Set(); fire('unfStamp', { player: { x: 16, y: 18 }, hp: 1000, seconds: 3, each: (w, e) => { if (w.now < 100) e.hp = 400; const live = e.unfFx.marks.filter((q) => q.on && q.kind === 'cross'); crosses = Math.max(crosses, live.length); if (live.length === 2) turns.add(Math.round((live[1].a - live[0].a) * 1000)); } });
  assert.equal(crosses, 2); assert.ok(turns.has(Math.round(Math.PI / 4 * 1000)), 'turned 45 degrees');
  let lanes = 0; fire('unfRoll', { player: STAND.unfRoll, hp: 1000, each: (w, e) => { if (w.now < 100) e.hp = 400; lanes = Math.max(lanes, e.unfFx.marks.filter((q) => q.on && q.kind === 'square' && q.inner).length); } }); assert.ok(lanes >= 1, 'the inner cube rolls a lane of its own');
  const w = world(), e = unfIn(w, { hp: 1000 }); e.hp = 450; run(w, .2); assert.ok(e.unfRun.hyper); delete e.unfRun; resetUnfolderRuntime(e); run(w, .2); assert.ok(e.unfRun.hyper, 'the same phase after a reload'); assert.ok(e.unfHyper > 0);
});
test('deterministic (no Math.random), bounded pools that never grow, one actor, a varied fight', () => {
  const one = () => noRandom(() => { const w = world(), e = unfIn(w, { hp: 1e6 }); const log = []; const peaks = { marks: 0, lines: 0, walls: 0, bursts: 0 };
    run(w, 70, (t) => { w.player.x = 16 + Math.sin(t * .6) * 5; w.player.y = 18 + Math.cos(t * .4) * 4; if (t > 30 && t < 30.05) e.hp = 4e5; const R = e.unfRun; if (R.move && log.at(-1) !== `${R.move}${R.seq}`) log.push(`${R.move}${R.seq}`);
      for (const k of Object.keys(peaks)) peaks[k] = Math.max(peaks[k], e.unfFx[k].filter((q) => q.on).length); });
    return { log, peaks, n: w.enemies.length, sizes: Object.keys(peaks).map((k) => e.unfFx[k].length) }; });
  const a = one(), b = one(); assert.deepEqual(a.log, b.log, 'the same fight'); assert.ok(new Set(a.log.map((x) => x.replace(/\d+$/, ''))).size >= 5, a.log.join());
  assert.deepEqual(a.sizes, [UNFOLDER_CAPS.marks, UNFOLDER_CAPS.lines, UNFOLDER_CAPS.walls, UNFOLDER_CAPS.bursts], 'pools made once at their caps');
  assert.ok(a.peaks.lines <= 18 && a.peaks.walls <= 4); assert.equal(a.n, 1, 'one actor (the Hypercube draws its inner cube; it has no body of its own)');
});
test('exact resume: a reload resumes no move; it closes and drifts; its marks, lines and walls go', () => {
  const w = world(), e = unfIn(w, { moves: ['unfCrown'] }); w.player.x = 16; w.player.y = 15.5; run(w, 4); const R = unfolderRunOf(e);
  resetUnfolderRuntime(e); assert.equal(R.move, null); assert.equal(e.unfShape, 'cube'); assert.equal(e.unfOpen, 0); assert.ok(e.untargetable);
  for (const k of ['marks', 'lines', 'walls']) assert.equal(e.unfFx[k].filter((q) => q.on).length, 0, k);
  const back = JSON.parse(JSON.stringify(e)); resetUnfolderRuntime(back); assert.equal(back.unfRun.move, null, 'from a saved copy too');
});

// ------------------------------------------------------------------------------------------------ the pool: old rolls unchanged
// The pool's pick as it was before the Unfolder joined (world-beasts.ts poolClaim at 901da6b8c, verbatim but for the ids it reads).
function oldPoolClaim(save, rx, ry, free, ground = () => true) {
  const ids = WORLD_BEAST_IDS.filter((id) => id !== UNFOLDER_ID && id !== 'belfry' /* joined after (2026-12-27): another fresh-ground member */ && !POOL_JOIN[id] /* the world bosses joined after (2026-12-28), at POOL version 4 */ && poolEligible(save, id, rx, ry)), r = poolRoll(save, rx, ry);
  if (!ids.length || r >= poolTotal(save, ids, free, rx, ry)) return null;
  const here = ids.filter(ground); if (!here.length || r >= poolTotal(save, here, free, rx, ry)) return null;
  const open = here.filter(free), base = open.filter((id) => !POOL_LATE.includes(id)); let sum = 0; for (const id of base) sum += poolWeight(id, rx, ry);
  let pick = null; if (sum > 0) { let k = poolPickRoll(save, rx, ry) * sum; for (const id of base) { k -= poolWeight(id, rx, ry); if (k < 0) { pick = id; break; } } pick ||= base[base.length - 1]; }
  for (const id of POOL_LATE) { if (!open.includes(id)) continue; const w = poolWeight(id, rx, ry); sum += w; if (poolLateRoll(save, id, rx, ry) * sum < w) pick = id; }
  return pick;
}
test('the pool at version 2 (pinned; version 3 roams: tests/boss-roam.test.ts): every section a journey has entered rolls exactly as before; on ground never entered it takes about its share, and every other section goes to the beast it went to before', () => {
  assert.deepEqual(POOL_FRESH_IDS, ['unfolder', 'belfry']); /* the Wandering Belfry joined second (2026-12-27) */ assert.equal(POOL_FRESH.unfolder, UNFOLDER_POOL); assert.equal(POOL.version, 6 /* POOL version 6: the Elderthorn (2027-01-01) */ /* POOL version 5: the new kin (2026-12-29); the world bosses joined at 4 */ /* the world bosses (2026-12-28; tests/world-bosses-pool.test.ts) */, 'the roam (2026-12-27; tests/boss-roam.test.ts): this test pins version 2, the fresh-ground rule');
  const s: any = freshSave(); s.seed = 'UNF-POOL'; ensureWorldBeasts(s); s.perception.aperture = 39652; const free = () => true;
  let explored = 0, claims = 0, mine = 0, changed = 0;
  for (let rx = 10; rx < 90; rx++) for (let ry = 0; ry < 50; ry++) {
    const before = oldPoolClaim(s, rx, ry, free), was = poolClaim(s, rx, ry, free, () => true, 2, false), fresh = poolClaim(s, rx, ry, free, () => true, 2, true);
    assert.equal(was, before, `explored ${rx},${ry}`); explored++;
    if (before) claims++; if (fresh === UNFOLDER_ID) { mine++; assert.ok(before, 'it only takes a section some beast would claim'); } else if (fresh !== before && fresh !== 'belfry' /* the other fresh-ground member (tests/belfry.test.ts) */) changed++;
  }
  assert.equal(changed, 0, 'never a different older beast'); const n = WORLD_BEAST_IDS.filter((id) => poolEligible(s, id, 40, 10)).length;
  assert.ok(mine > 0 && mine / claims < 2.5 / (n - 1) && mine / claims > .25 / (n - 1), `${mine} of ${claims} claims (${n} eligible)`);
  assert.equal(beastClaimChance(UNFOLDER_ID, 40, 5), 0, 'it adds nothing to the total');
  assert.ok(!poolEligible(s, UNFOLDER_ID, 5, 3), 'inside ring 10: never'); const low: any = freshSave(); low.perception.aperture = 0; assert.ok(!poolEligible(low, UNFOLDER_ID, 40, 4), 'before its tier: never');
  assert.ok(Math.abs(poolFreshRoll(s, UNFOLDER_ID, 3, 4) - poolFreshRoll(s, UNFOLDER_ID, 3, 4)) === 0, 'its roll is hashed');
});
test('in the game (POOL version 3, the roam, 2026-12-27): an explored section can be claimed by it as a first entry can, the same roll either way', () => {
  let seen = null, seenExplored = null; const s: any = freshSave(); s.seed = 'UNF-ENTRY'; ensureWorldBeasts(s); s.perception.aperture = 39652; s.explored = {};
  const map = { tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false })), objects: [] };
  for (let rx = 12; rx < 800 && !(seen && seenExplored); rx++) { const key = `${rx},7` /* to 800 (was 200): since POOL version 4 (2026-12-28) the world bosses take some of its sections */, a = JSON.parse(JSON.stringify(s)), b = JSON.parse(JSON.stringify(s)); b.explored[key] = true; a.beastGap = b.beastGap = { fresh: 99 };
    const fa = worldBeastFor(a, map, rx, 7), fb = worldBeastFor(b, map, rx, 7); assert.equal(fb?.worldBeast, fa?.worldBeast, `explored ${key} rolls as a first entry`); if (fa?.worldBeast === UNFOLDER_ID) seen = key; if (fb?.worldBeast === UNFOLDER_ID) seenExplored = key; }
  assert.ok(seen, 'met on a first entry'); assert.ok(seenExplored, 'met on explored ground'); assert.equal(s.beastRotation.v, POOL.version);
});

// ------------------------------------------------------------------------------------------------ the Game: claim, rewards, the save
function claimGame(seed, rx = 14) {
  for (let ry = 4; ry < 40; ry++) { const s: any = freshSave(); s.seed = seed; s.perception.aperture = 39652; const g: any = new Game(s, 0);
    for (const id of WORLD_BEAST_IDS) { s.worldBeasts[id].cooldown = 1e9; s.worldBeasts[id].active = null; } s.worldBeasts.unfolder.cooldown = 0; s.worldBeasts.unfolder.active = { rx, ry, tries: 0 };
    g.rx = rx; g.ry = ry; g.loadArea('overworld', false); const e = g.enemies.find((q) => isUnfolder(q)); if (e && !g.map.settlement) return { g, s, e }; }
  return { g: null, s: null, e: null };
}
test('in the game: tuned as a world boss (its row\'s vitals), its arrival told; it fights and the soundtrack can tell', () => {
  const { g, s, e } = claimGame('UNF-CLAIM'); assert.ok(e); assert.equal(e.worldBeast, UNFOLDER_ID); assert.ok(e.boss);
  const c: any = tuneWorldBeast(createCombatant(UNFOLDER_KIND, 0, 0, true, []), s, UNFOLDER_ID, characterStats(s)); assert.ok(Math.abs(e.maxHp - c.maxHp) <= Math.max(2, c.maxHp * .001) || e.maxHp >= c.maxHp, `${e.maxHp} against ${c.maxHp}`);
  assert.ok(String(g.message).includes('The Unfolder is here')); e.aggro = true; const E = unfolderEngaged(g); assert.ok(E.engaged && E.unfolder === e);
});
test('its first fall teaches Fold (certain, two notches) and pays one Net Fragment; never twice; caught up on load', () => {
  const { g, s, e } = claimGame('UNF-PAY'); const marks = Number(s.currency) || 0; e.hp = 0; e.dead = true; g.defeatEnemy(e);
  assert.ok(s.echoes.owned[FOLD_ECHO_ID], 'Fold'); assert.equal(ECHOES[FOLD_ECHO_ID].name, 'Fold'); assert.equal(ECHOES[FOLD_ECHO_ID].cost, 2);
  assert.equal(s.materials[UNFOLDER_SPOILS.material], 1, 'a Net Fragment'); assert.ok(s.currency > marks, 'the bounty'); assert.equal(s.worldBeasts.unfolder.slain, 1); assert.equal(s.worldBeasts.unfolder.spoils, true);
  assert.equal(unfolderSlain(g, e, true), null, 'once a kill'); assert.equal(echoDrop(s, e, true, 1, true), null, 'the Echo once');
  const e2: any = createCombatant(UNFOLDER_KIND, 5, 5, true, []); Object.assign(e2, { id: 'world-beast:unfolder:2', worldBeast: UNFOLDER_ID, hp: 0, dead: true }); g.enemies.push(e2); g.defeatEnemy(e2); assert.equal(s.materials.netFragment, 1 + 1, 'the second kill pays not the first kill\'s fragment again, only the one every later kill leaves (boss-skins.ts BOSS_MATERIALS, 2026-12-27)');
  const c: any = freshSave(); c.worldBeasts = { unfolder: { slain: 1 } }; assert.ok(grantSlainEchoes(c).includes(FOLD_ECHO_ID), 'caught up on load');
});
test('Fold: a Rift Step leaves a stone face where it began that stamps 0.5 s later for 0.6 of her weapon\'s hit; bounded; nothing without it set', () => {
  const foe: any = { id: 'f', x: 4, y: 4, hp: 1000, maxHp: 1000 }, far: any = { id: 'g', x: 9, y: 4, hp: 1000, maxHp: 1000 }; let taken = 0;
  const game: any = { save: { echoes: { owned: { [FOLD_ECHO_ID]: true }, equipped: [FOLD_ECHO_ID] } }, map: {}, enemies: [foe, far], artPower: () => 100, glyphWorld: () => ({ damage(e, n) { e.hp -= n; taken += n; } }), defeatEnemy() {} };
  assert.ok(unfolderRiftStep(game, { x: 4, y: 4 }, { x: 7, y: 4 }, 0)); const S = foldState(game); assert.equal(S.faces.length, FOLD.pool);
  for (let t = 0; t < .45; t += 1 / 30) unfolderTick(game, 1 / 30, t * 1000); assert.equal(foe.hp, 1000, 'not before its delay');
  for (let t = 0; t < .2; t += 1 / 30) unfolderTick(game, 1 / 30, 500 + t * 1000); assert.equal(foe.hp, 1000 - Math.round(100 * FOLD.share), 'it stamps for 0.6 of her hit'); assert.equal(far.hp, 1000, 'only what stands on it');
  for (let i = 0; i < 6; i++) unfolderRiftStep(game, { x: i, y: 1 }, { x: i + 2, y: 1 }, 0); assert.equal(foldState(game).faces.filter((q) => q.on).length, FOLD.pool, 'at most three wait');
  const off: any = { save: { echoes: { owned: {}, equipped: [] } }, map: {}, enemies: [], artPower: () => 100 }; assert.equal(unfolderRiftStep(off, { x: 1, y: 1 }, { x: 2, y: 2 }, 0), false);
  assert.equal(FOLD_ECHO.cost, 2); assert.equal(FOLD.delay, .5); assert.equal(FOLD.share, .6);
});
test('the save: additive at schema 14 (its hunt is save.worldBeasts.unfolder, normalised in freshSave and migrateSave; the Net Fragment a material; unknown fields kept)', () => {
  const f: any = freshSave(); assert.deepEqual(Object.keys(f.worldBeasts.unfolder).sort(), ['active', 'cooldown', 'cycle', 'escaped', 'slain']);
  const m: any = migrateSave({ ...freshSave(), materials: { ...freshSave().materials, netFragment: 2 }, worldBeasts: { unfolder: { cycle: 2.7, slain: 1, spoils: true, keepMe: 'x', active: { rx: 30, ry: 4, tries: 1, wounds: .4 } } } });
  assert.equal(m.version, 14); assert.equal(m.worldBeasts.unfolder.cycle, 2); assert.equal(m.worldBeasts.unfolder.keepMe, 'x'); assert.equal(m.worldBeasts.unfolder.spoils, true); assert.equal(m.worldBeasts.unfolder.active.wounds, .4); assert.equal(m.materials.netFragment, 2);
  const back: any = deserializeSave(serializeSave(m)); assert.equal(back.worldBeasts.unfolder.slain, 1); assert.equal(back.materials.netFragment, 2);
  const old: any = migrateSave({ ...freshSave(), worldBeasts: { skyWhale: { slain: 1 } } }); assert.ok(old.worldBeasts.unfolder && old.worldBeasts.unfolder.active === null, 'an older save gains its record');
});

// ------------------------------------------------------------------------------------------------ the art
const mockCtx = () => { const n = () => {}; return new Proxy({ globalAlpha: 1, setLineDash: n }, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && /^(save|restore|beginPath|moveTo|lineTo|arc|ellipse|fill|stroke|closePath|fillRect|strokeRect|translate|rotate|scale|setLineDash)$/.test(k) ? n : o[k]), set: (o, k, v) => { o[k] = v; return true; } }); };
test('Standard View: draws every shape and move, the marks and the Theorem\'s lines, reduced motion, the Bestiary portrait and Fold\'s faces; the flat net lies on its mark', () => {
  const w = world(), e = unfIn(w, { hp: 1000 }); let shapes = new Set();
  let k = 0; run(w, 80, (t) => { w.player.x = 16 + Math.sin(t * .6) * 4; w.player.y = 18 + Math.cos(t * .4) * 3; if (t > 30 && t < 30.05) e.hp = 400; shapes.add(e.unfShape); if (k++ % 3) return; for (const pres of [{}, { reduceMotion: true }]) { assert.equal(drawUnfolder(mockCtx(), e, 48, w.now, 0, 0, pres), true); drawUnfolderGround(mockCtx(), e, 48, w.now, { quiet: !!pres.reduceMotion }); } });
  assert.ok(shapes.size >= 5, [...shapes].join());
  assert.equal(drawUnfolder(mockCtx(), { kind: UNFOLDER_KIND, x: 0, y: 0, hp: 1, maxHp: 1 }, 48, 0, 0, 0, { reduceMotion: true }), true, 'the portrait');
  drawFoldFaces(mockCtx(), [{ on: true, x: 1, y: 1, t: .2, struck: false, fade: 0 }], 48, 1000);
  // the cross, fully open, lies exactly on its own cells (the rig and the hit test agree)
  const P = createUnfolderPose(); unfolderPose({ x: 10, y: 10, unfShape: 'cross', unfOpen: 1, unfAlt: 0, unfAngle: .7, unfYaw: 3, unfTilt: .4 }, 0, P, 1);
  for (let i = 0; i < 6; i++) { const o = i * 12; assert.ok(Math.abs(P.f[o + 2]) < 1e-9, 'flat'); assert.ok(inCross(P.f[o] - .5, P.f[o + 1] - .5, 10, 10, .7, -.5), `face ${i} on the cross`); }
});
test('Close View: 6 face bones and a core (and the inner cube): at most 40 bones, its relief at full within 1800 triangles, 700 balanced, 400 low; the frame is reused', () => {
  assert.equal(UNFOLDER_BONES, 9, 'and its heart (2026-12-27)'); assert.ok(UNFOLDER_BONES <= BEAST_SLOT.maxBones);
  for (const tier of ['full', 'balanced', 'low']) { const m = unfolderMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier] && m.triangles <= UNFOLDER_CV.triangles[tier], `${tier}: ${m.triangles}`); }
  assert.ok(unfolderMesh('full').triangles >= 1200 && unfolderMesh('full').triangles <= 1800 && unfolderMesh('balanced').triangles <= 700 && unfolderMesh('low').triangles <= 400, 'its carved relief at full; the budget per tier');
  assert.ok(CLOSE_VIEW_BEASTS[UNFOLDER_KIND]); assert.ok(closeViewSectionBeast({ worldBeast: UNFOLDER_ID, hp: 1 }), 'in sight anywhere in its section');
  const w = world(), e = unfIn(w, { moves: ['unfStamp'] }); run(w, 2.2); const tr = createUnfolderTrack(), env = { now: 1000, x: e.x + .5, y: e.y + .75, z: 0, scale: 1, tier: 'full' };
  const f = sampleUnfolder(tr, e, env); assert.ok(f && f.mesh === unfolderMesh('full') && f.skin.length >= UNFOLDER_BONES * 12); assert.equal(sampleUnfolder(tr, e, env), f, 'the frame is reused');
});

// ------------------------------------------------------------------------------------------------ power: a stand-and-swing duel, early to endgame
// As tests/beast-endurance.test.ts duels a beast: a Wayfarer of `points` stat points (the reference's gear and Aperture), swinging her
// weapon alone, so the beast keeps the share a weapon brings of an average full build's health (beast health is set for a full build).
// She swings only while it is open (a player who has learned it), never dodges, and is healed each frame; we record its fall's time,
// the damage she took a second and its biggest blow (shares of her maximum health). STRONG: a damage build; AVERAGE: the reference's.
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
const STRONG = [.7, .3], AVERAGE = [.5, .25];
function wayfarer(points, [d, v]) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `UNF-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * d), V = Math.round(points * v), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function duel(points, ring, build, max = 240) {
  const s = wayfarer(points, build), g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; const p = g.player; p.x = 12; p.y = 16;
  const c: any = createCombatant(UNFOLDER_KIND, 18, 12, true, []); c.id = 'world-beast:unfolder:0'; tuneWorldBeast(c, s, UNFOLDER_ID, characterStats(s)); regionalScale(c, regionalThreat(g.rx, g.ry));
  const r = beastThreatReference(statPointTotal(s)); c.maxHp = c.hp = Math.round(c.maxHp * r.hit / r.strike); c.aggro = true; g.enemies.push(c);
  let now = 1000, t = 0, taken = 0, big = 0; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g), blow = {};
  g.packHurt = (src, a, o, n) => { const before = p.hp, res = ph(src, a, o, n), lost = Math.max(0, before - p.hp); if (lost > 0) { taken += lost; big = Math.max(big, lost); blow[o?.source] = Math.max(blow[o?.source] || 0, lost / maxHp); } return res; };
  for (; t < max && !c.dead && c.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0;
    const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1, swing = !c.untargetable;
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack' && swing, held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); }
  return { t, dead: c.dead || c.hp <= 0, dps: taken / t / maxHp, big: big / maxHp, blow };
}
for (const [points, ring, stage] of [[20, 12, 'early'], [110, 60, 'mid'], [460, 150, 'late'], [900, 190, 'endgame']]) {
  test(`power, ${stage} (statPoints ${points}, ring ${ring}): a strong build fells it in 20 to 60 s, the average a little slower; two or three of its big hits fell a build`, { timeout: 300000 }, () => {
    const S = duel(points, ring, STRONG), A = duel(points, ring, AVERAGE);
    console.log(`  unfolder ${stage} ${points}/${ring}: strong ${S.t.toFixed(1)} s, average ${A.t.toFixed(1)} s; taken ${(A.dps * 100).toFixed(1)}%/s; biggest blow ${(A.big * 100).toFixed(0)}% (${Object.entries(A.blow).map(([k, v]: any) => `${k} ${(v * 100).toFixed(0)}%`).join(', ')})`);
    assert.ok(S.dead && A.dead, 'it falls');
    assert.ok(S.t >= 20 && S.t <= 60, `strong: ${S.t.toFixed(1)} s`); assert.ok(A.t >= S.t && A.t <= 80, `average: ${A.t.toFixed(1)} s`);
    const heavy = Math.max(A.blow.unfStamp || 0, A.blow.unfCrown || 0); assert.ok(heavy >= .33 && heavy < 1, `its heaviest blow ${(heavy * 100).toFixed(0)}% of the average build (two or three fell it)`);
    if (A.blow.unfTheorem) assert.ok(A.blow.unfTheorem < .25, 'the Theorem chips');
  });
}
