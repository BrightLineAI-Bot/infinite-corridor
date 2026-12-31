// The Swordsman's two halves (Tim, 2026-12-31): the first half red and stately (the after-image follow-up, the float, the great energy
// blade's beams), the change at half its bar (it rises, lets a wave of light go, and turns from red to grey-violet, once), the second
// half frenzied and faster (the corkscrew dive, dodge bursts, the palm beam, the off hand's blade, the reverse-exploding streak).
// Every blow through e.damage; the after-images catch a panic dodge and not a timed one; the pools capped; the Reader still life II;
// the frenzy's speed-up and its telegraph floor; calm under reduced motion; no mouth.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WATCHER_FIGHT, tickWatcher, watcherLivesBegin, watcherLifeHold, watcherFightOf } from '../src/watcher-fight.ts';
import { WATCHER_SWORD, swordLoose, swordClear, swordPace, streakPoint, streakBurstAt } from '../src/watcher-sword.ts';
import { drawSwordsman, drawSwordMarks, SWORD_SKINS, swordSkinOf } from '../src/watcher-sword-render.ts';
import { drawWatcherBody } from '../src/watcher-fight-render.ts';
import { SKIN_TONES } from '../src/cosmetics.ts';

const X = WATCHER_FIGHT, S = WATCHER_SWORD, src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const GUARD = .42, DODGE = { time: .26, far: 3 }, DT = 1 / 30, blow = (k) => Math.max(1, Math.round(10 * k));
// Life III alone: a world that records every blow (and when), a Wayfarer who dodges (a guard of 0.42 s, carried `far` over `time` s).
function duel({ player = { x: 16.5, y: 19.45 }, share = 1, half = share <= S.change.at } = {}) {
  const e = { id: 'w', x: X.arena.centre.x, y: X.arena.centre.y, hp: 3000, maxHp: 3000, damage: 10, watcherBoss: true }, hits = [], said = [];
  const me = { ...player, inv: 0, dodge: null }, T = { t: 0 };
  const w = { dt: DT, save: { farArray: {} }, player: me, enemies: [e], projectiles: [], kit: {}, open: () => true,
    hurt: (_, n, o) => { if (me.inv > 0) return false; hits.push({ n, t: T.t, wave: !!F?.sw?.wave?.on, ...o }); return true; }, say: (t) => said.push(t), reflect: () => null, fold: () => true };
  watcherLivesBegin(e); watcherLifeHold(e); watcherLifeHold(e); const F = e.watcherFight; F.shift = null; F.page = true; F.lastIn = 1e9; e.untargetable = false; e.hp = Math.round(e.maxHp * share); F.sw.half = half;
  const tick = (sec, each = null) => { for (let i = 0; i < Math.round(sec * 30); i++) { T.t += DT; if (me.dodge) { const d = me.dodge, k = Math.min(DT, d.left); me.x += d.x * DODGE.far / DODGE.time * k; me.y += d.y * DODGE.far / DODGE.time * k; if ((d.left -= DT) <= 0) me.dodge = null; } me.inv = Math.max(0, me.inv - DT); tickWatcher(e, w); each?.(); } };
  const dodge = (x, y) => { const m = Math.sqrt(x * x + y * y) || 1; me.dodge = { x: x / m, y: y / m, left: DODGE.time }; me.inv = GUARD; };
  const start = (id) => { const sw = F.sw, list = S.combos; sw.combo = list.findIndex((c) => c[0] === id); if (sw.combo < 0) { sw.combo = S.combos.length + S.wild.findIndex((c) => c[0] === id); } sw.step = 0; sw.gap = 0; sw.id = ''; sw.phase = 'gap'; sw.rest = 0; assert.ok(sw.combo >= 0, id); tick(DT); assert.equal(sw.id, id); };
  const hold = () => { F.sw.gap = 1e9; }; // nothing more after the move under way
  return { e, F, w, me, hits, said, tick, dodge, start, hold, T };
}

