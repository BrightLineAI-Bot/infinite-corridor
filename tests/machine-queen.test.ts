// The Machine Queen (Tim, 2026-12-04): a world beast listed last that claims only vacancies (her row chance is 0), eight telegraphed
// moves, an armour-corroding acid, machine thralls (conversion, arrivals, a bounded escalating spawner that stops when she dies), her
// Echo, her theme and her Close View bodies. Most tests import the modules directly with stub inputs (tests/pachy-harness.ts arena);
// the full Game is used only for one real hunt and one exact resume.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, BEAST_APERTURE, PLACEMENT, PASSING, ENCOUNTER, ensureWorldBeasts, worldBeastFor, passingBeastFor, beastClaimChance, noteSectionVisit, worldBeastSlain, QUEEN_VACANCY, queenVacancy, queenVacancyRoll } from '../src/world-beasts.ts';
import { FAR_REALMS } from '../src/far-realms.ts';
import { QUEEN, QUEEN_KIND, QUEEN_PROFILE, QUEEN_ATTACKS, QUEEN_MOVES, QUEEN_ECHO, queenLive, queenPools, queenBlinkMode, queenBlinkChain, queenFlankAngle, queenTailMode, ensureQueenState, tickCorrosion, corrosionStacks, corrosionArmorCut, corrosionTaken, queenEtch, queenEtchScale } from '../src/machine-queen.ts';
import { THRALL, THRALL_NEVER, thrallEligible, thrallClassOf, thrallTierAt, thrallScale, startThrall, tickThrall, tickQueenSection, reinforcementKind, liveThralls, liveReinforcements, resetThrallRuntime } from '../src/machine-thralls.ts';
import { queenDamageLayers, queenReward } from '../src/machine-queen-hooks.ts';
import { QUEEN_DANGER } from '../src/machine-queen-render.ts';
import { queenMesh, thrallMesh, QUEEN_SKELETON, THRALL_SKELETON } from '../src/close-view-beast-queen.ts';
import { CLOSE_VIEW_BEASTS, closeViewBeastSpec, closeViewBeastEligible } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { MONSTER_PACK, ATTACK_MODULES, PACK_KINDS } from '../src/monster-pack.ts';
import { ECHOES } from '../src/echoes.ts';
import { SONGS, LINER_NOTES, validateSong } from '../src/soundtrack-songs.ts';
import { BOSS_THEMES, bossKey } from '../src/soundtrack-director.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { hashSeed } from '../src/random.ts';

const sectionMap = (kind = 'grass') => ({ tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind, blocked: kind !== 'grass' })), objects: [] });
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Queen'); }; try { return fn(); } finally { Math.random = r; } };

// ------------------------------------------------------------------------------------------------ the row and the vacancy
test('the row: listed last, chance 0 (the pacing sum unchanged), minDepth 6, home on the glass, its numbers from QUEEN_PROFILE, never passing', () => {
  const B = WORLD_BEASTS.machineQueen; assert.equal(WORLD_BEAST_IDS.at(-1), 'machineQueen', 'listed last: every older beast rolls as it did');
  assert.equal(B.kind, QUEEN_KIND); assert.equal(B.chance, 0); assert.equal(B.minDepth, 6); assert.equal(B.home, 'glass');
  for (const k of ['hitsToKill', 'hpPerLevel', 'damageShare', 'speed', 'attackGap', 'staggerResistance']) assert.equal(B[k], QUEEN_PROFILE[k], k);
  for (const at of [[9, 3], [FAR_REALMS.start + 5, 3]]) { const total = WORLD_BEAST_IDS.reduce((n, id) => n + beastClaimChance(id, ...at) * ENCOUNTER.chanceScale, 0); assert.ok(total < .27, `${at}: ${total}`); assert.equal(beastClaimChance('machineQueen', ...at), 0); }
  assert.equal(BEAST_APERTURE.machineQueen, 8); assert.ok(PASSING.not.includes('machineQueen')); assert.ok(PLACEMENT.bigBeasts.includes('machineQueen'));
  const p = freshSave(); p.seed = 'PASS-Q'; ensureWorldBeasts(p); p.perception = { aperture: 1e6 };
  for (let i = 0; i < 2000; i++) assert.notEqual(passingBeastFor(p, sectionMap(), 9 + i, 4, i)?.passingBeast, 'machineQueen');
  assert.ok(MONSTER_PACK.machineQueen.unique && PACK_KINDS.includes('machineQueen')); assert.deepEqual(MONSTER_PACK.machineQueen.attacks, QUEEN_MOVES);
});

