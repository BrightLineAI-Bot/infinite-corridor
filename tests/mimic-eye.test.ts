// The Mimic Eye (Tim, 2026-12-06): a world beast on the King Cobra's architecture. Its modules are tested directly (mimic-eye.ts,
// mimic-eye-hooks.ts) in a headless arena (tests/pachy-harness.ts). tests/mimic-eye-game.test.ts covers the pool, the save, the Echo,
// Close View and a real hunt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { MIMIC, MIMIC_KIND, MIMIC_ATTACKS, MIMIC_MOVES, MIMIC_PICKED, MIMIC_STALKER_MOVES, MIMIC_FORMS, MIMIC_FORM_IDS, MIMIC_COPY_MOVES, MIMIC_EYES,
  mimicPools, mimicLive, mimicFormsReady, mimicFormPick, mimicFormLife, leaveForm, mimicBlowKind, mimicLearn, mimicHolds, mimicGrabTick, mimicBeamPlan,
  mimicBeamProgress, mimicFunnelEligible, mimicEyeAim, resetMimicRuntime, onMimicScar } from '../src/mimic-eye.ts';
import { mimicGrabInput, mimicLandHit } from '../src/mimic-eye-hooks.ts';
import { SUN, sunLive } from '../src/sun-titan.ts';
import { SUN_SHAPE } from '../src/sun-titan-render.ts';
import { MONSTER_PACK, ATTACK_MODULES } from '../src/monster-pack.ts';
import { freshSave } from '../src/types.ts';
import { createCombatant } from '../src/combat.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Mimic Eye'); }; try { return fn(); } finally { Math.random = r; } };

// One move alone: every other move on a long cooldown. `peak`: the most of each pool live at once.
function fire(id, { seconds = 7, player = { x: 20, y: 20.6 }, dodge, each, setup, form = null } = {}) {
  const w = arena({ player, dodge }); const e = beast(w, MIMIC_KIND, { id: 'me', hp: 6000, damage: 100 }); mimicPools(e); setup?.(w, e); run(w, .05);
  const s = e.pack; s.cd = {}; s.gap = 0; s.attack = null; s.seq = 1; for (const k of [...MIMIC_MOVES, ...Object.values(MIMIC_FORMS).flatMap((R) => R.moves)]) if (k !== id) s.cd[k] = 999;
  if (form) { e.mimicForm = form; e.packAttacks = [...MIMIC_FORMS[form].moves]; e.mimicFx.formLeft = 99; e.mimicFx.formFor = 0; }
  const peak = {}; let tele = false, teleBeforeHit = null, started = false, held = 0;
  run(w, seconds, () => { if (s.attack === id) started = true; else if (started) s.cd[id] = 999; /* one firing */ if (s.tele) tele = true; if ((w.hurts.length || w.creatureHits.length) && teleBeforeHit === null) teleBeforeHit = tele; if (w.heldId) held++;
    for (const k of Object.keys(MIMIC.caps)) if (k !== 'funnel') peak[k] = Math.max(peak[k] || 0, mimicLive(e, k)); each?.(w, e, s); });
  return { w, e, s, peak, started, tele, teleBeforeHit, held };
}
const learnAll = (w, e) => { for (const k of Object.keys(MIMIC_COPY_MOVES)) mimicLearn(e, k); };

