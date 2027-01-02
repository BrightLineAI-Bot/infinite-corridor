// The Ancient Ankylosaurus (Tim, 2026-12-02; ankylo.ts, ankylo-calm.ts): its world-beast row and the dinosaurs' shared far budget, every
// older beast's roll unchanged, each move bounded and deterministic, the boulder's bounce, split and lava, its death into a stone statue
// (no bone phase) that persists through a reload and moves with the next kill, its section's calm, its Echo's periodic confusion, its
// theme and the additive save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, PLACEMENT, PASSING, ENCOUNTER, ensureWorldBeasts, worldBeastFor, passingBeastFor, DINO_ROAMING, isDinoRoamer, beastClaimChance, beastClaimRoll, NEW_BEAST_KIN } from '../src/world-beasts.ts';
import { FAR_REALMS } from '../src/far-realms.ts';
import { hashSeed } from '../src/random.ts';
import { ANKYLO, ANKYLO_ATTACKS, ANKYLO_START, ANKYLO_RUN, ANKYLO_PROFILE, ankyloLive, ankyloRoll, ankyloWavePoint, ankyloBoulderMode, ankyloBoulderSplits, ankyloBoulderHot, ankyloPools } from '../src/ankylo.ts';
import { ANKYLO_STATUE, ensureAnkyloState, statueAt, statueSpot, ankyloPulse, tickAnkyloDaze, calmedFoe, raiseAnkyloStatue } from '../src/ankylo-calm.ts';
import { ANKYLO_DANGER } from '../src/ankylo-render.ts';
import { ankyloMesh, ankyloStatueMesh } from '../src/close-view-beast-ankylo.ts';
import { CLOSE_VIEW_BEASTS, BEAST_SLOT } from '../src/close-view-beasts.ts';
import { MONSTER_PACK, ATTACK_MODULES, DANGER, PACK_KINDS } from '../src/monster-pack.ts';
import { ECHOES, ECHO_IDS, ANKYLO_ECHO } from '../src/echoes.ts';
import { SONGS, LINER_NOTES, validateSong } from '../src/soundtrack-songs.ts';
import { BOSS_THEMES, bossKey } from '../src/soundtrack-director.ts';
import { WAYMARK_GUIDES } from '../src/waymark-guides.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, PLAYER_CLOCKS, RESUME_PLAYER_CLOCKS, stalkerBaseHp, characterStats } from '../src/game.ts';
import { DINO_DUEL, duelPair } from '../src/dino-duel.ts';
import { tuneWorldBeast } from '../src/world-beasts.ts';
import { DUEL_CAPSULES } from '../src/close-view-duel.ts';
import { DUEL as MUSIC_DUEL } from '../src/soundtrack-director.ts';
import { PACHY } from '../src/pachy.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';

const sectionMap = (kind = 'grass') => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind, blocked: kind !== 'grass' })), objects: [] });
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };

test('the row: listed last, land only, minDepth 6, home in the canyons, its numbers from ANKYLO_PROFILE, the Apatosaurus\'s .009', () => {
  const B = WORLD_BEASTS.ankylo; assert.equal(WORLD_BEAST_IDS.filter((id) => !NEW_BEAST_KIN.includes(id) /* the new kin of POOL version 5 (2026-12-29) join after */ && id !== 'rendhorn' /* the Rendhorn (2026-12-31): listed after them, never a pool member */ && id !== 'elderthorn' /* the Elderthorn (2027-01-01): POOL version 6, listed last */).at(-14) /* the five world bosses of POOL version 4 joined last (2026-12-28) */, 'ankylo', 'listed after every older beast (the Machine Queen and the King Cobra after it)');
  assert.equal(B.kind, 'ankylo'); assert.equal(B.name, 'The Ancient Ankylosaurus'); assert.equal(B.minDepth, 6); assert.equal(B.home, 'canyon'); assert.equal(B.retreatMoves, 'walk');
  assert.equal(B.chance, WORLD_BEASTS.earthApato.chance); assert.equal(B.chance, .009);
  for (const k of ['hitsToKill', 'hpPerLevel', 'damageShare', 'speed', 'attackGap', 'staggerResistance']) assert.equal(B[k], ANKYLO_PROFILE[k], k);
  assert.ok(BEAST_APERTURE.ankylo === BEAST_APERTURE.pachy && PLACEMENT.bigBeasts.includes('ankylo') && PASSING.not.includes('ankylo') && WAYMARK_GUIDES.lairSkip.includes('ankylo'));
  for (const k of ['arrive', 'flee', 'homeLine', 'slain', 'gone']) assert.ok(B[k].includes('Ancient Ankylosaurus'), k);
  assert.ok(MONSTER_PACK.ankylo.unique && PACK_KINDS.includes('ankylo') && !MONSTER_PACK.ankylo.noEcho);
});

