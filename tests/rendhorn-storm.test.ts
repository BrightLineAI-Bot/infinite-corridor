// The Rendhorn's storm form (Tim, 2027-01-02: "rebuild it to the Unreal design"; rendhorn.ts REND_STORM, docs/unreal-empowered-rendhorn.md
// on the Unreal session's branch): the same creature in the Questing Beast's scales, three sword moves bringing down red and black
// lightning. Its rows copy the moves they replace; every bolt is marked for its real lead and lands within r + PAD; Skyfall single and
// triple, Storm Slash's rows and its one hit, Black Rain's volleys and its .45 / .12 shares; how it appears (by hash, near 20% and 1 in 3);
// the same-kind shift, the Shatterstar cases, the cap and one bounty; unlanded bolts dropped on a stagger, its fall, the shift, a flight
// home and a reload; the tell pool's cap of 20 and the red and black marks; the look (both views, reduced motion, the flash limits);
// determinism; the prototype's checks (the rain leaves a way out for a walker who reacts in .25 s; one dodge clears Storm Slash); a
// stand-and-swing duel at four stages; and the dormant tempered moves (built, striking when invoked directly, in no kit).
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { goldenSweep, GOLDEN } from './world-bosses-helpers.ts';
import { REND, REND_ID, REND_KIND, REND_ATTACKS, REND_MOVES, REND_WEIGHTS, REND_STORM, REND_STORM_FX, REND_STORM_ATTACKS, REND_STORM_MOVES, REND_STORM_WEIGHTS, REND_STORM_REPLACES,
  REND_TEMPERED_MOVES, REND_TEMPERED, REND_LORE, BEAST_SHIFT, beastShiftRollKey, beastShiftForms, beastShiftStorms, rendStormMeetKey, rendStormMeets, rendhornHunt, rendAttack } from '../src/rendhorn.ts';
import { rendhornRunOf, rendhornPools, resetRendhornRuntime, rendhornPoseDefaults, rendhornLive, stormRendhorn, startRendhornMove } from '../src/rendhorn-moves.ts';
import { beastShiftRolls, beastShiftStormKey, beastShiftToStorm, beastShiftTarget } from '../src/rendhorn-hooks.ts';
import { drawRendhorn, drawRendhornGround, drawBeastShift, drawBeastShiftGround, REND_INK_STORM, REND_INK, REND_BOLT_LOOK } from '../src/rendhorn-render.ts';
import { rendCallEarned } from '../src/rendhorn-call.ts';
import { ATTACK_MODULES, MONSTER_PACK } from '../src/monster-pack.ts';
import { BEAST_TELL_KINDS, BEAST_TELLS, tellCovers, layTell, ensureTells } from '../src/beast-tells.ts';
import { drawBeastTells } from '../src/beast-tells-draw.ts';
import { ensureWorldBeasts, WORLD_BEASTS, worldBeastFor, tuneWorldBeast } from '../src/world-beasts.ts';
import { researchKills, bestiaryLoreTiers } from '../src/bestiary-lore.ts';
import { FLASH_LIMITS } from '../src/pixel-scene.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave } from '../src/types.ts';
import { Game, characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { hashSeed } from '../src/random.ts';

const S = REND_STORM, FX = REND_STORM_FX, PAD = .3, STORM3 = ['rhSkyfall', 'rhStormSlash', 'rhBlackRain'], DORMANT = ['rhBolt', 'rhVolley', 'rhStorm', 'rhThunder'];
const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the storm form'); }; try { return fn(); } finally { Math.random = r; } };
const frac = (key) => (hashSeed(key) % 1000) / 1000;
function world(o: any = {}) { const w: any = arena({ size: 40, player: o.player || { x: 20, y: 24 }, dodge: o.dodge }); w.width = 40; w.height = 40; w.throwPlayer = () => {}; return w; }
function rend(w, o: any = {}) { const e: any = beast(w, REND_KIND, { id: o.id || 'R', x: o.x ?? 20, y: o.y ?? 16, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); e.worldBeast = REND_ID; stormRendhorn(e); if (o.moves) e.packAttacks = o.moves; e.rhYaw = Math.PI / 2; rendhornRunOf(e).gap = o.gap ?? 0; return e; }
const by = (w, id) => w.hurts.filter((h) => h.source === id);
const liveMarks = (e, kind = null) => e.rhFx.marks.filter((q) => q.on && (!kind || q.kind === kind));
// An id whose first move (seq 1) picks Skyfall's single (want 1) or triple (want 3) bolt.
function skyId(want) { for (let i = 0; i < 400; i++) { const id = `SKY${i}`; if ((frac(`${id}:rh:skyfall:1`) < S.skyfall.triple.chance ? 3 : 1) === want) return id; } throw new Error('no id'); }
function rec() { const ops: any[] = []; const c: any = new Proxy({ globalAlpha: 1 }, { get(t, k) { if (k in t) return t[k]; if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} }); return (...a) => { ops.push(`${String(k)}:${a.map((v) => typeof v === 'number' ? v.toFixed(1) : '').join(',')}`); }; }, set(t, k, v) { t[k] = v; ops.push(`${String(k)}=${v}`); return true; } }); return { c, ops }; }
// Every strike mark laid in a run (a pool record laid again is a new one): its first sighting (ms), its lead (total), its place and kind.
function watchMarks(w, e) { const last = new Map(), list = []; return { seen: { values: () => list }, each: () => { for (const q of e.rhFx.marks) { if (!q.on || (q.kind !== 'bolt' && q.kind !== 'skyBolt')) continue;
  const L = last.get(q); if (!L || q.t < L.t - 1e-9) { const m = { t: w.now, total: q.total, x: q.x, y: q.y, r: q.r, kind: q.kind, q }; list.push(m); last.set(q, { t: q.t, m }); } else { L.t = q.t; L.m.x = q.x; L.m.y = q.y; } } } }; }

// ------------------------------------------------------------------------------------------------ the tables
test('the tables: REND_ATTACKS untouched; each storm row copies the move it replaces (warning, minWindup, recovery, cooldown, range, damage, big, weight); its own kit; the design\'s numbers exactly', () => {
  assert.deepEqual(REND_MOVES, ['rhRake', 'rhFlurry', 'rhPounce', 'rhSpiral', 'rhWave', 'rhBarrage', 'rhCleave', 'rhFlight', 'rhOverhead', 'rhRend']); assert.deepEqual(Object.keys(REND_ATTACKS), REND_MOVES);
  assert.deepEqual(MONSTER_PACK.rendhorn.attacks, [...REND_MOVES], 'the normal kit');
  assert.deepEqual(REND_STORM_REPLACES, { rhOverhead: 'rhSkyfall', rhCleave: 'rhStormSlash', rhFlight: 'rhBlackRain' });
  for (const [old, id] of Object.entries(REND_STORM_REPLACES)) { const a = REND_ATTACKS[old], b = REND_STORM_ATTACKS[id];
    for (const k of ['windup', 'minWindup', 'recover', 'cooldown', 'damage', 'big']) assert.equal(b[k], a[k], `${id}.${k} = ${old}.${k}`); assert.deepEqual(b.range, a.range, `${id}.range`); assert.equal(REND_STORM_WEIGHTS[id], REND_WEIGHTS[old], `${id} weight`);
    assert.ok(!b.jumpable, `${id}: no bolt is jumpable`); assert.ok(ATTACK_MODULES[id] === b && rendAttack(id) === b); }
  assert.deepEqual(REND_STORM_MOVES, ['rhRake', 'rhFlurry', 'rhPounce', 'rhSpiral', 'rhWave', 'rhBarrage', 'rhStormSlash', 'rhBlackRain', 'rhSkyfall', 'rhRend'], 'seven kept, three replaced in place');
  // the doc's rows at 1.68 pace: 1.43, 1.18, 1.34 s
  assert.deepEqual(STORM3.map((id) => +(REND_STORM_ATTACKS[id].windup * 1.68).toFixed(2)), [1.43, 1.18, 1.34]);
  assert.ok(Object.isFrozen(S) && Object.isFrozen(S.skyfall.triple) && Object.isFrozen(S.slash.rows) && Object.isFrozen(S.rain));
  assert.deepEqual(JSON.parse(JSON.stringify(S)), { version: 1, skyfall: { reach: 2.8, erupt: .45, single: { r: 1.5, track: .55, share: 1 }, triple: { chance: .4, r: 1, every: .9, track: .5, reach: 3.4, share: .45 } },
    slash: { rows: [1.7, 3.3, 4.9, 6.5], bolts: [3, 3, 4, 4], angle: [50, 42, 42, 36], r: .85, rowEvery: .16, share: 1 },
    rain: { volleys: 4, every: .8, lead: .85, around: 6, spacing: 2.6, r: .8, first: .45, share: .12, active: 1.2, rise: .9 }, arrives: .2, fromQuesting: 1 / 3, fromRendhorn: 1 / 3 }, 'the design\'s REND_STORM');
  assert.equal(REND.cleave.between, .62, 'Storm Slash\'s first row lands when the second cut did');
});

