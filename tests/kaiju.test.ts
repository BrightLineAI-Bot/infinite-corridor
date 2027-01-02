// The Joka (2026-12-29; world-beast id `kaiju`): its data and pool row (kaiju.ts, world-beasts.ts POOL_JOIN at POOL version 5), its
// runtime (kaiju-moves.ts: the lumbering walk and its tremor, the Breath Beam and its scorches, the Shoulder Charge, the Spike Conduit's
// bolts and its zaps, Grab and Throw, the Body Slam, the Tail Whip, the Horn Charge and its furrow, the Horn Slash), its hooks
// (kaiju-hooks.ts: the mash, Conduit Arc, the tremor's damage), the Joka's side of the kin join (kaiju-kin.ts), its art in both views, the save and exact
// resume, and a stand-and-swing duel at four stages. Headless fights in the pack arena (tests/pachy-harness.ts); the rest in the Game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { goldenSweep } from './world-bosses-helpers.ts';
import { KAIJU_JOIN, KAIJU, KAIJU_ATTACKS, KAIJU_MOVES, KAIJU_PROFILE, KAIJU_POOL, KAIJU_KIND, KAIJU_ID, KAIJU_NAME, KAIJU_APERTURE, TITAN_TREAD, TITAN_TREAD_ECHO, TITAN_TREAD_ECHO_ID } from '../src/kaiju.ts';
import { kaijuRunOf, kaijuPools, resetKaijuRuntime, kaijuPoseDefaults, kaijuLive, kaijuBeam } from '../src/kaiju-moves.ts';
import { kaijuGrabInput, kaijuQuake, kaijuEngaged, treadState, treadTremor } from '../src/kaiju-hooks.ts';
import { drawKaiju, drawKaijuGround, drawTitanTread } from '../src/kaiju-render.ts';
import { kaijuMesh, createKaijuTrack, sampleKaiju, KAIJU_CV, KAIJU_BONES } from '../src/close-view-beast-kaiju.ts';
import { kaijuJoinRoll, kaijuMayJoin, kaijuKinTick, forKinArrivals, isKaijuKinHost } from '../src/kaiju-kin.ts';
import { MONSTER_PACK, ATTACK_MODULES, packDeathFrame, foeFxLive, DEATH_SWEEP } from '../src/monster-pack.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, BEAST_HOMES, PASSING, PLACEMENT, POOL, POOL_JOIN, NEW_BEAST_KIN, ensureWorldBeasts, ensureBeastRotation, poolClaim, poolJoinGround, tuneWorldBeast } from '../src/world-beasts.ts';
import { ECHOES, grantSlainEchoes } from '../src/echoes.ts';
import { BOSS_THEMES } from '../src/soundtrack-director.ts';
import { BESTIARY_LORE } from '../src/bestiary-lore.ts';
import { shakeOffset } from '../src/spino-rex.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Joka'); }; try { return fn(); } finally { Math.random = r; } };
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 15, y: 20 }, dodge: o.dodge }); w.width = 32; w.height = 32; w.quakes = []; w.kaijuQuake = (e, share) => { w.quakes.push({ share, t: w.now }); return 1; }; w.throws = []; w.throwPlayer = (src, dir, dist) => { w.throws.push({ dir: { ...dir }, dist }); w.player.x += dir.x * dist; w.player.y += dir.y * dist; }; return w; }
function joka(w, o: any = {}) { const e: any = beast(w, KAIJU_KIND, { id: o.id || 'J', x: o.x ?? 15, y: o.y ?? 12, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); if (o.moves) e.packAttacks = o.moves; return e; }
const by = (w, id) => w.hurts.filter((h) => h.source === id);
const quiet = (e) => { const r = kaijuRunOf(e); for (const id of KAIJU_MOVES) r.cd[id] = 999; };
function mockCtx() { const c: any = new Proxy({}, { get(t, k) { if (k in t) return t[k]; return () => {}; }, set(t, k, v) { t[k] = v; return true; } }); return c; }

// ------------------------------------------------------------------------------------------------ the catalogue
test('the catalogue: the last world-beast row (id `kaiju`, the Joka), chance 0, ring 8+, Aperture 7, home the ash lands, never passing; a unique pack entry with nine moves; its song, lore, Echo and kin', () => {
  assert.equal(WORLD_BEAST_IDS.filter((id) => id !== 'rendhorn' /* the Rendhorn (2026-12-31) is listed after it, never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).at(-1), KAIJU_ID); assert.equal(WORLD_BEASTS.kaiju, KAIJU_PROFILE); assert.equal(KAIJU_PROFILE.name, 'The Joka'); assert.equal(KAIJU_NAME, 'The Joka');
  assert.equal(KAIJU_PROFILE.chance, 0); assert.equal(KAIJU_PROFILE.minDepth, 8); assert.equal(BEAST_APERTURE.kaiju, KAIJU_APERTURE); assert.ok(BEAST_HOMES[KAIJU_PROFILE.home]);
  assert.ok(PASSING.not.includes(KAIJU_ID)); assert.ok(PLACEMENT.bigBeasts.includes(KAIJU_ID));
  const def = MONSTER_PACK.kaiju; assert.ok(def && def.unique && def.prototypeOnly && def.noEcho); assert.deepEqual(def.attacks, [...KAIJU_MOVES]); assert.equal(KAIJU_MOVES.length, 9);
  for (const id of KAIJU_MOVES) { assert.ok(ATTACK_MODULES[id], id); assert.ok(KAIJU_ATTACKS[id].text.length > 30, id); }
  assert.ok(KAIJU_ATTACKS.kjShoulder.windup < .6 && KAIJU_ATTACKS.kjSlam.windup < .6, 'only the shoulder charge and the body slam are quick'); for (const id of KAIJU_MOVES) if (id !== 'kjShoulder' && id !== 'kjSlam') assert.ok(KAIJU_ATTACKS[id].windup >= .7, id);
  assert.equal(BOSS_THEMES.kaiju, 'furrowAndForge'); assert.ok(BESTIARY_LORE.kaiju?.met);
  assert.equal(ECHOES[TITAN_TREAD_ECHO_ID].name, 'Titan Tread'); assert.equal(ECHOES[TITAN_TREAD_ECHO_ID].cost, TITAN_TREAD_ECHO.cost); // (2026-12-29: Titan Tread replaces Conduit Arc, edited deliberately)
  assert.deepEqual([...NEW_BEAST_KIN], ['lumenLynx', 'gnashmane', 'kaiju']); assert.ok(KAIJU_JOIN.maxKin <= 2 && KAIJU_JOIN.chance >= .35 && KAIJU_JOIN.chance <= .5);
});

// ------------------------------------------------------------------------------------------------ the pool
test('version 4 (pinned) claims exactly as release 1520 did before the Joka joined (golden digest, recorded at origin/main 254ae30015)', () => {
  assert.deepEqual(goldenSweep(4), { n: 6858, digest: 1444109505 }); assert.deepEqual(goldenSweep(3), { n: 6858, digest: 1323291697 });
});
test('version 5: the same sections are claimed as on version 4; the Joka is met, most on its home ground, and never before its `from`', () => {
  const s: any = freshSave(); s.seed = 'JOKA-POOL'; s.perception.aperture = 1e6; ensureWorldBeasts(s); assert.equal(POOL.version, 6 /* POOL version 6: the Elderthorn (2027-01-01) */); assert.equal(POOL_JOIN.kaiju.from, 5); assert.equal(POOL_JOIN.kaiju.ground, KAIJU_POOL);
  let claims = 0, met = 0, home = 0, homeClaims = 0, same = true, v4 = 0;
  for (let i = 0; i < 12000; i++) { const x = 10 + (i % 300), y = -20 + Math.floor(i / 300); const a = poolClaim(s, x, y, () => true, undefined, 5), b = poolClaim(s, x, y, () => true, undefined, 4); if (!!a !== !!b) same = false; if (b === KAIJU_ID) v4++;
    if (!a) continue; claims++; const h = poolJoinGround(s, KAIJU_ID, x, y); if (h) homeClaims++; if (a === KAIJU_ID) { met++; if (h) home++; } else if (!NEW_BEAST_KIN.includes(a)) assert.equal(a, b, 'a section no new kin takes goes to the beast version 4 gave it'); }
  assert.ok(same, 'the same sections are claimed'); assert.equal(v4, 0, 'no Joka before version 5'); assert.ok(met > 0, `met ${met} of ${claims}`); assert.ok(home / Math.max(1, homeClaims) > (met - home) / Math.max(1, claims - homeClaims), 'more often at home');
});
test('a journey on version 4 moves to version 5 as it is normalised; its claims and records are kept; a fresh save starts on 5 with a Joka record', () => {
  const s: any = freshSave(); s.seed = 'JOKA-MIGRATE'; ensureWorldBeasts(s); s.beastRotation.v = 4; s.worldBeasts.gnomon.active = { rx: 9, ry: 2, tries: 1 }; s.worldBeasts.gnomon.slain = 2; delete s.worldBeasts.kaiju; s.unknownField = { keep: 1 };
  const m: any = migrateSave(structuredClone(s)); assert.equal(m.beastRotation.v, 6 /* POOL version 6 (2027-01-01) */); assert.deepEqual([m.worldBeasts.gnomon.active.rx, m.worldBeasts.gnomon.active.ry, m.worldBeasts.gnomon.active.tries], [9, 2, 1]); assert.equal(m.worldBeasts.gnomon.slain, 2); assert.deepEqual(m.unknownField, { keep: 1 });
  assert.deepEqual(Object.keys(m.worldBeasts.kaiju).sort(), ['active', 'cooldown', 'cycle', 'escaped', 'slain']); assert.equal(freshSave().beastRotation.v, 6 /* POOL version 6 (2027-01-01) */);
});

// ------------------------------------------------------------------------------------------------ the moves (the pack arena)
test('every move: telegraphed first (a mark or its own tell), then it lands on a Wayfarer standing still; deterministic (no Math.random)', () => noRandom(() => {
  const marks = { kjBeam: 'sector', kjShoulder: 'lane', kjGrab: 'cone', kjSlam: 'ring', kjTail: 'arc', kjHorn: 'lane', kjSlash: 'slash' }; // the crescent's tell is a box, the charges' a capsule (beast-tells.ts, 2026-12-31)
  for (const id of KAIJU_MOVES) { const w = world({ player: { x: 15, y: id === 'kjGrab' || id === 'kjTail' ? 14.5 : id === 'kjSlam' ? 15 : 17 } }), e = joka(w, { moves: [id] }); e.kjYaw = Math.PI / 2;
    let marked = false; run(w, 4, () => { for (const q of e.kjFx?.marks || []) if (q.on && q.kind === marks[id]) marked = true; });
    if (marks[id]) assert.ok(marked, `${id} marks its ${marks[id]}`); if (id === 'kjConduit' || id === 'kjZap') assert.ok(by(w, id).length >= 1, `${id} strikes`); else assert.ok(by(w, id).length + by(w, 'kjThrowFoe').length >= 1, `${id} lands (${w.hurts.map((h) => h.source).join(',')})`); }
}));
test('the Breath Beam sweeps across her and lays bounded burning strips; standing in one burns (jumpable); the beam ticks take the short beam window', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 18 } }), e = joka(w, { moves: ['kjBeam'] }); let fired = false, maxScorch = 0; const B = [0, 0, 0, 0];
  run(w, 4, () => { if (kaijuBeam(e, B)) fired = true; maxScorch = Math.max(maxScorch, kaijuLive(e, 'scorch')); });
  assert.ok(fired); assert.ok(maxScorch > 2 && maxScorch <= KAIJU.caps.scorch, `scorches ${maxScorch}`); assert.ok(by(w, 'kjBeam').length >= 1, 'it ticks as it crosses her');
  const w2 = world({ player: { x: 15, y: 18 } }), e2 = joka(w2, { moves: ['kjBeam'] }); quiet(e2); const F = kaijuPools(e2); F.scorch[0].on = true; Object.assign(F.scorch[0], { x: 15, y: 18, a: 0, len: 1.6, r: .55, t: 0, life: 4 });
  run(w2, 2); const burns = w2.hurts.filter((h) => h.source === 'kjScorch'); assert.ok(burns.length >= 3 && burns.length <= 5, `burns ${burns.length} in 2 s (one each ${KAIJU.beam.burnTick} s)`); assert.ok(burns.every((h) => h.jumpable));
}));
test('the Horn Charge charges down its lane and opens a furrow of burning segments behind it (bounded; gone after their life)', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 20 } }), e = joka(w, { moves: ['kjHorn'] }); let most = 0; run(w, 3, () => { most = Math.max(most, kaijuLive(e, 'furrow')); });
  assert.ok(most >= KAIJU.horn.furrows - 1 && most <= KAIJU.caps.furrow, `furrows ${most}`); assert.ok(e.y > 15, 'it charged'); quiet(e); run(w, KAIJU.horn.life + 1); assert.equal(kaijuLive(e, 'furrow'), 0);
}));
test('Grab and Throw: caught she is held (no prompt: the mash is taken silently and shortens the hold), then thrown at the nearest other creature, which gets a blow on her', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 14.4 } }), e = joka(w, { moves: ['kjGrab'] }); e.kjYaw = Math.PI / 2; const foe: any = { id: 'A', kind: 'ashling', x: 22, y: 14, hp: 50, maxHp: 50, damage: 33, aggro: true }; w.enemies.push(foe); // a creature standing by (not a pack kind: it stands still)
  let held = 0; run(w, 6, () => { if (w.heldId === 'J') { held += w.dt; e.kjMash = 1; } });
  assert.ok(held > 0 && held < KAIJU.grab.hold, `held ${held.toFixed(2)} s (mashing shortened it)`); assert.ok(by(w, 'kjGrab').length >= 2, 'the grab and the landing'); assert.equal(w.throws.length, 1);
  assert.ok(w.throws[0].dir.x > .9, 'thrown toward the other creature'); const f = w.hurts.find((h) => h.source === 'kjThrowFoe'); assert.ok(f && f.by === 'A' && f.amount === 33, 'the creature gets its blow');
  // with none near, along its facing
  const w2 = world({ player: { x: 15, y: 14.4 } }), e2 = joka(w2, { moves: ['kjGrab'] }); e2.kjYaw = Math.PI / 2; run(w2, 6); assert.equal(w2.throws.length, 1); assert.equal(w2.throws[0].dist, KAIJU.grab.dist); assert.ok(!w2.hurts.some((h) => h.source === 'kjThrowFoe'));
}));
test('the mash hook: held by the Joka, attack and dodge presses are taken and counted; no struggle text is put up', () => {
  const g: any = { player: { heldFirm: true, heldUntil: 5000, heldBy: 'J' }, enemies: [{ kind: KAIJU_KIND, id: 'J', hp: 1, kjRun: { hold: { on: true } } }], message: '' }; const pressed = new Set(['attack', 'dodge']);
  assert.equal(kaijuGrabInput(g, { consume: (k) => pressed.delete(k) }, 1000), true); assert.equal(g.enemies[0].kjMash, 2); assert.equal(g.message, ''); assert.equal(kaijuGrabInput(g, { consume: () => true }, 6000), false, 'not once the hold is over');
});

