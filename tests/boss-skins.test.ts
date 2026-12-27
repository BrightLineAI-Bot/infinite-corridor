// The boss armour skins (Tim, 2026-12-27: boss materials craft cosmetic armour skins; "defeat one maybe 5 times and you have
// enough"): the Unfolder's Net Fragment, the Belfry's Stone and the Hoopwarden's Hoop Shard on every kill; three Wardrobe armour
// skins made from them (the Foldknight frame, the Chimewing Seraph, the Hoopward harness); both views; the helm under a head piece;
// the Foldknight in the power suit's place. Presentation only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { bodyLook, cosmetic, cosmeticsFound, COSMETICS, COSMETIC_CRAFTED, ownsSkin, wornSkin, wearSkin, grantSkin, cacheSkin } from '../src/cosmetics.ts';
import { BOSS_MATERIALS, BOSS_SKIN_RECIPES, bossMaterialDrop, bossOf, craftBossSkin, canCraftSkin, recipeMissing } from '../src/boss-skins.ts';
import { BOSS_SKIN_IDS, BOSS_SKIN_SHADE_FROM, BOSS_SKIN_STD, bossKitName, bossSkinGlsl, drawBossSkinStd } from '../src/boss-skin-looks.ts';
import { BOSS_KITS, BOSS_KIT_MAX_TRIANGLES } from '../src/boss-skin-kits.ts';
import { RELIC_KITS, RELIC_KIT_MAX_TRIANGLES, RELIC_HOODED_KITS } from '../src/relic-armor-kits.ts';
import { frameHeadLook, HEAD_KIT, CRYSTAL_MASK_SKIN } from '../src/suit-looks.ts';
import { decodeCloseViewHero, closeViewHeroBodyAsset, createHeroPoseState, createHeroFrame, sampleCloseViewHero, HERO_BODY_KITS } from '../src/close-view-hero.ts';
import { MODEL_FLOATS, writeCloseViewHeroKit } from '../src/close-view-models.ts';
import { drawWayfarerSprite } from '../src/renderer.ts';
import { wardrobeArmourRows } from '../src/wardrobe.ts';

const fresh = (body = 'male') => { const s: any = freshSave(); s.seed = 'BOSS-SKINS'; s.wayfarer = { ...s.wayfarer, body }; return s; };
const SKINS = BOSS_SKIN_IDS.map((id) => `${id}:armour`);

test('every kill of the three bosses leaves its material; the first kill keeps its own reward; summons and halves pay nothing', () => {
  const s = fresh();
  assert.equal(bossOf({ kind: 'unfolder' }), 'unfolder'); assert.equal(bossOf({ kind: 'belfry' }), 'belfry'); assert.equal(bossOf({ kind: 'hoopwarden', hoopwarden: true }), 'hoopwarden'); assert.equal(bossOf({ kind: 'ashling' }), '');
  // the Unfolder's and the Belfry's first kill: their own hooks pay (unfolder-hooks.ts, belfry-hooks.ts), nothing more here
  assert.equal(bossMaterialDrop(s, { kind: 'unfolder' }, true), null); assert.equal(bossMaterialDrop(s, { kind: 'belfry' }, true), null);
  for (let i = 0; i < 4; i++) assert.equal(bossMaterialDrop(s, { kind: 'unfolder' }, false)?.count, BOSS_MATERIALS.netFragment.every);
  assert.equal(s.materials.netFragment, 4);
  assert.equal(bossMaterialDrop(s, { kind: 'belfry' }, false)?.material, 'belfryStone'); assert.equal(s.materials.belfryStone, 1);
  // the Hoopwarden: every kill, the first too; its first half to fall (noRewards) and a summon pay nothing; a creature pays once
  const e: any = { kind: 'hoopwarden', hoopwarden: true }; assert.equal(bossMaterialDrop(s, e, false)?.material, 'hoopShard'); assert.equal(bossMaterialDrop(s, e, false), null, 'once a creature');
  assert.equal(bossMaterialDrop(s, { kind: 'hoopwarden', hoopwarden: true, noRewards: true }, false), null);
  assert.equal(bossMaterialDrop(s, { kind: 'unfolder', summonedBy: 'x' }, false), null);
  assert.equal(s.materials.hoopShard, 1);
  // five kills make one skin's worth (the Unfolder: the first kill's own fragment and four more)
  for (const [k, m] of Object.entries(BOSS_MATERIALS)) assert.ok(m.every >= 1 && Object.values(BOSS_SKIN_RECIPES).some((r: any) => r[k] === 5), k);
  // the hooks stay as they were: first kill only, their own data
  for (const f of ['unfolder-hooks.ts', 'belfry-hooks.ts']) assert.match(fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), /!first/);
  assert.match(fs.readFileSync(new URL('../src/game.ts', import.meta.url), 'utf8'), /bossMaterialDrop\(this\.save, e, firstSpoils\)/);
});