test('marks: the new kinds bolt (circle, blow) and skyBolt (circle, heavy) in the storm style; the pool\'s cap 20; an old pool of 14 made again', () => {
  const K = BEAST_TELL_KINDS.rendhorn; assert.equal(K.cap, 20); assert.equal(REND.caps.marks, 20); assert.equal(FX.caps.strikes, 20);
  assert.deepEqual([K.kinds.bolt.shape, K.kinds.bolt.sev, K.kinds.bolt.style], ['circle', 'blow', 'storm']); assert.deepEqual([K.kinds.skyBolt.shape, K.kinds.skyBolt.sev, K.kinds.skyBolt.style], ['circle', 'heavy', 'storm']);
  for (const k of ['arc', 'cleave', 'slam', 'shift']) assert.equal(K.kinds[k].style, '', `${k}: the contract's pink`);
  const St = BEAST_TELLS.kindStyle.storm; assert.deepEqual([St.ring, St.ringW, St.line], ['#0c0206', .1, '#ff3c46']); assert.ok(St.fill.startsWith('rgba(226,16,44,') && St.root.startsWith('rgba(226,16,44,'));
  const e: any = { kind: REND_KIND, id: 'old' }; rendhornPools(e); const old = JSON.parse(JSON.stringify(e)); old.rhFx.marks = old.rhFx.marks.slice(0, 14); rendhornPools(old); assert.equal(old.rhFx.marks.length, 20, 'a saved pool of 14 is made again');
});

test('the red and black marks: the ring, the red line, the black cracks and the red fill from the centre; the 70% and 85% steps; the pink kinds unchanged; reduced motion the same drawing', () => {
  const Fx: any = { marks: null }; ensureTells(Fx, 'rendhorn'); const St = BEAST_TELLS.kindStyle.storm;
  const draw = (kind, warn, o: any = {}) => { for (const q of Fx.marks) q.on = false; layTell(Fx.marks, 'rendhorn', kind, 5, 5, { r: 1, warn: 1 }); Fx.marks[0].warn = warn; const R = rec(); drawBeastTells(R.c, Fx.marks, 'rendhorn', 32, o.now ?? 1000, !!o.quiet, !!o.capture); return R.ops; };
  const early = draw('bolt', .9), late = draw('bolt', .2), hot = draw('skyBolt', .05);
  assert.ok(early.includes(`strokeStyle=${St.ring}`) && early.includes(`strokeStyle=${St.line}`) && early.includes(`strokeStyle=${St.crack}`) && early.includes(`fillStyle=${St.fill}`) && early.includes(`fillStyle=${St.root}`), 'ring, line, cracks, fill, growing fill');
  assert.ok(!early.some((o) => o.includes('255,80,190')), 'no pink'); assert.ok(late.includes(`fillStyle=${St.strong}`) && !early.includes(`fillStyle=${St.strong}`), 'strong past 70%'); assert.ok(hot.includes(`strokeStyle=${St.hot}`) && !late.includes(`strokeStyle=${St.hot}`), 'hot past 85%');
  assert.deepEqual(draw('bolt', .5, { now: 1000 }), draw('bolt', .5, { now: 9000 }), 'nothing moves with the clock'); assert.deepEqual(draw('bolt', .5, { quiet: true }), draw('bolt', .5), 'reduced motion: the same');
  assert.ok(draw('bolt', .5, { capture: true }).includes(`fillStyle=${St.strong}`), 'Close View\'s floor fills strong');
  const pink = draw('slam', .5); assert.ok(pink.some((o) => o.includes('255,80,190')) && !pink.includes(`strokeStyle=${St.ring}`), 'the other kinds stay the contract\'s pink');
});

// ------------------------------------------------------------------------------------------------ Skyfall
test('Skyfall, one bolt: a great mark (skyBolt, r 1.5) on her, no farther than 2.8 tiles from him, marked for its whole warning; following her for 55% of it, then holding; inside r + PAD it lands at full share, outside nothing; then .45 s and its recovery', () => noRandom(() => {
  const id = skyId(1);
  { const w = world({ player: { x: 20, y: 18 } }), e = rend(w, { id, moves: ['rhSkyfall'] }), M = watchMarks(w, e); let phases = []; run(w, 3, () => { M.each(); const r = rendhornRunOf(e); if (r.phase && phases[phases.length - 1]?.p !== r.phase) phases.push({ p: r.phase, t: w.now }); });
    const marks = [...M.seen.values()]; assert.equal(marks.length, 1); assert.equal(marks[0].kind, 'skyBolt'); assert.equal(marks[0].r, S.skyfall.single.r);
    const W = REND_ATTACKS.rhOverhead.windup; assert.ok(Math.abs(marks[0].total - W) < 1e-9, 'marked for the whole warning');
    const h = by(w, 'rhSkyfall'); assert.equal(h.length, 1); assert.equal(h[0].amount, Math.ceil(100 * 1.2 * S.skyfall.single.share)); assert.ok(Math.abs(h[0].t - marks[0].t - W * 1000) < 40, 'lands as the warning ends');
    const er = phases.find((q) => q.p === 'erupt'), rc = phases.find((q) => q.p === 'recover'); assert.ok(er && rc && Math.abs(rc.t - er.t - S.skyfall.erupt * 1000) < 40, 'the Slam\'s .45 s before its recovery'); }
  // no farther than 2.8 from him: she stands 4 tiles off, the mark at 2.8
  { const w = world({ player: { x: 20, y: 20 } }), e = rend(w, { id, moves: ['rhSkyfall'] }); run(w, .1); const q = liveMarks(e, 'skyBolt')[0]; assert.ok(Math.abs(Math.hypot(q.x - e.x, q.y - e.y) - S.skyfall.reach) < 1e-6, 'the mark held at its reach'); }
  // the tell is the hit: just inside r + PAD hit, just outside missed (placed on the warning's last frame)
  for (const [off, want] of [[S.skyfall.single.r + PAD - .05, 1], [S.skyfall.single.r + PAD + .05, 0]] as any) { const w = world({ player: { x: 20, y: 18 } }), e = rend(w, { id, moves: ['rhSkyfall'] }); let placed = false;
    run(w, 2.5, () => { const r = rendhornRunOf(e); if (!placed && r.phase === 'windup' && r.mt <= w.dt * 1.5) { const q = liveMarks(e, 'skyBolt')[0]; w.player.x = q.x + off; w.player.y = q.y; placed = true; } }); assert.ok(placed); assert.equal(by(w, 'rhSkyfall').length, want, `at r + PAD ${off > S.skyfall.single.r + PAD ? '+' : '-'} .05`); }
  // it follows for 55% of the warning, then holds
  { const w = world({ player: { x: 20, y: 18 } }), e = rend(w, { id, moves: ['rhSkyfall'] }); let at40 = null, at70 = null;
    run(w, 2, (t) => { const r = rendhornRunOf(e); if (r.phase !== 'windup') return; const k = 1 - r.mt / r.total; w.player.x = 20 + k * 1.5; const q = liveMarks(e, 'skyBolt')[0]; if (!q) return; if (k > .4 && !at40) at40 = { q: q.x, p: w.player.x }; if (k > .7 && !at70) at70 = { q: q.x, p: w.player.x }; });
    assert.ok(Math.abs(at40.q - at40.p) < .1, 'following at 40%'); assert.ok(at70.p - at70.q > .2, 'held at 70%'); }
}));

