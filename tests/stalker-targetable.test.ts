// The Stalker out of reach (Tim, 2026-11-30: "The Stalker spends too much time in mist form, or some form I can't target with my
// tools. He needs to spend less time in that form"). A headless duel had it untouchable (the pool, the mist, the tide) about 31% of
// a fight, in stints up to 3.8 s (the mist), and hidden from lock-on and arts (the mirage, the fog's veil) another 34%, the mirage
// 11 s at a time. Now the pool comes every third form and the mouth and the rise take blows; the mist comes every seventh form,
// its gathering takes blows and it is about 1.9 s out of reach; the cat re-forms where the tide's first wave breaks; the mirage
// hides it only while it circles; the fog's veil lifts after 2.5 s; lying in wait it springs after 12 s at most. Its blows, the
// mist's three passes of rot and its health are unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STALKER, updateStalker, stalkerFog, stalkerMirage, stalkerAfterimage, nextForm } from '../src/stalker.ts';
import { freshSave } from '../src/types.ts';
import { Game, characterStats } from '../src/game.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';

const K = STALKER;
function field(player = { x: 10, y: 10 }, extra = {}) {
  const hurts = [], rots = [];
  const w: any = { player, dt: .05, now: 0, sheltered: false, door: null, playerVelocity: { x: 0, y: 0 }, open: (x, y) => x > 0 && y > 0 && x < 40 && y < 40, free: (x, y) => x > 0 && y > 0 && x < 40 && y < 40,
    move(e, dx, dy) { const nx = e.x + dx, ny = e.y + dy; if (!this.open(nx, ny)) return false; e.x = nx; e.y = ny; return !!(dx || dy); }, elev: () => 0,
    hurt: (e, n) => { hurts.push(n); return true; }, rot: (e, share) => { rots.push(share); return true; }, ownerAlive: () => true, summon: () => 0, decoys: () => 0, ...extra };
  return { w, hurts, rots };
}
const actor = (x = 4, y = 10, extra = {}): any => ({ id: 'stalker-t', stalker: true, kind: 'stalker', x, y, hp: 800, maxHp: 800, damage: 50, scale: K.size, aggro: true, stalkForm: 'cat', stalkTurretClock: 999, stalkEnergyClock: 999, stalkCharges: 0, ...extra });
// The longest run of frames (in seconds) for which `pred` held.
function longestRun(frames: boolean[], dt: number) { let run = 0, most = 0; for (const f of frames) { run = f ? run + dt : 0; most = Math.max(most, run); } return most; }

test('the table: the pool every third form, the mist every seventh and short, the veil and the lurk capped; the blows and rot unchanged', () => {
  assert.equal(K.forms.pool.every, 3); assert.deepEqual(K.forms.pool.exposed, ['mouthWarn', 'mouth', 'rise']);
  assert.equal(K.mist.every, 7); assert.deepEqual(K.mist.exposed, ['mistGather']);
  const M = K.mist, mistOut = M.ring + M.passes * M.pass + (M.passes - 1) * M.between;
  assert.ok(mistOut <= 2, `the mist out of reach ${mistOut.toFixed(2)} s (was 3.8)`);
  assert.equal(M.passes, 3, 'three passes, as before'); assert.equal(M.rot, .1, 'each a tenth of rot, as before');
  assert.ok(K.fog.veil <= 2.5 && K.fog.veil < K.fog.againTime && K.fog.veil < K.fog.time);
  assert.equal(K.mirage.time, 8); assert.deepEqual(K.mirage.exposed, ['in', 'strike', 'out', 'hide']); assert.ok(K.mirage.rest[1] <= 1.1, 'hidden at most a circling at a time');
  assert.equal(K.lurk.max, 12);
  // The blows it deals are the same table as before.
  assert.equal(K.vitals.damageShare, .22); assert.equal(K.vitals.damageScale, .85); assert.equal(K.pool.under.damage, 1.2); assert.deepEqual(K.cat.tide.damage, [.6, .75, .9]); assert.equal(K.mirage.damage, .5);
});

test('the form cadence: the pool every third form, the mist every seventh (the mist first where both fall)', () => {
  const e = actor(), { w } = field(), forms = [];
  for (let i = 0; i < 42; i++) { e.stalkForm = forms[forms.length - 1] || 'cat'; e.stalkStuck = 0; forms.push(nextForm(e, w)); }
  const pools = forms.filter((f) => f === 'pool').length, mists = forms.filter((f) => f === 'mist').length;
  assert.equal(mists, 6, `six mists in 42 forms (${forms.join(',')})`); assert.ok(pools >= 10 && pools <= 14, `${pools} pools in 42 forms (was 21)`);
});

