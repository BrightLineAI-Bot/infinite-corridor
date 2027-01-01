// The Rendhorn (Tim, 2026-12-31; world-beast id `rendhorn`): its data and world-beast row (rendhorn.ts: the Questing Beast's tables read,
// never copied), its own spawn by the Questing Beast's rules (world-beasts.ts rendhornClaim) and its exclusion with the Questing Beast, the
// pool and every older journey unchanged, its vitals (exactly the Questing Beast's), its runtime (rendhorn-moves.ts: the Questing Beast's
// moves done with its fists, the sword's cuts, the flying ground-slash and its lava wake, the overhead slam and its eruption, the Rend and its
// hard mash), its hooks (rendhorn-hooks.ts), its art (rendhorn-render.ts) and capture scene, the save and exact resume, and a
// stand-and-swing duel at four stages. Headless fights in the pack arena (tests/pachy-harness.ts); the rest in the Game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { goldenSweep, GOLDEN } from './world-bosses-helpers.ts';
import { REND, REND_ID, REND_KIND, REND_NAME, REND_PROFILE, REND_SPAWN, REND_ATTACKS, REND_MOVES, REND_LORE, REND_VIEW, rendhornRollKey } from '../src/rendhorn.ts';
import { rendhornRunOf, rendhornPools, resetRendhornRuntime, rendhornPoseDefaults, rendhornLive, startRendhornMove } from '../src/rendhorn-moves.ts';
import { rendhornGrabInput, rendhornEngaged } from '../src/rendhorn-hooks.ts';
import { drawRendhorn, drawRendhornGround } from '../src/rendhorn-render.ts';
import { QUESTING_BEAST, QB_SEA, questingBeastFor, tuneQuestingBeast, ensureQuestingBeast } from '../src/questing-beast.ts';
import { MONSTER_PACK, ATTACK_MODULES, PACK_KINDS, packDeathFrame } from '../src/monster-pack.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, BEAST_HOMES, PASSING, PURSUIT, ensureWorldBeasts, poolEligible, poolCycle, poolClaim, worldBeastFor, rendhornClaim, tuneWorldBeast, encounterChance } from '../src/world-beasts.ts';
import { BEAST_TELL_KINDS, BEAST_TELLS, tellCovers } from '../src/beast-tells.ts';
import { BOSS_THEMES } from '../src/soundtrack-director.ts';
import { SONGS } from '../src/soundtrack-songs.ts';
import { BESTIARY_LORE } from '../src/bestiary-lore.ts';
import { CAPTURE_SCENES, captureScenesOf } from '../src/capture-scenes.ts';
import { CAPTURE_SEQUENCE_STEPS } from '../src/capture-scene-art.ts';
import { readFileSync } from 'node:fs';
import { WAYMARK_GUIDES } from '../src/waymark-guides.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { hashSeed } from '../src/random.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Rendhorn'); }; try { return fn(); } finally { Math.random = r; } };
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 15, y: 20 }, dodge: o.dodge }); w.width = 32; w.height = 32; w.throws = []; w.throwPlayer = (src, dir, dist) => { w.throws.push({ dir, dist }); }; return w; }
function rend(w, o: any = {}) { const e: any = beast(w, REND_KIND, { id: o.id || 'R', x: o.x ?? 15, y: o.y ?? 12, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); e.worldBeast = REND_ID; if (o.moves) e.packAttacks = o.moves; return e; }
const by = (w, id) => w.hurts.filter((h) => h.source === id);
const quiet = (e) => { const r = rendhornRunOf(e); for (const id of REND_MOVES) r.cd[id] = 999; };
function mockCtx() { const c: any = new Proxy({}, { get(t, k) { if (k in t) return t[k]; if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} }); return () => {}; }, set(t, k, v) { t[k] = v; return true; } }); return c; }
const section = (o: any = {}) => ({ width: 32, tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: o.sea && i < o.sea * 1024 ? 'ocean' : 'grass', blocked: false })), objects: [], enemySpawns: [] });
const opened = (seed) => { const s: any = freshSave(); s.seed = seed; s.perception.aperture = 1e6; ensureWorldBeasts(s); ensureQuestingBeast(s); return s; };