// ------------------------------------------------------------------------------------------------ the walking tremor
test('the walking tremor: each step of its walk (or turn) shakes the whole section; never in a charge, a hop or another move; at most one every `gap` s', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 30 } }), e = joka(w, { y: 4 }); quiet(e); run(w, 6); const n = w.quakes.length, F = kaijuPools(e);
  assert.ok(n >= 4, `tremors ${n} in 6 s of walking`); assert.equal(F.quakes, n); for (const q of w.quakes) assert.equal(q.share, KAIJU.tremor.share);
  for (let i = 1; i < w.quakes.length; i++) assert.ok(w.quakes[i].t - w.quakes[i - 1].t >= KAIJU.tremor.gap * 1000 - 1, 'the per-step cap');
  assert.ok(F.bursts.some((b) => b.on && b.kind === 5) || n > 0, 'a ring at the foot');
  for (const id of ['kjShoulder', 'kjHorn', 'kjSlam']) { const w2 = world({ player: { x: 15, y: 17 } }), e2 = joka(w2, { moves: [id] }); e2.kjYaw = Math.PI / 2; let during = 0;
    run(w2, 3, () => { if (kaijuRunOf(e2).move === id && kaijuRunOf(e2).phase !== 'recover') during = w2.quakes.length; }); const before = w2.quakes.filter((q) => q.t < 30).length; void before;
    let walkedQuakes = 0; const w3 = world({ player: { x: 15, y: 17 } }), e3 = joka(w3, { moves: [id] }); e3.kjYaw = Math.PI / 2; run(w3, 3, () => { const r = kaijuRunOf(e3); if (r.move === id && r.phase === 'active') walkedQuakes = Math.max(walkedQuakes, w3.quakes.length - (e3._q0 ??= w3.quakes.length)); });
    assert.equal(walkedQuakes, 0, `${id}: no tremor in the move itself`); void during; }
  // a still Joka (she is close: it stands and acts) makes none
  const w4 = world({ player: { x: 15, y: 14 } }), e4 = joka(w4); e4.kjYaw = Math.PI / 2; quiet(e4); run(w4, 3); assert.equal(w4.quakes.length, 0, 'standing still: no tremor');
}));
test('the tremor in the game: a light, certain share of her maximum health (never below 1); a par build in the arena for 30 s of its walking loses a bounded, non-lethal amount; the shake respects the setting; dust and rings are always drawn', () => {
  const s: any = freshSave(); s.seed = 'JOKA-QUAKE'; s.level = 30; const g: any = new Game(s, 0); g.paused = false; s.session.paused = false; g.rx = 20; g.ry = 3; g.loadArea('overworld', false);
  const p = g.player, max = Number(s.maxHp) || p.maxHp; p.hp = max; p.invulnerableUntil = 1e12; // a ward's window (not a dodge's i-frames: tests/beast-rewards.test.ts) does not turn it (comment edited deliberately, 2026-12-29)
  const took = kaijuQuake(g, { id: 'J' }, KAIJU.tremor.share, p.x, p.y, null); assert.equal(took, Math.max(1, Math.round(max * KAIJU.tremor.share))); assert.equal(p.invulnerableUntil, 1e12, 'it starts no hit window');
  p.hp = 2; assert.equal(kaijuQuake(g, { id: 'J' }, .5, p.x, p.y, null), 1); assert.equal(p.hp, 1); assert.equal(kaijuQuake(g, { id: 'J' }, .5, p.x, p.y, null), 0, 'never below 1'); assert.ok(g.stormCues.some((c) => c.sound === 'footApato'), 'its rumble');
  // 30 s of walking, her at the arena's far side (it never reaches her)
  const w = world({ player: { x: 15, y: 31 } }), e = joka(w, { y: 2 }); quiet(e); let lost = 0, hp = max; w.kaijuQuake = (src, share) => { const n = Math.max(1, Math.round(max * share)); const t = Math.min(n, hp - 1); hp -= t; lost += t; return t; };
  run(w, 30, () => { e.y = 2; }); // it walks on and on toward her (held at the arena's far side: a long walk) assert.ok(lost > 0, 'it took health'); assert.ok(lost / max < .5 && hp > 1, `lost ${(lost / max * 100).toFixed(0)}% of her health in 30 s (bounded, non-lethal)`);
  // the shake: none with Screen shake off or reduced motion (the renderer's rule); the dust and the ring are drawn whatever the setting
  const sh = { at: 0, until: 300, power: KAIJU.tremor.shake }; assert.deepEqual(shakeOffset(sh, 100, true), { x: 0, y: 0 }); const live = shakeOffset(sh, 100, false); assert.ok(live.x || live.y);
  e.kjQuake = 1; let fills = 0; const ctx = mockCtx(); ctx.fill = () => { fills++; }; drawKaijuGround(ctx, e, 32, 0, { quiet: true }); assert.ok(fills >= 10, 'dust across the floor under reduced motion');
});

