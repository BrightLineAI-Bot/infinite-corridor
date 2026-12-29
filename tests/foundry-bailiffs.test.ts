// The Foundry Bailiffs (Tim, 2026-12-12): three robot bruisers that always come together (bruisers.ts), their squad (bruiser-squad.ts),
// runtime (bruiser-moves.ts), hooks (bruiser-hooks.ts), Echo (bruiser-echo.ts) and art in both views (bruiser-rig.ts, bruiser-render.ts,
// close-view-beast-bruiser.ts). Headless fights in the pack arena (tests/pachy-harness.ts); power, relay damage and resume in the Game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { BRUISER, BRUISERS, BRUISER_ATTACKS, BRUISER_MOVES, BRUISER_KINDS, BRUISER_POWER, BRUISER_SPAWN, BRUISER_SAVE, CLOSED_CIRCUIT, CIRCUIT_ECHO_ID, TURRET_KIND, TRIO_NAME,
  bruiserSpawns, ensureBruiserState, noteBruiserSlain, bruiserSlainBefore, trioFallen, tuneBruiser, isBruiser } from '../src/bruisers.ts';
import { SQUAD, boardOf, squadAllows, grenadeSpot, allyInLine, roleOf } from '../src/bruiser-squad.ts';
import { BRU_CAPS, TURRET_CAPS, bruPools, bruLive, resetBruiserRuntime, grabTick, bruPoseDefaults, relayEnd } from '../src/bruiser-moves.ts';
import { bruiserGrabInput, bruiserSlain, bruiserRestore, bruiserHeldLift } from '../src/bruiser-hooks.ts';
import { circuitHit, circuitState } from '../src/bruiser-echo.ts';
import { bruiserJoints, BRU_LINKS, BRU_POSE_NAMES, BRU_J, BRU_JOINTS, BRU_BODY, bruPosture } from '../src/bruiser-rig.ts';
import { drawBruiser, drawBruiserGround, bruiserScreen, bruiserScreenJoints, BRUISER_DANGER } from '../src/bruiser-render.ts';
import { bruiserMesh, BRUISER_SKELETON, BRUISER_BONES, TURRET_SKELETON, createBruiserTrack, sampleBruiser, bruiserTrackJoints } from '../src/close-view-beast-bruiser.ts';
import { CLOSE_VIEW_BEASTS, closeViewBeastAllowance, BRUISER_SLOT } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, PACK_KINDS, BOSS_POISE, staggerClass, DANGER, BOSS_PACE } from '../src/monster-pack.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS } from '../src/world-beasts.ts';
import { ECHOES, grantSlainEchoes } from '../src/echoes.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale, wayfarerTuned, stalkerBaseVitals } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in a bruiser'); }; try { return fn(); } finally { Math.random = r; } };
const TRIO = 'T';
// A headless world: the pack arena, a carry, stuns, a sentry factory.
function world(o: any = {}) {
  const w: any = arena({ size: o.size || 48, player: o.player || { x: 24, y: 28 }, dodge: o.dodge || undefined });
  Object.assign(w, { stuns: [], pulls: 0 });
  w.carry = (x, y) => { if (w.open(x, y)) { w.player.x = x; w.player.y = y; } };
  w.stun = (s) => { w.stuns.push({ s, t: w.now }); };
  w.pull = (src, step, radius) => { const p = w.player, dx = src.x - p.x, dy = src.y - p.y, d = Math.hypot(dx, dy); if (!d || d > radius) return false; w.pulls++; const k = Math.min(step, Math.max(0, d - 1)) / d; p.x += dx * k; p.y += dy * k; return true; }; // (as the game's: toward it, never closer than a tile)
  w.spawnMinion = (owner, kind, x, y, i) => { const c: any = createCombatant(kind, x, y, false, []); Object.assign(c, { id: `${owner.id}:m${i}`, summonedBy: owner.id, aggro: true }); w.enemies.push(c); return c; };
  return w;
}
function trio(w, o: any = {}) {
  const n = o.n ?? 3, at = o.at || [[20, 22], [24, 21], [28, 22]];
  return BRUISER_KINDS.slice(0, n).map((k, i) => beast(w, k, { id: `${TRIO}:${i}`, x: at[i][0], y: at[i][1], hp: o.hp ?? 1e6, damage: o.damage ?? 100, extra: { bruiser: true, bruTrio: TRIO } }));
}
const by = (w, id) => w.hurts.filter((h) => h.source === id);
// Anything this robot marks on the ground right now (the move's telegraph or a pooled mark still warning, a grenade's ring).
const marked = (e) => !!e.pack?.tele || (e.bruFx?.hz || []).some((q) => q.on && q.warn > 0) || (e.bruFx?.nades || []).some((q) => q.on) || (e.bruFx?.hz || []).some((q) => q.on && q.kind === 'lane');
// One move alone, from one robot (the others idle, `with` alive), the fight clock past its first seconds.
function fire(id, { kind = null, seconds = 8, player = null, dodge = null, each = null, n = 3, setup = null, solo = true }: any = {}) {
  const w = world({ player, dodge }), es = trio(w, { n }); const who = kind ? es.find((e) => e.kind === kind) : es.find((e) => BRUISER_MOVES[e.kind].includes(id));
  for (const e of es) e.packAttacks = e === who ? [id] : []; setup?.(w, es, who);
  if (solo && id !== 'bruLink') for (const e of es) if (e !== who) { e.hp = 0; e.dead = true; } // the squad's roles aside: one robot alone (solo) may use every move
  run(w, seconds, (t) => { const b = boardOf(who); if (b) { b.grabAt = Math.min(b.grabAt, 0); b.relayAt = Math.min(b.relayAt, 0); b.nadeAt = Math.min(b.nadeAt, 0); b.linkAt = Math.min(b.linkAt, 0); b.turretAt = Math.min(b.turretAt, 0); } each?.(w, es, who, t); });
  return { w, es, e: who };
}

// ------------------------------------------------------------------------------------------------ the catalogue
test('the trio: three unique pack entries and a sentry outside the ordinary roster and the world beasts; original names, heads and weapons', () => {
  assert.deepEqual(BRUISER_KINDS, ['bruiserScreen', 'bruiserSkull', 'bruiserCone']);
  for (const kind of [...BRUISER_KINDS, TURRET_KIND]) { const d = MONSTER_PACK[kind]; assert.ok(d.unique && d.prototypeOnly && d.noEcho && !PACK_KINDS.includes(kind), kind); assert.ok(!WORLD_BEASTS[kind] && !WORLD_BEAST_IDS.includes(kind)); assert.equal(d.brain, 'trio'); }
  for (const kind of BRUISER_KINDS) { assert.deepEqual(MONSTER_PACK[kind].attacks, BRUISER_MOVES[kind]); assert.ok(BOSS_POISE[kind]); for (const id of BRUISER_MOVES[kind]) { const a = ATTACK_MODULES[id]; assert.equal(a, BRUISER_ATTACKS[id], id); assert.ok(a.windup >= .5, `${id}: a readable wind-up`); assert.ok(a.name && a.text, id); } }
  assert.deepEqual(BRUISER_KINDS.map((k) => [BRUISERS[k].name, BRUISERS[k].look, BRUISERS[k].weapon, BRUISERS[k].gun]), [['Rasterjack', 'screen', 'sword', 'rifle'], ['Rictus', 'skull', 'axe', 'cannon'], ['Spindle', 'cone', 'claw', 'pistol']]);
  assert.equal(staggerClass({ bruiser: true }), 'boss'); assert.ok(wayfarerTuned({ bruiser: true })); assert.equal(Object.keys(MONSTER_PACK).at(-1), 'pachy', 'the Pachydomus stays last');
  // each robot has its own melee moves; every robot shoots, grenades, sets the sentry, grabs and swats
  for (const k of BRUISER_KINDS) for (const id of ['bruFire', 'bruGrenade', 'bruTurret', 'bruGrab', 'bruLink', 'bruSwat']) assert.ok(BRUISER_MOVES[k].includes(id), `${k} ${id}`);
  assert.equal(new Set(BRUISER_KINDS.flatMap((k) => BRUISERS[k].melee)).size, 9, 'nine distinct melee moves');
  // original words only (no borrowed title, no franchise, the project's forbidden names)
  const words = JSON.stringify([BRUISER, BRUISERS, BRUISER_ATTACKS, MONSTER_PACK.bruiserScreen, MONSTER_PACK.bruiserSkull, MONSTER_PACK.bruiserCone, MONSTER_PACK.bruiserTurret, CLOSED_CIRCUIT, ECHOES[CIRCUIT_ECHO_ID], TRIO_NAME]);
  assert.ok(!/genesis|conveyor|elesh|norn|phyrex|compleat|xenomorph|gundam|mecha|terminator|robocop|transformer|optimus|megatron|android 1/i.test(words), 'no borrowed name');
  // the third robot has no face at all (Tim, 2026-12-12: a clean cone-shaped head, not humanoid, not an animal)
  assert.ok(!/face|muzzle|brow|monkey|ape|frog|amphib/i.test(MONSTER_PACK.bruiserCone.lore.replace('no face at all', '')), 'the cone has no face');
});