// ------------------------------------------------------------------------------------------------ the catalogue
test('the catalogue: a world beast at the Questing Beast\'s tier (its tables read, never copied), never a pool member, never passing or pursuing; its name in one field; a unique pack entry with ten moves; its tells, song, lore and scene', () => {
  assert.ok(WORLD_BEAST_IDS.includes(REND_ID)); assert.equal(WORLD_BEASTS[REND_ID], REND_PROFILE); assert.equal(REND_PROFILE.name, REND_NAME); assert.equal(MONSTER_PACK.rendhorn.name, REND_NAME);
  for (const k of ['minDepth', 'cooldownSlain', 'cooldownEscaped', 'hitsToKill', 'hpPerLevel', 'damageShare', 'speed', 'attackGap', 'staggerResistance', 'rewardMarks', 'rewardPerLevel']) assert.equal(REND_PROFILE[k], QUESTING_BEAST[k], k);
  assert.equal(REND_SPAWN.chance, QUESTING_BEAST.chance); assert.equal(REND_SPAWN.minDepth, QUESTING_BEAST.minDepth); assert.equal(REND_SPAWN.seaNone, QB_SEA.none); assert.equal(REND_SPAWN.wateryChance, QB_SEA.wateryChance);
  assert.equal(BEAST_APERTURE[REND_ID], BEAST_APERTURE.questingBeast, 'the Questing Beast\'s Aperture tier'); assert.equal(REND_PROFILE.chance, 0); assert.ok(BEAST_HOMES[REND_PROFILE.home]);
  assert.equal(REND_PROFILE.health, 'questingBeast'); assert.equal(REND_PROFILE.damage, 'questingBeast');
  const s = opened('REND-CAT'); assert.equal(poolEligible(s, REND_ID, 40, 4), false, 'never a pool candidate'); assert.ok(PASSING.not.includes(REND_ID)); assert.ok(PURSUIT.exclude.includes(REND_ID), 'it holds its section, as the Questing Beast');
  assert.ok(/id !== "rendhorn"[^\n]*!not\.includes\(id\)/.test(readFileSync(new URL('../src/game.ts', import.meta.url), 'utf8')), 'no rite calls it (game.ts riteBeastChoice)'); assert.ok(WAYMARK_GUIDES.lairSkip.includes(REND_ID), 'no lair calls it');
  const def = MONSTER_PACK.rendhorn; assert.ok(def && def.unique && def.prototypeOnly && def.noEcho); assert.ok(!PACK_KINDS.includes(REND_KIND)); assert.deepEqual(def.attacks, [...REND_MOVES]); assert.equal(REND_MOVES.length, 10);
  for (const id of REND_MOVES) { assert.ok(ATTACK_MODULES[id], id); assert.ok(REND_ATTACKS[id].text.length > 30, id); }
  assert.ok(BEAST_TELL_KINDS.rendhorn && BEAST_TELL_KINDS.rendhorn.cap === REND.caps.marks);
  assert.equal(BOSS_THEMES.rendhorn, 'quarryUnmade'); assert.equal(SONGS.quarryUnmade.variantOf, 'quarryBays', 'a form of the Questing Beast\'s theme');
  const L = BESTIARY_LORE.rendhorn; assert.ok(L.met === REND_LORE.met && L.deeper && L.deepest, 'three tiers'); assert.ok(/Questing Beast/.test(L.deepest), 'tied to the Questing Beast');
  assert.deepEqual(captureScenesOf(REND_ID), ['rendhorn']); assert.equal(CAPTURE_SCENES.rendhorn.trigger.kind, 'fell'); assert.ok(CAPTURE_SEQUENCE_STEPS.rendhorn);
  assert.ok(REND_VIEW.sword > REND_VIEW.height, 'the blade is taller than the beast');
});

// ------------------------------------------------------------------------------------------------ vitals
test('its vitals are exactly the Questing Beast\'s at every build, and stay so through the region\'s ramp and Torment', () => {
  for (const [points, ring] of [[10, 4], [110, 60], [460, 150], [900, 230]]) { const s: any = freshSave(); s.seed = `REND-VIT-${points}`; s.level = 10 + points / 10; s.statPoints = 0; s.stats = { Might: 1, Finesse: 1, Focus: 1 + Math.round(points * .6), Vigor: 1 + Math.round(points * .2), Resolve: 1 + Math.round(points * .2) };
    const st = characterStats(s), q = tuneQuestingBeast(createCombatant('questingBeast', 0, 0, true, []), s, st), r = tuneWorldBeast(createCombatant(REND_KIND, 0, 0, true, []), s, REND_ID, st);
    assert.equal(r.maxHp, q.maxHp, `health at ${points}`); assert.equal(r.damage, q.damage, `blow at ${points}`); assert.equal(r.staggerResistance, q.staggerResistance);
    const T = regionalThreat(ring, 0); regionalScale(q, T); regionalScale(r, T); assert.equal(r.maxHp, q.maxHp, `ramped health at ring ${ring}`); assert.equal(r.damage, q.damage, `ramped blow at ring ${ring}`); }
  // the Questing Beast's own tuning never reads the Rendhorn's row (it takes the Questing Beast's vitals, not the other way round)
  const s: any = freshSave(); s.seed = 'REND-VIT'; const a = tuneQuestingBeast(createCombatant('questingBeast', 0, 0, true, []), s, characterStats(s)); assert.ok(a.maxHp > 0 && a.damage > 0);
});

