// The relic armour's looks (Tim, 2026-12-24: each piece "a different skin... for a male and female"): eleven looks, read from the
// id the armour item carries (save.equipment.armor.relicArmor), drawn by the hero shader (u_body 7..17, painted on the body's own
// bind positions) and a kit of their own in Close View, and by the plain sprite's rects in Standard View. Presentation only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { freshSave } from '../src/types.ts';
import { asceticItem, ASCETIC_BODY } from '../src/ascetic-headdress.ts';
import { bodyLook, BODY_PLAIN, grantSkin, wearSkin } from '../src/cosmetics.ts';
import { RELIC_ARMOR_IDS, RELIC_ARMOR_LOOKS, RELIC_ARMOR_SHADE_FROM, relicArmorLook, relicArmorWorn, relicBodyLook, lookIdFor, relicArmorGlsl, drawRelicArmorStd } from '../src/relic-armor-looks.ts';
import { RELIC_KITS, RELIC_KIT_LISTS, RELIC_KIT_MAX_TRIANGLES, RELIC_COAT_KITS, RELIC_COAT_PARTS, RELIC_HOODED_KITS, RELIC_KIT_PARTS } from '../src/relic-armor-kits.ts';
import { decodeCloseViewHero, closeViewHeroBodyAsset, createHeroPoseState, createHeroFrame, sampleCloseViewHero, HERO_BODY_KITS, HERO_HOODED_KITS, HERO_BODY_TRIANGLES } from '../src/close-view-hero.ts';
import { HERO_FRAGMENT_BODY, HERO_STATIC_FLOATS } from '../src/close-view-hero-gl.ts';
import { CLOSE_VIEW_WAYFARER_KIT, CLOSE_VIEW_WAYFARER_KIT_TRIANGLES, CLOSE_VIEW_WRAITH_KIT } from '../src/close-view-player-forms.ts';
import { HERO_KIT_MAX_TRIANGLES, HERO_EQUIPMENT_MAX_TRIANGLES, MODEL_FLOATS, writeCloseViewHeroKit } from '../src/close-view-models.ts';
import { FIRE_CLONE_EXTRA_VERTICES } from '../src/fire-clone-hero.ts';
import { drawWayfarerSprite } from '../src/renderer.ts';

const meta = JSON.parse(fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url), 'utf8')), bin = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
const source = decodeCloseViewHero(meta, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength), [{ width: 1024, height: 1024 }, { width: 1024, height: 1024 }]);
const SEXES = ['male', 'female'];
const wearing = (id: string, body = 'male') => { const s: any = freshSave(); s.seed = 'RELIC-LOOK'; s.wayfarer = { ...s.wayfarer, body }; if (id) s.equipment.armor = { ...s.equipment.armor, relicArmor: id }; return s; };
function mockCtx() { const bad: string[] = [], fills: string[] = [];
  const ctx: any = new Proxy({}, { get(t: any, k: string) { if (k in t) return t[k]; if (k === 'canvas') return { width: 800, height: 800 }; if (k === 'measureText') return () => ({ width: 10 });
    if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} }); return (...a: any[]) => { if (k === 'fillRect') fills.push(String(t.fillStyle)); for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${k}(${a.join(',')})`); }; },
    set(t: any, k: string, v: any) { if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${k}=${v}`); t[k] = v; return true; } });
  return { ctx, bad, fills }; }

test('eleven looks, every one with a look for both bodies: a kit, a shader code of its own and a Standard View drawing', () => {
  assert.equal(RELIC_ARMOR_IDS.length, 11);
  assert.deepEqual([...RELIC_ARMOR_IDS], ['spiderSilkCloak', 'adamantPlate', 'berserkerEmblem', 'apothecaryCoat', 'pressureSuit', 'tacticalBodyArmor', 'spellshaperVestments', 'marathonGambeson', 'trickShotMantle', 'timemastersGarb', 'soldiersUniform']);
  const shades = new Set();
  RELIC_ARMOR_IDS.forEach((id, i) => { const L = relicArmorLook(id); assert.ok(L, id); assert.equal(L.id, id); assert.ok(L.name && L.parts.length > 0, id);
    assert.equal(L.shade, RELIC_ARMOR_SHADE_FROM + i); shades.add(L.shade);
    for (const sex of SEXES) { const kit = L.kit[sex]; assert.ok(RELIC_KITS[kit], `${id} ${sex}`); assert.equal(HERO_BODY_KITS[kit], RELIC_KIT_LISTS[kit]); assert.ok(L[sex].close && L[sex].std, `${id} ${sex}`);
      const B = bodyLook(wearing(id, sex)); assert.equal(B.kit, kit); assert.equal(B.shade, L.shade); assert.equal(B.std.relic.id, id); assert.equal(B.skin, `relic:${id}`); } });
  assert.equal(shades.size, 11); assert.ok(Math.min(...shades) === 7, 'after the six existing body looks');
  assert.notEqual(RELIC_ARMOR_LOOKS.berserkerEmblem.kit.female, RELIC_ARMOR_LOOKS.berserkerEmblem.kit.male, 'her medallion sits on her chain-link top');
  assert.ok(RELIC_ARMOR_LOOKS.berserkerEmblem.female.close.top && !RELIC_ARMOR_LOOKS.berserkerEmblem.male.close.top, 'the top is hers alone; his chest bare');
  assert.equal(relicArmorLook('nope'), null); assert.equal(relicArmorLook(undefined), null); assert.equal(relicArmorLook('__proto__'), null);
});

