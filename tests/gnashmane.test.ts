// Gnashmane (Tim, 2026-12-29): a red lion-bodied world beast with a long bony snout, built on the Sun Titan's architecture. Its row
// and its place in the pool (POOL version 5, version 4 byte-identical), its moves in a headless arena, the bleed and the festering bite,
// the kin join, its Echo, the save, both views, and a real hunt with exact resume.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, PLACEMENT, PASSING, POOL, POOL_JOIN, NEW_BEAST_KIN, ensureWorldBeasts, ensureBeastRotation, poolClaim, poolEligible, poolJoinHome, beastClaimChance, passingBeastFor } from '../src/world-beasts.ts';
import { WAYMARK_GUIDES } from '../src/waymark-guides.ts';
import { RITE_ASCENT } from '../src/ascendancy.ts';
import { GNASH, GNASH_KIND, GNASH_PROFILE, GNASH_POOL, GNASH_ATTACKS, GNASH_MOVES, GNASH_JOIN, GNASH_ROT, GNASH_ECHO, gnashLive, gnashPools, gnashJoinPrey, gnashJoinRoll, gnashJoinRoom, gnashJoinSpot, ensureGnashState, noteGnashJoin, gnashJoinedFight,
  festerBite, festerTick, clearGnashFester, gnashBleedOn, gnashEchoRoll, gnashEchoHurt, resetGnashRuntime, kinJoined } from '../src/gnashmane.ts';
import { tuneGnashJoin, gnashJoinersTick, gnashRestore } from '../src/gnashmane-hooks.ts';
import { GNASH_POSES, drawGnashmane, drawGnashGround } from '../src/gnashmane-render.ts';
import { GNASH_SKELETON, gnashMesh, createGnashTrack, sampleGnash, drawGnashCloseFx, GNASH_RIG } from '../src/close-view-beast-gnashmane.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { CLOSE_VIEW_BEASTS, closeViewBeastEligible } from '../src/close-view-beasts.ts';
import { MONSTER_PACK, ATTACK_MODULES, BOSS_POISE } from '../src/monster-pack.ts';
import { ECHOES } from '../src/echoes.ts';
import { BLEED } from '../src/bleed.ts';
import { healthCeiling } from '../src/water-traversal.ts';
import { BOSS_THEMES } from '../src/soundtrack-director.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { opened, goldenSweep } from './world-bosses-helpers.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in Gnashmane'); }; try { return fn(); } finally { Math.random = r; } };
const sectionMap = () => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false })), objects: [] });