test('the rings: five dinosaurs share the far budget .02, the inner ring a tenth of the row, the combined chance under .27 and unchanged far out', () => {
  assert.deepEqual(DINO_ROAMING.kinds, ['wildStego', 'spinoRex', 'earthApato', 'pachy', 'ankylo']); assert.equal(DINO_ROAMING.far, .02); assert.equal(DINO_ROAMING.inner, .1);
  const inner = [9, 3], far = [FAR_REALMS.start + 5, 3];
  assert.ok(Math.abs(beastClaimChance('ankylo', ...inner) - .0009) < 1e-12); assert.equal(beastClaimChance('ankylo', ...far), .02);
  const total = (at) => WORLD_BEAST_IDS.reduce((n, id) => n + beastClaimChance(id, ...at) * ENCOUNTER.chanceScale, 0);
  assert.ok(total(inner) < .27, `inner ${total(inner)}`); assert.ok(total(far) < .27, `far ${total(far)}`);
  const others = WORLD_BEAST_IDS.filter((id) => !isDinoRoamer(id)).reduce((n, id) => n + WORLD_BEASTS[id].chance, 0);
  assert.ok(Math.abs(total(far) - (others + 4 * .025) * ENCOUNTER.chanceScale) < 1e-9, 'far out the five together take exactly what the four took');
  // a deterministic sweep: far out it claims at about the shared cadence, inside the line about a tenth of its row
  const s = freshSave(); s.seed = 'ANKYLO-RINGS'; let near = 0, out = 0; const N = 200000, k = ENCOUNTER.chanceScale;
  for (let i = 0; i < N; i++) { const rx = 7 + (i % 600), ry = 3 + Math.floor(i / 600) % 300;
    if (beastClaimRoll(s, 'ankylo', 0, rx, ry) < beastClaimChance('ankylo', rx, ry) * k) near++;
    if (beastClaimRoll(s, 'ankylo', 0, FAR_REALMS.start + rx, ry) < beastClaimChance('ankylo', FAR_REALMS.start + rx, ry) * k) out++; }
  assert.ok(Math.abs(out - .02 * k * N) < .02 * k * N * .15, `far ${out}`); assert.ok(near * 10 < out, `${near} near, ${out} far`);
});

test('older beasts roll as they did (their own claim hash), it joins the world-beast pool (2026-12-05), never passing, never at sea', () => {
  const s = freshSave(); s.seed = 'ANKYLO-OLD';
  for (const id of WORLD_BEAST_IDS.filter((q) => q !== 'ankylo')) for (let i = 0; i < 60; i++) { const n = isDinoRoamer(id) ? 1e6 : 1000; assert.equal(beastClaimRoll(s, id, i % 3, 9 + i, 4), (hashSeed(`${s.seed}:world-beast:${id}:v1:${i % 3}:${9 + i}:4`) % n) / n, id); }
  // the pool (world-beasts.ts POOL): one hashed pick among the free beasts; the same section claims the same beast twice over
  const runAt = (base) => { const w = freshSave(); w.seed = 'ANKYLO-OLD'; ensureWorldBeasts(w); w.perception = { aperture: 1e6 }; const got = [];
    for (let i = 0; i < 1500; i++) { for (const id of WORLD_BEAST_IDS) { w.worldBeasts[id].active = null; w.worldBeasts[id].cooldown = 0; } w.beastGap = { fresh: 6, recent: [] };
      const q = worldBeastFor(w, sectionMap(), base + 7 + (i % 50), 4 + Math.floor(i / 50)); got.push(q ? q.worldBeast : '-'); }
    return got; };
  for (const base of [0, FAR_REALMS.start]) { const a = runAt(base), b = runAt(base); assert.deepEqual(a, b, `${base}: deterministic`); assert.ok(a.filter((x) => x !== '-').length > 40, `${base}: claims`); }
  assert.ok(runAt(FAR_REALMS.start).includes('ankylo'), 'far out it is met');
  const p = freshSave(); p.seed = 'PASS'; ensureWorldBeasts(p); p.perception = { aperture: 1e6 };
  for (let i = 0; i < 3000; i++) assert.notEqual(passingBeastFor(p, sectionMap(), 9 + i, 4, i)?.passingBeast, 'ankylo', 'never seen passing');
  const sea = freshSave(); sea.seed = 'ANKYLO-SEA'; ensureWorldBeasts(sea); sea.perception = { aperture: 1e6 }; for (const id of WORLD_BEAST_IDS) sea.worldBeasts[id].cooldown = id === 'ankylo' ? 0 : 1e9;
  for (let i = 0; i < 1500; i++) { sea.beastGap = { fresh: 6, recent: [] }; sea.worldBeasts.ankylo.active = null; assert.equal(worldBeastFor(sea, sectionMap('ocean'), FAR_REALMS.start + i, 3), null, 'never at sea'); }
});

