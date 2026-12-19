// The Ascetic's wretched body, six visual passes (Tim, 2026-12-18): worn with the Ascetic's Headdress the Wayfarer wears only a
// loincloth (a wrap round the hips, a front and a back flap, a knot and its tail); she also wears a band across her chest, he is
// bare-chested. The skin (ribs, sinew, ash, scars, the wrap, her band, the wrist and ankle wraps) is painted by the hero shader on
// the body's own bind positions (close-view-hero-gl.ts HERO_ASCETIC_SKIN); the kit adds what stands off the body, inside the
// standard kit's budget; the mask stays a separable group for a later head piece.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { freshSave } from '../src/types.ts';
import { asceticItem, ASCETIC_BODY } from '../src/ascetic-headdress.ts';
import { bodyLook } from '../src/cosmetics.ts';
import { decodeCloseViewHero, closeViewHeroBodyAsset, createHeroPoseState, createHeroFrame, sampleCloseViewHero, HERO_BODY_KITS, HERO_GAUNT } from '../src/close-view-hero.ts';
import { HERO_FRAGMENT_BODY, HERO_VERTEX_BODY, HERO_ASCETIC_SKIN, HERO_STATIC_FLOATS, HERO_BIND_NONE, heroBindPositions } from '../src/close-view-hero-gl.ts';
import { CLOSE_VIEW_ASCETIC, CLOSE_VIEW_ASCETIC_KIT, CLOSE_VIEW_ASCETIC_KIT_F, CLOSE_VIEW_ASCETIC_KIT_TRIANGLES, CLOSE_VIEW_ASCETIC_KIT_F_TRIANGLES, CLOSE_VIEW_ASCETIC_MASK_PARTS,
  CLOSE_VIEW_ASCETIC_MASK_TRIANGLES, CLOSE_VIEW_ASCETIC_BODY_KIT, CLOSE_VIEW_ASCETIC_BODY_KIT_F, CLOSE_VIEW_WAYFARER_KIT_TRIANGLES, CLOSE_VIEW_SUIT_KIT_TRIANGLES, CLOSE_VIEW_WRAITH_KIT_TRIANGLES,
  CLOSE_VIEW_CRYSTAL_KIT_TRIANGLES, CLOSE_VIEW_CALLOW_KIT_TRIANGLES, CLOSE_VIEW_MANTLE_KIT_TRIANGLES } from '../src/close-view-player-forms.ts';
import { HERO_KIT_MAX_TRIANGLES, MODEL_FLOATS, writeCloseViewHeroKit } from '../src/close-view-models.ts';
import { drawAsceticStd, drawWayfarerSprite, STD_ASCETIC } from '../src/renderer.ts';

const meta = JSON.parse(fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url), 'utf8')), bin = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
const source = decodeCloseViewHero(meta, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength), [{ width: 1024, height: 1024 }, { width: 1024, height: 1024 }]);
const tris = (kit: any) => kit.reduce((n: number, p: any) => n + p.vertices.length / 3, 0);
function mockCtx() { const bad: string[] = []; let calls = 0;
  const ctx: any = new Proxy({}, { get(t: any, k: string) { if (k in t) return t[k]; if (k === 'canvas') return { width: 800, height: 800 }; if (k === 'measureText') return () => ({ width: 10 });
    if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} }); return (...a: any[]) => { calls++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${k}(${a.join(',')})`); }; },
    set(t: any, k: string, v: any) { if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${k}=${v}`); t[k] = v; return true; } });
  return { ctx, bad, calls: () => calls }; }

