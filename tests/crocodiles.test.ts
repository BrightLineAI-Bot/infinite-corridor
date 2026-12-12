// The crocodiles (Tim, 2026-12-11): the Loamwake (mire-croc.ts), a living crocodile that swims through soft ground, and the Augerjaw
// (iron-croc.ts), a mechanical one with a drill and a VTOL tail, on one shared burrow (croc-burrow.ts), its game hooks (croc-hooks.ts) and
// their art in both views (croc-render.ts, close-view-beast-croc.ts). Headless duels in the pack arena (tests/pachy-harness.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { MIRE_KIND, IRON_KIND, CROC_KINDS, LESSER_BEASTS, CROC_GROUND, CROC_CAPS, CROC_SAVE, crocGround, crocBurrowAt, crocStepOk, crocPools, crocLive, crocStruck, crocWindowExtra, crocHeading,
  crocGrabTick, resetCrocRuntime, tuneCroc, ensureCrocState, noteCrocSlain, crocSlainBefore, crocSinkOf, crocBellyOf, crocPoseDefaults } from '../src/croc-burrow.ts';
import { MIRE, MIRE_ATTACKS, MIRE_MOVES, MIRE_GRABS, MIRE_CROCS, mireCrocSpawns } from '../src/mire-croc.ts';
import { IRON, IRON_ATTACKS, IRON_MOVES, IRON_GRABS, IRON_CROCS, ironCrocSpawns, ironMachineGround } from '../src/iron-croc.ts';
import { crocWorld, crocMayStep, crocGrabInput, crocLandHit, crocSlain } from '../src/croc-hooks.ts';
import { drawCroc, drawCrocGround, crocHeldLift, CROC_DANGER, CROC_NODES, CROC_FORM, crocNodes, crocLegJoints, crocAirFor } from '../src/croc-render.ts';
import { crocMesh, crocLook, CROC_SKELETON, CROC_LEGS, CROC_RIG, createCrocTrack, sampleCroc, drawCrocCloseFx } from '../src/close-view-beast-croc.ts';
import { CLOSE_VIEW_BEASTS, closeViewBeastAllowance } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, PACK_KINDS, BOSS_POISE, staggerClass, bossPoiseOf, tuneGatePredator, DANGER } from '../src/monster-pack.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS } from '../src/world-beasts.ts';
import { RULES as MARGIN_RULES } from '../src/marginalia.ts';
import { ECHOES } from '../src/echoes.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale, wayfarerTuned } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const KINDS = [[MIRE_KIND, MIRE, MIRE_ATTACKS, MIRE_MOVES, MIRE_GRABS], [IRON_KIND, IRON, IRON_ATTACKS, IRON_MOVES, IRON_GRABS]];
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in a crocodile'); }; try { return fn(); } finally { Math.random = r; } };
// A headless world: soft ground everywhere unless `rock(x, y)` says (the Loamwake cannot swim rock; the Augerjaw can); stuns, slows, a carry.
function world(o = {}) {
  const w = arena({ player: o.player || { x: 20, y: 21.5 }, dodge: o.dodge });
  Object.assign(w, { stuns: [], slows: [], pulls: 0 });
  w.crocBurrow = (e, x, y) => !(o.rock && o.rock(x, y)) || e.kind === IRON_KIND;
  w.move = (e, dx, dy) => { const x = e.x + dx, y = e.y + dy; if (!w.open(x, y) || (e.croc && e.crocState === 'under' && !w.crocBurrow(e, x, y))) return false; e.x = x; e.y = y; return true; };
  w.carry = (x, y) => { w.player.x = x; w.player.y = y; };
  w.stun = (s) => { w.stuns.push({ s, t: w.now }); };
  w.slow = (k, s) => { w.slows.push({ k, s, t: w.now }); };
  w.pull = () => { w.pulls++; };
  return w;
}
function croc(w, kind, o = {}) { return beast(w, kind, { id: o.id || kind, x: 20, y: 18, hp: o.hp ?? 1e6, damage: o.damage ?? 100, extra: { croc: true } }); }
// One move alone (every other left out), from `state` ("up" or "under"); the fight clock past its first seconds.
function fire(kind, id, { seconds = 8, player, dodge, each, setup, state = 'up', rock } = {}) {
  const w = world({ player, dodge, rock }), e = croc(w, kind); e.packAttacks = [id]; crocPools(e).fight = 5; e.crocState = state; setup?.(w, e);
  run(w, seconds, (t) => each?.(w, e, e.pack, t)); return { w, e };
}
const by = (w, id) => w.hurts.filter((h) => h.source === id);
// Anything marked on the ground or in the air right now: the move's telegraph, a hazard's warning, the laser's wedge, a crack about to fall.
const marked = (e) => { const F = e.crocFx, s = e.pack; return !!s?.tele || F.hz.some((q) => q.on && q.warn > 0) || (F.beam.on && F.beam.warn > 0) || F.cracks.some((q) => q.on && q.t >= q.delay && !q.down); };

// ------------------------------------------------------------------------------------------------ the catalogue
test('the creatures: unique pack entries outside the ordinary roster, the world beasts and the Echoes; their moves, poise and stagger class', () => {
  assert.deepEqual(CROC_KINDS, [MIRE_KIND, IRON_KIND]); assert.ok(LESSER_BEASTS.includes('landCrab') && LESSER_BEASTS.includes(MIRE_KIND) && LESSER_BEASTS.includes(IRON_KIND));
  for (const [kind, T, A, moves, grabs] of KINDS) {
    const d = MONSTER_PACK[kind]; assert.ok(d.unique && d.prototypeOnly && d.noEcho && !PACK_KINDS.includes(kind), `${kind}: never in an ordinary pool`);
    assert.deepEqual(d.attacks, moves); for (const id of Object.keys(A)) assert.equal(ATTACK_MODULES[id], A[id], id);
    assert.ok(!WORLD_BEASTS[kind] && !WORLD_BEAST_IDS.includes(kind)); assert.equal(ECHOES[kind]?.name, kind === 'mireCroc' ? 'Mire Walk' : 'Auger Leap', 'its Echo is its passive (beast-passives.ts, 2026-12-12)');
    assert.ok(BOSS_POISE[kind]); assert.ok(bossPoiseOf({ kind, croc: true }));
    for (const id of moves) { const a = A[id]; assert.ok(a.windup >= .5, `${id}: a readable wind-up`); assert.ok(a.text && a.name, id); }
    for (const id of grabs) assert.ok(A[id].tags.includes('grab'));
    assert.equal(T.profile.hpShare, 1); assert.equal(T.profile.damageShare, 1.22);
  }
  assert.equal(staggerClass({ croc: true }), 'boss'); assert.equal(Object.keys(MONSTER_PACK).at(-1), 'pachy', 'the Pachydomus stays last');
  assert.equal(MIRE.profile.name, 'The Loamwake'); assert.equal(IRON.profile.name, 'The Augerjaw');
  // original names and words only
  const words = JSON.stringify([MIRE, IRON, MIRE_ATTACKS, IRON_ATTACKS, MONSTER_PACK.mireCroc, MONSTER_PACK.ironCroc]);
  assert.ok(!/godzilla|mecha-|mechag|elesh|norn|phyrex|compleat|xenomorph/i.test(words), 'no borrowed monster');
  // the mechanical one has no log or rock; the living one no drill, laser or thruster
  assert.ok(!IRON_MOVES.some((id) => /disguise|log$|rock$/i.test(id)) && !MIRE_MOVES.some((id) => /drill|laser|rocket|hover/i.test(id)));
});

