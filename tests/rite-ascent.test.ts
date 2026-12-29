// The Rite's ascent (Tim, 2026-12-27: "sometimes it just takes too long to finish the Rite of Ascendancy... it'll do that as rapidly as
// possible, it doesn't have to wait for the 4 minutes"). RITE_ASCENT (ascendancy.ts): a rite begun now (`v` 4) starts its creatures at
// the higher of their world self here and her stat-point parity, ramps their strength by what she fells (never slower than a straight
// climb over four minutes), is fed at x1.5 (done: the ashes, the tree), and if she fights on grows past it until the four minutes are up,
// when one world beast comes at the rite's strength. A rite saved burning before keeps its own rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { snapshotSave, splitSnapshot, assembleSave, validateJourney } from '../src/persistence.ts';
import { RITE_PACE, RITE_KIN, RITE_ASCENT, saplingHere, riteKey, riteAscentStep, riteAscentFloor, riteAscentShare, riteAscentFoe, riteBeastScale, riteBeastPick, riteKinFoe, riteStrengthText } from '../src/ascendancy.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { regionalThreat } from '../src/world.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, tuneWorldBeast } from '../src/world-beasts.ts';

const SEED = 'RITE1', T0 = 1000, DT = .1, A = RITE_ASCENT;
const daisNear = (x0: number, y0: number) => { for (let r = 0; r < 40; r++) for (let dx = -r; dx <= r; dx++) for (const dy of [r - Math.abs(dx), -(r - Math.abs(dx))]) { const x = x0 + dx, y = y0 + dy; if (!saplingHere(SEED, x, y)) continue; const s: any = freshSave(); s.seed = SEED; const g: any = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); if (g.map.objects.some((o: any) => o.kind === 'saplingDais')) return [x, y]; } return null; };
const NEAR = daisNear(50, 0), FAR = daisNear(600, 0);
const at = (spot: any = NEAR, points = 60, v: number | null = null) => { const [x, y] = spot, s: any = freshSave(); s.seed = SEED; s.statPoints = points; const g: any = new Game(s, 0); if (v != null) { const fresh = g.ritePaceFresh.bind(g); g.ritePaceFresh = () => ({ ...fresh(), v }); } g.rx = x; g.ry = y; g.loadArea('overworld', false); const o = g.map.objects.find((q: any) => q.kind === 'saplingDais'); g.player.x = o.x; g.player.y = o.y + 1; g.player.hp = s.maxHp; return { s, g, o, x, y }; };
const begin = (r: any) => { r.g.lastUpdateNow = T0; assert.ok(r.g.interact('begin', r.o.id).ok); return r; };
const live = (g: any) => g.enemies.filter((e: any) => e.riteFoe && !e.dead && e.hp > 0).sort((a: any, b: any) => (a.id < b.id ? -1 : 1));
function roundTrip(g: any, now: number) {
  const { main, puts } = splitSnapshot(snapshotSave(g.exportSnapshot(now)));
  const v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts))));
  assert.equal(v.health, 'healthy', v.error); return v.save;
}
// A headless rite: `dps` of her damage a second on up to `aoe` foes (id order); she never takes harm. Kills go through defeatEnemy (so a beast pays).
function play(g: any, { dps, from = 0, secs, t0 = T0, aoe = 1, each = null }: any) {
  const out: any = { waves: 0, maxAlive: 0, maxKin: 0, kills: 0 }; let n = g.rite?.n;
  for (let t = from; t < secs; t = Math.round((t + DT) * 1000) / 1000) {
    const now = t0 + t * 1000; if (!g.rite) break;
    for (const e of live(g).slice(0, aoe)) { e.hp -= dps * DT; if (e.hp <= 0) { e.hp = 0; e.dead = true; out.kills++; g.defeatEnemy(e); } }
    g.player.hp = g.save.maxHp; g.lastUpdateNow = now; g.riteTick(DT, now); if (!g.rite) break;
    const L = live(g); out.maxAlive = Math.max(out.maxAlive, L.length); out.maxKin = Math.max(out.maxKin, L.filter((e: any) => e.riteKin).length);
    if (g.rite.n !== n) { out.waves++; n = g.rite.n; }
    if (each) each(g, t, now);
  }
  return out;
}
const ring = (r: any) => regionalThreat(r.x, r.y).ring;