test('Skyfall, three bolts: the first lands as the warning ends; the second and third each marked as the one before lands and landing .9 s later; each follows her for its first half, at most 3.4 tiles from him; .45 of its damage each; then .45 s and its recovery', () => noRandom(() => {
  const id = skyId(3), w = world({ player: { x: 20, y: 18 } }), e = rend(w, { id, moves: ['rhSkyfall'] }), M = watchMarks(w, e); let phases = [];
  run(w, 5, () => { M.each(); const r = rendhornRunOf(e); if (r.phase && phases[phases.length - 1]?.p !== r.phase) phases.push({ p: r.phase, t: w.now }); });
  const marks = [...M.seen.values()].sort((a, b) => a.t - b.t), h = by(w, 'rhSkyfall'), W = REND_ATTACKS.rhOverhead.windup;
  assert.equal(marks.length, 3); assert.ok(marks.every((m) => m.kind === 'bolt' && m.r === S.skyfall.triple.r)); assert.equal(h.length, 3, 'a stander is struck three times');
  assert.ok(Math.abs(marks[0].total - W) < 1e-9); assert.ok(Math.abs(marks[1].total - S.skyfall.triple.every) < 1e-9 && Math.abs(marks[2].total - S.skyfall.triple.every) < 1e-9);
  for (let i = 0; i < 3; i++) assert.equal(h[i].amount, Math.ceil(100 * 1.2 * S.skyfall.triple.share), `bolt ${i}: .45 of the move`);
  assert.ok(Math.abs(h[0].t - marks[0].t - W * 1000) < 40); for (let i = 1; i < 3; i++) { assert.ok(Math.abs(marks[i].t - h[i - 1].t) <= 40, `bolt ${i} marked as the one before lands`); assert.ok(Math.abs(h[i].t - h[i - 1].t - S.skyfall.triple.every * 1000) < 40, `bolt ${i} lands .9 s later`); }
  const er = phases.find((q) => q.p === 'erupt'), rc = phases.find((q) => q.p === 'recover'); assert.ok(Math.abs(er.t - h[2].t) <= 40 && Math.abs(rc.t - er.t - S.skyfall.erupt * 1000) < 40, 'then the .45 s, then its recovery');
  // at most 3.4 from him, and each follows for its first half only
  const w2 = world({ player: { x: 20, y: 24 } }), e2 = rend(w2, { id, moves: ['rhSkyfall'] }); let far = 0; run(w2, 5, () => { for (const q of liveMarks(e2, 'bolt')) far = Math.max(far, Math.hypot(q.x - e2.x, q.y - e2.y)); });
  assert.ok(far <= S.skyfall.triple.reach + 1e-6 && far > S.skyfall.triple.reach - .01, `its reach ${far}`);
  const w3 = world({ player: { x: 20, y: 18 } }), e3 = rend(w3, { id, moves: ['rhSkyfall'] }); const drift = []; let last = null;
  run(w3, 5, () => { w3.player.x += .02; const q = e3.rhFx.strikes.find((s) => s.on && s.total === S.skyfall.triple.every); if (!q) { last = null; return; } const f = 1 - q.left / q.total; if (last && q === last.q) drift.push({ f, moved: Math.abs(q.x - last.x) > 1e-9 }); last = { q, x: q.x }; });
  assert.ok(drift.filter((d) => d.f < .45).every((d) => d.moved) && drift.filter((d) => d.f > .55).every((d) => !d.moved), 'the follow-ups track for half their warning, then hold');
}));

// ------------------------------------------------------------------------------------------------ Storm Slash
test('Storm Slash: the Great Cleave\'s first cut, then four rows in a fan toward her (3, 3, 4, 4 bolts at 1.7, 3.3, 4.9, 6.5 tiles, 50/42/42/36 degrees apart), the first landing .62 s after the sweep, each row .16 s after the one before; one hit at most; the Cleave\'s recovery after', () => noRandom(() => {
  const w = world({ player: { x: 20, y: 18.5 } }), e = rend(w, { moves: ['rhStormSlash'] }), M = watchMarks(w, e); let sweepEnd = -1, rec_ = -1, most = 0, ex = 0, ey = 0;
  run(w, 3, () => { M.each(); const r = rendhornRunOf(e); if (r.phase === 'rip' && sweepEnd < 0) { sweepEnd = w.now; ex = e.x; ey = e.y; } if (r.phase === 'recover' && rec_ < 0) rec_ = w.now; most = Math.max(most, liveMarks(e, 'bolt').length); });
  const marks = [...M.seen.values()], C = REND.cleave; assert.equal(marks.length, 14); assert.equal(most, 14, 'fourteen marked at once, none lost (the pool of 20)');
  for (let k = 0; k < 4; k++) { const row = marks.filter((m) => Math.abs(Math.hypot(m.x - ex, m.y - ey) - S.slash.rows[k]) < .01); assert.equal(row.length, S.slash.bolts[k], `row ${k}`);
    for (const m of row) { assert.ok(Math.abs(m.total - (C.between + k * S.slash.rowEvery)) < 1e-9, `row ${k} lead`); assert.ok(Math.abs(m.t - sweepEnd) <= 40, 'laid as the sweep ends'); assert.equal(m.r, S.slash.r); }
    const ang = row.map((m) => Math.atan2(m.y - ey, m.x - ex)).sort((a, b) => a - b); for (let j = 1; j < ang.length; j++) assert.ok(Math.abs((ang[j] - ang[j - 1]) * 180 / Math.PI - S.slash.angle[k]) < .01, `row ${k}: ${S.slash.angle[k]} degrees`);
    const mid = (ang[0] + ang[ang.length - 1]) / 2; assert.ok(Math.abs(mid - Math.PI / 2) < .05, 'aimed at her'); }
  const h = by(w, 'rhStormSlash'); assert.equal(h.length, 2, 'the cut, and one bolt though two rows cover her'); assert.equal(h[0].amount, Math.ceil(100 * 1.15)); assert.equal(h[1].amount, Math.ceil(100 * 1.15 * S.slash.share));
  assert.ok(Math.abs(h[1].t - sweepEnd - C.between * 1000) < 40, 'the first row lands when the second cut did');
  assert.ok(Math.abs(rec_ - sweepEnd - (C.between + C.sweep) * 1000) < 40, 'its recovery where the Cleave\'s began');
  // the prototype's check: any one spot is struck within .16 s, and a dodge is safe .42 s: one dodge clears it
  const lands = marks.map((m) => ({ ...m, at: m.t + m.total * 1000 })); let widest = 0;
  for (let x = 10; x <= 30; x += .25) for (let y = 14; y <= 26; y += .25) { const ts = lands.filter((m) => Math.hypot(x - m.x, y - m.y) <= m.r + PAD).map((m) => m.at); if (ts.length > 1) widest = Math.max(widest, Math.max(...ts) - Math.min(...ts)); }
  assert.ok(widest <= S.slash.rowEvery * 1000 + 40 && widest < 420, `one spot's strikes within ${widest.toFixed(0)} ms`);
}));

