// The dragons' whirls (Tim, 2026-12-29: the Crimson Tyrant's and the Doom Chaser's spin moves "rotate" the whole creature and look
// weird; rework them "with an actual animation that looks just like a whirlwind"). The Claw Whirl, the Tail Whirl and the Rolling Crush
// keep the body upright on its heading in both views (a small lean only) while a whirlwind is drawn round it; the moves' timing,
// damage and movement are the game's own and unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MONSTER_PACK, ATTACK_MODULES, DRAGON, updatePackMonster, tickPackEffects, addPackEffect } from '../src/monster-pack.ts';
import { createCombatant } from '../src/combat.ts';
import { drawPackMonster } from '../src/monster-render.ts';
import { DRAGON_WHIRL, DRAGON_ART, dragonWhirlState, drawDragonBody } from '../src/crimson-dragon-render.ts';
import { DOOM_ART } from '../src/doom-chaser-render.ts';
import { DRAGON_RIG, createDragonTrack, sampleDragon, drawDragonCloseFx } from '../src/close-view-beast-dragon.ts';

const MOVES = ['dragonClawSpin', 'dragonTailSpin', 'dragonRoll'];
const whirling = (e) => !!e.dragonSpin || e.dragonPose === 'roll';

function world(player = { x: 30, y: 20 }) {
  const open = (x, y) => x >= 0 && y >= 0 && x < 64 && y < 44;
  const w = {
    player: { ...player, hp: 1e9, maxHp: 1e9 }, dt: 1 / 60, now: 0, enemies: [], fx: [], hurts: [], playerVelocity: { x: 0, y: 0 },
    open, tileOpen: (x, y) => open(x - .5, y - .5), los: () => true,
    move(e, dx, dy) { if (!open(e.x + dx, e.y + dy)) return false; e.x += dx; e.y += dy; return true; },
    hurt(_e, amount, o = {}) { w.hurts.push({ at: w.now, amount, source: o.source, phase: w.enemies[0]?.pack?.phase }); return true; }, slow() {}, push() { return true; }, pull() {}, poison() {}, stun() {},
    addEffect(effect) { addPackEffect(w.fx, effect, w.now); }, effects: () => w.fx,
  };
  return w;
}
// One dragon doing only `id`, the Wayfarer `off` tiles away; `each(e, w, t)` every frame for `seconds`.
function fight(kind, id, seconds, each, off = { x: 4, y: 0 }) {
  const w = world({ x: 24 + off.x, y: 20 + off.y }), e = createCombatant(kind, 24, 20, true, []);
  Object.assign(e, { id: `${kind}-${id}`, aggro: true, hp: 5e5, maxHp: 1e6, damage: 40 }); e.packAttacks = [id]; e.packBossAttacks = []; w.enemies.push(e);
  for (let t = 0; t < seconds; t += w.dt) { w.now += w.dt * 1000; updatePackMonster(e, w); w.fx = tickPackEffects(w.fx, w); each(e, w, t); }
  return w;
}