// ------------------------------------------------------------------------------------------------ the row and the pool
test('the row: a full world beast (Sun Titan class), chance 0, Aperture 6, home a canyon, never passing, no lair or rite; a POOL_JOIN member from version 5; NEW_BEAST_KIN', () => {
  const B = WORLD_BEASTS.gnashmane; assert.equal(WORLD_BEAST_IDS.filter((id) => id !== 'rendhorn' /* the Rendhorn (2026-12-31): listed after them, never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).at(-NEW_BEAST_KIN.filter((id) => WORLD_BEASTS[id]).length), WORLD_BEAST_IDS.find((id) => NEW_BEAST_KIN.includes(id)), 'the new kin listed last');
  assert.equal(B.kind, GNASH_KIND); assert.equal(B.name, 'Gnashmane'); assert.equal(B.chance, 0); assert.equal(B.home, 'canyon'); assert.equal(beastClaimChance('gnashmane', 40, 3), 0);
  for (const k of ['hitsToKill', 'hpPerLevel', 'damageShare', 'speed', 'attackGap', 'staggerResistance']) assert.equal(B[k], GNASH_PROFILE[k], k);
  assert.ok(B.hitsToKill >= 60 && B.hitsToKill <= WORLD_BEASTS.mountainTurtle.hitsToKill && B.damageShare <= WORLD_BEASTS.mountainTurtle.damageShare, 'below the Mountain Turtle');
  assert.equal(BEAST_APERTURE.gnashmane, 6); assert.ok(PASSING.not.includes('gnashmane')); assert.ok(PLACEMENT.bigBeasts.includes('gnashmane')); assert.ok(WAYMARK_GUIDES.lairSkip.includes('gnashmane')); assert.ok(RITE_ASCENT.beast.notV4.includes('gnashmane') && !RITE_ASCENT.beast.not.includes('gnashmane')); /* 2026-12-29 (edited deliberately): Gnashmane answers a rite begun from RITE_ASCENT.beast v5 (Tim); a v4 rite keeps it out */
  assert.deepEqual([...NEW_BEAST_KIN], ['lumenLynx', 'gnashmane', 'kaiju']);
  const J = POOL_JOIN.gnashmane; assert.equal(POOL.version, 6 /* POOL version 6: the Elderthorn (2027-01-01) */); assert.equal(J.from, 5); assert.equal(J.ground, GNASH_POOL); assert.ok(J.home > J.elsewhere && J.elsewhere > 0);
  assert.equal(freshSave().beastRotation.v, 6 /* POOL version 6 (2027-01-01) */);
  const p = freshSave(); p.seed = 'GN-PASS'; ensureWorldBeasts(p); p.perception = { aperture: 1e6 };
  for (let i = 0; i < 600; i++) assert.notEqual(passingBeastFor(p, sectionMap(), 9 + i, 4, i)?.passingBeast, 'gnashmane');
  assert.ok(MONSTER_PACK.gnashmane.unique); assert.deepEqual(MONSTER_PACK.gnashmane.attacks, GNASH_MOVES); assert.ok(BOSS_POISE.gnashmane);
  for (const id of GNASH_MOVES) { const A = ATTACK_MODULES[id]; assert.ok(A && A.windup > 0 && A.text, id); }
  assert.equal(BOSS_THEMES.gnashmane, 'gnashingJaws'); assert.ok(ECHOES.gnashmane && ECHOES.gnashmane.trigger === 'hurt');
});

test('POOL version 4 (pinned) claims byte-identically to origin/main 254ae30015 (release 1520); version 5 claims the same sections, every one Gnashmane does not take keeps its beast', () => {
  assert.deepEqual(goldenSweep(4), { n: 6858, digest: 1444109505 }); assert.deepEqual(goldenSweep(3), { n: 6858, digest: 1323291697 });
  const s = opened('GN-POOL'); let home = 0, homeSec = 0, away = 0, awaySec = 0, claims = 0;
  for (let i = 0; i < 16000; i++) { const x = 20 + (i % 400), y = -20 + Math.floor(i / 400);
    const a = poolClaim(s, x, y, () => true, undefined, 5), was = poolClaim(s, x, y, () => true, undefined, 4); assert.equal(!!a, !!was, `${x},${y}`);
    assert.notEqual(was, 'gnashmane', 'never below version 5'); if (!a) continue; claims++; if (!NEW_BEAST_KIN.includes(a) /* the new kin of POOL version 5 each take sections by their own roll (the Joka too, tests/kaiju.test.ts) */) assert.equal(a, was);
    const h = poolJoinHome(s, 'gnashmane', x, y); if (h) homeSec++; else awaySec++; if (a === 'gnashmane') { if (h) home++; else away++; } }
  assert.ok(home > 3 && away > 3, `met at home ${home} and elsewhere ${away}`); assert.ok(home / homeSec > 2 * away / awaySec, 'more often at home');
  for (const v of [3, 4]) { const m = migrateSave({ ...JSON.parse(JSON.stringify(freshSave())), beastRotation: { v, sections: 40, lastMet: { voidWalker: 30 } } }); assert.equal(m.beastRotation.v, 6 /* POOL version 6 (2027-01-01) */); assert.deepEqual(m.beastRotation.lastMet, { voidWalker: 30 }); assert.ok(m.worldBeasts.gnashmane && m.worldBeasts.gnashmane.active === null); }
  assert.ok(poolEligible(s, 'gnashmane', 30, 4)); const low = freshSave(); low.perception = { aperture: 0 }; assert.equal(poolEligible(low, 'gnashmane', 30, 4), false);
});

// ------------------------------------------------------------------------------------------------ the moves (a headless arena)
function world(o = {}) { const w: any = arena(o); w.bleeds = 0; w.festers = 0; w.bleed = () => { w.bleeds++; return true; }; w.fester = () => { w.festers++; return 1; }; w.pushes = 0; w.push = () => { w.pushes++; return true; }; w.stuns = 0; w.stun = () => { w.stuns++; }; return w; }
function fire(id, { seconds = 8, player = { x: 20, y: 22 }, dodge, each, hp = 8000 }: any = {}) {
  const w = world({ player, dodge }); const e = beast(w, GNASH_KIND, { id: 'gn', hp, damage: 100 }); run(w, .05);
  const s = e.pack; s.cd = {}; s.gap = 0; s.attack = null; s.seq = 1; gnashPools(e).clock = 99; for (const k of GNASH_MOVES) if (k !== id) s.cd[k] = 999;
  const peak = {}; let tele = false, teleBeforeHit = null, started = false;
  run(w, seconds, () => { if (s.attack === id) started = true; if (s.tele) tele = true; if (w.hurts.length && teleBeforeHit === null) teleBeforeHit = tele;
    for (const k of Object.keys(GNASH.caps)) peak[k] = Math.max(peak[k] || 0, gnashLive(e, k)); each?.(w, e, s); });
  return { w, e, s, peak, started, tele, teleBeforeHit };
}
test('every move starts, is telegraphed before it lands, and lands; its pools stay in their caps; no Math.random', () => {
  const dist = { gnashBite: 2.5, gnashSwipe: 2.2, gnashLunge: 4.5, gnashShake: 3, gnashSlam: 2.6, gnashSlither: 6, gnashRocks: 5, gnashBash: 1.8 };
  for (const id of GNASH_MOVES) { const r = noRandom(() => fire(id, { player: { x: 20, y: 18 + dist[id] } }));
    assert.ok(r.started, `${id} started`); assert.ok(r.w.hurts.some((h) => h.source === id || (id === 'gnashShake' && h.source === 'gnashQuill')), `${id} lands`); assert.equal(r.teleBeforeHit, true, `${id} telegraphed first`);
    for (const k of Object.keys(GNASH.caps)) assert.ok(r.peak[k] <= GNASH.caps[k], `${id}: ${k} ${r.peak[k]}`); }
});
test('a dodge through the telegraph takes nothing: the Bite, the Lunge and the Slam never land on a rolling Wayfarer', () => {
  for (const id of ['gnashBite', 'gnashLunge', 'gnashSlam']) { const r = fire(id, { player: { x: 20, y: 21 }, seconds: 3, dodge: () => true }); assert.equal(r.w.hurts.length, 0, id); }
});
test('the slither: at most GNASH.slither.passes passes and maxTime; missed, it overshoots and comes back; a landed pass ends it', () => {
  let passes = 0, last = null; const r = fire('gnashSlither', { player: { x: 20, y: 26 }, seconds: 10, dodge: () => true, each: (w, e, s) => { const d = s.data; if (s.attack === 'gnashSlither' && d?.pass !== last) { last = d.pass; passes = Math.max(passes, d.pass || 0); } } });
  assert.ok(passes >= 2 && passes <= GNASH.slither.passes, `${passes} passes`); assert.ok(r.w.said.includes(GNASH.text.turn), 'it turned and came back');
  const hit = fire('gnashSlither', { player: { x: 20, y: 25 }, seconds: 9 }); const chomps = hit.w.hurts.filter((h) => h.source === 'gnashSlither').length; assert.ok(chomps >= 1 && chomps <= GNASH.slither.chomps, `${chomps} chomps`);
});
test('the rocks: GNASH.rocks.count rocks, one at her spot, each marked where it lands and bursting there; it favours them just after a slither', () => {
  const r = fire('gnashRocks', { player: { x: 20, y: 24 }, seconds: 4 }); assert.equal(r.peak.rocks, GNASH.rocks.count); assert.ok(r.w.hurts.some((h) => h.source === 'gnashRocks'));
});
test('bleed every second tear (bites and slashes); the fester on bites only (the Bite, the Lunge, the slither\'s chomps), never claws, bash, quills or rocks', () => {
  assert.ok(!gnashBleedOn(1) && gnashBleedOn(2) && gnashBleedOn(4));
  const bite = fire('gnashBite', { player: { x: 20, y: 20.5 }, seconds: 12 }); assert.ok(bite.w.festers >= 1); assert.ok(bite.w.bleeds >= 1);
  for (const id of ['gnashSwipe', 'gnashBash', 'gnashShake', 'gnashRocks']) { const r = fire(id, { player: { x: 20, y: 20.5 }, seconds: 6 }); assert.equal(r.w.festers, 0, id); }
  const sw = fire('gnashSwipe', { player: { x: 20, y: 20.5 }, seconds: 2.5 }); assert.ok(sw.w.bleeds >= 1, 'two raking swipes open a bleed');
});
test('determinism: the same fight twice is the same fight', () => {
  const go = () => { const w = world({ player: { x: 20, y: 24 } }); const e = beast(w, GNASH_KIND, { id: 'gn-d', hp: 9e6, damage: 50 }); noRandom(() => run(w, 25)); return JSON.stringify([w.hurts.map((h) => [h.source, Math.round(h.t)]), Math.round(e.x * 100), Math.round(e.y * 100)]); };
  assert.equal(go(), go());
});
test('the dart (the dodge-out) and the lunge back in: crowded, it springs back and its next move is the Lunge', () => {
  const w = world({ player: { x: 20, y: 20.6 } }); const e = beast(w, GNASH_KIND, { id: 'gn-dart', hp: 9e6, damage: 10 }); let darted = false, lungeAfter = false;
  let next = null; run(w, 14, () => { if (e.gnashDart) darted = true; else if (darted && next === null && e.pack.attack) next = e.pack.attack; if (!darted) { w.player.x = e.x; w.player.y = e.y + 1.4; } });
  lungeAfter = next === 'gnashLunge';
  assert.ok(darted, 'it darted'); assert.ok(lungeAfter, 'and lunged back in');
  resetGnashRuntime(e); assert.equal(e.gnashDart, null); assert.equal(gnashLive(e, 'quills') + gnashLive(e, 'rocks'), 0);
});

// ------------------------------------------------------------------------------------------------ bleed (retuned for everyone) and the festering bite
test('bleed (2026-12-29): 4% of her maximum health a second while she moves, 20 s; a full bleed alone never kills from full; creatures keep the old minute', () => {
  assert.equal(BLEED.totalShare / BLEED.seconds, .04); assert.ok(BLEED.totalShare < 1); assert.deepEqual({ ...BLEED.creature }, { seconds: 60, totalShare: .2 });
});
test('the festering bite: a seed now, a spread for GNASH_ROT.seconds, stacking to GNASH_ROT.stacks, capped (never kills), cleared by a rest or fall; it rides the game\'s rot', () => {
  const s: any = freshSave(); s.maxHp = 1000; s.rot = 0;
  assert.equal(festerBite(s), 30); assert.equal(s.rot, 30); for (let t = 0; t < 20; t += 1 / 30) festerTick(s, 1 / 30);
  assert.ok(Math.abs(s.rot - (30 + 1000 * GNASH_ROT.rate * GNASH_ROT.seconds)) <= 1, `one bite: ${s.rot}`); assert.equal(s.gnashmane.fester.left, 0);
  for (let i = 0; i < 10; i++) { festerBite(s); for (let t = 0; t < 2; t += 1 / 30) festerTick(s, 1 / 30); } assert.ok(s.rot <= 1000 * GNASH_ROT.cap, `capped: ${s.rot}`); assert.ok(healthCeiling(s) >= 1000 * (1 - GNASH_ROT.cap));
  assert.equal(s.gnashmane.fester.stacks, GNASH_ROT.stacks); clearGnashFester(s); assert.equal(s.gnashmane.fester.left, 0);
  const stalker: any = freshSave(); stalker.maxHp = 1000; stalker.rot = 500; assert.equal(festerBite(stalker), 0, 'past the cap (the Stalker\'s mist) it adds nothing'); assert.equal(stalker.rot, 500);
  // in the game: a bite festers, the spread lowers her ceiling, it survives save and resume exactly, a fall clears it
  const gs: any = freshSave(); gs.seed = 'GN-ROT'; const g: any = new Game(gs, 0); g.enemies = []; g.packWorld(1 / 30, 1000).fester({}); const r0 = g.save.rot; assert.ok(r0 > 0);
  let now = 1000; for (let i = 0; i < 60; i++) { now += 1000 / 30; g.update(1 / 30, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} }, now); }
  assert.ok(g.save.rot >= r0); assert.ok(g.player.hp <= healthCeiling(g.save));
  const back = deserializeSave(serializeSave(g.exportSnapshot(now))); assert.equal(back.rot, g.save.rot); assert.deepEqual(back.gnashmane.fester, g.save.gnashmane.fester);
  const again: any = new Game(back, now); assert.ok(again.save.gnashmane.fester.left > 0, 'it spreads on after a reload');
});

