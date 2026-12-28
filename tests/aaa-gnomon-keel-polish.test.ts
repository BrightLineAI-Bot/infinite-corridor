// The final presentation pass on the Gnomon and the Lodestar Keel (2026-12-28, Tim: "that triple-A game feel"). Drawing only:
// the Gnomon's dial is kept off raised ground in the Standard View, its master's hand comes down within Close View's sky, the Hourward's
// melting clocks are drawn large and its blight laid over the country's ground; the Keel fades in Close View only while it stands between
// the camera and her, and the Undercroft's stage stands clear of the touch controls in a portrait view.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast } from './pachy-harness.ts';
import { drawGnomonGround, GNOMON_DIAL_MASK } from '../src/gnomon-render.ts';
import { sampleGnomon, createGnomonTrack, GNOMON_CV, GNOMON_SKELETON } from '../src/close-view-beast-gnomon.ts';
import { createGnomonPose, gnomonPose } from '../src/gnomon-rig.ts';
import { GNOMON } from '../src/gnomon.ts';
import { sampleKeel, createKeelTrack, KEEL_CV } from '../src/close-view-beast-keel.ts';
import { keelPoseDefaults } from '../src/lodestar-keel-moves.ts';
import { drawKeelInside, KEEL_INSIDE_VIEW } from '../src/lodestar-keel-render.ts';
import { MELT_CLOCK_VIEW, BLIGHT_VIEW } from '../src/landscape-render.ts';

const noop = () => {};
// a 2D context that records what is asked of it
function recorder() { const calls: any[] = []; const o: any = { globalAlpha: 1, calls };
  return new Proxy(o, { get: (t, k) => (k in t ? t[k] : (...a) => { calls.push([k, ...a]); }), set: (t, k, v) => { t[k] = v; return true; } }); }
class FakePath { rects: number[][] = []; rect(x, y, w, h) { this.rects.push([x, y, w, h]); } }

test('the dial is kept off raised ground and walls in the Standard View, and drawn whole in Close View\'s floor', () => {
  const w: any = arena({ size: 32, player: { x: 16, y: 20 } }); w.width = 32; const e: any = beast(w, 'gnomon', { id: 'G', x: 15, y: 13, hp: 1e6 });
  e.gnoSunA = -2.2; e.gnoLeanA = -2.3; const tiles = Array.from({ length: 32 * 32 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'sand' }));
  const raised = new Set([`10,13`, `10,14`, `22,9`]); tiles[5 * 32 + 15].blocked = true; // a wall at (15, 5), inside the kerb's reach
  const map = { width: 32, tiles }, lift = (x, y) => (raised.has(`${x},${y}`) ? .68 : 0), s = 40;
  const prev = (globalThis as any).Path2D; (globalThis as any).Path2D = FakePath;
  try {
    const ctx = recorder(); drawGnomonGround(ctx, e, s, 1000, { map, lift, size: 32 });
    const clip = ctx.calls.find((c) => c[0] === 'clip'); assert.ok(clip, 'clipped'); assert.equal(clip[2], 'evenodd'); const P: FakePath = clip[1];
    const has = (x, y) => P.rects.some(([rx, ry, rw, rh]) => rx === x * s && ry <= y * s && ry + rh >= (y + 1) * s);
    assert.ok(has(10, 13) && has(10, 14) && has(22, 9) && has(15, 5), 'every raised tile and the wall is cut out');
    assert.ok(!has(12, 13) && !has(16, 13), 'open ground is not');
    const col10 = P.rects.filter(([rx]) => rx === 10 * s); assert.equal(col10.length, 1, 'a column\'s spans are merged'); assert.ok(col10[0][1] <= (13 - .68) * s + 1e-6, 'its raised face included');
    const again = recorder(); drawGnomonGround(again, e, s, 1100, { map, lift, size: 32 }); assert.equal(again.calls.find((c) => c[0] === 'clip')[1], P, 'the mask is cached, not rebuilt each frame');
    const cap = recorder(); drawGnomonGround(cap, e, s, 1000, { map, lift, size: 32, capture: true }); assert.ok(!cap.calls.some((c) => c[0] === 'clip'), 'Close View\'s floor: no cut');
    const flat = recorder(); drawGnomonGround(flat, e, s, 1000, { map: { width: 32, tiles: tiles.map((t) => ({ ...t, blocked: false })) }, lift: () => 0, size: 32 }); assert.ok(!flat.calls.some((c) => c[0] === 'clip'), 'nothing raised: no cut');
    const none = recorder(); drawGnomonGround(none, e, s, 1000, { size: 32 }); assert.ok(!none.calls.some((c) => c[0] === 'clip'), 'no map given: drawn as before');
  } finally { (globalThis as any).Path2D = prev; }
  assert.ok(Object.isFrozen(GNOMON_DIAL_MASK) && GNOMON_DIAL_MASK.step > 0);
});

