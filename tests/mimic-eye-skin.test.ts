// The Mimic Eye's skin changes (Tim, 2026-12-07; mimic-eye-body.ts MIMIC_SKIN, mimicSkinTick): every 8 to 20 s, and on some of its
// move starts, it cross-fades to another scheme (its own green bands most often, the ground under it, or another palette entry) in
// both views. Presentation only: hashed from its id, no save field, nothing it changes on the beast.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MIMIC_ART, MIMIC_SKIN, mimicSkinMemory, mimicSkinTick, mimicSkinSlot, mimicSkinPick, mimicSkinOnMove, mimicSkinSignature } from '../src/mimic-eye-body.ts';
import { MIMIC_KIND, MIMIC_ATTACKS, MIMIC_PICKED, MIMIC_FORMS, MIMIC_COPY_MOVES, mimicPools } from '../src/mimic-eye.ts';
import { drawMimicEye, mimicGroundHex } from '../src/mimic-eye-render.ts';
import { mimicMesh, paintMimicMesh, createMimicTrack, sampleMimic, MIMIC_SKELETON } from '../src/close-view-beast-mimic.ts';
import '../src/close-view-beasts.ts';
import { BEAST_SLOT } from '../src/close-view-beast-rig.ts';
import { prepareBeastMesh } from '../src/close-view-beast-gl.ts';
import { ATLAS_TILE_COLORS } from '../src/atlas-colors.ts';

const noRandom = (fn) => { const r = Math.random; Math.random = () => { throw new Error('Math.random in the skin'); }; try { return fn(); } finally { Math.random = r; } };
// an hour of frames (10 a second): the scheme index at each, the changes and the gaps between them
function hour(id, { ground = null, seqEvery = 0, reduce = false, step = 100, ms = 3600e3 } = {}) {
  const K = mimicSkinMemory(), seen = new Map(), gaps = [], trace = []; let key = null, at = 0, slots = 0, lastSlotAt = null, slotGaps = [];
  for (let t = 0; t < ms; t += step) { const o = mimicSkinTick(K, id, t, seqEvery ? Math.floor(t / seqEvery) : null, reduce, ground);
    seen.set(o.idx, (seen.get(o.idx) || 0) + 1); trace.push(o.idx, +o.h.toFixed(3), +o.k.toFixed(3), o.pb);
    if (K.key !== key) { if (key !== null) { gaps.push(t / 1000 - at); at = t / 1000; } key = K.key; }
    if (K.slot !== slots) { if (lastSlotAt !== null) slotGaps.push(K.slotAt - lastSlotAt); lastSlotAt = K.slotAt; slots = K.slot; } }
  return { seen, gaps, slotGaps, trace };
}

test('the table: its own look is palette 0 (today\'s green bands); every palette and pattern well formed; timings as Tim asked', () => {
  const P = MIMIC_SKIN.palettes; assert.equal(P[0].id, 'own'); assert.equal(P[0].pattern, 'bands');
  assert.deepEqual([...P[0].body], [MIMIC_ART.hue, MIMIC_ART.skin[0], MIMIC_ART.skin[1]]); assert.deepEqual([...P[0].band], [MIMIC_ART.hue + 18, MIMIC_ART.band[0], MIMIC_ART.band[1]]);
  assert.deepEqual([...MIMIC_SKIN.patterns], ['bands', 'spots', 'net', 'speckle', 'plain']);
  for (const p of P) { assert.ok(MIMIC_SKIN.patterns.includes(p.pattern), p.id); for (const c of [p.body, p.band]) assert.ok(c[1] >= 0 && c[1] <= 100 && c[2] >= 0 && c[2] <= 100, p.id); }
  for (const pat of MIMIC_SKIN.patterns) assert.ok(P.some((p) => p.pattern === pat) || MIMIC_SKIN.ground.patterns.includes(pat), `${pat} is worn`);
  assert.equal(MIMIC_SKIN.slot - 2 * MIMIC_SKIN.jitter, 8); assert.equal(MIMIC_SKIN.slot + 2 * MIMIC_SKIN.jitter, 20); assert.ok(Math.abs(MIMIC_SKIN.fade - .6) < 1e-9);
});