// ------------------------------------------------------------------------------------------------ the kin join
test('the join: a kin\'s, the Stalker\'s or the Questing Beast\'s fight; rolled once per fight (hashed), bounded (two kin, one outrider), never its own fight or twice', () => {
  const P = { x: 10, y: 10 }, kin = (id, kind) => ({ id, kind, worldBeast: kind, aggro: true, x: 13, y: 10 });
  assert.equal(gnashJoinPrey([kin('a', 'lumenLynx')], P, NEW_BEAST_KIN)?.kind, 'kin'); assert.equal(gnashJoinPrey([{ id: 's', stalker: true, aggro: true, x: 12, y: 10 }], P, NEW_BEAST_KIN)?.kind, 'stalker');
  assert.equal(gnashJoinPrey([{ id: 'q', questingBeast: true, aggro: true, x: 12, y: 10 }], P, NEW_BEAST_KIN)?.kind, 'questing'); assert.equal(gnashJoinPrey([kin('g', 'gnashmane')], P, NEW_BEAST_KIN), null, 'never its own fight');
  assert.equal(gnashJoinPrey([{ ...kin('a', 'lumenLynx'), aggro: false }], P, NEW_BEAST_KIN), null, 'only a roused one');
  let n = 0; for (let i = 0; i < 2000; i++) if (gnashJoinRoll('S', `world-beast:kaiju:${i}`, 'kin')) n++; assert.ok(Math.abs(n / 2000 - GNASH_JOIN.chance.kin) < .04, `${n}`);
  assert.equal(gnashJoinRoll('S', 'x', 'kin'), gnashJoinRoll('S', 'x', 'kin'));
  assert.ok(GNASH_JOIN.chance.stalker < GNASH_JOIN.chance.kin && GNASH_JOIN.chance.questing < GNASH_JOIN.chance.kin, 'a lower chance as an outrider');
  assert.ok(gnashJoinRoom([], 'kin') && gnashJoinRoom([{ kinJoinOf: 'a', kind: 'lumenLynx' }], 'kin') && !gnashJoinRoom([{ kinJoinOf: 'a', kind: 'lumenLynx' }, { kinJoinOf: 'a', kind: 'kaiju' }], 'kin'));
  assert.ok(!gnashJoinRoom([{ kinJoinOf: 'q', kind: 'lumenLynx' }], 'questing'), 'one outrider'); assert.ok(!gnashJoinRoom([{ kinJoinOf: 'a', kind: 'gnashmane' }], 'kin'), 'one of it');
  assert.deepEqual(gnashJoinSpot('S', 'p', P, { x: 13, y: 10 }, () => true), gnashJoinSpot('S', 'p', P, { x: 13, y: 10 }, () => true));
  const s: any = freshSave(); noteGnashJoin(s, 'p1'); noteGnashJoin(s, 'p1'); assert.deepEqual(s.gnashmane.joined, ['p1']); assert.ok(gnashJoinedFight(s, 'p1'));
  for (let i = 0; i < 40; i++) noteGnashJoin(s, `p${i + 2}`); assert.equal(s.gnashmane.joined.length, GNASH_JOIN.keep);
});
test('the join in a game: it comes once to a fight it rolled for, roaring (telegraphed), tuned as the beast at hpShare with no hunt or bounty; it is kept across a reload; it slinks off when the fight is over', () => {
  // find a seed whose roll brings it into a Lumenlynx stand-in's fight
  let seed = null; for (let i = 0; i < 200 && !seed; i++) if (gnashJoinRoll(`GN-J${i}`, 'world-beast:lumenLynx:0', 'kin')) seed = `GN-J${i}`;
  const s: any = freshSave(); s.seed = seed; s.level = 20; const g: any = new Game(s, 0); g.rx = 30; g.ry = 4; g.loadArea('overworld', false); for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.kind = 'yardGrass'; t.elev = 0; } g.map.objects = [];
  const prey = createCombatant('sunTitan', 14, 12, true, []); Object.assign(prey, { id: 'world-beast:lumenLynx:0', worldBeast: 'lumenLynx', aggro: true, packAttacks: [] }); g.enemies = [prey]; g.player.x = 12; g.player.y = 12;
  let now = 1000; const tick = (sec) => { for (let t = 0; t < sec; t += 1 / 30) { now += 1000 / 30; g.player.hp = g.save.maxHp; prey.hp = prey.maxHp; g.update(1 / 30, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} }, now); } };
  tick(GNASH_JOIN.after + 1); const j = g.enemies.find((e) => e.kind === 'gnashmane');
  assert.ok(j, 'it came'); assert.ok(kinJoined(j) && j.kinJoinOf === prey.id && j.noRewards && !j.worldBeast); assert.ok(gnashJoinedFight(g.save, prey.id));
  const full = tuneGnashJoin(createCombatant('gnashmane', 0, 0, false, []), g.save, characterStats(g.save), 'x').maxHp; assert.ok(full > 0);
  const snap = g.exportSnapshot(now), back: any = new Game(deserializeSave(serializeSave(snap)), now); assert.ok(back.enemies.some((e) => e.kind === 'gnashmane' && e.kinJoinOf === prey.id), 'kept across a reload');
  tick(10); assert.equal(g.enemies.filter((e) => e.kind === 'gnashmane').length, 1, 'once a fight');
  prey.dead = true; prey.hp = 0; tick(GNASH_JOIN.linger + GNASH_JOIN.fade + 1.5); assert.ok(!g.enemies.some((e) => e.kind === 'gnashmane' && !e.dead), 'it slinks off when the fight is over');
  const r: any = { enemies: [] }; assert.equal(gnashRestore(r, [{ id: 'a', kind: 'gnashmane', kinJoinOf: 'p', ai: {} }, { id: 'b', kind: 'gnashmane', kinJoinOf: 'p', ai: {} }, { id: 'c', kind: 'gnashmane', kinJoinOf: 'p', ai: {} }], () => {}), GNASH_JOIN.maxKin, 'bounded');
  gnashJoinersTick({ enemies: [] }, 1 / 30);
});

