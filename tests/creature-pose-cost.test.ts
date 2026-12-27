// Ordinary creatures' per-frame posing cost (2026-11-28): Close View re-writes every ordinary creature on the CPU every frame (up
// to MODEL_LIMIT of them, in packs). Tim asked for the Wayfarer's trim (release 1082: hoisted reads, a small vertex function,
// uniform shapes) to be applied to the monsters, unchanged in look. These guard the drawn bytes and the hot loop's shape.
import { CLOSE_VIEW_CANOPY_KINDS } from '../src/close-view-canopy-models.ts';
import { CLOSE_VIEW_ANGEL_KINDS } from '../src/close-view-angel-models.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { writeCloseViewModel, CREATURE_POSE, MODEL_FLOATS, MODEL_MAX_VERTICES, modelSupported } from '../src/close-view-models.ts';
import { MOTION_STATE_FLOATS } from '../src/creature-motion.ts';
import { blendActs, ACT_BLEND, smooth } from '../src/close-view-beast-rig.ts';

const src = fs.readFileSync(new URL('../src/close-view-models.ts', import.meta.url), 'utf8');
const block = (text, from) => { let depth = 0; const j = text.indexOf('{', from); for (let k = j; k < text.length; k++) { if (text[k] === '{') depth++; else if (text[k] === '}' && --depth === 0) return text.slice(j, k + 1); } throw new Error('unbalanced'); };
const body = (name) => { const i = src.indexOf(`function ${name}(`); assert.ok(i >= 0, name); return block(src, i); };

// A deterministic spread of every ordinary creature's poses: walking, winding up, every pack phase and family, hit reactions,
// guards, dodges, falls, palettes, reduced motion. (The actor fields are the ones close-view.ts hands over.)
function actors(kind, n) {
  let seed = 977 + kind.length * 131 + kind.charCodeAt(0); const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  const fams = ['bite', 'stab', 'sweep', 'slam', 'beam', 'charge', 'ranged', 'curse', 'teleport', 'leap', 'burrow', 'dive', 'summon', 'inhale', 'howl'];
  const phases = ['windup', 'track', 'strike', 'active', 'recover', 'erupt', 'lock', 'travel'], poses = ['idle', 'walk', 'walk', 'windup', 'attack', 'semantic', 'semantic', 'death', 'hit', 'idle'];
  const motion = new Float32Array(MOTION_STATE_FLOATS), list = [];
  for (let i = 0; i < n; i++) {
    const pose = poses[i % poses.length], sem = pose === 'semantic';
    list.push({ kind, x: 3 + rnd(), y: 4 + rnd(), z: .2 * rnd(), yaw: rnd() * 6.28, phase: rnd() * 12, pace: i % 3 ? rnd() : 0, pose, amount: rnd(), turn: rnd() * 2 - 1, reduceMotion: i % 11 === 0,
      scale: .8 + rnd() * .5, stagger: i % 13 === 0 ? rnd() : 0, effectTime: 1e5 + i * 16.7, walkerGesture: rnd(), palette: i % 5, watched: i % 4 === 0,
      action: sem ? ['bite', 'clawSweep', 'leapSlam', 'burrowAmbush', 'blinkStrike', 'prismBeam'][i % 6] : null, actionFamily: sem ? fams[i % fams.length] : null, actionPhase: sem ? phases[i % phases.length] : undefined, actionProgress: rnd(),
      rootAttack: ['bite', 'lunge', 'slam', ''][i % 4], attackReach: 1 + rnd(), eliteWindup: i % 17 === 0 ? rnd() : 0, eliteActive: 0, stillness: rnd() * (i % 2),
      flinch: i % 5 === 0 ? rnd() : 0, reeling: i % 19 === 0, hitReact: i % 7 === 0 ? rnd() : 0, blow: i % 7 === 0 ? rnd() : undefined, grounded: true,
      impactFlash: i % 9 === 0 ? rnd() : 0, hitX: rnd() - .5, hitY: rnd() - .5, guard: i % 6 === 0 ? rnd() : 0, dodge: i % 8 === 0 ? rnd() : 0, dodgeSide: 1, feint: i % 10 === 0 ? rnd() : 0, feintSide: -1,
      alert: i % 4 === 0 ? rnd() : 0, arrive: i % 15 === 0 ? rnd() : 0, arriveStyle: '', heavy: i % 3 === 0, comboStep: i % 4, spent: 0, seed: (i * 7919) % 100000, accel: rnd() - .5,
      motionState: motion, motionDetail: i % 3, alpha: .7 + .3 * rnd(), shadow: i % 23 === 0, poison: i % 29 === 0, attachments: null, muzzleOut: null });
  }
  return list;
}
const KINDS = [...Object.keys(CREATURE_POSE.kinds).filter((k) => modelSupported(k) && !CLOSE_VIEW_CANOPY_KINDS.includes(k) /* great trees, round 6: the canopy creatures came after the pin (great-tree-polish.test.ts covers them) */ && !CLOSE_VIEW_ANGEL_KINDS.includes(k) /* the Skylands' angels came after it too (sky-angels.test.ts covers them) */), 'voidWalker'];