// ------------------------------------------------------------------------------------------------ telegraphs: every move marked a beat ahead, lands on a stander, misses a roller
const MOVES = { bruFire: { player: { x: 24, y: 26 } }, bruGrenade: { player: { x: 24, y: 26 } }, bruGrab: { player: { x: 24, y: 23.4 } }, bruLink: { player: { x: 22, y: 21.6 }, kind: 'bruiserCone' }, // (the farthest from her suppresses, and starts the link) bruSlash: { player: { x: 24, y: 19.9 }, kind: 'bruiserScreen' },
  bruLunge: { player: { x: 24, y: 23.5 }, kind: 'bruiserScreen' }, bruCleave: { player: { x: 24, y: 24.5 }, kind: 'bruiserScreen' }, bruHew: { player: { x: 24, y: 22.2 }, kind: 'bruiserSkull' }, bruSpin: { player: { x: 24, y: 23 }, kind: 'bruiserSkull' },
  bruQuake: { player: { x: 24, y: 24.4 }, kind: 'bruiserSkull' }, bruRake: { player: { x: 24, y: 22.5 }, kind: 'bruiserCone' }, bruPierce: { player: { x: 24, y: 23.6 }, kind: 'bruiserCone' }, bruLodestone: { player: { x: 24, y: 24 }, kind: 'bruiserCone' } };
const SOLO = { at: [[24, 21], [6, 6], [42, 6]] };
test('every move is marked (DANGER pink, or a grenade\'s ring) before it lands, lands on a Wayfarer who stays, and misses one who is rolling', () => {
  assert.equal(BRUISER_DANGER.fill, DANGER.fill); assert.equal(BRUISER_DANGER.edge, DANGER.edge);
  for (const [id, o] of Object.entries(MOVES) as any) {
    let sawMark = false, markedFirst = false;
    const place = (w, es, who) => { if (id === 'bruLink') return; let k = 1; for (const e of es) { const [x, y] = e === who ? SOLO.at[0] : SOLO.at[k++]; e.x = x; e.y = y; } }; // the robot that moves in the middle, the others away
    const r = fire(id, { kind: o.kind || 'bruiserScreen', player: { ...o.player }, setup: place, each: (w, es, e) => { if (marked(e)) sawMark = true; if (!w.hurts.length && sawMark) markedFirst = true; } });
    assert.ok(by(r.w, id).length > 0, `${id}: it lands (${r.w.hurts.map((h) => h.source)})`); assert.ok(markedFirst, `${id}: marked before the first hurt`);
    const d = fire(id, { kind: o.kind || 'bruiserScreen', player: { ...o.player }, dodge: () => true, setup: place });
    assert.equal(by(d.w, id).length, 0, `${id}: a roll takes none of it`);
  }
});
test('the big hits outweigh the chip moves; each robot\'s power a share of the Stalker\'s', () => {
  const big = ['bruCleave', 'bruHew', 'bruLodestone'].map((id) => BRUISER_ATTACKS[id].damage), chip = ['bruFire', 'bruSlash', 'bruRake', 'bruSpin'].map((id) => BRUISER_ATTACKS[id].damage);
  for (const b of big) assert.ok(b >= 1.1); for (const c of chip) assert.ok(c <= .6); const G = BRUISER.grab; assert.ok(G.ticks * G.share + G.end >= 1.2, 'the seize and shock is a big hit');
  const c: any = tuneBruiser(createCombatant('bruiserSkull', 0, 0, false, []), { hp: 1000, damage: 50 }); assert.equal(c.maxHp, Math.round(1000 * BRUISER_POWER.hpShare)); assert.equal(c.damage, Math.round(50 * BRUISER_POWER.damageShare)); assert.ok(c.bruiser && !c.boss && c.packName === 'Rictus');
  // the Stalker's ramp and Torment (game.ts regionalScale)
  const q = (ring) => ({ ring, hpMultiplier: 3, damageMultiplier: 2, xpMultiplier: 1 }), at = (ring) => regionalScale({ bruiser: true, hp: 100, maxHp: 100, damage: 10 }, q(ring));
  assert.deepEqual([at(50).maxHp, at(50).damage], [100, 10], 'Wayfarer-tuned below ring 100'); assert.ok(at(400).damage > 10 && at(400).maxHp > 100, 'the ramp past ring 150');
});

// ------------------------------------------------------------------------------------------------ the grab: mash-out only, one holder, always released
test('the Seize: mash presses shorten the hold; mashed in time she slips free before the end blow; no prompt is ever shown', () => {
  const G = BRUISER.grab, e: any = { bruGrabLeft: 2, bruMash: 3 }; assert.equal(grabTick(e, 0, G), Math.max(Math.min(2, G.floor), 2 - 3 * G.mash)); assert.equal(e.bruMash, 0);
  const full = fire('bruGrab', { player: { ...MOVES.bruGrab.player } }); assert.equal(by(full.w, 'bruGrab').length, G.ticks + 1, 'every shock and the throw'); assert.ok(full.w.said.includes(BRUISER.text.thrown)); assert.ok(full.w.stuns.length);
  const r = fire('bruGrab', { player: { ...MOVES.bruGrab.player }, each: (w, es) => { for (const q of es) if (q.bruHolding) q.bruMash = (q.bruMash || 0) + 1; } });
  assert.ok(r.w.said.includes(BRUISER.text.slipped)); assert.ok(!r.w.said.includes(BRUISER.text.thrown), 'no end blow'); assert.ok(by(r.w, 'bruGrab').length < G.ticks + 1);
  for (const t of [...r.w.said, ...full.w.said]) assert.ok(!/mash|press|tap/i.test(t), 'no mash prompt');
});
test('a Seize always lets go: on death, when she falls, after a reload, at the hold\'s end; only one robot holds her at a time', () => {
  const G = BRUISER.grab;
  let killed = false; const d = fire('bruGrab', { player: { ...MOVES.bruGrab.player }, each: (w, es) => { for (const q of es) if (q.bruHolding && !killed) { killed = true; q.hp = 0; q.dead = true; } } }); assert.ok(killed); assert.equal(d.w.heldId, null, 'let go when it dies');
  let cut = false, after = 0; const f = fire('bruGrab', { player: { ...MOVES.bruGrab.player }, each: (w, es) => { for (const q of es) if (q.bruHolding && !cut) { cut = true; w.heldId = null; after = by(w, 'bruGrab').length; } } }); assert.ok(cut); assert.equal(by(f.w, 'bruGrab').length, after, 'no shock once she is out of its grip');
  let reloaded = false; const g = fire('bruGrab', { player: { ...MOVES.bruGrab.player }, seconds: 3, each: (w, es) => { for (const q of es) if (q.bruHolding && !reloaded) { reloaded = true; q.pack = null; resetBruiserRuntime(q); } } }); assert.ok(reloaded); assert.equal(g.w.heldId, null, 'let go after a reload');
  let longest = 0, since = null; fire('bruGrab', { player: { ...MOVES.bruGrab.player }, each: (w) => { if (w.heldId) { since ??= w.now; longest = Math.max(longest, w.now - since); } else since = null; } });
  assert.ok(longest > 0 && longest / 1000 <= G.lift + G.ticks * G.every + .2, `held ${longest} ms at most`);
  // all three may grab: only one ever holds her, and none grabs again for `gap` s after a hold
  const w = world({ player: { x: 24, y: 23 } }), es = trio(w, { at: [[24, 20.5], [21, 23], [27, 23]] }); for (const e of es) e.packAttacks = ['bruGrab']; let both = 0, holds = []; let was = null;
  run(w, 20, () => { const b = boardOf(es[0]); if (b) b.grabAt = Math.min(b.grabAt, b.clock + 100) ; const n = es.filter((q) => q.bruHolding).length; if (n > 1) both++; if (w.heldId && w.heldId !== was) holds.push(w.now); was = w.heldId; });
  assert.equal(both, 0, 'never two holders'); for (let i = 1; i < holds.length; i++) assert.ok((holds[i] - holds[i - 1]) / 1000 >= G.gap, `a second grab ${((holds[i] - holds[i - 1]) / 1000).toFixed(2)} s after`);
  // held, presses go to the holder (counted, never shown); no other robot starts anything while she is held
  const game: any = { player: { heldFirm: true, heldBy: 'H', heldUntil: 5000 }, enemies: [{ id: 'H', kind: 'bruiserSkull', bruHolding: true, bruMash: 0 }] }, taken = [];
  assert.ok(bruiserGrabInput(game, { consume: (a) => { taken.push(a); return true; } }, 1000)); assert.equal(game.enemies[0].bruMash, 2);
  const w2 = world({ player: { x: 24, y: 23 } }), es2 = trio(w2); run(w2, .1); w2.player.heldUntil = 1e9; w2.player.heldBy = 'x'; w2.now = 1;
  for (const e of es2) for (const id of BRUISER_MOVES[e.kind]) assert.equal(squadAllows(e, w2, id), false, `${id} while she is held`);
});

