// Mount polish (Tim, 2026-12-29): "saddles, and the mounting animations for all the mounts you get from creatures... make sure all the
// mounting features for each creature and beast work well... they can be smaller versions of the beasts so riding them makes more sense."
// Every rideable kind has its tack, seat, rideable scale and mount animation (beast-mounts.ts MOUNT_LOOK, MOUNT_ANIM); the rider sits on the
// drawn back in both views; the mount and dismount run, end seated (or on foot), are skipped by input and are instant with reduced motion.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOUNT_BEASTS, MOUNT_LOOK, MOUNT_ANIM, FORGED_MOUNT_IDS, mountAnimPose, mountAnimNow, mountAnimRecord, riderLiftOf, stableMount } from '../src/beast-mounts.ts';
import { drawMount, drawMountFront, drawSaddle, MOUNT_DRAW } from '../src/beast-mounts-render.ts';
import { forgeMountKind } from '../src/forge-mounts-view.ts';
import { MOUNT_CARD_FRAME } from '../src/renderer.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';

const KINDS = Object.keys(MOUNT_BEASTS);
const CAUGHT = KINDS.filter((k) => !MOUNT_BEASTS[k].forged && k !== 'triceratops');
// The drawn silhouette of each beast as a mount, per unit of its scale (measured in the browser from drawMount with the saddle off,
// facing right, 2026-12-30): `top` the back's top over the seat (tiles above the feet), `left` / `right` its extent from the middle of
// its feet, `height` its tallest point. A scale change without a matching seat fails here.
const FIT = {
  stalker: { top: .5, left: 1.18, right: .81, height: .63 },
  morphingBlob: { top: .853, left: .72, right: .71, height: .9 },
  tremorWorm: { top: 1.962, left: .66, right: .86, height: 1.97 },
  mountainTurtle: { top: .86, left: .55, right: 1.03, height: .91 },
  astralWorm: { top: .393, left: 1.54, right: 1.19, height: .42 },
  briarStag: { top: .947, left: .62, right: 1.49, height: 1.92 },
  ashenMoth: { top: .983, left: .96, right: .94, height: 1.24 },
  crimsonTyrant: { top: .861, left: 2.36, right: 1.86, height: 1.65 },
  doomChaser: { top: .861, left: 1.72, right: 1.5, height: 1.57 },
  triceratops: { top: .905, left: .94, right: 1.37, height: 1.19 },
};
const RIDER = 1.05; // the rider's drawn height over the seat (tiles)

const mockCtx = () => {
  const ops = { save: 0, restore: 0, drawImage: 0, alpha: [] as number[] };
  const grad = { addColorStop() {} };
  const target: any = { globalAlpha: 1, save: () => { ops.save++; }, restore: () => { ops.restore++; }, drawImage: () => { ops.drawImage++; }, createLinearGradient: () => grad, createRadialGradient: () => grad, getTransform: () => ({ a: 1, b: 0, c: 0, d: 1 }), measureText: () => ({ width: 10 }) };
  const ctx = new Proxy(target, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { if (k === 'globalAlpha') ops.alpha.push(v); o[k] = v; return true; } });
  return { ctx, ops };
};

