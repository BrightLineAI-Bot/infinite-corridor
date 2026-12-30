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
  mountainTurtle: { top: .67, left: .55, right: 1.03, height: .91 }, // top: the summit's ledge (2026-12-30: the crag stands back from her seat)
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
    assert.ok(['blanket', 'summit', 'frame', 'girth', 'bowl', 'forged'].includes(L.tack), `${k}: a tack (${L.tack})`);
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
    else assert.ok(B.seat >= top - (MOUNT_LOOK[k].tack === 'bowl' ? .6 : MOUNT_LOOK[k].tack === 'summit' ? .1 : .45), `${k}: not sunk (${B.seat} under ${top.toFixed(2)})`);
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

test('the Close View fallback card (another form, the model not yet loaded) holds the whole mount, saddle and rider, and the camera stays close', () => {
  for (const k of CAUGHT) {
    const B = MOUNT_BEASTS[k], F = FIT[k], [hw, h] = MOUNT_LOOK[k].card, side = MOUNT_ANIM[MOUNT_LOOK[k].anim].side;
    assert.ok(h >= B.seat + RIDER && h >= F.height * B.scale - .05, `${k}: tall enough for the rider and the body (${h})`);
    assert.ok(hw >= Math.max(F.left * B.scale + side, F.right * B.scale) - .05, `${k}: wide enough for the body as it comes in (${hw})`);
    assert.equal(forgeMountKind(k, 'full'), '', `${k}: not a forged model (its 3D ride is its own body: close-view-mount-ride.ts)`);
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
    for (const st of ['barrel@stalker', 'barrel@stalkerFront', 'harness', 'flap@mountainTurtle', 'frame@crimsonTyrant', 'flap@doomChaser', 'girth', 'girthSeat', 'bowl', 'bowlFront']) assert.doesNotThrow(() => drawSaddle(ctx, st, 100, 100, 40, 50, -1), st);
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

// ------------------------------------------------------------------------------------------------ Close View: the 3D ride (2026-12-30)
// Tim: "we need to get the 3 dimensional views of each one so that all the mounts are 3 dimensional... how the saddles are positioned and
// how the Wayfarer is positioned on each mount. She shouldn't just be randomly positioned in the middle of the creature." Each caught kind
// rides as its own skinned Close View body with a 3D saddle and the 3D hero astride it (close-view-mount-ride.ts); the seat is behind the
// shoulders unless the body says otherwise, in both views.
import { sampleRiddenMount, rideBodyMesh, rideMeshTier, saddleMesh, rideTransform, poseSaddle, rideScale, MOUNT_RIDE_CV, MOUNT_RIDE_KINDS, SADDLE_TRIS, RIDE_HIP } from '../src/close-view-mount-ride.ts';
import { CLOSE_VIEW_BEASTS } from '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { turtleRiddenMesh, turtleMesh, RIDDEN_SUMMIT } from '../src/close-view-beast-turtle.ts';
import { TURTLE_SUMMIT } from '../src/monster-render.ts';
import { HERO_SEAT, decodeCloseViewHero, createHeroPoseState, createHeroFrame, sampleCloseViewHero } from '../src/close-view-hero.ts';
import { readFileSync } from 'node:fs';

const rideEnv = (o: any = {}) => ({ x: 10.5, y: 10.82, z: 0, now: 1000, reduce: true, tier: 'full', yaw: 0, dx: 0, dy: 0, sq: 1, alpha: 1, ...o });
function ride(kind: string, o: any = {}, frames = 30) { const out: any = { seat: [0, 0, 0] }, env: any = rideEnv(o); let r: any = null; for (let i = 0; i < frames; i++) { env.now = 1000 + i * 16; r = sampleRiddenMount(kind, env, out); } return r; }
// the body's world vertices (core faces only), in its own frame: [forward, right, up] over its feet, in its body units (tiles / scale)
function bodyPoints(r: any) {
  const m = r.body.mesh, sk = r.body.skin, P = m.positions, SK = m.skin, used = new Uint8Array(m.vertexCount), S = rideScale(r.kind), c = Math.cos(r.yaw), s = Math.sin(r.yaw), pts: number[][] = [];
  for (let i = 0; i < m.coreIndices; i++) used[m.indices[i]] = 1;
  for (let i = 0; i < m.vertexCount; i++) { if (!used[i]) continue; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], w = SK[i * 4 + 3], T = (o: number) => [0, 4, 8].map((k) => sk[o + k] * x + sk[o + k + 1] * y + sk[o + k + 2] * z + sk[o + k + 3]);
    const A = T((SK[i * 4] | 0) * 12), B = T((SK[i * 4 + 2] | 0) * 12), wx = A[0] + (B[0] - A[0]) * w - r.body.x, wy = A[1] + (B[1] - A[1]) * w - r.body.y, wz = A[2] + (B[2] - A[2]) * w;
    pts.push([(wx * c + wy * s) / S, (-wx * s + wy * c) / S, wz / S]); }
  return pts;
}
const seatLocal = (r: any) => { const S = rideScale(r.kind), dx = r.seat[0] - r.body.x, dy = r.seat[1] - r.body.y, c = Math.cos(r.yaw), s = Math.sin(r.yaw); return [(dx * c + dy * s) / S, (-dx * s + dy * c) / S, r.seat[2] / S]; };
// the bones that carry the shoulders and the hips of each four-limbed kind (fore, hind)
const GIRDLES: Record<string, [string, string]> = { stalker: ['cChest', 'cBody'], briarStag: ['chest', 'pelvis'], crimsonTyrant: ['chest', 'pelvis'], doomChaser: ['chest', 'pelvis'], astralWorm: ['fuL', 'huL'], ashenMoth: ['foreL', 'hindL'] };

test('each caught kind rides in Close View as its own 3D body, with a 3D saddle and the 3D hero astride it, not a card', () => {
  assert.deepEqual([...MOUNT_RIDE_KINDS].sort(), [...CAUGHT].sort(), 'every caught kind');
  for (const k of CAUGHT) for (const tier of ['full', 'balanced', 'low']) {
    const r = ride(k, { tier }); assert.ok(r?.on, `${k} ${tier}: drawn`);
    const mt = rideMeshTier(k, tier); assert.equal(r.body.mesh, rideBodyMesh(k, mt), `${k} ${tier}: its body mesh`);
    assert.equal(r.body.mesh, k === 'mountainTurtle' ? turtleRiddenMesh(mt) : (CLOSE_VIEW_BEASTS as any)[k].mesh(mt, { kind: k, worldBeast: k }), `${k}: the wild beast's own Close View model (the Turtle's with its summit)`);
    assert.ok(r.body.skin instanceof Float32Array && r.body.boneCount > 1, `${k}: skinned`); assert.equal(r.saddle.mesh, saddleMesh(k, tier)); assert.equal(r.saddle.boneCount, 1);
    assert.ok(r.saddle.mesh.triangles > 0 && r.saddle.shadow === 0, `${k}: a saddle`); assert.equal(r.wide, MOUNT_RIDE_CV[k].wide);
  }
  const src = readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8');
  assert.match(src, /if \(!capturedPlayer\.mountComposite \|\| RIDE3D\.on\) admit\(it, player, "player"\)/, 'she is the 3D hero on it, not the card');
  assert.match(src, /if \(RIDE3D\.on && RIDE3D\.seated && !RIDE3D\.tri\) \{ B\.items\[B\.count\+\+\] = RIDE3D\.out\.body; B\.items\[B\.count\+\+\] = RIDE3D\.out\.saddle; \}/, 'the body and the saddle drawn with the beasts');
  assert.match(src, /input\.seat = w >= \.5 \? 1 : 0; input\.seatWide = RIDE3D\.wide; input\.yaw = RIDE3D\.yaw;/, 'seated astride, facing its way');
  assert.match(src, /prepareRiddenMount\(g, Q, now, reduce, !!body && prepareCloseViewHeroGL\(body\)\)/, 'only when she can be the 3D hero (else the card)');
  // the hero astride: her ankles drawn out to either side, over the flanks
  const meta = JSON.parse(readFileSync(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url), 'utf8')), raw = readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
  const hero = decodeCloseViewHero(meta, raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  const spread = (wide: number) => { const st = createHeroPoseState(hero), f = createHeroFrame(hero), inp: any = { nowMs: 2000, reducedMotion: true, x: 0, y: 0, groundZ: 0, liftZ: 1, yaw: 0, height: 1.3776, speed: 0, gaitPhase: 0, heldProfile: null, handProfile: null, action: null, alpha: 1, tint: [1, 1, 1], hitFlash: 0, seat: 1, seatWide: wide };
    sampleCloseViewHero(hero, st, inp, f); const v = f.positionsNormals; let lo = Infinity; for (let i = 0; i < v.length; i += 6) lo = Math.min(lo, v[i + 2]); let w = 0; for (let i = 0; i < v.length; i += 6) if (v[i + 2] < lo + .15) w = Math.max(w, Math.abs(v[i + 1])); return w; };
  const chair = spread(0), astride = spread(.14); assert.ok(astride > chair + .1, `astride: her feet out over its flanks (${chair.toFixed(2)} -> ${astride.toFixed(2)} tiles from her midline)`);
  assert.ok(HERO_SEAT.astride.up < HERO_SEAT.up && HERO_SEAT.astride.fwd < HERO_SEAT.fwd, 'legs down its sides, not out in front');
});

test('the seat is on the back, behind the shoulders, within the body, in both views (the Turtle on its summit, the Worm at its nape, the Blob in its bowl)', () => {
  for (const k of CAUGHT) {
    const r = ride(k), [sf, sr, sz] = seatLocal(r), pts = bodyPoints(r), S = rideScale(k), B = MOUNT_BEASTS[k];
    const fs = pts.map((p) => p[0]); assert.ok(sf > Math.min(...fs) + .1 && sf < Math.max(...fs) - .1 && Math.abs(sr) < 1e-6, `${k}: over the body, on its midline (f ${sf.toFixed(2)})`);
    const near = pts.filter((p) => Math.abs(p[0] - sf) < .06 && Math.abs(p[1]) < .1 && (k !== 'mountainTurtle' || p[2] < .72)), top = near.map((p) => p[2]).sort((a, b) => b - a)[Math.min(7, near.length - 1)]; // the hide's top (past a spine's tip: its six faces meet in one point)
    const lift = (sz - top) * S; assert.ok(lift > -.12 && lift < .2, `${k}: on its back, neither sunk in nor floating (${lift.toFixed(2)} tiles over the back)`);
    // both views agree which end of it she sits toward (forward of the middle, behind it, or on it)
    const std = Number(B.seatX) || 0; assert.ok(Math.sign(Math.round(std * 10)) === Math.sign(Math.round(sf * 10)) || Math.abs(std) < .15 && Math.abs(sf) < .08, `${k}: the same place in both views (Standard seatX ${std}, Close View f ${sf.toFixed(2)})`);
    // Close View draws its bodies a quarter larger; the seat follows (within a third)
    const ratio = sz * S / (B.seat * 1.25); if (k !== 'astralWorm') assert.ok(ratio > .75 && ratio < 1.35, `${k}: the seat's height agrees with the Standard View's (${ratio.toFixed(2)})`);
  }
  // four-limbed kinds: between the shoulders and the hips, in the forward half (just behind the shoulders); the Moth between its wing roots
  // (2026-12-30: the Stalker's seat is on the middle of its back, her legs over the middle or just in front of it: SEAT_BANDS)
  for (const [k, [fore, hind]] of Object.entries(GIRDLES)) {
    const r = ride(k), [sf] = seatLocal(r);
    const f = boneF(k, fore), h = boneF(k, hind), mid = (f + h) / 2;
    const ok = k === 'stalker' ? sf > mid - .1 && sf < mid + .02 : sf < f && sf > h && (k === 'ashenMoth' || sf > mid);
    assert.ok(ok, `${k}: ${k === 'ashenMoth' ? 'between the wing roots (its wings spread from her)' : k === 'stalker' ? 'on the middle of its back' : 'just behind the shoulders'} (${h.toFixed(2)} < ${sf.toFixed(2)} < ${f.toFixed(2)})`);
    assert.ok(k === 'ashenMoth' ? !MOUNT_BEASTS[k].seatX : Number(MOUNT_BEASTS[k].seatX) > 0, `${k}: ${k === 'ashenMoth' ? 'on the thorax' : 'forward of the middle'} in Standard View too`);
  }
  // the Worm: behind its head, at the nape; the Blob: in the crown
  { const r = ride('tremorWorm'), [sf] = seatLocal(r); assert.ok(sf < boneF('tremorWorm', 'head') - .2, 'the Worm: behind the head'); assert.ok(MOUNT_BEASTS.tremorWorm.seatX < 0, 'behind it in Standard View'); }
  { const r = ride('morphingBlob'), [sf] = seatLocal(r); assert.ok(Math.abs(sf) < .05 && !MOUNT_BEASTS.morphingBlob.seatX, 'the Blob: in its crown'); }
});
// a bone's place along the body (body units, from its feet), as sampled for the ride
function boneF(kind: string, name: string) {
  const spec = (CLOSE_VIEW_BEASTS as any)[kind], tr = spec.createTrack(), S = rideScale(kind), a = { kind, worldBeast: kind, hp: 1, maxHp: 1, x: 10, y: 10, scale: 1, facingX: 1, pack: null, ridden: true, ...(kind === 'stalker' ? { stalker: true, stalkForm: 'cat', stalkAct: { kind: 'prowl', t: 0, total: 0 } } : {}) };
  let f: any; for (let i = 0; i < 30; i++) f = spec.sample(tr, a, { x: 10.5, y: 10.82, z: 0, scale: S, now: 1000 + i * 16, reduce: true, tier: 'full', target: null, dead: false, map: null, seat: NaN });
  const i = tr.pose.skeleton.index[name], dx = tr.pose.wp[i * 3] - f.x, dy = tr.pose.wp[i * 3 + 1] - f.y; return (dx * Math.cos(f.yaw) + dy * Math.sin(f.yaw)) / S;
}

test('the Mountain Turtle: a ziggurat that is obviously a turtle, ridden from its summit, the crag at her back, in both views', () => {
  assert.equal(MOUNT_LOOK.mountainTurtle.tack, 'summit'); assert.equal(MOUNT_RIDE_CV.mountainTurtle.tack, 'summit');
  assert.ok(MOUNT_BEASTS.mountainTurtle.scale === 2.5, 'at the smaller ridden size');
  // Standard View: on the summit's ledge (.67 of its scale over its feet), forward of the crag, which stands back
  const B = MOUNT_BEASTS.mountainTurtle; assert.ok(Math.abs(B.seat - .67 * B.scale) < .1, `on the summit (${B.seat})`); assert.ok(TURTLE_SUMMIT.back > 0 && B.seatX > 0, 'the crag behind her');
  // Close View: on the top terrace's ledge, forward of the crag
  const r = ride('mountainTurtle'), [sf, , sz] = seatLocal(r); assert.ok(sz > .7 && sz < .82, `on the summit ledge (${sz.toFixed(2)} body units; the ledge is at .7)`); assert.ok(RIDDEN_SUMMIT.back < 0 && sf > RIDDEN_SUMMIT.back + .1, 'the crag at her back');
  for (const t of ['full', 'balanced', 'low']) assert.ok(Math.abs(turtleRiddenMesh(t).triangles - turtleMesh(t).triangles) < 40, `${t}: the same body, its crag moved`);
});

test('triangle budgets: the ridden body and its saddle fit the beast slot at every tier; the hero is the one she always has', () => {
  const rows: string[] = [];
  for (const tier of ['full', 'balanced', 'low']) for (const k of CAUGHT) {
    const s = saddleMesh(k, tier).triangles, mt = rideMeshTier(k, tier), b = rideBodyMesh(k, mt).coreTriangles;
    assert.ok(s <= SADDLE_TRIS[tier], `${k} ${tier}: saddle ${s} <= ${SADDLE_TRIS[tier]}`);
    assert.ok(b + s <= BEAST_SLOT.triangles[tier], `${k} ${tier}: ${b} + ${s} <= ${BEAST_SLOT.triangles[tier]}`);
    assert.equal(mt, tier, `${k} ${tier}: its own tier's body (no step down needed)`); rows.push(`${k} ${tier} ${b}+${s}`);
  }
  assert.equal(rows.length, CAUGHT.length * 3);
});

test('the ride is turned, slid, kneeled and faded in one pass, the seat with it; nothing allocated per frame', () => {
  const skin = new Float32Array(24); for (const o of [0, 12]) { skin[o] = 1; skin[o + 5] = 1; skin[o + 10] = 1; } skin[3] = 2; skin[7] = 3; skin[11] = 1;
  const p = [2, 3, 1]; rideTransform(skin, 2, 2, 3, 0, Math.PI / 2, 1, 0, .5, p);
  assert.ok(Math.abs(skin[0]) < 1e-6 && Math.abs(skin[4] - 1) < 1e-6 && Math.abs(skin[10] - .5) < 1e-6, 'turned a quarter, heights halved');
  assert.ok(Math.abs(skin[3] - 3) < 1e-6 && Math.abs(skin[7] - 3) < 1e-6 && Math.abs(skin[11] - .5) < 1e-6, 'moved, lowered at its feet'); assert.deepEqual(p.map((v) => +v.toFixed(6)), [3, 3, .5]);
  const sk = new Float32Array(12); poseSaddle(sk, 1, 2, 3, 0, 1); assert.deepEqual([...sk], [1, -0, 0, 1, 0, 1, 0, 2, 0, 0, 1, 3]);
  // the mount animation: lowered (the kneel) and faded, the seat and the saddle with it
  const seated = ride('briarStag'), z0 = seated.seat[2], low = ride('briarStag', { sq: .7, alpha: .4, dx: -.5 });
  assert.ok(Math.abs(low.seat[2] - z0 * .7) < .05 && Math.abs(low.saddle.z - low.seat[2]) < 1e-6, 'her seat kneels with it'); assert.ok(Math.abs(low.body.alpha - .4) < 1e-6 && low.saddle.alpha === low.body.alpha, 'fading as one');
  // her heading: the body is turned to it
  const turned = ride('briarStag', { yaw: Math.PI / 2 }); assert.ok(Math.abs(turned.yaw - Math.PI / 2) < 1e-9 && Math.abs(turned.body.yaw - Math.PI / 2) < 1e-9);
  // the same records every frame
  const a = ride('stalker'), b = ride('stalker'); assert.equal(a.body, b.body); assert.equal(a.saddle, b.saddle); assert.equal(a.saddle.skin, b.saddle.skin);
  assert.ok(RIDE_HIP > 0 && RIDE_HIP < .15);
});

// ------------------------------------------------------------------------------------------------ the seats (2026-12-30)
// Tim: the Triceratops gets the 3D rider in Close View; on the Mountain Turtle she sits cross-legged on a small chair on the summit, in
// both views; the Stalker's seat moves back to the middle of its back (her legs over the middle or just in front of it, behind the
// shoulders); the Briar Stag's moves back a little.
import { TRICERATOPS_RIDE_CV, triceratopsRiderLean, SUMMIT_CHAIR } from '../src/close-view-mount-ride.ts';
import { createTriceratopsTrack, sampleTriceratops, triceratopsBonePoint, triceratopsMesh, TRICERATOPS_RIG, TRICERATOPS_SEAT } from '../src/close-view-beast-triceratops.ts';
import { MOUNT_SUMMIT_STD } from '../src/beast-mounts-render.ts';
import { TRICERATOPS_DRILL_POSE } from '../src/beast-mounts.ts';

const heroAsset = (() => { const meta = JSON.parse(readFileSync(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url), 'utf8')), raw = readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url)); return decodeCloseViewHero(meta, raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)); })();
// the hero seated (hips at 1 tile, the ground at 0): her lowest point, the legs' spread under her hips and her head's lean forward
function seatedHero(o: any) {
  const st = createHeroPoseState(heroAsset), f = createHeroFrame(heroAsset), inp: any = { nowMs: 2000, reducedMotion: true, x: 0, y: 0, groundZ: 0, liftZ: 1, yaw: 0, height: 1.3776, speed: 0, gaitPhase: 0, heldProfile: null, handProfile: null, action: null, alpha: 1, tint: [1, 1, 1], hitFlash: 0, seat: 1, ...o };
  sampleCloseViewHero(heroAsset, st, inp, f); const v = f.positionsNormals; let lo = Infinity, hi = -Infinity; for (let i = 0; i < v.length; i += 6) { lo = Math.min(lo, v[i + 2]); hi = Math.max(hi, v[i + 2]); }
  let legs = 0, head = 0, n = 0; for (let i = 0; i < v.length; i += 6) { if (v[i + 2] < 1.12) legs = Math.max(legs, Math.abs(v[i + 1])); if (v[i + 2] > hi - .15) { head += v[i]; n++; } }
  return { lo, legs, head: head / n };
}
// a ridden Triceratops sampled as Close View samples it (its own track, at its mount scale), optionally drilling or in a horn pose
function riddenTri(env: any = {}, frames = 20) {
  const tr = createTriceratopsTrack(), a: any = { id: 'mount:t', kind: 'triceratops', mountView: true, mountDrill: !!env.drill, triceratopsDisposition: env.drill ? 'silly' : 'good', hp: 1, mountHornPose: env.horn || null, pack: null, facingX: 1 };
  const E: any = { x: 10.5, y: 10.82, z: 0, scale: MOUNT_BEASTS.triceratops.scale, now: 1000, reduce: true, tier: 'full', target: null, dead: false, yaw: 0, air: 0, horn: null, drill: null, ...env };
  let f: any = null; for (let i = 0; i < frames; i++) { E.now = 1000 + i * 16; f = sampleTriceratops(tr, a, E); }
  return { tr, f, seat: triceratopsBonePoint(tr, TRICERATOPS_RIDE_CV.bone, TRICERATOPS_RIDE_CV.u, [0, 0, 0]) };
}

