// Phone performance audit (Tim, 2026-12-12: "consistent, AAA-feeling play on phones: no frame drops, no slowdowns, no quality
// loss"). Presentation and performance only. These hold the audit's fixes:
// 1. hypot2/hypot3/hypot4 (close-view-mesh.ts): Math.hypot without V8's per-call argument array, bit for bit the same numbers;
//    the Close View hero sampler, the held gear, the camera and the light maths use them.
// 2. The hero sampler (the player, and every Fire Lord flame clone) and a clone's re-pose stay inside an allocation budget,
//    measured in a fresh process (was about 20 KB a sample for her, 37 KB for him; 245 KB a frame for ten clones).
// 3. spellRunning and inOwnField (spell-clone.ts) answer exactly as before without building the effect list.
// 4. Close View's Echo ribbons emit exactly what the old list-and-object version emitted, allocating no points.
// 5. A flame clone's held gear reads the clone frame's own socket arrays (the dead re-assignment after a comment is gone).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { hypot2, hypot3, hypot4 } from '../src/close-view-mesh.ts';
import { ownSpellFx, spellRunning, inOwnField, shadowCloneActive } from '../src/spell-clone.ts';
import { closeViewEchoRibbons, CLOSE_VIEW } from '../src/close-view.ts';
import { primaryVisualStage } from '../src/action-motion.ts';
import { SPELLS } from '../src/items.ts';
import { FIELD } from '../src/lattice-fields.ts';
import { LIFT_PER_LEVEL } from '../src/landscape.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
// a small deterministic generator (mulberry32)
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

test('hypot2, hypot3 and hypot4 return exactly what Math.hypot returns (magnitudes, zeros, NaN, Infinity), bit for bit', () => {
  const R = rng(1281), SPECIAL = [0, -0, NaN, Infinity, -Infinity, 5e-324, 1e-300, 1e300, 1, -1];
  const v = () => { const k = R(); return k < .08 ? SPECIAL[Math.floor(R() * SPECIAL.length)] : (R() - .5) * 10 ** Math.floor(R() * 40 - 20); };
  let n = 0;
  for (let i = 0; i < 200000; i++) {
    const a = v(), b = v(), c = v(), d = v();
    assert.ok(Object.is(hypot2(a, b), Math.hypot(a, b)), `hypot2(${a}, ${b})`);
    assert.ok(Object.is(hypot3(a, b, c), Math.hypot(a, b, c)), `hypot3(${a}, ${b}, ${c})`);
    assert.ok(Object.is(hypot4(a, b, c, d), Math.hypot(a, b, c, d)), `hypot4(${a}, ${b}, ${c}, ${d})`); n += 3;
  }
  // the unit-scale values the hero and camera maths actually feed it
  for (let i = 0; i < 100000; i++) { const a = R() * 2 - 1, b = R() * 2 - 1, c = R() * 2 - 1; assert.ok(Object.is(hypot3(a, b, c), Math.hypot(a, b, c))); assert.ok(Object.is(hypot2(a, c), Math.hypot(a, c))); }
  assert.equal(n, 600000);
});

test('the Close View frame code calls hypot2/3/4, not Math.hypot (V8 boxes its arguments on every call); bake-time spreads may stay', () => {
  for (const f of ['close-view.ts', 'close-view-hero.ts', 'close-view-models.ts']) {
    const text = src(f), plain = (text.match(/Math\.hypot\((?!\.\.\.)/g) || []).length;
    assert.equal(plain, 0, `${f}: ${plain} Math.hypot calls with plain arguments`);
    assert.match(text, /import \{[^}]*hypot3[^}]*\} from '\.\/close-view-mesh\.ts'/, `${f} imports the replicas`);
  }
});

