// The Rite's pace (Tim, 2026-12-25: "The Rite of Ascendancy goes too slow. It should look at my level and my weapon damage, my
// stat point allocation, and it should increase the number of enemies being spawned, or the rate they spawn, based on how quickly
// I'm killing them... too many long stretches without any kind of action"). RITE_PACE (ascendancy.ts): a rite begun now reads her
// build and her real damage rate, keeps a target of its creatures on her that grows with how fast she clears them, sends the next
// wave a second after she has cut a wave down, backs off a little when she is struggling, and stays within its caps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { snapshotSave, splitSnapshot, assembleSave, validateJourney } from '../src/persistence.ts';
import { ASCENDANCY, RITE_PACE, saplingHere, riteGearRate, riteRate, riteTarget, riteTempo, ritePaceGap, ritePaceFoe, riteStruggling, waveGap } from '../src/ascendancy.ts';
import { FRACTURED } from '../src/fractured.ts';
import { SHAMAN } from '../src/affixes.ts';

const SEED = 'RITE1';
let spot = null;
const findDais = () => { for (let x = 4; x < 80 && !spot; x++) for (let y = -30; y < 30 && !spot; y++) if (saplingHere(SEED, x, y)) { const s = freshSave(); s.seed = SEED; const g = new Game(s, 0); g.rx = x; g.ry = y; g.loadArea('overworld', false); if (g.map.objects.some((o) => o.kind === 'saplingDais')) spot = [x, y]; } return spot; };
// These tests hold RITE_PACE's own rules (version 2: a rite saved burning before RITE_KIN resumes on them), so each rite here begins at v2.
const at = (tune = () => {}) => { const [x, y] = findDais(), s = freshSave(); s.seed = SEED; tune(s); const g = new Game(s, 0); const fresh = g.ritePaceFresh.bind(g); g.ritePaceFresh = () => ({ ...fresh(), v: RITE_PACE.version }); g.rx = x; g.ry = y; g.loadArea('overworld', false); const o = g.map.objects.find((q) => q.kind === 'saplingDais'); g.player.x = o.x; g.player.y = o.y + 1; g.player.hp = s.maxHp; return { s, g, o }; };
const T0 = 1000, DT = .1;
const live = (g) => g.enemies.filter((e) => e.riteFoe && !e.dead && e.hp > 0).sort((a, b) => (a.id < b.id ? -1 : 1));
function roundTrip(g, now) {
  const { main, puts } = splitSnapshot(snapshotSave(g.exportSnapshot(now)));
  const v = validateJourney(assembleSave(structuredClone(main), new Map(structuredClone(puts))));
  assert.equal(v.health, 'healthy', v.error); return v.save;
}
// A headless rite: `dps` of her damage a second on the first foe (by id) each step; `hurt(t)` her health share at t s (optional).
function play(g, { dps, from = 0, secs, hurt = null, t0 = T0 }) {
  const out = { waves: [], noFoe: [], maxAlive: 0, maxWave: 0 }; let quiet = null, n = g.rite.n;
  for (let t = from; t < secs; t = Math.round((t + DT) * 1000) / 1000) {
    const now = t0 + t * 1000; if (!g.rite) break;
    const L = live(g); let left = dps * DT; for (const e of L) { if (left <= 0) break; const d = Math.min(left, e.hp); e.hp -= d; left -= d; if (e.hp <= 0) { e.hp = 0; e.dead = true; } }
    if (hurt) g.player.hp = Math.max(1, Math.round(g.save.maxHp * hurt(t)));
    g.riteTick(DT, now); if (!g.rite) break;
    const A = live(g); out.maxAlive = Math.max(out.maxAlive, A.length);
    if (g.rite.n !== n) { const fresh = A.filter((e) => e.id.startsWith(`rite-${g.rite.n}-`)); out.waves.push({ t, count: fresh.length, hp: fresh.map((e) => e.maxHp), tempo: g.rite.tempo, eased: g.rite.eased, ids: fresh.map((e) => `${e.id}:${e.kind}:${e.maxHp}:${e.damage}:${e.x},${e.y}`) }); out.maxWave = Math.max(out.maxWave, fresh.length); n = g.rite.n; }
    if (!A.length && out.waves.length) { if (quiet === null) quiet = t; } else if (quiet !== null) { out.noFoe.push(t - quiet); quiet = null; }
  }
  return out;
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const gaps = (w) => w.slice(1).map((q, i) => q.t - w[i].t);

test('the scaling table: her build (weapon at her level, tool, Focus, stat points) sets the rate, her real damage takes over as she fights, and each creature is seconds of it', () => {
  const R = RITE_PACE.rate;
  assert.equal(riteGearRate({}), R.min, 'nothing: the floor');
  assert.equal(riteGearRate({ perHit: 100 }), 100 * R.swing); assert.equal(riteGearRate({ perHit: 100, tool: 400 }), 400 * R.tool);
  assert.equal(riteGearRate({ perHit: 100, spell: 1000 }), 1000 * R.spell.rate); assert.equal(riteGearRate({ pointsHit: 900 }), 900 * R.points, 'the largest channel');
  assert.equal(riteRate(200, 5000, 0), 200, 'before she has fought: her build');
  assert.equal(riteRate(200, 600, R.trust), 600, 'after `trust` s: what she deals');
  assert.equal(riteRate(200, 0, R.trust), 200 * R.floor, 'never under the floor'); assert.equal(riteRate(200, 1e9, R.trust), 200 * R.ceil, 'nor past the ceiling');
  assert.equal(ritePaceFoe(RITE_PACE.calm / 2, 500), null, 'the country\'s own at first');
  const early = ritePaceFoe(.1, 500), late = ritePaceFoe(1, 500); assert.ok(late.hp > early.hp * 2 && late.share > early.share, 'harder as it burns');
  assert.equal(late.hp, Math.round(500 * RITE_PACE.hp.secs[1])); assert.equal(late.share, RITE_PACE.share[1]);
  assert.ok(ritePaceFoe(1, 500, 'rare').hp > ritePaceFoe(1, 500, 'champion').hp && ritePaceFoe(1, 500, 'champion').hp > late.hp, 'ranks');
  assert.ok(ritePaceFoe(1, 500, null, 1.5).hp === Math.round(late.hp * 1.5) && ritePaceFoe(1, 500, null, .5).hp === late.hp, 'the ring\'s health tier, never below 1');
  assert.ok(ritePaceFoe(1, 500, null, 1, true).hp < late.hp, 'eased');
  // the Game reads her build: a stronger weapon, a higher level, more Focus and more stat points each raise it
  const gear = (tune) => at(tune).g.riteGear(), base = gear(() => {});
  assert.ok(gear((s) => { s.equipment[s.activeWeaponSlot || 'primary'] = { ...s.equipment[s.activeWeaponSlot || 'primary'], power: 90 }; }) > base, 'her weapon');
  assert.ok(gear((s) => { s.stats = { ...s.stats, Focus: 200 }; }) > base, 'her Focus');
  assert.ok(gear((s) => { s.statPoints = 400; }) > base, 'her stat points');
  // the target and the tempo
  assert.ok(riteTarget(1) > riteTarget(0) && riteTarget(1, RITE_PACE.tempo.max) > riteTarget(1) && riteTarget(1, 1, true) < riteTarget(1));
  assert.ok(riteTarget(1, 99) <= RITE_PACE.cap); assert.ok(riteTempo(1, 2) > 1 && riteTempo(1, 60) < 1 && riteTempo(1, .01) <= RITE_PACE.tempo.max && riteTempo(1, 1e6) >= RITE_PACE.tempo.min);
  assert.ok(ritePaceGap(1) < ritePaceGap(0) && ritePaceGap(0) < waveGap(0), 'timed waves closer than before');
  assert.ok(riteStruggling(10, 100, 0) && riteStruggling(90, 100, 60) && !riteStruggling(90, 100, 5));
});

test('a rite begun now runs paced: a fast player gets sooner, bigger waves; a slow one fewer, never piled past the target', () => {
  const fast = at(), slow = at();
  for (const { g, o } of [fast, slow]) { g.lastUpdateNow = T0; assert.ok(g.interact('begin', o.id).ok); assert.equal(g.rite.v, RITE_PACE.version); assert.equal(g.rite.nextAt, T0 + RITE_PACE.grace * 1000); }
  const F = play(fast.g, { dps: 1e6, secs: 150 }), S = play(slow.g, { dps: 6, secs: 150 });
  assert.ok(F.waves.length > S.waves.length * 1.5, `more waves fast (${F.waves.length} vs ${S.waves.length})`);
  assert.ok(mean(gaps(F.waves)) < mean(gaps(S.waves)), `sooner (${mean(gaps(F.waves)).toFixed(1)} s vs ${mean(gaps(S.waves)).toFixed(1)} s)`);
  assert.ok(fast.g.rite.tempo > 1.5 && slow.g.rite.tempo < 1, `tempo ${fast.g.rite.tempo} / ${slow.g.rite.tempo}`);
  const late = (w) => mean(w.filter((q) => q.t > 100).map((q) => q.count));
  assert.ok(late(F.waves) > late(S.waves), `bigger late waves (${late(F.waves).toFixed(1)} vs ${late(S.waves).toFixed(1)})`);
  assert.ok(S.maxAlive <= riteTarget(1, RITE_PACE.tempo.max), 'the slow player is never buried');
  // her real rate sets their health: the same rite against a harder hitter has tougher creatures late on
  const armed = (s) => { const k = s.activeWeaponSlot || 'primary'; s.equipment[k] = { ...s.equipment[k], power: 40 }; };
  const a = at(armed), b = at(armed); for (const { g, o } of [a, b]) { g.lastUpdateNow = T0; g.interact('begin', o.id); }
  const A = play(a.g, { dps: 150, secs: 200 }), B = play(b.g, { dps: 1500, secs: 200 }), top = (w) => mean(w.filter((q) => q.t > 150).flatMap((q) => q.hp));
  assert.ok(top(B.waves) > top(A.waves) * 3, `a harder hitter meets tougher creatures (${top(A.waves).toFixed(0)} vs ${top(B.waves).toFixed(0)})`);
});

test('no long lulls: after a wave is cut down the next is a second away, and it comes from just off the screen', () => {
  const { g, o } = at(); g.lastUpdateNow = T0; g.interact('begin', o.id);
  const p = g.player, F = play(g, { dps: 1e6, secs: RITE_PACE.duration - 1 });
  const worst = Math.max(0, ...F.noFoe); assert.ok(worst <= RITE_PACE.refill.after + DT * 2, `the longest stretch with nothing alive ${worst.toFixed(1)} s`);
  assert.ok(RITE_PACE.refill.after + RITE_PACE.distance[1] / 4 <= 4, 'refill plus a walk-in stays within about 4 s');
  for (const w of F.waves) for (const id of w.ids) { const [x, y] = id.split(':').pop().split(',').map(Number); assert.ok(Math.hypot(x - p.x, y - p.y) <= RITE_PACE.distance[1] + (id.includes('shaman') ? SHAMAN.distance[1] : FRACTURED.near * 1.5) + 1, `${id} spawned near`); } // a shaman stands apart (affixes.ts SHAMAN)
  assert.ok(F.waves[0].t <= RITE_PACE.grace + DT, 'the first wave within the grace');
});

test('caps: never more than the cap alive, nor a wave past perWave, however fast she is; struggling, it backs off', () => {
  const { g, o } = at(); g.lastUpdateNow = T0; g.interact('begin', o.id);
  const F = play(g, { dps: 1e6, secs: 250 }); assert.ok(F.maxAlive <= RITE_PACE.cap && F.maxWave <= RITE_PACE.perWave, `${F.maxAlive} alive, ${F.maxWave} a wave`);
  const n = at(); n.g.lastUpdateNow = T0; n.g.interact('begin', n.o.id); n.g.rite.tempo = RITE_PACE.tempo.max;
  const N = play(n.g, { dps: 0, secs: 250 }); assert.ok(N.maxAlive <= riteTarget(1, RITE_PACE.tempo.max) && N.maxAlive <= RITE_PACE.cap, `never killing: ${N.maxAlive}`);
  const ok = at(), weak = at(); for (const { g, o } of [ok, weak]) { g.lastUpdateNow = T0; g.interact('begin', o.id); }
  const K = play(ok.g, { dps: 300, secs: 120 }), W = play(weak.g, { dps: 300, secs: 120, hurt: (t) => (t > 40 ? .2 : 1) });
  const after = (X) => X.waves.filter((q) => q.t > 50);
  assert.ok(after(W).length && after(W).every((q) => q.eased), 'eased while her health is low');
  assert.ok(mean(after(W).map((q) => q.count)) < mean(after(K).map((q) => q.count)), `smaller waves (${mean(after(W).map((q) => q.count)).toFixed(1)} vs ${mean(after(K).map((q) => q.count)).toFixed(1)}; tempo ${W.waves.at(-1).tempo} vs ${K.waves.at(-1).tempo})`);
  assert.ok(mean(after(W).flatMap((q) => q.hp)) < mean(after(K).flatMap((q) => q.hp)), 'softer creatures');
});

test('determinism and resume: the same play gives the same rite; saved and reloaded mid-rite it carries on exactly; an old rite keeps the old waves', () => {
  const runs = [at(), at()].map(({ g, o }) => { g.lastUpdateNow = T0; g.interact('begin', o.id); return play(g, { dps: 400, secs: 120 }); });
  assert.deepEqual(runs[0].waves, runs[1].waves, 'deterministic');
  // resume: play 60 s, save, reload, and both carry on alike
  const a = at(); a.g.lastUpdateNow = T0; a.g.interact('begin', a.o.id); play(a.g, { dps: 400, secs: 60 });
  const now = T0 + 60000, saved = roundTrip(a.g, now), later = 9e6, h = new Game(structuredClone(saved), later);
  assert.ok(h.rite && h.rite.v === RITE_PACE.version, 'still paced');
  for (const k of ['rate', 'rateW', 'fought', 'hits', 'tempo', 'waveN', 'hurt', 'refill', 'eased', 'n']) assert.equal(h.rite[k], a.g.rite[k], k);
  assert.equal(later - h.rite.waveAt, now - a.g.rite.waveAt, 'the last wave as long ago'); assert.equal(h.rite.nextAt - later, a.g.rite.nextAt - now);
  h.player.x = a.g.player.x; h.player.y = a.g.player.y; // (a reload sets her on a whole tile; the waves come round wherever she stands)
  a.g.riteTick(0, now); h.riteTick(0, later); // one still frame: both read her foes afresh
  const strip = (r) => r.waves.map((q) => ({ ...q, t: Math.round(q.t * 10) }));
  const A = play(a.g, { dps: 400, from: 60, secs: 110 }), H = play(h, { dps: 400, from: 60, secs: 110, t0: later - 60000 });
  assert.ok(A.waves.length > 2); assert.deepEqual(strip(H), strip(A), 'the same waves after the reload');
  // a rite saved burning before RITE_PACE (no v) keeps the old waves: ASCENDANCY.waves' gaps, no paced state
  const o = at(); o.g.lastUpdateNow = T0; o.g.interact('begin', o.o.id); const old = roundTrip(o.g, T0 + 500); delete old.session.playerRuntime.rite.v;
  const q = new Game(structuredClone(old), 5e6); assert.ok(q.rite && q.rite.v === undefined && q.rite.tempo === undefined, 'no paced state');
  const t = q.rite.nextAt; q.riteTick(.05, t); assert.ok(q.enemies.some((e) => e.riteFoe), 'its wave'); assert.equal(q.rite.nextAt, t + waveGap((t - q.rite.started) / 1000) * 1000, 'on the old gap');
});

test('a paced rite burns four minutes (RITE_PACE.duration), its phases scaled to it; one begun before keeps five', () => {
  assert.equal(RITE_PACE.duration, 240); assert.equal(ASCENDANCY.duration, 300);
  const { s, g, o } = at(); g.lastUpdateNow = T0; g.message = ''; g.map.objects = g.map.objects.filter((k) => k !== o); g.placeSapling(); assert.match(g.message, /three minutes/, 'a new rite (RITE_ASCENT, v4): three minutes'); g.map.objects = g.map.objects.filter((k) => k.kind !== 'saplingDais'); g.map.objects.push(o); assert.equal(o.lore, ASCENDANCY.messages.dais, 'the dais object is as generated (explored ground byte for byte)'); assert.ok(g.interact('begin', o.id).ok);
  assert.equal(g.rite.until - g.rite.started, RITE_PACE.duration * 1000); assert.match(g.defeatNotice.detail, /survive 4 minutes/);
  g.riteTick(.05, T0 + RITE_PACE.duration * 500); assert.ok(o.burn > .45 && o.burn < .55, `half burnt at two minutes (${o.burn})`);
  const late = ritePaceFoe(1, 500); g.rite.nextAt = 0; for (const e of g.enemies) if (e.riteFoe) { e.dead = true; e.hp = 0; }
  g.riteTick(.05, T0 + RITE_PACE.duration * 1000 - 50); assert.ok(g.rite && o.burn > .99, 'the last moments are the end of the ramp'); assert.ok(late.share === RITE_PACE.share[1]);
  g.riteTick(.05, T0 + RITE_PACE.duration * 1000 + 1); assert.equal(g.rite, null); assert.equal(s.ascendancy[`${spot[0]},${spot[1]}`].done, true, 'done at four minutes');
  // an old rite (no v) resumed: five minutes, and the old words on its tree
  const q = at(); q.g.lastUpdateNow = T0; q.g.interact('begin', q.o.id); const old = roundTrip(q.g, T0 + 500); delete old.session.playerRuntime.rite.v; old.session.playerRuntime.rite.left = 299500;
  const h = new Game(structuredClone(old), 5e6); assert.equal(h.rite.until - h.rite.started, ASCENDANCY.duration * 1000);
  h.message = ''; h.map.objects = h.map.objects.filter((k) => k.kind !== 'saplingDais'); h.placeSapling(); assert.match(h.message, /five minutes/, 'an old rite still burning: the five-minute words');
  h.riteTick(.05, 5e6 + 250000 - 500); assert.ok(h.rite, 'still burning past four minutes');
});
