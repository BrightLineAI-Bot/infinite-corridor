// The Cloudfront's dance and its remote (Tim, 2026-12-04, revised; cloudfront.ts CLOUD_VIEW.dance, close-view-hero.ts
// CLOUD_DANCE_POSE, close-view-sweep-gear.ts HERO_CLOUD_REMOTE). Each tool press that
// splits or pops strikes a pose (split 1 -> 3: both arms to her upper left; 3 -> 6: upper right; the pop: straight up), held
// and eased back; a refused press or the wave alone strikes none; Attack never touches the tool. She holds a small black remote
// with four blue jewels in her right hand. Standard View draws it too since the weight pass (2026-12-11); presentation only: never saved.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CLOUDFRONT, CLOUD_VIEW, cloudItem, cloudPress, tickCloudfront, sampleCloudDance, savedCloudfront, restoreCloudfront } from '../src/cloudfront.ts';
import { CLOUD_REMOTE_FORM, HERO_CLOUD_REMOTE, CLOUD_REMOTE_TRIANGLES, HELD_TOOL_TRIANGLES, closeViewHeldToolKind, writeCloseViewHeldTool } from '../src/close-view-sweep-gear.ts';
import { decodeCloseViewHero, createHeroPoseState, createHeroFrame, sampleCloseViewHero, CLOUD_DANCE_POSE } from '../src/close-view-hero.ts';
import { MESH_FLOATS } from '../src/close-view-mesh.ts';

const DT = .02, D = CLOUD_VIEW.dance, S = CLOUDFRONT.split, AWAKE = { resonance: 'wildfire', version: 1 };
function stub(awake = false) {
  const save: any = { level: 15, equipment: { secondary: { ...cloudItem({ level: 15 }), ...(awake ? { awakened: { ...AWAKE } } : {}) } }, lastAim: { x: 1, y: 0 } };
  const g: any = { save, player: { x: 10, y: 10, hp: 100 }, presentation: {}, lock: null, enemies: [{ id: 'foe-0', x: 13, y: 10, hp: 1e6, maxHp: 1e6, bodyRadius: .38 }],
    orreryWhere: () => 'dungeon:test', cloudPower: () => 10, toolCooldownScale: () => 1, reachLock() { return this.lock; }, artOpen: () => true,
    cloudBlow(e: any, amount: number) { e.hp -= amount; return amount; }, cloudKnock() { return true; } };
  return { g, clock: { t: 1000 } };
}
const tick = (g: any, clock: any, s: number) => { for (let i = 0, n = Math.round(s / DT); i < n; i++) { tickCloudfront(g, DT, clock.t); clock.t += DT * 1000; } };
const pose = (g: any, still = false) => sampleCloudDance(g, { key: '', weight: 0 }, still);

test('the dance: one frozen table; split, split, pop strike up-left, up-right, straight up; then the cycle starts over', () => {
  assert.ok([D, D.poses, D.still, CLOUD_DANCE_POSE, CLOUD_DANCE_POSE.nw, CLOUD_DANCE_POSE.clips, CLOUD_REMOTE_FORM].every(Object.isFrozen));
  assert.ok(D.hold >= .3 && D.hold <= .6, 'held about half a second'); assert.ok(D.rise > 0 && D.fall > 0 && D.still.hold > 0 && D.still.hold <= D.hold);
  const { g, clock } = stub(); tick(g, clock, .1); assert.equal(pose(g).key, '', 'no pose before a press');
  const seen: string[] = [];
  for (let i = 0; i < 6; i++) { tick(g, clock, S.cooldown + .05); const did = cloudPress(g, clock.t, { x: 1, y: 0 }); tick(g, clock, D.rise + D.hold / 2); const p = pose(g); assert.equal(p.weight, 1, `held (${did})`); seen.push(`${did}:${p.key}`); }
  assert.deepEqual(seen, ['split:nw', 'split:ne', 'pop:up', 'split:nw', 'split:ne', 'pop:up']);
});