test('Storm Slash\'s bolts: the tell is the hit (inside r + PAD struck, outside missed)', () => noRandom(() => {
  for (const [off, want] of [[S.slash.r + PAD - .05, 1], [S.slash.r + PAD + .05, 0]] as any) { const w = world({ player: { x: 20, y: 18 } }), e = rend(w, { moves: ['rhStormSlash'] }); let placed = false, cut = 0;
    run(w, 3, () => { const r = rendhornRunOf(e); if (!placed && r.phase === 'rip') { cut = by(w, 'rhStormSlash').length; const q = liveMarks(e, 'bolt').find((m) => Math.abs(m.total - REND.cleave.between - 3 * S.slash.rowEvery) < 1e-6 && Math.abs(m.x - e.x) > 1); w.player.x = q.x + Math.sign(q.x - e.x) * off; w.player.y = q.y; placed = true; } });
    assert.ok(placed); assert.equal(by(w, 'rhStormSlash').length - cut, want, `outer row at ${off}`); }
}));

// ------------------------------------------------------------------------------------------------ Black Rain
test('Black Rain: it hangs .9 up for 1.2 s; four volleys of seven (one on her, six round it 2.6 out), each shown .85 s ahead and never following, .8 s apart, the first as the warning ends, the last two after he is done hanging; the first hit .45, later ones .12', () => noRandom(() => {
  const w = world({ player: { x: 20, y: 22 } }), e = rend(w, { moves: ['rhBlackRain'] }), M = watchMarks(w, e); let top = 0, activeAt = -1, recAt = -1, endAt = -1, hover = 0;
  run(w, 5, () => { M.each(); const r = rendhornRunOf(e); top = Math.max(top, e.rhAir); if (r.phase === 'active') { if (activeAt < 0) activeAt = w.now; hover = Math.max(hover, w.now - activeAt); } if (r.phase === 'recover' && recAt < 0) recAt = w.now; if (!r.move && recAt > 0 && endAt < 0) endAt = w.now; w.player.x += .004; });
  const W = REND_ATTACKS.rhFlight.windup, marks = [...M.seen.values()].sort((a, b) => a.t - b.t); assert.equal(marks.length, 28, 'four volleys of seven');
  assert.ok(Math.abs(top - S.rain.rise) < .02, `it lifts ${top}`); assert.ok(Math.abs(hover - S.rain.active * 1000) < 50, 'it hangs 1.2 s');
  const land = (m) => m.t + m.total * 1000, volleys = []; for (const m of marks) { const v = volleys.find((q) => Math.abs(land(q[0]) - land(m)) < 20); if (v) v.push(m); else volleys.push([m]); }
  assert.equal(volleys.length, 4); assert.ok(volleys.every((v) => v.length === 7));
  for (let k = 0; k < 4; k++) { const v = volleys[k], L = land(v[0]); assert.ok(Math.abs(L - (marks[0].t + W * 1000) - k * S.rain.every * 1000) < 40, `volley ${k} lands ${k} × .8 s after the warning ends`);
    for (const m of v) assert.ok(Math.abs(m.total - (k === 0 ? Math.min(W, S.rain.lead) : S.rain.lead)) < .04, `volley ${k}: shown ${m.total} ahead`);
    const c = v.find((m) => v.every((o) => Math.hypot(o.x - m.x, o.y - m.y) < S.rain.spacing + .01)); assert.ok(c, 'one at its centre'); assert.equal(v.filter((m) => Math.abs(Math.hypot(m.x - c.x, m.y - c.y) - S.rain.spacing) < 1e-6).length, 6, 'six round it at 2.6'); }
  assert.ok(land(volleys[2][0]) > recAt && land(volleys[3][0]) > endAt - 40, 'the last two fall as he moves on (the fourth after the move is over)');
  // never following: each volley's marks hold where they were laid
  const h = by(w, 'rhBlackRain'); assert.equal(h.length, 4, 'a near-stander struck by each volley'); assert.equal(h[0].amount, Math.ceil(100 * 1.2 * S.rain.first)); for (let i = 1; i < 4; i++) assert.equal(h[i].amount, Math.ceil(100 * 1.2 * S.rain.share), `later hits at ${S.rain.share}`);
  // the tell is the hit: a ring bolt of the first volley, just inside and just outside its r + PAD (straight out from the volley's centre)
  for (const [off, want] of [[S.rain.r + PAD - .05, 1], [S.rain.r + PAD + .05, 0]] as any) { const w2 = world({ player: { x: 20, y: 22 } }), e2 = rend(w2, { moves: ['rhBlackRain'] }); let placed = -1, pl = 0;
    run(w2, 1.2, () => { if (placed >= 0) return; const q0 = e2.rhFx.strikes.find((s) => s.on && s.left > 0 && s.left < w2.dt * 1.5 && !s.light); if (!q0) return; const c = e2.rhFx.strikes.find((s) => s.on && s.light && Math.abs(s.left - q0.left) < 1e-6), dx = q0.x - c.x, dy = q0.y - c.y, m = Math.hypot(dx, dy);
      w2.player.x = q0.x + dx / m * off; w2.player.y = q0.y + dy / m * off; placed = w2.now; pl = w2.hurts.length; });
    assert.ok(placed >= 0); assert.equal(w2.hurts.slice(pl).filter((q) => q.source === 'rhBlackRain' && q.t <= placed + 100).length, want, `a ring bolt at ${off}`); }
}));

test('the rain always leaves a way out: a walker who never dodges, reacts in .25 s and walks 4 tiles a second is never caught (many rains, many grounds)', () => noRandom(() => {
  const SPEED = 4, REACT = .25; let rains = 0, caught = 0; void 0;
  for (let i = 0; i < 60; i++) { const w = world({ player: { x: 14 + (i % 7) * 2, y: 20 + (i % 5) } }), e = rend(w, { id: `RAIN${i}`, moves: ['rhBlackRain'], x: 20, y: 12 }); let go = null, when = 0;
    let replan = false;
    run(w, 4.5, () => { const live = e.rhFx.strikes.filter((q) => q.on); if (live.some((q) => q.t <= w.dt + 1e-9)) { when = w.now + REACT * 1000; replan = true; } // a volley just marked: she sees it, and turns a quarter second later
      if (replan && w.now >= when) { replan = false; let best = null; for (let a = 0; a < 48; a++) for (const d of [1.2, 1.5, 1.9, 2.3]) { const x = w.player.x + Math.cos(a / 48 * 2 * Math.PI) * d, y = w.player.y + Math.sin(a / 48 * 2 * Math.PI) * d; if (live.every((q) => Math.hypot(x - q.x, y - q.y) > q.r + PAD + .05) && (!best || d < best.d)) best = { x, y, d }; } go = best || go; }
      if (go) { const dx = go.x - w.player.x, dy = go.y - w.player.y, m = Math.hypot(dx, dy), st = Math.min(m, SPEED * w.dt); if (m > 1e-6) { w.player.x += dx / m * st; w.player.y += dy / m * st; } } });
    rains++; caught += by(w, 'rhBlackRain').length; }
  assert.equal(caught, 0, `caught ${caught} times in ${rains} rains`);
}));