test('every rideable kind has its saddle, seat, rideable scale and mount animation', () => {
  assert.deepEqual(Object.keys(MOUNT_LOOK).sort(), [...KINDS].sort(), 'one look per rideable kind');
  for (const k of KINDS) {
    const B = MOUNT_BEASTS[k], L = MOUNT_LOOK[k];
    assert.ok(Object.isFrozen(L), k);
    assert.ok(['blanket', 'howdah', 'frame', 'girth', 'bowl', 'forged'].includes(L.tack), `${k}: a tack (${L.tack})`);
    assert.equal(L.tack === 'forged', !!B.forged, `${k}: forged mounts keep their own seat`);
    assert.ok(MOUNT_ANIM[L.anim], `${k}: a mount animation style (${L.anim})`);
    assert.ok(B.seat > 0 && Number.isFinite(B.seat), `${k}: a seat`); assert.equal(riderLiftOf({ beast: k }), B.seat, 'blows still find the rider at the seat');
    assert.ok(B.scale > 0 && L.worldScale >= B.scale, `${k}: ridden no bigger than it is met (${B.scale} of ${L.worldScale})`);
    assert.ok(B.scale <= 2.5, `${k}: a rideable scale (${B.scale}): large beasts become a smaller mount`);
    if (!B.forged) { assert.ok(L.belly >= 0 && L.belly < B.seat, `${k}: the girth ends at the belly, under the seat (${L.belly} < ${B.seat})`); assert.ok(L.width > 0 && L.hop >= 0); }
    if (CAUGHT.includes(k)) { assert.ok(Array.isArray(L.card) && L.card.length === 2 && Object.isFrozen(L.card), `${k}: a Close View card`); assert.match(L.cloth, /^#[0-9a-f]{6}$/); }
    else assert.equal(L.card, null, `${k}: drawn by its own Close View path`);
  }
  for (const id of Object.keys(MOUNT_ANIM)) { const A = MOUNT_ANIM[id]; assert.ok(A.up >= .4 && A.up <= .7 && A.down >= .4 && A.down <= .7, `${id}: brief (${A.up}/${A.down} s)`); }
  // the big ones shrank; the small ones stayed
  assert.ok(MOUNT_LOOK.mountainTurtle.worldScale / MOUNT_BEASTS.mountainTurtle.scale > 1.4 && MOUNT_LOOK.crimsonTyrant.worldScale / MOUNT_BEASTS.crimsonTyrant.scale > 1.4);
  for (const k of ['stalker', 'astralWorm', 'triceratops', ...FORGED_MOUNT_IDS]) assert.equal(MOUNT_BEASTS[k].scale, k === 'triceratops' ? 2.1 : MOUNT_LOOK[k].worldScale, `${k}: unchanged`);
});

test('the rider sits on the drawn back in Standard View: never floating over it, never sunk into it', () => {
  for (const k of Object.keys(FIT)) {
    const B = MOUNT_BEASTS[k], F = FIT[k], top = F.top * B.scale, sx = Number(B.seatX) || 0;
    assert.ok(B.seat <= top + .06, `${k}: not floating (${B.seat} over a back at ${top.toFixed(2)})`);
    if (MOUNT_LOOK[k].tack === 'girth') assert.ok(B.seat < top && B.seat > top * .35, `${k}: astride the neck under the head`);
    else assert.ok(B.seat >= top - (MOUNT_LOOK[k].tack === 'bowl' ? .6 : MOUNT_LOOK[k].tack === 'howdah' ? .7 : .45), `${k}: not sunk (${B.seat} under ${top.toFixed(2)})`);
    assert.ok(sx > -F.left * B.scale + .3 && sx < F.right * B.scale - .3, `${k}: over the body, not beside it (seatX ${sx})`);
  }
  // drawMount returns that seat, in pixels, with no animation running
  const { ctx } = mockCtx();
  for (const k of KINDS) for (const facing of ['right', 'left']) {
    const p = { x: 5, y: 5, facing, walkPhase: 0 }, seat = drawMount(ctx, { id: `t-${k}`, beast: k }, p, 32, 0, 0, true, null, facing);
    if (!MOUNT_BEASTS[k].forged) assert.ok(Math.abs(seat.up - MOUNT_BEASTS[k].seat * 32) < 1e-6, `${k} ${facing}: seat ${seat.up}`);
    assert.equal(seat.lean, 0); drawMountFront(ctx);
  }
});

test('the rider sits on the body in Close View: the card holds the whole mount, saddle and rider, and the camera stays close', () => {
  for (const k of CAUGHT) {
    const B = MOUNT_BEASTS[k], F = FIT[k], [hw, h] = MOUNT_LOOK[k].card, side = MOUNT_ANIM[MOUNT_LOOK[k].anim].side;
    assert.ok(h >= B.seat + RIDER && h >= F.height * B.scale - .05, `${k}: tall enough for the rider and the body (${h})`);
    assert.ok(hw >= Math.max(F.left * B.scale + side, F.right * B.scale) - .05, `${k}: wide enough for the body as it comes in (${hw})`);
    assert.equal(forgeMountKind(k, 'full'), '', `${k}: no 3D model of its own: no triangles added`);
  }
  assert.ok(MOUNT_CARD_FRAME.halfWidth <= 3.7 && MOUNT_CARD_FRAME.height <= 3.7, 'framed no wider than the Triceratops');
  // the card's rider is drawn at the same seat (the card is the Standard View drawing); the forged mounts keep their model and its seat
  for (const b of FORGED_MOUNT_IDS) assert.ok(forgeMountKind(b, 'full'), `${b}: drawn as its model`);
});

test('every saddle paints from a cached sprite and its near layer goes over the rider; no gradients', () => {
  const made: any[] = []; let grads = 0;
  const inner = () => new Proxy({ createRadialGradient: () => (grads++, { addColorStop() {} }), createLinearGradient: () => (grads++, { addColorStop() {} }) } as any, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => (o[k] = v, true) });
  const saved = globalThis.document; (globalThis as any).document = { createElement: () => { const c = { width: 0, height: 0, getContext: () => inner() }; made.push(c); return c; } };
  try {
    const { ctx, ops } = mockCtx();
    for (const k of CAUGHT) for (const facing of ['right', 'left']) {
      const p = { x: 5, y: 5, facing, walkPhase: 0 }; drawMount(ctx, { id: `s-${k}`, beast: k }, p, 40, 0, 0, true, null, facing); drawMountFront(ctx);
    }
    assert.ok(made.length > 0, 'sprites made');
    for (const k of CAUGHT) { const p = { x: 5, y: 5, facing: 'right', walkPhase: 0 }, draw = () => { drawMount(ctx, { id: `s-${k}`, beast: k }, p, 40, 0, 0, true, null, 'right'); drawMountFront(ctx); };
      draw(); const n = made.length; draw(); draw(); assert.equal(made.length, n, `${k}: drawn again from the cache`); }
    assert.equal(grads, 0, 'no gradients in any saddle');
    assert.equal(ops.save, ops.restore, 'balanced');
    for (const st of ['barrel@stalker', 'barrel@stalkerFront', 'howdah@mountainTurtle', 'howdah@mountainTurtleFront', 'frame@crimsonTyrant', 'flap@doomChaser', 'girth', 'girthSeat', 'bowl', 'bowlFront']) assert.doesNotThrow(() => drawSaddle(ctx, st, 100, 100, 40, 50, -1), st);
  } finally { (globalThis as any).document = saved; }
});

const W = 32;
function flat(g) { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) Object.assign(g.map.tiles[y * W + x], { kind: 'grass', blocked: false, structure: null, buildingId: null, perch: false, door: null, slope: null, elev: 0, environment: null, encSides: undefined, enclosure: undefined, landscape: undefined, chasm: undefined, skyPlatform: undefined }); g.map.objects = []; }
function game(seed = 'POLISH') { const s = freshSave(); s.seed = seed; const g: any = new Game(s, 0); g.rx = 4; g.ry = 3; g.loadArea('overworld', false); flat(g); g.enemies = []; g.builds = []; g.player.x = 10; g.player.y = 10; g.player.facing = 'right'; return g; }
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };

test('the mount animation runs, ends seated, and the dismount ends on foot, for every kind', () => {
  for (const k of KINDS) {
    const g = game(`POLISH-${k}`), m = stableMount(g.save, k).mount; g.lastUpdateNow = 1000;
    assert.ok(g.summonMount(m.id).ok, k); const q = g.mountAnim; assert.equal(q.kind, 'up'); assert.equal(q.mount.beast, k); assert.equal(q.ms, Math.round(MOUNT_ANIM[MOUNT_LOOK[k].anim].up * 1000));
    assert.equal(g.save.mounts.riding, m.id, 'riding from the first frame: the animation is presentation only');
    const start = mountAnimNow(g, 1000); assert.ok(start && start.pose.rider === 0 && start.pose.alpha === 0, `${k}: on the ground, the mount not yet there`);
    const mid = mountAnimNow(g, 1000 + q.ms * .5); assert.ok(mid.pose.rider > 0 && mid.pose.alpha > .9, `${k}: on the way up (${mid.pose.rider.toFixed(2)})`);
    const late = mountAnimNow(g, 1000 + q.ms * .999); assert.ok(late.pose.rider > .97 && late.pose.squash > .97 && Math.abs(late.pose.dx) < .01, `${k}: seated as it ends`);
    assert.equal(mountAnimNow(g, 1000 + q.ms), null, 'then it is over');
    // drawn at the end, the seat is the seat
    const { ctx, ops } = mockCtx(), p = { x: 5, y: 5, facing: 'right', walkPhase: 0 }, end = drawMount(ctx, { id: m.id, beast: k }, p, 32, 0, 0, true, null, 'right', null, { pose: mountAnimPose(k, 1) });
    if (!MOUNT_BEASTS[k].forged) assert.ok(Math.abs(end.up - MOUNT_BEASTS[k].seat * 32) < 1e-6); drawMountFront(ctx); assert.equal(ops.save, ops.restore);
    // the dismount: the mount is still drawn under her until she is down, then it is gone
    g.update(.05, idle, 1000 + q.ms + 10); g.lastUpdateNow = 3000; g.dismount(); const d = g.mountAnim;
    assert.equal(g.save.mounts.riding, null); assert.equal(d.kind, 'down'); assert.equal(d.mount.id, m.id);
    assert.ok(mountAnimNow(g, 3000).pose.rider > .97, 'it starts seated'); const bottom = mountAnimNow(g, 3000 + d.ms * .999); assert.ok(bottom.pose.rider < .03 && bottom.pose.alpha < .05, `${k}: it ends on foot, the mount gone back to the stable`);
    const { ctx: c2 } = mockCtx(), foot = drawMount(c2, d.mount, p, 32, 0, 0, false, null, 'right', null, { pose: mountAnimPose(k, 0) }); assert.ok(Math.abs(foot.up) < 1e-9, 'on the ground');
  }
});