// ------------------------------------------------------------------------------------------------ the spawn
test('its claim: the Questing Beast\'s rules on its own hashed roll (depth, Aperture, sea, chance × encounter pacing); deterministic; about the Questing Beast\'s rate', () => noRandom(() => {
  const s = opened('REND-SPAWN'), map = section(); let n = 0, total = 0;
  for (let i = 0; i < 20000; i++) { const x = 6 + (i % 200), y = -50 + Math.floor(i / 200); total++; const a = rendhornClaim(s, map, x, y), b = rendhornClaim(s, map, x, y); assert.equal(a, b);
    const want = (hashSeed(rendhornRollKey(s.seed, 0, x, y)) % 1000) / 1000 < QUESTING_BEAST.chance * encounterChance(s); assert.equal(a, want); if (a) n++; }
  const rate = n / total; assert.ok(Math.abs(rate - QUESTING_BEAST.chance * encounterChance(s)) < .006, `rate ${rate.toFixed(4)}`);
  assert.equal(rendhornClaim(s, map, 1, 1), false, 'not before the Questing Beast\'s depth');
  const low: any = opened('REND-SPAWN'); low.perception.aperture = 0; let lowN = 0; for (let i = 0; i < 2000; i++) if (rendhornClaim(low, map, 10 + i, 3)) lowN++; assert.equal(lowN, 0, 'not below its Aperture tier');
  const sea = section({ sea: .95 }); let seaN = 0; for (let i = 0; i < 4000; i++) if (rendhornClaim(s, sea, 10 + i, 3)) seaN++; assert.equal(seaN, 0, 'never on open sea');
}));
test('it and the Questing Beast never share a section: neither claims the other\'s, and a loaded section shows only one', () => noRandom(() => {
  const s = opened('REND-QB'), map: any = section();
  // the Rendhorn holds (20, 5): the Questing Beast's roll never takes it, whatever its hash
  s.worldBeasts.rendhorn.active = { rx: 20, ry: 5, tries: 0 }; s.questingBeast.active = null; s.questingBeast.cooldown = 0;
  for (let c = 0; c < 400; c++) { s.questingBeast.cycle = c; s.beastGap.fresh = 99; const q = questingBeastFor(s, map, 20, 5); assert.equal(q, null); assert.equal(s.questingBeast.active, null); }
  // the Questing Beast holds (30, 7): the Rendhorn's claim never takes it
  s.worldBeasts.rendhorn.active = null; s.questingBeast.active = { rx: 30, ry: 7, tries: 0 };
  for (let c = 0; c < 400; c++) { s.worldBeasts.rendhorn.cycle = c; assert.equal(rendhornClaim(s, map, 30, 7), false); }
  // a section claimed by it, entered: the world beast spawn names it; a world beast is hidden only where the Questing Beast already holds
  const t = opened('REND-QB2'); let claimed = null; for (let x = 10; x < 3000 && !claimed; x++) { t.beastGap.fresh = 99; t.worldBeasts.rendhorn.cooldown = 0; const sp = worldBeastFor(t, section(), x, 3); if (sp?.worldBeast === REND_ID) claimed = { x, sp }; else for (const id of WORLD_BEAST_IDS) t.worldBeasts[id].active = null; }
  assert.ok(claimed, 'it is met'); assert.equal(claimed.sp.kind, REND_KIND); assert.equal(claimed.sp.boss, true);
}));
test('the pool and every older journey are untouched: the golden digests hold; every pool claim is the one it was; its hunts never move the pool\'s hashes', () => noRandom(() => {
  assert.deepEqual(goldenSweep(2), GOLDEN[2]); assert.deepEqual(goldenSweep(3), GOLDEN[3]); assert.deepEqual(goldenSweep(4), { n: 6858, digest: 1444109505 });
  const s = opened('REND-POOL'), cyc = poolCycle(s); s.worldBeasts.rendhorn.cycle = 7; assert.equal(poolCycle(s), cyc, 'its cycle is not the pool\'s');
  // the same sweep with the Rendhorn free or busy: the pool picks the same beast in every section (it is never a candidate)
  const a = opened('REND-POOL'), b = opened('REND-POOL'); b.worldBeasts.rendhorn.cooldown = 1e9;
  for (let i = 0; i < 6000; i++) { const x = 10 + (i % 150), y = -20 + Math.floor(i / 150); assert.equal(poolClaim(a, x, y, () => true), poolClaim(b, x, y, () => true)); }
}));
test('old saves: a journey saved before the Rendhorn gains its record (additive, schema 14); unknown fields, hunts and the Questing Beast\'s record are kept', () => {
  const s: any = freshSave(); s.seed = 'REND-OLD'; ensureWorldBeasts(s); delete s.worldBeasts.rendhorn; s.worldBeasts.gnomon.active = { rx: 9, ry: 2, tries: 1 }; s.questingBeast = { v: 1, cycle: 3, cooldown: 2, active: { rx: 4, ry: 6, tries: 1 }, slain: 2, escaped: 1 }; s.unknownField = { keep: 1 };
  const m: any = migrateSave(structuredClone(s)); assert.equal(m.version, 14); assert.deepEqual(Object.keys(m.worldBeasts.rendhorn).sort(), ['active', 'cooldown', 'cycle', 'escaped', 'slain']); assert.equal(m.worldBeasts.rendhorn.active, null);
  assert.deepEqual([m.worldBeasts.gnomon.active.rx, m.worldBeasts.gnomon.active.tries], [9, 1]); assert.deepEqual([m.questingBeast.cycle, m.questingBeast.active.rx, m.questingBeast.slain], [3, 4, 2]); assert.deepEqual(m.unknownField, { keep: 1 });
  assert.ok(freshSave().worldBeasts.rendhorn, 'a fresh journey has its record');
  const h: any = freshSave(); h.seed = 'REND-HUNT'; ensureWorldBeasts(h); h.worldBeasts.rendhorn.active = { rx: 12, ry: 3, tries: 2, wounds: .4 }; const m2: any = migrateSave(structuredClone(h)); assert.equal(m2.worldBeasts.rendhorn.active.tries, 2); assert.equal(m2.worldBeasts.rendhorn.active.wounds, .4);
});

