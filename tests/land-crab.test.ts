// The Land Crab and Captain Mushroom (Tim, 2026-12-10): a lesser world beast on new land. Its modules are tested directly (land-crab.ts,
// land-crab-hooks.ts, land-crab-render.ts, close-view-beast-crab.ts) in a headless arena; real Games cover the spawner, the land-only step,
// a real grab with mashing, the kill paying once and exact resume.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { CRAB, CRAB_KIND, MUSHROOM_GUY, CRAB_PROFILE, CRAB_ATTACKS, CRAB_MOVES, CRAB_GRABS, LAND_CRABS, CRAB_SAVE, crabPools, crabLive, crabLandAt, crabWaterTile, crabFootAt, crabGuys,
  landCrabSpawns, ensureLandCrabState, noteCrabSlain, crabSlainBefore, tuneLandCrab, resetCrabRuntime, crabGrabTick, grabOneHold, grabTwoHold, crabFishMove, crabGrappleCount } from '../src/land-crab.ts';
import { crabWorld, crabGrabInput, crabSlain } from '../src/land-crab-hooks.ts';
import * as MOD from '../src/land-crab.ts';
import { drawLandCrab, drawCrabGround, drawMushroomGuy, CRAB_DANGER } from '../src/land-crab-render.ts';
import * as RENDER from '../src/land-crab-render.ts';
import { crabMesh, guyMesh, CRAB_SKELETON, GUY_SKELETON, CRAB_LEGS, CRAB_RIG, createCrabTrack, createGuyTrack, sampleCrab, drawCrabCloseFx } from '../src/close-view-beast-crab.ts';
import { CLOSE_VIEW_BEASTS, closeViewBeastAllowance } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, PACK_KINDS, BOSS_POISE, staggerClass, bossPoiseOf, tuneGatePredator, DANGER } from '../src/monster-pack.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS } from '../src/world-beasts.ts';
import { DEEP_WATER } from '../src/landscape.ts';
import { RULES as MARGIN_RULES } from '../src/marginalia.ts';
import { ECHOES } from '../src/echoes.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale, wayfarerTuned } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Land Crab'); }; try { return fn(); } finally { Math.random = r; } };
// A headless world with the crab's hooks: dry land (water where `wet` says), the shock meter's spore pips, stuns, minions, a carry that moves her.
function world(o = {}) {
  const w = arena({ player: o.player || { x: 20, y: 21.5 }, dodge: o.dodge });
  Object.assign(w, { stuns: [], pips: 0, spawned: [], shocks: 0 });
  w.crabLand = (x, y) => !(o.wet && o.wet(x, y));
  w.move = (e, dx, dy) => { const x = e.x + dx, y = e.y + dy; if (!w.open(x, y) || (e.landCrab && !w.crabLand(x, y))) return false; e.x = x; e.y = y; return true; };
  w.carry = (x, y) => { w.player.x = x; w.player.y = y; };
  w.stun = (s) => { w.stuns.push({ s, t: w.now }); };
  w.shockHit = () => { w.shocks++; };
  w.sporePip = () => ++w.pips; w.sporeReset = () => { w.pips = 0; };
  w.spawnMinion = (owner, kind, x, y, i) => { if (w.enemies.length >= 40) return null; const c = beast(w, kind, { id: `${owner.id}:guy:${i}`, x, y, hp: 10, damage: 5 }); c.summonedBy = owner.id; w.spawned.push(c); return c; };
  return w;
}
function crab(w, o = {}) { const e = beast(w, CRAB_KIND, { id: o.id || 'crab', x: 20, y: 18, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); e.landCrab = true; return e; }
// One move alone: every other on a long cooldown, Captain Mushroom kept on its back unless `fish`.
function fire(id, { seconds = 6, player, dodge, each, setup, fish = false, hp, wet } = {}) {
  const w = world({ player, dodge, wet }), e = crab(w, { hp }); e.packAttacks = [id]; crabPools(e); if (!fish) e.crabFx.fish.next = 1e9; setup?.(w, e);
  run(w, seconds, (t) => each?.(w, e, e.pack, t)); return { w, e };
}
const by = (w, id) => w.hurts.filter((h) => h.source === id);

// ------------------------------------------------------------------------------------------------ the catalogue
test('the creature: a unique pack entry outside the ordinary roster, the world beasts and the Echoes; its moves, poise and stagger class', () => {
  const d = MONSTER_PACK.landCrab, g = MONSTER_PACK.mushroomGuy;
  assert.ok(d.unique && d.prototypeOnly && d.noEcho && !PACK_KINDS.includes(CRAB_KIND), 'never in an ordinary pool');
  assert.ok(g.minion && g.unique && g.prototypeOnly && g.noEcho && !PACK_KINDS.includes(MUSHROOM_GUY));
  assert.deepEqual(d.attacks, CRAB_MOVES); for (const id of [...CRAB_MOVES, 'crabSpores', 'crabErupt', 'crabFeet', 'mushroomButt']) assert.equal(ATTACK_MODULES[id], CRAB_ATTACKS[id], id);
  assert.ok(!WORLD_BEASTS.landCrab && !WORLD_BEAST_IDS.includes(CRAB_KIND), 'not in the world beasts\' shared pool'); assert.equal(ECHOES[CRAB_KIND]?.name, 'Electroshock', 'its Echo is its passive (beast-passives.ts, 2026-12-12)');
  assert.equal(Object.keys(MONSTER_PACK).at(-1), 'pachy', 'the Pachydomus stays last');
  assert.ok(BOSS_POISE.landCrab); assert.equal(staggerClass({ landCrab: true }), 'boss'); assert.ok(bossPoiseOf({ kind: CRAB_KIND, landCrab: true }));
  for (const id of CRAB_MOVES) { const a = CRAB_ATTACKS[id]; assert.ok(a.windup >= .5, `${id}: a readable wind-up`); assert.ok(a.text && a.name); }
  for (const id of CRAB_GRABS) assert.ok(CRAB_ATTACKS[id].tags.includes('grab'));
  assert.deepEqual(LAND_CRABS.deep, DEEP_WATER, 'its copy of the deep water kinds is the landscape\'s');
});

// ------------------------------------------------------------------------------------------------ land only
test('land only: water, shallows and bogs are never land; chasing her into the water it stops at the shore', () => {
  for (const k of [...DEEP_WATER, 'shallows', 'mireWater', 'toxicMire', 'river', 'oasisPool']) assert.ok(crabWaterTile({ kind: k }), k);
  for (const k of ['beach', 'sand', 'grass', 'duneCrest', 'ash']) assert.ok(!crabWaterTile({ kind: k }), k);
  assert.ok(crabWaterTile({ kind: 'grass', water: true }) && crabWaterTile(null));
  const map = { tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind: (i % 32) >= 20 ? 'ocean' : 'beach' })) };
  assert.ok(crabLandAt(map, 32, 15, 10)); assert.ok(!crabLandAt(map, 32, 19.5, 10), 'its footprint over the water line'); assert.ok(!crabLandAt(map, 32, 25, 10)); assert.ok(!crabLandAt(map, 32, -3, 10));
  // she stands in the sea; it chases and never enters (every move, the grapple and the dash included)
  const w = world({ player: { x: 26, y: 18 }, wet: (x) => x > 22.2 }), e = crab(w); let maxX = 0;
  run(w, 40, () => { maxX = Math.max(maxX, e.x); });
  assert.ok(maxX <= 22.2 + 1e-9, `stayed on land (${maxX.toFixed(2)})`);
  for (const q of e.crabFx.anchors) if (q.on) assert.ok(w.crabLand(q.x, q.y), 'its pincers land on land');
});

// ------------------------------------------------------------------------------------------------ the moves
test('every move is telegraphed in DANGER pink before it lands, lands on a Wayfarer who stays, and misses one who dodges', () => {
  assert.equal(CRAB_DANGER.fill, DANGER.fill); assert.equal(CRAB_DANGER.edge, DANGER.edge);
  const cases = { crabPincer: [{ x: 20, y: 19.6 }, ['circle'], 'crabPincer'], crabGrapple: [{ x: 20, y: 22.5 }, ['lane'], 'crabGrapple'], crabSpout: [{ x: 20, y: 22.5 }, ['lane'], 'crabSpout'],
    crabScuttle: [{ x: 20, y: 21.5 }, ['lane'], 'crabFeet'], crabGrabOne: [{ x: 20, y: 20.8 }, ['lane'], 'crabGrabOne'], crabGrabTwo: [{ x: 20, y: 19.5 }, ['circle'], 'crabGrabTwo'], crabSlam: [{ x: 20, y: 19.9 }, ['circle'], 'crabSlam'] };
  for (const [id, [player, tele, hurt]] of Object.entries(cases)) {
    const seen = new Set(); let markedBeforeHit = false;
    const r = fire(id, { player, each: (w, e, s) => { if (s.attack === id && s.phase === 'windup' && s.tele) seen.add(s.tele.type); if (!w.hurts.length && s.tele) markedBeforeHit = true; } });
    for (const t of tele) assert.ok(seen.has(t), `${id}: ${t} marked in its wind-up`); assert.ok(markedBeforeHit, `${id}: marked before the first hurt`);
    assert.ok(by(r.w, hurt).length > 0, `${id}: it lands (${r.w.hurts.map((h) => h.source)})`);
    const d = fire(id, { player, dodge: () => true }); assert.equal(d.w.hurts.length, 0, `${id}: a dodge takes none`); assert.equal(d.w.heldId, null);
  }
});
test('the scuttle\'s lane: it walks sideways (side-on to her), along the marked lane, and its feet stab the ground as it goes', () => {
  let sideOn = 0, stabs = 0; const r = fire('crabScuttle', { player: { x: 20, y: 22 }, each: (w, e, s) => { if (s.attack === 'crabScuttle' && s.phase === 'active') { const h = e.crabHeading, a = s.data.aim; sideOn = Math.max(sideOn, 1 - Math.abs(h.x * a.x + h.y * a.y)); } stabs = Math.max(stabs, crabLive(e, 'stabs')); } });
  assert.ok(sideOn > .95, 'side-on to its run'); assert.ok(stabs > 0 && stabs <= CRAB.caps.stabs, 'stab marks, bounded'); assert.ok(r.e.y > 19.5, 'it dashed');
});
test('the grapple: one or two pincers (hashed), the landing points and cables marked; a live cable hurts on its own clock; hauled along, its body hits once a haul', () => {
  const counts = new Set(); for (let i = 1; i < 40; i++) counts.add(crabGrappleCount({ id: 'g' }, i)); assert.deepEqual([...counts].sort(), [1, 2]);
  let anchorsMarked = false, live = 0, liveBeforeCharge = false, maxOn = 0;
  const r = fire('crabGrapple', { player: { x: 20, y: 22.5 }, seconds: 7, each: (w, e, s) => { const F = e.crabFx; const on = crabLive(e, 'anchors'); maxOn = Math.max(maxOn, on);
    if (s.attack === 'crabGrapple' && s.phase === 'windup' && on) anchorsMarked = true; if (s.phase === 'windup' && F.anchors.some((q) => q.live)) liveBeforeCharge = true; if (F.anchors.some((q) => q.live)) live++; } });
  assert.ok(anchorsMarked, 'where they land is marked in the wind-up'); assert.ok(!liveBeforeCharge, 'no cable is live in the wind-up'); assert.ok(live > 0);
  assert.ok(maxOn >= 1 && maxOn <= CRAB.caps.anchors);
  const cable = by(r.w, 'crabCable'), body = by(r.w, 'crabGrapple');
  assert.ok(cable.length >= 1, 'standing on its cable hurts'); for (let i = 1; i < cable.length; i++) assert.ok(cable[i].t - cable[i - 1].t >= CRAB.grapple.cable.tick * 1000 - 1, 'its own clock');
  assert.ok(body.length >= 1 && body.length <= 2, 'struck by its body as it comes (once a haul)'); assert.ok(r.w.shocks >= 1, 'the cable shocks (the Lightning Giant\'s meter)');
  assert.ok(body[0].amount > cable[0].amount * 3, 'the haul is the big hit, the cable chips');
});
test('the water spout: the jet along its lane hits once and pushes; a spout bursts up where the jet ends, once', () => {
  const r = fire('crabSpout', { player: { x: 20, y: 22.5 } }); const jet = by(r.w, 'crabSpout'); assert.ok(jet.length >= 1 && jet.length <= 2);
  let col = false; fire('crabSpout', { player: { x: 26, y: 26 }, setup: (w, e) => { e.crabHeading = { x: 0, y: 1 }; }, each: (w, e) => { if (e.crabFx.column.on) col = true; } }); assert.ok(col, 'the column rises');
});
test('Knife Feet: moving, its feet hurt her under or beside them on a short cooldown; standing still they never do', () => {
  // she stands on a foot; its frame alone runs (no brain), first still, then walking her way
  const w = world({ player: { x: 21, y: 18 } }), e = crab(w); e.crabHeading = { x: 0, y: 1 }; const F = crabPools(e); F.fish.next = 1e9;
  const FT = { x: 0, y: 0 }; crabFootAt(e, 1, 2, FT); w.player.x = FT.x; w.player.y = FT.y + .3; const s = {};
  const frames = (n, step) => { for (let i = 0; i < n; i++) { w.now += w.dt * 1000; if (step) w.move(e, 0, step); MOD.crabFrame(e, s, w); } };
  frames(30, 0); assert.equal(by(w, 'crabFeet').length, 0, 'still: no foot hurts');
  frames(90, .02); const feet = by(w, 'crabFeet'); assert.ok(feet.length >= 2, `moving: they do (${feet.length})`);
  for (let i = 1; i < feet.length; i++) assert.ok(feet[i].t - feet[i - 1].t >= CRAB.feet.cooldown * 1000 - 1, 'never faster than its cooldown');
  assert.equal(feet[0].amount, Math.ceil(100 * CRAB.feet.share), 'a small blow');
  const far = world({ player: { x: 20, y: 28 } }), c = crab(far); crabPools(c).fish.next = 1e9; for (let i = 0; i < 60; i++) { far.now += 33; far.move(c, 0, .02); MOD.crabFrame(c, {}, far); } assert.equal(by(far, 'crabFeet').length, 0, 'away from its feet: nothing');
});