test('the mist: the gathering takes blows, it is out of reach for about two seconds, and it still rots three times', () => {
  const { w, rots } = field(), e = actor(6, 10);
  e.stalkCycle = K.mist.every - 2; e.stalkAct = { kind: 'spring', t: .01, total: .3, from: { x: 10, y: 10 } }; updateStalker(e, w);
  assert.equal(e.stalkForm, 'mist'); assert.equal(e.stalkAct.kind, 'mistGather'); assert.equal(e.untargetable, false, 'it can be struck as it thins');
  const out: boolean[] = []; for (let i = 0; i < 400 && e.stalkForm === 'mist'; i++) { updateStalker(e, w); w.player.invulnerableUntil = 0; out.push(!!e.untargetable); }
  assert.equal(e.stalkForm, 'cat'); assert.equal(e.untargetable, false);
  const most = longestRun(out, w.dt); assert.ok(most <= 2.2, `out of reach ${most.toFixed(2)} s at a stretch (about 1.94 s, counted in .05 s frames)`);
  assert.equal(rots.length, K.mist.passes, 'one rot per pass'); assert.ok(rots.every((r) => r === K.mist.rot));
  assert.ok(out.length * w.dt <= K.mist.gather + 2.3, `and re-forms as its last pass ends (${(out.length * w.dt).toFixed(2)} s)`);
});

test('the pool: out of reach as it slides and goes under, struck as the mouth rises and as it rises again', () => {
  for (const seq of [0, 1]) { // under and the mouth; the split
    const { w } = field({ x: 13, y: 10 }), e = actor(10, 10, { stalkPoolSeq: seq }); e.stalkCycle = K.forms.pool.every - 1;
    e.stalkAct = { kind: 'spring', t: .01, total: .3, from: { x: 13, y: 10 } }; updateStalker(e, w);
    assert.equal(e.stalkForm, 'pool'); assert.equal(e.stalkAct.kind, 'slide'); assert.equal(e.untargetable, true, 'the slide is out of reach');
    const out: boolean[] = [], seen = new Set(); for (let i = 0; i < 200 && e.stalkForm === 'pool'; i++) { updateStalker(e, w); w.player.invulnerableUntil = 0; out.push(!!e.untargetable); seen.add(e.stalkAct.kind);
      if (e.stalkForm === 'pool') assert.equal(e.untargetable, !K.forms.pool.exposed.includes(e.stalkAct.kind), e.stalkAct.kind); }
    assert.ok(seen.has('rise'), 'it rose'); assert.ok(seq ? seen.has('split') : seen.has('mouthWarn'));
    const most = longestRun(out, w.dt); assert.ok(most <= K.forms.pool.time + K.pool.under.time + .1 && most <= 2.7, `out of reach ${most.toFixed(2)} s at a stretch`);
  }
  // A blow on the exposed pool lands: no afterimage turns it.
  const { w } = field(), e = actor(10, 10, { stalkForm: 'pool', stalkCharges: 3, stalkLastHp: 800, hp: 700, untargetable: false, stalkAct: { kind: 'rise', t: .2, total: .35 } });
  assert.equal(stalkerAfterimage(e, w), false); assert.equal(e.hp, 700);
});

test('the tide: it re-forms where the first wave breaks while the wider waves roll on and still hit', () => {
  const { w, hurts } = field({ x: 14, y: 10 }), e = actor(10, 10);
  e.stalkAct = { kind: 'tideWarn', t: .01, total: .55, aim: 0 }; updateStalker(e, w); assert.equal(e.untargetable, true);
  let t = 0; for (let i = 0; i < 80 && e.untargetable; i++) { updateStalker(e, w); w.player.invulnerableUntil = 0; t += w.dt; }
  const T = K.cat.tide; assert.ok(t <= T.length / T.speed + .15, `out of reach ${t.toFixed(2)} s (was ${(T.length / T.speed + T.gap * (T.widths.length - 1) + .1).toFixed(2)})`);
  assert.ok(e.stalkWaves?.length, 'the waves roll on');
  for (let i = 0; i < 60 && e.stalkWaves; i++) { updateStalker(e, w); w.player.invulnerableUntil = 0; }
  assert.equal(e.stalkWaves, null, 'and are spent'); assert.equal(hurts.length, 3, 'each wave hits once');
});

test('the mirage: hidden only as it circles, in shape as it cuts in, strikes, springs out and heals; the fog does not veil it meanwhile', () => {
  const fogs = [], { w } = field({ x: 14, y: 10 }, { fogged: (e, t) => fogs.push(t) }), e = actor(10, 10);
  e.stalkAct = { kind: 'prowl', t: 9, total: 9 }; e.stalkMirageClock = 0; e.stalkFogClock = .01; assert.equal(stalkerMirage(e, w, .05), true);
  const hidden: boolean[] = [], phases = new Set();
  for (let i = 0; i < K.mirage.time / .05 + 4 && e.stalkMirage; i++) { updateStalker(e, w); w.player.invulnerableUntil = 0; if (!e.stalkMirage) break; phases.add(e.stalkMirage.phase);
    assert.equal(e.hidden, !K.mirage.exposed.includes(e.stalkMirage.phase), e.stalkMirage.phase); assert.ok(!(e.stalkVeil > 0), 'no veil in a mirage'); hidden.push(!!e.hidden); }
  for (const k of ['orbit', 'in', 'strike']) assert.ok(phases.has(k), k);
  const most = longestRun(hidden, w.dt); assert.ok(most <= K.mirage.rest[1] + .1, `hidden ${most.toFixed(2)} s at a stretch`);
  assert.ok(hidden.filter(Boolean).length < hidden.length, 'in shape for part of it');
});

