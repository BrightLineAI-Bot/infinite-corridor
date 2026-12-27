// The Rite's kin and its ramp (Tim, 2026-12-26: "the Foundry Bailiffs, the crabs, they can start coming in, lower in other waves...
// maybe even weaker versions of the Augerjaw, the fleshy Mire Croc, the Bailiffs, the lemurs... it should push past where you are...
// push to where you are pretty quickly, and then push past where you are by the end"). RITE_KIN (ascendancy.ts): a rite begun now
// (`v` 3) reads its creatures' strength from her stat points (the average build the world beasts read), never the ring or her health,
// ramps it from a little under parity to parity by a third of the way and past it by the end, and brings groups of the notable
// creatures in from the third wave, on a schedule, inside the actor caps. A rite saved burning before keeps its own rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, ECONOMY, characterStats } from '../src/game.ts';
import { snapshotSave, splitSnapshot, assembleSave, validateJourney } from '../src/persistence.ts';
import { ASCENDANCY, RITE_PACE, RITE_KIN, saplingHere, riteKinRamp, riteKinFoe, riteKinGroups, riteKinPick, riteKinHold, riteKinRate, riteKinTrim, ritePaceFoe, riteKey } from '../src/ascendancy.ts';
import { beastThreatReference, statPointTotal, beastHealthTier, reductionGuard } from '../src/stages.ts';
import { regionalThreat } from '../src/world.ts';

const SEED = 'RITE1';
const daisNear = (x0: number, y0: number) => { for (let r = 0; r < 40; r++) for (let dx = -r; dx <= r; dx++) for (const dy of [r - Math.abs(dx), -(r - Math.abs(dx))]) { const x = x0 + dx, y = y0 + dy; if (!saplingHere(SEED, x, y)) continue; const s: any = freshSave(); s.seed = SEED; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); if (g.map.objects.some((o: any) => o.kind === 'saplingDais')) return [x, y]; } return null; };
const NEAR = daisNear(6, 0), FAR = daisNear(260, 0);
// (60 stat points: enough that the reference, not a creature's own native blow, sets every vital)
// These tests hold RITE_KIN's own rules (version 3: a rite saved burning before RITE_ASCENT resumes on them), so each rite here begins at v3 (tests/rite-ascent.test.ts holds v4's).
const at = (spot: any = NEAR, tune: (s: any) => void = () => {}) => { const [x, y] = spot, s: any = freshSave(); s.seed = SEED; s.statPoints = 60; tune(s); const g: any = new Game(s, 0); { const fresh = g.ritePaceFresh.bind(g); g.ritePaceFresh = () => ({ ...fresh(), v: RITE_KIN.version }); } g.rx = x; g.ry = y; g.loadArea('overworld', false); const o = g.map.objects.find((q: any) => q.kind === 'saplingDais'); g.player.x = o.x; g.player.y = o.y + 1; g.player.hp = s.maxHp; return { s, g, o }; };
const begin = (r: any) => { r.g.lastUpdateNow = T0; assert.ok(r.g.interact('begin', r.o.id).ok); return r; };
const T0 = 1000, DT = .1;
const live = (g: any) => g.enemies.filter((e: any) => e.riteFoe && !e.dead && e.hp > 0).sort((a: any, b: any) => (a.id < b.id ? -1 : 1));
function roundTrip(g: any, now: number) {
  const { main, puts } = splitSnapshot(snapshotSave(g.exportSnapshot(now)));
  const v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts))));
  assert.equal(v.health, 'healthy', v.error); return v.save;
}
// A headless rite: `dps` of her damage a second on the foes in id order; she never takes harm (her health held), so only the rite's own rules show.
function play(g: any, { dps, from = 0, secs, t0 = T0, each = null }: any) {
  const out: any = { waves: [], maxAlive: 0, maxKin: 0, maxSlots: 0 }; let n = g.rite.n;
  for (let t = from; t < secs; t = Math.round((t + DT) * 1000) / 1000) {
    const now = t0 + t * 1000; if (!g.rite) break;
    let left = dps * DT; for (const e of live(g)) { if (left <= 0) break; const d = Math.min(left, e.hp); e.hp -= d; left -= d; if (e.hp <= 0) { e.hp = 0; e.dead = true; } }
    g.player.hp = g.save.maxHp; g.riteTick(DT, now); if (!g.rite) break;
    const A = live(g); out.maxAlive = Math.max(out.maxAlive, A.length); out.maxKin = Math.max(out.maxKin, A.filter((e: any) => e.riteKin).length);
    if (g.rite.n !== n) { const fresh = A.filter((e: any) => e.id.startsWith(`rite-${g.rite.n}-`)); out.waves.push({ t, n: g.rite.n, f: (now - g.rite.started) / (RITE_PACE.duration * 1000), count: fresh.length, kin: fresh.filter((e: any) => e.riteKin).map((e: any) => e.riteKin), foes: fresh.map((e: any) => ({ id: e.id, kind: e.kind, kin: e.riteKin || null, rank: e.fracRank || null, hp: e.maxHp, damage: e.damage })) }); n = g.rite.n; }
    if (each) each(g, t);
  }
  return out;
}