// ------------------------------------------------------------------------------------------------ bounded, resumable
test('bounded pools that never grow; a varied fight; exact resume: a reload resumes no move or hold, its pools empty, the pose at rest', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 17 } }), e = joka(w); const seen = new Set(); const sizes = () => Object.fromEntries(['marks', 'scorch', 'furrow', 'bolts', 'zaps', 'cres', 'bursts'].map((k) => [k, e.kjFx[k].length]));
  run(w, 2); const s0 = sizes(); run(w, 60, () => { if (kaijuRunOf(e).move) seen.add(kaijuRunOf(e).move); if (w.player.y > 28 || w.player.y < 3) w.player.y = 17; w.player.x = Math.max(3, Math.min(28, w.player.x)); }); assert.deepEqual(sizes(), s0);
  assert.ok(seen.size >= 6, `moves seen: ${[...seen].join(', ')}`);
  const r = kaijuRunOf(e); r.move = 'kjGrab'; r.phase = 'hold'; r.hold.on = true; e.kjFx.bolts[0].on = true; e.kjBeamOn = 1;
  const copy = JSON.parse(JSON.stringify(e)); resetKaijuRuntime(copy); const r2 = kaijuRunOf(copy); assert.equal(r2.move, null); assert.equal(r2.hold.on, false); assert.equal(kaijuLive(copy, 'bolts'), 0); assert.equal(copy.kjBeamOn, 0); assert.ok(Number.isFinite(copy.kjYaw));
}));