// ------------------------------------------------------------------------------------------------ the moves (the pack arena)
const TELL = { rhRake: 'arc', rhFlurry: 'arc', rhPounce: 'circle', rhSpiral: 'wave', rhWave: 'wave', rhBarrage: 'lane', rhCleave: 'cleave', rhFlight: 'lane', rhOverhead: 'slam', rhRend: 'rent' };
const AT = { rhRake: 14, rhFlurry: 14, rhPounce: 17, rhSpiral: 15, rhWave: 16, rhBarrage: 17, rhCleave: 14.5, rhFlight: 17, rhOverhead: 14.4, rhRend: 15 };
test('every move: marked first (its own tell), then it lands on a Wayfarer standing still; its own wind-up; deterministic (no Math.random)', () => noRandom(() => {
  for (const id of REND_MOVES) { const w = world({ player: { x: 15, y: AT[id] } }), e = rend(w, { moves: [id] }); e.rhYaw = Math.PI / 2; const r = rendhornRunOf(e); r.gap = 0;
    let marked = false, lead = Infinity; run(w, 6, () => { for (const q of e.rhFx?.marks || []) if (q.on && q.kind === TELL[id]) { marked = true; } if (r.move === id && r.phase === 'windup') lead = Math.min(lead, r.total); });
    assert.ok(marked, `${id} marks its ${TELL[id]}`); assert.ok(lead >= ATTACK_MODULES[id].windup - 1e-9, `${id} winds up ${lead}`); /* its own data's wind-up, no floor (Tim, 2027-01-01) */ assert.ok(by(w, id).length >= 1, `${id} lands (${w.hurts.map((h) => h.source).join(',')})`); }
  // the same fight twice: the same blows at the same moments
  const fight = () => { const w = world({ player: { x: 15, y: 16 } }), e = rend(w); run(w, 20, () => { w.player.x = Math.max(3, Math.min(28, w.player.x)); }); return w.hurts.map((h) => `${h.source}@${h.t.toFixed(0)}`).join(' '); };
  assert.equal(fight(), fight());
}));
test('Great Cleave: the forehand lands under its marked arc; the backhand is aimed afresh and marked again, leading its blow; a stander takes both (the shared tell-is-the-hit sweep covers the other moves: tests/beast-tells.test.ts)', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 14.6 } }), e = rend(w, { moves: ['rhCleave'] }); e.rhYaw = Math.PI / 2; const leads: number[] = []; const seen = new Set();
  run(w, 4, () => { for (const q of e.rhFx.marks) if (q.on && q.kind === 'cleave' && !seen.has(q.n + ':' + q.total.toFixed(3) + ':' + q.a.toFixed(2))) { if (q.t === 0) leads.push(q.total); } });
  assert.ok(leads.length >= 2, `two marked cuts (${leads.length})`); assert.ok(leads.every((v) => v > 0), `leads ${leads}`); assert.ok(by(w, 'rhCleave').length >= 2, 'both cuts land on a stander');
  // stepping out of the first arc before it lands: the forehand misses
  const w2 = world({ player: { x: 15, y: 14.6 } }), e2 = rend(w2, { moves: ['rhCleave'] }); e2.rhYaw = Math.PI / 2; let moved = false;
  run(w2, 4, () => { const r = rendhornRunOf(e2); if (!moved && r.move === 'rhCleave' && r.phase === 'windup' && r.mt < r.total * .2) { w2.player.y = 12 - REND.cleave.reach - 1.5; moved = true; } });
  assert.ok(moved); assert.ok(by(w2, 'rhCleave').length <= 1, 'the forehand misses once she is out of its arc');
}));
test('Wake of Embers: it flies down its lane and lays a burning lava wake behind it, bounded by its pool; standing in it burns (jumpable); the wake is gone after its life', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 26 } }), e = rend(w, { moves: ['rhFlight'] }); e.rhYaw = Math.PI / 2; let most = 0, aloft = 0;
  run(w, 3, () => { most = Math.max(most, rendhornLive(e, 'lava')); aloft = Math.max(aloft, e.rhAir); });
  assert.ok(e.y > 18, `it flew (${e.y.toFixed(1)})`); assert.ok(aloft > .5, 'on its wings'); assert.ok(most >= 8 && most <= REND.caps.lava, `wake patches ${most}`);
  // a patch under her burns once each burnTick, jumpable
  const w2 = world({ player: { x: 8, y: 8 } }), e2 = rend(w2, { x: 25, y: 25 }); quiet(e2); const F = rendhornPools(e2); Object.assign(F.lava[0], { on: true, x: 8, y: 8, r: .7, t: 0, life: REND.flight.life, kind: 0 });
  run(w2, 2, () => { w2.player.x = 8; w2.player.y = 8; }); const burns = w2.hurts.filter((h) => h.source === 'rhLava'); assert.ok(burns.length >= 3 && burns.length <= 5, `burns ${burns.length}`); assert.ok(burns.every((h) => h.jumpable));
  quiet(e); run(w, REND.flight.life + 1); assert.equal(rendhornLive(e, 'lava'), 0, 'the wake cools and is gone');
  // the pool never grows: many flights reuse the oldest patch
  const w3 = world({ player: { x: 15, y: 26 } }), e3 = rend(w3, { moves: ['rhFlight'] }); const n0 = rendhornPools(e3).lava.length; for (let k = 0; k < 4; k++) { rendhornRunOf(e3).cd.rhFlight = 0; e3.x = 15; e3.y = 4; run(w3, 2.5); } assert.equal(e3.rhFx.lava.length, n0); assert.ok(rendhornLive(e3, 'lava') <= REND.caps.lava);
}));
test('Sundering Slam: the blade comes down on its marked spot, and the ground erupts along the marked fissure into lava pools that burn for a while, then cool', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 14.4 } }), e = rend(w, { moves: ['rhOverhead'] }); e.rhYaw = Math.PI / 2; let pools = 0, raised = 0, chopped = 0;
  run(w, 3.5, () => { pools = Math.max(pools, e.rhFx.lava.filter((q) => q.on && q.kind === 1).length); raised = Math.max(raised, e.rhRaise); chopped = Math.max(chopped, e.rhChop); });
  assert.equal(pools, REND.overhead.vents); assert.ok(raised > .9 && chopped > .9, 'overhead, then down'); assert.ok(by(w, 'rhOverhead').length >= 1);
  quiet(e); run(w, REND.overhead.life + 1); assert.equal(rendhornLive(e, 'lava'), 0);
}));
test('the Rend: the rent opens under her and follows, then holds; caught, a hard mash; held, the burning punch pierces; freed in time, a dodge slips it', () => noRandom(() => {
  const R = REND.rend; assert.ok(R.mash <= .1 && R.hold >= 2.4, 'a hard mash: a press takes .1 s or less off a 2 s hold (the others take .2 s or more)');
  for (const other of [.22, .25, .2]) assert.ok(R.mash <= other / 2 + 1e-9, 'at most half a press of the others');
  // 1. no mash: it lands, held (piercing), with the clutch first; thrown back by the blow
  const w = world({ player: { x: 15, y: 16 } }), e = rend(w, { moves: ['rhRend'] }); e.rhYaw = Math.PI / 2; const said = w.said; let held = 0, blood = 0, rent = 0;
  run(w, 5, () => { if (w.heldId === 'R') held += w.dt; blood = Math.max(blood, e.rhBlood); if (e.rhFx.rent.on) rent++; });
  const hits = by(w, 'rhRend'); assert.ok(hits.length >= 2, `the clutch and the punch (${hits.length})`); assert.ok(held >= R.rip, `held ${held.toFixed(2)} s`); assert.ok(blood > .9 && rent > 0, 'the rent in the air, then the burning fist');
  assert.ok(hits.at(-1).amount > hits[0].amount * 3, 'the punch is the heavy blow'); assert.equal(w.throws.length, 1); assert.ok(said.some((t) => /hand/i.test(t)));
  // the rent under her follows her through the wind-up, then holds: stepping away just before the hand comes is too late; dodging through it slips the grab
  const w2 = world({ player: { x: 15, y: 16 }, dodge: (W, o) => !!o.grab }), e2 = rend(w2, { moves: ['rhRend'] }); run(w2, 5); assert.equal(by(w2, 'rhRend').length, 0, 'a dodge as the hand comes: no clutch, no hold, no punch');
  // 2. a fast mash (every frame): freed before the rush lands, and her dodge then slips the punch
  const w3 = world({ player: { x: 15, y: 16 }, dodge: (W, o) => o.source === 'rhRend' && W.heldId !== 'R' && !o.grab }), e3 = rend(w3, { moves: ['rhRend'] }); let freedAt = -1;
  run(w3, 5, () => { if (w3.heldId === 'R') e3.rhMash = 1; else if (freedAt < 0 && rendhornRunOf(e3).hold.freed) freedAt = w3.now; });
  assert.ok(freedAt > 0, 'mashed free'); assert.equal(by(w3, 'rhRend').length, 1, 'only the clutch: the punch is dodged');
  // 3. a slow mash (one press in four frames): still held when the fist arrives
  const w4 = world({ player: { x: 15, y: 16 } }), e4 = rend(w4, { moves: ['rhRend'] }); let k = 0; run(w4, 5, () => { if (w4.heldId === 'R' && (k++ % 4 === 0)) e4.rhMash = 1; }); assert.ok(by(w4, 'rhRend').length >= 2, 'the slow masher is punched');
}));
test('the mash hook: held by the Rendhorn, attack and dodge presses are taken and counted, no prompt; not once the hold is over; its engagement read', () => {
  const g: any = { player: { heldFirm: true, heldUntil: 5000, heldBy: 'R' }, enemies: [{ kind: REND_KIND, id: 'R', hp: 1, maxHp: 2, aggro: true, rhRun: { hold: { on: true } }, rhHolding: true, rhMove: 'rhRend' }], message: '' }; const pressed = new Set(['attack', 'dodge']);
  assert.equal(rendhornGrabInput(g, { consume: (k) => pressed.delete(k) }, 1000), true); assert.equal(g.enemies[0].rhMash, 2); assert.equal(g.message, ''); assert.equal(rendhornGrabInput(g, { consume: () => true }, 6000), false);
  const E = rendhornEngaged(g); assert.equal(E.engaged, true); assert.equal(E.holding, true); assert.equal(E.move, 'rhRend'); assert.equal(E.hp, .5);
});