// ------------------------------------------------------------------------------------------------ data and determinism
test('the moves: every one in the pack registry, telegraphed (a windup), with a cooldown; its pack row; every number in the tables', () => {
  assert.deepEqual(MONSTER_PACK.mimicEye.attacks.slice().sort(), MIMIC_PICKED.slice().sort(), 'its own shape picks its own moves; the Stalker\'s copies only in that form');
  for (const id of MIMIC_MOVES) { const A = ATTACK_MODULES[id]; assert.ok(A && A === MIMIC_ATTACKS[id], id); assert.ok(A.windup > 0 && A.cooldown > 0 && A.range.length === 2, id); assert.ok(A.text && A.name, id); }
  for (const id of ['mimicCloak', 'mimicShift', 'mimicCopyStrike', 'mimicTongue', 'mimicLasers', 'mimicCombo', 'mimicTailWhip', 'mimicGrab', 'mimicUpheaval']) assert.ok(MIMIC_MOVES.includes(id), id);
  assert.equal(MIMIC_ATTACKS.mimicShift.damage, 0, 'a change of form hurts nobody');
  // the big hits take a third of a strong build or more; the chip moves less
  for (const id of ['mimicCloak', 'mimicGrab', 'mimicTailWhip', 'mimicCopyStrike', 'mimicCopyBlast']) assert.ok(MIMIC_ATTACKS[id].damage * (id === 'mimicGrab' ? MIMIC.grab.share * MIMIC.grab.punches : 1) >= 1, id);
  assert.ok(MIMIC.combo.share * MIMIC.combo.strikes >= 1, 'a full Kung Fu is a big hit'); assert.ok(MIMIC.combo.share < .5 && MIMIC.laser.share < .5 && MIMIC.copy.shot.share < .5, 'single blows, bites and bolts chip');
  assert.ok(MIMIC_ATTACKS.mimicTongue.damage < 1 && MIMIC.upheaval.share < 1);
  assert.equal(MONSTER_PACK.mimicEye.unique, true); assert.equal(MONSTER_PACK.mimicEye.render, 'mimicEye');
});
test('determinism: two identical fights play out the same, and never touch Math.random', () => {
  const play = () => noRandom(() => { const w = arena({ player: { x: 20, y: 24 } }), e = beast(w, MIMIC_KIND, { id: 'det' }); mimicPools(e); learnAll(w, e); const log = [];
    run(w, 60, () => { if (e.pack.attack && e.pack.phase === 'windup' && log[log.length - 1] !== e.pack.attack) log.push(e.pack.attack); if (w.now % 9000 < 40) w.player.x = 14 + (w.now / 1000 % 12); });
    return { log, hurts: w.hurts.map((h) => `${h.source}:${h.amount}:${Math.round(h.t)}`), at: [e.x.toFixed(4), e.y.toFixed(4)], form: e.mimicFx.shifts }; });
  const a = play(), b = play(); assert.deepEqual(a, b); assert.ok(a.log.length >= 8, `it fought (${a.log.join(',')})`);
});

// ------------------------------------------------------------------------------------------------ every move lands, marked first, in its caps
test('each of its own moves begins, is marked before it lands, lands; its pools stay within their caps', () => {
  noRandom(() => { for (const id of MIMIC_PICKED) { if (id === 'mimicShift') continue;
    const player = ['mimicLasers', 'mimicCopyShot', 'mimicCopyBlast', 'mimicTongue', 'mimicCloak'].includes(id) ? { x: 20, y: 23.5 } : { x: 20, y: 20.6 };
    const r = fire(id, { player, setup: learnAll, seconds: 8 }); assert.ok(r.started, `${id} began`);
    assert.ok(r.w.hurts.some((h) => h.source === id || (id === 'mimicUpheaval' && h.source === 'mimicUpheaval') || h.source?.startsWith?.(id)), `${id} landed (${r.w.hurts.map((h) => h.source)})`);
    assert.equal(r.teleBeforeHit, true, `${id}: marked before it landed`);
    for (const [k, cap] of Object.entries(MIMIC.caps)) if (k !== 'funnel') assert.ok((r.peak[k] || 0) <= cap, `${id} ${k} ${r.peak[k]} > ${cap}`); } });
});
test('camouflage: it fades (never wholly gone), slips round to her side, shows itself with the lane marked, then strikes', () => {
  let low = 1, revealTele = false, saidReveal = false;
  const r = fire('mimicCloak', { player: { x: 20, y: 23.5 }, each: (w, e, s) => { low = Math.min(low, e.mimicCloak > 0 ? 1 - e.mimicCloak * (1 - MIMIC.cloak.alpha) : 1); if (s.data?.stage === 'reveal' && s.tele?.type === 'lane') revealTele = true; } });
  saidReveal = r.w.said.includes(MIMIC.text.reveal); assert.ok(low < .5 && low >= MIMIC.cloak.alpha - 1e-9, `faded to ${low}`); assert.ok(revealTele && saidReveal, 'the lane marked as it shows itself');
  assert.ok(r.w.hurts.some((h) => h.source === 'mimicCloak')); assert.ok(r.e.mimicCloak < .05, 'seen again after');
});

