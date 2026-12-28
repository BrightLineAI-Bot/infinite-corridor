// The Sidelong's rework (Tim, 2026-12-28: "more arms", "a body she can see and attack", "take your recommendations", AAA in both views):
// six arms and Flanking Hands (three arms from her left, her right and behind); the body that lies open (Overreach after a Grasp that
// closes on nothing; the Heron Stoop, the vulnerable lunge); the shared pose both views read (sidelong-rig.ts); the Close View body of 40
// bones (close-view-beast-sidelong.ts) and its roster entry; the art's new marks and arrows at phone sizes; and a duel against a Wayfarer
// who dodges at four stages. Headless fights in the pack arena (tests/pachy-harness.ts); the duel in the Game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { SIDELONG, SIDELONG_ATTACKS, SIDELONG_CAPS, SIDELONG_ARM, SIDELONG_KIND, SIDELONG_ID, SIDELONG_VIEW } from '../src/sidelong.ts';
import { sidelongRunOf, resetSidelongRuntime, sidelongExposed, sidelongPoseDefaults, sidelongLive } from '../src/sidelong-moves.ts';
import { createSidelongPose, sidelongPose, SIDELONG_FORM, SIDELONG_SEGS } from '../src/sidelong-rig.ts';
import { drawSidelong, drawSidelongGround, drawSidelongView } from '../src/sidelong-render.ts';
import { sidelongMesh, createSidelongTrack, sampleSidelong, SIDELONG_SKELETON, SIDELONG_BONES, SIDELONG_CV } from '../src/close-view-beast-sidelong.ts';
import { CLOSE_VIEW_BEASTS, closeViewBeastEligible } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { createCombatant } from '../src/combat.ts';
import { freshSave } from '../src/types.ts';
import { Game, characterStats, regionalScale } from '../src/game.ts';
import { regionalThreat } from '../src/world.ts';
import { beastThreatReference, statPointTotal } from '../src/stages.ts';
import { tuneWorldBeast } from '../src/world-beasts.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the Sidelong'); }; try { return fn(); } finally { Math.random = r; } };
function world(o: any = {}) { const w: any = arena({ size: 32, player: o.player || { x: 15, y: 12 }, dodge: o.dodge }); w.width = 32; w.height = 32; return w; }
function sdlIn(w, o: any = {}) { const e: any = beast(w, SIDELONG_KIND, { id: o.id || 'S', x: o.x ?? 15, y: o.y ?? 16, hp: o.hp ?? 1e6, damage: o.damage ?? 100 }); if (o.moves) e.packAttacks = o.moves; e.sdlLookX = 0; e.sdlLookY = -1; return e; }
const by = (w, id) => w.hurts.filter((h) => h.source === id);

// ------------------------------------------------------------------------------------------------ more arms: Flanking Hands
test('six arms; Flanking Hands (0.8): three lanes from her left, her right and behind her, struck one after another; standing she takes one blow, a step the way she looks clears all three', () => noRandom(() => {
  assert.equal(SIDELONG_CAPS.arms, 6); assert.equal(SIDELONG_ARM.flank.length, SIDELONG.flank.arms); assert.equal(SIDELONG_ATTACKS.sdlFlank.damage, .8); assert.ok(SIDELONG_ATTACKS.sdlFlank.damage < SIDELONG_ATTACKS.sdlGrasp.damage);
  for (const step of [false, true]) {
    const w = world(), e = sdlIn(w, { moves: ['sdlFlank'] }); let lanes = 0, from = null, stepped = false, arms = 0;
    run(w, 4, () => { const r = sidelongRunOf(e), on = e.sdlFx.marks.filter((q) => q.on && q.kind === 'lane'); if (on.length > lanes) { lanes = on.length; from = on.map((q) => [Math.sign(Math.round(q.x - w.player.x)), Math.sign(Math.round(q.y - w.player.y))]); }
      arms = Math.max(arms, e.sdlArms.filter((a) => a.on && a.mode === 1).length);
      if (step && !stepped && r.move === 'sdlFlank' && r.phase === 'windup' && r.mt < .1) { w.player.y -= 1.6; stepped = true; } });
    assert.equal(lanes, 3, 'three lanes'); assert.equal(arms, 3, 'three arms out');
    assert.deepEqual(from.map((v) => v.join()).sort(), ['-1,0', '0,1', '1,0'], 'left, right and behind (she looks north)');
    assert.equal(by(w, 'sdlFlank').length, step ? 0 : 1, step ? 'a step forward clears it' : 'one blow at most');
  }
}));