test('older beasts claim exactly as before; she takes only vacancies a busy older beast\'s own roll would have claimed', () => {
  const runAt = (base, withQueen) => { const w = freshSave(); w.seed = 'QUEEN-OLD'; ensureWorldBeasts(w); w.perception = { aperture: 1e6 }; const got = [], why = [];
    for (let i = 0; i < 1500; i++) { for (const id of WORLD_BEAST_IDS) { w.worldBeasts[id].active = null; w.worldBeasts[id].cooldown = id === 'machineQueen' ? (withQueen ? 0 : 1e9) : (i % 3 === 0 && id !== 'astralWorm' ? 5 : 0); } w.beastGap = { fresh: 6, recent: [] };
      const rx = base + 7 + (i % 50), ry = 4 + Math.floor(i / 50), busy = WORLD_BEAST_IDS.filter((id) => w.worldBeasts[id].cooldown > 0 && id !== 'machineQueen');
      const vac = queenVacancy(w, rx, ry, busy), q = worldBeastFor(w, sectionMap(), rx, ry); got.push(q ? q.worldBeast : '-'); why.push(vac); }
    return { got, why }; };
  for (const base of [0, FAR_REALMS.start]) { const before = runAt(base, false).got, { got: after, why } = runAt(base, true); let older = 0, hers = 0;
    for (let i = 0; i < before.length; i++) {
      if (before[i] !== '-') { older++; assert.equal(after[i], before[i], `${base}: section ${i}`); continue; }
      if (after[i] === 'machineQueen') { hers++; assert.ok(why[i], 'a vacancy: some busy older beast would have claimed it'); } else assert.equal(after[i], '-'); }
    assert.ok(older > 40, `${older} older claims`); assert.ok(hers > 3, `${base}: ${hers} vacancies taken`); }
  // the vacancy roll is a pure hash of the seed, her cycle and the section
  const s = freshSave(); s.seed = 'VAC'; ensureWorldBeasts(s); assert.equal(queenVacancyRoll(s, 12, 5), (hashSeed('VAC:world-beast:machineQueen:vacancy:v1:0:12:5') % 1000) / 1000);
  assert.equal(QUEEN_VACANCY.share, .5); assert.deepEqual(QUEEN_VACANCY.skip, ['astralWorm']);
  // never at sea, never inside her minDepth
  const sea = freshSave(); sea.seed = 'Q-SEA'; ensureWorldBeasts(sea); sea.perception = { aperture: 1e6 };
  for (let i = 0; i < 400; i++) { for (const id of WORLD_BEAST_IDS) { sea.worldBeasts[id].active = null; sea.worldBeasts[id].cooldown = id === 'machineQueen' ? 0 : 3; } sea.beastGap = { fresh: 6, recent: [] }; assert.notEqual(worldBeastFor(sea, sectionMap('ocean'), 20 + i, 3)?.worldBeast, 'machineQueen'); }
});

test('a walk: she adds meetings only in vacancies, a few per thousand sections, and the union of claims stays inside the rows\' budget', () => {
  const walk = (queen) => { const s = freshSave(); s.seed = 'Q-WALK'; ensureWorldBeasts(s); s.perception = { aperture: 1e6 }; if (!queen) s.worldBeasts.machineQueen.cooldown = 1e12; const met = {};
    for (let i = 0; i < 20000; i++) { const rx = FAR_REALMS.start + 7 + (i % 400), ry = 3 + Math.floor(i / 400); noteSectionVisit(s, `${rx},${ry}`); const q = worldBeastFor(s, sectionMap(), rx, ry); if (q) { met[q.worldBeast] = (met[q.worldBeast] || 0) + 1; worldBeastSlain(s, q.worldBeast); } }
    return met; };
  const a = walk(false), b = walk(true), sum = (o) => Object.values(o).reduce((x, y) => x + y, 0);
  assert.equal(a.machineQueen, undefined); assert.ok(b.machineQueen > 40 && b.machineQueen < 200, `${b.machineQueen}`);
  assert.ok(sum(b) / 20000 < .27 * .5, 'meetings per section far under the pacing bound'); assert.ok(sum(b) < sum(a) * 1.08, `${sum(a)} -> ${sum(b)}`);
});