test('budgets: both kits inside the standard kit (so the kit buffer is unchanged), the mask a fixed leading group', () => {
  for (const n of [CLOSE_VIEW_ASCETIC_KIT_TRIANGLES, CLOSE_VIEW_ASCETIC_KIT_F_TRIANGLES]) assert.ok(n <= CLOSE_VIEW_WAYFARER_KIT_TRIANGLES && n <= HERO_KIT_MAX_TRIANGLES, `${n} triangles`);
  assert.equal(CLOSE_VIEW_ASCETIC_KIT_TRIANGLES, tris(CLOSE_VIEW_ASCETIC_KIT)); assert.equal(CLOSE_VIEW_ASCETIC_KIT_F_TRIANGLES, tris(CLOSE_VIEW_ASCETIC_KIT_F));
  assert.equal(Math.max(CLOSE_VIEW_WAYFARER_KIT_TRIANGLES, CLOSE_VIEW_SUIT_KIT_TRIANGLES, CLOSE_VIEW_CRYSTAL_KIT_TRIANGLES, CLOSE_VIEW_WRAITH_KIT_TRIANGLES, CLOSE_VIEW_ASCETIC_KIT_TRIANGLES, CLOSE_VIEW_ASCETIC_KIT_F_TRIANGLES, CLOSE_VIEW_CALLOW_KIT_TRIANGLES, CLOSE_VIEW_MANTLE_KIT_TRIANGLES), CLOSE_VIEW_WAYFARER_KIT_TRIANGLES, 'the kit buffer stays the standard kit\'s');
  // the mask: the same leading parts in both kits, all on the head, and nothing of it in the body kits
  assert.ok(CLOSE_VIEW_ASCETIC_MASK_PARTS > 0); assert.equal(CLOSE_VIEW_ASCETIC_MASK_TRIANGLES, 86, 'the mask and its crown, as before');
  for (const kit of [CLOSE_VIEW_ASCETIC_KIT, CLOSE_VIEW_ASCETIC_KIT_F]) { kit.forEach((p: any, i: number) => assert.equal(p.group, i < CLOSE_VIEW_ASCETIC_MASK_PARTS ? 'mask' : 'body'));
    for (const p of kit.slice(0, CLOSE_VIEW_ASCETIC_MASK_PARTS)) assert.equal(p.node, 3, 'the mask rides the head'); }
  for (let i = 0; i < CLOSE_VIEW_ASCETIC_MASK_PARTS; i++) assert.deepEqual(CLOSE_VIEW_ASCETIC_KIT[i].vertices, CLOSE_VIEW_ASCETIC_KIT_F[i].vertices);
  assert.deepEqual(CLOSE_VIEW_ASCETIC_BODY_KIT, CLOSE_VIEW_ASCETIC_KIT.slice(CLOSE_VIEW_ASCETIC_MASK_PARTS)); assert.deepEqual(CLOSE_VIEW_ASCETIC_BODY_KIT_F, CLOSE_VIEW_ASCETIC_KIT_F.slice(CLOSE_VIEW_ASCETIC_MASK_PARTS));
  assert.ok(CLOSE_VIEW_ASCETIC_BODY_KIT.every((p: any) => p.group === 'body' && p.node !== 3));
});