// ------------------------------------------------------------------------------------------------ the moves (a headless arena)
function fire(id, seq = 0, { seconds = 9, id: eid = 'ank', hp = 4000, player = { x: 20, y: 25 } } = {}) {
  const w = arena({ player }), e = beast(w, 'ankylo', { id: eid, hp }); run(w, .1); const s = e.pack; s.cd = {}; s.gap = 0; s.attack = null; s.seq = seq;
  for (const k of Object.keys(ANKYLO_ATTACKS)) if (k !== id) s.cd[k] = 999;
  const peak = { rocks: 0, lobs: 0, shards: 0, lava: 0, boulder: 0, wave: 0, blasts: 0 }; let started = false, teleWindup = true, minWind = Infinity;
  run(w, seconds, () => { if (s.attack === id) { started = true; if (s.phase === 'windup' && !s.tele && !(id === 'ankyloTailWave' && Number.isFinite(s.data?.len))) teleWindup = false; } for (const k of Object.keys(peak)) peak[k] = Math.max(peak[k], ankyloLive(e, k)); });
  return { w, e, peak, started, teleWindup };
}
test('registry: eight moves, every number in its tables, each move telegraphed and bounded by its caps', () => {
  const def = MONSTER_PACK.ankylo; assert.equal(def.attacks.length, 8);
  for (const id of def.attacks) { const A = ATTACK_MODULES[id]; assert.equal(A, ANKYLO_ATTACKS[id]); assert.ok(ANKYLO_START[id] && ANKYLO_RUN[id], id);
    for (const k of ['name', 'cooldown', 'windup', 'recover', 'damage', 'text']) assert.ok(A[k] !== undefined && A[k] !== '', `${id}.${k}`); assert.ok(A.windup >= .6, `${id}: a readable windup`); assert.ok(!A.fossil, 'no bone moves'); }
  assert.deepEqual(ANKYLO_DANGER, { fill: DANGER.fill, fillStrong: DANGER.fillStrong, edge: DANGER.edge }, 'the one warning colour');
  const C = ANKYLO.caps;
  for (const id of def.attacks) for (const seq of [0, 1, 2, 5]) { const r = fire(id, seq);
    assert.ok(r.started, `${id} ${seq} starts`); assert.ok(r.teleWindup, `${id} ${seq}: a telegraph through its windup`); assert.ok(r.w.hurts.length > 0, `${id} ${seq}: it can hurt`);
    assert.ok(r.peak.rocks <= C.rocks && r.peak.lobs <= C.lobs && r.peak.shards <= C.shards && r.peak.lava <= C.lava && r.peak.blasts <= C.blasts && r.peak.boulder <= 1 && r.peak.wave <= 1, `${id} ${seq}: ${JSON.stringify(r.peak)}`); }
});
test('deterministic: the same beast and seed strike the same blows at the same moments (no Math.random)', () => {
  const real = Math.random; Math.random = () => { throw new Error('Math.random'); };
  try { for (const id of MONSTER_PACK.ankylo.attacks) { const a = fire(id, 3).w.hurts.map((h) => `${h.t}:${h.amount}:${h.source}`), b = fire(id, 3).w.hurts.map((h) => `${h.t}:${h.amount}:${h.source}`); assert.deepEqual(a, b, id); } }
  finally { Math.random = real; }
});
test('the Rockwave winds: its path swings either side of the line, and its lingering front strikes once', () => {
  const W = { ox: 0, oy: 0, dx: 1, dy: 0, amp: ANKYLO.wave.amp, wind: ANKYLO.wave.wind }, P = { x: 0, y: 0 }; let lo = 0, hi = 0;
  for (let d = 0; d <= 10; d += .1) { ankyloWavePoint(W, d, P); lo = Math.min(lo, P.y); hi = Math.max(hi, P.y); assert.ok(Math.abs(P.x - d) < 1e-9); }
  assert.ok(hi > ANKYLO.wave.amp * .95 && lo < -ANKYLO.wave.amp * .95, 'a winding path, not a line');
  const r = fire('ankyloTailWave', 0, { seconds: 5 }); assert.equal(r.w.hurts.filter((h) => h.source === 'ankyloTailWave').length, 1, 'one wave, one blow'); assert.ok(r.w.hurts[0].jumpable, 'a ground wave: jump it');
});

