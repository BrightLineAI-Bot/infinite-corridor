// The Likeness (Tim, 2026-12-11: "shows as a mask on the Wayfarer and lowers Sinter patrol awareness once the city exists"): the
// porcelain mask and mantle Dorcas fires from the Pattern Store's warden mould (calcine.ts, calcine-run.ts fireLikeness). Given and
// put on at her hearth; a story skin (cosmetics.ts COSMETIC_GIFTS) worn or taken off in the Wardrobe; journeys that had it fired
// before it was a skin own it (not worn). Standard View draws it through the suit sprite, Close View through Callow's kit recoloured
// and the hero shader's u_body 5. Its effect on awareness is a data hook (likenessAwareness) until Sinter's patrols exist.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { COSMETICS, COSMETIC_GIFTS, LIKENESS_SKIN, LIKENESS_LOOK, cosmetic, giftSkin, ownsSkin, wornSkin, wearSkin, bodyLook, cacheSkin, cosmeticsFound } from '../src/cosmetics.ts';
import { CALCINE, beginCalcine, advanceTithe, offerPatternStore, advanceMould, likenessWorn, likenessAwareness } from '../src/calcine.ts';
import { calcineAct } from '../src/calcine-run.ts';
import { wardrobeArmourRows, wardrobeWear } from '../src/wardrobe.ts';
import { CLOSE_VIEW_CALLOW, CLOSE_VIEW_CALLOW_KIT, CLOSE_VIEW_CALLOW_KIT_TRIANGLES, CLOSE_VIEW_LIKENESS, CLOSE_VIEW_LIKENESS_KIT, CLOSE_VIEW_LIKENESS_KIT_TRIANGLES } from '../src/close-view-player-forms.ts';
import { HERO_BODY_KITS } from '../src/close-view-hero.ts';
import { HERO_FRAGMENT_BODY } from '../src/close-view-hero-gl.ts';
import { HERO_KIT_MAX_TRIANGLES } from '../src/close-view-models.ts';
import { drawWayfarerSprite } from '../src/renderer.ts';
import { setWayfarerBody } from '../src/journey-start.ts';

const journey = (seed = 'LIKE') => { const s: any = freshSave(); s.seed = seed; return s; };
const carried = (seed = 'LIKE-1') => { const s = journey(seed); beginCalcine(s, 'wander'); for (const st of ['cages', 'sluice', 'sneak', 'done']) advanceTithe(s, st); offerPatternStore(s, 'dorcas'); advanceMould(s, 'home'); return s; };
const atHearth = (s) => { const g = new Game(s, 0); g.snapshotArea(); g.rx = s.calcine.saggars.rx; g.ry = s.calcine.saggars.ry; g.loadArea('overworld', false); return g; };
const dorcas = (g) => calcineAct(g, g.map.objects.find((o) => o.id === 'calcine:dorcas'), 'talk');

test('fired at Dorcas\'s hearth: owned and put on at once, the Journal and the notice say so; Wick does not fire it', () => {
  const s = carried(), g = atHearth(s); assert.ok(!ownsSkin(s, LIKENESS_SKIN));
  calcineAct(g, g.map.objects.find((o) => o.id === 'calcine:saggars-wick'), 'talk'); assert.ok(!ownsSkin(s, LIKENESS_SKIN), 'Wick only reminds you');
  dorcas(g); assert.equal(s.calcine.quests.mould.status, 'done'); assert.equal(s.calcine.likeness, true);
  assert.ok(ownsSkin(s, LIKENESS_SKIN)); assert.equal(wornSkin(s, 'armour'), LIKENESS_SKIN); assert.ok(likenessWorn(s));
  assert.ok(g.questNotices.some((n) => /Wardrobe/.test(n.text || n.message || JSON.stringify(n))));
  assert.equal(s.wayfarer.cosmetics.owned.filter((id) => id === LIKENESS_SKIN).length, 1);
  const back: any = migrateSave(JSON.parse(JSON.stringify(s))); assert.ok(ownsSkin(back, LIKENESS_SKIN)); assert.equal(wornSkin(back, 'armour'), LIKENESS_SKIN, 'kept worn through a save and load');
});

test('journeys that had it fired before it was a skin (r1231) own it on load, not worn; nothing else is given; a cache never gives it', () => {
  const old = carried('LIKE-2'); old.calcine.quests.mould.status = 'done'; old.calcine.quests.mould.step = 'done'; old.calcine.likeness = true; delete old.wayfarer.cosmetics;
  const m: any = migrateSave(JSON.parse(JSON.stringify(old))); assert.ok(ownsSkin(m, LIKENESS_SKIN)); assert.equal(wornSkin(m, 'armour') || '', ''); assert.ok(!likenessWorn(m));
  assert.deepEqual(m.wayfarer.cosmetics.owned, [LIKENESS_SKIN]);
  for (const s of [journey('NONE'), carried('HALF')]) assert.ok(!ownsSkin(migrateSave(JSON.parse(JSON.stringify(s))), LIKENESS_SKIN));
  const c = cosmetic(LIKENESS_SKIN)!; assert.ok(giftSkin(LIKENESS_SKIN)); assert.ok(COSMETIC_GIFTS.includes(c)); assert.ok(!COSMETICS.includes(c)); assert.equal(c.type, 'armour'); assert.equal(c.from, 'calcine');
  const s = journey(); for (let i = 0; i < 200; i++) assert.notEqual(cacheSkin(s, `site${i}`, 'veryRare')?.id, LIKENESS_SKIN);
  assert.equal(cosmeticsFound(s).total, 34, 'the caches\' count unchanged (34 with the crystal mask, 2026-12-24)');
});

