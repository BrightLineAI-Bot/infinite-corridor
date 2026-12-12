// Tim, 2026-12-12: (1) Transpose's seal hurts the foes inside it (a modest magic burn, a share of the seal's power scaling with
// Focus); (2) the seal is an arcane sigil (concentric rings turning against each other, rune rooms, no hexagram), cheap, still
// under reduced motion, without its secondary runes on the low tier; (3) Fire Lord's (was Pyromancer) fire clones are the
// Wayfarer's own body as spectral flame in both views, with a real leap (crouch-rise, tuck, slam), drawn at a bounded cost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { WEAPON_ARTS, weaponArtsState, tickWeaponArts, sealTickDamage, sealFocusScale, sealRadius, MAGIC_DAMAGE_SOURCES } from '../src/weapon-arts.ts';
import { drawTransposeSigil, paintSigilLayer, SIGIL_LAYERS, TRANSPOSE_SIGIL } from '../src/transpose-sigil.ts';
import { PYROMANCER, pyroState, drawPyromancer } from '../src/pyromancer.ts';
import { flameClonePose, FLAME_CLONE_VIEW } from '../src/flame-clone-view.ts';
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