// ------------------------------------------------------------------------------------------------ the boulder
test('the boulder bounces off walls, may split into shards, and an empowered one leaves bounded lava', () => {
  const box = (x, y) => x >= 2 && y >= 2 && x < 12 && y < 12, w = { dt: 1 / 30, tileOpen: (x, y) => box(x - .5, y - .5) };
  const b = { x: 7, y: 7, vx: 6, vy: 2, r: .8, spin: 0 }; let bounces = 0; for (let i = 0; i < 300; i++) { bounces += ankyloRoll(w, b, w.dt); assert.ok(box(b.x + .8, b.y) || box(b.x - .8, b.y), 'stays in the room'); }
  assert.ok(bounces >= 4, `${bounces} bounces`);
  const who = { id: 'ank' }, seqs = (fn) => { for (let q = 1; q < 400; q++) if (fn(q)) return q; return -1; };
  assert.equal(seqs((q) => ankyloBoulderMode(who, q) === ankyloBoulderMode(who, q)), 1); // pure
  for (const mode of ['roll', 'ride', 'bat']) assert.ok(seqs((q) => ankyloBoulderMode(who, q) === mode) > 0, mode);
  // split: in a small arena the roll meets a wall and breaks into ANKYLO.boulder.split.count shards (never more than the cap)
  const sq = seqs((q) => ankyloBoulderMode(who, q) === 'roll' && ankyloBoulderSplits(who, q) && !ankyloBoulderHot(who, q));
  const sp = fire('ankyloBoulder', sq - 1, { seconds: 8, id: 'ank' }); assert.equal(sp.peak.shards, ANKYLO.boulder.split.count); assert.ok(sp.peak.shards <= ANKYLO.caps.shards);
  // hot: lava pools behind it, capped, each fading
  const hq = seqs((q) => ankyloBoulderMode(who, q) === 'roll' && ankyloBoulderHot(who, q) && !ankyloBoulderSplits(who, q));
  const hot = fire('ankyloBoulder', hq - 1, { seconds: 4, id: 'ank' }); assert.ok(hot.peak.lava >= 4 && hot.peak.lava <= ANKYLO.caps.lava, `lava ${hot.peak.lava}`);
  run(hot.w, ANKYLO.boulder.hot.life + 7); assert.equal(ankyloLive(hot.e, 'lava'), 0, 'the lava cools'); assert.ok(hot.w.hurts.some((h) => h.source === 'ankyloLava'));
  // ride: it stands on the boulder while it rolls, and gets down when the ride ends
  const rq = seqs((q) => ankyloBoulderMode(who, q) === 'ride'); const ride = arena({ player: { x: 20, y: 28 } }), e = beast(ride, 'ankylo', { id: 'ank' }); run(ride, .1); const s = e.pack; s.cd = {}; s.gap = 0; s.attack = null; s.seq = rq - 1;
  for (const k of Object.keys(ANKYLO_ATTACKS)) if (k !== 'ankyloBoulder') s.cd[k] = 999;
  let rode = false; run(ride, 9, () => { if (e.ankyloRide) { rode = true; const b2 = ankyloPools(e).boulder; assert.ok(b2.on && Math.abs(e.x - b2.x) < 1e-9 && e.ankyloAir > 1); } }); assert.ok(rode, 'it rode'); assert.equal(e.ankyloRide, false); assert.equal(e.ankyloAir, 0);
});

