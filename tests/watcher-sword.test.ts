// The Watcher's last life, the Swordsman (Tim, 2026-12-30: "this is the form he chooses when he needs the scalpel"; watcher-sword.ts):
// its moves and combos; each tuned so a panic dodge is caught and a read one escapes (the dodge's guard is 0.42 s, combat.ts
// DODGE_GUARD); the clap, the boomerang, the after-images, the stance's counter, the waves along the rules; the last-stand flurry and
// its long rest; its fixed pools and caps; determinism; everything cleared on a turn or its last breath; the drawing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WATCHER_FIGHT, tickWatcher, watcherLivesBegin, watcherLifeHold } from '../src/watcher-fight.ts';
import { WATCHER_SWORD, swordLoose } from '../src/watcher-sword.ts';
import { drawSwordsman, drawSwordMarks } from '../src/watcher-sword-render.ts';
import { drawWatcherBody } from '../src/watcher-fight-render.ts';

const X = WATCHER_FIGHT, S = WATCHER_SWORD, src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const GUARD = .42, DODGE = { time: .26, far: 3 };
// The Swordsman on its page (the fight's rules alone): life III, a world that records every blow, a Wayfarer who can dodge (a guard
// of 0.42 s, carried `far` tiles over `time` s).
function duel({ player = { x: 16, y: 24 }, share = 1 } = {}) {
  const e = { id: 'w', x: X.arena.centre.x, y: X.arena.centre.y, hp: 3000, maxHp: 3000, damage: 10, watcherBoss: true }, hits = [], said = [];
  const me = { ...player, inv: 0, dodge: null };
  const w = { dt: 1 / 30, save: { farArray: {} }, player: me, enemies: [e], projectiles: [], kit: {}, open: () => true,
    hurt: (_, n, o) => { if (me.inv > 0) return false; hits.push({ n, t: T.t, ...o }); return true; }, say: (t) => said.push(t), reflect: () => null, fold: (x, y) => { me.x = x; me.y = y; return true; } };
  watcherLivesBegin(e); watcherLifeHold(e); watcherLifeHold(e); const F = e.watcherFight; F.shift = null; F.page = true; F.lastIn = 1e9; e.untargetable = false; e.hp = Math.round(e.maxHp * share); F.sw.half = share <= S.change.at; // (2026-12-31: below half its bar it has changed: its second half)
  const T = { t: 0 };
  const tick = (sec, each = null) => { for (let i = 0; i < Math.round(sec * 30); i++) { T.t += 1 / 30; if (me.dodge) { const d = me.dodge, k = Math.min(1 / 30, d.left); me.x += d.x * DODGE.far / DODGE.time * k; me.y += d.y * DODGE.far / DODGE.time * k; if ((d.left -= 1 / 30) <= 0) me.dodge = null; } me.inv = Math.max(0, me.inv - 1 / 30); each?.(); tickWatcher(e, w); } };
  const dodge = (x, y) => { const m = Math.hypot(x, y) || 1; me.dodge = { x: x / m, y: y / m, left: DODGE.time }; me.inv = GUARD; };
  // begin `id` now (its combo, the first that starts with it)
  const start = (id) => { const sw = F.sw; sw.combo = S.combos.findIndex((c) => c[0] === id); sw.step = 0; sw.gap = 0; sw.id = ''; sw.phase = 'gap'; sw.rest = 0; assert.ok(sw.combo >= 0, id); tick(1 / 30); assert.equal(sw.id, id); };
  return { e, F, w, me, hits, said, tick, dodge, start, T };
}

