// The Flesh Giant's polish pass (2027-01; src/corpse-golem-beast.ts, src/corpse-golem-view.ts): the silhouette in the skinned body's bind
// pose, the baked hide, the shared pose's blows (anticipation, drive, the arms by his own side, the twist), the breathing idle, the
// fall's dissolve in both views, the Close View bile and forming effects, and a frame that allocates nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import v8 from 'node:v8';
import vm from 'node:vm';
import { CORPSE_GOLEM as G0 } from '../src/corpse-golem.ts';
import { golemPose, golemFalling, GOLEM_POSE, golemPlan, drawCorpseGolem } from '../src/corpse-golem-view.ts';
import { GIANT_SKELETON, GIANT_CV, giantMesh, createGiantTrack, sampleGiant, giantFalling } from '../src/corpse-golem-beast.ts';
import { BEAST_SLOT, boneWorld } from '../src/close-view-beast-rig.ts';
import { remainsCvBegin, REMAINS_EFFECT_SLOTS, REMAINS_CV } from '../src/remains-cv.ts';

const fx = () => ({ life: 0, max: 1, kind: '', x: 0, y: 0, r: 0, w: 1, a: 0 });
const golem = (o: any = {}) => Object.assign({ on: true, x: 10, y: 10, dx: 1, dy: 0, seq: 1, walk: 0, moving: false, forming: 0, wraith: 0, punchT: 0, punchMax: G0.punch.pose, punchArm: 0, side: 1, slamT: 0, bileT: 0, grabT: 0, groomT: 0, groomKind: 0,
  streams: [{ life: 0, x: 0, y: 0 }], fx: Array.from({ length: G0.pools.flashes }, fx), wisps: [], gathers: Array.from({ length: G0.pools.gathers }, () => ({ on: false, x: 0, y: 0, w: 1 })), bile: [], left: 30, hp: 1, maxHp: 1, near: false, fed: 0, smoke: 0 }, o);
const env = (now, o: any = {}) => ({ x: 10, y: 10.37, z: 0, now, reduce: false, tier: 'full', ...o });
const at = (name) => { const i = GIANT_SKELETON.index[name], W = GIANT_SKELETON.bindWorld; return [W[i * 3], W[i * 3 + 1], W[i * 3 + 2]]; };

test('the silhouette: a hump higher than his small sunk head, the upper shoulders wider than the lower, short legs, four arms', () => {
  const hip = at('thL')[2], head = at('head'), chest = at('chest'), uaL = at('uaL'), laL = at('laL'), ankle = at('ftL')[2];
  const humpTop = chest[2] + .24 + .3; // the hump's ellipsoid (corpse-golem-beast.ts buildMesh: the yoke)
  assert.ok(humpTop > head[2] + .13 + .02, 'the hump rises above the head');
  assert.ok(head[2] < uaL[2], 'the head sits below the tops of the shoulders');
  assert.ok(head[0] > chest[0] + .2, 'the head thrust forward of the chest');
  assert.ok(Math.abs(uaL[1]) > Math.abs(laL[1]) && uaL[2] - laL[2] > .3, 'the upper pair from the shoulders, the lower from the flanks');
  assert.ok(hip - ankle < .6 && hip < .36 * humpTop, `short legs: hips at ${hip.toFixed(2)} of ${humpTop.toFixed(2)}`);
  for (const n of ['uaL', 'uaR', 'laL', 'laR', 'hdL', 'hdR', 'lhL', 'lhR', 'axL', 'clR']) assert.ok(GIANT_SKELETON.index[n] !== undefined, n);
});

test('every tier inside the beast budget, the hide baked (no tag colour left), its crevices darker than its crowns', () => {
  const tag = [1 / 255, 2 / 255, 3 / 255];
  for (const tier of ['full', 'balanced', 'low']) { const m = giantMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier], `${tier}: ${m.triangles}`);
    for (let i = 0; i < m.vertexCount; i++) assert.ok(!(Math.abs(m.colors[i * 3] - tag[0]) < 1e-4 && Math.abs(m.colors[i * 3 + 1] - tag[1]) < 1e-4 && Math.abs(m.colors[i * 3 + 2] - tag[2]) < 1e-4), `${tier}: vertex ${i} kept the tag colour`);
    for (const v of m.colors) assert.ok(v >= 0 && v <= 1); }
  const m = giantMesh('full'); let up = 0, nu = 0, down = 0, nd = 0; // the hide's brightness on faces turned up against faces turned down
  for (let i = 0; i < m.vertexCount; i++) { const b = m.colors[i * 3] + m.colors[i * 3 + 1] + m.colors[i * 3 + 2], nz = m.normals[i * 3 + 2]; if (nz > .7) { up += b; nu++; } else if (nz < -.7) { down += b; nd++; } }
  assert.ok(up / nu > down / nd * 1.15, `lit from above: ${(up / nu).toFixed(2)} vs ${(down / nd).toFixed(2)}`);
});