// ------------------------------------------------------------------------------------------------ the grabs
test('One-Pincer Grab: caught, held up and cut, then tossed, hurt on landing and knocked down; let go after', () => {
  let lifted = false; const r = fire('crabGrabOne', { player: { x: 20, y: 20.8 }, seconds: 7, each: (w, e) => { if (w.heldId === e.id) lifted = true; } });
  const hits = by(r.w, 'crabGrabOne'), G = CRAB.grabOne; assert.ok(lifted, 'held'); assert.equal(hits.length, G.cuts + 1, 'the cuts, then the landing');
  assert.ok(hits.at(-1).amount > hits[0].amount, 'the landing is the hard part'); assert.ok(r.w.stuns.some((s) => s.s === G.knock), 'knocked down');
  assert.ok(Math.hypot(r.w.player.x - 20, r.w.player.y - 18) > 3, 'tossed some distance'); assert.equal(r.w.heldId, null); assert.ok(!r.e.crabHolding);
});
test('Two-Pincer Grab: close only; caught, cut, slammed down twice and dropped', () => {
  const far = fire('crabGrabTwo', { player: { x: 20, y: 22.5 }, setup: (w) => { w.move = () => false; } }); assert.equal(by(far.w, 'crabGrabTwo').length, 0, 'only up close');
  const r = fire('crabGrabTwo', { player: { x: 20, y: 19.5 }, seconds: 7 }), G = CRAB.grabTwo, hits = by(r.w, 'crabGrabTwo');
  assert.equal(hits.length, G.cuts + G.slams + 1, 'cuts, two slams, the drop'); assert.equal(r.w.said.filter((t) => t === CRAB.text.slam).length, G.slams);
  assert.ok(r.w.stuns.some((s) => s.s === G.knock)); assert.equal(r.w.heldId, null);
});
test('mashing out: attack or dodge presses shorten either hold; mashed in time she slips free before the toss or the slams; no prompt is shown', () => {
  const T = CRAB.grabOne, e = { crabGrabLeft: 2, crabMash: 3 }; assert.equal(crabGrabTick(e, 0, T), Math.max(T.floor, 2 - 3 * T.mash) === T.floor ? Math.min(2, T.floor) : 2 - 3 * T.mash);
  assert.ok(grabOneHold() > T.lift && grabTwoHold() > CRAB.grabTwo.lift);
  for (const id of CRAB_GRABS) {
    const player = id === 'crabGrabOne' ? { x: 20, y: 20.8 } : { x: 20, y: 19.5 };
    const r = fire(id, { player, seconds: 7, each: (w, e) => { if (e.crabHolding) e.crabMash = (e.crabMash || 0) + 1; } });
    const hits = by(r.w, id); assert.ok(r.w.said.includes(CRAB.text.slipped), `${id}: slipped free`); assert.equal(r.w.heldId, null);
    assert.ok(!r.w.said.includes(CRAB.text.toss) && !r.w.said.includes(CRAB.text.slam), `${id}: no toss, no slam`);
    assert.ok(hits.length < (id === 'crabGrabOne' ? T.cuts + 1 : CRAB.grabTwo.cuts + CRAB.grabTwo.slams + 1), `${id}: fewer blows`);
    for (const t of r.w.said) assert.ok(!/mash|press|tap/i.test(t), 'no mash prompt');
  }
});
test('a grab always lets go: on its death, when she falls (the hold ends), and after a reload', () => {
  for (const id of CRAB_GRABS) {
    const player = id === 'crabGrabOne' ? { x: 20, y: 20.8 } : { x: 20, y: 19.5 };
    // its death
    let killed = false; const d = fire(id, { player, seconds: 5, each: (w, e) => { if (e.crabHolding && !killed) { killed = true; e.hp = 0; e.dead = true; } } });
    assert.ok(killed); assert.equal(d.w.heldId, null, `${id}: let go when it dies`); assert.ok(!d.e.crabHolding);
    // the game ended the hold (a fall, a reload's clocks): its cuts stop
    let cut = false, after = 0; const f = fire(id, { player, seconds: 5, each: (w, e) => { if (e.crabHolding && !cut) { cut = true; w.heldId = null; after = by(w, id).length; } } });
    assert.ok(cut); assert.equal(by(f.w, id).length, after, `${id}: no blow once the hold is gone`);
    // a reload: no move resumes, and a hold left behind is let go on its next frame
    let reloaded = false; const g = fire(id, { player, seconds: 3, each: (w, e) => { if (e.crabHolding && !reloaded) { reloaded = true; e.pack = null; resetCrabRuntime(e); } } });
    assert.ok(reloaded); assert.equal(g.w.heldId, null, `${id}: let go after a reload`);
  }
});

// ------------------------------------------------------------------------------------------------ Captain Mushroom
test('Captain Mushroom: rides its back, hops off on a hashed clock, flies to her, alternates its two moves (hashed), flies home and hops on', () => {
  const moves = new Set(); for (let i = 1; i < 30; i++) moves.add(crabFishMove({ id: 'q' }, i)); assert.deepEqual([...moves].sort(), ['erupt', 'spores']);
  const modes = new Set(); let maxAway = 0, maxZ = 0;
  const r = fire('crabPincer', { player: { x: 20, y: 24 }, seconds: 30, fish: true, each: (w, e) => { const f = e.crabFx.fish; modes.add(f.mode); if (f.mode !== 'ride') { maxAway = Math.max(maxAway, Math.hypot(f.x - e.x, f.y - e.y)); maxZ = Math.max(maxZ, f.z); } } });
  for (const m of ['ride', 'hop', 'fly', 'act', 'home', 'land']) assert.ok(modes.has(m), m); assert.ok(maxAway > 1 && maxZ >= CRAB.fish.fly * .9, `it flies off (${maxAway.toFixed(2)}, ${maxZ.toFixed(2)})`);
  assert.ok(r.e.crabFx.sorties >= 2, `${r.e.crabFx.sorties} sorties in 30 s`);
});
test('Spore Mushrooms: dropped on marked spots, they shake and puff; touching one or standing in a cloud hurts a little and fills the shock meter; full, she is paralysed a moment', () => {
  let marked = false, clouds = 0, mush = 0;
  const r = fire('crabPincer', { player: { x: 20, y: 24 }, seconds: 12, fish: true, setup: (w, e) => { e.packAttacks = []; e.id = 'spore-crab'; const F = crabPools(e); F.fish.next = .2; F.fish.n = 0; while (crabFishMove(e, F.fish.n + 1) !== 'spores') F.fish.n++; },
    each: (w, e) => { const F = e.crabFx; if (F.mushrooms.some((q) => q.on && q.warn > 0)) marked = true; clouds = Math.max(clouds, crabLive(e, 'clouds')); mush = Math.max(mush, crabLive(e, 'mushrooms')); } });
  assert.ok(marked, 'marked as they fall'); assert.ok(clouds >= 1 && clouds <= CRAB.caps.clouds); assert.ok(mush >= 1 && mush <= CRAB.caps.mushrooms);
  const spores = by(r.w, 'crabSpores'); assert.ok(spores.length >= CRAB.spores.pips, `${spores.length} spore hits`); assert.ok(spores.every((h) => h.amount <= Math.ceil(100 * CRAB.spores.touch) + 1), 'chip damage');
  assert.ok(r.w.stuns.some((s) => s.s === CRAB.spores.paralyse), 'paralysed'); assert.ok(r.w.said.includes(CRAB.text.paralysed));
});
test('Mushroom Eruptions and the Mushroom Guys: marked, they burst once; the Guys walk out, capped, paying nothing, and go when the crab dies', () => {
  let marked = false, most = 0;
  const r = fire('crabPincer', { player: { x: 20, y: 24 }, seconds: 60, fish: true, setup: (w, e) => { e.packAttacks = []; },
    each: (w, e) => { if (e.crabFx.blooms.some((b) => b.on && b.grow > 0)) marked = true; most = Math.max(most, crabGuys(e, w.enemies)); } });
  assert.ok(marked); assert.ok(by(r.w, 'crabErupt').length >= 1); assert.ok(r.w.spawned.length >= 1, 'Mushroom Guys');
  assert.ok(most <= CRAB.caps.guys, `at most ${CRAB.caps.guys} at once (${most})`); for (const q of r.w.spawned) assert.ok(q.noRewards && q.crabOf === r.e.id && q.kind === MUSHROOM_GUY);
  assert.ok(by(r.w, 'mushroomButt').length >= 1, 'they butt');
  // the crab dies: the Guys go, its pools clear, Captain Mushroom flees
  r.e.hp = 0; r.e.dead = true; run(r.w, 3); assert.equal(crabGuys(r.e, r.w.enemies), 0); for (const k of ['mushrooms', 'clouds', 'blooms', 'anchors']) assert.equal(crabLive(r.e, k), 0, k);
  assert.ok(['flee', 'gone'].includes(r.e.crabFx.fish.mode)); run(r.w, 3); assert.equal(r.e.crabFx.fish.mode, 'gone');
  // and on their own clock too
  const w = world(), e = crab(w); w.spawnMinion(e, MUSHROOM_GUY, 21, 21, 0).crabOf = e.id; w.enemies.at(-1).crabLife = .5; run(w, 1); assert.ok(w.spawned[0].dead);
});

