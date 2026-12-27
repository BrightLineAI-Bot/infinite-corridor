// Cosmetics step 5: the Wraith armour (cosmetics.ts 'wraithsteel:armour', the body's `armour` slot). Close View: the wraith kit
// (close-view-player-forms.ts CLOSE_VIEW_WRAITH_KIT: a slim coat skinned to the hips, thighs and shins two bones a vertex, open
// at the front between the legs, and the hood on the head with its drape on the chest) in place of the standard kit, no larger, her braid tucked
// under the hood; the hero shader's near-black cloth over the whole body but the hands (close-view-hero-gl.ts u_body 2, the hand
// skin weights baked once into the static palette class beside the forearm's). Standard View: the hooded robe. The save, the
// veryRare caches and the Wardrobe row.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { COSMETICS, COSMETIC_SETS, cosmetic, grantSkin, wearSkin, wornSkin, bodyLook, BODY_PLAIN, cacheSkin, openWardrobeCache, grantAllCosmetics } from '../src/cosmetics.ts';
import { CLOSE_VIEW_WRAITH_KIT, CLOSE_VIEW_WRAITH_KIT_TRIANGLES, CLOSE_VIEW_WAYFARER_KIT_TRIANGLES, CLOSE_VIEW_CRYSTAL_KIT_TRIANGLES, CLOSE_VIEW_WRAITH_ARMOR } from '../src/close-view-player-forms.ts';
import { decodeCloseViewHero, closeViewHeroBodyAsset, createHeroPoseState, createHeroFrame, sampleCloseViewHero, HERO_BODY_TRIANGLES, HERO_BODY_KITS, HERO_HOODED_KITS } from '../src/close-view-hero.ts';
import { HERO_CRYSTAL, heroForearmWeights, heroCrystalWeights, heroHandWeights, heroClassFractions, HERO_VERTEX_BODY, HERO_FRAGMENT_BODY, drawHeroGL } from '../src/close-view-hero-gl.ts';
import { HERO_KIT_MAX_TRIANGLES, writeCloseViewHeroKit, MODEL_FLOATS } from '../src/close-view-models.ts';
import { drawWayfarerSprite, wayfarerArmourGlobal, STD_WRAITH, STD_FEMALE } from '../src/renderer.ts';
import { createWardrobePose, poseWardrobe, wardrobeArmourRows, wardrobeWear } from '../src/wardrobe.ts';
import { setWayfarerBody } from '../src/journey-start.ts';

const WRAITH = 'wraithsteel:armour', CRYSTAL = 'crystalline:armour';
const read = (p: string) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const meta = JSON.parse(read('../assets/wayfarer/rogue-v2.json')), file = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
const male = decodeCloseViewHero(meta, file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)), female = closeViewHeroBodyAsset(male, 'female');
const input = (extra = {}) => ({ nowMs: 100000, reducedMotion: false, x: 3, y: 4, groundZ: .3, liftZ: 0, yaw: .4, height: 1.3776, speed: 0, gaitPhase: 0, action: null, alpha: 1, tint: [1, 1, 1], hitFlash: 0, wayfarerKit: true, bodyKit: 'wraith', bodyShade: 2, ...extra });
const journey = (seed = 'WRAITH') => { const s: any = freshSave(); s.seed = seed; return s; };
const ACTIONS = [null, { kind: 'melee', profile: 'melee', phase: .4, durationMs: 300 }, { kind: 'melee', profile: 'hammer', phase: .5, durationMs: 400 }, { kind: 'melee', profile: 'fist', phase: .3, durationMs: 380, fistStep: 2 },
  { kind: 'melee', profile: 'great-sweep', phase: .5, durationMs: 600 }, { kind: 'melee', profile: 'cinder-pike', phase: .4, durationMs: 300, poseMs: 1000 }, { kind: 'melee', profile: 'verge-cleaver', phase: .4, durationMs: 300, poseMs: 1000 },
  { kind: 'ranged', profile: 'emitter', phase: .5, durationMs: 300 }, { kind: 'cast', profile: 'cast', phase: .5, durationMs: 400 }, { kind: 'dodge', phase: .4, durationMs: 260, moveX: 1, moveY: 0, poseMs: 1000 },
  { kind: 'jump', phase: .5, durationMs: 420 }, { kind: 'hit', profile: 'hurt', phase: .3, durationMs: 300 }, { kind: 'drink', profile: 'potion', phase: .5, durationMs: 600 }];