test('the shared pose: a punch draws back, drives out and settles, by his own side; the blade arms follow the hand that holds each', () => {
  const rest = golemPose(golem(), 1, true).a[2], sample = (p, o = {}) => { const g = golem({ punchT: G0.punch.pose * (1 - p), ...o }); const Q = golemPose(g, 1, true); return { a: [...Q.a], b: [...Q.b], twist: Q.twist, swingArm: Q.swingArm }; };
  const antic = sample(.2), hit = sample(.5), settle = sample(.95);
  assert.ok(antic.a[2] < rest - .1, `drawn back first: ${antic.a[2].toFixed(2)} < ${rest.toFixed(2)}`); assert.ok(antic.b[2] > 1.1, 'the elbow cocked');
  assert.ok(hit.a[2] > rest + .8 && hit.b[2] < .2, `driven straight out: ${hit.a[2].toFixed(2)}`); // (the punch's arm moved: before this pass a stray comment swallowed it)
  assert.ok(settle.a[2] < hit.a[2] + .4 && settle.a[2] > rest + .6, 'the follow-through settles');
  assert.ok(antic.twist < 0 && hit.twist > 0, 'wound away, then thrown into it');
  assert.equal(sample(.5, { side: -1 }).a[0] > rest + .8, true, 'side -1: his left fist');
  assert.equal(sample(.5, { side: 1, punchArm: 1 }).a[3] > golemPose(golem(), 1, true).a[3] + .8, true, 'the lower fist follows on the same side');
  const blade = { wraith: 5, punchMax: G0.wraith.blade.pose, punchArm: 0 };
  assert.equal(sample(.1, { ...blade, side: -1, punchT: 0 }).swingArm, -1);
  assert.equal(golemPose(golem({ ...blade, side: -1, punchT: G0.wraith.blade.pose * .5 }), 1, true).swingArm, 1, 'the axe in his left lower hand');
  assert.equal(golemPose(golem({ ...blade, side: 1, punchT: G0.wraith.blade.pose * .5 }), 1, true).swingArm, 3, 'the cleaver in his right');
  assert.ok(golemPose(golem({ ...blade, side: -1, punchT: G0.wraith.blade.pose * .85 }), 1, true).a[1] > 2.4, 'the axe raised overhead before the chop');
  assert.ok(GOLEM_POSE.upperA > GOLEM_POSE.lowerA && GOLEM_POSE.upperB > GOLEM_POSE.lowerB, 'at rest the upper pair is held forward and cocked, the lower hangs');
});

test('the breathing idle heaves his chest; reduced motion holds him still; a walk rolls the pelvis', () => {
  const chestZ = (now, o = {}, e = {}) => { const tr = createGiantTrack(); sampleGiant(tr, golem(o), env(now, e)); return boneWorld(tr.pose, 'uaL')[2]; };
  const zs = [0, 850, 1700, 2550].map((t) => chestZ(10000 + t)); assert.ok(Math.max(...zs) - Math.min(...zs) > .01, `he breathes: ${zs.map((z) => z.toFixed(3))}`);
  const still = [0, 850, 1700].map((t) => chestZ(10000 + t, {}, { reduce: true })); assert.ok(Math.max(...still) - Math.min(...still) < 1e-9, 'reduced motion: still');
  const hipY = (walk) => { const tr = createGiantTrack(); sampleGiant(tr, golem({ moving: true, walk }), env(5000)); return boneWorld(tr.pose, 'chest')[1]; };
  assert.ok(Math.abs(hipY(.75) - hipY(2.25)) > .02, 'the torso sways from foot to foot');
});