// ------------------------------------------------------------------------------------------------ the Swat Relay
function relay(n, o: any = {}) {
  const w = world({ player: o.player || { x: 24, y: 26 }, dodge: o.dodge, size: o.size || 60 }), es = trio(w, { n, at: o.at || [[24, 21], [19, 23], [29, 23]] }); for (const e of es) e.packAttacks = e === es[0] ? ['bruSwat'] : [];
  const log = { stages: [], why: null, hits: [], heldDuring: [], catcherSteps: 0, catcherJump: 0, windStart: null, chargeAt: null, laneFromStart: true, spotsMarked: false };
  let last = {}; const b0 = () => boardOf(es[0]);
  run(w, o.seconds || 12, (t) => { const b = b0(); if (!b) return; if (!b.relay && !log.windStart) b.relayAt = 0;
    const r = b.relay; if (r) { if (!log.windStart) log.windStart = w.now; if (r.stage === 'wind') { if (!es[0].pack?.tele) log.laneFromStart = false; if (es[0].bruFx.hz.some((q) => q.on && q.kind === 'catch')) log.spotsMarked = true; } if (r.stage === 'charge' && !log.chargeAt) log.chargeAt = w.now; if (log.stages.at(-1) !== r.stage) log.stages.push(r.stage); }
    for (const c of es.slice(1)) { const p = last[c.id]; if (p) { const step = Math.hypot(c.x - p.x, c.y - p.y); log.catcherJump = Math.max(log.catcherJump, step); } last[c.id] = { x: c.x, y: c.y }; }
    o.each?.(w, es, b, t); if (b.lastRelay && !log.why) log.why = b.lastRelay; });
  log.hits = by(w, 'bruSwat').map((h) => h.amount); return { w, es, log };
}
test('the Swat Relay: three robots swat, swat and slam; two swat and slam; one only knocks back; no mash-out', () => {
  const three = relay(3); assert.equal(three.log.why, 'slam', three.log.stages.join(',')); assert.equal(three.log.hits.length, 3, 'three blows'); assert.ok(three.log.stages.includes('fly') && three.log.stages.includes('beat'));
  assert.ok(three.log.hits[2] > three.log.hits[0], 'the slam is the heaviest');
  const two = relay(2); assert.equal(two.log.why, 'slam'); assert.equal(two.log.hits.length, 2);
  const one = relay(1); assert.equal(one.log.why, 'alone'); assert.equal(one.log.hits.length, 1); assert.equal(one.w.heldId, null);
  // mashing does nothing: the same chain with presses every frame
  const mashed = relay(3, { each: (w, es) => { for (const q of es) q.bruMash = (q.bruMash || 0) + 3; } }); assert.equal(mashed.log.hits.length, 3); assert.equal(mashed.log.why, 'slam');
  // it is never chained into a grab
  const b = boardOf(three.es[0]); assert.ok(b.grabAt >= b.clock - 12 + BRUISER.relay.grabAfter - 12 && b.relayAt > b.clock, 'a long shared cooldown'); assert.equal(three.w.heldId, null, 'she is let go at the end');
});
test('the Swat Relay is telegraphed a long beat ahead: the lane marked from the start, the catch spots marked, the catchers walking (never teleporting) into place', () => {
  const r = relay(3); const wind = (r.log.chargeAt - r.log.windStart) / 1000;
  assert.ok(wind >= BRUISER.relay.windup * .99 && wind >= 1.1, `wind-up ${wind.toFixed(2)} s`); assert.ok(r.log.laneFromStart, 'its lane marked through the whole wind-up'); assert.ok(r.log.spotsMarked, 'the catch spots marked');
  const fastest = 1.1 * 2.1 * BRUISER.relay.catchSpeed / 30 + .02; assert.ok(r.log.catcherJump <= fastest, `a catcher moves at most ${fastest.toFixed(3)} a frame (${r.log.catcherJump.toFixed(3)})`);
  // rolling through the charge: nothing lands and nothing follows
  const d = relay(3, { dodge: (w, o) => true }); assert.equal(d.log.hits.length, 0); assert.ok(['dodged', 'missed'].includes(d.log.why), d.log.why); assert.equal(d.w.heldId, null);
});
test('the Swat Relay ends cleanly: a catcher killed or interrupted, a reload, a fall, a wall', () => {
  const inFlight = (b) => b.relay && b.relay.stage === 'fly' && b.relay.hop === 0;
  // the next catcher dies mid-flight
  const k = relay(3, { each: (w, es, b) => { const c = b.relay?.catchers[0]; if (inFlight(b) && c) { c.hp = 0; c.dead = true; } } }); assert.ok(['catcher', 'death'].includes(k.log.why), k.log.why); assert.equal(k.log.hits.length, 1); assert.equal(k.w.heldId, null);
  // the next catcher is interrupted (its move broken off: a poise break)
  const i = relay(3, { each: (w, es, b) => { const c = b.relay?.catchers[0]; if (inFlight(b) && c?.pack?.attack === 'bruCatch') { c.pack.attack = null; c.pack.data = null; } } }); assert.equal(i.log.why, 'catcher'); assert.equal(i.log.hits.length, 1); assert.equal(i.w.heldId, null);
  // a reload mid-flight: the robots come back with no move and no relay; she is let go on their first frame
  const rl = relay(3, { seconds: 14, each: (w, es, b) => { if (inFlight(b) && !w.reloaded) { w.reloaded = true; for (const q of es) { q.pack = null; resetBruiserRuntime(q); } for (const q of es) Object.defineProperty(q, Object.getOwnPropertySymbols(q).find((s) => String(s).includes('bruiserBoard')), { value: null, writable: true, configurable: true }); } } });
  assert.equal(rl.w.heldId, null, 'let go after a reload'); assert.ok(rl.log.hits.length <= 2);
  // she falls (the game lets her go: an edge, a ward)
  const f = relay(3, { each: (w, es, b) => { if (inFlight(b)) w.heldId = null; } }); assert.equal(f.log.why, 'fall'); assert.equal(f.log.hits.length, 1);
  // a wall between her and the next catcher: she drops where she struck it
  const wall = relay(3, { each: (w, es, b) => { if (b.relay?.stage === 'charge' && !w.walled) { w.walled = true; const r = b.relay, p = w.player, c = r.catchers[0]; const mx = (p.x + c.x) / 2 + 0.4, my = (p.y + c.y) / 2; const open0 = w.open; w.open = (x, y) => open0(x, y) && Math.hypot(x - mx, y - my) > .9; } } });
  assert.ok(['wall', 'alone'].includes(wall.log.why), wall.log.why); assert.ok(wall.log.hits.length <= 1); assert.equal(wall.w.heldId, null);
});

// ------------------------------------------------------------------------------------------------ the squad's tactics
test('tactics: deterministic (no Math.random), bounded, rotating roles in a crossfire; no shot through a friend and no friendly fire', () => {
  const one = () => noRandom(() => { const w = world({ player: { x: 24, y: 26 } }), es = trio(w); const log = []; let scans = 0;
    run(w, 40, (t) => { w.player.x = 24 + Math.cos(t * .4) * 4; w.player.y = 25 + Math.sin(t * .4) * 3; for (const e of es) if (e.pack?.attack && log.at(-1) !== e.id + e.pack.attack + e.pack.seq) log.push(e.id + e.pack.attack + e.pack.seq);
      for (const e of es) for (const k of Object.keys(BRU_CAPS)) assert.ok(e.bruFx[k].length === BRU_CAPS[k], `${k} pool`); });
    const b = boardOf(es[0]); return { log, hurts: w.hurts.map((h) => `${h.source}:${h.amount}:${h.t.toFixed(0)}`), at: es.map((e) => [e.x.toFixed(4), e.y.toFixed(4)]), roles: [...b.role], turrets: w.enemies.filter((q) => q.kind === TURRET_KIND).length }; });
  const a = one(), b = one(); assert.deepEqual(a, b, 'the same fight twice');
  assert.ok(new Set(a.log.map((x) => x.replace(/^T:\d/, '').replace(/\d+$/, ''))).size >= 8, `a varied fight: ${[...new Set(a.log.map((x) => x.replace(/^T:\d/, '').replace(/\d+$/, '')))]}`);
  assert.ok(a.turrets <= 3, 'sentries made over time, one at a time');
  // roles: one of each with three; they rotate with the clock; the flank and the cut stand either side of her
  const w = world({ player: { x: 24, y: 26 } }), es = trio(w); run(w, .2); const B = boardOf(es[0]);
  assert.deepEqual([...B.role].sort(), ['cut', 'flank', 'suppress']);
  { // roles by position: over a fight each robot holds more than one role, and they never change faster than SQUAD.hold
    const w5 = world({ player: { x: 24, y: 26 } }), e5 = trio(w5), held = e5.map(() => new Set()); let last = null, at = -1e9, fastest = Infinity;
    run(w5, 45, (t) => { w5.player.x = 24 + Math.cos(t * .3) * 5; w5.player.y = 25 + Math.sin(t * .3) * 4; const b5 = boardOf(e5[0]); if (!b5) return; e5.forEach((e, i) => held[i].add(b5.role[i])); const now = b5.role.join(); if (last && now !== last) { fastest = Math.min(fastest, b5.clock - at); at = b5.clock; } last = now; });
    for (const h of held) assert.ok(h.size >= 2, `roles turn over: ${[...h]}`); assert.ok(fastest >= SQUAD.hold - 1e-6, `held ${fastest.toFixed(2)} s at least`); }
  const p = w.player, fi = B.role.indexOf('flank'), ci = B.role.indexOf('cut'), si = B.role.indexOf('suppress');
  const ang = (i) => Math.atan2(B.place[i].y - p.y, B.place[i].x - p.x), side = (i) => Math.sin(ang(i) - ang(si));
  assert.ok(side(fi) * side(ci) < 0, 'flank and cut on opposite sides of her'); assert.ok(Math.abs(Math.cos(ang(fi) - ang(si))) < .9, 'a crossfire, not a column');
  // a gun never fires through an ally, and its rounds stop on an ally's plate
  const w3 = world({ player: { x: 24, y: 30 } }), es3 = trio(w3, { at: [[24, 20], [24, 25], [40, 40]] }); run(w3, .1); assert.ok(allyInLine(boardOf(es3[0]), es3[0], es3[0].x, es3[0].y, w3.player.x, w3.player.y)); assert.equal(squadAllows(es3[0], w3, 'bruFire'), false);
  const F = bruPools(es3[0]); Object.assign(F.shots[0], { on: true, x: 24, y: 21, vx: 0, vy: 10, r: .16, life: 2, dmg: 50, src: 'bruFire' }); es3[0].packAttacks = []; es3[1].packAttacks = []; es3[2].packAttacks = []; run(w3, 1);
  assert.equal(by(w3, 'bruFire').length, 0, 'stopped harmlessly by its ally'); assert.equal(w3.creatureHits.length, 0, 'no friendly fire');
  // focus: when she is down, the rests shorten and no grab or relay starts
  const w4 = world({ player: { x: 24, y: 24 } }), es4 = trio(w4); run(w4, .2); w4.player.stunnedUntil = 1e12; run(w4, .05); assert.ok(boardOf(es4[0]).focus); for (const e of es4) { assert.equal(squadAllows(e, w4, 'bruGrab'), false); assert.equal(squadAllows(e, w4, 'bruSwat'), false); }
});