test('the table and its pure rules: kills drive the ascent, never under the floor; fed at the target, then unbounded; the pace reads the further share', () => {
  assert.equal(A.version, 4); assert.equal(A.start, 1); assert.equal(A.target, 1.5); assert.equal(A.duration, 180); assert.equal(A.floorSecs, A.duration); assert.equal(RITE_PACE.duration, 240, 'v3 and v2 keep their four minutes');
  assert.equal(riteAscentFloor(0), A.start); assert.equal(riteAscentFloor(A.floorSecs), A.target); assert.equal(riteAscentFloor(A.floorSecs / 2), (A.start + A.target) / 2);
  // no kills: the floor; kills: perKill each (of weight), past the floor
  assert.equal(riteAscentStep(1, 0, 24, .1, false), riteAscentFloor(24));
  assert.ok(Math.abs(riteAscentStep(1.2, 3, 1, .1, false) - (1.2 + 3 * A.perKill)) < 1e-12);
  assert.equal(riteAscentStep(1.49, 50, 10, .1, false), A.target, 'held at the target until fed');
  // fed: on past it, by kills and by time, unbounded
  assert.ok(Math.abs(riteAscentStep(2, 2, 100, .5, true) - (2 + 2 * A.past.perKill + .5 * A.past.perSec)) < 1e-12);
  let s = A.target; for (let i = 0; i < 1000; i++) s = riteAscentStep(s, 1, 100 + i, .1, true); assert.ok(s > 10, `unbounded (${s.toFixed(2)})`);
  assert.equal(riteAscentShare(.1, 1.25, false), .5); assert.equal(riteAscentShare(.8, 1.25, false), .8); assert.equal(riteAscentShare(0, 1, true), 1);
  assert.equal(riteStrengthText(1.3249), '×1.32');
  // a creature: s x the higher of its world self and her parity (held by RITE_KIN.cap as v3's), rank and kin on top
  const ref = beastThreatReference(110), P = RITE_KIN.parity;
  const par = riteAscentFoe(1, ref, { hp: 10, damage: 2 }); assert.equal(par.hp, Math.round(ref.strike * P.hpSecs)); assert.equal(par.blow, Math.round(ref.toughness * P.blow)); assert.equal(par.world, false);
  const big = riteAscentFoe(1.2, ref, { hp: 1e6, damage: 1e4 }); assert.equal(big.hp, Math.round(1e6 * 1.2)); assert.equal(big.blow, Math.round(1e4 * 1.2)); assert.ok(big.world && big.floor === big.hp, 'the world self, when higher');
  assert.equal(riteAscentFoe(1.4, ref, { hp: 1, damage: 1 }, 'rare').hp, Math.round(ref.strike * P.hpSecs * 1.4 * RITE_KIN.rankHits.rare));
  const capped = riteAscentFoe(1.4, ref, { hp: 1, damage: 1 }, null, false, null, { rate: 1000, effHp: 500 }); assert.equal(capped.hp, Math.round(1000 * RITE_KIN.cap.hpSecs)); assert.equal(capped.blow, Math.round(500 * RITE_KIN.cap.blowShare)); assert.ok(capped.capped, 'v3\'s safety cap before the fire is fed');
  const past = riteAscentFoe(3, ref, { hp: 1, damage: 1 }, null, false, null, { rate: 1000, effHp: 500 }); assert.equal(past.hp, Math.round(1000 * RITE_KIN.cap.hpSecs * 2), 'past the target the cap grows with it');
  assert.ok(past.blow <= Math.round(500 * A.blowCeil), 'a blow never past blowCeil of her effective health');
  const worldCap = riteAscentFoe(1.4, ref, { hp: 1e5, damage: 1e3 }, null, false, null, { rate: 10, effHp: 10 }); assert.equal(worldCap.hp, Math.round(1e5 * 1.4), 'the world floor is never capped');
  // the beast's factors, and its pick
  assert.deepEqual(riteBeastScale(A.target), { hp: 1, damage: 1 }); const b3 = riteBeastScale(3); assert.equal(b3.hp, 1 + A.beast.hp); assert.equal(b3.damage, 1 + A.beast.damage);
  // (2026-12-29, edited deliberately: a rite begun now reads RITE_ASCENT.beast v5's `not`, which lets the dinosaurs in; v4's list is
  // `notV4`, kept for a rite begun before. tests/rite-beasts-v5.test.ts holds the rest.)
  assert.equal(riteBeastPick('S', '1,2', 1, [[], ['briarStag', 'wildStego']], A.beast.notV4), 'briarStag', 'the first tier with any; never one of `not`');
  assert.equal(riteBeastPick('S', '1,2', 1, [['wildStego']], A.beast.notV4), null); assert.equal(riteBeastPick('S', '1,2', 1, [['voidWalker']]), null);
  const ids = WORLD_BEAST_IDS.filter((id) => !A.beast.not.includes(id)), seen = new Set(); for (let n = 0; n < 200; n++) seen.add(riteBeastPick('S', `${n},0`, 1, [ids])); assert.ok(seen.size >= ids.length - 1, `the pick spreads (${seen.size} of ${ids.length})`);
  for (const id of ['wildStego', 'spinoRex', 'earthApato', 'pachy', 'ankylo', 'skyWhale', 'greatOctopus', 'crimsonTyrant', 'astralWorm']) assert.ok(A.beast.notV4.includes(id), `${id} never answers a v4 rite`);
  for (const id of ['crimsonTyrant', 'voidWalker', 'gnomon', 'doomChaser', 'psychicCrystal']) assert.ok(A.beast.not.includes(id), `${id} never answers the rite`);
});