const NODE = (name: string) => male.meta.nodes.findIndex((n: any) => n.name === name);
// The kit's parts in drawn order: a coat strip between each pair of neighbouring columns, the back cloak, the hood shell, its point.
const STRIPS = CLOSE_VIEW_WRAITH_ARMOR.coat.columns.length - 1, HOOD_PART = STRIPS + 1; // the coat's strips, the back cloak, the hood
const PARTS = (() => { let o = 0; return CLOSE_VIEW_WRAITH_KIT.map((p, i) => { const r = { part: p, first: o, count: p.vertices.length, kind: i < STRIPS ? 'skirt' : i === STRIPS ? 'cloak' : 'hood' }; o += p.vertices.length; return r; }); })();
const kitPoint = (f: any, v: number) => [f.kitPositionsNormals[v * 6], f.kitPositionsNormals[v * 6 + 1], f.kitPositionsNormals[v * 6 + 2]];
// The frame's model -> world placement (a rotation, a scale and an offset), fitted from the posed body itself.
function placement(a: any, s: any, f: any) {
  const pick = [0, 0, 0, 0]; let lo = Infinity, hi = -Infinity, far = -Infinity;
  for (let v = 0; v < a.vertexCount; v++) { const y = s.vertices[v * 6 + 1]; if (y < lo) { lo = y; pick[0] = v; } if (y > hi) { hi = y; pick[1] = v; } }
  for (let v = 0; v < a.vertexCount; v++) { const d = Math.abs(s.vertices[v * 6]); if (d > far) { far = d; pick[2] = v; } } far = -Infinity;
  for (let v = 0; v < a.vertexCount; v++) { const d = Math.abs(s.vertices[v * 6 + 2]); if (d > far) { far = d; pick[3] = v; } }
  const M = (v: number) => [s.vertices[v * 6], s.vertices[v * 6 + 1], s.vertices[v * 6 + 2]], Wp = (v: number) => [f.positionsNormals[v * 6], f.positionsNormals[v * 6 + 1], f.positionsNormals[v * 6 + 2]];
  const [m0, ...ms] = pick.map(M), [w0, ...ws] = pick.map(Wp), D = ms.map((m) => m.map((x, k) => x - m0[k])), E = ws.map((w) => w.map((x, k) => x - w0[k]));
  const det = (m: number[][]) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const inv = (m: number[][]) => { const d = det(m); return [[(m[1][1] * m[2][2] - m[1][2] * m[2][1]) / d, (m[0][2] * m[2][1] - m[0][1] * m[2][2]) / d, (m[0][1] * m[1][2] - m[0][2] * m[1][1]) / d], [(m[1][2] * m[2][0] - m[1][0] * m[2][2]) / d, (m[0][0] * m[2][2] - m[0][2] * m[2][0]) / d, (m[0][2] * m[1][0] - m[0][0] * m[1][2]) / d], [(m[1][0] * m[2][1] - m[1][1] * m[2][0]) / d, (m[0][1] * m[2][0] - m[0][0] * m[2][1]) / d, (m[0][0] * m[1][1] - m[0][1] * m[1][0]) / d]]; };
  // rows: D (model deltas) * A = E (world deltas), so A = inv(D) * E; world -> model: (w - w0) * inv(A) + m0
  const Di = inv(D), A = [0, 1, 2].map((r) => [0, 1, 2].map((c) => Di[r][0] * E[0][c] + Di[r][1] * E[1][c] + Di[r][2] * E[2][c])), Ai = inv(A);
  return { toModel: (w: number[]) => { const d = w.map((x, k) => x - w0[k]); return [0, 1, 2].map((c) => d[0] * Ai[0][c] + d[1] * Ai[1][c] + d[2] * Ai[2][c] + m0[c]); }, scale: Math.cbrt(Math.abs(det(A))) };
}
const joint = (s: any, n: number) => [s.global[n * 16 + 12], s.global[n * 16 + 13], s.global[n * 16 + 14]];

test('the table: the Wraith armour, very rare, in the Wraithsteel set, worn in the armour slot in place of the Crystalline', () => {
  const c = cosmetic(WRAITH)!; assert.ok(c); assert.equal(c.type, 'armour'); assert.equal(c.rarity, 'veryRare'); assert.equal(c.set, 'wraithsteel'); assert.equal(c.name, 'Wraith armour');
  assert.ok(COSMETIC_SETS.wraithsteel); assert.deepEqual(COSMETICS.filter((q) => q.rarity === 'veryRare').map((q) => q.id), [CRYSTAL, WRAITH, 'crystal-mask:head'], 'the veryRare pool: the two armour skins and the crystal mask (2026-12-24)');
  assert.equal(c.close.kit, 'wraith'); assert.equal(HERO_BODY_KITS.wraith, CLOSE_VIEW_WRAITH_KIT); assert.ok(HERO_HOODED_KITS.has('wraith') && !HERO_HOODED_KITS.has('crystal'));
  assert.equal(c.close.shade, 2); assert.ok(c.std.armour.robe, 'the Standard View robe');
  const s = journey(); grantSkin(s, CRYSTAL); grantSkin(s, WRAITH); assert.equal(wearSkin(s, 'armour', CRYSTAL).ok, true);
  assert.equal(wearSkin(s, 'armour', WRAITH).ok, true); assert.deepEqual(s.wayfarer.cosmetics.worn, { armour: WRAITH }, 'one armour skin at a time'); assert.equal(bodyLook(s).kit, 'wraith');
  const lab = journey(); grantAllCosmetics(lab, 'wraithsteel'); assert.equal(wornSkin(lab, 'armour'), WRAITH, 'the Proving Ground\'s Wraithsteel choice wears it');
});

test('save: additive at schema 14, kept when owned, dropped when not owned, stable through a reload', () => {
  const s = journey(); assert.equal(wearSkin(s, 'armour', WRAITH).ok, false, 'not found yet');
  grantSkin(s, WRAITH); wearSkin(s, 'armour', WRAITH);
  const back = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(back.version, 14); assert.deepEqual(back.wayfarer.cosmetics, { owned: [WRAITH], worn: { armour: WRAITH }, caches: {} });
  assert.equal(bodyLook(back), bodyLook(s), 'one frozen look per skin'); assert.equal(bodyLook(back).shade, 2);
  const u = migrateSave({ ...structuredClone(journey()), wayfarer: { body: 'female', cosmetics: { owned: [CRYSTAL], worn: { armour: WRAITH }, caches: {}, later: 1 } } });
  assert.deepEqual(u.wayfarer.cosmetics, { owned: [CRYSTAL], worn: {}, caches: {}, later: 1 }, 'not owned: not worn; unknown fields kept'); assert.equal(bodyLook(u), BODY_PLAIN);
  const fresh = freshSave(); assert.equal(fresh.wayfarer?.cosmetics, undefined, 'absent on a fresh journey');
});

test('the veryRare caches open to either armour skin (or the crystal mask, 2026-12-24), then another', () => {
  const VR = [CRYSTAL, WRAITH, 'crystal-mask:head'], s = journey('VR'), first = cacheSkin(s, 'dungeon:VR:g4:9:3:keep', 'veryRare')!; assert.ok(VR.includes(first.id));
  const r = openWardrobeCache(s, { kind: 'wardrobeCache', site: 'dungeon:VR:g4:9:3:keep', rarity: 'veryRare' }); assert.equal(r.skin.id, first.id); assert.match(r.message, /a look for the Wayfarer/);
  const next = cacheSkin(s, 'next', 'veryRare')!.id; assert.ok(VR.includes(next) && next !== first.id, 'another one next');
  let wraith = 0; for (let i = 0; i < 40; i++) if (cacheSkin(journey(`S${i}`), 'site', 'veryRare')!.id === WRAITH) wraith++; assert.ok(wraith > 5 && wraith < 35, `both are found (${wraith} of 40)`);
});