// A fresh process with a young generation large enough that nothing is collected while measuring: the heap's growth over a run
// is what was allocated (median of seven runs).
function measure(body: string) {
  const code = `import v8 from 'node:v8'; import fs from 'node:fs';
    const H = await import(${JSON.stringify(new URL('../src/close-view-hero.ts', import.meta.url).href)}), FC = await import(${JSON.stringify(new URL('../src/fire-clone-hero.ts', import.meta.url).href)}), T = await import(${JSON.stringify(new URL('../src/types.ts', import.meta.url).href)});
    const meta = JSON.parse(fs.readFileSync(new URL(${JSON.stringify(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url).href)}), 'utf8')), file = fs.readFileSync(new URL(${JSON.stringify(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url).href)}));
    const male = H.decodeCloseViewHero(meta, file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)), female = H.closeViewHeroBodyAsset(male, 'female');
    const per = (fn, iters) => { for (let i = 0; i < 400; i++) fn(i); const runs = []; for (let r = 0; r < 7; r++) { const a = v8.getHeapStatistics().used_heap_size; for (let i = 0; i < iters; i++) fn(i); runs.push((v8.getHeapStatistics().used_heap_size - a) / iters); } runs.sort((x, y) => x - y); return runs[3]; };
    ${body}`;
  return JSON.parse(execFileSync(process.execPath, ['--min-semi-space-size=64', '--max-semi-space-size=64', '--no-concurrent-recompilation' /* 2026-12-20 (Tim: fix the flake): optimise on the main thread, so the warm-up always ends with optimised code in place; on a busy CI runner the background compile could land after the measured runs began (reproduced with --concurrent-recompilation-delay=300: about 17-80 KB a sample) */, '--input-type=module', '-e', code], { encoding: 'utf8' }).trim().split('\n').pop()!);
}

test('allocation budget: one Close View hero sample (the player, a flame clone) and ten flame clones re-posed a frame', () => {
  const r = measure(`
    const out = {};
    for (const [name, asset] of [['her', female], ['him', male]]) {
      const st = H.createHeroPoseState(asset), fr = H.createHeroFrame(asset);
      const inp = { nowMs: 1e5, reducedMotion: false, x: 3, y: 4, groundZ: .3, liftZ: 0, yaw: 0, height: 1.3776, speed: 2, gaitPhase: 0, action: null, alpha: 1, tint: [1, 1, 1], hitFlash: 0, wayfarerKit: true, heldProfile: 'verge-cleaver', handProfile: 'verge-cleaver' };
      out[name] = per((i) => { inp.nowMs = 1e5 + i * 16; inp.gaitPhase = i / 10; inp.x = 3 + (i % 100) * .03; H.sampleCloseViewHero(asset, st, inp, fr); }, 400);
    }
    const save = T.freshSave(), pool = FC.createFireClonePool(), N = FC.FIRE_CLONE_HERO.pool; let now = 1000;
    const specs = Array.from({ length: N }, (_, i) => ({ source: { i } })), outs = Array.from({ length: N }, (_, i) => ({ x: i + .5, y: 2.5, heroLift: .5 + i * .07, yaw: .3, heroAlpha: .9, crouch: .1, tuck: .6, raise: .8, slam: i * .1, flash: i === 3 ? .5 : 0, burn: i === 5 ? .4 : 0, wings: .7 }));
    const D = { card() {}, vertex() {}, room() {}, rx: 1, ry: 0 }; let poses = 0, frames = 0;
    out.clones = per(() => { now += 16; FC.beginFireClones(pool, now, false, 'full'); for (let k = 0; k < N; k++) { outs[k].x += .001; outs[k].tuck = (now % 1000) / 1000; FC.admitFireClone(pool, female, specs[k], outs[k], 0, now, save); } FC.fireCloneDecals(pool, D); poses += pool.poses; frames++; }, 60);
    out.poses = poses / frames; out.sockets = pool.slots.every((q) => q.gear.leftSocket === q.frame.leftSocket && q.gear.rightSocket === q.frame.rightSocket);
    console.log(JSON.stringify(out));`);
  // before the audit: about 19,900 (her) and 37,000 (him) bytes a sample, and 244,000 a frame for ten clones (3.3 re-posed)
  assert.ok(r.her < 12000, `her sample: ${r.her} bytes`); assert.ok(r.him < 12000, `his sample: ${r.him} bytes`);
  assert.ok(r.poses >= 3, `clones re-posed a frame: ${r.poses}`); assert.ok(r.clones < 120000, `ten clones, ${r.poses.toFixed(1)} re-posed: ${r.clones} bytes a frame`);
  assert.equal(r.sockets, true, 'each clone\'s gear holds its own frame\'s socket arrays');
});