test('a rite begun now is version 4 and starts at the world base where it stands, near and far: the higher of the creature\'s world self and her parity', () => {
  assert.ok(NEAR && FAR, 'two daises'); const near = at(NEAR, 0), far = at(FAR, 0); assert.ok(ring(far) > 500 && ring(near) < 80, `rings ${ring(near)} and ${ring(far)}`);
  for (const r of [near, far]) {
    begin(r); assert.equal(r.g.rite.v, 4); assert.equal(r.g.rite.s, A.start); assert.equal(r.g.rite.fed, false);
    play(r.g, { dps: 0, secs: RITE_PACE.grace + .2 }); const foes = live(r.g).filter((e: any) => !e.riteKin && !e.fracRank); assert.ok(foes.length, 'a first wave');
    for (const e of foes) { const self = r.g.scaleToRegion(r.g.createEnemyFromSpawn({ kind: e.kind, x: e.x, y: e.y, id: 'probe', traits: [] }, 'overworld'));
      assert.ok(e.maxHp >= self.maxHp && e.damage >= self.damage, `${e.kind} at ring ${ring(r)}: ${e.maxHp}/${e.damage} against its world self ${self.maxHp}/${self.damage}`);
      assert.ok(e.maxHp <= Math.max(self.maxHp, beastThreatReference(0).strike * RITE_KIN.parity.hpSecs) * r.g.rite.s * 1.02 + 2, 'and no more than s x the higher'); }
  }
  // far out the world self is what sets them for a Wayfarer with few points; near home it is her parity
  const F = live(far.g).find((e: any) => !e.riteKin && !e.fracRank), N = live(near.g).find((e: any) => !e.riteKin && !e.fracRank);
  assert.ok(F.maxHp > N.maxHp * 5, `far ${F.maxHp} against near ${N.maxHp}`);
  // with many points her parity is higher than the world self, and sets them
  const strong = begin(at(NEAR, 400)); play(strong.g, { dps: 0, secs: RITE_PACE.grace + .2 }); const ref = beastThreatReference(statPointTotal(strong.s));
  for (const e of live(strong.g).filter((q: any) => !q.riteKin && !q.fracRank)) assert.ok(Math.abs(e.maxHp - riteAscentFoe(strong.g.rite.s, ref, { hp: 0, damage: 0 }).hp) <= e.maxHp * .01, `${e.kind}: parity ${e.maxHp}`);
});

test('the ramp is driven by kills: a fast hand climbs fast, an idle one only at the floor\'s pace', () => {
  const fast = begin(at()), idle = begin(at()), ref = beastThreatReference(60);
  play(fast.g, { dps: ref.strike * 2, aoe: 3, secs: 15 }); play(idle.g, { dps: 0, secs: 15 });
  assert.ok(Math.abs(idle.g.rite.s - riteAscentFloor(15 - DT)) < .01, `idle: the floor (${idle.g.rite.s})`);
  assert.ok(fast.g.rite.s > idle.g.rite.s + .1, `kills: ${fast.g.rite.s.toFixed(3)} against ${idle.g.rite.s.toFixed(3)}`);
  // frames with nothing felled move only the floor
  const was = fast.g.rite.s; for (const e of live(fast.g)) e.hp = e.maxHp; fast.g.riteTick(DT, T0 + 15100); assert.ok(fast.g.rite.s - was < .001);
  // one creature felled adds perKill x its weight
  const one = live(fast.g).find((e: any) => !e.riteKin && !e.fracRank); const w0 = fast.g.rite.s; one.hp = 0; one.dead = true; fast.g.riteTick(DT, T0 + 15200);
  assert.ok(Math.abs(fast.g.rite.s - w0 - A.perKill) < 1e-9 || fast.g.rite.s === A.target, `+perKill (${(fast.g.rite.s - w0).toFixed(4)})`);
});