test('the mount animation is skippable by input, and instant with reduced motion', () => {
  for (const input of [{ state: { x: 1, y: 0 }, consume: () => false, held: () => false }, { state: { x: 0, y: 0 }, consume: () => false, held: (k) => k === 'attack' }, { state: { x: 0, y: 0 }, consume: () => false, held: (k) => k === 'jump' }]) {
    const g = game(), m = stableMount(g.save, 'briarStag').mount; g.lastUpdateNow = 1000; g.summonMount(m.id); assert.ok(g.mountAnim);
    g.update(.016, input, 1016); assert.equal(g.mountAnim, null, 'a move, an attack or a jump ends it at once'); assert.equal(g.save.mounts.riding, m.id, 'still riding');
  }
  const g = game(), m = stableMount(g.save, 'briarStag').mount; g.lastUpdateNow = 1000; g.summonMount(m.id); g.update(.016, idle, 1016); assert.ok(g.mountAnim, 'standing still, it plays');
  // reduced motion: none is made, and none is shown
  const r = game(); r.presentation = { reduceMotion: true }; const rm = stableMount(r.save, 'mountainTurtle').mount; r.lastUpdateNow = 1000; r.summonMount(rm.id); assert.equal(r.mountAnim, null);
  r.dismount(); assert.equal(r.mountAnim, null);
  const q = game(), qm = stableMount(q.save, 'stalker').mount; q.lastUpdateNow = 1000; q.summonMount(qm.id); assert.equal(mountAnimNow(q, 1100, true), null, 'the reduced-motion view draws it seated');
  // a load drops it; a fall from the mount (death) has none
  q.loadArea('overworld', false); assert.equal(q.mountAnim, null);
  const dd = game(), dm = stableMount(dd.save, 'stalker').mount; dd.summonMount(dm.id); dd.player.hp = 0; dd.dismount(); assert.equal(dd.mountAnim, null);
  // records are plain and bounded (nothing saved)
  assert.equal(mountAnimRecord('up', null, 0), null); assert.ok(!('mountAnim' in q.save));
});

test('the pose is pure, bounded and allocation-free', () => {
  const out: any = {};
  for (const k of KINDS) for (let i = 0; i <= 20; i++) {
    const r = mountAnimPose(k, i / 20, out); assert.equal(r, out);
    for (const f of ['rider', 'dx', 'kneel', 'squash', 'alpha', 'lean']) assert.ok(Number.isFinite(out[f]), `${k} ${f}`);
    assert.ok(out.rider >= 0 && out.rider <= 1 + MOUNT_ANIM[MOUNT_LOOK[k].anim].arc + 1e-9 && out.squash > .3 && out.squash <= 1 && out.alpha >= 0 && out.alpha <= 1);
  }
  assert.deepEqual(mountAnimPose('briarStag', -3), mountAnimPose('briarStag', 0)); assert.deepEqual(mountAnimPose('briarStag', 9), mountAnimPose('briarStag', 1));
  assert.equal(MOUNT_DRAW.skipBody, false);
});