test('a refused press strikes no pose; the wave alone strikes none; a new press restarts the pose', () => {
  const { g, clock } = stub(true); tick(g, clock, .1);
  assert.equal(cloudPress(g, clock.t, { x: 1, y: 0 }), 'split+wave'); assert.equal(g.cloudfront.dance.key, 'nw');
  tick(g, clock, D.rise + D.hold + D.fall + .05); assert.equal(pose(g).weight, 0, 'eased back'); assert.equal(g.cloudfront.dance.key, '');
  assert.equal(cloudPress(g, clock.t, { x: 1, y: 0 }), '', 'on cooldown: nothing'); assert.equal(g.cloudfront.dance.key, '', 'no pose');
  tick(g, clock, CLOUDFRONT.wave.cooldown - (D.rise + D.hold + D.fall + .05) + .05); g.cloudfront.readyAt = clock.t + 1e5;
  assert.equal(cloudPress(g, clock.t, { x: 1, y: 0 }), 'wave'); assert.equal(g.cloudfront.dance.key, '', 'the wave alone: no pose');
  g.cloudfront.readyAt = 0; assert.equal(cloudPress(g, clock.t, { x: 1, y: 0 }), 'split'); tick(g, clock, D.rise + D.hold * .9); assert.equal(pose(g).key, 'ne');
  tick(g, clock, S.popAfter); g.cloudfront.readyAt = 0; assert.equal(cloudPress(g, clock.t, { x: 1, y: 0 }), 'pop'); assert.equal(g.cloudfront.dance.age, 0, 'restarted'); tick(g, clock, D.rise + .02); assert.equal(pose(g).key, 'up');
});

test('the ease: in over `rise`, held, out over `fall`, smooth and bounded; reduced motion holds the shorter hold with no ease', () => {
  const { g, clock } = stub(); tick(g, clock, .1); cloudPress(g, clock.t, { x: 1, y: 0 });
  let last = 0, rising = true; const ws: number[] = [];
  for (let t = 0; t < D.rise + D.hold + D.fall + .2; t += DT) { const w = pose(g).weight; ws.push(w); assert.ok(w >= 0 && w <= 1 && Number.isFinite(w)); if (t < D.rise - DT) assert.ok(w >= last - 1e-9, 'rising'); last = w; tick(g, clock, DT); void rising; }
  assert.ok(ws.some((w) => w > 0 && w < 1), 'eased'); assert.equal(ws.at(-1), 0, 'back to the carry');
  const r = stub(); tick(r.g, r.clock, .1); cloudPress(r.g, r.clock.t, { x: 1, y: 0 }); const rs: number[] = [];
  for (let t = 0; t < D.still.hold + .2; t += DT) { rs.push(pose(r.g, true).weight); tick(r.g, r.clock, DT); }
  assert.ok(rs.every((w) => w === 0 || w === 1), 'reduced motion: no ease'); assert.ok(rs.filter((w) => w === 1).length * DT <= D.still.hold + DT, 'the shorter hold');
});

test('never saved: the runtime record has no pose, and a resume (or a new area, or putting it away) starts with none', () => {
  const { g, clock } = stub(); tick(g, clock, .1); cloudPress(g, clock.t, { x: 1, y: 0 }); tick(g, clock, .05);
  const r = savedCloudfront(g, clock.t); assert.equal(JSON.stringify(r).includes('dance'), false);
  const b = stub(); restoreCloudfront(b.g, JSON.parse(JSON.stringify(r)), clock.t); assert.equal(pose(b.g).weight, 0);
  g.orreryWhere = () => 'dungeon:elsewhere'; tick(g, clock, DT); assert.equal(pose(g).weight, 0, 'a new area');
  const c = stub(); tick(c.g, c.clock, .1); cloudPress(c.g, c.clock.t, { x: 1, y: 0 }); c.g.save.equipment.secondary = null; assert.equal(pose(c.g).weight, 0, 'put away'); tick(c.g, c.clock, DT); assert.equal(c.g.cloudfront.dance.key, '');
});