// ------------------------------------------------------------------------------------------------ the Echo and the save
test('the Bristling Mane: when hurt, now and then (hashed, with a cooldown) quills burst into the nearest foes', () => {
  assert.equal(ECHOES.gnashmane.name, 'Bristling Mane'); assert.ok(!/Gnashmane/.test(ECHOES.gnashmane.text));
  let n = 0; for (let i = 1; i <= 1000; i++) if (gnashEchoRoll('E', i)) n++; assert.ok(Math.abs(n / 1000 - GNASH_ECHO.chance / 100) < .05);
  const hits = []; const game: any = { save: freshSave(), player: { x: 5, y: 5 }, enemies: Array.from({ length: 9 }, (_, i) => ({ id: i, x: 5 + i * .3, y: 5, hp: 10 })) };
  const worldG = { damage: (e, d) => hits.push([e.id, d]), arc() {} }; let fired = 0, now = 0;
  for (let i = 0; i < 30; i++) { now += 1000; fired += gnashEchoHurt(game, now, worldG, 20, { x: 5.5, y: 5.45 }) ? 1 : 0; }
  assert.ok(fired > 3); assert.ok(hits.length <= fired * GNASH_ECHO.maxFoes); assert.ok(hits.every(([, d]) => d === Math.round(20 * GNASH_ECHO.share)));
});
test('the save: save.gnashmane additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept, idempotent', () => {
  const f: any = freshSave(); assert.deepEqual({ ...f.gnashmane, fester: { ...f.gnashmane.fester } }, { v: 1, joined: [], echoes: 0, fester: { left: 0, stacks: 0, owed: 0 } });
  const m: any = migrateSave({ ...JSON.parse(JSON.stringify(f)), gnashmane: { joined: ['a', 3, 'a'], echoes: -2, fester: { left: 99, stacks: 9, owed: 'x' }, later: 'kept' } });
  assert.equal(m.version, 14); assert.deepEqual(m.gnashmane.joined, ['a']); assert.equal(m.gnashmane.echoes, 0); assert.equal(m.gnashmane.fester.left, GNASH_ROT.seconds); assert.equal(m.gnashmane.fester.stacks, GNASH_ROT.stacks); assert.equal(m.gnashmane.later, 'kept');
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(m))).gnashmane, m.gnashmane);
  const old = JSON.parse(JSON.stringify(f)); delete old.gnashmane; assert.deepEqual(migrateSave(old).gnashmane.joined, []); assert.deepEqual(ensureGnashState(null).joined, []);
});