// ------------------------------------------------------------------------------------------------ fairness, determinism, bounds
test('determinism and bounds: the same fight twice is the same fight (no Math.random); every pool stays within its cap', () => {
  const one = () => noRandom(() => { const w = world({ player: { x: 20, y: 24 } }), e = crab(w); const log = [];
    run(w, 60, (t) => { const r = 2.6 + 2.2 * Math.sin(t * .23); w.player.x = e.x + Math.cos(t * .6) * r; w.player.y = e.y + Math.sin(t * .6) * r; if (e.pack.attack && log.at(-1) !== e.pack.attack + e.pack.seq) log.push(e.pack.attack + e.pack.seq);
      for (const k of Object.keys(CRAB.caps)) if (k !== 'guys') assert.ok(crabLive(e, k) <= CRAB.caps[k], k); assert.ok(crabGuys(e, w.enemies) <= CRAB.caps.guys); });
    return { log, hurts: w.hurts.map((h) => `${h.source}:${h.amount}:${h.t.toFixed(0)}`), at: [e.x.toFixed(4), e.y.toFixed(4)] }; });
  const a = one(), b = one(); assert.deepEqual(a, b); assert.ok(a.log.length >= 10, `${a.log.length} moves`); const kinds = new Set(a.log.map((x) => x.replace(/\d+$/, ''))); assert.ok(kinds.size >= 5, `a varied fight: ${[...kinds]}`);
});
test('its power: a Margin Warden\'s health and a little more than a Warden\'s blow (Tim\'s review: +22%), early to endgame; the big hits outweigh the chip moves', () => {
  assert.ok(CRAB_PROFILE.hpShare === 1 && CRAB_PROFILE.damageShare >= 1.2 && CRAB_PROFILE.damageShare <= 1.25, 'health a Warden\'s, damage up a little');
  for (const points of [0, 110, 460, 1400]) { const s = freshSave(); s.statPoints = points;
    const rev = tuneGatePredator(Object.assign(createCombatant('gateRevenant', 0, 0, false, []), { gatePredator: true }), s, characterStats(s));
    const c = tuneLandCrab(createCombatant(CRAB_KIND, 0, 0, false, []), rev, MARGIN_RULES.warden.revenantShare);
    assert.equal(c.maxHp, Math.round(rev.maxHp * MARGIN_RULES.warden.revenantShare), `${points}: a warden's health`); assert.equal(c.damage, Math.round(rev.damage * MARGIN_RULES.warden.revenantShare * CRAB_PROFILE.damageShare), `${points}: a warden's blow and a fifth`);
    assert.ok(c.landCrab && !c.boss && c.packName === CRAB_PROFILE.name); }
  const G1 = CRAB.grabOne, G2 = CRAB.grabTwo, big = [G1.cuts * G1.share + G1.land, G2.cuts * G2.share + G2.slams * G2.slamShare + G2.drop, CRAB.grapple.body.share, CRAB_ATTACKS.crabSpout.damage, CRAB.rail.body.share + CRAB.rail.end.share];
  const chip = [CRAB.feet.share, CRAB.grapple.cable.share, CRAB.rail.cable.share, CRAB.slam.wave.share * CRAB_ATTACKS.crabSlam.damage, CRAB.spores.touch, CRAB.spores.cloud.share, CRAB_ATTACKS.crabPincer.damage];
  for (const b of big) assert.ok(b >= 1, `big ${b}`); for (const c of chip) assert.ok(c <= .5, `chip ${c}`);
  // the beasts' regional ramp (tuned to the Wayfarer alone below ring 100), never Torment
  assert.ok(wayfarerTuned({ landCrab: true }));
  const q = (ring) => ({ ring, hpMultiplier: 3, damageMultiplier: 2, xpMultiplier: 1 });
  const at = (ring) => regionalScale({ landCrab: true, hp: 100, maxHp: 100, damage: 10 }, q(ring));
  assert.deepEqual([at(50).maxHp, at(50).damage], [100, 10]); assert.deepEqual([at(400).maxHp, at(400).damage], [300, 20]);
});

// ------------------------------------------------------------------------------------------------ where it turns up
const flat = (kind = 'grass') => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind, elev: 0 })), objects: [], enemySpawns: [] });
test('the spawner: deterministic, version-pinned, land only, never in towns or the sky, one or two to a section, at its odds', () => {
  const map = flat(); let n = 0, two = 0, total = 0; const before = structuredClone(map);
  for (let i = 0; i < 4000; i++) { const rx = 10 + (i % 80), ry = -40 + Math.floor(i / 80), L = landCrabSpawns(map, 'S', rx, ry, 1); total++;
    if (!L.length) continue; n++; if (L.length === 2) two++; assert.deepEqual(landCrabSpawns(map, 'S', rx, ry, 1), L);
    for (const q of L) { assert.equal(q.kind, CRAB_KIND); assert.ok(q.landCrab && !q.boss); assert.ok(q.id.startsWith(`S:land-crab:v1:${rx}:${ry}:`)); assert.ok(q.x >= LAND_CRABS.fromEdge && q.x <= 31 - LAND_CRABS.fromEdge); }
    if (L.length === 2) assert.ok(Math.hypot(L[0].x - L[1].x, L[0].y - L[1].y) >= LAND_CRABS.apart); }
  assert.deepEqual(map, before, 'the map is left alone');
  const rate = n / total; assert.ok(Math.abs(rate - LAND_CRABS.perThousand / 1000) < .015, `a section in ${(1 / rate).toFixed(0)} (${rate.toFixed(3)})`);
  assert.ok(two / n > .15 && two / n < .45, `a second crab in ${(two / n).toFixed(2)}`);
  const hit = (() => { for (let i = 0; ; i++) if (landCrabSpawns(map, 'S', 20 + i, 7, 1).length) return 20 + i; })();
  for (const v of [undefined, 0, 2]) assert.deepEqual(landCrabSpawns(map, 'S', hit, 7, v), [], `version ${v}: none`);
  for (const key of ['settlement', 'hamlet', 'farDomain', 'canopy', 'greatBuilding', 'keep', 'pentagon', 'underwater', 'skyland']) assert.deepEqual(landCrabSpawns({ ...map, [key]: true }, 'S', hit, 7, 1), [], key);
  for (let r = 0; r < LAND_CRABS.minDepth; r++) for (let i = 0; i < 60; i++) assert.deepEqual(landCrabSpawns(map, `S${i}`, r, 0, 1), [], 'never near Ember Refuge');
  assert.deepEqual(landCrabSpawns(flat('ocean'), 'S', hit, 7, 1), [], 'no land, no crab');
  // a beach strip too narrow to fight on: none; a broad beach: on dry sand only
  const sea = flat('ocean'); for (const t of sea.tiles) if (t.x >= 12 && t.x < 21 && t.y >= 12 && t.y < 21) t.kind = 'beach'; assert.ok(81 < LAND_CRABS.room); assert.deepEqual(landCrabSpawns(sea, 'S', hit, 7, 1), [], 'an islet too small to fight on');
  const coast = flat('ocean'); for (const t of coast.tiles) if (t.x < 16) t.kind = 'beach'; const L = landCrabSpawns(coast, 'S', hit, 7, 1); assert.ok(L.length >= 1);
  for (const q of L) assert.ok(crabLandAt(coast, 32, q.x, q.y));
});
function crabGame(seed = 'CRAB-1', at = [14, -7]) {
  const s = freshSave(); s.seed = seed; s.maxHp = 1e7; const g = new Game(s, 0); g.rx = at[0]; g.ry = at[1]; g.loadArea('overworld', false);
  const e = g.enemies.find((q) => q.kind === CRAB_KIND); return { g, s, e };
}
test('in the game: new ground pins it on the Atlas; a crab spawned on dry land, tuned and named; ground seen before never gains one', () => {
  const { g, s, e } = crabGame(); assert.ok(e, 'a crab on CRAB-1 14,-7'); assert.equal(s.atlas['14,-7'].landCrabVersion, LAND_CRABS.version);
  assert.ok(crabLandAt(g.map, 32, e.x, e.y)); assert.equal(e.packName, CRAB_PROFILE.name); assert.ok(e.landCrab && e.maxHp > 0 && !e.boss);
  // the same section in a journey that saw it before the crab (its Atlas entry without the pin): none
  const old = freshSave(); old.seed = 'CRAB-1'; old.atlas = { '14,-7': { visited: true } }; old.explored = { '14,-7': true };
  const o = new Game(old, 0); o.rx = 14; o.ry = -7; o.loadArea('overworld', false); assert.ok(!o.enemies.some((q) => q.kind === CRAB_KIND), 'old ground: no crab'); assert.ok(!o.save.atlas['14,-7'].landCrabVersion);
});
test('in the game: its step is land only; held, attack and dodge presses count as mashes; it pays once and stays dead across a reload', () => {
  const { g, s, e } = crabGame(); const w = g.packWorld(1 / 30, 1000);
  // the land-only step: toward any water tile beside it
  let wetStep = null; for (const t of g.map.tiles) if (crabWaterTile(t) && !t.blocked) { wetStep = t; break; }
  if (wetStep) { const c = { ...e, x: wetStep.x, y: wetStep.y, landCrab: true }; assert.equal(w.move(c, .01, 0), false, 'never a step in water'); }
  assert.equal(w.crabLand(e.x, e.y), true);
  // held: presses count into its mash
  const p = g.player, now = 2000; e.crabHolding = true; p.heldFirm = true; p.heldBy = e.id; p.heldUntil = now + 5000; e.crabMash = 0;
  const taken = []; const input = { consume: (a) => { if (a === 'attack' || a === 'dodge') { taken.push(a); return true; } return false; } };
  assert.ok(crabGrabInput(g, input, now)); assert.equal(e.crabMash, 2); assert.deepEqual(taken, ['attack', 'dodge']);
  // the kill: the hold goes, Captain Mushroom flies, noted once
  crabPools(e); crabSlain(g, e); assert.ok(!(p.heldUntil > now)); assert.ok(crabSlainBefore(s, e.id)); assert.equal(e.crabFx.fish.mode, 'flee');
  assert.equal(noteCrabSlain(s, e.id), false, 'noted once');
  e.hp = 0; e.dead = true; e.rewarded = true; g.save.session.areas = {};
  const r = new Game(deserializeSave(serializeSave(g.exportSnapshot(now))), now + 500); r.rx = 14; r.ry = -7; r.loadArea('overworld', false);
  assert.ok(!r.enemies.some((q) => q.kind === CRAB_KIND && !q.dead), 'never laid again');
});
test('exact resume: a live crab reloads with no move, hazard or hold, Captain Mushroom on its back', () => {
  const { g, e } = crabGame(); e.aggro = true; g.player.x = e.x; g.player.y = e.y + 2.2; g.player.hp = g.player.maxHp = 1e7;
  let t = 1000; for (let i = 0; i < 240; i++) { t += 1000 / 30; g.update(1 / 30, idle, t); g.player.hp = g.player.maxHp; }
  const r = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 500); const b = r.enemies.find((q) => q.kind === CRAB_KIND);
  assert.ok(b); assert.equal(b.pack?.attack ?? null, null, 'no move resumes'); assert.ok(!b.crabHolding);
  if (b.crabFx) { for (const k of ['anchors', 'mushrooms', 'clouds', 'blooms']) assert.equal(crabLive(b, k), 0, k); assert.equal(b.crabFx.fish.mode, 'ride'); }
  let t2 = t + 500; for (let i = 0; i < 3; i++) { t2 += 1000 / 30; r.update(1 / 30, idle, t2); } assert.ok(!(r.player.heldUntil > t2) || r.player.heldBy !== b.id, 'not held after a reload');
});
test('the save record: additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept, bounded', () => {
  assert.deepEqual(freshSave().landCrab, { v: 1, slain: [] });
  const m = migrateSave({ ...freshSave(), landCrab: { slain: ['a', 3, '', 'a', 'b'], keepMe: 7 } }); assert.deepEqual(m.landCrab.slain, ['a', 'b']); assert.equal(m.landCrab.keepMe, 7); assert.equal(m.version, 14);
  const o = migrateSave({ ...freshSave(), landCrab: 'junk' }); assert.deepEqual(o.landCrab, { v: 1, slain: [] });
  const s = freshSave(); for (let i = 0; i < CRAB_SAVE.keep + 20; i++) noteCrabSlain(s, `c${i}`); assert.equal(s.landCrab.slain.length, CRAB_SAVE.keep); assert.ok(crabSlainBefore(s, `c${CRAB_SAVE.keep + 19}`)); assert.equal(ensureLandCrabState(null), null);
});