test('the ramp: from a little under parity, to parity a third of the way in, past it by the end (data table), and every creature is parity x the ramp', () => {
  const R = RITE_KIN.ramp;
  assert.equal(riteKinRamp(0), R.start); assert.equal(riteKinRamp(R.parityAt), 1); assert.equal(riteKinRamp(1), R.end);
  assert.ok(R.start < 1 && R.start >= .8, 'starts a little below her'); assert.ok(R.end >= 1.3 && R.end <= 1.5, `ends clearly past her (${R.end}x parity)`); assert.ok(R.parityAt <= .34, 'parity by the first third');
  for (let i = 1; i <= 100; i++) assert.ok(riteKinRamp(i / 100) > riteKinRamp((i - 1) / 100), 'always rising');
  const ref = beastThreatReference(460), P = RITE_KIN.parity, mid = riteKinFoe(R.parityAt, ref);
  assert.equal(mid.hp, Math.round(ref.strike * P.hpSecs)); assert.equal(mid.blow, Math.round(ref.toughness * P.blow)); assert.equal(mid.m, 1);
  const end = riteKinFoe(1, ref), start = riteKinFoe(0, ref); assert.ok(Math.abs(end.hp / mid.hp - R.end) < .01 && Math.abs(start.hp / mid.hp - R.start) < .01);
  assert.ok(riteKinFoe(1, ref, 'rare').hp === Math.round(ref.strike * P.hpSecs * R.end * RITE_KIN.rankHits.rare), 'a rare');
  assert.ok(riteKinFoe(1, ref, null, true).hp < end.hp && riteKinFoe(1, ref, null, true).blow < end.blow, 'eased while she struggles');
  // by her stat points: more points, a stronger reference, stronger creatures
  for (const [a, b] of [[20, 110], [110, 460], [460, 1400]]) { const x = riteKinFoe(.5, beastThreatReference(a)), y = riteKinFoe(.5, beastThreatReference(b)); assert.ok(y.hp > x.hp && y.blow > x.blow, `${a} -> ${b} points`); }
});

