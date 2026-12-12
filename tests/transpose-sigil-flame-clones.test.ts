// Tim, 2026-12-12: (1) Transpose's seal hurts the foes inside it (a modest magic burn, a share of the seal's power scaling with
// Focus); (2) the seal is an arcane sigil (concentric rings turning against each other, rune rooms, no hexagram), cheap, still
// under reduced motion, without its secondary runes on the low tier; (3) Fire Lord's (was Pyromancer) fire clones are the
// Wayfarer's own body as spectral flame in both views, with a real leap (crouch-rise, tuck, slam), drawn at a bounded cost.
// (4) Tim's verdict on (3): "take the Wayfarer's model exactly, the same one the player is drawn with, then make it translucent and
// fiery": Close View poses each clone on the real hero mesh (fire-clone-hero.ts) and draws it with smooth (never dithered) alpha;
// Standard View gradient-maps her own sprite, at the clone's facing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import v8 from 'node:v8';
import { execFileSync } from 'node:child_process';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { WEAPON_ARTS, weaponArtsState, tickWeaponArts, sealTickDamage, sealFocusScale, sealRadius, MAGIC_DAMAGE_SOURCES } from '../src/weapon-arts.ts';
import { drawTransposeSigil, paintSigilLayer, SIGIL_LAYERS, TRANSPOSE_SIGIL } from '../src/transpose-sigil.ts';
import { PYROMANCER, pyroState, drawPyromancer } from '../src/pyromancer.ts';
import { flameClonePose, flameCloneFacing, FLAME_CLONE_VIEW } from '../src/flame-clone-view.ts';
import { FIRE_CLONE_HERO, createFireClonePool, beginFireClones, admitFireClone, fireCloneDecals, FIRE_CLONE_FRAGMENT_BODY, FIRE_CLONE_VERTEX_BODY } from '../src/fire-clone-hero.ts';
import { decodeCloseViewHero, closeViewHeroBodyAsset, createHeroPoseState, createHeroFrame, sampleCloseViewHero, FIRE_CLONE_POSE } from '../src/close-view-hero.ts';
import { fieldForm } from '../src/lattice-fields.ts';
import { writeCloseViewModel, MODEL_FLOATS, MODEL_MAX_VERTICES, CLOSE_VIEW_FIRE_CLONE } from '../src/close-view-models.ts';

const T = WEAPON_ARTS.arts.transpose, B = T.burn;

// A recording 2D context: counts every call, keeps the stroked segments (for the hexagram check) and never throws.
function mockCtx() {
  const calls = { n: 0, rotate: 0, drawImage: 0 }, segs = []; let at = null;
  const h = { get(_t, k) {
    if (k === 'calls') return calls; if (k === 'segs') return segs;
    if (k === 'canvas') return { width: 780, height: 1688 };
    if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} });
    if (k === 'getTransform') return undefined;
    return (...a) => { calls.n++; if (k === 'rotate') calls.rotate++; if (k === 'drawImage') calls.drawImage++;
      if (k === 'moveTo') at = [a[0], a[1]]; else if (k === 'lineTo') { if (at) segs.push([at[0], at[1], a[0], a[1]]); at = [a[0], a[1]]; } else if (k === 'beginPath') at = null; };
  }, set() { return true; } };
  return new Proxy({}, h);
}

// ---------------------------------------------------------------- 1. the burn
function stubGame(focus = 1) {
  const save = { stats: { Focus: focus } }, blows = [];
  const g = { save, player: { x: 10, y: 10, hp: 100 }, enemies: [], presentation: {}, orreryWhere: () => 'here',
    artBlow: (e, amount) => { blows.push([e.id, amount]); return amount; } };
  const K = weaponArtsState(g); K.where = 'here';
  return { g, K, blows };
}
const foe = (id, x, y) => ({ id, x, y, hp: 1e6, maxHp: 1e6 });
function laySeal(K, x, y, power, left = 6) { Object.assign(K.seal, { on: true, x, y, left, age: 0, power, tick: B.tick }); }

