// The Bender's Gourd's item icon and its Close View model (Tim, 2026-12-08, after r1200). The icon: the gourd upright with 溺れ神
// and 通路 in their frames in the hand-authored strokes (no fillText), in the Pack (main.ts gearIcon) and Sela's forge row. Close
// View: the gourd slung on her back (benders-gourd-view.ts GOURD_MODELS), spout above her left shoulder, the big lobe at her right
// hip, her right shoulder clear, the writing framed on the lobes' backs; within the triangle budget; nothing in her hands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GOURD_LOOK, GOURD_MODELS, GOURD_CLOSE_KINDS, drawGourdIcon } from '../src/benders-gourd-view.ts';
import { modelSupported, modelTriangleCount, writeCloseViewModel, MODEL_FLOATS } from '../src/close-view-models.ts';
import { PRIMARY_CARRY_MODEL } from '../src/items.ts';

const C = GOURD_LOOK.colors;
// A canvas stub: counts fillText, stroke rects by colour, path points (through translate/rotate, so they land on the canvas), NaN.
function recorder() {
  const st: any = { strokeStyle: '', fillStyle: '', lineWidth: 1, globalAlpha: 1, lineCap: '', lineJoin: '', lineDashOffset: 0 }, out = { fillText: 0, rects: [] as any[], pts: [] as number[][], bad: 0 };
  let m = [1, 0, 0, 1, 0, 0]; const stack: number[][] = [];
  const map = (x: number, y: number) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const num = (a: any[]) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) out.bad++; };
  const ctx: any = new Proxy(st, { get: (t, k) => {
    if (k in t) return t[k];
    if (k === 'save') return () => stack.push(m.slice());
    if (k === 'restore') return () => { m = stack.pop() || [1, 0, 0, 1, 0, 0]; };
    if (k === 'translate') return (x: number, y: number) => { num([x, y]); m = [m[0], m[1], m[2], m[3], m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; };
    if (k === 'rotate') return (a: number) => { num([a]); const c = Math.cos(a), s = Math.sin(a); m = [m[0] * c + m[2] * s, m[1] * c + m[3] * s, m[2] * c - m[0] * s, m[3] * c - m[1] * s, m[4], m[5]]; };
    if (k === 'scale') return (x: number, y: number) => { m = [m[0] * x, m[1] * x, m[2] * y, m[3] * y, m[4], m[5]]; };
    if (k === 'fillText' || k === 'strokeText') return () => { out.fillText++; };
    if (k === 'moveTo' || k === 'lineTo') return (x: number, y: number) => { num([x, y]); out.pts.push(map(x, y)); };
    if (k === 'strokeRect') return (...a: number[]) => { num(a); out.rects.push({ color: t.strokeStyle, a }); };
    return (...a: any[]) => num(a);
  }, set: (t, k, v) => { if (typeof v === 'number' && !Number.isFinite(v)) out.bad++; t[k] = v; return true; } });
  return { ctx, out };
}

test('the icon: the gourd upright in its box, both writing groups framed and in full strokes, no fillText', () => {
  for (const [size, label] of [[70, 'Pack (72 units on a 144 px canvas)'], [GOURD_LOOK.icon.forgePx * .94, 'forge row']] as const) {
    const { ctx, out } = recorder(); if (label.startsWith('Pack')) ctx.scale(GOURD_LOOK.icon.scale, GOURD_LOOK.icon.scale);
    drawGourdIcon(ctx, 0, 0, size);
    assert.equal(out.bad, 0, `${label}: no NaN`); assert.equal(out.fillText, 0, `${label}: no text drawn as a font`);
    assert.equal(out.rects.filter((r) => r.color === C.mark).length, GOURD_LOOK.writing.length, `${label}: one yellow frame per writing group`);
    const k = label.startsWith('Pack') ? GOURD_LOOK.icon.scale : 1, half = size / 2 * k + 1;
    for (const [x, y] of out.pts) assert.ok(Math.abs(x) <= half && Math.abs(y) <= half, `${label}: (${x.toFixed(1)}, ${y.toFixed(1)}) inside the box`);
    // the full strokes, not the sprite's three marks: 溺 alone is drawn with more points than three marks per character
    assert.ok(out.pts.length > 200, `${label}: ${out.pts.length} points of brush strokes`);
  }
});

test('the icon is used in the Pack and Sela\'s forge row (main.ts), drawn on a finer canvas', () => {
  const main = readFileSync('src/main.ts', 'utf8');
  assert.match(main, /name\.includes\("Gourd"\)\?"gourd"/, 'itemIconDescriptor: the gourd family');
  assert.match(main, /q\.family==="gourd"\?GOURD_LOOK\.icon\.scale:1;c\.width=c\.height=72\*hi/, 'gearIcon: a canvas scale x the 72 units');
  assert.match(main, /else if\(q\.family==="gourd"\)\{x\.shadowBlur=0;drawGourdIcon\(x,0,0,70\);\}/);
  const forge = main.split('\n').find((l) => l.includes('if(gourdRecipeOpen(save))')) || '';
  assert.match(forge, /drawGourdIcon\(g,px\/2,px\/2,px\*\.94\)/, 'the forge row draws it'); assert.match(forge, /GOURD_LOOK\.icon\.forgePx/);
  assert.ok(!/fillText/.test(forge), 'no fillText in the forge row');
  assert.ok(GOURD_LOOK.icon.forgePx >= 96, 'the forge icon is large enough to read');
});