test('a rite begun now is version 3: its strength is her stat points\' (the world beasts\' reference), never the ring, her health or her guard', () => {
  const near = begin(at(NEAR)), far = begin(at(FAR));
  assert.equal(near.g.rite.v, RITE_KIN.version); assert.equal(RITE_KIN.version, 3);
  const ring = (r: any) => regionalThreat(r.g.rx, r.g.ry).ring; assert.ok(ring(far) - ring(near) > 150 && beastHealthTier(ring(far)) > 1.2, `rings ${ring(near)} and ${ring(far)}`);
  const first = (r: any) => play(r.g, { dps: 0, secs: RITE_PACE.grace + .5 }).waves[0], A = first(near), B = first(far);
  const plain = (w: any) => w.foes.filter((q: any) => !q.rank && !q.kin);
  assert.ok(plain(A).length && plain(B).length);
  const ref = beastThreatReference(statPointTotal(near.s)), eff = (r: any) => r.s.maxHp / (1 - reductionGuard(characterStats(r.s).damageReduction)), want = riteKinFoe(A.f, ref, null, false, null, { effHp: eff(near) }); // (the blow's safety cap: RITE_KIN.cap.blowShare of her effective health)
  for (const q of [...plain(A), ...plain(B)]) { assert.ok(Math.abs(q.hp - want.hp) <= want.hp * .01, `${q.kind}: ${q.hp} against ${want.hp}`); assert.ok(Math.abs(q.damage - want.blow) <= want.blow * .01 + 1, `${q.kind}: blow ${q.damage} against ${want.blow}`); }
  // stat points raise it; her health and guard never raise it (a sturdier Wayfarer with the same points meets the same creatures, its
  // blows at most the reference's: only the safety cap reads her health, and only to hold a blow down)
  const pts = begin(at(NEAR, (s) => { s.statPoints = 300; })), hpy = begin(at(NEAR, (s) => { s.statPoints = 0; s.stats = { ...s.stats, Vigor: (s.stats.Vigor || 1) + 40, Resolve: (s.stats.Resolve || 1) + 20 }; s.equipment.armor = { ...s.equipment.armor, power: 90 }; }));
  const P = plain(first(pts)), H = plain(first(hpy)), free = riteKinFoe(A.f, ref);
  assert.ok(P[0].hp > want.hp * 3, `300 points: ${P[0].hp}`);
  assert.equal(statPointTotal(hpy.s), statPointTotal(near.s)); assert.ok(eff(hpy) > eff(near) * 2, 'sturdier');
  assert.equal(H[0].hp, plain(A)[0].hp, 'the same health'); assert.ok(H[0].damage >= plain(A)[0].damage && H[0].damage <= Math.max(free.blow, 75) + 1, `a blow never past the reference's (${H[0].damage}, ${free.blow})`);
  // and at the end it is clearly past the start
  const run = play(begin(at(NEAR)).g, { dps: 1e7, secs: RITE_PACE.duration - .5 }), hp = (w: any) => plain(w)[0]?.hp;
  const early = run.waves.find((w: any) => hp(w)), late = [...run.waves].reverse().find((w: any) => hp(w));
  assert.ok(hp(late) / hp(early) > RITE_KIN.ramp.end / RITE_KIN.ramp.start * .9, `end ${hp(late)} against start ${hp(early)}`);
});

test('the kin: from the third wave, one group, two from the middle, three in the last third; one group a wave at most; Bailiffs as their trio, lemurs as a band; all five come', () => {
  const K = RITE_KIN.kin;
  // Tim (2026-12-26): "bring more of the tougher creatures late"
  assert.equal(riteKinGroups(K.from - 1, .9), 0, 'none before wave 3'); assert.equal(riteKinGroups(K.from, 0), 1); assert.equal(riteKinGroups(40, .3), 1);
  assert.equal(riteKinGroups(40, .5), 2, 'two from the middle'); assert.equal(riteKinGroups(40, .7), 3, 'three in the last third'); assert.equal(riteKinGroups(40, 1), 3);
  assert.ok(K.schedule[1][1] >= .4 && K.schedule[1][1] <= .55 && Math.abs(K.schedule[2][1] - 2 / 3) < .01, 'the middle and the last third');
  assert.ok(K.schedule.every((q, i) => i === 0 || q[3] >= K.schedule[i - 1][3]), 'more often late, never less');
  assert.equal(K.bodies, 7, 'room for three groups (each body counts 2-4 slots, so fewer actors than the crowd it replaces)');
  // the pick: deterministic, none past the schedule's groups or the body cap, every kind drawn over many waves
  const seen = new Map(); let rolled = 0, tried = 0;
  for (let i = 0; i < 4000; i++) { const n = K.from + (i % 20), a = riteKinPick(`S${i % 13}`, `${i},0`, n, 0, 0, .1); tried++; if (a) { rolled++; seen.set(a, (seen.get(a) || 0) + 1); assert.equal(a, riteKinPick(`S${i % 13}`, `${i},0`, n, 0, 0, .1)); } }
  for (const id of Object.keys(K.kinds)) assert.ok(seen.get(id) > 200, `${id} drawn ${seen.get(id)}`);
  assert.ok(Math.abs(rolled / tried - K.schedule[0][3]) < .05, `a group on ${(rolled / tried).toFixed(2)} of the waves it may`);
  for (let i = 0; i < 500; i++) { assert.equal(riteKinPick('S', `${i},0`, K.from - 1, 0, 0), null, 'not before `from`'); assert.equal(riteKinPick('S', `${i},0`, 99, riteKinGroups(99, .9), 0, .9), null, 'not past the groups'); assert.equal(riteKinPick('S', `${i},0`, 99, 1, 0, .2), null, 'one group early');
    const p = riteKinPick('S', `${i},0`, 99, 0, K.bodies - 1, .9); if (p) assert.equal(K.kinds[p].bodies, 1, 'only one body left: never a trio or a band'); }
  // in the Game: a fast player, a whole rite
  const r = begin(at()), F = play(r.g, { dps: 1e7, secs: RITE_PACE.duration - .5 }), kinWaves = F.waves.filter((w: any) => w.kin.length);
  assert.ok(kinWaves.length >= 5, `${kinWaves.length} waves brought kin`);
  const lateKin = kinWaves.filter((w: any) => w.f >= 2 / 3).length, earlyKin = kinWaves.filter((w: any) => w.f < 1 / 3).length; assert.ok(lateKin > earlyKin, `more kin late (${earlyKin} -> ${lateKin} waves)`);
  assert.ok(kinWaves.every((w: any) => w.n >= K.from), `the first at wave ${kinWaves[0]?.n}`);
  const kinds = new Set(kinWaves.flatMap((w: any) => w.kin)); assert.ok(kinds.size >= 3, [...kinds].join(','));
  for (const w of kinWaves) { const id = w.kin[0], D = K.kinds[id]; assert.ok(w.kin.every((k: string) => k === id), 'one group a wave'); assert.equal(w.kin.length, D.bodies, `${id}: all its bodies`);
    for (const q of w.foes.filter((x: any) => x.kin)) { assert.ok(D.kinds.includes(q.kind), q.kind); assert.equal(q.hp, riteKinFoe(w.f, beastThreatReference(statPointTotal(r.s)), null, false, D).hp, `${q.kind}: the rite's vitals, x its kind's`); } }
  for (const w of F.waves) for (const q of w.foes) if (!q.kin) assert.ok(!K.notInPacks.includes(q.kind), `${q.kind} never in an ordinary pack`);
  const bai = kinWaves.find((w: any) => w.kin[0] === 'bailiffs');
  if (bai) { const trio = r.g.enemies.filter((e: any) => e.riteKin === 'bailiffs'); assert.ok(trio.every((e: any) => e.bruiser && e.dungeonKin && typeof e.bruTrio === 'string' && e.bruTrio.startsWith(`rite:${r.g.rite?.key ?? riteKey(r.g.rx, r.g.ry)}:`)), 'the trio, on the crossings\' tune'); }
});