test('Transpose: the seal burns only the foes inside it, every tick, a share of its power', () => {
  const { g, K, blows } = stubGame(1);
  g.enemies.push(foe('in', 10, 10), foe('edge', 10 + T.radius - .6, 10), foe('out', 10 + T.radius + 1.5, 10));
  laySeal(K, 10.5, 10.45, 40);
  assert.equal(sealRadius(g), T.radius, 'the radius is read through the one helper');
  tickWeaponArts(g, B.tick * .9, 0, false); assert.equal(blows.length, 0, 'no tick before a full `tick`');
  tickWeaponArts(g, B.tick * .2, 0, false);
  assert.deepEqual(blows.map((b) => b[0]).sort(), ['edge', 'in'], 'inside only');
  const want = 40 * B.share * (1 + T.spellDamage); for (const [, a] of blows) assert.ok(Math.abs(a - want) < 1e-9, `share of the power at Focus 1, with her own seal's buff as she stands in it (${a} vs ${want})`);
  g.player.x = 40; K.linger = 0; for (let i = 0; i < 8; i++) tickWeaponArts(g, .1, 0, false); blows.length = 0; tickWeaponArts(g, B.tick, 0, false);
  for (const [, a] of blows) assert.ok(Math.abs(a - 40 * B.share) < 1e-9, `outside it, the bare share (${a})`); g.player.x = 10;
  assert.ok(want < 40 * .1, 'modest: under a tenth of the seal\'s power a tick');
  blows.length = 0; for (let i = 0; i < 10; i++) tickWeaponArts(g, .1, 0, false); // 1 s: two ticks
  assert.equal(blows.filter((b) => b[0] === 'in').length, 2, 'every .5 s');
  // a huge frame never banks a burst
  blows.length = 0; tickWeaponArts(g, 3, 0, false); assert.ok(blows.filter((b) => b[0] === 'in').length <= B.maxTicks);
});

test('Transpose: the burn scales with Focus, capped, and is magic the seal itself buffs', () => {
  assert.equal(sealFocusScale({ stats: { Focus: 1 } }), 1);
  assert.ok(Math.abs(sealFocusScale({ stats: { Focus: 11 } }) - (1 + 10 * B.focusPer)) < 1e-12);
  assert.equal(sealFocusScale({ stats: { Focus: 1e6 } }), 1 + B.focusMax, 'capped');
  assert.equal(sealFocusScale({}), 1, 'no stats: Focus 1');
  const a = stubGame(1), b = stubGame(21);
  for (const s of [a, b]) { s.g.enemies.push(foe('in', 10, 10)); laySeal(s.K, 10.5, 10.45, 50); }
  const da = sealTickDamage(a.g), db = sealTickDamage(b.g);
  assert.ok(db > da && Math.abs(db / da - (1 + 20 * B.focusPer)) < 1e-9, `Focus 21 burns ${1 + 20 * B.focusPer}x (${da} -> ${db})`);
  assert.equal(MAGIC_DAMAGE_SOURCES['transpose-seal'], 'own', 'listed as magic, its buff applied once by itself');
  for (const v of [da, db]) assert.ok(Number.isFinite(v) && v > 0);
});

test('Transpose: nothing after the seal ends; no power, no burn', () => {
  const { g, K, blows } = stubGame(5); g.enemies.push(foe('in', 10, 10));
  laySeal(K, 10.5, 10.45, 40, .3);
  for (let i = 0; i < 40; i++) tickWeaponArts(g, .1, 0, false);
  assert.equal(K.seal.on, false); assert.equal(blows.length, 0, 'it ended before its first tick: no blow');
  laySeal(K, 10.5, 10.45, 0); for (let i = 0; i < 20; i++) tickWeaponArts(g, .1, 0, false); assert.equal(blows.length, 0, 'no power: no burn');
  assert.equal(sealTickDamage(g, { on: false, power: 40 }), 0);
});