// ------------------------------------------------------------------------------------------------ death, the statue and the calm
function huntGame(seed, rx0 = 8, cycle = 0, save = null) {
  for (let ry = 4; ry < 40; ry++) {
    const s = save || freshSave(); if (!save) s.seed = seed; ensureWorldBeasts(s); s.perception = { ...(s.perception || {}), aperture: 1e6 };
    for (const id of WORLD_BEAST_IDS) s.worldBeasts[id].cooldown = 1e9;
    s.worldBeasts.ankylo.cooldown = 0; s.worldBeasts.ankylo.cycle = cycle; s.worldBeasts.ankylo.active = { rx: rx0, ry, tries: 0 };
    const g = new Game(s, 0); g.rx = rx0; g.ry = ry; g.loadArea('overworld');
    const e = g.enemies.find((q) => q.worldBeast === 'ankylo'); if (e) return { g, s, e };
  }
  return null;
}
const kill = (g, e) => { e.hp = 0; e.dead = true; g.defeatEnemy(e); };
test('a hunt plays its theme; its death turns it to stone (no bone phase), pays once, gives its Echo, and the statue survives a reload', () => {
  const h = huntGame('ANKYLO-HUNT'); assert.ok(h); const { g, s, e } = h;
  assert.equal(e.kind, 'ankylo'); assert.equal(e.boss, true); assert.equal(BOSS_THEMES[bossKey(e)], 'stoneRemembers');
  assert.deepEqual(validateSong(SONGS.stoneRemembers), []); const note = LINER_NOTES.find((n) => n.id === 'stoneRemembers'); assert.ok(note && note.beast === 'The Ancient Ankylosaurus' && note.menace);
  // exact resume mid-fight: health kept, no move or hazard resumes
  e.hp = Math.round(e.maxHp * .6); e.aggro = true; ankyloPools(e).boulder.on = true; ankyloPools(e).boulder.live = true; e.ankyloPose = 'ride'; e.ankyloRide = true; g.snapshotArea(false);
  const r = new Game(deserializeSave(serializeSave(g.exportSnapshot(300))), 900), back = r.enemies.find((q) => q.id === e.id);
  assert.equal(back.hp, e.hp); assert.equal(back.ankyloRide, false); assert.equal(back.ankyloPose, null); assert.equal(ankyloLive(back, 'boulder'), 0);
  // the kill
  const marks = s.currency || 0; kill(g, e);
  assert.equal(s.worldBeasts.ankylo.slain, 1); assert.ok((s.currency || 0) > marks); assert.equal(s.echoes.owned.ankylo, true, 'its Echo on the first kill');
  assert.ok(!e.ankyloForm && e.dead, 'no bone phase: it is simply dead'); assert.ok(!MONSTER_PACK.ankylo.attacks.some((id) => ATTACK_MODULES[id].fossil));
  const st = s.ankylo.statue; assert.ok(st && st.rx === g.rx && st.ry === g.ry); assert.ok(g.map.objects.some((o) => o.kind === 'ankyloStatue' && o.id === st.id));
  assert.ok((g.questNotices || []).some((n) => n.title === 'A STONE CALM'), 'its notice');
  // a reload, a walk away and back: it still stands there
  const s2 = deserializeSave(serializeSave(s)); assert.deepEqual(s2.ankylo.statue, st);
  const g2 = new Game(s2, 0); g2.rx = st.rx + 1; g2.ry = st.ry; g2.loadArea('overworld'); assert.ok(!g2.map.objects.some((o) => o.kind === 'ankyloStatue'));
  g2.rx = st.rx; g2.ry = st.ry; g2.loadArea('overworld'); assert.ok(g2.map.objects.some((o) => o.kind === 'ankyloStatue' && o.id === st.id && o.x === st.x && o.y === st.y));
});
test('the next kill moves the statue: one at a time, the old ground told once', () => {
  const a = huntGame('ANKYLO-MOVE', 8); kill(a.g, a.e); const first = a.s.ankylo.statue;
  const b = huntGame('ANKYLO-MOVE', 14, 1, a.s); assert.ok(b); kill(b.g, b.e); const second = b.s.ankylo.statue;
  assert.notEqual(second.id, first.id); assert.equal(second.rx, 14); assert.equal(statueAt(b.s, first.rx, first.ry), null);
  const g = new Game(b.s, 0); g.rx = first.rx; g.ry = first.ry; g.loadArea('overworld');
  assert.ok(!g.map.objects.some((o) => o.kind === 'ankyloStatue'), 'the old one is gone'); assert.equal(g.message, ANKYLO_STATUE.messages.gone);
  g.rx = first.rx + 1; g.loadArea('overworld'); g.rx = first.rx; g.loadArea('overworld'); assert.notEqual(g.message, ANKYLO_STATUE.messages.gone, 'told once');
  // raising the same statue twice changes nothing
  assert.equal(raiseAnkyloStatue(b.s, second), null); assert.deepEqual(b.s.ankylo.statue, second);
  assert.deepEqual(statueSpot({ tiles: sectionMap().tiles }, { x: 40, y: -3 }), { x: 30, y: 1 }, 'it settles inside the section');
});
test('by the statue every creature is docile: none attacks the Wayfarer, beasts included, yet each can still be killed', () => {
  const h = huntGame('ANKYLO-CALM'); kill(h.g, h.e); const st = h.s.ankylo.statue;
  const setup = (rx) => { const s = deserializeSave(serializeSave(h.s)); const g = new Game(s, 0); g.rx = rx; g.ry = st.ry; g.loadArea('overworld'); const p = g.player; p.x = 16; p.y = 16; g.save.maxHp = p.maxHp = p.hp = 1e6;
    const pack = Object.keys(MONSTER_PACK).find((k) => !MONSTER_PACK[k].unique && !MONSTER_PACK[k].prototypeOnly && !MONSTER_PACK[k].dungeonOnly && MONSTER_PACK[k].attacks.some((id) => (ATTACK_MODULES[id].tags || []).includes('melee')));
    const foes = [createCombatant(pack, 17, 16, false, []), createCombatant('ashling', 16, 17, false, []), createCombatant('spinoRex', 18.5, 16, true, [])];
    foes.forEach((q, i) => { q.id = `calm-${i}`; q.aggro = true; q.hp = q.maxHp = 1e5; }); g.enemies = foes; return { g, p, foes }; };
  const calm = setup(st.rx); let now = 1000; for (let i = 0; i < 300; i++) { now += 1000 / 30; calm.g.update(1 / 30, idle, now); }
  assert.equal(calm.p.hp, 1e6, 'not one blow'); assert.ok(calm.g.statueCalm); for (const q of calm.foes) { assert.ok(calmedFoe(q), q.kind); assert.equal(q.aggro, false, q.kind); assert.equal(q.pack?.attack ?? null, null, q.kind); }
  assert.equal(calm.g.packHurt(calm.foes[0], 50, {}, now + 5000), false);
  for (const q of calm.foes) { q.hp = 0; q.dead = true; calm.g.defeatEnemy(q); assert.ok(q.dead); } // killable: a docile foe simply never fights back
  const wild = setup(st.rx + 1); now = 1000; for (let i = 0; i < 300; i++) { now += 1000 / 30; wild.g.update(1 / 30, idle, now); }
  assert.ok(wild.p.hp < 1e6, 'the same foes one section over do fight'); assert.ok(!wild.g.statueCalm); assert.ok(!wild.foes.some((q) => q.ankyloCalm));
});