test('Close View: the master\'s hand comes down within its sky, swung in over the blade, and lands where the Standard View\'s does', () => {
  const H = GNOMON_CV.hand; assert.ok(H.alt < GNOMON.hand.alt && H.swoop > 0 && H.swoop < 1);
  const e: any = { kind: 'gnomon', x: 15, y: 13, hp: 1, maxHp: 1, gnoSunA: -2.2, gnoLeanA: -2.3, gnoHandX: 19, gnoHandY: 15, gnoHandUp: 0 };
  const hand = GNOMON_SKELETON.index.hand, env = { now: 1000, x: 15.5, y: 13.5, z: 0, scale: 1, tier: 'full', reduce: true };
  const at = (k) => { e.gnoHandK = k; const tr = createGnomonTrack(); sampleGnomon(tr, e, env); const P: any = tr.pose, b = GNOMON_SKELETON.bind; return [P.off[hand * 3] + b[hand * 3], P.off[hand * 3 + 1] + b[hand * 3 + 1], P.off[hand * 3 + 2] + b[hand * 3 + 2]]; };
  const W = createGnomonPose(); e.gnoHandK = .3; gnomonPose(e, 0, W); const high = at(.3); assert.ok(high[2] < W.hand.z - 1, 'lower than the Standard View\'s fall');
  assert.ok(high[2] <= .7 + H.alt + 1e-6, 'within this camera\'s sky');
  const fx = W.hand.x - .5, ox = high[0] - env.x; assert.ok(Math.abs(ox) < Math.abs(fx - 15), 'swung in toward the blade on the way down');
  e.gnoHandK = 1; gnomonPose(e, 0, W); const down = at(1); assert.ok(Math.abs(down[0] - (env.x + W.hand.x - 15.5)) < 1e-4 && Math.abs(down[2] - W.hand.z) < 1e-4, 'landed: where both views put it');
});

test('Close View: the Keel fades only while it stands between the camera and her', () => {
  const F = KEEL_CV.fade; assert.ok(F.between < F.over && F.over < 1);
  const e: any = { kind: 'lodestarKeel', x: 15, y: 12, hp: 1, maxHp: 1, ...keelPoseDefaults() };
  const alpha = (target) => { const tr = createKeelTrack(); return sampleKeel(tr, e, { now: 1000, x: e.x + .5, y: e.y + .5, z: 0, scale: 1, tier: 'full', reduce: true, target }).alpha; };
  // she stands at (15, 15); the camera behind her to the south
  assert.ok(Math.abs(alpha({ x: 15, y: 15, camX: 15.5, camY: 19 }) - 1) < 1e-6, 'beyond her and clear of her: solid');
  assert.ok(Math.abs(alpha({ x: 15, y: 9, camX: 15.5, camY: 19 }) - F.between) < 1e-6, 'right over the sight line between them: faded to `between`');
  e.y = 14.1; assert.ok(alpha({ x: 15, y: 15, camX: 15.5, camY: 19 }) > F.over - 1e-6, 'right over her, beyond: no fainter than `over`');
  e.y = 12; assert.ok(Math.abs(alpha({ x: 15, y: 13.5 }) - (F.over + (1 - F.over) * Math.min(1, Math.max(0, (1.5 - F.near) / (F.far - F.near))))) < 1e-6, 'no camera known: by distance, as before');
});

test('the Undercroft stands clear of the touch controls in a portrait view', () => {
  const e: any = { kind: 'lodestarKeel', keelInside: 1, keelSlashN: 0, keelSlashT: 9, keelRun: { insideT: .5 } }, g: any = { enemies: [e], presentation: { reduceMotion: true } };
  const floorAt = (w, h) => { const ctx = recorder(); assert.ok(drawKeelInside(ctx, g, w, h, 0)); const fr = ctx.calls.filter((c) => c[0] === 'fillRect' && c[1] === 0 && c[3] === w && c[2] > 0); return fr[fr.length - 1][2] / h; };
  assert.ok(Math.abs(floorAt(390, 844) - KEEL_INSIDE_VIEW.tallFloor) < 1e-6, 'portrait: raised');
  assert.ok(Math.abs(floorAt(1280, 720) - KEEL_INSIDE_VIEW.floor) < 1e-6, 'landscape: as before');
});

test('the Hourward\'s clocks and blight: their view numbers are data', () => {
  assert.ok(Object.isFrozen(MELT_CLOCK_VIEW) && MELT_CLOCK_VIEW.scale > 1 && MELT_CLOCK_VIEW.scale < 2.2);
  assert.ok(Object.isFrozen(BLIGHT_VIEW) && BLIGHT_VIEW.edge + 4 * BLIGHT_VIEW.per <= 1 && BLIGHT_VIEW.reach >= 1);
  void noop;
});