test('crafting: five of the boss material and common ones; made once, owned and worn; saved and kept by a reload', () => {
  const s = fresh(), id = 'foldknight:armour';
  assert.equal(canCraftSkin(s, id), false); assert.equal(craftBossSkin(s, id).ok, false); assert.ok(recipeMissing(s, id).length);
  s.materials = { ...s.materials, netFragment: 5, cinderIron: BOSS_SKIN_RECIPES[id].cinderIron, lumenDust: BOSS_SKIN_RECIPES[id].lumenDust + 3 };
  assert.equal(canCraftSkin(s, id), true);
  const r = craftBossSkin(s, id); assert.equal(r.ok, true, r.message);
  assert.ok(ownsSkin(s, id)); assert.equal(wornSkin(s, 'armour'), id); assert.equal(s.materials.netFragment, 0); assert.equal(s.materials.cinderIron, 0); assert.equal(s.materials.lumenDust, 3);
  assert.equal(craftBossSkin(s, id).ok, false, 'made once'); assert.equal(canCraftSkin(s, id), false);
  const back = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.equal(back.version, 14); assert.ok(ownsSkin(back, id)); assert.equal(wornSkin(back, 'armour'), id); assert.equal(back.materials.lumenDust, 3);
  assert.equal(wearSkin(back, 'armour', '').ok, true); assert.equal(wearSkin(back, 'armour', id).ok, true);
  // the Hoop Shard is kept as a count by the save
  const h = fresh(); h.materials.hoopShard = 3; assert.equal(migrateSave(JSON.parse(JSON.stringify(h))).materials.hoopShard, 3);
});

test('the crafted skins are never in a cache, never in "N of M found", and listed in the Wardrobe with what they need', () => {
  for (const id of SKINS) { assert.ok(cosmetic(id)); assert.ok(!COSMETICS.some((c) => c.id === id)); }
  const s = fresh(); for (const c of COSMETICS) grantSkin(s, c.id);
  assert.equal(cacheSkin(s, 'x', 'veryRare'), null, 'every cache skin owned: nothing crafted offered'); assert.equal(cosmeticsFound(s).total, COSMETICS.length);
  const row = wardrobeArmourRows(fresh()).find((r) => r.type === 'armour')!;
  for (const id of SKINS) { const k: any = row.skins.find((q: any) => q.id === id); assert.ok(k && k.craft && !k.owned && k.can === false && /5 /.test(k.needs), id); }
});