// ------------------------------------------------------------------------------------------------ the ground it swims
test('the ground: soft ground swims for both, rock only for the Augerjaw; roads, buildings, frozen ground, water and voids for neither', () => {
  const t = (kind, extra = {}) => ({ kind, elev: 0, ...extra });
  for (const k of ['grass', 'sand', 'bogGround', 'mireWater', 'alienMoss', 'forestFloor']) assert.equal(crocGround(t(k)), 'soft', k);
  for (const k of ['mountainRock', 'karstStone', 'marrowPlate']) assert.equal(crocGround(t(k)), 'rock', k);
  for (const k of ['cityCobble', 'mountainTrail', 'bridge', 'oldRoad']) assert.equal(crocGround(t(k)), 'built', k);
  for (const k of ['glacierIce', 'snowField', 'frozenPond']) assert.equal(crocGround(t(k)), 'frozen', k);
  for (const k of ['ocean', 'lava', 'abyss']) assert.equal(crocGround(t(k)), 'none', k);
  assert.equal(crocGround(t('grass', { structure: true })), 'built'); assert.equal(crocGround(t('grass', { blocked: true })), 'none');
  const map = (kind) => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind, elev: 0 })) });
  for (const [kind, soft, rock] of [[MIRE_KIND, true, false], [IRON_KIND, true, true]]) {
    assert.equal(crocBurrowAt(map('grass'), 32, 10, 10, kind), soft); assert.equal(crocBurrowAt(map('mountainRock'), 32, 10, 10, kind), rock, `${kind} on rock`);
    for (const k of ['cityCobble', 'snowField', 'ocean']) assert.equal(crocBurrowAt(map(k), 32, 10, 10, kind), false, `${kind} on ${k}`);
    // the game's step: under the ground only onto ground it may swim; up top anywhere the game allows
    assert.equal(crocStepOk({ kind, crocState: 'under' }, map('cityCobble'), 32, 10, 10), false); assert.equal(crocStepOk({ kind, crocState: 'up' }, map('cityCobble'), 32, 10, 10), true);
    assert.equal(crocMayStep({ kind, crocState: 'under' }, map('grass'), 32, 10, 10), true);
  }
  // its own mud counts as ground it swims
  const e = { kind: MIRE_KIND, crocState: 'under' }; const F = crocPools(e); Object.assign(F.hz[0], { on: true, kind: 'mud', x: 10, y: 10, r: 2, warn: 0 });
  assert.equal(crocBurrowAt(map('cityCobble'), 32, 10.5, 10, MIRE_KIND, F), true);
});

// ------------------------------------------------------------------------------------------------ the burrow
test('the burrow: it dives after a while up top, swims under, and comes up before ground it cannot swim; slower up top, faster under', () => {
  for (const [kind, T] of [[MIRE_KIND, MIRE], [IRON_KIND, IRON]]) {
    const w = world({ player: { x: 20, y: 30 } }), e = croc(w, kind); e.packAttacks = []; const seen = new Set(); let underSpeed = 0, upSpeed = 0;
    run(w, 12, () => { seen.add(e.crocState); if (e.crocState === 'under') underSpeed = e.speedMultiplier; if (e.crocState === 'up') upSpeed = e.speedMultiplier; });
    for (const s of ['up', 'dive', 'under']) assert.ok(seen.has(s), `${kind}: ${s} (${[...seen]})`);
    assert.ok(underSpeed > upSpeed, `${kind}: faster under (${underSpeed} > ${upSpeed})`); assert.ok(underSpeed < 3 && upSpeed > .3, 'its speed never compounds');
    assert.ok(Math.abs(underSpeed / upSpeed - T.burrow.underSpeed / T.burrow.upSpeed) < 1e-9);
  }
  // the Loamwake swimming toward rock comes up before it (the Augerjaw swims on)
  for (const [kind, rises] of [[MIRE_KIND, true], [IRON_KIND, false]]) {
    const w = world({ player: { x: 20, y: 30 }, rock: (x, y) => y > 22 }), e = croc(w, kind); e.packAttacks = []; e.crocState = 'under'; let rose = false;
    run(w, 4, () => { if (e.crocState === 'rise') rose = true; if (e.crocState === 'under') assert.ok(e.y <= 22.6 || kind === IRON_KIND, `${kind} under rock at ${e.y}`); });
    assert.equal(rose, rises, kind);
  }
});

test('its strikes: an eye hit under the ground brings it up stunned; up top a charged hit to the Loamwake\'s head flips it (the belly window), any other blow sends it under again', () => {
  const hit = (w, e, charged, from) => { e.hp -= 10; crocStruck(e, charged, from.x, from.y); };
  // under: an eye hit surfaces it, stunned (once per eyeGap)
  for (const [kind, T] of [[MIRE_KIND, MIRE], [IRON_KIND, IRON]]) {
    const w = world({ player: { x: 20, y: 21 } }), e = croc(w, kind); e.packAttacks = []; e.crocState = 'under'; run(w, .1);
    hit(w, e, false, w.player); run(w, .05); assert.equal(e.crocState, 'stun', kind); assert.ok(w.said.includes(T.text.surfaced));
    run(w, T.burrow.stun + .2); assert.equal(e.crocState, 'up', `${kind}: up after its stun`);
  }
  // up top, charged, before its head: the Loamwake flips onto its back; its belly takes windowMult × the blow
  { const w = world({ player: { x: 20, y: 20 } }), e = croc(w, MIRE_KIND); e.packAttacks = []; e.crocHeading = { x: 0, y: 1 }; run(w, .1);
    hit(w, e, true, w.player); run(w, .05); assert.equal(e.crocState, 'flip'); assert.ok(w.said.includes(MIRE.text.flipped)); assert.ok(crocBellyOf(e) > 0);
    assert.equal(crocWindowExtra(e, 100), Math.round(100 * (MIRE.burrow.windowMult - 1)));
    run(w, MIRE.burrow.flip + MIRE.burrow.right + .2); assert.equal(e.crocState, 'up'); assert.equal(crocWindowExtra(e, 100), 0, 'no window once it is up'); }
  // charged from behind its head: no flip; uncharged up top: it dives soon after
  { const w = world({ player: { x: 20, y: 16 } }), e = croc(w, MIRE_KIND); e.packAttacks = []; e.crocHeading = { x: 0, y: 1 }; run(w, MIRE.burrow.minUp + .1); e.crocHeading = { x: 0, y: 1 };
    hit(w, e, true, w.player); run(w, .05); assert.notEqual(e.crocState, 'flip', 'a blow to its flank or tail never flips it');
    run(w, MIRE.burrow.hitDive + .3); assert.ok(e.crocState === 'dive' || e.crocState === 'under', `it goes under (${e.crocState})`); }
  // the Augerjaw never flips from a head blow; a charged hit while it hovers knocks it down, stalled
  { const w = world({ player: { x: 20, y: 20 } }), e = croc(w, IRON_KIND); e.packAttacks = []; e.crocHeading = { x: 0, y: 1 }; run(w, .1);
    hit(w, e, true, w.player); run(w, .05); assert.notEqual(e.crocState, 'flip'); }
  { let downed = false, air = 0; const r = fire(IRON_KIND, 'ironHover', { player: { x: 20, y: 22.5 }, seconds: 6, each: (w, e, s) => { if (!downed && s.attack === 'ironHover' && s.data?.stage === 'hover') { air = e.crocAir; downed = true; e.hp -= 10; crocStruck(e, true, w.player.x, w.player.y); } } });
    assert.ok(downed && air > 1, 'it hovered'); assert.ok(r.w.said.includes(IRON.text.flipped)); assert.equal(r.e.crocAir, 0); assert.equal(r.e.crocFold, 0); }
  { const w = world(), e = croc(w, IRON_KIND); e.crocState = 'flip'; assert.equal(crocWindowExtra(e, 100), Math.round(100 * (IRON.burrow.windowMult - 1))); }
});