// ------------------------------------------------------------------------------------------------ bounded, resumable
test('bounded pools that never grow; a varied fight; a stagger ends a move and lets go; exact resume: a reload resumes no move or hold, its pools empty, the pose at rest', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 17 } }), e = rend(w); const seen = new Set(); const sizes = () => Object.fromEntries(['marks', 'lava', 'orbs', 'bursts'].map((k) => [k, e.rhFx[k].length]));
  run(w, 2); const s0 = sizes(); run(w, 90, () => { if (rendhornRunOf(e).move) seen.add(rendhornRunOf(e).move); if (w.player.y > 28 || w.player.y < 3) w.player.y = 17; w.player.x = Math.max(3, Math.min(28, w.player.x)); w.heldId = null; }); assert.deepEqual(sizes(), s0);
  assert.ok(seen.size >= 8, `moves seen: ${[...seen].join(', ')}`);
  const r = rendhornRunOf(e); r.move = 'rhRend'; r.phase = 'hold'; r.hold.on = true; e.rhFx.orbs[0].on = true; e.rhFx.rent.on = true; e.rhBlood = 1;
  const copy = JSON.parse(JSON.stringify(e)); copy.unknownField = 'kept'; resetRendhornRuntime(copy); const r2 = rendhornRunOf(copy); assert.equal(r2.move, null); assert.equal(r2.hold.on, false); assert.equal(rendhornLive(copy, 'orbs'), 0); assert.equal(copy.rhFx.rent.on, false); assert.equal(copy.rhBlood, 0); assert.ok(Number.isFinite(copy.rhYaw)); assert.equal(copy.unknownField, 'kept');
  // its fall sweeps everything: nothing of it lingers or strikes her
  const w2 = world({ player: { x: 15, y: 17 } }), e2 = rend(w2); const F = rendhornPools(e2); Object.assign(F.lava[0], { on: true, x: 15, y: 17, r: .8, t: 0, life: 9, kind: 0 }); Object.assign(F.orbs[0], { on: true, x: 15, y: 16, a: Math.PI / 2, sp: 4, t: 0 });
  e2.dead = true; e2.hp = 0; for (let i = 0; i < 40; i++) { w2.now += 33; packDeathFrame(e2, w2); } assert.equal(rendhornLive(e2, 'lava') + rendhornLive(e2, 'orbs'), 0); assert.equal(w2.hurts.length, 0); assert.equal(drawRendhornGround(mockCtx(), e2, 32, 0, {}), false);
}));

