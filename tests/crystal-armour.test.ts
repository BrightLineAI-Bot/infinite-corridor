// Cosmetics step 4: the Crystalline armour (cosmetics.ts 'crystalline:armour', the body's `armour` slot). Close View: the crystal
// kit (close-view-player-forms.ts CLOSE_VIEW_CRYSTAL_KIT) in place of the standard kit, no larger, and the hero shader's crystal
// forearms (close-view-hero-gl.ts HERO_CRYSTAL: the forearm and hand skin weights, baked once into the static palette class).
// Standard View: crystal forearms, hands and shoulder marks inside the sprite. The save, the veryRare caches and the Wardrobe row.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { COSMETICS, COSMETIC_RARITY, COSMETIC_BODY_TYPES, cosmetic, grantSkin, wearSkin, wornSkin, bodyLook, BODY_PLAIN, cacheInCrossing, cacheInSection, cacheSkin, openWardrobeCache, grantAllCosmetics } from '../src/cosmetics.ts';
import { CLOSE_VIEW_CRYSTAL_KIT, CLOSE_VIEW_CRYSTAL_KIT_TRIANGLES, CLOSE_VIEW_WAYFARER_KIT_TRIANGLES, CLOSE_VIEW_CRYSTAL_ARMOR } from '../src/close-view-player-forms.ts';
import { decodeCloseViewHero, closeViewHeroBodyAsset, createHeroPoseState, createHeroFrame, sampleCloseViewHero, HERO_BODY_TRIANGLES, HERO_BODY_KITS } from '../src/close-view-hero.ts';
import { HERO_CRYSTAL, heroForearmWeights, heroShinWeights, heroCrystalWeights, HERO_VERTEX_BODY, HERO_FRAGMENT_BODY, drawHeroGL } from '../src/close-view-hero-gl.ts';
import { HERO_KIT_MAX_TRIANGLES, writeCloseViewHeroKit, MODEL_FLOATS } from '../src/close-view-models.ts';
import { drawWayfarerSprite, wayfarerArmourGlobal, STD_CRYSTAL_ARMOUR } from '../src/renderer.ts';
import { createWardrobePose, poseWardrobe, wardrobeArmourRows, wardrobeSkinRows, wardrobeTryOn } from '../src/wardrobe.ts';
import { setWayfarerBody } from '../src/journey-start.ts';

const ARMOUR = 'crystalline:armour';
const read = (p: string) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const meta = JSON.parse(read('../assets/wayfarer/rogue-v2.json')), file = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
const male = decodeCloseViewHero(meta, file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)), female = closeViewHeroBodyAsset(male, 'female');
const input = (extra = {}) => ({ nowMs: 100000, reducedMotion: false, x: 3, y: 4, groundZ: .3, liftZ: 0, yaw: .4, height: 1.3776, speed: 0, gaitPhase: 0, action: null, alpha: 1, tint: [1, 1, 1], hitFlash: 0, wayfarerKit: true, bodyKit: 'crystal', bodyShade: 1, ...extra });
const journey = (seed = 'CRYSTAL') => { const s: any = freshSave(); s.seed = seed; return s; };
const ACTIONS = [null, { kind: 'melee', profile: 'melee', phase: .4, durationMs: 300 }, { kind: 'melee', profile: 'hammer', phase: .5, durationMs: 400 }, { kind: 'melee', profile: 'fist', phase: .3, durationMs: 380, fistStep: 2 },
  { kind: 'melee', profile: 'great-sweep', phase: .5, durationMs: 600 }, { kind: 'melee', profile: 'cinder-pike', phase: .4, durationMs: 300, poseMs: 1000 }, { kind: 'melee', profile: 'verge-cleaver', phase: .4, durationMs: 300, poseMs: 1000 },
  { kind: 'ranged', profile: 'emitter', phase: .5, durationMs: 300 }, { kind: 'cast', profile: 'cast', phase: .5, durationMs: 400 }, { kind: 'dodge', phase: .4, durationMs: 260, moveX: 1, moveY: 0, poseMs: 1000 },
  { kind: 'jump', phase: .5, durationMs: 420 }, { kind: 'hit', profile: 'hurt', phase: .3, durationMs: 300 }, { kind: 'hit', profile: 'knockdown', phase: .6, durationMs: 900 }, { kind: 'drink', profile: 'potion', phase: .5, durationMs: 600 }];
