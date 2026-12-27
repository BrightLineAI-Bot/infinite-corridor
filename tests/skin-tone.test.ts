// Her skin tone (Tim, 2026-12-24): a Wardrobe choice, from the start, of the colour of her bare skin (the Ascetic's Headdress's gaunt
// body, her bare head under a head piece): white to jet black, and pale blue, pink, deep red and pale green. Nothing else changes: her
// white hair, her eyes, cloth, armour and masks keep theirs. Natural (no choice) is exactly the look before.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { asceticItem } from '../src/ascetic-headdress.ts';
import { SKIN_TONES, skinTone, setSkinTone, skinToneVec, skinToneStd, NO_TONE, ensureCosmetics, grantSkin, wearSkin } from '../src/cosmetics.ts';
import { setHeroHeadInput } from '../src/suit-looks.ts';
import { decodeCloseViewHero, closeViewHeroBodyAsset, createHeroPoseState, createHeroFrame, sampleCloseViewHero, HERO_GAUNT } from '../src/close-view-hero.ts';
import { HERO_FRAGMENT_BODY, drawHeroGL } from '../src/close-view-hero-gl.ts';
import { drawWayfarerSprite } from '../src/renderer.ts';
import { wardrobeToneRow, createWardrobePose, poseWardrobe } from '../src/wardrobe.ts';
import { setWayfarerBody } from '../src/journey-start.ts';
import { createLabFixture } from '../src/proving-ground-labs.ts';
import { Game } from '../src/game.ts';
import { render } from '../src/renderer.ts';

const read = (p: string) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const meta = JSON.parse(read('../assets/wayfarer/rogue-v2.json')), file = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
const male = decodeCloseViewHero(meta, file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)), female = closeViewHeroBodyAsset(male, 'female');
const journey = (seed = 'TONES') => { const s: any = freshSave(); s.seed = seed; return s; };
const ascetic = (s: any) => { s.equipment.primary = asceticItem(s, 0); return s; };
const base = () => ({ nowMs: 100000, reducedMotion: true, x: 3, y: 4, groundZ: .3, liftZ: 0, yaw: .4, height: 1.3776, speed: 0, gaitPhase: 0, action: null, alpha: 1, tint: [1, 1, 1], hitFlash: 0, wayfarerKit: true });
function hero(asset: any, save: any) { const st = createHeroPoseState(asset), f = createHeroFrame(asset), I: any = base(); I.powerSuit = false; setHeroHeadInput(I, save, '', HERO_GAUNT.bare); assert.ok(sampleCloseViewHero(asset, st, I, f)); return { f, I }; }
const rec = () => { const fills: string[] = []; const ctx: any = new Proxy({ canvas: { width: 390, height: 844 }, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) },
  { get: (o: any, k: string) => k in o ? o[k] : () => {}, set: (o: any, k: string, v: any) => { if (k === 'fillStyle' && typeof v === 'string') fills.push(v); o[k] = v; return true; } }); return { ctx, fills }; };
const NATURAL = { skin: '#c09a74', hair: '#d8d4c8', gold: '#e0ad3c', rag: '#9a8562' }; // ascetic-headdress.ts ASCETIC_BODY.std.ascetic