// ------------------------------------------------------------------------------------------------ grenades and the sentry
test('grenades: an arcing throw, the landing ring marked before it lands, a fuse, a burst; never thrown near an ally; a bounded pool', () => {
  let flying = 0, fused = 0, hurtAt = 0, ringBefore = false; const r = fire('bruGrenade', { kind: 'bruiserSkull', player: { x: 24, y: 27 }, each: (w, es, e) => { const q = e.bruFx.nades.find((n) => n.on); if (q) { if (q.stage === 'fly') flying++; else fused++; if (!w.hurts.length) ringBefore = true; } if (!hurtAt && by(w, 'bruGrenade').length) hurtAt = w.now; } });
  assert.ok(flying > 10 && fused > 10, 'it arcs, lands and burns its fuse'); assert.ok(ringBefore && by(r.w, 'bruGrenade').length === 1, 'marked, then it bursts once'); assert.ok(bruLive(r.e, 'nades') <= BRUISER.grenade.perRobot);
  assert.equal(BRU_CAPS.nades, BRUISER.grenade.perRobot);
  const d = fire('bruGrenade', { kind: 'bruiserSkull', player: { x: 24, y: 27 }, each: (w) => { const q = r.e.bruFx; void q; } , dodge: () => true }); assert.equal(by(d.w, 'bruGrenade').length, 0, 'a roll at the burst takes none');
  // never at an ally: with an ally on her, there is no spot
  const w = world({ player: { x: 24, y: 27 } }), es = trio(w, { at: [[24, 21], [24.5, 27], [40, 40]] }); run(w, .1); assert.equal(grenadeSpot(es[0], w, { x: 0, y: 0 }), null);
  // running, it goes ahead of her (her escape line)
  const w2 = world({ player: { x: 24, y: 27 } }), es2 = trio(w2, { at: [[24, 21], [10, 10], [40, 40]] }); w2.playerVelocity = { x: 3, y: 0 }; run(w2, .1); w2.playerVelocity = { x: 3, y: 0 }; const at = grenadeSpot(es2[0], w2, { x: 0, y: 0 }); assert.ok(at && at.x > 24.5, 'ahead of her');
});
test('the sentry: one for the whole trio at a time, fires marked bursts, expires, and goes when its trio is gone', () => {
  const w = world({ player: { x: 24, y: 28 } }), es = trio(w); for (const e of es) e.packAttacks = ['bruTurret']; let most = 0, marks = false, firstBurst = null;
  run(w, 12, () => { const b = boardOf(es[0]); if (b) b.turretAt = Math.min(b.turretAt, 0); const live = w.enemies.filter((q) => q.kind === TURRET_KIND && !q.dead); most = Math.max(most, live.length); for (const t of live) if (t.pack?.tele || t.bruFx?.hz.some((q) => q.on && q.warn > 0)) marks = true; if (!firstBurst && by(w, 'bruTurretBurst').length) firstBurst = w.now; });
  assert.equal(most, 1, 'one sentry at a time'); assert.ok(marks && firstBurst, 'its bursts are marked, then fire'); const t: any = w.enemies.find((q) => q.kind === TURRET_KIND);
  assert.ok(t.bruiserTurret && t.noRewards && t.maxHp > 0 && t.maxHp < es[0].maxHp, 'small and destructible'); assert.equal(t.speedMultiplier, 0); assert.ok(!(t.packAttacks || []).some((id) => /grab/i.test(id)), 'it never grabs');
  const x = t.x, y = t.y; run(w, 1); assert.equal(t.x, x); assert.equal(t.y, y, 'it never moves');
  // expiry
  t.bruLife = .1; run(w, .3); assert.ok(t.dead && t.bruGone, 'it powers down');
  // despawn when the trio is gone
  const w2 = world({ player: { x: 24, y: 28 } }), es2 = trio(w2); es2[0].packAttacks = ['bruTurret']; es2[1].packAttacks = []; es2[2].packAttacks = []; run(w2, 4, () => { const b = boardOf(es2[0]); if (b) b.turretAt = 0; }); const t2: any = w2.enemies.find((q) => q.kind === TURRET_KIND); assert.ok(t2 && !t2.dead);
  for (const e of es2) { e.hp = 0; e.dead = true; } run(w2, .7); assert.ok(t2.dead && t2.bruGone, 'gone with its trio');
});

// ------------------------------------------------------------------------------------------------ where they turn up
const flat = (kind = 'grass') => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: (i / 32) | 0, kind, elev: 0 })), objects: [], enemySpawns: [] });
test('the spawner: deterministic, version-pinned, all three together on open ground at the Stalker\'s tier, never in towns or beside a lesser beast, commoner on machine ground', () => {
  const T = BRUISER_SPAWN, map = flat(), before = structuredClone(map); let n = 0, total = 0, mach = 0;
  for (let i = 0; i < 5000; i++) { const rx = 20 + (i % 70), ry = -35 + Math.floor(i / 70), L = bruiserSpawns(map, 'S', rx, ry, 1); total++; if (bruiserSpawns(map, 'S', rx, ry, 1, true).length) mach++;
    if (!L.length) continue; n++; assert.deepEqual(bruiserSpawns(map, 'S', rx, ry, 1), L); assert.equal(L.length, 3); assert.deepEqual(L.map((q) => q.kind), BRUISER_KINDS);
    for (const q of L) { assert.ok(q.bruiser && q.bruTrio === `S:${T.key}:v1:${rx}:${ry}`); assert.ok(q.x >= T.fromEdge - 3 && q.x <= 31 - T.fromEdge + 3); } }
  assert.deepEqual(map, before, 'the map is left alone');
  assert.ok(Math.abs(n / total - T.perThousand / 1000) < .006, `${(n / total).toFixed(4)}`); assert.ok(Math.abs(mach / total - T.machinePerThousand / 1000) < .015, `${(mach / total).toFixed(4)}`); assert.ok(mach > n * 4);
  const hit = (() => { for (let i = 0; ; i++) if (bruiserSpawns(map, 'S', 40 + i, 9, 1).length) return 40 + i; })();
  for (const v of [undefined, 0, 2]) assert.deepEqual(bruiserSpawns(map, 'S', hit, 9, v), [], `version ${v}: none`);
  for (const key of ['settlement', 'hamlet', 'farDomain', 'canopy', 'greatBuilding', 'keep', 'pentagon', 'underwater', 'skyland']) assert.deepEqual(bruiserSpawns({ ...map, [key]: true }, 'S', hit, 9, 1), [], key);
  for (const other of T.lesser) assert.deepEqual(bruiserSpawns({ ...map, enemySpawns: [{ kind: other, x: 2, y: 2 }] }, 'S', hit, 9, 1), [], `never beside a ${other}`);
  for (let r = 0; r < T.minDepth; r++) for (let i = 0; i < 30; i++) assert.deepEqual(bruiserSpawns(map, `S${i}`, r, 0, 1), [], 'never in the first rings');
  assert.deepEqual(bruiserSpawns(flat('ocean'), 'S', hit, 9, 1).length, 0, 'no open ground, no trio');
});
function trioGame(seed = 'BRU-0', aperture = 400) {
  for (let i = 0; i < 400; i++) { const at = [12 + (i % 20), -(i / 20 | 0)], s: any = freshSave(); s.seed = seed; s.perception.aperture = aperture; s.maxHp = 1e7;
    const g: any = new Game(s, 0); g.rx = at[0]; g.ry = at[1]; g.loadArea('overworld', false); const es = g.enemies.filter((q) => q.bruiser); if (es.length === 3) return { g, s, es, at }; }
  return null;
}
test('in the game: new ground pins the trio once the Wayfarer has the Stalker\'s tier; tuned from the Stalker; ground seen before never gains it', () => {
  const T = trioGame(); assert.ok(T, 'a trio somewhere near'); const { g, s, es, at } = T; assert.equal(s.atlas[`${at[0]},${at[1]}`].bruiserVersion, BRUISER_SPAWN.version);
  const ref = stalkerBaseVitals(s, characterStats(s)); for (const e of es) { assert.ok(e.bruiser && e.bruTrio && e.maxHp > 0 && !e.boss); assert.equal(e.packName, BRUISERS[e.kind].name); }
  assert.ok(Math.abs(es[0].maxHp - Math.round(ref.hp * BRUISER_POWER.hpShare)) <= 1, 'a share of the Stalker\'s health (ring < 100: no ramp)');
  // the same ground before the Stalker's tier: never pinned, never laid
  const low: any = freshSave(); low.seed = 'BRU-0'; low.perception.aperture = 0; const lg: any = new Game(low, 0); lg.rx = at[0]; lg.ry = at[1]; lg.loadArea('overworld', false);
  assert.ok(!lg.enemies.some((q) => q.bruiser)); assert.ok(!lg.save.atlas[`${at[0]},${at[1]}`].bruiserVersion);
  const old: any = freshSave(); old.seed = 'BRU-0'; old.perception.aperture = 400; old.atlas = { [`${at[0]},${at[1]}`]: { visited: true } }; old.explored = { [`${at[0]},${at[1]}`]: true };
  const o: any = new Game(old, 0); o.rx = at[0]; o.ry = at[1]; o.loadArea('overworld', false); assert.ok(!o.enemies.some((q) => q.bruiser), 'old ground: none');
});