// ------------------------------------------------------------------------------------------------ the views
const ctx2d = (calls) => new Proxy({}, { get: (_, k) => k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : (...a) => { calls.n++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) calls.bad++; }, set: () => true });
test('standard view: every pose, splayed, reared, weaving, jaws open, bristling, dead and fading; its ground (rocks, quills, every burst)', () => {
  const calls = { n: 0, bad: 0 }, ctx = ctx2d(calls);
  for (const pose of [...Object.keys(GNASH_POSES), null]) for (const facingX of [1, -1]) { const e = { id: 1, kind: 'gnashmane', x: 9, y: 9, scale: 1.75, facingX, hp: 5, maxHp: 9, gnashPose: pose, gnashSplay: pose?.startsWith('slither') ? 1 : 0, gnashRear: pose === 'slamRear' ? 1 : 0, gnashWeave: .6, gnashJaw: 1, gnashMane: 1, gnashMove: pose ? 0 : 1, gnashAir: pose === 'dart' ? .5 : 0 };
    assert.equal(drawGnashmane(ctx, e, 32, 1234), true); assert.equal(drawGnashmane(ctx, e, 32, 1234, 0, 0, { reduceMotion: true }), true); }
  drawGnashmane(ctx, { id: 2, kind: 'gnashmane', x: 3, y: 3, dead: true, fleeFade: .5 }, 32, 1000);
  const e: any = { id: 3, kind: 'gnashmane', x: 5, y: 5 }; gnashPools(e); for (const k of Object.keys(GNASH.caps)) Object.assign(e.gnashFx[k][0], { on: true, x: 6, y: 5, vx: 1, vy: 0, tx: 8, ty: 5, fx: 5, fy: 5, time: .8, t: .3, r: 1, total: .5, kind: 3 });
  for (let k = 0; k < 6; k++) { e.gnashFx.bursts[0].kind = k; assert.equal(drawGnashGround(ctx, e, 32, 1000), true); }
  assert.ok(calls.n > 500); assert.equal(calls.bad, 0);
});
test('Close View: within the beast allowance at every tier, skins finitely through every pose, reused frame; cards draw; eligible as a world beast', () => {
  assert.ok(GNASH_SKELETON.count <= BEAST_SLOT.maxBones);
  for (const tier of ['full', 'balanced', 'low']) { const m = gnashMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier], `${tier}: ${m.triangles}`); }
  assert.ok(gnashMesh('full').triangles > gnashMesh('balanced').triangles && gnashMesh('balanced').triangles > gnashMesh('low').triangles); assert.equal(gnashMesh('full'), gnashMesh('full'));
  assert.equal(CLOSE_VIEW_BEASTS.gnashmane.scale, GNASH_RIG.closeViewScale); assert.ok(closeViewBeastEligible({ kind: 'gnashmane', hp: 5, x: 1, y: 1 }));
  const tr = createGnashTrack(), e: any = { id: 1, kind: 'gnashmane', x: 5, y: 5, hp: 10, gnashHeading: { x: 1, y: 0 } }; let f0 = null, now = 1000;
  for (const pose of Object.keys(GNASH_POSES)) { Object.assign(e, { gnashPose: pose, gnashSplay: pose.startsWith('slither') ? 1 : 0, gnashRear: pose === 'slamRear' ? 1 : 0, gnashWeave: -.7, gnashJaw: 1, gnashMane: 1, gnashAir: pose === 'dart' ? .5 : 0 });
    for (let i = 0; i < 6; i++) { now += 33; e.x += .05; if (i === 3) e.hp--; const F = sampleGnash(tr, e, { now, x: e.x, y: e.y, z: 0, scale: 1.4, tier: 'full', target: { x: 9, y: 6 } }); for (const v of F.skin) assert.ok(Number.isFinite(v)); if (!f0) f0 = F; else assert.equal(F, f0); } }
  e.dead = true; let F = null; for (let i = 0; i < 200; i++) { now += 33; F = sampleGnash(tr, e, { now, x: e.x, y: e.y, z: 0, scale: 1.4, tier: 'low', dead: true }); if (!F) break; } assert.equal(F, null, 'the dead fade out');
  const q: any = { kind: 'gnashmane', x: 4, y: 4 }; gnashPools(q); Object.assign(q.gnashFx.quills[0], { on: true, x: 5, y: 4 }); Object.assign(q.gnashFx.rocks[0], { on: true, fx: 4, fy: 4, tx: 7, ty: 4, time: .8, t: .4, r: 1 });
  let cards = 0; drawGnashCloseFx([q], () => { cards++; }); assert.equal(cards, 3);
});