// A canvas that keeps its transform and records each fill and stroke: the matrix it was drawn under and its ink.
function recorder() {
  const st = [], R = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, draws: [], strokeStyle: '', fillStyle: '', globalAlpha: 1 };
  const mul = (a, b, c, d, e, f) => { const m = R; const A = m.a * a + m.c * b, B = m.b * a + m.d * b, C = m.a * c + m.c * d, D = m.b * c + m.d * d, E = m.a * e + m.c * f + m.e, F = m.b * e + m.d * f + m.f; m.a = A; m.b = B; m.c = C; m.d = D; m.e = E; m.f = F; };
  const note = (kind) => R.draws.push({ kind, a: R.a, b: R.b, c: R.c, d: R.d, ink: kind === 'stroke' ? R.strokeStyle : R.fillStyle });
  const api = {
    save() { st.push([R.a, R.b, R.c, R.d, R.e, R.f, R.globalAlpha]); }, restore() { const s = st.pop(); if (s) [R.a, R.b, R.c, R.d, R.e, R.f, R.globalAlpha] = s; },
    translate(x, y) { mul(1, 0, 0, 1, x, y); }, rotate(r) { const c = Math.cos(r), s = Math.sin(r); mul(c, s, -s, c, 0, 0); }, scale(x, y) { mul(x, 0, 0, y, 0, 0); },
    transform(a, b, c, d, e, f) { mul(a, b, c, d, e, f); }, setTransform(a = 1, b = 0, c = 0, d = 1, e = 0, f = 0) { Object.assign(R, { a, b, c, d, e, f }); }, resetTransform() { Object.assign(R, { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }); },
    getTransform() { return { a: R.a, b: R.b, c: R.c, d: R.d, e: R.e, f: R.f }; },
    fill() { note('fill'); }, stroke() { note('stroke'); }, fillRect() { note('fill'); }, strokeRect() { note('stroke'); },
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }),
  };
  return new Proxy(R, { get: (o, k) => k in api ? api[k] : k in o ? o[k] : () => {}, set: (o, k, v) => { o[k] = v; return true; } });
}
// The body's draws: everything but the whirlwind's own inks. Its rotation is the median of their matrices' angles (the head and horns
// turn on their own); a mirrored or squashed body shows in the determinant.
const inks = (A) => new Set(Object.values(A.whirl).map((c) => `rgb(${c})`));
function bodyFrame(ctx, A) {
  const own = inks(A), body = ctx.draws.filter((d) => !own.has(d.ink)), dets = body.map((d) => d.a * d.d - d.b * d.c), angles = body.map((d) => Math.atan2(d.b * Math.sign(d.a * d.d - d.b * d.c || 1), Math.abs(d.a) > 1e-9 ? Math.abs(d.a) : 1e-9) * (d.a < 0 ? -1 : 1)).sort((p, q) => p - q);
  return { n: body.length, whirl: ctx.draws.length - body.length, minDet: Math.min(...dets.map(Math.abs)), signs: new Set(dets.map(Math.sign)), rot: angles[angles.length >> 1] || 0 };
}

test('the data: the whirl is a table; the lean is small', () => {
  assert.ok(Object.isFrozen(DRAGON_WHIRL) && Object.isFrozen(DRAGON_RIG.whirl));
  assert.ok(DRAGON_WHIRL.lean > 0 && DRAGON_WHIRL.lean <= .12); assert.ok(DRAGON_RIG.whirl.lean > 0 && DRAGON_RIG.whirl.lean <= .12);
  for (const A of [DRAGON_ART, DOOM_ART]) for (const k of ['band', 'hot', 'smoke', 'ember']) assert.match(A.whirl[k], /^\d+,\d+,\d+$/);
  assert.notEqual(DRAGON_ART.whirl.band, DOOM_ART.whirl.band, 'each dragon in its own colours');
});