const NODE = (name: string) => male.meta.nodes.findIndex((n: any) => n.name === name);

test('the table: one body skin, very rare, in the Crystalline set, worn in the armour slot', () => {
  const c = cosmetic(ARMOUR)!; assert.ok(c); assert.equal(c.type, 'armour'); assert.equal(c.rarity, 'veryRare'); assert.equal(c.set, 'crystalline');
  assert.deepEqual(COSMETIC_BODY_TYPES.map((t) => [t.id, t.slot]), [['armour', 'body'], ['head', 'body']]); // the head: the crystal mask (suit-looks.ts, 2026-12-24)
  assert.equal(COSMETICS.filter((q) => q.rarity === 'veryRare').length, 3, 'with the Wraith armour (step 5) and the crystal mask (2026-12-24)');
  assert.ok(HERO_BODY_KITS[c.close.kit], 'its kit is one the hero draws');
});

test('save: the armour slot is additive at schema 14, kept when owned, dropped when unknown or not owned, stable through a reload', () => {
  const s = journey(); assert.equal(s.wayfarer.cosmetics, undefined); assert.equal(bodyLook(s), BODY_PLAIN);
  assert.equal(wearSkin(s, 'armour', ARMOUR).ok, false, 'not found yet'); assert.equal(wearSkin(s, 'armour', 'crystalline:carbine').ok, false, 'not a body skin');
  grantSkin(s, ARMOUR); assert.equal(wearSkin(s, 'armour', ARMOUR).ok, true); assert.equal(wornSkin(s, 'armour'), ARMOUR);
  const back = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(back.version, 14); assert.deepEqual(back.wayfarer.cosmetics.worn, { armour: ARMOUR }); assert.equal(bodyLook(back).kit, 'crystal');
  assert.equal(bodyLook(back), bodyLook(s), 'one frozen look per skin');
  const raw = { ...structuredClone(journey()), wayfarer: { body: 'female', cosmetics: { owned: ['future:armour', 'crystalline:cinder-pike'], worn: { armour: 'future:armour', 'cinder-pike': 'crystalline:cinder-pike', later: 'x' }, caches: {}, kept: 1 } } };
  const t = migrateSave(JSON.parse(JSON.stringify(raw)));
  assert.deepEqual(t.wayfarer.cosmetics, { owned: ['crystalline:cinder-pike'], worn: { 'cinder-pike': 'crystalline:cinder-pike' }, caches: {}, kept: 1 }, 'an unknown body skin is dropped safely');
  const u = migrateSave({ ...structuredClone(journey()), wayfarer: { body: 'male', cosmetics: { owned: [], worn: { armour: ARMOUR }, caches: {} } } });
  assert.deepEqual(u.wayfarer.cosmetics.worn, {}, 'not owned: not worn'); assert.equal(bodyLook(u), BODY_PLAIN);
  assert.equal(wearSkin(s, 'armour', '').ok, true); assert.equal(bodyLook(s), BODY_PLAIN, 'Default');
});

test('the veryRare pool now places caches, far out only, and they open to an armour skin first', () => {
  const R = COSMETIC_RARITY.veryRare; let found = null, rare = 0;
  for (let rx = -40; rx <= 40; rx++) for (let ry = -40; ry <= 40; ry++) { const id = `dungeon:VR:g4:${rx}:${ry}:keep`, r = cacheInCrossing('VR', id); if (r === 'veryRare') { rare++; assert.ok(Math.abs(rx) + Math.abs(ry) >= R.dungeon.minDepth, id); found ||= id; } }
  assert.ok(found && rare > 3, `very rare caches placed (${rare})`);
  let worlds = 0; for (let rx = -60; rx <= 60; rx++) for (let ry = -60; ry <= 60; ry++) if (cacheInSection('VR', rx, ry) === 'veryRare') { worlds++; assert.ok(Math.abs(rx) + Math.abs(ry) >= R.world.minDepth); }
  assert.ok(worlds > 0, 'and in the open world');
  const s = journey('VR'), first = cacheSkin(s, found, 'veryRare').id; assert.ok([ARMOUR, 'wraithsteel:armour'].includes(first), 'an armour skin (the Crystalline or, since step 5, the Wraith)');
  const r = openWardrobeCache(s, { kind: 'wardrobeCache', site: found, rarity: 'veryRare' }); assert.equal(r.skin.id, first); assert.match(r.message, /armour, a look for the Wayfarer/);
  assert.notEqual(cacheSkin(s, 'next', 'veryRare')?.id, first, 'owned: the pool falls back to skins not owned');
});

