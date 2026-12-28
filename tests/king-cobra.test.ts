// The King Cobra (Tim, 2026-12-05): a world beast on the Machine Queen's architecture. Its modules are tested directly (king-cobra.ts,
// king-cobra-hooks.ts, close-view-beast-cobra.ts) in a headless arena; two Games cover the real hunt and exact resume.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, PLACEMENT, PASSING, ENCOUNTER, POOL, DINO_ROAMING, ensureWorldBeasts, worldBeastFor, passingBeastFor, beastClaimChance, noteSectionVisit, worldBeastSlain, poolEligible, poolWeight, poolTotal, poolClaim, poolRoll, encounterChance, POOL_FRESH_IDS } from '../src/world-beasts.ts';
import { FAR_REALMS } from '../src/far-realms.ts';
import { COBRA, COBRA_KIND, COBRA_PROFILE, COBRA_ATTACKS, COBRA_MOVES, COBRA_PICKED, COBRA_VENOM, COBRA_ECHO, cobraLive, cobraPools, cobraBodyPoint, cobraPreyEligible, cobraFindPrey, ensureCobraState, doseCobraVenom, tickCobraVenom, venomDoseTotal, venomTicksLeft, startHypno, tickHypno, hypnoStep, cobraEchoRoll, cobraFlurryBites, grabTick } from '../src/king-cobra.ts';
import { cobraWorld, cobraHypnoInput, cobraEchoGuard, cobraEchoTick, cobraHidesPlayer, cobraGrabInput } from '../src/king-cobra-hooks.ts';
import { COBRA_DANGER } from '../src/king-cobra-render.ts';
import { cobraMesh, COBRA_SKELETON, createCobraTrack, sampleCobra } from '../src/close-view-beast-cobra.ts';
import { CLOSE_VIEW_BEASTS, closeViewBeastEligible } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, PACK_KINDS, BOSS_POISE } from '../src/monster-pack.ts';
import { ECHOES } from '../src/echoes.ts';
import { SONGS, LINER_NOTES, validateSong } from '../src/soundtrack-songs.ts';
import { BOSS_THEMES, bossKey } from '../src/soundtrack-director.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const sectionMap = (kind = 'grass') => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind, blocked: kind !== 'grass' })), objects: [] });
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Cobra'); }; try { return fn(); } finally { Math.random = r; } };

// ------------------------------------------------------------------------------------------------ the row and the shared vacancy
test('the row: listed after the Queen, chance 0 (the pacing sum unchanged), minDepth 6, home in the dunes, its numbers from COBRA_PROFILE, never passing', () => {
  const B = WORLD_BEASTS.kingCobra; assert.ok(WORLD_BEAST_IDS.indexOf('kingCobra') > WORLD_BEAST_IDS.indexOf('machineQueen'), 'after every older beast');
  assert.equal(B.kind, COBRA_KIND); assert.equal(B.chance, 0); assert.equal(B.minDepth, 6); assert.equal(B.home, 'dunes');
  for (const k of ['hitsToKill', 'hpPerLevel', 'damageShare', 'speed', 'attackGap', 'staggerResistance']) assert.equal(B[k], COBRA_PROFILE[k], k);
  for (const at of [[9, 3], [FAR_REALMS.start + 5, 3]]) { const total = WORLD_BEAST_IDS.reduce((n, id) => n + beastClaimChance(id, ...at) * ENCOUNTER.chanceScale, 0); assert.ok(total < .27, `${at}: ${total}`); assert.equal(beastClaimChance('kingCobra', ...at), 0); }
  assert.equal(BEAST_APERTURE.kingCobra, 8); assert.ok(PASSING.not.includes('kingCobra')); assert.ok(PLACEMENT.bigBeasts.includes('kingCobra'));
  const p = freshSave(); p.seed = 'PASS-C'; ensureWorldBeasts(p); p.perception = { aperture: 1e6 };
  for (let i = 0; i < 1500; i++) assert.notEqual(passingBeastFor(p, sectionMap(), 9 + i, 4, i)?.passingBeast, 'kingCobra');
  assert.ok(MONSTER_PACK.kingCobra.unique && PACK_KINDS.includes('kingCobra')); assert.deepEqual(MONSTER_PACK.kingCobra.attacks, COBRA_MOVES);
  assert.ok(BOSS_POISE.kingCobra, 'its own poise entry');
});