test('standard view: through each whirl the body stays upright on its heading (no turn, no squash, no flip) and the whirlwind draws round it', () => {
  for (const id of MOVES) {
    let frames = 0, turning = 0, base = null, worstRot = 0, worstDet = Infinity, signs = new Set(), whirlDraws = 0;
    fight('crimsonTyrant', id, 6, (e, w) => {
      const ctx = recorder(); drawPackMonster(ctx, e, 32, w.now, 'down'); const F = bodyFrame(ctx, DRAGON_ART);
      if (e.pack?.attack === id && e.pack.phase === 'windup') base = F;
      if (!whirling(e) || !base) return; frames++;
      if (Math.abs(dragonWhirlState(e).face) < .98) { turning++; return; } // the Rolling Crush turning to run back: a turn, not a spin
      worstRot = Math.max(worstRot, Math.abs(F.rot)); worstDet = Math.min(worstDet, F.minDet / base.minDet); for (const s of F.signs) signs.add(s); whirlDraws += F.whirl;
      const S = dragonWhirlState(e); assert.ok(Math.abs(S.lean) <= DRAGON_WHIRL.lean + 1e-9, `${id}: lean ${S.lean}`);
    }, id === 'dragonRoll' ? { x: 3, y: 0 } : { x: 4, y: 0 });
    assert.ok(frames > 20, `${id}: whirl frames (${frames})`); assert.ok(turning <= (id === 'dragonRoll' ? 36 : 0), `${id}: turning frames (${turning})`); // one turnaround (the standard view's eased turn, about .55 s)
    assert.ok(worstRot <= DRAGON_WHIRL.lean + .12, `${id}: upright (body rotation ${worstRot.toFixed(3)})`); // the lean and the walk's own tilt up or down the screen
    assert.ok(worstDet > .75, `${id}: not squashed (${worstDet.toFixed(2)} of its wind-up width)`);
    if (id !== 'dragonRoll') assert.equal(signs.size, 1, `${id}: never flips round`); // the roll runs out and back, and faces the way it runs
    assert.ok(whirlDraws > frames * 10, `${id}: the whirlwind draws (${whirlDraws} over ${frames} frames)`);
  }
});

test('standard view: the old spin would fail this measure (the check is real)', () => {
  // the release-709 spin squashed the body by |cos(spin)| and flipped it; a body drawn that way under the same measure
  const e = { id: 'old-spin', x: 5, y: 5, kind: 'crimsonTyrant', dragonPose: 'spin' }, q = { k: 100, b: 200, u: 60, s: 32, flip: 1, e }, A = DRAGON_ART;
  const ok = recorder(); drawDragonBody(ok, q, 1000, A); const squashed = recorder(); squashed.translate(100, 0); squashed.scale(Math.abs(Math.cos(1.4)), 1); squashed.translate(-100, 0); drawDragonBody(squashed, { ...q, e: { ...e, id: 'old-spin-2' } }, 1000, A);
  assert.ok(bodyFrame(squashed, A).minDet < .5 * bodyFrame(ok, A).minDet);
});

test('standard view: the Doom Chaser wears the same whirl in its own colours; reduced motion holds a still swirl', () => {
  const e = { id: 'doom-whirl', x: 5, y: 5, kind: 'doomChaser', dragonPose: 'spin', dragonSpin: 2 }, q = { k: 100, b: 200, u: 60, s: 32, flip: 1, e };
  const ctx = recorder(); for (let i = 0; i < 4; i++) { e.dragonSpin += .15; drawDragonBody(ctx, q, 1000 + i * 16, DOOM_ART); }
  assert.ok(ctx.draws.some((d) => d.ink === `rgb(${DOOM_ART.whirl.band})`)); assert.ok(!ctx.draws.some((d) => d.ink === `rgb(${DRAGON_ART.whirl.band})`));
  const r = { id: 'still-whirl', x: 5, y: 5, kind: 'crimsonTyrant', dragonPose: 'spin', dragonSpin: 1, reduceMotion: true }, rq = { k: 100, b: 200, u: 60, s: 32, flip: 1, e: r };
  const angles = new Set(); let embers = 0;
  for (let i = 0; i < 6; i++) { r.dragonSpin += .3; const c = recorder(); drawDragonBody(c, rq, 1000 + i * 16, DRAGON_ART); angles.add(dragonWhirlState(r).wa); assert.equal(dragonWhirlState(r).lean, 0); embers += c.draws.filter((d) => d.ink === `rgb(${DRAGON_ART.whirl.ember})`).length; assert.ok(c.draws.some((d) => d.ink === `rgb(${DRAGON_ART.whirl.band})`), 'a still swirl'); }
  assert.equal(angles.size, 1, 'no turning'); assert.equal(embers, 0, 'no embers');
});