// ------------------------------------------------------------------------------------------------ the moves
const CASES = {
  mireBite: [{ x: 20, y: 19.9 }, 'up', 'mireBite'], mireLunge: [{ x: 20, y: 21 }, 'up', 'mireLunge'], mireSinkhole: [{ x: 20, y: 22.5 }, 'under', 'mireSinkhole'],
  mireBreach: [{ x: 20, y: 22.5 }, 'under', 'mireBreach'], mireRoll: [{ x: 20, y: 21 }, 'up', 'mireRoll'], mireDisguise: [{ x: 20, y: 24 }, 'up', 'mireDisguise'],
  ironBite: [{ x: 20, y: 19.9 }, 'up', 'ironBite'], ironDrill: [{ x: 20, y: 22.5 }, 'up', 'ironDrill'], ironLaser: [{ x: 20, y: 22.5 }, 'up', 'ironLaser'],
  ironRockets: [{ x: 20, y: 22.5 }, 'up', 'ironRockets'], ironHover: [{ x: 20, y: 22.5 }, 'up', 'ironRockets'], ironClamp: [{ x: 20, y: 21 }, 'up', 'ironClamp'], ironDecoy: [{ x: 20, y: 24 }, 'up', 'ironDecoy'],
};
// she walks up to a disguise; she stands behind a tail sweep; she steps onto a jaw trap
const walkIn = (w, e, s, t) => { if (t > 1.2) { const dx = e.x - w.player.x, dy = e.y - w.player.y, d = Math.hypot(dx, dy); if (d > 1.2) { w.player.x += dx / d * .1; w.player.y += dy / d * .1; } } };
const behind = (w, e, s) => { if (s.attack && s.phase === 'windup' && !s.data.placed) { s.data.placed = true; const h = crocHeading(e); w.player.x = e.x - h.x * 1.4; w.player.y = e.y - h.y * 1.4; } };
const ontoTrap = (w, e) => { const q = e.crocFx.hz.find((z) => z.on && z.kind === 'trap' && !(z.warn > 0)); if (q) { w.player.x = q.x; w.player.y = q.y; } };
const STEER = { mireDisguise: walkIn, ironDecoy: walkIn, mireTail: behind, ironTail: behind, mireJawTrap: ontoTrap };
test('every move is marked in DANGER pink (or on the ground) before it lands, lands on a Wayfarer who stays, and misses one who dodges', () => {
  assert.equal(CROC_DANGER.fill, DANGER.fill); assert.equal(CROC_DANGER.edge, DANGER.edge);
  const all = { ...CASES, mireTail: [{ x: 20, y: 21 }, 'up', 'mireTail'], ironTail: [{ x: 20, y: 21 }, 'up', 'ironTail'], mireJawTrap: [{ x: 20, y: 23 }, 'up', 'mireJawTrap'] };
  for (const [id, [player, state, hurt]] of Object.entries(all)) {
    const kind = id.startsWith('mire') ? MIRE_KIND : IRON_KIND; let markedBeforeHit = false, sawMark = false;
    const r = fire(kind, id, { player: { ...player }, state, each: (w, e, s, t) => { STEER[id]?.(w, e, s, t); if (marked(e)) sawMark = true; if (!w.hurts.length && sawMark) markedBeforeHit = true; } });
    assert.ok(by(r.w, hurt).length > 0, `${id}: it lands (${r.w.hurts.map((h) => h.source)})`); assert.ok(markedBeforeHit, `${id}: marked before the first hurt`);
    const d = fire(kind, id, { player: { ...player }, state, dodge: () => true, each: (w, e, s, t) => STEER[id]?.(w, e, s, t) });
    assert.equal(d.w.hurts.length, 0, `${id}: a dodge takes none`); assert.equal(d.w.heldId, null);
  }
});
test('Liquefy: a marked patch turns to mud (no damage, no tile changed); she is slowed in it, it swims it faster; at most two patches', () => {
  const r = fire(MIRE_KIND, 'mireLiquefy', { player: { x: 20, y: 22 }, seconds: 3, each: (w, e) => { const q = e.crocFx.hz.find((z) => z.on && z.kind === 'mud'); if (q && q.warn > 0) assert.ok(!w.slows.length, 'no slow while it is only marked'); } });
  assert.equal(r.w.hurts.length, 0); assert.ok(r.w.slows.length > 0 && r.w.slows.every((s) => s.k === MIRE.mud.slow)); assert.ok(crocLive(r.e, 'hz', 'mud') <= MIRE.liquefy.max);
  assert.ok(MIRE.mudSpeed === undefined && MIRE.burrow.mudSpeed > 1);
});
test('Sinkhole: the funnel round her pulls (a pull, never a grab) before the jaws burst at its middle', () => {
  let pulledBefore = false; const r = fire(MIRE_KIND, 'mireSinkhole', { player: { x: 20, y: 22.5 }, state: 'under', each: (w) => { if (w.player.x < 21) w.player.x += .02; if (w.pulls && !w.hurts.length) pulledBefore = true; } });
  assert.ok(pulledBefore); assert.equal(r.w.heldId, null); assert.equal(by(r.w, 'mireSinkhole').length, 1);
});
test('Collapsing Tunnels: cracks along its tunnels cave in later, each marked a beat first; more stand as the fight goes on, never past the cap', () => {
  const w = world({ player: { x: 20, y: 30 } }), e = croc(w, MIRE_KIND); e.packAttacks = []; e.crocState = 'under'; let max = 0, warned = 0, fell = 0;
  run(w, 60, (t) => { w.player.x = 20 + Math.cos(t * .5) * 8; w.player.y = 20 + Math.sin(t * .5) * 8; e.crocState = 'under'; e.crocT = 0;
    const F = e.crocFx; max = Math.max(max, crocLive(e, 'cracks')); for (const q of F.cracks) { if (q.on && q.t >= q.delay && !q.down) warned++; if (q.down) fell++; } });
  assert.ok(warned > 0 && fell > 0, 'marked, then fallen'); assert.ok(max <= CROC_CAPS.cracks, `${max} cracks`); assert.ok(max > MIRE.crack.base - 1);
  assert.equal(IRON.crack, null, 'the Augerjaw leaves sparks, not cracks');
});
test('the VTOL hover: the tail folds down, it lifts off over a marked burning column, strafes with rockets and its laser, and lands on a marked ring', () => {
  const stages = []; let maxAir = 0, folded = false, colMarked = false;
  fire(IRON_KIND, 'ironHover', { player: { x: 20, y: 22.5 }, seconds: 10, each: (w, e, s) => { if (s.attack === 'ironHover') { const st = s.data.stage; if (stages.at(-1) !== st) stages.push(st); }
    maxAir = Math.max(maxAir, e.crocAir); if (e.crocFold >= 1) folded = true; if (e.crocFx.hz.some((q) => q.on && q.kind === 'column' && q.warn > 0)) colMarked = true; } });
  assert.deepEqual(stages.slice(0, 4), ['fold', 'lift', 'hover', 'land']); assert.ok(folded && colMarked); assert.ok(Math.abs(maxAir - IRON.hover.height) < .15);
});