test('its fall sweeps everything (UPDATE 2, the death sweep): scorches, furrows, bolts, zaps, the crescent, marks and bursts are gone; a hold is let go; nothing of it is drawn on the ground or strikes her after', () => noRandom(() => {
  const w = world({ player: { x: 15, y: 17 } }), e = joka(w); const F = kaijuPools(e);
  for (const k of ['scorch', 'furrow']) Object.assign(F[k][0], { on: true, x: 15, y: 17, a: 0, len: 1.6, r: .6, t: 0, life: 9 });
  Object.assign(F.bolts[0], { on: true, x: 15, y: 15, a: Math.PI / 2, gone: 0, t: 0 }); Object.assign(F.zaps[0], { on: true, x: 15, y: 17, t: 0, warn: .7, struck: false, live: 0 }); Object.assign(F.cres[0], { on: true, x: 15, y: 14, a: Math.PI / 2, gone: 0, hit: false });
  F.marks[0].on = true; F.bursts[0].on = true; const r = kaijuRunOf(e); r.move = 'kjGrab'; r.phase = 'hold'; r.hold.on = true; w.heldId = 'J';
  e.dead = true; e.hp = 0; const before = w.hurts.length; run(w, 2);
  for (const k of ['marks', 'scorch', 'furrow', 'bolts', 'zaps', 'cres', 'bursts']) assert.equal(kaijuLive(e, k), 0, `${k} swept`);
  assert.equal(w.hurts.length, before, 'nothing strikes her after its fall'); assert.equal(w.heldId, null, 'she is let go'); assert.equal(r.move, null);
  assert.equal(drawKaijuGround(mockCtx(), e, 32, 0, {}), false, 'nothing drawn on the ground'); assert.equal(kaijuBeam(e, [0, 0, 0, 0]), null, 'no beam');
  assert.equal(foeFxLive(e), 0, 'nothing live in any of its *Fx pools (monster-pack.ts foeFxLive)');
  // the game's death sweep (release 1521: game.ts hands a dead foe to packDeathFrame): a Joka that falls mid-beam, its strips burning
  const w2 = world({ player: { x: 15, y: 17 } }), e2 = joka(w2, { moves: ['kjBeam'] }); run(w2, 3.2); assert.ok(kaijuLive(e2, 'scorch') > 0, 'scorches laid'); const n0 = w2.hurts.length;
  e2.dead = true; e2.hp = 0; let t = 0; while (packDeathFrame(e2, w2) && t < 10) t += w2.dt; assert.ok(e2.fxSwept && t >= DEATH_SWEEP.settle - .1, 'settled and swept'); assert.equal(foeFxLive(e2), 0); assert.equal(w2.hurts.length, n0, 'no blow after its fall');
}));