// ------------------------------------------------------------------------------------------------ the body she can see: the Stoop and Overreach
test('Heron Stoop (1.3, under the Grasp): it steps out of the edge round to her side, rears and drives its head down on a marked circle; then it lies open 2 s, takes 3x from any side, cannot be caught out, then folds away and comes back reaching', () => noRandom(() => {
  assert.ok(SIDELONG_ATTACKS.sdlStoop.damage < SIDELONG_ATTACKS.sdlGrasp.damage, 'the Grasp stays the biggest blow');
  for (const step of [false, true]) {
    const w = world(), e = sdlIn(w, { moves: ['sdlStoop'] }); let ring = false, stoopAt = null, open = 0, gate = new Set(), shriek = false, flew = false, stepped = false, seenOpen = false;
    run(w, 6, () => { const r = sidelongRunOf(e); if (e.sdlFx.marks.some((q) => q.on && q.kind === 'ring')) ring = true;
      if (r.move === 'sdlStoop' && r.phase === 'windup' && r.mt < .15 && !stoopAt) stoopAt = [e.x - w.player.x, e.y - w.player.y];
      if (step && !stepped && stoopAt && r.move === 'sdlStoop' && r.phase === 'windup' && r.mt < .1) { w.player.x -= 2; stepped = true; }
      if (sidelongExposed(e)) { open += w.dt; gate.add(e.foldTaken); if (r.shriek.on) shriek = true; if (e.sdlSeen) seenOpen = true; }
      if (r.flee && open > 0) flew = true; if (open > 0 && r.flee === 0 && flew) r.cd.sdlStoop = 99; });
    assert.ok(ring, 'its circle is marked'); assert.equal(by(w, 'sdlStoop').length, step ? 0 : 1);
    const side = Math.abs(stoopAt[0]), ahead = -stoopAt[1]; assert.ok(side > 1 && ahead > .3, `it stands at her side, a little ahead (${stoopAt.map((v) => v.toFixed(2))})`);
    assert.ok(open > SIDELONG.exposed.stoop - .15 && open < SIDELONG.exposed.stoop + .15, `open ${open.toFixed(2)} s`); assert.ok(!shriek, 'no shriek while it lies open');
    assert.ok(gate.has(seenOpen ? SIDELONG.taken.caught : SIDELONG.taken.exposed) || gate.has(SIDELONG.taken.exposed), [...gate].join()); assert.ok(flew, 'it folds away');
    assert.ok(w.said.includes(SIDELONG.text.stoop));
  }
  // unseen, its open body takes 2.5x (not a fifth)
  const w = world(), e = sdlIn(w, { moves: ['sdlStoop'] }); let unseenOpen = null; run(w, 5, () => { if (sidelongExposed(e)) { e.sdlLookX = w.player.x - e.x; e.sdlLookY = w.player.y - e.y; /* she looks away from it */ if (!e.sdlSeen) unseenOpen = e.foldTaken; } });
  assert.equal(unseenOpen, SIDELONG.taken.exposed);
}));
test('Overreach: a Grasp that closes on nothing pitches its body out beside the spot, open 2.4 s; a Grasp that holds her does not', () => noRandom(() => {
  for (const dodged of [true, false]) {
    const w = world(), e = sdlIn(w, { moves: ['sdlGrasp'] }); let moved = false, open = 0, kind = 0, at = null, centre = null, moves = 0, last = -1;
    run(w, 5, () => { const r = sidelongRunOf(e); if (r.move === 'sdlGrasp') centre = [r.d.cx, r.d.cy];
      if (dodged && !moved && r.move === 'sdlGrasp' && r.phase === 'active') { w.player.y -= 1.8; moved = true; }
      if (sidelongExposed(e)) { open += w.dt; kind = e.sdlExKind; at = [e.x, e.y]; if (r.move && r.seq !== last) { last = r.seq; moves++; } } });
    if (!dodged) { assert.equal(open, 0, 'held, it never overreaches'); assert.equal(by(w, 'sdlGrasp').length, 1); continue; }
    assert.ok(open > SIDELONG.exposed.overreach - .15 && open < SIDELONG.exposed.overreach + .15, `open ${open.toFixed(2)} s`); assert.equal(kind, 1); assert.equal(moves, 0, 'it starts nothing while open');
    const d = Math.hypot(at[0] - centre[0], at[1] - centre[1]); assert.ok(Math.abs(d - SIDELONG.exposed.beside) < .2, `beside the spot (${d.toFixed(2)})`); assert.ok(w.said.includes(SIDELONG.text.overreach));
  }
}));
test('exact resume: a reload in the middle of its open time resumes none of it', () => {
  let found = false;
  const w2 = world(), e2 = sdlIn(w2, { moves: ['sdlStoop'] }); run(w2, 6, () => { if (!found && sidelongExposed(e2)) { found = true; const back = JSON.parse(JSON.stringify(e2)); resetSidelongRuntime(back);
    assert.ok(!sidelongExposed(back)); assert.equal(back.sdlExposed, 0); assert.equal(back.sdlStoop, 0); assert.equal(back.sdlRun.ex.kind, 0); } });
  assert.ok(found);
});
test('deterministic and bounded with every move: the same fight twice, pools never past their caps', () => {
  const one = () => noRandom(() => { const w = world(), e = sdlIn(w); const log = []; const peaks = { marks: 0, bursts: 0, steps: 0, arms: 0 };
    run(w, 120, (t) => { w.player.x = 15 + Math.sin(t * .5) * 6; w.player.y = 14 + Math.cos(t * .35) * 6; e.sdlLookX = Math.cos(t * .7); e.sdlLookY = Math.sin(t * .7); const R = e.sdlRun; if (R.move && log.at(-1) !== `${R.move}${R.seq}`) log.push(`${R.move}${R.seq}`);
      for (const k of Object.keys(peaks)) peaks[k] = Math.max(peaks[k], sidelongLive(e, k)); });
    return { log, peaks, hurts: w.hurts.length }; });
  const a = one(), b = one(); assert.deepEqual(a.log, b.log); assert.equal(a.hurts, b.hurts);
  for (const id of ['sdlReach', 'sdlGrasp', 'sdlFlank', 'sdlStoop']) assert.ok(a.log.some((x) => x.startsWith(id)), `${id} in ${a.log.join()}`);
  assert.ok(a.peaks.marks <= SIDELONG_CAPS.marks && a.peaks.bursts <= SIDELONG_CAPS.bursts && a.peaks.arms <= SIDELONG_CAPS.arms);
});