test('his fall: both views keep his body while the fall flash lasts, slumping and sinking as it fades', () => {
  const g: any = golem({ on: false }); assert.equal(golemFalling(g), 0); g.fx[2] = { ...fx(), kind: 'fall', life: G0.view.flash.fall * .5, max: G0.view.flash.fall, x: 10, y: 10 };
  assert.ok(Math.abs(golemFalling(g) - .5) < 1e-9 && giantFalling === golemFalling);
  const tr = createGiantTrack(), F0 = { ...sampleGiant(tr, golem(), env(1000)) }, z0 = boneWorld(tr.pose, 'head')[2], F1 = sampleGiant(tr, g, env(1016, { dissolve: .5 })), z1 = boneWorld(tr.pose, 'head')[2], F2 = sampleGiant(tr, g, env(1032, { dissolve: 1 }));
  assert.ok(F0.alpha === 1 && F1.alpha < 1 && F2.alpha === 0, 'fades out'); assert.ok(z1 < z0 - .2, `sinks: ${z0.toFixed(2)} → ${z1.toFixed(2)}`); assert.equal(F1.phase, 'fall');
  const calls = { n: 0 }, ctx: any = new Proxy({}, { get: (t, k) => (k in t ? t[k] : typeof k === 'string' && /^(fill|stroke|line|move|arc|ellipse|begin|close|save|restore|translate|rotate|scale|quadratic|bezier|set|rect|fillRect|clip)/.test(k) ? () => { calls.n++; } : undefined), set: (t, k, v) => { t[k] = v; return true; } });
  drawCorpseGolem(ctx, { corpseGolem: g, player: null, presentation: {} }, (q) => [q.x * 32, q.y * 32], 32, 1, null); assert.ok(calls.n > 60, `Standard View draws the falling body: ${calls.n} calls`);
});

test('Close View effects: the bile gout flies in stretched drops and splashes; the forming throws flesh and bone in', () => {
  const kinds = () => { const out = new Map(); for (const S of REMAINS_EFFECT_SLOTS) if (S.alpha > 0) out.set(S.kind, (out.get(S.kind) || 0) + 1); return out; };
  const clear = () => { for (const S of REMAINS_EFFECT_SLOTS) S.alpha = 0; };
  const g: any = golem(); g.fx[0] = { ...fx(), kind: 'bile', life: G0.view.flash.bile * .7, max: G0.view.flash.bile, x: 10, y: 10, r: G0.bile.reach, a: 0 };
  clear(); remainsCvBegin(false, 'low'); golemPlan({ corpseGolem: g }, false, 'low', 1000, false, true); assert.ok((kinds().get('gBileDrop') || 0) >= 3, 'drops in flight');
  g.fx[0].life = G0.view.flash.bile * .15; clear(); remainsCvBegin(false, 'low'); golemPlan({ corpseGolem: g }, false, 'low', 1000, false, true); assert.ok((kinds().get('gBileCrown') || 0) >= 1, 'a splash where they land');
  const h: any = golem({ forming: G0.form.seconds * .7 }); for (let i = 0; i < 4; i++) Object.assign(h.gathers[i], { on: true, x: 10 + Math.cos(i) * 2, y: 10 + Math.sin(i) * 2 });
  clear(); remainsCvBegin(false, 'low'); golemPlan({ corpseGolem: h }, false, 'low', 1000, false, true); const k = kinds(); assert.ok((k.get('gLump') || 0) >= 2 && (k.get('gShard') || 0) >= 2, JSON.stringify([...k]));
  assert.ok(REMAINS_CV.golem.slots >= 48);
});

test('a Close View frame of his body allocates nothing (sampleGiant: his pose, bones and frame)', () => {
  v8.setFlagsFromString('--expose-gc'); const gc = vm.runInNewContext('gc'); const tr = createGiantTrack(), g: any = golem({ moving: true }), E = env(0);
  g.fx[0] = { ...fx(), kind: 'bile', life: .3, max: .5, x: 10, y: 10, r: 3, a: 0 }; let now = 0;
  const frame = () => { now += 16; E.now = now; g.walk += .03; g.punchT = (now % 600) / 2000; g.fx[0].life = .5 - (now % 500) / 1000; sampleGiant(tr, g, E); }; // (his effects' plan is measured with the real golem record in tests/corpse-golem-alloc.test.ts)
  for (let i = 0; i < 20000; i++) frame(); gc(); const a0 = process.memoryUsage().heapUsed; for (let i = 0; i < 5000; i++) frame(); const per = (process.memoryUsage().heapUsed - a0) / 5000;
  console.log(`# Flesh Giant Close View frame: ${per.toFixed(1)} bytes`); assert.ok(per < 64, `about ${per.toFixed(0)} bytes a frame`);
  assert.ok(GIANT_CV.scale > 1 && GIANT_CV.breath.period > 0);
});