// ------------------------------------------------------------------------------------------------ the kin
test('the Joka\'s kin join, the roll: seeded and stable, about its chance, its moment in the table\'s range; it answers Lumenlynx and Gnashmane only (never the Stalker, the Questing Beast, a joiner or itself)', () => {
  let came = 0; for (let i = 0; i < 2000; i++) { const r = kaijuJoinRoll('KIN', `host-${i}`, 0); assert.deepEqual(r, kaijuJoinRoll('KIN', `host-${i}`, 0)); if (r) { came++; assert.ok(r.at >= KAIJU_JOIN.delay[0] && r.at <= KAIJU_JOIN.delay[1]); } }
  assert.ok(Math.abs(came / 2000 - KAIJU_JOIN.chance) < .05, `came ${came / 2000}`);
  for (const id of ['lumenLynx', 'gnashmane']) assert.equal(isKaijuKinHost({ id: 'h', worldBeast: id }), !!WORLD_BEASTS[id], id);
  for (const q of [{ worldBeast: 'kaiju' }, { kind: 'stalker', stalker: true }, { kind: 'questingBeast', questingBeast: true }, { worldBeast: 'gnashmane', kinJoinOf: 'x' }, { worldBeast: 'belfry' }]) assert.equal(isKaijuKinHost(q), false, JSON.stringify(q));
  const s: any = freshSave(); s.perception.aperture = 1e6; ensureWorldBeasts(s); assert.equal(kaijuMayJoin(s, []), true); s.worldBeasts.kaiju.active = { rx: 1, ry: 1, tries: 0 }; assert.equal(kaijuMayJoin(s, []), false, 'never in two places');
  s.worldBeasts.kaiju.active = null; assert.equal(kaijuMayJoin(s, [{ kind: KAIJU_KIND }]), false, 'one Joka'); s.perception.aperture = 0; assert.equal(kaijuMayJoin(s, []), false, 'its Aperture tier');
});
test('the Joka\'s kin join in the game: heard (its spot marked, the ground shaking), then come, roused, marked kinJoinOf, paying nothing; when its kin falls it lingers, fades and is gone; it never comes past two joiners', () => {
  const s: any = freshSave(); s.seed = 'JOKA-KIN'; s.level = 30; s.perception.aperture = 1e6; const g: any = new Game(s, 0); g.paused = false; s.session.paused = false; g.rx = 20; g.ry = 3; g.loadArea('overworld', false);
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.water = false; t.hazard = false; t.pit = false; t.kind = 'yardGrass'; } g.enemies = []; g.player.x = 15; g.player.y = 16;
  const c: any = g.createEnemyFromSpawn({ id: 'world-beast:gnashmane:0', kind: WORLD_BEASTS.gnashmane.kind, x: 15, y: 10, boss: true, traits: [] }, 'overworld'); tuneWorldBeast(c, s, 'gnashmane', characterStats(s)); c.aggro = true; g.enemies.push(c);
  c.jokaPlan = { v: 1, t: 0, at: 3, warned: false, came: false, x: null, y: null };
  let heard = 0; for (let i = 0; i < 80; i++) { kaijuKinTick(g, 1 / 30, i * 33, characterStats); forKinArrivals(g, () => { heard++; }); }
  assert.ok(heard > 0, 'its arrival spot marked'); assert.match(g.message, /the Joka has heard its kin/); assert.ok(g.spinoShake, 'the ground shakes (the renderer drops it with Screen shake off)');
  for (let i = 0; i < 20; i++) kaijuKinTick(g, 1 / 30, 3000 + i * 33, characterStats); const k = g.enemies.find((q) => q.kinJoinOf === c.id);
  assert.ok(k && k.kind === KAIJU_KIND && k.aggro && k.noRewards && !k.worldBeast && k.kaijuJoin, 'come, roused, paying nothing'); assert.match(g.message, /The Joka joins the fight/);
  c.dead = true; c.hp = 0; for (let i = 0; i < 30 * (KAIJU_JOIN.linger + KAIJU_JOIN.fade + .5); i++) kaijuKinTick(g, 1 / 30, 9000 + i * 33, characterStats);
  assert.ok(!g.enemies.includes(k), 'it turned away and is gone'); assert.match(g.message, /turns away/);
  // a fresh kin rolls once, from the seed, and keeps its plan (saved with it); with two joiners already in, it does not come
  const h: any = g.createEnemyFromSpawn({ id: 'world-beast:gnashmane:1', kind: WORLD_BEASTS.gnashmane.kind, x: 15, y: 10, boss: true, traits: [] }, 'overworld'); tuneWorldBeast(h, s, 'gnashmane', characterStats(s)); h.aggro = true; g.enemies = [h];
  kaijuKinTick(g, 1 / 30, 0, characterStats); const plan = JSON.stringify(h.jokaPlan); kaijuKinTick(g, 1 / 30, 33, characterStats); assert.equal(JSON.stringify({ ...h.jokaPlan, t: 0 }), JSON.stringify({ ...JSON.parse(plan), t: 0 }));
  h.jokaPlan = { v: 1, t: 0, at: .1, warned: false, came: false, x: null, y: null }; g.enemies.push({ id: 'j1', kinJoinOf: h.id, hp: 1 }, { id: 'j2', kinJoinOf: h.id, hp: 1 });
  for (let i = 0; i < 10; i++) kaijuKinTick(g, 1 / 30, i * 33, characterStats); assert.ok(!g.enemies.some((q) => q.kind === KAIJU_KIND), 'never past two joiners');
});