test('the table: every combo two or three of its own moves (one alone for the long ones), each move its windup and its recovery; the flurry\'s chains three; pools fixed', () => {
  const moves = ['lunge', 'beams', 'clap', 'blades', 'cross', 'sunder', 'feint', 'stance', 'whirl', 'plant', 'fold', 'echo', 'float', 'great', 'knee', 'flyknee', 'kneedrop', 'roundhouse', 'flyhouse']; // (2026-12-31: the first half's own three and the five kicks added; the second half's in watcher-sword-halves.test.ts)
  for (const c of S.combos) { assert.ok(c.length >= 1 && c.length <= 3, c.join()); for (const id of c) assert.ok(moves.includes(id), id); }
  assert.ok(S.combos.filter((c) => c.length >= 2).length >= 6, 'it chains its moves into a duel');
  for (const id of moves) { const M = S[id]; assert.ok(M, id); assert.ok((M.windup ?? M.hold) > 0, `${id}: a windup`); assert.ok((M.recover ?? M.wait) > 0, `${id}: a recovery`); }
  for (const c of S.flurry.chains) assert.equal(c.length, 3); assert.ok(S.flurry.rest >= 2, 'one long rest to punish'); assert.ok(S.flurry.gap < S.gap[0] && S.flurry.link < S.link);
  const D = duel(); assert.equal(D.F.sw.beams.length, S.caps.beams); assert.equal(D.F.sw.blades.length, S.caps.blades); assert.equal(D.F.sw.rings.length, 2); assert.equal(S.caps.blades, 6);
});

test('lunge into a spin: a dodge at its first cue is caught (it dashes to where she went, a beat, then two circles); a dodge at the beat escapes', () => {
  const P = duel({ player: { x: 16, y: 18 } }); P.start('lunge'); P.tick(.05); P.dodge(0, 1); /* from the distance it keeps */ P.tick(3); assert.ok(P.hits.some((h) => h.n === Math.round(10 * S.lunge.d1) || h.n === Math.round(10 * S.lunge.d2) || h.n === Math.round(10 * S.lunge.touchDamage)), 'the panic dodge is caught');
  const R = duel({ player: { x: 16, y: 18 } }); R.start('lunge'); let dodged = false; R.tick(3, () => { const sw = R.F.sw; if (!dodged && sw.id === 'lunge' && sw.phase === 'beat' && sw.t >= S.lunge.beat - .1) { dodged = true; const dx = R.me.x - (R.e.x), dy = R.me.y - (R.e.y); R.dodge(dx, dy); } });
  assert.ok(dodged); assert.ok(!R.hits.some((h) => h.n === Math.round(10 * S.lunge.d1) || h.n === Math.round(10 * S.lunge.d2)), `the read dodge escapes both circles (${R.hits.map((h) => h.n)})`);
  assert.ok(S.lunge.beat + S.lunge.windup > GUARD && S.lunge.gap2 > GUARD * .9, 'its beats outlast a dodge\'s guard');
});

test('the feint: a dodge at the great overhead is caught by the thrust that follows; a dodge as the thrust shows escapes', () => {
  const P = duel({ player: { x: 16, y: 18 } }); P.start('feint'); P.tick(.05); P.dodge(1, 0); P.tick(2); assert.ok(P.hits.some((h) => h.n === Math.round(10 * S.feint.damage)), 'caught');
  const R = duel({ player: { x: 16, y: 18 } }); R.start('feint'); let dodged = false; R.tick(2, () => { const sw = R.F.sw; if (!dodged && sw.id === 'feint' && sw.phase === 'thrust') { dodged = true; R.dodge(1, 0); } });
  assert.ok(dodged); assert.ok(!R.hits.some((h) => h.n === Math.round(10 * S.feint.damage)), 'escaped'); assert.ok(S.feint.stop + S.feint.thrust > GUARD, 'the thrust lands after an early dodge\'s guard');
});