test('the fog: it rolls in for its whole time, the veil lifts after `veil` s', () => {
  const fogs = [], { w } = field({ x: 10 + K.fog.range - .5, y: 10 }, { fogged: (e, t) => fogs.push(t) }), e = actor(10, 10, { stalkFogPlan: true });
  stalkerFog(e, w, .05); assert.deepEqual(fogs, [K.fog.time], 'the fog its whole length'); assert.ok(e.hidden);
  let t = 0; while (e.hidden && t < 20) { stalkerFog(e, w, .05); t += .05; }
  assert.ok(Math.abs(t - K.fog.veil) < .11, `veiled ${t.toFixed(2)} s`);
});

// ---- A headless duel (as tests/beast-endurance.test.ts duel): an average build swings in the open; it is kept standing ----
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
function wayfarer(points: number) {
  const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `STALK-REACH-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * .5), V = Math.round(points * .25), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm };
  s.maxHp = s.hp = characterStats(s).maxHp; return s;
}
function duel(points: number, ring: number, max = 400) {
  const s = wayfarer(points), g: any = new Game(s, 0); g.paused = false; s.session.paused = false; g.rx = ring; g.ry = 0; g.loadArea('overworld', false);
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false;
  const p = g.player; p.x = 12; p.y = 16; const e = g.spawnStalker({ x: 16, y: 16 }, true, 0); assert.ok(e, 'it comes out');
  const r = beastThreatReference(statPointTotal(s)); e.maxHp = e.hp = Math.round(e.maxHp * r.hit / r.strike); // the weapon's share of a full build, as the beasts' duel
  const dt = 1 / 30, out: boolean[] = [], unseen: boolean[] = []; let now = 1000, t = 0;
  for (; t < max && !e.dead && e.hp > 0; t += dt) {
    now += 1000 * dt; p.invulnerableUntil = now + 1e6; p.hp = s.maxHp; out.push(!!e.untargetable); unseen.push(!!(e.untargetable || e.hidden));
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); s.lastAim = { x: dx / d, y: dy / d };
    g.update(dt, { state: d > 1.6 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }, consume: (k) => k === 'attack', held: () => false, reset() {} }, now); g.enemies = g.enemies.filter((q) => !q.kinJoinOf); /* 2026-12-29: the new kin may come into a Stalker fight (lumen-lynx-join.ts, gnashmane.ts GNASH_JOIN); this duel measures the Stalker alone */
    s.rot = 0; p.x = Math.max(4, Math.min(27, p.x)); p.y = Math.max(4, Math.min(27, p.y)); assert.ok(g.enemies.includes(e), 'the fight stays in the section');
  }
  const share = (f: boolean[]) => f.filter(Boolean).length / f.length;
  return { t, dead: e.dead || e.hp <= 0, out: share(out), unseen: share(unseen), longest: longestRun(out, dt), longestUnseen: longestRun(unseen, dt) };
}
for (const [name, points, ring] of [['early', 20, 20], ['mid (Tim\'s ring 219)', 110, 219], ['late', 460, 400], ['endgame', 900, 1000]] as const) {
  test(`a headless duel, ${name}: out of reach about half as much, never long at a time; the fight still a fight`, { timeout: 120000 }, () => {
    const r = duel(points, ring);
    // Before (2026-11-30): out of reach 30–32% (stints to 3.8 s), out of reach or hidden 63–66% (the mirage 11 s at a time); 130–320 s.
    assert.ok(r.dead, `it falls (${r.t.toFixed(1)} s)`); assert.ok(r.t >= 45 && r.t <= 260, `${r.t.toFixed(1)} s to fell it`);
    assert.ok(r.out <= .2, `out of reach ${(r.out * 100).toFixed(1)}% of the fight`); assert.ok(r.unseen <= .36, `out of reach or hidden ${(r.unseen * 100).toFixed(1)}%`);
    assert.ok(r.longest <= 2.2, `out of reach ${r.longest.toFixed(2)} s at a stretch`); assert.ok(r.longestUnseen <= 4, `out of reach or hidden ${r.longestUnseen.toFixed(2)} s at a stretch`); // a fog veil (blows land) can run into a pool's slide; each alone is at most 2.5 s
  });
}