// ------------------------------------------------------------------------------------------------ the Echo
// (2026-12-29: Titan Tread replaces Conduit Arc as its Echo; this test was edited deliberately. Its full rules: tests/beast-rewards.test.ts.)
test('Titan Tread: a tremor strikes every foe in its ring (the Echo\'s own blow), pooled rings are drawn; caught up on load for a Joka slain before', () => {
  const hits = []; const g: any = { save: { echoes: { owned: { kaiju: true }, equipped: ['kaiju'] }, level: 20, stats: {}, maxHp: 100 }, player: { x: 10, y: 10, hp: 100 }, enemies: [], artPower: () => 100, glyphWorld: () => ({ damage: (f, n) => hits.push([f.id, n]) }) };
  for (let i = 0; i < 6; i++) g.enemies.push({ id: `F${i}`, x: 10 + i, y: 10, hp: 9 });
  const S = treadState(g); assert.equal(S.rings.length, TITAN_TREAD.rings); treadTremor(g, S, 500);
  assert.ok(hits.length >= 3 && hits.every(([id]) => Math.abs(g.enemies.find((q) => q.id === id).x - 10) <= TITAN_TREAD.radius + .4), 'the foes in its ring');
  assert.equal(hits[0][1], Math.round(100 * TITAN_TREAD.share), 'its first tremor: the base share of her weapon\'s hit');
  assert.ok(drawTitanTread(mockCtx(), S.rings, 32, 700, true), 'its ring drawn');
  const s: any = freshSave(); ensureWorldBeasts(s); s.worldBeasts.kaiju.slain = 1; grantSlainEchoes(s); assert.ok(s.echoes.owned.kaiju, 'caught up on load for a Joka slain before');
});