// ------------------------------------------------------------------------------------------------ the Echo pays once, when all three are dead
test('Closed Circuit: given once, only when the last of the trio falls, never again across a reload; caught up on load', () => {
  const T = trioGame(); const { g, s, es, at } = T; assert.ok(!s.echoes.owned[CIRCUIT_ECHO_ID]);
  for (const [i, e] of es.entries()) { e.hp = 0; e.dead = true; const n = bruiserSlain(g, e); if (i < 2) { assert.equal(n, null, 'no Echo while one stands'); assert.ok(!s.echoes.owned[CIRCUIT_ECHO_ID]); } else { assert.equal(n.name, 'Closed Circuit'); assert.ok(s.echoes.owned[CIRCUIT_ECHO_ID]); } }
  assert.ok(trioFallen(s, es[0].bruTrio)); assert.equal(bruiserSlain(g, es[2]), null, 'pays once');
  const r: any = new Game(deserializeSave(serializeSave(g.exportSnapshot(5000))), 5500); r.rx = at[0]; r.ry = at[1]; r.loadArea('overworld', false); assert.ok(!r.enemies.some((q) => q.bruiser && !q.dead), 'never laid again');
  // a journey that paid a trio but never held its Echo is given it on load
  const c: any = freshSave(); ensureBruiserState(c).paid.push('x:foundry-bailiffs:v1:1:1'); assert.ok(grantSlainEchoes(c).includes(CIRCUIT_ECHO_ID));
  assert.equal(ECHOES[CIRCUIT_ECHO_ID].trigger, 'hit'); assert.equal(ECHOES[CIRCUIT_ECHO_ID].name, 'Closed Circuit');
});
test('Closed Circuit: melee hits wire foes; every fourth closes a current from her through each wired foe in reach, and the foes on the wire between', () => {
  const C = CLOSED_CIRCUIT, foe = (id, x, y, extra = {}) => ({ id, x, y, hp: 1000, maxHp: 1000, ...extra });
  const a = foe('a', 3, 0), b = foe('b', 6, 0), between = foe('m', 1.5, .2), far = foe('z', 3, 9), game: any = { save: { echoes: { owned: { [CIRCUIT_ECHO_ID]: true }, equipped: [CIRCUIT_ECHO_ID] } }, player: { x: 0, y: 0 }, enemies: [a, b, between, far], map: {}, defeatEnemy() {} };
  let t = 1000; const hit = (e, n = 100) => circuitHit(game, e, n, t += 200);
  assert.equal(hit(a), false); assert.equal(hit(b), false); assert.equal(hit(a), false); assert.equal(hit(b), true, 'the fourth melee hit closes it');
  const share = Math.round(100 * C.share); assert.equal(a.hp, 1000 - share); assert.equal(b.hp, 1000 - share); assert.equal(between.hp, 1000 - Math.max(1, Math.round(share * C.lineShare)), 'caught on the wire'); assert.equal(far.hp, 1000, 'off the wire');
  assert.ok(a.hitStun > 0 && b.hitStun > 0, 'jolted'); assert.ok(game.glyphVisuals.filter((v) => v.kind === 'arc').length >= 2);
  // not set: nothing; the same blow's second contact counts once
  const g2: any = { ...game, save: { echoes: { owned: {}, equipped: [] } }, _circuit: null }; assert.equal(circuitHit(g2, a, 100, 5000), false); assert.equal(circuitState(g2).charge, 0);
  const g3: any = { ...game, _circuit: null }; circuitHit(g3, a, 100, 9000); circuitHit(g3, a, 100, 9010); assert.equal(circuitState(g3).charge, 1);
  // only melee: game.ts calls it from landHit for melee sources only (isMeleeSource)
  const src = readFileSync(new URL('../src/game.ts', import.meta.url), 'utf8'); assert.match(src, /if \(isMeleeSource\(src\)\) bruiserMeleeHit\(this, e, actual, now\)/);
});
import { readFileSync } from 'node:fs';

// ------------------------------------------------------------------------------------------------ exact resume
test('exact resume: a live trio reloads with no move, hold or relay; a live sentry and a grenade in flight come back as they were', () => {
  const T = trioGame(); const { g, es, at } = T; for (const e of es) e.aggro = true; const p = g.player; p.x = es[1].x; p.y = es[1].y + 3; p.hp = p.maxHp = 1e7;
  let t = 1000; for (let i = 0; i < 420; i++) { t += 1000 / 30; g.update(1 / 30, idle, t); p.hp = p.maxHp; }
  // make sure there is a sentry and a grenade in flight to resume
  const owner = es[0], b = boardOf(owner); let turret = g.enemies.find((q) => q.kind === TURRET_KIND && !q.dead);
  if (!turret) { const c: any = createCombatant(TURRET_KIND, owner.x + 1, owner.y, false, []); Object.assign(c, { id: `${owner.bruTrio}:turret:test`, bruTrio: owner.bruTrio, summonedBy: owner.id, bruiserTurret: true, noRewards: true, hp: 50, maxHp: 50, bruLife: 9, damage: 5 }); g.enemies.push(c); turret = c; }
  const F = bruPools(owner), nade = F.nades[0]; Object.assign(nade, { on: true, x0: owner.x, y0: owner.y, x1: p.x, y1: p.y, t: .2, flight: .75, fuse: .85, r: 1.35, dmg: 10, stage: 'fly' });
  const life = turret.bruLife, saved = g.exportSnapshot(t);
  const r: any = new Game(deserializeSave(serializeSave(saved)), t + 500), rs = r.enemies.filter((q) => q.bruiser && !q.dead), rt = r.enemies.find((q) => q.kind === TURRET_KIND && !q.dead);
  assert.equal(rs.length, 3); for (const q of rs) { assert.equal(q.pack?.attack ?? null, null, 'no move resumes'); assert.ok(!q.bruHolding); assert.ok(q.speedMultiplier > 0 && q.speedMultiplier < 3); }
  assert.ok(rt, 'the sentry comes back'); assert.ok(Math.abs(rt.bruLife - life) < 1e-6, 'its clock carries on'); assert.equal(r.enemies.filter((q) => q.kind === TURRET_KIND && !q.dead).length, 1);
  const rn = rs.find((q) => q.id === owner.id).bruFx.nades[0]; assert.ok(rn.on && rn.stage === 'fly' && Math.abs(rn.t - .2) < 1e-9, 'the grenade is still in the air');
  let t2 = t + 500; for (let i = 0; i < 60; i++) { t2 += 1000 / 30; r.update(1 / 30, idle, t2); } assert.ok(!rn.on, 'and lands and bursts on its own fuse');
  assert.ok(!(r.player.heldUntil > t2) || !rs.some((q) => q.id === r.player.heldBy), 'not held after a reload');
});
test('the save record: additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept, bounded', () => {
  assert.deepEqual(freshSave().bruisers, { v: 1, slain: [], paid: [] });
  const m = migrateSave({ ...freshSave(), bruisers: { slain: ['a', 3, '', 'a', 'b'], paid: ['t', 't'], keepMe: 7 } }); assert.deepEqual(m.bruisers.slain, ['a', 'b']); assert.deepEqual(m.bruisers.paid, ['t']); assert.equal(m.bruisers.keepMe, 7); assert.equal(m.version, 14);
  assert.deepEqual(migrateSave({ ...freshSave(), bruisers: 'junk' }).bruisers, { v: 1, slain: [], paid: [] });
  const s = freshSave(); for (let i = 0; i < BRUISER_SAVE.keep + 30; i++) noteBruiserSlain(s, `c${i}`); assert.equal(s.bruisers.slain.length, BRUISER_SAVE.keep); assert.ok(bruiserSlainBefore(s, `c${BRUISER_SAVE.keep + 29}`)); assert.ok(!bruiserSlainBefore(s, 'c0'));
  assert.equal(ensureBruiserState(null), null);
});