// ------------------------------------------------------------------------------------------------ a real hunt
test('a real hunt: claimed on a section, it fights; the kill pays once and gives the Bristling Mane; a reload mid-fight resumes no move and keeps its wounds', () => {
  const s: any = freshSave(); s.seed = 'GN-HUNT'; s.level = 30; s.perception.aperture = 1e6; const g: any = new Game(s, 0);
  for (const id of WORLD_BEAST_IDS) { s.worldBeasts[id].cooldown = 1e9; s.worldBeasts[id].active = null; } s.worldBeasts.gnashmane.cooldown = 0;
  let e = null; for (let ry = 4; ry < 40 && !e; ry++) { s.worldBeasts.gnashmane.active = { rx: 30, ry, tries: 0 }; g.rx = 30; g.ry = ry; g.loadArea('overworld', false); e = g.enemies.find((q) => q.kind === 'gnashmane'); if (g.map.settlement) e = null; }
  assert.ok(e && e.worldBeast === 'gnashmane' && e.maxHp > 0);
  for (const q of g.enemies) if (q !== e) { q.dead = true; q.hp = 0; q.rewarded = true; } g.player.x = e.x; g.player.y = e.y + 3; e.aggro = true;
  let now = 1000; for (let i = 0; i < 90; i++) { now += 1000 / 30; g.player.hp = g.save.maxHp; g.update(1 / 30, { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} }, now); }
  e.hp = Math.round(e.maxHp * .5); const snap = g.exportSnapshot(now), back: any = new Game(deserializeSave(serializeSave(snap)), now);
  const b = back.enemies.find((q) => q.kind === 'gnashmane'); assert.ok(b && b.hp < b.maxHp * .6, 'its wounds kept'); assert.equal(b.pack?.attack ?? null, null, 'no move resumes'); assert.equal(gnashLive(b, 'quills') + gnashLive(b, 'rocks'), 0);
  const was = s.currency || 0; e.hp = 0; g.defeatEnemy(e, now); assert.equal(s.worldBeasts.gnashmane.slain, 1); assert.ok((s.currency || 0) > was); assert.ok(s.echoes.owned.gnashmane, 'its Echo');
  const c2 = s.currency; g.defeatEnemy(e, now + 10); assert.equal(s.currency, c2, 'pays once');
});