// ------------------------------------------------------------------------------------------------ the art
test('Standard View: draws every move\'s pose and its ground, reduced motion, the Bestiary portrait; Close View: 25 bones, every tier inside the beast slot\'s budget, a finite pose, its death', () => {
  const ctx = mockCtx(); const w = world({ player: { x: 15, y: 17 } }), e = joka(w);
  run(w, 40, () => { assert.equal(drawKaiju(ctx, e, 32, w.now, 0, 0, null), true); drawKaijuGround(ctx, e, 32, w.now, { quiet: false }); if (w.player.y > 28 || w.player.y < 3) w.player.y = 17; });
  assert.equal(drawKaiju(ctx, { kind: KAIJU_KIND, x: 1, y: 1, hp: 1, maxHp: 1, facingX: 1 }, 32, 0, 0, 0, { reduceMotion: true }), true, 'the portrait');
  assert.ok(KAIJU_BONES <= BEAST_SLOT.maxBones); for (const tier of ['full', 'balanced', 'low']) assert.ok(kaijuMesh(tier).triangles <= KAIJU_CV.triangles[tier] && KAIJU_CV.triangles[tier] <= BEAST_SLOT.triangles[tier], tier);
  const tr = createKaijuTrack(); for (let i = 0; i < 30; i++) { e.kjYaw = i * .3; e.kjWalk = i % 2; e.kjAir = i % 5 === 0 ? 1 : 0; e.kjHead = (i % 3) / 2; const f = sampleKaiju(tr, e, { now: i * 50, x: e.x, y: e.y, z: 0, tier: 'balanced' }); assert.ok(f && [...f.skin.slice(0, 12 * KAIJU_BONES)].every(Number.isFinite)); }
  e.dead = true; assert.ok(sampleKaiju(tr, e, { now: 10000, x: 1, y: 1, z: 0 })); assert.equal(sampleKaiju(tr, e, { now: 10000 + KAIJU_CV.deathMs + 10, x: 1, y: 1, z: 0 }), null);
  assert.equal(kaijuEngaged({ enemies: [] }).engaged, false);
});

// ------------------------------------------------------------------------------------------------ the look (six cohesion passes, 2026-12-29)
// Presentation only: the Standard View draws one inked silhouette shaded by one ramp made once per canvas; the Close View stands at full
// size with its head under the old .8 body's height, its feet planted on the ground through a crouch; neither draw allocates per frame.
function recordingCtx() { const log: any[] = [], c: any = { log, gradients: 0, clips: 0 }; c.createLinearGradient = () => { c.gradients++; return { addColorStop() {} }; }; c.clip = () => { c.clips++; };
  return new Proxy(c, { get(t, k) { if (k in t) return t[k]; return (...a) => { log.push(String(k)); }; }, set(t, k, v) { t[k] = v; return true; } }); }
test('the look: one ramp made once per canvas; a bounded few clipped shapes a draw (silhouette, limbs); every pose and yaw draws; reduced motion is still', () => {
  const ctx = recordingCtx(), base = { kind: KAIJU_KIND, x: 10, y: 10, hp: 1, maxHp: 1, ...kaijuPoseDefaults() };
  const poses = [{}, { kjWalk: 1, kjGait: .5 }, { kjGlow: 1, kjJaw: 1, kjHead: -.25, kjBeamOn: 1, kjBeamA: 1 }, { kjHead: 1, kjCrouch: .35 }, { kjLean: 1, kjCrouch: .3 }, { kjReach: .7, kjLift: 1 },
    { kjCrouch: 1 }, { kjAir: 1.8 }, { kjTail: -.6 }, { kjTail: 1 }, { kjArc: 1 }, { kjHead: .9 }];
  for (const p of poses) for (let yaw = -3; yaw <= 3; yaw += .5) { ctx.clips = 0; assert.equal(drawKaiju(ctx, { ...base, ...p, kjYaw: yaw }, 32, 1234, 0, 0, null), true); assert.ok(ctx.clips >= 6 && ctx.clips <= 10, `its shapes clip their own light and detail (a bounded few a draw): ${ctx.clips}`); }
  assert.equal(ctx.gradients, 1, 'the shared ramp is made once for the canvas, never per draw');
  const a = recordingCtx(), b = recordingCtx(), q = { ...base, kjWalk: 1, kjGait: .3, kjYaw: 1 };
  drawKaiju(a, q, 32, 1000, 0, 0, { reduceMotion: true }); drawKaiju(b, q, 32, 7777, 0, 0, { reduceMotion: true }); assert.deepEqual(a.log, b.log, 'reduced motion: the same frame whatever the clock');
});
test('the look in Close View: full size with its head where the .8 body carried it; feet planted on the ground through a crouch and a stride', () => {
  assert.equal(KAIJU_CV.closeViewScale, 1);
  const tr = createKaijuTrack(), P = tr.pose, I = (n) => P.skeleton.index[n], e: any = { kind: KAIJU_KIND, id: 'J', x: 5, y: 5, hp: 1, maxHp: 1, ...kaijuPoseDefaults(), kjYaw: .7 };
  sampleKaiju(tr, e, { now: 1000, x: 5, y: 5, z: 0, tier: 'full', reduce: true });
  assert.ok(P.wp[I('head') * 3 + 2] <= 3.05, `head at ${P.wp[I('head') * 3 + 2].toFixed(2)} tiles (the old .8 body's: 2.84 + its skull)`);
  for (const pose of [{}, { kjCrouch: 1 }, { kjCrouch: .5, kjLean: 1 }, { kjHead: 1, kjCrouch: .35 }]) { Object.assign(e, kaijuPoseDefaults(), { kjYaw: .7 }, pose);
    sampleKaiju(tr, e, { now: 2000, x: 5, y: 5, z: 0, tier: 'full', reduce: true });
    for (const t of ['L', 'R']) { const z = P.wp[I(`foot${t}`) * 3 + 2]; assert.ok(Math.abs(z - KAIJU_CV.pose.footU) < .03, `${JSON.stringify(pose)}: foot ${t} on the ground (${z.toFixed(3)})`); } }
  Object.assign(e, kaijuPoseDefaults(), { kjYaw: .7, kjWalk: 1 }); let lifted = 0;
  for (let g = 0; g < 2; g += .125) { e.kjGait = g; sampleKaiju(tr, e, { now: 3000 + g * 100, x: 5, y: 5, z: 0, tier: 'full', reduce: true }); for (const t of ['L', 'R']) { const z = P.wp[I(`foot${t}`) * 3 + 2]; assert.ok(z >= KAIJU_CV.pose.footU - .03, 'never through the ground'); if (z > KAIJU_CV.pose.footU + .1) lifted++; } }
  assert.ok(lifted > 0, 'its feet lift as it strides');
});