test('every ordinary creature draws the same bytes as before the trim (positions, normals, colours and alpha, Float32)', () => {
  const out = new Float32Array(MODEL_MAX_VERTICES * MODEL_FLOATS), all = createHash('sha256');
  let vertices = 0;
  for (const kind of KINDS) for (const actor of actors(kind, 90)) {
    const n = writeCloseViewModel(out, 0, actor); all.update(String(n)); all.update(Buffer.from(out.buffer, 0, n * 4)); vertices += n / MODEL_FLOATS;
  }
  assert.ok(KINDS.length >= 50 && vertices > 2e6, `${KINDS.length} kinds, ${vertices} vertices`);
  // Pinned from the code before the trim (main at release 1088). A deliberate change to a creature's art or motion moves it.
  assert.equal(all.digest('hex'), '993250361dd2a87d754e9aebe125dc8b0a9c0b5418274eec851085ef5e905ba7');
});

test('the vertex loop reads only locals: no actor, part or scratch-record loads, no allocation, per vertex', () => {
  const w = body('writePartVertices'), head = 'for (let i = 0; i < mesh.length; i += MESH_FLOATS)', i = w.indexOf(head);
  assert.ok(i >= 0); const loop = block(w, i).replace(/\/\/[^\n]*/g, ''); // (code only: comments name the tables they follow)
  assert.doesNotMatch(loop, /\b(V|B|actor|PART_VX|BEND_FRAME|CREATURE_MOTION)\./, 'no record or actor loads inside the vertex loop');
  assert.doesNotMatch(loop, /=>|function\b|new \w|\[\s*\]|\{\s*\}/, 'no closure, array or object made per vertex');
  // the part loop of writeCloseViewModel reads the actor once per model, not once per part
  const m = body('writeCloseViewModel'), p = m.indexOf('for (const { mesh, swing:sourceSwing');
  assert.ok(p >= 0); assert.doesNotMatch(block(m, p), /\bactor\./, 'no actor loads per part');
  assert.match(m, /offset = writePartVertices\(out, offset, mesh, V\);/);
});

test('the scratch record keeps one shape: every field the frame sets is declared up front', () => {
  const i = src.indexOf('const PART_VX = {'); assert.ok(i >= 0);
  const declared = new Set([...block(src, i).matchAll(/(\w+):/g)].map((x) => x[1]));
  const set = new Set([...src.matchAll(/\bV\.(\w+) =/g)].map((x) => x[1]));
  assert.ok(set.size >= 50, `${set.size} fields set`);
  for (const f of set) assert.ok(declared.has(f), `PART_VX.${f} declared`);
  for (const f of declared) assert.ok(set.has(f), `PART_VX.${f} set every frame`);
});

test('blendActs is the crossfade the beasts wrote inline, exactly (the same pose and clock for any keys, gaps and snaps)', () => {
  const n = 7, inline = (tr, key, V, now, gapMs, blendMs, snap) => { // the block as the Giant, Stag, Turtle, Knight, Questing Beast, Gaunt and Walker had it
    if (tr.key === '' || !(gapMs <= blendMs) || snap) { if (key !== tr.key) tr.blendAt = -Infinity; tr.shown.set(V); tr.from.set(V); tr.key = key; }
    else if (key !== tr.key) { tr.from.set(tr.shown); tr.blendAt = now; tr.key = key; }
    const blend = tr.blendAt === -Infinity ? 1 : smooth((now - tr.blendAt) / blendMs);
    for (let k = 0; k < n; k++) tr.shown[k] = tr.from[k] + (V[k] - tr.from[k]) * blend;
  };
  const track = () => ({ key: '', blendAt: -Infinity, from: new Float64Array(n), shown: new Float64Array(n) });
  let seed = 5; const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  for (let run = 0; run < 40; run++) {
    const a = track(), b = track(), V = new Float64Array(n); let now = 1000 + run, at = NaN;
    for (let f = 0; f < 300; f++) {
      now += rnd() < .05 ? 400 * rnd() : 16.7 * (1 + rnd()); const gapMs = Number.isFinite(at) ? now - at : Infinity; at = now;
      for (let k = 0; k < n; k++) V[k] = Math.sin(f * .1 + k) * (1 + run * .1);
      const key = ['move', 'swing:1', 'swing:2', 'roar'][Math.floor(f / 23 + run) % 4], snap = rnd() < .02, blendMs = 180 + run;
      inline(a, key, V, now, gapMs, blendMs, snap); blendActs(b, key, V, n, now, gapMs, blendMs, snap);
      assert.equal(b.key, a.key); assert.ok(Object.is(b.blendAt, a.blendAt)); assert.deepEqual(b.shown, a.shown); assert.deepEqual(b.from, a.from);
    }
  }
});