// ------------------------------------------------------------------------------------------------ the moves (a headless arena)
function fire(id, { seq = 0, seconds = 7, player = { x: 20, y: 22 }, dodge, each } = {}) {
  const w = arena({ player, dodge }), e = beast(w, 'machineQueen', { id: 'mq', hp: 6000, damage: 100 }); run(w, .05);
  const s = e.pack; s.cd = {}; s.gap = 0; s.attack = null; s.seq = seq; for (const k of QUEEN_MOVES) if (k !== id) s.cd[k] = 999;
  const peak = {}; let tele = false, teleBeforeHit = null, started = false;
  run(w, seconds, () => { if (s.attack === id) started = true; if (s.tele) tele = true; if (w.hurts.length && teleBeforeHit === null) teleBeforeHit = tele;
    for (const k of Object.keys(QUEEN.caps)) peak[k] = Math.max(peak[k] || 0, queenLive(e, k)); each?.(w, e, s); });
  return { w, e, s, peak, started, tele, teleBeforeHit };
}
test('eight moves, each in the pack registry with a windup, each telegraphed before it lands, each landing; her pools stay in their caps', () => {
  assert.equal(QUEEN_MOVES.length, 8);
  for (const id of QUEEN_MOVES) { const A = ATTACK_MODULES[id]; assert.ok(A && A.windup > 0 && A.cooldown > 0 && A.damage > 0, id); }
  noRandom(() => { for (const id of QUEEN_MOVES) {
    const player = id === 'queenAcid' ? { x: 20, y: 24 } : id === 'queenChase' ? { x: 20, y: 28 } : id === 'queenTail' ? { x: 22.2, y: 18 } : { x: 20, y: 20.6 };
    const r = fire(id, { player }); assert.ok(r.started, `${id} began`); assert.ok(r.w.hurts.length > 0, `${id} landed`); assert.equal(r.teleBeforeHit, true, `${id}: marked before it landed`);
    for (const [k, cap] of Object.entries(QUEEN.caps)) assert.ok((r.peak[k] || 0) <= cap, `${id} ${k} ${r.peak[k]} > ${cap}`); } });
  assert.equal(QUEEN_DANGER.fill, 'rgba(255,80,190,.18)', 'the shared danger colour');
});
test('the big hits take a third of a strong build or more; the chip moves less (damage multipliers)', () => {
  const big = ['queenGrab', 'queenBlink', 'queenFists', 'queenTail'], chip = ['queenClaw', 'queenAcid', 'queenFrenzy'];
  for (const id of big) assert.ok(QUEEN_ATTACKS[id].damage >= 1, id); for (const id of chip) assert.ok(QUEEN_ATTACKS[id].damage < 1, id);
  assert.ok(QUEEN.acid.pool.share < .2 && QUEEN.claw.hang.share < .5);
});
test('the command grab always lets go: thrown on time, on her death mid-hold, and when the Wayfarer falls', () => {
  const grab = (each) => fire('queenGrab', { player: { x: 20, y: 21 }, seconds: 4, each });
  let held = false; const a = grab((w) => { if (w.heldId) held = true; }); assert.ok(held, 'caught'); assert.equal(a.w.heldId, null, 'thrown'); assert.ok(a.w.hurts.some((h) => h.source === 'queenGrab'));
  const b = grab((w, e) => { if (w.heldId && !e.dead) { e.dead = true; e.hp = 0; } }); assert.equal(b.w.heldId, null, 'let go when she dies');
  const c = grab((w) => { if (w.heldId) w.player.hp = 0; }); assert.equal(c.w.heldId, null, 'let go when the Wayfarer falls');
  const d = fire('queenGrab', { player: { x: 20, y: 21 }, seconds: 4, dodge: (w, o) => !!o.grab }); assert.equal(d.w.heldId, null, 'a dodge slips it'); assert.ok(!d.w.hurts.some((h) => h.source === 'queenGrab'));
});
test('the Shatter Step: below, sky and flank all occur, chains of 1 to 3, the flank comes from a new side, and it lands', () => {
  const modes = new Set(), chains = new Set(), e = { id: 'mq' };
  for (let seq = 0; seq < 200; seq++) { chains.add(queenBlinkChain(e, seq)); for (let i = 0; i < 3; i++) modes.add(queenBlinkMode(e, seq, i)); }
  assert.deepEqual([...modes].sort(), ['below', 'flank', 'sky']); assert.deepEqual([...chains].sort(), [1, 2, 3]);
  const p = { x: 0, y: 0 }, from = { x: 4, y: 0 };
  for (let seq = 0; seq < 100; seq++) { const a = queenFlankAngle(e, seq, 0, from, p), d = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); assert.ok(d >= QUEEN.blink.flank.turn - 1e-9, `${seq}: ${d}`); }
  const r = noRandom(() => fire('queenBlink', { player: { x: 20, y: 24 }, seconds: 6 })); assert.ok(r.w.hurts.some((h) => h.source === 'queenBlink'));
  assert.ok(['stab', 'sweep'].includes(queenTailMode(e, 3)));
});
test('the Twin-Fist ring and the acid pools are jumpable; acid pools stay inside their cap however long she spits', () => {
  const r = fire('queenFists', { player: { x: 20, y: 23 }, seconds: 3 }); assert.ok(r.w.hurts.some((h) => h.source === 'queenFists'));
  const w = arena({ player: { x: 20, y: 25 } }), e = beast(w, 'machineQueen', { id: 'mq', hp: 6000, damage: 100 }); let peak = 0;
  run(w, 60, () => { e.pack.cd.queenAcid = 0; peak = Math.max(peak, queenLive(e, 'pools'), queenLive(e, 'globs')); w.player.hp = 1e6; });
  assert.ok(peak <= Math.max(QUEEN.caps.pools, QUEEN.caps.globs), `${peak}`); assert.equal(queenPools(e).pools.length, QUEEN.caps.pools, 'allocated once');
});

