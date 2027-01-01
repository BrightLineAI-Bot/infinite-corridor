// The Sun Titan (Tim, 2026-12-06): a world beast on the King Cobra's architecture. Its modules are tested directly (sun-titan.ts,
// sun-titan-hooks.ts) in a headless arena; Games cover the real hunt, its Echo (the Nova Lion) and exact resume.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, PLACEMENT, PASSING, ENCOUNTER, ensureWorldBeasts, beastClaimChance, poolEligible, poolWeight, passingBeastFor, beastProfileVitals, BEAST_BALANCE, NEW_BEAST_KIN } from '../src/world-beasts.ts';
import { WAYMARK_GUIDES } from '../src/waymark-guides.ts';
import { FAR_REALMS } from '../src/far-realms.ts';
import { SUN, SUN_KIND, SUN_LIONESS, SUN_PROFILE, SUN_ATTACKS, SUN_MOVES, SUN_ECHO, sunLive, sunPools, inSunDark, sunDarkLevel, sunSummons, sunFocusRoll, sunHopKind, sunCallRoll, ensureSunTitanState, doseSunVoid, tickSunVoid, sunVoidStacks, clearSunVoid, sunVoidDps, sunEchoRoll, resetSunRuntime } from '../src/sun-titan.ts';
import { sunWorld, sunHitPrey, sunVoidTick, sunPlayerFell, sunEchoTick, novaFlameNow } from '../src/sun-titan-hooks.ts';
import { CRIPPLE } from '../src/cripple.ts';
import { MONSTER_PACK, ATTACK_MODULES, PACK_KINDS, BOSS_POISE } from '../src/monster-pack.ts';
import { ECHOES, echoDamage } from '../src/echoes.ts';
import { SONGS, LINER_NOTES, validateSong } from '../src/soundtrack-songs.ts';
import { BOSS_THEMES, bossKey } from '../src/soundtrack-director.ts';
import { BEAST_THREAT, beastThreatReference } from '../src/stages.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, PLAYER_CLOCKS, RESUME_PLAYER_CLOCKS, settlementSanctuary } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const sectionMap = (kind = 'grass') => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind, blocked: kind !== 'grass' })), objects: [] });
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Sun Titan'); }; try { return fn(); } finally { Math.random = r; } };
const POOL_KEYS = Object.keys(SUN.caps);