test('the pool: the total is the rows\' own (busy beasts at busyShare); one hashed pick among the free eligible beasts, equal weights but the dinosaurs\' ring rule', () => {
  assert.deepEqual([POOL.version, POOL.busyShare, POOL.busyFrom, POOL.weight.dinoInner], [7 /* the Errata (2026-12-28) */, .5, 8, DINO_ROAMING.inner]); // version 5 (2026-12-28): the Lodestar Keel joins on its own ground (tests/lodestar-keel.test.ts) // version 4 (2026-12-28): the Gnomon joins on its own ground (tests/gnomon.test.ts) // version 2 (2026-12-26): the rotation (tests/beast-unstick.test.ts); version 3 (2026-12-27): the roam (tests/boss-roam.test.ts); a fresh save has met no beast, so every weight here is the same
  const s = freshSave(); s.seed = 'POOL-C'; ensureWorldBeasts(s); s.perception = { aperture: 1e6 }; const all = () => true, none = () => false;
  for (const at of [[9, 5], [FAR_REALMS.start + 9, 5]]) {
    const ids = WORLD_BEAST_IDS.filter((id) => poolEligible(s, id, ...at)); assert.ok(ids.includes('kingCobra') && ids.includes('machineQueen'));
    const want = 1 - ids.reduce((n, id) => n * (1 - beastClaimChance(id, ...at) * encounterChance(s)), 1);
    assert.ok(Math.abs(poolTotal(s, ids, all, ...at) - want) < 1e-12, 'all free: exactly the rows\' combined chance');
    const half = 1 - ids.reduce((n, id) => n * (1 - beastClaimChance(id, ...at) * encounterChance(s) * POOL.busyShare), 1); assert.ok(Math.abs(poolTotal(s, ids, none, ...at) - half) < 1e-12, 'busy beasts count at busyShare');
    assert.equal(poolEligible(s, 'doomChaser', ...at), at[0] >= FAR_REALMS.start, 'the Doom Chaser only beyond his line');
    assert.equal(poolWeight('pachy', ...at), at[0] >= FAR_REALMS.start ? 1 : DINO_ROAMING.inner); assert.equal(poolWeight('kingCobra', ...at), 1); }
  assert.equal(poolEligible(s, 'kingCobra', 3, 2), false, 'its minDepth'); const low = freshSave(); low.perception = { aperture: 0 }; assert.equal(poolEligible(low, 'kingCobra', 9, 5), false, 'its Aperture tier');
  // the pick: hashed (the same twice), only free beasts, every one of them picked about equally often
  const picks = {}; let claims = 0;
  for (let i = 0; i < 40000; i++) { const at = [FAR_REALMS.start + 7 + (i % 400), 3 + Math.floor(i / 400)], id = poolClaim(s, ...at, all); assert.equal(poolClaim(s, ...at, all), id);
    if (id) { claims++; picks[id] = (picks[id] || 0) + 1; } }
  const ids = WORLD_BEAST_IDS.filter((id) => id !== 'gnomon' && id !== 'lodestarKeel' && id !== 'errata' /* POOL version 7 (2026-12-28): keep country, hamlets' outskirts and Pentagons only */ /* POOL version 5 (2026-12-28): the Lodestar Keel only on the isles, skyways and great-tree country;  POOL version 4 (2026-12-28): met only on the Dune Sea and the ash lands, its share there in tests/gnomon.test.ts */ && poolEligible(s, id, FAR_REALMS.start + 9, 5) /* since POOL version 3 (2026-12-27) the Unfolder and the Belfry too, at their home boost's mild lean */), mean = claims / ids.length;
  for (const id of ids) assert.ok(picks[id] > mean * .75 && picks[id] < mean * 1.25 * (POOL_FRESH_IDS.includes(id) ? POOL.roam.home[id] : 1), `${id}: ${picks[id]} (mean ${mean.toFixed(0)})`);
  for (let i = 0; i < 3000; i++) { const id = poolClaim(s, 20 + i, 7, (k) => k !== 'kingCobra'); assert.notEqual(id, 'kingCobra', 'never a busy beast'); }
  assert.ok(poolRoll(s, 20, 7) !== poolRoll({ ...s, seed: 'OTHER' }, 20, 7));
});

test('claims are stored, never derived: a beast holding a section keeps it; land beasts never claim the open sea; Math.random is never used', () => {
  const s = freshSave(); s.seed = 'POOL-KEEP'; ensureWorldBeasts(s); s.perception = { aperture: 1e6 };
  s.worldBeasts.machineQueen.active = { rx: 30, ry: 9, tries: 1 }; s.worldBeasts.kingCobra.active = { rx: 31, ry: 9, tries: 0 };
  noRandom(() => { assert.equal(worldBeastFor(s, sectionMap(), 30, 9)?.worldBeast, 'machineQueen'); assert.equal(worldBeastFor(s, sectionMap(), 31, 9)?.worldBeast, 'kingCobra'); });
  const sea = freshSave(); sea.seed = 'C-SEA'; ensureWorldBeasts(sea); sea.perception = { aperture: 1e6 }; let met = 0;
  for (let i = 0; i < 1500; i++) { for (const id of WORLD_BEAST_IDS) { sea.worldBeasts[id].active = null; sea.worldBeasts[id].cooldown = 0; } sea.beastGap = { fresh: 6, recent: [] };
    const q = worldBeastFor(sea, sectionMap('ocean'), 20 + i, 3); if (!q) continue; met++; assert.ok(['voidWalker', 'psychicCrystal', 'astralWorm', 'lightningGiant', 'mountainTurtle', 'wildStego', 'skyWhale', 'greatOctopus'].includes(q.worldBeast), q.worldBeast); }
  assert.ok(met > 20, `marine beasts still meet at sea (${met})`);
});