// ------------------------------------------------------------------------------------------------ the shared pose
test('the shared pose: six bones of body over its ground point, six arms of five segments from its shoulders; the Stoop drives its head to the spot; dead it lies down; no allocation per frame', () => {
  const P = createSidelongPose(), e: any = { ...sidelongPoseDefaults(), kind: SIDELONG_KIND, x: 10, y: 10, hp: 1, maxHp: 1, sdlFaceA: 0 };
  sidelongPose(e, 0, P); const J = P.imgs[0].J, a = SIDELONG_FORM.anchor * 3; assert.ok(Math.abs(J[a] - 10) < 1e-9 && Math.abs(J[a + 1] - 10) < 1e-9, 'its middle stands over its ground point');
  assert.equal(P.arms.length, 6); for (const R of P.arms) { assert.equal(R.pts.length, (SIDELONG_SEGS + 1) * 3); for (const v of R.pts) assert.ok(Number.isFinite(v)); }
  const top = Math.max(...[1, 2, 3, 4, 5, 6].map((i) => J[i * 3 + 2])); assert.ok(top > 3 && top < 4.6, `about four tiles tall (${top.toFixed(2)})`);
  Object.assign(e, { sdlStoop: 1, sdlStoopX: 12.5, sdlStoopY: 10 }); sidelongPose(e, 0, P); const H = P.imgs[0].J; assert.ok(Math.hypot(H[18] - 12.5, H[19] - 10) < .6 && H[20] < .4, `its head comes down at the spot (${H[18].toFixed(2)}, ${H[19].toFixed(2)}, ${H[20].toFixed(2)})`);
  Object.assign(e, { sdlStoop: 0, dead: true }); sidelongPose(e, 0, P); assert.ok(Math.max(...[1, 2, 3, 4, 5, 6].map((i) => P.imgs[0].J[i * 3 + 2])) < 1.2, 'fallen, it lies along the ground');
  const ref = P.arms[0].pts; sidelongPose(e, 1, P); assert.equal(P.arms[0].pts, ref, 'the same buffers each frame');
});