test('blade beams: a fan thrown at where she stood (no homing); some hang, brighten and come back to it; at most the pool', () => {
  let backs = 0, outs = 0;
  for (let k = 0; k < 8; k++) { const D = duel({ player: { x: 16, y: 21 } }); for (let i = 0; i < k; i++) D.F.seq++; D.start('beams'); D.tick(S.beams.windup + .05); const live = D.F.sw.beams.filter((q) => q.on); assert.ok(live.length >= S.beams.count[0] && live.length <= S.caps.beams);
    const dirs = live.map((q) => [q.dx, q.dy]); D.me.x = 26; D.tick(.5); assert.deepEqual(D.F.sw.beams.filter((q) => q.on && !q.ret).map((q) => [q.dx, q.dy]), dirs.slice(0, D.F.sw.beams.filter((q) => q.on && !q.ret).length), 'no homing');
    D.tick(S.beams.out + S.beams.hang); if (D.F.sw.beams.some((q) => q.on && q.ret)) backs++; else outs++; }
  assert.ok(backs >= 1 && outs >= 1, `not every time: ${backs} came back, ${outs} flew on`);
});

test('clap rings: a ring out, a second after it; sometimes the first turns and closes and the two meet on her, the band bursting wider than either; sometimes it just leaves', () => {
  let claps = 0, leaves = 0;
  for (let k = 0; k < 10; k++) { const D = duel({ player: { x: 16, y: 21 } }); for (let i = 0; i < k * 3; i++) D.F.seq++; D.start('clap'); let burst = null, maxR = 0;
    D.tick(9, () => { const sw = D.F.sw; if (sw.burst.on && !burst) burst = { r: sw.burst.r }; maxR = Math.max(maxR, swordLoose(sw).rings); });
    assert.ok(maxR <= 2); if (burst) { claps++; assert.ok(S.clap.burst * 2 > S.clap.width, 'wider than either ring'); } else leaves++; }
  assert.ok(claps >= 1 && leaves >= 1, `${claps} claps, ${leaves} left`);
  // they meet where she stood: standing still, the burst takes her
  for (let k = 0; k < 10; k++) { const D = duel({ player: { x: 16, y: 18 } }); for (let i = 0; i < k * 3; i++) D.F.seq++; D.start('clap'); D.tick(9); if (D.hits.some((h) => h.n === Math.round(10 * S.clap.burstDamage))) return; }
  assert.fail('the clap\'s burst never struck where the rings met');
});

test('the raised blade: four to six after-images that hunt her, spin, thrust (sticking in the page a second) and chop, each telegraphed; never more than six', () => {
  const D = duel({ player: { x: 16, y: 21 } }); D.start('blades'); D.tick(S.blades.windup + .05); const n = swordLoose(D.F.sw).blades; assert.ok(n >= 4 && n <= 6, `${n}`);
  const modes = new Set(); let stuck = 0, maxB = 0; D.tick(S.blades.life, () => { for (const q of D.F.sw.blades) { if (q.mode) modes.add(q.mode); if (q.stuck > 0) stuck++; } maxB = Math.max(maxB, swordLoose(D.F.sw).blades); D.me.x = 16 + 5 * Math.cos(D.T.t); D.me.y = 21 + 3 * Math.sin(D.T.t * 1.3); });
  assert.deepEqual([...modes].sort(), ['chop', 'spin', 'thrust']); assert.ok(stuck >= 25, 'a thrust sticks a second'); assert.ok(maxB <= S.caps.blades); D.tick(2); D.start('blades'); D.tick(S.blades.windup + .05); assert.ok(swordLoose(D.F.sw).blades <= S.caps.blades);
  D.tick(1); D.F.sw.gap = 1e9; /* (2026-12-31: its longer combo list; no new move while they fade) */ D.tick(S.blades.life); assert.equal(swordLoose(D.F.sw).blades, 0, 'they fade');
});

test('the stance: struck in its guard, it answers with a circle; left alone, it rises and nothing happens', () => {
  const L = duel({ player: { x: 16, y: 17 } }); L.start('stance'); L.tick(S.stance.hold + S.stance.recover + .2); assert.ok(!L.hits.some((h) => h.n === Math.round(10 * S.stance.damage)), 'waiting it out is safe');
  const H = duel({ player: { x: 16, y: 17 } }); H.start('stance'); H.tick(.3); H.e.hp -= 5; H.tick(S.stance.tell + .2); assert.ok(H.hits.some((h) => h.n === Math.round(10 * S.stance.damage)), 'the counter');
});