test('budgets: every kit inside the standard kit\'s triangles (the kit buffer and reservations unchanged), on the rig\'s own bones (40 at most)', () => {
  assert.equal(RELIC_KIT_MAX_TRIANGLES, CLOSE_VIEW_WAYFARER_KIT_TRIANGLES); assert.ok(RELIC_KIT_MAX_TRIANGLES <= HERO_KIT_MAX_TRIANGLES);
  const joints = new Set(source.skins[0].joints); assert.ok(joints.size <= 40, `${joints.size} bones`);
  for (const [name, k] of Object.entries(RELIC_KITS) as any) { assert.ok(k.triangles <= RELIC_KIT_MAX_TRIANGLES, `${name}: ${k.triangles}`); assert.equal(k.triangles, k.list.reduce((n: number, p: any) => n + p.vertices.length / 3, 0));
    assert.equal(k.colors.length, k.list.length); assert.equal(k.shade.length, k.triangles * 3);
    for (const p of k.list) { assert.equal(p.vertices.length % 3, 0); for (const v of p.vertices) { assert.ok(v.slice(0, 3).every(Number.isFinite), name); if (p.blend) { assert.ok(joints.has(v[3]) && joints.has(v[4]), `${name} bones`); assert.ok(v[5] >= 0 && v[5] <= 1); } }
      if (!p.blend) assert.ok(joints.has(p.node), `${name} node ${p.node}`); } }
  // the hero's whole draw per quality tier is the body (unchanged) + the kit (inside its own fixed reservation) + the held gear: no tier's total grows
  for (const sex of SEXES) { const asset = closeViewHeroBodyAsset(source, sex), fr = createHeroFrame(asset); assert.ok(asset.indexCount / 3 <= HERO_BODY_TRIANGLES); assert.equal(fr.kitPositionsNormals.length, CLOSE_VIEW_WAYFARER_KIT_TRIANGLES * 18, 'the kit buffer stays the standard kit\'s'); }
  assert.ok(FIRE_CLONE_EXTRA_VERTICES >= (HERO_EQUIPMENT_MAX_TRIANGLES + RELIC_KIT_MAX_TRIANGLES) * 3, 'a fire clone wearing one still fits its pool');
});