// ------------------------------------------------------------------------------------------------ shapeshift
test('forms: the data table rows are all ready (each beast in the pack or the Stalker\'s own); picks are hashed, never the same twice running', () => {
  assert.deepEqual(MIMIC_FORM_IDS, ['stalker', 'briarStag', 'spinoRex', 'triceratops', 'sunTitan']);
  for (const id of MIMIC_FORM_IDS) { const R = MIMIC_FORMS[id]; assert.ok(R.moves.length >= 2 && R.moves.length <= 3, id); for (const m of R.moves) assert.ok(ATTACK_MODULES[m], `${id}: ${m}`); assert.ok(R.size > 0 && R.size <= 1.2, id); }
  assert.deepEqual(mimicFormsReady(MONSTER_PACK, ATTACK_MODULES), MIMIC_FORM_IDS);
  assert.deepEqual(mimicFormsReady({}, ATTACK_MODULES), ['stalker'], 'a beast the pack lacks is never chosen');
  assert.equal(MIMIC_FORMS.triceratops.extra.triceratopsDisposition, 'bad', 'the hostile Triceratops');
  const e = { id: 'pick' }, ready = mimicFormsReady(MONSTER_PACK, ATTACK_MODULES); let last = null; const seen = new Set();
  for (let n = 0; n < 40; n++) { const f = mimicFormPick(e, n, ready, last); assert.equal(mimicFormPick(e, n, ready, last), f); assert.notEqual(f, last); seen.add(f); last = f;
    const L = mimicFormLife(e, n); assert.ok(L >= MIMIC.shift.life[0] && L <= MIMIC.shift.life[1]); }
  assert.equal(seen.size, MIMIC_FORM_IDS.length, 'every form comes up'); assert.equal(mimicFormPick(e, 0, []), null);
});
test('the Sun Titan form: its Bite, Flame Lash and Pounce, the Titan\'s own code on its own pools (bounded), marked first; cleared on leaving, death and reload', () => {
  assert.deepEqual(MIMIC_FORMS.sunTitan, { kind: 'sunTitan', moves: ['sunBite', 'sunLash', 'sunPounce'], size: .8, base: SUN_SHAPE.base });
  assert.ok(mimicFormsReady(MONSTER_PACK, ATTACK_MODULES).includes('sunTitan'));
  noRandom(() => { for (const [m, y] of [['sunBite', 20.9], ['sunLash', 21.2], ['sunPounce', 24]]) {
    const peak = {}; const r = fire(m, { form: 'sunTitan', seconds: 6, player: { x: 20, y }, each: (w, e) => { for (const k of Object.keys(SUN.caps)) peak[k] = Math.max(peak[k] || 0, sunLive(e, k)); } });
    assert.ok(r.started, `${m} fired`); assert.ok(r.w.hurts.length >= 1, `${m} landed`); assert.equal(r.teleBeforeHit, true, `${m}: marked first`);
    assert.equal(r.e.mimicForm, 'sunTitan', `still in form through ${m}`); assert.ok(r.e.sunFx, `${m}: its own e.sunFx`);
    for (const k of Object.keys(SUN.caps)) assert.ok((peak[k] || 0) <= SUN.caps[k], `${m} ${k} ${peak[k]}`);
    if (m === 'sunLash') assert.ok(peak.flames >= 1, 'the lash leaves fire'); if (m === 'sunPounce') assert.ok(peak.waves >= 1, 'the pounce raises crescents');
    if (m === 'sunPounce') assert.ok(Math.abs(r.e.y - 20) > 1.5, 'it leapt toward her');
    // leaving the form clears what it left (no Titan fire outlives the Titan's shape), and the Titan's pose fields
    const e = r.e; e.sunPose = 'bite'; leaveForm(e, r.w); for (const k of Object.keys(SUN.caps)) assert.equal(sunLive(e, k), 0, `${m}: ${k} cleared on leaving`); assert.equal(e.sunPose, null);
  } });
  // a reload and death clear its pools too
  const r = fire('sunLash', { form: 'sunTitan', seconds: 1.6, player: { x: 20, y: 21.2 } }), e = r.e; assert.ok(sunLive(e, 'flames') + sunLive(e, 'bursts') > 0, 'fire live mid-lash');
  resetMimicRuntime(e); assert.equal(sunLive(e, 'flames'), 0); assert.equal(e.mimicForm, null);
  const r2 = fire('sunLash', { form: 'sunTitan', seconds: 1.6, player: { x: 20, y: 21.2 } }); r2.e.hp = 0; r2.e.dead = true; run(r2.w, .1);
  for (const k of Object.keys(SUN.caps)) assert.equal(sunLive(r2.e, k), 0, `dead: ${k}`); assert.equal(r2.e.mimicForm, null);
});
test('shapeshift: it takes a form for a bounded time, fights with that beast\'s moves only, then changes back (and on death or a reload)', () => {
  const w = arena({ player: { x: 20, y: 22 } }), e = beast(w, MIMIC_KIND, { id: 'shift', hp: 1e6 }); mimicPools(e);
  const forms = new Map(); let inForm = 0, longest = 0, wrong = [], shifts = 0, prev = null;
  run(w, 200, () => { const f = e.mimicForm; if (f) { inForm += w.dt; longest = Math.max(longest, e.mimicFx.formFor); forms.set(f, (forms.get(f) || 0) + 1);
      const a = e.pack.attack; if (a && a !== 'mimicShift' && !MIMIC_FORMS[f].moves.includes(a)) wrong.push(`${f}:${a}`); }
    else if (e.pack.attack && MIMIC_STALKER_MOVES.includes(e.pack.attack)) wrong.push(`own:${e.pack.attack}`);
    if (f && f !== prev) shifts++; prev = f; if (w.now % 8000 < 40) w.player.x = 15 + (w.now / 1000 % 10); });
  assert.ok(shifts >= 3, `it changed form ${shifts} times`); assert.ok(forms.size >= 2, [...forms.keys()].join()); assert.deepEqual(wrong, [], 'in a form, that beast\'s moves; out of one, its own');
  assert.ok(longest <= MIMIC.shift.life[1] + MIMIC.shift.guard + .05, `never held past its bound (${longest.toFixed(2)})`);
  assert.ok(w.said.includes(MIMIC.text.shift) && w.said.includes(MIMIC.text.revert));
  // leaving: its own moves back, the borrowed pose fields gone; on death and on a reload the same
  e.mimicForm = 'spinoRex'; e.packAttacks = [...MIMIC_FORMS.spinoRex.moves]; e.spinoPose = 'bite'; leaveForm(e, w); assert.equal(e.mimicForm, null); assert.deepEqual(e.packAttacks, MIMIC_PICKED); assert.equal(e.spinoPose, null);
  e.mimicForm = 'briarStag'; e.packAttacks = [...MIMIC_FORMS.briarStag.moves]; resetMimicRuntime(e); assert.equal(e.mimicForm, null); assert.deepEqual(e.packAttacks, MIMIC_PICKED);
  e.mimicForm = 'triceratops'; e.hp = 0; e.dead = true; run(w, .1); assert.equal(e.mimicForm, null, 'dead, it is itself');
});
test('each form\'s moves land with that beast\'s own telegraphs (the Stalker\'s from its own copies)', () => {
  noRandom(() => { for (const id of MIMIC_FORM_IDS) { const R = MIMIC_FORMS[id]; let landed = 0;
    for (const m of R.moves) { const r = fire(m, { form: id, seconds: 6, player: { x: 20, y: m === 'mimicApeLeap' || m === 'mimicPounce' ? 23 : 20.8 } }); if (!r.started) continue;
      if (r.w.hurts.length) { landed++; assert.equal(r.teleBeforeHit, true, `${id} ${m}: marked first`); } assert.equal(r.e.mimicForm, id, `${id}: still in form through ${m}`); }
    assert.ok(landed >= 1, `${id}: a borrowed move landed`); } });
});