test('both bodies: the loincloth on both (band, two flaps, knot, tail), her band\'s tail on hers only; his chest bare', () => {
  const s: any = freshSave(); s.equipment.primary = asceticItem(s); assert.equal(bodyLook(s).kit, 'ascetic'); s.wayfarer = { ...s.wayfarer, body: 'female' }; assert.equal(bodyLook(s).kit, 'asceticF');
  assert.equal(HERO_BODY_KITS.ascetic, CLOSE_VIEW_ASCETIC_KIT); assert.equal(HERO_BODY_KITS.asceticF, CLOSE_VIEW_ASCETIC_KIT_F); assert.equal(ASCETIC_BODY.shade, HERO_GAUNT.shade);
  const hips = (kit: any) => kit.filter((p: any) => p.group === 'body' && p.node === 28), his = hips(CLOSE_VIEW_ASCETIC_KIT), hers = hips(CLOSE_VIEW_ASCETIC_KIT_F);
  assert.equal(his.length, 5, 'band, front flap, back flap, knot, tail'); assert.equal(hers.length, 5); assert.equal(tris(his), tris(hers));
  assert.equal(his.filter((p: any) => p.blend).length, 3, 'the two flaps and the tail swing with the thighs');
  const front = his.find((p: any) => p.blend && Math.min(...p.vertices.map((v: any) => v[2])) > 0), back = his.find((p: any) => p.blend && Math.max(...p.vertices.map((v: any) => v[2])) < -.1);
  assert.ok(front && back, 'a flap in front and one behind'); assert.ok(Math.min(...front.vertices.map((v: any) => v[1])) < Math.min(...back.vertices.map((v: any) => v[1])), 'the front flap hangs longer');
  for (const p of his.filter((q: any) => q.blend)) for (const v of p.vertices) { assert.equal(v.length, 6); assert.ok([28, 30, 32].includes(v[3]) && [28, 30, 32].includes(v[4])); assert.ok(v[5] >= 0 && v[5] <= 1); }
  const torso = (kit: any) => kit.filter((p: any) => p.group === 'body' && p.node === 24);
  assert.equal(torso(CLOSE_VIEW_ASCETIC_KIT).length, 0, 'his chest: nothing on it (bare; the bones are painted)'); assert.equal(torso(CLOSE_VIEW_ASCETIC_KIT_F).length, 1, 'hers: the band\'s tail (the band is painted)');
  for (const kit of [CLOSE_VIEW_ASCETIC_KIT, CLOSE_VIEW_ASCETIC_KIT_F]) for (const p of kit) { for (const v of p.vertices) assert.ok(v.every(Number.isFinite)); if (p.shade) { assert.equal(p.shade.length, p.vertices.length); assert.ok(p.shade.every((k: number) => k > .4 && k <= 1.2)); } }
});

test('Close View: both bodies through idle, walk, run and the Viscera Wave pose (and reduced motion), no NaN, the whole kit drawn', () => {
  for (const body of ['male', 'female']) { const asset = closeViewHeroBodyAsset(source, body), kit = body === 'female' ? 'asceticF' : 'ascetic', n = body === 'female' ? CLOSE_VIEW_ASCETIC_KIT_F_TRIANGLES : CLOSE_VIEW_ASCETIC_KIT_TRIANGLES;
    const st = createHeroPoseState(asset), fr = createHeroFrame(asset), out = new Float32Array(200 * 3 * MODEL_FLOATS);
    const cases = [{ speed: 0, gaitPhase: 0 }, { speed: 1.2, gaitPhase: 0 }, { speed: 1.2, gaitPhase: 3.1 }, { speed: 4, gaitPhase: 0 }, { speed: 4, gaitPhase: 1.6 }, { speed: 4, gaitPhase: 4.2 }]
      .flatMap((c) => [false, true].map((reducedMotion) => ({ ...c, reducedMotion, action: null as any })));
    for (const phase of [0, .15, .3, .55, .8, 1]) cases.push({ speed: 0, gaitPhase: 0, reducedMotion: false, action: { kind: 'melee', profile: 'hammer', phase, durationMs: 560, poseMs: 5000, yaw: .4 } });
    for (const c of cases) {
      const ok = sampleCloseViewHero(asset, st, { nowMs: 5000 + c.gaitPhase * 100, x: 3, y: 4, groundZ: 0, liftZ: 0, yaw: .4, height: 1.3776, alpha: 1, tint: [1, 1, 1], hitFlash: 0, wayfarerKit: true, powerSuit: false, bodyKit: kit, bodyShade: ASCETIC_BODY.shade, ...c }, fr);
      assert.ok(ok && fr.ready); assert.equal(fr.kitSet, kit); assert.equal(fr.kitVertexCount, n * 3); assert.equal(fr.bodyShade, ASCETIC_BODY.shade);
      for (let i = 0; i < fr.vertexCount * 6; i++) assert.ok(Number.isFinite(fr.positionsNormals[i]));
      const end = writeCloseViewHeroKit(out, 0, { alpha: 1, tint: [1, 1, 1], hitFlash: 0 }, fr); assert.equal(end, n * 3 * MODEL_FLOATS);
      for (let i = 0; i < end; i++) assert.ok(Number.isFinite(out[i]), `${body} ${JSON.stringify(c)} kit float ${i}`); } }
});

