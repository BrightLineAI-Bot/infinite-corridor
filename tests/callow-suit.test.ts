// Callow's suit (Tim, 2026-12-08): a red and white body skin, with a mask of its own, given once at the end of the Second
// Wayfarer's trail (second-wayfarer.ts: Wenna Callow, of Larrow Ford). Cosmetic only. The grant (read beside her, or passed at
// sea), journeys that finished the trail before it existed (migrateSave), wearing it (wearSkin, the Wardrobe's Armour row), the
// save's JSON round trip, and the look's data for Close View (the kit, its faceplate, the shader) and Standard View (the sprite).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { COSMETICS, COSMETIC_GIFTS, CALLOW_SUIT, CALLOW_SUIT_LOOK, cosmetic, ownsSkin, wornSkin, wearSkin, grantSkin, bodyLook, cacheSkin, cosmeticsFound, grantAllCosmetics, giftSkin } from '../src/cosmetics.ts';
import { SECOND_WAYFARER, SECOND_ENDING, SECOND_LAST_WORDS, SECOND_SUIT, readSecondTrace, addSecondTrace, grantCallowSuit, ensureCallowSuit, secondDone } from '../src/second-wayfarer.ts';
import { wardrobeArmourRows, wardrobeWear, createWardrobePose, poseWardrobe } from '../src/wardrobe.ts';
import { CLOSE_VIEW_CALLOW, CLOSE_VIEW_CALLOW_KIT, CLOSE_VIEW_CALLOW_KIT_TRIANGLES, CLOSE_VIEW_WAYFARER_KIT_TRIANGLES } from '../src/close-view-player-forms.ts';
import { decodeCloseViewHero, closeViewHeroBodyAsset, createHeroPoseState, createHeroFrame, sampleCloseViewHero, HERO_BODY_KITS } from '../src/close-view-hero.ts';
import { HERO_FRAGMENT_BODY } from '../src/close-view-hero-gl.ts';
import { HERO_KIT_MAX_TRIANGLES, writeCloseViewHeroKit, MODEL_FLOATS } from '../src/close-view-models.ts';
import { drawWayfarerSprite } from '../src/renderer.ts';
import { setWayfarerBody } from '../src/journey-start.ts';

const journey = (seed = 'CALLOW') => { const s: any = freshSave(); s.seed = seed; return s; };
const TRAIL = [{ rx: 12, ry: 3 }, { rx: 16, ry: 4 }, { rx: 20, ry: 6 }, { rx: 24, ry: 7 }, { rx: 28, ry: 9 }, { rx: 32, ry: 10 }];
// A journey at the last sighting (five found), or with the trail done (six).
const atLast = (seed = 'CALLOW') => { const s = journey(seed); s.lore.second = { begun: 'dungeon:x:g4:12:0:keep', trail: TRAIL.map((t) => ({ ...t })), found: 5, passed: [] }; return s; };
const finished = (seed = 'CALLOW') => { const s = atLast(seed); s.lore.second.found = 6; return s; };
const lastTrace = () => ({ kind: 'secondTrace', index: SECOND_WAYFARER.sightings - 1, state: 'waiting' });

test('the skin: a body skin, a story gift outside the caches, cosmetic only', () => {
  const c = cosmetic(CALLOW_SUIT)!; assert.ok(c); assert.equal(c.type, 'armour'); assert.equal(c.name, "Callow's suit"); assert.equal(c.from, 'second');
  assert.ok(giftSkin(CALLOW_SUIT)); assert.ok(COSMETIC_GIFTS.includes(c));
  assert.ok(!COSMETICS.includes(c), 'not in the caches\' pools'); assert.equal(COSMETICS.length, 34, 'the cache table unchanged (the crystal mask, 2026-12-24, is a cache skin)');
  const s = journey(); for (let i = 0; i < 200; i++) assert.notEqual(cacheSkin(s, `site${i}`, 'veryRare')?.id, CALLOW_SUIT, 'no cache gives it');
  assert.deepEqual(Object.keys(c).sort(), ['close', 'from', 'id', 'name', 'rarity', 'set', 'std', 'type'], 'a look and nothing else (no stat, no rule)');
});