test('Close View: both parts are models within one actor slot each, the pair within the back-gear budget (512, as the Sentinel Rig), finite at every yaw', () => {
  assert.deepEqual([...GOURD_CLOSE_KINDS], ['gourdSlung', 'gourdScript']);
  let total = 0;
  for (const kind of GOURD_CLOSE_KINDS) {
    assert.ok(modelSupported(kind), kind); const n = modelTriangleCount(kind); total += n; assert.ok(n > 0 && n <= 256, `${kind}: ${n} triangles`);
    const out = new Float32Array(256 * 3 * MODEL_FLOATS);
    for (let i = 0; i < 60; i++) { const w = writeCloseViewModel(out, 0, { kind, x: 3 + i * .01, y: 4, z: .2, yaw: i * .37 - 6, phase: i * .1, pace: i % 2, pose: 'idle', amount: 0, alpha: 1, reduceMotion: i % 3 === 0 });
      assert.equal(w, n * 3 * MODEL_FLOATS, kind); for (let j = 0; j < w; j++) assert.ok(Number.isFinite(out[j]), `${kind} float ${j}`); }
  }
  const rig = ['sentinelHarness', 'sentinelArmL2', 'sentinelArmR2', 'sentinelCannon'].reduce((n, k) => n + modelTriangleCount(k), 0);
  assert.ok(total <= 512, `the gourd ${total} triangles (the Sentinel Rig's whole rig: ${rig}, held to 512)`);
});

test('Close View: slung diagonally (spout above her left shoulder, big lobe at her right hip), right shoulder clear, framed writing on its back', () => {
  const V = GOURD_LOOK.close, pts: number[][] = [];
  for (const p of GOURD_MODELS.gourdSlung) for (let i = 0; i < p.mesh.length; i += 9) pts.push([p.mesh[i] + p.px, p.mesh[i + 1], p.mesh[i + 2] + p.pz]);
  const top = pts.reduce((a, b) => (b[2] > a[2] ? b : a));
  assert.ok(top[1] < -.1 && top[2] > 1.45, `the spout's top over her left shoulder (her left is -Y): ${top.map((v) => v.toFixed(2))}`);
  assert.ok(V.lower[1] > .05 && V.lower[2] < 1 && V.lower[3] > V.upper[3], 'the larger lobe low on her right');
  assert.ok(!pts.some(([x, y, z]) => x < -.12 && y > .1 && z > 1.05 && z < 1.35), 'nothing behind her right shoulder');
  assert.ok(V.lower[0] + V.lower[3] <= -.14, 'the lobe sits behind her back (the body reaches x -0.14)');
  // the writing: yellow, laid outside the lobes' backs (never inside them), framed
  const [script] = GOURD_MODELS.gourdScript; assert.equal(GOURD_MODELS.gourdScript.length, 1);
  const col = [script.mesh[6], script.mesh[7], script.mesh[8]].map((v) => Math.round(v * 255)), mark = parseInt(C.mark.slice(1), 16);
  assert.deepEqual(col, [mark >> 16, (mark >> 8) & 255, mark & 255], 'the writing in the mark yellow');
  for (let i = 0; i < script.mesh.length; i += 9) { const x = script.mesh[i], y = script.mesh[i + 1], z = script.mesh[i + 2];
    const inside = [V.lower, V.upper].some((q) => ((x - q[0]) / q[3]) ** 2 + ((y - q[1]) / q[4]) ** 2 + ((z - q[2]) / q[5]) ** 2 < 1);
    assert.ok(!inside && x < -.3, `writing vertex (${x.toFixed(3)}, ${y.toFixed(3)}, ${z.toFixed(3)}) on a lobe's back`);
    assert.ok(script.mesh[i + 3] < 0, 'wound to face out of her back'); }
});

test('Close View: written on her body like the Sentinel Rig, never on the robot or the suit; nothing held in her hands', () => {
  const cv = readFileSync('src/close-view.ts', 'utf8');
  assert.match(cv, /!form && isBendersGourd\(g\.save\?\.equipment\?\.primary\) \? state\.tracks\.get\(player\) : null/);
  assert.match(cv, /for \(const kind of GOURD_CLOSE_KINDS\) \{ k\.kind = kind;/);
  assert.equal(PRIMARY_CARRY_MODEL['benders-gourd'], 'ascetic', 'her hands stay empty: the water does the work, as the Headdress and the Atlas Stone');
});