// ------------------------------------------------------------------------------------------------ the armour corrosion
test('corrosion: stacks while in a pool, capped, held then ebbing, and exactly 1 on both layers with no stacks', () => {
  const s = freshSave(); ensureQueenState(s); assert.equal(queenDamageLayers(s).armor, 1); assert.equal(queenDamageLayers(s).taken, 1);
  assert.equal(tickCorrosion(s, true, .1), 1, 'begins'); for (let i = 0; i < 100; i++) tickCorrosion(s, true, .1); assert.equal(corrosionStacks(s), QUEEN.corrosion.max);
  assert.ok(Math.abs(corrosionArmorCut(s) - 6 * .08) < 1e-9 && Math.abs(corrosionTaken(s) - 6 * .03) < 1e-9);
  const L = queenDamageLayers(s); assert.ok(Math.abs(L.armor - .52) < 1e-9 && Math.abs(L.taken - 1.18) < 1e-9);
  tickCorrosion(s, false, QUEEN.corrosion.hold * .9); assert.equal(corrosionStacks(s), QUEEN.corrosion.max, 'held a moment');
  let gone = 0; for (let i = 0; i < 200 && !gone; i++) gone = tickCorrosion(s, false, .1) === -1 ? i : 0; assert.ok(gone > 0); assert.equal(corrosionStacks(s), 0); assert.equal(queenDamageLayers(s).taken, 1);
  // half a stack counts for nothing (whole stacks only)
  tickCorrosion(s, true, .3); assert.ok(corrosionStacks(s) < 1); assert.equal(corrosionTaken(s), 0); assert.equal(queenDamageLayers(s).armor, 1);
});