test('fed at x1.5: the rite is done (ashes, the record), the waves go on until she raises the tree, and then the fire sinks and its creatures go', () => {
  const r = begin(at()), ref = beastThreatReference(60); let fedAt = null;
  play(r.g, { dps: ref.strike * 2, aoe: 3, secs: 120, each: (g: any, t: number) => { if (g.rite.fed && fedAt == null) fedAt = t; } });
  assert.ok(fedAt != null && fedAt < 60, `fed at ${fedAt} s`); const rec = r.s.ascendancy[riteKey(r.x, r.y)];
  assert.ok(r.g.rite && r.g.rite.fed && rec.done && !rec.risen, 'done, and still burning while she chooses');
  assert.ok(r.g.map.objects.some((o: any) => o.kind === 'riteAshes') && !r.g.map.objects.some((o: any) => o.kind === 'saplingDais'), 'the ashes');
  assert.ok(r.s.narrative?.journal?.some((j: any) => j.recordId === `rite-done:${riteKey(r.x, r.y)}`), 'journalled once');
  const n = r.g.rite.n; play(r.g, { dps: ref.strike * 2, aoe: 3, from: 120, secs: 130 }); assert.ok(r.g.rite.n > n, 'the waves go on'); assert.ok(r.g.rite.s > A.target, `past x1.5 (${r.g.rite.s.toFixed(2)})`);
  assert.equal(r.g.transitionSection(1, 0), false, 'the fire still bars the edges');
  const ash = r.g.map.objects.find((o: any) => o.kind === 'riteAshes'); r.g.player.x = ash.x; r.g.player.y = ash.y; r.g.lastUpdateNow = T0 + 131000;
  assert.ok(r.g.interact('touch', ash.id).ok); assert.equal(r.g.rite, null, 'raised: the rite is over'); assert.ok(rec.risen && r.g.treeRise, 'the tree rises');
  assert.equal(live(r.g).length, 0, 'its creatures are gone'); assert.equal(rec.tries, 1, 'one attempt');
  r.g.riteTick(DT, T0 + 140000); assert.ok(!r.g.enemies.some((e: any) => e.riteFoe && !e.dead), 'and no more come');
});

test('fight on: the strength climbs past x1.5 to the three minutes, when one world beast comes at it; it pays as a world beast, once, and ends the rite', () => {
  const r = begin(at()), ref = beastThreatReference(60);
  assert.equal(r.g.rite.until - r.g.rite.started, A.duration * 1000, 'three minutes');
  play(r.g, { dps: ref.strike * 2, aoe: 3, secs: A.duration - .2 }); assert.ok(r.g.rite?.fed); const s240 = r.g.rite.s; assert.ok(s240 > 2, `x${s240.toFixed(2)} at three minutes`);
  assert.equal(r.g.rite.beast, null); const n = r.g.rite.n;
  r.g.riteTick(DT, r.g.rite.until + 1); const B = r.g.rite.beast; assert.ok(B && WORLD_BEASTS[B.id] && !A.beast.not.includes(B.id), `a world beast (${B?.id})`);
  const beast = r.g.enemies.find((e: any) => e.id === B.eid); assert.ok(beast && beast.worldBeast === B.id && beast.riteFoe && beast.boss);
  const k = riteBeastScale(s240); assert.ok(k.hp > 1.3, `scaled (${k.hp.toFixed(2)})`);
  assert.equal(r.g.defeatNotice?.title, 'A WORLD BEAST COMES');
  for (let i = 0; i < 20; i++) r.g.riteTick(DT, r.g.rite.until + 100 + i * 1000); assert.equal(r.g.enemies.filter((e: any) => e.riteBeast && !e.dead).length, 1, 'one beast'); assert.equal(r.g.rite.n, n, 'the waves have stopped');
  const m0 = r.s.currency, slain0 = r.s.worldBeasts[B.id].slain; beast.hp = 0; beast.dead = true; r.g.defeatEnemy(beast);
  assert.ok(r.s.currency > m0 && r.s.worldBeasts[B.id].slain === slain0 + 1, 'its bounty, as any world beast');
  r.g.riteTick(DT, r.g.rite.until + 30000); assert.equal(r.g.rite, null, 'the rite is over'); const rec = r.s.ascendancy[riteKey(r.x, r.y)]; assert.ok(rec.done && !rec.risen && rec.tries === 1);
  assert.ok(r.g.map.objects.some((o: any) => o.kind === 'riteAshes'), 'its ashes wait'); const m1 = r.s.currency; r.g.riteTick(DT, r.g.lastUpdateNow + 1e5); assert.equal(r.s.currency, m1, 'paid once');
});