// ------------------------------------------------------------------------------------------------ the art
function ctx2d() { const calls = { n: 0, bad: 0 }; const h = { get(t, k) { if (k === '__calls') return calls; if (k === 'canvas') return { width: 800, height: 600 }; return (...a) => { calls.n++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) calls.bad++; return { addColorStop() {} }; }; }, set() { return true; } }; return new Proxy({}, h); }
test('Standard View: every pose, the fish in every mode, the Guys and the ground draw with finite numbers', () => {
  const r = fire('crabGrapple', { player: { x: 20, y: 22.5 }, seconds: 2.5, fish: true }), e = r.e;
  const poses = [null, 'pincerWind', 'pincer', 'grappleWind', 'grapple', 'pull', 'spoutWind', 'spout', 'scuttleWind', 'scuttle', 'grabWind', 'grabReach', 'grabHold', 'grabToss', 'grab2Wind', 'grab2Hold', 'grab2Slam', 'recover'];
  for (const pose of poses) for (const mode of ['ride', 'fly', 'flee', 'gone']) for (const reduceMotion of [false, true]) { const c = ctx2d(); e.crabPose = pose; e.crabSlam = .5; e.crabFx.fish.mode = mode; e.crabFx.fish.z = 1.2;
    assert.ok(drawLandCrab(c, e, 48, 1234, 0, 0, { reduceMotion })); assert.ok(drawCrabGround(c, e, 48, 1234, { quiet: reduceMotion })); assert.equal(c.__calls.bad, 0, `${pose} ${mode}`); }
  const c = ctx2d(); e.dead = true; drawLandCrab(c, e, 48, 0); assert.equal(c.__calls.bad, 0);
  const guy = createCombatant(MUSHROOM_GUY, 3, 3, true, []); const c2 = ctx2d(); assert.ok(drawMushroomGuy(c2, guy, 48, 500)); assert.ok(drawLandCrab(c2, guy, 48, 500)); assert.equal(c2.__calls.bad, 0);
});
test('Close View: the crab within the beast budget (bones and triangles per tier), the Guys within the minion allowance; frames finite; cards bounded', () => {
  assert.ok(CRAB_SKELETON.count <= BEAST_SLOT.maxBones); assert.ok(GUY_SKELETON.count <= BEAST_SLOT.minion.maxBones);
  for (const tier of ['full', 'balanced', 'low']) { assert.ok(crabMesh(tier).triangles <= BEAST_SLOT.triangles[tier], `${tier}: ${crabMesh(tier).triangles}`); assert.ok(guyMesh(tier).triangles <= BEAST_SLOT.minion.triangles[tier], `${tier} guy: ${guyMesh(tier).triangles}`); }
  assert.ok(crabMesh('full').triangles > crabMesh('balanced').triangles && crabMesh('balanced').triangles > crabMesh('low').triangles);
  assert.equal(closeViewBeastAllowance(CRAB_KIND), 'beast'); assert.equal(closeViewBeastAllowance(MUSHROOM_GUY), 'minion');
  const r = fire('crabGrabOne', { player: { x: 20, y: 20.8 }, seconds: 2, fish: true }), e = r.e, tr = CLOSE_VIEW_BEASTS.landCrab.createTrack();
  const poses = [null, 'pincer', 'grabHold', 'grab2Slam', 'pull', 'spout']; let t = 1000;
  for (const pose of poses) for (const mode of ['ride', 'fly', 'flee']) { e.crabPose = pose; e.crabFx.fish.mode = mode; t += 33;
    const F = sampleCrab(tr, e, { x: e.x + .5, y: e.y + .75, z: 0, scale: e.scale, now: t, reduce: false, tier: 'full', target: { x: 20, y: 21 }, dead: false });
    assert.ok(F && F.mesh === crabMesh('full')); for (const v of F.skin) assert.ok(Number.isFinite(v), `${pose} ${mode}`); }
  let dead = null; for (let i = 0; i < 80; i++) { t += 33; dead = sampleCrab(tr, e, { x: e.x, y: e.y, z: 0, scale: 1, now: t, reduce: true, tier: 'low', target: null, dead: true }); if (!dead) break; } assert.equal(dead, null, 'its death fades out');
  const guy = createCombatant(MUSHROOM_GUY, 3, 3, true, []), gt = createGuyTrack(); const G = sampleCrab(gt, guy, { x: 3.5, y: 3.7, z: 0, scale: 1, now: 100, reduce: false, tier: 'balanced', target: { x: 5, y: 5 }, dead: false });
  assert.ok(G && G.mesh === guyMesh('balanced')); for (const v of G.skin) assert.ok(Number.isFinite(v));
  let cards = 0; const card = (...a) => { cards++; for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v)); };
  const s = fire('crabSpout', { player: { x: 20, y: 22.5 }, seconds: 3, each: (w, q) => { drawCrabCloseFx([q], card, false, w.now); } }); assert.ok(cards > 0); assert.ok(cards < 4000, 'bounded');
});