test('determinism: the same id gives the same schemes at the same times (no Math.random); another id another sequence', () => {
  noRandom(() => { const a = hour('mimic-a', { seqEvery: 3000, ms: 600e3 }), b = hour('mimic-a', { seqEvery: 3000, ms: 600e3 }), c = hour('mimic-b', { seqEvery: 3000, ms: 600e3 });
    assert.deepEqual(a.trace, b.trace); assert.notDeepEqual(a.trace, c.trace); });
  for (let n = 1; n < 50; n++) assert.equal(mimicSkinPick('x', 's' + n), mimicSkinPick('x', 's' + n)); assert.equal(mimicSkinPick('any', 's0'), 0, 'it starts as itself');
  // the slot clock is pure: any moment answers alone
  const o = mimicSkinSlot('x', 1234.5); assert.ok(o.at <= 1234.5 && o.next > 1234.5); assert.deepEqual(mimicSkinSlot('x', 1234.5), o);
});

test('timing: a change every 8 to 20 s; move starts add some (moveShare of them); its own look is the most common', () => {
  let own = 0, total = 0; const share = new Map();
  for (const id of ['mimicEye-1', 'world-beast:mimicEye:0', 'q', 'mimic-z']) { const r = hour(id, { ground: '#2a4a2b' });
    assert.ok(r.slotGaps.length > 150); for (const g of r.slotGaps) assert.ok(g >= 8 - 1e-9 && g <= 20 + 1e-9, `gap ${g}`);
    for (const [k, v] of r.seen) { share.set(k, (share.get(k) || 0) + v); total += v; } own += r.seen.get(0) || 0; }
  const ownShare = own / total; assert.ok(ownShare > .35, `own look ${ownShare.toFixed(2)}`);
  for (const [k, v] of share) if (k !== 0) assert.ok(v < own, `scheme ${k} less often than its own`);
  assert.ok((share.get(-1) || 0) / total > .12, 'it sometimes matches the ground');
  let hits = 0; for (let n = 0; n < 2000; n++) if (mimicSkinOnMove('m', n)) hits++; assert.ok(Math.abs(hits / 2000 - MIMIC_SKIN.moveShare) < .04, `${hits}`);
  const r = hour('mimicEye-1', { seqEvery: 2500, ms: 600e3 }); assert.ok(r.gaps.length > hour('mimicEye-1', { ms: 600e3 }).gaps.length, 'its moves add changes');
});

test('the cross-fade: over MIMIC_SKIN.fade s from the change, colours between the two and a shimmer; reduced motion swaps at once', () => {
  let id = null, n = 0; for (let j = 0; j < 400 && !id; j++) for (let s = 1; s < 20; s++) if (mimicSkinPick('f' + j, 's' + s) === 1 && mimicSkinPick('f' + j, 's' + (s - 1)) === 0 && s > 1) { id = 'f' + j; n = s; break; }
  assert.ok(id); const at = mimicSkinSlot(id, n * 14 + 4).at, K = mimicSkinMemory(), Kr = mimicSkinMemory();
  mimicSkinTick(K, id, (at - 1) * 1000, null); mimicSkinTick(Kr, id, (at - 1) * 1000, null, true); const h0 = K.out.h; assert.equal(K.out.idx, 0);
  const ks = [], hs = []; for (let t = 0; t <= .8; t += .05) { const o = mimicSkinTick(K, id, (at + t) * 1000, null); ks.push(o.k); hs.push(o.h); if (t > .05 && t < .5) assert.ok(o.shimmer > 0, 'it shimmers through the change'); }
  for (let i = 1; i < ks.length; i++) assert.ok(ks[i] >= ks[i - 1]); assert.ok(ks[0] < .05 && ks.at(-1) === 1, ks.join());
  const p1 = MIMIC_SKIN.palettes[1].body[0]; assert.ok(Math.abs(hs.at(-1) - p1) < 1e-6 && h0 === MIMIC_ART.hue);
  const mid = hs[6]; assert.ok(Math.min(h0, p1) < mid && mid < Math.max(h0, p1) || Math.abs(mid - h0) > 1, 'between the two mid-way');
  const r = mimicSkinTick(Kr, id, (at + .05) * 1000, null, true); assert.equal(r.k, 1); assert.equal(r.shimmer, 0); assert.equal(r.idx, 1, 'reduced motion: swapped at once, no shimmer');
});