// ------------------------------------------------------------------------------------------------ the grabs (mash-out only, no prompt)
const GRAB_AT = { mireRoll: { x: 20, y: 21 }, ironClamp: { x: 20, y: 21 } };
test('mashing out: attack or dodge presses shorten either hold; mashed in time she slips free before the end blow; no prompt is shown', () => {
  for (const [kind, T, G] of [[MIRE_KIND, MIRE, MIRE.roll], [IRON_KIND, IRON, IRON.clamp]]) { const e = { crocGrabLeft: 2, crocMash: 3 }; assert.equal(crocGrabTick(e, 0, G), Math.max(Math.min(2, G.floor), 2 - 3 * G.mash)); assert.equal(e.crocMash, 0); }
  for (const [id, T] of [['mireRoll', MIRE], ['ironClamp', IRON]]) {
    const kind = id.startsWith('mire') ? MIRE_KIND : IRON_KIND, G = id === 'mireRoll' ? T.roll : T.clamp;
    const full = fire(kind, id, { player: { ...GRAB_AT[id] } }); assert.equal(by(full.w, id).length, G.ticks + 1, `${id}: every blow and the end`); assert.ok(full.w.said.includes(T.text.thrown)); assert.ok(full.w.stuns.length);
    const r = fire(kind, id, { player: { ...GRAB_AT[id] }, each: (w, e) => { if (e.crocHolding) e.crocMash = (e.crocMash || 0) + 1; } });
    assert.ok(r.w.said.includes(T.text.slipped), `${id}: slipped free`); assert.equal(r.w.heldId, null); assert.ok(!r.w.said.includes(T.text.thrown), 'no end blow');
    assert.ok(by(r.w, id).length < G.ticks + 1, `${id}: fewer blows`);
    for (const t of [...r.w.said, ...full.w.said]) assert.ok(!/mash|press|tap/i.test(t), 'no mash prompt');
  }
});
test('a grab always lets go: on its death, when she falls (the hold ends), after a reload and at the hold\'s end', () => {
  for (const id of ['mireRoll', 'ironClamp']) {
    const kind = id.startsWith('mire') ? MIRE_KIND : IRON_KIND;
    let killed = false; const d = fire(kind, id, { player: { ...GRAB_AT[id] }, seconds: 5, each: (w, e) => { if (e.crocHolding && !killed) { killed = true; e.hp = 0; e.dead = true; } } });
    assert.ok(killed); assert.equal(d.w.heldId, null, `${id}: let go when it dies`); assert.ok(!d.e.crocHolding);
    let cut = false, after = 0; const f = fire(kind, id, { player: { ...GRAB_AT[id] }, seconds: 5, each: (w, e) => { if (e.crocHolding && !cut) { cut = true; w.heldId = null; after = by(w, id).length; } } });
    assert.ok(cut); assert.equal(by(f.w, id).length, after, `${id}: no blow once the hold is gone`); assert.ok(!f.e.crocHolding);
    let reloaded = false; const g = fire(kind, id, { player: { ...GRAB_AT[id] }, seconds: 3, each: (w, e) => { if (e.crocHolding && !reloaded) { reloaded = true; e.pack = null; resetCrocRuntime(e); } } });
    assert.ok(reloaded); assert.equal(g.w.heldId, null, `${id}: let go after a reload`); assert.ok(!g.e.crocHolding);
    let longest = 0, since = null; fire(kind, id, { player: { ...GRAB_AT[id] }, seconds: 8, each: (w) => { if (w.heldId) { since ??= w.now; longest = Math.max(longest, w.now - since); } else since = null; } });
    const G = id === 'mireRoll' ? MIRE.roll : IRON.clamp; assert.ok(longest > 0 && longest / 1000 <= G.lift + G.ticks * G.every + .2, `${id}: held ${longest} ms at most`);
  }
});

// ------------------------------------------------------------------------------------------------ determinism, bounds, power
test('determinism and bounds: the same fight twice is the same fight (no Math.random); every pool stays within its cap; a varied fight', () => {
  for (const kind of CROC_KINDS) {
    const one = () => noRandom(() => { const w = world({ player: { x: 20, y: 24 } }), e = croc(w, kind); const log = [];
      run(w, 60, (t) => { const r = 2.6 + 2.2 * Math.sin(t * .23); w.player.x = e.x + Math.cos(t * .6) * r; w.player.y = e.y + Math.sin(t * .6) * r; if (e.pack.attack && log.at(-1) !== e.pack.attack + e.pack.seq) log.push(e.pack.attack + e.pack.seq);
        for (const k of Object.keys(CROC_CAPS)) assert.ok(crocLive(e, k) <= CROC_CAPS[k], `${kind} ${k}`); for (const k of Object.keys(CROC_CAPS)) assert.ok(e.crocFx[k].length <= CROC_CAPS[k]); });
      return { log, hurts: w.hurts.map((h) => `${h.source}:${h.amount}:${h.t.toFixed(0)}`), at: [e.x.toFixed(4), e.y.toFixed(4)] }; });
    const a = one(), b = one(); assert.deepEqual(a, b, kind); const kinds = new Set(a.log.map((x) => x.replace(/\d+$/, ''))); assert.ok(kinds.size >= 5, `${kind}: a varied fight: ${[...kinds]}`);
  }
});
test('their power: a Margin Warden\'s health and +22% of a Warden\'s blow, early to endgame; the big hits outweigh the chip moves; the beasts\' regional ramp, never Torment', () => {
  for (const kind of CROC_KINDS) for (const points of [0, 110, 460, 1400]) { const s = freshSave(); s.statPoints = points; const P = (kind === MIRE_KIND ? MIRE : IRON).profile;
    const rev = tuneGatePredator(Object.assign(createCombatant('gateRevenant', 0, 0, false, []), { gatePredator: true }), s, characterStats(s));
    const c = tuneCroc(createCombatant(kind, 0, 0, false, []), rev, MARGIN_RULES.warden.revenantShare);
    assert.equal(c.maxHp, Math.round(rev.maxHp * MARGIN_RULES.warden.revenantShare), `${kind} ${points}`); assert.equal(c.damage, Math.round(rev.damage * MARGIN_RULES.warden.revenantShare * P.damageShare));
    assert.ok(c.croc && !c.boss && c.packName === P.name && c.crocBaseSpeed > 0); }
  const R = MIRE.roll, C = IRON.clamp;
  const big = [MIRE_ATTACKS.mireSinkhole.damage, MIRE.breach.flopShare * MIRE_ATTACKS.mireBreach.damage, R.ticks * R.share + R.end, MIRE_ATTACKS.mireDisguise.damage, MIRE_ATTACKS.mireJawTrap.damage,
    IRON_ATTACKS.ironDrill.damage, C.ticks * C.share + C.end, IRON_ATTACKS.ironDecoy.damage];
  const chip = [MIRE_ATTACKS.mireBite.damage, MIRE_ATTACKS.mireTail.damage, MIRE.crack.share, IRON_ATTACKS.ironBite.damage, IRON_ATTACKS.ironTail.damage, IRON.rockets.share * IRON_ATTACKS.ironRockets.damage, IRON.hover.column.share * IRON_ATTACKS.ironHover.damage];
  for (const b of big) assert.ok(b >= 1, `big ${b}`); for (const c of chip) assert.ok(c <= .5, `chip ${c}`);
  assert.ok(wayfarerTuned({ croc: true }));
  const q = (ring) => ({ ring, hpMultiplier: 3, damageMultiplier: 2, xpMultiplier: 1 }), at = (ring) => regionalScale({ croc: true, hp: 100, maxHp: 100, damage: 10 }, q(ring));
  assert.deepEqual([at(50).maxHp, at(50).damage], [100, 10]); assert.deepEqual([at(400).maxHp, at(400).damage], [300, 20]);
});