test('a walk: every beast eligible is met about as often as any other (no beast systematically rarer); the Queen and the Cobra too', () => {
  const s = freshSave(); s.seed = 'C-WALK'; ensureWorldBeasts(s); s.perception = { aperture: 1e6 }; const met = {}; let n = 0;
  for (let i = 0; i < 24000; i++) { const rx = FAR_REALMS.start + 7 + (i % 400), ry = 3 + Math.floor(i / 400); noteSectionVisit(s, `${rx},${ry}`); const q = worldBeastFor(s, sectionMap(), rx, ry); if (q) { n++; met[q.worldBeast] = (met[q.worldBeast] || 0) + 1; worldBeastSlain(s, q.worldBeast); } }
  const ids = WORLD_BEAST_IDS.filter((id) => poolEligible(s, id, FAR_REALMS.start + 9, 5) && id !== 'greatOctopus' /* coastal (great-octopus.ts OCTO_GROUND): inland only on its rare roll */ && id !== 'lodestarKeel' /* 2026-12-28: the isles, the skyways and great-tree country only (tests/lodestar-keel.test.ts) */ && id !== 'gnomon' /* 2026-12-28: the Dune Sea and the ash lands only (tests/gnomon.test.ts) */), mean = n / ids.length;
  for (const id of ids) assert.ok(met[id] > mean * .6 && met[id] < mean * 1.4, `${id}: ${met[id]} (mean ${mean.toFixed(0)})`);
  assert.ok(n / 24000 > .095 && n / 24000 < .115, `the far ring's total stays near its old .106 (${(n / 24000).toFixed(4)})`);
});