// ------------------------------------------------------------------------------------------------ the Close View body
test('Close View: 40 bones (6 body, 6 arms of 5, the false image 4), within the beast slot at every tier; on the roster, admitted off screen; its body is not drawn by the camera, a reaching arm is solid, arms near the lens are not drawn', () => {
  assert.equal(SIDELONG_BONES, 40); assert.ok(SIDELONG_BONES <= BEAST_SLOT.maxBones);
  for (const tier of ['full', 'balanced', 'low']) { const m = sidelongMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier], `${tier} ${m.triangles}`); assert.equal(sidelongMesh(tier), m, 'built once'); }
  const spec: any = CLOSE_VIEW_BEASTS.sidelong; assert.ok(spec && spec.offscreen); assert.equal(spec.sample, sampleSidelong);
  const foe: any = { ...sidelongPoseDefaults(), kind: SIDELONG_KIND, x: 10, y: 14, hp: 5, maxHp: 5, worldBeast: SIDELONG_ID }; assert.ok(closeViewBeastEligible(foe));
  const tr = createSidelongTrack(), env = { x: 10.5, y: 14.82, z: 0, now: 1000, tier: 'full', target: { x: 10, y: 8 }, reduce: true };
  // in front of her, seen: whole, every body bone drawn
  Object.assign(foe, { sdlLookX: 0, sdlLookY: 1, sdlSeen: true }); let f = sampleSidelong(tr, foe, env); assert.ok(f && f.alpha === 1); for (const v of f.skin) assert.ok(Number.isFinite(v));
  const scl = (n) => tr.pose.scl[SIDELONG_SKELETON.index[n]]; assert.ok(scl('back') > .5 && scl('fHead') < .01, 'its body drawn; no false image');
  // unseen behind her (the camera rides `cam` behind her, where it keeps): its body is not drawn
  Object.assign(foe, { sdlLookX: 0, sdlLookY: -1, sdlSeen: false, y: 10.5 }); const env2 = { ...env, y: 11.32, target: { x: 10, y: 8 } }; f = sampleSidelong(tr, foe, env2);
  assert.ok(scl('back') < .01, 'near the lens, its body is hidden');
  Object.assign(foe, { x: 4, y: 10.5 }); f = sampleSidelong(tr, foe, { ...env2, x: 4.5 }); assert.ok(scl('back') > .5 && f.alpha === SIDELONG_CV.unseen, 'unseen away from the lens: whole but thin'); Object.assign(foe, { x: 10 });
  foe.sdlArms = Array.from({ length: 6 }, () => ({ on: false, mode: 0, img: 0, x: 0, y: 0, a: 0, len: 0, k: 0, tx: 0, ty: 0, side: 1 })); Object.assign(foe.sdlArms[2], { on: true, mode: 1, x: 10, y: 10.5, a: -Math.PI / 2, len: 9, k: 1 });
  f = sampleSidelong(tr, foe, env2); assert.equal(f.alpha, 1, 'a reaching arm is solid'); assert.ok(scl('arm2_4') > .5, 'its hand reaches in front of her');
  // Both Edges: the false image's four bones
  Object.assign(foe, { sdlFake: 1, sdlFakeX: 14, sdlFakeY: 12 }); f = sampleSidelong(tr, foe, env2); assert.ok(scl('fBody') > .5 && f.emitA[1] > 0);
  // dying, then gone
  const t2 = createSidelongTrack(); foe.dead = true; assert.ok(sampleSidelong(t2, foe, { ...env, now: 0 })); assert.equal(sampleSidelong(t2, foe, { ...env, now: SIDELONG_CV.deathMs + 1 }), null);
});