test('the Wardrobe: listed only once owned, taken off and put back; another armour replaces it; the awareness hook follows what is worn', () => {
  const s = journey(); assert.ok(!wardrobeArmourRows(s)[0].skins.some((k: any) => k.id === LIKENESS_SKIN)); assert.equal(wearSkin(s, 'armour', LIKENESS_SKIN).ok, false);
  const d = carried('LIKE-3'), g = atHearth(d); dorcas(g); const row = wardrobeArmourRows(d)[0];
  assert.deepEqual(row.skins.find((k: any) => k.id === LIKENESS_SKIN), { id: LIKENESS_SKIN, name: 'The Likeness', owned: true });
  assert.deepEqual(likenessAwareness(d), { zone: CALCINE.likeness.zone, cone: CALCINE.likeness.cone }); assert.ok(CALCINE.likeness.zone < 1 && CALCINE.likeness.cone < 1);
  wardrobeWear(d, 'armour', ''); assert.equal(wornSkin(d, 'armour'), ''); assert.deepEqual(likenessAwareness(d), { zone: 1, cone: 1 }, 'taken off: no help'); assert.ok(ownsSkin(d, LIKENESS_SKIN));
  assert.equal(wardrobeWear(d, 'armour', LIKENESS_SKIN).ok, true); assert.equal(likenessAwareness(d), likenessAwareness(d), 'frozen, no allocation per read');
  const L = bodyLook(d); assert.equal(L.skin, LIKENESS_SKIN); assert.equal(L.kit, 'likeness'); assert.equal(L.shade, 5); assert.equal(bodyLook(d), L);
});

test('Standard View: the suit sprite in porcelain with its red mark, both bodies; taken off, the plain sprite exactly', () => {
  const rec = () => { const calls: string[] = []; const ctx: any = new Proxy({}, { get: (_t, k) => typeof k === 'string' && /^[a-z]/.test(k) && !['fillStyle', 'strokeStyle', 'lineWidth', 'globalAlpha', 'lineCap'].includes(k) ? (...a: any[]) => calls.push(`${k}(${a.map((v) => typeof v === 'number' ? Math.round(v) : String(v)).join(',')})`) : undefined, set: (_t, k, v) => { calls.push(`${String(k)}=${v}`); return true; } }); return { calls, ctx }; };
  const S = cosmetic(LIKENESS_SKIN)!.std.armour.suit; for (const k of ['body', 'side', 'band', 'bandShade', 'hood', 'mask', 'mark', 'eye', 'boot']) { assert.match(S[k], /^#[0-9a-f]{6}$/, k); assert.equal(S[k], LIKENESS_LOOK[k]); }
  for (const body of ['male', 'female']) {
    const s = carried(`LIKE-${body}`); setWayfarerBody(s, body); const plain = rec(); drawWayfarerSprite(plain.ctx, s, 40, 1, 1, false);
    dorcas(atHearth(s)); const worn = rec(); drawWayfarerSprite(worn.ctx, s, 40, 1, 1, false);
    for (const c of [S.body, S.mask, S.mark, S.eye]) { assert.ok(worn.calls.includes(`fillStyle=${c}`), `${body}: ${c}`); assert.ok(!plain.calls.includes(`fillStyle=${c}`), `${body}: not plain ${c}`); }
    wearSkin(s, 'armour', ''); const after = rec(); drawWayfarerSprite(after.ctx, s, 40, 1, 1, false); assert.deepEqual(after.calls, plain.calls);
  }
});

test('Close View: Callow\'s kit recoloured (the same triangles, no new geometry), its plate porcelain with a red seam; the shader\'s u_body 5 carries the same numbers', () => {
  assert.equal(HERO_BODY_KITS.likeness, CLOSE_VIEW_LIKENESS_KIT); assert.equal(CLOSE_VIEW_LIKENESS_KIT_TRIANGLES, CLOSE_VIEW_CALLOW_KIT_TRIANGLES); assert.ok(CLOSE_VIEW_LIKENESS_KIT_TRIANGLES <= HERO_KIT_MAX_TRIANGLES);
  assert.equal(CLOSE_VIEW_LIKENESS_KIT.length, CLOSE_VIEW_CALLOW_KIT.length);
  CLOSE_VIEW_LIKENESS_KIT.forEach((p, i) => { assert.equal(p.vertices, CLOSE_VIEW_CALLOW_KIT[i].vertices, 'shared vertices'); assert.equal(p.node, CLOSE_VIEW_CALLOW_KIT[i].node); assert.ok(Object.isFrozen(p)); });
  const L = CLOSE_VIEW_LIKENESS.colors, head = CLOSE_VIEW_LIKENESS_KIT.filter((p) => p.node === 3).map((p) => p.color); assert.deepEqual(head, [L.glaze, L.seam, L.slit, L.vent]);
  assert.ok(!CLOSE_VIEW_LIKENESS_KIT.some((p) => p.color === CLOSE_VIEW_CALLOW.colors.red || p.color === CLOSE_VIEW_CALLOW.colors.bone), 'none of Callow\'s red or bone left');
  const C = LIKENESS_LOOK.close, v3 = (a: readonly number[]) => `vec3(${a.map((x) => String(x).replace(/^0\./, '.')).join(',')})`;
  assert.match(HERO_FRAGMENT_BODY, /if\(u_body>4\.5\) return likenessGlaze\(c\);\s*\/\/[^\n]*\n\s*if\(u_body>3\.5\) return callowCloth\(c\);/);
  for (const a of [C.low, C.high, C.seam, C.lens]) assert.ok(HERO_FRAGMENT_BODY.includes(v3(a)), v3(a));
  for (const f of ['cosmetics.ts', 'close-view-player-forms.ts', 'calcine.ts']) assert.doesNotMatch(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), /Math\.random/, f);
});