test('Transpose: in a real game the burn goes through the hit path and only hurts foes inside', () => {
  const s = freshSave(); s.seed = 'SEAL-BURN'; s.level = 20; Object.assign(s.stats, { Focus: 10 });
  const W = 30, g = new Game(s, 0);
  g.map = { ...g.map, width: W, height: W, exits: null, objects: [], enemySpawns: [], landscape: false, tiles: Array.from({ length: W * W }, (_, i) => ({ x: i % W, y: Math.floor(i / W), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; g.paused = false; g.projectiles = []; g.effects = []; Object.assign(g.player, { x: 5, y: 5, hp: 1e6, invulnerableUntil: 1e15 });
  const mk = (id, x, y) => Object.assign(createCombatant('rootBrute', x, y), { id, hp: 1e9, maxHp: 1e9, damage: 0, cooldown: 99, speed: 0, speedMultiplier: 1e-6, aggro: false, meleePatterns: [] });
  g.enemies = [mk('in', 6, 5), mk('out', 14, 5)];
  const K = weaponArtsState(g); K.where = g.orreryWhere(); Object.assign(K.seal, { on: true, x: 5.5, y: 5.45, left: 3, age: 0, power: 100, tick: B.tick });
  const input = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
  let t = 1000; for (let i = 0; i < 80; i++) { t += 50; g.update(.05, input, t); g.player.x = 5; g.player.y = 5; for (const e of g.enemies) { e.x = e.id === 'in' ? 6 : 14; e.y = 5; } }
  const [inn, out] = g.enemies; assert.ok(inn.hp < 1e9, 'the foe inside was burnt'); assert.equal(out.hp, 1e9, 'the foe outside was not');
  const after = inn.hp; for (let i = 0; i < 40; i++) { t += 50; g.update(.05, input, t); } assert.equal(inn.hp, after, 'the seal is gone: no more burn');
  assert.ok(Number.isFinite(inn.hp));
});

// ---------------------------------------------------------------- 2. the sigil
const C = WEAPON_ARTS.colors;
test('the sigil: cosmic and woven, no star polygon (no hexagram, pentagram or any long straight chord)', () => {
  const ctx = mockCtx(), R = 100;
  for (let i = 0; i < SIGIL_LAYERS.count; i++) paintSigilLayer(ctx, i, R, C);
  let star = 0, long = 0;
  for (const [x0, y0, x1, y1] of ctx.segs) {
    if (Math.hypot(x1 - x0, y1 - y0) > R * .25) long++; // the ribbons, arms and constellations are short steps; a star's chords are long
    const r0 = Math.hypot(x0, y0), r1 = Math.hypot(x1, y1); if (r0 < R * .2 || Math.abs(r0 - r1) > 1e-6) continue;
    let d = Math.abs(Math.atan2(y1, x1) - Math.atan2(y0, x0)); d = Math.min(d, Math.PI * 2 - d);
    if (Math.abs(d - Math.PI * 2 / 3) < .05 || Math.abs(d - Math.PI * 4 / 5) < .05 || Math.abs(d - Math.PI * 3 / 4) < .05) star++; // hexagram, pentagram, octagram chords
  }
  assert.equal(star, 0, 'no star-polygon chords'); assert.equal(long, 0, 'no long straight chords at all');
  assert.ok(ctx.segs.length > 200, 'the woven ribbons and spiral arms are smooth curves of many short steps');
  const src = readFileSync(new URL('../src/weapon-arts.ts', import.meta.url), 'utf8'), sig = readFileSync(new URL('../src/transpose-sigil.ts', import.meta.url), 'utf8');
  assert.ok(!/the hexagram/.test(src), 'the old hexagram path is gone'); assert.ok(!/cartouche/i.test(sig), 'the rune cartouches are gone (Tim)');
  assert.equal(TRANSPOSE_SIGIL.spin.outer * TRANSPOSE_SIGIL.spin.middle < 0, true, 'the outer and inner orbits turn opposite ways');
  assert.ok(TRANSPOSE_SIGIL.planets.length >= 2 && TRANSPOSE_SIGIL.moons.length >= 1, 'bodies ride the orbits');
});

test('the sigil draws in full, under reduced motion (no turning) and on the low tier (no secondary runes) without throwing', () => {
  const full = mockCtx(); assert.equal(drawTransposeSigil(full, 200, 300, 110, 2.5, 1, true, false, false, C), SIGIL_LAYERS.count);
  assert.ok(full.calls.rotate >= 3, 'its rings turn');
  const still = mockCtx(); assert.equal(drawTransposeSigil(still, 200, 300, 110, 2.5, 1, false, true, false, C), SIGIL_LAYERS.count); assert.equal(still.calls.rotate, 0, 'reduced motion: still');
  const low = mockCtx(); assert.equal(drawTransposeSigil(low, 200, 300, 110, 2.5, 1, false, false, true, C), SIGIL_LAYERS.count - 1, 'low: no dust or constellations');
  assert.equal(drawTransposeSigil(mockCtx(), 0, 0, 0, 1, 1, false, false, false, C), 0, 'nothing at no size');
  assert.equal(drawTransposeSigil(mockCtx(), 0, 0, 50, 1, 0, false, false, false, C), 0, 'nothing faded out');
});

// ---------------------------------------------------------------- 3. Fire Lord's clones
test('Fire Lord: the player-facing name (key, module and save field unchanged)', () => {
  assert.equal(PYROMANCER.name, 'Fire Lord'); assert.equal(fieldForm('field:pyromancer').name, 'Fire Lord');
  assert.equal(PYROMANCER.field, 'field:pyromancer'); assert.equal(PYROMANCER.key, 'pyromancer');
  assert.ok(!/Pyromancer/.test(fieldForm('field:pyromancer').text));
});

function cloneGame() {
  const g = { save: freshSave(), presentation: {}, orreryWhere: () => 'w', player: { x: 5, y: 5 } }, K = pyroState(g), CL = PYROMANCER.clones;
  const set = (i, phase, t) => Object.assign(K.clones[i], { on: true, phase, t, wait: 0, x0: 5, y0: 5, x: 6, y: 5, tx: 8, ty: 5, ax: 1, ay: 0, lift: phase === 1 ? 1.2 : 0, peak: 1.5, foe: null });
  for (let i = 0; i < CL.pool; i++) set(i, i % 3, [CL.rise * .5, CL.leap * .5, CL.fade * .3][i % 3]);
  return { g, K };
}
test('Fire Lord clones: the leap\'s pose (crouch-rise, tuck, slam, flash) stays in range at every moment', () => {
  const CL = PYROMANCER.clones, c = { on: true, ax: 1, ay: 0, phase: 0, t: 0 };
  let tuckMax = 0, crouchRise = 0, flash = 0;
  for (const [phase, span] of [[0, CL.rise], [1, CL.leap], [2, CL.fade]]) for (let i = 0; i <= 40; i++) {
    c.phase = phase; c.t = span * i / 40; const p = flameClonePose(c, CL);
    for (const k of ['sx', 'sy', 'tilt', 'reveal', 'sink', 'wings', 'flash', 'alpha', 'crouch', 'tuck', 'amount']) assert.ok(Number.isFinite(p[k]), `${k} finite`);
    assert.ok(p.amount >= 0 && p.amount <= 1 && p.crouch >= 0 && p.crouch <= 1 && p.tuck >= 0 && p.tuck <= 1 && p.alpha >= 0 && p.alpha <= 1);
    if (phase === 0 && i === 0) crouchRise = p.crouch; if (phase === 1) tuckMax = Math.max(tuckMax, p.tuck); if (phase === 2 && i === 0) flash = p.flash;
  }
  assert.ok(crouchRise > .5, 'it rises from a crouch'); assert.ok(tuckMax > .9, 'it tucks in the air'); assert.equal(flash, 1, 'the slam flashes white-hot');
});

test('Fire Lord clones draw in Standard View and Close View without throwing, at a bounded cost', () => {
  for (const low of [false, true]) for (const reduceMotion of [false, true]) {
    const { g } = cloneGame(); g.presentation = { effectiveQuality: low ? 'low' : 'balanced', reduceMotion };
    const ts = (p) => [p.x * 40, p.y * 40];
    const std = mockCtx(); drawPyromancer(std, g, ts, 40, 3.2, null);
    assert.ok(std.calls.n / PYROMANCER.clones.pool < 120, `Standard View: ${std.calls.n} calls for ${PYROMANCER.clones.pool} clones`);
    const samples = [], cards = mockCtx(); const capture = { captureActor: (spec) => { const o = spec.sample(); samples.push({ ...o }); spec.draw(cards, 40); spec.decorate(cards, 40); return true; } };
    const cv = mockCtx(); drawPyromancer(cv, g, ts, 40, 3.2, capture);
    assert.equal(samples.length, PYROMANCER.clones.pool, 'every clone is the lit model');
    for (const o of samples) { assert.equal(o.kind, 'playerHammerStomp'); assert.equal(o.fire, true); assert.ok(o.alpha <= PYROMANCER.view.cloneSolid && Number.isFinite(o.lift)); }
    assert.ok(cards.calls.n / PYROMANCER.clones.pool < 160, `cards: ${cards.calls.n}`);
  }
  assert.ok(FLAME_CLONE_VIEW.tongues.length <= 8, 'a few tongues a clone');
});

test('Close View: the fire clone model is lit from within, crouches and tucks, and a plain stomp is unchanged', () => {
  const base = { kind: 'playerHammerStomp', x: 0, y: 0, z: 0, yaw: 0, phase: 0, pace: 0, pose: 'attack', amount: .3, reduceMotion: true };
  const out = () => new Float32Array(MODEL_MAX_VERTICES * MODEL_FLOATS);
  const plain = out(), plain2 = out(), fire0 = out(), crouch = out(), tuck = out();
  const n = writeCloseViewModel(plain, 0, base); writeCloseViewModel(plain2, 0, { ...base, crouch: 1, tuck: 1 }); // not fire: crouch/tuck ignored
  assert.deepEqual(plain2.slice(0, n), plain.slice(0, n), 'a plain stomp ignores the clone\'s fields');
  writeCloseViewModel(fire0, 0, { ...base, fire: true });
  for (let o = 0; o < n; o += MODEL_FLOATS) { for (let j = 0; j < 3; j++) assert.equal(fire0[o + j], plain[o + j], 'fire alone moves nothing (reduced motion: no licking)'); assert.ok(fire0[o + 9] > 1.5, 'lit from within'); }
  writeCloseViewModel(crouch, 0, { ...base, fire: true, crouch: 1 }); writeCloseViewModel(tuck, 0, { ...base, fire: true, tuck: 1 });
  let top0 = -Infinity, top1 = -Infinity, low0 = Infinity, low1 = Infinity;
  for (let o = 0; o < n; o += MODEL_FLOATS) { top0 = Math.max(top0, fire0[o + 2]); top1 = Math.max(top1, crouch[o + 2]); low0 = Math.min(low0, fire0[o + 2]); low1 = Math.min(low1, tuck[o + 2]); }
  assert.ok(top1 < top0 - CLOSE_VIEW_FIRE_CLONE.crouch * .5, 'the crouch lowers her'); assert.ok(low1 > low0 + .05, 'the tuck draws her feet up');
  for (const a of [fire0, crouch, tuck]) for (let i = 0; i < n * MODEL_FLOATS / MODEL_FLOATS; i++) assert.ok(Number.isFinite(a[i]));
});

test('Close View, second pass: the clone is solid (never dithered) and burns white-gold facing the camera, deep red edge-on', () => {
  const { g } = cloneGame(); const samples = [], specs = [];
  drawPyromancer(mockCtx(), g, (p) => [p.x * 40, p.y * 40], 40, 1, { captureActor: (spec) => { specs.push(spec); samples.push({ ...spec.sample() }); return true; } });
  for (const sp of specs) assert.equal(sp.solid, true, 'never dithered by the torch or fog');
  for (const o of samples) assert.ok(o.alpha === 0 || o.alpha === PYROMANCER.view.cloneSolid, `solid while shown (${o.alpha})`);
  const out = new Float32Array(MODEL_MAX_VERTICES * MODEL_FLOATS), n = writeCloseViewModel(out, 0, { kind: 'playerHammerStomp', x: 0, y: 0, z: 0, yaw: 0, phase: 0, pace: 0, pose: 'attack', amount: .3, reduceMotion: true, fire: true, alpha: 1, camYaw: Math.PI });
  let hot = 0, red = 0; const eye = [1, 0, CLOSE_VIEW_FIRE_CLONE.camUp], el = Math.hypot(...eye);
  for (let o = 0; o < n * MODEL_FLOATS / MODEL_FLOATS && o < n; o += MODEL_FLOATS) {
    for (let j = 0; j < 10; j++) assert.ok(Number.isFinite(out[o + j]));
    assert.ok(out[o + 9] >= 2.99, 'alpha 1, lit from within');
    const face = Math.abs(out[o + 3] * eye[0] + out[o + 4] * eye[1] + out[o + 5] * eye[2]) / el;
    if (face > .9 && out[o + 7] > .75) hot++; if (face < .15 && out[o + 7] < .3) red++;
  }
  assert.ok(hot > 0, 'faces toward the camera burn white-gold'); assert.ok(red > 0, 'faces edge-on cool to deep red');
});

// ---------------------------------------------------------------- 4. the Wayfarer's own model (Tim, 2026-12-12)
v8.setFlagsFromString('--allow-natives-syntax');
const sameMap = new Function('a', 'b', 'return %HaveSameMap(a, b);');
v8.setFlagsFromString('--no-allow-natives-syntax');
const heroMeta = JSON.parse(readFileSync(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url), 'utf8')), heroBin = readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
const male = decodeCloseViewHero(heroMeta, heroBin.buffer.slice(heroBin.byteOffset, heroBin.byteOffset + heroBin.byteLength)), female = closeViewHeroBodyAsset(male, 'female');
const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
// every clone of a cascade, sampled as close-view.ts samples them
function cloneSpecs() {
  const { g } = cloneGame(), specs = [];
  drawPyromancer(mockCtx(), g, (p) => [p.x * 40, p.y * 40], 40, 1, { captureActor: (spec) => { specs.push(spec); return true; } });
  return { g, specs };
}
const NOOP_DECALS = { card() {}, vertex() {}, room() {}, rx: 1, ry: 0 };

test('Close View: each clone takes the hero mesh path, the very model the player is drawn with, with her Verge Cleaver and kit', () => {
  assert.equal(FIRE_CLONE_HERO.pool, PYROMANCER.clones.pool, 'one slot a clone');
  const { g, specs } = cloneSpecs(); assert.equal(specs.length, PYROMANCER.clones.pool);
  for (const sp of specs) assert.equal(sp.fireHero, true, 'every clone asks for the hero model');
  // close-view.ts routes them to it with the player's own asset (her body), and the GPU draws them with their own program
  const cv = src('close-view.ts'), gl = src('close-view-gl.ts');
  assert.match(cv, /spec\.fireHero===true[\s\S]{0,600}closeViewHeroBodyAsset\(src,wayfarerBody\(g\.save\)\)[\s\S]{0,400}admitFireClone\(state\.fire,asset,spec,a,/, 'the clone is admitted onto the hero mesh (the player\'s asset)');
  assert.match(cv, /sourceHero && closeViewHeroBodyAsset\(sourceHero, wayfarerBody\(g\.save\)\)/, 'the player is drawn from that same asset');
  assert.match(gl, /drawFireClonesGL\(gl, S\.fire, S\.hero, fire, cam, light\)/, 'drawn by the scene, sharing the hero\'s buffers');
  for (const asset of [female, male]) {
    const pool = createFireClonePool(); beginFireClones(pool, 1000, false, 'full');
    for (const sp of specs) { const a = sp.sample(); assert.equal(admitFireClone(pool, asset, sp, a, 0, 1000, g.save), true); }
    assert.equal(pool.n, PYROMANCER.clones.pool, 'all ten on the hero model');
    for (let k = 0; k < pool.n; k++) {
      const q = pool.list[k];
      assert.equal(q.frame.asset, asset); assert.equal(q.frame.ready, true); assert.equal(q.frame.vertexCount, asset.vertexCount);
      assert.ok(q.frame.indexCount > 0 && q.frame.indexCount <= asset.indexCount);
      assert.ok(q.blade > 0, 'her Verge Cleaver in hand'); assert.ok(q.extras > q.blade, 'and her kit (hood or coat, straps)');
      for (let i = 0; i < q.frame.positionsNormals.length; i += 97) assert.ok(Number.isFinite(q.frame.positionsNormals[i]));
    }
    // bit for bit what the hero's own pose system draws for that input
    const q = pool.list[1], st = createHeroPoseState(asset), fr = createHeroFrame(asset);
    assert.equal(sampleCloseViewHero(asset, st, q.input, fr), true);
    assert.deepEqual(fr.positionsNormals, q.frame.positionsNormals, 'the hero\'s own mesh, posed by the hero\'s own sampler');
  }
});

test('Close View: the leap is posed from the hero\'s own channels (crouch-rise, tuck, the blade raised, the slam)', () => {
  const pose = (F) => { const st = createHeroPoseState(female), fr = createHeroFrame(female);
    assert.equal(sampleCloseViewHero(female, st, { nowMs: 1e5, reducedMotion: true, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: 0, height: FIRE_CLONE_HERO.height, speed: 0, action: null, wayfarerKit: true, heldProfile: 'verge-cleaver', handProfile: 'verge-cleaver', fireClone: F }, fr), true);
    let lo = Infinity, hi = -Infinity; const P = fr.positionsNormals; for (let i = 0; i < P.length; i += 6) { lo = Math.min(lo, P[i + 2]); hi = Math.max(hi, P[i + 2]); }
    const hand = [fr.leftSocket, fr.rightSocket].reduce((a, b) => (a[14] > b[14] ? a : b)), low = [fr.leftSocket, fr.rightSocket].reduce((a, b) => (a[12] > b[12] ? a : b)); // the higher hand; the hand furthest forward (+x: yaw 0)
    return { lo, hi, handZ: hand[14], fwdX: low[12], fwdZ: low[14], clip: st.clip };
  };
  const stand = pose({}), crouch = pose({ crouch: 1 }), tuck = pose({ tuck: 1 }), raise = pose({ raise: 1 }), slam = pose({ raise: 1, slam: 1 });
  assert.equal(raise.clip, 'derived-fire-clone');
  assert.ok(crouch.hi < stand.hi - FIRE_CLONE_POSE.drop * .3, `the crouch lowers her (${crouch.hi} < ${stand.hi})`); assert.ok(Math.abs(crouch.lo - stand.lo) < .03, 'feet planted');
  assert.ok(tuck.lo > stand.lo + .15, `the tuck draws her feet up (${tuck.lo})`);
  assert.ok(raise.handZ > stand.hi - .1, `the blade raised overhead (${raise.handZ} by her height ${stand.hi})`);
  assert.ok(slam.fwdX > .3 && slam.fwdZ < stand.hi * .6, `the slam brings it down in front of her (${slam.fwdX}, ${slam.fwdZ})`);
  // flameClonePose drives them through the leap: raised early, the slam at the landing, burnt away at the end
  const CL = PYROMANCER.clones, c = { on: true, ax: 1, ay: 0, phase: 1, t: CL.leap * .5 }; let p = flameClonePose(c, CL);
  assert.ok(p.raise > .9 && p.slam === 0 && p.tuck > .9, 'mid-leap: tucked, the blade up');
  c.t = CL.leap; p = flameClonePose(c, CL); assert.ok(p.slam > .99, 'the landing: the slam');
  c.phase = 2; c.t = CL.fade; p = flameClonePose(c, CL); assert.ok(p.burn >= 1 && p.alpha === 0, 'burnt away into embers');
});

test('Close View: pose states keep one hidden class; at most `poses` re-posed a frame, the rest moved with their root', () => {
  const { g, specs } = cloneSpecs(), pool = createFireClonePool(), CL = PYROMANCER.clones; let now = 1000, poses = 0;
  for (let f = 0; f < 40; f++) {
    beginFireClones(pool, now += 16, f & 1 ? false : true, 'low');
    for (let k = 0; k < specs.length; k++) { const c = specs[k].source; c.phase = (k + (f >> 3)) % 3; c.t = ((f * .016 + k * .05) % 1) * [CL.rise, CL.leap, CL.fade][c.phase]; c.x += .01; assert.equal(admitFireClone(pool, female, specs[k], specs[k].sample(), 0, now, g.save), true); }
    if (f > 0) poses += pool.poses;
    if (f > 0) for (let k = 0; k < pool.n; k++) { const q = pool.list[k]; assert.ok(pool.frame - q.posedFrame <= FIRE_CLONE_HERO.stale + 1, 'never long stale'); assert.ok(Math.abs(q.ox - (specs[k].source.x - q.px)) < 1e-9, 'a stale pose moves with its root'); }
  }
  assert.ok(poses / 39 <= specs.length / (FIRE_CLONE_HERO.stale + 1) + 1, `about ${(poses / 39).toFixed(1)} of ${specs.length} re-posed a frame (low tier)`);
  for (const q of pool.slots) { assert.ok(sameMap(q.state, createHeroPoseState(female)), 'posing added nothing to the hero pose state'); assert.ok(sameMap(q.frame, createHeroFrame(female))); }
  assert.ok(sameMap(pool.slots[0], pool.slots[9]), 'one shape for every slot');
});

test('Close View: the flame program blends smoothly (no ordered dither), lights her from within and keeps her painted detail', () => {
  const fs = FIRE_CLONE_FRAGMENT_BODY;
  assert.ok(!/bayer|gl_FragCoord/.test(fs), 'no stipple: never the hero\'s dithered fade');
  assert.match(fs, /outColor = vec4\(\(col \* e \+ finish\(glow\)/, 'premultiplied: light added (e), the background hidden only by a');
  assert.match(fs, /texture\(u_hero/, 'her own painted texture reads through the fire');
  assert.match(fs, /pow\(facing,/, 'white-gold where she faces the eye'); assert.match(fs, /pow\(rim,/, 'a glowing rim at her outline');
  assert.match(FIRE_CLONE_VERTEX_BODY, /u_offset/);
  const gl = src('fire-clone-hero.ts');
  assert.match(gl, /gl\.colorMask\(!pass, !pass, !pass, !pass\); gl\.depthMask\(pass === 1\)/, 'a depth pass first: she never shows her own inside');
});

test('Close View: her halo, tongues, wings, embers and the slam\'s flash draw under reduced motion and on the low tier, bounded', () => {
  const { g, specs } = cloneSpecs();
  for (const low of [false, true]) for (const still of [false, true]) {
    const pool = createFireClonePool(); beginFireClones(pool, 5000, still, low ? 'low' : 'full');
    for (const sp of specs) admitFireClone(pool, female, sp, sp.sample(), 0, 5000, g.save);
    const kinds = {}; let verts = 0, bad = 0;
    const D = { rx: 1, ry: 0, room() {}, card(X, Y, z0, z1, hw, kind, a, wd, li, abs) { kinds[kind] = (kinds[kind] || 0) + 1; if (![X, Y, z0, z1, hw, a].every(Number.isFinite) || abs !== true) bad++; },
      vertex(X, Y, Z, lx, ly, kind, a, wd, li, abs) { verts++; kinds[kind] = (kinds[kind] || 0) + 1 / 6; if (![X, Y, Z, a].every(Number.isFinite) || abs !== true || (still && li !== 0)) bad++; } };
    const quads = fireCloneDecals(pool, D);
    assert.equal(bad, 0); assert.ok(quads > 0 && quads <= pool.n * 32, `bounded: ${quads}`); assert.equal(verts % 6, 0);
    if (low) { assert.ok(!kinds[3] && !kinds[6] || !kinds[3], 'low: no tongues'); assert.ok(!kinds[9] || kinds[9] <= pool.n, 'low: at most the flash'); }
    else assert.ok(kinds[3] > 0 && kinds[6] > 0, 'tongues and embers');
    assert.ok(kinds[13] > 0, 'the wings at every tier');
  }
});

test('nothing allocated per frame: fixed pools reused, and the hot paths are written without allocation', () => {
  const { g, specs } = cloneSpecs(), pool = createFireClonePool(); let now = 1000;
  beginFireClones(pool, now, false, 'full'); for (const sp of specs) admitFireClone(pool, female, sp, sp.sample(), 0, now, g.save);
  const slots = pool.slots.slice(), frames = slots.map((q) => q.frame), extras = pool.extras, list = pool.list;
  for (let f = 0; f < 30; f++) { beginFireClones(pool, now += 16, false, 'full'); for (const sp of specs) admitFireClone(pool, female, sp, sp.sample(), 0, now, g.save); fireCloneDecals(pool, NOOP_DECALS); }
  assert.ok(pool.slots.every((q, i) => q === slots[i] && q.frame === frames[i]), 'the same slots and frames'); assert.equal(pool.extras, extras); assert.equal(pool.list, list);
  // measured in a fresh process (the other tests here feed these many shapes, which a real frame loop never does): ten clones held
  // a frame (admitted, moved with their root, their decals written) grow the heap by less than one small object a frame
  const code = `import v8 from 'node:v8';
import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
    const H = await import(${JSON.stringify(new URL('../src/close-view-hero.ts', import.meta.url).href)}), FC = await import(${JSON.stringify(new URL('../src/fire-clone-hero.ts', import.meta.url).href)}), T = await import(${JSON.stringify(new URL('../src/types.ts', import.meta.url).href)});
    const meta = JSON.parse(fs.readFileSync(new URL(${JSON.stringify(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url).href)}), 'utf8')), file = fs.readFileSync(new URL(${JSON.stringify(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url).href)}));
    const asset = H.closeViewHeroBodyAsset(H.decodeCloseViewHero(meta, file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)), 'female'), save = T.freshSave(), pool = FC.createFireClonePool(), N = FC.FIRE_CLONE_HERO.pool;
    const specs = Array.from({ length: N }, (_, i) => ({ source: { i } })), outs = Array.from({ length: N }, (_, i) => ({ x: i + .5, y: 2.5, heroLift: .5 + i * .07, yaw: .3, heroAlpha: .9, crouch: .1, tuck: .6, raise: .8, slam: i * .1, flash: i === 3 ? .5 : 0, burn: i === 5 ? .4 : 0, wings: .7 }));
    const D = { card() {}, vertex() {}, room() {}, rx: 1, ry: 0 }; let now = 1000;
    const frame = (hold) => { now += 16; FC.beginFireClones(pool, now, false, 'full'); if (hold) pool.poses = 1e9; for (let k = 0; k < N; k++) { outs[k].x += .001; FC.admitFireClone(pool, asset, specs[k], outs[k], 0, now, save); } FC.fireCloneDecals(pool, D); };
    for (let i = 0; i < 3000; i++) frame(i % 4 !== 0);
    let grew = 0, held = 0, base = 0; for (let r = 0; r < 1500; r++) { frame(false); const b = v8.getHeapStatistics().used_heap_size; frame(true); frame(true); frame(true); const d = v8.getHeapStatistics().used_heap_size - b; if (d >= 0) grew += d; held += 3; }
    for (let r = 0; r < 1500; r++) { const b = v8.getHeapStatistics().used_heap_size; const d = v8.getHeapStatistics().used_heap_size - b; if (d >= 0) base += d; }
    console.log(JSON.stringify({ perFrame: (grew - base) / held, n: pool.n }));`;
  const r = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' }).trim().split('\n').pop());
  assert.equal(r.n, FIRE_CLONE_HERO.pool); assert.ok(r.perFrame < 128, `ten clones held a frame: ${r.perFrame} bytes a frame (one object or boxed number a clone would be 160 or more)`);
  // written without allocation (no new, closures, literals or array helpers) in every per-frame function
  const body = (text, head) => { const i = text.indexOf(head); assert.ok(i >= 0, head); let d = 0, j = text.indexOf('{', i + head.length - 1); for (let k = j; k < text.length; k++) { if (text[k] === '{') d++; else if (text[k] === '}' && --d === 0) return text.slice(j, k + 1); } return ''; };
  const fc = src('fire-clone-hero.ts'), fv = src('flame-clone-view.ts');
  for (const [text, head] of [[fc, 'export function admitFireClone('], [fc, 'export function fireCloneDecals('], [fc, 'function wing('], [fc, 'export function beginFireClones('], [fc, 'function nodePoint('], [fc, 'export function drawFireClonesGL('],
    [fv, 'export function flameClonePose('], [fv, 'function parts('], [fv, 'function embers('], [fv, 'export function drawFlameClone(']]) {
    const b = body(text, head); assert.ok(!/\bnew\s|=>|\[\s*\]|\.map\(|\.filter\(|\.slice\(|for \(const /.test(b), `${head} allocates nothing`); }
});

test('Standard View: her own sprite at the clone\'s facing, gradient-mapped to flame, translucent, with halo, tongues, wings and embers', () => {
  assert.equal(flameCloneFacing(1, .2), 3); assert.equal(flameCloneFacing(-1, .1), 2); assert.equal(flameCloneFacing(.1, 1), 0); assert.equal(flameCloneFacing(0, -1), 1);
  const fv = src('flame-clone-view.ts'), rd = src('renderer.ts');
  assert.match(rd, /FLAME_BODY\.draw = drawWayfarerSprite;/, 'the Wayfarer\'s own sprite');
  assert.match(fv, /FLAME_BODY\.draw\(g, save, U, x0, y0, false, FACINGS\[fi\]\)/, 'drawn at the clone\'s facing');
  assert.match(fv, /getImageData[\s\S]{0,1600}putImageData/, 'her own light and dark mapped to heat');
  const V = FLAME_CLONE_VIEW; assert.ok(V.bodyAlpha < 1 && V.bodyAlpha >= .6, 'translucent, still reads');
  assert.ok(V.ramp.length >= 4 && V.embers.count > 0 && V.tongues.length <= 8);
});