test('the painted skin: the bind positions ride as a static attribute, the shader carries the table\'s numbers, her band is hers alone', () => {
  for (const body of ['male', 'female']) { const asset = closeViewHeroBodyAsset(source, body), B = heroBindPositions(asset); assert.equal(B.length, asset.vertexCount * 3); assert.equal(heroBindPositions(asset), B, 'baked once');
    for (const m of asset.meta.meshes) { const skinned = m.skin >= 0 && !m.procedural; for (let v = m.firstVertex; v < m.firstVertex + m.vertexCount; v++) { assert.ok(Number.isFinite(B[v * 3]) && Number.isFinite(B[v * 3 + 1]) && Number.isFinite(B[v * 3 + 2])); if (!skinned) assert.equal(B[v * 3 + 1], HERO_BIND_NONE); } } }
  assert.equal(HERO_STATIC_FLOATS, 7); assert.match(HERO_VERTEX_BODY, /in vec3 a_bind;/); assert.match(HERO_VERTEX_BODY, /v_bind=a_bind;/);
  const S = HERO_ASCETIC_SKIN, F = HERO_FRAGMENT_BODY;
  for (const fn of ['asceticWrap', 'asceticBand', 'asceticChest', 'asceticMarks', 'asceticWraps', 'asceticCloth']) assert.ok(F.includes(`${fn}(`), fn);
  assert.match(F, /uniform float u_female;/); assert.match(F, /if\(u_female<\.5\|\|abs\(B\.x\)>0\.3350/, 'her band only on her body');
  for (const n of [S.wrap.top, S.wrap.base, S.band.y0, S.band.y1, S.ribs.y0, S.ribs.step, S.wraps.x0, S.wraps.y1]) assert.ok(F.includes(Number(n).toFixed(4)), `${n} in the shader`);
  assert.ok(!/NaN|undefined|Infinity/.test(F)); assert.match(F, /if\(u_body>4\.5\) return likenessGlaze\(c\);\s*\/\/[^\n]*\n\s*if\(u_body>3\.5\) return callowCloth\(c\);/);
  // her band covers her bust (close-view-hero.ts HERO_FEMALE's sculpt) and sits above the ribs it hides
  assert.ok(S.band.y0 < 1.7 && S.band.y1 > 1.81 && S.ribs.y0 < S.band.y0); assert.ok(S.wrap.base < S.wrap.top && S.wrap.top <= CLOSE_VIEW_ASCETIC.loin.band.y + CLOSE_VIEW_ASCETIC.loin.band.h + .01, 'the painted wrap runs up under the band');
});

test('Standard View: both bodies, every facing, both sizes and the gait\'s sway, no NaN; her band, his bare chest', () => {
  for (const female of [false, true]) for (const facing of ['down', 'up', 'left', 'right']) for (const small of [false, true]) for (const sway of [0, 1]) {
    const m = mockCtx(), fills: string[] = []; const rect = (c: string, x: number, y: number, w: number, h: number) => { fills.push(c); for (const v of [x, y, w, h]) assert.ok(Number.isFinite(v)); m.ctx.fillRect(x, y, w, h); };
    drawAsceticStd(m.ctx, rect, (a: number, b: number) => [100 + a * 40, 100 + b * 40], ASCETIC_BODY.std.ascetic, female, facing, small, sway); assert.deepEqual(m.bad, []);
    const R = ASCETIC_BODY.std.ascetic; assert.ok(fills.includes(R.rag) && fills.includes(R.band), 'the loincloth'); assert.ok(fills.includes(R.ash), 'ash up the shins');
    if (female) assert.ok(fills.filter((c) => c === R.ragDark).length >= 3, 'her band'); }
  for (const body of ['male', 'female']) for (const s of [44, 64, 200]) { const sv: any = freshSave(); sv.wayfarer = { ...sv.wayfarer, body }; sv.equipment.primary = asceticItem(sv); const w = mockCtx(); drawWayfarerSprite(w.ctx, sv, s, 1, 1, false); assert.deepEqual(w.bad, []); }
  assert.ok(STD_ASCETIC.waist[2] < STD_ASCETIC.torso[2], 'the waist narrower than the ribcage');
});