test('the safety cap: a build under the reference meets creatures capped at its own damage rate (once read), a strong one never; no blow past its share of her effective health', () => {
  const C = RITE_KIN.cap, ref = beastThreatReference(460), T = RITE_PACE.rate;
  assert.ok(C.hpSecs > 0 && C.hpSecs < RITE_KIN.parity.hpSecs && C.blowShare > 0 && C.blowShare < 1);
  const weak = riteKinFoe(.5, ref, null, false, null, { rate: 1000, effHp: 1e9 }), free = riteKinFoe(.5, ref);
  assert.ok(weak.capped && weak.hp === Math.round(1000 * C.hpSecs) && weak.blow === free.blow, `capped at her rate (${weak.hp})`);
  assert.equal(riteKinFoe(.5, ref, 'rare', false, null, { rate: 1000 }).hp, Math.round(1000 * C.hpSecs * RITE_KIN.rankHits.rare), 'a rare stays that much above');
  assert.equal(riteKinFoe(.5, ref, null, false, RITE_KIN.kin.kinds.landCrab, { rate: 1000 }).hp, Math.round(1000 * C.hpSecs * RITE_KIN.kin.kinds.landCrab.hp), 'and a crab');
  const strong = riteKinFoe(1, ref, null, false, null, { rate: ref.strike * 5, effHp: ref.toughness }); assert.ok(!strong.capped && strong.hp === riteKinFoe(1, ref).hp && strong.blow === riteKinFoe(1, ref).blow, 'a build at the reference: untouched');
  const glass = riteKinFoe(1, ref, null, false, null, { effHp: 1000 }); assert.ok(glass.capped && glass.blow === Math.round(1000 * C.blowShare), 'a glass build: its blow held');
  assert.equal(riteKinRate(500, { rate: 99, rateW: 1, fought: T.trust - .1 }), null, 'no reading before trust s of fighting');
  assert.equal(riteKinRate(500, { rate: 5000, rateW: 1, fought: T.trust }), 5000); assert.equal(riteKinRate(500, { rate: 1, rateW: 1, fought: 99 }), 500 * T.floor, 'never under the floor of her build');
  const e = { maxHp: 10000, hp: 5000, riteCapK: 2 }; assert.ok(riteKinTrim(e, 1000) && e.maxHp === Math.round(1000 * C.hpSecs * 2) && e.hp === Math.round(e.maxHp / 2), 'trimmed, its wounds as a share'); assert.ok(!riteKinTrim({ maxHp: 100, hp: 100, riteCapK: 1 }, 1000));
  // in the Game: a weak build at many stat points (a strong reference) deals 300 a second; a strong one, millions
  const tune = (s: any) => { s.statPoints = 400; }, slow = begin(at(NEAR, tune)), fast = begin(at(NEAR, tune)), refG = beastThreatReference(statPointTotal(slow.s));
  let over = 0, checked = 0; const S = play(slow.g, { dps: 300, secs: 120, each: (g: any) => { if (!(g.rite.fought >= T.trust + 1)) return; const rate = riteKinRate(g.riteGear(), g.rite); for (const q of live(g)) { if (!q.riteCapK) continue; checked++; if (q.maxHp > rate * C.hpSecs * q.riteCapK * 1.6 + 2) over++; } } });
  assert.ok(checked > 50 && over === 0, `every creature held near her rate once read (${over} of ${checked} over)`);
  const after = S.waves.filter((w: any) => w.t > T.trust + 2).flatMap((w: any) => w.foes.filter((q: any) => !q.kin)); assert.ok(after.length && after.every((q: any) => q.hp < riteKinFoe(.1, refG).hp / 3), 'far under the reference\'s parity');
  const F = play(fast.g, { dps: 1e7, secs: 120 }); let uncapped = 0, all = 0;
  for (const w of F.waves) for (const q of w.foes) if (!q.kin) { all++; if (q.hp >= riteKinFoe(w.f, refG, q.rank).hp * .99) uncapped++; }
  assert.ok(all > 50 && uncapped === all, `a strong build is never capped (${uncapped} of ${all})`);
});