// ------------------------------------------------------------------------------------------------ ending early
test('ending early: a stagger, his fall, a flight home, the shift (the pools swept) and a reload each drop every bolt that has not landed, with its mark; a move that ends as it should keeps them', () => noRandom(() => {
  const mid = (o) => { const w = world({ player: { x: 20, y: 22 } }), e = rend(w, { moves: ['rhBlackRain'] }); run(w, 1.2); assert.ok(rendhornLive(e, 'strikes') > 0); const n = w.hurts.length; o(e, w); run(w, 4); return { e, w, after: by({ hurts: w.hurts.slice(n) }, 'rhBlackRain').length }; };
  for (const [name, cut] of [['a stagger', (e) => { e.pack.broken = 1.5; }], ['his fall', (e) => { e.dead = true; e.hp = 0; }], ['a flight home', (e) => { e.retreating = true; }]] as any) {
    const { e, after } = mid(cut); assert.equal(after, 0, `${name}: nothing lands after`); assert.equal(rendhornLive(e, 'strikes'), 0); assert.equal(liveMarks(e, 'bolt').length, 0, `${name}: their marks gone`); assert.equal(e.rhFx.rain.on, false); }
  // a reload: no move, no strike, no rain resumes
  { const w = world({ player: { x: 20, y: 22 } }), e = rend(w, { moves: ['rhBlackRain'] }); run(w, 1.2); const copy = JSON.parse(JSON.stringify(e)); copy.unknownField = 'kept'; resetRendhornRuntime(copy); rendhornPools(copy);
    assert.equal(rendhornRunOf(copy).move, null); assert.equal(rendhornLive(copy, 'strikes'), 0); assert.equal(copy.rhFx.rain.on, false); assert.equal(copy.rhFx.marks.filter((q) => q.on).length, 0); assert.equal(copy.rhStorm, true, 'still the storm form'); assert.deepEqual(copy.packAttacks, e.packAttacks); assert.equal(copy.unknownField, 'kept'); }
  // the move ending as it should: the rain's last volley falls after it
  { const w = world({ player: { x: 20, y: 22 } }), e = rend(w, { moves: ['rhBlackRain'] }); let ended = -1; run(w, 5, () => { const r = rendhornRunOf(e); if (ended < 0 && !r.move && r.seq > 0) { ended = w.hurts.length; r.gap = 99; } }); assert.ok(ended >= 0 && by({ hurts: w.hurts.slice(ended) }, 'rhBlackRain').length >= 1, 'the last volley lands after the move'); }
}));

// ------------------------------------------------------------------------------------------------ how it appears
test('how it appears, by hash over many seeds: 20% of meetings (its own key, after the claim); a shift\'s second hash 1 in 3 from either kind; a storm Rendhorn always to the Questing Beast; the design\'s keys; the golden pool digests hold', () => noRandom(() => {
  assert.equal(rendStormMeetKey('X', 3, 4, 5), 'X:rend-storm:v1:3:4:5'); assert.equal(beastShiftStormKey('X', REND_KIND, 2, 4, 5, 1), `${beastShiftRollKey('X', REND_KIND, 2, 4, 5, 1)}:storm`);
  const N = 20000; let meet = 0, fq = 0, fr_ = 0; for (let i = 0; i < N; i++) { if (rendStormMeets(`M${i}`, i % 7, i % 31, i % 17)) meet++; if (beastShiftToStorm(`Q${i}`, 'questingBeast', i % 5, i % 13, i % 11)) fq++; if (beastShiftToStorm(`R${i}`, REND_KIND, i % 5, i % 13, i % 11)) fr_++; }
  assert.ok(Math.abs(meet / N - S.arrives) < .012, `meetings ${meet / N}`); assert.ok(Math.abs(fq / N - 1 / 3) < .012, `from the Questing Beast ${fq / N}`); assert.ok(Math.abs(fr_ / N - 1 / 3) < .012, `from a Rendhorn ${fr_ / N}`);
  for (let i = 0; i < 200; i++) { const T = beastShiftTarget(`T${i}`, REND_KIND, true, 0, 1, 2); assert.deepEqual([T.to, T.storm], ['questingBeast', false]);
    const Q = { ...beastShiftTarget(`T${i}`, 'questingBeast', false, 0, 1, 2) }; assert.equal(Q.to, REND_KIND); assert.equal(Q.storm, beastShiftToStorm(`T${i}`, 'questingBeast', 0, 1, 2));
    const R = { ...beastShiftTarget(`T${i}`, REND_KIND, false, 0, 1, 2) }; assert.equal(R.to, R.storm ? REND_KIND : 'questingBeast'); }
  for (let c = 0; c < 60; c++) { const h: any = rendhornHunt('HUNT', c, 4, 5); assert.deepEqual([h.rx, h.ry, h.tries], [4, 5, 0]); assert.equal(!!h.storm, rendStormMeets('HUNT', c, 4, 5)); if (!h.storm) assert.ok(!('storm' in h)); }
  // claimed in the world: the hunt's flag is its meeting's roll; the claim itself is rendhornClaim's, unchanged
  const s: any = freshSave(); s.seed = 'STORM-CLAIM'; s.perception.aperture = 1e6; ensureWorldBeasts(s);
  const map = { width: 32, tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false })), objects: [], enemySpawns: [] };
  let claims = 0; for (let x = 10; x < 8000 && claims < 6; x++) { s.beastGap.fresh = 99; s.worldBeasts.rendhorn.cooldown = 0; const sp = worldBeastFor(s, map, x, 3);
    if (sp?.worldBeast === REND_ID) { const q = s.worldBeasts.rendhorn; assert.equal(!!q.active.storm, rendStormMeets(s.seed, q.cycle, x, 3)); claims++; q.active = null; q.cycle++; } else for (const id of Object.keys(WORLD_BEASTS)) s.worldBeasts[id].active = null; }
  assert.ok(claims >= 3, `claims ${claims}`);
  assert.deepEqual(goldenSweep(2), GOLDEN[2]); assert.deepEqual(goldenSweep(3), GOLDEN[3]); assert.deepEqual(goldenSweep(4), { n: 6858, digest: 1444109505 });
  // its record: normalised to a boolean, absent when normal; unknown fields kept
  const t: any = freshSave(); t.worldBeasts = { rendhorn: { cycle: 1, active: { rx: 1, ry: 2, tries: 0, storm: 'yes', keep: 3 } } }; ensureWorldBeasts(t); assert.ok(!('storm' in t.worldBeasts.rendhorn.active)); assert.equal(t.worldBeasts.rendhorn.active.keep, 3);
  t.worldBeasts.rendhorn.active.storm = true; ensureWorldBeasts(t); assert.equal(t.worldBeasts.rendhorn.active.storm, true);
}));

// ------------------------------------------------------------------------------------------------ the game: meeting, the shifts, the cap, the bounty
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const DT = 1 / 30;
function step(g, now, seconds) { const n = Math.round(seconds / DT); for (let i = 0; i < n; i++) { now += 1000 * DT; g.player.hp = 1e9; g.update(DT, idle, now); } return now; }
const SEED = 'STORM-0', SECT = new Map();
function sectionWhere(key, test_) { if (SECT.has(key)) return SECT.get(key); for (let ry = 4; ry < 600; ry++) { if (!test_(ry)) continue; const s: any = freshSave(); s.seed = SEED; const g: any = new Game(s, 0); g.rx = 20; g.ry = ry; g.loadArea('overworld', false); if (g.map.settlement || g.map.hamlet || g.map.farDomain) continue; SECT.set(key, ry); return ry; } throw new Error('no section'); }
function hunt(from, ry, o: any = {}) {
  const s: any = freshSave(); s.seed = SEED; s.level = 30; s.perception.aperture = 1e6; ensureWorldBeasts(s);
  s.questingBeast = { v: 1, cycle: 0, cooldown: 0, active: from === 'questingBeast' ? { rx: 20, ry, tries: 0 } : null, slain: 0, escaped: 0 };
  for (const id of Object.keys(WORLD_BEASTS)) { s.worldBeasts[id].active = null; s.worldBeasts[id].cooldown = 1e9; }
  if (from === REND_KIND) s.worldBeasts[REND_ID].active = { rx: 20, ry, tries: 0, ...(o.storm ? { storm: true } : {}) };
  const g: any = new Game(s, 0); g.paused = false; s.session.paused = false; g.rx = 20; g.ry = ry; g.loadArea('overworld', false);
  const e = g.enemies.find((q) => from === 'questingBeast' ? q.questingBeast : q.kind === REND_KIND); g.enemies = g.enemies.filter((q) => q === e); e.aggro = true; const p = g.player; p.x = e.x; p.y = e.y + 2; p.hp = s.maxHp = 1e9; return { g, s, e, p };
}
function halve(g, now, share = .45) { const e = g.enemies.find((q) => !q.dead && (q.questingBeast || q.kind === REND_KIND)); e.hp = Math.floor(e.maxHp * .6); now = step(g, now, DT); e.hp = Math.floor(e.maxHp * share); now = step(g, now, DT * 2); return now; }
const live = (g) => g.enemies.filter((q) => !q.dead && (q.questingBeast || q.kind === REND_KIND));
const RISE = BEAST_SHIFT.time + BEAST_SHIFT.after + .1;
const R_ = REND_KIND, Q_ = 'questingBeast';