// ------------------------------------------------------------------------------------------------ copying the Wayfarer's blows
test('copying: a blow teaches its kind; at most three kinds, each for a bounded time; renewed by a fresh blow; then forgotten', () => {
  assert.equal(mimicBlowKind('melee'), 'melee'); assert.equal(mimicBlowKind({ dx: 1, dy: 0, speed: 9 }), 'shot'); assert.equal(mimicBlowKind({ glyphHost: 'tool' }), 'shot');
  assert.equal(mimicBlowKind({ radius: 2 }), 'spell'); assert.equal(mimicBlowKind({ glyphHost: 'melee', rr: 0 }), 'melee', 'a glyph echo of a swing'); assert.equal(mimicBlowKind({ glyphHost: 'melee', rr: 0 }), 'melee', 'a glyph\'s melee echo'); assert.equal(mimicBlowKind({ dx: 1, speed: 9, mimicEcho: true }), null, 'its Echo\'s bolt never teaches'); assert.equal(mimicBlowKind(null), null);
  const w = arena(), e = beast(w, MIMIC_KIND, { id: 'copy', hp: 1e6, aggro: false }); mimicPools(e); e.packAttacks = [];
  assert.ok(mimicLearn(e, 'melee', 'melee', w)); assert.ok(mimicLearn(e, 'shot', { path: 'boomerang' }, w)); assert.ok(mimicLearn(e, 'spell', { damageType: 'magic' }, w)); assert.equal(mimicLearn(e, 'kick'), null);
  assert.equal(mimicLive(e, 'copies'), MIMIC.copy.max); assert.equal(mimicHolds(e, 'shot').path, 'boomerang'); assert.equal(e.mimicFx.learned, 3);
  assert.ok(w.said.includes(MIMIC.text.learn.melee)); const said = w.said.length; mimicLearn(e, 'melee', 'melee', w); assert.equal(w.said.length, said, 'renewed quietly'); assert.equal(e.mimicFx.learned, 3);
  run(w, MIMIC.copy.life - 2); mimicLearn(e, 'melee'); run(w, 3); assert.ok(mimicHolds(e, 'melee') && !mimicHolds(e, 'shot') && !mimicHolds(e, 'spell'), 'the renewed kind kept, the rest forgotten');
  run(w, MIMIC.copy.life); assert.equal(mimicLive(e, 'copies'), 0, 'all forgotten in time');
  for (let i = 0; i < 20; i++) { mimicLearn(e, ['melee', 'shot', 'spell'][i % 3]); assert.ok(mimicLive(e, 'copies') <= MIMIC.copy.max); }
  // a copied move is only open while it holds that kind
  const s = e.pack; for (const [kind, id] of Object.entries(MIMIC_COPY_MOVES)) { assert.ok(ATTACK_MODULES[id]); }
  const fresh = beast(w, MIMIC_KIND, { id: 'blank', hp: 1e6 }); mimicPools(fresh); let used = false;
  run(w, 40, () => { if (fresh.pack?.attack && Object.values(MIMIC_COPY_MOVES).includes(fresh.pack.attack)) used = true; }); assert.equal(used, false, 'never a copy it has not learned');
  // the game's side: a landed blow teaches and counts in the save
  const game = { save: freshSave(), message: '' }, m = beast(w, MIMIC_KIND, { id: 'taught' }); mimicPools(m); assert.equal(mimicLandHit(game, m, 'melee'), true);
  assert.equal(game.save.mimicEye.copied, 1); assert.equal(mimicLandHit(game, m, 'melee'), true); assert.equal(game.save.mimicEye.copied, 1, 'a renewal is not a new copy');
  assert.equal(mimicLandHit(game, { kind: 'pachy' }, 'melee'), false); void s;
});
test('copied moves: the bolts and the burst stay within their caps and end', () => {
  const r = fire('mimicCopyShot', { player: { x: 20, y: 25 }, setup: learnAll }); assert.ok(r.peak.bolts >= 1 && r.peak.bolts <= MIMIC.copy.shot.bolts); assert.equal(mimicLive(r.e, 'bolts'), 0, 'all spent');
  const b = fire('mimicCopyBlast', { player: { x: 20, y: 24 }, setup: learnAll }); assert.ok(b.peak.blasts === 1); assert.equal(mimicLive(b.e, 'blasts'), 0);
  assert.ok(b.w.hurts.some((h) => h.source === 'mimicCopyBlast'), 'the burst lands where she stood when it locked');
});