test('the Triceratops: the 3D hero astride its barrel saddle in Close View, behind the frill, leaning with the charge and the drill', () => {
  const src = readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8');
  // sampled before she is posed, so her seat is known when she is: the body, its seat and her lean; drawn with the beasts
  assert.match(src, /prepareRiddenTriceratops\(g, Q, now, reduce, heroOk\); if \(RIDE3D\.on\) return;/, 'prepared with the caught mounts, before the hero');
  assert.match(src, /RIDE3D\.on = RIDE3D\.tri = true;/, 'the 3D ride: she is the 3D hero on it (the card is not drawn)');
  assert.match(src, /if \(!heroOk\) return;/, 'without the 3D hero, the card keeps its saddle and rider (as before)');
  assert.match(src, /if \(RIDDEN\.frame\) \{ B\.items\[B\.count\+\+\] = RIDDEN\.frame; B\.ridden = true; \}/, 'its skinned body still drawn with the beasts');
  assert.match(src, /input\.seatCross = RIDE3D\.cross; input\.seatLean = RIDE3D\.lean;/, 'her lean reaches the hero');
  assert.match(src, /triceratopsRiderLean\(horn, drill, E\.air\)/, 'the lean follows the accepted horn and drill poses');
  // the seat: on the saddle bone, behind the frill and the shoulders, in front of the hips, on top of the barrel (the saddle's leather)
  const { tr, f, seat } = riddenTri(), S = MOUNT_BEASTS.triceratops.scale, fwd = (p: number[]) => ((p[0] - f.x) * Math.cos(f.yaw) + (p[1] - f.y) * Math.sin(f.yaw)) / S;
  const head = tr.pose.wp.slice(tr.pose.skeleton.index.frill * 3, tr.pose.skeleton.index.frill * 3 + 3), pelvis = tr.pose.wp.slice(tr.pose.skeleton.index.pelvis * 3, tr.pose.skeleton.index.pelvis * 3 + 3);
  const sf = fwd(seat); assert.ok(sf < fwd(head as any) - .2 && sf > fwd(pelvis as any) && Math.abs(sf - TRICERATOPS_RIG.seatF) < .03, `behind the frill, at the barrel saddle (f ${sf.toFixed(2)})`);
  assert.ok(Math.abs(seat[2] / S - TRICERATOPS_SEAT - TRICERATOPS_RIDE_CV.u) < .03, `on the saddle's leather (${(seat[2] / S).toFixed(2)} body units over its feet)`);
  assert.equal(f.mesh, triceratopsMesh('full', { mountView: true, triceratopsDisposition: 'good' }), 'its own ridden mesh with the barrel saddle built in');
  // the drill still rolls (the whirlwind) and the seat rides with it; the horn pose still pitches the neck; the seat stays on the saddle
  const d = riddenTri({ drill: { angle: 1.2, pivot: TRICERATOPS_DRILL_POSE.pivot }, yaw: Math.PI });
  assert.ok(d.f.cloud && d.f.ridden, 'the drill: the whirlwind drawn'); assert.ok(Math.abs(d.seat[2] - seat[2]) < .15, 'her seat still on the saddle through the drill');
  const h = riddenTri({ horn: { phase: 'windup', pitch: .25, reach: -.08, lower: .06, x: 1, y: 0 } });
  assert.ok(Math.abs(h.f.neckPitch - .25) < 1e-9, 'the horn pose still pitches the neck (the Horn Shot leaves the horns)'); const onBack = (q: any) => q.seat[2] - q.tr.pose.wp[q.tr.pose.skeleton.index.spine * 3 + 2];
  assert.ok(Math.abs(h.seat[2] - seat[2]) < .3 && Math.abs(onBack(h) - onBack({ tr, seat })) < .03, `her seat rides its crouch, still on its back (${(h.seat[2] - seat[2]).toFixed(3)})`);
  // her lean: braced forward through the charge, the dash and the drill, rocked back by the shot's recoil, upright at rest
  const L = TRICERATOPS_RIDE_CV.lean;
  assert.equal(triceratopsRiderLean(null, null, 0), 0); assert.equal(triceratopsRiderLean(null, { angle: 0 }, 0), L.drill); assert.equal(triceratopsRiderLean({ phase: 'hold' }, null), L.hold);
  assert.equal(triceratopsRiderLean({ phase: 'dash' }, null), L.dash); assert.equal(triceratopsRiderLean({ phase: 'horn' }, null), L.horn); assert.equal(triceratopsRiderLean(null, null, .5), L.leap);
  assert.ok(L.drill > L.windup && L.windup > L.hold && L.hold > 0 && L.dash > 0 && L.horn < 0, 'forward into the charge and the drill, back with the recoil');
  const upright = seatedHero({ seatWide: TRICERATOPS_RIDE_CV.wide }), braced = seatedHero({ seatWide: TRICERATOPS_RIDE_CV.wide, seatLean: L.drill });
  assert.ok(braced.head > upright.head + .1, `her head over the neck as she braces (${upright.head.toFixed(2)} -> ${braced.head.toFixed(2)})`);
  // astride the broad barrel: her legs wider than on the slimmer mounts, down its sides (not out in front)
  const slim = seatedHero({ seatWide: .14 }); assert.ok(upright.legs > slim.legs + .1 && upright.legs < TRICERATOPS_RIDE_CV.side + .3, `her legs down the barrel's sides (${upright.legs.toFixed(2)} tiles out)`);
  assert.ok(TRICERATOPS_RIDE_CV.side > .3 && TRICERATOPS_RIDE_CV.ease > 0, 'mounting, she stands out past its flank');
});