// The six beasts that kept their own crossfade until 2026-11-28 now call blendActs with an ACT_BLEND variant. Each old block is
// copied here as it was in its beast file; the helper with that variant must leave the same track and the same pose, bit for bit,
// and each option must matter (turning it off diverges), so this test cannot pass with an option ignored.
const N = 7;
const OLD_BLOCKS = {
  // Ashen and Grove Moth, Stalker (W for V), Tremor Worm (into W6): a gap of four blends still blends, a reset always ends a blend
  lenient(tr, key, V, now, gapMs, G, out) {
    if (tr.key === '' || !(gapMs <= G.blendMs * 4)) { tr.shown.set(V); tr.from.set(V); tr.key = key; tr.blendAt = -Infinity; }
    else if (key !== tr.key) { tr.from.set(tr.shown); tr.blendAt = now; tr.key = key; }
    const blend = tr.blendAt === -Infinity ? 1 : smooth((now - tr.blendAt) / G.blendMs);
    for (let k = 0; k < N; k++) out[k] = tr.from[k] + (V[k] - tr.from[k]) * blend;
  },
  // Spino Rex: the same, and a finished blend restarts from the act's own vector
  lenientSettle(tr, key, V, now, gapMs, G) {
    if (tr.key === '' || !(gapMs <= G.blendMs * 4)) { tr.shown.set(V); tr.from.set(V); tr.key = key; tr.blendAt = -Infinity; }
    else if (key !== tr.key) { tr.from.set(tr.shown); tr.blendAt = now; tr.key = key; }
    const blend = tr.blendAt === -Infinity ? 1 : smooth((now - tr.blendAt) / G.blendMs);
    for (let k = 0; k < N; k++) tr.shown[k] = tr.from[k] + (V[k] - tr.from[k]) * blend;
    if (blend >= 1) tr.from.set(V);
  },
  // Listener: a gap of one blend, a jump snaps, and a reset always ends a blend
  hardReset(tr, key, V, now, gapMs, G, out, snap) {
    if (tr.key === '' || !(gapMs <= G.blendMs) || snap) { tr.shown.set(V); tr.from.set(V); tr.key = key; tr.blendAt = -Infinity; }
    else if (key !== tr.key) { tr.from.set(tr.shown); tr.blendAt = now; tr.key = key; }
    const blend = tr.blendAt === -Infinity ? 1 : smooth((now - tr.blendAt) / G.blendMs);
    for (let k = 0; k < N; k++) tr.shown[k] = tr.from[k] + (V[k] - tr.from[k]) * blend;
  },
  // Crimson Tyrant and Doom Chaser: a pose inside an attack blends over its own time (poseBlendMs)
  perAct(tr, key, V, now, gapMs, G, out, snap, pose) {
    if (tr.key === '' || !(gapMs <= G.blendMs)) { if (key !== tr.key) tr.blendAt = -Infinity; tr.shown.set(V); tr.from.set(V); tr.key = key; }
    else if (key !== tr.key) { tr.from.set(tr.shown); tr.blendAt = now; tr.blendFor = G.poseBlendMs[pose] || G.blendMs; tr.key = key; }
    const blend = tr.blendAt === -Infinity ? 1 : smooth((now - tr.blendAt) / (tr.blendFor || G.blendMs));
    for (let k = 0; k < N; k++) tr.shown[k] = tr.from[k] + (V[k] - tr.from[k]) * blend;
  },
};
const CASES = [ // the variant, its old block, whether it writes elsewhere (the worm) or snaps (the listener), and the options that must matter
  { name: 'moth / stalker', opt: ACT_BLEND.lenient, old: OLD_BLOCKS.lenient, matter: ['gapBlends'] },
  { name: 'worm', opt: ACT_BLEND.lenient, old: OLD_BLOCKS.lenient, out: true, matter: ['gapBlends', 'out'] },
  { name: 'spino', opt: ACT_BLEND.lenientSettle, old: OLD_BLOCKS.lenientSettle, matter: ['gapBlends', 'settle'] },
  { name: 'listener', opt: ACT_BLEND.hardReset, old: OLD_BLOCKS.hardReset, snap: true, matter: ['resetBlend'] },
  { name: 'dragon', opt: ACT_BLEND.perAct, old: OLD_BLOCKS.perAct, matter: ['perAct'] },
];
// One seeded fight's worth of frames: steady and uneven frames, gaps inside one blend, inside four and beyond, act changes, snaps.
function crossfadeRun(c, run, opt, shownForOut = false) { // shownForOut: the worm's W6 ignored (broken on purpose)
  let seed = 11 + run * 7; const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  const G = { blendMs: 110 + run * 3, poseBlendMs: { hang: 320, dive: 200, land: 70 } };
  const track = () => ({ key: '', blendAt: -Infinity, blendFor: 0, from: new Float64Array(N), shown: new Float64Array(N) });
  const a = track(), b = track(), V = new Float64Array(N), outA = new Float64Array(N), outB = new Float64Array(N);
  let now = 1000 + run, at = NaN, same = true;
  for (let f = 0; f < 400; f++) {
    now += rnd() < .06 ? 700 * rnd() : 16.7 * (1 + rnd()); const gapMs = Number.isFinite(at) ? now - at : Infinity; at = now;
    for (let k = 0; k < N; k++) V[k] = Math.sin(f * .13 + k * 1.7) * (1 + run * .1) + rnd() * 1e-3;
    const pose = ['move', 'hang', 'dive', 'land', 'roar'][Math.floor(f / 7 + run) % 5], key = `${pose}:${Math.floor(f / 35)}`, snap = !!c.snap && rnd() < .08;
    c.old(a, key, V, now, gapMs, G, c.out ? outA : a.shown, snap, pose);
    const actMs = G.poseBlendMs[pose] || G.blendMs, out = c.out && !shownForOut ? outB : b.shown;
    blendActs(b, key, V, N, now, gapMs, G.blendMs, snap, opt, out, actMs);
    same &&= b.key === a.key && Object.is(b.blendAt, a.blendAt) && Object.is(b.blendFor, a.blendFor)
      && Buffer.from(b.shown.buffer).equals(Buffer.from(a.shown.buffer)) && Buffer.from(b.from.buffer).equals(Buffer.from(a.from.buffer))
      && (!c.out || Buffer.from(outB.buffer).equals(Buffer.from(outA.buffer)));
  }
  return same;
}

