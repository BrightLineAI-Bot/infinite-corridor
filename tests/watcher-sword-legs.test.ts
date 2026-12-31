// The Swordsman's legs (Tim, 2026-12-31: "a flying knee... dash up into the air and then dive down with a knee drop... a roundhouse kick...
// the knee then the roundhouse"): every kick a blow through e.damage, telegraphed, in both halves, its frenzy telegraph floored; the kicks
// animated in the body (the knee chambered, the leg swung out level as the hips turn), not the whole figure spun; and its ward while it
// rises for the change (it cannot be struck from the rise until the wave goes out).
import test from 'node:test';
import assert from 'node:assert/strict';
import { WATCHER_FIGHT, tickWatcher, watcherLivesBegin, watcherLifeHold } from '../src/watcher-fight.ts';
import { WATCHER_SWORD, swordPace } from '../src/watcher-sword.ts';
import { swordJoints, drawSwordsman, drawSwordMarks } from '../src/watcher-sword-render.ts';

const X = WATCHER_FIGHT, S = WATCHER_SWORD, GUARD = .42, DT = 1 / 30, blow = (k) => Math.max(1, Math.round(10 * k));
function duel({ player = { x: 16, y: 16.4 }, share = 1, half = share <= S.change.at } = {}) {
  const e = { id: 'w', x: X.arena.centre.x, y: X.arena.centre.y, hp: 3000, maxHp: 3000, damage: 10, watcherBoss: true }, hits = [];
  const me = { ...player, inv: 0 }, T = { t: 0 };
  const w = { dt: DT, save: { farArray: {} }, player: me, enemies: [e], projectiles: [], kit: {}, open: () => true, hurt: (_, n) => { if (me.inv > 0) return false; hits.push({ n, t: T.t }); return true; }, say: () => {}, reflect: () => null, fold: () => true };
  watcherLivesBegin(e); watcherLifeHold(e); watcherLifeHold(e); const F = e.watcherFight; F.shift = null; F.page = true; F.lastIn = 1e9; e.untargetable = false; e.hp = Math.round(e.maxHp * share); F.sw.half = half;
  const tick = (sec, each = null) => { for (let i = 0; i < Math.round(sec * 30); i++) { T.t += DT; me.inv = Math.max(0, me.inv - DT); tickWatcher(e, w); each?.(); } };
  const start = (id) => { const sw = F.sw; sw.combo = S.combos.findIndex((c) => c[0] === id); sw.step = 0; if (sw.combo < 0) { sw.combo = S.combos.findIndex((c) => c[1] === id); sw.step = 1; } // (the flying roundhouse: second of its combo)
    sw.gap = 0; sw.id = ''; sw.phase = 'gap'; sw.rest = 0; assert.ok(sw.combo >= 0, id); tick(DT); assert.equal(sw.id, id); sw.gap = 1e9; };
  return { e, F, w, me, hits, tick, start, T };
}
const KICKS = ['knee', 'flyknee', 'kneedrop', 'roundhouse', 'flyhouse'];

test('the table: five kicks in both halves, each a windup and a recovery and a share of its blow; the knee then the roundhouse, the flying knee then the flying roundhouse', () => {
  for (const id of KICKS) { const M = S[id]; assert.ok(M.windup > 0 && M.recover > 0, id); assert.ok(M.damage > 0 && M.damage <= 2, `${id} through e.damage`); assert.ok(S.combos.some((c) => c.includes(id)), `${id}: the first half (and so the second)`); }
  assert.ok(S.combos.some((c) => c[0] === 'knee' && c[1] === 'roundhouse')); assert.ok(S.combos.some((c) => c[0] === 'flyknee' && c[1] === 'flyhouse'));
  assert.ok(S.flurry.chains.some((c) => c.includes('kneedrop')), 'in the flurry too');
});

test('the knee: driven up into her in front (a blow through e.damage); a dodge at its cue escapes; the knee chambered in the body', () => {
  const D = duel(); D.start('knee'); let high = 0; D.tick(1.2, () => { const J = swordJoints(D.F.sw.pose, 0, true); high = Math.max(high, J.kneeR.Y); }); assert.ok(D.hits.some((h) => h.n === blow(S.knee.damage)), `${D.hits.map((h) => h.n)}`);
  assert.ok(high > 1.05, `the right knee up to the hips (${high.toFixed(2)})`);
  const R = duel(); R.start('knee'); let did = false; R.tick(1.2, () => { if (!did && R.F.sw.phase === 'windup' && R.F.sw.t >= S.knee.windup - .1) { did = true; R.me.inv = GUARD; } }); assert.ok(!R.hits.some((h) => h.n === blow(S.knee.damage)));
});

test('the flying knee: a dash across the page knee first; it strikes her as it passes', () => {
  const D = duel({ player: { x: 16.5, y: 21 } }); D.start('flyknee'); const y0 = D.e.y; D.tick(1.6); assert.ok(D.e.y - y0 >= 3, 'it travels'); assert.ok(D.hits.some((h) => h.n === blow(S.flyknee.damage)), `${D.hits.map((h) => h.n)}`);
});

test('the knee drop: up into the air over where she is going, its landing shown, then down; standing there is struck, leaving it escapes', () => {
  const D = duel({ player: { x: 16.5, y: 20 } }); D.start('kneedrop'); let air = 0; D.tick(2.2, () => { air = Math.max(air, D.F.sw.pose.air); });
  assert.ok(air > 1.2, 'it rises'); assert.ok(D.hits.some((h) => h.n === blow(S.kneedrop.damage)), 'it lands on her');
  const R = duel({ player: { x: 16.5, y: 20 } }); R.start('kneedrop'); let moved = false; R.tick(2.2, () => { if (!moved && R.F.sw.phase === 'tele') { moved = true; R.me.x += 3.2; } });
  assert.ok(moved); assert.ok(!R.hits.some((h) => h.n === blow(S.kneedrop.damage)), 'out of its ring');
  assert.ok(S.kneedrop.rise + S.kneedrop.tele >= .6, 'its landing is shown long enough to leave');
});

