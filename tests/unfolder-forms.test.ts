// The Unfolder's configurations and motion (Tim, 2026-12-27: "more than the cross", seams that read as separable pieces, floaty but
// snappy): the Net Stamp's eleven cube nets and their safe tiles, the other moves' forms (presentation only), the between-moves
// flourish, the seams breathing apart, and Close View's emissive channels. tests/unfolder.test.ts keeps the boss's own contract.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, beast, run } from './pachy-harness.ts';
import { UNFOLDER, UNFOLDER_NETS, UNFOLDER_FORMS, UNFOLDER_MOTION, UNFOLDER_CAPS, UNFOLDER_KIND } from '../src/unfolder.ts';
import { inNet, inCross, pickNet, unfolderRunOf, resetUnfolderRuntime, UNF_FX_VERSION, unfolderPools } from '../src/unfolder-moves.ts';
import { createUnfolderPose, unfolderPose, NET_TREES } from '../src/unfolder-rig.ts';
import { drawUnfolder, drawUnfolderGround } from '../src/unfolder-render.ts';
import { unfolderMesh, createUnfolderTrack, sampleUnfolder, UNFOLDER_BONES, UNFOLDER_CV } from '../src/close-view-beast-unfolder.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';

const F = UNFOLDER.face, H = F / 2, PAD = UNFOLDER.stamp.pad;
const key = (cells) => cells.map(([u, v]) => `${u},${v}`).sort().join(';');
const SYMS = [([u, v]) => [u, v], ([u, v]) => [-u, v], ([u, v]) => [u, -v], ([u, v]) => [-u, -v], ([u, v]) => [v, u], ([u, v]) => [-v, u], ([u, v]) => [v, -u], ([u, v]) => [-v, -u]];
const canon = (cells) => SYMS.map((f) => { const c = cells.map(f), mu = Math.min(...c.map((q) => q[0])), mv = Math.min(...c.map((q) => q[1])); return key(c.map(([u, v]) => [u - mu, v - mv])); }).sort()[0];
const bbox = (cells) => { const us = cells.map((c) => c[0]), vs = cells.map((c) => c[1]); return [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)]; };
const world = (o: any = {}) => { const w: any = arena({ size: 32, player: o.player || { x: 16, y: 18 }, dodge: o.dodge }); w.width = 32; return w; };
const mockCtx = () => { const n = () => {}; return new Proxy({ globalAlpha: 1, setLineDash: n }, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && /^(save|restore|beginPath|moveTo|lineTo|arc|ellipse|fill|stroke|closePath|fillRect|strokeRect|translate|rotate|scale|setLineDash)$/.test(k) ? n : o[k]), set: (o, k, v) => { o[k] = v; return true; } }); };