// ------------------------------------------------------------------------------------------------ the row and the pool
test('the row: last, chance 0 (the pacing sum unchanged), minDepth 6, Aperture 8, home in the firelands, numbers from SUN_PROFILE, never passing or called by a lair', () => {
  const B = WORLD_BEASTS.sunTitan; assert.equal(WORLD_BEAST_IDS.filter((id) => !NEW_BEAST_KIN.includes(id) /* the new kin of POOL version 5 (2026-12-29) join after */ && id !== 'rendhorn' /* the Rendhorn (2026-12-31): listed after them, never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).at(-11) /* the five world bosses of POOL version 4 joined last (2026-12-28) */, 'sunTitan', 'after every older beast (the Mimic Eye after it)');
  assert.equal(B.kind, SUN_KIND); assert.equal(B.chance, 0); assert.equal(B.minDepth, 6); assert.equal(B.home, 'firelands'); assert.equal(B.name, 'The Sun Titan');
  for (const k of ['hitsToKill', 'hpPerLevel', 'damageShare', 'speed', 'attackGap', 'staggerResistance']) assert.equal(B[k], SUN_PROFILE[k], k);
  for (const at of [[9, 3], [FAR_REALMS.start + 5, 3]]) { const total = WORLD_BEAST_IDS.reduce((n, id) => n + beastClaimChance(id, ...at) * ENCOUNTER.chanceScale, 0); assert.ok(total < .27, `${at}: ${total}`); assert.equal(beastClaimChance('sunTitan', ...at), 0); }
  assert.equal(BEAST_APERTURE.sunTitan, 8); assert.ok(PASSING.not.includes('sunTitan')); assert.ok(PLACEMENT.bigBeasts.includes('sunTitan')); assert.ok(WAYMARK_GUIDES.lairSkip.includes('sunTitan'));
  const p = freshSave(); p.seed = 'PASS-S'; ensureWorldBeasts(p); p.perception = { aperture: 1e6 };
  for (let i = 0; i < 800; i++) assert.notEqual(passingBeastFor(p, sectionMap(), 9 + i, 4, i)?.passingBeast, 'sunTitan');
  const s = freshSave(); s.seed = 'POOL-S'; ensureWorldBeasts(s); s.perception = { aperture: 1e6 };
  assert.ok(poolEligible(s, 'sunTitan', 9, 5) && poolEligible(s, 'sunTitan', FAR_REALMS.start + 9, 5), 'an ordinary member of the pool');
  assert.equal(poolWeight('sunTitan', 9, 5), 1); assert.equal(poolEligible(s, 'sunTitan', 3, 2), false, 'its minDepth');
  const low = freshSave(); low.perception = { aperture: 0 }; assert.equal(poolEligible(low, 'sunTitan', 9, 5), false, 'its Aperture tier');
  assert.ok(MONSTER_PACK.sunTitan.unique && PACK_KINDS.includes('sunTitan')); assert.deepEqual(MONSTER_PACK.sunTitan.attacks, SUN_MOVES);
  assert.ok(MONSTER_PACK.sunLioness.prototypeOnly && MONSTER_PACK.sunLioness.minion && MONSTER_PACK.sunLioness.noEcho, 'the pride is never rolled on its own');
  assert.equal(Object.keys(MONSTER_PACK).at(-1), 'pachy', 'the roster\'s last kind is unchanged');
  assert.ok(BOSS_POISE.sunTitan && MONSTER_PACK.sunTitan.form.scale > 1, 'its own poise and scale');
});

// ------------------------------------------------------------------------------------------------ the moves (a headless arena)
function world(o = {}) {
  const w = arena(o); w.spawned = [];
  w.spawnMinion = (owner, kind, x, y, i) => { const c = createCombatant(kind, x, y, false, []); Object.assign(c, { id: `${owner.id}:brood:${Math.round(w.now)}:${i}`, noRewards: true, summonedBy: owner.id, aggro: true }); c.packAttacks = [...(MONSTER_PACK[kind]?.attacks || [])]; w.enemies.push(c); w.spawned.push(c); return c; };
  w.voids = 0; w.sunVoid = (n) => { w.voids += n; return n; }; w.burns = []; w.ignite = (sec, dps) => w.burns.push({ sec, dps });
  w.preyAt = null; w.preyHits = []; w.sunPrey = () => w.preyAt; w.sunHitPrey = (e, n, id) => { w.preyHits.push({ n, id, t: w.now }); };
  return w;
}
function fire(id, { seconds = 7, player = { x: 20, y: 21.5 }, dodge, each, setup, hp = 6000 } = {}) {
  const w = world({ player, dodge }); const e = beast(w, SUN_KIND, { id: 'st', hp, damage: 100 }); setup?.(w, e); run(w, .05);
  const s = e.pack; s.cd = {}; s.gap = 0; s.attack = null; s.seq = 1; sunPools(e).clock = 99; for (const k of SUN_MOVES) if (k !== id) s.cd[k] = 999;
  const peak = {}; let tele = false, teleBeforeHit = null, started = false;
  run(w, seconds, () => { if (s.attack === id) started = true; if (s.tele) tele = true; if ((w.hurts.length || w.preyHits.length) && teleBeforeHit === null) teleBeforeHit = tele;
    for (const k of [...POOL_KEYS, 'dark']) peak[k] = Math.max(peak[k] || 0, sunLive(e, k)); each?.(w, e, s); });
  return { w, e, s, peak, started, tele, teleBeforeHit };
}
const PLAYER_AT = { sunFang: { x: 20, y: 25 }, sunOrbs: { x: 20, y: 24 }, sunComet: { x: 20, y: 24 }, sunPounce: { x: 20, y: 23.5 }, sunErupt: { x: 20, y: 23 }, sunDark: { x: 20, y: 21.8 } };
test('nine moves, each in the pack registry with a windup, each telegraphed before it lands, each landing; its pools stay in their caps', () => {
  assert.equal(SUN_MOVES.length, 9);
  for (const id of SUN_MOVES) { const A = ATTACK_MODULES[id]; assert.ok(A && A.windup > 0 && A.cooldown > 0 && A.text && A.name, id); }
  noRandom(() => { for (const id of SUN_MOVES) {
    const r = fire(id, { player: PLAYER_AT[id] || { x: 20, y: 21.5 }, seconds: id === 'sunDark' ? 9 : 7 }); assert.ok(r.started, `${id} began`);
    assert.ok(r.w.hurts.length > 0, `${id} landed`); assert.equal(r.teleBeforeHit, true, `${id}: marked before it landed`);
    for (const [k, cap] of Object.entries(SUN.caps)) assert.ok((r.peak[k] || 0) <= cap, `${id} ${k} ${r.peak[k]} > ${cap}`);
    assert.ok((r.peak.dark || 0) <= 1, 'one dark at a time'); } });
  const b = fire('sunBite', { seconds: 2.5 }); assert.ok(b.peak.fangs >= SUN.bite.slashes, 'the fang marks hang in the air');
  const nb = fire('sunBite', { seconds: 2.5, player: { x: 20, y: 30 } }); assert.equal(nb.w.hurts.length, 0, 'out of reach, nothing');
  const l = fire('sunLash', { seconds: 2 }); assert.ok(l.peak.flames >= SUN.lash.flames, 'a trail of fire'); assert.ok(l.w.burns.length > 0, 'a hit burns');
  const br = fire('sunBreath', { seconds: 4 }); assert.ok(br.peak.flames >= 3, 'the ground it passes burns'); assert.ok(br.w.burns.some((x) => x.sec === SUN.burn.seconds), 'the heavy burn');
  const c = fire('sunComet', { player: PLAYER_AT.sunComet, seconds: 7 }); assert.ok(c.s.seq >= 1);
  const p = fire('sunPounce', { player: PLAYER_AT.sunPounce }); assert.ok(p.peak.waves >= 1 && p.peak.waves <= SUN.pounce.waves, 'crescents run out');
  const er = fire('sunErupt', { player: PLAYER_AT.sunErupt }); assert.equal(er.peak.erupts, SUN.erupt.count);
  const o = fire('sunOrbs', { player: PLAYER_AT.sunOrbs }); assert.ok(o.peak.orbs >= 3 && o.peak.orbs <= SUN.orbs.count);
});
test('each eruption tracks: its warning glow begins where the quarry stands when it arms, not where it stood at the start', () => {
  let armedAt = []; const r = fire('sunErupt', { player: { x: 20, y: 23 }, each: (w, e) => { w.player.x = 20 + (w.now / 1000) * 1.5; for (const q of e.sunFx.erupts) if (q.on && q.armed && !armedAt.includes(q.x)) armedAt.push(q.x); } });
  assert.ok(armedAt.length >= 3); assert.ok(new Set(armedAt.map((x) => x.toFixed(1))).size >= 3, 'each placed anew'); assert.ok(r.w.hurts.length >= 0);
});
test('a dodge through a telegraph takes nothing: rolled through, the Bite and the Pounce never land', () => {
  for (const id of ['sunBite', 'sunPounce', 'sunLash']) { const r = fire(id, { player: PLAYER_AT[id] || { x: 20, y: 21.5 }, dodge: () => true }); assert.equal(r.w.hurts.length, 0, id); }
});
test('the big hits take a third of an average build or more after its guard; the chip moves less (lethality from the shared beast calibration)', () => {
  const big = ['sunBite', 'sunLash', 'sunPounce', 'sunComet', 'sunErupt'], chip = ['sunFang', 'sunOrbs'];
  for (const id of big) assert.ok(SUN_ATTACKS[id].damage >= 1, id); for (const id of chip) assert.ok(SUN_ATTACKS[id].damage < 1, id);
  assert.ok(SUN_ATTACKS.sunBreath.damage * SUN.breath.share < .25, 'one scorch of the flamethrower chips'); assert.ok(SUN.lash.tickShare < .2 && SUN.bite.share < .5, 'its fires and fang marks chip');
  // the duel's numbers, early to endgame: what one blow takes from the reference build (after its guard)
  for (const points of [0, 110, 460, 1400]) { const s = freshSave(); s.statPoints = points; const r = beastThreatReference(points), v = beastProfileVitals(WORLD_BEASTS.sunTitan, s, {}), cobra = beastProfileVitals(WORLD_BEASTS.kingCobra, s, {});
    assert.equal(v.damage, cobra.damage, `${points}: its blow is the Cobra's (the same share)`); assert.ok(v.hp >= cobra.hp, 'a little more health (it never heals)');
    if (points < 110) continue; // the first ring is tuned to the Wayfarer alone (Tim's standing rule): floors there
    const share = (id) => Math.ceil(v.damage * SUN_ATTACKS[id].damage) * (1 - r.guard) / r.hp;
    for (const id of big) assert.ok(share(id) >= 1 / 3 - .02, `${points} ${id}: ${share(id).toFixed(2)}`); for (const id of chip) assert.ok(share(id) < .25, `${points} ${id}: ${share(id).toFixed(2)}`); }
});
test('determinism: the same fight twice is the same fight (hashed picks, no Math.random)', () => {
  const one = () => noRandom(() => { const w = world({ player: { x: 20, y: 24 } }); const e = beast(w, SUN_KIND, { id: 'det', hp: 1e6, damage: 50 }); const log = [];
    run(w, 40, (t) => { w.player.x = 20 + Math.sin(t * .7) * 4; w.player.y = 24 + Math.cos(t * .5) * 3; if (e.pack.attack && e.pack.phase === 'windup' && log.at(-1) !== e.pack.attack + e.pack.seq) log.push(e.pack.attack + e.pack.seq); });
    return { log, hurts: w.hurts.map((h) => `${h.source}:${h.amount}:${h.t.toFixed(0)}`), at: [e.x.toFixed(4), e.y.toFixed(4)] }; });
  const a = one(), b = one(); assert.deepEqual(a, b); assert.ok(a.log.length >= 8, `${a.log.length} moves`); assert.ok(new Set(a.log.map((x) => x.replace(/\d+$/, ''))).size >= 6, 'a varied fight');
});

// ------------------------------------------------------------------------------------------------ the darkness, the void and the summons
test('Inky Blackness: a zone you cannot see into; it vanishes (untargetable), calls once, rises where it was marked, void-touched; its hits then add void', () => {
  let hiddenSeen = false, untarget = false, inDark = false, level = 0, riseMarked = false;
  const r = fire('sunDark', { player: { x: 20, y: 21.8 }, seconds: 9, each: (w, e, s) => { if (e.sunHidden) { hiddenSeen = true; if (e.untargetable && e.hidden) untarget = true; if (s.tele?.type === 'circle') riseMarked = true; }
    const D = e.sunFx.dark; if (D.on && inSunDark(e, D.x, D.y)) inDark = true; level = Math.max(level, sunDarkLevel(D)); } });
  assert.ok(hiddenSeen && untarget, 'gone into its dark'); assert.ok(inDark && level > .9, 'the zone'); assert.ok(riseMarked, 'where it rises is marked');
  assert.ok(r.e.sunVoid > 0 && r.e.sunVoidMax === SUN.dark.voidFor, 'void-touched'); assert.ok(!r.e.sunHidden && !r.e.untargetable, 'out again');
  assert.ok(r.w.spawned.length >= 1 && r.w.spawned.length <= SUN.summon.pride.count, 'one call'); assert.equal(SUN.dark.opacity >= .9, true, 'near-opaque');
  // void-touched: a landed blow adds the void
  const v = fire('sunBite', { seconds: 2.5, setup: (w, e) => { e.sunVoid = 10; e.sunVoidMax = 10; } }); assert.ok(v.w.hurts.length > 0); assert.equal(v.w.voids, SUN.void.stacks * v.w.hurts.length, 'every landed blow');
  const n = fire('sunBite', { seconds: 2.5 }); assert.equal(n.w.voids, 0, 'not void-touched: fire only');
  // the dark fades by itself
  const e = { sunFx: null, id: 'z' }; sunPools(e); Object.assign(e.sunFx.dark, { on: true, x: 0, y: 0, r: 5, t: SUN.dark.life - .1, life: SUN.dark.life, grow: 1 }); assert.ok(sunDarkLevel(e.sunFx.dark) < .2 && sunDarkLevel(e.sunFx.dark) > 0);
});
test('the summons: the real Astral Worm at reduced health for a limited time (one at a time), or a pride of lionesses (bounded, killable); never past the actor cap', () => {
  let worms = 0, prides = 0;
  for (let n = 1; n <= 400; n++) (sunCallRoll({ id: 'st' }, n) ? worms++ : prides++); assert.ok(worms > 150 && prides > 150, `${worms}/${prides}`);
  // force the Worm: no worm out, a call whose roll is the Worm
  let calls = 0; const pick = (want) => { for (let n = 1; n < 50; n++) if (sunCallRoll({ id: 'st' }, n) === want) return n; };
  const wormCall = pick(true), prideCall = pick(false);
  const W = fire('sunDark', { player: { x: 20, y: 21.8 }, seconds: 6, hp: 10000, setup: (w, e) => { sunPools(e).calls = wormCall - 1; } });
  const worm = W.w.spawned.find((q) => q.kind === 'astralWorm'); assert.ok(worm, 'the Astral Worm came'); assert.equal(worm.maxHp, Math.round(10000 * SUN.summon.worm.hpShare), 'reduced health');
  assert.equal(worm.sunSummonOf, 'st'); assert.ok(worm.noRewards && worm.sunLife > 0 && worm.sunLife <= SUN.summon.worm.life);
  run(W.w, SUN.summon.worm.life + 1); assert.ok(worm.dead && worm.rewarded, 'gone when its time is up, paying nothing');
  // a second call while one is out is never a second Worm
  const W2 = fire('sunDark', { player: { x: 20, y: 21.8 }, seconds: 6, setup: (w, e) => { sunPools(e).calls = wormCall - 1; const c = w.spawnMinion(e, 'astralWorm', 25, 25, 0); c.sunSummonOf = e.id; c.sunLife = 99; w.spawned.length = 0; } });
  assert.equal(sunSummons(W2.e, W2.w.enemies, 'astralWorm'), 1, 'one Worm at a time'); assert.ok(W2.w.spawned.every((q) => q.kind === SUN_LIONESS));
  // the pride: three at most, each a share of its numbers, killable, and gone in time
  const P = fire('sunDark', { player: { x: 20, y: 21.8 }, seconds: 6, hp: 10000, setup: (w, e) => { sunPools(e).calls = prideCall - 1; } });
  const pride = P.w.spawned.filter((q) => q.kind === SUN_LIONESS); assert.equal(pride.length, SUN.summon.pride.count);
  for (const q of pride) { assert.equal(q.maxHp, Math.round(10000 * SUN.summon.pride.hpShare)); assert.ok(q.noRewards && q.sunSummonOf === 'st'); }
  pride[0].hp = 0; pride[0].dead = true; run(P.w, .1); assert.equal(sunSummons(P.e, P.w.enemies, SUN_LIONESS), 2, 'killable');
  P.s.cd.sunDark = 999; run(P.w, SUN.summon.pride.life + 3); assert.equal(sunSummons(P.e, P.w.enemies), 0, 'their time runs out');
  // the actor cap: a crowded area gets no summons
  const C = fire('sunDark', { player: { x: 20, y: 21.8 }, seconds: 6, setup: (w) => { for (let i = 0; i < SUN.summon.maxActors; i++) w.enemies.push(Object.assign(createCombatant('ashling', 2 + i % 10, 2 + Math.floor(i / 10), false, []), { id: `crowd${i}`, aggro: false })); } });
  assert.equal(C.w.spawned.length, 0, 'never past the actor cap'); assert.ok(calls === 0);
  // its death takes its summons with it
  const D = fire('sunDark', { player: { x: 20, y: 21.8 }, seconds: 5, setup: (w, e) => { sunPools(e).calls = prideCall - 1; } });
  assert.ok(sunSummons(D.e, D.w.enemies) > 0); D.e.hp = 0; D.e.dead = true; run(D.w, .1); assert.equal(sunSummons(D.e, D.w.enemies), 0, 'they go with it');
});
test('the void on the Wayfarer: Cripple stacks on save.sunTitan (boss cap, its tick and duration), damage from her maximum health, a fall clears it; a settlement refuses it', () => {
  const save = freshSave(); assert.equal(sunVoidStacks(save), 0);
  doseSunVoid(save, SUN.void.stacks, 1000); assert.equal(sunVoidStacks(save), SUN.void.stacks);
  for (let i = 0; i < 20; i++) doseSunVoid(save, SUN.void.stacks, 1000); assert.equal(sunVoidStacks(save), CRIPPLE.stacks.boss, 'capped');
  let taken = 0; for (let i = 0; i < 41; i++) taken += tickSunVoid(save, .05); // 2.05 s: four ticks
  assert.ok(Math.abs(taken - sunVoidDps(CRIPPLE.stacks.boss, 1000) * 2) <= 2, `${taken} vs ${sunVoidDps(10, 1000) * 2}`);
  for (let t = 0; t < CRIPPLE.duration + 1; t += .1) tickSunVoid(save, .1); assert.equal(sunVoidStacks(save), 0, 'it wears off');
  doseSunVoid(save, 4, 1000); clearSunVoid(save); assert.equal(sunVoidStacks(save), 0);
  const game = { save, player: { x: 5, y: 5, hp: 100, maxHp: 100 }, message: '' }; save.maxHp = 100;
  const k = sunWorld(game, 0, { x: 5, y: 5, radius: 3 }); assert.equal(k.sunVoid(2), 0, 'no void in a settlement'); sunWorld(game, 0, null).sunVoid(2); assert.equal(sunVoidStacks(save), 2); assert.equal(game.message, SUN.text.void);
  game.player.hp = 3; for (let i = 0; i < 200 && game.player.hp > 0; i++) sunVoidTick(game, .1); assert.ok(game.player.hp <= 0 || sunVoidStacks(save) === 0, 'it can kill');
  doseSunVoid(save, 4, 100); sunPlayerFell(game); assert.equal(sunVoidStacks(save), 0, 'the fall clears it');
});

// ------------------------------------------------------------------------------------------------ its quirks
test('its prey: an out Triceratops draws most of its moves (young and baby both; the young a little less than the baby, both far more than her); ridden, he is her', () => {
  let baby = 0, young = 0; for (let n = 1; n <= 1000; n++) { if (sunFocusRoll({ id: 'st' }, n, 'baby')) baby++; if (sunFocusRoll({ id: 'st' }, n, 'young')) young++; }
  assert.ok(baby > 780 && young > 730, `${baby} ${young}`);
  // in the arena: blows go to him, and she is still struck when in the way
  const w = world({ player: { x: 26, y: 26 } }); w.preyAt = { x: 20, y: 24, form: 'young' }; const e = beast(w, SUN_KIND, { id: 'pr', hp: 1e6, damage: 50 });
  noRandom(() => run(w, 40)); const hers = w.hurts.filter((h) => /^sun/.test(h.source)).length; assert.ok(w.preyHits.length > hers * 2, `prey ${w.preyHits.length} vs her ${hers}`);
  // the game's view: none out, ridden (the big form) or in another area: no prey; out: a pool of her health, then off to rest
  const save = freshSave(); save.maxHp = 100; save.mounts.hatchling = { owned: true, form: 'young', out: { area: 'ow', x: 3, y: 3 } };
  let fell = 0; const game = { save, player: { x: 0, y: 0, hp: 50, maxHp: 100 }, areaStateId: () => 'ow', hatchlingFall() { fell++; save.mounts.hatchling.out = null; }, message: '' };
  const k = sunWorld(game, 0, null); assert.deepEqual({ ...k.sunPrey() }, { x: 3, y: 3, form: 'young' });
  game.areaStateId = () => 'elsewhere'; assert.equal(k.sunPrey(), null); game.areaStateId = () => 'ow';
  save.mounts.hatchling.form = 'big'; assert.equal(k.sunPrey(), null, 'ridden or grown: he is her mount, and her'); save.mounts.hatchling.form = 'young';
  assert.ok(sunHitPrey(game, e, 30, 0)); assert.equal(sunHitPrey(game, e, 30, 100), false, 'a short guard between blows'); assert.ok(sunHitPrey(game, e, 31, 1000));
  assert.equal(fell, 1, 'driven off at 60% of her health'); assert.equal(save.sunTitan.preyDown, 1); assert.equal(game.message, SUN.text.preyDown);
});
test('it hates being circled: circled close, it bounds away (across or back, hashed); faced from the front it never hops', () => {
  let across = 0; for (let n = 1; n <= 400; n++) if (sunHopKind({ id: 'h' }, n) === 'across') across++; assert.ok(across > 200 && across < 320, `${across}`);
  const hopsWhen = (circle) => noRandom(() => { const w = world({ player: { x: 20, y: 22 } }); const e = beast(w, SUN_KIND, { id: 'hop', hp: 1e6, damage: 1 }); let hops = 0, was = false, maxAir = 0, t = 0;
    for (const k of SUN_MOVES) e.pack.cd[k] = 1e9; // it only prowls
    run(w, 30, () => { t += w.dt; if (circle) { const a = t * 1.1; w.player.x = e.x + Math.cos(a) * 3; w.player.y = e.y + Math.sin(a) * 3; } else { w.player.x = e.x + sunPools(e).tx - e.x; }
      if (e.sunHop && !was) hops++; was = !!e.sunHop; maxAir = Math.max(maxAir, e.sunAir || 0); for (const k of SUN_MOVES) e.pack.cd[k] = 1e9; });
    return { hops, maxAir }; });
  const c = hopsWhen(true), f = hopsWhen(false); assert.ok(c.hops >= 3, `circled: ${c.hops} hops`); assert.ok(c.maxAir > SUN.hop.height * .8, 'a real bound'); assert.equal(f.hops, 0, 'faced: no hop');
  assert.ok(c.hops <= 30 / SUN.hop.gap + 1, 'never more often than its gap');
});

// ------------------------------------------------------------------------------------------------ the save and the Echo
test('the save: additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept, idempotent', () => {
  assert.deepEqual(freshSave().sunTitan, { v: 1, darks: 0, preyDown: 0, flames: 0 });
  const old = JSON.parse(JSON.stringify(freshSave())); old.sunTitan = { darks: '4', preyDown: -3, later: 7, cripple: { n: 3, left: 2, t: .2, power: 5, cls: 'boss', owed: 0 } };
  const m = migrateSave(old); assert.equal(m.version, 14); assert.equal(m.sunTitan.darks, 4); assert.equal(m.sunTitan.preyDown, 0); assert.equal(m.sunTitan.later, 7, 'unknown fields kept'); assert.equal(sunVoidStacks(m), 3, 'the void carries');
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(m))).sunTitan, m.sunTitan, 'idempotent');
  const bad = JSON.parse(JSON.stringify(freshSave())); bad.sunTitan = [1, 2]; assert.deepEqual(migrateSave(bad).sunTitan, freshSave().sunTitan);
  const bare = JSON.parse(JSON.stringify(freshSave())); delete bare.sunTitan; assert.deepEqual(migrateSave(bare).sunTitan, freshSave().sunTitan, 'an older save gains it');
  assert.deepEqual(ensureSunTitanState(null), { v: 1, darks: 0, preyDown: 0, flames: 0 });
  assert.ok(PLAYER_CLOCKS.includes('echoNovaReadyAt') && RESUME_PLAYER_CLOCKS.includes('echoNovaReadyAt') && RESUME_PLAYER_CLOCKS.includes('novaFlameUntil'), 'the Echo\'s clocks resume');
});
test('the Nova Lion: while moving, now and then (chance and cooldown) a flamethrower pours at the nearest foe, scorching and setting it burning; never allies; never standing still', () => {
  assert.equal(ECHOES.sunTitan.name, 'Nova Lion'); assert.equal(ECHOES.sunTitan.trigger, 'move'); assert.ok(!/Sun Titan/.test(ECHOES.sunTitan.text));
  let hits = 0; for (let n = 1; n <= 2000; n++) if (sunEchoRoll('NOVA', n)) hits++; assert.ok(Math.abs(hits / 2000 - SUN_ECHO.chance / 100) < .04, `${hits}`);
  const save = freshSave(); save.seed = 'NOVA-G'; save.echoes.owned.sunTitan = true; save.echoes.equipped = ['sunTitan'];
  const dealt = []; const foe = { id: 'f', x: 7, y: 5, hp: 1e6, maxHp: 1e6 }, ally = { id: 'a', x: 7, y: 5.2, hp: 50, playerAlly: true }, far = { id: 'far', x: 30, y: 5, hp: 50 };
  const game = { save, player: { x: 5, y: 5, hp: 100, facing: 'right' }, enemies: [foe, ally, far], glyphWorld: () => ({ damage: (e, n) => { dealt.push([e.id, n]); e.hp -= n; } }) };
  let now = 0; for (let i = 0; i < 30 * 20; i++) { now += 1000 / 30; sunEchoTick(game, 1 / 30, now, { x: 0, y: 0 }); } assert.equal(dealt.length, 0, 'standing still: never');
  let pours = 0, was = false, pourFrames = 0; for (let i = 0; i < 30 * 120; i++) { now += 1000 / 30; sunEchoTick(game, 1 / 30, now, { x: 1, y: 0 }); const on = !!novaFlameNow(game, now); if (on && !was) pours++; if (on) pourFrames++; was = on; }
  assert.ok(pours >= 4 && pours <= 120 / SUN_ECHO.cooldown + 1, `${pours} pours`); assert.ok(Math.abs(pourFrames / pours / 30 - SUN_ECHO.seconds) < .15, 'each lasts its seconds');
  assert.ok(dealt.length > 0 && dealt.every(([id]) => id === 'f'), 'the nearest foe in range; never an ally or one out of range');
  assert.equal(dealt[0][1], Math.max(1, Math.round(echoDamage(save) * SUN_ECHO.share))); assert.ok(foe.glyphBurn && foe.glyphBurn.dps > 0, 'set burning');
  assert.equal(save.sunTitan.flames, pours);
  // a mid-pour reload resumes its clock; set aside, it stops
  game.player.novaFlameUntil = now + 500; save.echoes.equipped = []; sunEchoTick(game, 1 / 30, now, { x: 1, y: 0 }); assert.equal(game.novaFlame, null);
});
test('its theme: valid, overt, its own liner note', () => {
  assert.equal(BOSS_THEMES[bossKey({ kind: SUN_KIND, boss: true, worldBeast: 'sunTitan' })], 'secondSun'); assert.deepEqual(validateSong(SONGS.secondSun), []);
  const n = LINER_NOTES.find((x) => x.id === 'secondSun'); assert.ok(n && n.menace === 'overt' && n.beast === 'The Sun Titan');
});