// ------------------------------------------------------------------------------------------------ Tim's review (2026-12-10): the Pincer Rail and the Ground Slam
// The first crab id (from 'rail0' on) whose first rail matches `want` (the rail as START lays it).
function railCrab(want, o = {}) {
  for (let i = 0; i < 80; i++) { const id = `rail${i}`; let R = null; fire('crabRail', { player: o.player || { x: 20, y: 23 }, wet: o.wet, seconds: 1.4, setup: (w, e) => { e.id = id; }, each: (w, e) => { if (!R && e.crabFx.rail.on) R = { ...e.crabFx.rail }; } });
    if (R && want(R)) return { id, R }; }
  throw new Error('no such rail');
}
const turnOf = (R) => { const a = Math.atan2(R.ay - R.sy, R.ax - R.sx), b = Math.atan2(R.by - R.sy, R.bx - R.sx); return Math.abs(((b - a) * 180 / Math.PI + 540) % 360 - 180); };
function ride(id, o = {}) {
  const log = { at: [], ends: [], heading: [], stages: new Set(), maxBolts: 0, boltsAtBurst: 0, R: null };
  const r = fire('crabRail', { player: o.player || { x: 20, y: 23 }, wet: o.wet, dodge: o.dodge, seconds: o.seconds || 10, setup: (w, e) => { e.id = id; }, each: (w, e, s, t) => { const R = e.crabFx.rail; log.stages.add(R.stage); log.maxBolts = Math.max(log.maxBolts, crabLive(e, 'bolts'));
    if (R.on && !log.R) { log.R = { ...R }; o.placed?.(w, e, R); }
    if (R.stage === 'ride') { log.at.push([e.x, e.y]); log.heading.push([e.crabHeading.x, e.crabHeading.y, R.ends]); }
    if (R.stage === 'fuse' && log.ends.at(-1)?.n !== R.ends) log.ends.push({ n: R.ends, x: e.x, y: e.y, t });
    o.each?.(w, e, s, t); } });
  return { ...r, log };
}
test('Pincer Rail: two pincers at a right angle make one rail; it rides it fast, round the corner at its start point, out to each end in turn', () => {
  const { id, R } = railCrab((R) => R.two && Math.abs(turnOf(R) - 90) < 1);
  const { log } = ride(id); const L = log.R, dA = (p) => Math.hypot(p[0] - L.ax, p[1] - L.ay), dB = (p) => Math.hypot(p[0] - L.bx, p[1] - L.by);
  assert.ok(L.two && L.la >= CRAB.rail.min && L.lb >= CRAB.rail.min, 'both arms');
  // every ridden frame lies on the rail (pincer A, its start point, pincer B)
  const seg = (px, py, ax, ay, bx, by) => { const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l)); return Math.hypot(px - ax - vx * t, py - ay - vy * t); };
  for (const p of log.at) assert.ok(Math.min(seg(p[0], p[1], L.ax, L.ay, L.sx, L.sy), seg(p[0], p[1], L.sx, L.sy, L.bx, L.by)) < .05, 'on the rail');
  // out to A first, then end to end, alternating; as many ends as its passes say
  assert.equal(log.ends.length, L.plan, `${log.ends.length} ends of ${L.plan}`); assert.ok(L.plan >= 1 + CRAB.rail.passes[0] && L.plan <= 1 + CRAB.rail.passes[1]);
  log.ends.forEach((q, i) => assert.ok((i % 2 ? dB([q.x, q.y]) : dA([q.x, q.y])) < .3, `end ${i} at ${i % 2 ? 'B' : 'A'}`));
  // the corner: on the run from A to B it passes its start point, and turns through the right angle there
  const run1 = log.heading.filter((h) => h[2] === 1), first = run1[1], last = run1.at(-1);
  assert.ok(log.at.some((p) => Math.hypot(p[0] - L.sx, p[1] - L.sy) < .35), 'through the corner'); assert.ok(Math.abs(first[0] * last[0] + first[1] * last[1]) < .1, 'turned 90 degrees');
  assert.equal(R.two, true);
});
test('Pincer Rail: one pincer, out to it and back; its passes hashed 1 to 3 from the table', () => {
  const seen = new Set(); for (let i = 0; i < 60; i++) seen.add(MOD.railPasses({ id: `p${i}` }, i)); assert.deepEqual([...seen].sort(), [1, 2, 3]);
  const { id } = railCrab((R) => !R.two); const { log } = ride(id); const L = log.R;
  assert.equal(log.ends.length, L.plan); log.ends.forEach((q, i) => { const at = i % 2 ? [L.sx, L.sy] : [L.ax, L.ay]; assert.ok(Math.hypot(q.x - at[0], q.y - at[1]) < .3, `end ${i}`); });
});
test('Pincer Rail: each end is marked (its ring and bolt lanes) before it bursts; the burst and its bolts hurt once; the live rail hurts on its own clock; a dodge takes none', () => {
  const { id } = railCrab((R) => R.two);
  // stand in a bolt lane of the first end, well outside its ring and clear of both arms
  let placedAt = null, hurtAt = null, fuseAt = null;
  const placed = (w, e, R) => { const En = CRAB.rail.end, armA = Math.atan2(R.sy - R.ay, R.sx - R.ax);
    for (let i = 0; i < En.bolts; i++) { const a = R.boltA + i / En.bolts * Math.PI * 2; if (Math.abs(Math.cos(a - armA)) > .6) continue; w.player.x = R.ax + Math.cos(a) * (En.r + 1); w.player.y = R.ay + Math.sin(a) * (En.r + 1); placedAt = { x: w.player.x, y: w.player.y }; return; } };
  const { w, e, log } = ride(id, { seconds: 4, placed, each: (w, e, s, t) => { if (placedAt) { w.player.x = placedAt.x; w.player.y = placedAt.y; } if (e.crabFx.rail.stage === 'fuse' && fuseAt == null) fuseAt = t; if (hurtAt == null && w.hurts.some((h) => h.source === 'crabRail')) hurtAt = t; } });
  assert.ok(placedAt, 'a bolt lane clear of the rail'); assert.ok(fuseAt != null && hurtAt != null, 'the bolt lands'); assert.ok(hurtAt - fuseAt >= CRAB.rail.end.fuse - .04, 'marked a beat first');
  assert.equal(w.hurts.filter((h) => h.source === 'crabRail').length, 1, 'once'); assert.ok(log.maxBolts >= CRAB.rail.end.bolts && log.maxBolts <= CRAB.caps.bolts, 'its bolts, bounded'); assert.ok(w.shocks >= 1);
  // on the rail: the cable chips her on its own clock
  const on = ride(id, { seconds: 6, placed: (w, e, R) => { w.player.x = (R.sx + R.bx) / 2; w.player.y = (R.sy + R.by) / 2; } }), cable = on.w.hurts.filter((h) => h.source === 'crabCable');
  assert.ok(cable.length >= 2, `${cable.length} cable hits`); for (let i = 1; i < cable.length; i++) assert.ok(cable[i].t - cable[i - 1].t >= CRAB.rail.cable.tick * 1000 - 1);
  const d = ride(id, { seconds: 8, dodge: () => true, placed: (w, e, R) => { w.player.x = R.ax; w.player.y = R.ay; } }); assert.equal(d.w.hurts.length, 0, 'a dodge takes none');
});
test('Pincer Rail: its ends are clamped to dry land (it never rides into water); everything clears on its death and on a reload', () => {
  const wet = (x, y) => y > 21.6; let n = 0;
  for (let i = 0; i < 12; i++) { let wetSeen = false, R = null; fire('crabRail', { player: { x: 20 + (i % 3) - 1, y: 23 }, wet, seconds: 6, setup: (w, e) => { e.id = `dry${i}`; }, each: (w, e) => { if (wet(e.x, e.y)) wetSeen = true; if (!R && e.crabFx.rail.on) R = { ...e.crabFx.rail }; } });
    assert.ok(!wetSeen, 'never on water'); if (!R) continue; n++;
    for (const [x0, y0, x1, y1, l] of [[R.sx, R.sy, R.ax, R.ay, R.la], [R.sx, R.sy, R.bx, R.by, R.lb]]) for (let u = 0; u <= 1 && l > 0; u += .05) assert.ok(!wet(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u), 'the rail lies on land'); }
  assert.ok(n >= 6, `${n} rails`);
  const { id } = railCrab((R) => R.two);
  for (const end of ['death', 'reload']) { let done = false, after = null;
    fire('crabRail', { player: { x: 20, y: 23 }, seconds: 5, setup: (w, e) => { e.id = id; }, each: (w, e) => { const R = e.crabFx.rail;
      if (!done && R.stage === 'ride' && R.ends >= 1) { done = true; if (end === 'death') { e.hp = 0; e.dead = true; } else MOD.resetCrabRuntime(e); }
      else if (done && after == null) after = { rail: R.on, live: R.live, bolts: crabLive(e, 'bolts'), held: e.crabPose }; } });
    assert.ok(after && !after.rail && !after.live && after.bolts === 0, `${end}: ${JSON.stringify(after)}`); }
});
test('Ground Slam: one claw or both (hashed); each ring marked, the slam lands in it once, a shockwave runs out and hits once (one hit a slam); a dodge takes none', () => {
  const sl = (id, player, o = {}) => fire('crabSlam', { player, seconds: o.seconds || 2.4, dodge: o.dodge, setup: (w, e) => { e.id = id; }, each: o.each });
  const kinds = new Set(); let one = null, two = null;
  for (let i = 0; i < 30 && !(one && two); i++) { let rings = 0, marked = false; sl(`slam${i}`, { x: 20, y: 19.9 }, { each: (w, e, s) => { if (s.attack === 'crabSlam' && s.phase === 'windup') { rings = Math.max(rings, crabLive(e, 'slams')); if (s.tele?.type === 'circle') marked = true; } } });
    assert.ok(marked); kinds.add(rings); if (rings === 1 && !one) one = `slam${i}`; if (rings === 2 && !two) two = `slam${i}`; }
  assert.deepEqual([...kinds].sort(), [1, 2], 'one claw and both');
  for (const id of [one, two]) {
    const hit = sl(id, { x: 20, y: 19.9 }); assert.equal(hit.w.hurts.filter((h) => h.source === 'crabSlam').length, 1, `${id}: in the ring, once`);
    // out past the ring, where only the wave reaches
    let spot = null; const far = sl(id, { x: 20, y: 22.4 }, { seconds: 4.2, each: (w, e, s) => { if (!spot && e.crabFx.slams[0].on) { const q = e.crabFx.slams[0]; spot = { x: q.x, y: q.y }; } } });
    const waveHits = far.w.hurts.filter((h) => h.source === 'crabSlam'); assert.ok(spot && Math.hypot(20 - spot.x, 22.4 - spot.y) > CRAB.slam.r + .3, 'outside the ring');
    assert.equal(waveHits.length, 1, `${id}: the wave, once`); assert.ok(waveHits[0].amount < hit.w.hurts.find((h) => h.source === 'crabSlam').amount, 'the wave chips');
    assert.equal(crabLive(far.e, 'slams'), 0, 'the waves run out');
    assert.equal(sl(id, { x: 20, y: 19.9 }, { dodge: () => true }).w.hurts.length, 0, 'a dodge takes none'); }
});
test('Standard View: the rail, its bolts and the slam draw with finite numbers; held, the Wayfarer is drawn up in its claw', () => {
  const { id } = railCrab((R) => R.two); let shot = 0;
  fire('crabRail', { player: { x: 20, y: 23 }, seconds: 5, setup: (w, e) => { e.id = id; }, each: (w, e, s, t) => { if ((t * 30 | 0) % 6) return; const c = ctx2d(); drawLandCrab(c, e, 48, t * 1000); drawCrabGround(c, e, 48, t * 1000); assert.equal(c.__calls.bad, 0, e.crabFx.rail.stage); shot++; } });
  fire('crabSlam', { player: { x: 20, y: 19.9 }, seconds: 2, each: (w, e, s, t) => { const c = ctx2d(); drawLandCrab(c, e, 48, t * 1000); drawCrabGround(c, e, 48, t * 1000); assert.equal(c.__calls.bad, 0); } });
  assert.ok(shot > 10);
  const r = fire('crabGrabTwo', { player: { x: 20, y: 19.5 }, seconds: 1.6 }); assert.ok(r.e.crabHolding, 'held');
  drawLandCrab(ctx2d(), r.e, 48, 1600); const lift = RENDER.crabHeldLift({ player: { heldBy: r.e.id }, enemies: [r.e] }); assert.ok(lift > .3, `up in its claws: ${lift}`);
  assert.equal(RENDER.crabHeldLift({ player: { heldBy: null }, enemies: [r.e] }), 0);
});

// ------------------------------------------------------------------------------------------------ Tim's Close View review (2026-12-10)
// "The legs aren't really connected ... a little too blocky ... too insect-like instead of crab-like. Give it 8 legs instead of 6."
// Inside the carapace outline (unit [along, across] pairs), and how far in from its edge.
function insideOutline(O, u, v) { let inside = false; const n = O.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) { const ui = O[i * 2], vi = O[i * 2 + 1], uj = O[j * 2], vj = O[j * 2 + 1]; if ((vi > v) !== (vj > v) && u < (uj - ui) * (v - vi) / (vj - vi) + ui) inside = !inside; } return inside; }
function edgeDistance(O, u, v) { let best = Infinity; const n = O.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = O[i * 2], ay = O[i * 2 + 1], bx = O[j * 2], by = O[j * 2 + 1], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(u - ax - dx * t, v - ay - dy * t)); } return best; }
const skinAt = (F, v) => { const m = F.mesh, S = F.skin, a = m.skin[v * 4], b = m.skin[v * 4 + 2], w = m.skin[v * 4 + 3], x = m.positions[v * 3], y = m.positions[v * 3 + 1], z = m.positions[v * 3 + 2], out = [0, 0, 0];
  for (const [bone, k] of [[a, 1 - w], [b, w]]) { if (k <= 0) continue; const o = bone * 12; out[0] += k * (S[o] * x + S[o + 1] * y + S[o + 2] * z + S[o + 3]); out[1] += k * (S[o + 4] * x + S[o + 5] * y + S[o + 6] * z + S[o + 7]); out[2] += k * (S[o + 8] * x + S[o + 9] * y + S[o + 10] * z + S[o + 11]); }
  return out; };
const blended = (m, A, Bn) => { let n = 0; for (let v = 0; v < m.vertexCount; v++) { const a = m.skin[v * 4], b = m.skin[v * 4 + 2], w = m.skin[v * 4 + 3]; if (w > 0 && w < 1 && ((a === A && b === Bn) || (a === Bn && b === A))) n++; } return n; };
function cvCrab(set = {}) { const e = createCombatant(CRAB_KIND, 0, 0, true, []); e.landCrab = true; e.id = 'cv'; e.x = 10; e.y = 10; e.scale = 1.25; crabPools(e); Object.assign(e, set); if (set.moving) e.crabFx.moving = 1; return e; }
const cvEnv = (e, now, o = {}) => ({ x: e.x + .5, y: e.y + .5, z: 0, scale: e.scale, now, reduce: false, tier: o.tier || 'full', target: { x: e.x + 3, y: e.y + .5 }, dead: false });
function settleCv(e, tr, from = 1000, ms = 900, o = {}) { let F; for (let t = 0; t <= ms; t += 33) F = sampleCrab(tr, e, cvEnv(e, from + t, o)); return F; }