test('the table: the tones in Tim\'s order, every one offered from the start, Natural the default', () => {
  assert.deepEqual(SKIN_TONES.map((t) => t.id), ['white', 'pale', 'ash', 'tan', 'umber', 'chocolate', 'charcoal', 'jet', 'blue', 'pink', 'red', 'green']);
  const lum = (t: any) => .2126 * t.close[0] + .7152 * t.close[1] + .0722 * t.close[2], ramp = SKIN_TONES.slice(0, 8).map(lum);
  for (let i = 1; i < ramp.length; i++) assert.ok(ramp[i] < ramp[i - 1], `${SKIN_TONES[i].id} darker than ${SKIN_TONES[i - 1].id}`); // white … jet black
  for (const t of SKIN_TONES) { assert.match(t.hex, /^#[0-9a-f]{6}$/); assert.equal(t.close.length, 3); }
  const s = journey(); assert.equal(skinTone(s), null); assert.equal(skinToneVec(s), NO_TONE); assert.equal(s.wayfarer?.cosmetics, undefined, 'nothing stored until chosen');
  const row = wardrobeToneRow(s); assert.equal(row.length, SKIN_TONES.length + 1); assert.equal(row[0].name, 'Natural'); assert.ok(row[0].on);
  for (const t of SKIN_TONES) { assert.equal(setSkinTone(s, t.id).ok, true, `${t.id} offered`); assert.equal(skinTone(s), t); assert.ok(wardrobeToneRow(s).find((r: any) => r.id === t.id).on); }
  assert.equal(setSkinTone(s, 'plaid').ok, false); assert.equal(skinTone(s)?.id, 'green', 'a refused tone changes nothing');
  assert.equal(setSkinTone(s, '').ok, true); assert.equal(skinTone(s), null, 'back to Natural');
});

test('Close View: Natural is the render input as before; a tone changes only the skin tone the shader reads', () => {
  for (const asset of [male, female]) {
    const plain = ascetic(journey()), toned = ascetic(journey()); setSkinTone(toned, 'chocolate');
    const a = hero(asset, plain), b = hero(asset, toned);
    assert.deepEqual(Array.from(a.f.skinTone), [0, 0, 0, 0], 'Natural: the tone off');
    assert.deepEqual(Array.from(b.f.skinTone), [...SKIN_TONES.find((t) => t.id === 'chocolate')!.close, 1].map((v) => Math.fround(v)));
    assert.deepEqual(a.f.positionsNormals, b.f.positionsNormals, 'the body unchanged'); assert.deepEqual(a.f.kitPositionsNormals, b.f.kitPositionsNormals, 'the rags unchanged');
    assert.equal(a.f.kitSet, b.f.kitSet); assert.equal(a.f.bodyShade, b.f.bodyShade); assert.equal(a.f.headKit, b.f.headKit);
  }
  // the shader: the tone over the skin only, before the ash and the cloth; never the hair, the gold, the lenses or the outfit
  const asc = HERO_FRAGMENT_BODY.slice(HERO_FRAGMENT_BODY.indexOf('vec3 asceticSkin(vec3 c) {'), HERO_FRAGMENT_BODY.indexOf('vec3 asceticHeadSkin()'));
  assert.ok(asc.indexOf('skin=toneSkin(skin)') > 0 && asc.indexOf('skin=toneSkin(skin)') < asc.indexOf('skin=mix(skin,'), 'the tone under the ash');
  assert.match(HERO_FRAGMENT_BODY, /vec3 asceticHeadSkin\(\) \{[\s\S]*?return toneSkin\(/, 'her bare head too');
  const gold = HERO_FRAGMENT_BODY.slice(HERO_FRAGMENT_BODY.indexOf('vec3 asceticGold(vec3 c) {'), HERO_FRAGMENT_BODY.indexOf('}', HERO_FRAGMENT_BODY.indexOf('vec3 asceticGold(vec3 c) {') + 30) + 1);
  assert.doesNotMatch(gold, /toneSkin/, 'the gold untouched');
  assert.equal((HERO_FRAGMENT_BODY.match(/toneSkin\(/g) || []).length, 3, 'defined once, used for the body and the bare head only');
  assert.match(HERO_FRAGMENT_BODY, /if\(u_skinTone\.w<\.5\) return s;/, 'off: the skin exactly as before');
  // the draw passes the frame's tone as one uniform
  const uni: any = {}, gl: any = new Proxy({}, { get: (_o, k) => k === 'uniform4f' ? (u: string, ...v: number[]) => { uni[u] = v; } : typeof k === 'string' && /^[A-Z]/.test(k) ? 1 : () => {} });
  const prog = { p: {}, U: new Proxy({}, { get: (_o, k) => k }) }, frame: any = { alpha: 1, powerSuit: false, tint: [1, 1, 1], hitFlash: 0, indexCount: 3, ghostCount: 0, bodyShade: 3, skinTone: new Float32Array([.2, .3, .4, 1]) };
  drawHeroGL(gl, { program: prog, vao: {}, texture: {} }, frame, 0, () => {}, () => {}, [0, 0, 0]); assert.deepEqual(uni.u_skinTone.map((v: number) => Math.round(v * 10) / 10), [.2, .3, .4, 1]);
  frame.skinTone = undefined; drawHeroGL(gl, { program: prog, vao: {}, texture: {} }, frame, 0, () => {}, () => {}, [0, 0, 0]); assert.deepEqual(uni.u_skinTone, [0, 0, 0, 0], 'a frame without one: off');
});

test('Standard View: the Headdress\'s skin takes the tone; her hair, the gold mask and the rags keep theirs; without bare skin nothing changes', () => {
  for (const body of ['male', 'female']) for (const t of SKIN_TONES) {
    const s = ascetic(journey()); setWayfarerBody(s, body); setSkinTone(s, t.id); const r = rec(); drawWayfarerSprite(r.ctx, s, 40, 1, 1, false);
    assert.ok(r.fills.includes(t.hex), `${body} ${t.id}: the skin`); assert.ok(!r.fills.includes(NATURAL.skin), `${body} ${t.id}: no natural skin left`);
    for (const c of [NATURAL.hair, NATURAL.gold, NATURAL.rag]) assert.ok(r.fills.includes(c), `${body} ${t.id}: ${c} kept`);
  }
  const look = { skin: NATURAL.skin, skinLit: '#000', skinDark: '#000', rib: '#000', foot: '#000', hair: NATURAL.hair, gold: NATURAL.gold };
  assert.equal(skinToneStd(look, null), look, 'Natural: the look itself'); const one = skinToneStd(look, SKIN_TONES[0]); assert.equal(skinToneStd(look, SKIN_TONES[0]), one, 'one look a tone');
  assert.equal(one.hair, NATURAL.hair); assert.equal(one.gold, NATURAL.gold);
  const plain = rec(), toned = rec(), s = journey(), q = journey(); setSkinTone(q, 'jet'); drawWayfarerSprite(plain.ctx, s, 40, 1, 1, false); drawWayfarerSprite(toned.ctx, q, 40, 1, 1, false);
  assert.deepEqual(toned.fills, plain.fills, 'in her own suit no skin shows: the same drawing');
  // in the game: her own sprite, in the robot's glass and on the gaunt body in the suit
  for (const kind of ['', 'robot', 'suit']) {
    const { game: g } = createLabFixture({ lab: 'close-view', scenario: 'terrain-ramps', now: 100000 }); g.enemies = []; g.presentation = { effectiveQuality: 'full', reduceMotion: true }; g.save.perception.aperture = 3255; ascetic(g.save); setSkinTone(g.save, 'blue');
    if (kind) { g.save.farArray = { listeners: 3, gate: 3 }; g.save.consumables.submersible = 1; g.save.materials.cinderIron = 10; assert.ok(g.useConsumable('submersible', 100000)); if (kind === 'suit') assert.ok(g.useConsumable('submersible', 100000)); }
    g.save.closeView = false; const r = rec(); render(r.ctx, g, 390, 844, 100100); assert.ok(r.fills.includes(SKIN_TONES.find((t) => t.id === 'blue')!.hex), `${kind || 'on foot'}: toned`);
  }
});

test('the Wardrobe preview takes it; saves keep it (additive at schema 14) and a reload resumes it', () => {
  const s = ascetic(journey()); setSkinTone(s, 'red'); const st = createWardrobePose(female); assert.ok(poseWardrobe(st, s, { nowMs: 0, reducedMotion: true })); assert.equal(st.frame.skinTone[3], 1);
  const back = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(back.version, 14); assert.equal(skinTone(back)?.id, 'red');
  const bad = journey(); ensureCosmetics(bad, true); bad.wayfarer.cosmetics.skinTone = 'plaid'; assert.equal(migrateSave(JSON.parse(JSON.stringify(bad))).wayfarer.cosmetics.skinTone, undefined, 'an unknown tone: Natural');
  const blank = journey(); ensureCosmetics(blank, true); blank.wayfarer.cosmetics.skinTone = ''; assert.equal(migrateSave(JSON.parse(JSON.stringify(blank))).wayfarer.cosmetics.skinTone, undefined);
  const worn = journey(); grantSkin(worn, 'crystal-mask:head'); wearSkin(worn, 'head', 'crystal-mask:head'); setSkinTone(worn, 'green'); const m = migrateSave(JSON.parse(JSON.stringify(worn)));
  assert.equal(m.wayfarer.cosmetics.worn.head, 'crystal-mask:head'); assert.equal(skinTone(m)?.id, 'green', 'kept beside the other Wardrobe choices');
  const { game: g } = createLabFixture({ lab: 'close-view', scenario: 'terrain-ramps', now: 100000 }); ascetic(g.save); setSkinTone(g.save, 'charcoal'); g.exportSnapshot(100100);
  const h: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.save))), 100200); assert.equal(skinTone(h.save)?.id, 'charcoal'); assert.deepEqual(Array.from(hero(female, h.save).f.skinTone).slice(3), [1]);
});

test('relic armour that shows bare skin (the Berserker\'s Emblem) takes the tone in both views; Natural is the look itself; the Headdress still wins', async () => {
  const { relicToneStd, RELIC_BARE_SKIN, RELIC_ARMOR_LOOKS, relicBodyLook } = await import('../src/relic-armor-looks.ts');
  const { bodyLook } = await import('../src/cosmetics.ts');
  const wearing = (body: string) => { const s: any = journey('RELIC'); setWayfarerBody(s, body); s.equipment.armor = { ...s.equipment.armor, relicArmor: 'berserkerEmblem' }; return s; };
  const S = RELIC_ARMOR_LOOKS.berserkerEmblem.std, blue = SKIN_TONES.find((t) => t.id === 'blue')!;
  assert.deepEqual(Object.keys(RELIC_BARE_SKIN), ['berserkerEmblem', 'hoopward'], 'the looks with bare skin (and the Hoopward harness\'s toned body, 2026-12-27: boss-skin-looks.ts)');
  // Standard View: his bare torso in the tone, the chain, medallion, gem, trousers and boots as they were
  for (const body of ['male', 'female']) {
    const R = relicBodyLook(wearing(body)).std.relic; assert.equal(relicToneStd(R, null), R, 'Natural: the look itself');
    const T = relicToneStd(R, blue); assert.equal(relicToneStd(R, blue), T, 'one look a tone'); assert.equal(T.torso, blue.hex);
    for (const k of ['hips', 'chain', 'medal', 'medalDark', 'gem', 'boot']) assert.equal(T[k], R[k], `${body}: ${k} kept`);
    assert.deepEqual(T.marks.slice(1), R.marks.slice(1), 'the sash mark kept');
    const plain = rec(), toned = rec(), a = wearing(body), b = wearing(body); setSkinTone(b, 'blue'); drawWayfarerSprite(plain.ctx, a, 40, 1, 1, false); drawWayfarerSprite(toned.ctx, b, 40, 1, 1, false);
    assert.ok(plain.fills.includes(S.torso) && !toned.fills.includes(S.torso), `${body}: the natural skin gone`); assert.ok(toned.fills.includes(blue.hex), `${body}: the tone`);
    for (const c of [S.chain, S.medal, S.gem, S.hips]) assert.ok(toned.fills.includes(c), `${body}: ${c} kept`);
    const nat = rec(), again = rec(), c = wearing(body); setSkinTone(c, ''); drawWayfarerSprite(nat.ctx, c, 40, 1, 1, false); drawWayfarerSprite(again.ctx, wearing(body), 40, 1, 1, false); assert.deepEqual(nat.fills, again.fills, 'Natural draws exactly as before');
  }
  // Close View: the Berserker's skin through the same tone (its own lit skin the reference); Natural: the tone off, the body unchanged
  const bz = HERO_FRAGMENT_BODY.slice(HERO_FRAGMENT_BODY.indexOf('vec3 rlBerserker('), HERO_FRAGMENT_BODY.indexOf('vec3 rlApothecary('));
  assert.match(bz, /vec3 skin=mix\([^;]*;\s*skin=toneSkinAt\(skin,/, 'the skin toned before the chest, armlet, bracers, wraps and her top are laid on it');
  assert.ok(HERO_FRAGMENT_BODY.indexOf('vec3 toneSkinAt(') < HERO_FRAGMENT_BODY.indexOf('vec3 rlBerserker('), 'declared before the relic looks');
  for (const asset of [male, female]) { const n = wearing(asset === female ? 'female' : 'male'), t = wearing(asset === female ? 'female' : 'male'); setSkinTone(t, 'jet');
    const a = hero(asset, n), b = hero(asset, t); assert.deepEqual(Array.from(a.f.skinTone), [0, 0, 0, 0]); assert.equal(b.f.skinTone[3], 1);
    assert.deepEqual(a.f.positionsNormals, b.f.positionsNormals); assert.equal(a.f.kitSet, b.f.kitSet); assert.equal(a.f.bodyShade, b.f.bodyShade); assert.ok(a.f.bodyShade > 6.5, 'the relic look\'s own shade'); }
  // Tim's order: the Headdress over the relic armour, the tone on whichever shows
  const both = wearing('male'); ascetic(both); setSkinTone(both, 'blue'); assert.equal(bodyLook(both).kit, 'ascetic'); const r = rec(); drawWayfarerSprite(r.ctx, both, 40, 1, 1, false); assert.ok(r.fills.includes(blue.hex) && !r.fills.includes(S.chain), 'the Headdress\'s body, toned');
});