// ------------------------------------------------------------------------------------------------ the moves (a headless arena)
function fire(id, { seconds = 7, player = { x: 20, y: 20.4 }, dodge, each, setup } = {}) {
  const w = arena({ player, dodge }); w.cobraVenom = () => { w.venom = (w.venom || 0) + 1; return true; }; w.cobraHypno = (e, s) => { w.hyp = s; return true; }; w.stunned = 0; w.stun = (s) => { w.stunned = s; };
  const e = beast(w, 'kingCobra', { id: 'kc', hp: 6000, damage: 100 }); setup?.(w, e); run(w, .05);
  const s = e.pack; s.cd = {}; s.gap = 0; s.attack = null; s.seq = 1; for (const k of COBRA_MOVES) if (k !== id) s.cd[k] = 999;
  const peak = {}; let tele = false, teleBeforeHit = null, started = false, held = 0;
  run(w, seconds, () => { if (s.attack === id) started = true; if (s.tele) tele = true; if ((w.hurts.length || w.hyp || w.creatureHits.length) && teleBeforeHit === null) teleBeforeHit = tele; if (w.heldId) held++;
    for (const k of Object.keys(COBRA.caps)) peak[k] = Math.max(peak[k] || 0, cobraLive(e, k)); each?.(w, e, s); });
  return { w, e, s, peak, started, tele, teleBeforeHit, held };
}
const prey = (w, extra = {}) => { const c = createCombatant('ashling', 22, 18, false, []); Object.assign(c, { id: 'prey', hp: 200, maxHp: 200 }, extra); w.enemies.push(c); return c; };
test('nine moves, each in the pack registry with a windup, each telegraphed before it lands, each landing; its pools stay in their caps', () => {
  assert.equal(COBRA_MOVES.length, 8); assert.ok(!COBRA_PICKED.includes('cobraRecoil'), 'the Retreating Bite answers blows; the shed is the ninth, on hits');
  for (const id of COBRA_MOVES) { const A = ATTACK_MODULES[id]; assert.ok(A && A.windup > 0 && A.cooldown > 0, id); }
  noRandom(() => { for (const id of COBRA_PICKED) {
    const player = id === 'cobraSpit' || id === 'cobraHypno' ? { x: 20, y: 23.5 } : { x: 20, y: 20.4 };
    const r = fire(id, { player, setup: id === 'cobraFeast' ? (w) => prey(w) : null }); assert.ok(r.started, `${id} began`);
    if (id === 'cobraHypno') assert.equal(r.w.hyp, COBRA.hypno.seconds, 'the gaze took hold');
    else if (id === 'cobraFeast') assert.ok(r.w.creatureHits.length > 0, 'the feast ate');
    else assert.ok(r.w.hurts.length > 0, `${id} landed`);
    assert.equal(r.teleBeforeHit, true, `${id}: marked before it landed`);
    for (const [k, cap] of Object.entries(COBRA.caps)) assert.ok((r.peak[k] || 0) <= cap, `${id} ${k} ${r.peak[k]} > ${cap}`); } });
  const b = fire('cobraBite', { seconds: 2 }); assert.equal(b.w.venom, 1, 'the Venom Bite doses venom');
  const f = fire('cobraFlurry'); assert.ok(f.w.hurts.filter((h) => h.source === 'cobraFlurry').length <= COBRA.flurry.bites);
  for (let q = 0; q < 30; q++) { const n = cobraFlurryBites({ id: 'kc' }, q); assert.ok(n >= COBRA.flurry.bites - 1 && n <= COBRA.flurry.bites); }
  const sp = fire('cobraSpit', { player: { x: 20, y: 23.5 } }); assert.ok(sp.peak.puddles >= 1, 'a puddle where the glob came down');
  assert.equal(COBRA_DANGER.fill, 'rgba(255,80,190,.18)', 'the shared danger colour');
});
test('the big hits take a third of a strong build or more; the chip moves less (damage multipliers)', () => {
  for (const id of ['cobraSwallow', 'cobraCoil', 'cobraBite']) assert.ok(COBRA_ATTACKS[id].damage >= 1, id);
  assert.ok(COBRA_ATTACKS.cobraFlurry.damage * COBRA.flurry.share * COBRA.flurry.bites >= 1, 'a full Rapid Strike is a big hit'); assert.ok(COBRA.flurry.share < .5, 'a single bite chips');
  assert.ok(COBRA_ATTACKS.cobraSpit.damage < 1 && COBRA.spit.puddle.share < .2 && COBRA_ATTACKS.cobraHypno.damage === 0);
});
test('every grab lets go: the Swallow on time (expelled, knocked down), on its death, when the Wayfarer falls; a dodge before it connects avoids it; the Coil the same', () => {
  for (const id of ['cobraSwallow', 'cobraCoil']) {
    const at = { x: 20, y: 20.6 }, grab = (each) => fire(id, { player: at, seconds: 7, each });
    let held = false; const a = grab((w) => { if (w.heldId) held = true; }); assert.ok(held, `${id}: caught`); assert.equal(a.w.heldId, null, `${id}: let go on time`); assert.ok(a.w.hurts.some((h) => h.source === id));
    if (id === 'cobraSwallow') { assert.equal(a.w.stunned, COBRA.swallow.knock, 'expelled with a knockdown'); assert.ok(a.e.cobraInside === false); }
    const b = grab((w, e) => { if (w.heldId && !e.dead) { e.dead = true; e.hp = 0; } }); assert.equal(b.w.heldId, null, `${id}: let go when it dies`);
    const c = grab((w) => { if (w.heldId) w.player.hp = 0; }); assert.equal(c.w.heldId, null, `${id}: let go when the Wayfarer falls`);
    const d = fire(id, { player: at, seconds: 7, dodge: (w, o) => !!o.grab }); assert.equal(d.held, 0, `${id}: a dodge on the lunge avoids the catch`);
  }
});
test('the grabs are mashed out, not dodged out: each attack or dodge press takes time off the hold (down to a floor); no press, the full hold', () => {
  assert.deepEqual([COBRA.swallow.inside, COBRA.swallow.mash, COBRA.swallow.floor, COBRA.coil.hold, COBRA.coil.mash, COBRA.coil.floor], [3.2, .25, .5, 2.35, .2, .45]);
  const T = { mash: .25, floor: .5 }, e = { cobraGrabLeft: 3, cobraMash: 4 }; assert.equal(grabTick(e, 0, T), 2); assert.equal(e.cobraMash, 0, 'presses are spent');
  e.cobraMash = 40; assert.equal(grabTick(e, 0, T), .5, 'never below the floor by mashing'); e.cobraMash = 3; assert.equal(grabTick(e, .1, T), .4, 'time still runs below it');
  for (const id of ['cobraSwallow', 'cobraCoil']) {
    const at = { x: 20, y: 20.6 }; let mashed = 0;
    const calm = fire(id, { player: at, seconds: 7 }), mash = fire(id, { player: at, seconds: 7, each: (w, e) => { if (w.heldId && (e.cobraInside || e.cobraCoilAt)) { e.cobraMash = (e.cobraMash || 0) + 1; mashed++; } } });
    assert.ok(calm.held > 0 && mash.held > 0 && mashed > 0, `${id}: caught both times`);
    assert.ok(mash.held < calm.held * .6, `${id}: mashing shortens the hold (${calm.held} -> ${mash.held} frames)`);
    const dmg = (r) => r.w.hurts.filter((h) => h.source === id).length; assert.ok(dmg(mash) < dmg(calm), `${id}: fewer bites or squeezes land (${dmg(calm)} -> ${dmg(mash)})`);
    assert.equal(mash.w.heldId, null, `${id}: let go`);
  }
  // the game's side: held by a Cobra's grab, attack and dodge are taken as presses (a dodge never starts); held by anything else, untouched
  const cob = { id: 'kc', kind: COBRA_KIND, cobraInside: true, cobraMash: 0 }, took = [];
  const game = { player: { heldFirm: true, heldUntil: 5000, heldBy: 'kc' }, enemies: [cob] }, input = { consume: (a) => { took.push(a); return a === 'dodge' || a === 'attack'; } };
  assert.equal(cobraGrabInput(game, input, 1000), true); assert.equal(cob.cobraMash, 2); assert.deepEqual(took, ['attack', 'dodge']);
  game.player.heldBy = 'other'; took.length = 0; assert.equal(cobraGrabInput(game, input, 1000), false); assert.deepEqual(took, [], 'another hold: nothing taken here');
  game.player.heldBy = 'kc'; assert.equal(cobraGrabInput(game, input, 6000), false, 'the hold has run out');
});