test('the Mountain Turtle: cross-legged on a small chair on its summit, in both views', () => {
  assert.equal(MOUNT_RIDE_CV.mountainTurtle.pose, 'crossed'); for (const k of CAUGHT) if (k !== 'mountainTurtle') assert.equal(MOUNT_RIDE_CV[k].pose, 'astride', `${k}: astride`);
  // the hero cross-legged: her legs folded up under her (her lowest point just under her hips), her knees out past her sides
  const crossed = seatedHero({ seatCross: true }), astride = seatedHero({ seatWide: .14 }), chair = seatedHero({});
  assert.ok(crossed.lo > .8 && astride.lo < .6 && chair.lo < .65, `folded under her, not hanging (lowest ${crossed.lo.toFixed(2)} vs astride ${astride.lo.toFixed(2)}; hips at 1)`);
  assert.ok(crossed.legs > chair.legs + .04 && crossed.legs < .45, `her knees out to either side (${crossed.legs.toFixed(2)} tiles from her midline)`);
  assert.ok(Math.abs(crossed.head) < .1, 'sat upright'); assert.ok(HERO_SEAT.crossed.cross > 0 && HERO_SEAT.crossed.pole > 0 && HERO_SEAT.crossed.up > HERO_SEAT.astride.up * 2, 'ankles across, knees out');
  const r = ride('mountainTurtle'); assert.equal(r.cross, true, 'Close View seats her cross-legged');
  const src = readFileSync(new URL('../src/close-view.ts', import.meta.url), 'utf8'); assert.match(src, /RIDE3D\.cross = !!r\.cross;/);
  // Close View: a small chair right under her, on the summit ledge (the seat its height over the ledge), inside the old board's footprint
  const C = SUMMIT_CHAIR, [, , sz] = seatLocal(r), S = rideScale('mountainTurtle');
  assert.ok(C.half <= .16 && C.height <= .12 && C.back <= .2, 'small: a chair, not a platform');
  assert.ok(sz > .72 && sz < .8, `on the summit ledge, a chair's height over it (${sz.toFixed(3)} body units; the ledge at .7, ${(C.height / S).toFixed(3)} up)`);
  for (const t of ['full', 'balanced', 'low']) { const m = saddleMesh('mountainTurtle', t); let lo = Infinity, hi = -Infinity, w = 0; for (let i = 0; i < m.vertexCount; i++) { lo = Math.min(lo, m.positions[i * 3 + 2]); hi = Math.max(hi, m.positions[i * 3 + 2]); w = Math.max(w, Math.abs(m.positions[i * 3]), Math.abs(m.positions[i * 3 + 1])); }
    assert.ok(w <= C.half + .01, `${t}: no wider than the chair (${w.toFixed(3)})`); assert.ok(lo >= -C.height - .005 && lo <= -C.height * .5, `${t}: standing on the summit (${lo.toFixed(3)})`); assert.ok(hi <= (t === 'full' ? C.back + .005 : .005), `${t}: the back rail only at full`); }
  // Standard View: the harness board gone; a small chair (no wider than her and her knees) and her cross-legged lap over her feet
  const D = MOUNT_SUMMIT_STD, B = MOUNT_BEASTS.mountainTurtle;
  assert.ok(D.half <= .32 && D.legs <= .1 && D.back <= .4, 'a small chair'); assert.ok(D.knee > .22 && D.knee <= D.half + .08, 'her knees out past her sides (her body is .44 wide), over the chair');
  assert.ok(Math.abs(B.seat - (.67 * B.scale + D.legs)) < .03, `her seat a chair's height over the summit's ledge (${B.seat})`);
  const ops: string[] = []; let grads = 0; const rec: any = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => (grads++, { addColorStop() {} }) : (...a: any[]) => { ops.push(String(k)); }), set: (o, k, v) => (o[k] = v, true) });
  for (const face of [1, -1]) { drawSaddle(rec, 'summitChair', 100, 100, 32, 32 * D.legs, face); drawSaddle(rec, 'summitLap', 100, 100, 32, 32 * D.legs, face); }
  assert.ok(ops.includes('ellipse') && ops.includes('stroke') && grads === 0, 'painted, no gradients');
  const { ctx } = mockCtx(), p = { x: 5, y: 5, facing: 'right', walkPhase: 0 }, seat = drawMount(ctx, { id: 'tt', beast: 'mountainTurtle' }, p, 32, 0, 0, true, null, 'right');
  assert.ok(Math.abs(seat.up - B.seat * 32) < 1e-6); drawMountFront(ctx);
  const src2 = readFileSync(new URL('../src/beast-mounts-render.ts', import.meta.url), 'utf8');
  assert.match(src2, /drawSaddle\(ctx, "summitChair", sx, sy, s, s \* MOUNT_SUMMIT_STD\.legs, face\); front\.style = "summitLap";/, 'the chair under her, the lap over her');
  assert.match(src2, /if \(front\.style === "summitLap"\) front\.style = null;/, 'climbing on, she is on her feet (no lap until she is seated)');
});