test('the table: each new move a windup and a recovery, every blow a share of its blow; the dive\'s blade harder than its beams; the change once at half; the pools fixed', () => {
  for (const id of ['echo', 'float', 'great', 'dive', 'burst', 'palm', 'throw', 'dual', 'streak']) { const M = S[id]; assert.ok(M.windup > 0 && M.recover > 0, id); for (const [k, v] of Object.entries(M)) if (/amage$/.test(k)) assert.ok(v > 0 && v <= 2, `${id}.${k} a share of its blow, never more than its heaviest`); }
  assert.ok(S.dive.swordDamage > S.dive.beamDamage * 2, 'the blade\'s touch hurts more than a beam');
  assert.equal(S.change.at, .5); assert.ok(S.change.damage > 0 && S.change.rise >= .6, 'the wave: a blow, and a telegraph you can read');
  for (const id of ['echo', 'float', 'great']) assert.ok(S.combos.some((c) => c.includes(id)), `${id}: the first half`);
  for (const id of ['dive', 'burst', 'palm', 'throw', 'dual', 'streak']) { assert.ok(!S.combos.some((c) => c.includes(id)), `${id}: not before the change`); assert.ok(S.wild.some((c) => c.includes(id)), `${id}: the second half`); }
  const D = duel(); assert.equal(D.F.sw.ghosts.length, S.caps.ghosts); assert.equal(D.F.sw.arcs.length, S.caps.arcs); assert.equal(D.F.sw.streaks.length, S.caps.streaks);
});

test('the Reader is still life II, and the Swordsman life III, red at first', () => {
  const e = { id: 'w', x: X.arena.centre.x, y: X.arena.centre.y, hp: 3000, maxHp: 3000, damage: 10, watcherBoss: true };
  const w = { dt: DT, save: { farArray: {} }, player: { x: 16, y: 24 }, enemies: [e], projectiles: [], kit: {}, open: () => true, hurt: () => true, say: () => {}, reflect: () => null, fold: () => true };
  watcherLivesBegin(e); watcherLifeHold(e); const F = watcherFightOf(e); assert.equal(F.life, 2); assert.equal(F.phase, 'stroke'); F.shift = null; const x0 = e.x;
  for (let i = 0; i < 90; i++) tickWatcher(e, w); assert.notEqual(e.x, x0, 'the Reader drifts'); assert.equal(F.sw.id, '', 'the Swordsman does nothing in life II');
  let drew = 0; const ctx = new Proxy({}, { get: (t, k) => (k === 'ellipse' ? () => drew++ : () => {}), set: () => true }); drawWatcherBody(ctx, { k: 0, b: 0, u: 40, t: 1, e }); assert.ok(drew > 0);
  watcherLifeHold(e); assert.equal(F.life, 3); assert.equal(F.sw.half, false); assert.equal(swordSkinOf(F), SWORD_SKINS.red);
  assert.equal(SWORD_SKINS.red.skin, SKIN_TONES.find((t) => t.id === 'red').hex, 'the Wardrobe\'s Deep red'); assert.equal(SWORD_SKINS.violet.skin, '#9d93ad', 'the grey-violet it first had');
});

test('the change at half its bar: it fires once (after the move under way), rises, lets the wave go (a blow through e.damage, dodged with a dodge), turns violet; the wild moves unlock; one way', () => {
  const D = duel({ share: 1 }); D.tick(1); assert.equal(D.F.sw.half, false); D.e.hp = Math.round(D.e.maxHp * .49); let rose = 0, at = -1;
  D.tick(6, () => { if (D.F.sw.change.on && !D.F.sw.change.out) rose = Math.max(rose, D.F.sw.pose.hover); if (D.F.sw.half && at < 0) at = D.T.t; });
  assert.ok(D.F.sw.half, 'it changed'); assert.ok(rose > .9, 'it rose into the air first'); assert.equal(swordSkinOf(D.F), SWORD_SKINS.violet); assert.equal(D.said.filter((t) => t === S.text.change).length, 1);
  assert.ok(D.hits.some((h) => h.n === blow(S.change.damage)), `the wave struck her (${D.hits.map((h) => h.n)})`);
  // dodged: a dodge as the ring reaches her
  const R = duel({ share: 1 }); R.tick(.5); R.e.hp = Math.round(R.e.maxHp * .49); let dodged = false;
  R.tick(6, () => { const Wv = R.F.sw.wave; if (!dodged && Wv.on) { const d = Math.sqrt((R.me.x - Wv.x) ** 2 + (R.me.y - Wv.y) ** 2); if (d - Wv.r < 1.2) { dodged = true; R.me.inv = GUARD; } } });
  assert.ok(dodged); assert.ok(!R.hits.some((h) => h.n === blow(S.change.damage) && h.wave), 'dodged');
  // once: whole again or lower, it never changes back nor again; a turn's clearing keeps it; a fresh fight is red
  D.e.hp = D.e.maxHp; D.tick(3); D.e.hp = Math.round(D.e.maxHp * .3); D.tick(3); assert.equal(D.said.filter((t) => t === S.text.change).length, 1); swordClear(D.F.sw); assert.ok(D.F.sw.half);
  // the wild moves come only after it
  const W = duel({ share: .8 }), first = new Set(), second = new Set(); W.tick(120, () => { if (W.F.sw.id) first.add(W.F.sw.id); });
  W.e.hp = Math.round(W.e.maxHp * .4); W.tick(160, () => { if (W.F.sw.id && W.F.sw.half) second.add(W.F.sw.id); });
  for (const id of ['dive', 'burst', 'palm', 'throw', 'dual', 'streak']) assert.ok(!first.has(id), `${id} not in the first half`);
  assert.ok(['dive', 'burst', 'palm', 'throw', 'dual', 'streak'].filter((id) => second.has(id)).length >= 4, `the second half's own: ${[...second]}`);
  assert.ok(first.has('echo') || first.has('great') || first.has('float'), 'the first half\'s own');
});

