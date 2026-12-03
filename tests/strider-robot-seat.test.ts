// The robot's seated capsule on the Strider Rig (Tim, 2026-12-02: "it looks tall next to the small rig"), in both views, and the
// health clamp that is not damage (a ceiling clamp once read as a blow and the rig's plating soaked it).
import test from 'node:test';
import assert from 'node:assert/strict';
import { STRIDER_RIG, drawStriderDomeStd, striderStdSaddleY } from '../src/strider-rig.ts';
import { modelTriangleCount, writeCloseViewModel, MODEL_FLOATS } from '../src/close-view-models.ts';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';

const V = STRIDER_RIG.view;
function recorder() {
  const pts: { x: number, y: number, fill: string }[] = []; let fill = '';
  const ctx: any = new Proxy({}, { get: (_t, k) => k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'fillStyle' ? fill : typeof k === 'string' && /^(strokeStyle|lineWidth|globalAlpha|lineCap|lineJoin)$/.test(k) ? undefined
    : (...a: number[]) => { if (k === 'moveTo' || k === 'lineTo') pts.push({ x: a[0], y: a[1], fill }); if (k === 'arc') { pts.push({ x: a[0], y: a[1] - a[2], fill }); pts.push({ x: a[0], y: a[1] + a[2], fill }); } if (k === 'ellipse') { pts.push({ x: a[0], y: a[1] - a[3], fill }); pts.push({ x: a[0], y: a[1] + a[3], fill }); } }, set: (_t, k, v) => { if (k === 'fillStyle') fill = String(v); return true; } });
  return { ctx, pts };
}

test('Standard View: the robot rides the rig as a short seated capsule, its base in the hub and its top well below its standing height', () => {
  const foot = 200, s0 = 64, saddle = striderStdSaddleY({ save: { striderRig: { riding: true } }, player: {}, presentation: {} }, foot, s0, 0);
  assert.ok(V.seated.domeH > 0 && V.seated.domeH <= .55, 'the seated hull height lives in the table and is short');
  for (const facing of ['right', 'down', 'left', 'up']) {
    const r = recorder(); drawStriderDomeStd(r.ctx, 100, foot, s0, facing, 0, true, { phase: 0, pace: 0, bob: 0 }, null);
    const top = Math.min(...r.pts.map((p) => p.y)), low = Math.max(...r.pts.map((p) => p.y));
    assert.ok(low >= saddle, `${facing}: its base ${low.toFixed(1)} at or below the saddle ${saddle.toFixed(1)}`);
    assert.ok(saddle - top <= s0 * .58, `${facing}: it stands ${((saddle - top) / s0).toFixed(2)} tiles over the saddle (its standing hull was .78)`);
    assert.ok(saddle - top >= s0 * .35, `${facing}: still a capsule, not a stub`);
    // its lit eye inside the hull, above the band
    if (facing !== 'up') { const eye = r.pts.filter((p) => p.fill.startsWith('rgba(243,246,248')); assert.ok(eye.length && eye.every((p) => p.y > top && p.y < low), 'the eye on its face'); }
  }
});

test('Close View: the robot\'s rig capsule (striderDome) is short and seated, its base on the saddle, within the triangle budget', () => {
  const out = new Float32Array(256 * 3 * MODEL_FLOATS * 2), n = writeCloseViewModel(out, 0, { kind: 'striderDome', x: 0, y: 0, z: 0, yaw: 0, phase: 0, pace: 0, pose: 'idle', amount: 0, alpha: 1, scale: 1 });
  let lo = Infinity, hi = -Infinity; for (let o = 0; o < n; o += MODEL_FLOATS) { lo = Math.min(lo, out[o + 2]); hi = Math.max(hi, out[o + 2]); }
  assert.ok(n > 0, 'drawn'); assert.ok(lo >= -.01 && lo < .08, `its base ${lo.toFixed(3)} on the saddle`);
  assert.ok(hi <= .62, `it stands ${hi.toFixed(3)} tiles over the saddle (its old hull stood .84)`); assert.ok(hi >= .45, 'still a capsule');
  assert.ok(modelTriangleCount('striderDome') <= 256, `${modelTriangleCount('striderDome')} triangles`);
});

// The health clamp: health above its ceiling (maximum health less rot) comes down to it, and that is not damage.
function riding(hp: number, rot = 0) {
  const s: any = freshSave(); s.seed = 'CLAMP'; s.consumables.striderRig = 1;
  const g: any = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: {}, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false, elev: 0 })) };
  g.area = 'dungeon'; g.enemies = []; Object.assign(g.player, { x: 10, y: 10 });
  assert.ok(g.useConsumable(STRIDER_RIG.item, 1000), g.message); g.player.hp = hp; s.rot = rot;
  return g;
}
const input = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
test('a clamp of health down to its maximum is not damage: the rig\'s plating does not soak it and the rig is not broken', () => {
  const g = riding(999), s = g.save, plate = s.striderRig.plate;
  g.update(1 / 60, input, 1100);
  assert.equal(g.player.hp, s.maxHp, 'clamped to the maximum');
  assert.equal(s.striderRig.riding, true, 'still riding'); assert.equal(s.striderRig.broken, false, 'not broken');
  assert.equal(s.striderRig.plate, plate, 'the plating untouched');
});
test('rot lowering the ceiling under full health is not damage either', () => {
  const g = riding(0, 10), s = g.save; g.player.hp = s.maxHp; const plate = s.striderRig.plate;
  g.update(1 / 60, input, 1100);
  assert.equal(g.player.hp, s.maxHp - 10, 'down to the ceiling'); assert.equal(s.striderRig.plate, plate, 'no plating spent on the rot');
  assert.equal(s.striderRig.riding, true, 'still riding');
});
test('a real blow on a frame is still damage: the plating soaks its share and she keeps the rest', () => {
  const g = riding(20), plate = g.save.striderRig.plate, hit = 8; let once = true;
  const walked = g.markWalked; g.markWalked = function (this: any, ...a: any[]) { if (once) { once = false; this.player.hp -= hit; } return walked.apply(this, a); }; // a blow early in the frame
  g.update(1 / 60, input, 1100);
  assert.ok(g.save.striderRig.plate < plate, 'the plating soaked part of the blow');
  assert.ok(g.player.hp < 20 && g.player.hp > 20 - hit, `she kept part of it (${g.player.hp})`);
});