// ------------------------------------------------------------------------------------------------ power: the trio (its sentry and grenades included) against the Stalker
const STAGE = { 0: [1, 8, 4, 0], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 1400: [140, 160, 150, 39652] };
function parSave(points) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `BRU-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * .5), V = Math.round(points * .25), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function arenaGame(points, ring, seed = '') {
  const s = parSave(points); if (seed) s.seed += seed; const g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; return { g, s };
}
function makeTrio(g, s, n = 3, at = null, share = 1) { const ref = stalkerBaseVitals(s, characterStats(s)), q = regionalThreat(g.rx, g.ry);
  return BRUISER_KINDS.slice(0, n).map((k, i) => { const c: any = createCombatant(k, at ? at[i][0] : 17 + (i - 1) * 2.4, at ? at[i][1] : 16 + (i % 2) * 2, false, []); Object.assign(c, { id: `TRIO:${i}`, bruTrio: 'TRIO' }); tuneBruiser(c, ref); regionalScale(c, q); c.maxHp = c.hp = Math.round(c.maxHp * share); c.aggro = true; g.enemies.push(c); return c; }); }
// A duel as tests/stalker-targetable.test.ts duels the Stalker: the Wayfarer swings at the nearest foe in the open, healed every frame
// (she never dies, a knock-down never stops her); the foes' health is the weapon's share of a full build (as that duel).
function duel(points, ring, who, max = 400) {
  const { g, s } = arenaGame(points, ring), p = g.player; p.x = 12; p.y = 16; const r = beastThreatReference(statPointTotal(s)), share = r.hit / r.strike;
  let foes; if (who === 'stalker') { const e = g.spawnStalker({ x: 17, y: 16 }, true, 0); e.maxHp = e.hp = Math.round(e.maxHp * share); foes = [e]; } else foes = makeTrio(g, s, 3, null, share);
  let now = 1000, t = 0, taken = 0, big = 0; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g);
  g.packHurt = (src, a, o, n) => { const before = p.hp, res = ph(src, a, o, n), lost = Math.max(0, before - p.hp); if (lost > 0) { taken += lost; big = Math.max(big, lost); } return res; };
  const alive = () => foes.filter((e) => !e.dead && e.hp > 0);
  for (; t < max && alive().length; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0;
    const tgt = alive().sort((a, c) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y))[0], dx = tgt.x - p.x, dy = tgt.y - p.y, d = Math.hypot(dx, dy) || 1;
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); g.enemies = g.enemies.filter((e) => !e.kinJoinOf); /* 2026-12-29: the new kin may come into a Stalker fight (lumen-lynx-join.ts, gnashmane.ts GNASH_JOIN); this duel measures the Stalker alone */ s.rot = 0; p.x = Math.max(4, Math.min(27, p.x)); p.y = Math.max(4, Math.min(27, p.y)); }
  return { t, dead: !alive().length, dps: taken / t / maxHp, big: big / maxHp, sentry: g.enemies.some((q) => q.kind === TURRET_KIND) };
}
// A full relay, forced, on a par Wayfarer at full health who stands still: what is left of her. This measures the combo's damage, not
// its catching (the relay tests above walk the catchers to their marks): the swatter starts near her, and each catcher is set on its
// mark the moment it is given one.
function relayLeft(points, ring, n) {
  const { g, s } = arenaGame(points, ring, ':relay'), p = g.player; p.x = 16; p.y = 18; const es = makeTrio(g, s, n, [[16, 15], [11, 21], [21, 21]]); for (const e of es) e.packAttacks = e === es[0] ? ['bruSwat'] : [];
  let now = 1000, hits = 0; const max = s.maxHp; p.hp = max; const ph = g.packHurt.bind(g); g.packHurt = (src, a, o, nn) => { const b = p.hp, r = ph(src, a, o, nn); if (o?.source === 'bruSwat' && b > p.hp) hits++; return r; };
  for (let t = 0; t < 22; t += 1 / 30) { now += 1000 / 30; const b = boardOf(es[0]); if (b && !hits) { b.relayAt = 0; p.hp = max; p.invulnerableUntil = 0; } if (b?.relay?.stage === 'wind') b.relay.catchers.forEach((c, i) => { c.x = b.relay.spots[i].x; c.y = b.relay.spots[i].y; }); g.update(1 / 30, idle, now); if (b?.lastRelay && hits) return { left: Math.max(0, p.hp) / max, hits, why: b.lastRelay }; if (b?.lastRelay) b.lastRelay = null; }
  return { left: p.hp / max, hits, why: null };
}
const ROWS = [[0, 20], [110, 120], [460, 400], [1400, 800]]; // statPoints and the ring the duel stands in (at ring 1000 the Stalker's own fight stalls in this harness, unrelated to the trio)
for (const [points, ring] of ROWS) {
  test(`power at statPoints ${points} (ring ${ring}): the trio holds the Stalker's health; a full Swat Relay leaves a par Wayfarer 20–35%`, { timeout: 240000 }, () => {
    const S = duel(points, ring, 'stalker'), T = duel(points, ring, 'trio');
    console.log(`  power ${points}/${ring}: stalker ${S.t.toFixed(1)} s, ${(S.dps * 100).toFixed(1)}%/s, biggest ${(S.big * 100).toFixed(0)}% | trio ${T.t.toFixed(1)} s, ${(T.dps * 100).toFixed(1)}%/s, biggest ${(T.big * 100).toFixed(0)}%`);
    assert.ok(S.dead && T.dead, 'both fall'); const time = T.t / S.t, dps = T.dps / S.dps;
    assert.ok(time >= .2 && time <= .45, `fight length ×${time.toFixed(2)} of the Stalker's`); assert.ok(dps >= .35 && dps <= .9, `damage taken a second ×${dps.toFixed(2)} of the Stalker's`); // (2026-12-19: the trio holds the Stalker's health, and it does not dodge)
    assert.ok(T.big <= S.big * 1.4 + .05, `its biggest blow ${(T.big * 100).toFixed(0)}% against the Stalker's ${(S.big * 100).toFixed(0)}%`);
    const [lo, hi] = BRUISER.relay.target, r3 = relayLeft(points, ring, 3), r2 = relayLeft(points, ring, 2), r1 = relayLeft(points, ring, 1);
    console.log(`  relay ${points}: three ${(r3.left * 100).toFixed(1)}% left, two ${(r2.left * 100).toFixed(1)}%, one ${(r1.left * 100).toFixed(1)}%`);
    assert.equal(r3.hits, 3); assert.ok(r3.left >= lo - .03 && r3.left <= hi + .03, `three: ${(r3.left * 100).toFixed(1)}% left`); assert.ok(r2.hits === 2 && r2.left > r3.left); assert.ok(r1.hits === 1 && r1.left > r2.left);
  });
}