test('budgets: the wraith kit within the standard kit\'s triangles and the kit reservation; the body and its cap unchanged; her braid not drawn', () => {
  assert.ok(CLOSE_VIEW_WRAITH_KIT_TRIANGLES <= CLOSE_VIEW_WAYFARER_KIT_TRIANGLES, `${CLOSE_VIEW_WRAITH_KIT_TRIANGLES}`); assert.equal(CLOSE_VIEW_WAYFARER_KIT_TRIANGLES, 132); assert.ok(CLOSE_VIEW_CRYSTAL_KIT_TRIANGLES <= 132);
  assert.equal(HERO_KIT_MAX_TRIANGLES, 136); assert.equal(HERO_BODY_TRIANGLES, 3328, 'the hero detail cap is not raised');
  assert.equal(male.indexCount / 3, 3170); assert.equal(female.indexCount / 3, 3276);
  assert.equal(PARTS.map((p) => p.kind).join(','), [...Array(STRIPS).fill('skirt'), 'cloak', 'hood', 'hood'].join(','));
  for (const a of [male, female]) {
    const s = createHeroPoseState(a), f = createHeroFrame(a); assert.ok(sampleCloseViewHero(a, s, input(), f));
    assert.equal(f.kitSet, 'wraith'); assert.equal(f.kitVertexCount, CLOSE_VIEW_WRAITH_KIT_TRIANGLES * 3); assert.equal(f.bodyShade, 2);
    const out = new Float32Array(300 * 3 * MODEL_FLOATS), n = writeCloseViewHeroKit(out, 0, {}, f); assert.equal(n / MODEL_FLOATS, CLOSE_VIEW_WRAITH_KIT_TRIANGLES * 3);
    for (let i = 0; i < n; i++) assert.ok(Number.isFinite(out[i]));
    // her braid: its triangles are the last of her index buffer; the draw stops short of them
    if (a.braid) { assert.equal(f.indexCount, a.indexCount - a.braid.triangles * 3); const last = a.meta.meshes.at(-1); assert.equal(last.name, 'Braid'); assert.equal(last.firstIndex + last.indexCount, a.indexCount); assert.equal(last.firstIndex, f.indexCount); }
    else assert.equal(f.indexCount, a.indexCount);
    const plain = createHeroFrame(a), ps = createHeroPoseState(a); assert.ok(sampleCloseViewHero(a, ps, input({ bodyKit: '', bodyShade: 0 }), plain));
    assert.equal(plain.kitSet, 'standard'); assert.equal(plain.indexCount, a.indexCount);
    const body = (a.braid ? a.braid.firstVertex : a.vertexCount) * 6; assert.deepEqual(plain.positionsNormals.slice(0, body), f.positionsNormals.slice(0, body), 'the body itself is posed exactly as without the skin (her braid, not drawn, is not rewritten)');
    assert.ok(sampleCloseViewHero(a, s, input({ bodyKit: 'crystal', bodyShade: 1 }), f)); assert.equal(f.indexCount, a.indexCount, 'the braid is back without the hood');
  }
});

