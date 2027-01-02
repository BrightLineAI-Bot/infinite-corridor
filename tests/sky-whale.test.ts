// Thunderbelly, the bombardier whale (Tim, 2026-12-18): its data and pool row (sky-whale.ts, world-beasts.ts), its runtime
// (sky-whale-moves.ts), its hooks (sky-whale-hooks.ts), its Echo Payload Bay (sky-whale-echo.ts) and its art in both views
// (sky-whale-rig.ts, sky-whale-render.ts, close-view-beast-sky-whale.ts). Headless fights in the pack arena (tests/pachy-harness.ts);
// the claim, power, reach, rewards and resume in the Game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { SKY_WHALE, SKY_WHALE_ATTACKS, SKY_WHALE_MOVES, SKY_WHALE_POWER, SKY_WHALE_PROFILE, SKY_WHALE_CAPS, SKY_SEA_PAIRING, skySeaPairing, SKY_WHALE_KIND, SKY_WHALE_ID, SKY_WHALE_SALVAGE,
  PAYLOAD_BAY, PAYLOAD_ECHO, PAYLOAD_ECHO_ID, isSkyWhale } from '../src/sky-whale.ts';
import { whalePools, whaleRunOf, resetWhaleRuntime, whaleDmg, skyWhaleRivalView, takeRivalHit, setWhaleRival, whaleBusyWithRival, startHatch, startCall, whalePoseDefaults } from '../src/sky-whale-moves.ts';
import { skyWhaleEngaged, openHatchRelease, answerCall, skyWhaleSlain, skyWhaleOutOfReach } from '../src/sky-whale-hooks.ts';
import { payloadCast, payloadHit, payloadTick, payloadState, payloadSource } from '../src/sky-whale-echo.ts';
import { WHALE_SECTIONS, WHALE_MARKS, createWhalePose, whalePose, bodyToWorld, sectionAt } from '../src/sky-whale-rig.ts';
import { drawSkyWhale, drawSkyWhaleGround, drawPayloadRockets, WHALE_DANGER } from '../src/sky-whale-render.ts';
import { whaleMesh, createWhaleTrack, sampleWhale, WHALE_SKELETON, WHALE_BONES, WHALE_CV } from '../src/close-view-beast-sky-whale.ts';
import { CLOSE_VIEW_BEASTS, closeViewSectionBeast } from '../src/close-view-beasts.ts';
import { BEAST_SLOT, boneWorld } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, PACK_KINDS, DANGER, staggerClass } from '../src/monster-pack.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, PASSING, PLACEMENT, ENCOUNTER, beastClaimChance, poolEligible, tuneWorldBeast, POOL_LATE, NEW_BEAST_KIN } from '../src/world-beasts.ts';
import { ECHOES, echoDrop, grantSlainEchoes } from '../src/echoes.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, regionalScale, wayfarerTuned, stalkerBaseVitals, pickMeleeTarget } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { BRUISER_KINDS, tuneBruiser, BRUISER_POWER } from '../src/bruisers.ts';
import { tuneQuestingBeast } from '../src/questing-beast.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the whale'); }; try { return fn(); } finally { Math.random = r; } };
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 16, y: 18 }, dodge: o.dodge }); w.whaleSize = 32; return w; }
function whaleIn(w, o: any = {}) { const e: any = beast(w, SKY_WHALE_KIND, { id: o.id || 'W', x: o.x ?? 12, y: o.y ?? 12, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); if (o.moves) e.packAttacks = o.moves; return e; }
const by = (w, id) => w.hurts.filter((h) => h.source === id);
// One move alone: the whale knows only it, the fight clock past the Great Bomb's wait.
function fire(id, o: any = {}) { const w = world(o), e = whaleIn(w, { moves: [id] }); let markedFirst = false, sawMark = false;
  run(w, o.seconds || 12, (t) => { whaleRunOf(e).fight = 99; if (e.whaleFx?.marks.some((q) => q.on)) sawMark = true; if (sawMark && !w.hurts.length) markedFirst = true; o.each?.(w, e, t); }); return { w, e, markedFirst, sawMark }; }

// ------------------------------------------------------------------------------------------------ the catalogue
test('the catalogue: a world-beast pool member at chance 0, a unique pack entry outside the ordinary roster; every move readable; original words', () => {
  const d = MONSTER_PACK[SKY_WHALE_KIND]; assert.ok(d.unique && d.prototypeOnly && d.noEcho && !PACK_KINDS.includes(SKY_WHALE_KIND)); assert.equal(d.movement, 'fly');
  assert.equal(Object.keys(MONSTER_PACK).at(-1), 'pachy', 'the Pachydomus stays last');
  assert.equal(WORLD_BEASTS[SKY_WHALE_ID], SKY_WHALE_PROFILE); assert.equal(WORLD_BEAST_IDS.filter((id) => !NEW_BEAST_KIN.includes(id) /* the new kin of POOL version 5 (2026-12-29) join after */ && id !== 'rendhorn' /* the Rendhorn (2026-12-31): listed after them, never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).at(-9) /* the five world bosses of POOL version 4 joined last (2026-12-28) */, SKY_WHALE_ID, 'listed last but for the Aeromantle: no older beast loses a claim'); assert.ok(POOL_LATE.includes(SKY_WHALE_ID), 'a late pool member: it takes a section only on its own roll');
  assert.equal(SKY_WHALE_PROFILE.chance, 0, 'adds nothing to any section\'s claim total'); assert.ok(PASSING.not.includes(SKY_WHALE_ID), 'never seen passing (every passer a journey saw is the one it saw)');
  assert.ok(PLACEMENT.bigBeasts.includes(SKY_WHALE_ID)); assert.ok(BEAST_APERTURE[SKY_WHALE_ID] > 0); assert.equal(SKY_WHALE_PROFILE.retreatMoves, 'through');
  for (const at of [[9, 3], [400, 3]]) { const total = WORLD_BEAST_IDS.reduce((n, id) => n + beastClaimChance(id, ...at) * ENCOUNTER.chanceScale, 0); assert.ok(total < .2700001, `${at}: ${total}`); }
  for (const id of SKY_WHALE_MOVES) { const a = ATTACK_MODULES[id]; assert.equal(a, SKY_WHALE_ATTACKS[id]); assert.ok(a.windup >= .8, `${id}: a readable wind-up`); assert.ok(a.name && a.text.length > 30, id); }
  assert.ok(SKY_WHALE_ATTACKS.whaleGreatBomb.windup >= 3.5, 'the Great Bomb\'s long tell'); assert.ok(SKY_WHALE_ATTACKS.whaleGreatBomb.big && SKY_WHALE_ATTACKS.whaleHeavy.big);
  assert.ok(wayfarerTuned({ worldBeast: SKY_WHALE_ID })); assert.equal(staggerClass({ worldBeast: SKY_WHALE_ID }), 'boss');
  const words = JSON.stringify([SKY_WHALE, SKY_WHALE_ATTACKS, SKY_WHALE_PROFILE, d, PAYLOAD_ECHO]);
  assert.ok(!/atomic|nuclear|hiroshima|nagasaki|little boy|fat man|radiation|trefoil|uranium|plutonium|ocb|zeppelin|hindenburg|nautilus|nemo|moby/i.test(words), 'no real weapon and no borrowed name');
});

// ------------------------------------------------------------------------------------------------ telegraphs
test('every move is marked before it lands, lands on a Wayfarer who stays, and misses one who rolls', () => {
  for (const id of SKY_WHALE_MOVES) { if (id === 'whaleFlukeSlam') continue;
    const r = fire(id); assert.ok(by(r.w, id).length > 0, `${id} lands (${r.w.hurts.map((h) => h.source)})`); assert.ok(r.markedFirst, `${id}: marked before the first hurt`);
    const d = fire(id, { dodge: () => true }); assert.equal(by(d.w, id).length, 0, `${id}: a roll takes none of it`); }
  // the Fluke Slam: only while it is low, on a ring behind it
  const w = world({ player: { x: 16, y: 18 } }), e = whaleIn(w, { moves: ['whaleSwoop', 'whaleFlukeSlam'] }); let slamRing = false;
  run(w, 20, () => { whaleRunOf(e).fight = 99; if (e.whaleFx.marks.some((q) => q.on && q.src === 'whaleFlukeSlam')) { slamRing = true; assert.ok(!e.skyHigh, 'slams only low'); w.player.x = e.x - e.whaleHeading.x * SKY_WHALE.slam.back; w.player.y = e.y - e.whaleHeading.y * SKY_WHALE.slam.back; } });
  assert.ok(slamRing && by(w, 'whaleFlukeSlam').length > 0, 'the Fluke Slam marked, then lands');
  assert.equal(WHALE_DANGER.fill, DANGER.fill); assert.equal(WHALE_DANGER.edge, DANGER.edge);
});
test('the Great Bomb: a long, unmistakable tell, a huge ring that she can walk out of; the bay yawns and the bomb is lowered', () => {
  let ring = null, cradle = 0, bay = 0; const stay = fire('whaleGreatBomb', { each: (w, e) => { const q = e.whaleFx.marks.find((m) => m.on && m.kind === 'great'); if (q && !ring) ring = { r: q.r, warn: q.warn }; cradle = Math.max(cradle, e.whaleCradle); bay = Math.max(bay, e.whaleBay); } });
  assert.ok(ring && ring.r >= 4 && ring.warn >= 4.5, `ring ${ring?.r}, ${ring?.warn?.toFixed(2)} s from the mark to the blast`); assert.ok(cradle > .9 && bay > .9, 'bay open, bomb lowered');
  assert.equal(by(stay.w, 'whaleGreatBomb').length, 1); assert.ok(stay.e.whaleFx.clouds.some((q) => q.on && q.big) || stay.w.said.length, 'a cloud rolls up');
  // walking away from the ring's centre from the moment it is marked (at her walking pace, no roll), she is clear when it bursts
  let c = null; const walk = fire('whaleGreatBomb', { each: (w, e) => { const q = e.whaleFx.marks.find((m) => m.on && m.kind === 'great'); if (q && !c) c = { x: q.x, y: q.y }; if (c) { const dx = w.player.x - c.x || .01, dy = w.player.y - c.y, m = Math.hypot(dx, dy), step = 2.4 * w.dt; if (m < SKY_WHALE.greatBomb.r + 1) { w.player.x += dx / m * step; w.player.y += dy / m * step; } } } });
  assert.equal(by(walk.w, 'whaleGreatBomb').length, 0, 'walked out of it');
});
test('the strafing run: a lane marked through her with a short, clear tell; the impacts race down it faster than she can run or roll; then it turns and crosses back over her once; stepping off each lane sideways clears it, running along it does not', () => {
  const A = SKY_WHALE_ATTACKS.whaleGuns, C = SKY_WHALE.guns; assert.ok(A.windup >= .6 && A.windup <= .9, `tell ${A.windup}`); assert.ok(C.speed > 4.8 * 2.5, 'faster than she runs, faster than her roll');
  assert.equal(C.passes, 2, 'a crossing pass'); assert.ok(C.retell >= .5 && C.retell <= .7, `the crossing pass's tell ${C.retell}`); assert.ok(C.turn > .6 && C.turn < 2.2, 'it crosses at a new angle');
  assert.ok(A.active >= C.passes * ((C.before + C.after) / C.speed + C.flight) + (C.passes - 1) * C.retell, 'every lane is raked');
  const lane = (e) => e.whaleFx.marks.find((q) => q.on && q.kind === 'lane' && q.src === 'whaleGuns'), key = (q) => `${q.x.toFixed(3)},${q.y.toFixed(3)},${q.a.toFixed(3)}`; // (beast tells stage 2: a lane is its origin, heading `a` and length `len`)
  // standing still: each lane's rounds land at her feet (a few as the line passes, never a stream); the second lane crosses the first
  // through where she stands
  const seen = new Map(); const stand = fire('whaleGuns', { seconds: 6, each: (w, e) => { const q = lane(e); if (q && !seen.has(key(q))) seen.set(key(q), { dx: Math.cos(q.a) * q.len, dy: Math.sin(q.a) * q.len, px: w.player.x, py: w.player.y, x: q.x, y: q.y }); } });
  const lanes = [...seen.values()], hits = by(stand.w, 'whaleGuns').length; assert.ok(lanes.length >= 2 && hits >= lanes.length && hits <= lanes.length * 8, `${hits} hits over ${lanes.length} lanes`);
  const [l0, l1] = lanes, ang = Math.acos((l0.dx * l1.dx + l0.dy * l1.dy) / Math.hypot(l0.dx, l0.dy) / Math.hypot(l1.dx, l1.dy)); assert.ok(Math.abs(ang - C.turn) < .02, `crossing at ${ang}`);
  const off = Math.abs((l1.px - l1.x) * l1.dy - (l1.py - l1.y) * l1.dx) / Math.hypot(l1.dx, l1.dy); assert.ok(off < .01, 'the crossing lane runs through her');
  // stepping off each lane sideways while it is marked: nothing lands on her
  const stepped = new Set(); const step = fire('whaleGuns', { seconds: 6, each: (w, e) => { const q = lane(e); if (!q || stepped.has(key(q))) return; stepped.add(key(q)); const dx = Math.cos(q.a) * q.len, dy = Math.sin(q.a) * q.len, m = Math.hypot(dx, dy); w.player.x += -dy / m * (C.width + C.r + .6); w.player.y += dx / m * (C.width + C.r + .6); } });
  assert.ok(stepped.size >= 2); assert.equal(by(step.w, 'whaleGuns').length, 0, 'a sidestep clears each lane');
  // running down the lane (away from the whale, at her walk): the line of impacts overtakes her
  const runAlong = fire('whaleGuns', { seconds: 6, each: (w, e) => { const q = lane(e); if (!q) return; const dx = Math.cos(q.a) * q.len, dy = Math.sin(q.a) * q.len, m = Math.hypot(dx, dy); w.player.x += dx / m * 2.4 * w.dt; w.player.y += dy / m * 2.4 * w.dt; } });
  assert.ok(by(runAlong.w, 'whaleGuns').length > 0, 'outrunning it fails');
  // each round stays a blow under the per-blow cap
  assert.equal(SKY_WHALE_POWER.caps.whaleGuns, .09);
});
test('the steam valve: on the crown just behind the head; a charge (the Belly Sweep) opens it to a geyser, the Hushfall\'s wind-up and the Bomb Run vent; it dies away', () => {
  const V = WHALE_MARKS.valve; assert.ok(V[0] > 0 && V[0] < 2.2 && V[2] > .8 && V[1] === 0, 'on the crown behind the head');
  for (const [id, want] of [['whaleSwoop', SKY_WHALE.vent.charge], ['whaleGreatBomb', SKY_WHALE.vent.hush], ['whaleBombRun', SKY_WHALE.vent.run]]) { let top = 0; fire(id, { seconds: 22, each: (w, e) => { top = Math.max(top, Number(e.whaleVent) || 0); } }); assert.ok(Math.abs(top - want) < 1e-9, `${id}: ${top}`); }
  let last = 1; fire('whaleSwoop', { seconds: 22, each: (w, e) => { last = Number(e.whaleVent) || 0; } }); assert.ok(last < .5, 'it closes again');
});
test('homing rockets turn slowly: a late sidestep beats them; their lock chirps first', () => {
  let chirp = 0; const stand = fire('whaleHoming', { each: (w, e) => { const q = e.whaleFx.marks.find((m) => m.on && m.kind === 'lock'); if (q) chirp = Math.max(chirp, q.n); } }); assert.equal(chirp, SKY_WHALE.homing.chirps); assert.ok(by(stand.w, 'whaleHoming').length > 0);
  const side = fire('whaleHoming', { each: (w, e) => { for (const q of e.whaleFx.rockets) if (q.on && q.type === 2 && Math.hypot(q.x - w.player.x, q.y - w.player.y) < 1.6) { w.player.y += 2.4 * w.dt * 1.8; } } });
  assert.ok(by(side.w, 'whaleHoming').length < by(stand.w, 'whaleHoming').length || by(side.w, 'whaleHoming').length === 0, 'a sidestep beats some');
});

// ------------------------------------------------------------------------------------------------ flight, reach, panels
test('it flies high (out of melee reach) and comes low on a rhythm: a swoop after every few moves, a sag at each panel; it climbs again', () => {
  const w = world(), e = whaleIn(w); let high = 0, low = 0, sags = 0, swoops = 0, wasSag = false; const p = SKY_WHALE.panels;
  run(w, 90, (t) => { if (e.skyHigh) high++; else low++; assert.equal(e.aloft, e.skyHigh); if (e.whaleState === 'sag' && !wasSag) sags++; wasSag = e.whaleState === 'sag'; if (e.whaleRun.move === 'whaleSwoop' && e.whaleRun.phase === 'windup' && e.whaleRun.mt > A_win() - .05) swoops++;
    if (t > 20 && t < 20.05) e.hp = e.maxHp * (p.at[0] - .01); if (t > 50 && t < 50.05) e.hp = e.maxHp * (p.at[1] - .01); });
  assert.ok(high > low, 'mostly high'); assert.ok(low / (high + low) > .18 && low / (high + low) < .5, `low a share of the fight ${(low / (high + low)).toFixed(2)}`); assert.equal(sags, 2, 'one sag a panel');
  assert.ok(swoops >= 3, `${swoops} swoops`); assert.equal(e.whalePanels, 2); assert.ok(w.said.includes(SKY_WHALE.text.panel) && w.said.includes(SKY_WHALE.text.climb));
  // a reload counts the panels already gone and never replays a sag
  const w2 = world(), e2 = whaleIn(w2); e2.hp = e2.maxHp * .4; run(w2, 1); assert.equal(e2.whalePanels, 2); assert.notEqual(e2.whaleState, 'sag', 'no sag replayed');
});
const A_win = () => SKY_WHALE_ATTACKS.whaleSwoop.windup;
test('in the game: cruising high, her swings never reach it and auto aim passes it by; low, they do and it is exposed', () => {
  const s: any = freshSave(); s.seed = 'WHALE-REACH'; const g: any = new Game(s, 0); g.rx = 30; g.ry = 2; g.loadArea('overworld', false); g.enemies = [];
  const e: any = createCombatant(SKY_WHALE_KIND, g.player.x + 1, g.player.y, true, []); Object.assign(e, { id: 'world-beast:skyWhale:0', ...whalePoseDefaults(), hp: 1000, maxHp: 1000 }); e.skyHigh = true; g.enemies.push(e);
  assert.equal(g.bodyReach(e), false); assert.ok(skyWhaleOutOfReach(e)); assert.equal(pickMeleeTarget(g.player, g.enemies, g.map, 32, 3)?.e ?? null, null);
  e.skyHigh = false; assert.equal(g.bodyReach(e), true); assert.equal(pickMeleeTarget(g.player, g.enemies, g.map, 32, 3)?.e, e);
  const w = world(), q = whaleIn(w); run(w, .1); assert.equal(q.whaleTaken, 1); q.whaleAlt = .5; run(w, .05); assert.equal(q.whaleTaken, SKY_WHALE_POWER.exposed, 'low: exposed');
});

// ------------------------------------------------------------------------------------------------ determinism, bounds, resume
test('deterministic (no Math.random), bounded pools that never grow, and a varied fight', () => {
  const one = () => noRandom(() => { const w = world(), e = whaleIn(w), log = []; run(w, 70, (t) => { w.player.x = 16 + Math.cos(t * .4) * 4; w.player.y = 17 + Math.sin(t * .4) * 3; const m = e.whaleRun.move; if (m && log.at(-1) !== m + e.whaleRun.seq) log.push(m + e.whaleRun.seq);
    for (const k of ['marks', 'rounds', 'rockets', 'bombs', 'bursts', 'clouds']) assert.equal(e.whaleFx[k].length, SKY_WHALE_CAPS[k], k); if (t > 30 && t < 30.05) e.hp = e.maxHp * .7; });
    return { log, hurts: w.hurts.map((h) => `${h.source}:${h.amount}:${h.t.toFixed(0)}`), at: [e.x.toFixed(4), e.y.toFixed(4), e.whaleAlt.toFixed(4)] }; });
  const a = one(), b = one(); assert.deepEqual(a, b, 'the same fight twice');
  assert.ok(new Set(a.log.map((x) => x.replace(/\d+$/, ''))).size >= 7, `varied: ${[...new Set(a.log.map((x) => x.replace(/\d+$/, '')))]}`);
});
test('exact resume: a reload resumes no move (a sag climbs out); rockets, bombs and clouds already out carry on; it stays in its section', () => {
  const w = world(), e = whaleIn(w, { moves: ['whaleSalvo'] }); for (let i = 0; i < 300 && !(e.whaleFx?.rockets.some((q) => q.on) && e.whaleRun.move); i++) run(w, 1 / 30, () => { whaleRunOf(e).fight = 99; });
  const flying = e.whaleFx.rockets.filter((q) => q.on).length; assert.ok(flying > 0, 'rockets in the air'); assert.ok(e.whaleRun.move);
  const saved = JSON.parse(JSON.stringify(e)); saved.pack = null; resetWhaleRuntime(saved); assert.equal(saved.whaleRun.move, null); assert.equal(saved.whaleBay, 0);
  assert.equal(saved.whaleFx.rockets.filter((q) => q.on).length, flying, 'the rockets come back as they were');
  const w2 = world(), q = { ...saved }; w2.enemies.push(q); run(w2, 2); assert.equal(q.whaleFx.rockets.filter((r) => r.on).length, 0, 'and land on their own');
  const s = JSON.parse(JSON.stringify(e)); s.whaleRun.state = 'sag'; resetWhaleRuntime(s); assert.equal(s.whaleRun.state, 'climb');
  for (let i = 0; i < 300; i++) { run(w, .1); assert.ok(e.x >= 0 && e.y >= 0 && e.x <= 31 && e.y <= 31, 'within its section'); }
});

// ------------------------------------------------------------------------------------------------ the other creature (hooks only)
test('rival hooks: its marks fall on its rival and its blasts strike it; rival blows are capped and never fell it; an ally is never struck', () => {
  const w = world(), e = whaleIn(w, { moves: ['whaleHeavy'] }), rv: any = { id: 'R', x: 8, y: 22, hp: 5000, maxHp: 5000, bodyRadius: .6 }; w.enemies.push(rv);
  assert.ok(setWhaleRival(e, rv)); assert.ok(whaleBusyWithRival(e, w)); const view = skyWhaleRivalView(e, w); assert.ok(view.busy && view.altitude > 0 && Number.isFinite(view.x) && view.alive);
  run(w, 8, () => { whaleRunOf(e).fight = 99; rv.x = 8; rv.y = 22; }); assert.ok(w.creatureHits.some((h) => h.id === 'R'), 'its rocket struck the rival'); assert.ok(e.whaleFx.marks.length);
  const before = e.hp; const took = takeRivalHit(e, 1e9); assert.ok(took <= e.maxHp * SKY_WHALE_POWER.rival.maxShare + 1); for (let i = 0; i < 100; i++) takeRivalHit(e, 1e9); assert.ok(e.hp >= Math.ceil(e.maxHp * SKY_WHALE_POWER.rival.floor) && !e.dead && e.hp < before);
  const w2 = world(), e2 = whaleIn(w2, { moves: ['whaleHeavy'] }), ally: any = { id: 'A', x: 16, y: 18, hp: 5000, maxHp: 5000 }; w2.enemies.push(ally); e2.whaleAllyOf = 'A'; assert.equal(setWhaleRival(e2, ally), false, 'an ally is never its rival');
  run(w2, 8, () => { whaleRunOf(e2).fight = 99; }); assert.ok(!w2.creatureHits.some((h) => h.id === 'A'), 'never strikes its ally'); assert.ok(by(w2, 'whaleHeavy').length > 0, 'it still bombs her');
});
test('the hatch releases once at its beat; a call brings a whale in overhead as an ally; the pairings are rare and deterministic', () => {
  const w = world(), e = whaleIn(w); run(w, .5); const got = []; w.whaleRelease = (q, p) => got.push({ q, p, t: w.now });
  const pt = startHatch(e, w); assert.ok(pt && Number.isFinite(pt.x) && pt.z > 0 && pt.at > w.now); run(w, 4); assert.equal(got.length, 1, 'released once'); assert.ok(Math.abs(got[0].t - pt.at) <= 40, 'when it said'); assert.ok(e.whaleState !== 'hatch');
  const w2 = world(), e2 = whaleIn(w2, { x: 3, y: 3 }); assert.ok(startCall(e2, 20, 20, 'OCT')); assert.equal(e2.whaleAllyOf, 'OCT'); let closest = 99; run(w2, 12, () => { closest = Math.min(closest, Math.hypot(e2.x - 20, e2.y - 20)); }); assert.ok(closest <= 3.05 && e2.aggro, `flew in (${closest.toFixed(2)}) and joined`);
  // the game hooks: answerCall makes one at the far edge when none is here; openHatchRelease with none: null
  const s: any = freshSave(); s.seed = 'WHALE-CALL'; s.perception.aperture = 39652; const g: any = new Game(s, 0); g.rx = 30; g.ry = 2; g.loadArea('overworld', false); g.enemies = [];
  assert.equal(openHatchRelease(g), null); const called = answerCall(g, g.player.x, g.player.y, 'OCT'); assert.ok(isSkyWhale(called) && called.whaleGuest && called.whaleAllyOf === 'OCT' && g.enemies.includes(called));
  const rel = openHatchRelease(g, () => {}); assert.ok(rel && rel.at > 0);
  let n = { released: 0, rivals: 0 }; for (let i = 0; i < 4000; i++) { const k = skySeaPairing('S', `w${i}`, 'whale'); if (k !== 'alone') n[k]++; assert.equal(skySeaPairing('S', `w${i}`, 'whale'), k); } // one table for both beasts (tests/sky-and-sea.test.ts covers the wiring)
  assert.ok(Math.abs(n.released / 4000 - SKY_SEA_PAIRING.perMille.released / 1000) < .015 && Math.abs(n.rivals / 4000 - SKY_SEA_PAIRING.perMille.rivals / 1000) < .015, JSON.stringify(n));
  assert.ok(SKY_SEA_PAIRING.perMille.released + SKY_SEA_PAIRING.perMille.rivals <= 150, 'rare');
});
test('the soundtrack director can tell when a whale is fighting her', () => {
  const g: any = { enemies: [] }; assert.equal(skyWhaleEngaged(g).engaged, false);
  const w = world(), e = whaleIn(w, { moves: ['whaleGreatBomb'] }); g.enemies.push(e); run(w, 6, () => { whaleRunOf(e).fight = 99; }); const v = skyWhaleEngaged(g);
  assert.ok(v.engaged && v.whale === e && typeof v.state === 'string' && v.bomb, JSON.stringify({ ...v, whale: null })); e.retreating = true; assert.equal(skyWhaleEngaged(g).engaged, false);
});

// ------------------------------------------------------------------------------------------------ the game: the pool's claim, tuning, rewards
function claimGame(seed = 'WHALE-0', explored = false) {
  const s: any = freshSave(); s.seed = seed; s.perception.aperture = 39652; s.maxHp = 1e7; const at = [30, 2], key = `${at[0]},${at[1]}`;
  if (explored) { s.atlas = { [key]: { visited: true } }; s.explored = { [key]: true }; }
  const g: any = new Game(s, 0); for (const id of WORLD_BEAST_IDS) { s.worldBeasts[id].cooldown = 1e9; s.worldBeasts[id].active = null; } s.worldBeasts.skyWhale.cooldown = 0; s.worldBeasts.skyWhale.active = { rx: at[0], ry: at[1], tries: 0 };
  g.rx = at[0]; g.ry = at[1]; g.loadArea('overworld', false); return { g, s, e: g.enemies.find((q) => isSkyWhale(q)) };
}
test('in the game: the pool\'s claim brings it on any overworld section, explored before or not; tuned from the Stalker as three Bailiffs', () => {
  for (const explored of [false, true]) { const { g, s, e } = claimGame('WHALE-0', explored); assert.ok(e, `a whale (explored ${explored})`); assert.equal(e.worldBeast, SKY_WHALE_ID); assert.ok(e.boss);
    const ref = stalkerBaseVitals(s, characterStats(s)); assert.ok(Math.abs(e.maxHp - Math.round(ref.hp * SKY_WHALE_POWER.hpShare)) <= 2, `${e.maxHp} against ${ref.hp}`); assert.ok(Math.abs(e.damage - Math.round(ref.damage * SKY_WHALE_POWER.damageShare)) <= 2); }
  assert.ok(poolEligible({ perception: { aperture: 39652 }, seed: 'x' }, SKY_WHALE_ID, 30, 2)); assert.ok(!poolEligible({ perception: { aperture: 0 } }, SKY_WHALE_ID, 30, 2), 'not before its tier');
  // under the Questing Beast's health and blow at every level (a pool member), and as much as the trio's three bodies together (2026-12-19)
  for (const level of [1, 8, 20, 50]) { const s: any = freshSave(); s.level = level; s.statPoints = level - 1; s.maxHp = 60 + (level - 1) * 6; const st = characterStats(s), ref = stalkerBaseVitals(s, st), c: any = tuneWorldBeast(createCombatant(SKY_WHALE_KIND, 0, 0, true, []), s, SKY_WHALE_ID, st), qb: any = createCombatant('questingBeast', 0, 0, true); tuneQuestingBeast(qb, s, st);
    assert.ok(c.maxHp < qb.maxHp && c.damage < qb.damage, `level ${level}: ${c.maxHp}/${c.damage} under the Questing Beast's ${qb.maxHp}/${qb.damage}`);
    const trio = BRUISER_KINDS.reduce((n, k) => n + tuneBruiser(createCombatant(k, 0, 0, false, []), ref).maxHp, 0); assert.ok(Math.abs(c.maxHp - trio) <= 2, `the trio's bodies together: ${c.maxHp} against ${trio}`); }
});
test('its fall pays the world-beast bounty, its salvage once, and Payload Bay (certain on the first, caught up on load); never twice', () => {
  const { g, s, e } = claimGame('WHALE-PAY'); const iron = Number(s.materials?.cinderIron) || 0, dust = Number(s.materials?.lumenDust) || 0, marks = Number(s.currency) || 0;
  e.hp = 0; e.dead = true; g.defeatEnemy(e); assert.ok(s.echoes.owned[PAYLOAD_ECHO_ID], 'Payload Bay'); assert.equal(ECHOES[PAYLOAD_ECHO_ID].name, 'Payload Bay');
  assert.ok(s.materials.cinderIron >= iron + SKY_WHALE_SALVAGE.cinderIron && s.materials.lumenDust >= dust + SKY_WHALE_SALVAGE.lumenDust, 'its salvage (and whatever its finds carry)'); assert.ok(s.currency > marks, 'the bounty'); assert.equal(s.worldBeasts.skyWhale.slain, 1); assert.equal(s.worldBeasts.skyWhale.active, null);
  assert.equal(skyWhaleSlain(g, e), null, 'salvage once a kill'); assert.equal(echoDrop(s, e, true, 1, true), null, 'the Echo once');
  const c: any = freshSave(); c.worldBeasts = { skyWhale: { slain: 1 } }; assert.ok(grantSlainEchoes(c).includes(PAYLOAD_ECHO_ID), 'caught up on load');
});
test('the save: additive at schema 14 (its hunt is save.worldBeasts.skyWhale, normalised in freshSave and migrateSave; unknown fields kept)', () => {
  const f: any = freshSave(); assert.deepEqual(Object.keys(f.worldBeasts.skyWhale).sort(), ['active', 'cooldown', 'cycle', 'escaped', 'slain']);
  const m: any = migrateSave({ ...freshSave(), worldBeasts: { skyWhale: { cycle: 2.7, slain: 1, keepMe: 'x', active: { rx: 3, ry: 4, tries: 1 } } } }); assert.equal(m.version, 14);
  assert.equal(m.worldBeasts.skyWhale.cycle, 2); assert.equal(m.worldBeasts.skyWhale.keepMe, 'x'); assert.deepEqual([m.worldBeasts.skyWhale.active.rx, m.worldBeasts.skyWhale.active.ry], [3, 4]);
  const back: any = deserializeSave(serializeSave(m)); assert.equal(back.worldBeasts.skyWhale.slain, 1);
});

// ------------------------------------------------------------------------------------------------ Payload Bay
function bayGame(owned = true) { const game: any = { save: { echoes: { owned: owned ? { [PAYLOAD_ECHO_ID]: true } : {}, equipped: owned ? [PAYLOAD_ECHO_ID] : [] }, magicSkills: { cooldowns: { 'spell:ember-ring': 5, 'spell:frost': 3 } } }, player: { x: 0, y: 0 }, enemies: [], map: {}, spellCooldownRemaining: 5, defeatEnemy() {} }; return game; }
test('Payload Bay: a cast loads three weapon or tool hits with homing rockets (a share of her spell\'s hit); spell hits and Echo copies never count', () => {
  const g = bayGame(), foe: any = { id: 'f', x: 3, y: 0, hp: 10000, maxHp: 10000 }; g.enemies.push(foe); let t = 1000;
  assert.notEqual(payloadHit(g, foe, 50, t += 100, 'melee'), 'rocket', 'no rockets before a cast');
  assert.ok(payloadCast(g, t, 400)); for (let i = 0; i < 5; i++) payloadHit(g, foe, 50, t += 100, { melee: true }); const S = payloadState(g); assert.equal(S.launched, PAYLOAD_BAY.loads, 'three rockets, no more'); assert.equal(S.loads, 0);
  assert.ok(S.rockets.filter((q) => q.on).every((q) => q.dmg === Math.round(400 * PAYLOAD_BAY.share)));
  for (let i = 0; i < 60; i++) payloadTick(g, 1 / 30, t += 33); assert.equal(foe.hp, 10000 - 3 * Math.round(400 * PAYLOAD_BAY.share), 'each struck its foe (straight to health)'); assert.equal(S.rockets.filter((q) => q.on).length, 0);
  assert.equal(payloadSource({ glyphHost: 'spell' }), false); assert.equal(payloadSource({ melee: true, echo: true }), false); assert.equal(payloadSource({ glyphHost: 'tool' }), true); assert.equal(payloadSource('melee'), true); assert.equal(payloadSource({ aegisReflected: true, melee: true }), false);
  payloadCast(g, t, 400); const before = S.launched; payloadHit(g, foe, 50, t += 100, { glyphHost: 'spell' }); payloadHit(g, foe, 50, t += 100, { melee: true, echo: true }); assert.equal(S.launched, before, 'a spell\'s hit and an Echo copy launch nothing');
  const off = bayGame(false); assert.equal(payloadCast(off, t, 400), false); assert.equal(payloadHit(off, foe, 50, t, 'melee'), null, 'not set: nothing');
  assert.equal(S.rockets.length, PAYLOAD_BAY.pool, 'a fixed pool');
});
test('Payload Bay: every fourth weapon or tool hit trims her spell cooldowns, capped a second', () => {
  const g = bayGame(), foe: any = { id: 'f', x: 3, y: 0, hp: 1e6, maxHp: 1e6 }; let t = 1000;
  for (let i = 0; i < 4; i++) payloadHit(g, foe, 10, t += 100, 'melee'); assert.ok(Math.abs(g.save.magicSkills.cooldowns['spell:ember-ring'] - (5 - PAYLOAD_BAY.trim)) < 1e-9); assert.ok(Math.abs(g.spellCooldownRemaining - (5 - PAYLOAD_BAY.trim)) < 1e-9);
  const g2 = bayGame(); let t2 = 1000; for (let i = 0; i < 40; i++) payloadHit(g2, foe, 10, t2 += PAYLOAD_BAY.gapMs + 1, 'melee'); const sec = (t2 - 1000) / 1000;
  assert.ok(5 - g2.save.magicSkills.cooldowns['spell:ember-ring'] <= PAYLOAD_BAY.trimCap * Math.ceil(sec) + 1e-9, `trimmed ${(5 - g2.save.magicSkills.cooldowns['spell:ember-ring']).toFixed(2)} in ${sec.toFixed(2)} s`);
  assert.ok(PAYLOAD_BAY.share >= .25 && PAYLOAD_BAY.share <= .35, 'a quarter to a third of a spell hit');
});

// ------------------------------------------------------------------------------------------------ the art
const mockCtx = () => { const n = () => {}; return new Proxy({ globalAlpha: 1, setLineDash: n }, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && /^(save|restore|beginPath|moveTo|lineTo|arc|ellipse|fill|stroke|closePath|quadraticCurveTo|fillRect|translate|rotate|scale|setLineDash)$/.test(k) ? n : o[k]), set: (o, k, v) => { o[k] = v; return true; } }); };
test('Standard View: draws in every state and heading, both passes, reduced motion and Close View\'s floor; its Echo\'s rockets too', () => {
  const w = world(), e = whaleIn(w); run(w, 30, (t) => { whaleRunOf(e).fight = 99; if (t > 10 && t < 10.05) e.hp = e.maxHp * .6; });
  for (const pres of [{}, { reduceMotion: true }]) for (let i = 0; i < 8; i++) { e.whaleHeading = { x: Math.cos(i), y: Math.sin(i) }; assert.equal(drawSkyWhale(mockCtx(), e, 48, 1000 + i * 77, 0, 0, pres), true); drawSkyWhaleGround(mockCtx(), e, 48, 1000, { quiet: !!pres.reduceMotion }); drawSkyWhaleGround(mockCtx(), e, 48, 1000, { capture: true }); }
  assert.equal(drawSkyWhale(mockCtx(), { kind: SKY_WHALE_KIND, x: 0, y: 0, hp: 1, maxHp: 1 }, 48, 0, 0, 0, { reduceMotion: true }), true, 'the Bestiary portrait');
  drawPayloadRockets(mockCtx(), [{ on: true, x: 1, y: 1, vx: 1, vy: 0 }], 48, 1000);
});
test('Close View: 40 bones at most, within the beast budget per tier; its bones lie on the shared rig; payloads stand up as its bones', () => {
  assert.ok(WHALE_BONES <= BEAST_SLOT.maxBones, `${WHALE_BONES} bones`);
  for (const tier of ['full', 'balanced', 'low']) { const m = whaleMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier] && m.triangles <= WHALE_CV.triangles[tier], `${tier}: ${m.triangles}`); }
  assert.ok(CLOSE_VIEW_BEASTS[SKY_WHALE_KIND]); assert.ok(closeViewSectionBeast({ worldBeast: SKY_WHALE_ID, hp: 1 }), 'in sight anywhere in its section');
  const w = world(), e = whaleIn(w, { moves: ['whaleBarrage'] }); run(w, 3.5, () => { whaleRunOf(e).fight = 99; }); const tr = createWhaleTrack(), env = { now: 1000, x: e.x + .5, y: e.y + .75, z: 0, scale: 1, tier: 'full' };
  const f = sampleWhale(tr, e, env); assert.ok(f && f.mesh === whaleMesh('full') && f.skin.length >= WHALE_BONES * 12);
  const P = createWhalePose(); whalePose(e, 1, 0, P, 1); P.x = env.x; P.y = env.y; const Q = { x: 0, y: 0, z: 0 }; const sec = sectionAt(WHALE_MARKS.tail.f, { rr: 0, ru: 0, uc: 0 }); bodyToWorld(P, WHALE_MARKS.tail.f, 0, sec.uc, Q);
  const j = boneWorld(tr.pose, 'fins'); assert.ok(Math.hypot(j[0] - Q.x, j[1] - Q.y, j[2] - Q.z) < 1e-6, 'the tail fins on the rig\'s tail stock');
  const live = e.whaleFx.rockets.filter((q) => q.on); assert.ok(live.length > 0); const r0 = boneWorld(tr.pose, 'rocket0'); assert.ok(live.some((q) => Math.hypot(q.x + .5 - r0[0], q.y + .75 - r0[1]) < 1e-6), 'a rocket bone where a rocket flies');
  const f2 = sampleWhale(tr, e, env); assert.equal(f2, f, 'the frame is reused (no allocation)');
});