test('the trail\'s end gives it once, read beside her, with a short line before the ending (whose last words still close it)', () => {
  const s = atLast(); assert.ok(!ownsSkin(s, CALLOW_SUIT));
  const r = readSecondTrace(s, lastTrace()); assert.ok(r.ok && r.first && r.done); assert.equal(r.suit, true);
  assert.ok(ownsSkin(s, CALLOW_SUIT)); assert.equal(s.wayfarer.cosmetics.owned.filter((id: string) => id === CALLOW_SUIT).length, 1);
  assert.ok(r.message.includes(`${SECOND_SUIT.found} ${SECOND_ENDING}`)); assert.ok(r.message.endsWith(`${SECOND_LAST_WORDS}.`));
  assert.equal(wornSkin(s, 'armour'), '', 'given, not put on');
  const again = readSecondTrace(s, lastTrace()); assert.equal(again.first, false); assert.ok(!again.message.includes(SECOND_SUIT.found), 'rereading gives nothing more');
  assert.equal(grantCallowSuit(s), false, 'idempotent'); assert.equal(s.wayfarer.cosmetics.owned.filter((id: string) => id === CALLOW_SUIT).length, 1);
  for (const line of Object.values(SECOND_SUIT)) assert.ok(line.length < 200, 'short and quiet');
});

test('the last sighting passed at sea gives it too, on the shore', () => {
  const s = atLast('SEA'), w = 32, map = { width: w, tiles: Array.from({ length: w * w }, (_, i) => ({ x: i % w, y: Math.floor(i / w), kind: 'water' })), objects: [] };
  const r = addSecondTrace(map, s, TRAIL[5].rx, TRAIL[5].ry)!; assert.ok(r?.passed?.done); assert.equal(r.passed.suit, true);
  assert.ok(ownsSkin(s, CALLOW_SUIT)); assert.ok(r.passed.message.includes(SECOND_SUIT.shore)); assert.ok(r.passed.message.endsWith(`${SECOND_LAST_WORDS}.`));
});

test('not before the end: the five earlier sightings give nothing', () => {
  const s = atLast(); s.lore.second.found = 4; const r = readSecondTrace(s, { kind: 'secondTrace', index: 4 }); assert.ok(r.ok && !r.done); assert.ok(!r.suit);
  assert.ok(!ownsSkin(s, CALLOW_SUIT)); assert.equal(grantCallowSuit(s), false);
});

test('a journey that finished the trail before the suit existed is given it on migrate: additive, unknown fields kept, idempotent', () => {
  const old = finished(); old.wayfarer.cosmetics = { owned: ['crystalline:armour'], worn: { armour: 'crystalline:armour' }, caches: {}, note: 'kept' }; old.lore.second.mine = 'kept too'; old.unknownTop = 7;
  const raw = JSON.parse(JSON.stringify(old)); delete raw.wayfarer.cosmetics.owned[1];
  const m: any = migrateSave(raw); assert.ok(secondDone(m)); assert.ok(ownsSkin(m, CALLOW_SUIT)); assert.ok(ownsSkin(m, 'crystalline:armour'));
  assert.equal(wornSkin(m, 'armour'), 'crystalline:armour', 'the worn skin is not changed'); assert.equal(m.wayfarer.cosmetics.note, 'kept'); assert.equal(m.lore.second.mine, 'kept too'); assert.equal(m.unknownTop, 7);
  const twice: any = migrateSave(JSON.parse(JSON.stringify(m))); assert.deepEqual(twice.wayfarer.cosmetics.owned, m.wayfarer.cosmetics.owned, 'idempotent');
  // a journey with no cosmetics record yet gets one, holding only the suit
  const bare = finished('BARE'); delete bare.wayfarer?.cosmetics; const b: any = migrateSave(JSON.parse(JSON.stringify(bare)));
  assert.deepEqual(b.wayfarer.cosmetics.owned, [CALLOW_SUIT]);
});

test('a journey without the trail done does not get it on migrate', () => {
  for (const s of [journey('NONE'), atLast('HALF')]) { const m: any = migrateSave(JSON.parse(JSON.stringify(s))); assert.ok(!ownsSkin(m, CALLOW_SUIT)); }
  const fresh: any = journey('NONE'); assert.equal(fresh.wayfarer?.cosmetics, undefined, 'fresh saves store nothing');
  assert.equal(migrateSave(JSON.parse(JSON.stringify(fresh))).wayfarer?.cosmetics, undefined, 'and migrate adds nothing to them');
  const plain = journey('PLAIN'); ensureCallowSuit(plain); assert.equal(plain.wayfarer?.cosmetics, undefined);
});