test('the eleven nets: every distinct cube net once, the hub first, the classic cross first and as inCross; frozen data', () => {
  assert.equal(UNFOLDER_NETS.length, 11); assert.ok(Object.isFrozen(UNFOLDER_NETS) && UNFOLDER_NETS.every((N) => Object.isFrozen(N) && Object.isFrozen(N.cells)));
  assert.equal(new Set(UNFOLDER_NETS.map((N) => canon(N.cells))).size, 11, 'eleven different shapes (up to turning and mirroring)');
  for (const N of UNFOLDER_NETS) { assert.equal(N.cells.length, 6, N.id); assert.deepEqual([...N.cells[0]], [0, 0], `${N.id}: its hub first`); assert.equal(new Set(N.cells.map((c) => c.join())).size, 6); assert.ok(N.weight > 0); }
  assert.equal(UNFOLDER_NETS[0].id, 'cross');
  for (let u = -8; u <= 10; u += .5) for (let v = -7; v <= 7; v += .5) assert.equal(inNet(10 + u, 10 + v, 10, 10, .4, 0, PAD), inCross(10 + u, 10 + v, 10, 10, .4, PAD), `${u},${v}`);
});
test('every net folds into the cube: closed (open 0) its six faces are the cube\'s six faces; fully open it lies flat exactly on its cells', () => {
  const P = createUnfolderPose(), Q = createUnfolderPose();
  for (let n = 0; n < 11; n++) {
    unfolderPose({ x: 10, y: 10, unfShape: 'cross', unfNet: n, unfOpen: 0, unfAlt: 2, unfAngle: 0, unfYaw: 0, unfTilt: 0 }, 0, P, 1);
    unfolderPose({ x: 10, y: 10, unfShape: 'cube', unfOpen: 0, unfAlt: 2, unfYaw: 0, unfTilt: 0 }, 0, Q, 1);
    const sig = (f) => [0, 1, 2, 3, 4, 5].map((i) => [f[i * 12 + 3], f[i * 12 + 4], f[i * 12 + 5]].map((x) => Math.round(x)).join()).sort().join(';');
    assert.equal(sig(P.f), sig(Q.f), `net ${UNFOLDER_NETS[n].id}: one face on each side of the cube`);
    // its faces' centres (less their breathing) on the cube's: each a face's half from the cube's centre along its normal
    for (let i = 0; i < 6; i++) { const o = i * 12, d = (P.f[o] - 10.5) * P.f[o + 3] + (P.f[o + 1] - 10.5) * P.f[o + 4] + (P.f[o + 2] - (2 + H)) * P.f[o + 5]; assert.ok(d >= H - 1e-6 && d <= H + UNFOLDER_MOTION.seam.base + UNFOLDER_MOTION.seam.breathe + 1e-6, `net ${n} face ${i}: ${d}`); }
    for (const a of [0, .9, -2.2]) { unfolderPose({ x: 10, y: 10, unfShape: 'cross', unfNet: n, unfOpen: 1, unfAlt: 0, unfAngle: a, unfYaw: 3, unfTilt: .4 }, 0, P, 1);
      for (let i = 0; i < 6; i++) { const o = i * 12, [cu, cv] = UNFOLDER_NETS[n].cells[i], c = Math.cos(a), s = Math.sin(a);
        assert.ok(Math.abs(P.f[o + 2]) < 1e-9 && Math.abs(P.f[o + 5] + 1) < 1e-9, `net ${n} face ${i}: flat, outer side down`);
        assert.ok(Math.hypot(P.f[o] - .5 - (10 + c * cu * F - s * cv * F), P.f[o + 1] - .5 - (10 + s * cu * F + c * cv * F)) < 1e-9, `net ${n} face ${i} on its cell`); } }
  }
  assert.equal(NET_TREES.length, 11); for (const T of NET_TREES) assert.equal(T.order[0], 0, 'the hub stays put; every other face hinges off it');
});
test('each net\'s safe tiles: every cell is struck, every empty cell of its bounding box and the ground round it is safe; the hub always has safe ground as near as the cross\'s', () => {
  const nearest = (n) => { let best = Infinity; for (let r = .05; r < 2 * F; r += .05) for (let k = 0; k < 64; k++) { const a = k * Math.PI / 32, x = Math.cos(a) * r, y = Math.sin(a) * r; if (!inNet(x, y, 0, 0, 0, n, PAD)) { best = Math.min(best, r); } } return best; };
  const cross = nearest(0);
  for (let n = 0; n < 11; n++) { const N = UNFOLDER_NETS[n], [u0, u1, v0, v1] = bbox(N.cells); let safe = 0;
    for (let u = u0 - 1; u <= u1 + 1; u++) for (let v = v0 - 1; v <= v1 + 1; v++) { const filled = N.cells.some((c) => c[0] === u && c[1] === v);
      for (const a of [0, 1.1]) { const c = Math.cos(a), s = Math.sin(a), x = 20 + c * u * F - s * v * F, y = 20 + s * u * F + c * v * F;
        assert.equal(inNet(x, y, 20, 20, a, n, PAD), filled, `${N.id} cell ${u},${v}`);
        // a safe cell is safe over most of itself (all but the pad along a struck neighbour)
        if (!filled) for (const [du, dv] of [[.3, .3], [-.3, .3], [.3, -.3], [-.3, -.3]]) assert.equal(inNet(x + (c * du - s * dv) * (H - PAD - .05) / .3 * .3, y + (s * du + c * dv) * (H - PAD - .05) / .3 * .3, 20, 20, a, n, PAD), false); }
      if (!filled && u >= u0 && u <= u1 && v >= v0 && v <= v1) safe++; }
    assert.equal(safe, (u1 - u0 + 1) * (v1 - v0 + 1) - 6, `${N.id}: its gaps`);
    assert.ok(nearest(n) <= cross + 1e-9, `${N.id}: safe ground ${nearest(n).toFixed(2)} tiles from the hub (the cross: ${cross.toFixed(2)})`);
  }
});
test('Net Stamp: each cast opens a hashed net (every one of the eleven turns up, the same fight the same nets), and what lands is exactly its marked net', () => {
  const e: any = { id: 'world-beast:unfolder:0' }, seen = new Set(); for (let q = 1; q < 400; q++) seen.add(pickNet(e, q)); assert.equal(seen.size, 11);
  assert.deepEqual([1, 2, 3, 4, 5].map((q) => pickNet(e, q)), [1, 2, 3, 4, 5].map((q) => pickNet(e, q)));
  const counts = new Array(11).fill(0); for (let q = 1; q <= 2600; q++) counts[pickNet({ id: 'X' }, q)]++; assert.ok(counts[0] > counts[1] * 1.8, `the classic cross the commonest: ${counts}`);
  for (const target of [0, 6, 9, 10]) {
    // she stands on the hub; then, committed, steps into one of the net's gaps (or stays on a struck cell): the slam agrees with the mark
    for (const into of ['gap', 'cell']) {
      const w = world(), u: any = beast(w, UNFOLDER_KIND, { id: 'U', x: 16, y: 13, hp: 1e6, damage: 100 }); u.packAttacks = ['unfStamp'];
      const R = unfolderRunOf(u); for (let q = 0; q < 4000; q++) if (pickNet(u, q + 1) === target) { R.seq = q; break; }
      let mk = null; run(w, 3.2, () => { const r = u.unfRun; if (r.move === 'unfStamp' && r.phase === 'windup' && u.unfK > UNFOLDER.stamp.track + .02 && !mk) mk = u.unfFx.marks.find((m) => m.on && m.kind === 'cross');
        if (mk) { const N = UNFOLDER_NETS[mk.net], [u0, u1, v0, v1] = bbox(N.cells); let cu = 0, cv = 0;
          if (into === 'gap') { outer: for (let a = u0; a <= u1; a++) for (let b = v0; b <= v1; b++) if (!N.cells.some((c) => c[0] === a && c[1] === b)) { cu = a; cv = b; break outer; } } else [cu, cv] = N.cells[5];
          const c = Math.cos(mk.a), s = Math.sin(mk.a); w.player.x = mk.x + c * cu * F - s * cv * F; w.player.y = mk.y + s * cu * F + c * cv * F; } });
      assert.ok(mk, 'it committed'); assert.equal(mk.net, target, 'its mark is the net it picked'); assert.equal(u.unfNet, target, 'and the body opens into it');
      assert.equal(w.hurts.filter((h) => h.source === 'unfStamp').length, into === 'gap' ? 0 : 1, `${UNFOLDER_NETS[target].id}: ${into}`);
    }
  }
});
test('the other moves\' forms are hashed per cast and presentation only (each form appears; their footprints and hit tests are unchanged)', () => {
  for (const [id, kind, stand] of [['unfStrip', 'strip', { x: 16, y: 17 }], ['unfCrown', 'crown', { x: 16, y: 15.5 }], ['unfTheorem', 'theorem', { x: 16, y: 18 }]] as const) {
    const forms = new Set(); const w = world({ player: stand }), u: any = beast(w, UNFOLDER_KIND, { id: 'F', x: 16, y: 13, hp: 1e6, damage: 100 }); u.packAttacks = [id];
    const P = createUnfolderPose(); run(w, 60, () => { w.player.x = stand.x; w.player.y = stand.y; if (u.unfRun.move === id) { forms.add(u.unfForm); unfolderPose(u, w.now / 1000, P, 1); for (const x of P.f) assert.ok(Number.isFinite(x)); } });
    assert.equal(forms.size, UNFOLDER_FORMS[kind].length, `${kind}: ${[...forms]}`);
  }
  assert.ok(Object.isFrozen(UNFOLDER_FORMS) && Object.isFrozen(UNFOLDER_MOTION));
});
test('the flourish: between moves, shut, it rearranges its faces and snaps back; never during a move or while open; its shell stays sealed; a reload drops it', () => {
  const w = world(), u: any = beast(w, UNFOLDER_KIND, { id: 'U', x: 16, y: 13, hp: 1e6, damage: 100 }); u.packAttacks = ['unfStamp', 'unfStrip'];
  let fl = 0, kinds = new Set(), bad = 0; const P = createUnfolderPose(), C = createUnfolderPose();
  run(w, 90, () => { w.player.x = 16 + Math.sin(w.now / 1600) * 4; if (u.unfFl > 0) { fl++; kinds.add(u.unfFlK); if (u.unfRun.move || u.unfOpen > 0 || !u.untargetable || u.foldTaken !== 0) bad++;
    if (fl % 9 === 4) { unfolderPose(u, w.now / 1000, P, 1); const b = { ...u, unfFl: 0 }; unfolderPose(b, w.now / 1000, C, 1); assert.ok(P.f.some((x, i) => Math.abs(x - C.f[i]) > .05) || P.fl < .05, 'its faces move'); } } });
  assert.ok(fl > 30, `it flourished (${fl} frames)`); assert.equal(bad, 0, 'only while shut and idle: sealed throughout'); assert.ok(kinds.size >= 2, [...kinds].join());
  // the same fight flourishes the same way
  const again = () => { const w2 = world(), q: any = beast(w2, UNFOLDER_KIND, { id: 'U', x: 16, y: 13, hp: 1e6, damage: 100 }); q.packAttacks = ['unfStamp', 'unfStrip']; const log = []; run(w2, 30, () => { w2.player.x = 16 + Math.sin(w2.now / 1600) * 4; log.push(Math.round(q.unfFl * 100)); }); return log.join(); };
  assert.equal(again(), again());
  // unroused it flourishes every `idle` s while it drifts
  const w3 = world({ player: { x: 30, y: 30 } }), z: any = beast(w3, UNFOLDER_KIND, { id: 'Z', x: 6, y: 6, hp: 1e6, damage: 100 }); z.aggro = false; let starts = 0, was = 0; run(w3, (UNFOLDER_MOTION.flourish.idle + UNFOLDER_MOTION.flourish.dur) * 3 + .5, () => { if (z.unfFl > 0 && !was) starts++; was = z.unfFl; }); assert.equal(starts, 3); assert.ok(!z.aggro);
  // its settled pose: a flourish ends exactly back on the cube
  const Pz = createUnfolderPose(), Cz = createUnfolderPose(); for (const k of [0, 1, 2, 3]) { unfolderPose({ x: 5, y: 5, unfShape: 'cube', unfFl: 1, unfFlK: k, unfYaw: 1, unfTilt: .4 }, 2, Pz, 1); unfolderPose({ x: 5, y: 5, unfShape: 'cube', unfFl: 0, unfYaw: 1, unfTilt: .4 }, 2, Cz, 1); for (let i = 0; i < 6; i++) { let best = Infinity; for (let j = 0; j < 6; j++) { let d = 0; for (let c = 0; c < 6; c++) d = Math.max(d, Math.abs(Pz.f[i * 12 + c] - Cz.f[j * 12 + c])); best = Math.min(best, d); }
    assert.ok(best < (k === 1 ? .2 : 1e-9), `kind ${k} settles back onto the cube (the carousel a quarter turn round: the same six faces, but for each face's own breathing): ${best}`); } }
  u.unfRun.fl = .5; u.unfFl = .4; resetUnfolderRuntime(u); assert.equal(u.unfFl, 0); assert.equal(u.unfRun.fl, 0);
  const back = JSON.parse(JSON.stringify(u)); delete back.unfRun.fl; resetUnfolderRuntime(back); assert.equal(back.unfFl, 0, 'an older saved run record');
});
test('shut, its seams breathe apart (light leaks through), each face turning a little; still in a portrait and reduced motion (t 0); gone once open', () => {
  const P = createUnfolderPose(), e = { x: 4, y: 4, unfShape: 'cube', unfOpen: 0, unfAlt: 2, unfYaw: .3, unfTilt: .4, unfSeam: 1 }; const gaps = [];
  for (const t of [0, .7, 1.9, 3.3]) { unfolderPose(e, t, P, 1); let g = 0; for (let i = 0; i < 6; i++) { const o = i * 12; g += (P.f[o] - 4.5) * P.f[o + 3] + (P.f[o + 1] - 4.5) * P.f[o + 4] + (P.f[o + 2] - (2 + H)) * P.f[o + 5] - H; } gaps.push(g / 6); assert.ok(P.leak > 0); }
  assert.ok(gaps.every((g) => g >= UNFOLDER_MOTION.seam.base - 1e-9 && g <= UNFOLDER_MOTION.seam.base + UNFOLDER_MOTION.seam.breathe + 1e-9), gaps.join()); assert.ok(new Set(gaps.map((g) => g.toFixed(4))).size > 1, 'it breathes');
  unfolderPose(e, 0, P, 1); const a = Float64Array.from(P.f); unfolderPose(e, 0, P, 1); assert.deepEqual([...P.f], [...a], 'the same t, the same pose');
  unfolderPose({ ...e, unfShape: 'cross', unfOpen: 1, unfAlt: 0 }, 2.2, P, 1); assert.equal(P.leak, 0, 'open: no seams to leak');
});
test('the marks and both views draw every net, form and flourish; the pools carry the net (version 2, rebuilt from an older one) and stay at their caps', () => {
  const w = world(), u: any = beast(w, UNFOLDER_KIND, { id: 'U', x: 16, y: 13, hp: 1e6, damage: 100 }); unfolderPools(u); assert.equal(u.unfFx.v, UNF_FX_VERSION); assert.equal(UNF_FX_VERSION, 2);
  u.unfFx.v = 1; u.unfFx.marks.forEach((m) => delete m.net); unfolderPools(u); assert.ok(u.unfFx.marks.every((m) => m.net === 0), 'an older pool is rebuilt');
  for (let n = 0; n < 11; n++) { const m = u.unfFx.marks[n]; Object.assign(m, { on: true, kind: 'cross', x: 16, y: 18, a: .3, warn: .4, total: 1, net: n }); const b = u.unfFx.bursts[n]; Object.assign(b, { on: true, kind: n % 2 ? 4 : 0, x: 16, y: 18, a: 0, r: F, t: .1, total: .5, net: n }); }
  drawUnfolderGround(mockCtx(), u, 48, 1000, {});
  const tr = createUnfolderTrack();
  for (const shape of ['cube', 'cross', 'strip', 'crown', 'theorem']) for (let f = 0; f < 3; f++) for (const fl of [0, .3, .6]) for (let k = 0; k < 4; k++) {
    Object.assign(u, { unfShape: shape, unfOpen: shape === 'cube' ? 0 : .7, unfForm: f, unfNet: (f * 4 + k) % 11, unfFl: fl, unfFlK: k, unfCage: .3 });
    assert.equal(drawUnfolder(mockCtx(), u, 48, 1000 + k * 77, 0, 0, {}), true); const fr = sampleUnfolder(tr, u, { now: 1000 + k * 77, x: 16.5, y: 13.5, z: 0, scale: 1, tier: 'balanced' }); assert.ok(fr && fr.skin.every(Number.isFinite));
  }
  assert.deepEqual(Object.keys(u.unfFx).filter((k) => Array.isArray(u.unfFx[k])).map((k) => u.unfFx[k].length), [UNFOLDER_CAPS.marks, UNFOLDER_CAPS.lines, UNFOLDER_CAPS.walls, UNFOLDER_CAPS.bursts]);
});
test('Close View: its seams, core, veins and heart are lit (their emissive channels set, never left at zero alpha); the heart shows only shut; within its triangle budgets', () => {
  assert.equal(UNFOLDER_BONES, 9); assert.ok(UNFOLDER_BONES <= BEAST_SLOT.maxBones);
  for (const tier of ['full', 'balanced', 'low']) assert.ok(unfolderMesh(tier).triangles <= UNFOLDER_CV.triangles[tier] && unfolderMesh(tier).triangles <= BEAST_SLOT.triangles[tier], tier);
  const tr = createUnfolderTrack(), env = { now: 2000, x: 4.5, y: 4.5, z: 0, scale: 1, tier: 'full' };
  const shut = sampleUnfolder(tr, { kind: UNFOLDER_KIND, x: 4, y: 4, unfShape: 'cube', unfOpen: 0, unfAlt: 2, unfSeam: 1, unfCore: 0 }, env);
  assert.deepEqual([...shut.emitA], [1, 1, 1, 1], 'every channel drawn'); assert.ok(shut.emitK[0] > 0 && shut.emitK[3] > 0, 'its seams and heart glow shut');
  const hb = 8 * 12, heartScale = Math.hypot(shut.skin[hb], shut.skin[hb + 1], shut.skin[hb + 2]); assert.ok(heartScale > .5, `its heart inside (${heartScale})`);
  const open = sampleUnfolder(tr, { kind: UNFOLDER_KIND, x: 4, y: 4, unfShape: 'cross', unfOpen: 1, unfAlt: 0, unfSeam: .45, unfCore: 1 }, env);
  assert.ok(open.emitK[1] > .5, 'open: its core blazes'); assert.ok(Math.hypot(open.skin[hb], open.skin[hb + 1], open.skin[hb + 2]) < .01, 'and its heart is gone');
});