// ------------------------------------------------------------------------------------------------ the thralls
const foe = (kind, id, extra = {}) => Object.assign(createCombatant(kind, 10, 10, false, []), { id, aggro: false }, extra);
test('who changes and how: size classes by scale, the warden, the exclusions, numbers scaled once and its kind kept', () => {
  assert.equal(thrallClassOf({ scale: .7 }), 'small'); assert.equal(thrallClassOf({ scale: 1 }), 'medium'); assert.equal(thrallClassOf({ scale: 1.6 }), 'large'); assert.equal(thrallClassOf({ scale: .7, fracWarden: true }), 'warden');
  for (const k of ['boss', 'worldBeast', 'questingBeast', 'stalker', 'playerAlly', 'mount', 'illusion', 'unique', 'skirmishId']) { assert.ok(THRALL_NEVER.includes(k), k); assert.equal(thrallEligible({ kind: 'ashling', maxHp: 10, [k]: true }), false, k); }
  assert.equal(thrallEligible({ kind: QUEEN_KIND, maxHp: 10 }), false); assert.equal(thrallEligible({ kind: 'ashling', maxHp: 10 }, new Set(['ashling'])), false);
  const e = foe('ashenHound', 'h'); const hp = e.maxHp, dmg = e.damage, kind = e.kind, cls = thrallClassOf(e); e.hp = Math.round(hp / 2);
  startThrall(e, cls, 0); const k = thrallScale(cls, 0); assert.equal(e.kind, kind, 'its kind kept (quest credit, codex)');
  assert.equal(e.maxHp, Math.round(hp * k.hp)); assert.equal(e.damage, Math.round(dmg * k.damage)); assert.ok(Math.abs(e.hp - e.maxHp / 2) <= 1, 'its wounds kept as a share');
  assert.equal(thrallEligible(e), false, 'never changed twice');
});
test('the escalation table: a tier every 30 s, capped at the last row, each row stronger', () => {
  assert.equal(thrallTierAt(0), 0); assert.equal(thrallTierAt(29.9), 0); assert.equal(thrallTierAt(30), 1); assert.equal(thrallTierAt(1e6), THRALL.escalation.tiers.length - 1);
  const T = THRALL.escalation.tiers; for (let i = 1; i < T.length; i++) for (const k of ['hp', 'damage', 'speed', 'glow', 'plates']) assert.ok(T[i][k] > T[i - 1][k], `${i} ${k}`);
});
function host(enemies, { open = () => true } = {}) {
  const made = [];
  return { made, h: { enemies, player: { x: 16, y: 16, hp: 100 }, dt: .1, save: freshSave(), open, seen: new Set(), seenReady: false, say() {},
    spawn(kind, x, y, id) { const c = foe(kind, id); c.x = x; c.y = y; enemies.push(c); made.push(c); return c; } } };
}
const queenFoe = (extra = {}) => Object.assign({ id: 'world-beast:machineQueen:0', kind: QUEEN_KIND, worldBeast: 'machineQueen', aggro: true, hp: 1000, maxHp: 1000 }, extra);
test('the changes: the creatures present turn one after another (at most three at once); arrivals, summons, packs and a Fracture\'s Warden turn at once', () => {
  const q = queenFoe(), orig = Array.from({ length: 6 }, (_, i) => foe('ashling', `o${i}`)), list = [q, ...orig], { h } = host(list);
  noRandom(() => { tickQueenSection(h); assert.equal(liveThralls(list), 1);
    for (let i = 0; i < 60; i++) { tickQueenSection(h); let changing = 0; for (const e of list) if (e.thrall && e.thrallConv < 1) changing++; assert.ok(changing <= THRALL.convert.at); for (const e of list) if (e.thrall) tickThrall(e, { dt: .1, player: h.player, now: 0, hurt() {}, move() { return true; } }); } });
  assert.equal(liveThralls(list), 6, 'all six changed in time');
  const pack = foe('ashenHound', 'pack-1', { summonedBy: 'someone' }), warden = foe('rootBrute', 'frac-w', { fracWarden: true }); list.push(pack, warden); tickQueenSection(h);
  assert.equal(pack.thrall, thrallClassOf({ scale: pack.scale })); assert.equal(warden.thrall, 'warden'); assert.equal(warden.thrallTime, THRALL.convert.arrive);
  assert.equal(warden.kind, 'rootBrute');
});
test('the spawner: first at 12 s, one every 9 s, never more than 8 live reinforcements (changed creatures do not count), stronger with fight time, and nothing after her death', () => {
  const q = queenFoe(), list = [q], { h, made } = host(list); const t = [];
  noRandom(() => { for (let i = 0; i < 1200; i++) { const n = made.length; tickQueenSection(h); if (made.length > n) t.push(q.queenFight.t); assert.ok(liveReinforcements(list) <= THRALL.spawner.cap); } });
  assert.ok(Math.abs(t[0] - 12) < .11, `${t[0]}`); assert.ok(Math.abs(t[1] - t[0] - 9) < .11); assert.equal(liveReinforcements(list), THRALL.spawner.cap, 'capped');
  assert.ok(made.every((e) => e.thrallReinforce && e.summonedBy === q.id && e.id.startsWith(`${q.id}:thrall:`))); assert.ok(made.at(-1).thrallTier > made[0].thrallTier, 'escalated');
  for (const e of made) { const { kind } = reinforcementKind(q, 0); assert.ok(MONSTER_PACK[kind] === undefined || !MONSTER_PACK[kind].unique); assert.ok(THRALL.spawner.kinds[e.thrall]?.includes(e.kind)); }
  // kill two: the spawner refills to the cap, then she dies and it stops
  made[0].dead = made[1].dead = true; for (let i = 0; i < 200; i++) tickQueenSection(h); assert.equal(liveReinforcements(list), THRALL.spawner.cap);
  q.dead = true; q.hp = 0; const n = made.length; made[2].dead = true; const late = foe('ashling', 'late'); list.push(late);
  for (let i = 0; i < 400; i++) tickQueenSection(h); assert.equal(made.length, n, 'no reinforcement after her death'); assert.equal(late.thrall, undefined, 'nothing changes after her death');
  // reinforcement spots stay inside the section's bounds
  for (const e of made) { assert.ok(e.x >= THRALL.spawner.bounds[0] && e.x <= THRALL.spawner.bounds[1] && e.y >= THRALL.spawner.bounds[0] && e.y <= THRALL.spawner.bounds[1]); }
});
test('class moves are telegraphed and land; a reload drops a move under way', () => {
  for (const [kind, extra, at] of [['ashling', {}, 1.6], ['ashenHound', {}, 1], ['rootBrute', {}, 1.4], ['rootBrute', { fracWarden: true }, 1.5]]) {
    const e = foe(kind, kind, { x: 10, y: 10, ...extra }); startThrall(e, thrallClassOf(e)); e.thrallConv = 1; e.thrallNext = 0;
    const hurts = [], w = { dt: 1 / 30, now: 0, player: { x: 10 + at, y: 10, hp: 100 }, hurt(src, n, o) { hurts.push(o.source); return true; }, move(q, dx, dy) { q.x += dx; q.y += dy; return true; }, shake() {} };
    let warned = false; for (let i = 0; i < 90; i++) { tickThrall(e, w); if (e.thrallAct?.phase === 'warn') warned = true; if (hurts.length) break; }
    assert.ok(warned && hurts.length, `${e.thrall}: ${hurts}`); assert.equal(hurts[0], THRALL.moves[e.thrall].id);
    e.thrallAct.on = true; resetThrallRuntime(e); assert.equal(e.thrallAct.on, false); assert.ok(e.thrallNext >= THRALL.moves[e.thrall].first);
  }
});
test('the spawner\'s cap counts only reinforcements: a section crowded with changed creatures still gets them', () => {
  const q = queenFoe(), orig = Array.from({ length: 12 }, (_, i) => foe('ashling', `c${i}`)), list = [q, ...orig], { h, made } = host(list);
  noRandom(() => { for (let i = 0; i < 400; i++) { tickQueenSection(h); for (const e of list) if (e.thrall) tickThrall(e, { dt: .1, player: h.player, now: 0, hurt() {}, move() { return true; } }); } });
  assert.ok(orig.every((e) => e.thrall), 'every creature present changed'); assert.ok(made.length >= 3, `${made.length}`); assert.ok(liveThralls(list) > THRALL.spawner.cap);
});
test('rewards: a reinforcement pays one mark and a quarter of an ordinary kill\'s experience, whatever its tier', () => {
  const g = new Game(freshSave(), 0); g.save.currency = 0; const xp = [];
  const low = foe('ashling', 'a'); startThrall(low, 'small', 0); low.thrallReinforce = true; const high = foe('ashling', 'b'); startThrall(high, 'small', 4); high.thrallReinforce = true;
  assert.ok(high.maxHp > low.maxHp, 'the higher tier is stronger'); xp.push(queenReward(g, low), queenReward(g, high));
  assert.equal(g.save.currency, 2 * THRALL.reward.marks); assert.equal(xp[0], xp[1]); assert.equal(xp[0], Math.round(10 * THRALL.reward.xp));
});