test('bounded: every press with the cooldown wiped each frame for 60 s: a valid pose, finite, nothing grows', () => {
  const { g, clock } = stub(true); tick(g, clock, .1); const keys = Object.keys(g.cloudfront).length;
  for (let i = 0; i < 3000; i++) { g.cloudfront.readyAt = 0; g.cloudfront.popAt = 0; g.cloudfront.waveAt = 0; cloudPress(g, clock.t, { x: 1, y: 0 }); tick(g, clock, DT);
    const p = pose(g), q = pose(g, true); assert.ok(['nw', 'ne', 'up', ''].includes(p.key) && Number.isFinite(p.weight) && Number.isFinite(q.weight) && Number.isFinite(g.cloudfront.dance.age)); }
  assert.equal(Object.keys(g.cloudfront).length, keys); assert.deepEqual(Object.keys(g.cloudfront.dance).sort(), ['age', 'key']);
});

// ---------------------------------------------------------------- Close View: the hero's pose
const meta = JSON.parse(fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url), 'utf8'));
const raw = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
const asset = decodeCloseViewHero(meta, raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
const HEIGHT = 1.3776;
// Facing yaw 0: world +X forward, +Y the displayed right, +Z up. leftSocket is her right hand, rightSocket her left.
function hero(extra: any = {}) {
  const state = createHeroPoseState(asset), frame = createHeroFrame(asset);
  assert.ok(sampleCloseViewHero(asset, state, { nowMs: 1000, reducedMotion: false, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: 0, height: HEIGHT, speed: 0, gaitPhase: 0, heldProfile: 'melee', handProfile: 'melee', heldTool: 'cloudfront', ...extra }, frame));
  const R = frame.leftSocket, L = frame.rightSocket; return { state, frame, right: [R[12], R[13], R[14]], left: [L[12], L[13], L[14]] };
}
const dance = (key: string, weight = 1) => ({ cloudDance: { key, weight } });

test('Close View: up-left, up-right and straight up, both arms together; eased by the weight; yields to a flinch, a dodge, a knockdown and defeat', () => {
  const rest = hero(), nw = hero(dance('nw')), ne = hero(dance('ne')), up = hero(dance('up'));
  const head = rest.frame.positionsNormals ? Math.max(rest.left[2], rest.right[2]) : 0;
  for (const [name, h] of [['nw', nw], ['ne', ne], ['up', up]] as const) { assert.ok(h.left[2] > head + .3 && h.right[2] > head + .2, `${name}: both hands raised`); assert.equal(h.state.clip, CLOUD_DANCE_POSE.clips[name]); assert.ok(Array.from(h.frame.positionsNormals).every(Number.isFinite)); }
  assert.ok(nw.left[1] < rest.left[1] - .1 && nw.right[1] < 0, 'nw: both hands to her left (the right one across her chest)');
  assert.ok(ne.right[1] > rest.right[1] + .1 && ne.left[1] > 0, 'ne: both hands to her right (the left one across her chest)');
  assert.ok(nw.right[0] > nw.left[0], 'the crossing arm passes in front of her'); assert.ok(ne.left[0] > ne.right[0]);
  assert.ok(Math.abs(up.left[1] - rest.left[1]) < .15 && Math.abs(up.right[1] - rest.right[1]) < .15 && up.left[2] > nw.left[2] - .02, 'up: both straight over her head');
  const half = hero(dance('nw', .5)); assert.ok(half.left[2] > rest.left[2] + .05 && half.left[2] < nw.left[2] - .05, 'eased by the weight');
  for (const action of [{ kind: 'dodge', phase: .5, durationMs: 400 }, { kind: 'hit', profile: 'hurt', phase: .3 }, { kind: 'hit', profile: 'knockdown', phase: .3 }, { kind: 'death', phase: .5 }]) {
    const a = hero({ ...dance('up'), action }), b = hero({ action }); assert.ok(Math.hypot(a.left[0] - b.left[0], a.left[1] - b.left[1], a.left[2] - b.left[2]) < 1e-6, `yields to ${action.kind} ${(action as any).profile || ''}`); }
  const still = hero({ ...dance('up'), reducedMotion: true }); assert.ok(still.left[2] > head + .3, 'reduced motion: the same pose');
  assert.match(fs.readFileSync('src/close-view.ts', 'utf8'), /input\.cloudDance=who===player\?sampleCloudDance\(g,/, 'close-view.ts feeds it');
});

test('Close View: the remote is a black bar with four blue jewels near its far end, one on each long face, held in the right hand within budget', () => {
  assert.equal(closeViewHeldToolKind({ equipment: { secondary: cloudItem({ level: 3 }) } }), 'cloudfront', 'held in the right hand whenever equipped (the generic emitter not drawn)');
  assert.equal(CLOUD_REMOTE_TRIANGLES, HELD_TOOL_TRIANGLES.cloudfront); assert.ok(CLOUD_REMOTE_TRIANGLES <= 60, `low poly (${CLOUD_REMOTE_TRIANGLES})`);
  const F = CLOUD_REMOTE_FORM, blue = (p: any) => Math.abs(p.mesh[6] - (F.colors.jewel >> 16) / 255) < 1e-6 && Math.abs(p.mesh[8] - (F.colors.jewel & 255) / 255) < 1e-6;
  const jewels = HERO_CLOUD_REMOTE.filter(blue), body = HERO_CLOUD_REMOTE.filter((p: any) => !blue(p)); assert.equal(jewels.length, 4); assert.equal(body.length, 1);
  const len = F.z[1] - F.z[0]; assert.ok(len > 3 * 2 * F.half[1] && F.half[0] < F.half[1], 'remote-shaped: long, flat, narrow');
  const faces = new Set<string>();
  for (const j of jewels) { let zMax = -9, x = 0, y = 0, n = 0; for (let i = 0; i < j.mesh.length; i += MESH_FLOATS) { zMax = Math.max(zMax, j.mesh[i + 2] + j.pz); x += j.mesh[i] + j.px; y += j.mesh[i + 1]; n++; } x /= n; y /= n;
    assert.ok(zMax < F.z[1] && zMax > F.z[1] - len / 3, 'near the far end, never on the end face');
    faces.add(Math.abs(x - .17) > Math.abs(y + .25) ? (x > .17 ? '+x' : '-x') : (y > -.25 ? '+y' : '-y')); }
  assert.deepEqual([...faces].sort(), ['+x', '+y', '-x', '-y'], 'one on each long face');
  const out = new Float32Array(2000 * 10), m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 3, 4, 1, 1], end = writeCloseViewHeldTool(out, 0, { offhand: 'cloudfront', offhandSocket: m, alpha: 1 });
  assert.equal(end, CLOUD_REMOTE_TRIANGLES * 3 * 10); for (let i = 0; i < end; i++) assert.ok(Number.isFinite(out[i]));
});

test('Standard View draws the dance too now (Tim, 2026-12-11: the weight pass; r1152 kept it Close View only): her arms and the remote, from the same sampler', () => {
  const r = fs.readFileSync('src/renderer.ts', 'utf8'), v = fs.readFileSync('src/cloudfront-view.ts', 'utf8');
  assert.match(r, /cloudDanceStdBody\(g, stdQuiet, p\.facing\)/, 'renderer.ts asks for her body\'s share'); assert.match(r, /drawCloudDanceStd\(ctx,/, 'and draws the arms');
  assert.match(v, /sampleCloudDance\(game, STD_DANCE, still\)/, 'the same sampler as Close View (its beats, reduced motion)');
});

test('Attack never touches the Cloudfront: game.ts refuses Attack\'s press before cloudPress', () => {
  const src = fs.readFileSync('src/game.ts', 'utf8'); assert.match(src, /if \(this\.cloudOn\(\)\) \{ if \(this\._attackFiring\) return false;/);
  assert.equal(/cloudPress\([^)]*_attackFiring/.test(src), false);
});