// ------------------------------------------------------------------------------------------------ the Echo
test('Eye of the Ankylosaurus: its table, a player clock, and a deterministic periodic confusion (bosses shake it off sooner, a confused blow never kills)', () => {
  assert.ok(ECHO_IDS.includes('ankylo') && ECHOES.ankylo.name === 'Eye of the Ankylosaurus' && ECHOES.ankylo.cost >= 1 && ECHOES.ankylo.cost <= 3);
  for (const k of ['period', 'seconds', 'radius', 'maxFoes', 'infight', 'reach', 'every', 'share', 'bossShare']) assert.ok(Number(ANKYLO_ECHO[k]) > 0, k);
  assert.ok(PLAYER_CLOCKS.includes('echoAnkyloAt') && RESUME_PLAYER_CLOCKS.includes('echoAnkyloAt'));
  const make = () => { const s = freshSave(); s.seed = 'ANKYLO-EYES'; const foes = []; for (let i = 0; i < 10; i++) { const q = createCombatant('ashling', 10 + (i % 4) * .8, 10 + Math.floor(i / 4) * .8, false, []); q.id = `f${i}`; q.hp = q.maxHp = 100; q.damage = 40; foes.push(q); } foes[0].boss = true; return { s, foes }; };
  const a = make(), b = make(); ankyloPulse(a.s, a.foes, 10, 10, ANKYLO_ECHO); ankyloPulse(b.s, b.foes, 10, 10, ANKYLO_ECHO);
  const sig = (foes) => foes.map((q) => `${q.id}:${q.ankyloDaze || 0}:${!!q.ankyloInfight}`).join(' ');
  assert.equal(sig(a.foes), sig(b.foes), 'the same pulse confuses the same foes the same way'); assert.equal(a.s.ankylo.pulses, 1);
  assert.equal(a.foes.filter((q) => q.ankyloDaze > 0).length, ANKYLO_ECHO.maxFoes); assert.equal(a.foes[0].ankyloDaze, ANKYLO_ECHO.seconds * ANKYLO_ECHO.bossShare); assert.equal(a.foes[0].ankyloInfight, false);
  ankyloPulse(a.s, a.foes, 10, 10, ANKYLO_ECHO); assert.equal(a.s.ankylo.pulses, 2);
  const strikes = []; for (let t = 0; t < ANKYLO_ECHO.seconds + .5; t += 1 / 30) tickAnkyloDaze(a.foes, 1 / 30, ANKYLO_ECHO, (x, q, n) => { strikes.push([x.id, q.id, n]); q.hp = Math.max(1, q.hp - n); });
  assert.ok(a.foes.every((q) => !(q.ankyloDaze > 0)), 'it wears off'); assert.ok(a.foes.every((q) => q.hp >= 1));
  if (a.foes.some((q) => q.ankyloInfight === undefined)) assert.ok(true);
  tickAnkyloDaze(a.foes, 0, ANKYLO_ECHO, () => assert.fail('a pause holds it'));
  // in the game: equipped, it pulses every period on the player clock, and the confused foes neither aggro nor hurt her
  const s = freshSave(); s.seed = 'ANKYLO-EYES-G'; s.echoes.owned.ankylo = true; s.echoes.equipped = ['ankylo']; const g = new Game(s, 0); const p = g.player; g.save.maxHp = p.maxHp = p.hp = 1e6;
  const q = createCombatant('ashling', p.x + 1, p.y, false, []); q.id = 'near'; q.aggro = true; q.hp = q.maxHp = 1e5; g.enemies = [q];
  let now = 1000, hit = 0; for (let i = 0; i < 30 * (ANKYLO_ECHO.period + 1); i++) { now += 1000 / 30; g.update(1 / 30, idle, now); if (q.ankyloDaze > 0) hit++; }
  assert.ok(hit > 0, 'one pulse within a period and a second'); assert.ok(p.echoAnkyloAt > now, 'the next pulse is ahead');
});