// ------------------------------------------------------------------------------------------------ the art: the new marks and arrows, phone sizes
const mockCtx = (calls = null) => { const n = () => {}; return new Proxy({ globalAlpha: 1, setLineDash: n, createRadialGradient: () => ({ addColorStop: n }) }, { get: (o, k) => (k in o ? o[k] : calls && (k === 'moveTo' || k === 'lineTo') ? (x, y) => calls.push([x, y]) : n), set: (o, k, v) => { o[k] = v; return true; } }); };
test('the art: both views draw every new move, the open body and both images; the Stoop\'s circle draws an arrow from its side inside a portrait phone, clear of the HUD', () => {
  const w = world(), e = sdlIn(w, { hp: 1000 }); const moves = new Set(); let k = 0, open = false;
  run(w, 70, (t) => { w.player.x = 15 + Math.sin(t * .5) * 5; w.player.y = 14 + Math.cos(t * .35) * 5; e.sdlLookX = Math.cos(t); e.sdlLookY = Math.sin(t); if (t > 30 && t < 30.05) e.hp = 400; if (e.sdlMove) moves.add(e.sdlMove); if (sidelongExposed(e)) open = true; if (k++ % 3) return;
    for (const pres of [{}, { reduceMotion: true }]) { assert.equal(drawSidelong(mockCtx(), e, 48, w.now, 0, 0, pres), true); drawSidelongGround(mockCtx(), e, 48, w.now, { quiet: !!(pres as any).reduceMotion }); } });
  assert.ok(moves.has('sdlFlank') && moves.has('sdlStoop'), [...moves].join()); assert.ok(open, 'it lay open');
  for (const [W, H] of [[390, 844], [412, 915]]) { const pts = []; const f: any = { ...sidelongPoseDefaults(), kind: SIDELONG_KIND, x: 13, y: 9, hp: 1, sdlFx: { marks: [{ on: true, kind: 'ring', x: 10, y: 10, a: 0, r: 1.1, r2: 0, warn: .5, total: 1, t: 0 }], bursts: [], steps: [] } };
    assert.equal(drawSidelongView(mockCtx(pts), { player: { x: 10, y: 10 }, enemies: [f], save: {}, presentation: { reduceMotion: true } }, W, H, 0), true);
    const hud = SIDELONG_VIEW.hud.portrait; assert.ok(pts.length >= 3); for (const [x, y] of pts) assert.ok(x >= 0 && x <= W && y >= H * hud[0] - 1 && y <= H * (1 - hud[1]) + 1, `${x},${y}`);
    assert.ok(pts.reduce((n, p) => n + p[0], 0) / pts.length > W / 2, 'on the side it steps in from'); }
});