test('the crystal kit: no more triangles than the standard kit, inside the kit reservation; the body mesh and its cap unchanged', () => {
  assert.ok(CLOSE_VIEW_CRYSTAL_KIT_TRIANGLES <= CLOSE_VIEW_WAYFARER_KIT_TRIANGLES, `${CLOSE_VIEW_CRYSTAL_KIT_TRIANGLES}`); assert.ok(CLOSE_VIEW_CRYSTAL_KIT_TRIANGLES <= HERO_KIT_MAX_TRIANGLES);
  assert.equal(HERO_KIT_MAX_TRIANGLES, 136); assert.equal(HERO_BODY_TRIANGLES, 3328, 'the hero detail cap is not raised');
  assert.equal(female.vertexCount, 3489); assert.equal(female.indexCount / 3, 3276); assert.equal(male.vertexCount, 3602); assert.equal(male.indexCount / 3, 3170);
  const bones = new Set(CLOSE_VIEW_CRYSTAL_KIT.map((p) => p.node)); for (const n of [13, 23, 11, 21, 30, 32, 24]) assert.ok(bones.has(n), `a piece on bone ${n}`);
  for (const a of [male, female]) {
    const s = createHeroPoseState(a), f = createHeroFrame(a); assert.ok(sampleCloseViewHero(a, s, input(), f));
    assert.equal(f.kitSet, 'crystal'); assert.equal(f.kitVertexCount, CLOSE_VIEW_CRYSTAL_KIT_TRIANGLES * 3); assert.equal(f.bodyShade, 1);
    const out = new Float32Array(300 * 3 * MODEL_FLOATS), n = writeCloseViewHeroKit(out, 0, {}, f); assert.equal(n / MODEL_FLOATS, CLOSE_VIEW_CRYSTAL_KIT_TRIANGLES * 3);
    for (let i = 0; i < n; i++) assert.ok(Number.isFinite(out[i]));
    const plain = createHeroFrame(a); assert.ok(sampleCloseViewHero(a, createHeroPoseState(a), input({ bodyKit: '', bodyShade: 0 }), plain)); assert.equal(plain.kitSet, 'standard'); assert.equal(plain.bodyShade, 0);
    assert.deepEqual(plain.positionsNormals, f.positionsNormals, 'the body itself is posed exactly as without the skin');
  }
});

test('baked once: the forearm weights per asset, the kit at load, the female fit per pose state; sampling allocates no new buffers', () => {
  for (const a of [male, female]) { const w = heroForearmWeights(a); assert.equal(heroForearmWeights(a), w); assert.equal(w.length, a.vertexCount); }
  assert.ok(Object.isFrozen(CLOSE_VIEW_CRYSTAL_KIT) && CLOSE_VIEW_CRYSTAL_KIT.every((p) => Object.isFrozen(p) && Object.isFrozen(p.vertices)));
  const s = createHeroPoseState(female), f = createHeroFrame(female); for (const p of CLOSE_VIEW_CRYSTAL_KIT) assert.ok(s.overlayParts.get(p), 'fitted to her once');
  const buffers = [f.positionsNormals, f.kitPositionsNormals, f.suitPositionsNormals];
  for (let i = 0; i < 30; i++) sampleCloseViewHero(female, s, input({ nowMs: 1e5 + i * 16, speed: 2, gaitPhase: i / 10 }), f);
  assert.deepEqual([f.positionsNormals, f.kitPositionsNormals, f.suitPositionsNormals], buffers);
  assert.equal(HERO_CRYSTAL.step, .4); assert.match(HERO_VERTEX_BODY, /\/\.4,0\.0,1\.0\)/, 'the shader decodes the same step');
  assert.ok(HERO_CRYSTAL.step * 1 < .5, 'the class still rounds to itself');
  assert.doesNotMatch(read('../src/close-view.ts'), /heroForearmWeights\(/, 'never in the frame path');
});