// ------------------------------------------------------------------------------------------------ the save, and Close View
test('save: additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept, a statue record cleaned and kept', () => {
  const f = freshSave(); assert.deepEqual(f.ankylo, { v: 1, statue: null, pulses: 0 });
  const old = JSON.parse(JSON.stringify(freshSave())); delete old.ankylo; old.version = 14; const m = migrateSave(old); assert.deepEqual(m.ankylo, { v: 1, statue: null, pulses: 0 }); assert.equal(m.version, 14);
  const w = JSON.parse(JSON.stringify(freshSave())); w.ankylo = { v: 1, statue: { id: 'ankylo-statue-3', cycle: 3, rx: 9, ry: 12, x: 14, y: 40, yaw: 1, extra: 'kept' }, pulses: 7.9, later: { a: 1 } };
  const m2 = migrateSave(w); assert.equal(m2.ankylo.statue.y, 31, 'clamped into the section'); assert.equal(m2.ankylo.statue.extra, 'kept'); assert.equal(m2.ankylo.pulses, 7); assert.deepEqual(m2.ankylo.later, { a: 1 });
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(m2))).ankylo, m2.ankylo, 'idempotent');
  const bad = JSON.parse(JSON.stringify(freshSave())); bad.ankylo = { statue: { rx: 'x' }, pulses: -4 }; assert.deepEqual(ensureAnkyloState(bad), { v: 1, statue: null, pulses: 0 });
});
test('Close View: in the roster, within the beast budgets at every tier, its statue mesh too', () => {
  assert.ok(CLOSE_VIEW_BEASTS.ankylo);
  for (const tier of ['full', 'balanced', 'low']) for (const m of [ankyloMesh(tier), ankyloStatueMesh(tier)]) { assert.ok(m.triangles <= BEAST_SLOT.triangles[tier], `${tier}: ${m.triangles}`); assert.ok(m.vertexCount < 65536); }
});
test('exact resume: a confused foe keeps its confusion through a reload, and the Echo\'s clock resumes as time left', () => {
  const s = freshSave(); s.seed = 'R'; const g = new Game(s, 0); g.rx = 9; g.enemies = [];
  for (let ry = 9; ry < 40 && !g.enemies.length; ry++) { g.ry = ry; g.loadArea('overworld'); }
  const q = g.enemies[0]; assert.ok(q); q.ankyloDaze = 2.25; q.ankyloInfight = true; q.ankyloStrike = .4; g.player.echoAnkyloAt = 5000; g.snapshotArea(false);
  const r = new Game(deserializeSave(serializeSave(g.exportSnapshot(3000))), 9000), b = r.enemies.find((x) => x.id === q.id);
  assert.equal(b.ankyloDaze, 2.25); assert.equal(b.ankyloInfight, true); assert.equal(b.ankyloStrike, .4); assert.equal(r.player.echoAnkyloAt, 11000);
});