test('worn through wearSkin and the Wardrobe\'s Armour row; listed only once owned; it replaces another armour skin', () => {
  const s = journey(); assert.equal(wearSkin(s, 'armour', CALLOW_SUIT).ok, false, 'not owned yet');
  assert.ok(!wardrobeArmourRows(s)[0].skins.some((k: any) => k.id === CALLOW_SUIT), 'no locked "?" for a story gift');
  assert.deepEqual(wardrobeArmourRows(s)[0].skins.filter((k: any) => !k.craft).map((k: any) => k.name), ['?', '?'], 'the cache skins as before'); // (the crafted skins, 2026-12-27, carry a Make button)
  assert.equal(grantCallowSuit(s), false, 'the trail not done: nothing'); assert.ok(!ownsSkin(s, CALLOW_SUIT));
  const d = finished('WEAR'); grantCallowSuit(d); const row = wardrobeArmourRows(d)[0];
  assert.deepEqual(row.skins.find((k: any) => k.id === CALLOW_SUIT), { id: CALLOW_SUIT, name: "Callow's suit", owned: true });
  assert.equal(wardrobeWear(d, 'armour', CALLOW_SUIT).ok, true); assert.equal(wornSkin(d, 'armour'), CALLOW_SUIT); assert.equal(wardrobeArmourRows(d)[0].worn, CALLOW_SUIT);
  assert.equal(wearSkin(d, 'armour', CALLOW_SUIT).message, "Armour: Callow's suit.");
  const L = bodyLook(d); assert.equal(L.skin, CALLOW_SUIT); assert.equal(L.kit, 'callow'); assert.equal(L.shade, 4); assert.equal(bodyLook(d), L, 'one frozen look, no allocation per frame');
  grantSkin(d, 'wraithsteel:armour'); wearSkin(d, 'armour', 'wraithsteel:armour'); assert.equal(wornSkin(d, 'armour'), 'wraithsteel:armour', 'one armour skin at a time');
  wearSkin(d, 'armour', ''); assert.equal(wornSkin(d, 'armour'), ''); assert.ok(ownsSkin(d, CALLOW_SUIT), 'never lost');
  const lab = journey(); grantAllCosmetics(lab); assert.ok(ownsSkin(lab, CALLOW_SUIT), 'the Proving Ground\'s scratch save owns it'); assert.equal(cosmeticsFound(lab).total, 34, '"N of M found" counts the caches\' skins');
});

test('JSON round trip: owned and worn survive a save and load', () => {
  const s = finished('ROUND'); grantCallowSuit(s); wearSkin(s, 'armour', CALLOW_SUIT);
  const back: any = migrateSave(JSON.parse(JSON.stringify(s))); assert.ok(ownsSkin(back, CALLOW_SUIT)); assert.equal(wornSkin(back, 'armour'), CALLOW_SUIT);
  assert.deepEqual(JSON.parse(JSON.stringify(back)).wayfarer.cosmetics, JSON.parse(JSON.stringify(s)).wayfarer.cosmetics);
});