// ------------------------------------------------------------------------------------------------ the venom, the gaze, the shed, the feast
test('the venom: 8 ticks of 5% over 8 s (40% in all, paid in whole points), a bite refills it (no stacking), and it can kill', () => {
  assert.deepEqual([COBRA_VENOM.ticks, COBRA_VENOM.every, COBRA_VENOM.perTick, COBRA_VENOM.floor], [8, 1, .05, 0]);
  for (const maxHp of [60, 100, 250, 1000, 4321, 1e5]) { const total = venomDoseTotal(maxHp); assert.ok(Math.abs(total / maxHp - .4) <= 1 / maxHp, `${maxHp}: ${total}`);
    const s = freshSave(); assert.equal(doseCobraVenom(s), true); let hp = maxHp, took = 0;
    for (let t = 0; t < 12; t += .05) { const v = tickCobraVenom(s, .05, maxHp, hp); hp -= v.damage; took += v.damage; assert.equal(took % 1, 0, 'whole points'); }
    assert.equal(took, total, `${maxHp}: the dose paid in full`); assert.equal(venomTicksLeft(s), 0); }
  const s = freshSave(); doseCobraVenom(s); let hp = 1000; for (let t = 0; t < 4.5; t += .05) hp -= tickCobraVenom(s, .05, 1000, hp).damage;
  assert.equal(doseCobraVenom(s), false, 'a bite while it runs refills it'); assert.equal(venomTicksLeft(s), COBRA_VENOM.ticks);
  const low = freshSave(); doseCobraVenom(low); let h = 100; for (let t = 0; t < 10; t += .1) h -= tickCobraVenom(low, .1, 1000, h).damage; assert.ok(h <= 0, `the venom alone can kill (${h})`);
});
test('the gaze: 3.4 s, each attack or dodge press takes 0.3 s off (never below 0.4 s), the Wayfarer walks to it and stops at its body; refused through a dodge', () => {
  const h = startHypno(null, 'kc', COBRA.hypno.seconds); assert.equal(h.left, 3.4);
  tickHypno(h, 0, 2); assert.ok(Math.abs(h.left - 2.8) < 1e-9); for (let i = 0; i < 20; i++) tickHypno(h, 0, 1); assert.equal(h.left, COBRA.hypno.floor);
  let t = 0; while (tickHypno(h, 1 / 30, 0) > 0) t += 1 / 30; assert.ok(t <= COBRA.hypno.floor + .05);
  const out = { x: 0, y: 0 }; hypnoStep(0, 0, 5, 0, out); assert.ok(Math.abs(out.x - COBRA.hypno.walk) < 1e-9 && out.y === 0); hypnoStep(0, 0, 1, 0, out); assert.equal(out.x, 0, 'stands once within its reach');
  // the game's side: a press shortens it; potions stay free; a dodge's i-frames refuse the gaze
  const e = { id: 'kc', kind: COBRA_KIND, x: 5, y: 0, dead: false }, game = { player: { x: 0, y: 0, hp: 10, dodgeUntil: 0 }, enemies: [e], save: freshSave() };
  const W = cobraWorld(game, 1000, null); assert.equal(W.cobraHypno(e, 3.4), true); assert.equal(W.cobraHypnotised(), true);
  const used = []; const input = { consume: (a) => { if (a === 'attack') { used.push(a); return true; } return false; } };
  const step = cobraHypnoInput(game, input, 1 / 30); assert.ok(step.x > 0); assert.ok(game.cobraHypno.left < 3.4 - .3 + 1e-9); assert.ok(!used.includes('potion'));
  game.cobraHypno = null; game.player.dodgeUntil = 2000; assert.equal(cobraWorld(game, 1500, null).cobraHypno(e, 3.4), false, 'a dodge slips the gaze');
});
test('the shed: struck it sometimes sheds (chance and cooldown), the husk slows then freezes, never more than its cap', () => {
  assert.equal(COBRA.shed.chance, 30); assert.equal(COBRA.shed.cooldown, 12); assert.ok(COBRA.caps.husks >= 3 && COBRA.caps.husks <= 4);
  noRandom(() => { const w = arena({ player: { x: 20, y: 20.5 } }); const slows = []; w.slow = (f) => slows.push(f); w.cobraFreeze = (s) => { w.frozen = s; };
    const e = beast(w, 'kingCobra', { id: 'kc', hp: 6000, damage: 100 }); run(w, .1); let sheds = 0, peak = 0, was = null, healed = 0;
    run(w, 60, (t) => { if (Math.round(t * 30) % 15 === 0 && !e.dead) { const b = e.hp; e.hp -= 50; was = b; } if (e.cobraPose === 'shed' && was) { sheds++; was = null; } peak = Math.max(peak, cobraLive(e, 'husks')); w.player.hp = 1e6; });
    assert.ok(sheds >= 2, `${sheds} sheds`); assert.ok(peak <= COBRA.caps.husks);
    // standing on a husk: slowed at once, frozen after a moment
    const F = cobraPools(e); const q = F.husks.find((z) => z.on) || F.husks[0]; Object.assign(q, { on: true, x: w.player.x, y: w.player.y, t: 0, life: 10, r: .85, stood: 0 });
    for (const k of COBRA_MOVES) e.pack.cd[k] = 999; run(w, 1.2); assert.ok(slows.includes(COBRA.shed.husk.slow)); assert.equal(w.frozen, COBRA.shed.husk.freeze); assert.equal(q.on, false, 'spent');
    void healed; });
});
test('the feast: a bounded scan; never bosses, beasts, allies, mounts or quest creatures; what it eats pays nothing', () => {
  const e = { id: 'kc', kind: COBRA_KIND, x: 0, y: 0, maxHp: 10000 }, q = (extra) => ({ id: 'q', kind: 'ashling', x: 2, y: 0, hp: 100, maxHp: 100, ...extra });
  assert.equal(cobraPreyEligible(e, q()), true);
  for (const k of ['boss', 'worldBeast', 'questingBeast', 'stalker', 'playerAlly', 'mount', 'astralMount', 'questTarget', 'bountyTarget', 'elite', 'named', 'summonedBy', 'unique', 'npc'])
    assert.equal(cobraPreyEligible(e, q({ [k]: k === 'summonedBy' ? 'x' : true })), false, k);
  assert.equal(cobraPreyEligible(e, q({ maxHp: 10000 * COBRA.feast.maxShare + 1 })), false, 'too big'); assert.equal(cobraPreyEligible(e, q(), new Set(['ashling'])), false, 'a unique kind');
  const crowd = Array.from({ length: 60 }, (_, i) => q({ id: 'c' + i, x: 1 + i * .01, playerAlly: i < COBRA.feast.scan })); assert.equal(cobraFindPrey(e, crowd), null, 'looks at no more than COBRA.feast.scan');
  const r = fire('cobraFeast', { setup: (w) => prey(w) }); const p = r.w.enemies.find((z) => z.id === 'prey');
  assert.ok(p.dead && p.cobraEaten && p.noRewards, 'eaten: no reward'); assert.ok(r.e.hp >= 6000 - 1);
});