test('the after-image (echo): a panic dodge at the slash is caught where she rolled; a dodge timed to the after-image escapes it; the blows through e.damage', () => {
  // she stands beyond the slash's reach, so only the after-image can strike
  const P = duel({ player: { x: 16.5, y: 19.95 } }); P.start('echo'); P.hold(); P.tick(2, () => { if (P.F.sw.phase === 'recover' && P.F.sw.t <= DT && !P.me.dodge && P.me.inv <= 0) P.dodge(1, 0); });
  assert.ok(P.hits.some((h) => h.n === blow(S.echo.ghostDamage)), `the panic dodge is caught (${P.hits.map((h) => h.n)})`);
  const R = duel({ player: { x: 16.5, y: 19.95 } }); R.start('echo'); R.hold(); let late = false;
  R.tick(2, () => { const g = R.F.sw.ghosts.find((q) => q.on && q.locked); if (!late && g && g.t >= S.echo.aim + .05) { late = true; R.dodge(1, 0); } });
  assert.ok(late); assert.ok(!R.hits.some((h) => h.n === blow(S.echo.ghostDamage)), 'the timed dodge escapes');
  assert.ok(S.echo.delay - S.echo.aim < GUARD + .05 && S.echo.delay > GUARD + .1, 'tuned round the dodge\'s guard');
  const N = duel({ player: { x: 16.5, y: 17.2 } }); N.start('echo'); N.hold(); N.tick(.7); assert.ok(N.hits.some((h) => h.n === blow(S.echo.damage)), 'the slash itself, close');
});

test('dodge bursts (the second half): the dash and slash, then its after-image runs the same path and catches a panic dodge', () => {
  const P = duel({ player: { x: 16.5, y: 22 }, share: .4 }); P.start('burst'); P.hold(); let did = false;
  P.tick(2.5, () => { if (!did && P.F.sw.id === 'burst' && P.F.sw.phase === 'dash') { did = true; P.dodge(1, 0); } });
  assert.ok(P.hits.some((h) => h.n === blow(S.burst.ghostDamage)), `the after-image caught the panic dodge (${P.hits.map((h) => h.n)})`);
  assert.ok(P.F.sw.ghosts.every((q) => !q.on), 'its after-image gone once it has cut');
});

test('the great energy blade: the downward beam runs out across the whole floor; the level line, as wide as the floor, travels out at her; chained two or three', () => {
  const far = duel({ player: { x: 16.5, y: 15.45 + 24 } }); far.start('great'); far.hold(); let reach = 0; far.tick(5, () => { for (const q of far.F.sw.arcs) if (q.on && q.kind === 'v') reach = Math.max(reach, q.d); });
  assert.ok(reach >= S.great.vReach - 1 && S.great.vReach >= 26, `the beam travels the section (${reach})`); assert.ok(far.hits.some((h) => h.n === blow(S.great.damage)), 'struck 24 tiles away');
  const side = duel({ player: { x: 16.5, y: 23 } }); side.start('great'); side.hold(); let moved = false;
  side.tick(5, () => { const sw = side.F.sw; if (sw.phase === 'tele' && sw.cnt === 0 && sw.t <= DT) sw.cnt = 1; /* its first a level line */ const q = sw.arcs.find((a) => a.on && a.kind === 'h'); if (q && !moved) { moved = true; side.me.x += 11; } });
  assert.ok(moved); assert.ok(side.hits.some((h) => h.n === blow(S.great.damage)), 'the level line caught her 11 tiles to the side');
  assert.deepEqual([...S.great.slashes], [2, 3]);
});