// ------------------------------------------------------------------------------------------------ death sweeps its effects
test('death: every quill, rock and burst is swept on its dead frame (the rot on her stays: her status, not a field effect)', () => {
  const r = fire('gnashShake', { player: { x: 20, y: 22 }, seconds: .9 }); const e = r.e; assert.ok(gnashLive(e, 'quills') > 0, 'quills in flight');
  gnashPools(e).rocks[0].on = true; e.hp = 0; e.dead = true; run(r.w, .1);
  for (const k of Object.keys(GNASH.caps)) assert.equal(gnashLive(e, k), 0, k);
  const s: any = freshSave(); s.maxHp = 1000; festerBite(s); const rot = s.rot; assert.ok(rot > 0); assert.equal(s.rot, rot, 'her rot is hers');
});

// ------------------------------------------------------------------------------------------------ the look (2026-12-29): one creature, not parts
test('the look: the skull sits inside the mane in both views; the collar closes on the skull; the quills root inside the fur', async () => {
  const { GNASH_HEAD, GNASH_MANE, GNASH_FRAME } = await import('../src/gnashmane-render.ts');
  const { GNASH_MANE_3D, GNASH_SKULL } = await import('../src/close-view-beast-gnashmane.ts');
  // Standard View: the face locks reach behind the back of the cranium, so its back is covered by fur; the jaw's hinge is inside them
  const R = GNASH_MANE.face, back = Math.min(...GNASH_HEAD.skull.map((p) => p[0]));
  assert.ok(R.at[0] - R.r <= back + .1, 'the face locks cover the back of the skull'); assert.ok(Math.hypot(GNASH_HEAD.hinge[0] - R.at[0], GNASH_HEAD.hinge[1] - R.at[1]) < R.r, 'the jaw hinges inside the cheek fur');
  assert.equal(GNASH_MANE.ruff[0][0], 1, 'the ruff starts at the head'); assert.equal(GNASH_MANE.ruff.at(-1)[0], 1, 'and wraps under to the chin'); assert.ok(GNASH_MANE.ruff.some((p) => p[0] <= 0 && p[2] > 0), 'it drapes over the shoulder');
  assert.ok(GNASH_MANE.quillRoot < GNASH_MANE.inner, 'the quills root under the mid layer of fur');
  // Close View: the collar's front ring hugs the cranium (no gap, no lip), its back sits on the hide; the quills root inside the collar
  const Cf = GNASH_MANE_3D.collar.at(-1), headF = .7, sk = GNASH_SKULL.skull, f = Cf[0] - headF;
  let r = 0; for (let i = 1; i < sk.length; i++) if (sk[i][0] >= f) { const a = sk[i - 1], b = sk[i], k = (f - a[0]) / (b[0] - a[0]); r = a[2] + (b[2] - a[2]) * k; break; }
  assert.ok(Math.abs(Cf[2] - r) < .03, `the collar closes on the skull: ${Cf[2]} vs ${r.toFixed(3)}`);
  assert.ok(GNASH_MANE_3D.quills.depth < 1, 'quills root inside the collar'); assert.ok(GNASH_FRAME.head && GNASH_MANE_3D.rows.length >= 4);
});
test('the look: Standard View eases between poses (it never snaps mid-fight), steadies its head on the stride, and its mane trails; reduced motion stays finite', () => {
  const pts = []; let tx = 0;
  const ctx = new Proxy({}, { get: (_, k) => k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'translate' ? (x) => { tx = x; } : k === 'ellipse' ? (x, y) => { pts.push([x, y]); } : () => {}, set: () => true });
  const e: any = { id: 1, kind: 'gnashmane', x: 0, y: 0, scale: 1.755, facingX: 1, hp: 5, maxHp: 9, gnashPose: null };
  const eyeAt = (now) => { pts.length = 0; drawGnashmane(ctx, e, 32, now); return pts.at(-1); }; // the pupil is the last ellipse drawn
  const a = eyeAt(1000); e.gnashPose = 'bite'; const b = eyeAt(1033), c = eyeAt(1600), d = eyeAt(1633);
  assert.ok(Math.abs(b[0] - a[0]) > 0 && Math.abs(b[0] - a[0]) < Math.abs(c[0] - a[0]) * .7, 'one frame in, the head is on its way, not there');
  assert.ok(Math.abs(d[0] - c[0]) < .5, 'and it settles');
  const f: any = { ...e, id: 2, gnashPose: 'roar', gnashMane: 1, gnashJaw: 1 }; for (let i = 0; i < 30; i++) for (const p of [null, { reduceMotion: true }]) assert.equal(drawGnashmane(ctx, f, 32, 2000 + i * 33, 0, 0, p), true);
});
test('the look: Close View\'s mane trails the neck and settles; quills leave the mane high and fall to their flight height', () => {
  const tr: any = createGnashTrack(), e: any = { id: 1, kind: 'gnashmane', x: 5, y: 5, hp: 10, gnashHeading: { x: 1, y: 0 } }; let now = 1000, peak = 0, last = 0;
  const mi = GNASH_SKELETON.index.mane;
  for (let i = 0; i < 60; i++) { now += 33; e.gnashPose = i < 5 ? null : 'roar'; sampleGnash(tr, e, { now, x: 5, y: 5, z: 0, scale: 1.4, tier: 'full' }); last = Math.abs(Math.asin(-tr.pose.rot[mi * 9 + 2])); peak = Math.max(peak, last); }
  assert.ok(peak > .02, `the mane swings after the head: ${peak}`); assert.ok(last < peak * .2, 'and settles');
  const zs = []; const q: any = { kind: 'gnashmane', x: 4, y: 4 }; gnashPools(q); Object.assign(q.gnashFx.quills[0], { on: true, x: 5, y: 4, t: 0 });
  for (const t of [0, .1, .5]) { q.gnashFx.quills[0].t = t; drawGnashCloseFx([q], (x, y, z0, z1) => { zs.push((z0 + z1) / 2); }); }
  assert.ok(zs[0] > zs[1] && zs[1] > zs[2] && zs[2] === zs[2], `out of the mane and down: ${zs}`);
});