test('Close View: eight walking legs, four a side, and two claws, each one skin from under the rim (coxa, knee, wrist: no gaps); within budget at every tier', () => {
  assert.equal(CRAB_LEGS.length, 8); assert.equal(CRAB_LEGS.filter((L) => L.side < 0).length, 4); assert.equal(CRAB_LEGS.filter((L) => L.side > 0).length, 4);
  assert.ok(CRAB_SKELETON.count <= BEAST_SLOT.maxBones, `${CRAB_SKELETON.count} bones`);
  const I = CRAB_SKELETON.index, W = CRAB_SKELETON.bindWorld;
  for (const tier of ['full', 'balanced', 'low']) { const m = crabMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier], `${tier}: ${m.triangles}`);
    for (const L of CRAB_LEGS) { assert.ok(blended(m, I.body, I[L.top]) >= 4, `${tier} ${L.top}: its coxa joins the body`); assert.ok(blended(m, I[L.top], I[L.low]) >= 4, `${tier} ${L.top}: one skin across the knee`); }
    for (const s of ['L', 'R']) { assert.ok(blended(m, I.body, I['arm' + s]) >= 4 && blended(m, I['arm' + s], I['fore' + s]) >= 4 && blended(m, I['fore' + s], I['claw' + s]) >= 4, `${tier} claw ${s}: shoulder, elbow, wrist one skin`);
      assert.ok(blended(m, I.fish, I['fin' + s]) >= 2, `${tier}: the fish's ${s} wing joins its body`); } }
  // every hip is tucked under the carapace (inside its outline, below its rim), and the shoulders too
  const O = RENDER.crabOutline(16, 16);
  for (const n of [...CRAB_LEGS.map((L) => L.top), 'armL', 'armR']) { const i = I[n] * 3, f = W[i], r = W[i + 1], z = W[i + 2];
    assert.ok(insideOutline(O, f / CRAB_RIG.shell[0], r / CRAB_RIG.shell[1]) && z < CRAB_RIG.shellZ, `${n} under the shell`); }
  // the carapace is wider than it is long; the moss and the odd mushroom on its claws and legs are sparse (full and balanced only)
  assert.ok(CRAB_RIG.shell[1] > CRAB_RIG.shell[0]);
  const moss = [parseInt(RENDER.CRAB_ART.mossDark.slice(1), 16)].map((h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255])[0];
  const mossOn = (m, bone) => { let n = 0; for (let v = 0; v < m.vertexCount; v++) if (m.skin[v * 4] === I[bone] && Math.abs(m.colors[v * 3] - moss[0]) < .01 && Math.abs(m.colors[v * 3 + 1] - moss[1]) < .01) n++; return n; };
  assert.ok(mossOn(crabMesh('full'), 'clawR') > 0 && mossOn(crabMesh('full'), 'legR0') > 0, 'moss on a claw and a leg'); assert.equal(mossOn(crabMesh('low'), 'clawR'), 0, 'none at low');
});

test('Close View: every knife tip stands where the game\'s foot is (what is seen is what hurts), every knee arched above its hip; the gait alternates and lifts the same feet', () => {
  const I = CRAB_SKELETON.index;
  // the tip vertex of each leg: its shin's farthest point out
  const tips = CRAB_LEGS.map((L) => { const m = crabMesh('full'), low = I[L.low]; let best = -1, far = -1; for (let v = 0; v < m.vertexCount; v++) if (m.skin[v * 4] === low && !(m.skin[v * 4 + 3] > 0)) { const d = Math.abs(m.positions[v * 3 + 1]); if (d > far) { far = d; best = v; } } return best; });
  for (const walking of [false, true]) for (let ph = 0; ph < 8; ph++) {
    const e = cvCrab({ crabWalk: ph * Math.PI / 4 / CRAB.body.gait, moving: walking }), tr = createCrabTrack(), F = settleCv(e, tr), env = cvEnv(e, 0);
    let lifted = 0;
    CRAB_LEGS.forEach((L, n) => { const p = skinAt(F, tips[n]), foot = crabFootAt(e, L.side, L.i, { x: 0, y: 0 }), up = walking && Math.sin(MOD.crabStepPhase(e, L.side, L.i)) > .05;
      assert.ok(Math.hypot(p[0] - (foot.x + env.x - e.x), p[1] - (foot.y + env.y - e.y)) < .04, `${L.top} tip on its foot (${walking} ${ph})`);
      if (up) { lifted++; assert.ok(p[2] > .01, `${L.top} lifted`); } else if (!walking || Math.sin(MOD.crabStepPhase(e, L.side, L.i)) <= 0) assert.ok(Math.abs(p[2]) < .01, `${L.top} planted (${p[2]})`);
      const hip = tr.pose.wp[I[L.top] * 3 + 2], knee = tr.pose.wp[I[L.low] * 3 + 2]; assert.ok(knee > hip, `${L.top}: knee arched above its hip`); });
    assert.ok(lifted <= 4, 'never more than half its feet up');
    // the alternating tetrapod: neighbours on a side, and partners across, are out of step
    if (walking) for (const k of [-1, 1]) for (let i = 0; i < CRAB.body.feet; i++) { const a = Math.sin(MOD.crabStepPhase(e, k, i));
      if (i + 1 < CRAB.body.feet) assert.ok(a * Math.sin(MOD.crabStepPhase(e, k, i + 1)) <= 1e-9, 'neighbours alternate');
      assert.ok(a * Math.sin(MOD.crabStepPhase(e, -k, i)) <= 1e-9, 'partners alternate'); }
  }
});

test('Close View: the claws ease to each pose (a wind-up rears, a jab reaches out; nothing jumps), the movable finger opens; Captain Mushroom\'s wings beat in flight and fold back as it rides', () => {
  const e = cvCrab(), tr = createCrabTrack(); let F = settleCv(e, tr); const I = CRAB_SKELETON.index, z0 = tr.pose.wp[I.clawR * 3 + 2], x0 = tr.pose.wp[I.clawR * 3];
  e.crabPose = 'pincerWind'; e.crabSide = 1; F = sampleCrab(tr, e, cvEnv(e, 1933)); const z1 = tr.pose.wp[I.clawR * 3 + 2]; F = settleCv(e, tr, 1966); const z2 = tr.pose.wp[I.clawR * 3 + 2];
  assert.ok(z1 > z0 && z1 < z2 && z2 - z0 > .15, `the wind-up rears, eased (${z0.toFixed(2)} ${z1.toFixed(2)} ${z2.toFixed(2)})`);
  e.crabPose = 'pincer'; F = settleCv(e, tr, 3000); assert.ok(tr.pose.wp[I.clawR * 3] - x0 > .1, 'the jab reaches out');
  // the movable finger: open, then closed
  const pinch = () => { const o = I.pinchR * 9; return Math.atan2(tr.pose.wr[o + 1], tr.pose.wr[o]); };
  e.crabPose = null; e.crabOpen = 1; settleCv(e, tr, 4000); const open = pinch(); e.crabOpen = 0; settleCv(e, tr, 5000); assert.ok(Math.abs(open - pinch()) > .4, 'it opens and closes');
  // the fish: riding, wings folded back; aloft, beating
  const finTip = (Fr) => { const m = Fr.mesh, fin = I.finR; let best = -1, far = -1; for (let v = 0; v < m.vertexCount; v++) if (m.skin[v * 4] === fin && !(m.skin[v * 4 + 3] > 0)) { const d = Math.abs(m.positions[v * 3 + 1]); if (d > far) { far = d; best = v; } } return skinAt(Fr, best); };
  const r = cvCrab(), rt = createCrabTrack(), Fr = settleCv(r, rt), fishAt = [rt.pose.wp[I.fish * 3], rt.pose.wp[I.fish * 3 + 1]], tip = finTip(Fr), h = MOD.crabHeading(r);
  assert.ok((tip[0] - fishAt[0]) * h.x + (tip[1] - fishAt[1]) * h.y < -.1, 'folded back along it as it rides');
  const a = cvCrab(); Object.assign(a.crabFx.fish, { mode: 'fly', x: a.x, y: a.y, z: 1.2, ax: 0, ay: 1 }); const at = createCrabTrack(); const zs = [];
  for (let t = 0; t < 400; t += 33) { const Fa = sampleCrab(at, a, cvEnv(a, 1000 + t)); zs.push(finTip(Fa)[2]); }
  assert.ok(Math.max(...zs) - Math.min(...zs) > .15, 'its wings beat in flight');
});

// ------------------------------------------------------------------------------------------------ Tim's review 3 (2026-12-10)
// "The body reads as a hamburger": a crab's carapace from above (a shallow front curve, a deeper, rounder back, sharp spines at the sides
// where they meet), flatter, in both views; and in the standard view the legs stay on the body in every facing.
test('the carapace outline: a shallow front curve, a deep round back, sharp spines at the sides; low; the same outline in both views', () => {
  const C = RENDER.CRAB_OUTLINE, q = { x: 0, y: 0 }, front = RENDER.crabRimFront(0, q).x - C.base, back = C.heel - RENDER.crabRimBack(1, q).x;
  assert.ok(front > 0 && back > front * 1.4, `the back (${back}) deeper than the front (${front})`);
  assert.ok(C.spine[1] > C.waist * 1.25 && C.spine[1] > 1.2, 'the spines stand out past the sides');
  // sharp: the outline turns hard at each spine's tip (its two edges meet at well under a right angle)
  const O = RENDER.crabOutline(12, 12), n = O.length / 2; let tip = 0; for (let i = 0; i < n; i++) if (O[i * 2 + 1] > O[tip * 2 + 1]) tip = i;
  const a = [O[(tip - 1) * 2] - O[tip * 2], O[(tip - 1) * 2 + 1] - O[tip * 2 + 1]], b = [O[(tip + 1) * 2] - O[tip * 2], O[(tip + 1) * 2 + 1] - O[tip * 2 + 1]];
  const ang = Math.acos((a[0] * b[0] + a[1] * b[1]) / Math.hypot(...a) / Math.hypot(...b)) * 180 / Math.PI; assert.ok(ang < 70, `a sharp spine (${ang.toFixed(0)}°)`);
  // wider than long, and low: a gentle dome, not a puck
  const len = C.base + C.front - (C.heel - C.back), wid = 2 * C.spine[1]; assert.ok(wid > len, 'wider than long');
  assert.ok(RENDER.CRAB_SHAPE.dome <= .26 && RENDER.CRAB_SHAPE.rimDrop <= .07, 'standard view: low'); assert.ok(CRAB_RIG.shell[2] / (CRAB_RIG.shell[0] * len / 2) < .4, 'close view: low');
  // the close view's shell is that outline (its widest point a spine tip)
  const m = crabMesh('full'), body = CRAB_SKELETON.index.body, W = CRAB_SKELETON.bindWorld; let wide = 0;
  for (let v = 0; v < m.vertexCount; v++) if (m.skin[v * 4] === body) wide = Math.max(wide, Math.abs(m.positions[v * 3 + 1] - W[body * 3 + 1]));
  assert.ok(Math.abs(wide - C.spine[1] * CRAB_RIG.shell[1]) < .02, `close view spans spine to spine (${wide.toFixed(3)})`);
});