test('the knee drop lands two ways (Tim, 2026-12-31), chosen by the fight\'s own sequence and weighted in the table: rubble flying out (each stone a blow through e.damage, its pool capped) or a blast at the knee; held on one knee', () => {
  const V = S.kneedrop.variants, Rb = S.kneedrop.rubble; assert.ok(V.rubble > 0 && V.blast > 0); assert.ok(Rb.count <= S.caps.rubble && Rb.damage > 0 && Rb.damage <= 1);
  const seen = new Set(); let stoneHit = false, most = 0, slam = 0;
  for (let k = 0; k < 12 && !(seen.size === 2 && stoneHit); k++) { const D = duel({ player: { x: 16.5, y: 20 } }); D.F.seq = k * 7; D.start('kneedrop');
    D.tick(.45, () => {}); seen.add(D.F.sw.kv); const kv = D.F.sw.kv; let landAt = -1;
    D.tick(2.4, () => { const n = D.F.sw.rubble.filter((q) => q.on).length; most = Math.max(most, n); slam = Math.max(slam, D.F.sw.pose.slam);
      if (landAt < 0 && D.F.sw.phase === 'recover') { landAt = D.T.t; if (kv === 'rubble') { const q = D.F.sw.rubble.find((r) => r.on); if (q) { D.me.x = q.x0 + Math.cos(q.a) * 3 - .5; D.me.y = q.y0 + Math.sin(q.a) * 3 - .52; } } } });
    if (kv === 'rubble' && D.hits.some((h) => h.n === blow(Rb.damage))) stoneHit = true;
    if (kv === 'blast') assert.equal(most > 0 && !seen.has('rubble') ? 'stones' : 'ok', 'ok', 'a blast throws no rubble'); }
  assert.ok(seen.has('rubble') && seen.has('blast'), `both ways: ${[...seen]}`); assert.ok(stoneHit, 'a stone strikes through e.damage');
  assert.ok(most >= 1 && most <= S.caps.rubble, `the rubble's pool (${most})`); assert.equal(slam, 1, 'held on one knee');
  const A = duel(), B = duel(); A.F.seq = B.F.seq = 5; A.start('kneedrop'); B.start('kneedrop'); A.tick(.6); B.tick(.6); assert.equal(A.F.sw.kv, B.F.sw.kv, 'deterministic');
});

test('the roundhouse: a spinning kick round it (her side too) through e.damage; the leg swung out level while the hips turn under it (the body animated, not spun like a top)', () => {
  const D = duel({ player: { x: 17.8, y: 14.9 } }); D.start('roundhouse'); /* (her centre is her place + (.5, .52)) */ let foot = 0, turned = false, kick = 0;
  D.tick(1.5, () => { const P = D.F.sw.pose, J = swordJoints(P, 0, true); if (P.turn >= 0) turned = true; kick = Math.max(kick, P.kick); foot = Math.max(foot, J.footR.Y); });
  assert.ok(D.hits.some((h) => h.n === blow(S.roundhouse.damage)), `${D.hits.map((h) => h.n)}`); assert.ok(turned && kick > .9);
  assert.ok(foot > 1.1, `the kicking foot up at the hips (${foot.toFixed(2)})`);
  const F = duel({ player: { x: 16.5, y: 20.5 } }); F.start('flyhouse'); let air = 0; const y0 = F.e.y; F.tick(1.6, () => { air = Math.max(air, F.F.sw.pose.air); });
  assert.ok(air > .5 && F.e.y - y0 > 2, 'the flying roundhouse leaps at her'); assert.ok(F.hits.some((h) => h.n === blow(S.flyhouse.damage)), `${F.hits.map((h) => h.n)}`);
});

test('the kicks in the frenzy: faster, their telegraphs never under the floor', () => {
  for (const id of KICKS) for (const ph of ['windup', 'tele']) { const M = S[id], len = ph === 'windup' ? M.windup : M.tele; if (!(len > 0)) continue; const p = swordPace({ half: true, id, phase: ph }); assert.ok(len / p >= Math.min(len, S.frenzy.minTele) - 1e-9 && p >= 1, `${id}.${ph}`); }
  const time = (half) => { const D = duel({ half }); D.start('knee'); let t = -1; D.tick(2, () => { if (t < 0 && D.hits.length) t = D.T.t; }); return t; };
  assert.ok(time(true) < time(false));
});

test('the ward: it cannot be struck from the start of its rise until the wave goes out, then it can; drawn in both views, calm with reduced motion', () => {
  const D = duel(); D.tick(.5); D.e.hp = Math.round(D.e.maxHp * .49); const seen = []; let drew = 0;
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => { if (k === 'quadraticCurveTo') drew++; }), set: (t, k, v) => { t[k] = v; return true; } });
  D.tick(3, () => { const cg = D.F.sw.change; seen.push([cg.on && !cg.out, !!D.e.untargetable]); if (cg.on && !cg.out) { drawSwordsman(ctx, 100, 200, 40, D.F, D.T.t, true); drawSwordMarks(ctx, D.e, D.F, 32, D.T.t * 1000, true, X.v2.page); } });
  assert.ok(seen.some(([r]) => r), 'it rose'); for (const [rising, ward] of seen) assert.equal(ward, rising, 'untouchable exactly while it rises');
  assert.ok(drew > 0, 'its ward drawn'); assert.equal(D.e.untargetable, false);
});
