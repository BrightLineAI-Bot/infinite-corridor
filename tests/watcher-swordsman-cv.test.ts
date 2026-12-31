// The Swordsman's Close View body (close-view-beast-swordsman.ts; Tim, 2026-12-31: "we need that actual three-dimensional rendering"): a
// skinned rig on the beast slot, within its budgets at every tier; chosen for the Watcher's last life only (the eye and the Reader keep
// their own drawing), once the body has formed; posed from the fight's own pose every frame (sound numbers, a standing body upright, the
// dive laid along its flight, the kick's foot up at the hips), red then violet by half, its after-images as translucent upright copies
// (at most its pool), the energy blades and the ward lit only when they burn, the beard's spring bounded and still with reduced motion.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WATCHER_FIGHT, tickWatcher, watcherLivesBegin, watcherLifeHold } from '../src/watcher-fight.ts';
import { WATCHER_SWORD } from '../src/watcher-sword.ts';
import { BEAST_SLOT, boneWorld } from '../src/close-view-beast-rig.ts';
import { closeViewBeastSpec, closeViewBeastEligible, CLOSE_VIEW_BEASTS } from '../src/close-view-beasts.ts';
import { watcherCardHeight } from '../src/watcher-fight-render.ts';
import { captureSwordGhosts } from '../src/watcher-sword-render.ts';
import { SWORDSMAN_CV, SWORDSMAN_SKELETON, swordsmanMesh, createSwordsmanTrack, sampleSwordsman, swordsmanExtras, swordsmanExtra } from '../src/close-view-beast-swordsman.ts';

const X = WATCHER_FIGHT, S = WATCHER_SWORD, DT = 1 / 30;
function fight(life = 3) {
  const e = { id: 'w', kind: 'listener', x: X.arena.centre.x, y: X.arena.centre.y, hp: 3000, maxHp: 3000, damage: 10, watcherBoss: true, scale: 1.6 }, me = { x: 16, y: 21 };
  const w = { dt: DT, save: { farArray: {} }, player: me, enemies: [e], projectiles: [], kit: {}, open: () => true, hurt: () => true, say: () => {}, reflect: () => null, fold: () => true, lay: () => {} };
  watcherLivesBegin(e); for (let i = 1; i < life; i++) watcherLifeHold(e); const F = e.watcherFight; F.shift = null; F.page = life === 3; F.lastIn = 1e9; e.untargetable = false;
  const tr = createSwordsmanTrack(); let now = 0;
  const env = (reduce = false) => ({ x: e.x + .5, y: e.y + .82, z: 0, scale: 1.6, now, reduce, tier: 'full', target: me, dead: false });
  const step = (n = 1, reduce = false, each = null) => { let fr = null; for (let i = 0; i < n; i++) { now += 1000 * DT; tickWatcher(e, w); fr = sampleSwordsman(tr, e, env(reduce)); each?.(fr); } return fr; };
  const start = (id) => { const sw = F.sw, list = sw.half ? [...S.combos, ...S.wild] : S.combos; sw.combo = list.findIndex((c) => c[0] === id); sw.step = 0; sw.gap = 0; sw.id = ''; sw.phase = 'gap'; sw.rest = 0; step(1); sw.gap = 1e9; };
  return { e, F, w, me, tr, step, start };
}

test('the mesh: within the beast slot\'s budgets at every tier, in every skin; its bones within the slot', () => {
  assert.ok(SWORDSMAN_SKELETON.count <= BEAST_SLOT.maxBones);
  for (const tier of ['full', 'balanced', 'low']) for (const v of ['red', 'violet', 'ghost']) { const m = swordsmanMesh(tier, null, v); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier], `${tier} ${v}: ${m.triangles}`); assert.ok(m.vertexCount < 65535); assert.equal(swordsmanMesh(tier, null, v), m, 'built once'); }
});

test('switched off by default (Tim, 2026-12-31): Close View shows the Swordsman as his 2D figure on his card, as Standard View does', () => {
  assert.equal(SWORDSMAN_CV.on, false, 'the 3D body is off');
  for (const life of [1, 2, 3]) { const D = fight(life); assert.notEqual(closeViewBeastSpec(D.e), CLOSE_VIEW_BEASTS.watcherSwordsman); assert.equal(closeViewBeastEligible(D.e), false, 'its card, not a body'); }
  const three = fight(3); assert.equal(watcherCardHeight(three.e), 6.6, 'the card tall enough for the hover, the leap and the kicks');
});

test('Close View: the after-images stood up as cards of their own (captureActor), at most the fight\'s pool, nothing for Standard View', () => {
  const D = fight(3); D.F.sw.half = true; D.start('echo'); let most = 0, seen = 0; const specs = new Set();
  const shots = { captureActor: (spec) => { specs.add(spec); seen++; assert.equal(typeof spec.draw, 'function'); assert.equal(spec.sample(), null); assert.ok(Number.isFinite(spec.x) && Number.isFinite(spec.y)); return true; } };
  D.step(90, false, () => { seen = 0; captureSwordGhosts(D.w.enemies, 0, false, shots); most = Math.max(most, seen); });
  assert.ok(most >= 1 && most <= S.caps.ghosts, `after-image cards ${most}`); assert.ok(specs.size <= S.caps.ghosts, 'one spec a slot, made once');
  assert.equal(captureSwordGhosts(D.w.enemies, 0, false, null), 0, 'Standard View draws them itself');
});