test('Standard View: every leg roots on the shell\'s edge, under its rim, in all 8 facings, mid-turn, walking, dashing and attacking', () => {
  const O = RENDER.crabOutline(16, 16), S = RENDER.CRAB_SHAPE, q = { x: 0, y: 0 };
  for (let i = 0; i < CRAB.body.feet; i++) { RENDER.crabLegRoot(i, q); assert.ok(insideOutline(O, q.x, q.y), `leg ${i} inside the shell`); assert.ok(edgeDistance(O, q.x, q.y) < .16, `leg ${i} at the shell's edge`); }
  // drawn: in every heading (16, the 8 facings and between) and pose, the legs' first segment starts inside the shell's drawn outline
  const ctx = ctx2d(), poses = [null, 'scuttle', 'pincer', 'grabHold', 'rail', 'slam', 'spout']; let checked = 0;
  for (let a = 0; a < 16; a++) for (const pose of poses) { const h = { x: Math.cos(a * Math.PI / 8), y: Math.sin(a * Math.PI / 8) }, e = { id: `face${a}${pose}`, kind: CRAB_KIND, x: 5, y: 5, scale: 1.25, hp: 1, maxHp: 1, crabHeading: h, crabPose: pose, crabSide: 1, crabWalk: a * .1, crabOpen: .3 };
    crabPools(e); e.crabFx.moving = 1; e.crabFx.fish.mode = 'gone';
    for (let side = -1; side <= 1; side += 2) for (let i = 0; i < CRAB.body.feet; i++) { RENDER.crabLegRoot(i, q); const along = q.x * S.len, across = side * q.y * S.wid;
      // its root in the world, and back into the shell's frame: on the shell, whatever the heading
      const wx = e.x + h.x * along * e.scale - h.y * across * e.scale, wy = e.y + h.y * along * e.scale + h.x * across * e.scale, dx = (wx - e.x) / e.scale, dy = (wy - e.y) / e.scale;
      const u = (dx * h.x + dy * h.y) / S.len, v = (-dx * h.y + dy * h.x) / S.wid; assert.ok(insideOutline(O, u, Math.abs(v)), `heading ${a} ${pose}: leg ${side} ${i} on the shell`); checked++; }
    assert.ok(drawLandCrab(ctx, e, 48, 1000 + a)); }
  assert.equal(checked, 16 * poses.length * 8);
});

// ------------------------------------------------------------------------------------------------ Tim's review 4 (2026-12-10)
// Legs and eye stalks connected in every view and facing; a less friendly, barbed crab; the moss as Captain Mushroom's nest; and now and
// then a little flourish of his over the shell (presentation only).
// A Close View point (world) back into the carapace's own frame (bind units, its rim at z 0), through the body bone's skin matrix.
function bodyFrame(F, p) { const o = CRAB_SKELETON.index.body * 12, S = F.skin, a = [[S[o], S[o + 1], S[o + 2]], [S[o + 4], S[o + 5], S[o + 6]], [S[o + 8], S[o + 9], S[o + 10]]], t = [p[0] - S[o + 3], p[1] - S[o + 7], p[2] - S[o + 11]];
  const det = a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]);
  const inv = [[a[1][1] * a[2][2] - a[1][2] * a[2][1], a[0][2] * a[2][1] - a[0][1] * a[2][2], a[0][1] * a[1][2] - a[0][2] * a[1][1]], [a[1][2] * a[2][0] - a[1][0] * a[2][2], a[0][0] * a[2][2] - a[0][2] * a[2][0], a[0][2] * a[1][0] - a[0][0] * a[1][2]], [a[1][0] * a[2][1] - a[1][1] * a[2][0], a[0][1] * a[2][0] - a[0][0] * a[2][1], a[0][0] * a[1][1] - a[0][1] * a[1][0]]];
  const q = inv.map((r) => (r[0] * t[0] + r[1] * t[1] + r[2] * t[2]) / det); q[2] -= CRAB_RIG.shellZ; return q; }
const HEADINGS = Array.from({ length: 16 }, (_, a) => ({ x: Math.cos(a * Math.PI / 8), y: Math.sin(a * Math.PI / 8) }));

test('Standard View: both eye stalks root on the dome inside the front rim, in every facing and pose (as the legs do)', () => {
  const O = RENDER.crabOutline(16, 16), q = { x: 0, y: 0 }, S = RENDER.CRAB_SHAPE;
  for (const f of [-1, 1]) { RENDER.crabStalkRoot(f, q); assert.ok(insideOutline(O, q.x, Math.abs(q.y)), `stalk ${f} inside the shell`); assert.ok(edgeDistance(O, q.x, Math.abs(q.y)) > .05, `stalk ${f} on the shell, not its edge`);
    assert.ok(q.x > .4, 'at the front'); assert.ok(1 - q.x * q.x - q.y * q.y > 0, 'on the dome'); }
  // drawn in every heading and pose: its root's world place, back into the shell's frame, stays inside the outline
  const ctx = ctx2d(); for (const [a, h] of HEADINGS.entries()) for (const pose of [null, 'scuttle', 'pincerWind', 'pincer', 'grabHold', 'slam', 'spoutWind']) {
    const e = { id: `eye${a}${pose}`, kind: CRAB_KIND, x: 5, y: 5, scale: 1.25, hp: 1, maxHp: 1, crabHeading: h, crabPose: pose, crabSide: 1, crabWalk: a * .1, crabOpen: .3 }; crabPools(e); e.crabFx.moving = 1;
    for (const f of [-1, 1]) { RENDER.crabStalkRoot(f, q); const along = q.x * S.len, across = q.y * S.wid, wx = h.x * along - h.y * across, wy = h.y * along + h.x * across;
      assert.ok(insideOutline(O, (wx * h.x + wy * h.y) / S.len, Math.abs(-wx * h.y + wy * h.x) / S.wid), `heading ${a} ${pose}: stalk ${f} on the shell`); }
    assert.ok(drawLandCrab(ctx, e, 48, 1000 + a)); }
  assert.equal(ctx.__calls.bad, 0, 'no NaN drawn');
});

test('Close View: every hip and both eye stalks stay on the body in all 16 headings, walking, mid-turn, dashing and attacking', () => {
  const O = RENDER.crabOutline(16, 16), I = CRAB_SKELETON.index, R0 = CRAB_RIG;
  const poses = [[null, false], [null, true], ['scuttle', true], ['pincerWind', false], ['pincer', false], ['grabHold', false], ['grab2Slam', false], ['slam', false], ['spout', false], ['railShoot', false]];
  let n = 0;
  for (const [a, h] of HEADINGS.entries()) for (const [pose, moving] of poses) {
    const e = cvCrab({ crabHeading: h, crabPose: pose, crabSide: 1, crabSlam: .5, crabWalk: a * .07, moving }), tr = createCrabTrack();
    let F = settleCv(e, tr, 1000, 330); e.crabHeading = HEADINGS[(a + 2) % 16]; F = sampleCrab(tr, e, cvEnv(e, 1400)); // and mid-turn, 45° on
    for (const Fr of [F]) {
      for (const L of CRAB_LEGS) { const w = [tr.pose.wp[I[L.top] * 3], tr.pose.wp[I[L.top] * 3 + 1], tr.pose.wp[I[L.top] * 3 + 2]], b = bodyFrame(Fr, w);
        assert.ok(insideOutline(O, b[0] / R0.shell[0], b[1] / R0.shell[1]) && b[2] <= 0 && b[2] > -.15, `${L.top} on the body (heading ${a}, ${pose}): ${b.map((x) => x.toFixed(3))}`); n++; }
      for (const s of ['L', 'R']) { const w = [tr.pose.wp[I['eye' + s] * 3], tr.pose.wp[I['eye' + s] * 3 + 1], tr.pose.wp[I['eye' + s] * 3 + 2]], b = bodyFrame(Fr, w);
        assert.ok(insideOutline(O, b[0] / R0.shell[0], b[1] / R0.shell[1]), `eye ${s} root inside the shell (heading ${a}, ${pose})`);
        assert.ok(b[2] >= -.01 && b[2] < R0.shell[2] * .5, `eye ${s} root on the rim's top, under the dome (${b[2].toFixed(3)})`); n++; } } }
  assert.equal(n, 16 * poses.length * 10);
  // the stalk's skin runs from its socket on the shell: its lowest vertex is at its root
  const m = crabMesh('full'); for (const s of ['L', 'R']) { let low = Infinity; for (let v = 0; v < m.vertexCount; v++) if (m.skin[v * 4] === I['eye' + s]) low = Math.min(low, m.positions[v * 3 + 2] - CRAB_SKELETON.bindWorld[I['eye' + s] * 3 + 2]); assert.ok(low < .001, `eye ${s}: its stalk starts at the shell`); }
});

test('Close View: barbs on every leg and claw (thorns along the thigh, the knee, the shin, the wrist and the palm), sharp joints, a sharp frontal edge; within budget', () => {
  const I = CRAB_SKELETON.index;
  // a thorn: flat-faced triangles whose point stands well off its bone's skin. Count them per bone (vertex triples with one far-out point)
  const flatFaces = (m, bone) => { let n = 0; for (let t = 0; t < m.indices.length; t += 3) { const [a, b, c] = [m.indices[t], m.indices[t + 1], m.indices[t + 2]]; if (m.skin[a * 4] !== bone || m.skin[b * 4] !== bone || m.skin[c * 4] !== bone) continue;
    const nrm = (v) => [m.normals[v * 3], m.normals[v * 3 + 1], m.normals[v * 3 + 2]], na = nrm(a), nb = nrm(b), nc = nrm(c); if (Math.abs(na[0] - nb[0]) + Math.abs(na[1] - nb[1]) + Math.abs(na[2] - nb[2]) + Math.abs(na[0] - nc[0]) + Math.abs(na[1] - nc[1]) + Math.abs(na[2] - nc[2]) < 1e-6) n++; } return n; };
  const want = { full: { leg: 9, shin: 6, claw: 12, fore: 3 }, balanced: { leg: 6, shin: 3, claw: 9, fore: 3 }, low: { leg: 1, shin: 0, claw: 1, fore: 1 } };
  for (const tier of ['full', 'balanced', 'low']) { const m = crabMesh(tier), W = want[tier]; assert.ok(m.triangles <= BEAST_SLOT.triangles[tier], `${tier}: ${m.triangles}`);
    for (const L of CRAB_LEGS) { assert.ok(flatFaces(m, I[L.top]) >= W.leg, `${tier} ${L.top}: its thorns (${flatFaces(m, I[L.top])})`); assert.ok(flatFaces(m, I[L.low]) >= W.shin, `${tier} ${L.low}: its thorns`); }
    for (const s of ['L', 'R']) { assert.ok(flatFaces(m, I['claw' + s]) >= W.claw, `${tier} claw ${s}: tubercles`); assert.ok(flatFaces(m, I['fore' + s]) >= W.fore, `${tier} wrist ${s}: its spine`); } }
  // the standard view carries a lighter set of the same
  assert.ok(RENDER.CRAB_BARBS.merus.length >= 2 && RENDER.CRAB_BARBS.palm.length >= 2 && RENDER.CRAB_BARBS.spur > 0);
});