test('the beast is a world beast here at the rite\'s strength: its tuned vitals x riteBeastScale; a rite fed only at the end (the floor) brings none', () => {
  const r = begin(at()), ref = beastThreatReference(60); play(r.g, { dps: ref.strike * 2, aoe: 3, secs: A.duration - .2 });
  const s = r.g.rite.s; r.g.riteTick(DT, r.g.rite.until + 1); const B = r.g.rite.beast, beast = r.g.enemies.find((e: any) => e.id === B.eid);
  const twin = r.g.createEnemyFromSpawn({ id: 'twin', kind: WORLD_BEASTS[B.id].kind, x: beast.x, y: beast.y, boss: true, traits: [] }, 'overworld');
  tuneWorldBeast(twin, r.s, B.id, characterStats(r.s)); r.g.scaleToRegion(twin); const k = riteBeastScale(s);
  assert.equal(beast.maxHp, Math.max(1, Math.round(twin.maxHp * k.hp))); assert.equal(beast.damage, Math.max(1, Math.round(twin.damage * k.damage)));
  // idle: fed by the floor only at the very end, so no beast: the rite simply ends at three minutes, as v3's at four
  const idle = begin(at()); play(idle.g, { dps: 0, secs: A.duration - .2 }); assert.ok(idle.g.rite && !idle.g.rite.fed);
  idle.g.riteTick(DT, idle.g.rite.until + 1); assert.equal(idle.g.rite, null); assert.ok(idle.s.ascendancy[riteKey(idle.x, idle.y)].done && !idle.g.enemies.some((e: any) => e.riteBeast));
});

test('version 3 and older rites are unchanged: a rite pinned to v3 never feeds early and ends at four minutes; one resumed at v3 keeps v3', () => {
  const r = begin(at(NEAR, 60, RITE_KIN.version)), ref = beastThreatReference(60); assert.equal(r.g.rite.v, 3); assert.equal(r.g.rite.fed, false); assert.equal(r.g.rite.until - r.g.rite.started, RITE_PACE.duration * 1000, 'v3 keeps four minutes');
  play(r.g, { dps: ref.strike * 2, aoe: 3, secs: 120 }); assert.ok(r.g.rite && !r.g.rite.fed && r.g.rite.s === A.start && !r.s.ascendancy[riteKey(r.x, r.y)].done, 'no ascent in v3');
  const foes = live(r.g).filter((e: any) => !e.riteKin); assert.ok(foes.length && foes.every((e: any) => e.riteW === undefined && e.riteFloor === undefined && e.threatRing === undefined), 'v3 creatures as v3 made them');
  const saved = roundTrip(r.g, T0 + 120000); assert.equal(saved.session.playerRuntime.rite.s, undefined, 'no v4 state written for v3');
  const h: any = new Game(structuredClone(saved), 5e6); assert.equal(h.rite.v, 3);
  play(r.g, { dps: ref.strike * 2, aoe: 3, from: 120, secs: RITE_PACE.duration + 1 }); assert.equal(r.g.rite, null); assert.ok(r.s.ascendancy[riteKey(r.x, r.y)].done, 'done at four minutes (v3 keeps RITE_PACE.duration)');
});