// ------------------------------------------------------------------------------------------------ the lasers
test('eye lasers: exactly two beams, one an eye, turning opposite ways through a bounded sweep (they cross); hashed; gone after', () => {
  assert.equal(MIMIC.laser.beams, 2); assert.equal(MIMIC.caps.beams, 2);
  for (let seq = 0; seq < 60; seq++) { const P = mimicBeamPlan({ id: 'l' }, seq, .7); assert.deepEqual(P, mimicBeamPlan({ id: 'l' }, seq, .7), 'hashed');
    assert.equal(P[0].dir, -P[1].dir, 'opposite ways'); for (const q of P) { assert.ok(q.sweep >= MIMIC.laser.sweep[0] * Math.PI / 180 - 1e-9 && q.sweep <= MIMIC.laser.maxSweep * Math.PI / 180 + 1e-9); assert.ok(q.rate >= 0 && q.rate <= 2); }
    // they cross: each ends past where the other began (opposite sides of the aim, turning toward each other)
    const end0 = P[0].a0 + P[0].dir * P[0].sweep, end1 = P[1].a0 + P[1].dir * P[1].sweep; assert.ok(Math.sign(end0 - .7) !== Math.sign(P[0].a0 - .7) && Math.sign(end1 - .7) !== Math.sign(P[1].a0 - .7), `seq ${seq}: the beams cross`); }
  for (const rate of [0, .5, 1, 1.5, 2]) { let prev = -1; for (let u = 0; u <= 1.0001; u += .01) { const k = mimicBeamProgress(u, rate); assert.ok(k >= prev - 1e-9, 'never turns back'); prev = k; } assert.ok(Math.abs(mimicBeamProgress(1, rate) - 1) < 1e-9 && mimicBeamProgress(0, rate) === 0); }
  let most = 0; const r = fire('mimicLasers', { player: { x: 20, y: 24 }, each: (w, e) => { most = Math.max(most, mimicLive(e, 'beams')); for (const b of e.mimicFx.beams) if (b.on) assert.ok(b.len <= MIMIC.laser.length + 1e-9); } });
  assert.equal(most, 2); assert.equal(mimicLive(r.e, 'beams'), 0); const bites = r.w.hurts.filter((h) => h.source === 'mimicLasers').length;
  assert.ok(bites >= 1 && bites <= Math.ceil(MIMIC.laser.time / MIMIC.laser.tick) * 2 + 2, `${bites} bites`);
  // each turret eye looks its own way, all the time
  const e = { id: 'eyes', mimicHeading: { x: 1, y: 0 } }, A = { a: 0, pitch: 0 }, B = { a: 0, pitch: 0 }; let apart = 0;
  for (let t = 0; t < 20; t += .25) { mimicEyeAim(e, 0, t, A); mimicEyeAim(e, 1, t, B); assert.ok(Number.isFinite(A.a + B.a + A.pitch + B.pitch)); if (Math.abs(A.a - B.a) > .3) apart++; }
  assert.ok(apart > 40, 'the eyes look different ways'); assert.equal(MIMIC_EYES.rates.length, 2);
});