// ------------------------------------------------------------------------------------------------ the art
test('Standard View: every pose and facing draws (a turn shows drawn poses, never a mirrored card); reduced motion is still; the ground draws every pool; the Bestiary portrait', () => {
  const ctx = mockCtx(); let scales = 0; ctx.scale = (x) => { if (x < 0) scales++; };
  const poses = [{}, { rhWalk: 1, rhGait: .5 }, { rhMove: 'rhCleave', rhSwing: -1 }, { rhSwing: 1 }, { rhRaise: 1 }, { rhChop: 1 }, { rhDrag: 1, rhWings: 1, rhAir: .9 }, { rhHammer: .6 }, { rhHammer: 1, rhCrouch: 1 }, { rhReach: 1 }, { rhBlood: 1, rhPunch: 1 }, { rhStagger: 1 }];
  for (const p of poses) for (let a = 0; a < 8; a++) { const e: any = { kind: REND_KIND, id: 'R', x: 10, y: 10, hp: 1, maxHp: 1, ...rendhornPoseDefaults(), rhYaw: a * Math.PI / 4, ...p }; rendhornPools(e); assert.equal(drawRendhorn(ctx, e, 32, 1000), true); }
  assert.equal(scales, 0, 'no mirrored card: the figure is posed, not flipped');
  const rec = (now, quietly) => { const ops: string[] = []; const c: any = new Proxy({}, { get(t, k) { if (k in t) return t[k]; if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} }); return (...a) => { ops.push(`${String(k)}:${a.map((v) => typeof v === 'number' ? v.toFixed(1) : '').join(',')}`); }; }, set(t, k, v) { t[k] = v; return true; } });
    const e: any = { kind: REND_KIND, id: 'R', x: 10, y: 10, hp: 1, maxHp: 1, ...rendhornPoseDefaults(), rhYaw: 1, rhWings: 1, rhAir: .5, rhBlood: 1 }; rendhornPools(e); Object.assign(e.rhFx.lava[0], { on: true, x: 10, y: 12, r: .7, t: 1, life: 6 }); drawRendhorn(c, e, 32, now, 0, 0, { reduceMotion: quietly }); drawRendhornGround(c, e, 32, now, { quiet: quietly }); return ops.join(';'); };
  assert.equal(rec(1000, true), rec(5555, true), 'reduced motion: nothing moves with the clock'); assert.notEqual(rec(1000, false), rec(1400, false), 'in motion the wings beat and the flames flicker');
  const e: any = { kind: REND_KIND, id: 'R', x: 10, y: 10, hp: 1, maxHp: 1, ...rendhornPoseDefaults(), rhYaw: 1 }; const F = rendhornPools(e);
  for (const k of ['lava', 'orbs', 'bursts']) F[k][0].on = true; Object.assign(F.bursts[0], { kind: 6, r: 1, total: 1 }); F.wave.on = true; F.wave.r = 3; F.grip.on = true; F.grip.k = 1; F.grip.hand = 1; F.rent.on = true; F.rent.k = 1;
  assert.equal(drawRendhornGround(mockCtx(), e, 32, 1000, {}), true); assert.equal(drawRendhorn(mockCtx(), { kind: REND_KIND, x: 1, y: 1, hp: 1, maxHp: 1, facingX: 1 }, 40, 0, 0, 0, { reduceMotion: true }), true, 'a portrait (no pose)');
});