test('the crystal forearms are exactly the forearm and hand skin, and follow the arm bones through every action, for both bodies', () => {
  const W = heroForearmWeights(male); let above = 0;
  for (let v = 0; v < male.vertexCount; v++) if (W[v] > 0 && Math.abs(male.arrays.positions[v * 3]) < .6) above++;
  assert.equal(above, 0, 'nothing above the elbow (bind |x| < .6) turns to crystal');
  for (let v = 0; v < male.vertexCount; v++) if (male.arrays.paletteClasses[v] === 3) assert.ok(W[v] > .5, 'every forearm/hand vertex is crystal');
  const arms = [[NODE('LowerArm.L'), NODE('Fist2.L')], [NODE('LowerArm.R'), NODE('Fist2.R')]];
  for (const a of [male, female]) {
    const w = heroForearmWeights(a), s = createHeroPoseState(a), f = createHeroFrame(a), elbowParts: number[] = [];
    let o = 0; for (const p of CLOSE_VIEW_CRYSTAL_KIT) { if (p.node === 11 || p.node === 21) for (let i = 0; i < p.vertices.length; i++) elbowParts.push(o + i); o += p.vertices.length; }
    let checked = 0;
    for (const action of ACTIONS) for (const k of [0, 1, 2]) {
      assert.ok(sampleCloseViewHero(a, s, input({ nowMs: 1e5 + k * 137, speed: k === 1 ? 2.4 : 0, gaitPhase: k * .33, action }), f), JSON.stringify(action));
      const g = s.global, seg = arms.map(([e, h]) => [[g[e * 16 + 12], g[e * 16 + 13], g[e * 16 + 14]], [g[h * 16 + 12], g[h * 16 + 13], g[h * 16 + 14]]]);
      const dist = (p: number[], [A, B]: number[][]) => { const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, t = Math.max(0, Math.min(1.4, ((p[0] - A[0]) * d[0] + (p[1] - A[1]) * d[1] + (p[2] - A[2]) * d[2]) / L)); return Math.hypot(p[0] - A[0] - d[0] * t, p[1] - A[1] - d[1] * t, p[2] - A[2] - d[2] * t); };
      for (let v = 0; v < a.vertexCount; v++) { if (!(w[v] >= .5)) continue; const p = [s.vertices[v * 6], s.vertices[v * 6 + 1], s.vertices[v * 6 + 2]], d = Math.min(dist(p, seg[0]), dist(p, seg[1]));
        assert.ok(d < .2, `${a.body || 'male'} ${action?.kind || 'idle'}: crystal vertex ${v} on its forearm (${d.toFixed(3)})`); checked++; }
      // the elbow growths stay on the crystal forearm (world space, the drawn frame)
      if (f.kitSet === 'crystal') for (const i of elbowParts) { const q = f.kitPositionsNormals.subarray(i * 6, i * 6 + 3); let best = Infinity;
        for (let v = 0; v < a.vertexCount; v++) if (w[v] >= .5) best = Math.min(best, Math.hypot(f.positionsNormals[v * 6] - q[0], f.positionsNormals[v * 6 + 1] - q[1], f.positionsNormals[v * 6 + 2] - q[2]));
        assert.ok(best < .12, `${a.body || 'male'} ${action?.kind || 'idle'}: elbow crystal on the forearm (${best.toFixed(3)})`); }
    }
    assert.ok(checked > 1000);
  }
});