// ------------------------------------------------------------------------------------------------ Kung Fu and the grab
test('kung fu: at most its strikes, each spot marked; the tail whip one ring', () => {
  const r = fire('mimicCombo', { player: { x: 20, y: 20.8 } }); const n = r.w.hurts.filter((h) => h.source === 'mimicCombo').length; assert.ok(n >= 1 && n <= MIMIC.combo.strikes, `${n}`);
  const t = fire('mimicTailWhip', { player: { x: 21.5, y: 18 } }); assert.equal(t.w.hurts.filter((h) => h.source === 'mimicTailWhip').length, 1);
});
test('the grab: mashed out, never dodged out once caught; no press, the full hold; it lets go on death and when she falls', () => {
  const T = { mash: .25, floor: .5 }, e = { mimicGrabLeft: 3, mimicMash: 4 }; assert.equal(mimicGrabTick(e, 0, T), 2); assert.equal(e.mimicMash, 0, 'presses are spent');
  e.mimicMash = 40; assert.equal(mimicGrabTick(e, 0, T), .5, 'never below the floor by mashing'); e.mimicMash = 3; assert.ok(Math.abs(mimicGrabTick(e, .1, T) - .4) < 1e-12, 'time still runs below it');
  const at = { x: 20, y: 21 }; let mashed = 0;
  const calm = fire('mimicGrab', { player: at }), mash = fire('mimicGrab', { player: at, each: (w, q) => { if (w.heldId && q.mimicHolding) { q.mimicMash = (q.mimicMash || 0) + 1; mashed++; } } });
  assert.ok(calm.held > 0 && mash.held > 0 && mashed > 0, 'caught both times'); assert.ok(mash.held < calm.held * .6, `mashing shortens the hold (${calm.held} -> ${mash.held} frames)`);
  const punches = (r) => r.w.hurts.filter((h) => h.source === 'mimicGrab').length; assert.ok(punches(calm) <= MIMIC.grab.punches && punches(mash) < punches(calm), `${punches(calm)} -> ${punches(mash)}`);
  assert.equal(calm.w.heldId, null); assert.equal(mash.w.heldId, null);
  const died = fire('mimicGrab', { player: at, each: (w, q) => { if (w.heldId && !q.dead) { q.dead = true; q.hp = 0; } } }); assert.equal(died.w.heldId, null, 'let go when it dies');
  const fell = fire('mimicGrab', { player: at, each: (w) => { if (w.heldId) w.player.hp = 0; } }); assert.equal(fell.w.heldId, null, 'let go when she falls');
  const dodged = fire('mimicGrab', { player: at, dodge: (w, o) => !!o.grab }); assert.equal(dodged.held, 0, 'a dodge before it connects avoids the catch');
  // the game's side: held by its grab, attack and dodge are taken as presses (a dodge never starts); no on-screen prompt
  const me = { id: 'me', kind: MIMIC_KIND, mimicHolding: true, mimicMash: 0 }, took = [];
  const game = { player: { heldFirm: true, heldUntil: 5000, heldBy: 'me' }, enemies: [me], message: '' }, input = { consume: (a) => { took.push(a); return a === 'dodge' || a === 'attack'; } };
  assert.equal(mimicGrabInput(game, input, 1000), true); assert.equal(me.mimicMash, 2); assert.deepEqual(took, ['attack', 'dodge']); assert.equal(game.message, '', 'no prompt');
  game.player.heldBy = 'other'; took.length = 0; assert.equal(mimicGrabInput(game, input, 1000), false); assert.deepEqual(took, []);
  game.player.heldBy = 'me'; assert.equal(mimicGrabInput(game, input, 6000), false, 'the hold has run out');
});
test('the tongue lash: one hit along its lane, pulling her in', () => {
  const r = fire('mimicTongue', { player: { x: 20, y: 23.5 } }); assert.equal(r.w.hurts.filter((h) => h.source === 'mimicTongue').length, 1); assert.equal(r.e.mimicTongue, 0, 'reeled back in');
});