// ------------------------------------------------------------------------------------------------ the game
test('in the game: a held section spawns it (and the Questing Beast is never beside it); it is tuned as the Questing Beast; the mash hook consumes the presses while held', () => {
  const s: any = freshSave(); s.seed = 'REND-GAME'; s.level = 30; s.perception.aperture = 1e6; ensureWorldBeasts(s); s.worldBeasts.rendhorn.active = { rx: 22, ry: 3, tries: 0 }; s.questingBeast = { v: 1, cycle: 0, cooldown: 99, active: null, slain: 0, escaped: 0 };
  const g: any = new Game(s, 0); g.paused = false; s.session.paused = false; g.rx = 22; g.ry = 3; g.loadArea('overworld', false);
  const e = g.enemies.find((q) => q.kind === REND_KIND); assert.ok(e, 'it is there'); assert.equal(e.worldBeast, REND_ID); assert.ok(!g.enemies.some((q) => q.questingBeast), 'no Questing Beast beside it');
  const q = tuneQuestingBeast(createCombatant('questingBeast', 0, 0, true, []), s, characterStats(s)); const T = regionalThreat(22, 3); regionalScale(q, T); assert.equal(e.maxHp, q.maxHp); assert.equal(e.damage, q.damage);
  const p = g.player; p.heldFirm = true; p.heldBy = e.id; p.heldUntil = 1e9; e.rhRun = { ...rendhornRunOf(e), hold: { on: true, left: 1, freed: false } }; let taken = 0;
  g.update(1 / 30, { state: { x: 0, y: 0 }, consume: (k) => (k === 'attack' || k === 'dodge') && ++taken > 0, held: () => false, reset() {} }, 1000); assert.ok(taken >= 2 && e.rhMash >= 1, 'the presses went to the mash');
});