test('the nest: a ring of moss round a hollow where Captain Mushroom sits, mushrooms round its edge, every piece on the shell in both views', () => {
  const N = RENDER.CRAB_NEST, O = RENDER.crabOutline(16, 16), q = { x: 0, y: 0 }, S = RENDER.CRAB_SHAPE;
  const kinds = [0, 1, 2].map((k) => N.items.filter((it) => it[3] === k).length); assert.ok(kinds[0] >= 8 && kinds[2] >= 4 && kinds[1] >= 3, 'cushions, mushrooms, lichens');
  // a ring, not a blob: the cushions go all the way round (no gap wider than 100°), the hollow inside them; mushrooms outside the ring
  const ang = N.items.filter((it) => it[3] === 0).map((it) => (it[0] + Math.PI * 4) % (Math.PI * 2)).sort((a, b) => a - b); let gap = 0; ang.forEach((a, i) => { gap = Math.max(gap, ((ang[(i + 1) % ang.length] - a) + Math.PI * 2) % (Math.PI * 2)); });
  assert.ok(gap < 100 * Math.PI / 180, `the ring goes round (${(gap * 180 / Math.PI).toFixed(0)}°)`); assert.ok(N.hollow < .85, 'a hollow in the middle');
  for (const it of N.items) { if (it[3] === 2) assert.ok(it[1] > 1.1, 'mushrooms round its outer edge'); if (it[3] === 0) assert.ok(Math.abs(it[1] - 1) < .1, 'cushions on the ring');
    RENDER.crabNestAt(it, q); const pad = it[2] * N.r * .5;
    assert.ok(insideOutline(O, (q.x - Math.sign(q.x) * pad) / S.len, (Math.abs(q.y) + pad) / S.wid), `standard view: ${it} on the shell`);
    assert.ok(insideOutline(O, (q.x - pad) / CRAB_RIG.shell[0], (Math.abs(q.y) + pad * .5) / CRAB_RIG.shell[1]), `close view: ${it} on the shell (${(q.x / CRAB_RIG.shell[0]).toFixed(2)}, ${(q.y / CRAB_RIG.shell[1]).toFixed(2)})`); }
  // where he sits is the hollow's middle: the game's ride spot (land-crab.ts: .22 × its scale behind its middle)
  const e = cvCrab(), h = MOD.crabHeading(e); Object.assign(e.crabFx.fish, { x: e.x - h.x * .22 * e.scale, y: e.y - h.y * .22 * e.scale }); // (where the game seats him)
  const tr = createCrabTrack(), F = settleCv(e, tr), I = CRAB_SKELETON.index, b = bodyFrame(F, [tr.pose.wp[I.fish * 3], tr.pose.wp[I.fish * 3 + 1], tr.pose.wp[I.fish * 3 + 2]]);
  assert.ok(Math.abs(b[0] - N.at) < .02 && Math.abs(b[1]) < .02, `close view: he sits in the hollow (${b.map((x) => x.toFixed(3))})`);
  // the close view's ring: moss all the way round the hollow and none in its middle
  const m = crabMesh('full'), mossCols = ['moss', 'mossLight', 'mossDark'].map((c) => parseInt(RENDER.CRAB_ART[c].slice(1), 16)).map((h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]);
  const sectors = new Set(); let inMiddle = 0; const W = CRAB_SKELETON.bindWorld;
  for (let v = 0; v < m.vertexCount; v++) { if (m.skin[v * 4] !== I.body || !mossCols.some((c) => Math.abs(m.colors[v * 3] - c[0]) < .01 && Math.abs(m.colors[v * 3 + 1] - c[1]) < .01 && Math.abs(m.colors[v * 3 + 2] - c[2]) < .01)) continue;
    const dx = m.positions[v * 3] - W[I.body * 3] - N.at, dy = m.positions[v * 3 + 1] - W[I.body * 3 + 1], d = Math.hypot(dx, dy); if (d < N.r * .4) inMiddle++; else if (d < N.r * 1.6) sectors.add(Math.floor(((Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4))); }
  assert.equal(sectors.size, 8, 'moss all the way round'); assert.equal(inMiddle, 0, 'a hollow in the middle');
});

test('Captain Mushroom\'s flourish: now and then up off the nest and round over the shell, then home; deterministic on its own riding clock; presentation only; never under reduced motion, mid-attack or with a sortie due', () => {
  const FL = RENDER.CRAB_FLOURISH, o = { on: 0 }, e = cvCrab(); const f = e.crabFx.fish;
  const at = (t, set = {}) => { f.t = t; Object.assign(e, set); return { ...RENDER.crabFlourish(e, o) }; };
  assert.equal(at(FL.at - .1).on, 0, 'not before'); const mid = at(FL.at + FL.last / 2); assert.equal(mid.on, 1); assert.ok(mid.z > FL.rise * .9, 'up off the nest');
  assert.equal(at(FL.at + FL.last + .1).on, 0, 'and down again'); const end = at(FL.at + FL.last - 1e-3); assert.ok(Math.hypot(end.a, end.c, end.z) < .01, 'home at its end');
  const begin = at(FL.at + 1e-3); assert.ok(Math.hypot(begin.a, begin.c, begin.z) < .01, 'from the nest at its start');
  assert.equal(at(FL.at + FL.every + FL.last / 2).on, 1, 'again later'); assert.ok(at(FL.at + FL.every + FL.last / 4).c * at(FL.at + FL.last / 4).c < 0, 'to the other side the next time');
  assert.deepEqual(at(4.2), at(4.2), 'deterministic');
  // never: mid-attack, holding her, dead, while flying, or with a sortie due
  assert.equal(at(FL.at + 1, { crabPose: 'pincer' }).on, 0); e.crabPose = null; assert.equal(at(FL.at + 1, { crabHolding: true }).on, 0); e.crabHolding = false;
  f.mode = 'fly'; assert.equal(at(FL.at + 1).on, 0); f.mode = 'ride';
  e.aggro = true; f.next = .5; assert.equal(at(FL.at + 1).on, 0, 'a sortie is due'); f.next = 30; assert.equal(at(FL.at + 1).on, 1); e.aggro = false;
  // presentation only: drawing and sampling it change nothing of the game's
  f.t = FL.at + 1; const s = { id: 'fl', kind: CRAB_KIND, x: 5, y: 5, scale: 1.25, hp: 1, maxHp: 1, crabHeading: { x: 0, y: 1 }, crabPose: null, crabWalk: 0 }; crabPools(s); s.crabFx.fish.t = FL.at + 1;
  const fish0 = JSON.stringify(s.crabFx.fish); for (let t = 0; t < 10; t++) drawLandCrab(ctx2d(), s, 48, 1000 + t * 30); assert.equal(JSON.stringify(s.crabFx.fish), fish0, 'the standard view leaves the fish be');
  const tr = createCrabTrack(), I = CRAB_SKELETON.index, before = JSON.stringify({ fish: f, x: e.x, y: e.y, hp: e.hp }); settleCv(e, tr, 1000, 200); assert.equal(JSON.stringify({ fish: f, x: e.x, y: e.y, hp: e.hp }), before, 'the close view leaves the fish be');
  // the close view: up off the nest during it; home (in the hollow) outside it; none under reduced motion
  const fishZ = (t, reduce = false) => { f.t = t; const r = createCrabTrack(); let F; for (let k = 0; k <= 300; k += 33) F = sampleCrab(r, e, { ...cvEnv(e, 2000 + k), reduce }); return bodyFrame(F, [r.pose.wp[I.fish * 3], r.pose.wp[I.fish * 3 + 1], r.pose.wp[I.fish * 3 + 2]]); };
  const home = fishZ(1), up = fishZ(FL.at + FL.last / 2), still = fishZ(FL.at + FL.last / 2, true);
  assert.ok(up[2] - home[2] > FL.rise * .8, `up off the nest (${home[2].toFixed(2)} -> ${up[2].toFixed(2)})`); assert.ok(Math.abs(still[2] - home[2]) < 1e-6 && Math.abs(still[0] - home[0]) < 1e-6, 'reduced motion: it stays put');
});

// ------------------------------------------------------------------------------------------------ Tim's review 5 (2026-12-10)
// "One of the legs sticks up ... instead of touching the ground naturally, it rises up above the crab's back." Every walking leg reads as
// planted: its knee a little above its hip, then down to its foot on the ground; none rises on screen above both its own foot and the shell.
test('Standard View: every walking leg is planted (foot on the ground, at or below its hip; knee a little above the hip), in 16 headings, every pose, walking and not', () => {
  const S = RENDER.CRAB_SHAPE, k = 1.25, J = {}, O = RENDER.crabOutline(16, 16); let n = 0;
  for (const [a, h] of HEADINGS.entries()) for (const [pose, rear] of [[null, 0], ['scuttle', 0], ['pincer', 0], ['grabHold', 0], ['slam', 0], ['spoutWind', .6], ['spout', 1]]) for (const walking of [0, 1]) for (let ph = 0; ph < 8; ph++) {
    const e = { id: `pl${a}`, kind: CRAB_KIND, x: 5, y: 5, scale: k, hp: 1, maxHp: 1, crabHeading: h, crabPose: pose, crabSide: 1, crabWalk: ph * Math.PI / 4 / CRAB.body.gait };
    const lift = S.lift * k + S.bob * k * walking + rear * .06 * k, tilt = rear * .3;
    // the shell's top on screen (its rim at `lift` and its dome's crown), screen y = world y - height
    let top = 5 - (lift + S.dome * k); for (let j = 0; j < O.length / 2; j++) { const u = O[j * 2] * S.len * k, v = O[j * 2 + 1] * S.wid * k; top = Math.min(top, 5 + h.y * u + h.x * v - (lift + tilt * u)); }
    for (const side of [-1, 1]) for (let i = 0; i < CRAB.body.feet; i++) { RENDER.crabLegJoints(e, h, side, i, k, lift, walking, 0, tilt, J); const tag = `heading ${a} ${pose} walk ${walking} phase ${ph}: leg ${side} ${i}`;
      const swing = Math.max(0, Math.sin(MOD.crabStepPhase(e, side, i))) * S.swing * k * walking;
      assert.ok(Math.abs(J.fu - swing) < 1e-9 && J.fu <= S.swing * k + 1e-9, `${tag}: its foot on the ground (or lifted on its beat)`);
      assert.ok(J.fu < J.hu, `${tag}: its foot below its hip`); assert.ok(J.au <= J.ku + 1e-9 && J.au >= J.fu - 1e-9, `${tag}: the ankle between knee and foot`);
      assert.ok(J.ku >= J.hu && J.ku - J.hu <= .1 * k + swing * .6 + 1e-9, `${tag}: its knee a little above its hip (${(J.ku - J.hu).toFixed(3)})`);
      assert.ok(J.ku < lift + S.dome * k * .5, `${tag}: its knee below the back`);
      // on screen: the knee never above both its own foot and the shell's top (a leg reaching back shows behind the shell, going down)
      const kneeY = J.ky - J.ku, footY = J.fy - J.fu; assert.ok(kneeY >= Math.min(footY, top) - .12 * k, `${tag}: it does not stick up (knee ${kneeY.toFixed(2)}, foot ${footY.toFixed(2)}, shell top ${top.toFixed(2)})`);
      // and its foot stands where the game's does (what is seen is what hurts)
      const ft = crabFootAt(e, side, i, { x: 0, y: 0 }); assert.ok(Math.hypot(ft.x - J.fx, ft.y - J.fy) < 1e-9); n++; } }
  assert.equal(n, 16 * 7 * 2 * 8 * 8);
  // dying, the legs fold in under it and stay below the back
  const e = { id: 'die', kind: CRAB_KIND, x: 5, y: 5, scale: k, hp: 0, maxHp: 1, crabHeading: { x: 0, y: 1 }, crabWalk: 0 };
  for (let i = 0; i < CRAB.body.feet; i++) { RENDER.crabLegJoints(e, { x: 0, y: 1 }, 1, i, k, S.lift * k * .5, 0, 1, -.1, J); assert.ok(J.ku < S.lift * k * .5 + S.dome * k && J.fu < J.hu + .3 * k); }
});