// ------------------------------------------------------------------------------------------------ where they turn up
const flat = (kind = 'grass') => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind, elev: 0 })), objects: [], enemySpawns: [] });
test('the spawners: deterministic, version-pinned, soft ground (the Augerjaw rock too), never in towns or the sky, one lesser beast a section, at their odds', () => {
  for (const [kind, T, lay] of [[MIRE_KIND, MIRE_CROCS, mireCrocSpawns], [IRON_KIND, IRON_CROCS, ironCrocSpawns]]) {
    const map = flat(), before = structuredClone(map); let n = 0, two = 0, total = 0;
    for (let i = 0; i < 6000; i++) { const rx = 10 + (i % 80), ry = -40 + Math.floor(i / 80), L = lay(map, 'S', rx, ry, 1); total++;
      if (!L.length) continue; n++; if (L.length === 2) two++; assert.deepEqual(lay(map, 'S', rx, ry, 1), L);
      for (const q of L) { assert.equal(q.kind, kind); assert.ok(q.croc && !q.boss); assert.ok(q.id.startsWith(`S:${T.key}:v1:${rx}:${ry}:`)); assert.ok(q.x >= T.fromEdge && q.x <= 31 - T.fromEdge); }
      if (L.length === 2) assert.ok(Math.hypot(L[0].x - L[1].x, L[0].y - L[1].y) >= T.apart); }
    assert.deepEqual(map, before, 'the map is left alone');
    const rate = n / total; assert.ok(Math.abs(rate - T.perThousand / 1000) < .012, `${kind}: ${rate.toFixed(3)}`); assert.ok(two / n < .3, `${kind}: rarely a pair (${(two / n).toFixed(2)})`);
    const hit = (() => { for (let i = 0; ; i++) if (lay(map, 'S', 20 + i, 7, 1).length) return 20 + i; })();
    for (const v of [undefined, 0, 2]) assert.deepEqual(lay(map, 'S', hit, 7, v), [], `version ${v}: none`);
    for (const key of ['settlement', 'hamlet', 'farDomain', 'canopy', 'greatBuilding', 'keep', 'pentagon', 'underwater', 'skyland']) assert.deepEqual(lay({ ...map, [key]: true }, 'S', hit, 7, 1), [], key);
    for (let r = 0; r < T.minDepth; r++) for (let i = 0; i < 40; i++) assert.deepEqual(lay(map, `S${i}`, r, 0, 1), [], 'never near Ember Refuge');
    for (const other of LESSER_BEASTS) assert.deepEqual(lay({ ...map, enemySpawns: [{ kind: other, x: 2, y: 2 }] }, 'S', hit, 7, 1), [], `never beside a ${other}`);
    assert.deepEqual(lay(flat('cityCobble'), 'S', hit, 7, 1), [], 'no ground to swim, no crocodile'); assert.deepEqual(lay(flat('ocean'), 'S', hit, 7, 1), []);
    assert.equal(lay(flat('mountainRock'), 'S', hit, 7, 1).length > 0, kind === IRON_KIND, `${kind} on rock`);
  }
  // the Augerjaw: far more common in and near the machine regions
  let plain = 0, mech = 0; const home = { ...flat(), homeworld: true };
  for (let i = 0; i < 3000; i++) { const rx = 10 + (i % 60), ry = -30 + Math.floor(i / 60); if (ironCrocSpawns(flat(), 'M', rx, ry, 1).length) plain++; if (ironCrocSpawns(home, 'M', rx, ry, 1).length) mech++; }
  assert.ok(ironMachineGround(home, 'M', 3, 3) && !ironMachineGround(flat(), 'M', 30, -30)); assert.ok(Math.abs(mech / 3000 - IRON_CROCS.machinePerThousand / 1000) < .02, `${mech / 3000}`); assert.ok(mech > plain * 3);
  for (const b of IRON_CROCS.machineBiomes) assert.ok(ironMachineGround({ ...flat(), landscape: { biome: b } }, 'M', 30, -30), b);
});
function crocGame(seed, at, kind) {
  const s = freshSave(); s.seed = seed; s.maxHp = 1e7; const g = new Game(s, 0); g.rx = at[0]; g.ry = at[1]; g.loadArea('overworld', false);
  return { g, s, e: g.enemies.find((q) => q.kind === kind) };
}
const IN_GAME = [[MIRE_KIND, 'CROC-0', [28, -3], 'mireCrocVersion', MIRE_CROCS], [IRON_KIND, 'CROC-0', [8, -9], 'ironCrocVersion', IRON_CROCS]];
test('in the game: new ground pins them on the Atlas; spawned on ground they swim, tuned and named; ground seen before never gains one', () => {
  for (const [kind, seed, at, pin, T] of IN_GAME) {
    const { g, s, e } = crocGame(seed, at, kind); assert.ok(e, `${kind} on ${seed} ${at}`); assert.equal(s.atlas[`${at[0]},${at[1]}`][pin], T.version);
    assert.ok(crocBurrowAt(g.map, 32, e.x, e.y, kind)); assert.ok(e.croc && e.maxHp > 0 && !e.boss && e.crocBaseSpeed > 0); assert.equal(e.packName, (kind === MIRE_KIND ? MIRE : IRON).profile.name);
    assert.equal(g.enemies.filter((q) => LESSER_BEASTS.includes(q.kind)).every((q) => q.kind === kind), true, 'one lesser beast\'s kind a section');
    const old = freshSave(); old.seed = seed; old.atlas = { [`${at[0]},${at[1]}`]: { visited: true } }; old.explored = { [`${at[0]},${at[1]}`]: true };
    const o = new Game(old, 0); o.rx = at[0]; o.ry = at[1]; o.loadArea('overworld', false); assert.ok(!o.enemies.some((q) => q.kind === kind), `${kind}: old ground, none`); assert.ok(!o.save.atlas[`${at[0]},${at[1]}`][pin]);
  }
});
test('in the game: under the ground it steps only where it swims; held, attack and dodge presses count as mashes; a charged blow on its back takes the window\'s extra; it pays once and stays dead across a reload', () => {
  for (const [kind, seed, at] of IN_GAME) {
    const { g, s, e } = crocGame(seed, at, kind), w = g.packWorld(1 / 30, 1000);
    assert.equal(typeof w.crocBurrow, 'function'); assert.equal(w.crocBurrow(e, e.x, e.y), true);
    let hard = null; for (const t of g.map.tiles) if (!crocBurrowAt(g.map, 32, t.x, t.y, kind) && !t.blocked) { hard = t; break; }
    if (hard) { const c = { ...e, x: hard.x, y: hard.y, crocState: 'under' }; assert.equal(w.move(c, .01, 0), false, 'never under ground it cannot swim'); }
    const p = g.player, now = 2000; e.crocHolding = true; p.heldFirm = true; p.heldBy = e.id; p.heldUntil = now + 5000; e.crocMash = 0;
    const taken = []; const input = { consume: (a) => { if (a === 'attack' || a === 'dodge') { taken.push(a); return true; } return false; } };
    assert.ok(crocGrabInput(g, input, now)); assert.equal(e.crocMash, 2); assert.deepEqual(taken, ['attack', 'dodge']); e.crocHolding = false; p.heldUntil = 0;
    // the window: on its back (or stalled), a blow takes (windowMult - 1) × more; a charged one is reported
    e.crocState = 'flip'; const hp = e.hp = e.maxHp; const extra = crocLandHit(g, e, 40, { rr: 1 }); assert.equal(extra, Math.round(40 * ((kind === MIRE_KIND ? MIRE : IRON).burrow.windowMult - 1))); assert.equal(e.hp, hp - extra);
    assert.equal(e.crocFx.charged, true); e.crocState = 'up';
    crocSlain(g, e); assert.ok(crocSlainBefore(s, e.id)); assert.equal(noteCrocSlain(s, e.id), false, 'noted once'); assert.ok(!(p.heldUntil > now));
    e.hp = 0; e.dead = true; e.rewarded = true; g.save.session.areas = {};
    const r = new Game(deserializeSave(serializeSave(g.exportSnapshot(now))), now + 500); r.rx = at[0]; r.ry = at[1]; r.loadArea('overworld', false);
    assert.ok(!r.enemies.some((q) => q.kind === kind && !q.dead), `${kind}: never laid again`);
  }
});
test('exact resume: a live crocodile reloads with no move, hazard or hold, up on its feet at its own speed', () => {
  for (const [kind, seed, at] of IN_GAME) {
    const { g, e } = crocGame(seed, at, kind); e.aggro = true; g.player.x = e.x; g.player.y = e.y + 2.2; g.player.hp = g.player.maxHp = 1e7;
    const px = g.player.x, py = g.player.y; let t = 1000; for (let i = 0; i < 300; i++) { t += 1000 / 30; g.update(1 / 30, idle, t); g.player.hp = g.player.maxHp; g.player.x = px; g.player.y = py; } // (she stands her ground: never carried off)
    assert.deepEqual([g.area, g.rx, g.ry], ['overworld', ...at]);
    const r = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 500), b = r.enemies.find((q) => q.kind === kind);
    assert.ok(b); assert.equal(b.pack?.attack ?? null, null, 'no move resumes'); assert.ok(!b.crocHolding); assert.equal(b.crocState ?? 'up', 'up');
    if (b.crocFx) for (const k of Object.keys(CROC_CAPS)) assert.equal(crocLive(b, k), 0, k);
    let t2 = t + 500; for (let i = 0; i < 3; i++) { t2 += 1000 / 30; r.update(1 / 30, idle, t2); } assert.ok(!(r.player.heldUntil > t2) || r.player.heldBy !== b.id, 'not held after a reload');
    assert.ok(b.speedMultiplier > 0 && b.speedMultiplier < 3, `${kind}: its speed (${b.speedMultiplier})`);
  }
});
test('the save record: additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept, bounded', () => {
  assert.deepEqual(freshSave().crocs, { v: 1, slain: [] });
  const m = migrateSave({ ...freshSave(), crocs: { slain: ['a', 3, '', 'a', 'b'], keepMe: 7 } }); assert.deepEqual(m.crocs.slain, ['a', 'b']); assert.equal(m.crocs.keepMe, 7); assert.equal(m.version, 14);
  assert.deepEqual(migrateSave({ ...freshSave(), crocs: 'junk' }).crocs, { v: 1, slain: [] });
  const s = freshSave(); for (let i = 0; i < CROC_SAVE.keep + 20; i++) noteCrocSlain(s, `c${i}`); assert.equal(s.crocs.slain.length, CROC_SAVE.keep); assert.ok(crocSlainBefore(s, `c${CROC_SAVE.keep + 19}`)); assert.ok(!crocSlainBefore(s, 'c0'));
  assert.equal(ensureCrocState(null), null);
});