// ------------------------------------------------------------------------------------------------ power: against the Foundry Bailiffs and the Stalker
const STAGE = { 0: [1, 8, 4, 0], 110: [25, 30, 30, 3255], 1400: [140, 160, 150, 39652] };
function parSave(points) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `BRU-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * .5), V = Math.round(points * .25), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function arenaGame(points, ring) { const s = parSave(points); const g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; return { g, s }; }
// As the Bailiffs' power test duels the trio: the Wayfarer swings at the nearest foe, healed every frame. `ranged`: a build that strikes
// it from range at `ranged` health a second whatever its height (and holds her ground while it is high), on top of her swings.
function duel(points, ring, who, ranged = 0, max = 420) {
  const { g, s } = arenaGame(points, ring), p = g.player; p.x = 12; p.y = 16; const r = beastThreatReference(statPointTotal(s)), share = r.hit / r.strike, q = regionalThreat(g.rx, g.ry); let foes;
  if (who === 'stalker') { const e = g.spawnStalker({ x: 17, y: 16 }, true, 0); e.maxHp = e.hp = Math.round(e.maxHp * share); foes = [e]; }
  else if (who === 'trio') { const ref = stalkerBaseVitals(s, characterStats(s)); foes = BRUISER_KINDS.map((k, i) => { const c: any = createCombatant(k, 17 + (i - 1) * 2.4, 16 + (i % 2) * 2, false, []); Object.assign(c, { id: `TRIO:${i}`, bruTrio: 'TRIO' }); tuneBruiser(c, ref); regionalScale(c, q); c.maxHp = c.hp = Math.round(c.maxHp * share); c.aggro = true; g.enemies.push(c); return c; }); }
  else { const c: any = createCombatant(SKY_WHALE_KIND, 18, 12, true, []); c.id = 'world-beast:skyWhale:0'; tuneWorldBeast(c, s, SKY_WHALE_ID, characterStats(s)); regionalScale(c, q); c.maxHp = c.hp = Math.round(c.maxHp * share); c.aggro = true; g.enemies.push(c); foes = [c]; }
  let now = 1000, t = 0, taken = 0, big = 0; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g);
  g.packHurt = (src, a, o, n) => { const before = p.hp, res = ph(src, a, o, n), lost = Math.max(0, before - p.hp); if (lost > 0) { taken += lost; big = Math.max(big, lost); } return res; };
  const alive = () => foes.filter((e) => !e.dead && e.hp > 0);
  for (; t < max && alive().length; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0;
    const tgt = alive().sort((a, c) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y))[0], dx = tgt.x - p.x, dy = tgt.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (ranged > 0) { tgt.hp -= ranged * dt; if (tgt.hp <= 0 && !tgt.dead) { tgt.dead = true; g.defeatEnemy(tgt); } }
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.6 && !(ranged > 0 && tgt.skyHigh) ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(4, Math.min(27, p.x)); p.y = Math.max(4, Math.min(27, p.y)); }
  return { t, dead: !alive().length, dps: taken / t / maxHp, big: big / maxHp, hp: foes.reduce((n, e) => n + e.maxHp, 0) };
}
for (const [points, ring] of [[0, 20], [110, 120], [1400, 800]]) {
  test(`power at statPoints ${points} (ring ${ring}): the Stalker's health, as the three Foundry Bailiffs together; melee only fells it in its low windows`, { timeout: 420000 }, () => {
    const S = duel(points, ring, 'stalker'), T = duel(points, ring, 'trio'), pace = T.hp / T.t, R = duel(points, ring, 'whale', pace), M = duel(points, ring, 'whale');
    console.log(`  whale ${points}/${ring}: trio ${T.t.toFixed(1)} s ${(T.dps * 100).toFixed(1)}%/s big ${(T.big * 100).toFixed(0)}% | stalker big ${(S.big * 100).toFixed(0)}% | whale (ranged at the trio's pace) ${R.t.toFixed(1)} s ${(R.dps * 100).toFixed(1)}%/s big ${(R.big * 100).toFixed(0)}% | melee only ${M.t.toFixed(1)} s`);
    assert.ok(R.dead && M.dead, 'it falls either way'); assert.ok(Math.abs(R.hp / T.hp - SKY_WHALE_POWER.hpShare / (3 * BRUISER_POWER.hpShare)) < .02, 'its share of the trio\'s health');
    const dps = R.dps / T.dps; assert.ok(dps >= .6 && dps <= 1.35, `damage taken a second ×${dps.toFixed(2)} of the trio's`);
    assert.ok(R.big <= S.big * 1.4 + .06 && M.big <= S.big * 1.4 + .06, `its biggest blow ${(Math.max(R.big, M.big) * 100).toFixed(0)}% against the Stalker's ${(S.big * 100).toFixed(0)}%`);
    assert.ok(M.t >= T.t * .8 && M.t <= T.t * 2, `melee only ×${(M.t / T.t).toFixed(2)} of the trio's fight`); assert.ok(R.t < M.t, 'a ranged build fells it sooner');
  });
}
test('high in the sky, no weapon art reaches it: every blow centred on it that skips bodyReach (Atlas, Hammer and the rest) returns 0 and takes nothing', () => {
  const s = freshSave(); s.seed = 4242; const g: any = new Game(s, 0), e: any = { id: 'W', kind: SKY_WHALE_KIND, worldBeast: SKY_WHALE_ID, x: 5, y: 5, hp: 500, maxHp: 500, skyHigh: true, whaleAlt: SKY_WHALE.alt.cruise };
  for (const fn of ['atlasBlow', 'hammerBlow', 'hammerEcho', 'hammerNova', 'striderBlow', 'whipCrackBlow', 'quandrixBlow', 'moonbeamBlow', 'gourdBlow', 'bladeBlow', 'compassBlow', 'chopBlow']) {
    assert.equal(typeof g[fn], 'function', fn); const before = e.hp; assert.equal(g[fn](e, 50, 1000), 0, fn); assert.equal(e.hp, before, `${fn}: nothing taken`); }
});