// ------------------------------------------------------------------------------------------------ the art: the rig, Standard View, Close View
const HEADINGS = Array.from({ length: 8 }, (_, a) => ({ x: Math.cos(a * Math.PI / 4), y: Math.sin(a * Math.PI / 4) }));
const POSES = BRU_POSE_NAMES.flatMap((p) => [0, .5, 1].map((k) => [p, k]));
test('the rig: every limb, the head, the weapon and the gun hang at their fixed lengths in every pose; the feet stand on the ground (or dangle in the air)', () => {
  for (const kind of BRUISER_KINDS) for (const [pose, k] of POSES) for (const walk of [0, 1]) {
    const e = { kind, bruPose: pose, bruK: k, bruWalk: .37 }, J = bruiserJoints(e, 1.7, walk);
    for (const [a, b, L] of BRU_LINKS) { const d = Math.hypot(J[a * 3] - J[b * 3], J[a * 3 + 1] - J[b * 3 + 1], J[a * 3 + 2] - J[b * 3 + 2]); if (L != null) assert.ok(Math.abs(d - L) < 1e-9, `${kind} ${pose} ${k}: ${a}-${b} ${d}`); else assert.ok(d > .02 && d < 1.3, `${kind} ${pose}: ${a}-${b} ${d}`); }
    for (const f of [BRU_J.ftL, BRU_J.ftR]) assert.ok(J[f * 3 + 2] >= -1e-9 && J[f * 3 + 2] <= BRU_BODY.lift + 1e-9, `${kind} ${pose}: foot on the ground`);
    assert.ok(J[BRU_J.head * 3 + 2] > J[BRU_J.chest * 3 + 2], 'the head over the chest'); assert.ok(J[BRU_J.top * 3 + 2] > J[BRU_J.head * 3 + 2] - .05);
  }
  const air = bruiserJoints({ kind: 'bruiserScreen', bruPose: 'cleave', bruK: .4, bruAir: 1 }); assert.ok(air[BRU_J.ftL * 3 + 2] > .3, 'aloft, the feet leave the ground with it');
});
function ctx2d() { const calls = { n: 0, bad: 0 }; const h = { get(t, k) { if (k === '__calls') return calls; if (k === 'canvas') return { width: 800, height: 600 }; if (k === 'globalAlpha') return 1; return (...a) => { calls.n++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) calls.bad++; return { addColorStop() {} }; }; }, set() { return true; } }; return new Proxy({}, h); }
test('Standard View: every pose in 8 headings draws with finite numbers (reduced motion too); the parts it draws sit on the rig\'s joints', () => {
  for (const kind of [...BRUISER_KINDS, TURRET_KIND]) for (const h of HEADINGS) for (const [pose, k] of (kind === TURRET_KIND ? [['fire', .1], ['rest', 0]] : POSES)) for (const reduceMotion of [false, true]) {
    const e: any = { kind, id: 'sv', x: 10, y: 10, scale: kind === TURRET_KIND ? 1 : 1.15, hp: 1, ...bruPoseDefaults(), bruPose: pose, bruK: k, bruHeading: h, bruLife: 3 }, ctx: any = ctx2d();
    drawBruiser(ctx, e, 48, 1000, 0, 0, { reduceMotion }); assert.equal(ctx.__calls.bad, 0, `${kind} ${pose}`); assert.ok(ctx.__calls.n > 10); }
  // the drawn joints are the rig's, projected: limbs connect (the shoulder, the elbow, the hand; the hip, the knee, the foot), the head on the neck
  for (const kind of BRUISER_KINDS) for (const h of HEADINGS) for (const [pose, k] of POSES) { if (pose === 'dead') continue; // (its slump to the ground)
    const e: any = { kind, x: 10, y: 10, scale: 1.15, bruPose: pose, bruK: k, bruHeading: h }, s = 48, kk = bruiserScreen(e, s, 1000), J = bruiserJoints(e, 1, 0, 0, new Float64Array(BRU_JOINTS * 3)), { x, y } = bruiserScreenJoints();
    for (const [a, b, L] of BRU_LINKS) { if (L == null) continue; const sx = Math.hypot(x[a] - x[b], y[a] - y[b]); assert.ok(sx <= L * kk * s * Math.sqrt(1 + .55) + 1e-6 && sx >= 0, `${kind} ${pose}: ${a}-${b} drawn ${sx.toFixed(2)} px for ${(L * kk * s).toFixed(2)}`); }
    assert.ok(y[BRU_J.head] < y[BRU_J.pelvis], 'the head drawn above the pelvis'); assert.ok(Math.hypot(x[BRU_J.head] - x[BRU_J.neck], y[BRU_J.head] - y[BRU_J.neck]) <= (BRU_BODY.neckUp[BRUISERS[kind].look] ?? BRU_BODY.headUp) * kk * s * Math.sqrt(1 + .55) + 1e-6, 'the head on its neck');
    void J; }
  // the ground: every mark, round, grenade and burst draws finite
  const w = world(), es = trio(w); run(w, 6); for (const e of es) { const ctx: any = ctx2d(); drawBruiserGround(ctx, e, 48, 1000, {}); assert.equal(ctx.__calls.bad, 0); }
});
test('Close View: three bodies and the sentry within the beast budget (bones, triangles per tier), cached per tier; in their own slots', () => {
  assert.ok(BRUISER_SKELETON.count <= BEAST_SLOT.maxBones && TURRET_SKELETON.count <= BEAST_SLOT.minion.maxBones);
  for (const look of ['screen', 'skull', 'cone']) for (const tier of ['full', 'balanced', 'low']) { const m = bruiserMesh(tier, look); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier], `${look} ${tier}: ${m.triangles}`); assert.equal(bruiserMesh(tier, look), m, 'cached'); }
  for (const tier of ['full', 'balanced', 'low']) assert.ok(bruiserMesh(tier, 'turret').triangles <= BEAST_SLOT.minion.triangles[tier]);
  const trio3 = ['screen', 'skull', 'cone'].reduce((n, l) => n + bruiserMesh('full', l).triangles, 0); assert.ok(trio3 <= BEAST_SLOT.triangles.full * 2, `the trio ${trio3} under two beasts`);
  for (const k of BRUISER_KINDS) { assert.ok(CLOSE_VIEW_BEASTS[k]?.trio); assert.equal(closeViewBeastAllowance(k), 'beast'); } assert.equal(closeViewBeastAllowance(TURRET_KIND), 'minion'); assert.equal(BRUISER_SLOT.maxBodies, 3);
});
test('Close View: in 8 headings and every pose each bone sits on its rig joint and points at the next, at one scale: nothing comes off; its death fades; no allocation per frame', () => {
  const S = 1.15;
  for (const kind of BRUISER_KINDS) for (const h of HEADINGS) for (const [pose, k] of POSES) {
    const tr = createBruiserTrack(kind), e: any = { kind, id: 'cv', hp: 10, x: 0, y: 0, ...bruPoseDefaults(), bruPose: pose, bruK: k, bruHeading: h }, env = { now: 1000, x: 3, y: 4, z: .5, scale: S, tier: 'full', reduce: false };
    const f = sampleBruiser(tr, e, env); assert.ok(f && f.mesh && f.skin.every(Number.isFinite), `${kind} ${pose}`); const P = tr.pose, W = bruiserTrackJoints(tr);
    for (const [name, j] of Object.entries(BRUISER_BONES) as any) { const i = BRUISER_SKELETON.index[name]; if (P.scl[i] < .01) continue; // (a weapon part this robot does not carry)
      const d = Math.hypot(P.wp[i * 3] - W[j * 3], P.wp[i * 3 + 1] - W[j * 3 + 1], P.wp[i * 3 + 2] - W[j * 3 + 2]); assert.ok(d < 1e-6, `${kind} ${pose} ${k}: ${name} off its joint by ${d}`); }
    for (const [name, to] of [['upperR', 8], ['foreR', 9], ['upperL', 5], ['foreL', 6], ['thighL', 11], ['shinR', 15]] as any) { const i = BRUISER_SKELETON.index[name], j = BRUISER_BONES[name];
      const fx = P.wr[i * 9], fy = P.wr[i * 9 + 1], fz = P.wr[i * 9 + 2], m = Math.hypot(fx, fy, fz), dx = W[to * 3] - W[j * 3], dy = W[to * 3 + 1] - W[j * 3 + 1], dz = W[to * 3 + 2] - W[j * 3 + 2], dm = Math.hypot(dx, dy, dz);
      assert.ok(Math.abs(m - S) < 1e-6, `${name} at one scale`); assert.ok((fx * dx + fy * dy + fz * dz) / (m * dm) > .9999, `${kind} ${pose}: ${name} points at its next joint`); }
    assert.ok(Math.abs(W[2] - env.z - J0(e)[2] * S) < 1e-6, 'standing where the standard view stands it'); }
  // the frame object is the track's own every frame (no allocation); death fades to nothing
  const tr = createBruiserTrack('bruiserCone'), e: any = { kind: 'bruiserCone', hp: 5, x: 0, y: 0, ...bruPoseDefaults(), bruHeading: { x: 1, y: 0 } }, env: any = { now: 1000, x: 0, y: 0, z: 0, scale: S, tier: 'low' };
  const f1 = sampleBruiser(tr, e, env); env.now += 33; assert.equal(sampleBruiser(tr, e, env), f1); env.dead = true; let last = 1; for (let t = 0; t < 2000; t += 100) { env.now += 100; const f = sampleBruiser(tr, e, env); if (!f) { last = 0; break; } last = f.alpha; } assert.equal(last, 0);
  // the sentry
  const tt = createBruiserTrack(TURRET_KIND), te: any = { kind: TURRET_KIND, hp: 5, x: 0, y: 0, bruHeading: { x: 0, y: 1 }, bruLife: 5 }; const ft = sampleBruiser(tt, te, { now: 1000, x: 1, y: 1, z: 0, scale: 1, tier: 'full' }); assert.ok(ft && ft.skin.every(Number.isFinite));
  assert.ok(Math.abs(tt.pose.wp[5] - .26) < 1e-6, 'its dome on its base');
});
const J0 = (e) => bruiserJoints(e, 1, 0, 0, new Float64Array(BRU_JOINTS * 3));