test('the caps: never more than RITE_PACE.cap alive, a wave past perWave, nor the kin past their bodies, however fast or slow she is', () => {
  const K = RITE_KIN.kin;
  for (const dps of [1e7, 4000, 0]) {
    const r = begin(at()); if (dps === 0) r.g.rite.tempo = RITE_PACE.tempo.max;
    let slotsMax = 0; const F = play(r.g, { dps, secs: RITE_PACE.duration - .5, each: (g: any) => { const L = live(g); slotsMax = Math.max(slotsMax, L.reduce((a: number, e: any) => a + (e.riteSlots || 1), 0)); } });
    assert.ok(F.maxAlive <= RITE_PACE.cap, `${dps}: ${F.maxAlive} alive`); assert.ok(F.waves.every((w: any) => w.count <= RITE_PACE.perWave), `${dps}: a wave of ${Math.max(...F.waves.map((w: any) => w.count))}`);
    assert.ok(F.maxKin <= K.bodies, `${dps}: ${F.maxKin} kin bodies`); assert.ok(slotsMax <= Math.max(RITE_PACE.cap, RITE_PACE.alive[1] * RITE_PACE.tempo.max) + 6, `${dps}: ${slotsMax} slots`);
    assert.ok(r.g.enemies.filter((e: any) => !e.dead).length <= 40, `${dps}: ${r.g.enemies.filter((e: any) => !e.dead).length} actors standing in all`);
  }
});