test('the Stalker and the Briar Stag: the seats moved back, the same in both views', () => {
  // Stalker: her hips on the middle of its back, so her legs hang over the middle or just in front of it, behind the shoulders
  { const r = ride('stalker'), [sf] = seatLocal(r), f = boneF('stalker', 'cChest'), h = boneF('stalker', 'cBody'), mid = (f + h) / 2, legs = sf + HERO_SEAT.astride.fwd * 1.3776 / rideScale('stalker');
    assert.ok(sf <= mid && sf > mid - .1, `Close View: on the middle of its back (hips ${sf.toFixed(2)}, middle ${mid.toFixed(2)})`);
    assert.ok(legs >= mid - .02 && legs < mid + (f - mid) * .4, `her legs over the middle or just in front of it, well behind the shoulders (${legs.toFixed(2)}; shoulders ${f.toFixed(2)})`);
    const B = MOUNT_BEASTS.stalker, F = FIT.stalker; assert.ok(B.seatX >= 0 && B.seatX <= .1, `Standard View: over the middle of its body (seatX ${B.seatX}, was .3)`);
    assert.ok(B.seatX < (F.right * B.scale) * .2, 'well behind its shoulders'); }
  // Briar Stag: back a little from the withers, still in the forward half, behind the shoulders
  { const r = ride('briarStag'), [sf] = seatLocal(r), f = boneF('briarStag', 'chest'), h = boneF('briarStag', 'pelvis'), mid = (f + h) / 2;
    assert.ok(sf > mid && sf <= .08 && sf < f - .2, `Close View: set back from the withers (f ${sf.toFixed(2)}, was .19; shoulders ${f.toFixed(2)})`);
    assert.ok(MOUNT_BEASTS.briarStag.seatX > .1 && MOUNT_BEASTS.briarStag.seatX <= .2, `Standard View: set back too (seatX ${MOUNT_BEASTS.briarStag.seatX}, was .34)`); }
});