test('a storm hunt shows the storm form (flag, kit, skin); her codex keeps that she met it; a normal hunt is the normal form; a reload keeps it', () => noRandom(() => {
  const ry = sectionWhere('any', () => true);
  { const { g, s, e } = hunt(R_, ry, { storm: true }); assert.ok(!s.codex.rendStorm); const now = step(g, 1000, .2); assert.equal(e.rhStorm, true); assert.deepEqual(e.packAttacks, [...REND_STORM_MOVES]); assert.equal(s.codex.rendStorm, true);
    const g2: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(now))), now + 100); g2.paused = false; g2.save.session.paused = false; g2.rx = 20; g2.ry = ry; g2.loadArea('overworld', false); let n2 = now + 100; for (let i = 0; i < 5; i++) { n2 += 33; g2.player.hp = 1e9; g2.update(DT, idle, n2); }
    assert.ok(live(g2)[0]?.rhStorm, 'the storm form after a reload'); assert.equal(g2.save.worldBeasts[REND_ID].active.storm, true); }
  { const { g, e } = hunt(R_, ry); step(g, 1000, .2); assert.ok(!e.rhStorm); assert.deepEqual(e.packAttacks, [...REND_MOVES]); }
}));

test('a normal Rendhorn\'s shift to its storm form (the same kind): its hunt ends as a beaten one and a new cycle of it rises at full health in the storm form; forms [R, R], its storms [false, true]; the storm banner; its pools swept', () => noRandom(() => {
  const ry = sectionWhere('R->storm', (ry) => beastShiftRolls(SEED, R_, 0, 20, ry) && beastShiftToStorm(SEED, R_, 0, 20, ry)), { g, s, e } = hunt(R_, ry);
  let now = step(g, 1000, .3); const F = rendhornPools(e); F.strikes[0].on = true; F.marks[0].on = true;
  now = halve(g, now); const c = live(g)[0]; assert.ok(c !== e && c.kind === R_ && c.rhStorm, 'a new storm Rendhorn'); assert.equal(c.id, `world-beast:${REND_ID}:1`); assert.equal(c.hp, c.maxHp); assert.ok(c.untargetable && c.beastShift);
  assert.equal(rendhornLive(e, 'strikes') + rendhornLive(e, 'marks'), 0, 'the old form\'s bolts dropped');
  const q = s.worldBeasts[REND_ID], a = q.active; assert.deepEqual([q.cycle, q.shiftedAway, q.slain, a.shifts, a.storm, a.forms, a.formsStorm], [1, 1, 0, 1, true, [R_, R_], [false, true]]);
  assert.equal(g.defeatNotice.title, FX.text.title); assert.equal(g.defeatNotice.detail, FX.text.banner); assert.equal(g.message, FX.text.fromRend);
  assert.deepEqual(beastShiftForms(a, R_), [R_, R_], 'read back as itself'); assert.deepEqual(beastShiftStorms(a, [R_, R_]), [false, true]);
  // the change in both views, every phase, quiet too
  for (const quiet of [false, true]) for (const k of [.1, .35, .5, .7, .95]) { c.beastShift.t = k * BEAST_SHIFT.time; assert.equal(drawBeastShift(rec().c, c, 32, 1000, 0, 0, { reduceMotion: quiet }), true); assert.equal(drawBeastShiftGround(rec().c, c, 32, 1000, { quiet }), true); }
  c.beastShift.t = 0; now = step(g, now, RISE); assert.ok(!c.beastShift);
  // then it may shift once more (the cap of two): always to the Questing Beast; never a third
  const ry2 = sectionWhere('R->storm->Q', (ry) => beastShiftRolls(SEED, R_, 0, 20, ry) && beastShiftToStorm(SEED, R_, 0, 20, ry) && beastShiftRolls(SEED, R_, 1, 20, ry, 1));
  const H = hunt(R_, ry2); let n = step(H.g, 1000, .3); n = halve(H.g, n); n = step(H.g, n, RISE); assert.ok(live(H.g)[0].rhStorm); n = halve(H.g, n); const qb = live(H.g)[0]; assert.ok(qb.questingBeast, 'the storm form always becomes the Questing Beast');
  const A = H.s.questingBeast.active; assert.deepEqual([A.shifts, A.forms, A.formsStorm], [2, [R_, R_, Q_], [false, true, false]]); assert.deepEqual(beastShiftForms(A, Q_), [R_, R_, Q_]);
  n = step(H.g, n, RISE); qb.hp = Math.floor(qb.maxHp * .2); n = step(H.g, n, .3); assert.deepEqual(live(H.g), [qb], 'never a third');
  const cash = H.s.currency; qb.hp = 0; qb.dead = true; H.g.defeatEnemy(qb); assert.deepEqual([H.s.questingBeast.slain, H.s.worldBeasts[REND_ID].slain], [1, 0], 'one kill, the form that fell'); assert.ok(H.s.currency - cash > 0 && H.s.currency - cash < 1.5 * (REND_PROFILE_REWARD(H.s)), 'one bounty');
}));
const REND_PROFILE_REWARD = (s) => WORLD_BEASTS.rendhorn.rewardMarks + WORLD_BEASTS.rendhorn.rewardPerLevel * s.level;

test('the Questing Beast\'s shift: 1 in 3 the storm form (forms [Q, R], storms [false, true]); else the normal Rendhorn; a normal Rendhorn\'s other 2 in 3 go to the Questing Beast; the storm form and the Questing Beast never share a section', () => noRandom(() => {
  { const ry = sectionWhere('Q->storm', (ry) => beastShiftRolls(SEED, Q_, 0, 20, ry) && beastShiftToStorm(SEED, Q_, 0, 20, ry)), { g, s } = hunt(Q_, ry); halve(g, 1000); const r = live(g)[0];
    assert.ok(r.kind === R_ && r.rhStorm && r.hp === r.maxHp); const a = s.worldBeasts[REND_ID].active; assert.deepEqual([a.shifts, a.storm, a.forms, a.formsStorm], [1, true, [Q_, R_], [false, true]]); assert.equal(g.message, FX.text.fromQuest);
    assert.equal(s.questingBeast.active, null, 'never sharing the section'); assert.equal(live(g).length, 1); }
  { const ry = sectionWhere('Q->R', (ry) => beastShiftRolls(SEED, Q_, 0, 20, ry) && !beastShiftToStorm(SEED, Q_, 0, 20, ry)), { g, s } = hunt(Q_, ry); halve(g, 1000); const r = live(g)[0];
    assert.ok(r.kind === R_ && !r.rhStorm); assert.ok(!('storm' in s.worldBeasts[REND_ID].active) && !('formsStorm' in s.worldBeasts[REND_ID].active), 'nothing written for a normal one'); }
  { const ry = sectionWhere('R->Q', (ry) => beastShiftRolls(SEED, R_, 0, 20, ry) && !beastShiftToStorm(SEED, R_, 0, 20, ry)), { g } = hunt(R_, ry); let n = step(g, 1000, .3); halve(g, n); assert.ok(live(g)[0].questingBeast); }
  { const ry = sectionWhere('storm->Q', (ry) => beastShiftRolls(SEED, R_, 0, 20, ry) && beastShiftToStorm(SEED, R_, 0, 20, ry)), { g, s } = hunt(R_, ry, { storm: true }); let n = step(g, 1000, .3); halve(g, n); const q = live(g)[0];
    assert.ok(q.questingBeast, 'a storm Rendhorn whose second hash would say storm still becomes the Questing Beast'); assert.deepEqual(s.questingBeast.active.formsStorm, [true, false]); }
}));