test('both views: a shader look, a kit within the standard kit\'s budget (its bare-headed one too), and a Standard View drawing', () => {
  assert.equal(BOSS_KIT_MAX_TRIANGLES, RELIC_KIT_MAX_TRIANGLES);
  const gl = bossSkinGlsl(); assert.match(gl, /vec3 bossBody\(vec3 c\)/); assert.doesNotMatch(gl.replace(/\/\/.*$/gm, ''), /\bhalf\b|NaN|undefined/);
  const hero = fs.readFileSync(new URL('../src/close-view-hero-gl.ts', import.meta.url), 'utf8'); assert.match(hero, /u_body>17\.5\) return bossBody/);
  COSMETIC_CRAFTED.forEach((c, i) => { const s = fresh(); grantSkin(s, c.id); wearSkin(s, 'armour', c.id); const B: any = bodyLook(s);
    assert.equal(B.shade, BOSS_SKIN_SHADE_FROM + i); assert.equal(B.kit, bossKitName(BOSS_SKIN_IDS[i])); assert.equal(B.std, BOSS_SKIN_STD[BOSS_SKIN_IDS[i]].full); });
  for (const [name, k] of Object.entries(BOSS_KITS) as any) { assert.ok(k.triangles <= BOSS_KIT_MAX_TRIANGLES, `${name} ${k.triangles}`); assert.equal(RELIC_KITS[name], k); assert.ok(HERO_BODY_KITS[name]); }
  assert.ok(RELIC_HOODED_KITS.includes(bossKitName('foldknight')), 'her braid under the helm');
  // Close View: both bodies, the whole kit drawn, finite
  const meta = JSON.parse(fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.json', import.meta.url), 'utf8')), bin = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
  const source = decodeCloseViewHero(meta, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength), [{ width: 1024, height: 1024 }, { width: 1024, height: 1024 }]);
  for (const sex of ['male', 'female']) { const asset = closeViewHeroBodyAsset(source, sex), st = createHeroPoseState(asset), fr = createHeroFrame(asset), out = new Float32Array(140 * 3 * MODEL_FLOATS);
    for (const [name, k] of Object.entries(BOSS_KITS) as any) for (const action of [null, { kind: 'dodge', phase: .4, moveX: 0, moveY: 1, durationMs: 420 }, { kind: 'melee', profile: 'melee', phase: .5, durationMs: 520 }]) {
      const ok = sampleCloseViewHero(asset, st, { nowMs: 5000, x: 3, y: 4, groundZ: 0, liftZ: 0, yaw: .4, height: 1.3776, alpha: 1, tint: [1, 1, 1], hitFlash: 0, wayfarerKit: true, powerSuit: false, bodyKit: name, bodyShade: BOSS_SKIN_SHADE_FROM, speed: 1.2, gaitPhase: 1, action: action ? { ...action, poseMs: 5000, yaw: .4 } : null }, fr);
      assert.ok(ok && fr.ready); assert.equal(fr.kitSet, name, `${name} ${sex}`); assert.equal(fr.kitVertexCount, k.triangles * 3);
      const end = writeCloseViewHeroKit(out, 0, { alpha: 1, tint: [1, 1, 1], hitFlash: 0 }, fr); assert.equal(end, k.triangles * 3 * MODEL_FLOATS);
      for (let i = 0; i < end; i++) if (!Number.isFinite(out[i])) assert.fail(`${name} ${sex} float ${i}`); } }
  // Standard View: every look, both bodies, every facing, finite rects; the drawing itself
  const bad: string[] = []; const ctx: any = new Proxy({}, { get(t: any, k: string) { if (k in t) return t[k]; if (k === 'canvas') return { width: 400, height: 400 }; if (k === 'measureText') return () => ({ width: 10 }); if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} }); return (...a: any[]) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(k); }; }, set(t: any, k: string, v: any) { t[k] = v; return true; } });
  for (const id of SKINS) for (const body of ['male', 'female']) for (const facing of ['down', 'up', 'left', 'right']) { const s = fresh(body); grantSkin(s, id); wearSkin(s, 'armour', id); drawWayfarerSprite(ctx, s, 64, 1, 1, false, facing); }
  assert.deepEqual(bad, []);
  for (const id of BOSS_SKIN_IDS) for (const layer of ['body', 'head', 'feet']) { let n = 0; drawBossSkinStd(() => { n++; }, BOSS_SKIN_STD[id].full.relic, [-.2, -.6, .4, .5], null, 'up', layer, [-.2, .07, -.08, .13, .12], [-.18, -.76, .36, .28]); assert.ok(n > 0, `${id} ${layer}`); }
  { let n = 0; drawBossSkinStd(() => { n++; }, BOSS_SKIN_STD.foldknight.bare.relic, [-.2, -.6, .4, .5], null, 'down', 'head', null, [-.18, -.76, .36, .28]); assert.equal(n, 0, 'bare: no helm'); }
});

test('a head piece takes the helm\'s place; the Foldknight takes the power suit\'s; the Headdress still takes the body', () => {
  for (const id of SKINS) { const s = fresh(); grantSkin(s, id); wearSkin(s, 'armour', id); const B: any = bodyLook(s);
    let L = frameHeadLook(s, ''); assert.equal(L.bodyKit, B.kit); assert.equal(L.std, B.std);
    grantSkin(s, CRYSTAL_MASK_SKIN); wearSkin(s, 'head', CRYSTAL_MASK_SKIN); L = frameHeadLook(s, '');
    assert.equal(L.head, HEAD_KIT.crystal); assert.equal(L.bodyKit, `${B.kit}Bare`); assert.equal(L.std, B.stdBare); assert.ok(HERO_BODY_KITS[`${B.kit}Bare`]);
    wearSkin(s, 'head', ''); s.equipment.secondary = { id: 'secondary-skull-clamp', name: 'Skull Clamp', slot: 'secondary' }; L = frameHeadLook(s, '');
    assert.equal(L.head, HEAD_KIT.clamp); assert.equal(L.bodyKit, `${B.kit}Bare`);
    // in the power suit: only the Foldknight takes its place; the others are under the suit as any skin is
    const S = frameHeadLook(s, 'suit'); if (id === 'foldknight:armour') { assert.equal(S.suit, false); assert.equal(S.ownSuit, true); assert.equal(S.bodyKit, B.kit); assert.equal(S.head, HEAD_KIT.none); } else { assert.equal(S.suit, true); assert.equal(S.ownSuit, false); } }
  const s = fresh(); grantSkin(s, 'foldknight:armour'); wearSkin(s, 'armour', 'foldknight:armour'); grantSkin(s, CRYSTAL_MASK_SKIN); wearSkin(s, 'head', CRYSTAL_MASK_SKIN);
  const S = frameHeadLook(s, 'suit'); assert.equal(S.head, HEAD_KIT.crystal); assert.equal(S.bodyKit, 'bossFoldknightBare');
});