test('Standard View: the sprite in red and bone with its own faceplate, for both bodies; the plain sprite unchanged', () => {
  const rec = () => { const calls: string[] = []; const ctx: any = new Proxy({}, { get: (_t, k) => typeof k === 'string' && /^[a-z]/.test(k) && !['fillStyle', 'strokeStyle', 'lineWidth', 'globalAlpha', 'lineCap'].includes(k) ? (...a: any[]) => calls.push(`${k}(${a.map((v) => typeof v === 'number' ? Math.round(v) : String(v)).join(',')})`) : undefined, set: (_t, k, v) => { calls.push(`${String(k)}=${v}`); return true; } }); return { calls, ctx }; };
  const S = cosmetic(CALLOW_SUIT)!.std.armour.suit;
  for (const k of ['body', 'side', 'band', 'bandShade', 'hood', 'mask', 'mark', 'eye', 'boot']) assert.match(S[k], /^#[0-9a-f]{6}$/, k);
  assert.equal(S.body, CALLOW_SUIT_LOOK.red); assert.equal(S.mask, CALLOW_SUIT_LOOK.mask);
  for (const body of ['male', 'female']) {
    const s = journey(); setWayfarerBody(s, body); const plain = rec(); drawWayfarerSprite(plain.ctx, s, 40, 1, 1, false);
    grantSkin(s, CALLOW_SUIT); wearSkin(s, 'armour', CALLOW_SUIT); const worn = rec(); drawWayfarerSprite(worn.ctx, s, 40, 1, 1, false);
    for (const c of [S.body, S.band, S.hood, S.mask, S.mark, S.eye, S.boot]) { assert.ok(worn.calls.includes(`fillStyle=${c}`), `${body}: ${c}`); assert.ok(!plain.calls.includes(`fillStyle=${c}`), `${body}: not plain ${c}`); }
    assert.ok(!worn.calls.includes('fillStyle=#171817'), `${body}: not the plain dark visor`);
    wearSkin(s, 'armour', ''); const after = rec(); drawWayfarerSprite(after.ctx, s, 40, 1, 1, false); assert.deepEqual(after.calls, plain.calls, `${body}: taken off, the plain sprite exactly`);
  }
});

test('Close View: its kit, no larger than the standard kit, with its own faceplate on the head; the shader\'s look carries the same colours', () => {
  assert.equal(HERO_BODY_KITS.callow, CLOSE_VIEW_CALLOW_KIT);
  assert.ok(CLOSE_VIEW_CALLOW_KIT_TRIANGLES <= CLOSE_VIEW_WAYFARER_KIT_TRIANGLES, `${CLOSE_VIEW_CALLOW_KIT_TRIANGLES}`); assert.ok(CLOSE_VIEW_CALLOW_KIT_TRIANGLES <= HERO_KIT_MAX_TRIANGLES);
  assert.ok(Object.isFrozen(CLOSE_VIEW_CALLOW_KIT) && CLOSE_VIEW_CALLOW_KIT.every((p) => Object.isFrozen(p) && Object.isFrozen(p.vertices)));
  const K = CLOSE_VIEW_CALLOW.colors, head = CLOSE_VIEW_CALLOW_KIT.filter((p) => p.node === 3);
  assert.deepEqual(head.map((p) => p.color), [K.bone, K.red, K.slit, K.vent], 'the faceplate, its red marks, the slit, the vents');
  assert.equal(head[0].vertices.length / 3, 8, 'eight flat facets'); assert.ok(head.reduce((n, p) => n + p.vertices.length / 3, 0) <= 24);
  for (const p of head) for (const v of p.vertices) { assert.ok(v[2] > .05, 'in front of the face'); assert.ok(v[1] > 2 && v[1] < 2.33, 'on the face'); }
  // the shader: u_body 4, CALLOW_SUIT_LOOK.close's numbers
  const C = CALLOW_SUIT_LOOK.close, v3 = (a: readonly number[]) => `vec3(${a.map((x) => String(x).replace(/^0\./, '.')).join(',')})`;
  assert.match(HERO_FRAGMENT_BODY, /if\(u_body>3\.5\) return callowCloth\(c\);/);
  for (const a of [C.redLow, C.redHigh, C.bone, C.lens]) assert.ok(HERO_FRAGMENT_BODY.includes(v3(a)), v3(a));
  // the hero samples and writes it for both bodies
  const read = (p: string) => fs.readFileSync(new URL(p, import.meta.url));
  const meta = JSON.parse(read('../assets/wayfarer/rogue-v2.json').toString('utf8')), file = read('../assets/wayfarer/rogue-v2.bin');
  const male = decodeCloseViewHero(meta, file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)), female = closeViewHeroBodyAsset(male, 'female');
  for (const a of [male, female]) {
    const f = createHeroFrame(a); assert.ok(sampleCloseViewHero(a, createHeroPoseState(a), { nowMs: 1e5, reducedMotion: false, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: .4, height: 1.3776, speed: 0, gaitPhase: 0, action: null, alpha: 1, tint: [1, 1, 1], hitFlash: 0, wayfarerKit: true, bodyKit: 'callow', bodyShade: 4 }, f));
    assert.equal(f.kitSet, 'callow'); assert.equal(f.bodyShade, 4); assert.equal(f.kitVertexCount, CLOSE_VIEW_CALLOW_KIT_TRIANGLES * 3);
    const out = new Float32Array(300 * 3 * MODEL_FLOATS), n = writeCloseViewHeroKit(out, 0, {}, f); assert.equal(n / MODEL_FLOATS, CLOSE_VIEW_CALLOW_KIT_TRIANGLES * 3);
    for (let i = 0; i < n; i++) assert.ok(Number.isFinite(out[i]));
  }
  // the Wardrobe poses it as the game does
  const d = finished('WARD'); grantCallowSuit(d); wearSkin(d, 'armour', CALLOW_SUIT); const st = createWardrobePose(male); assert.ok(poseWardrobe(st, d)); assert.equal(st.input.bodyKit, 'callow'); assert.equal(st.input.bodyShade, 4);
});