test('the Shatterstar: Rendhorn, Questing Beast, Rendhorn earns it whichever Rendhorn was the storm form; Questing Beast -> Rendhorn -> storm and Rendhorn -> storm -> Questing Beast never; a kept [R, R] is read back as itself, never as R, Q, R; the ally stays normal', () => {
  const earned = (forms, storms, storm) => { const s: any = freshSave(); s.seed = 'SS'; ensureWorldBeasts(s); s.worldBeasts[REND_ID].cycle = 1; s.worldBeasts[REND_ID].active = { rx: 3, ry: 4, tries: 0, shifted: forms[forms.length - 2], shifts: forms.length - 1, forms, ...(storms ? { formsStorm: storms } : {}), ...(storm ? { storm: true } : {}) };
    return rendCallEarned(s, { kind: R_, worldBeast: REND_ID, id: `world-beast:${REND_ID}:1`, rhStorm: storm }); };
  assert.equal(earned([R_, Q_, R_], null, false), true); assert.equal(earned([R_, Q_, R_], [true, false, false], false), true, 'the storm form first');
  assert.equal(earned([R_, Q_, R_], [false, false, true], true), true, 'the storm form last'); assert.equal(earned([R_, Q_, R_], [true, false, true], true), true, 'both');
  assert.equal(earned([Q_, R_, R_], [false, false, true], true), false, 'Questing Beast -> Rendhorn -> storm'); assert.equal(earned([Q_, R_, R_], null, true), false, 'even without its storms kept');
  assert.deepEqual(beastShiftForms({ shifts: 2, forms: [Q_, R_, R_], storm: true }, R_), [Q_, R_, R_]); assert.deepEqual(beastShiftForms({ shifts: 2, forms: [Q_, R_, R_] }, R_), [R_, Q_, R_], 'an R after an R with no storm is not kept');
  assert.deepEqual(beastShiftForms({ shifts: 2, forms: [R_, R_, Q_], formsStorm: [false, true, false] }, Q_), [R_, R_, Q_]); assert.deepEqual(beastShiftForms({ shifts: 1, forms: [R_, R_], storm: true, formsStorm: [false, true] }, R_), [R_, R_], 'its own storm');
  assert.deepEqual(beastShiftForms({ shifts: 1, forms: [R_, R_], storm: true, formsStorm: [true, true] }, R_), [Q_, R_], 'a storm after a storm cannot be: read back by alternation');
  assert.deepEqual(beastShiftStorms({ formsStorm: [true, true] }, [R_, Q_]), [false, false], 'an inconsistent record read back');
  const ally: any = { kind: R_, rendAlly: true }; stormRendhorn(ally); assert.ok(!ally.rhStorm, 'the ally is never the storm form');
  const w = world(), A: any = beast(w, R_, { id: 'ally' }); A.rendAlly = true; A.rhStorm = true; rendhornRunOf(A).gap = 0; run(w, 8); assert.ok(!STORM3.some((id) => by(w, id).length), 'an ally uses the normal kit');
  assert.ok(bestiaryLoreTiers(R_, 0, false, { gated: { codex: { rendStorm: true } } })[0].text.endsWith(REND_LORE.storm)); assert.ok(!bestiaryLoreTiers(R_, 0, false, { gated: { codex: {} } })[0].text.includes(REND_LORE.storm));
});

test('the storm form fights: all three moves in a fight, never the replaced ones; bounded pools that never grow; deterministic', () => noRandom(() => {
  const fight = () => { const w = world({ player: { x: 20, y: 20 } }), e = rend(w, { moves: [...REND_STORM_MOVES] }); const seen = new Set(); run(w, 1); const sizes = () => ['marks', 'lava', 'orbs', 'bursts', 'strikes', 'bolts', 'groups'].map((k) => e.rhFx[k].length).join(','), s0 = sizes(); let most = 0;
    run(w, 90, (t) => { const r = rendhornRunOf(e); if (r.move) seen.add(r.move); most = Math.max(most, rendhornLive(e, 'bolts')); w.player.x = 20 + Math.cos(t * .7) * 3.5; w.player.y = 17 + Math.sin(t * .7) * 3.5; w.heldId = null; });
    assert.equal(sizes(), s0); assert.ok(most <= FX.caps.bolts); return { seen, log: w.hurts.map((h) => `${h.source}@${h.t.toFixed(0)}:${h.amount}`).join(' ') }; };
  const a = fight(), b = fight(); assert.equal(a.log, b.log, 'deterministic'); for (const id of STORM3) assert.ok(a.seen.has(id), `${id} in a fight`); for (const id of ['rhOverhead', 'rhCleave', 'rhFlight', ...DORMANT]) assert.ok(!a.seen.has(id), `never ${id}`);
}));