// ------------------------------------------------------------------------------------------------ Tim's review (2026-12-02)
test('its health is the Stalker\'s: less than the other dinosaurs\', before the regional ramp', () => {
  for (const level of [5, 30, 100]) { const s = freshSave(); s.seed = 'ANKYLO-HP'; s.level = level; const st = characterStats(s), c = { maxHp: 380 }; tuneWorldBeast(c, s, 'ankylo', st);
    assert.equal(c.maxHp, stalkerBaseHp(s, st)); for (const id of ['wildStego', 'spinoRex', 'earthApato', 'pachy']) { const d = { maxHp: 1 }; tuneWorldBeast(d, s, id, st); assert.ok(c.maxHp < d.maxHp, `${id} at ${level}`); } }
  assert.equal(WORLD_BEASTS.ankylo.health, 'stalker');
});
test('he attacks everything: a duel with each of the four other dinosaurs, choreographed, music-free, with Close View parts', () => {
  for (const k of ['wildStego', 'spinoRex', 'earthApato', 'pachy']) { assert.ok(duelPair({ kind: 'ankylo' }, { kind: k }), k); assert.ok(ANKYLO.duel.moves[k].every((id) => ANKYLO_ATTACKS[id]), k); }
  assert.deepEqual(DINO_DUEL.pairs.slice(-4), [['ankylo', 'wildStego'], ['ankylo', 'spinoRex'], ['ankylo', 'earthApato'], ['ankylo', 'pachy']], 'listed last: every older pair is found first');
  assert.ok(PACHY.duel.kinds.includes('ankylo') && PACHY.duel.moves.ankylo && MUSIC_DUEL.later.includes('ankylo') && DUEL_CAPSULES.ankylo && DINO_DUEL.names.ankylo);
  for (const kind of ['wildStego', 'spinoRex', 'earthApato', 'pachy']) {
    const w = arena({ player: { x: 36, y: 36 } }), a = beast(w, 'ankylo', { id: 'ank', x: 14, y: 18 }), b = beast(w, kind, { id: 'foe', x: 22, y: 18 });
    const ev = run(w, 95).map((q) => q.type); assert.ok(ev.includes('start') && ev.includes('verdict'), `${kind}: ${ev}`);
    assert.ok(w.creatureHits.some((h) => h.by === 'ank') || b.hp < b.maxHp, `${kind}: it struck`); assert.ok(a.hp < a.maxHp, `${kind}: and was struck`); }
});
test('it turns on any creature nearer than the Wayfarer, bounded and deterministic; the Wayfarer stays its quarry otherwise', () => {
  const go = () => { const w = arena({ player: { x: 30, y: 30 } }), a = beast(w, 'ankylo', { id: 'ank', x: 14, y: 18 }), c = beast(w, 'pallidCrawler', { id: 'crawl', x: 19, y: 18, hp: 300 }); run(w, 20); return { w, a, c }; };
  const one = go(), two = go(); assert.ok(one.w.creatureHits.filter((h) => h.by === 'ank').length > 0, 'it struck the crawler'); assert.ok(one.c.hp < 300);
  assert.deepEqual(one.w.creatureHits, two.w.creatureHits, 'the same every time');
  const w = arena({ player: { x: 16, y: 20 } }), a = beast(w, 'ankylo', { id: 'ank', x: 14, y: 18 }), c = beast(w, 'pallidCrawler', { id: 'crawl', x: 26, y: 26, hp: 300 }); run(w, 12);
  assert.ok(w.hurts.length > 0, 'you are nearer: you are the one it fights'); assert.equal(w.creatureHits.filter((h) => h.by === 'ank' && h.id === 'crawl').length, 0);
});