// ------------------------------------------------------------------------------------------------ the art: Standard View
function ctx2d() { const calls = { n: 0, bad: 0 }; const h = { get(t, k) { if (k === '__calls') return calls; if (k === 'canvas') return { width: 800, height: 600 }; return (...a) => { calls.n++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) calls.bad++; return { addColorStop() {} }; }; }, set() { return true; } }; return new Proxy({}, h); }
const HEADINGS = Array.from({ length: 16 }, (_, a) => ({ x: Math.cos(a * Math.PI / 8), y: Math.sin(a * Math.PI / 8) }));
const SV_POSES = [{}, { crocState: 'under' }, { crocState: 'dive', crocT: .25 }, { crocState: 'rise', crocT: .2 }, { crocState: 'flip', crocT: 1 }, { crocState: 'stun' }, { crocJaw: 1, crocPose: 'bite' }, { crocPose: 'tailR' }, { crocPose: 'tailL' },
  { crocRoll: 2 }, { crocAir: 1.2 }, { crocFold: 1, crocAir: 1.5 }, { crocDisguise: 'log' }, { crocDisguise: 'rock' }, { crocDisguise: 'decoy' }, { crocLift: 1, crocHolding: true }, { crocWalk: .7 }];
function svCroc(kind, set = {}) { const e = createCombatant(kind, 0, 0, true, []); e.croc = true; e.id = 'sv'; e.x = 10; e.y = 10; e.scale = 1.3; Object.assign(e, crocPoseDefaults()); crocPools(e); Object.assign(e, set); return e; }
test('Standard View: every pose, state and disguise in every heading, and the ground marks, draw with finite numbers (reduced motion too)', () => {
  const r = fire(MIRE_KIND, 'mireBreach', { player: { x: 20, y: 22.5 }, state: 'under', seconds: 2 }), q = fire(IRON_KIND, 'ironLaser', { player: { x: 20, y: 22.5 }, seconds: 1.4 });
  for (const e of [r.e, q.e]) for (const reduceMotion of [false, true]) { const c = ctx2d(); assert.ok(drawCrocGround(c, e, 48, 1234, { quiet: reduceMotion }) !== false); drawCroc(c, e, 48, 1234, 0, 0, { reduceMotion }); assert.equal(c.__calls.bad, 0); }
  for (const kind of CROC_KINDS) for (const h of HEADINGS) for (const set of SV_POSES) { const e = svCroc(kind, { ...set, crocHeading: h }), c = ctx2d(); drawCroc(c, e, 48, 777, 0, 0, {}); drawCrocGround(c, e, 48, 777); assert.equal(c.__calls.bad, 0, `${kind} ${JSON.stringify(set)}`); assert.ok(c.__calls.n > 20); }
  const d = svCroc(MIRE_KIND); d.dead = true; const c = ctx2d(); drawCroc(c, d, 48, 0); assert.equal(c.__calls.bad, 0);
  assert.ok(crocHeldLift({ player: { heldBy: 'x' }, enemies: [] }) === 0);
});
test('Standard View: legs root under the body, their feet out beside it; the spine has no gaps (tail swept, swaying or folded down), the head at the front', () => {
  const k = CROC_FORM.size * 1.3;
  for (const kind of CROC_KINDS) for (const set of SV_POSES) for (const t of [0, .7, 1.9]) {
    const e = svCroc(kind, set), N = crocNodes(e, k, t, set.crocPose === 'tailR' ? 1 : set.crocPose === 'tailL' ? -1 : 0, Number(set.crocFold) || 0, set.crocWalk ? 1 : 0, 0, new Float64Array(CROC_NODES.length * 4));
    for (let i = 1; i < CROC_NODES.length; i++) { const d = Math.hypot(N[i * 4] - N[i * 4 - 4], N[i * 4 + 1] - N[i * 4 - 3], N[i * 4 + 2] - N[i * 4 - 2]), rest = (CROC_NODES[i - 1][0] - CROC_NODES[i][0]) * k;
      assert.ok(d < rest * 1.35 + .02 && d > rest * .4, `${kind} ${JSON.stringify(set)}: node ${i} ${d.toFixed(3)} vs ${rest.toFixed(3)}`); }
    assert.ok(N[0] > N[6 * 4] && N[0] > 0, 'its snout leads');
    crocAirFor(0); const hp = { x: 0, y: 0, z: 0 }, kn = { x: 0, y: 0, z: 0 }, ft = { x: 0, y: 0, z: 0 };
    for (const i of [0, 1]) for (const side of [-1, 1]) { crocLegJoints(e, N, k, i, side, set.crocWalk ? 1 : 0, crocBellyOf(e), t, hp, kn, ft); const hw = N[CROC_FORM.legs[i][0] * 4 + 3];
      assert.ok(Math.abs(hp.y) <= hw + 1e-9, `${kind}: leg ${i}${side} roots inside the body (${hp.y.toFixed(3)} / ${hw.toFixed(3)})`); assert.ok(Math.sign(ft.y) === side && Math.abs(ft.y) > Math.abs(hp.y), 'its foot out to its side');
      for (const v of [hp.x, hp.y, hp.z, kn.x, kn.y, kn.z, ft.x, ft.y, ft.z]) assert.ok(Number.isFinite(v)); }
  }
  // folded, the Augerjaw's tail tip hangs below its hips (its nozzle at the ground's side)
  const e = svCroc(IRON_KIND, { crocFold: 1 }), N = crocNodes(e, k, 0, 0, 1, 0, 0, new Float64Array(CROC_NODES.length * 4)); assert.ok(N[(CROC_NODES.length - 1) * 4 + 2] < N[7 * 4 + 2] - .2);
});