// ------------------------------------------------------------------------------------------------ the look
test('the look: the storm form in the Questing Beast\'s scales with red and black arcs on blade and horns, every pose and facing; a bolt black outside, red inside, a pale core, lit .12 s; the flash limits; reduced motion a still line, no wash; Close View\'s floor its discharge', () => {
  const base = (o = {}) => { const e: any = { kind: R_, id: 'R', x: 10, y: 10, hp: 1, maxHp: 1, ...rendhornPoseDefaults(), rhYaw: 1.2, ...o }; rendhornPools(e); return e; };
  const fig = (e, o = {}) => { const R = rec(); drawRendhorn(R.c, e, 32, 1000, 0, 0, o); return R.ops; };
  const st = fig(base({ rhStorm: true })), nm = fig(base()), L = REND_BOLT_LOOK;
  assert.ok(st.includes(`fillStyle=${REND_INK_STORM.fur.base}`) && !st.includes(`fillStyle=${REND_INK.fur.base}`) && st.includes(`strokeStyle=${L.black}`) && st.includes(`strokeStyle=${L.red}`), 'the scales and its arcs');
  assert.ok(nm.includes(`fillStyle=${REND_INK.fur.base}`) && !nm.includes(`strokeStyle=${L.black}`), 'the normal form unchanged');
  for (const p of [{}, { rhSky: 1, rhWings: .5 }, { rhCall: 1 }, { rhChop: 1 }, { rhRip: 1, rhMove: 'rhStormSlash' }, { rhArch: 1, rhSky: 1, rhAir: .9, rhWings: 1, rhPulse: 1 }]) for (let a = 0; a < 8; a++) assert.equal(drawRendhorn(rec().c, base({ rhStorm: true, rhYaw: a * Math.PI / 4, ...p }), 32, 1000), true);
  assert.deepEqual(fig(base({ rhStorm: true }), { reduceMotion: true }), (() => { const R = rec(); drawRendhorn(R.c, base({ rhStorm: true }), 32, 7777, 0, 0, { reduceMotion: true }); return R.ops; })(), 'reduced motion: the arcs hold still');
  const ground = (n, t, o: any = {}) => { const e = base({ rhStorm: true }); for (let i = 0; i < n; i++) Object.assign(e.rhFx.bolts[i], { on: true, x: 4 + i, y: 12, t, life: FX.look.scorch, seed: 7 + i, kind: 0, light: true }); const R = rec(); drawRendhornGround(R.c, e, 32, 1000, o); return R.ops; };
  const lit = ground(1, .02); assert.ok(lit.includes(`strokeStyle=${L.black}`) && lit.includes(`strokeStyle=${L.red}`) && lit.includes(`strokeStyle=${L.core}`) && lit.includes(`fillStyle=${L.wash}`), 'black, red, a pale core, its one wash');
  assert.ok(!ground(1, FX.look.lit + .02).includes(`strokeStyle=${L.core}`), 'lit .12 s'); assert.ok(ground(1, FX.look.lit + .02).includes(`fillStyle=${L.scorch}`) && ground(1, .3).includes(`fillStyle=${L.spark}`), 'then its scorch and sparks');
  assert.ok(L.washPeak < FLASH_LIMITS.peak && L.washMs <= FLASH_LIMITS.ms, 'its wash inside FLASH_LIMITS');
  const count = (ops, op) => ops.filter((o) => o === op).length, columns = (ops) => count(ops, `strokeStyle=${L.core}`);
  assert.equal(columns(ground(12, .02)), FX.look.maxLit, 'at most 7 lit'); assert.equal(count(ground(12, .02), `fillStyle=${L.wash}`), FX.look.lights.phone, 'one light on a phone'); assert.equal(count(ground(12, .02, { pc: true }), `fillStyle=${L.wash}`), FX.look.lights.pc, 'four on a PC');
  const moves = (ops) => ops.filter((o) => o.startsWith('moveTo')).length; assert.ok(moves(ground(1, .02, { pc: true })) > moves(ground(1, .02)), 'side branches on a PC only');
  assert.ok(FX.caps.bolts * FX.look.sparks.phone <= 60 && FX.caps.bolts * FX.look.sparks.pc <= 300, 'sparks: 60 on a phone, 300 on a PC at most');
  const q1 = ground(1, .02, { quiet: true }), q2 = ground(1, .3, { quiet: true }); assert.ok(!q1.includes(`fillStyle=${L.wash}`), 'reduced motion: no flash'); assert.ok(q1.includes(`strokeStyle=${L.core}`), 'the bolt shown');
  const xs = q1.filter((o) => o.startsWith('lineTo')).slice(0, 7).map((o) => o.split(':')[1].split(',')[0]); assert.equal(new Set(xs).size, 1, 'a still straight line'); assert.deepEqual(q1.filter((o) => o.startsWith('lineTo')), q2.filter((o) => o.startsWith('lineTo')), 'held still');
  assert.ok(ground(1, .05, { capture: true }).includes(`strokeStyle=${L.core}`), 'Close View\'s floor: its discharge');
});

// ------------------------------------------------------------------------------------------------ dormant: potential moves for a tempered Rendhorn
test('dormant tempered moves (Red Bolt, Bolt Volley, Red Storm, Thunder Cleave): in no kit, never chosen; invoked directly each still marks first and strikes a stander', () => noRandom(() => {
  const TELL = { rhBolt: 'bolt', rhVolley: 'volley', rhStorm: 'sbolt', rhThunder: 'tcut' };
  for (const id of DORMANT) { const a = REND_TEMPERED_MOVES[id]; assert.ok(a.dormant && ATTACK_MODULES[id] === a, id); assert.ok(!REND_MOVES.includes(id) && !REND_STORM_MOVES.includes(id), `${id} in no kit`); assert.ok(BEAST_TELL_KINDS.rendhorn.kinds[TELL[id]], `${id}: its tell kind kept`); }
  assert.ok(Object.isFrozen(REND_TEMPERED) && REND_TEMPERED.storm.bolts > 0);
  const AT = { rhBolt: 20, rhVolley: 20, rhStorm: 19, rhThunder: 18.5 };
  for (const id of DORMANT) { const w = world({ player: { x: 20, y: AT[id] } }), e = rend(w, { moves: [id], gap: 99 }); startRendhornMove(e, {}, w, id); let first = -1;
    run(w, 5, () => { if (first < 0 && e.rhFx.marks.some((q) => q.on && q.kind === TELL[id])) first = w.now; });
    const h = by(w, id); assert.ok(first >= 0, `${id}: marked`); assert.ok(h.length >= 1 && h[0].t > first, `${id}: strikes after its mark`); }
}));

// ------------------------------------------------------------------------------------------------ power: a stand-and-swing duel, early to endgame
// A Wayfarer swings her weapon alone, never dodging, healed each frame; the storm form against the normal one (the same vitals: about the
// same time), each storm blow no heavier than the move it replaces at its share.
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
function wayfarer(points) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `STORM-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * .7), V = Math.round(points * .3), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function duel(points, ring, storm, max = 240) {
  const s = wayfarer(points), g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; const p = g.player; p.x = 10; p.y = 18;
  s.worldBeasts[REND_ID].active = null;
  const c: any = createCombatant(R_, 18, 12, true, []); c.id = 'world-beast:rendhorn:0'; tuneWorldBeast(c, s, REND_ID, characterStats(s)); regionalScale(c, regionalThreat(g.rx, g.ry)); if (storm) stormRendhorn(c);
  const r = beastThreatReference(statPointTotal(s)); c.maxHp = c.hp = Math.round(c.maxHp * r.hit / r.strike); c.aggro = true; g.enemies.push(c);
  let now = 1000, t = 0; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g), blow: any = {};
  g.packHurt = (src, a, o, n) => { const before = p.hp, res = ph(src, a, o, n), lost = Math.max(0, before - p.hp); if (lost > 0) blow[o?.source] = Math.max(blow[o?.source] || 0, lost / maxHp); return res; };
  for (; t < max && !c.dead && c.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0;
    const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.8 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); }
  return { t, dead: c.dead || c.hp <= 0, blow, hp: c.maxHp, damage: c.damage };
}
for (const [points, ring, stage] of [[20, 12, 'early'], [110, 60, 'mid'], [460, 150, 'late'], [900, 190, 'endgame']] as any) {
  test(`power, ${stage} (statPoints ${points}, ring ${ring}): the storm form has the normal one's vitals and about its fight; each storm blow no heavier than the move it replaces; never a kill from full health`, { timeout: 300000 }, () => {
    const St = duel(points, ring, true), N = duel(points, ring, false); const fmt = (R) => Object.entries(R.blow).map(([k, v]: any) => `${k} ${(v * 100).toFixed(0)}%`).join(', ');
    console.log(`  storm ${stage} ${points}/${ring}: health ${St.hp} (normal ${N.hp}); ${St.t.toFixed(1)} s (${fmt(St)}); normal ${N.t.toFixed(1)} s (${fmt(N)})`);
    assert.ok(St.dead && N.dead); assert.equal(St.hp, N.hp, 'the same health'); assert.equal(St.damage, N.damage, 'the same blow'); assert.ok(St.t >= N.t * .6 && St.t <= N.t * 1.4, `about the same fight: ${St.t.toFixed(1)} s against ${N.t.toFixed(1)} s`);
    const per = (id) => (REND_STORM_ATTACKS[id].damage / REND_ATTACKS.rhRake.damage) * (N.blow.rhRake || St.blow.rhRake || 0); // a full-share blow of the move, from the rake's
    for (const id of STORM3) if (St.blow[id]) assert.ok(St.blow[id] <= per(id) * 1.05 + .01 && St.blow[id] < .85, `${id} ${(St.blow[id] * 100).toFixed(0)}% (a full blow of it ${(per(id) * 100).toFixed(0)}%)`);
    assert.ok(STORM3.some((id) => St.blow[id] > 0), 'its lightning landed'); assert.ok(!STORM3.some((id) => N.blow[id] > 0), 'the normal one has none');
  });
}