// ------------------------------------------------------------------------------------------------ its Echo, the Shed Husk
test('the Shed Husk: hurt, sometimes she takes nothing and a husk falls (chance, cooldown, at most four); a foe touching one gains a freeze touch', () => {
  assert.ok(ECHOES.kingCobra && ECHOES.kingCobra.trigger === 'hurt'); assert.deepEqual([COBRA_ECHO.chance, COBRA_ECHO.cooldown, COBRA_ECHO.max], [35, 6, 4]);
  let hits = 0; for (let n = 1; n <= 2000; n++) if (cobraEchoRoll('ECHO', n)) hits++; assert.ok(hits > 600 && hits < 800, `${hits}`);
  const save = freshSave(); save.seed = 'ECHO-G'; save.echoes.owned.kingCobra = true; save.echoes.equipped = ['kingCobra'];
  const game = { save, player: { x: 5, y: 5, hp: 100 }, enemies: [], cobraEchoN: 0 }; let saved = 0, now = 0;
  for (let i = 0; i < 200; i++) { now += 1000; game.player.hp = 80; if (cobraEchoGuard(game, 100, now, false)) { saved++; assert.equal(game.player.hp, 100); assert.ok(game.player.echoHuskReadyAt === now + COBRA_ECHO.cooldown * 1000); } }
  assert.ok(saved > 10 && saved <= 200 / COBRA_ECHO.cooldown + 1, `${saved}`); assert.ok(game.cobraHusks.length === COBRA_ECHO.max);
  game.player.hp = 90; game._cobraVenomFrame = 10; assert.equal(cobraEchoGuard(game, 100, now + 1e6, false), false, 'the venom\'s own ticks never shed');
  game._cobraVenomFrame = 0; game.player.hp = 90; assert.equal(cobraEchoGuard(game, 100, now + 1e6, true), false, 'never a fall');
  const touched = []; const foe = { id: 'f', x: game.cobraHusks.find((q) => q.on).x, y: game.cobraHusks.find((q) => q.on).y, hp: 5 }, ally = { ...foe, id: 'a', playerAlly: true };
  game.enemies = [foe, ally]; game.sweepFreezeHit = (e) => touched.push(e.id); cobraEchoTick(game, 1 / 30, now + 1e6); assert.deepEqual(touched, ['f']);
  cobraEchoTick(game, 1 / 30, now + 1e6 + 100); assert.deepEqual(touched, ['f'], 'one touch per retouch');
});