// ------------------------------------------------------------------------------------------------ the Game: one hunt, one resume
function huntGame(seed, rx0 = 9) {
  for (let ry = 4; ry < 40; ry++) {
    const s = freshSave(); s.seed = seed; ensureWorldBeasts(s); s.perception = { ...(s.perception || {}), aperture: 1e6 };
    for (const id of WORLD_BEAST_IDS) s.worldBeasts[id].cooldown = 1e9;
    s.worldBeasts.sunTitan.cooldown = 0; s.worldBeasts.sunTitan.active = { rx: rx0, ry, tries: 0 };
    const g = new Game(s, 0); g.rx = rx0; g.ry = ry; g.loadArea('overworld');
    const e = g.enemies.find((q) => q.worldBeast === 'sunTitan'); if (!e) continue;
    if (settlementSanctuary(g.map, g.rx, g.ry, s)) continue; // a settlement's sanctuary holds every beast still: another section
    return { g, s, e };
  }
  return null;
}
test('a real hunt: its theme, it fights, the kill pays once and gives the Nova Lion; summons pay nothing', () => {
  const h = huntGame('SUN-HUNT'); assert.ok(h); const { g, s, e } = h; g.player.hp = g.player.maxHp = s.maxHp = 1e7;
  assert.equal(e.kind, SUN_KIND); assert.equal(e.boss, true); assert.equal(BOSS_THEMES[bossKey(e)], 'secondSun');
  e.aggro = true; let now = 0; const moves = new Set(), at = g.hatchSpot(e.x + 2, e.y); // open ground beside it (never the water)
  for (let i = 0; i < 30 * 40; i++) { now += 1000 / 30; g.player.x = at.x; g.player.y = at.y; g.player.dodgeUntil = 0; g.update(1 / 30, idle, now); g.player.hp = 1e7; if (e.pack?.attack) moves.add(e.pack.attack); }
  assert.equal(g.rx === 0 && g.ry === 0, false, 'she never fell');
  assert.ok(moves.size >= 4, [...moves].join()); assert.ok(g.enemies.length <= 40, 'bounded');
  for (const q of g.enemies.filter((q) => q.sunSummonOf === e.id)) { assert.ok(q.noRewards); }
  const marks = s.currency || 0; e.hp = 0; e.dead = true; g.defeatEnemy(e);
  assert.equal(s.worldBeasts.sunTitan.slain, 1); assert.ok(s.currency > marks); assert.equal(s.echoes.owned.sunTitan, true);
  const after = s.currency; g.defeatEnemy(e); assert.equal(s.currency, after, 'pays once');
  assert.equal(g.enemies.filter((q) => q.sunSummonOf === e.id && !q.dead).length, 0, 'its summons go with it');
});
test('exact resume: the void carries on, no move or darkness resumes, its summons are not restored, the beast comes back once', () => {
  const h = huntGame('SUN-RESUME'); assert.ok(h); const { g, s, e } = h; g.player.hp = g.player.maxHp = s.maxHp = 1e7; e.aggro = true;
  const P = e.pack; P.cd = {}; for (const k of SUN_MOVES) if (k !== 'sunDark') P.cd[k] = 999; P.gap = 0; P.attack = null; sunPools(e).clock = 99;
  let now = 0; for (let i = 0; i < 30 * 2.5; i++) { now += 1000 / 30; g.player.x = e.x + 3; g.player.y = e.y; g.update(1 / 30, idle, now); g.player.hp = 1e7; }
  assert.ok(e.sunFx.dark.on, 'its dark is out'); doseSunVoid(s, 4, s.maxHp); const stacks = sunVoidStacks(s); g.snapshotArea(false);
  const r = new Game(deserializeSave(serializeSave(g.exportSnapshot(now))), now + 500); assert.equal(sunVoidStacks(r.save), stacks, 'the void kept');
  const b = r.enemies.filter((q) => q.worldBeast === 'sunTitan'); assert.equal(b.length, 1); assert.equal(b[0].pack?.attack ?? null, null, 'no move resumes');
  assert.ok(!b[0].sunHidden && !b[0].untargetable && !(b[0].sunFx?.dark?.on), 'out of its dark');
  assert.equal(r.enemies.filter((q) => q.sunSummonOf).length, 0, 'its summons are not restored');
  const again = resetSunRuntime({ sunVoid: 5, sunVoidMax: 9, sunHidden: true, untargetable: true }); assert.equal(again.sunVoid, 5); assert.equal(again.sunHidden, false);
});