// ------------------------------------------------------------------------------------------------ the second look (Tim, 2026-12-12)
import { SPINDLE_POINTS, BRU_REACT } from '../src/bruiser-rig.ts';
import { BRUISER_METAL } from '../src/close-view-beast-bruiser.ts';
test('Spindle\'s head: a faceted spindle leaning back 35–50°, its chin forward of and below the neck, its crown behind and above, the neck under its middle; no face', () => {
  const P = SPINDLE_POINTS, chin = [P[0], P[1], P[2]], crown = [P[3], P[4], P[5]], tilt = Math.atan2(chin[0] - crown[0], crown[2] - chin[2]) * 180 / Math.PI;
  assert.ok(tilt >= 35 && tilt <= 50, `the long axis ${tilt.toFixed(1)}° from upright`);
  const up = BRU_BODY.neckUp.cone; assert.ok(chin[0] > .1 && chin[2] < 0 && chin[2] + up < up, 'the chin juts forward and down'); assert.ok(crown[0] < -.1 && crown[2] > .1, 'the crown sits back and up');
  assert.ok(Math.abs((chin[2] + crown[2]) / 2) < .05 && Math.abs((chin[0] + crown[0]) / 2) < .05, 'the head joint (on the neck) at its middle');
  for (const [pose, k] of [['rest', 0], ['swat', .6], ['hew', 1]]) { const J = bruiserJoints({ kind: 'bruiserCone', bruPose: pose, bruK: k }); assert.ok(J[BRU_J.top * 3] < J[BRU_J.head * 3] && J[BRU_J.top * 3 + 2] > J[BRU_J.head * 3 + 2], `${pose}: the crown back and up of the head`); }
  assert.ok(!/eye|mouth|face|muzzle|brow/i.test(MONSTER_PACK.bruiserCone.lore.replace('no face at all', '')));
});
test('distinct bodies: each robot\'s chest and shoulders have their own silhouette in Close View (not only colour); the plates read as polished metal, the glows untouched', () => {
  const chestBone = BRUISER_SKELETON.index.chest, extent = (look) => { const m = bruiserMesh('full', look); let w = 0, top = 0, waist = 0; const S = m.skin, P = m.positions, B = BRUISER_SKELETON.bindWorld;
    for (let v = 0; v < m.vertexCount; v++) { if (S[v * 4] !== chestBone) continue; const r = Math.abs(P[v * 3 + 1] - B[chestBone * 3 + 1]), z = P[v * 3 + 2] - B[chestBone * 3 + 2]; w = Math.max(w, r); if (z > .25) top = Math.max(top, z); if (z > -.2 && z < -.1) waist = Math.max(waist, r); } return { w, top, waist }; };
  const sc = extent('screen'), sk = extent('skull'), co = extent('cone');
  assert.ok(sk.w > sc.w + .03 && sk.w > co.w + .03, `Rictus's flared spiked shoulders widest (${sk.w.toFixed(2)} / ${sc.w.toFixed(2)} / ${co.w.toFixed(2)})`);
  assert.ok(sk.top > sc.top + .03, 'its spikes rise over the shoulders'); assert.ok(co.waist < sc.waist - .02, `Spindle's waist the slimmest (${co.waist.toFixed(2)} / ${sc.waist.toFixed(2)})`);
  for (const look of ['screen', 'skull', 'cone', 'turret']) { const m = bruiserMesh('full', look), N = m.normals, C = m.colors, S = m.skin; let up = 0, nu = 0, dn = 0, nd = 0;
    for (let v = 0; v < m.vertexCount; v++) { if (S[v * 4 + 1] > 0) continue; const l = C[v * 3] + C[v * 3 + 1] + C[v * 3 + 2]; if (N[v * 3 + 2] > .8) { up += l; nu++; } else if (N[v * 3 + 2] < -.8) { dn += l; nd++; } }
    assert.ok(up / nu > dn / nd * 1.2, `${look}: lit tops brighter than blued undersides`); }
  assert.ok(BRUISER_METAL.up < .4 && BRUISER_METAL.down < .4, 'subtle');
  const glow = bruiserMesh('full', 'screen'); let lit = 0; for (let v = 0; v < glow.vertexCount; v++) if (glow.skin[v * 4 + 1] === 2) { const c = [glow.colors[v * 3], glow.colors[v * 3 + 1], glow.colors[v * 3 + 2]]; if (c.some((x) => x > .9)) lit++; } assert.ok(lit > 10, 'the screen\'s bands keep their colour');
});
test('reactions: a blow makes it flinch, a broken poise staggers it, it walks with a gait; nothing comes off', () => {
  const base = bruiserJoints({ kind: 'bruiserSkull' }, 1, 0, 0, new Float64Array(BRU_JOINTS * 3)), hit = bruiserJoints({ kind: 'bruiserSkull', hitFlash: BRU_REACT.flash }, 1, 0, 0, new Float64Array(BRU_JOINTS * 3)), stag = bruiserJoints({ kind: 'bruiserSkull', poiseBreak: .5 }, 1, 0, 0, new Float64Array(BRU_JOINTS * 3));
  assert.ok(hit[BRU_J.head * 3] < base[BRU_J.head * 3] - .03, 'its head snaps back'); assert.ok(Math.hypot(stag[BRU_J.head * 3] - base[BRU_J.head * 3], stag[BRU_J.head * 3 + 2] - base[BRU_J.head * 3 + 2]) > .03, 'a stagger');
  const a = bruiserJoints({ kind: 'bruiserCone', bruWalk: 0 }, 1, 1, 0, new Float64Array(BRU_JOINTS * 3)), b = bruiserJoints({ kind: 'bruiserCone', bruWalk: .2 }, 1, 1, 0, new Float64Array(BRU_JOINTS * 3));
  assert.ok(Math.abs(a[BRU_J.haR * 3] - b[BRU_J.haR * 3]) > .02, 'the arms swing as it walks');
  for (const J of [hit, stag, a, b]) for (const [x, y, L] of BRU_LINKS) if (L != null) assert.ok(Math.abs(Math.hypot(J[x * 3] - J[y * 3], J[x * 3 + 1] - J[y * 3 + 1], J[x * 3 + 2] - J[y * 3 + 2]) - L) < 1e-9);
});
test('tactics, second look: never more than two of the trio winding up at once; little clumping; the cleave lands clear of its kin; the suppressor steps round cover to see her', () => {
  const w = world({ player: { x: 24, y: 26 } }), es = trio(w); let most = 0, close = 0, frames = 0;
  run(w, 60, (t) => { w.player.x = 24 + Math.cos(t * .35) * 4; w.player.y = 25 + Math.sin(t * .35) * 3; frames++; let n = 0; for (const e of es) if (e.pack?.attack && e.pack.phase === 'windup' && e.pack.attack !== 'bruCatch') n++; most = Math.max(most, n);
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (Math.hypot(es[i].x - es[j].x, es[i].y - es[j].y) < .6) close++; });
  assert.ok(most <= SQUAD.maxWindups, `at most ${SQUAD.maxWindups} winding up (${most})`); assert.ok(close / frames < .05, `robots stacked ${(close / frames * 100).toFixed(1)}% of frames`);
  // the cleave: an ally on its landing spot moves it aside
  const w2 = world({ player: { x: 24, y: 25 } }), e2 = trio(w2, { at: [[24, 20], [24, 24.2], [40, 40]] }); e2[0].packAttacks = ['bruCleave']; e2[1].packAttacks = []; e2[2].packAttacks = []; e2[2].hp = 0; e2[2].dead = true;
  let spot = null; run(w2, 2, () => { const b = boardOf(e2[0]); if (b) { b.role[0] = 'solo'; } if (e2[0].pack?.attack === 'bruCleave' && !spot) spot = e2[0].pack.data.spot; e2[1].x = 24; e2[1].y = 24.2; });
  if (spot) assert.ok(Math.hypot(spot.x - 24, spot.y - 24.2) >= BRUISER.apart - 1e-6, 'its landing clear of its ally');
  // cover: with a wall between the suppressor and her, its place steps round her
  const w3 = world({ player: { x: 24, y: 26 } }), e3 = trio(w3); run(w3, .5); const b3 = boardOf(e3[0]), si = b3.role.indexOf('suppress'), s3 = e3[si];
  w3.los = (a, b) => !(a === s3 || (Math.hypot(a.x - s3.x, a.y - s3.y) < .01)); const before = b3.view; b3.viewAt = -1e9; run(w3, .6); assert.notEqual(b3.view, before, 'it moves to see her again');
});
test('kin in the way: a lunge stops short of a kinsman ahead of it, it never runs through its own; robots part even while one strikes', () => {
  const w = world({ player: { x: 24, y: 26 } }), es = trio(w, { at: [[24, 22], [30, 22], [40, 40]] }); es[2].hp = 0; es[2].dead = true;
  es[0].packAttacks = ['bruLunge']; es[1].packAttacks = []; let least = 9, lunged = false, ally = null;
  run(w, 5, () => { const s = es[0].pack; if (s?.attack === 'bruLunge' && s.phase === 'active') { if (!lunged) ally = { x: es[0].x + s.data.aim.x * 1.4, y: es[0].y + s.data.aim.y * 1.4 }; lunged = true; } // a kinsman steps into the lane as the dash begins
    if (ally) { es[1].x = ally.x; es[1].y = ally.y; least = Math.min(least, Math.hypot(es[0].x - es[1].x, es[0].y - es[1].y)); } else { es[1].x = 30; es[1].y = 22; } });
  assert.ok(lunged, 'it lunged'); assert.ok(least >= BRUISER.kinStop - .15, `closest ${least.toFixed(2)}: it stopped short of its kin`);
  assert.ok(BRUISER.kinStop > 0 && BRUISER.kinStop < BRUISER.apart);
});