test('Close View: every look, both bodies, through walk, run, dodge, melee, cast, tool shot, jump, hit and idle (and reduced motion): finite, the whole kit drawn', () => {
  const actions = [null, { kind: 'dodge', phase: .4, moveX: 0, moveY: 1, durationMs: 420 }, { kind: 'melee', profile: 'melee', phase: .5, durationMs: 520 }, { kind: 'cast', profile: 'cast', phase: .5, durationMs: 600 },
    { kind: 'ranged', profile: 'emitter', phase: .4, durationMs: 400 }, { kind: 'jump', profile: 'jump', phase: .45, durationMs: 600 }, { kind: 'hit', profile: 'hurt', phase: .2, durationMs: 400 }];
  for (const sex of SEXES) { const asset = closeViewHeroBodyAsset(source, sex), st = createHeroPoseState(asset), fr = createHeroFrame(asset), out = new Float32Array(140 * 3 * MODEL_FLOATS);
    for (const id of RELIC_ARMOR_IDS) { const B = bodyLook(wearing(id, sex)), n = RELIC_KITS[B.kit].triangles;
      for (const [speed, gait] of [[0, 0], [1.2, 1.4], [4, 2.6]]) for (const action of actions) for (const reducedMotion of [false, true]) {
        const ok = sampleCloseViewHero(asset, st, { nowMs: 5000 + gait * 100, x: 3, y: 4, groundZ: 0, liftZ: 0, yaw: .4, height: 1.3776, alpha: 1, tint: [1, 1, 1], hitFlash: 0, wayfarerKit: true, powerSuit: false,
          bodyKit: B.kit, bodyShade: B.shade, speed, gaitPhase: gait, reducedMotion, action: action ? { ...action, poseMs: 5000, yaw: .4 } : null }, fr);
        assert.ok(ok && fr.ready, `${id} ${sex}`); assert.equal(fr.kitSet, B.kit); assert.equal(fr.kitVertexCount, n * 3, `${id} ${sex} kit`); assert.equal(fr.bodyShade, B.shade);
        const end = writeCloseViewHeroKit(out, 0, { alpha: 1, tint: [1, 1, 1], hitFlash: 0 }, fr); assert.equal(end, n * 3 * MODEL_FLOATS, `${id} ${sex} written`);
        for (let i = 0; i < end; i++) if (!Number.isFinite(out[i])) assert.fail(`${id} ${sex} ${speed} ${action?.kind} kit float ${i}`); } } }
  // the suit keeps its own: no relic kit or shade on it
  const asset = closeViewHeroBodyAsset(source, 'male'), st = createHeroPoseState(asset), fr = createHeroFrame(asset), B = bodyLook(wearing('adamantPlate'));
  sampleCloseViewHero(asset, st, { nowMs: 5000, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: 0, height: 1.3776, alpha: 1, tint: [1, 1, 1], hitFlash: 0, wayfarerKit: true, powerSuit: true, bodyKit: B.kit, bodyShade: B.shade, speed: 0, gaitPhase: 0 }, fr);
  assert.equal(fr.kitSet, 'suit'); assert.equal(fr.bodyShade, 0);
});

test('reused parts: the Spellshaper\'s robe is the Wraith coat\'s own parts, leading (its fit and normals), her braid under the Spider Silk hood, the pack lifts off', () => {
  const robe = RELIC_KITS.relicSpellshaperVestments.list; assert.ok(RELIC_COAT_KITS.has(robe));
  RELIC_COAT_PARTS.forEach((p: any, i: number) => { assert.equal(robe[i], p); assert.equal(CLOSE_VIEW_WRAITH_KIT[i], p); });
  for (const k of RELIC_HOODED_KITS) assert.ok(HERO_HOODED_KITS.has(k)); assert.ok(HERO_HOODED_KITS.has('wraith'));
  for (const p of CLOSE_VIEW_WAYFARER_KIT.slice(6, 12)) assert.ok(RELIC_KITS.relicApothecaryCoat.list.includes(p), 'the Wayfarer\'s own pack, so the Gourd still lifts it off');
  const pack = writeCloseViewHeroKit(new Float32Array(140 * 3 * MODEL_FLOATS), 0, { packOff: true }, { kitSet: 'relicApothecaryCoat', powerSuit: false, kitVertexCount: RELIC_KITS.relicApothecaryCoat.triangles * 3, kitPositionsNormals: new Float32Array(RELIC_KIT_MAX_TRIANGLES * 18) });
  const packTris = CLOSE_VIEW_WAYFARER_KIT.slice(6, 12).reduce((n: number, p: any) => n + p.vertices.length / 3, 0);
  assert.equal(pack / MODEL_FLOATS, (RELIC_KITS.relicApothecaryCoat.triangles - packTris) * 3, 'the pack left out under the Gourd, the coat drawn');
  assert.ok(RELIC_KIT_PARTS.length >= Object.values(RELIC_KITS).reduce((n: number, k: any) => Math.max(n, k.list.length), 0));
});