// ------------------------------------------------------------------------------------------------ Close View and the theme
test('Close View: a spine chain within the bone limit and every tier\'s budget; every pose samples a finite skin', () => {
  assert.ok(COBRA_SKELETON.count <= BEAST_SLOT.maxBones, `${COBRA_SKELETON.count} bones`); assert.ok(COBRA_SKELETON.names.filter((n) => /^s\d+$/.test(n)).length === COBRA.body.points);
  for (const tier of ['full', 'balanced', 'low']) { const m = cobraMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier], `${tier}: ${m.triangles}`); }
  assert.ok(CLOSE_VIEW_BEASTS.kingCobra); const poses = [{}, { cobraPose: 'rear', cobraRear: 1, cobraHood: 1 }, { cobraPose: 'swallow', cobraBulge: 1, cobraGulp: .4 }, { cobraPose: 'coil', cobraCoilAt: { x: 1, y: 0 } }, { cobraPose: 'flurry', cobraRear: .7, cobraHood: 1 }, { dead: true }];
  for (const p of poses) { const e = { id: 9, kind: COBRA_KIND, x: 0, y: 0, hp: 1, maxHp: 1, scale: MONSTER_PACK.kingCobra.form.scale, cobraHeading: { x: 1, y: 0 }, ...p }; cobraPools(e); const tr = createCobraTrack(); let f = null;
    for (let i = 0; i < 10; i++) f = sampleCobra(tr, e, { x: 0, y: 0, z: 0, scale: MONSTER_PACK.kingCobra.form.scale, now: 1000 + i * 33, tier: 'balanced', dead: !!p.dead }) || f;
    assert.ok(f && f.skin.slice(0, COBRA_SKELETON.count * 12).every(Number.isFinite), JSON.stringify(p)); }
  const e = { id: 9, kind: COBRA_KIND, x: 0, y: 0, hp: 1, maxHp: 1 }; assert.equal(closeViewBeastEligible(e), true);
  // the spine follows the game's own trail: its first point is the head
  const P = { x: 0, y: 0 }; cobraPools(e); cobraBodyPoint(e, 0, P); assert.deepEqual([P.x, P.y], [0, 0]); cobraBodyPoint(e, COBRA.body.points - 1, P); assert.ok(P.x < -COBRA.body.spacing * 20, 'the tail behind it');
});
test('its theme: valid, understated, its own liner note', () => {
  assert.equal(BOSS_THEMES[bossKey({ kind: COBRA_KIND, boss: true, worldBeast: 'kingCobra' })], 'hoodedGaze'); assert.deepEqual(validateSong(SONGS.hoodedGaze), []);
  const n = LINER_NOTES.find((x) => x.id === 'hoodedGaze'); assert.ok(n && n.menace === 'understated');
});