test('the whirl step: it runs (no teleport) to stand behind her and backhands; the plant: a ring round it and waves along every ruled line (only on the lines)', () => {
  const W = duel({ player: { x: 16, y: 20 } }); W.start('whirl'); let maxStep = 0, px = W.e.x, py = W.e.y; W.tick(S.whirl.windup + S.whirl.dash + .05, () => { maxStep = Math.max(maxStep, Math.hypot(W.e.x - px, W.e.y - py)); px = W.e.x; py = W.e.y; });
  assert.ok(W.e.y > 20, 'behind her'); assert.ok(maxStep <= S.whirl.speed / 30 + 1e-6, 'it runs there'); W.tick(S.whirl.tell + .1); assert.ok(W.hits.some((h) => h.n === Math.round(10 * S.whirl.damage)));
  const P = X.v2.page, ruled = P.y0 + P.rule - 1 + .82, between = ruled + 1.4;
  for (const [y, hit] of [[ruled, true], [between, false]]) { const D = duel({ player: { x: 24, y: y - .52 } }); D.start('plant'); D.tick(S.plant.windup + 3); assert.equal(D.hits.some((h) => h.n === Math.round(10 * S.plant.damage)), hit, `at y ${y.toFixed(2)}`); }
});

test('combos: its moves chain, two or three at a time, a short link between; below a quarter of its last bar the flurry: three-move chains, shorter gaps, then one long rest', () => {
  const D = duel({ player: { x: 16, y: 20 } }); const seq = []; let last = '', gapAt = 0;
  D.tick(80, () => { const sw = D.F.sw; if (sw.id && sw.id !== last) { seq.push({ id: sw.id, gap: D.T.t - gapAt }); } if (!sw.id && last) gapAt = D.T.t; last = sw.id; D.me.x = 16 + 4 * Math.cos(D.T.t / 3); D.me.y = 20 + 2 * Math.sin(D.T.t / 2); });
  assert.ok(seq.length >= 15, `${seq.length} moves`); assert.ok(new Set(seq.map((q) => q.id)).size >= 8, 'its whole art');
  const linked = seq.filter((q) => q.gap <= S.link + .1).length; assert.ok(linked >= 4, `${linked} moves chained on a link`);
  const F = duel({ player: { x: 16, y: 20 }, share: .2 }); let rests = 0, inRest = false, chainGaps = []; last = ''; gapAt = 0;
  F.tick(40, () => { const sw = F.F.sw; if (sw.rest > 0 && !inRest) { rests++; assert.ok(Math.abs(sw.rest - S.flurry.rest) < .05); } inRest = sw.rest > 0; if (sw.id && sw.id !== last && last === '' && gapAt) chainGaps.push(F.T.t - gapAt); if (!sw.id && last) gapAt = F.T.t; last = sw.id; });
  assert.ok(F.F.sw.flurry && F.said.includes(S.text.flurry)); assert.ok(rests >= 2, `${rests} long rests`); assert.ok(Math.min(...chainGaps) <= S.flurry.link + .1, 'faster chains');
});