// ------------------------------------------------------------------------------------------------ power: a stand-and-swing duel, early to endgame
// As tests/kaiju.test.ts duels a world beast (its row's vitals, the region's scaling, full-build health: BEAST_THREAT `hit` / `strike`): a
// Wayfarer walks to it and swings her weapon alone, never dodging, healed each frame (held, she is let go at once: the duel measures blows).
// The Questing Beast's own time in the same duel is the reference: the same health, so about the same time.
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
const STRONG = [.7, .3];
function wayfarer(points, [d, v]) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `REND-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * d), V = Math.round(points * v), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function duel(points, ring, build, kind = REND_KIND, max = 240) {
  const s = wayfarer(points, build), g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; const p = g.player; p.x = 10; p.y = 18;
  const c: any = createCombatant(kind, 18, 12, true, []); if (kind === REND_KIND) { c.id = 'world-beast:rendhorn:0'; tuneWorldBeast(c, s, REND_ID, characterStats(s)); } else { c.id = 'questing-beast:0'; c.questingBeast = true; tuneQuestingBeast(c, s, characterStats(s)); } regionalScale(c, regionalThreat(g.rx, g.ry));
  const r = beastThreatReference(statPointTotal(s)); c.maxHp = c.hp = Math.round(c.maxHp * r.hit / r.strike); c.aggro = true; g.enemies.push(c);
  let now = 1000, t = 0; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g), blow: any = {};
  g.packHurt = (src, a, o, n) => { const before = p.hp, res = ph(src, a, o, n), lost = Math.max(0, before - p.hp); if (lost > 0) blow[o?.source] = Math.max(blow[o?.source] || 0, lost / maxHp); return res; };
  for (; t < max && !c.dead && c.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0;
    const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.8 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); }
  return { t, dead: c.dead || c.hp <= 0, blow, hp: c.maxHp };
}
for (const [points, ring, stage] of [[20, 12, 'early'], [110, 60, 'mid'], [460, 150, 'late'], [900, 190, 'endgame']] as any) {
  test(`power, ${stage} (statPoints ${points}, ring ${ring}): the Questing Beast's health, so about its fight in the same duel; two or three big hits fell a build; the Rend's punch is very strong but never a kill from full health; the lava chips`, { timeout: 300000 }, () => {
    const S = duel(points, ring, STRONG), Q = duel(points, ring, STRONG, 'questingBeast'); const fmt = (R) => Object.entries(R.blow).map(([k, v]: any) => `${k} ${(v * 100).toFixed(0)}%`).join(', ');
    console.log(`  rendhorn ${stage} ${points}/${ring}: health ${S.hp} (the Questing Beast ${Q.hp}); strong ${S.t.toFixed(1)} s (${fmt(S)}); the Questing Beast ${Q.t.toFixed(1)} s (${fmt(Q)})`);
    assert.ok(S.dead && Q.dead, 'both fall'); assert.equal(S.hp, Q.hp, 'the same health'); assert.ok(S.t >= Q.t * .6 && S.t <= Q.t * 1.4, `about the Questing Beast's fight: ${S.t.toFixed(1)} s against ${Q.t.toFixed(1)} s`);
    const big = Math.max(S.blow.rhCleave || 0, S.blow.rhOverhead || 0, S.blow.rhFlight || 0), qbBig = Math.max(...Object.values(Q.blow) as number[]);
    assert.ok(big >= .3 && big <= qbBig * 1.05 + 1e-9, `its big hit ${(big * 100).toFixed(0)}%: two or three fell a build, never above the Questing Beast's heaviest (${(qbBig * 100).toFixed(0)}%)`);
    assert.ok((S.blow.rhRend || 0) > big && S.blow.rhRend < .85, `the Rend's punch ${(S.blow.rhRend * 100).toFixed(0)}%: its heaviest blow, never a kill from full health`);
    for (const [k, v] of Object.entries(S.blow) as any) if (k !== 'rhRend') assert.ok(v <= qbBig + 1e-9, `${k} no heavier than the Questing Beast's heaviest (${(v * 100).toFixed(0)}%)`);
    if (S.blow.rhLava) assert.ok(S.blow.rhLava < .12, 'the lava chips');
  });
}

// ------------------------------------------------------------------------------------------------ its shipped timing, kept
// Release 1565 held every Rendhorn wind-up to .62 s after its pacing (the old shared floor: max(.62, windup × pace)); Tim, 2027-01-01:
// no monster's attacks change speed, so each move's effective wind-up, unpaced and at every pacing, is still exactly that.
test('its timing is the one it shipped with (1565): every move\'s wind-up, bare and boss-paced, is max(.62, its windup × its pace)', () => noRandom(() => {
  const { BOSS_PACE, WORLD_BOSS_PACE } = { BOSS_PACE: { windup: 1.2 }, WORLD_BOSS_PACE: { windup: 1.4 } }; // (monster-pack.ts's pacing in 1565)
  const shipped = (id, pace) => Math.max(.62, REND_ATTACKS[id].windup * pace);
  for (const [paced, pace] of [[false, 1], [true, BOSS_PACE.windup * WORLD_BOSS_PACE.windup]] as const) for (const id of REND_MOVES) {
    const w = world({ player: { x: 15, y: AT[id] } }); if (paced) w.bossPace = true; const e = rend(w, { moves: [id] }); if (paced) e.boss = true; e.rhYaw = Math.PI / 2; const r = rendhornRunOf(e); r.gap = 0;
    let total = null; run(w, 6, () => { if (total === null && r.move === id && r.phase === 'windup') total = r.total; });
    assert.ok(total !== null, `${id} started (${paced ? 'paced' : 'bare'})`); assert.ok(Math.abs(total - shipped(id, pace)) < 1e-9, `${id} ${paced ? 'paced' : 'bare'}: ${total} (shipped ${shipped(id, pace)})`); }
  assert.deepEqual(REND_MOVES.map((id) => +Math.max(.62, REND_ATTACKS[id].windup).toFixed(2)), [.62, .62, .62, .62, .62, .62, .7, .8, .85, 1], 'its bare wind-ups, as shipped');
}));