test('the reverse-exploding streak: it bursts from the END of the cut back to its start (the newest first); one blow', () => {
  const when = (end) => { const D = duel({ player: { x: 16.5, y: 21 }, share: .4 }); D.start('streak'); D.hold(); let t0 = -1;
    D.tick(3, () => { const q = D.F.sw.streaks.find((s) => s.on); if (q && t0 < 0) { t0 = D.T.t - DT; const o = streakPoint(q, end ? 0 : S.streak.bursts - 1, { x: 0, y: 0 }); D.me.x = o.x; D.me.y = o.y; D.me.inv = 0; } });
    const h = D.hits.find((x) => x.n === blow(S.streak.damage)); assert.ok(h, 'struck'); return h.t - t0; };
  const tEnd = when(true), tStart = when(false); assert.ok(tEnd < tStart, `end ${tEnd} before start ${tStart}`);
  assert.ok(Math.abs(tEnd - streakBurstAt(0)) < .07 && Math.abs(tStart - streakBurstAt(S.streak.bursts - 1)) < .07);
  const q = { ax: 0, ay: 0, bx: 8, by: 0 }, o = { x: 0, y: 0 }; assert.equal(streakPoint(q, 0, o).x, 8, 'burst 0 at the end of the cut'); assert.equal(streakPoint(q, S.streak.bursts - 1, o).x, 0, 'the last at its start');
});

test('the corkscrew dive: down on all fours, then past her; the blade\'s touch a heavier blow than its 3-6 beams', () => {
  const D = duel({ player: { x: 16.5, y: 19.5 }, share: .4 }); D.start('dive'); D.hold(); let fours = 0, cork = false, thrown = 0;
  D.tick(3, () => { const sw = D.F.sw; fours = Math.max(fours, sw.pose.fours); if (sw.pose.cork >= 0) cork = true; if (sw.phase === 'dive') thrown = Math.max(thrown, sw.n); });
  assert.ok(fours > .9 && cork); assert.ok(thrown >= S.dive.beams[0] && thrown <= S.dive.beams[1], `${thrown} beams`);
  assert.ok(D.hits.some((h) => h.n === blow(S.dive.swordDamage)), `its blade (${D.hits.map((h) => h.n)})`); assert.ok(blow(S.dive.swordDamage) > blow(S.dive.beamDamage) * 2);
});

test('the palm, the thrown blade and the dual cuts: each strikes through e.damage', () => {
  const P = duel({ player: { x: 16.5, y: 23 }, share: .4 }); P.start('palm'); P.hold(); P.tick(3); assert.ok(P.hits.some((h) => h.n === blow(S.palm.damage)), `the palm beam (${P.hits.map((h) => h.n)})`);
  const T = duel({ player: { x: 16.5, y: 23 }, share: .4 }); T.start('throw'); T.F.sw.step = 1; T.hold(); T.tick(2.5); assert.ok(T.hits.some((h) => h.n === blow(S.throw.damage)), 'the thrown blade');
  const U = duel({ player: { x: 16.5, y: 18 }, share: .4 }); U.start('dual'); U.hold(); U.tick(3); assert.ok(U.hits.filter((h) => h.n === blow(S.dual.damage)).length >= 2, 'the wild cuts');
});

test('the frenzy: everything faster in the second half (its walk, windups, recoveries, gaps), every telegraph never under its floor; the first half untouched', () => {
  const Fz = S.frenzy; assert.ok(Fz.move > 1 && Fz.windup < 1 && Fz.recover < 1 && Fz.gap < 1 && Fz.minTele >= .25);
  const sw = { half: false, id: 'cross', phase: 'tele' }; assert.equal(swordPace(sw), 1, 'the first half: its own pace');
  sw.half = true; assert.ok(Math.abs(swordPace(sw) - 1 / Fz.windup) < 1e-9); sw.phase = 'recover'; assert.ok(Math.abs(swordPace(sw) - 1 / Fz.recover) < 1e-9); sw.phase = 'dash'; assert.equal(swordPace(sw), Fz.move);
  // the floor: every move's every telegraph phase lasts at least min(its length, minTele)
  for (const id of Object.keys(S)) { const M = S[id]; if (!M || typeof M !== 'object' || !(M.windup > 0 || M.hold > 0)) continue;
    for (const [ph, key] of [['windup', 'windup'], ['tele', 'tele'], ['tele', 'telegraph'], ['tell', 'tell'], ['beat', 'beat'], ['cuts', 'each']]) { const len = M[key]; if (!(len > 0)) continue; const p = swordPace({ half: true, id, phase: ph }); assert.ok(len / p >= Math.min(len, Fz.minTele) - 1e-9, `${id}.${key}: ${len / p}`); assert.ok(p >= 1, `${id}.${key}: never slower`); } }
  // in play: the cross lands sooner, its telegraph still shown
  const time = (half) => { const D = duel({ player: { x: 16.5, y: 19 }, half }); D.start('cross'); D.hold(); let t = -1; D.tick(3, () => { if (t < 0 && D.hits.length) t = D.T.t; }); return t; };
  const slow = time(false), fast = time(true); assert.ok(fast > 0 && slow > 0 && fast < slow * .85, `${slow} → ${fast}`); assert.ok(fast >= S.cross.telegraph * Fz.windup, 'its telegraph still shown');
});