test('pause and exact resume: the ascent, fed or not, the beast and its wounds all come back as they were', () => {
  const r = begin(at()), ref = beastThreatReference(60); play(r.g, { dps: ref.strike, secs: 20 });
  assert.ok(!r.g.rite.fed && r.g.rite.s > riteAscentFloor(20)); const s1 = r.g.rite.s, kw = r.g.rite.kw;
  const a: any = new Game(structuredClone(roundTrip(r.g, T0 + 20000)), 7e6); assert.equal(a.rite.v, 4); assert.equal(a.rite.s, s1); assert.equal(a.rite.kw, kw); assert.equal(a.rite.fed, false);
  assert.ok(a.rite.world && a.rite.world.hp === r.g.rite.world.hp, 'its world reference'); assert.equal(live(a).length, live(r.g).length, 'its creatures');
  // fed and fighting on
  play(r.g, { dps: ref.strike * 2, aoe: 3, from: 20, secs: 150 }); assert.ok(r.g.rite.fed); const s2 = r.g.rite.s, fedAt = r.g.rite.fedAt;
  const b: any = new Game(structuredClone(roundTrip(r.g, T0 + 150000)), 8e6); assert.ok(b.rite && b.rite.fed && b.rite.fedAt === fedAt && b.rite.s === s2, 'fed, its strength');
  assert.ok(b.map.objects.some((o: any) => o.kind === 'riteAshes'), 'its ashes');
  // in the beast's fight, after the four minutes (no time left on the clock)
  play(r.g, { dps: ref.strike * 2, aoe: 3, from: 150, secs: A.duration - .2 }); r.g.riteTick(DT, r.g.rite.until + 1); const B = r.g.rite.beast; const beast = r.g.enemies.find((e: any) => e.id === B.eid);
  beast.hp = Math.round(beast.maxHp * .6);
  const c: any = new Game(structuredClone(roundTrip(r.g, r.g.rite.until + 500)), 9e6); assert.ok(c.rite && c.rite.fed, 'resumed after the four minutes');
  assert.deepEqual(c.rite.beast, B, 'its beast');
  const back = c.enemies.find((e: any) => e.id === B.eid); assert.ok(back && back.worldBeast === B.id && back.hp === beast.hp && back.maxHp === beast.maxHp, 'the beast, wounds and all');
  c.riteTick(DT, 9e6 + 100); assert.ok(c.rite && c.enemies.filter((e: any) => e.riteBeast && !e.dead).length === 1, 'no second beast');
  back.hp = 0; back.dead = true; c.defeatEnemy(back); c.riteTick(DT, 9e6 + 200); assert.equal(c.rite, null);
});

test('a death or a sigil once fed loses nothing: the rite is done, the attempt kept; before it, a death breaks it as ever', () => {
  const r = begin(at()), ref = beastThreatReference(60); play(r.g, { dps: ref.strike * 2, aoe: 3, secs: 90 }); assert.ok(r.g.rite.fed);
  r.g.player.hp = 0; r.g.riteFailed(); assert.equal(r.g.rite, null); const rec = r.s.ascendancy[riteKey(r.x, r.y)]; assert.ok(rec.done && rec.tries === 1);
  assert.equal(live(r.g).length, 0); assert.ok(r.g.map.objects.some((o: any) => o.kind === 'riteAshes'), 'the ashes wait');
  assert.ok(!r.s.narrative?.journal?.some((j: any) => String(j.recordId).startsWith('rite-failed:')), 'never noted as broken');
  const q = begin(at()); play(q.g, { dps: 0, secs: 10 }); q.g.player.hp = 0; q.g.riteFailed(); assert.equal(q.g.rite, null); assert.ok(!q.s.ascendancy[riteKey(q.x, q.y)].done, 'broken before the fire was fed');
});

test('the caps hold: never more than RITE_PACE.cap alive, the kin within their bodies, one beast at the end, however fast she is', () => {
  for (const [dps, aoe] of [[1e8, 6], [beastThreatReference(60).strike * 2, 3], [0, 1]]) {
    const r = begin(at()); let beasts = 0;
    const F = play(r.g, { dps, aoe, secs: A.duration + 5, each: (g: any) => { beasts = Math.max(beasts, g.enemies.filter((e: any) => e.riteBeast && !e.dead).length); } });
    assert.ok(F.maxAlive <= RITE_PACE.cap, `${dps}: ${F.maxAlive} alive`); assert.ok(F.maxKin <= RITE_KIN.kin.bodies, `${dps}: ${F.maxKin} kin`); assert.ok(beasts <= 1, `${dps}: ${beasts} beasts`);
    assert.ok(r.g.enemies.filter((e: any) => !e.dead).length <= 40, `${dps}: ${r.g.enemies.filter((e: any) => !e.dead).length} standing in all`);
  }
});