test('exact resume mid-rite: saved with its kin standing, reloaded, it carries on the same; a rite saved at version 2 resumes on version 2\'s rules', () => {
  const a = begin(at()); play(a.g, { dps: 3e5, secs: 80 });
  let tries = 0; while (!a.g.enemies.some((e: any) => e.riteKin && !e.dead && e.hp > 0) && tries++ < 40) play(a.g, { dps: 3e5, from: 80 + tries - 1, secs: 80 + tries });
  const t = 80 + tries, now = T0 + t * 1000, kin = live(a.g).filter((e: any) => e.riteKin); assert.ok(kin.length, 'kin standing at the save');
  const saved = roundTrip(a.g, now), later = 9e6, h: any = new Game(structuredClone(saved), later);
  assert.equal(h.rite.v, RITE_KIN.version);
  const back = live(h).filter((e: any) => e.riteKin), pick = (e: any) => [e.id, e.kind, e.riteKin, e.riteSlots, e.riteKinShare, e.maxHp, e.hp, e.damage, e.bruTrio ?? null, e.croc ?? null, e.landCrab ?? null];
  assert.deepEqual(back.map(pick), kin.map(pick), 'the kin as they were');
  for (const k of ['rate', 'rateW', 'fought', 'hits', 'tempo', 'waveN', 'hurt', 'refill', 'eased', 'n']) assert.equal(h.rite[k], a.g.rite[k], k);
  h.player.x = a.g.player.x; h.player.y = a.g.player.y; a.g.riteTick(0, now); h.riteTick(0, later);
  const strip = (r: any) => r.waves.map((q: any) => ({ ...q, t: Math.round(q.t * 10), f: Math.round(q.f * 1000) }));
  const A = play(a.g, { dps: 3e5, from: t, secs: t + 60 }), H = play(h, { dps: 3e5, from: t, secs: t + 60, t0: later - t * 1000 });
  assert.ok(A.waves.length > 2); assert.deepEqual(strip(H), strip(A), 'the same waves, kin and all, after the reload');
  // a rite begun at version 2 (RITE_PACE) and saved burning keeps RITE_PACE's strength and no kin when it resumes
  const o = at(); const fresh = o.g.ritePaceFresh.bind(o.g); o.g.ritePaceFresh = () => ({ ...fresh(), v: RITE_PACE.version }); begin(o); play(o.g, { dps: 3e5, secs: 30 });
  const old = roundTrip(o.g, T0 + 30000), q: any = new Game(structuredClone(old), 5e6); assert.equal(q.rite.v, RITE_PACE.version);
  q.player.x = o.g.player.x; q.player.y = o.g.player.y;
  const Q = play(q, { dps: 3e5, from: 30, secs: 200, t0: 5e6 - 30000 }), tier = beastHealthTier(regionalThreat(q.rx, q.ry).ring);
  assert.ok(Q.waves.length > 5 && Q.waves.every((w: any) => !w.kin.length), 'no kin in an old rite');
  for (const w of Q.waves) for (const e of w.foes.filter((x: any) => !x.rank)) { const s = ritePaceFoe(w.f, q.riteRateNow(), null, tier); assert.ok(s && e.hp >= 1, 'version 2\'s health'); }
  assert.ok(Q.waves.some((w: any) => w.foes.some((x: any) => !x.rank && x.hp !== riteKinFoe(w.f, beastThreatReference(statPointTotal(q.save))).hp)), 'not version 3\'s');
});

test('rewards unchanged: a rite kin pays as any rite creature and is never noted felled nor teaches an Echo; the rite\'s tree and bloom pay once as before', () => {
  const r = begin(at()); let got: any = null;
  for (let t = 0; t < 200 && !got; t += 20) { play(r.g, { dps: 3e5, from: t, secs: t + 20 }); got = live(r.g).find((e: any) => e.riteKin); }
  assert.ok(got, 'a kin');
  const s = r.s, before = JSON.stringify([s.bruisers ?? null, s.crocs ?? null, s.landCrab ?? null, s.lemurs ?? null, s.echoes?.owned]);
  for (const e of live(r.g).filter((q: any) => q.riteKin)) { const m0 = s.currency; e.hp = 0; e.dead = true; r.g.defeatEnemy(e); assert.equal(s.currency - m0, ECONOMY.marks.common, `${e.kind}: a rite creature's marks`); assert.ok(!e.noRewards, 'its own flags as they were'); }
  assert.equal(JSON.stringify([s.bruisers ?? null, s.crocs ?? null, s.landCrab ?? null, s.lemurs ?? null, s.echoes?.owned]), before, 'no felled record, no Echo');
  // the hold puts the records back exactly, whatever the hooks wrote
  const z: any = freshSave(); z.crocs = { v: 1, slain: ['a'] }; z.echoes.owned.x = true; const put = riteKinHold(z); z.crocs = { v: 1, slain: ['a', 'b'] }; z.lemurs = { v: 1, slain: ['c'], paid: [] }; z.echoes.owned.landCrab = true; put();
  assert.deepEqual(z.crocs.slain, ['a']); assert.ok(!z.echoes.owned.landCrab && z.echoes.owned.x); assert.equal(z.lemurs?.slain?.length ?? 0, freshSave().lemurs?.slain?.length ?? 0);
  // the rite done: done, ashes, the tree and its bloom as before (ASCENDANCY.viscera, once)
  play(r.g, { dps: 1e7, from: 200, secs: RITE_PACE.duration + 1 }); const rec = s.ascendancy[riteKey(r.g.rx, r.g.ry)];
  assert.ok(rec.done && !r.g.rite && r.g.map.objects.some((o: any) => o.kind === 'riteAshes'), 'done at four minutes');
  assert.equal(ASCENDANCY.viscera, 3);
});