test('priority: the Ascetic\'s Headdress (and the Skull Clamp\'s bare head with it) always over a relic look; the relic over a Wardrobe armour skin', () => {
  const s: any = wearing('spiderSilkCloak'); grantSkin(s, 'wraithsteel:armour'); wearSkin(s, 'armour', 'wraithsteel:armour');
  assert.equal(bodyLook(s).kit, 'relicSpiderSilkCloak', 'the relic armour worn shows over a Wardrobe skin');
  s.equipment.primary = asceticItem(s); let L = bodyLook(s); assert.equal(L.kit, 'ascetic'); assert.equal(L.shade, ASCETIC_BODY.shade); assert.ok(L.std.ascetic && !L.std.relic, 'no relic look at all under the Headdress');
  s.wayfarer = { ...s.wayfarer, body: 'female' }; L = bodyLook(s); assert.equal(L.kit, 'asceticF');
  for (const id of RELIC_ARMOR_IDS) { s.equipment.armor.relicArmor = id; assert.equal(bodyLook(s).shade, ASCETIC_BODY.shade, id); }
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 6 }; assert.equal(bodyLook(s).kit, RELIC_ARMOR_LOOKS.soldiersUniform.kit.female, 'Headdress off: the relic look is back');
  s.equipment.armor.relicArmor = undefined; assert.equal(bodyLook(s).kit, 'wraith', 'relic off: the Wardrobe skin is back');
  s.watcher = { mantle: { left: 10, ready: true } }; s.equipment.armor.relicArmor = 'adamantPlate'; assert.equal(bodyLook(s).kit, 'mantle', 'the Watcher\'s Mantle taken up: its body, whatever is worn');
});