test('caps, determinism, and everything cleared on a turn or its last breath', () => {
  const runs = [0, 1].map(() => { const D = duel({ player: { x: 16, y: 20 } }); let m = { beams: 0, blades: 0, rings: 0 }; D.tick(120, () => { const l = swordLoose(D.F.sw); for (const k of Object.keys(m)) m[k] = Math.max(m[k], l[k]); D.me.x = 16 + 6 * Math.cos(D.T.t / 4); D.me.y = 18 + 4 * Math.sin(D.T.t / 3); }); return { m, F: JSON.stringify(D.F.sw), hits: D.hits.length }; });
  assert.equal(runs[0].F, runs[1].F, 'the same fight from the same state'); assert.equal(runs[0].hits, runs[1].hits);
  assert.ok(runs[0].m.beams <= S.caps.beams && runs[0].m.blades <= S.caps.blades && runs[0].m.rings <= 2, JSON.stringify(runs[0].m)); assert.ok(runs[0].m.beams >= 3); // (2026-12-31: with its longer combo list a two-minute run need not raise the blades; their count is test 6's)
  const D = duel(); D.start('blades'); D.tick(S.blades.windup + .1); D.start('beams'); D.tick(S.beams.windup + .1); assert.ok(swordLoose(D.F.sw).blades > 0 && swordLoose(D.F.sw).beams > 0);
  D.F.life = 2; watcherLifeHold(D.e); assert.equal(D.F.life, 3); assert.equal(swordLoose(D.F.sw).blades + swordLoose(D.F.sw).beams + swordLoose(D.F.sw).rings, 0, 'a turn clears them'); assert.ok(/F\.breath = \{ t: 0 \}[^\n]*clearLaid\(F\)/.test(src('src/watcher-fight.ts')) && /if \(F\.sw\) swordClear\(F\.sw\)/.test(src('src/watcher-fight.ts')), 'and its last breath (clearLaid)');
  for (const f of ['src/watcher-sword.ts', 'src/watcher-sword-render.ts']) { const t = src(f).replace(/\/\/.*$/gm, ''); assert.ok(!/Math\.hypot\(/.test(t), `${f}: no Math.hypot`); assert.ok(!/Math\.random\(/.test(t), `${f}: nothing random`); }
});

// A canvas that records nothing (the drawing's paths run; nothing is shown).
// (a canvas refuses a negative radius: the stub refuses it too, so a pose that would throw in the browser fails here)
const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'ellipse' ? (x, y, rx, ry) => { if (!(rx >= 0 && ry >= 0)) throw new Error(`ellipse radius ${rx} ${ry}`); } : k === 'arc' ? (x, y, r) => { if (!(r >= 0)) throw new Error(`arc radius ${r}`); } : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
test('the drawing: the Eye, the Reader and the Swordsman each their own (never the Listener\'s robe), in every pose of every move, its reflections as glass walkers; still under reduced motion', () => {
  const D = duel({ player: { x: 16, y: 20 } });
  for (let i = 0; i < 90 * 30; i += 7) { D.tick(7 / 30, () => { D.me.x = 16 + 5 * Math.cos(D.T.t / 3); D.me.y = 20 + 3 * Math.sin(D.T.t / 2); }); for (const quiet of [false, true]) { drawSwordsman(ctx, 100, 200, 40, D.F, D.T.t, quiet); drawSwordMarks(ctx, D.e, D.F, 32, D.T.t * 1000, quiet, X.v2.page); } }
  drawSwordsman(ctx, 100, 200, 40, D.F, 0, false, true);
  for (const life of [1, 2, 3]) { const e = { x: 16, y: 15, watcherBoss: true, watcherFight: { ...D.F, life, phase: life === 1 ? 'lid' : life === 2 ? 'stroke' : 'page' }, facing: { x: 1, y: 0 } }; drawWatcherBody(ctx, { k: 100, b: 200, u: 40, t: 1, e }); }
  drawWatcherBody(ctx, { k: 100, b: 200, u: 40, t: 1, e: { x: 3, y: 3, watcherReflection: true } });
  const mr = src('src/monster-render.ts'); assert.ok(/if \(q\.e\.watcherBoss \|\| q\.e\.watcherReflection\) return drawWatcherBody/.test(mr), 'its reflections are its own');
  assert.ok(/!e\.watcherBoss && !e\.watcherReflection/.test(src('src/close-view-beasts.ts')), 'never the Listener\'s rig in Close View');
  for (const m of ['watcher-sword', 'watcher-sword-render']) { assert.ok(src('scripts/build.mjs').includes(`'${m}'`), m); assert.ok(src('sw.js').includes(`./src/${m}.js`)); assert.ok(src('proving-ground/sw.js').includes(`../src/${m}.js`)); }
});