test('matching the ground: the ground\'s colour under it (held a moment on a new kind of ground); no ground known, another palette', () => {
  let id = null, n = 0; for (let j = 0; j < 400 && !id; j++) for (let s = 1; s < 20; s++) if (mimicSkinPick('g' + j, 's' + s) === -1) { id = 'g' + j; n = s; break; }
  const t0 = (n * 14 + 4) * 1000, K = mimicSkinMemory(); const o = mimicSkinTick(K, id, t0, null, false, ATLAS_TILE_COLORS.sand); assert.equal(o.idx, -1);
  assert.ok(o.h > 30 && o.h < 50 && o.l > 50, `sand-coloured ${o.h} ${o.l}`);
  mimicSkinTick(K, id, t0 + 100, null, false, ATLAS_TILE_COLORS.forestFloor); assert.equal(K.to.hex, ATLAS_TILE_COLORS.sand, 'not on a single step');
  mimicSkinTick(K, id, t0 + 200 + MIMIC_SKIN.groundHold * 1000, null, false, ATLAS_TILE_COLORS.forestFloor); assert.equal(K.to.hex, ATLAS_TILE_COLORS.forestFloor, 'it follows the new ground');
  const o2 = mimicSkinTick(mimicSkinMemory(), id, t0, null, false, null); assert.ok(o2.idx >= 1, 'no ground known: another palette entry');
  const map = { width: 4, tiles: [{ kind: 'sand' }, { kind: 'lava' }, { kind: 'ash' }, { kind: 'forestFloor' }] }; assert.equal(mimicGroundHex(map, 1, 0), ATLAS_TILE_COLORS.lava); assert.equal(mimicGroundHex(null, 1, 0), null);
});