test('baked once: the kit at load, her fit per pose state, the hand weights per asset; resume, reduced motion and no new buffers', () => {
  assert.ok(Object.isFrozen(CLOSE_VIEW_WRAITH_KIT) && CLOSE_VIEW_WRAITH_KIT.every((p) => Object.isFrozen(p) && Object.isFrozen(p.vertices) && p.vertices.every((v) => Object.isFrozen(v) && (v.length === 6 || v.length === 8))));
  assert.match(read('../src/close-view-hero.ts'), /const COAT_FIT=new WeakMap\(\);\nfunction wraithCoatFit\(asset,state\)\{\n  const fit=state\.fit;let out=COAT_FIT\.get\(fit\);if\(out\)return out;/, 'the coat is fitted to a body once');
  for (const p of CLOSE_VIEW_WRAITH_KIT) for (const v of p.vertices) { assert.ok(NODE(male.meta.nodes[v[3]].name) >= 0 && male.skins[0].joints.includes(v[3]) && male.skins[0].joints.includes(v[4])); assert.ok(v[5] >= 0 && v[5] <= 1); }
  const s = createHeroPoseState(female), f = createHeroFrame(female); for (const p of CLOSE_VIEW_WRAITH_KIT) assert.ok(s.overlayParts.get(p), 'fitted to her once');
  for (const a of [male, female]) { const w = heroHandWeights(a), c = heroClassFractions(a); assert.equal(heroHandWeights(a), w); assert.equal(heroClassFractions(a), c); assert.equal(c.length, a.vertexCount); }
  const buffers = [f.positionsNormals, f.kitPositionsNormals, f.suitPositionsNormals];
  for (let i = 0; i < 30; i++) sampleCloseViewHero(female, s, input({ nowMs: 1e5 + i * 16, speed: 2, gaitPhase: i / 10 }), f);
  assert.deepEqual([f.positionsNormals, f.kitPositionsNormals, f.suitPositionsNormals], buffers);
  for (const src of ['../src/close-view.ts', '../src/wardrobe.ts']) assert.doesNotMatch(read(src), /heroHandWeights\(|heroClassFractions\(/, 'never in the frame path');
  // exact resume: the same input gives the same frame from a fresh state (the robe has no clock or state of its own)
  for (const a of [male, female]) {
    const A = createHeroPoseState(a), FA = createHeroFrame(a), B = createHeroPoseState(a), FB = createHeroFrame(a), I = input({ speed: 2.4, gaitPhase: 1.3, nowMs: 123456 });
    sampleCloseViewHero(a, A, I, FA); sampleCloseViewHero(a, B, I, FB); assert.deepEqual(FA.kitPositionsNormals, FB.kitPositionsNormals);
    // reduced motion: standing still, the robe does not move with the clock
    const R = createHeroPoseState(a), FR = createHeroFrame(a); sampleCloseViewHero(a, R, input({ reducedMotion: true, nowMs: 1000 }), FR); const first = FR.kitPositionsNormals.slice();
    sampleCloseViewHero(a, R, input({ reducedMotion: true, nowMs: 9000 }), FR); assert.deepEqual(FR.kitPositionsNormals, first);
  }
  // her braid is still stepped under the hood, so it hangs exactly where it would have when the hood comes off
  const P = createHeroPoseState(female), FP = createHeroFrame(female), Q = createHeroPoseState(female), FQ = createHeroFrame(female);
  for (let i = 0; i < 40; i++) { const k = { nowMs: 1e5 + i * 16, speed: i < 20 ? 2.2 : 0, gaitPhase: i / 7 }; sampleCloseViewHero(female, P, input({ ...k, bodyKit: '', bodyShade: 0 }), FP); sampleCloseViewHero(female, Q, input({ ...k, bodyKit: i < 30 ? 'wraith' : '', bodyShade: i < 30 ? 2 : 0 }), FQ); }
  assert.deepEqual(FQ.positionsNormals, FP.positionsNormals);
});

test('the shader: the body near-black but the hands (the hand weights decode exactly), the face dark in the hood, the eyes faint; off on the suit', () => {
  for (const a of [male, female]) {
    const F = heroCrystalWeights(a), H = heroHandWeights(a), C = heroClassFractions(a); // the crystal (forearms and shins) and the hands
    for (let v = 0; v < a.vertexCount; v++) {
      const cls = a.arrays.paletteClasses[v], value = Math.fround(cls + C[v]), k = Math.floor(value + .5), frac = (value - k) / HERO_CRYSTAL.step;
      assert.equal(k, cls, 'the class rounds to itself');
      const crystal = Math.min(1, Math.max(0, frac)), hand = Math.floor((frac * HERO_CRYSTAL.grid % 1) * (HERO_CRYSTAL.hand + 1)) / HERO_CRYSTAL.hand;
      assert.ok(Math.abs(crystal - F[v]) <= 1 / HERO_CRYSTAL.grid, `crystal ${v}`); assert.equal(hand, Math.round(H[v] * HERO_CRYSTAL.hand) / HERO_CRYSTAL.hand, `hand ${v}`);
    }
    // the hands are the Fist and Thumb bones' skin only: none of it above the wrist
    let above = 0; for (let v = 0; v < a.vertexCount; v++) if (H[v] >= .5 && Math.abs(a.arrays.positions[v * 3]) < 1.08) above++; assert.equal(above, 0);
  }
  assert.match(HERO_VERTEX_BODY, /v_hand=floor\(fract\(\(a_class-float\(k\)\)\/\.4\*32\.0\)\*8\.0\)\/7\.0;/, 'the shader decodes the same grid');
  assert.equal(HERO_CRYSTAL.grid, 32); assert.equal(HERO_CRYSTAL.hand, 7);
  assert.match(HERO_FRAGMENT_BODY, /if\(u_body>1\.5&&\(v_class==4\|\|v_layer==1\|\|v_class==0\)\) return wraithHood\(c\);/);
  assert.match(HERO_FRAGMENT_BODY, /if\(u_body>1\.5\) return wraithCloth\(result,c\);\n  if\(u_body>\.5\) result=crystalBody\(result,c\);/);
  assert.match(HERO_FRAGMENT_BODY, /return mix\(cloth,result,smoothstep\(\.35,\.75,v_hand\)\);/, 'the hands keep their own palette');
  assert.match(HERO_FRAGMENT_BODY, /if\(u_body>\.5&&u_body<1\.5\) \{ vec3 F=/, 'no crystal facet work for the robe');
  const order = ['if(u_body>1.5&&(v_class==4', 'if (v_class==4)', 'if (v_layer==1 || v_class==0)', 'if (u_powerSuit>.5)'].map((t) => HERO_FRAGMENT_BODY.indexOf(t));
  assert.ok(order.every((i, k) => i >= 0 && (k === 0 || i > order[k - 1])));
  const uni: any = {}, gl: any = new Proxy({}, { get: (_o, k) => k === 'uniform1f' ? (u: string, v: number) => { uni[u] = v; } : typeof k === 'string' && /^[A-Z]/.test(k) ? 1 : () => {} });
  drawHeroGL(gl, { program: { p: {}, U: new Proxy({}, { get: (_o, k) => k }) }, vao: {}, texture: {} }, { alpha: 1, powerSuit: false, tint: [1, 1, 1], hitFlash: 0, indexCount: 3, ghostCount: 0, bodyShade: 2 }, 0, () => {}, () => {}, [0, 0, 0]); assert.equal(uni.u_body, 2);
});

test('the robe and hood follow the bones through every action, for both bodies', () => {
  const HOOD = PARTS[HOOD_PART], DRAPE = HOOD.part.vertices.map((v, i) => v[3] === 24 ? i : -1).filter((i) => i >= 0), HEAD = NODE('Head'), TORSO = NODE('Torso');
  assert.equal(DRAPE.length, 3 * (CLOSE_VIEW_WRAITH_ARMOR.hood.sides - 2), 'the drape ring, its front open');
  for (const a of [male, female]) {
    const s = createHeroPoseState(a), f = createHeroFrame(a); let ref: number[] | null = null, checked = 0;
    for (const action of ACTIONS) for (const k of [0, 1, 2]) {
      assert.ok(sampleCloseViewHero(a, s, input({ nowMs: 1e5 + k * 137, speed: k === 1 ? 2.4 : 0, gaitPhase: k * .33, action }), f), JSON.stringify(action));
      const P = placement(a, s, f), head = joint(s, HEAD), torso = joint(s, TORSO), at = (v: number) => P.toModel(kitPoint(f, v));
      // the hood is rigid on the head (its distances to the head joint never change), the drape on the chest
      const d = HOOD.part.vertices.map((src, i) => { const q = at(HOOD.first + i), j = src[3] === 24 ? torso : head; return Math.hypot(q[0] - j[0], q[1] - j[1], q[2] - j[2]); });
      ref ||= d; d.forEach((x, i) => assert.ok(Math.abs(x - ref![i]) < 2e-3, `${a.body || 'male'} ${action?.kind || 'idle'}: hood vertex ${i} on the ${HOOD.part.vertices[i][3] === 24 ? 'chest' : 'head'} (${(x - ref![i]).toFixed(4)})`));
      // the skirt hangs from the hips to below the knees, every vertex near its legs; the hem off the floor
      const hips = joint(s, NODE('Hips')), knees = [joint(s, NODE('LowerLeg.L')), joint(s, NODE('LowerLeg.R'))], feet = [joint(s, NODE('Foot.L')), joint(s, NODE('Foot.R'))];
      for (let p = 0; p < STRIPS; p++) { const S = PARTS[p]; for (let i = 0; i < S.count; i++) { const q = at(S.first + i), src = S.part.vertices[i];
        if (src[1] > 1.2) assert.ok(Math.hypot(q[0] - hips[0], q[1] - hips[1], q[2] - hips[2]) < .5, 'the waist at the hips');
        if (src[1] < .3) { const near = Math.min(...[...knees, ...feet].map((j) => Math.hypot(q[0] - j[0], q[1] - j[1], q[2] - j[2]))); assert.ok(near < .6, `${a.body || 'male'} ${action?.kind || 'idle'}: the hem with the shins (${near.toFixed(3)})`);
          // below the knees; off the floor standing, and in a stride at most brushing it (the trailing leg's front hem dips, cut by the ground)
          if (action?.kind !== 'jump' && action?.kind !== 'dodge') assert.ok(q[1] > s.drawFloor + (k === 1 || action ? -.13 : .02) && q[1] < Math.max(knees[0][1], knees[1][1]), `${a.body || 'male'} ${action?.kind || 'idle'} ${k}: the hem below the knees, off the floor (${q[1].toFixed(3)})`); }
        checked++; } }
    }
    assert.ok(checked > 3000);
  }
});

// The skirt and the legs at sampled stride poses: each skirt triangle's centre and edge midpoints against each leg (thigh: hip to
// knee, shin: knee to ankle): a point is inside a leg when it lies nearer the bone than the leg's own skin does in that direction
// (the leg's vertices at the same place along the bone and within ~25 degrees round it).
function strideCheck(a: any, speeds: number[], steps: number) {
  const s = createHeroPoseState(a), f = createHeroFrame(a), sk = a.skins[0], name = (j: number) => a.meta.nodes[sk.joints[j]].name;
  const segs = [['UpperLeg.L', 'LowerLeg.L'], ['LowerLeg.L', 'Foot.L'], ['UpperLeg.R', 'LowerLeg.R'], ['LowerLeg.R', 'Foot.R']].map(([p, q]) => [NODE(p), NODE(q)]);
  const owner = new Int8Array(a.vertexCount).fill(-1); // each leg vertex's segment (its strongest bone)
  for (const m of a.meta.meshes) { if (!(m.skin >= 0) || m.name !== 'RogueBody') continue; for (let v = m.firstVertex; v < m.firstVertex + m.vertexCount; v++) { let best = 0, bn = ''; for (let k = 0; k < 4; k++) if (a.arrays.weights[v * 4 + k] > best) { best = a.arrays.weights[v * 4 + k]; bn = name(a.arrays.joints[v * 4 + k]); } owner[v] = segs.findIndex(([p]) => a.meta.nodes[p].name === bn); } }
  let worst = Infinity, where = '', samples = 0;
  for (const speed of speeds) for (let i = 0; i < steps; i++) {
    const ph = i / steps; assert.ok(sampleCloseViewHero(a, s, input({ speed, gaitPhase: ph * Math.PI * 2, nowMs: 1e5 + i * 50 }), f));
    const P = placement(a, s, f), axes = segs.map(([p, q]) => [joint(s, p), joint(s, q)]);
    const local = (x: number[], [A, B]: number[][]) => { const u = B.map((c, k) => c - A[k]), L2 = u[0] ** 2 + u[1] ** 2 + u[2] ** 2, t = ((x[0] - A[0]) * u[0] + (x[1] - A[1]) * u[1] + (x[2] - A[2]) * u[2]) / L2, r = x.map((c, k) => c - A[k] - u[k] * t), l = Math.hypot(...r); return { t, l, dir: r.map((c) => c / (l || 1)), len: Math.sqrt(L2) }; };
    const legs = axes.map(() => [] as { t: number; l: number; dir: number[] }[]);
    for (let v = 0; v < a.vertexCount; v++) if (owner[v] >= 0) legs[owner[v]].push(local([s.vertices[v * 6], s.vertices[v * 6 + 1], s.vertices[v * 6 + 2]], axes[owner[v]]));
    for (let p = 0; p < STRIPS; p++) { const S = PARTS[p]; for (let t = 0; t < S.count; t += 3) { const tri = [0, 1, 2].map((k) => P.toModel(kitPoint(f, S.first + t + k)));
      for (const [u, v, w] of [[1 / 3, 1 / 3, 1 / 3], [.5, .5, 0], [0, .5, .5], [.5, 0, .5]]) { const q = [0, 1, 2].map((k) => u * tri[0][k] + v * tri[1][k] + w * tri[2][k]); samples++;
        for (let g = 0; g < axes.length; g++) { const L = local(q, axes[g]); if (L.t < 0 || L.t > 1) continue; let skin = 0;
          for (const e of legs[g]) if (Math.abs(e.t - L.t) * L.len < .05 && e.dir[0] * L.dir[0] + e.dir[1] * L.dir[1] + e.dir[2] * L.dir[2] > .9) skin = Math.max(skin, e.l);
          if (skin > 0 && L.l - skin < worst) { worst = L.l - skin; where = `speed ${speed} phase ${ph.toFixed(2)} strip ${p} triangle ${t / 3} leg ${g}`; } } } } }
  }
  return { worst, where, samples };
}

test('a slim coat: close over the hips, falling nearly straight, no flare at the hem; open at the front between the legs', () => {
  const C = CLOSE_VIEW_WRAITH_ARMOR.coat; assert.ok(C.columns[0] > 0 && C.columns.at(-1) < 360 && STRIPS === C.columns.length - 1, 'no strip across the front');
  for (const a of [male, female]) {
    const s = createHeroPoseState(a), f = createHeroFrame(a); assert.ok(sampleCloseViewHero(a, s, input({ reducedMotion: true }), f)); const P = placement(a, s, f);
    const rows = C.rows.map(() => [Infinity, -Infinity, Infinity, -Infinity]);
    for (let p = 0; p < STRIPS; p++) for (let i = 0; i < PARTS[p].count; i++) { const r = PARTS[p].part.vertices[i][7], q = P.toModel(kitPoint(f, PARTS[p].first + i)), e = rows[r]; e[0] = Math.min(e[0], q[0]); e[1] = Math.max(e[1], q[0]); e[2] = Math.min(e[2], q[2]); e[3] = Math.max(e[3], q[2]); }
    const width = rows.map((e) => e[1] - e[0]), depth = rows.map((e) => e[3] - e[2]);
    // the body's own width over the hips (no arms): the coat stands within a few centimetres of it
    let x0 = Infinity, x1 = -Infinity; const F = heroForearmWeights(a), H = heroHandWeights(a);
    for (let v = 0; v < a.vertexCount; v++) { const y = s.vertices[v * 6 + 1]; if (y < .9 || y > 1.25 || F[v] > 0 || H[v] > 0 || Math.abs(s.vertices[v * 6]) > .5) continue; x0 = Math.min(x0, s.vertices[v * 6]); x1 = Math.max(x1, s.vertices[v * 6]); }
    assert.ok(Math.max(width[0], width[1]) < (x1 - x0) + .2, `${a.body || 'male'}: close over the hips (${width.map((w) => w.toFixed(2))} vs ${(x1 - x0).toFixed(2)})`);
    assert.ok(width[3] <= Math.max(width[0], width[1]) * 1.1 && depth[3] <= Math.max(depth[0], depth[1]), `${a.body || 'male'}: the hem barely wider than the hips (${width.map((w) => w.toFixed(2))}, ${depth.map((w) => w.toFixed(2))})`);
  }
});

test('the skirt does not pass through the legs at sampled stride poses, for both bodies', () => {
  for (const a of [male, female]) { const r = strideCheck(a, [0, 1.2, 2.4, 3.6], 12); assert.ok(r.samples > 10000); assert.ok(r.worst > -.005, `${a.body || 'male'}: ${r.worst.toFixed(4)} at ${r.where}`); }
});

test('hands and held gear stay outside the robe: the hands are drawn in their own palette and never inside the coat', () => {
  // a horizontal ray from a hand vertex (or a held-gear socket) away from the body's axis: does it meet the skirt?
  const hit = (o: number[], d: number[], A: number[], B: number[], C: number[]) => { const e1 = B.map((x, k) => x - A[k]), e2 = C.map((x, k) => x - A[k]), p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2]; if (Math.abs(det) < 1e-12) return false;
    const t0 = o.map((x, k) => x - A[k]), u = (t0[0] * p[0] + t0[1] * p[1] + t0[2] * p[2]) / det; if (u < 0 || u > 1) return false; const q = [t0[1] * e1[2] - t0[2] * e1[1], t0[2] * e1[0] - t0[0] * e1[2], t0[0] * e1[1] - t0[1] * e1[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det; if (v < 0 || u + v > 1) return false; return (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det > 0; };
  // Every sampled frame keeps at least `share` of each body's hand vertices outside the robe (a hand resting on the hip may touch
  // it, as it touches the plates of the standard kit), and the weapon's socket (and a held tool's) always outside. The hurt flinch
  // is left out: its source pose presses both hands into the hips, inside the body's own outline, with or without a robe.
  const share = .75;
  for (const a of [male, female]) {
    const s = createHeroPoseState(a), f = createHeroFrame(a), H = heroHandWeights(a); let checked = 0;
    for (const action of ACTIONS) for (const k of [0, 1, 2]) {
      if (action?.profile === 'hurt') continue;
      assert.ok(sampleCloseViewHero(a, s, input({ nowMs: 1e5 + k * 137, speed: k === 1 ? 2.4 : 0, gaitPhase: k * .33, action }), f));
      const tris: number[][][] = []; for (let p = 0; p < STRIPS; p++) for (let t = 0; t < PARTS[p].count; t += 3) tris.push([0, 1, 2].map((j) => kitPoint(f, PARTS[p].first + t + j)));
      const axis = [0, 1].map((k) => tris.reduce((t, q) => t + q[0][k] + q[1][k] + q[2][k], 0) / (tris.length * 3)); // the skirt's own centre: the body's axis
      const outside = (o: number[]) => { const d = [o[0] - axis[0], o[1] - axis[1], 0], l = Math.hypot(d[0], d[1]); if (l < 1e-6) return false; const dir = [d[0] / l, d[1] / l, 0]; return !tris.some(([A, B, C]) => hit(o, dir, A, B, C)); };
      let hands = 0, seen = 0; for (let v = 0; v < a.vertexCount; v += 3) if (H[v] >= .5) { hands++; if (outside([f.positionsNormals[v * 6], f.positionsNormals[v * 6 + 1], f.positionsNormals[v * 6 + 2]])) seen++; }
      assert.ok(seen >= hands * share, `${a.body || 'male'} ${action?.kind || 'idle'} ${k}: ${seen} of ${hands} hand vertices outside the robe`); checked += hands;
      for (const m of action?.kind === 'ranged' ? [f.rightSocket, f.leftSocket] : [f.rightSocket]) assert.ok(outside([m[12], m[13], m[14]]), `${a.body || 'male'} ${action?.kind || 'idle'} ${k}: the held gear outside the robe`);
    }
    assert.ok(checked > 1000);
  }
});

test('the cloak (Tim, 2026-11-29): one piece from the hood to the coat, no seam, over the shoulders, and off the arms as they swing', () => {
  const CL = PARTS[STRIPS], K = CLOSE_VIEW_WRAITH_ARMOR.coat.cloak, M = CLOSE_VIEW_WRAITH_ARMOR.coat.rows.length;
  assert.equal(CL.kind, 'cloak'); assert.equal(CL.count / 3, (K.columns.length - 1) * 4, 'two bands of quads');
  assert.ok(CLOSE_VIEW_WRAITH_KIT_TRIANGLES <= 136, `${CLOSE_VIEW_WRAITH_KIT_TRIANGLES} within the kit reservation`);
  const arm = /^(Shoulder|UpperArm|LowerArm|Fist\d?|Thumb\d)\.[LR]$/;
  for (const a of [male, female]) {
    const s = createHeroPoseState(a), f = createHeroFrame(a), sk = a.skins[0], armV: number[] = [];
    for (const m of a.meta.meshes) if (m.skin >= 0 && m.name === 'RogueBody') for (let v = m.firstVertex; v < m.firstVertex + m.vertexCount; v++) { let w = 0; for (let k = 0; k < 4; k++) if (arm.test(a.meta.nodes[sk.joints[a.arrays.joints[v * 4 + k]]].name)) w += a.arrays.weights[v * 4 + k]; if (w >= .5) armV.push(v); }
    let checked = 0;
    for (const action of ACTIONS) for (const k of [0, 1, 2]) {
      assert.ok(sampleCloseViewHero(a, s, input({ nowMs: 1e5 + k * 137, speed: k === 1 ? 2.4 : 0, gaitPhase: k * .33, action }), f));
      // its waist row is the coat's own (the same points: no step or seam), its top the hood's drape round the neck and the shoulder points
      const at = (i: number) => kitPoint(f, CL.first + i), key = (q: number[]) => q.map((x) => x.toFixed(5)).join();
      const coat = new Set<string>(); for (let p = 0; p < STRIPS; p++) for (let i = 0; i < PARTS[p].count; i++) if (PARTS[p].part.vertices[i][7] === 0) coat.add(key(kitPoint(f, PARTS[p].first + i)));
      const hood = new Set<string>(); for (let i = 0; i < PARTS[HOOD_PART].count; i++) if (PARTS[HOOD_PART].part.vertices[i][3] === 24) hood.add(key(kitPoint(f, PARTS[HOOD_PART].first + i)));
      for (let i = 0; i < CL.count; i++) { const r = CL.part.vertices[i][7], ang = K.top[K.columns.indexOf(CLOSE_VIEW_WRAITH_ARMOR.coat.columns[CL.part.vertices[i][6]])];
        if (r === 0) assert.ok(coat.has(key(at(i))), 'the cloak meets the coat at its own waist points');
        if (r === M + 1 && typeof ang === 'number') assert.ok(hood.has(key(at(i))), 'the cloak hangs from the hood\'s own drape'); }
      // off the arms: no arm vertex pokes out behind the cloak (a ray from it straight forward, toward the body, meets no cloak triangle)
      const tris: number[][][] = []; for (let t = 0; t < CL.count; t += 3) tris.push([0, 1, 2].map((j) => at(t + j)));
      const fwd = [Math.cos(.4), Math.sin(.4), 0]; // the hero faces (cos yaw, sin yaw) in world x, y (input yaw .4)
      const hit = (o: number[], d: number[], A: number[], B: number[], C: number[]) => { const e1 = B.map((x, k) => x - A[k]), e2 = C.map((x, k) => x - A[k]), p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2]; if (Math.abs(det) < 1e-12) return false;
        const t0 = o.map((x, k) => x - A[k]), u = (t0[0] * p[0] + t0[1] * p[1] + t0[2] * p[2]) / det; if (u < 0 || u > 1) return false; const q = [t0[1] * e1[2] - t0[2] * e1[1], t0[2] * e1[0] - t0[0] * e1[2], t0[0] * e1[1] - t0[1] * e1[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det; if (v < 0 || u + v > 1) return false; return (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det > 0; };
      let inside = 0; for (const v of armV) { const o = [f.positionsNormals[v * 6], f.positionsNormals[v * 6 + 1], f.positionsNormals[v * 6 + 2]]; if (tris.some(([A, B, C]) => hit(o, fwd, A, B, C))) inside++; }
      if (process.env.CLOAK_DEBUG) console.log(a.body || 'male', action?.kind, action?.profile, k, inside, armV.length);
      assert.ok(inside <= armV.length * .03, `${a.body || 'male'} ${action?.kind || 'idle'} ${k}: the arms off the cloak (${inside} of ${armV.length} arm vertices out behind it)`); checked++;
    }
    assert.ok(checked > 30);
  }
});

test('forms: hidden on the power suit (its own kit, no robe shading, the braid drawn); kept with Iron Fists; Ember Form and the robot replace the body', () => {
  for (const a of [male, female]) { const s = createHeroPoseState(a), f = createHeroFrame(a);
    assert.ok(sampleCloseViewHero(a, s, input({ powerSuit: true }), f)); assert.equal(f.kitSet, 'suit'); assert.equal(f.bodyShade, 0); assert.equal(f.indexCount, a.indexCount); }
  const save = journey(); setWayfarerBody(save, 'female'); grantSkin(save, WRAITH); wearSkin(save, 'armour', WRAITH); save.equipment.primary = { id: 'primary-iron-fists', name: 'Iron Fists', slot: 'primary', power: 3 };
  const st = createWardrobePose(female);
  assert.ok(poseWardrobe(st, save, { nowMs: 500, reducedMotion: true, form: { kind: 'playerIronFists', scale: 1 } })); assert.equal(st.frame.kitSet, 'wraith'); assert.equal(st.frame.bodyShade, 2); assert.equal(st.frame.indexCount, female.indexCount - female.braid.triangles * 3);
  assert.ok(poseWardrobe(st, save, { nowMs: 500, reducedMotion: true, form: { kind: 'playerPowerSuit', scale: 1 } })); assert.equal(st.frame.kitSet, 'suit'); assert.equal(st.frame.bodyShade, 0); assert.equal(st.frame.indexCount, female.indexCount);
  for (const kind of ['playerEmberForm', 'playerRobot']) { assert.ok(poseWardrobe(st, save, { nowMs: 500, reducedMotion: true, form: { kind, scale: 1.2 } })); assert.ok(st.native, `${kind}: its own model, no hero, no robe`); }
  assert.match(read('../src/close-view.ts'), /const B = bodyLook\(g\.save\); input\.bodyKit = B\.kit; input\.bodyShade = B\.shade;/);
});

test('Standard View draws the hooded robe for both bodies (no braid), the hands and weapon over it; hidden in the robot and Ember Form', () => {
  const rec = () => { const calls: string[] = []; const ctx: any = new Proxy({}, { get: (_t, k) => typeof k === 'string' && /^[a-z]/.test(k) && !['fillStyle', 'strokeStyle', 'lineWidth', 'globalAlpha', 'lineCap'].includes(k) ? (...a: any[]) => calls.push(`${k}(${a.map((v) => typeof v === 'number' ? Math.round(v) : String(v)).join(',')})`) : undefined, set: (_t, k, v) => { calls.push(`${String(k)}=${v}`); return true; } }); return { calls, ctx }; };
  const R = cosmetic(WRAITH)!.std.armour.robe, size = 40;
  const rects = (calls: string[]) => calls.filter((q) => q.startsWith('fillRect(')).map((q) => q.slice(9, -1).split(',').map(Number));
  const box = (r: number[][]) => [Math.min(...r.map((q) => q[0])), Math.max(...r.map((q) => q[0] + q[2])), Math.min(...r.map((q) => q[1])), Math.max(...r.map((q) => q[1] + q[3]))];
  for (const body of ['male', 'female']) {
    const s = journey(); setWayfarerBody(s, body); s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 1 };
    const plain = rec(); drawWayfarerSprite(plain.ctx, s, size, 1, 1, false);
    grantSkin(s, WRAITH); wearSkin(s, 'armour', WRAITH); const worn = rec(); drawWayfarerSprite(worn.ctx, s, size, 1, 1, false);
    for (const c of [R.cloth, R.hood, R.face, R.eye, R.rim, R.cuff, R.hand]) { assert.ok(worn.calls.includes(`fillStyle=${c}`), `${body}: ${c}`); assert.ok(!plain.calls.includes(`fillStyle=${c}`), c); }
    for (const c of [STD_FEMALE.braid.hair, STD_FEMALE.braid.tie]) assert.ok(!worn.calls.includes(`fillStyle=${c}`), `${body}: no braid`);
    if (body === 'female') assert.ok(plain.calls.includes(`fillStyle=${STD_FEMALE.braid.hair}`));
    // the weapon is drawn after the robe, over it
    const bar = worn.calls.lastIndexOf('fillStyle=' + R.eye), weapon = worn.calls.findIndex((q, i) => i > bar && q.startsWith('fillStyle=') && !Object.values(R).includes(q.slice(10))); assert.ok(weapon > bar, 'the weapon over the robe');
    const [a0, a1, top0] = box(rects(plain.calls)), [b0, b1, top1, bottom1] = box(rects(worn.calls)), [, , , bottom0] = box(rects(plain.calls)), grow = Math.round(STD_WRAITH.flare * size) + 1;
    assert.ok(b0 >= a0 - grow && b1 <= a1 + grow, `${body}: the outline widens at most the hem's flare (${b0},${b1} vs ${a0},${a1})`);
    assert.ok(top1 >= top0 - Math.round(STD_WRAITH.peak[1] * size) - 1 && bottom1 <= bottom0, `${body}: the hood's point above the head, nothing below the feet`);
    assert.equal(wayfarerArmourGlobal(), null, 'restored after the preview draw');
  }
  assert.match(read('../src/renderer.ts'), /STD_ARMOUR = mech \|\| activeSkill\(g\.save, "ember-form"\) \? null : bodyLook\(g\.save\)\.std;/);
  assert.match(read('../src/renderer.ts'), /if \(STD_ARMOUR\?\.robe\) drawWraithStd\(rect, STD_ARMOUR\.robe, STD_BODY === "female" \? STD_WRAITH\.female : STD_WRAITH\.male, facing\);/);
});

test('the Wardrobe: the Armour row lists both armour skins; wearing the Wraith armour shows it at once', () => {
  const s = journey(); s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 1 };
  assert.deepEqual(wardrobeArmourRows(s).map((r) => [r.type, r.worn, r.skins.filter((k: any) => !k.craft).map((k) => k.name)]), [['armour', '', ['?', '?']], ['head', '', ['?']]]); // (the crafted skins and head pieces, 2026-12-27, carry a Make button) // and the Head row (the crystal mask, 2026-12-24)
  grantSkin(s, WRAITH); assert.deepEqual(wardrobeArmourRows(s)[0].skins.filter((k: any) => !k.craft).map((k) => [k.id, k.name, k.owned]), [[CRYSTAL, '?', false], [WRAITH, 'Wraith armour', true]]);
  const st = createWardrobePose(male); assert.ok(poseWardrobe(st, s, { nowMs: 500, reducedMotion: true })); assert.equal(st.frame.kitSet, 'standard');
  assert.equal(wardrobeWear(s, 'armour', WRAITH).ok, true); assert.equal(wardrobeArmourRows(s)[0].worn, WRAITH);
  assert.ok(poseWardrobe(st, s, { nowMs: 500, reducedMotion: true })); assert.equal(st.frame.kitSet, 'wraith'); assert.match(st.heldKey, /wraithsteel:armour/); assert.ok(st.gearFloats <= st.gearVertices.length);
  assert.equal(wardrobeWear(s, 'armour', '').ok, true); assert.equal(bodyLook(s), BODY_PLAIN);
});
