// The Bender's Gourd's item icon and its Close View model (Tim, 2026-12-08, after r1200). The icon: the gourd upright with 溺れ神
// and 通路 in their frames in the hand-authored strokes (no fillText), in the Pack (main.ts gearIcon) and Sela's forge row. Close
// View (redone after r1202): one lathe on one axis (two round lobes, the sash in the waist), the fittings, the ropes and sling,
// the writing painted on each lobe; slung with the spout above her left shoulder, her right shoulder clear; within its own
// reserved budget; nothing in her hands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GOURD_LOOK, GOURD_MODELS, GOURD_CLOSE_KINDS, GOURD_CLOSE_TRIANGLES, drawGourdIcon } from '../src/benders-gourd-view.ts';
import { modelSupported, modelTriangleCount, writeCloseViewModel, MODEL_FLOATS, MODEL_MAX_VERTICES } from '../src/close-view-models.ts';
import { PRIMARY_CARRY_MODEL } from '../src/items.ts';

const C = GOURD_LOOK.colors, L_WRITING = GOURD_LOOK.writing;
// A canvas stub: counts fillText, stroke rects by colour, path points (through translate/rotate, so they land on the canvas), NaN.
function recorder() {
  const st: any = { strokeStyle: '', fillStyle: '', lineWidth: 1, globalAlpha: 1, lineCap: '', lineJoin: '', lineDashOffset: 0 }, out = { fillText: 0, rects: [] as any[], pts: [] as number[][], paths: [] as any[], bad: 0 }; let cur: number[][] = [];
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
    if (k === 'beginPath') return () => { cur = []; };
    if (k === 'moveTo' || k === 'lineTo') return (x: number, y: number) => { num([x, y]); const q = map(x, y); out.pts.push(q); cur.push(q); };
    if (k === 'stroke') return () => out.paths.push({ color: t.strokeStyle, pts: cur.slice() });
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
    const m = GOURD_LOOK.paint.segs, frames = out.paths.filter((q: any) => q.color === C.mark && q.pts.length === 4 * m + 1);
    assert.equal(frames.length, GOURD_LOOK.writing.length, `${label}: one yellow frame per writing group`);
    // upright (spout up, screen y down): 溺れ神's column leans clockwise by its tilt, its top end (溺) to the gourd's right; 通路 upright
    for (const [i, w] of GOURD_LOOK.writing.entries()) { const P = frames[i].pts, dx = P[m][0] - P[0][0], dy = P[0][1] - P[m][1], lean = Math.atan2(dx, dy) * 180 / Math.PI;
      assert.ok(Math.abs(lean - w.tilt) < 8, `${label} ${w.text.join('')}: the column leans ${lean.toFixed(1)}° clockwise (tilt ${w.tilt}°)`); }
    { const P = frames[0].pts, cx = P.reduce((a, q) => a + q[0], 0) / P.length, cy = P.reduce((a, q) => a + q[1], 0) / P.length, first = out.paths.find((q: any) => q.color === C.mark && q.pts.length > 4 * m + 1).pts[0];
      assert.ok(first[0] > cx && first[1] < cy, `${label}: 溺 (the first stroke drawn) at the column's upper-right end`); }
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

// The gourd's points in model space, per model.
const meshPts = (kind: string) => { const o: number[][] = []; for (const p of (GOURD_MODELS as any)[kind]) for (let i = 0; i < p.mesh.length; i += 9) o.push([p.mesh[i] + p.px, p.mesh[i + 1], p.mesh[i + 2] + p.pz]); return o; };
// Its frame as benders-gourd-view.ts builds it: A up the axis, B out of her back, E the writing's right seen from behind.
function frame() {
  const V = GOURD_LOOK.close, n = (v: number[]) => { const m = Math.hypot(...v); return v.map((q) => q / m); }, A = n([...V.dir]), d = -A[0], B = n([-1 - d * A[0], -d * A[1], -d * A[2]]);
  const E = [B[1] * A[2] - B[2] * A[1], B[2] * A[0] - B[0] * A[2], B[0] * A[1] - B[1] * A[0]], at = (t: number) => [0, 1, 2].map((k) => V.origin[k] + A[k] * t * V.scale);
  return { A, B, E, at };
}
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

test('Close View (Tim, after r1202): six models, each within one actor slot, the gourd within its 1200-triangle reservation, finite at every yaw', () => {
  assert.deepEqual([...GOURD_CLOSE_KINDS], ['gourdLower', 'gourdUpper', 'gourdFittings', 'gourdRopes', 'gourdScriptLower', 'gourdScriptUpper'], 'the lower lobe, the upper lobe and neck, the sash/stopper/cap/tie, the ropes and sling, each lobe\'s writing');
  let total = 0;
  for (const kind of GOURD_CLOSE_KINDS) {
    assert.ok(modelSupported(kind), kind); const n = modelTriangleCount(kind); total += n; assert.ok(n > 0 && n * 3 <= MODEL_MAX_VERTICES, `${kind}: ${n} triangles fit one slot`);
    const out = new Float32Array(MODEL_MAX_VERTICES * MODEL_FLOATS);
    for (let i = 0; i < 60; i++) { const w = writeCloseViewModel(out, 0, { kind, x: 3 + i * .01, y: 4, z: .2, yaw: i * .37 - 6, phase: i * .1, pace: i % 2, pose: 'idle', amount: 0, alpha: 1, reduceMotion: i % 3 === 0 });
      assert.equal(w, n * 3 * MODEL_FLOATS, kind); for (let j = 0; j < w; j++) assert.ok(Number.isFinite(out[j]), `${kind} float ${j}`); }
  }
  // the budget: about four and a half actor slots (the actor buffer holds 20 creatures + 6 props + trail and swap slots of 256);
  // the Sentinel Rig's whole rig is ~300, a creature at most 256. It is written outside the actor cap, into room reserved for it.
  assert.equal(total, GOURD_CLOSE_TRIANGLES); assert.ok(total <= 1200, `the gourd: ${total} triangles (budget 1200)`);
  const cv = readFileSync('src/close-view.ts', 'utf8');
  assert.match(cv, /HERO_SLOT_EXTRA_TRIANGLES \* 3 \+ GOURD_CLOSE_TRIANGLES \* 3/, 'close-view.ts reserves the gourd\'s triangles in the model buffer');
  // writing all six into a buffer with exactly that room fills it and never overflows; one triangle less and the last is refused
  const room = new Float32Array(total * 3 * MODEL_FLOATS), k = { kind: '', x: 0, y: 0, z: 0, yaw: .4, phase: 0, pace: 0, pose: 'idle', amount: 0, alpha: 1, reduceMotion: false };
  let off = 0; for (const kind of GOURD_CLOSE_KINDS) { k.kind = kind; off = writeCloseViewModel(room, off, k); } assert.equal(off, room.length, 'exactly fills its reservation');
  const short = new Float32Array((total - 1) * 3 * MODEL_FLOATS); off = 0; for (const kind of GOURD_CLOSE_KINDS) { k.kind = kind; off = writeCloseViewModel(short, off, k); } assert.ok(off <= short.length, 'a short buffer is never overrun');
});

test('Close View: round lobes on one axis (the lower centred under the upper), the sash seated in the waist, ropes at two lengths', () => {
  const V = GOURD_LOOK.close, F = frame();
  for (const kind of ['gourdLower', 'gourdUpper']) { // every ring centred on the axis: the off-axis parts cancel, and the profile is round
    const P = meshPts(kind); let sx = 0, sy = 0; const byT = new Map<number, number[]>();
    for (const q of P) { const r = q.map((v, i) => v - V.origin[i]), t = dot(r, F.A), off = [r[0] - F.A[0] * t, r[1] - F.A[1] * t, r[2] - F.A[2] * t]; sx += dot(off, F.B); sy += dot(off, F.E);
      const key = Math.round(t * 1e4); byT.set(key, [...(byT.get(key) || []), Math.hypot(...off)]); }
    assert.ok(Math.abs(sx / P.length) < 1e-3 && Math.abs(sy / P.length) < 1e-3, `${kind}: centred on the axis`);
    for (const [t, rs] of byT) assert.ok(Math.max(...rs) - Math.min(...rs) < 1e-4, `${kind}: the ring at ${t / 1e4} is round`);
    assert.ok(byT.size >= 8, `${kind}: ${byT.size} rings`); }
  assert.ok(V.sides >= 16, 'at least 16 sides round');
  const rMax = (prof: readonly (readonly number[])[]) => Math.max(...prof.map((q) => q[1]));
  assert.ok(rMax(V.lowerProfile) > rMax(V.upperProfile) * 1.3, 'the lower lobe the larger');
  assert.equal(V.lowerProfile.at(-1)![0], V.upperProfile[0][0], 'the lobes meet at the waist'); assert.equal(V.lowerProfile.at(-1)![1], V.upperProfile[0][1]);
  // the sash: a band round the waist, never inside the shell, close on it
  const sash = GOURD_MODELS.gourdFittings[0], shell = [...V.lowerProfile, ...V.upperProfile.slice(1)], shellR = (t: number) => { for (let q = 0; q < shell.length - 1; q++) if (t >= shell[q][0] && t <= shell[q + 1][0]) return shell[q][1] + (shell[q + 1][1] - shell[q][1]) * (t - shell[q][0]) / (shell[q + 1][0] - shell[q][0]); return 0; };
  for (let i = 0; i < sash.mesh.length; i += 9) { const r = [sash.mesh[i] - V.origin[0], sash.mesh[i + 1] - V.origin[1], sash.mesh[i + 2] - V.origin[2]], t = dot(r, F.A) / V.scale, rr = Math.hypot(r[0] - F.A[0] * t * V.scale, r[1] - F.A[1] * t * V.scale, r[2] - F.A[2] * t * V.scale) / V.scale;
    assert.ok(Math.abs(t - V.sash.t) <= V.sash.width / 2 + 1e-6, `the sash at the waist (t ${t.toFixed(3)})`); assert.ok(rr >= shellR(t) - 1e-4 && rr <= shellR(t) + V.sash.thick + .02, `the sash on the shell (r ${rr.toFixed(3)} at t ${t.toFixed(3)}, shell ${shellR(t).toFixed(3)})`); }
  // the two rope ends hang to two lengths, each with its tassel
  const R = GOURD_MODELS.gourdRopes, low = (p: any) => { let m = Infinity; for (let i = 2; i < p.mesh.length; i += 9) m = Math.min(m, p.mesh[i] + p.pz); return m; };
  const tassels = [R[2], R[5]].map(low); assert.ok(tassels[0] - tassels[1] >= (V.ropes.ends[1] - V.ropes.ends[0]) * V.scale * .8, `two lengths: tassels end at ${tassels.map((v) => v.toFixed(3))}`);
});

test('Close View: slung diagonally (spout above her left shoulder), behind her back, her right shoulder clear', () => {
  const all = GOURD_CLOSE_KINDS.filter((k) => k !== 'gourdRopes').flatMap(meshPts), top = all.reduce((a, b) => (b[2] > a[2] ? b : a));
  assert.ok(top[1] < -.1 && top[2] > 1.3, `the cap above her left shoulder (her left is -Y; the Sentinel Rig's shoulder sockets at z 1.18): ${top.map((v) => v.toFixed(2))}`);
  assert.ok(!all.some(([x, y, z]) => x < -.12 && y > .1 && z > 1.05 && z < 1.35), 'nothing behind her right shoulder');
  for (const kind of ['gourdLower', 'gourdUpper']) assert.ok(meshPts(kind).every(([x]) => x <= -.13), `${kind}: behind her back (the body reaches x -0.13)`);
  const F = frame(); assert.ok(Math.atan2(-F.A[1], F.A[2]) * 180 / Math.PI > 10, 'the axis leans to her left going up (slung diagonally)');
});

test('Close View: the writing painted on the lobes (on their faceted surface, lifted a hair, shaded with them), 溺れ神 slanted against the axis', () => {
  const V = GOURD_LOOK.close, F = frame(), mark = parseInt(C.mark.slice(1), 16);
  for (const [li, kind] of ['gourdScriptLower', 'gourdScriptUpper'].entries()) {
    const S = V.script[li], w = L_WRITING[li], script = (GOURD_MODELS as any)[kind][0], lobe = (GOURD_MODELS as any)[S.lobe === 'upper' ? 'gourdUpper' : 'gourdLower'][0];
    const prof = S.lobe === 'upper' ? V.upperProfile : V.lowerProfile, eps = V.lift * Math.max(...prof.map((q) => q[1])) * V.scale, q = F.at(S.t);
    assert.deepEqual([script.mesh[6], script.mesh[7], script.mesh[8]].map((v: number) => Math.round(v * 255)), [mark >> 16, (mark >> 8) & 255, mark & 255], 'the mark yellow');
    const tri: number[][][] = []; for (let i = 0; i < lobe.mesh.length; i += 27) tri.push([0, 1, 2].map((j) => [lobe.mesh[i + j * 9] + lobe.px, lobe.mesh[i + j * 9 + 1], lobe.mesh[i + j * 9 + 2] + lobe.pz]));
    const hitAt = (d: number[]) => { let best = Infinity; for (const [A, B, Cn] of tri) { const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Cn[0] - A[0], Cn[1] - A[1], Cn[2] - A[2]], o = [q[0] - A[0], q[1] - A[1], q[2] - A[2]];
      const p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = dot(e1, p); if (Math.abs(det) < 1e-12) continue;
      const u = dot(o, p) / det; if (u < -1e-9 || u > 1 + 1e-9) continue; const r = [o[1] * e1[2] - o[2] * e1[1], o[2] * e1[0] - o[0] * e1[2], o[0] * e1[1] - o[1] * e1[0]];
      const v = dot(d, r) / det; if (v < -1e-9 || u + v > 1 + 1e-9) continue; const t = dot(e2, r) / det; if (t > 0) best = Math.min(best, t); } return best; };
    const ae: number[][] = [];
    for (let i = 0; i < script.mesh.length; i += 9) { const P = [script.mesh[i] + script.px, script.mesh[i + 1], script.mesh[i + 2] + script.pz], D = [P[0] - q[0], P[1] - q[1], P[2] - q[2]], dist = Math.hypot(...D), d = D.map((v) => v / dist);
      const gap = dist - hitAt(d);
      assert.ok(gap > 0 && gap <= 2.5 * eps, `${kind} vertex (${P.map((v) => v.toFixed(3))}): ${gap.toFixed(5)} outside the lobe's surface (lift ${eps.toFixed(5)})`);
      assert.ok(dot(D, F.B) > 0, 'on the lobe\'s back, toward the camera');
      const n = [script.mesh[i + 3], script.mesh[i + 4], script.mesh[i + 5]]; assert.ok(dot(n, D) > 0, 'its normal faces out, shaded as the lobe under it');
      ae.push([dot(D, F.A), Math.atan2(dot(D, F.E), dot(D, F.B)) * Math.hypot(dot(D, F.E), dot(D, F.B))]); } // along the axis, round the lobe (arc)
    // the column's long direction (its principal axis on the lobe) leans clockwise from the axis by the group's tilt, seen from behind
    const ma = ae.reduce((s, p) => s + p[0], 0) / ae.length, me = ae.reduce((s, p) => s + p[1], 0) / ae.length; let saa = 0, see = 0, sae = 0;
    for (const [a, e] of ae) { saa += (a - ma) ** 2; see += (e - me) ** 2; sae += (a - ma) * (e - me); }
    const lean = Math.atan2(2 * sae, saa - see) / 2 * 180 / Math.PI; assert.ok(Math.abs(lean - w.tilt) < 8, `${w.text.join('')}: the column leans ${lean.toFixed(1)}° clockwise from the gourd's axis (tilt ${w.tilt}°)`);
  }
  assert.ok(V.lift >= .005 && V.lift <= .01, 'lifted 0.5-1% of the lobe\'s radius');
  const lower = L_WRITING[0]; assert.ok(lower.tilt >= 40 && lower.tilt <= 65 && lower.text[0] === '溺', '溺れ神 slanted 40-65° clockwise, 溺 at its top end'); assert.equal(L_WRITING[1].tilt, 0, '通路 upright');
  { const strokes = (GOURD_MODELS as any).gourdScriptLower[0], first = [strokes.mesh[0], strokes.mesh[1], strokes.mesh[2]], q = F.at(V.script[0].t), D = first.map((v: number, i: number) => v - q[i]);
    assert.ok(dot(D, F.A) > 0 && dot(D, F.E) > 0, '溺 (the first strokes written) at the column\'s upper-right end, seen from behind'); }
});

test('Close View: written on her body like the Sentinel Rig, never on the robot or the suit; nothing held in her hands', () => {
  const cv = readFileSync('src/close-view.ts', 'utf8');
  assert.match(cv, /!form && isBendersGourd\(g\.save\?\.equipment\?\.primary\) \? state\.tracks\.get\(player\) : null/);
  assert.match(cv, /for \(const kind of GOURD_CLOSE_KINDS\) \{ k\.kind = kind;/);
  assert.equal(PRIMARY_CARRY_MODEL['benders-gourd'], 'ascetic', 'her hands stay empty: the water does the work, as the Headdress and the Atlas Stone');
});