test('Standard View: every scheme and pattern draws, crossfading two patterns, the beast untouched; its own look draws today\'s colours', () => {
  const calls = { ops: 0, fills: new Set() }, grad = { addColorStop() {} };
  const t = { canvas: { width: 800, height: 600 }, globalAlpha: 1, fillStyle: '', strokeStyle: '', lineWidth: 1, createLinearGradient: () => grad, createRadialGradient: () => grad };
  const ctx = new Proxy(t, { get(o, k) { if (k in o) return o[k]; return () => { calls.ops++; }; }, set(o, k, v) { if (k === 'fillStyle') calls.fills.add(v); o[k] = v; return true; } });
  const opsOf = (id, now, ground = null, reduce = false) => { const e = { id, kind: MIMIC_KIND, x: 0, y: 0, hp: 1, maxHp: 1, scale: 1.3, facingX: 1, mimicHeading: { x: 1, y: 0 }, pack: { seq: 0 } }; mimicPools(e);
    const before = JSON.stringify(e); calls.ops = 0; drawMimicEye(ctx, e, 32, now, 0, 0, reduce ? { reduceMotion: true } : null, ground ? { width: 1, tiles: [{ kind: ground }] } : null); assert.equal(JSON.stringify(e), before); return calls.ops; };
  const base = opsOf('own', 1000, null, true);
  for (let i = 0; i < MIMIC_SKIN.palettes.length; i++) { let id = null, n = 0; for (let j = 0; j < 600 && !id; j++) for (let s = 1; s < 25; s++) if (mimicSkinPick('p' + j, 's' + s) === i) { id = 'p' + j; n = s; break; }
    const ops = opsOf(id, (n * 14 + 4) * 1000); assert.ok(ops > 50 && ops < base * 2, `${MIMIC_SKIN.palettes[i].id}: ${ops} ops (own ${base})`); }
  calls.fills.clear(); opsOf('own', 1000, null, true); assert.ok(calls.fills.has('hsl(112.0, 62.0%, 44.0%)') || [...calls.fills].some((f) => /^hsl\(1[0-2]\d/.test(f)), 'its own green');
  // mid-fade from bands to a palette with another pattern: both patterns drawn
  let id = null, n = 0; for (let j = 0; j < 400 && !id; j++) for (let s = 2; s < 20; s++) if (mimicSkinPick('c' + j, 's' + (s - 1)) === 0 && mimicSkinPick('c' + j, 's' + s) === 1) { id = 'c' + j; n = s; break; }
  const e = { id, kind: MIMIC_KIND, x: 0, y: 0, hp: 1, maxHp: 1, scale: 1.3, facingX: 1, mimicHeading: { x: 1, y: 0 }, pack: { seq: 0 } }; mimicPools(e); const at = mimicSkinSlot(id, n * 14 + 4).at;
  drawMimicEye(ctx, e, 32, (at - 2) * 1000, 0, 0, null); calls.ops = 0; drawMimicEye(ctx, e, 32, (at + .3) * 1000, 0, 0, null); const fadeOps = calls.ops;
  calls.ops = 0; drawMimicEye(ctx, e, 32, (at + 3) * 1000, 0, 0, null); assert.ok(fadeOps > calls.ops, 'mid-fade draws both patterns and the shimmer');
});

test('Close View: vertex colours repainted in place (no new mesh); its own look is the built colours exactly; budgets kept', () => {
  assert.ok(MIMIC_SKELETON.count <= BEAST_SLOT.maxBones);
  for (const tier of ['full', 'balanced', 'low']) { const m = mimicMesh(tier); assert.ok(m.triangles <= BEAST_SLOT.triangles[tier], `${tier} ${m.triangles}`); assert.ok(m.paint && m.paint.orig.length === m.colors.length); }
  const m = mimicMesh('full'), P = m.paint, K = mimicSkinMemory();
  const find = (want) => { for (let j = 0; j < 600; j++) for (let s = 1; s < 25; s++) if (mimicSkinPick('v' + j, 's' + s) === want) return { id: 'v' + j, n: s }; return null; };
  const ember = find(1); mimicSkinTick(K, ember.id, (ember.n * 14 + 4) * 1000, null);
  const stamp = P.stamp; assert.equal(paintMimicMesh(m, K), true); assert.equal(P.stamp, stamp + 1); assert.equal(paintMimicMesh(m, K), false, 'unchanged: no repaint'); assert.equal(P.stamp, stamp + 1);
  let changed = 0, fixedSame = true; for (let i = 0; i < m.vertexCount; i++) { const o = i * 3, d = Math.abs(m.colors[o] - P.orig[o]) + Math.abs(m.colors[o + 1] - P.orig[o + 1]) + Math.abs(m.colors[o + 2] - P.orig[o + 2]);
    if (d > .02) changed++; if (P.role[i] === 0 && d > 1e-6) fixedSame = false; }
  assert.ok(changed > m.vertexCount * .5, `${changed} of ${m.vertexCount} recoloured`); assert.ok(fixedSame, 'the tongue, mouth and eyes keep their colours');
  for (let i = 0; i < m.vertexCount * 3; i++) assert.ok(m.colors[i] >= -1e-6 && m.colors[i] <= 1 + 1e-6);
  const own = mimicSkinMemory(); mimicSkinTick(own, 'own', 1000, null); paintMimicMesh(m, own); assert.deepEqual(Array.from(m.colors), Array.from(P.orig), 'its own look: the built colours');
  // sampling: the frame's mesh is the tier's own (never rebuilt), the band rings fade out with a pattern that is not bands
  const tr = createMimicTrack(), e = { id: ember.id, kind: MIMIC_KIND, x: 0, y: 0, hp: 1, maxHp: 1, scale: 1.3, facingX: 1, mimicHeading: { x: 1, y: 0 }, pack: { seq: 0 } };
  let F = null; for (let i = 0; i < 5; i++) F = sampleMimic(tr, e, { x: 0, y: 0, z: 0, scale: 1.3, now: (ember.n * 14 + 4) * 1000 + i * 33, reduce: false, tier: 'full', target: null, dead: false });
  assert.equal(F.mesh, mimicMesh('full')); assert.equal(F.emitA[0], 0); assert.equal(F.emitA[1], 0);
  const tr2 = createMimicTrack(); for (let i = 0; i < 5; i++) F = sampleMimic(tr2, { ...e, id: 'own' }, { x: 0, y: 0, z: 0, scale: 1.3, now: 1000 + i * 33, reduce: false, tier: 'full', target: null, dead: false });
  assert.ok(F.emitA[0] > .9, 'its own bands');
});

test('Close View GL: a repainted mesh re-sends its colours once per change, in one buffer write', () => {
  let subs = 0, datas = 0; const gl = { ARRAY_BUFFER: 1, ELEMENT_ARRAY_BUFFER: 2, STATIC_DRAW: 3, FLOAT: 4, NO_ERROR: 0, createVertexArray: () => ({}), createBuffer: () => ({}), bindVertexArray() {}, bindBuffer() {},
    bufferData() { datas++; }, bufferSubData() { subs++; }, enableVertexAttribArray() {}, vertexAttribPointer() {}, getError: () => 0, isContextLost: () => false };
  const s = { meshes: new Map(), program: { A: {} }, uploadBytes: 0, failed: false }, m = mimicMesh('low');
  assert.equal(prepareBeastMesh(gl, s, m), true); assert.equal(datas, 2); assert.equal(subs, 0);
  prepareBeastMesh(gl, s, m); assert.equal(subs, 0, 'nothing changed: nothing sent');
  m.paint.stamp++; prepareBeastMesh(gl, s, m); prepareBeastMesh(gl, s, m); assert.equal(subs, 1, 'one write for the change'); assert.equal(datas, 2);
});

// ------------------------------------------------------------------------------------------------ signature moves (Tim, 2026-12-07)
const SIG = Object.keys(MIMIC_SKIN.moves);
test('signature moves: its own moves, 4 or 5 of them, no two sharing a skin; copies and borrowed forms have none', () => {
  assert.ok(SIG.length >= 4 && SIG.length <= 5, SIG.join());
  const borrowed = new Set([...Object.values(MIMIC_FORMS).flatMap((R) => R.moves), ...Object.values(MIMIC_COPY_MOVES).flat()]);
  for (const m of SIG) { assert.ok(MIMIC_ATTACKS[m] && MIMIC_PICKED.includes(m), `${m} is its own move`); assert.ok(!borrowed.has(m), `${m} is not a copy or a form's`);
    const R = MIMIC_SKIN.moves[m]; assert.ok(MIMIC_SKIN.palettes.some((p) => p.id === R.palette) && R.palette !== 'own', m); assert.ok(MIMIC_SKIN.patterns.includes(R.pattern), m); }
  assert.equal(new Set(SIG.map((m) => MIMIC_SKIN.moves[m].palette)).size, SIG.length, 'no two share a palette');
  assert.equal(new Set(SIG.map((m) => `${MIMIC_SKIN.moves[m].palette}:${MIMIC_SKIN.moves[m].pattern}`)).size, SIG.length, 'no two share a skin');
  assert.equal(mimicSkinSignature('mimicCombo'), false); assert.equal(mimicSkinSignature(null), false);
});
test('signature moves: each start always gives that move\'s skin, for every id, seed and moment; held through the move, then the clock again', () => {
  noRandom(() => { for (const m of SIG) { const want = mimicSkinSignature(m), P = MIMIC_SKIN.palettes[want.idx];
    for (let j = 0; j < 40; j++) { const id = `${['mimicEye', 'world-beast:mimicEye', 'seed'][j % 3]}:${j * 7919}`, K = mimicSkinMemory(), t0 = 5000 + j * 3373;
      mimicSkinTick(K, id, t0, 10 + j, false, j % 2 ? '#2a4a2b' : null, null); // as it was, whatever that is
      for (let t = 0; t <= 1000; t += 50) mimicSkinTick(K, id, t0 + 100 + t, 11 + j, false, null, m);
      const o = K.out; assert.equal(o.idx, want.idx, `${m} ${id}`); assert.equal(o.pb, want.p); assert.equal(o.k, 1); assert.ok(Math.abs((((o.h - P.body[0]) % 360) + 540) % 360 - 180) < 1e-6 && Math.abs(o.l - P.body[2]) < 1e-9, `${m} ${o.h} ${o.l}`);
      assert.equal(MIMIC_SKIN.patterns[o.pb], MIMIC_SKIN.moves[m].pattern); } }
    // held through a long move across slot changes; `after` s past its end the clock changes it again
    const m = 'mimicUpheaval', id = 'hold', K = mimicSkinMemory(); mimicSkinTick(K, id, 1000, 1, false, null, null);
    for (let t = 1100; t < 60000; t += 100) { mimicSkinTick(K, id, t, 2, false, null, m); assert.equal(K.out.idx, mimicSkinSignature(m).idx, `held at ${t}`); }
    for (let t = 60000; t < 60000 + MIMIC_SKIN.after * 1000 - 100; t += 100) { mimicSkinTick(K, id, t, 2, false, null, null); assert.equal(K.to.idx, mimicSkinSignature(m).idx, `waits after the move ${t}`); }
    const key0 = K.key; mimicSkinTick(K, id, 60000 + MIMIC_SKIN.after * 1000 + 100, 2, false, null, null); assert.notEqual(K.key, key0, 'the clock resumes');
    // reduced motion: at once
    const Kr = mimicSkinMemory(); mimicSkinTick(Kr, id, 1000, 1, true); const r = mimicSkinTick(Kr, id, 1050, 2, true, null, 'mimicLasers'); assert.equal(r.idx, mimicSkinSignature('mimicLasers').idx); assert.equal(r.k, 1); assert.equal(r.shimmer, 0); });
});
test('signature moves: other moves still roll moveShare; over an hour with fights its own look is still the most common', () => {
  const K = mimicSkinMemory(); let changes = 0; mimicSkinTick(K, 'roll', 0, 0, false, null, null); let key = K.key, n = 0;
  for (let seq = 1; seq <= 3000; seq++) { const t = seq * 5; mimicSkinTick(K, 'roll', t, seq, false, null, 'mimicCombo'); if (K.key !== key) { changes++; key = K.key; } n++; } // 5 ms apart: no slot change between
  assert.ok(Math.abs(changes / n - MIMIC_SKIN.moveShare) < .03, `${changes}/${n}`);
  for (const id of ['a', 'world-beast:mimicEye:0', 'zz']) { const H = mimicSkinMemory(), c = new Map(); let seq = 0, mv = null, until = 0;
    for (let t = 0; t < 3600e3; t += 100) { if (t % 300e3 < 60e3 && t % 4000 === 0) { seq++; mv = MIMIC_PICKED[(seq * 5 + id.length) % MIMIC_PICKED.length]; until = t + 2500; } // a minute's fight in every five, a move every 4 s
      const o = mimicSkinTick(H, id, t, seq, false, '#2a4a2b', t < until ? mv : null); c.set(o.idx, (c.get(o.idx) || 0) + 1); }
    for (const [k, v] of c) if (k !== 0) assert.ok(v < c.get(0), `${id}: scheme ${k} (${v}) under its own (${c.get(0)})`); }
});