test('with no relic armour (or an unknown id) nothing changes: the plain body, the Wardrobe skin as before, the save untouched', () => {
  for (const sex of SEXES) { const s: any = wearing('', sex), before = JSON.stringify(s); assert.equal(bodyLook(s), BODY_PLAIN); assert.equal(relicBodyLook(s), null); assert.equal(relicArmorWorn(s), ''); assert.equal(JSON.stringify(s), before);
    s.equipment.armor.relicArmor = 'notARelic'; assert.equal(bodyLook(s), BODY_PLAIN); s.equipment.armor = null; assert.equal(bodyLook(s), BODY_PLAIN); }
  // the one reader of the look's id (the Golden Needle's choice is to be read there): 'classic' or anything unknown shows no relic look
  assert.equal(lookIdFor(wearing('trickShotMantle')), 'trickShotMantle'); assert.equal(lookIdFor(wearing('')), null); assert.equal(lookIdFor(null), null);
  const c: any = wearing('classic'); assert.equal(relicArmorWorn(c), ''); assert.equal(bodyLook(c), BODY_PLAIN);
  for (const f of ['cosmetics.ts', 'renderer.ts', 'close-view.ts', 'close-view-hero.ts', 'wardrobe.ts', 'fire-clone-hero.ts']) assert.doesNotMatch(fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8').replace(/\/\/.*$/gm, ''), /\.relicArmor\b/, `${f} reads the id only through lookIdFor`);
  const s: any = wearing(''); grantSkin(s, 'crystalline:armour'); wearSkin(s, 'armour', 'crystalline:armour'); assert.equal(bodyLook(s).kit, 'crystal'); assert.equal(bodyLook(s).shade, 1);
  for (const k of ['crystal', 'wraith', 'ascetic', 'asceticF', 'callow', 'likeness', 'mantle']) assert.ok(HERO_BODY_KITS[k] && !RELIC_KIT_LISTS[k]);
  // the shader: the six existing looks' branches come after the relic branch, which only u_body > 6.5 reaches; the glow is zero unless a look sets it
  assert.match(HERO_FRAGMENT_BODY, /if\(u_body>6\.5\) return relicBody\(c\);/); assert.match(HERO_FRAGMENT_BODY, /g_emit=vec3\(0\.0\);/);
  assert.ok(HERO_FRAGMENT_BODY.indexOf('relicBody(c);') < HERO_FRAGMENT_BODY.indexOf('if(u_body>5.5)'));
});

test('no allocation per frame: one frozen look per id and body; the Standard View drawing allocates nothing', () => {
  for (const id of RELIC_ARMOR_IDS) for (const sex of SEXES) { const a = wearing(id, sex), b = wearing(id, sex); assert.equal(bodyLook(a), bodyLook(b)); assert.equal(relicBodyLook(a), relicBodyLook(b)); assert.ok(Object.isFrozen(bodyLook(a)) && Object.isFrozen(bodyLook(a).std.relic)); }
  for (const f of [drawRelicArmorStd, relicBodyLook, relicArmorWorn, lookIdFor]) { const src = String(f).replace(/\/\/.*$/gm, ''); assert.doesNotMatch(src, /\bnew\b|\.\.\.|\.map\(|\.filter\(|\.forEach\(| of /, f.name); assert.doesNotMatch(src.replace(/\w\[/g, ''), /[=(,:?]\s*\[/, `${f.name}: an array literal`); assert.doesNotMatch(src, /[=(,:?]\s*\{\s*\w+\s*:/, `${f.name}: an object literal`); }
});

test('the vertex layouts are unchanged for every consumer (the hero static stride, the fire clones\' binding, the kit stream)', () => {
  assert.equal(HERO_STATIC_FLOATS, 7); assert.equal(MODEL_FLOATS, 10);
  const users = fs.readdirSync(new URL('../src/', import.meta.url)).filter((f) => f.endsWith('.ts') && fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8').includes('HERO_STATIC_FLOATS'));
  assert.deepEqual(users.sort(), ['close-view-hero-gl.ts', 'fire-clone-hero.ts'], 'no new consumer of the hero layout');
  const gl = fs.readFileSync(new URL('../src/close-view-hero-gl.ts', import.meta.url), 'utf8'), fire = fs.readFileSync(new URL('../src/fire-clone-hero.ts', import.meta.url), 'utf8');
  assert.match(gl, /attr\('a_uv',2,F\*4,0\);attr\('a_layer',1,F\*4,8\);attr\('a_class',1,F\*4,12\);attr\('a_bind',3,F\*4,16\)/);
  assert.match(fire, /vertexAttribPointer\(k, z, gl\.FLOAT, false, HERO_STATIC_FLOATS \* 4, o\)/);
  for (const f of ['relic-armor-looks.ts', 'relic-armor-kits.ts']) assert.doesNotMatch(fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), /vertexAttribPointer|bufferData|HERO_STATIC_FLOATS/);
});

test('the shader text: every look\'s branch, its belt and lens tables, glows without a clock (still under Reduced Motion)', () => {
  const g = relicArmorGlsl(); assert.equal(HERO_FRAGMENT_BODY.includes(g.trim().slice(0, 200)), true);
  for (const fn of ['rlSilk', 'rlAdamant', 'rlBerserker', 'rlApothecary', 'rlPressure', 'rlTactical', 'rlSpell', 'rlGambeson', 'rlTrick', 'rlTime', 'rlSoldier']) assert.match(g, new RegExp(`vec3 ${fn}\\(`), fn);
  assert.match(g, /const vec3 RL_LENS\[11\]/); assert.match(g, /const vec3 RL_BELT\[11\]/); assert.doesNotMatch(g, /u_time|u_clock|nowMs/, 'no clock: nothing moves, so Reduced Motion and exact resume are untouched');
  assert.doesNotMatch(g, /--\d/, 'negative numbers bracketed after a minus');
});

test('Standard View: every look, both bodies, all four facings, finite, drawn in its own colours (her braid kept)', () => {
  for (const id of RELIC_ARMOR_IDS) for (const sex of SEXES) for (const facing of ['down', 'up', 'left', 'right']) {
    const { ctx, bad, fills } = mockCtx(); drawWayfarerSprite(ctx, wearing(id, sex), 64, 2, 2, false, facing); assert.deepEqual(bad, [], `${id} ${sex} ${facing}`);
    const R = RELIC_ARMOR_LOOKS[id][sex].std; assert.ok(fills.includes(R.torso) || (id === 'spiderSilkCloak' && facing === 'up' && fills.includes(R.cape)), `${id} ${sex} ${facing}: its colours`);
    if (sex === 'female' && facing === 'down') assert.ok(fills.includes('#e6e3da'), 'her braid'); }
});

test('the Golden Needle drives the look: a found piece shown over the armour worn, Classic shows none, the Headdress still wins', () => {
  const s: any = wearing('soldiersUniform');
  assert.equal(bodyLook(s).kit, RELIC_ARMOR_LOOKS.soldiersUniform.kit.female ?? bodyLook(s).kit, 'no Needle: the worn piece');
  const worn = bodyLook(s).kit;
  s.goldenNeedle = { v: 1, unlocked: true, find: null, look: 'timemastersGarb' }; s.timemastersGarb = { v: 1, unlocked: true, find: null };
  assert.equal(lookIdFor(s), 'timemastersGarb'); assert.notEqual(bodyLook(s).kit, worn, 'the chosen look shows');
  assert.equal(relicArmorWorn(s), 'timemastersGarb');
  s.goldenNeedle.look = 'classic'; assert.equal(lookIdFor(s), null); assert.equal(relicArmorWorn(s), '');
  s.goldenNeedle.look = 'timemastersGarb'; s.timemastersGarb.unlocked = false; assert.equal(lookIdFor(s), 'soldiersUniform', 'a look not found falls back to the worn piece');
  s.timemastersGarb.unlocked = true; s.equipment.primary = asceticItem(s); assert.equal(bodyLook(s).shade, ASCETIC_BODY.shade, 'the Headdress over the chosen look');
});