test('the crystal shins and feet: from the knee down, blended by the leg\'s own skin weights, following the leg bones through every action, for both bodies', () => {
  const W = heroShinWeights(male); let above = 0, full = 0;
  for (let v = 0; v < male.vertexCount; v++) { const m = male.meta.meshes.find((q: any) => v >= q.firstVertex && v < q.firstVertex + q.vertexCount); if (m.skin < 0) continue; if (W[v] > 0 && male.arrays.positions[v * 3 + 1] > .9) above++; if (W[v] > .99) full++; }
  assert.equal(above, 0, 'nothing above the knee (bind y > .9) turns to crystal'); assert.ok(full > 150, `the shins and feet (${full})`);
  const L = (n: string) => NODE(n), legs = [[L('LowerLeg.L'), L('Foot.L')], [L('LowerLeg.R'), L('Foot.R')]];
  for (const a of [male, female]) {
    const w = heroShinWeights(a), c = heroCrystalWeights(a), f0 = heroForearmWeights(a);
    for (let v = 0; v < a.vertexCount; v++) assert.equal(c[v], Math.max(f0[v], w[v]), 'packed: max(forearm, shin)');
    assert.equal(heroCrystalWeights(a), c, 'baked once');
    const s = createHeroPoseState(a), f = createHeroFrame(a); let checked = 0;
    const skinned = new Uint8Array(a.vertexCount); for (const m of a.meta.meshes) if (m.skin >= 0) skinned.fill(1, m.firstVertex, m.firstVertex + m.vertexCount);
    for (const action of ACTIONS) for (const k of [0, 1, 2]) {
      assert.ok(sampleCloseViewHero(a, s, input({ nowMs: 1e5 + k * 137, speed: k === 1 ? 2.4 : 0, gaitPhase: k * .33, action }), f));
      const g = s.global, seg = legs.map(([e, h]) => [[g[e * 16 + 12], g[e * 16 + 13], g[e * 16 + 14]], [g[h * 16 + 12], g[h * 16 + 13], g[h * 16 + 14]]]);
      const dist = (p: number[], [A, B]: number[][]) => { const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], q = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, t = Math.max(-.1, Math.min(1.3, ((p[0] - A[0]) * d[0] + (p[1] - A[1]) * d[1] + (p[2] - A[2]) * d[2]) / q)); return Math.hypot(p[0] - A[0] - d[0] * t, p[1] - A[1] - d[1] * t, p[2] - A[2] - d[2] * t); };
      for (let v = 0; v < a.vertexCount; v++) { if (!skinned[v] || !(w[v] >= .5)) continue; const p = [s.vertices[v * 6], s.vertices[v * 6 + 1], s.vertices[v * 6 + 2]], d = Math.min(dist(p, seg[0]), dist(p, seg[1]));
        assert.ok(d < .3, `${a.body || 'male'} ${action?.kind || 'idle'}: crystal vertex ${v} on its lower leg (${d.toFixed(3)})`); checked++; }
    }
    assert.ok(checked > 3000);
  }
});

test('forms: hidden on the power suit (its own kit, no crystal shading); kept with Iron Fists; Ember Form and the robot replace the body', () => {
  const s = createHeroPoseState(male), f = createHeroFrame(male);
  assert.ok(sampleCloseViewHero(male, s, input({ powerSuit: true }), f)); assert.equal(f.kitSet, 'suit'); assert.equal(f.bodyShade, 0);
  const save = journey(); grantSkin(save, ARMOUR); wearSkin(save, 'armour', ARMOUR); save.equipment.primary = { id: 'primary-iron-fists', name: 'Iron Fists', slot: 'primary', power: 3 };
  const st = createWardrobePose(male);
  assert.ok(poseWardrobe(st, save, { nowMs: 500, reducedMotion: true, form: { kind: 'playerIronFists', scale: 1 } })); assert.equal(st.frame.kitSet, 'crystal'); assert.equal(st.frame.bodyShade, 1);
  assert.ok(poseWardrobe(st, save, { nowMs: 500, reducedMotion: true, form: { kind: 'playerPowerSuit', scale: 1 } })); assert.equal(st.frame.kitSet, 'suit'); assert.equal(st.frame.bodyShade, 0);
  assert.ok(poseWardrobe(st, save, { nowMs: 500, reducedMotion: true, form: { kind: 'playerEmberForm', scale: 1.3 } })); assert.ok(st.native, 'the form\'s own model: no hero, no crystal');
  // the game passes the body look the same way, and the shader takes it from the frame
  assert.match(read('../src/close-view.ts'), /const B = bodyLook\(g\.save\); input\.bodyKit = B\.kit; input\.bodyShade = B\.shade;/);
  const uni: any = {}, gl: any = new Proxy({}, { get: (_o, k) => k === 'uniform1f' ? (u: string, v: number) => { uni[u] = v; } : typeof k === 'string' && /^[A-Z]/.test(k) ? 1 : () => {} });
  const prog = { p: {}, U: new Proxy({}, { get: (_o, k) => k }) };
  for (const shade of [1, 0]) { drawHeroGL(gl, { program: prog, vao: {}, texture: {} }, { alpha: 1, powerSuit: false, tint: [1, 1, 1], hitFlash: 0, indexCount: 3, ghostCount: 0, bodyShade: shade }, 0, () => {}, () => {}, [0, 0, 0]); assert.equal(uni.u_body, shade); }
  const order = ['if (v_class==4)', 'if (v_layer==1 || v_class==0)', 'if (u_powerSuit>.5)', 'if(u_body>.5) result=crystalBody(result,c);'].map((t) => HERO_FRAGMENT_BODY.indexOf(t));
  assert.ok(order.every((i, k) => i >= 0 && (k === 0 || i > order[k - 1])), 'mask, hair, lenses and the suit return before the crystal');
});