// ------------------------------------------------------------------------------------------------ her Echo and Close View
test('her Echo, the Queen\'s Etching: marks stack to three, last three seconds, and count half on bosses', () => {
  assert.ok(ECHOES.machineQueen && ECHOES.machineQueen.module === 'queenClaw');
  const f = { id: 'f' }; queenEtch(f, 0); queenEtch(f, 100); queenEtch(f, 200); queenEtch(f, 300); assert.equal(f.queenEtch.n, QUEEN_ECHO.max);
  assert.ok(Math.abs(queenEtchScale(f, 500) - (1 + 3 * QUEEN_ECHO.taken)) < 1e-9); assert.equal(queenEtchScale(f, 300 + QUEEN_ECHO.seconds * 1000 + 1), 1);
  const b = { id: 'b', boss: true }; queenEtch(b, 0); assert.ok(Math.abs(queenEtchScale(b, 10) - (1 + QUEEN_ECHO.taken * QUEEN_ECHO.bigShare)) < 1e-9);
});
test('Close View: her body and the thralls\' within their budgets at every tier; a thrall uses its own body once its change has passed the swap', () => {
  assert.ok(QUEEN_SKELETON.count <= BEAST_SLOT.maxBones || QUEEN_SKELETON.names?.length <= BEAST_SLOT.maxBones);
  for (const tier of ['full', 'balanced', 'low']) { const m = queenMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier], `${tier}: ${m.triangles}`);
    for (const cls of ['small', 'medium', 'large', 'warden']) for (const t of [0, 4]) { const tm = thrallMesh(tier, { thrall: cls, thrallTier: t }); assert.ok(tm.triangles <= BEAST_SLOT.minion.triangles[tier], `${tier} ${cls} ${t}: ${tm.triangles}`); } }
  assert.ok(CLOSE_VIEW_BEASTS.machineQueen && CLOSE_VIEW_BEASTS.machineThrall.minion);
  const e = foe('ashling', 't'); startThrall(e, 'small'); assert.equal(closeViewBeastSpec(e), CLOSE_VIEW_BEASTS.machineThrall); e.hp = e.maxHp;
  e.thrallConv = .2; assert.equal(closeViewBeastEligible(e), false, 'before the swap: its billboard'); e.thrallConv = 1; assert.equal(closeViewBeastEligible(e), true);
});