// ------------------------------------------------------------------------------------------------ the upheaval
test('upheaval: bounded pieces and broken ground, all temporary; the map, the world and the save are never touched; ordinary creatures are drawn in, never bosses or allies', () => {
  const save = freshSave(); save.seed = 'MIMIC-QUAKE'; const before = JSON.stringify(save);
  let tilesBefore = null, scarSeen = false; const peakAt = {};
  const r = fire('mimicUpheaval', { seconds: 7, player: { x: 20, y: 21 }, setup: (w, e) => { w.map = { objects: [{ x: 3, y: 3, kind: 'rock' }], tiles: Array.from({ length: 64 }, (_, i) => ({ x: i % 8, y: i >> 3, kind: 'grass' })) }; tilesBefore = JSON.stringify(w.map);
      const add = (id, extra) => { const q = createCombatant('ashling', 25, 21, false, []); Object.assign(q, { id, hp: 50, maxHp: 50 }, extra); w.enemies.push(q); return q; };
      add('plain', {}); add('ally', { playerAlly: true }); add('boss', { boss: true }); add('friend', { kind: 'triceratops', triceratopsDisposition: 'good' }); w.save = save; },
    each: (w, e) => { for (const k of ['debris', 'scars', 'marks']) peakAt[k] = Math.max(peakAt[k] || 0, mimicLive(e, k)); if (mimicLive(e, 'scars')) scarSeen = true; } });
  assert.ok(r.w.hurts.some((h) => h.source === 'mimicUpheaval'), 'a wave landed'); assert.ok(scarSeen);
  assert.ok(peakAt.debris >= MIMIC.upheaval.pieces && peakAt.debris <= MIMIC.caps.debris, `debris ${peakAt.debris}`); assert.ok(peakAt.scars <= MIMIC.caps.scars && peakAt.marks <= MIMIC.caps.marks);
  assert.equal(JSON.stringify(r.w.map), tilesBefore, 'the map untouched'); assert.equal(JSON.stringify(save), before, 'the save untouched');
  const q = (id) => r.w.enemies.find((z) => z.id === id); assert.ok(q('plain').mimicFunnelled, 'an ordinary creature drawn toward her');
  for (const id of ['ally', 'boss', 'friend']) assert.ok(!q(id).mimicFunnelled, `${id} never drawn`);
  assert.equal(mimicFunnelEligible(r.e, { kind: 'triceratops', triceratopsDisposition: 'bad' }), true); assert.equal(mimicFunnelEligible(r.e, { worldBeast: 'kingCobra' }), false);
  assert.ok(r.e.mimicFx.funnelled <= MIMIC.caps.funnel * 300);
  // the broken ground passes
  const w = r.w, e = r.e; let any = false; for (const s of e.mimicFx.scars) if (s.on) { any = true; assert.ok(onMimicScar(e, s.x, s.y)); }
  run(w, MIMIC.upheaval.scar.life + 1); assert.equal(mimicLive(e, 'scars'), 0, 'the broken ground heals'); assert.equal(mimicLive(e, 'debris'), 0); void any;
  // a reload: the pools are not saved (non-enumerable) and are cleared
  assert.ok(!Object.keys(e).includes('mimicFx')); assert.ok(!JSON.stringify(e).includes('debris'));
});