// ------------------------------------------------------------------------------------------------ the Game: one hunt, one resume
function huntGame(seed, rx0 = 9) {
  for (let ry = 4; ry < 40; ry++) {
    const s = freshSave(); s.seed = seed; ensureWorldBeasts(s); s.perception = { ...(s.perception || {}), aperture: 1e6 };
    for (const id of WORLD_BEAST_IDS) s.worldBeasts[id].cooldown = 1e9;
    s.worldBeasts.kingCobra.cooldown = 0; s.worldBeasts.kingCobra.active = { rx: rx0, ry, tries: 0 };
    const g = new Game(s, 0); g.rx = rx0; g.ry = ry; g.loadArea('overworld');
    const e = g.enemies.find((q) => q.worldBeast === 'kingCobra'); if (e) return { g, s, e };
  }
  return null;
}
test('a real hunt: its theme, a swallow hides and releases the Wayfarer, the kill pays once and gives its Echo; the save stays additive', () => {
  const h = huntGame('COBRA-HUNT'); assert.ok(h); const { g, s, e } = h; g.player.hp = g.player.maxHp = s.maxHp = 1e7;
  assert.equal(e.kind, COBRA_KIND); assert.equal(e.boss, true); assert.equal(BOSS_THEMES[bossKey(e)], 'hoodedGaze');
  e.aggro = true; const P = e.pack; P.cd = {}; for (const k of COBRA_MOVES) if (k !== 'cobraSwallow') P.cd[k] = 999; P.gap = 0; P.attack = null;
  g.player.x = e.x + 2; g.player.y = e.y; let now = 0, hidden = false, inside = 0;
  for (let i = 0; i < 30 * 8; i++) { now += 1000 / 30; g.player.x = e.cobraInside ? g.player.x : e.x + 2; g.player.y = e.cobraInside ? g.player.y : e.y; g.player.dodgeUntil = 0; g.update(1 / 30, idle, now); g.player.hp = 1e7; if (cobraHidesPlayer(g)) { hidden = true; inside++; } if (inside && !e.cobraInside) break; }
  assert.ok(hidden, 'swallowed: the Wayfarer is hidden'); assert.ok(!(g.player.heldUntil > now), 'let go'); assert.ok(s.kingCobra.swallowed >= 1);
  const marks = s.currency || 0; e.hp = 0; e.dead = true; g.defeatEnemy(e);
  assert.equal(s.worldBeasts.kingCobra.slain, 1); assert.ok(s.currency > marks); assert.equal(s.echoes.owned.kingCobra, true);
  const after = s.currency; g.defeatEnemy(e); assert.equal(s.currency, after, 'pays once');
  const old = JSON.parse(JSON.stringify(freshSave())); old.kingCobra = { venom: { left: 'x', t: 9 }, later: 5 }; const m = migrateSave(old);
  assert.equal(m.kingCobra.venom.left, 0); assert.equal(m.kingCobra.later, 5, 'unknown fields kept'); assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(m))).kingCobra, m.kingCobra, 'idempotent');
  assert.deepEqual(freshSave().kingCobra, { v: 1, venom: { left: 0, t: 0, owed: 0 }, eaten: 0, swallowed: 0 });
  const bare = JSON.parse(JSON.stringify(freshSave())); delete bare.kingCobra; assert.deepEqual(migrateSave(bare).kingCobra, freshSave().kingCobra, 'an older save gains it');
});
test('exact resume: the venom carries on, no move resumes, a held Wayfarer is let go, the beast comes back once', () => {
  const h = huntGame('COBRA-RESUME'); assert.ok(h); const { g, s, e } = h; g.player.hp = g.player.maxHp = s.maxHp = 1e7; e.aggro = true;
  const P = e.pack; P.cd = {}; for (const k of COBRA_MOVES) if (k !== 'cobraCoil') P.cd[k] = 999; P.gap = 0; P.attack = null;
  let now = 0; for (let i = 0; i < 30 * 4 && !(g.player.heldUntil > now); i++) { now += 1000 / 30; g.player.x = e.x + 1.5; g.player.y = e.y; g.player.dodgeUntil = 0; g.update(1 / 30, idle, now); g.player.hp = 1e7; }
  doseCobraVenom(s); for (let i = 0; i < 45; i++) { now += 1000 / 30; g.update(1 / 30, idle, now); g.player.hp = 1e7; }
  const left = venomTicksLeft(s); assert.ok(left > 0 && left < COBRA_VENOM.ticks); g.snapshotArea(false);
  const r = new Game(deserializeSave(serializeSave(g.exportSnapshot(now))), now + 500); assert.equal(venomTicksLeft(r.save), left, 'venom kept');
  const b = r.enemies.filter((q) => q.worldBeast === 'kingCobra'); assert.equal(b.length, 1); assert.equal(b[0].pack?.attack ?? null, null, 'no move resumes'); assert.ok(!b[0].cobraInside && !b[0].cobraCoilAt);
  let t = now + 500; for (let i = 0; i < 3; i++) { t += 1000 / 30; r.update(1 / 30, idle, t); } assert.ok(!(r.player.heldUntil > t) || r.player.heldBy !== b[0].id, 'not held after a reload');
  assert.equal(r.cobraHypno ?? null, null, 'the gaze is not saved');
});
test('in the game: the venom can kill, and ends with the fall; held by the Swallow, a dodge press is a mash (no dodge starts)', () => {
  const h = huntGame('COBRA-VENOM-KILL'); assert.ok(h); const { g, s, e } = h; e.aggro = false; e.pack.cd = {}; for (const k of COBRA_MOVES) e.pack.cd[k] = 999;
  g.player.maxHp = s.maxHp = 100; g.player.hp = 30; g.player.x = e.x + 9; doseCobraVenom(s); let now = 0, died = false;
  for (let i = 0, was = 30; i < 30 * 9 && !died; i++) { now += 1000 / 30; g.update(1 / 30, idle, now); if (g.player.hp <= 0 || g.fallen || g.player.hp > was) died = true; was = g.player.hp; } // headless, the recovery runs at once (full health again)
  assert.ok(died, 'the venom alone took her last health'); assert.equal(venomTicksLeft(s), 0, 'the venom ends with the fall');
  const k = huntGame('COBRA-MASH-GAME'); assert.ok(k); const { g: q, s: qs, e: c } = k; q.player.hp = q.player.maxHp = qs.maxHp = 1e7; c.aggro = true;
  const P = c.pack; P.cd = {}; for (const id of COBRA_MOVES) if (id !== 'cobraSwallow') P.cd[id] = 999; P.gap = 0; P.attack = null;
  const press = { state: { x: 0, y: 0 }, fresh: false, consume(a) { if (a !== 'dodge' || !this.fresh) return false; this.fresh = false; return true; }, held: () => false, reset() {} }; // one press a frame, taken once
  let t = 0, inside = 0, dodged = false;
  for (let i = 0; i < 30 * 8; i++) { t += 1000 / 30; if (!c.cobraInside) { q.player.x = c.x + 2; q.player.y = c.y; q.player.dodgeUntil = 0; }
    press.fresh = true; q.update(1 / 30, c.cobraInside ? press : idle, t); q.player.hp = 1e7; if (c.cobraInside) { inside++; if (t < (q.player.dodgeUntil || 0)) dodged = true; } else if (inside) break; }
  assert.ok(inside > 0, 'swallowed'); assert.equal(dodged, false, 'no dodge starts inside');
  assert.ok(inside / 30 < COBRA.swallow.inside * .6, `mashing dodge shortened it (${(inside / 30).toFixed(2)} s of ${COBRA.swallow.inside})`);
});