// ------------------------------------------------------------------------------------------------ the Game: one hunt, one resume
function huntGame(seed, rx0 = 9) {
  for (let ry = 4; ry < 40; ry++) {
    const s = freshSave(); s.seed = seed; ensureWorldBeasts(s); s.perception = { ...(s.perception || {}), aperture: 1e6 };
    for (const id of WORLD_BEAST_IDS) s.worldBeasts[id].cooldown = 1e9;
    s.worldBeasts.machineQueen.cooldown = 0; s.worldBeasts.machineQueen.active = { rx: rx0, ry, tries: 0 };
    const g = new Game(s, 0); g.rx = rx0; g.ry = ry; g.loadArea('overworld');
    const e = g.enemies.find((q) => q.worldBeast === 'machineQueen'); if (e && g.enemies.some((q) => thrallEligible(q))) return { g, s, e };
  }
  return null;
}
test('a real hunt: her theme, the creatures turn (keeping their kinds), the kill pays once and gives her Echo; the save stays additive', () => {
  const h = huntGame('QUEEN-HUNT'); assert.ok(h); const { g, s, e } = h; g.player.hp = g.player.maxHp = s.maxHp = 1e7;
  assert.equal(e.kind, QUEEN_KIND); assert.equal(e.boss, true); assert.equal(BOSS_THEMES[bossKey(e)], 'remaking'); assert.deepEqual(validateSong(SONGS.remaking), []);
  assert.ok(LINER_NOTES.find((n) => n.id === 'remaking'));
  const kinds = new Map(g.enemies.filter((q) => thrallEligible(q)).map((q) => [q.id, q.kind])); e.aggro = true;
  let now = 0; for (let i = 0; i < 150; i++) { now += 1000 / 30; g.update(1 / 30, idle, now); g.player.hp = 1e7; }
  const turned = g.enemies.filter((q) => q.thrall); assert.ok(turned.length > 0, 'some have turned'); for (const q of turned) if (kinds.has(q.id)) assert.equal(q.kind, kinds.get(q.id));
  assert.ok(s.machineQueen.thralls >= turned.filter((q) => !q.thrallReinforce).length);
  const marks = s.currency || 0; e.hp = 0; e.dead = true; g.defeatEnemy(e);
  assert.equal(s.worldBeasts.machineQueen.slain, 1); assert.ok(s.currency > marks); assert.equal(s.echoes.owned.machineQueen, true);
  const after = s.currency; g.defeatEnemy(e); assert.equal(s.currency, after, 'pays once');
  const old = JSON.parse(JSON.stringify(freshSave())); delete old.machineQueen; old.machineQueen = { corrosion: { stacks: 'x' }, later: 5 }; const m = migrateSave(old);
  assert.equal(m.machineQueen.corrosion.stacks, 0); assert.equal(m.machineQueen.later, 5, 'unknown fields kept'); assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(m))).machineQueen, m.machineQueen, 'idempotent');
  assert.deepEqual(freshSave().machineQueen, { v: 1, corrosion: { stacks: 0, quiet: 0 }, thralls: 0, reinforcements: 0 });
});
test('exact resume: thralls come back as thralls (not changed again), reinforcements return within the cap, her corrosion stacks kept', () => {
  const h = huntGame('QUEEN-RESUME'); assert.ok(h); const { g, s, e } = h; g.player.hp = g.player.maxHp = s.maxHp = 1e7; e.aggro = true;
  let now = 0; for (let i = 0; i < 30 * 26; i++) { now += 1000 / 30; g.update(1 / 30, idle, now); g.player.hp = 1e7; e.hp = e.maxHp;
    if (i === 30 * 14) for (const q of g.enemies) if (q.thrall && !q.thrallReinforce && !q.dead && q.thrallConv >= 1) { q.hp = 0; q.dead = true; g.defeatEnemy(q); } } // the Wayfarer clears some room under the cap
  const thralls = g.enemies.filter((q) => q.thrall && !q.dead).map((q) => ({ id: q.id, kind: q.kind, maxHp: q.maxHp, thrall: q.thrall, reinforce: !!q.thrallReinforce }));
  assert.ok(thralls.some((t) => t.reinforce), 'a reinforcement came'); s.machineQueen.corrosion.stacks = 2.5; g.snapshotArea(false);
  const r = new Game(deserializeSave(serializeSave(g.exportSnapshot(now))), now + 500);
  for (const t of thralls) { const b = r.enemies.find((q) => q.id === t.id); assert.ok(b, t.id); assert.equal(b.thrall, t.thrall); assert.equal(b.kind, t.kind); assert.equal(b.maxHp, t.maxHp, 'not scaled again'); assert.ok(!b.thrallAct?.on); }
  assert.ok(liveThralls(r.enemies) <= THRALL.spawner.cap + thralls.filter((t) => !t.reinforce).length); assert.equal(corrosionStacks(r.save), 2.5);
  assert.equal(r.enemies.filter((q) => q.worldBeast === 'machineQueen').length, 1);
});