test('pools capped over long frenzied fights; nothing left after a turn; deterministic', () => {
  const D = duel({ share: .4, player: { x: 16, y: 21 } }); let max = { ghosts: 0, arcs: 0, streaks: 0, beams: 0 };
  D.tick(240, () => { D.me.x = 16 + Math.sin(D.T.t * .7) * 6; D.me.y = 20 + Math.cos(D.T.t * .5) * 4; const L = swordLoose(D.F.sw); for (const k of Object.keys(max)) max[k] = Math.max(max[k], L[k]); D.e.hp = Math.round(D.e.maxHp * .4); });
  assert.ok(max.ghosts <= S.caps.ghosts && max.arcs <= S.caps.arcs && max.streaks <= S.caps.streaks && max.beams <= S.caps.beams, JSON.stringify(max));
  swordClear(D.F.sw); const L = swordLoose(D.F.sw); assert.equal(L.ghosts + L.arcs + L.streaks + L.beams, 0);
  const run = () => { const R = duel({ share: .4, player: { x: 16, y: 21 } }); R.tick(40, () => { R.me.x = 16 + Math.sin(R.T.t) * 5; }); return JSON.stringify(R.F.sw) + R.hits.map((h) => h.n).join(); };
  assert.equal(run(), run());
});

test('drawn: red then violet, its after-images, beams, streaks and the change; calm under reduced motion (no burst flash, no change flash); no mouth', () => {
  const fills = []; const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { if (k === 'fillStyle' || k === 'strokeStyle') fills.push(String(v)); t[k] = v; return true; } });
  const D = duel({ share: .4, player: { x: 16.5, y: 21 } }); D.start('streak'); D.hold(); D.tick(1.2, () => { drawSwordMarks(ctx, D.e, D.F, 32, D.T.t * 1000, true, X.v2.page); drawSwordsman(ctx, 100, 200, 40, D.F, D.T.t, true); });
  assert.ok(!fills.some((f) => f.startsWith('rgba(255,240,252')), 'no burst flash with reduced motion');
  fills.length = 0; const L = duel({ share: .4, player: { x: 16.5, y: 21 } }); L.start('streak'); L.hold(); L.tick(1.2, () => drawSwordMarks(ctx, L.e, L.F, 32, L.T.t * 1000, false, X.v2.page)); assert.ok(fills.some((f) => f.startsWith('rgba(255,240,252')), 'its bursts without it');
  const C = duel({ share: 1 }); C.e.hp = Math.round(C.e.maxHp * .45); fills.length = 0; C.tick(3, () => { drawSwordsman(ctx, 100, 200, 40, C.F, C.T.t, true); drawSwordMarks(ctx, C.e, C.F, 32, C.T.t * 1000, true, X.v2.page); }); assert.ok(!fills.some((f) => f.startsWith('rgba(255,240,252')), 'the change: no flash with reduced motion');
  for (const id of ['echo', 'float', 'great', 'dive', 'burst', 'palm', 'throw', 'dual']) { const G = duel({ share: .4 }); G.start(id); G.hold(); G.tick(2.5, () => { drawSwordsman(ctx, 100, 200, 40, G.F, G.T.t, false); drawSwordMarks(ctx, G.e, G.F, 32, G.T.t * 1000, false, X.v2.page); }); }
  assert.ok(!/mouth/i.test(src('src/watcher-sword-render.ts').replace(/\/\/.*$/gm, '')) && !('look' in S), 'no mouth');
});