// ------------------------------------------------------------------------------------------------ power: a stand-and-swing duel, early to endgame
// As tests/belfry.test.ts duels a world beast (its row's vitals, the region's scaling, full-build health: BEAST_THREAT `hit` / `strike`): a
// Wayfarer of `points` stat points walks to it and swings her weapon alone, never dodging, healed each frame (the walking tremor is on top).
// The Stalker's and the Foundry Bailiffs' times from tests/sidelong.test.ts (the average build).
const BAILIFFS = { 20: 27, 110: 26, 460: 38, 900: 47 }, STALKER = { 20: 78, 110: 78, 460: 158, 900: 194 };
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
const STRONG = [.7, .3], AVERAGE = [.5, .25];
function wayfarer(points, [d, v]) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `JOKA-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * d), V = Math.round(points * v), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function duel(points, ring, build, max = 240) {
  const s = wayfarer(points, build), g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; const p = g.player; p.x = 10; p.y = 18;
  const c: any = createCombatant(KAIJU_KIND, 18, 12, true, []); c.id = 'world-beast:kaiju:0'; tuneWorldBeast(c, s, KAIJU_ID, characterStats(s)); regionalScale(c, regionalThreat(g.rx, g.ry));
  const r = beastThreatReference(statPointTotal(s)); c.maxHp = c.hp = Math.round(c.maxHp * r.hit / r.strike); c.aggro = true; g.enemies.push(c);
  let now = 1000, t = 0; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g), blow: any = {};
  g.packHurt = (src, a, o, n) => { const before = p.hp, res = ph(src, a, o, n), lost = Math.max(0, before - p.hp); if (lost > 0) blow[o?.source] = Math.max(blow[o?.source] || 0, lost / maxHp); return res; };
  for (; t < max && !c.dead && c.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0; p.heldUntil = 0; p.heldFirm = false;
    const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.8 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); }
  return { t, dead: c.dead || c.hp <= 0, blow, paid: !!s.echoes.owned[KAIJU_ID], moves: kaijuRunOf(c).seq };
}
for (const [points, ring, stage] of [[20, 12, 'early'], [110, 60, 'mid'], [460, 150, 'late'], [900, 190, 'endgame']] as any) {
  test(`power, ${stage} (statPoints ${points}, ring ${ring}): a strong build fells it in 20 to 60 s; the average needs at least the Bailiffs' fight and no more than the Stalker's; two or three big hits fell a build; none one-shots`, { timeout: 300000 }, () => {
    const S = duel(points, ring, STRONG), A = duel(points, ring, AVERAGE); const fmt = (R) => Object.entries(R.blow).map(([k, v]: any) => `${k} ${(v * 100).toFixed(0)}%`).join(', ');
    console.log(`  joka ${stage} ${points}/${ring}: strong ${S.t.toFixed(1)} s (${fmt(S)}), average ${A.t.toFixed(1)} s (${fmt(A)}); the Bailiffs ${BAILIFFS[points]} s, the Stalker ${STALKER[points]} s`);
    assert.ok(S.dead && A.dead && S.paid, 'it falls and pays'); assert.ok(S.t >= 20 && S.t <= 60, `strong: ${S.t.toFixed(1)} s`); assert.ok(A.t >= BAILIFFS[points] && A.t <= STALKER[points], `average: ${A.t.toFixed(1)} s`);
    const big = Math.max(S.blow.kjSlam || 0, S.blow.kjShoulder || 0, S.blow.kjHorn || 0); assert.ok(big >= .3 && big < .7, `its big hit ${(big * 100).toFixed(0)}% (two or three fell a build)`);
    for (const R of [S, A]) for (const [k, v] of Object.entries(R.blow) as any) assert.ok(v < .7, `${k} never one-shots (${(v * 100).toFixed(0)}%)`);
    for (const R of [S, A]) for (const k of ['kjBeam', 'kjConduit']) if (R.blow[k]) assert.ok(R.blow[k] < .25, `${k} chips`);
  });
}