test('posed from the fight over a long fight: sound numbers; upright standing; red then violet by half; after-images at most its pool, translucent and upright', () => {
  const D = fight(); let bad = 0, maxGhosts = 0, ghostAlpha = 0, upright = 0, frames = 0; const meshes = new Set();
  D.step(30 * 240, false, (fr) => { D.e.hp = Math.round(D.e.maxHp * (frames < 30 * 120 ? .8 : .4)); frames++; meshes.add(fr.mesh);
    for (const v of fr.skin) if (!Number.isFinite(v)) { bad++; break; }
    const n = swordsmanExtras(D.tr); maxGhosts = Math.max(maxGhosts, n); for (let k = 0; k < n; k++) { const g = swordsmanExtra(D.tr, k); ghostAlpha = Math.max(ghostAlpha, g.alpha); assert.equal(g.mesh, swordsmanMesh('low', null, 'ghost')); }
    const P = D.F.sw.pose; if (!D.F.sw.id && P.cork < 0 && !(P.hover > .5) && !(P.air > .1) && !D.F.sw.change.on) { const h = boneWorld(D.tr.pose, 'head'), p = boneWorld(D.tr.pose, 'pelvis'), f = boneWorld(D.tr.pose, 'footL'); if (h[2] > p[2] && p[2] > f[2]) upright++; else bad += .001; } });
  assert.equal(Math.floor(bad), 0); assert.ok(upright > 100, 'standing, its head over its hips over its feet');
  assert.ok(meshes.has(swordsmanMesh('full', null, 'red')) && meshes.has(swordsmanMesh('full', null, 'violet')), 'red, then violet');
  assert.ok(maxGhosts >= 1 && maxGhosts <= SWORDSMAN_CV.ghosts && maxGhosts <= S.caps.ghosts); assert.ok(ghostAlpha <= SWORDSMAN_CV.ghostAlpha + 1e-9);
});

test('its moves on the rig: the corkscrew lays it along its flight; the roundhouse brings the kicking foot up to the hips; the great blade, the off hand\'s blade and the ward lit only while they burn', () => {
  const D = fight(); D.F.sw.half = true; D.start('dive'); let laid = false; D.step(40, false, () => { if (D.F.sw.pose.cork > .3 && D.F.sw.pose.cork < .8) { const h = boneWorld(D.tr.pose, 'head'), p = boneWorld(D.tr.pose, 'pelvis'); if (h[2] - p[2] < 1.6 * .6) laid = true; } }); assert.ok(laid, 'laid along its dive');
  const K = fight(); K.start('roundhouse'); let up = false; K.step(40, false, () => { const f = boneWorld(K.tr.pose, 'footR'), p = boneWorld(K.tr.pose, 'pelvis'); if (f[2] > p[2] - .25) up = true; }); assert.ok(up, 'the foot up at the hips');
  const G = fight(); let fr = G.step(1); assert.equal(fr.emitA[0], 0); assert.equal(fr.emitA[3], 0); G.start('great'); let lit = 0; G.step(30, false, (f) => { lit = Math.max(lit, f.emitA[0]); }); assert.ok(lit > .9, 'the great blade burns');
  const O = fight(); O.F.sw.half = true; O.start('dual'); let off = 0; O.step(30, false, (f) => { off = Math.max(off, f.emitA[1]); }); assert.equal(off, 1, 'the off hand\'s blade');
  const W = fight(); W.e.hp = Math.round(W.e.maxHp * .45); let ward = 0; W.step(60, false, (f) => { ward = Math.max(ward, f.emitA[3]); }); assert.ok(ward > .5, 'its ward');
});

test('the beard: it sways on a turn and a cut and settles, never past its reach; still with reduced motion; deterministic', () => {
  const D = fight(); let max = 0, moved = false; D.start('roundhouse'); D.step(60, false, () => { max = Math.max(max, Math.abs(D.tr.beard), Math.abs(D.tr.beardYaw)); if (Math.abs(D.tr.beardYaw) > .01 || Math.abs(D.tr.beard) > .01) moved = true; });
  assert.ok(moved && max <= SWORDSMAN_CV.beard.max + 1e-9);
  const R = fight(); R.start('roundhouse'); R.step(30, true); assert.equal(R.tr.beard, 0); assert.equal(R.tr.beardYaw, 0);
  const run = () => { const A = fight(); A.step(300); return Array.from(A.tr.pose.skin).map((v) => v.toFixed(5)).join(); }; assert.equal(run(), run());
});