test('Standard View draws crystal forearms, hands and shoulder marks for both bodies, inside the outline; hidden in the robot and Ember Form', () => {
  const rec = () => { const calls: string[] = []; const ctx: any = new Proxy({}, { get: (_t, k) => typeof k === 'string' && /^[a-z]/.test(k) && !['fillStyle', 'strokeStyle', 'lineWidth', 'globalAlpha', 'lineCap'].includes(k) ? (...a: any[]) => calls.push(`${k}(${a.map((v) => typeof v === 'number' ? Math.round(v) : String(v)).join(',')})`) : undefined, set: (_t, k, v) => { calls.push(`${String(k)}=${v}`); return true; } }); return { calls, ctx }; };
  const C = cosmetic(ARMOUR)!.std.armour;
  for (const body of ['male', 'female']) {
    const s = journey(); setWayfarerBody(s, body); s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 1 };
    const plain = rec(); drawWayfarerSprite(plain.ctx, s, 40, 1, 1, false);
    grantSkin(s, ARMOUR); wearSkin(s, 'armour', ARMOUR); const worn = rec(); drawWayfarerSprite(worn.ctx, s, 40, 1, 1, false);
    for (const c of [C.arm, C.hand, C.shoulder, C.prism]) { assert.ok(worn.calls.includes(`fillStyle=${c}`), `${body}: ${c}`); assert.ok(!plain.calls.includes(`fillStyle=${c}`)); }
    const rects = (calls: string[]) => calls.filter((q) => q.startsWith('fillRect(')).map((q) => q.slice(9, -1).split(',').map(Number));
    const box = (r: number[][]) => [Math.min(...r.map((q) => q[0])), Math.max(...r.map((q) => q[0] + q[2]))];
    assert.deepEqual(box(rects(worn.calls)), box(rects(plain.calls)), `${body}: the silhouette's width is unchanged`);
    assert.equal(wayfarerArmourGlobal(), null, 'restored after the preview draw');
  }
  assert.ok(STD_CRYSTAL_ARMOUR.female.x < STD_CRYSTAL_ARMOUR.male.x);
  assert.match(read('../src/renderer.ts'), /STD_ARMOUR = mech \|\| activeSkill\(g\.save, "ember-form"\) \? null : bodyLook\(g\.save\)\.std;/);
});

test('the Wardrobe: an Armour row with Default, nothing to try on, and the preview wears it at once', () => {
  const s = journey(); s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 1 };
  assert.equal(wardrobeSkinRows(s).length, 15, 'the weapon and tool rows as before');
  assert.deepEqual(wardrobeArmourRows(s).map((r) => [r.type, r.worn, r.skins.filter((k: any) => !k.craft).map((k) => k.name)]), [['armour', '', ['?', '?']], ['head', '', ['?']]]); // (the crafted skins, 2026-12-27, are listed with their Make button: boss-skins.test.ts) // and the Head row: the crystal mask (2026-12-24)
  grantSkin(s, ARMOUR); assert.deepEqual(wardrobeArmourRows(s)[0].skins.filter((k: any) => !k.craft).map((k) => [k.name, k.owned]), [['Crystalline armour', true], ['?', false]]);
  assert.equal(wardrobeTryOn(s, 'armour'), s, 'the body has nothing to try on');
  const st = createWardrobePose(male); assert.ok(poseWardrobe(st, s, { nowMs: 500, reducedMotion: true }));
  const plain = st.gearVertices.slice(0, st.gearFloats); assert.equal(st.frame.kitSet, 'standard');
  wearSkin(s, 'armour', ARMOUR); assert.ok(poseWardrobe(st, s, { nowMs: 500, reducedMotion: true }));
  assert.equal(st.frame.kitSet, 'crystal'); assert.match(st.heldKey, /crystalline:armour/); assert.notDeepEqual(st.gearVertices.slice(0, st.gearFloats), plain);
  assert.ok(st.gearFloats <= st.gearVertices.length);
  const lab = journey(); grantAllCosmetics(lab, 'crystalline'); assert.equal(wornSkin(lab, 'armour'), ARMOUR, 'the Proving Ground\'s Crystalline set includes it');
  assert.match(read('../src/wardrobe.ts'), /\['body', 'Armour'\]/);
  void CLOSE_VIEW_CRYSTAL_ARMOR;
});