// ------------------------------------------------------------------------------------------------ spell-clone.ts
// the queries before the audit, verbatim (ownSpellFx's list, then .length and .some)
const oldSpellRunning = (game: any, now: number) => now < (game.aegisUntil || 0) || now < (game.boxingUntil || 0) || !!game.orbit || (game.shadowCloneActive(now) && !game.shadowClone.marginalia && !game.shadowClone.boxing) || game.ownSpellFx().length > 0;
const oldInOwnField = (game: any) => { const p = game.player, x = p.x + .5, y = p.y + .45; return game.ownSpellFx(true).some((e: any) => Math.hypot(e.x - x, e.y - y) <= e.radius); };
test('spellRunning and inOwnField answer exactly as the list-building versions did, effect list by effect list', () => {
  const R = rng(515), ids = Object.keys(SPELLS), long = ids.filter((id) => (SPELLS[id]?.lifetime || 0) >= FIELD.minLife), short = ids.filter((id) => !((SPELLS[id]?.lifetime || 0) >= FIELD.minLife));
  assert.ok(long.length && short.length);
  let running = 0, inside = 0;
  for (let k = 0; k < 4000; k++) {
    const effects: any[] = [];
    for (let i = Math.floor(R() * 7); i > 0; i--) effects.push({ id: R() < .1 ? `x${i}-vortex` : R() < .5 ? `fx${i}` : i, glyphHost: R() < .8 ? 'spell' : 'weapon', hostile: R() < .1, vortexPulse: R() < .1, delay: R() < .15 ? .2 : 0, life: R() < .9 ? R() : 0,
      radius: R() < .8 ? R() * 3 : 0, glyphSpell: R() < .5 ? long[Math.floor(R() * long.length)] : short[Math.floor(R() * short.length)], x: 5 + R() * 6, y: 5 + R() * 6 });
    const g: any = { effects: R() < .03 ? undefined : effects, player: { x: 7 + R() * 2, y: 7 + R() * 2 }, save: { lattice: { passives: [] } }, lastUpdateNow: 1000, shadowClone: null, orbit: null };
    g.ownSpellFx = (lingering = false) => ownSpellFx(g, lingering); g.shadowCloneActive = (now: number) => shadowCloneActive(g, now);
    const a = spellRunning(g, 1000), b = inOwnField(g);
    assert.equal(a, oldSpellRunning(g, 1000), `spellRunning, list ${k}`); assert.equal(b, oldInOwnField(g), `inOwnField, list ${k}`);
    if (a) running++; if (b) inside++;
  }
  assert.ok(running > 1000 && running < 3900 && inside > 300 && inside < 3500, `both answers seen (${running}, ${inside})`);
  const text = src('spell-clone.ts'), body = (head: string) => { const i = text.indexOf(head); assert.ok(i >= 0, head); return text.slice(i, text.indexOf('\n', i)); };
  for (const head of ['export function spellRunning(', 'export function inOwnField(', 'function anyOwnFx(']) assert.doesNotMatch(body(head), /\.filter\(|\.some\(|ownSpellFx\(/, `${head} builds no list`);
});

// ------------------------------------------------------------------------------------------------ close-view.ts Echo ribbons
// the ribbons before the audit, verbatim apart from Math.hypot (the same numbers): a filtered list and an object a point
function oldRibbons(g: any, map: any, quality = 'balanced', reduce = false, emit: any) {
  const K = CLOSE_VIEW.echoRibbon, cap = (K.cap as any)[quality] || K.cap.balanced, list = (g?.glyphVisuals || []).filter((v: any) => v?.kind === 'primaryEcho' && Number(v.life) > 0 && Number(v.max) > 0).slice(-cap);
  let paths = 0, vertices = 0;
  const valid = (q: any) => q && [q.x, q.y, q.dx, q.dy, q.range].every(Number.isFinite) && q.range > 0 && Math.hypot(q.dx, q.dy) > 1e-4 && (q.shape === 'thrust' || q.shape === 'arc' || q.shape === 'cone');
  const different = (m: any, q: any) => valid(m) && (Math.hypot(m.x - q.x, m.y - q.y) > .08 || Math.hypot(m.dx - q.dx, m.dy - q.dy) > .08 || m.shape !== q.shape || Math.abs(m.range - q.range) > .08 || (m.weaponKind === 'verge-cleaver' && (primaryVisualStage(m)?.kind === 'cleaver-four' || m.primaryStep !== 3)));
  const path = (q: any, memory: boolean, fade: number) => {
    if (!valid(q)) return;
    const d = Math.hypot(q.dx, q.dy), dx = q.dx / d, dy = q.dy / d, n = K.segments, shape = q.shape === 'thrust' ? 'thrust' : 'sweep', half = (Number(q.arc) || 100) * Math.PI / 360;
    const stage: any = memory ? primaryVisualStage(q) : null, step = stage?.step || (memory && q.primaryMotion == null ? Math.max(1, Math.min(3, Number(q.primaryStep) || 1)) : 0), offset = stage?.kind === 'cleaver-four' ? (stage.direction > 0 ? -.28 : .28) : step === 1 ? -.28 : step === 2 ? .28 : 0, angle = Math.atan2(dy, dx), start = angle - half + offset, end = angle + half + offset;
    const ground = q.support * LIFT_PER_LEVEL /* every test swing carries its support, on a map that is not the relief map */, width = (shape === 'thrust' ? K.width.thrust : K.width.sweep) * (memory ? .7 : 1), spec = memory ? K.memory : K.actual;
    const point = (i: number) => { const t = i / n, b = shape === 'thrust' ? angle : start + (end - start) * t, r = shape === 'thrust' ? .18 + (q.range - .18) * t : q.range, x = q.x + Math.cos(b) * r, y = q.y + Math.sin(b) * r, z = ground + K.height[0] + (K.height[1] - K.height[0]) * Math.sin(Math.PI * t), tx = shape === 'thrust' ? dx : -Math.sin(b), ty = shape === 'thrust' ? dy : Math.cos(b), w = width * (shape === 'thrust' ? (1 - t * .82) : (.72 + .28 * Math.sin(Math.PI * t))); return { x, y, z, nx: -ty * w, ny: tx * w }; };
    let a = point(0); for (let i = 1; i <= n; i++) { const b = point(i), alpha = Math.max(0, Math.min(1, fade)) * spec.alpha; emit(a.x + a.nx, a.y + a.ny, a.z, -1, -1, alpha, spec.color, 1); emit(b.x + b.nx, b.y + b.ny, b.z, 1, -1, alpha, spec.color, 1); emit(b.x - b.nx, b.y - b.ny, b.z, 1, 1, alpha, spec.color, 1); emit(a.x + a.nx, a.y + a.ny, a.z, -1, -1, alpha, spec.color, 1); emit(b.x - b.nx, b.y - b.ny, b.z, 1, 1, alpha, spec.color, 1); emit(a.x - a.nx, a.y - a.ny, a.z, -1, 1, alpha, spec.color, 1); vertices += 6; a = b; } paths++;
  };
  for (const v of list) { if (!valid(v.actual)) continue; const fade = Math.max(0, Number(v.life) / Number(v.max)); path(v.actual, false, fade); if (!reduce && different(v.memory, v.actual)) path(v.memory, true, fade); }
  return { paths, vertices };
}
test('Close View Echo ribbons: the same paths and vertices as the list version, for any mix of echoes; no point objects', () => {
  const R = rng(956), shapes = ['thrust', 'arc', 'cone', 'slam', undefined], map = { width: 32, height: 32, tiles: [] };
  const swing = () => ({ x: 2 + R() * 6, y: 2 + R() * 6, dx: R() * 2 - 1, dy: R() < .05 ? NaN : R() * 2 - 1, range: R() < .05 ? 0 : .5 + R() * 2, shape: shapes[Math.floor(R() * shapes.length)], arc: R() < .5 ? 60 + R() * 120 : undefined, support: R() * 2, primaryStep: 1 + Math.floor(R() * 3), weaponKind: R() < .3 ? 'verge-cleaver' : 'salvage-blade' });
  let vertices = 0;
  for (let k = 0; k < 600; k++) {
    const vis: any[] = []; for (let i = Math.floor(R() * 9); i > 0; i--) { const a = swing(); vis.push(R() < .15 ? { kind: 'cast', life: 1, max: 1 } : { kind: 'primaryEcho', life: R() < .1 ? 0 : R(), max: R() < .05 ? 0 : 1, actual: a, memory: R() < .4 ? a : swing() }); }
    const g = { glyphVisuals: R() < .05 ? undefined : vis }, quality = ['low', 'balanced', 'full', 'odd'][k % 4], reduce = k % 7 === 0;
    const now: number[] = [], before: number[] = [];
    const r1 = closeViewEchoRibbons(g, map, quality, reduce, (...a: number[]) => { now.push(...a); });
    const r0 = oldRibbons(g, map, quality, reduce, (...a: number[]) => { before.push(...a); });
    assert.deepEqual(r1, r0, `receipt ${k}`); assert.equal(now.length, before.length);
    for (let i = 0; i < now.length; i++) if (!Object.is(now[i], before[i]) && !(Number.isNaN(now[i]) && Number.isNaN(before[i]))) assert.fail(`list ${k}, value ${i}: ${now[i]} vs ${before[i]}`);
    vertices += r1.vertices;
  }
  assert.ok(vertices > 1000, `ribbons drawn (${vertices} vertices)`);
  const text = src('close-view.ts'), i = text.indexOf('export function closeViewEchoRibbons('), body = text.slice(i, text.indexOf('\n}\n', i));
  assert.doesNotMatch(body, /\.filter\(|\.slice\(|\.every\(|return \{x,y,z/, 'no list, no array and no point object per call');
});