// ---- Close View
const scaleOf = (e) => (e.scale || 1) * DRAGON_RIG.closeViewScale;
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function cvFight(kind, id, seconds, each, { tier = 'full', reduce = false, off = { x: 4, y: 0 } } = {}) {
  const tr = createDragonTrack(kind); let now = 1000; const tracks = new Map();
  fight(kind, id, seconds, (e, w) => { now += 1000 / 60; tracks.set(e, tr);
    const f = sampleDragon(tr, e, { x: e.x + .5, y: e.y + .82, z: 0, scale: scaleOf(e), now, reduce, tier, target: { x: w.player.x, y: w.player.y }, dead: false }); tr.seen = now;
    each(e, w, tr, f, now, tracks); }, off);
  return tr;
}

test('close view: through each whirl the model keeps its heading (only a small bank), and the whirlwind is drawn round it', () => {
  const T = DRAGON_RIG.whirl.tiers.full, most = T.bands * T.ribbons * (T.segs + DRAGON_RIG.whirl.hot) + T.streaks + DRAGON_RIG.whirl.trail;
  for (const id of MOVES) {
    let frames = 0, yawOff = 0, bank = 0, turned = 0, last = null, quads = 0, cards = 0, peak = 0;
    cvFight('crimsonTyrant', id, 6, (e, w, tr, f, now, tracks) => {
      if (!whirling(e)) { last = null; return; } frames++;
      const r = tr.pose.wr, fwd = Math.atan2(r[1], r[0]); yawOff = Math.max(yawOff, Math.abs(angle(fwd - tr.yaw))); bank = Math.max(bank, Math.acos(Math.min(1, r[8] / Math.hypot(r[6], r[7], r[8]))));
      if (last != null && id !== 'dragonRoll') turned += Math.abs(angle(fwd - last)); last = fwd;
      let q = 0; const c0 = cards; drawDragonCloseFx([e], tracks, now, () => { q++; }, () => { cards++; }); quads += q; peak = Math.max(peak, q);
      assert.equal(drawDragonCloseFx([e], tracks, now + 1, () => assert.fail('a body not drawn this frame'), () => assert.fail('a body not drawn this frame')), 0); void c0;
    }, { off: id === 'dragonRoll' ? { x: 3, y: 0 } : { x: 4, y: 0 } });
    assert.ok(frames > 20, `${id}: whirl frames (${frames})`);
    assert.ok(yawOff < 1e-6, `${id}: the root faces the heading (${yawOff})`);
    assert.ok(bank <= DRAGON_RIG.whirl.lean + 1e-6, `${id}: banks at most ${DRAGON_RIG.whirl.lean} (${bank.toFixed(3)})`);
    if (id !== 'dragonRoll') assert.ok(turned < .6, `${id}: it does not spin round (${turned.toFixed(2)} rad over the whirl)`);
    assert.ok(quads > frames * 20 && cards > frames, `${id}: the whirlwind draws (${quads} strips, ${cards} cards)`); assert.ok(peak <= most, `${id}: bounded (${peak} <= ${most})`);
  }
});

test('close view: the Rolling Crush faces the way it runs, out and back', () => {
  let out = 0, back = 0;
  cvFight('crimsonTyrant', 'dragonRoll', 6, (e, w, tr) => {
    const d = e.pack?.data; if (e.dragonPose !== 'roll' || !d?.aim) return; const run = d.leg ? Math.atan2(-d.aim.y, -d.aim.x) : Math.atan2(d.aim.y, d.aim.x);
    if (Math.abs(angle(tr.yaw - run)) < .2) { if (d.leg) back++; else out++; } }, { off: { x: 3, y: 0 } });
  assert.ok(out > 10 && back > 10, `facing its run (out ${out}, back ${back})`);
});