// ------------------------------------------------------------------------------------------------ the art: Close View
const skinAt = (F, v) => { const m = F.mesh, S = F.skin, a = m.skin[v * 4], b = m.skin[v * 4 + 2], w = m.skin[v * 4 + 3], x = m.positions[v * 3], y = m.positions[v * 3 + 1], z = m.positions[v * 3 + 2], out = [0, 0, 0];
  for (const [bone, kk] of [[a, 1 - w], [b, w]]) { if (kk <= 0) continue; const o = bone * 12; out[0] += kk * (S[o] * x + S[o + 1] * y + S[o + 2] * z + S[o + 3]); out[1] += kk * (S[o + 4] * x + S[o + 5] * y + S[o + 6] * z + S[o + 7]); out[2] += kk * (S[o + 8] * x + S[o + 9] * y + S[o + 10] * z + S[o + 11]); }
  return out; };
const blended = (m, A, Bn) => { let n = 0; for (let v = 0; v < m.vertexCount; v++) { const a = m.skin[v * 4], b = m.skin[v * 4 + 2], w = m.skin[v * 4 + 3]; if (w > 0 && w < 1 && ((a === A && b === Bn) || (a === Bn && b === A))) n++; } return n; };
const cvEnv = (e, now, o = {}) => ({ x: e.x + .5, y: e.y + .7, z: 0, scale: e.scale, now, reduce: !!o.reduce, tier: o.tier || 'full', dead: !!o.dead });
function settle(e, tr, from = 1000, ms = 700, o = {}) { let F; for (let t = 0; t <= ms; t += 33) F = sampleCroc(tr, e, cvEnv(e, from + t, o)); return F; }
test('Close View: both within the beast budget (bones and triangles per tier, each look); four legs one skin from the flank; in the roster with their heads', () => {
  assert.ok(CROC_SKELETON.count <= BEAST_SLOT.maxBones, `${CROC_SKELETON.count} bones`); assert.equal(CROC_LEGS.length, 4);
  const I = CROC_SKELETON.index;
  for (const look of ['mire', 'iron', 'log', 'rock']) { let prev = Infinity; for (const tier of ['full', 'balanced', 'low']) { const m = crocMesh(tier, look); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier], `${look} ${tier}: ${m.triangles}`); assert.ok(m.triangles <= prev); prev = m.triangles; assert.equal(crocMesh(tier, look), m, 'cached'); } }
  for (const look of ['mire', 'iron']) for (const tier of ['full', 'balanced', 'low']) { const m = crocMesh(tier, look);
    for (const L of CROC_LEGS) { assert.ok(blended(m, I[L.parent], I[L.top]) >= 4, `${look} ${tier} ${L.top}: joins the flank`); assert.ok(blended(m, I[L.top], I[L.low]) >= 4, `${look} ${tier} ${L.top}: one skin over the knee`); } }
  for (const kind of CROC_KINDS) { assert.ok(CLOSE_VIEW_BEASTS[kind]); assert.equal(closeViewBeastAllowance(kind), 'beast'); }
  assert.equal(CLOSE_VIEW_BEASTS.mireCroc.mesh('balanced', { kind: MIRE_KIND, crocDisguise: 'log' }), crocMesh('balanced', 'log')); assert.equal(crocLook({ kind: IRON_KIND, crocDisguise: 'decoy' }), 'iron');
});
test('Close View: in all 16 headings and every pose its legs, jaw, eyes and tail stay on the body; its feet stand where the standard view plants them; frames finite; its death fades', () => {
  const I = CROC_SKELETON.index, S = 1.3;
  for (const kind of CROC_KINDS) for (const [a, h] of HEADINGS.entries()) for (const set of SV_POSES) {
    const e = svCroc(kind, { ...set, crocHeading: h }); e.crocFx.moving = set.crocWalk ? .05 : 0; const tr = createCrocTrack(kind); let F = settle(e, tr, 1000, 330);
    e.crocHeading = HEADINGS[(a + 2) % 16]; F = sampleCroc(tr, e, cvEnv(e, 1400)); // and mid-turn
    assert.ok(F && F.mesh === crocMesh('full', crocLook(e))); for (const v of F.skin) assert.ok(Number.isFinite(v), `${kind} ${a} ${JSON.stringify(set)}`);
    const wp = (n) => [tr.pose.wp[I[n] * 3], tr.pose.wp[I[n] * 3 + 1], tr.pose.wp[I[n] * 3 + 2]], dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const bindD = (n, m) => Math.hypot(...[0, 1, 2].map((k) => CROC_SKELETON.bindWorld[I[n] * 3 + k] - CROC_SKELETON.bindWorld[I[m] * 3 + k])) * S;
    for (const [n, m] of [['jaw', 'head'], ['eyeL', 'head'], ['eyeR', 'head'], ['head', 'neck'], ['neck', 'chest'], ['chest', 'body'], ['hip', 'body'], ['tail1', 'hip'], ['tail2', 'tail1'], ['tail6', 'tail5'], ...(set.crocDisguise === 'log' || set.crocDisguise === 'rock' ? [] : [...CROC_LEGS.map((L) => [L.top, L.parent]), ...CROC_LEGS.map((L) => [L.low, L.top])])]) // (in a disguise its legs are tucked away, out of sight)
      assert.ok(Math.abs(dist(wp(n), wp(m)) - bindD(n, m)) < .02, `${kind} heading ${a} ${JSON.stringify(set)}: ${n} on ${m}`);
  }
  // up on its feet: each foot within a hand of the standard view's foot (what is seen is where it stands)
  for (const kind of CROC_KINDS) for (const h of HEADINGS) { const e = svCroc(kind, { crocHeading: h }), tr = createCrocTrack(kind); settle(e, tr, 1000, 400); const yaw = tr.yaw, cf = Math.cos(yaw), sf = Math.sin(yaw);
    const N = crocNodes(e, CROC_FORM.size * S, 1.4, 0, 0, 0, 0, new Float64Array(CROC_NODES.length * 4)); crocAirFor(0);
    for (const L of CROC_LEGS) { const hp = { x: 0, y: 0, z: 0 }, kn = { x: 0, y: 0, z: 0 }, ft = { x: 0, y: 0, z: 0 }; crocLegJoints(e, N, CROC_FORM.size * S, L.i, L.side, 0, 0, 1.4, hp, kn, ft);
      const T = [e.x + .5 + cf * ft.x - sf * ft.y, e.y + .7 + sf * ft.x + cf * ft.y, ft.z], o = I[L.low] * 3, R = tr.pose.wr, P = tr.pose.wp, k = L.side * CROC_RIG.lower;
      const end = [P[o] + R[I[L.low] * 9 + 3] * k, P[o + 1] + R[I[L.low] * 9 + 4] * k, P[o + 2] + R[I[L.low] * 9 + 5] * k];
      assert.ok(Math.hypot(end[0] - T[0], end[1] - T[1], end[2] - T[2]) < .12, `${kind} ${L.top}: foot ${end.map((v) => v.toFixed(2))} vs ${T.map((v) => v.toFixed(2))}`); } }
  // under the ground it sinks (the terrain hides it); its death fades out
  const e = svCroc(MIRE_KIND, { crocState: 'under' }), tr = createCrocTrack(MIRE_KIND); settle(e, tr); assert.ok(tr.pose.wp[I.body * 3 + 2] < 0, 'under the ground');
  let F = null, t = 2000; for (let i = 0; i < 80; i++) { t += 33; F = sampleCroc(tr, e, cvEnv(e, t, { dead: true, reduce: true, tier: 'low' })); if (!F) break; } assert.equal(F, null);
});
test('Close View: the Loamwake on its back shows its belly; the Augerjaw\'s tail folds into a glowing thruster as it hovers; lenses dim when it powers down; cards bounded', () => {
  const I = CROC_SKELETON.index;
  { const e = svCroc(MIRE_KIND, { crocState: 'flip', crocT: 1 }), tr = createCrocTrack(MIRE_KIND); settle(e, tr); const R = tr.pose.wr, o = I.body * 9; assert.ok(R[o + 8] < -.5 * 1.3, 'its up axis points down: on its back'); }
  { const e = svCroc(IRON_KIND, { crocFold: 1, crocAir: 1.5 }), tr = createCrocTrack(IRON_KIND); const F = settle(e, tr); const z = (n) => tr.pose.wp[I[n] * 3 + 2];
    assert.ok(z('tail6') < z('hip') - .3, 'its tail hangs down under it'); assert.ok(F.emitK[2] > .9, 'its nozzle glows'); assert.ok(z('body') > 1.2, 'aloft'); }
  { const e = svCroc(IRON_KIND, { crocDisguise: 'decoy' }), tr = createCrocTrack(IRON_KIND); const F = settle(e, tr); assert.equal(F.emitK[0], 0, 'lenses dark'); assert.ok(F.emitK[1] >= 0 && F.emitK[1] <= 1); }
  { const e = svCroc(MIRE_KIND, { crocDisguise: 'log' }), tr = createCrocTrack(MIRE_KIND); const F = settle(e, tr); assert.equal(F.mesh, crocMesh('full', 'log')); }
  // reduced motion: the same pose twice
  { const e = svCroc(MIRE_KIND, { crocWalk: .5 }), a = createCrocTrack(MIRE_KIND), b = createCrocTrack(MIRE_KIND); const A = Array.from(sampleCroc(a, e, cvEnv(e, 1000, { reduce: true })).skin), B = Array.from(sampleCroc(b, e, cvEnv(e, 9000, { reduce: true })).skin); assert.deepEqual(A, B); }
  let cards = 0; const card = (...a) => { cards++; for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v)); };
  fire(IRON_KIND, 'ironHover', { player: { x: 20, y: 22.5 }, seconds: 5, each: (w, e) => drawCrocCloseFx([e], card, false, w.now) }); assert.ok(cards > 0); assert.ok(cards < 6000, 'bounded');
});
test('Close View: the Augerjaw\'s tail stays one armoured piece through its whole fold (every stage, standing and lifting, all tiers): each plate laps its joint, the core runs unbroken, nothing dips under the ground', () => {
  const I = CROC_SKELETON.index, S = 1.3, tails = [1, 2, 3, 4, 5, 6].map((i) => I['tail' + i]);
  for (const tier of ['full', 'balanced', 'low']) for (const air of [0, .3, .8]) for (let s = 0; s <= 20; s++) { const fold = s / 20;
    const e = svCroc(IRON_KIND, { crocFold: fold, crocAir: air, crocHeading: HEADINGS[s % 16] }), tr = createCrocTrack(IRON_KIND), F = sampleCroc(tr, e, cvEnv(e, 1000 + s * 7, { reduce: true, tier })), m = F.mesh;
    const P = tr.pose.wp, at = (b) => [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], tag = `${tier} air ${air} fold ${fold.toFixed(2)}`;
    const reach = new Float64Array(6).fill(-Infinity), seen = new Uint8Array(6); let low = Infinity;
    for (let v = 0; v < m.vertexCount; v++) { const a = m.skin[v * 4], b = m.skin[v * 4 + 2], w = m.skin[v * 4 + 3], bone = w > .5 ? b : a, ti = tails.indexOf(bone); if (ti < 0) continue;
      const p = skinAt(F, v); seen[ti] = 1; low = Math.min(low, p[2]);
      if (ti < 5) { const o = at(tails[ti]), q = at(tails[ti + 1]), d = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], L = Math.hypot(...d); reach[ti] = Math.max(reach[ti], ((p[0] - o[0]) * d[0] + (p[1] - o[1]) * d[1] + (p[2] - o[2]) * d[2]) / L - L); } }
    for (let i = 0; i < 6; i++) assert.ok(seen[i], `${tag}: tail${i + 1} has a body`);
    for (let i = 0; i < 5; i++) assert.ok(reach[i] >= 0, `${tag}: tail${i + 1} reaches past its joint with tail${i + 2} (${reach[i].toFixed(3)})`);
    assert.ok(low >= -.012, `${tag}: its tail stays above the ground (${low.toFixed(3)})`);
    // the core: a sleeve skinned across every joint (one skin from the hips to the nozzle)
    for (let i = 0; i < 5; i++) { let shared = 0; for (let t = 0; t < m.indices.length && !shared; t += 3) { const bs = new Set([0, 1, 2].map((c) => { const v = m.indices[t + c], w = m.skin[v * 4 + 3]; return w > .5 ? m.skin[v * 4 + 2] : m.skin[v * 4]; })); if (bs.has(tails[i]) && bs.has(tails[i + 1])) shared = 1; }
      assert.ok(shared, `${tier}: a skin bridges tail${i + 1} and tail${i + 2}`); }
  }
});
test('Close View: hovering, the Augerjaw\'s folded tail throws a beam of thrust down to the ground from its nozzle (cards bounded; steady with reduced motion); none on the ground or unfolded', () => {
  const beam = (set, reduce = false, now = 1000) => { const e = svCroc(IRON_KIND, set), tr = createCrocTrack(IRON_KIND); let F; for (let t = 0; t <= 700; t += 33) F = sampleCroc(tr, e, cvEnv(e, now - 700 + t, { reduce }));
    const cards = []; drawCrocCloseFx([e], (x, y, z0, z1, hw, kind, a) => cards.push({ x, y, z0, z1, hw, a }), reduce, now); return { cards, F }; };
  for (const [set, l] of [[{ crocFold: 1, crocAir: .8 }, 'lifting'], [{ crocFold: 1, crocAir: 1.5, crocPose: 'hover' }, 'hovering']]) { const { cards, F } = beam(set);
    assert.ok(cards.length >= 3 && cards.length <= 8, `${l}: ${cards.length} cards`);
    const top = Math.max(...cards.map((c) => c.z1)); assert.ok(Math.abs(top - F.nozzle[2]) < 1e-9 && top > .3, `${l}: from its nozzle (${top.toFixed(2)})`);
    assert.ok(cards.some((c) => c.z0 === 0), `${l}: down to the ground`); for (const c of cards) assert.ok(Math.hypot(c.x - F.nozzle[0], c.y - F.nozzle[1]) < 1e-9, `${l}: straight down under the nozzle`);
    assert.ok(cards.every((c) => c.a > 0 && c.a <= 1)); }
  { const a = beam({ crocFold: 1, crocAir: 1.5 }, true, 1000).cards, b = beam({ crocFold: 1, crocAir: 1.5 }, true, 4321).cards; assert.deepEqual(a.map((c) => c.hw), b.map((c) => c.hw), 'reduced motion: no flicker'); }
  for (const set of [{}, { crocFold: 1 }, { crocFold: .3, crocAir: .8 }, { crocFold: 1, crocAir: 1.5, crocState: 'flip' }]) assert.equal(beam(set).cards.length, 0, JSON.stringify(set));
  // never drawn: the standard view's spine places it
  { const e = svCroc(IRON_KIND, { crocFold: 1, crocAir: 1.5 }), cards = []; drawCrocCloseFx([e], (...a) => cards.push(a), false, 99999); assert.ok(cards.length >= 3); for (const c of cards) for (const v of c) if (typeof v === 'number') assert.ok(Number.isFinite(v)); }
});