// ------------------------------------------------------------------------------------------------ a duel against a Wayfarer who dodges
// tests/sidelong.test.ts duels a Wayfarer who turns and never dodges; this one turns slower (4 strong, 2.5 average: camera control a
// player really has) and dodges its blows as a player who knows it would: the Grasp and Flanking Hands forward, the Stoop away from its
// circle, Long Reach across its lane; she walks at it and swings while she sees it or while it lies open. It must still fall to the
// strong build inside a minute and stand no longer than the Stalker for the average one.
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] }, STALKER = { 20: 78, 110: 78, 460: 158, 900: 194 };
const wrapA = (a) => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return a; };
function wayfarer(points, [d, v]) { const [level, power, arm, aperture] = STAGE[points], s: any = freshSave(); s.seed = `SDL2-DUEL-${points}`; s.level = level; s.perception.aperture = aperture;
  const D = Math.round(points * d), V = Math.round(points * v), R = points - D - V; s.stats = { Might: 1, Finesse: 1, Focus: 1 + D, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', property: 'steady', power, basePower: power, upgradeRank: 0, affixes: [] }; s.equipment.armor = { ...s.equipment.armor, power: arm }; s.maxHp = s.hp = characterStats(s).maxHp; return s; }
function duel(points, ring, build, turn, max = 240) {
  const s = wayfarer(points, build), g: any = new Game(s, 0); g.paused = false; s.session.paused = false;
  for (let dy = 0; dy < 40; dy++) { g.rx = ring; g.ry = dy; g.loadArea('overworld', false); if (!g.map.settlement && !g.map.hamlet && !g.map.farDomain) break; }
  for (const t of g.map.tiles) { t.blocked = false; t.environment = false; t.structure = null; t.elev = 0; t.kind = 'yardGrass'; t.pit = false; t.water = false; t.hazard = false; }
  g.map.objects = []; g.enemies = []; g.projectiles = []; g.stalkerBarred = () => false; const p = g.player; p.x = 15; p.y = 16;
  const c: any = createCombatant(SIDELONG_KIND, 15, 11, true, []); c.id = 'world-beast:sidelong:0'; tuneWorldBeast(c, s, SIDELONG_ID, characterStats(s)); regionalScale(c, regionalThreat(g.rx, g.ry));
  const r = beastThreatReference(statPointTotal(s)); c.maxHp = c.hp = Math.round(c.maxHp * r.hit / r.strike); c.aggro = true; g.enemies.push(c);
  let now = 1000, t = 0, face = Math.PI / 2, open = 0; const maxHp = s.maxHp, dt = 1 / 30, ph = g.packHurt.bind(g), blow: any = {};
  g.packHurt = (src, a, o, n) => { const before = p.hp, res = ph(src, a, o, n), lost = Math.max(0, before - p.hp); if (lost > 0) blow[o?.source] = Math.max(blow[o?.source] || 0, lost / maxHp); return res; };
  for (; t < max && !c.dead && c.hp > 0; t += dt) { now += 1000 * dt; p.hp = 1e9; p.stunnedUntil = 0;
    const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1, da = wrapA(Math.atan2(dy, dx) - face), step = turn * dt; face += Math.max(-step, Math.min(step, da));
    s.lastAim = { x: Math.cos(face), y: Math.sin(face) }; p.facing = Math.abs(s.lastAim.x) > Math.abs(s.lastAim.y) ? (s.lastAim.x > 0 ? 'right' : 'left') : (s.lastAim.y > 0 ? 'down' : 'up');
    const R = c.sdlRun, ex = (R?.ex?.left || 0) > 0; if (ex) open += dt; let dodge = null;
    if (R?.move && R.phase === 'windup' && R.mt < .22 && R.mt > .22 - dt * 1.01) { const lx = s.lastAim.x, ly = s.lastAim.y;
      if (R.move === 'sdlGrasp' || R.move === 'sdlFlank') dodge = { x: lx, y: ly };
      else if (R.move === 'sdlStoop') { const ax = p.x - R.d.cx, ay = p.y - R.d.cy, m = Math.hypot(ax, ay); dodge = m > .1 ? { x: ax / m, y: ay / m } : { x: lx, y: ly }; }
      else if (R.move === 'sdlReach') { const L = R.d.lanes[0]; dodge = { x: -Math.sin(L.a), y: Math.cos(L.a) }; } }
    const go = (c.sdlSeen || ex) && d > 1.4 && !p.heldFirm;
    g.update(dt, { state: dodge || (go ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }), consume: (k) => k === 'attack' || (k === 'dodge' && !!dodge), held: () => false, reset() {} }, now); s.rot = 0; p.x = Math.max(3, Math.min(28, p.x)); p.y = Math.max(3, Math.min(28, p.y)); }
  return { t, dead: c.dead || c.hp <= 0, blow, open };
}
for (const [points, ring, stage] of [[20, 12, 'early'], [110, 60, 'mid'], [460, 150, 'late'], [900, 190, 'endgame']] as any) {
  test(`a dodging duel, ${stage} (statPoints ${points}, ring ${ring}): the strong build fells it inside a minute, the average no slower than the Stalker; its open body is part of the fight; no blow one-shots`, { timeout: 300000 }, () => {
    const S = duel(points, ring, [.7, .3], 4), A = duel(points, ring, [.5, .25], 2.5);
    const fmt = (R) => Object.entries(R.blow).map(([k, v]: any) => `${k} ${(v * 100).toFixed(0)}%`).join(', ');
    console.log(`  sidelong (dodging) ${stage}: strong ${S.t.toFixed(1)} s, open ${S.open.toFixed(1)} s (${fmt(S)}); average ${A.t.toFixed(1)} s, open ${A.open.toFixed(1)} s (${fmt(A)}); the Stalker ${STALKER[points]} s`);
    assert.ok(S.dead && A.dead); assert.ok(S.t >= 20 && S.t <= 60, `strong ${S.t.toFixed(1)} s`); assert.ok(A.t <= STALKER[points], `average ${A.t.toFixed(1)} s`);
    assert.ok(S.open + A.open > 0, 'it lay open');
    for (const R of [S, A]) for (const [k, v] of Object.entries(R.blow) as any) assert.ok(v < .7, `${k} ${(v * 100).toFixed(0)}%`);
  });
}