test('close view: tiers bound it; reduced motion holds a still swirl with no embers; the Doom Chaser in its own colours', () => {
  const per = {};
  for (const tier of ['full', 'balanced', 'low']) { let peak = 0;
    cvFight('crimsonTyrant', 'dragonClawSpin', 4, (e, w, tr, f, now, tracks) => { let q = 0; drawDragonCloseFx([e], tracks, now, () => { q++; }, () => { q++; }); peak = Math.max(peak, q); }, { tier }); per[tier] = peak; }
  assert.ok(per.full > per.balanced && per.balanced > per.low && per.low > 0, JSON.stringify(per));
  const angs = new Set(); let embers = 0, strips = 0;
  cvFight('crimsonTyrant', 'dragonTailSpin', 4, (e, w, tr, f, now, tracks) => { if (!tr.whirl.on) return; angs.add(tr.whirl.ang); drawDragonCloseFx([e], tracks, now, () => { strips++; }, () => { embers++; }); }, { reduce: true });
  assert.equal(angs.size, 1, 'no turning'); assert.equal(embers, 0, 'no embers'); assert.ok(strips > 0, 'a still swirl');
  const cols = new Set(), doom = createCombatant('doomChaser', 10, 10, true, []), tr = createDragonTrack('doomChaser'); doom.id = 'doom-cv'; doom.dragonPose = 'spin';
  for (let i = 0; i < 20; i++) { doom.dragonSpin = 1 + i * .15; sampleDragon(tr, doom, { x: 10.5, y: 10.8, z: 0, scale: 3, now: 1000 + i * 16, reduce: false, tier: 'full', target: null, dead: false }); tr.seen = 1000 + i * 16; }
  drawDragonCloseFx([doom], new Map([[doom, tr]]), tr.seen, (...a) => cols.add(a[15]), () => {});
  const int = (c) => { const [r, g, b] = c.split(',').map(Number); return (r << 16) | (g << 8) | b; };
  assert.ok(cols.has(int(DOOM_ART.whirl.band)) && !cols.has(int(DRAGON_ART.whirl.band)), 'violet, not flame');
});

test('the moves themselves are unchanged: timing, reach, damage, a hit each and when it lands', () => {
  assert.deepEqual([ATTACK_MODULES.dragonClawSpin.windup, ATTACK_MODULES.dragonClawSpin.active, ATTACK_MODULES.dragonClawSpin.recover, ATTACK_MODULES.dragonClawSpin.damage], [.5, .9, .5, 1.2]);
  assert.deepEqual([ATTACK_MODULES.dragonTailSpin.windup, ATTACK_MODULES.dragonTailSpin.active, ATTACK_MODULES.dragonTailSpin.recover, ATTACK_MODULES.dragonTailSpin.damage], [.5, 1, .5, 1.3]);
  assert.deepEqual([ATTACK_MODULES.dragonRoll.windup, ATTACK_MODULES.dragonRoll.active, ATTACK_MODULES.dragonRoll.recover, ATTACK_MODULES.dragonRoll.damage], [.5, 1.6, .6, 1.3]);
  assert.equal(DRAGON.tailSpin.reach, 3.5); assert.ok(MONSTER_PACK.crimsonTyrant.attacks.includes('dragonClawSpin') && !MONSTER_PACK.doomChaser.attacks.some((a) => MOVES.includes(a)));
  for (const id of ['dragonClawSpin', 'dragonTailSpin']) { let start = null; const w = fight('crimsonTyrant', id, 4, (e, ww) => { if (start == null && e.pack?.attack === id && e.pack.phase === 'active') start = ww.now; });
    const hits = w.hurts.filter((h) => h.source === id); assert.ok(hits.length >= 1, `${id} lands`); assert.ok(Math.abs(hits[0].at - start - 1000 / 60) < 1e-6, `${id}: on the whirl's first active tick (${hits[0].at - start} ms)`); }
  const w = fight('crimsonTyrant', 'dragonRoll', 4, () => {}, { x: 3, y: 0 }); const hits = w.hurts.filter((h) => h.source === 'dragonRoll');
  assert.ok(hits.length >= 1 && hits.length <= 2 && hits.every((h) => h.phase === 'active'), JSON.stringify(hits));
});