test('blendActs with each ACT_BLEND variant is the crossfade its beasts wrote inline, bit for bit, and every option matters', () => {
  assert.ok(Object.isFrozen(ACT_BLEND) && Object.values(ACT_BLEND).every(Object.isFrozen));
  for (const c of CASES) {
    for (let run = 0; run < 30; run++) assert.ok(crossfadeRun(c, run, c.opt), `${c.name}: run ${run} differs from the old block`);
    for (const option of c.matter) { // broken on purpose: the option off (or the out array ignored) must change something
      const broken = option === 'out' ? c.opt : { ...c.opt, [option]: option === 'gapBlends' ? 1 : !c.opt[option] };
      let diverged = false;
      for (let run = 0; run < 30 && !diverged; run++) diverged = !crossfadeRun(c, run, broken, option === 'out');
      assert.ok(diverged, `${c.name}: turning ${option} off went unnoticed`);
    }
  }
});

test('the shared crossfade is ACT_BLEND.shared, and its callers pass nothing more', () => {
  assert.deepEqual({ ...ACT_BLEND.shared }, { gapBlends: 1, resetBlend: false, settle: false, perAct: false });
  for (const beast of ['giant', 'stag', 'turtle', 'knight', 'questing', 'duelist', 'walker']) {
    const s = fs.readFileSync(new URL(`../src/close-view-beast-${beast}.ts`, import.meta.url), 'utf8');
    assert.match(s, /blendActs\(tr, key, V, \w+, now, gapMs, G\.blendMs(, jumped)?\);/, beast);
  }
  for (const [beast, variant] of [['moth', 'lenient'], ['stalker', 'lenient'], ['worm', 'lenient'], ['spino', 'lenientSettle'], ['listener', 'hardReset'], ['dragon', 'perAct']]) {
    const s = fs.readFileSync(new URL(`../src/close-view-beast-${beast}.ts`, import.meta.url), 'utf8');
    assert.ok(s.includes(`ACT_BLEND.${variant}`), `${beast} uses ACT_BLEND.${variant}`);
    assert.ok(!/tr\.blendAt = now/.test(s), `${beast} keeps no inline crossfade`);
  }
});
